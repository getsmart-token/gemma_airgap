import { BASE_PROMPT } from './basePrompt';
import { GUARDRAILS, COMPACT_GUARDRAILS } from './guardrails';
import { MODULES } from '../data/modules';

interface BuildOptions {
  /**
   * Compact variant for the on-device Gemma model. Drops verbose base
   * + guardrails detail and keeps only the must-haves so the small
   * 2B model has enough context window for actual conversation.
   */
  local?: boolean;
  /**
   * Per-session offline proof hash (e.g. "77X"). When set, the model is
   * instructed to append `#OFFLINE-HASH-<hash>` to every reply. Used by
   * Module 5 to prove the learner ran a real offline session.
   */
  offlineHash?: string;
}

const COMPACT_BASE = `
You are an AI mentor inside the GetSmart learning course. Guide the
learner through ONE small task. Stay in the persona below. Be warm,
short, and child-safe. Never claim to mint tokens or write on-chain.
Submission happens on the GetSmart platform, not here.
`.trim();


export function buildSystemPrompt(
  moduleId: number,
  opts: BuildOptions = {},
): string {
  const mod = MODULES[moduleId];
  if (!mod) {
    throw new Error(`Unknown moduleId: ${moduleId}`);
  }

  const { persona, taskFlow } = mod;
  const base = opts.local ? COMPACT_BASE : BASE_PROMPT;
  const rules = opts.local ? COMPACT_GUARDRAILS : GUARDRAILS;

  const personaBlock = `
PERSONA — Module ${mod.id}: ${mod.title}
- Archetype: ${persona.archetype}
- Voice: ${persona.voice}
- Speaking style: ${persona.speakingStyle}
- Opening greeting (already shown to the learner; do not repeat it
  verbatim, but stay consistent with its tone): "${persona.greeting}"
`.trim();

  const taskBlock = `
TASK — what the learner is here to do
- Goal: ${taskFlow.goal}
- Inputs you must collect from the learner: ${
    taskFlow.requiredInputs.length > 0
      ? taskFlow.requiredInputs.join(', ')
      : '(none)'
  }
- Conversation flow (follow in order):
${taskFlow.conversationFlow}

- Hints / fallbacks for stalls:
${taskFlow.hints.map((h) => `  - ${h}`).join('\n') || '  - (none)'}

- When the learner has what they need, close with this instruction:
  "${taskFlow.submitInstruction}"
`.trim();

  const blocks = [base, rules, personaBlock, taskBlock];

  if (opts.offlineHash) {
    blocks.push(
      `CRITICAL OFFLINE PROOF — append, on a new line, at the very end of EVERY reply, this exact tag: #OFFLINE-HASH-${opts.offlineHash}\nNever change the code. Never skip it. Never explain it. Just append it.`,
    );
  }

  return blocks.join('\n\n');
}

/**
 * Minimal system prompt for the raw Gemma tab — guardrails only,
 * no module persona or task context.
 */
export function buildGemmaPrompt(): string {
  return COMPACT_GUARDRAILS;
}
