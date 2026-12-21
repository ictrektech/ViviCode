import { mailGateway } from './openmail.mjs';
import { spawn } from "node:child_process";
import { randomBytes } from "node:crypto";
import { chmod, chown, mkdir, readFile } from "node:fs/promises";
import { createServer, request } from "node:http";
import { join } from "node:path";
import { Readable } from "node:stream";
import { pipeline } from "node:stream/promises";
import { tenantLoopback } from "./addressing.mjs";
import { upsertUser } from "./users.mjs";
import { verifyVosToken } from "./vos-auth.mjs";
import { createVosInferenceAuth } from "./vos-inference-auth.mjs";
import { schedulerModels } from "./scheduler-models.mjs";
import { queryHybragMention } from "./vos-hybrag.mjs";
import { readAlbumKey, setAlbumKey, vosAppTarget } from "./vos-apps.mjs";
import { discoverVoice, voiceTranscriptionTarget } from "./vos-voice.mjs";
import { ciRoute, queryGarm } from "./vos-ci.mjs";
import { createVosOps, OPS_PATH } from "./vos-ops.mjs";

const base = "/app/com.ictrek.zcode/";
const distribution = "/usr/local/lib/zcode";
const storage = "/data/accounts";
const internalPort = Number(process.env.ZCODE_CAPABILITY_PORT ?? 8081);
const scheduler = process.env.V_SCHEDULER_URL ?? "http://v-scheduler:8080";
const mcphub = process.env.VOS_MCPHUB_URL ?? "http://mcphub:3000/app/com.ictrek.mcphub";
const hybrag = process.env.VOS_HYBRAG_URL ?? "http://hybrag-app:8080";
const sessions = new Map();
const tenants = new Map();
const inferenceAuth = createVosInferenceAuth();

await mkdir(storage, { recursive: true, mode: 0o711 });
const index = (await readFile(join(distribution, "web/index.html"), "utf8")).replace(
  "<head>",
  `<head><script src="${base}_vos/bridge.js"></script>`,
).replace(
  '<div id="root">',
  '<div id="root"><div id="zcode-vos-startup" hidden style="position:absolute;z-index:1;inset:calc(50% + 80px) 1rem auto;text-align:center"><p role="status"></p><button type="button" hidden></button></div>',
);
const mail = mailGateway({distribution,sessionFor,browserOriginAllowed,json});
const mailSidebar = await readFile(new URL("./openmail-sidebar.js", import.meta.url),"utf8");
const bridge = (await readFile(new URL("./bridge.js", import.meta.url),"utf8"))
  .replace("/* VOS_MAIL */", () => mailSidebar);
const guides = Object.fromEntries(await Promise.all(["zh-CN", "en"].map(async lang => [
  lang, await readFile(new URL(`./README.${lang}.md`, import.meta.url)),
])));

function json(res, status, value, headers = {}) {
  res.writeHead(status, { "content-type": "application/json", "cache-control": "no-store", ...headers });
  res.end(JSON.stringify(value));
}

function sessionId(req) {
  const cookie = req.headers.cookie?.split(";").map(part => part.trim())
    .find(part => /^zcode_vos=[A-Za-z0-9_-]{43}$/.test(part));
  return cookie?.slice("zcode_vos=".length);
}

function sessionFor(req) {
  const session = sessions.get(sessionId(req));
  return session?.expires > Date.now() ? session : undefined;
}

function revoke(id) {
  const session = sessions.get(id);
  for (const socket of session?.sockets ?? []) socket.destroy();
  sessions.delete(id);
}
setInterval(() => {
  for (const [id, session] of sessions) {
    if (session.expires <= Date.now()) revoke(id);
  }
}, 15_000).unref();

function browserOriginAllowed(req) {
  const forwarded = req.headers["x-forwarded-proto"] ?? "http";
  // Traefik labels upgraded requests ws/wss, whereas browsers send an HTTP(S) Origin.
  const protocol = forwarded === "wss" ? "https" : forwarded === "ws" ? "http" : forwarded;
  return (protocol === "http" || protocol === "https") &&
    req.headers.origin === `${protocol}://${req.headers.host}`;
}

async function login(req, res) {
  if (!browserOriginAllowed(req) || req.headers["content-type"] !== "application/json") {
    return json(res, 403, { error: "invalid_origin_or_content_type" });
  }
  const chunks = [];
  let size = 0;
  for await (const chunk of req) {
    size += chunk.length;
    if (size > 16_384) return json(res, 413, { error: "request_too_large" });
    chunks.push(chunk);
  }
  let input;
  try {
    input = JSON.parse(Buffer.concat(chunks));
  } catch {
    return json(res, 400, { error: "invalid_json" });
  }
  if (typeof input?.access_token !== "string" || !input.access_token.trim()) {
    return json(res, 400, { error: "access_token_required" });
  }
  let identity;
  try {
    identity = await verifyVosToken(input.access_token);
  } catch (error) {
    const unavailable = error.code === "vos-userinfo-unreachable" || error.status >= 500;
    return json(res, unavailable ? 503 : 401, { error: "vos_authentication_failed" });
  }
  const { record } = await upsertUser("/data/gateway/users.json", identity);
  const previous = sessionFor(req);
  const same = previous?.record.subject === record.subject;
  const id = same ? sessionId(req) : randomBytes(32).toString("base64url");
  if (!same && previous) {
    inferenceAuth.clear(previous.record.subject);
    revoke(sessionId(req));
  }
  inferenceAuth.remember(record.subject, input.refresh_token);
  const ttl = Number.isFinite(input.expires_in) ? Math.max(1, Math.min(input.expires_in, 900)) : 900;
  const runtime = tenants.get(record.subject);
  if (runtime) runtime.vosOrigin = req.headers.origin;
  sessions.set(id, {
    record, origin: req.headers.origin, token: input.access_token, expires: Date.now() + ttl * 1000,
    sockets: same ? previous.sockets : new Set(),
  });
  const secure = req.headers["x-forwarded-proto"] === "https" ? "; Secure" : "";
  return json(res, 200, { same, expires_in: ttl }, {
    "set-cookie": `zcode_vos=${id}; Path=${base}; HttpOnly; SameSite=Strict; Max-Age=${ttl}${secure}`,
  });
}

function upstreamSession(tenant) {
  const now = Date.now();
  let newest;
  for (const session of sessions.values()) {
    if (session.record.subject !== tenant.record.subject || session.expires <= now) continue;
    if (!newest || session.expires > newest.expires) newest = session;
  }
  return newest;
}

async function spawnTenant(runtime) {
  const { record } = runtime;
  const home = join(storage, record.account);
  await mkdir(home, { mode: 0o700 }).catch(error => {
    if (error.code !== "EEXIST") throw error;
  });
  await chown(home, record.uid, record.uid);
  await chmod(home, 0o700);
  const child = spawn("/bin/bash", [join(distribution, "vos/tenant-jail"),
    record.account, String(record.uid), home, "/bin/bash", join(distribution, "vos/start-tenant.sh")], {
    stdio: ["ignore", "inherit", "inherit"],
    env: {
      PATH: "/usr/local/bin:/usr/local/sbin:/usr/sbin:/usr/bin:/bin",
      NODE_ENV: "production",
      ZCODE_ENV: "production",
      HOME_ROOT: storage,
      VH_GATEWAY_PORT: String(internalPort),
      VH_JAIL_HOSTNAME: "zcode",
      ZCODE_VOS_CAPABILITY: runtime.key,
      ZCODE_VOS_CAPABILITY_URL: `http://127.0.0.1:${internalPort}`,
      ZCODE_SERVER_AUTH_TOKEN: runtime.auth,
      PORT: String(record.port),
    },
  });
  const remove = () => {
    if (tenants.get(record.subject) === runtime) tenants.delete(record.subject);
  };
  child.once("exit", remove);
  child.once("error", remove);
  const host = tenantLoopback(record.uid);
  for (let attempt = 0; attempt < 120; attempt += 1) {
    if (!tenants.has(record.subject)) throw new Error("tenant exited");
    try {
      const response = await fetch(`http://${host}:${record.port}/api/server-info`, {
        headers: { authorization: `Bearer ${runtime.auth}` },
        signal: AbortSignal.timeout(500),
        redirect: "error",
      });
      if (response.ok) return runtime;
    } catch {
      // The jail is still starting.
    }
    await new Promise(resolve => setTimeout(resolve, 250));
  }
  child.kill("SIGTERM");
  throw new Error("tenant startup timeout");
}

function ensureTenant(record) {
  const active = tenants.get(record.subject);
  if (active) return active.ready;
  const runtime = { record, key: randomBytes(32).toString("hex"), auth: randomBytes(32).toString("hex") };
  tenants.set(record.subject, runtime);
  runtime.ready = spawnTenant(runtime).catch(error => {
    if (tenants.get(record.subject) === runtime) tenants.delete(record.subject);
    throw error;
  });
  return runtime.ready;
}

function transport(runtime, req, path, headers, callback) {
  return request({
    host: tenantLoopback(runtime.record.uid),
    port: runtime.record.port,
    method: req.method,
    path,
    headers: { ...headers, authorization: `Bearer ${runtime.auth}` },
  }, callback);
}

const opsRoutes = {
  GET: new Set(["inventory", "status", "logs", "app-logs", "diagnose", "nodes", "nodes/apps",
    "nodes/diagnose", "backends", "backend-diagnose", "backend-logs", "deployments", "issues", "conversation", "proposal", "host-mode", "containers"]),
  POST: new Set(["authorize", "close", "preview", "execute", "conversation", "confirm-proposal", "host-mode"]),
};

async function readSmallJson(req) {
  const chunks = [];
  let length = 0;
  for await (const chunk of req) {
    length += chunk.length;
    if (length > 16_384) throw new Error("VOS operations request is too large");
    chunks.push(chunk);
  }
  return JSON.parse(Buffer.concat(chunks));
}

const ops = createVosOps({
  enableConversationGrants: true,
  browserSessionActive(sid, subject) {
    const session = sessions.get(sid);
    return session?.expires > Date.now() && session.record.subject === subject;
  },
  sessionExists(subject, taskId) {
    const sid = ops.conversationOwner(subject, taskId);
    const session = sessions.get(sid);
    return session?.expires > Date.now() && session.record.subject === subject;
  },
  sessionFor(req) {
    const session = sessionFor(req);
    return session && { sid: sessionId(req), subject: session.record.subject, token: session.token };
  },
  tokenFor: session => session.token,
  userinfoUrl: () => process.env.VOS_OIDC_USERINFO_URL ?? "http://172.17.0.1:8105/v1000/oauth2/userinfo",
  readBody: readSmallJson,
  respond: json,
});

const web = createServer(async (req, res) => {
  try {
    const url = new URL(req.url, "http://localhost");
    if (!url.pathname.startsWith(base)) return json(res, 404, { error: "not_found" });
    const path = decodeURIComponent(url.pathname.slice(base.length));
    if (path.startsWith("_vos/mail/")) return await mail(req,res,path);
    if (req.method === "GET" && path === "_vos/health") return json(res, 200, { status: "ok" });
    if (req.method === "POST" && path === "_vos/session") return await login(req, res);
    if (req.method === "DELETE" && path === "_vos/session") {
      if (!browserOriginAllowed(req)) return json(res, 403, { error: "invalid_origin_or_content_type" });
      inferenceAuth.clear(sessions.get(sessionId(req))?.record.subject);
      revoke(sessionId(req));
      const secure = req.headers["x-forwarded-proto"] === "https" ? "; Secure" : "";
      res.writeHead(204, {
        "cache-control": "no-store",
        "set-cookie": `zcode_vos=; Path=${base}; HttpOnly; SameSite=Strict; Max-Age=0${secure}`,
      });
      return res.end();
    }
    if (path.startsWith("_vos/ci/")) {
      const session = sessionFor(req);
      if (!session) return json(res, 401, { error: "vos_session_required" });
      if (req.method !== "GET") return json(res, 405, { error: "method_not_allowed" });
      if (req.headers["x-zcode-vos"] !== "1" ||
          (req.headers["sec-fetch-site"] && req.headers["sec-fetch-site"] !== "same-origin")) {
        return json(res, 403, { error: "invalid_origin_or_content_type" });
      }
      const target = ciRoute(new URL("/" + path.slice("_vos/ci/".length) + url.search, "http://localhost"), "GET");
      if (!target || target.streamableMcp || target.path.endsWith("/logs")) return json(res, 404, { error: "not_found" });
      try {
        if (target.app === "garm") {
          const { status, body } = await queryGarm(target, session.token);
          return json(res, status, body);
        }
        const reply = await fetch(target.destination, {
          headers: { authorization: "Bearer " + session.token, accept: "application/json" },
          redirect: "error", signal: AbortSignal.timeout(12_000),
        });
        return reply.ok
          ? json(res, 200, await reply.json())
          : json(res, reply.status, { error: "gitea_diagnostics_failed" });
      } catch {
        return json(res, 502, { error: "ci_unavailable" });
      }
    }
    if (path === "_vos/hybrag/knowledge-bases" || path === "_vos/hybrag/search") {
      const session = sessionFor(req);
      if (!session) return json(res, 401, { error: "vos_session_required" });
      const search = path.endsWith("/search");
      if (req.method !== (search ? "POST" : "GET")) {
        return json(res, 405, { error: "method_not_allowed" });
      }
      if (req.headers["x-zcode-vos"] !== "1" ||
          (req.headers["sec-fetch-site"] && req.headers["sec-fetch-site"] !== "same-origin") ||
          (search && (!browserOriginAllowed(req) || req.headers["content-type"] !== "application/json"))) {
        return json(res, 403, { error: "invalid_origin_or_content_type" });
      }
      let input;
      if (search) {
        try { input = await readSmallJson(req); }
        catch { return json(res, 400, { error: "invalid_hybrag_query" }); }
        if (!input || typeof input !== "object") return json(res, 400, { error: "invalid_hybrag_query" });
      }
      try {
        const bearer = await getHybragToken(session, session.token);
        if (!bearer) return json(res, 401, { error: "hybrag_identity_unavailable" });
        const result = await queryHybragMention(hybrag, bearer, input);
        if (sessionFor(req)?.record.subject !== session.record.subject) {
          return json(res, 401, { error: "vos_session_required" });
        }
        return json(res, result.status, result.body);
      } catch {
        return json(res, 502, { error: "hybrag_unavailable" });
      }
    }
    if (path === "_vos/album-connection") {
      const session = sessionFor(req);
      if (!session) return json(res, 401, { error: "vos_session_required" });
      const { record } = session;
      if (req.headers["x-zcode-vos"] !== "1" ||
          (req.headers["sec-fetch-site"] && req.headers["sec-fetch-site"] !== "same-origin")) {
        return json(res, 403, { error: "invalid_origin_or_content_type" });
      }
      if (req.method === "GET") {
        return json(res, 200, { manual: Boolean(await readAlbumKey(record)) });
      }
      if (!["POST", "DELETE"].includes(req.method)) return json(res, 405, { error: "method_not_allowed" });
      if (!browserOriginAllowed(req) || (req.method === "POST" && req.headers["content-type"] !== "application/json")) {
        return json(res, 403, { error: "invalid_origin_or_content_type" });
      }
      const body = req.method === "POST" ? await readSmallJson(req).catch(() => null) : null;
      const key = typeof body?.apiKey === "string" ? body.apiKey.trim() : undefined;
      if (req.method === "POST" && (typeof key !== "string" || !/^[A-Za-z0-9_-]{16,256}$/.test(key))) {
        return json(res, 400, { error: "invalid_album_key" });
      }
      const error = await setAlbumKey(record, key ?? null);
      if (error) return json(res, error === "album_key_rejected" ? 403 : 502, { error });
      return json(res, 200, { manual: key !== undefined });
    }
    if (path.startsWith("_vos/ops/")) {
      if (req.method !== "GET" && req.method !== "POST") {
        return json(res, 405, { error: "method_not_allowed" });
      }
      if (req.method === "POST" && (!browserOriginAllowed(req) ||
          req.headers["content-type"] !== "application/json")) {
        return json(res, 403, { error: "invalid_origin_or_content_type" });
      }
      const operation = path.slice("_vos/ops/".length);
      if (!opsRoutes[req.method].has(operation)) return json(res, 404, { error: "not_found" });
      url.pathname = OPS_PATH + "/" + operation;
      return await ops(req, res, url);
    }
    if (req.method !== "GET") return json(res, 405, { error: "method_not_allowed" });
    if (path === "_vos/bridge.js" || path === "" || path === "_vos/help") {
      const lang = url.searchParams.get("lang") === "en" ? "en" : "zh-CN";
      const [type, body] = path === "_vos/bridge.js" ? ["text/javascript", bridge] :
        path === "_vos/help" ? ["text/plain", guides[lang]] : ["text/html", index];
      res.writeHead(200, { "content-type": `${type}; charset=utf-8`, "cache-control": "no-store" });
      return res.end(body);
    }
    const session = sessionFor(req);
    if (!session && path === "api/server-info") return json(res, 401, { error: "vos_session_required" });
    if (path !== "api/server-info" && !/^[\w.@-]+(?:\/[\w.@-]+)*$/.test(path)) {
      return json(res, 404, { error: "not_found" });
    }
    if (path !== "api/server-info") {
      // Keep static assets available while the page exchanges its VOS token.
      // Only immutable distribution files are read. Tenant files use RPC.
      const extension = path.split(".").at(-1);
      const contentType = {
        js: "text/javascript", css: "text/css", png: "image/png", jpg: "image/jpeg",
        webp: "image/webp", svg: "image/svg+xml", ico: "image/x-icon",
        woff: "font/woff", woff2: "font/woff2", wasm: "application/wasm", bcmap: "application/octet-stream",
      }[extension];
      if (!contentType || path.split("/").some(part => part === "." || part === "..")) {
        return json(res, 404, { error: "not_found" });
      }
      const file = join(distribution, "web", path);
      const compressible = path.startsWith("assets/") && (extension === "js" || extension === "css");
      const acceptsGzip = compressible && req.headers["accept-encoding"]?.split(",").some(value => {
        const [name, quality = "q=1"] = value.trim().toLowerCase().split(/\s*;\s*/);
        return name === "gzip" && /^q\s*=\s*(?:0(?:\.\d{0,3})?|1(?:\.0{0,3})?)$/.test(quality)
          && Number(quality.split("=")[1]) > 0;
      });
      const gzip = acceptsGzip
        ? await readFile(file + ".gz").catch(() => undefined)
        : undefined;
      const bytes = gzip ?? await readFile(file).catch(() => undefined);
      if (!bytes) return json(res, 404, { error: "not_found" });
      res.writeHead(200, { "content-type": contentType, "cache-control": "public, max-age=86400",
        "x-content-type-options": "nosniff", ...(compressible && { vary: "Accept-Encoding" }),
        ...(gzip && { "content-encoding": "gzip" }) });
      return res.end(bytes);
    }
    const runtime = await ensureTenant(session.record);
    if (sessionFor(req)?.record.subject !== session.record.subject) {
      return json(res, 401, { error: "vos_session_required" });
    }
    const proxy = transport(runtime, req, "/api/server-info", {}, upstream => {
      res.writeHead(upstream.statusCode, { "content-type": "application/json", "cache-control": "no-store" });
      upstream.pipe(res);
    });
    proxy.on("error", () => json(res, 502, { error: "runtime_unavailable" }));
    proxy.end();
  } catch {
    if (res.headersSent) res.destroy();
    else json(res, 503, { error: "runtime_unavailable" });
  }
});

web.on("upgrade", async (req, socket, head) => {
  socket.on("error", () => socket.destroy());
  if (req.url !== `${base}ws` || !browserOriginAllowed(req)) return socket.destroy();
  const session = sessionFor(req);
  if (!session) return socket.destroy();
  try {
    const runtime = await ensureTenant(session.record);
    const verified = sessionFor(req);
    if (verified?.record.subject !== session.record.subject) return socket.destroy();
    verified.sockets.add(socket);
    socket.once("close", () => verified.sockets.delete(socket));
    const { connection, upgrade, "sec-websocket-key": key, "sec-websocket-version": version,
      "sec-websocket-protocol": protocol } = req.headers;
    const proxy = transport(runtime, req, "/ws", {
      connection, upgrade, "sec-websocket-key": key, "sec-websocket-version": version,
      ...(protocol ? { "sec-websocket-protocol": protocol } : {}),
    });
    proxy.on("response", response => { response.resume(); socket.destroy(); });
    proxy.on("error", () => socket.destroy());
    proxy.on("upgrade", (response, upstream, upstreamHead) => {
      upstream.on("error", () => socket.destroy());
      upstream.on("close", () => socket.destroy());
      socket.on("close", () => upstream.destroy());
      const headers = Object.entries(response.headers).map(([name, value]) => `${name}: ${value}\r\n`).join("");
      socket.write(`HTTP/1.1 101 Switching Protocols\r\n${headers}\r\n`);
      if (upstreamHead.length) socket.write(upstreamHead);
      if (head.length) upstream.write(head);
      upstream.pipe(socket).pipe(upstream);
    });
    proxy.end();
  } catch {
    socket.destroy();
  }
});

const inferencePaths = new Set(["/v1/chat/completions", "/v1/responses", "/v1/messages"]);
const hybragWritePaths = /^\/api\/v1\/(?:knowledge-search|sessions|knowledge-chat\/[a-zA-Z0-9_-]+)$/;
const hybragReadPaths = /^\/api\/v1\/(?:knowledge-bases(?:\/[a-zA-Z0-9_-]+(?:\/knowledge(?:\/folders)?)?)?|knowledge\/[a-zA-Z0-9_-]+(?:\/preview)?|chunks\/[a-zA-Z0-9_-]+|models)$/;

async function getHybragToken(runtime, vosToken) {
  const cached = runtime.hybragExchange;
  if (cached?.vosToken === vosToken && cached.expires > Date.now()) return cached.promise;
  const exchange = {
    vosToken,
    expires: Date.now() + 300_000,
    promise: (async () => {
      const response = await fetch(`${hybrag}/api/v1/auth/vos-token-exchange`, {
        method: "POST",
        headers: { authorization: `Bearer ${vosToken}`, accept: "application/json" },
        redirect: "error",
        signal: AbortSignal.timeout(25_000),
      });
      if ([401, 403].includes(response.status)) return undefined;
      if (!response.ok) throw new Error("HybRAG token exchange failed");
      const { token } = await response.json();
      return typeof token === "string" && token ? token : undefined;
    })(),
  };
  runtime.hybragExchange = exchange;
  try {
    return await exchange.promise;
  } finally {
    // Failed exchanges should be retried on the next request.
    const token = await exchange.promise.catch(() => undefined);
    if (!token && runtime.hybragExchange === exchange) delete runtime.hybragExchange;
  }
}

const capabilities = createServer(async (req, res) => {
  try {
    const key = req.headers.authorization?.replace(/^Bearer /, "") ?? req.headers["x-api-key"];
    const runtime = [...tenants.values()].find(tenant => tenant.key === key);
    if (req.url === "/openmail") {
      if (!runtime || !upstreamSession(runtime)) return json(res,401,{error:"vos_session_required"});
      return await mail(req,res,"_vos/mail/rpc",runtime.record);
    }
    const url = new URL(req.url, "http://localhost");
    const schedulerOcr = req.method === "POST" && url.pathname === "/v1/ocr";
    const schedulerModel = (req.method === "GET" && url.pathname === "/v1/models") ||
      (req.method === "POST" && inferencePaths.has(url.pathname));
    const browser = runtime && upstreamSession(runtime);
    if (req.method === "GET" && url.pathname === "/reimbursement/app-link") {
      const origin = browser?.origin ?? runtime?.vosOrigin;
      if (browser?.origin) runtime.vosOrigin = browser.origin;
      return origin
        ? json(res, 200, { url: new URL("/#/app/app-drawer/com.ictrek.zcode/zcode", origin).href })
        : json(res, 401, { error: "vos_session_required" });
    }
    let token = browser?.token;
    if (!token && runtime && (schedulerModel || schedulerOcr)) {
      try {
        token = await inferenceAuth.tokenFor(runtime.record.subject);
      } catch {
        return json(res, 503, { error: "vos_token_refresh_unavailable" });
      }
    }
    if (!token) {
      return json(res, 401, {
        error: "vos_session_required",
        language: runtime?.record.locale,
      });
    }
    if (url.pathname.startsWith("/ops-agent/")) {
      const taskId = req.headers["x-zcode-session"];
      if (typeof taskId !== "string" || !/^[a-zA-Z0-9_-]{1,128}$/.test(taskId)) {
        return json(res, 400, { error: "invalid-session-id" });
      }
      const subject = runtime.record.subject;
      const sid = ops.conversationOwner(subject, taskId);
      const session = sessions.get(sid);
      if (!session || session.expires <= Date.now() || session.record.subject !== subject) {
        return json(res, 403, { error: "conversation-grant-required" });
      }
      url.pathname = OPS_PATH + url.pathname.slice("/ops-agent".length);
      return await ops(req, res, url, { sessionId: taskId, session: { sid, subject, token: session.token } });
    }
    let destination;
    let upstreamBearer = token;
    let streamableMcp = false;
    let albumKey;
    if (req.method === "GET" && url.pathname === "/v1/models") {
      const payload = await fetch(`${scheduler}/api/v1/models`, {
        headers: { authorization: `Bearer ${token}` }, signal: AbortSignal.timeout(15_000), redirect: "error",
      });
      if (!payload.ok) return json(res, payload.status, { error: "scheduler_catalog_failed" });
      return json(res, 200, { data: schedulerModels(await payload.json()) });
    }
    if (req.method === "GET" && url.pathname.startsWith("/v1/audio/")) {
      const result = await discoverVoice(url.pathname, token);
      if (!result) return json(res, 404, { error: "capability_not_found" });
      return json(res, result.status, result.body);
    }
    if (req.method === "POST" && url.pathname.startsWith("/v1/audio/")) {
      const target = voiceTranscriptionTarget(url.pathname, req.headers);
      if (!target) return json(res, 404, { error: "capability_not_found" });
      if (target.error) return json(res, target.status, { error: target.error });
      destination = target.destination;
    } else if (schedulerOcr) {
      const contentType = req.headers["content-type"] ?? "";
      if (!/^multipart\/form-data\s*;/i.test(contentType)) return json(res, 415, { error: "ocr_multipart_required" });
      const length = Number(req.headers["content-length"]);
      if (!Number.isSafeInteger(length) || length < 1) return json(res, 411, { error: "content_length_required" });
      if (length > 12 * 1024 * 1024) return json(res, 413, { error: "ocr_image_too_large" });
      destination = scheduler + "/v1/ocr";
    } else if (req.method === "POST" && inferencePaths.has(url.pathname)) {
      destination = `${scheduler}${url.pathname}${url.search}`;
    } else if (url.pathname === "/mcphub/mcp" && ["POST", "GET", "DELETE"].includes(req.method)) {
      destination = `${mcphub}/mcp`;
      streamableMcp = true;
    } else if (url.pathname.startsWith("/garm/") || url.pathname.startsWith("/gitea/")) {
      const target = ciRoute(url, req.method);
      if (!target) return json(res, 404, { error: "capability_not_found" });
      if (target.app === "garm") {
        const { status, body } = await queryGarm(target, token);
        return json(res, status, body);
      }
      destination = target.destination;
      streamableMcp = target.streamableMcp === true;
    } else if (url.pathname.startsWith("/hybrag/")) {
      const path = url.pathname.slice("/hybrag".length);
      if (!((req.method === "GET" && hybragReadPaths.test(path)) ||
        (req.method === "POST" && hybragWritePaths.test(path)))) {
        return json(res, 404, { error: "capability_not_found" });
      }
      upstreamBearer = await getHybragToken(runtime, token);
      if (!upstreamBearer) return json(res, 401, { error: "hybrag_identity_unavailable" });
      destination = `${hybrag}${path}${url.search}`;
    } else {
      const app = await vosAppTarget(url, req.method, runtime, token);
      if (!app) return json(res, 404, { error: "capability_not_found" });
      if (url.pathname === "/v-lens/api/invoices/extract") {
        const length = Number(req.headers["content-length"]);
        if (!Number.isSafeInteger(length) || length < 1) return json(res, 411, { error: "content_length_required" });
        if (length > 12 * 1024 * 1024) return json(res, 413, { error: "invoice_too_large" });
      }
      if (app.error) return json(res, app.status, { error: app.error });
      destination = app.destination;
      streamableMcp = app.streamableMcp === true;
      if (app.usePlatformBearer === false) upstreamBearer = undefined;
      albumKey = app.albumKey;
    }
    const carriesBody = req.method === "POST" || req.method === "PUT" || req.method === "PATCH";
    const mcpHeaders = Object.fromEntries(
      ["mcp-session-id", "mcp-protocol-version", "last-event-id"]
        .flatMap(name => streamableMcp && typeof req.headers[name] === "string" ? [[name, req.headers[name]]] : []),
    );
    const abort = new AbortController();
    res.on("close", () => abort.abort());
    const response = await fetch(destination, {
      method: req.method, redirect: "error",
      headers: {
        ...(upstreamBearer ? { authorization: `Bearer ${upstreamBearer}` } : {}),
        ...(albumKey ? { "x-api-key": albumKey } : {}),
        ...mcpHeaders,
        ...(streamableMcp ? { accept: req.headers.accept ?? "application/json, text/event-stream" } : {}),
        ...(carriesBody ? { "content-type": req.headers["content-type"] ?? "application/json" } : {}),
        ...(schedulerOcr && req.headers["x-vscheduler-auto-local-only"] === "true" ? { "x-vscheduler-auto-local-only": "true" } : {}),
        ...(req.headers["if-match"] ? { "if-match": req.headers["if-match"] } : {}),
        ...(req.headers["anthropic-version"] ? { "anthropic-version": req.headers["anthropic-version"] } : {}),
        ...(req.headers["anthropic-beta"] ? { "anthropic-beta": req.headers["anthropic-beta"] } : {}),
      },
      ...(carriesBody ? { body: req, duplex: "half" } : {}),
      signal: streamableMcp ? abort.signal : AbortSignal.any([abort.signal, AbortSignal.timeout(300_000)]),
    });
    const reply = {
      "content-type": response.headers.get("content-type") ?? "application/json", "cache-control": "no-store",
    };
    for (const name of ["content-disposition", "etag", "last-modified"]) {
      const value = response.headers.get(name);
      if (value) reply[name] = value;
    }
    if (schedulerOcr) {
      for (const name of ["x-vscheduler-auto-model", "x-vscheduler-auto-decision-id"]) {
        const value = response.headers.get(name);
        if (value) reply[name] = value;
      }
    }
    if (streamableMcp) {
      for (const name of ["mcp-session-id", "mcp-protocol-version"]) {
        const value = response.headers.get(name);
        if (value) reply[name] = value;
      }
    }
    res.writeHead(response.status, reply);
    if (response.body) await pipeline(Readable.fromWeb(response.body), res);
    else res.end();
  } catch {
    if (res.headersSent) res.destroy();
    else json(res, 502, { error: "capability_upstream_failed" });
  }
});
capabilities.listen(internalPort, "127.0.0.1");
web.listen(8080, "0.0.0.0");
