import { Client } from "@modelcontextprotocol/client";
import { execFileSync } from "node:child_process";
import { mkdir, readdir } from "node:fs/promises";
import { dirname, join, resolve, sep } from "node:path";
import { StdioClientTransport } from "@modelcontextprotocol/client/stdio";

// Use the installed cache and CLI. Loading the driver from the checkout misses packaging bugs.
export async function verifyComputerUse(executable, profile) {
  const glm = resolve(dirname(executable), process.platform === "darwin" ? "../Resources/glm" : "resources/glm");
  // Empty profiles need not start an agent until their first chat. Ask the packaged
  // CLI to perform its normal seed without relying on an unrelated UI interaction.
  const home = join(profile, "computer-use-check");
  await mkdir(home, { recursive: true });
  const env = {
    PATH: process.env.PATH,
    HOME: home,
    USERPROFILE: home,
    ZCODE_DATA_BASE_DIR: home,
    ZCODE_HOME: join(home, ".zcode"),
    ...(process.platform === "win32" ? { SystemRoot: process.env.SystemRoot, TEMP: home, TMP: home } : {}),
  };
  execFileSync(process.execPath, [join(glm, "zcode.cjs"), "plugins", "list", "--json"], {
    cwd: home, env, timeout: 60000, stdio: ["ignore", "ignore", "inherit"],
  });
  const files = (await readdir(home, { recursive: true })).map(path => path.split(sep).join("/"));
  const server = files.find(path => /\/node-repl-host\/[^/]+\/dist\/mcp\/server\.js$/.test(path));
  const client = files.find(path => /\/computer-use\/[^/]+\/scripts\/computer-use-client\.mjs$/.test(path));
  if (!server || !client) throw new Error("Missing cached Computer Use or node-repl host");
  const transport = new StdioClientTransport({
    command: process.execPath,
    args: [join(glm, "zcode.cjs"), "__zcode-plugin-host", join(home, server)],
    cwd: home,
    env: {
      ...env,
      ZCODE_PLUGIN_ID: "computer-use@zcode-plugins-official",
      ZCODE_CUA_PLUGIN_ROOT: resolve(home, client, "../.."),
      ZCODE_CUA_NODE_REPL_HOST: "1",
      ZCODE_CUA_PERMISSION_BROKER_SOCKET: "vivicode-open-source",
      ZCODE_CUA_PLUGIN_AUTHORITY: "packaged-smoke",
    },
    stderr: "inherit",
  });
  const mcp = new Client(
    { name: "vivicode-packaged-smoke", version: "1" },
    { versionNegotiation: { mode: { pin: "2026-07-28" } } },
  );
  try {
    await mcp.connect(transport);
    for (const id of [2, 3]) {
      const start = Date.now();
      const result = await mcp.callTool({
        name: "js",
        arguments: {
          title: "Verify native desktop connection",
          code: `const {pathToFileURL} = await import("node:url");
            const {join} = await import("node:path");
            const {setupComputerUseRuntime} = await import(pathToFileURL(join(process.env.ZCODE_CUA_PLUGIN_ROOT, "scripts", "computer-use-client.mjs")).href);
            await setupComputerUseRuntime({globals:globalThis});
            const apps = await agent.computerUse.listApps();
            if (!Array.isArray(apps)) throw new Error("No native inventory");
            nodeRepl.write("native-inventory-ok");`,
        },
        _meta: { "com.zcode/request-context": { runtime_scope: "main", session_id: "smoke", workspace_path: home, turn_id: String(id) } },
      });
      if (result.isError) throw new Error(String(result.content?.[0]?.text).slice(0, 480));
      if (!JSON.stringify(result.content).includes("native-inventory-ok")) throw new Error("Native call did not finish");
      console.log("Computer Use native inventory completed in", Date.now() - start, "ms");
    }
  } finally {
    await mcp.close();
  }
}
