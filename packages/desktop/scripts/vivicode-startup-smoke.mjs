import { mkdtemp, rm } from "node:fs/promises";
import { join } from "node:path";
import { _electron as electron } from "playwright-core";

const home = await mkdtemp(join(process.env.RUNNER_TEMP, "vivicode-empty-"));
let app;
try {
  app = await electron.launch({
    executablePath: process.argv[2],
    env: {
      ...(process.platform === "win32" ? {
        SystemRoot: process.env.SystemRoot,
        ComSpec: process.env.ComSpec,
        USERPROFILE: home,
        APPDATA: join(home, "AppData", "Roaming"),
        LOCALAPPDATA: join(home, "AppData", "Local"),
        TEMP: home,
        TMP: home,
      } : {}),
      PATH: process.env.PATH,
      TMPDIR: process.env.RUNNER_TEMP,
      HOME: home,
      ZCODE_DESKTOP_HOME_DIR: home,
      ZCODE_DESKTOP_USER_DATA_DIR: join(home, "profile"),
    },
    timeout: 60000,
  });
  const page = await app.firstWindow({ timeout: 60000 });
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
  await rm(home, { recursive: true, force: true, maxRetries: 5 });
}
