// @ts-check
// How much to trust a model with the IDE's edits (docs/plans/IDE_PLAN.md §2; owner: "it should adapt to several models, new
// models will appear"). Measured by the P5-0 spike's edit task (docs/research/p5-spike/run.mjs --task edit): "add a
// speed slider to this page; change nothing else", 3 runs each. A model no one has measured is `unknown`, not bad.
// Pure: no DOM, no store.

/** @typedef {{edits: 'good'|'weak'|'unknown', maxTokens: number, measured: string, tried?: string}} ModelProfile */

/**
 * First match wins; ids are matched on the name the farm serves, or the model behind its alias (`underlying`).
 * `catalog`: the farm's capacity-catalog id of the measured model (MODEL_LABELS_PLAN). A farm that says which model a
 * name is (its `/lol/self` models' `catalog` and `plain`) is believed before the name's first letters: see profileFor.
 * Only on the rows whose label holds for that model on every engine (not gemma4's *weak*, measured on Ollama's tag).
 */
const KNOWN = [
  { re: /^qwen3\.8/i, catalog: 'qwen3.8-27b', edits: 'good', maxTokens: 8192, measured: '3/3 edits, 2026-09-28' },
  { re: /^nemotron/i, catalog: 'nemotron-3.5-lightning-30b-a3b', edits: 'good', maxTokens: 8192, measured: '3/3 edits, 2026-09-28' },
  { re: /^ornith/i, edits: 'unknown', maxTokens: 8192, measured: '2/3 edits, 2026-09-28' },
  // Gemma 4 26B, the farm's coding model since 2026-11-09: two of its passing runs needed most of 32,768 (RESULTS "Model trials").
  { re: /^gemma[ -]?4[ :-]?26b/i, catalog: 'gemma-4-26b-a4b', edits: 'good', maxTokens: 32768, measured: '12/15 agent tasks, 2026-11-06' },
  { re: /^gemma4/i, edits: 'weak', maxTokens: 4096, measured: '1/3 edits: it thinks itself out of budget, 2026-09-28' },
  // The farm's vLLM default, as its list names it ("Qwen3.6 35B-A3B · NVFP4"). 8192 held on the five small bench tasks
  // (2026-10-23), but a page written anew in one step does not fit: the owner's debug panel stopped twice at max-tokens
  // (2026-12-09), and on a 32 KB page the write step took 15.4–15.9k (t16: 3 of 3 cut at 8192, 3 of 3 done at 32768).
  // 24576, not 32768: dsh compacts at W − out − 4096, so on a 64k seat 36.9k stays for the page read and a failed edit or
  // two (32768 would leave 28.7k, about 8k past one read; DEVLOG 2026-12-09).
  // `tried`: the panel's line for a model measured but mixed (review 2026-11-15, M3). Still `unknown`, never `good`: pickEditor
  // must keep giving way to Gemma 4 26B where the farm serves both.
  { re: /^qwen3\.6/i, catalog: 'qwen3.6-35b-a3b', edits: 'unknown', maxTokens: 24576, measured: 'a 32 KB page written anew in one step: 3 of 3 cut at 8192, done at 24576, 2026-12-09',
    tried: '3 of 5 tasks on 15 November (10–11 of 15 before)' },
  // Qwen4 35B-A3B (QWEN4_RECIPES_PLAN step 2's client row, due after the v0.2.29 tag): 43/45 on the five agent tasks with
  // the eight skills (night n° 34, 2026-12-15, Ollama, 64k a seat). 32768, not 24576: it thinks long before a big write,
  // and the skills' benches lost 4 runs to max-tokens at 24576 and passed at 32768 (RESULTS "Qwen4 … as a person would
  // meet it"). Matches Ollama's `qwen4:35b-a3b` and Basalt's "Qwen4-35B-A3B-MXFP8 · Basalt".
  { re: /^qwen4/i, catalog: 'qwen4-35b-a3b', edits: 'good', maxTokens: 32768, measured: '43/45 agent tasks with the eight skills, 2026-12-15' },
];
/** A model no one has measured, on a farm that does not say how long a reply may be. */
const UNKNOWN = { edits: 'unknown', maxTokens: 8192, measured: '' };

/**
 * The model a project chat should start on: the current one when a person chose it on this thread or it is good at
 * edits; otherwise the first model the farm serves that is (judged on the model behind an alias); otherwise the
 * current one. A person's own pick is never overridden — the panel's model line says what it is.
 * @param {string} current the model on screen @param {Array<{id: string, underlying?: string|null}>} catalog
 * @param {boolean} chosen a person picked `current` on this thread
 * @returns {string}
 */
export function pickEditor(current, catalog, chosen) {
  const list = Array.isArray(catalog) ? catalog : [];
  const good = (/** @type {any} */ m) => profileFor((m && m.underlying) || (m && m.id), null, m).edits === 'good';
  if (chosen && current) return current;
  if (current && good(list.find((m) => m.id === current) || { id: current })) return current;
  const alt = list.find(good);
  return alt ? alt.id : current;
}

/**
 * A model it has no profile of gets the farm's own reply limit (`farmReply`, the snapshot's backend.replyTokens, farms
 * after farm-v0.0.49) when that is more than the default: a heavy thinker cut at 8192 lost the task (Flint ran out on
 * 8 of 9 p5 tasks there, 2026-10-23), and main's agentMaxTokens keeps the room inside what the window can compact
 * around. A measured model keeps its own.
 * `who`: what the farm says of the name (MODEL_LABELS_PLAN; a farm before it says nothing, and the name is read as
 * before). A name that IS a catalog model and nothing else (`plain`) takes that model's row, whatever it starts with
 * (`hf.co/unsloth/Qwen4-35B-A3B-GGUF:Q4_K_M`). A name that is not (a fine-tune, another size) loses a row's *good*:
 * it was never measured. It keeps a warning (*weak*) and a *tried*: those cost a person nothing when wrong.
 * @param {string|null|undefined} model @param {number|null} [farmReply]
 * @param {{catalog?: string|null, plain?: boolean|null}|null} [who] @returns {ModelProfile}
 */
export function profileFor(model, farmReply = null, who = null) {
  const id = String(model || '');
  const byModel = who && who.plain === true && who.catalog ? KNOWN.find((k) => k.catalog === who.catalog) : null;
  let hit = byModel || KNOWN.find((k) => k.re.test(id));
  if (hit && hit.edits === 'good' && who && who.plain === false) hit = undefined;
  if (hit) return { edits: /** @type {any} */ (hit.edits), maxTokens: hit.maxTokens, measured: hit.measured, ...(hit.tried ? { tried: hit.tried } : {}) };
  const room = Math.floor(Number(farmReply));
  return { ...UNKNOWN, maxTokens: Number.isFinite(room) && room > UNKNOWN.maxTokens ? room : UNKNOWN.maxTokens };
}
