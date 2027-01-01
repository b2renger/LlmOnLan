// @ts-check
// A question typed in the Docs (COMPUTER_USE_PLAN §1, step 3): what is sent to the farm's model, and what its answer may be. The question and the
// text of the tutorials go (docs/context/privacy.md); the answer is a tutorial and a step of it, or nothing. Measured: docs/spike/runs/show-and-tell.
import { TUTORIALS } from './docs.mjs';

export const SCHEMA = { type: 'object', properties: { reason: { type: 'string', maxLength: 160 }, tutorial: { type: 'integer', minimum: 0, maximum: Math.max(...TUTORIALS.map((t) => t.n)) }, step: { type: 'integer', minimum: 0, maximum: 6 } }, required: ['reason', 'tutorial', 'step'], additionalProperties: false };
const LIST = TUTORIALS.map((t) => `[${t.n}] ${t.title}. ${t.what} ${t.steps.map((s, i) => `(${i + 1}) ${Array.isArray(s) ? s[0] : s}`).join(' ')}`).join('\n');
/** @param {string} q */
export const prompt = (q) => `These are the tutorials of the program LlmOnLan, each with its numbered steps:\n${LIST}\n\nSomebody asks: "${q.replace(/\s+/g, ' ').trim().slice(0, 400)}". Give the reason in a few words, then the number of the tutorial that answers it and the step where the answer is, or 0 and 0 if none does.`;
/** The model's answer, checked: a tutorial people have and one of its steps, or null. @param {any} v @returns {{ id: string, step: number } | null} */
export function read(v) {
  const t = v && TUTORIALS.find((x) => x.n === v.tutorial); if (!t) return null;
  return { id: t.id, step: Number.isInteger(v.step) && v.step >= 1 && v.step <= t.steps.length ? v.step : 0 };
}
