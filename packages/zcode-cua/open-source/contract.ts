export interface OpenComputerUseRequest {
  toolName: string;
  arguments?: unknown;
  context: { sessionId: string; runtimeScope: "main" | "subagent" };
  signal?: AbortSignal;
}

export interface VivicodeOpenCuaContract {
  /** Execute a capability from the authorized local node_repl host. */
  execute(request: OpenComputerUseRequest): Promise<unknown>;
  /** Release observations for an ended session. */
  closeSession(context: OpenComputerUseRequest["context"]): Promise<void>;
  /** Cancel work and close the native driver. */
  dispose(): Promise<void>;
}
