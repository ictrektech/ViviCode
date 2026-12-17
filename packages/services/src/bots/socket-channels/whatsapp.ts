import { chmod, mkdir, rm } from "node:fs/promises";
import { join } from "node:path";
import type makeWASocket from "@whiskeysockets/baileys";
import { getAppConfigDir } from "../../paths.js";
import type { SocketBotChannel } from "./contract.js";
import { object, splitText, string } from "./gateway.js";
import { emitText, loadSocketSdk, runSdk } from "./sdk.js";

const sockets = new Map<string, ReturnType<typeof makeWASocket>>();
const logger = {
  level: "silent",
  trace() {}, debug() {}, info() {}, warn() {}, error() {}, fatal() {},
  child() { return this; },
};

function authDirectory(botId: string) {
  if (!/^[a-zA-Z0-9_-]{1,128}$/.test(botId)) throw new Error("Invalid bot ID");
  return join(getAppConfigDir(), "bots", "whatsapp", botId);
}

export const whatsappChannel: SocketBotChannel = {
  async clear(botId) {
    await rm(authDirectory(botId), { recursive: true, force: true });
  },
  async send(_credential, recipient, text, botId) {
    const socket = sockets.get(botId);
    if (!socket) throw new Error("WhatsApp device is disconnected");
    if (!/^[\d:-]+@(?:s\.whatsapp\.net|lid|g\.us)$/.test(recipient)) throw new Error("Invalid WhatsApp chat");
    for (const chunk of splitText(text, 4000)) await socket.sendMessage(recipient, { text: chunk });
  },
  async listen(connection) {
    const { default: makeWASocket, Browsers, DisconnectReason, useMultiFileAuthState: loadAuthState } = await loadSocketSdk<typeof import("@whiskeysockets/baileys")>("@whiskeysockets/baileys");
    const directory = authDirectory(connection.botId);
    await mkdir(directory, { mode: 0o700, recursive: true });
    await chmod(directory, 0o700);
    const { state, saveCreds } = await loadAuthState(directory);
    connection.signal.throwIfAborted();
    const socket = makeWASocket({
      auth: state, logger, browser: Browsers.macOS("zcode"), markOnlineOnConnect: false,
      syncFullHistory: false, shouldSyncHistoryMessage: () => false,
      getMessage: async () => undefined,
    });
    sockets.set(connection.botId, socket);
    const started = Date.now();
    let saveQueue = Promise.resolve();
    let loggedOut = false;
    try {
      await runSdk(connection.signal, (ready, failed) => {
        socket.ev.on("creds.update", () => {
          saveQueue = saveQueue.then(() => saveCreds());
          void saveQueue.catch(failed);
        });
        socket.ev.on("connection.update", update => {
          if (update.qr) {
            ready();
            connection.pairing(update.qr);
          }
          if (update.connection === "open") {
            ready();
            connection.connected();
          }
          if (update.connection === "close") {
            const output = object(object(update.lastDisconnect?.error).output);
            loggedOut = Number(output.statusCode) === DisconnectReason.loggedOut;
            failed();
          }
        });
        socket.ev.on("messages.upsert", ({ type, messages }) => {
          if (type !== "notify") return;
          for (const message of messages) {
            const channel = string(message.key.remoteJid);
            const id = string(message.key.id);
            if (!channel || message.key.fromMe || channel === "status@broadcast" ||
                Number(message.messageTimestamp) * 1000 < started - 60_000) continue;
            const group = channel.endsWith("@g.us");
            // Linked WhatsApp groups may contain many users. Keep this entry
            // private until group mention and group permission support is added.
            if (group) continue;
            const text = string(message.message?.conversation ?? message.message?.extendedTextMessage?.text);
            emitText(connection, "whatsapp", { sender: channel, channel, id, text, group,
              displayName: string(message.pushName) });
          }
        });
      }, async () => { await socket.end(undefined); await saveQueue.catch(() => undefined); });
    } finally {
      if (sockets.get(connection.botId) === socket) sockets.delete(connection.botId);
      if (loggedOut && !connection.signal.aborted) await whatsappChannel.clear?.(connection.botId);
    }
  },
};
