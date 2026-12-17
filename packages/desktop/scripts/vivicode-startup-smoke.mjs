import { mkdtemp, readFile, rm } from "node:fs/promises";
import { join } from "node:path";
import { spawn, spawnSync } from "node:child_process";
import { chromium, _electron as electron } from "playwright-core";

const home = await mkdtemp(join(process.env.RUNNER_TEMP, "vivicode-empty-"));
let app;
let child;
try {
  const env = {
    PATH: process.env.PATH,
    TMPDIR: process.env.RUNNER_TEMP,
    HOME: home,
    ZCODE_DESKTOP_HOME_DIR: home,
    ZCODE_DESKTOP_USER_DATA_DIR: join(home, "profile"),
  };
  let page;
  if (process.platform === "win32") {
    // The Windows package disables Node inspector arguments. Drive the renderer only.
    child = spawn(process.argv[2], ["--remote-debugging-address=127.0.0.1", "--remote-debugging-port=0"], {
      env: {
        ...env, SystemRoot: process.env.SystemRoot, ComSpec: process.env.ComSpec,
        USERPROFILE: home, APPDATA: join(home, "AppData", "Roaming"),
        LOCALAPPDATA: join(home, "AppData", "Local"), TEMP: home, TMP: home,
      },
      stdio: ["ignore", "ignore", "pipe"],
    });
    const endpoint = await new Promise((resolve, reject) => {
      const timer = setTimeout(() => reject(new Error("Renderer did not start")), 60000);
      timer.unref();
      // GUI executables may not inherit a console on the Windows runner.
      const poll = setInterval(async () => {
        const file = join(env.ZCODE_DESKTOP_USER_DATA_DIR, "DevToolsActivePort");
        const lines = await readFile(file, "utf8").catch(() => "");
        const [port, path] = lines.trim().split(/\r?\n/);
        if (/^\d+$/.test(port) && /^\/devtools\/browser\/[a-f0-9-]+$/.test(path)) {
          clearTimeout(timer);
          clearInterval(poll);
          resolve("ws://127.0.0.1:" + port + path);
        }
      }, 250);
      poll.unref();
      child.once("error", reject);
      child.once("exit", code => reject(new Error("Exited before renderer startup: " + code)));
      let buffer = "";
      child.stderr.on("data", chunk => {
        buffer = (buffer + chunk).slice(-4096);
        const match = buffer.match(/DevTools listening on (ws:\/\/127[.]0[.]0[.]1:\d+\/devtools\/browser\/[a-f0-9-]+)\s/);
        if (match) {
          clearInterval(poll);
          clearTimeout(timer);
          resolve(match[1]);
        }
      });
    });
    app = await chromium.connectOverCDP(endpoint);
    const context = app.contexts()[0];
    page = context.pages()[0] ?? await context.waitForEvent("page", { timeout: 60000 });
  } else {
    app = await electron.launch({ executablePath: process.argv[2], env, timeout: 60000 });
    page = await app.firstWindow({ timeout: 60000 });
  }
  const login = page.getByTestId("oauth-login-button");
  const workspace = page.getByTestId("sidebar");
  // The optional first-run preferences wizard can be dismissed with Escape.
  const deadline = Date.now() + 90000;
  while (!(await workspace.isVisible()) && !(await login.isVisible()) && Date.now() < deadline) {
    await page.keyboard.press("Escape");
    await page.waitForTimeout(500);
  }
  await workspace.or(login).first().waitFor({ state: "visible", timeout: 5000 });
  if (await login.isVisible()) throw new Error("Official login blocked empty-profile startup");
  await page.getByTestId("login-trigger").click({ timeout: 15000 });
  await page.getByTestId("login-menu-item").click({ timeout: 15000 });
  await page.getByTestId("settings-page").waitFor({ state: "visible", timeout: 15000 });
  if (await login.isVisible()) throw new Error("Model settings redirected to official login");
  await page.getByTestId("model-provider-add-provider-button").click({ timeout: 15000 });
  await page.getByTestId(/^model-provider-template-item-(?!custom$).+/).first().waitFor({ timeout: 15000 });
  await page.getByTestId("model-provider-template-item-custom").click({ timeout: 15000 });
  await page.getByTestId("model-provider-base-url-input").first().waitFor({ timeout: 15000 });
  if (await login.isVisible()) throw new Error("Custom provider setup required an official account");
  console.log("Preset and custom provider setup available without a VOS host");
  console.log("Empty profile entered workspace and opened model settings without Z.AI login");
} finally {
  await app?.close();
  if (child?.pid && child.exitCode === null) {
    spawnSync("taskkill.exe", ["/PID", String(child.pid), "/T", "/F"], { stdio: "ignore" });
  }
  await rm(home, { recursive: true, force: true, maxRetries: 5 });
}
