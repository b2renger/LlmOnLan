// @ts-check
// A published graph (docs/plans/COMPUTER_BACKEND_PLAN.md step 2): what goes in, what comes out, and the tool a chat sees.
// PURE: no DOM, no run. computer/published.mjs runs it; src/main/mcp.ts lists it.
//
// `doc.settings.publish = {on, name, what, inputs: [{part, name}], outputs: [{part, name}]}`. On the document and not on
// the boxes: naming a doorway changes no answer, so it marks nothing stale, and no tool can write it (set_box reaches a
// box's settings only). A person publishes, in the Computer. A copy or a file from someone never arrives published
// (computer/docstore.mjs `duplicate`, graph/serialize.mjs `fromJson`).

import { partById, wiresInto } from './model.mjs';
import { handed } from './person-only.mjs';
import { swapBytes, textOf } from './parts/common.mjs';

/** Boxes that wait for a person or a device: with one of them a call from a chat would hang (a Watch box: have nothing to say). */
export const WAITS = Object.freeze(['button', 'confirm', 'dialog', 'converse', 'watch', 'receive', 'trigger']);
/** What goes to the farm with each message of a chat, so it is short. */
export const NAME_MAX = 60;
export const WHAT_MAX = 300;
/** What a tool's answer may weigh in a chat. */
export const ANSWER_MAX = 24000;
const PREFIX = 'graph_';
/** The pages a person said yes to, in the store: {graph id: [{project, created, name}]}. */
export const PAGES_KEY = 'computer:pages';

/** @typedef {{part: string, name: string}} Door */
/** @typedef {{on: boolean, name: string, what: string, inputs: Door[], outputs: Door[]}} Publish */

/** PURE: a name a program can use: "Légende ma photo" → `legende_ma_photo`. '' when nothing is left. @param {any} s */
export function slug(s) {
  return String(s || '').normalize('NFD').replace(/\p{M}+/gu, '').toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_+|_+$/g, '').slice(0, 40).replace(/_+$/, '');
}

/** PURE: each name made different from the ones before it. @param {string[]} names @param {string} fallback */
export function unique(names, fallback) {
  const taken = new Set();
  return names.map((n) => {
    const base = slug(n) || fallback;
    let out = base;
    for (let i = 2; taken.has(out); i += 1) out = `${base}_${i}`;
    taken.add(out);
    return out;
  });
}

/** What a door is filled with: a Text box takes a text, an Image box a picture. Sound and documents wait (step 3 left them out). */
const KINDS = Object.freeze({ note: 'text', image: 'picture' });
const kindOf = (/** @type {any} */ p) => /** @type {any} */ (KINDS)[(p || {}).type] || '';

/** The Text and Image boxes nothing is wired into, and that feed something. @param {any} doc @returns {any[]} */
export function canGoIn(doc) {
  return doc.parts.filter((/** @type {any} */ p) => kindOf(p)
    && !doc.wires.some((/** @type {any} */ w) => w.to === p.id) && doc.wires.some((/** @type {any} */ w) => w.from === p.id));
}

/** The boxes that end up holding something, the ones at the end of the graph first. @param {any} doc @param {Map<string, any>} specs */
export function canComeOut(doc, specs) {
  const ins = new Set(canGoIn(doc).map((p) => p.id));
  const feeds = new Set(doc.wires.map((/** @type {any} */ w) => w.from));
  const list = doc.parts.filter((/** @type {any} */ p) => {
    const spec = specs.get(p.type);
    return !!spec && !spec.inert && !!spec.output && !ins.has(p.id) && !WAITS.includes(p.type) && !(p.type === 'note' && !feeds.has(p.id) && !wiredInto(doc, p.id));
  });
  return [...list.filter((p) => !feeds.has(p.id)), ...list.filter((p) => feeds.has(p.id))];
}

const wiredInto = (/** @type {any} */ doc, /** @type {string} */ id) => doc.wires.some((/** @type {any} */ w) => w.to === id);

/** PURE: what the document says, without the boxes that are gone or can no longer serve. @param {any} doc @param {Map<string, any>} specs @returns {Publish} */
export function publishOf(doc, specs) {
  const raw = (doc && doc.settings && doc.settings.publish) || {};
  const keep = (/** @type {any} */ list, /** @type {any[]} */ able) => {
    const ids = new Set(able.map((p) => p.id));
    return (Array.isArray(list) ? list : []).filter((d) => d && ids.has(d.part)).map((d) => ({ part: String(d.part), name: String(d.name || '').slice(0, NAME_MAX) }));
  };
  return {
    on: raw.on === true, name: String(raw.name || '').slice(0, NAME_MAX), what: String(raw.what || '').slice(0, WHAT_MAX),
    inputs: keep(raw.inputs, canGoIn(doc)), outputs: keep(raw.outputs, canComeOut(doc, specs)),
  };
}

/** PURE: the name a door is first given: its arrow's, which names what it carries. An arrow leaving the box, or the only one
 * into a box that just shows or keeps what arrives (into any other, an arrow names what that box is given).
 * @param {any} doc @param {any} p @param {'inputs'|'outputs'} side */
export function doorName(doc, p, side) {
  const into = doc.wires.filter((/** @type {any} */ w) => w.to === p.id);
  const arrow = doc.wires.find((/** @type {any} */ w) => w.from === p.id && w.label) || (['preview', 'note'].includes(p.type) && into.length === 1 ? into[0] : null);
  return (arrow && arrow.label) || (side === 'outputs' ? 'answer' : kindOf(p));
}

/** PURE: what the panel shows the first time: every text that comes in and every empty Image box (one that holds a picture
 * keeps it, unless a person ticks it: a graph that needs a picture is for a page only), every end that is not a voice or a device.
 * @param {any} doc @param {Map<string, any>} specs @returns {Publish} */
export function suggest(doc, specs) {
  const feeds = new Set(doc.wires.map((/** @type {any} */ w) => w.from));
  const ends = canComeOut(doc, specs).filter((p) => !feeds.has(p.id) && !['speak', 'send', 'home-command'].includes(p.type));
  const ins = canGoIn(doc).filter((p) => !(p.settings || {}).dataUrl);
  const inNames = unique(ins.map((p) => doorName(doc, p, 'inputs')), 'text');
  const outNames = unique(ends.map((p) => doorName(doc, p, 'outputs')), 'answer');
  return {
    on: false, name: String(doc.title || '').slice(0, NAME_MAX), what: '',
    inputs: ins.map((p, i) => ({ part: p.id, name: inNames[i] })), outputs: ends.map((p, i) => ({ part: p.id, name: outNames[i] })),
  };
}

/** PURE: a box's name in a list: its kind, and its first words. @param {any} p @param {Map<string, any>} specs */
export function boxName(p, specs) {
  const s = p.settings || {};
  const words = String(s.title || s.instruction || s.task || s.text || '').replace(/\s+/g, ' ').trim();
  const kind = (specs.get(p.type) || {}).label || p.type;
  return words ? `${kind}: ${words.length > 42 ? `${words.slice(0, 42)}…` : words}` : kind;
}

/** PURE: why this graph can't be a tool, or ''. `waits` names the box. @param {any} doc @param {Map<string, any>} specs @returns {{why: ''|'handed'|'waits'|'no-output', type?: string}} */
export function blocked(doc, specs) {
  if (handed(doc)) return { why: 'handed' };
  const w = doc.parts.find((/** @type {any} */ p) => WAITS.includes(p.type));
  if (w) return { why: 'waits', type: w.type };
  return publishOf(doc, specs).outputs.length ? { why: '' } : { why: 'no-output' };
}

/** What a page gets from a box. A Preview hands on the picture it drew, except a page of text; on *auto* what it is given decides. */
function gives(/** @type {any} */ p) {
  if (p.type === 'image' || p.type === 'render') return 'picture';
  const mode = p.type === 'preview' ? String((p.settings || {}).mode || 'auto') : 'markdown';
  return mode === 'markdown' ? 'text' : mode === 'auto' ? 'text or picture' : 'picture';
}

/** PURE: one published graph as a tool, but its name. null when it is not published or can't be. @param {any} doc @param {Map<string, any>} specs */
export function toolOf(doc, specs) {
  const p = publishOf(doc, specs);
  if (!p.on || blocked(doc, specs).why) return null;
  const name = p.name || String(doc.title || '') || 'graph';
  const ins = unique(p.inputs.map((d) => d.name), 'text');
  const kinds = p.inputs.map((d) => kindOf(partById(doc, d.part)));
  const outs = unique(p.outputs.map((d) => d.name), 'answer');
  return {
    title: name, what: p.what,
    inputs: ins.map((n, i) => ({ name: n, kind: kinds[i] })), outputs: outs.map((n, i) => ({ name: n, kind: gives(partById(doc, p.outputs[i].part)) })),
    id: String(doc.id), at: Number(doc.createdAt) || 0, slug: slug(name) || slug(doc.id) || 'graph',
    description: `${p.what || `Runs "${name}".`} (A graph this person made in the Computer and published: "${name}". Gives: ${p.outputs.map((d) => d.name || 'answer').join(', ')}.)`,
    inputSchema: {
      type: 'object',
      properties: Object.fromEntries(p.inputs.map((d, i) => [ins[i], { type: 'string', description: d.name || 'text' }])),
      ...(ins.length ? { required: ins } : {}),
    },
  };
}

/** PURE: the tools with their names, the oldest graph keeping the plain one. @param {any[]} list what `toolOf` gave */
export function namedTools(list) {
  const sorted = [...list].sort((a, b) => a.at - b.at || (a.id < b.id ? -1 : 1));
  const names = unique(sorted.map((x) => x.slug), 'graph');
  return sorted.map(({ at: _at, slug: _slug, ...x }, i) => ({ ...x, name: PREFIX + names[i] }));
}

/** PURE: can a chat use it? Open WebUI hands a tool texts only, never a picture: that graph is for a page. @param {any} tool */
export const forChat = (tool) => tool.inputs.every((/** @type {any} */ x) => x.kind === 'text');
/** PURE: the graph a page names: as the panel shows it (`caption_my_photo`), as a chat does, or by its title. @param {any[]} tools @param {any} name */
export function byName(tools, name) {
  const s = PREFIX + slug(String(name || '').replace(/^graph_/, ''));
  return tools.find((x) => x.name === s) || tools.find((x) => PREFIX + slug(x.title) === s) || null;
}

/**
 * PURE: the copy a call runs. The person's graph is never touched: not its text, not its answers. Its ids are the graph's
 * own with a prefix, not new ones: boxes keep things by id while they run (Preview its picture), and new ids would add
 * some at each call. No answer comes along, so a web address is read again.
 * @param {any} doc @param {Map<string, any>} specs @param {any} args a text for a Text box, the intake's {dataUrl, name, w, h} for an Image box @returns {{doc: any, missing: string[]}}
 */
export function copyFor(doc, specs, args) {
  const at = (/** @type {string} */ id) => `run:${id}`;
  const p = publishOf(doc, specs);
  const keys = unique(p.inputs.map((d) => d.name), 'text');
  /** @type {string[]} */ const missing = [];
  /** @type {Map<string, any>} */ const given = new Map();
  p.inputs.forEach((d, i) => {
    const v = args && args[keys[i]];
    if (kindOf(partById(doc, d.part)) === 'picture') { if (v && v.dataUrl) given.set(d.part, v); else missing.push(keys[i]); return; }
    const s = typeof v === 'string' ? v : v === undefined || v === null ? '' : JSON.stringify(v);
    if (s.trim()) given.set(d.part, { text: s }); else missing.push(keys[i]);
  });
  const parts = doc.parts.map((/** @type {any} */ x) => ({
    ...x, id: at(x.id), state: 'idle', value: null, error: null, stats: null, fanout: null, demo: false,
    settings: given.has(x.id) ? { ...x.settings, ...given.get(x.id) } : x.settings,
  }));
  const wires = doc.wires.map((/** @type {any} */ w) => ({ ...w, id: at(w.id), from: at(w.from), to: at(w.to) }));
  const { publish: _p, ...settings } = doc.settings || {};
  return { doc: { ...doc, parts, wires, settings }, missing };
}

/** What a box holds, as text. A picture is a data URL for a page, and only named for a chat. A Preview gives a page the
 * picture it drew, and a chat what it was given to show, which is also all a page of text has. @param {any} doc @param {any} part @param {boolean} pictures */
function heldText(doc, part, pictures) {
  const drawn = !!part.value && part.value.kind === 'image';
  if (drawn && pictures) return String((part.value.data || {}).dataUrl || '');
  if (part.type !== 'preview') return drawn ? '(a picture: it can be seen in the Computer only)' : textOf(part.value);
  const fed = Object.values(wiresInto(doc, part.id)).flat().map((/** @type {any} */ w) => textOf((partById(doc, w.from) || {}).value)).join('\n\n');
  return part.state === 'done' ? fed.trim() || String((part.settings || {}).source || '') : '';
}

/** PURE: what came out of a run. @param {any} doc the person's graph @param {any} ran the copy, after its run @param {Map<string, any>} specs @param {boolean} [pictures] a page is asking
 * @param {string[]} [barred] the boxes of the copy a Condition or a Gate closed the way to: an answer behind the branch not taken is not there, and is missing only when nothing else came out */
export function resultOf(doc, ran, specs, pictures = false, barred = []) {
  const outs = publishOf(doc, specs).outputs;
  const keys = unique(outs.map((d) => d.name), 'answer');
  /** @type {Record<string, string>} */ const values = {};
  /** @type {string[]} */ const missing = [];
  /** @type {string[]} */ const shut = [];
  outs.forEach((d, i) => {
    const part = partById(ran, `run:${d.part}`);
    const held = part ? heldText(ran, part, pictures) : '';
    // A chat reads words: a picture that a box gives as text, or inside an object, filled its answer with 24,000 characters of base64.
    const text = pictures ? held : swapBytes(held, (url, what) => `(${what}, ${Math.round(url.length * 0.75 / 1024)} KB: it can be seen in LOL Computer only)`);
    if (text.trim()) values[keys[i]] = text; else (barred.includes(`run:${d.part}`) ? shut : missing).push(keys[i]);
  });
  return { values, missing: Object.keys(values).length ? missing : [...missing, ...shut] };
}

/** PURE: the answer a model reads: the text alone when the graph gives one answer, else each with its name; also the only one of several, which says the way a Condition took.
 * @param {Record<string, string>} values @param {number} [of] how many answers the graph gives */
export function answerText(values, of = 1) {
  const keys = Object.keys(values);
  const all = keys.length === 1 && of < 2 ? values[keys[0]] : keys.map((k) => `## ${k}\n${values[k]}`).join('\n\n');
  return all.length > ANSWER_MAX ? `${all.slice(0, ANSWER_MAX)}\n… (cut: ${all.length} characters in all)` : all;
}
