import type { Event } from "@zcode/rpc";
import { ServiceChannels } from "@zcode/shared";
import {
  type ModelConfigObject,
  type ModelId,
  type ModelSelection,
  type ModelSelectionFacade,
  type ModelSelectionView,
  type ModelSelectionViewInput,
  type ProviderConfigObject,
  type ProviderId,
  type ProviderSettingsFacade,
  type ProviderSettingsCreationResult,
  type ModelConfigResolution,
  type ProviderSettingsView,
  type ResolveModelConfigInput,
  type SavePersonalModelDraftInput,
} from "@zcode/provider";
import { createServiceDescriptor } from "../descriptors.js";
import type { ModelConnectivityResult } from "@zcode/shared";
import { createServiceLogger } from "../logger/serviceLogger.js";

export type {
  ProviderSettingsProviderView,
  ModelSelectionView,
  ModelSelectionViewInput,
  ProviderSettingsView,
} from "@zcode/provider";

export interface IProviderSettingsService {
  readonly onDidChange: Event<ProviderSettingsView>;
  getView(): Promise<ProviderSettingsView>;
  refresh(reason: string): Promise<ProviderSettingsView>;
  createPersonalProvider(
    input?: Parameters<ProviderSettingsFacade["createPersonalProvider"]>[0],
  ): Promise<ProviderSettingsCreationResult>;
  resolveModelConfig(input: ResolveModelConfigInput): Promise<ModelConfigResolution>;
  savePersonalProviderOverlay(
    providerId: ProviderId,
    config: ProviderConfigObject,
    metadata?: Parameters<ProviderSettingsFacade["savePersonalProviderOverlay"]>[2],
  ): Promise<ProviderSettingsView>;
  deletePersonalProvider(providerId: ProviderId): Promise<ProviderSettingsView>;
  reorderPersonalProviders(providerIds: readonly ProviderId[]): Promise<ProviderSettingsView>;
  reorderPersonalModels(
    providerId: ProviderId,
    modelIds: readonly ModelId[],
  ): Promise<ProviderSettingsView>;
  addPersonalModel(
    providerId: ProviderId,
    modelId: ModelId,
    config: ModelConfigObject,
    useRecommendedConfig?: boolean,
  ): Promise<ProviderSettingsView>;
  renamePersonalModel(
    providerId: ProviderId,
    currentModelId: ModelId,
    nextModelId: ModelId,
  ): Promise<ProviderSettingsView>;
  deletePersonalModel(providerId: ProviderId, modelId: ModelId): Promise<ProviderSettingsView>;
  savePersonalModelDraft(input: SavePersonalModelDraftInput): Promise<ProviderSettingsView>;
  setPersonalModelEnabled(
    providerId: ProviderId,
    modelId: ModelId,
    enabled: boolean,
  ): Promise<ProviderSettingsView>;
  /** 测试已经保存并进入目标 Environment Registry 的正式 Model。 */
  testModelConnectivity(
    input: ProviderSettingsConnectivityRequest,
  ): Promise<ModelConnectivityResult>;
}

export const IProviderSettingsService = createServiceDescriptor<IProviderSettingsService>(
  ServiceChannels.ProviderSettings,
);

export interface ProviderSettingsConnectivityTestInput {
  readonly workspacePath: string;
  readonly workspaceIdentity?: string;
  readonly providerId: ProviderId;
  readonly modelId: ModelId;
}

export interface ProviderSettingsConnectivityRequest {
  readonly workspacePath: string;
  readonly workspaceIdentity?: string;
  readonly providerId: ProviderId;
  readonly modelId: ModelId;
}

export type ProviderSettingsConnectivityTester = (
  input: ProviderSettingsConnectivityTestInput,
) => Promise<ModelConnectivityResult>;

export interface IModelSelectionService {
  readonly onDidChange: Event<ModelSelectionView>;
  getView(input?: ModelSelectionViewInput): Promise<ModelSelectionView>;
}

export interface ModelSelectionConfiguredDefaultSource {
  read(): Promise<ModelSelection | undefined>;
  onDidChange?(listener: () => void): () => void;
}

export const IModelSelectionService = createServiceDescriptor<IModelSelectionService>(
  ServiceChannels.ModelSelection,
);

export function createProviderSettingsService(
  facade: ProviderSettingsFacade,
  ensureReady: () => Promise<void> = async () => {},
  testConnectivity?: ProviderSettingsConnectivityTester,
): IProviderSettingsService {
  return {
    onDidChange: toEvent((listener) => facade.onDidChange(listener)),
    getView: async () => {
      await ensureReady();
      return facade.getView();
    },
    refresh: async (reason) => {
      await ensureReady();
      return facade.refresh(reason);
    },
    createPersonalProvider: async (input) => {
      await ensureReady();
      return facade.createPersonalProvider(input);
    },
    resolveModelConfig: async (input) => {
      await ensureReady();
      return facade.resolveModelConfig(input);
    },
    savePersonalProviderOverlay: async (providerId, config, metadata) => {
      await ensureReady();
      return facade.savePersonalProviderOverlay(providerId, config, metadata);
    },
    deletePersonalProvider: async (providerId) => {
      await ensureReady();
      return facade.deletePersonalProvider(providerId);
    },
    reorderPersonalProviders: async (providerIds) => {
      await ensureReady();
      return facade.reorderPersonalProviders(providerIds);
    },
    reorderPersonalModels: async (providerId, modelIds) => {
      await ensureReady();
      return facade.reorderPersonalModels(providerId, modelIds);
    },
    addPersonalModel: async (providerId, modelId, config, useRecommendedConfig) => {
      await ensureReady();
      return facade.addPersonalModel(providerId, modelId, config, useRecommendedConfig);
    },
    renamePersonalModel: async (providerId, currentModelId, nextModelId) => {
      await ensureReady();
      return facade.renamePersonalModel(providerId, currentModelId, nextModelId);
    },
    deletePersonalModel: async (providerId, modelId) => {
      await ensureReady();
      return facade.deletePersonalModel(providerId, modelId);
    },
    savePersonalModelDraft: async (input) => {
      await ensureReady();
      return facade.savePersonalModelDraft(input);
    },
    setPersonalModelEnabled: async (providerId, modelId, enabled) => {
      await ensureReady();
      return facade.setPersonalModelEnabled(providerId, modelId, enabled);
    },
    testModelConnectivity: async (input) => {
      await ensureReady();
      if (!testConnectivity) {
        throw new Error("当前 Environment 未装配模型连通性测试能力");
      }
      await facade.waitForProviderOperations(input.providerId);
      // 禁用对象仍存在于配置视图，但不进入执行 Registry；不能把未发布误报成配置丢失。
      // 只消费操作完成后的公共资格，不另查 Key、权益，也不替代目标 Environment 最终校验。
      const provider = facade
        .getView()
        .providers.find((item) => item.providerId === input.providerId);
      const model = provider?.models.find((item) => item.modelId === input.modelId);
      const unavailable =
        !provider || !provider.enabled
          ? "provider-unavailable"
          : !model || !model.enabled || model.issues.length > 0
            ? "model-unavailable"
            : !provider.executable
              ? "provider-unavailable"
              : !model.executable
                ? "model-unavailable"
                : undefined;
      if (unavailable) {
        return {
          success: false,
          error: {
            code: unavailable,
            message:
              unavailable === "provider-unavailable"
                ? "This provider is currently unavailable for connectivity testing."
                : "This model is currently unavailable for connectivity testing.",
          },
        };
      }
      return testConnectivity({
        workspacePath: input.workspacePath,
        ...(input.workspaceIdentity ? { workspaceIdentity: input.workspaceIdentity } : {}),
        providerId: input.providerId,
        modelId: input.modelId,
      });
    },
  };
}

export function createModelSelectionService(
  facade: ModelSelectionFacade,
  ensureReady: () => Promise<void> = async () => {},
  configuredDefaultSource?: ModelSelectionConfiguredDefaultSource,
): IModelSelectionService & { dispose(): void } {
  const log = createServiceLogger("model-selection");
  let revision = 0;
  let disposed = false;
  const listeners = new Set<(view: ModelSelectionView) => void>();
  const getView = async (input?: ModelSelectionViewInput): Promise<ModelSelectionView> => {
    await ensureReady();
    if (disposed) throw new Error("ModelSelectionService 已 dispose");
    const configuredDefault = await configuredDefaultSource?.read();
    if (disposed) throw new Error("ModelSelectionService 已 dispose");
    const base = facade.getView(configuredDefault);
    if (revision < base.revision) revision = base.revision;
    return facade.getView(configuredDefault, revision, input);
  };
  const emit = (): void => {
    if (disposed) return;
    revision += 1;
    void getView().then(
      (view) => {
        if (disposed) return;
        for (const listener of listeners) listener(view);
      },
      (error: unknown) => {
        // Registry 事件触发的异步 View 重建没有 owner；Host dispose 后它仍会继续
        // 读取已释放的配置仓库，并形成未处理 rejection。dispose 是明确的取消边界；仅在服务
        // 仍存活时记录真实读取失败。
        if (disposed) return;
        log.warn(undefined, `ModelSelection View 刷新失败: ${String(error)}`);
      },
    );
  };
  const disposeFacade = facade.onDidChange(emit);
  const disposeConfiguredDefault = configuredDefaultSource?.onDidChange?.(emit);

  return {
    onDidChange: (listener) => {
      listeners.add(listener);
      return { dispose: () => listeners.delete(listener) };
    },
    getView,
    dispose() {
      if (disposed) return;
      disposed = true;
      disposeFacade();
      disposeConfiguredDefault?.();
      listeners.clear();
    },
  };
}

function toEvent<T>(subscribe: (listener: (event: T) => void) => () => void): Event<T> {
  return (listener) => {
    const dispose = subscribe(listener);
    return { dispose };
  };
}

type SchedulerApi = "openai-chat-completions" | "openai-responses" | "anthropic-messages";
type SchedulerModel = {
  id: string;
  api: SchedulerApi;
  vision: boolean;
  reasoningLevel?: { values: string[]; map: string };
};

const schedulerProviders: Record<SchedulerApi, string> = {
  "openai-chat-completions": "V-Scheduler",
  "openai-responses": "V-Scheduler (Responses)",
  "anthropic-messages": "V-Scheduler (Anthropic)",
};

export function isSchedulerModel(value: unknown): value is SchedulerModel {
  if (!value || typeof value !== "object") return false;
  const model = value as Partial<SchedulerModel>;
  return typeof model.id === "string" && model.id.length > 0 &&
    typeof model.api === "string" && Object.hasOwn(schedulerProviders, model.api) &&
    typeof model.vision === "boolean" &&
    (model.reasoningLevel === undefined || (
      model.reasoningLevel !== null && Array.isArray(model.reasoningLevel.values) &&
      model.reasoningLevel.values.length > 0 &&
      model.reasoningLevel.values.every((level) => typeof level === "string") &&
      typeof model.reasoningLevel.map === "string"
    ));
}

export async function synchronizeSchedulerModels(
  settings: IProviderSettingsService,
  baseUrl: string,
  key: string,
  models: SchedulerModel[],
  hostName?: string,
): Promise<void> {
  const hostPath = hostName === undefined ? undefined : managedHostId(baseUrl);
  let view = await settings.getView();
  for (const [api, protocolName] of Object.entries(schedulerProviders) as [SchedulerApi, string][]) {
    const providerName = hostName ? `${protocolName} · ${hostName}` : protocolName;
    const available = new Map(models.filter(model => model.api === api).map(model => [model.id, model]));
    const existing = view.providers.find(provider =>
      provider.effectiveConfig.api?.type === api &&
      (provider.effectiveConfig.api.baseUrl === baseUrl ||
        (hostPath !== undefined && isHostProvider(provider.effectiveConfig.api.baseUrl, hostPath))),
    );
    if (!existing && available.size === 0) continue;
    const access = { type: "api-key" as const, apiKey: key };
    const config = { api: { type: api, baseUrl }, access };
    let providerId = existing?.providerId;
    if (!providerId) {
      const created = await settings.createPersonalProvider({ providerName, initialConfig: config });
      providerId = created.providerId;
      view = created.view;
    }
    const oldAccess = existing?.effectiveConfig.access;
    if (existing && (existing.effectiveConfig.api?.baseUrl !== baseUrl ||
      oldAccess?.type !== "api-key" || oldAccess.apiKey !== key)) {
      view = await settings.savePersonalProviderOverlay(providerId, config);
    }
    for (const model of existing?.models ?? []) {
      const current = available.get(model.modelId);
      if (!current) {
        view = await settings.deletePersonalModel(providerId, model.modelId);
        continue;
      }
      const reasoning = current.reasoningLevel;
      const personal = model.personalExactConfig;
      const previous = personal?.optionSpecs?.reasoningLevel;
      if (reasoning && (
        reasoning.map !== previous?.map ||
        JSON.stringify(reasoning.values) !== JSON.stringify(previous?.values)
      )) {
        // 仅刷新 Scheduler 声明的思考档位，其他个人模型设置按原配置保留。
        view = await settings.savePersonalModelDraft({
          providerId,
          originalModelId: model.modelId,
          nextModelId: model.modelId,
          personalConfig: {
            ...personal,
            optionSpecs: { ...personal?.optionSpecs, reasoningLevel: reasoning },
          },
          useRecommendedConfig: model.useRecommendedConfig,
          basedOnRevision: view.revision,
        });
      }
      available.delete(model.modelId);
    }
    for (const model of available.values()) {
      view = await settings.addPersonalModel(providerId, model.id, {
        enabled: true,
        properties: { inputFormat: { supportsImage: model.vision } },
        ...(model.reasoningLevel ? { optionSpecs: { reasoningLevel: model.reasoningLevel } } : {}),
      }, true);
    }
  }
}

const managedHostUrl = /^http:\/\/127\.0\.0\.1:\d+\/_vivicode\/scheduler\/([0-9a-f-]{36})\/v1$/u;

function managedHostId(url: string | null | undefined): string | undefined {
  return url ? managedHostUrl.exec(url)?.[1] : undefined;
}

function isHostProvider(url: string | null | undefined, hostId: string): boolean {
  return managedHostId(url) === hostId;
}

type LanCatalog = { id: string; name: string; models: SchedulerModel[] | null };

function isLanCatalog(value: unknown): value is LanCatalog {
  if (!value || typeof value !== "object") return false;
  const host = value as Partial<LanCatalog>;
  return typeof host.id === "string" && /^[0-9a-f-]{36}$/u.test(host.id) &&
    typeof host.name === "string" &&
    (host.models === null || (Array.isArray(host.models) && host.models.every(isSchedulerModel)));
}

export function startDesktopSchedulerSync(
  settings: IProviderSettingsService,
  origin: string,
  key: string,
  onError: () => void,
): () => void {
  const lifetime = new AbortController();
  let timer: NodeJS.Timeout | undefined;

  let revision: string | null = null;
  async function refresh(): Promise<void> {
    let delay = 30_000;
    try {
      const response = await fetch(`${origin}/v1/chat/providers`, {
        headers: {
          authorization: `Bearer ${key}`,
          ...(revision ? { "x-vivi-revision": revision } : {}),
        },
        signal: AbortSignal.any([AbortSignal.timeout(60_000), lifetime.signal]),
        redirect: "error",
      });
      if (!response.ok) return;
      const payload: unknown = await response.json();
      if (!payload || typeof payload !== "object" || !("data" in payload)) return;
      const hosts = payload.data;
      if (!Array.isArray(hosts) || !hosts.every(isLanCatalog)) return;

      for (const host of hosts) {
        if (lifetime.signal.aborted) return;
        if (host.models === null) continue;
        const baseUrl = `${origin}/_vivicode/scheduler/${host.id}/v1`;
        await synchronizeSchedulerModels(settings, baseUrl, key, host.models, host.name);
      }

      const savedHosts = new Set(hosts.map((host) => host.id));
      const { providers } = await settings.getView();
      for (const provider of providers) {
        if (lifetime.signal.aborted) return;
        const hostId = managedHostId(provider.effectiveConfig.api?.baseUrl);
        if (hostId && !savedHosts.has(hostId)) {
          await settings.deletePersonalProvider(provider.providerId);
        }
      }
      revision = response.headers.get("x-vivi-revision");
      // The bridge waits for host changes or the periodic catalog refresh.
      if (revision) delay = 0;
    } catch {
      revision = null;
      if (!lifetime.signal.aborted) onError();
    } finally {
      if (!lifetime.signal.aborted) timer = setTimeout(() => void refresh(), delay).unref();
    }
  }

  void refresh();
  return () => {
    lifetime.abort();
    clearTimeout(timer);
  };
}
