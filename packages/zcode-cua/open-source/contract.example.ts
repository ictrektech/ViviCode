import type { VivicodeOpenCuaContract } from "./contract.js";

export function listLocalApplications(runtime: VivicodeOpenCuaContract, sessionId: string) {
  return runtime.execute({ toolName: "list_apps", context: { sessionId, runtimeScope: "main" } });
}
