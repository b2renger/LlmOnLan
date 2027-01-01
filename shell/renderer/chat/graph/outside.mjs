// @ts-check
// A published graph that leaves with a page (docs/plans/EXPORT_PROJECT_PLAN.md step 1): what of it goes, and which of its
// boxes do not work without LlmOnLan. PURE: no DOM, no run. Read on both sides: by the export, which says it before it
// writes anything, and by the exported app's engine (assets/export-app/engine.mjs), where the same box refuses in the same words.

import { publishOf } from './publish.mjs';

/** The boxes that need neither this app, a service of the farm, nor a device: the page and a model are enough. */
export const OUTSIDE = new Set(['note', 'image', 'ask', 'split', 'repeat', 'filter', 'collect', 'condition', 'toggle', 'timer', 'code', 'preview', 'render']);

/** These boxes and all that feeds them, loops included. @param {any} doc @param {string[]} ids @returns {Set<string>} */
function upstream(doc, ids) {
  const seen = new Set(ids);
  const todo = [...seen];
  while (todo.length) {
    const id = todo.pop();
    for (const w of doc.wires) if (w.to === id && !seen.has(w.from)) { seen.add(w.from); todo.push(w.from); }
  }
  return seen;
}
/** The boxes the published outputs are made from. @param {any} doc @param {Map<string, any>} specs */
const needed = (doc, specs) => upstream(doc, publishOf(doc, specs).outputs.map((d) => d.part));

/** The boxes that will not work outside. `stops`: an output is made from it; else the page never sees it, and it stays here.
 * @param {any} doc @param {Map<string, any>} specs @returns {{part: any, stops: boolean}[]} */
export function lost(doc, specs) {
  const need = needed(doc, specs);
  return doc.parts.filter((/** @type {any} */ p) => !OUTSIDE.has(p.type) && !(specs.get(p.type) || {}).inert)
    .map((/** @type {any} */ part) => ({ part, stops: need.has(part.id) }));
}

/** The graph as it leaves: the boxes an output is made from and nothing else. No answer, no note, no history; what a page
 * gives is empty (the text or the photo a person tried it with is theirs), and so are the settings of a box that will not
 * work there (an address, a device). Any other box keeps what was put in it, which the graph may need: `filled` names those.
 * @param {any} doc @param {Map<string, any>} specs */
export function leaving(doc, specs) {
  const publish = publishOf(doc, specs);
  // An input that no output is made from stays an input, with a box it feeds: the page still gives it, and it would be refused.
  const made = needed(doc, specs);
  const need = upstream(doc, [...made, ...publish.inputs.filter((d) => !made.has(d.part)).map((d) => doc.wires.find((/** @type {any} */ w) => w.from === d.part).to)]);
  const given = new Set(publish.inputs.map((d) => d.part));
  const bare = (/** @type {any} */ p) => (OUTSIDE.has(p.type) ? p.settings : {});
  const empty = (/** @type {any} */ p) => (p.type === 'image' ? { dataUrl: '', name: '', w: 0, h: 0 } : { text: '' });
  return {
    id: doc.id, title: doc.title || '', createdAt: doc.createdAt,
    parts: doc.parts.filter((/** @type {any} */ p) => need.has(p.id)).map((/** @type {any} */ p) => ({
      id: p.id, type: p.type, x: p.x, y: p.y, settings: given.has(p.id) ? { ...p.settings, ...empty(p) } : bare(p),
    })),
    wires: doc.wires.filter((/** @type {any} */ w) => need.has(w.from) && need.has(w.to)),
    settings: { publish },
  };
}
/** Of a graph as it leaves, the Text and Image boxes that go with what a person put in them, a text that the screen hides under what an arrow brought included. @param {any} doc what `leaving` gave @returns {any[]} */
export const filled = (doc) => doc.parts.filter((/** @type {any} */ p) => (p.type === 'image' ? p.settings.dataUrl : p.type === 'note' && String(p.settings.text || '').trim()));
