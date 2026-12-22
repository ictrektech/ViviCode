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
    const workspace = new BrowserWindow({ width: 1100, height: 760 });
    const panel = '<section data-settings-panel-frame style="position:fixed;inset:0 0 0 240px"></section>';
    await workspace.loadURL("data:text/html," + encodeURIComponent(panel));
    await showVosHosts();
    assert.equal(BrowserWindow.getAllWindows().length, 1);
    assert.equal(workspace.contentView.children.length, 1);
    const view = workspace.contentView.children[0];
    assert.equal(view.getBounds().x, 240);
    const page = view.webContents;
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
    assert.equal(entry.sshUser, "");
    assert.equal(entry.hasSavedSsh, false);
    const { Server, utils } = require("node:module").createRequire(join(__dirname, "../../packages/desktop/package.json"))("ssh2");
    const key = require("node:crypto").generateKeyPairSync("rsa", { modulusLength: 2048 }).privateKey.export({type:"pkcs1",format:"pem"});
    const identity = require("node:crypto").generateKeyPairSync("rsa", { modulusLength: 2048 }).privateKey;
    const publicKey = utils.parseKey(identity.export({type:"pkcs1",format:"pem"})).getPublicSSH();
    const keyFile = join(dir, "id_fixture");
    require("node:fs").writeFileSync(keyFile, identity.export({type:"pkcs1",format:"pem",cipher:"aes-256-cbc",passphrase:"fixture"}), {mode:0o600});
    const local = new Server({hostKeys:[key]}, client => {
      client.on("authentication", ctx => {
        if (ctx.username === "fixture-ssh" && ctx.method === "password" && ctx.password === "fixture-ssh-secret") ctx.accept();
        else if (ctx.username === "fixture-ssh" && ctx.method === "publickey" && ctx.key.data.equals(publicKey)) ctx.accept();
        else ctx.reject();
      });
    });
    local.listen(0, "127.0.0.1");
    await once(local, "listening");
    const trust = dialog.showMessageBox;
    try {
      const id = entry.id;
      await request("save", {...host, sshUser:"fixture-ssh", sshPort:local.address().port});
      dialog.showMessageBox = async (_, options) => {
        assert.ok(options.detail.includes("fixture-ssh@127.0.0.1:" + local.address().port));
        assert.ok(options.detail.includes("SHA256:"));
        return { response:1 };
      };
      dialog.showOpenDialog = async () => ({canceled:true,filePaths:[]});
      assert.equal(await request("pick-ssh-key"), null);
      dialog.showOpenDialog = async () => ({canceled:false,filePaths:[keyFile+".pub"]});
      await assert.rejects(request("pick-ssh-key"), /\.pub/);
      dialog.showOpenDialog = async () => ({canceled:false,filePaths:[keyFile]});
      const displayed = await page.executeJavaScript(`(async () => {
        const method = document.querySelector('[name=sshAuth]');
        method.value = "key";
        method.dispatchEvent(new Event("change"));
        const button = document.getElementById("choose-key");
        if (button.closest("[hidden]")) throw new Error("Missing key selector");
        button.click();
        for (let i=0; i<100 && button.disabled; i++) await new Promise(resolve=>setTimeout(resolve,20));
        const name = document.getElementById("key-name").textContent;
        method.value = "password";
        method.dispatchEvent(new Event("change"));
        return [name, document.getElementById("key-field").hidden, document.getElementById("key-name").textContent];
      })()`);
      assert.equal(displayed[0], "id_fixture");
      assert.equal(displayed[1], true);
      assert.notEqual(displayed[2], "id_fixture");
      const picked = await request("pick-ssh-key");
      assert.deepEqual(Object.keys(picked).sort(), ["id","name"]);
      assert.equal(picked.name, "id_fixture");
      await assert.rejects(request("check-ssh", {id,key:true,keyId:keyFile}));
      assert.equal(await request("check-ssh", {id,key:true,keyId:picked.id,password:"fixture"}), true);
      await assert.rejects(request("check-ssh", {id,key:true,keyId:picked.id,password:"fixture"}));
      await request("disconnect-ssh", {id});
      assert.equal(await request("check-ssh", {id,password:"fixture-ssh-secret",remember:true}), true);
      assert.equal((await request("disconnect-ssh", {id}))[0].hasSavedSsh, true);
      assert.ok(!readFileSync(join(dir,"profile","vivi-vos-hosts.json"),"utf8").includes("fixture-ssh-secret"));
      assert.equal(await request("check-ssh", {id,saved:true}), true);
      assert.equal((await request("forget-ssh", {id}))[0].hasSavedSsh, false);
    } finally {
      dialog.showMessageBox = trust;
      local.close();
    }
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
