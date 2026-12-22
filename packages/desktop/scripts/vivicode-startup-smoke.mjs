import { verifyComputerUse } from "./vivicode-cua-smoke.mjs";
import { mkdir, mkdtemp, readFile, readdir, rm } from "node:fs/promises";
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
    await mkdir(join(env.ZCODE_DESKTOP_USER_DATA_DIR, "session"), {recursive:true});
    const windows = Object.fromEntries(Object.entries(process.env).filter(([key]) =>
      /^(?:systemroot|systemdrive|windir|comspec|username|userdomain|userprofile|appdata|localappdata|programdata|programfiles.*|commonprogramfiles.*|public|allusersprofile|homedrive|homepath|pathext|processor_architecture|number_of_processors|psmodulepath|os)$/i.test(key)));
    child = spawn(process.argv[2], ["--remote-debugging-address=127.0.0.1", "--remote-debugging-port=0"], {
      env: {
        ...windows, ...env, TEMP: home, TMP: home, ELECTRON_ENABLE_LOGGING: "1",
      },
      stdio: ["ignore", "ignore", "pipe"],
    });
    const endpoint = await new Promise((resolve, reject) => {
      const timer = setTimeout(() => reject(new Error("Renderer did not start")), 60000);
      timer.unref();
      // GUI executables may not inherit a console on the Windows runner.
      const poll = setInterval(async () => {
        const file = join(env.ZCODE_DESKTOP_USER_DATA_DIR, "session", "DevToolsActivePort");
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
    // Wait for the packaged renderer, not a transient Chromium startup context.
    const origin = "http://" + new URL(endpoint).host;
    const until = Date.now() + 100000;
    let targets = [];
    while (child.exitCode === null && Date.now() < until) {
      targets = await fetch(origin + "/json/list").then(r => r.json()).catch(() => []);
      if (targets.some(t => t.type === "page" && t.url.startsWith("file:"))) break;
      await new Promise(resolve => setTimeout(resolve, 500));
    }
    console.log("Windows targets", targets.map(t => [t.type, t.url.split(":")[0]]), "exit", child.exitCode);
    app = await chromium.connectOverCDP(endpoint, { timeout: 15000 });
    page = app.contexts().flatMap(c => c.pages()).find(p => p.url().startsWith("file:"));
    if (!page) throw new Error("No packaged Windows workspace renderer");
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
  await login.waitFor({ state: "visible", timeout: 15000 });
  await page.getByTestId("dismiss-optional-login").click({ timeout: 15000 });
  await workspace.waitFor({ state: "visible", timeout: 15000 });
  await page.getByTestId("task-settings-button").click({ timeout: 15000 });
  await page.getByTestId("settings-page").waitFor({ state: "visible", timeout: 15000 });
  if (await login.isVisible()) throw new Error("Model settings redirected to official login");
  const checkSelection = async (section) => {
    await page.waitForFunction((expected) => {
      const selected = document.querySelectorAll('[data-settings-section-nav][aria-current="page"]');
      return selected.length === 1 && selected[0].dataset.settingsSectionNav === expected;
    }, section, { timeout: 10000 });
  };
  // 从外观进入桌面控制，再点同一个普通分区，必须真正移除原生面板。
  const appearance = page.getByTestId("settings-section-nav-appearance");
  await appearance.click({ timeout: 10000 });
  await checkSelection("appearance");
  const nextPane = page.context().waitForEvent("page", { timeout: 15000 });
  await page.locator('[data-settings-section-nav="mini"]').click({ timeout: 10000 });
  const embedded = await nextPane;
  await embedded.getByRole("button", { name: "Freefall", exact: true }).click({ timeout: 20000 });
  await checkSelection("mini");
  const removed = embedded.waitForEvent("close", { timeout: 10000 });
  await appearance.click({ timeout: 10000 });
  await removed;
  await checkSelection("appearance");
  console.log("Desktop settings selection and native view teardown passed");
  if (process.env.TARGET_ARCH === "arm64" && process.platform === "darwin") {
    // Only the isolated empty profile is captured. Never start OAuth or fill credentials.
    for (const locale of ["zh-CN", "en-US"]) {
      const capture = async name => {
        await page.waitForTimeout(400);
        await page.screenshot({ path: join(process.env.RUNNER_TEMP, "guide", locale + "-" + name + ".png") });
      };
      await page.getByTestId("settings-section-nav-general").click({ timeout: 10000 });
      await page.getByTestId("settings-locale-select-trigger").click({ timeout: 10000 });
      await page.getByTestId("settings-locale-select-item-" + locale).click({ timeout: 10000 });
      await page.getByTestId("settings-section-nav-computerUse").click({ timeout: 10000 });
      await capture("control");
      const pane = app.context().waitForEvent("page", { timeout: 15000 });
      await page.getByText("MiniSkydive / Freefall", { exact: true }).first().click({ timeout: 10000 });
      const controls = await pane;
      const engines = controls.getByRole("group", {
        name: locale === "zh-CN" ? "控制引擎" : "Control engine",
        exact: true,
      });
      await engines.getByRole("button", { name: "Freefall", exact: true }).click({ timeout: 20000 });
      await engines.getByRole("button", { name: "Freefall", exact: true, pressed: true }).waitFor({ timeout: 10000 });
      await checkSelection("mini");
      await capture("settings-nav");
      await controls.screenshot({ path: join(process.env.RUNNER_TEMP, "guide", locale + "-engines.png") });
      await page.getByTestId("settings-section-nav-general").click({ timeout: 10000 });
      await checkSelection("general");
      await page.bringToFront();
      await page.getByTestId("settings-back-button").click({ timeout: 10000 });
      await page.getByTestId("login-trigger").click({ timeout: 10000 });
      await page.getByTestId("login-menu-item").waitFor({ timeout: 10000 });
      await capture("account");
      await page.getByTestId("login-menu-item").click({ timeout: 10000 });
      await login.waitFor({ state: "visible", timeout: 15000 });
      await capture("login");
      await page.getByTestId("dismiss-optional-login").click({ timeout: 10000 });
      await page.getByTestId("task-settings-button").click({ timeout: 10000 });
    }
  }
  if (process.platform === "darwin") {
    const status = await page.evaluate(() => window.zcode.executeDesktopCommand("getMacControlPermissions"));
    if (!["granted", "denied"].includes(status?.accessibility) ||
        !["granted", "denied", "unknown"].includes(status?.screenRecording)) {
      throw new Error("Missing native macOS permission status");
    }
    await app.evaluate(({ shell }) => {
      const open = shell.openExternal.bind(shell);
      globalThis.openedPrivacyPanes = [];
      shell.openExternal = async (url, options) => {
        await open(url, options);
        globalThis.openedPrivacyPanes.push(url);
      };
    });
    await page.getByTestId("settings-section-nav-computerUse").click({ timeout: 15000 });
    for (const [kind, pane] of [["accessibility", "Accessibility"], ["screen_recording", "ScreenCapture"]]) {
      await page.bringToFront();
      await page.getByTestId("mac-permission-" + kind).click({ timeout: 15000 });
      const expected = "x-apple.systempreferences:com.apple.preference.security?Privacy_" + pane;
      const until = Date.now() + 10000;
      while (!await app.evaluate((_, url) => globalThis.openedPrivacyPanes.includes(url), expected)) {
        if (Date.now() >= until) throw new Error("System Settings did not accept " + pane);
        await page.waitForTimeout(200);
      }
    }
    console.log("macOS permission status and both System Settings links passed");
    await page.bringToFront();
  }
  await page.getByTestId("settings-section-nav-modelProvider").click({ timeout: 15000 });
  await page.getByTestId("model-provider-add-provider-button").click({ timeout: 15000 });
  await page.getByTestId(/^model-provider-template-item-(?!custom$).+/).first().waitFor({ timeout: 15000 });
  await page.getByTestId("model-provider-template-item-custom").click({ timeout: 15000 });
  await page.getByTestId("model-provider-base-url-input").first().waitFor({ timeout: 15000 });
  if (await login.isVisible()) throw new Error("Custom provider setup required an official account");
  console.log("Preset and custom provider setup available without a VOS host");
  await verifyComputerUse(process.argv[2], home);
  console.log("Empty profile entered workspace and opened model settings without Z.AI login");
} catch (error) {
  if (child) {
    const paths = await readdir(home, { recursive:true }).catch(() => []);
    for (const path of paths.filter(file => file.endsWith(".log")).slice(-12)) {
      const data = await readFile(join(home, path), "utf8").catch(() => "");
      const issues = data.match(/(?:Error|ERR_[A-Z_]+|Error: Cannot find module '[^']{1,90}'|ENOENT|EPERM|EACCES)[^\r\n]{0,140}/g);
      for (const issue of (issues ?? []).slice(-4)) {
        if (!/key|password|secret|token|authorization|cookie/i.test(issue)) console.log(issue);
      }
    }
  }
  throw error;
} finally {
  await app?.close();
  if (child?.pid && child.exitCode === null) {
    spawnSync("taskkill.exe", ["/PID", String(child.pid), "/T", "/F"], { stdio: "ignore" });
  }
  await rm(home, { recursive: true, force: true, maxRetries: 5 });
}
