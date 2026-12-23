import { BrowserWindow, ipcMain } from "electron";
import { DesktopCommandIds, PlatformChannels, type DesktopCommandId } from "@zcode/shared";

export function registerDesktopCommandIpcHandler(options: {
  executeDesktopCommand: (
    command: DesktopCommandId,
    senderWindow?: BrowserWindow | null,
  ) => Promise<unknown>;
  logger: {
    warn: (...args: unknown[]) => void;
  };
}): void {
  ipcMain.handle("vivi:vos-sidebar", async (event, input: unknown, locale: string) => {
    const owner = BrowserWindow.fromWebContents(event.sender);
    const source = new URL(event.senderFrame?.url || "about:blank");
    if (!owner || owner.webContents !== event.sender || event.senderFrame !== event.sender.mainFrame ||
        (source.protocol !== "file:" && !["localhost", "127.0.0.1"].includes(source.hostname))) {
      throw new Error("Local desktop required");
    }
    const { vosSidebar } = await import("./desktopRuntimeEnv.js");
    return vosSidebar(owner, input, locale);
  });
  ipcMain.handle("vivi:calendar-import", async (event, locale: string, task: unknown) => {
    const owner = BrowserWindow.fromWebContents(event.sender);
    if (!owner || owner.webContents !== event.sender || event.senderFrame !== event.sender.mainFrame) {
      throw new Error("Local desktop required");
    }
    const { showOpenMail } = await import("./desktopRuntimeEnv.js");
    await showOpenMail(locale, task);
  });
  ipcMain.handle(PlatformChannels.ExecuteDesktopCommand, async (event, command: string) => {
    const senderWindow = BrowserWindow.fromWebContents(event.sender);
    const isKnownCommand = (Object.values(DesktopCommandIds) as string[]).includes(command);
    if (!isKnownCommand) {
      options.logger.warn("[desktop-command] invalid command:", command);
      return;
    }

    // Bugfix: 返回值必须直通 renderer，GetCuaOsSupport 才能拿到主进程的支持态。
    return options.executeDesktopCommand(command as DesktopCommandId, senderWindow);
  });
}
