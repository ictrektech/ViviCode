export interface VivicodeLanHostContract {
  /** Open or focus the desktop-owned host manager. Requires Electron ready. */
  showVosHosts(): Promise<void>;
  vosSidebar(owner: unknown, input: unknown, locale: string, manual?: boolean, turn?: {
    (state: { id?: string }, text: string, signal: AbortSignal, model?: { providerId: string; modelId: string }): Promise<unknown>;
    models(): Promise<unknown[]>;
  }): Promise<unknown>;
  updateControlLocale(locale: string): void;
  showOpenMail(locale: string, task?: unknown): Promise<void>;
  showMiniSkydive(directory: string, locale: string, reader?: (selection?: string) => Promise<unknown>): Promise<void>;
  checkUpdates(locale: string): Promise<void>;
  /** Start or return the current private loopback voice bridge. */
  configureVosAsr(): Promise<{ origin: string; key: string }>;
  /** Recognize auxiliary windows excluded from primary workspace routing. */
  isVosWindow(window: unknown): boolean;
}
