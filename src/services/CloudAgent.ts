import { GoogleGenAI, type Chat } from '@google/genai';
import { buildSystemPrompt, buildGemmaPrompt } from '../prompts/buildSystemPrompt';

const apiKey = import.meta.env.VITE_GEMINI_API_KEY || '';

/**
 * Default: gemma-4-26b-a4b-it — Gemma 4 MoE model via the Gemini API.
 * Override via VITE_GEMINI_MODEL:
 *   gemma-4-27b-it      (dense, higher quality)
 *   gemini-2.5-flash    (Gemini fallback, faster for non-Gemma use)
 * Docs: https://ai.google.dev/gemma/docs/core/gemma_on_gemini_api
 *
 * NOTE: Gemma 4 thinking is OFF by default — do NOT send thinkingConfig.
 * Gemini 2.5+ needs thinkingBudget: 0 to disable thinking explicitly.
 */
const cloudModelId =
  import.meta.env.VITE_GEMINI_MODEL?.trim() || 'gemma-4-26b-a4b-it';

const ai = new GoogleGenAI({ apiKey });

const isGemma = (id: string) => /^gemma-/i.test(id);

let chat: Chat | null = null;
let activeModuleId: number | null = null;
let gemmaChat: Chat | null = null;

/**
 * Start (or restart) a chat session for the given module.
 * Uses ai.chats.create per the official Gemma/Gemini multi-turn docs.
 *
 * Thinking config notes (from the doc):
 * - Gemma 4: only "high" is supported to ENABLE thinking. Off by default.
 *   Do not send thinkingConfig for Gemma at all.
 * - Gemini 2.5+: thinkingBudget: 0 disables thinking for faster replies.
 */
export const startCloudSession = (moduleId: number): void => {
  const systemInstruction = buildSystemPrompt(moduleId);

  const config: Record<string, unknown> = {
    systemInstruction,
    maxOutputTokens: 256,
    temperature: 0.85,
  };

  if (!isGemma(cloudModelId)) {
    // Disable thinking on Gemini 2.5+ for faster conversational replies.
    config.thinkingConfig = { thinkingBudget: 0 };
  }
  // Gemma 4 thinking is OFF by default — no thinkingConfig needed.

  chat = ai.chats.create({
    model: cloudModelId,
    config,
    // Pre-arm with an acknowledgement turn so the model treats the
    // system prompt as binding (Gemma has no native system role;
    // Google merges systemInstruction into the first user turn).
    history: [
      {
        role: 'user',
        parts: [{ text: 'Acknowledge by replying with the single word: Understood.' }],
      },
      {
        role: 'model',
        parts: [{ text: 'Understood.' }],
      },
    ],
  });
  activeModuleId = moduleId;
};

export const getActiveCloudModuleId = (): number | null => activeModuleId;

/** Start a guardrails-only cloud chat session for the raw Gemma tab. */
export const startGemmaCloudSession = (): void => {
  const config: Record<string, unknown> = {
    systemInstruction: buildGemmaPrompt(),
    maxOutputTokens: 512,
    temperature: 0.85,
  };

  if (!isGemma(cloudModelId)) {
    config.thinkingConfig = { thinkingBudget: 0 };
  }

  gemmaChat = ai.chats.create({
    model: cloudModelId,
    config,
    history: [
      {
        role: 'user',
        parts: [{ text: 'Acknowledge by replying with the single word: Understood.' }],
      },
      {
        role: 'model',
        parts: [{ text: 'Understood.' }],
      },
    ],
  });
};

export const sendGemmaCloudMessage = async (text: string): Promise<string> => {
  if (!gemmaChat) {
    throw new Error('Gemma cloud session not initialized. Call startGemmaCloudSession first.');
  }
  try {
    const response = await gemmaChat.sendMessage({ message: text });
    return stripLeakedReasoning(response.text ?? '');
  } catch (error) {
    console.error('Gemma Cloud Error:', error);
    return 'Transmission interrupted. Check your connection.';
  }
};

export const sendCloudMessage = async (text: string): Promise<string> => {
  if (!chat) {
    throw new Error('Cloud session not initialized. Call startCloudSession first.');
  }
  try {
    const response = await chat.sendMessage({ message: text });
    return stripLeakedReasoning(response.text ?? '');
  } catch (error) {
    console.error('Cloud Agent Error:', error);
    return 'Transmission interrupted. The Aithority might be jamming our cloud signal.';
  }
};

/**
 * Last-line defense against reasoning-scratchpad leaks (Role:/Plan: etc).
 * Drops everything before the first blank line that's followed by prose.
 */
function stripLeakedReasoning(raw: string): string {
  const text = raw.trim();
  const leakHeaders = /^- ?(Role|Goal|Status|Instruction|Plan)\s*:/im;
  if (!leakHeaders.test(text)) return text;
  const parts = text.split(/\n\s*\n/);
  for (let i = 1; i < parts.length; i++) {
    const p = parts[i].trim();
    if (p && !/^[-*\d]/.test(p) && !leakHeaders.test(p)) {
      return parts.slice(i).join('\n\n').trim();
    }
  }
  return text;
}
