import assert from "node:assert/strict";
import test from "node:test";
import { startVosAsrBridge } from "../../packages/desktop/build/vivicode-vos/vivi-vos-asr.mjs";
import { vosOrigin, vosRequest } from "../../packages/desktop/build/vivicode-vos/vivi-vos-client.mjs";
import { vosLifecycleRequest } from "../../packages/desktop/build/vivicode-vos/vivi-vos-apps.mjs";

test("LAN VOS connections validate origin and disallow forwarding credentials to redirects", async () => {
  const origin = vosOrigin("192.168.1.35");
  assert.equal(origin, "https://192.168.1.35:1180");
  assert.throws(() => vosOrigin("http://192.168.1.35"));
  let calls = 0;
  const transport = async (url, options) => {
    calls++;
    assert.equal(url, origin + "/v1000/app/list");
    assert.equal(options.redirect, "error");
    assert.equal(options.headers.get("authorization"), "Bearer stub");
    return Response.json({ code: 0 });
  };
  await vosRequest(transport, origin, "/v1000/app/list", { token: "stub" });
  await assert.rejects(vosRequest(transport, origin, "/\\example.com/api", { token: "stub" }));
  assert.equal(calls, 1);
});

test("the selected LAN model owns the transcription request", async (t) => {
  const configured = [{ id: "host-a", name: "Host A", password: "os-encrypted" }, { id: "host-b", name: "Host B", password: "os-encrypted" }];
  const sent = [];
  const relay = await startVosAsrBridge({
    hosts: async () => configured,
    request: async (host, path, options) => {
      assert.match(path, /^\/api\/com\.ictrek\.v-scheduler\//u);
      if (!options) return Response.json({ models: [{ id: "a:transcribe", kind: "asr" }, { id: "text-only", kind: "chat" }] });
      sent.push(host.id);
      assert.equal(options.body.get("model"), "a:transcribe");
      return Response.json({ text: "LAN transcription" });
    },
  });
  t.after(relay.close);
  const models = relay.origin + "/v1/audio/models";
  assert.equal((await fetch(models)).status, 401);
  const headers = { authorization: "Bearer " + relay.key };
  const reply = await (await fetch(models, { headers })).json();
  assert.deepEqual(reply.data.map((model) => model.id), ["host-a:a:transcribe", "host-b:a:transcribe"]);
  const audio = new FormData();
  audio.set("model", "host-b:a:transcribe");
  audio.set("file", new Blob(["synthetic audio"], { type: "audio/wav" }), "clip.wav");
  const transcription = await fetch(relay.origin + "/v1/audio/transcriptions", { method: "POST", headers, body: audio });
  assert.deepEqual(await transcription.json(), { text: "LAN transcription" });
  assert.deepEqual(sent, ["host-b"]);
});

test("desktop uninstall keeps persistent VOS data", () => {
  assert.deepEqual(vosLifecycleRequest("uninstall", { appId: "com.ictrek.zcode", remove_data: true }), {
    path: "/v1000/app/uninstall_async", json: { app_id: "com.ictrek.zcode", remove_data: false },
  });
});

test("Computer Use stays disabled outside the authorized desktop driver and after stop", async () => {
  const { createComputerUseRuntime } = await import("../../packages/zcode-cua/index.js");
  const context = { sessionId: "local-test", runtimeScope: "main", workspaceKey: "test" };
  const call = (runtime, toolName, scope = context) => runtime.execute({ toolName, context: scope });
  assert.equal((await call(createComputerUseRuntime(), "list_apps")).isError, true);
  const controlled = createComputerUseRuntime({
    driver: "open-source",
    loadDriver: async () => { assert.fail("a stopped or disallowed session must not load the native driver"); },
  });
  assert.equal((await call(controlled, "list_apps", { ...context, runtimeScope: "subagent" })).isError, true);
  const stop = call(controlled, "stop_computer_control");
  const list = call(controlled, "list_apps");
  assert.notEqual((await stop).isError, true);
  assert.equal((await list).isError, true);
  await controlled.dispose();
});

test("the LAN chat catalog keeps model requests on the selected host", async (t) => {
  const hostA = { id: "aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa", name: "Host A", password: "fixture" };
  const hostB = { id: "bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb", name: "Host B", password: "fixture" };
  const forwarded = [];
  const relay = await startVosAsrBridge({
    hosts: async () => [hostA, hostB],
    request: async (host, path, options) => {
      if (path.endsWith("/api/v1/models")) {
        return Response.json({ models: [
          { id: "auto", kind: "chat", endpoints: ["chat/completions"] },
          { id: host.id, endpoints: ["messages"], capabilities: ["vision"] },
          { id: "asr", kind: "asr" },
        ] });
      }
      assert.equal(path, "/api/com.ictrek.v-scheduler/v1/messages");
      forwarded.push({ host: host.id, model: JSON.parse(options.body).model });
      return new Response("data: complete\n\n", { headers: { "content-type": "text/event-stream" } });
    },
  });
  t.after(relay.close);
  const headers = { authorization: "Bearer " + relay.key };
  const { data } = await (await fetch(relay.origin + "/v1/chat/providers", { headers })).json();
  assert.deepEqual(data.map((host) => host.models.map((model) => model.id)), [
    ["auto", hostA.id], ["auto", hostB.id],
  ]);

  const url = relay.origin + "/_vivicode/scheduler/" + hostB.id + "/v1/messages?beta=true";
  const prompt = (model) => fetch(url, {
    method: "POST",
    headers: { "x-api-key": relay.key, "content-type": "application/json" },
    body: JSON.stringify({ model, stream: true }),
  });
  assert.equal((await prompt(hostA.id)).status, 404);
  const response = await prompt(hostB.id);
  assert.equal(response.headers.get("content-type"), "text/event-stream");
  assert.equal(await response.text(), "data: complete\n\n");
  assert.deepEqual(forwarded, [{ host: hostB.id, model: hostB.id }]);
});

test("auto stays selectable with a mixed OCR and chat catalog", async () => {
  const { schedulerModels } = await import("../../packages/desktop/build/vivicode-vos/vivi-vos-chat.mjs");
  const mixed = { kind: "chat", endpoints: ["chat/completions", "ocr"], capabilities: ["ocr"] };
  const models = schedulerModels({ models: [
    { ...mixed, id: "auto" },
    { ...mixed, id: "ocr-only" },
    { kind: "asr", id: "speech" },
  ] });
  assert.deepEqual(models.map((model) => model.id), ["auto"]);
});

test("a network handoff retries one read, never a login or certificate failure", async () => {
  const origin = vosOrigin("192.168.1.35");
  let calls = 0;
  const transport = async () => {
    calls++;
    if (calls !== 2) throw new Error("net::ERR_NETWORK_CHANGED");
    return Response.json({ code: 0 });
  };
  await vosRequest(transport, origin, "/ping");
  assert.equal(calls, 2);
  await assert.rejects(vosRequest(transport, origin, "/v1000/user/login", { json: {} }));
  assert.equal(calls, 3);
  await assert.rejects(vosRequest(async () => {
    calls++;
    throw new Error("net::ERR_CERT_AUTHORITY_INVALID");
  }, origin, "/ping"));
  assert.equal(calls, 4);
});

test("Electron AbortError retries only when the read deadline elapsed", async (t) => {
  const origin = vosOrigin("192.168.1.35");
  let calls = 0;
  t.mock.method(AbortSignal, "timeout", () => ++calls === 1 ? AbortSignal.abort() : new AbortController().signal);
  const transport = async (_url, { signal }) => {
    signal.throwIfAborted();
    return Response.json({ code: 0 });
  };
  await vosRequest(transport, origin, "/ping");
  assert.equal(calls, 2);
  await assert.rejects(vosRequest(async () => {
    throw new DOMException("cancelled", "AbortError");
  }, origin, "/ping"));
  assert.equal(calls, 3);
});

test("auto tool replies retain the agent session only on the same host", async (t) => {
  const hosts = ["a", "b"].map((letter) => ({ id: letter.repeat(36), password: "fixture" }));
  const seen = [];
  const relay = await startVosAsrBridge({
    hosts: async () => hosts,
    request: async (_host, path, options) => {
      if (path.endsWith("/models")) return Response.json({ models: [{ id: "auto", kind: "chat" }] });
      seen.push(options.headers["x-vscheduler-session-id"]);
      return Response.json({ choices: [] });
    },
  });
  t.after(relay.close);
  for (const [host, session, role] of [[0, "one", "user"], [0, "one", "tool"], [1, "one", "user"], [0, "two", "user"]]) {
    const url = relay.origin + "/_vivicode/scheduler/" + hosts[host].id + "/v1/chat/completions";
    const response = await fetch(url, {
      method: "POST",
      headers: { authorization: "Bearer " + relay.key, "x-session-id": session },
      body: JSON.stringify({ model: "auto", messages: [{ role, content: "test" }] }),
    });
    assert.equal(response.status, 200);
    await response.json();
  }
  assert.match(seen[0], /^[a-f0-9]{64}$/);
  assert.equal(seen[0], seen[1]);
  assert.equal(new Set(seen).size, 3);
});
