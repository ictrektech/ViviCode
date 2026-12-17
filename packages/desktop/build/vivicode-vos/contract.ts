export interface VivicodeLanHostContract {
  /** Open or focus the desktop-owned host manager. Requires Electron ready. */
  showVosHosts(): void;
  /** Start or return the current private loopback voice bridge. */
  configureVosAsr(): Promise<{ origin: string; key: string }>;
  /** Recognize auxiliary windows excluded from primary workspace routing. */
  isVosWindow(window: unknown): boolean;
}
