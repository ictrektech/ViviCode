import { Emitter } from "@zcode/rpc";
import type { IVoiceInputService, VoiceInputEvent, VoiceInputErrorCode } from "./contract.js";

const sampleRate = 16_000;
const maxBytes = sampleRate * 2 * 120;

interface Recording {
  attemptId: string;
  language: "zh" | "en";
  modelId?: string;
  controller: AbortController;
  chunks: Uint8Array[];
  bytes: number;
  finishing: boolean;
}

function wav(recording: Recording): Blob {
  const audio = new Uint8Array(44 + recording.bytes);
  const view = new DataView(audio.buffer);
  const marker = (offset: number, name: string) => audio.set(Buffer.from(name, "ascii"), offset);
  marker(0, "RIFF");
  view.setUint32(4, 36 + recording.bytes, true);
  marker(8, "WAVE");
  marker(12, "fmt ");
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true);
  view.setUint16(22, 1, true);
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate * 2, true);
  view.setUint16(32, 2, true);
  view.setUint16(34, 16, true);
  marker(36, "data");
  view.setUint32(40, recording.bytes, true);
  let offset = 44;
  for (const chunk of recording.chunks) {
    audio.set(chunk, offset);
    offset += chunk.byteLength;
  }
  return new Blob([audio], { type: "audio/wav" });
}

export function createVosVoiceInputService(
  origin: string,
  capability: string,
): IVoiceInputService & { dispose(): void } {
  const emitter = new Emitter<VoiceInputEvent>();
  let current: Recording | undefined;
  const headers = { authorization: "Bearer " + capability };

  function fetchModels(signal: AbortSignal) {
    return fetch(origin + "/v1/audio/models", { headers, signal, redirect: "error" });
  }

  async function readCatalog(response: Response) {
    const catalog = await response.json() as { data: { id: string; name: string }[] };
    return catalog.data;
  }

  function release() {
    const recording = current;
    current = undefined;
    recording?.controller.abort();
  }

  function fail(recording: Recording, code: VoiceInputErrorCode) {
    if (recording !== current) return;
    emitter.fire({ attemptId: recording.attemptId, type: "error", code });
    release();
  }

  async function transcribe(recording: Recording) {
    const { attemptId, controller, language, modelId } = recording;
    const signal = AbortSignal.any([controller.signal, AbortSignal.timeout(120_000)]);
    try {
      const models = await fetchModels(signal);
      if (!models.ok) {
        fail(recording, models.status === 401 || models.status === 403 ? "unauthorized" : "unavailable");
        return;
      }
      const catalog = await readCatalog(models);
      const model = modelId === undefined
        ? (catalog.find(item => /sensevoice/i.test(item.id)) ?? catalog[0])
        : catalog.find(item => item.id === modelId);
      if (!model) {
        fail(recording, "unavailable");
        return;
      }
      const body = new FormData();
      body.set("file", wav(recording), "recording.wav");
      body.set("model", model.id);
      body.set("language", language);
      body.set("response_format", "json");
      const response = await fetch(origin + "/v1/audio/transcriptions", {
        method: "POST", body, headers, signal, redirect: "error",
      });
      if (recording !== current) return;
      if (!response.ok) {
        const codes: Partial<Record<number, VoiceInputErrorCode>> = {
          401: "unauthorized", 403: "unauthorized", 413: "audio_limit_exceeded",
          429: "rate_limited", 502: "unavailable", 503: "unavailable", 504: "upstream_timeout",
        };
        fail(recording, codes[response.status] ?? "failed");
        return;
      }
      const { text } = await response.json() as { text?: string };
      if (recording !== current) return;
      if (typeof text !== "string") {
        fail(recording, "failed");
        return;
      }
      emitter.fire({ attemptId, type: "completed", text });
      release();
    } catch {
      if (recording === current) fail(recording, signal.aborted ? "upstream_timeout" : "network");
    }
  }

  return {
    onEvent: emitter.event,
    async listModels() {
      const response = await fetchModels(AbortSignal.timeout(15_000));
      if (!response.ok) throw new Error("V-Scheduler ASR model discovery failed");
      return readCatalog(response);
    },
    async start({ attemptId, language, modelId }) {
      release();
      current = {
        attemptId, language: language === "zh-CN" ? "zh" : "en", modelId, bytes: 0, chunks: [],
        controller: new AbortController(), finishing: false,
      };
      emitter.fire({ attemptId, type: "started" });
    },
    async sendAudio({ attemptId, chunk }) {
      const recording = current;
      if (recording?.attemptId !== attemptId || recording.finishing || !(chunk instanceof Uint8Array)) return;
      if (chunk.byteLength === 0 || chunk.byteLength % 2 !== 0) return;
      if (recording.bytes + chunk.byteLength > maxBytes) {
        fail(recording, "audio_limit_exceeded");
        return;
      }
      recording.bytes += chunk.byteLength;
      recording.chunks.push(chunk);
    },
    async finish({ attemptId }) {
      const recording = current;
      if (recording?.attemptId !== attemptId || recording.finishing) return;
      if (recording.bytes < sampleRate / 2) {
        fail(recording, "audio_too_short");
        return;
      }
      recording.finishing = true;
      void transcribe(recording);
    },
    async cancel({ attemptId }) {
      if (current?.attemptId === attemptId) release();
    },
    dispose() {
      release();
      emitter.dispose();
    },
  };
}


/** The selected model owns the recording until it completes or is cancelled. */
export function routeDesktopVoiceInput(
  defaultService: IVoiceInputService & { dispose(): void },
  scheduler: IVoiceInputService & { dispose(): void },
): IVoiceInputService & { dispose(): void } {
  const events = new Emitter<VoiceInputEvent>();
  let active: { id: string; provider: IVoiceInputService } | undefined;
  const subscriptions = [defaultService, scheduler].map((provider) => provider.onEvent((event) => {
    if (active?.id !== event.attemptId || active.provider !== provider) return;
    if (event.type === "completed" || event.type === "error") active = undefined;
    events.fire(event);
  }));
  return {
    onEvent: events.event,
    listModels: () => scheduler.listModels?.() ?? Promise.resolve([]),
    async start(params) {
      const previous = active;
      const provider = params.modelId ? scheduler : defaultService;
      const recording = { id: params.attemptId, provider };
      active = recording;
      if (previous) await previous.provider.cancel({ attemptId: previous.id });
      if (active !== recording) return;
      await provider.start(params);
    },
    async sendAudio(params) {
      if (active?.id === params.attemptId) await active.provider.sendAudio(params);
    },
    async finish(params) {
      if (active?.id === params.attemptId) await active.provider.finish(params);
    },
    async cancel(params) {
      const current = active;
      if (current?.id !== params.attemptId) return;
      active = undefined;
      await current.provider.cancel(params);
    },
    dispose() {
      active = undefined;
      for (const subscription of subscriptions) subscription.dispose();
      defaultService.dispose();
      scheduler.dispose();
      events.dispose();
    },
  };
}
