import {
  createServerHostServices,
  createTopicResourcePeers,
  getAppConfigDir,
  IProviderSettingsService,
  isSchedulerModel,
  synchronizeSchedulerModels,
} from "@zcode/services/node";
import {
  materializeBundledZCodeBuiltinProviderConfig,
  readBundledZCodeBuiltinProviderConfig,
} from "./bundledZCodeBuiltinProviderConfig.js";
import { createHttpServer, resolveHttpServerId } from "./http.js";

async function synchronizeScheduler(
  settings: IProviderSettingsService,
  origin: string,
  key: string,
): Promise<void> {
  const baseUrl = `${origin}/v1`;
  const response = await fetch(`${baseUrl}/models`, {
    headers: { authorization: `Bearer ${key}` },
    signal: AbortSignal.timeout(16_000),
    redirect: "error",
  });
  if (!response.ok) return;
  const payload: unknown = await response.json();
  if (!payload || typeof payload !== "object" || !("data" in payload)) return;
  const models = payload.data;
  if (!Array.isArray(models) || !models.every(isSchedulerModel)) return;

  await synchronizeSchedulerModels(settings, baseUrl, key, models);
}

async function main(): Promise<void> {
  const zcodeBuiltinProviderConfigFilePath = await materializeBundledZCodeBuiltinProviderConfig({
    environmentConfigRoot: getAppConfigDir(),
    content: readBundledZCodeBuiltinProviderConfig(),
  });
  const port = Number(process.env["PORT"]) || 3030;
  const host = process.env["ZCODE_SERVER_HOST"]?.trim() || process.env["HOST"]?.trim() || undefined;
  const staticRoot = process.env["ZCODE_WEB_STATIC_ROOT"]?.trim() || undefined;
  const authToken = process.env["ZCODE_SERVER_AUTH_TOKEN"]?.trim() || undefined;
  const capabilityOrigin = process.env["ZCODE_VOS_CAPABILITY_URL"];
  const capabilityKey = process.env["ZCODE_VOS_CAPABILITY"];
  const vosTenant = Boolean(capabilityOrigin && capabilityKey);
  const topicResourcePeers = createTopicResourcePeers();
  const serverId = resolveHttpServerId();
  const { services, workspaceIdentityMapper, migrationFailedPathCount } =
    await createServerHostServices({
      topicResourceRelayChannel: (request) => topicResourcePeers.getChannel(request),
      sourceServerId: serverId,
      zcodeBuiltinProviderConfigFilePath,
      providerProvisioningTargetEnabled: Boolean(authToken) && !vosTenant,
      dedicatedLocalProjects: vosTenant,
    });

  if (capabilityOrigin && capabilityKey) {
    const providerSettings = services.get(IProviderSettingsService);
    const refresh = async () => {
      try {
        await synchronizeScheduler(providerSettings, capabilityOrigin, capabilityKey);
      } catch {
        console.warn("[zcode-server:http] V-Scheduler model synchronization failed");
      } finally {
        setTimeout(() => void refresh(), 60_000).unref();
      }
    };
    void refresh();
  }

  createHttpServer(services, port, {
    serverId,
    ...(!vosTenant ? { workspaceIdentityMapper } : {}),
    migrationFailedPathCount,
    virtualProjects: true,
    topicResourcePeers,
    ...(host ? { host } : {}),
    ...(staticRoot ? { staticRoot, spaFallback: true } : {}),
    ...(authToken ? { authToken, authRequired: true } : {}),
  });
}

void main().catch((error: unknown) => {
  console.error("[zcode-server:http] startup failed", error);
  process.exitCode = 1;
});
