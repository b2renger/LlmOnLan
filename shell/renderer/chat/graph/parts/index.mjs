// @ts-check
// The part catalogue: the ONE place that knows which part types exist (plan §2.6 BG-5).
//
// C1 shipped three: Note (a literal), Ask (the farm call) and Collect (the join). C2 adds Split,
// Repeat, Filter, From thread and To thread; C3 adds Code, Render, File — and Image/Look, which
// wait on P3's attachment intake (BH-10). A new part
// is a new file next to these plus one row in `partSpecs()` — nothing else in the Computer knows a
// part type by name, which is the property that keeps C2 and C3 from touching the engine.
//
// The strings file is imported HERE, before any spec is built, because `PartSpec.label` is resolved
// through `t()` at module load (BG-5).

import '../../strings/parts.en.mjs';
// K4 kickoff (COMPUTER_PLAN §6.2 + addendum KD-1): C1's `note.mjs` is GONE and `text.mjs` takes
// its row. THE TYPE ID IS STILL `note` — every stored graph, every fixture and every test that
// says `type:'note'` keeps working; what changes is the file, the label ("Text") and, when K4-U1
// lands it, the input port that lets an Instruction's answer land in a box you can read.
import { textPart } from './text.mjs';
// K2 landing (COMPUTER_PLAN §11 K2): the C1 `ask.mjs` is GONE and `instruction.mjs` takes its
// row. The type id is still `ask`, so every stored graph keeps loading; what changed is the file,
// the label, the single `in` port and the prompt assembly (graph/bind.mjs). The C1 port name
// `context` is carried across by `PORT_ALIASES` in graph/model.mjs, so an existing document's
// wires survive the swap.
import { instruction } from './instruction.mjs';
import { collect } from './collect.mjs';
// C2 (§2.6 BH-1): the fan-out family and the two bridges to the conversation. The rows are here
// from the C2 kickoff so no two builders contend for this file; C2-U3 replaces each part FILE
// wholesale (BH-9), never this catalogue.
import { splitPart } from './split.mjs';
import { repeat } from './repeat.mjs';
import { filter } from './filter.mjs';
import { fromThread } from './from-thread.mjs';
import { toThread } from './to-thread.mjs';
// C3 (§2.6 BJ): the sandbox parts and the one that leaves the graph. Same rule as C2 — the rows
// are here from the C3 kickoff so no two builders contend for this file; C3-U2 replaces each part
// FILE wholesale, never this catalogue.
import { code } from './code.mjs';
import { render } from './render.mjs';
import { file } from './file.mjs';
// K3 (COMPUTER_PLAN §6.6): the six control parts, which are what turns a canvas of literals and
// generations into an agent canvas. The rows are here from the K3 kickoff so no two builders
// contend for this file; K3-U2 replaces each part FILE wholesale, never this catalogue.
// They sit at the END of the palette on purpose: the nine data parts are what a first-time reader
// meets, and the controls are what lesson 9 onwards adds.
import { button } from './button.mjs';
import { condition } from './condition.mjs';
import { confirm } from './confirm.mjs';
import { dialog } from './dialog.mjs';
import { toggle } from './toggle.mjs';
import { timer } from './timer.mjs';
// K4 (COMPUTER_PLAN §6.4, §6.5, §6.7): the picture, the window onto what was made, and the three
// parts that are there for the READER. Same rule as C2/C3/K3 — the rows are here from the K4
// kickoff so no two builders contend for this file; each unit replaces its part FILE wholesale,
// never this catalogue. `render` leaves the palette for `preview` and stays LEGACY-loadable.
import { image } from './image.mjs';
import { preview } from './preview.mjs';
import { sticky } from './sticky.mjs';
import { section } from './section.mjs';
import { title } from './title.mjs';
// K6 kickoff (addendum KF-4/KF-5/KF-6): the two boxes that HOLD a file — a PDF the farm reads the
// text of, and a sound file played here. Same rule as C2/C3/K3/K4 — the rows are here from the
// kickoff so no two builders contend for this file; K6-U2 and K6-U3 replace their part FILES
// wholesale, never this catalogue. They sit in "bring in", right after Image.
import { documentPart } from './document.mjs';
import { audioPart } from './audio.mjs';
// Ecosystem plan v2 §4.2: the way in for web data (one GET, checked in main).
import { fetchPart } from './fetch.mjs';
// Owner, 2026-09-27: a data.gouv.fr dataset from a pasted link (its description, profile and rows).
import { openDataPart } from './opendata.mjs';
// Ecosystem plan v2 §3.2: Laya on the farm, one multiple-choice question per item.
import { classifyPart } from './classify.mjs';
// SVG_TRACE_PLAN step 2: a picture redrawn as an SVG by the farm's SVG tracer.
import { tracePart } from './trace.mjs';
// Ecosystem plan v2 P4 (the spike passed): a model in short steps with a few tools, never an output.
import { agentPart } from './agent.mjs';
// Ecosystem plan v2 §3.3: says what arrives, with the farm's voice or this computer's.
import { speakPart } from './speak.mjs';
// docs/archive/plans/COMPUTER_VOICE_PLAN.md (2026-10-12): a spoken conversation, started only by a person's ● Start.
import { conversePart } from './converse.mjs';
// Ecosystem plan v2 §3.5, P3a: outputs to the world, through ONE choke point in main.
import { sendPart } from './send.mjs';
// P3a-2: what a board says over USB, coming into a graph.
import { receivePart } from './receive.mjs';
// COMPUTER_SENSES_PLAN (2026-12-30): the camera, looked at on this computer.
import { watchPart } from './watch.mjs';
// P3b: a box that starts runs by itself (a message on the farm's bus, a schedule), only while armed.
import { triggerPart } from './trigger.mjs';
// docs/HOME_ASSISTANT.md (2026-10-09): the Home Assistant a person linked — read the devices they picked, switch one.
import { homeReadPart, homeCommandPart } from './home.mjs';
// K5 kickoff (addendum KE-2): the ＋ menu is GROUPED, every row says what it does, and it offers
// PRESETS — a part type plus the settings that make it a named box ("p5.js sketch" is a Preview in
// p5 mode with starter code). The groups, the glyphs and the plain parts' one-liners are catalogue
// knowledge and live HERE; the presets live in ./creative.mjs (K5-U1); the menu that draws them is
// graph/palette-menu.mjs (K5-U2), fed by graph/palette.mjs `buildPalette(paletteCatalogue(), specs)`.
import { t, hasKey } from '../../core/i18n.mjs';
import '../../strings/palette.en.mjs';
import { creativePresets } from './creative.mjs';

/** @typedef {import('../../core/types.mjs').PartSpec} PartSpec */

/**
 * LEGACY (K1 landing, COMPUTER_PLAN §3.2). `from-thread` and `to-thread` existed to move text
 * between a graph and the conversation that owned it. A library document has no conversation, so
 * the two are OUT of the palette — a reader can no longer place one — but they stay in `specMap()`
 * so a MIGRATED graph that contains one still loads instead of tripping `part:unknown-type`. They
 * render a `legacy` badge and `run()` refuses in one sentence (graph/parts/{from,to}-thread.mjs).
 * K4 kickoff (COMPUTER_PLAN §6.5): `render` joins them. Preview is what a reader places now —
 * markdown and SVG for free, html/three/p5 as a snapshot from the one guest — and C3's Render
 * would be a second, worse door to the same sandbox. It stays in `specMap()` because graphs made
 * in C3 contain one.
 * @type {PartSpec[]}
 */
const LEGACY = [fromThread, toThread, render];

/** The catalogue, in palette order — what the ＋ menu offers. The ＋ menu itself sorts by
 * `spec.order`, so this array is the reading order and `order` is the drawn one.
 * @returns {PartSpec[]} */
export function partSpecs() {
  return [textPart, instruction, classifyPart, tracePart, agentPart, conversePart, watchPart, splitPart, repeat, filter, code, collect, preview, speakPart, sendPart, receivePart, triggerPart, file, image,
    documentPart, audioPart, fetchPart, openDataPart, homeReadPart, homeCommandPart,
    button, condition, confirm, dialog, toggle, timer,
    sticky, section, title];
}

/**
 * K6 kickoff (addendum KF-4): the part type that HOLDS a kind of file — how a dropped PDF finds
 * the Document box without anything outside this catalogue knowing a part type by name. Read by
 * computer/drops.mjs. The first palette spec declaring `holds === kind` wins; null when none does.
 * @param {string} kind 'image' | 'pdf' | 'audio' | 'text' @returns {string|null}
 */
export function holderOf(kind) {
  const spec = partSpecs().find((s) => /** @type {any} */ (s).holds === kind);
  return spec ? spec.type : null;
}

/** Every type the engine can LOAD: the palette plus the legacy parts. @returns {Map<string, PartSpec>} */
export function specMap() {
  return new Map([...partSpecs(), ...LEGACY].map((s) => [s.type, s]));
}

/** @typedef {import('../../core/types.mjs').PaletteGroup} PaletteGroup */
/** @typedef {import('../../core/types.mjs').PartPreset} PartPreset */

/** The five groups, in menu order (COMPUTER_PLAN §6's table). Frozen. */
export const PALETTE_GROUPS = /** @type {readonly PaletteGroup[]} */ (Object.freeze(['bring', 'think', 'show', 'control', 'annotate']));

/** A group's heading. @param {string} group @returns {string} */
export function groupLabel(group) {
  switch (group) {
    case 'bring': return t('palette.groupBring');
    case 'think': return t('palette.groupThink');
    case 'show': return t('palette.groupShow');
    case 'control': return t('palette.groupControl');
    case 'annotate': return t('palette.groupAnnotate');
    default: return String(group);
  }
}

/**
 * Where each PLAIN part sits in the menu (COMPUTER_PLAN §6's table, frozen at the K5 kickoff), its
 * glyph, and the one line that says what it does. `order` is the order WITHIN the group; the
 * creative presets slot between these numbers (./creative.mjs). A glyph is one to three plain
 * characters — no icon font, no emoji, legible at 12 px.
 * @returns {Record<string, {group: PaletteGroup, order: number, glyph: string, desc: string}>}
 */
function partMeta() {
  return {
    note: { group: 'bring', order: 10, glyph: 'T', desc: t('palette.descNote') },
    image: { group: 'bring', order: 20, glyph: '▣', desc: t('palette.descImage') },
    document: { group: 'bring', order: 22, glyph: 'PDF', desc: t('palette.descDocument') },
    audio: { group: 'bring', order: 24, glyph: '♪', desc: t('palette.descAudio') },
    fetch: { group: 'bring', order: 32, glyph: 'URL', desc: t('palette.descFetch') },
    opendata: { group: 'bring', order: 33, glyph: 'FR', desc: t('palette.descOpenData') },
    receive: { group: 'bring', order: 34, glyph: 'IN', desc: t('palette.descReceive') },
    home: { group: 'bring', order: 36, glyph: '⌂', desc: t('palette.descHome') },
    'home-command': { group: 'show', order: 897, glyph: '⌂→', desc: t('palette.descHomeCommand') },
    trigger: { group: 'control', order: 620, glyph: '⚡', desc: t('palette.descTrigger') },
    file: { group: 'bring', order: 30, glyph: '⎘', desc: t('palette.descFile') },
    ask: { group: 'think', order: 100, glyph: '✦', desc: t('palette.descAsk') },
    classify: { group: 'think', order: 250, glyph: 'A|B', desc: t('palette.descClassify') },
    trace: { group: 'think', order: 255, glyph: '▣→', desc: t('palette.descTrace') },
    agent: { group: 'think', order: 260, glyph: '⟳', desc: t('palette.descAgent') },
    converse: { group: 'think', order: 270, glyph: '◖))', desc: t('palette.descConverse') },
    watch: { group: 'bring', order: 26, glyph: '◉', desc: t('palette.descWatch') },
    split: { group: 'think', order: 300, glyph: '⋔', desc: t('palette.descSplit') },
    filter: { group: 'think', order: 310, glyph: '▽', desc: t('palette.descFilter') },
    collect: { group: 'think', order: 320, glyph: '⊕', desc: t('palette.descCollect') },
    repeat: { group: 'think', order: 330, glyph: '↻', desc: t('palette.descRepeat') },
    preview: { group: 'show', order: 870, glyph: '◫', desc: t('palette.descPreview') },
    code: { group: 'show', order: 880, glyph: '{}', desc: t('palette.descCode') },
    speak: { group: 'show', order: 890, glyph: '))', desc: t('palette.descSpeak') },
    send: { group: 'show', order: 895, glyph: '→', desc: t('palette.descSend') },
    button: { group: 'control', order: 10, glyph: '●', desc: t('palette.descButton') },
    condition: { group: 'control', order: 20, glyph: '◇', desc: t('palette.descCondition') },
    confirm: { group: 'control', order: 30, glyph: '✓', desc: t('palette.descConfirm') },
    dialog: { group: 'control', order: 40, glyph: '?', desc: t('palette.descDialog') },
    toggle: { group: 'control', order: 50, glyph: '⇄', desc: t('palette.descToggle') },
    timer: { group: 'control', order: 60, glyph: '◷', desc: t('palette.descTimer') },
    sticky: { group: 'annotate', order: 10, glyph: '▤', desc: t('palette.descSticky') },
    section: { group: 'annotate', order: 20, glyph: '⬚', desc: t('palette.descSection') },
    title: { group: 'annotate', order: 30, glyph: 'H', desc: t('palette.descTitle') },
  };
}

/** A plain part's search words (strings/palette.en.mjs `kw<Type>`, comma separated), carried IN
 * the catalogue so every search over it — the ＋ menu, the welcome panel, a test — finds "prompt"
 * or "render" the same way. @param {string} type @returns {string[]} */
function kwOf(type) {
  const s = String(type || '');
  if (!Object.prototype.hasOwnProperty.call(KW, s) || !hasKey(/** @type {any} */ (KW)[s])) return [];
  return t(KW[/** @type {keyof typeof KW} */ (s)]).split(',').map((w) => w.trim()).filter(Boolean);
}

/** Each plain part's search-words key (strings/palette.en.mjs). */
const KW = {
  note: 'palette.kwNote', image: 'palette.kwImage', file: 'palette.kwFile',
  document: 'palette.kwDocument', audio: 'palette.kwAudio', fetch: 'palette.kwFetch', opendata: 'palette.kwOpenData', classify: 'palette.kwClassify', trace: 'palette.kwTrace', agent: 'palette.kwAgent', converse: 'palette.kwConverse', watch: 'palette.kwWatch', speak: 'palette.kwSpeak', send: 'palette.kwSend', receive: 'palette.kwReceive', trigger: 'palette.kwTrigger',
  home: 'palette.kwHome', 'home-command': 'palette.kwHomeCommand',
  ask: 'palette.kwAsk', split: 'palette.kwSplit', filter: 'palette.kwFilter',
  collect: 'palette.kwCollect', repeat: 'palette.kwRepeat',
  preview: 'palette.kwPreview', code: 'palette.kwCode',
  button: 'palette.kwButton', condition: 'palette.kwCondition', confirm: 'palette.kwConfirm',
  dialog: 'palette.kwDialog', toggle: 'palette.kwToggle', timer: 'palette.kwTimer',
  sticky: 'palette.kwSticky', section: 'palette.kwSection', title: 'palette.kwTitle',
};

/**
 * Everything the ＋ menu may offer, as DATA (addendum KE-2): the palette's plain parts with their
 * group/order/glyph/one-liner, and the presets. Strings are resolved at call time. A part type
 * with no meta row falls into `think` at the end rather than vanishing from the menu — the
 * graph-parts test asserts there is none.
 * @returns {{parts: {type: string, label: string, group: PaletteGroup, order: number, glyph: string, desc: string, keywords: string[], size: {w: number, h: number}|null}[],
 *   presets: PartPreset[]}}
 */
export function paletteCatalogue() {
  const meta = partMeta();
  const parts = partSpecs().map((s) => {
    const m = /** @type {any} */ (meta)[s.type] || { group: 'think', order: 9000, glyph: '·', desc: '' };
    return { type: s.type, label: s.label, group: m.group, order: m.order, glyph: m.glyph, desc: m.desc, keywords: kwOf(s.type), size: s.size || null };
  });
  const types = new Set(parts.map((p) => p.type));
  return { parts, presets: creativePresets().filter((p) => types.has(p.type)) };
}
