import assert from "node:assert/strict";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";
import { resolveCuaDriverPackages, stageCuaDriverIntoBundledAgents } from "../../packages/desktop/scripts/cua-driver-package-assets.mjs";

for (const [os, arch, triple, library] of [
  ["darwin", "arm64", "darwin-arm64", "libcua_driver_sdk.dylib"],
  ["win32", "x64", "win32-x64-msvc", "cua_driver_sdk.dll"],
]) {
  test(`detect incomplete optional driver installs on ${triple} before packaging`, (t) => {
    const root = mkdtempSync(join(tmpdir(), "vivi-driver-"));
    t.after(() => rmSync(root, { recursive: true, force: true }));
    const targetPlatform = { os, arch };
    const check = () => resolveCuaDriverPackages([root], targetPlatform);
    function install(name) {
      const path = join(root, "node_modules", name);
      mkdirSync(path, { recursive: true });
      writeFileSync(join(path, "package.json"), "{}");
      return path;
    }
    for (const pkg of ["@trycua/cua-driver", "@ubjs/core", "@ubjs/node", `@ubjs/node-${triple}`]) install(pkg);
    assert.throws(check, /cannot resolve installed package @trycua\/cua-driver-/);
    const driver = install(`@trycua/cua-driver-${triple}`);
    writeFileSync(join(driver, library), "fixture");
    writeFileSync(join(driver, "cua_driver_node_runtime.node"), "");
    assert.throws(check, /missing native dependency/);
    writeFileSync(join(driver, "cua_driver_node_runtime.node"), "fixture");
    assert.equal(check().length, 5);
    const result = stageCuaDriverIntoBundledAgents({lookupRoots: [root], targetPlatform, glmDir: join(root, "glm")});
    assert.equal(result.triple, triple);
    assert.equal(result.staged.length, 5);
  });
}
