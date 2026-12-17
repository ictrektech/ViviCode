// Run with Electron and an isolated --user-data-dir, never a personal profile.
const { app, BrowserWindow, dialog } = require("electron");
const assert = require("node:assert/strict");
const { X509Certificate } = require("node:crypto");
const { readFileSync, realpathSync } = require("node:fs");
const { createServer } = require("node:https");
const { once } = require("node:events");
const { join } = require("node:path");

async function exercise() {
  const dir = process.env.VIVI_TEST_CERT_DIR;
  assert.ok(dir && realpathSync(app.getPath("userData")) === realpathSync(join(dir, "profile")));
  const credentials = (name) => ({
    key: readFileSync(join(dir, name + ".key")),
    cert: readFileSync(join(dir, name + ".crt")),
  });
  const initial = credentials("initial");
  const digest = new X509Certificate(initial.cert).fingerprint256;
  const server = createServer(initial, (request, response) => {
    if (request.url === "/v1000/user/login") {
      assert.equal(request.method, "POST");
      response.writeHead(200, { "Content-Type": "application/json" }).end(JSON.stringify({ data: { access_token: "fixture" } }));
      return;
    }
    if (request.url !== "/ping") {
      assert.equal(request.headers.authorization, "Bearer fixture");
      response.writeHead(200, { "Content-Type": "application/json" }).end('{"data":[],"models":[]}');
      return;
    }
    assert.equal(request.headers.authorization, undefined);
    response.writeHead(200, { Connection: "close" }).end("OK");
  });
  server.listen(0, "127.0.0.1");
  await once(server, "listening");
  try {
    const { showVosHosts } = await import("../../packages/desktop/build/vivicode-vos/vivi-vos-hosts.mjs");
    showVosHosts();
    const page = BrowserWindow.getAllWindows()[0].webContents;
    await once(page, "did-finish-load");
    const request = (command, data = {}) =>
      page.executeJavaScript(`window.viviVos.request(${JSON.stringify(command)}, ${JSON.stringify(data)})`);
    const host = { origin: "127.0.0.1:" + server.address().port, username: "fixture", password: "fixture" };
    await assert.rejects(request("save", {origin:host.origin}), /valid VOS credentials/);
    await assert.rejects(request("save", {...host, password:""}), /VOS_LOGIN_REQUIRED/);
    let prompts = 0;
    dialog.showMessageBox = async (_, options) => {
      assert.ok(options.detail.includes(digest));
      assert.ok(options.detail.includes(host.origin));
      assert.equal(options.defaultId, 0);
      return { response: prompts++ === 0 ? 0 : 1 };
    };
    await assert.rejects(request("save", host), /VOS_TRUST_CANCELLED/);
    assert.deepEqual(await request("list"), []);
    const [entry] = await request("save", host);
    assert.equal(entry.pin, digest.replaceAll(":", "").toLowerCase());
    assert.equal((await request("save", host))[0].id, entry.id);
    assert.equal((await request("probe", { id: entry.id })).online, true);
    server.setSecureContext(credentials("replacement"));
    await assert.rejects(request("save", host), /VOS_PIN_MISMATCH/);
    assert.equal((await request("list"))[0].pin, entry.pin);
    assert.equal(prompts, 2);
    console.log("VOS certificate cancellation, trust, reconnect and rotation passed");
  } finally {
    server.close();
  }
}

app.whenReady().then(exercise).then(() => app.exit(0)).catch((error) => {
  console.error(error);
  app.exit(1);
});
