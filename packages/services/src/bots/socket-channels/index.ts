import type { BotConfig, BotsConfigFile, BotProviderCallbackResult } from "@zcode/shared";
import type { BotProviderAdapter } from "../providers/types.js";
import {
  createBotConnectionFingerprint,
  createLatestRuntimeRefreshQueue,
  getBotPollingRetryDelayMs,
  waitFor,
  type BotRuntimeStatusSink,
} from "../channelRuntime.js";
import type { SocketBotProvider } from "./contract.js";
import { discordChannel } from "./discord.js";
import { slackChannel } from "./slack.js";

import { dingtalkChannel } from "./dingtalk.js";
import { qqChannel } from "./qq.js";
import { wecomChannel } from "./wecom.js";
import { whatsappChannel } from "./whatsapp.js";
import type { SocketBotChannel } from "./contract.js";

const channels: Record<SocketBotProvider, SocketBotChannel> = {
  discord: discordChannel, slack: slackChannel, dingding: dingtalkChannel,
  qq: qqChannel, wecom: wecomChannel, whatsapp: whatsappChannel,
};
const inbound = Symbol("verified-socket-bot-inbound");

type SocketBotConfig = BotConfig & { provider: SocketBotProvider };
function isSocketBot(bot: BotConfig): bot is SocketBotConfig {
  return Object.hasOwn(channels, bot.provider);
}

interface Dependencies {
  enabled: boolean;
  readConfig(): Promise<BotsConfigFile>;
  loadCredential(ref: string): Promise<string | null | undefined>;
  processProviderCallback(provider: SocketBotProvider, payload: unknown): Promise<BotProviderCallbackResult>;
  statusSink: BotRuntimeStatusSink;
}

export function createSocketBotChannels(deps: Dependencies) {
  const active = new Map<string, { abort: AbortController; done: Promise<void>; fingerprint: string }>();
  const refreshQueue = createLatestRuntimeRefreshQueue();
  const resolveBotCredential = async (bot: BotConfig) => {
    const value = bot.credentialRef ? await deps.loadCredential(bot.credentialRef) : undefined;
    if (!value) throw new Error("Provider credential missing");
    return value;
  };

  function provider(id: SocketBotProvider): BotProviderAdapter {
    const channel = channels[id];
    return {
      async test(bot) {
        try {
          const credential = await resolveBotCredential(bot);
          if (!channel.name) {
            const ready = deps.statusSink.getRuntimeStatus(bot.id)?.status === "connected";
            return { ok: ready, message: ready ? "Connected" : "Provider socket is not connected" };
          }
          const name = await channel.name(credential);
          return { ok: Boolean(name), message: name || "Provider did not return a bot identity" };
        } catch (error) {
          return { ok: false, message: error instanceof Error ? error.message : "Provider connection failed" };
        }
      },
      async resolveName(bot) {
        return (await channel.name?.(await resolveBotCredential(bot))) || null;
      },
      async send(bot, message) {
        const options = message.selection?.options;
        const text = options
          ? [message.text, ...options.map((option, i) => `${i + 1}. ${option.label}`)].join("\n")
          : message.text;
        await channel.send(await resolveBotCredential(bot), message.providerUserId, text, bot.id);
      },
      parseCallback(payload) {
        if (typeof payload !== "object" || payload === null || !(inbound in payload)) return [];
        const message = (payload as Record<typeof inbound, import("@zcode/shared").BotInboundMessage>)[inbound];
        return message.actor.provider === id ? [message] : [];
      },
    };
  }

  async function run(bot: SocketBotConfig, credential: string, signal: AbortSignal) {
    let failures = 0;
    const status = (value: "polling" | "connected" | "error", message?: string) => {
      if (signal.aborted) return;
      deps.statusSink.setRuntimeStatus({ botId: bot.id, provider: bot.provider, status: value, message, pairingQr: undefined, lastUpdateAt: Date.now() });
    };
    while (!signal.aborted) {
      status("polling");
      try {
        await channels[bot.provider].listen({
          botId: bot.id, credential, signal,
          connected() {
            failures = 0;
            status("connected");
          },
          pairing(pairingQr) {
            if (!signal.aborted) deps.statusSink.setRuntimeStatus({
              botId: bot.id, provider: bot.provider, status: "polling", pairingQr,
            });
          },
          receive(message) {
            if (signal.aborted) return;
            void deps.processProviderCallback(bot.provider, { botId: bot.id, [inbound]: message })
              .then(result => {
                if (!result.ok) status("error", "Provider message processing failed");
              })
              .catch(() => status("error", "Provider message processing failed"));
          },
        });
      } catch {
        status("error", "Socket connection failed. Check provider credentials and event permissions.");
      }
      if (!signal.aborted) await waitFor(getBotPollingRetryDelayMs(++failures), signal);
    }
  }

  async function refresh(config?: BotsConfigFile) {
    if (!deps.enabled) return;
    await refreshQueue.enqueue(async isLatest => {
      const desired = new Map<string, { bot: SocketBotConfig; credential: string; fingerprint: string }>();
      for (const bot of (config ?? await deps.readConfig()).bots.filter(isSocketBot)) {
        const runnable = bot.enabled && bot.credentialRef;
        if (!runnable) {
          deps.statusSink.setRuntimeStatus({ botId: bot.id, provider: bot.provider, status: bot.enabled ? "idle" : "disabled", pairingQr: undefined });
          continue;
        }
        const credential = await resolveBotCredential(bot).catch(() => "");
        if (!credential) {
          deps.statusSink.setRuntimeStatus({ botId: bot.id, provider: bot.provider, status: "error", message: "Provider credential missing" });
          continue;
        }
        desired.set(bot.id, { bot, credential, fingerprint: createBotConnectionFingerprint([bot.provider, credential]) });
      }
      if (!isLatest()) return;
      for (const [id, running] of active) {
        if (desired.get(id)?.fingerprint === running.fingerprint) continue;
        active.delete(id);
        running.abort.abort();
        await running.done;
      }
      if (!isLatest()) return;
      for (const [id, { bot, credential, fingerprint }] of desired) {
        if (active.has(id)) continue;
        const abort = new AbortController();
        const done = run(bot, credential, abort.signal).catch(() => undefined);
        active.set(id, { abort, done, fingerprint });
      }
    });
  }

  return {
    provider,
    refresh,
    scheduleRefresh(config?: BotsConfigFile) {
      void refresh(config).catch(() => undefined);
    },
    async clear(bot: BotConfig) {
      if (!isSocketBot(bot) || !channels[bot.provider].clear) return;
      const running = active.get(bot.id);
      running?.abort.abort();
      await running?.done;
      if (active.get(bot.id) === running) active.delete(bot.id);
      await channels[bot.provider].clear?.(bot.id);
    },
    async dispose() {
      refreshQueue.invalidate();
      const running = [...active.values()];
      active.clear();
      for (const { abort } of running) abort.abort();
      await Promise.all(running.map(({ done }) => done));
    },
  };
}
