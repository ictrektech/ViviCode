import { createCuaDriverRuntime } from "./open-source/cua-driver-runtime.js";

const UNAVAILABLE_TEXT = "Computer Use is not available in this build.";

export function createComputerUseRuntime(options) {
  if (options?.driver === "open-source") return createCuaDriverRuntime(options);
  return {
    async execute() {
      return {
        content: [{ type: "text", text: UNAVAILABLE_TEXT }],
        isError: true,
      };
    },
    async closeSession() {},
    async dispose() {},
  };
}
