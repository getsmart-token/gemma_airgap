import { FilesetResolver, LlmInference } from '@mediapipe/tasks-genai';
import { buildSystemPrompt, buildGemmaPrompt } from '../prompts/buildSystemPrompt';

/**
 * Model URL — official sources per @mediapipe/tasks-genai docs:
 * https://www.npmjs.com/package/@mediapipe/tasks-genai
 *
 * NOTE on `gemma-4-31b-it`: a 31B-param model is ~16 GB and is NOT runnable
 * in-browser. That model is hosted-only via the Gemini API. The largest
 * browser-runnable Gemma is currently Gemma 4 E4B (~4 GB). Default below is
 * Gemma 4 E2B (~1.5 GB) which is the smallest browser-optimized variant.
 *
 * IMPORTANT — anonymous HuggingFace fetches will get 401/403 because Gemma
 * requires license acceptance. For production, self-host the .task file:
 *
 *   1. Sign in to HuggingFace and accept Gemma's license.
 *   2. Download the file from one of the links below.
 *   3. Drop it in this project's `public/models/` folder.
 *   4. Set in your .env file:
 *        VITE_LOCAL_MODEL_URL=/models/gemma-4-E2B-it-web.task
 *      Vite serves it same-origin — no CORS, no auth, fully reliable.
 *
 * Alternative browser-ready models (also need acceptance + self-hosting):
 *   - Gemma 4 E4B (larger, higher quality):
 *     https://huggingface.co/litert-community/gemma-4-E4B-it-litert-lm/resolve/main/gemma-4-E4B-it-web.task
 *   - Gemma 3n E2B (multimodal, smaller):
 *     https://huggingface.co/google/gemma-3n-E2B-it-litert-lm/resolve/main/gemma-3n-E2B-it-int4-Web.litertlm
 *   - Gemma 3n E4B (multimodal, larger):
 *     https://huggingface.co/google/gemma-3n-E4B-it-litert-lm/resolve/main/gemma-3n-E4B-it-int4-Web.litertlm
 */
const DEFAULT_MODEL_URL =
  'https://huggingface.co/litert-community/gemma-4-E2B-it-litert-lm/resolve/main/gemma-4-E2B-it-web.task';
const MODEL_URL =
  (import.meta.env.VITE_LOCAL_MODEL_URL as string | undefined)?.trim() ||
  DEFAULT_MODEL_URL;

const CACHE_NAME = 'gemma-edge-models-v1';

let llmInference: LlmInference | null = null;
let initInFlight: Promise<void> | null = null;

let transcript = '';
let activeModuleId: number | null = null;
let offlineHash: string | null = null;

export type ProgressCallback = (info: {
  loaded: number;
  total: number;
  ratio: number;
}) => void;

export const isLocalModelReady = (): boolean => llmInference !== null;

/** Check whether the model bytes are already in the Cache API. */
export const isLocalModelCached = async (): Promise<boolean> => {
  if (!('caches' in self)) return false;
  try {
    const cache = await caches.open(CACHE_NAME);
    const match = await cache.match(MODEL_URL);
    return !!match;
  } catch {
    return false;
  }
};

/**
 * Stream the model into the Cache API with progress callbacks. Resolves once
 * the entire file is cached and verified. Safe to call again — short-circuits
 * if already cached.
 */
export const downloadLocalModel = async (
  onProgress?: ProgressCallback,
): Promise<void> => {
  if (await isLocalModelCached()) {
    onProgress?.({ loaded: 1, total: 1, ratio: 1 });
    return;
  }

  if ('storage' in navigator && 'persist' in navigator.storage) {
    try {
      await navigator.storage.persist();
    } catch {
      // best-effort; ignore quota-eviction-prevention failure
    }
  }

  let response: Response;
  try {
    response = await fetch(MODEL_URL);
  } catch (e: any) {
    throw new Error(
      `Couldn't reach the model host. Check your internet, or self-host: ` +
        `download the .task file from HuggingFace (accept Gemma's license first), ` +
        `drop it in /public/models/, and set VITE_LOCAL_MODEL_URL=/models/<file>.task. ` +
        `(Network error: ${e?.message || e})`,
    );
  }

  if (!response.ok || !response.body) {
    if (response.status === 401 || response.status === 403) {
      throw new Error(
        `Model download blocked (${response.status}). The default URL points at ` +
          `HuggingFace, which requires accepting Gemma's license while signed in. ` +
          `Fix: download the .task file manually from HuggingFace, drop it in ` +
          `/public/models/, and set VITE_LOCAL_MODEL_URL=/models/<file>.task.`,
      );
    }
    if (response.status === 404) {
      throw new Error(
        `Model not found at ${MODEL_URL} (404). The official URL may have moved — ` +
          `check https://www.npmjs.com/package/@mediapipe/tasks-genai for the ` +
          `current list, then update VITE_LOCAL_MODEL_URL.`,
      );
    }
    throw new Error(
      `Model fetch failed (${response.status} ${response.statusText}). ` +
        `Consider self-hosting via /public/models/ and VITE_LOCAL_MODEL_URL.`,
    );
  }

  const total = Number(response.headers.get('content-length') || 0);
  const reader = response.body.getReader();
  const chunks: Uint8Array[] = [];
  let loaded = 0;

  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    if (value) {
      chunks.push(value);
      loaded += value.length;
      onProgress?.({
        loaded,
        total: total || loaded,
        ratio: total ? loaded / total : 0,
      });
    }
  }

  const blob = new Blob(chunks as BlobPart[]);
  const cache = await caches.open(CACHE_NAME);
  await cache.put(
    MODEL_URL,
    new Response(blob, {
      headers: {
        'Content-Type': 'application/octet-stream',
        'Content-Length': String(blob.size),
      },
    }),
  );
};

const loadCachedModelBuffer = async (): Promise<Uint8Array> => {
  const cache = await caches.open(CACHE_NAME);
  const match = await cache.match(MODEL_URL);
  if (!match) {
    throw new Error('Model not in cache. Download it first.');
  }
  const buf = await match.arrayBuffer();
  return new Uint8Array(buf);
};

/**
 * Boot MediaPipe with the cached model buffer. Requires `downloadLocalModel`
 * to have completed at least once. Safe to call repeatedly — short-circuits
 * if already initialized, and dedupes concurrent init attempts.
 */
export const initLocalAgent = async (
  onProgress?: ProgressCallback,
): Promise<void> => {
  if (llmInference) return;
  if (initInFlight) return initInFlight;

  initInFlight = (async () => {
    try {
      if (!(await isLocalModelCached())) {
        await downloadLocalModel(onProgress);
      }
      const buffer = await loadCachedModelBuffer();

      const genaiWasm = await FilesetResolver.forGenAiTasks(
        'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-genai/wasm',
      );

      llmInference = await LlmInference.createFromOptions(genaiWasm, {
        baseOptions: { modelAssetBuffer: buffer },
        maxTokens: 4096,
        topK: 40,
        temperature: 0.8,
        randomSeed: 101,
      });
    } catch (err) {
      console.error('Local Agent Init Error:', err);
      llmInference = null;
      throw err;
    } finally {
      initInFlight = null;
    }
  })();

  return initInFlight;
};

/** Random 3-char hash from an unambiguous alphabet (no 0/O/1/I confusion). */
const generateOfflineHash = (): string => {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let out = '';
  for (let i = 0; i < 3; i++) {
    out += chars[Math.floor(Math.random() * chars.length)];
  }
  return out;
};

export const getOfflineHash = (): string | null => offlineHash;

/**
 * Reset the local transcript and seed the (compact) system prompt for
 * the given module. For Module 5 (offline) we also generate a unique
 * #OFFLINE-HASH-XXX that the model is instructed to echo at the end
 * of every reply — and which we enforce as a post-process safety net.
 */
export const startLocalSession = (moduleId: number): void => {
  offlineHash = MODULES_REQUIRING_HASH.has(moduleId)
    ? generateOfflineHash()
    : null;

  const systemPrompt = buildSystemPrompt(moduleId, {
    local: true,
    offlineHash: offlineHash ?? undefined,
  });
  transcript = `<start_of_turn>user\n${systemPrompt}<end_of_turn>\n`;
  activeModuleId = moduleId;
};

const MODULES_REQUIRING_HASH = new Set<number>([5]);

export const getActiveLocalModuleId = (): number | null => activeModuleId;

// ── Output cleaner ──────────────────────────────────────────────────────────

/**
 * MediaPipe doesn't strip control tokens from the returned text.
 * Truncate at the first <end_of_turn> (model should stop there) and
 * remove any stray turn markers from the response.
 */
function cleanModelOutput(raw: string): string {
  const eotIdx = raw.indexOf('<end_of_turn>');
  const truncated = eotIdx !== -1 ? raw.slice(0, eotIdx) : raw;
  return truncated
    .replace(/<start_of_turn>(user|model)\n?/g, '')
    .replace(/<end_of_turn>/g, '')
    .trim();
}

// ── Transcript sliding-window helper ────────────────────────────────────────

/**
 * Rough char-based token estimate (1 token ≈ 4 chars for English).
 * Keeps the system prompt turn intact and drops the oldest conversation
 * turns until the transcript fits within `maxTokenBudget`.
 */
const TURN_OPEN = '<start_of_turn>';
const MAX_TOKEN_BUDGET = 3000; // leave ~1 k tokens headroom for the reply

function trimTranscript(t: string): string {
  const estimatedTokens = Math.ceil(t.length / 4);
  if (estimatedTokens <= MAX_TOKEN_BUDGET) return t;

  // Split on turn boundaries, keeping the delimiter as part of each chunk.
  const turns = t.split(new RegExp(`(?=${TURN_OPEN})`)).filter(Boolean);

  // turns[0] is always the system-prompt turn — never drop it.
  const systemTurn = turns[0];
  let body = turns.slice(1);

  while (body.length > 1 && Math.ceil((systemTurn + body.join('')).length / 4) > MAX_TOKEN_BUDGET) {
    // Drop the oldest user+model pair (2 turns at a time when possible).
    body = body.slice(body.length > 1 ? 2 : 1);
  }

  return systemTurn + body.join('');
}

// ── Gemma raw session (guardrails-only, no module persona) ──────────────────

let gemmaTranscript = '';

/** Reset the gemma transcript and seed with the compact guardrails prompt. */
export const startGemmaSession = (): void => {
  gemmaTranscript = `<start_of_turn>user\n${buildGemmaPrompt()}<end_of_turn>\n`;
};

export const generateGemmaResponse = async (prompt: string): Promise<string> => {
  if (!llmInference) {
    throw new Error('Local model not initialized or still caching.');
  }
  try {
    gemmaTranscript += `<start_of_turn>user\n${prompt}<end_of_turn>\n<start_of_turn>model\n`;
    const raw = await llmInference.generateResponse(trimTranscript(gemmaTranscript));
    const clean = cleanModelOutput(raw);
    gemmaTranscript += `${clean}<end_of_turn>\n`;
    return clean;
  } catch (error) {
    console.error('Gemma Generation Error:', error);
    return 'Error interfacing with Local WebGPU model.';
  }
};

// ── Module local session ─────────────────────────────────────────────────────

export const generateLocalResponse = async (
  prompt: string,
): Promise<string> => {
  if (!llmInference) {
    throw new Error('Local model not initialized or still caching.');
  }
  if (!activeModuleId) {
    throw new Error('Local session not started. Call startLocalSession first.');
  }

  try {
    transcript += `<start_of_turn>user\n${prompt}<end_of_turn>\n<start_of_turn>model\n`;
    const raw = await llmInference.generateResponse(trimTranscript(transcript));
    const clean = cleanModelOutput(raw);
    transcript += `${clean}<end_of_turn>\n`;

    // Safety net: if Gemma forgets to append the offline hash, do it ourselves.
    if (offlineHash && !clean.includes(`#OFFLINE-HASH-${offlineHash}`)) {
      return `${clean}\n\n#OFFLINE-HASH-${offlineHash}`;
    }
    return clean;
  } catch (error) {
    console.error('Local Generation Error:', error);
    return 'Error interfacing with Local WebGPU model.';
  }
};
