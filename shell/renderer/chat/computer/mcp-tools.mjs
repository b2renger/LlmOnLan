// @ts-check
// The Computer's MCP tools, run in the page (src/main/mcp.ts carries each call here and waits for the
// answer). They use the Computer's own doors — the SAME debug doors the harness drives — so this is not
// a second way to edit a graph: a tool call is what a person's click would have done.
//
// One rule no tool may break: the outputs. No tool arms them, and while a person has them armed NO tool
// may change or run a graph (critic B1, 2026-09-27: arming is global and a Send box reads its target at run
// time, so an edit under arming would retarget a live output the person never saw in the arming list).
// And what only a PERSON may choose stays theirs (critic S1): where a box reads from, which hosts an agent
// may read, which USB board, a Sound box's Listen, and which home devices a Home box reads or a Home command switches —
// a model's copy of those is dropped, and it is told.

import { mcpDoor, outputsDoor } from '../projects/bridge.mjs';
import { EXAMPLES } from './examples/index.mjs';
import { creativePresets } from '../graph/parts/creative.mjs';
import { handed, modelSettings, PERSON_ONLY } from '../graph/person-only.mjs';
import { forChat } from '../graph/publish.mjs';
import { mediaName, swapBytes } from '../graph/parts/common.mjs';
import { hash } from '../core/ids.mjs';
import { faceNamesIn, outcomeText } from './runbar.mjs';

export { modelSettings, PERSON_ONLY };

/** @typedef {{text: string, isError?: boolean}} ToolOut */

const ok = (/** @type {any} */ v) => /** @type {ToolOut} */ ({ text: typeof v === 'string' ? v : JSON.stringify(v, null, 1) });
const no = (/** @type {string} */ msg) => /** @type {ToolOut} */ ({ text: msg, isError: true });
/** Beside a graph that is not published: asked to publish it, a model renamed it and said "C'est fait", and took the box's words for the only input (2026-12-31). */
const PUBLISHING = 'Not published yet, and no tool here can do it. The person does it, in LOL Computer: open the graph, press Publish, turn Published on. Tell them so.';
/** Only where a chat will have it as a tool: a graph that takes a picture is for a page. */
const AS_TOOL = ' Then it is a tool: each call brings its own inputs, which stand in for the words in the boxes for that call only.';
/** Open WebUI drops a tool call at 300 s (published.mjs WAIT_MS): a longer run is answered before, with what is done so far. */
const RUN_WAIT_MS = 270 * 1000;
/** A setting longer than this is cut for the model: a Document box holds up to 200,000 characters. Code is whole well before it. */
const LONG = 20000;

function doors() {
  const L = /** @type {any} */ (window).LolComputer;
  return { comp: L && L.debug && L.debug.computer, lib: L && L.debug && L.debug.library, published: L && L.app && L.app.published };
}

/** A text that IS a picture, a sound, a video or a file, however small: a model reads that it is there. In the middle of a text (a page with its
 * photo) each has a name made of its bytes, which the model keeps where it stands: `backIn` puts the bytes back. @param {string} v */
function held(v) {
  const d = /^\s*data:(?:(image|audio|video)\/|[^,]*;base64,)/i.exec(v);
  return d ? `(${mediaName(d[1])}, ${Math.max(1, Math.round(v.length * 0.75 / 1024))} KB: it stays in the box)` : swapBytes(v, (url) => `${url.slice(0, url.indexOf(',') + 1)}${nameOf(url)}`);
}
const nameOf = (/** @type {string} */ url) => `STAYS-IN-THE-BOX-${hash(url)}`;
const NAMED = /(?:data:[^,"'`\s<>()]*,)?STAYS-IN-THE-BOX-([0-9a-f]{8})/g;
const NAMED_NOTE = 'STAYS-IN-THE-BOX-… stands for the bytes of a picture, a sound or a file written in that text. Keep each one where it is when you write the text back: the box puts the bytes there again.';

/** What a model wrote for a box, with the bytes that stayed put back in their places, from any box of the open graph.
 * @param {any} comp @param {any} v @returns {{v: any, lost: string[]}} */
function backIn(comp, v) {
  /** @type {Map<string, string>|null} */ let all = null; /** @type {string[]} */ const lost = [];
  const look = (/** @type {any} */ x) => { if (typeof x === 'string') swapBytes(x, (url) => { /** @type {any} */ (all).set(hash(url), url); return ''; }); else if (x && typeof x === 'object') Object.values(x).forEach(look); };
  const put = (/** @type {any} */ x) => {
    if (typeof x === 'string') return x.replace(NAMED, (name, h) => {
      if (!all) { all = new Map(); for (const p of comp.doc().parts) { look(p.settings); look(p.value); } }
      const url = all.get(h); if (!url) lost.push(name); return url || name;
    });
    if (Array.isArray(x)) return x.map(put);
    return x && typeof x === 'object' ? Object.fromEntries(Object.entries(x).map(([k, y]) => [k, put(y)])) : x;
  };
  return { v: put(v), lost };
}
const lostNote = (/** @type {string[]} */ lost) => `Nothing was changed: no box of the open graph holds ${lost.join(', ')}. Copy these names exactly as read_graph gives them, or leave them out.`;

/** A value, short enough for a model's context. @param {any} v */
function brief(v) {
  if (!v || typeof v !== 'object') return null;
  if (v.kind === 'image') return '(a picture)';
  if (v.kind === 'file') return '(a file)';
  const s = typeof v.data === 'string' ? held(v.data) : JSON.stringify(v.data, (_, x) => (typeof x === 'string' ? held(x) : x));
  return s.length > 1500 ? `${s.slice(0, 1500)}… (${s.length} characters)` : s;
}

const STAYS = /^\((a picture|a sound|a video|a file), \d+ KB: it stays in the box\)$|… \(cut here: \d+ characters in all, the rest stays in the box\)$/;
/** A box's settings as a model reads them: the bytes of a picture or a sound stay in the box (one photo was 359,000
 * tokens, more than any farm of ours takes, and the chat keeps every answer). @param {any} v @returns {any} */
function told(v) {
  if (typeof v === 'string') {
    const s = held(v);
    return s.length > LONG ? `${s.slice(0, LONG)}… (cut here: ${s.length} characters in all, the rest stays in the box)` : s;
  }
  if (Array.isArray(v)) return v.map(told);
  return v && typeof v === 'object' ? Object.fromEntries(Object.entries(v).map(([k, x]) => [k, told(x)])) : v;
}
/** Words of told() that a model wrote back: the box keeps what it holds. @param {any} v @returns {boolean} */
const echoed = (v) => (typeof v === 'string' ? STAYS.test(v) : !!v && typeof v === 'object' && Object.values(v).some(echoed));
/** @param {string} type @param {any} s */
const fromModel = (type, s) => modelSettings(type, Object.fromEntries(Object.entries(s && typeof s === 'object' ? s : {}).filter(([, v]) => !echoed(v))));

/** A box's settings for a model, without those its job does not use: a Watch box has the size of its tags and a picture whatever it looks for, and a
 * model that wrote them back was told that a person sets them. @param {any} p */
const toldOf = (p) => told(p.type === 'watch' ? Object.fromEntries(Object.entries(p.settings).filter(([k]) => (k !== 'mm' || p.settings.job === 'tags') && (k !== 'dataUrl' || p.settings.job === 'picture'))) : p.settings);

/** The open graph, as a model reads it. @param {any} comp */
function graphOf(comp) {
  const d = comp.doc();
  const boxes = d.parts.map((/** @type {any} */ p) => ({ id: p.id, type: p.type, settings: toldOf(p), state: p.state || null, value: brief(p.value), error: p.error || null }));
  return {
    id: comp.docId(),
    title: d.title || '',
    ...(JSON.stringify(boxes).includes('STAYS-IN-THE-BOX-') ? { note: NAMED_NOTE } : {}),
    boxes,
    arrows: d.wires.map((/** @type {any} */ w) => ({ id: w.id, from: w.from, to: w.to, port: w.port, label: w.label || '' })),
  };
}

/** The settings a model can give a box of `type`, by name; null when they are not known. @param {any} comp @param {string} type @returns {string[]|null} */
function settingNames(comp, type) {
  const spec = comp && comp.session ? comp.session().specs.get(type) : null;
  return spec && spec.defaults ? Object.keys(modelSettings(type, spec.defaults()).kept) : null;
}
/** What a model asked for, without the names this box does not have: they were kept without a word, and a model went on for
 * fifteen calls with a `format` that Collect calls `mode` (2026-12-31). @param {any} comp @param {string} type @param {any} s */
function given(comp, type, s) {
  const { kept, left } = fromModel(type, s); const names = settingNames(comp, type);
  const odd = names ? Object.keys(kept).filter((k) => !names.includes(k)) : [];
  for (const k of odd) delete kept[k];
  return { kept, says: { ...(odd.length ? { not_settings: odd, settings_of_this_box: names } : {}), ...(left.length ? { left_for_a_person: left, note: LEFT_NOTE } : {}) } };
}

/** The ＋ menu's entries a model can add: a type, or a preset of one (its settings ride along). @param {any} [comp] */
function boxTypes(comp) {
  const presets = new Map(creativePresets().map((p) => [p.id, p]));
  return EXAMPLES.map((ex) => {
    const pr = presets.get(ex.key);
    return { type: ex.key, box: pr ? pr.type : ex.key, title: ex.title, what: ex.what, inputs: ex.inputs.map(([port, words]) => `${port}: ${words}`), output: ex.output, settings: (settingNames(comp, pr ? pr.type : ex.key) || []).join(', ') };
  });
}

const LEFT_NOTE = 'left for a person to set in the Computer (only a person chooses where a box reads from, which web hosts an agent may read, which folder of documents it looks in, the notes and workspace of LOL Chat, a USB board, Listen, and which home devices a box reads or switches)';
/** What a model is told when it asks to run a Converse box. */
export const CONVERSE_NOTE = 'A conversation is started by a person, with ● Start on the box: only a person opens the microphone.';
/** What a model is told about a graph that came from a file and that no person looked at yet. */
export const HANDED_NOTE = 'This graph came from a file. A person runs it first, with Run all in the Computer, after reading what it reaches.';
const MUTATING = new Set(['open_graph', 'new_graph', 'add_box', 'connect_boxes', 'set_box', 'remove_box', 'remove_arrow', 'rename_graph', 'run_graph']);

/** Where a new box goes when the model gives no place: right of everything. @param {any} comp */
function freeSpot(comp) {
  const parts = comp.doc().parts;
  const right = parts.length ? Math.max(...parts.map((/** @type {any} */ p) => Number(p.x) + Number(p.w || 300))) : 0;
  return { x: right + 60, y: 80 };
}

/**
 * Run one tool. Never throws: a refusal is an `isError` answer the model reads.
 * @param {string} name @param {any} args @param {AbortSignal} [gone] aborts when the chat hung up: only a published graph,
 * which runs for that chat alone, minds. @returns {Promise<ToolOut>}
 */
export async function runTool(name, args, gone) {
  const a = args && typeof args === 'object' ? args : {};
  const { comp, lib, published } = doors();
  const graph = !!published && published.has(name);   // a graph a person published (computer/published.mjs)
  if (!comp || !lib) return no('The Computer is still starting. Try again in a moment.');
  if (graph) return published.call(name, a, gone);   // it checks the outputs itself, once in the line
  if (MUTATING.has(name)) {
    const door = outputsDoor();
    if (door && await door.armed()) return no('The outputs are armed: a person is working with live devices, so no graph can be changed or run from here until they disarm. Reading still works.');
  }
  switch (name) {
    case 'list_graphs': {
      // The open graph is counted live: the library row lags behind the debounced save, and a model that
      // just added boxes must see them.
      const openId = comp.docId();
      const live = openId ? comp.doc().parts.length : 0;
      // What a page can run (the computer-page skill): a graph a person published, with the names its page must use.
      const names = (/** @type {any} */ x) => ({ run: x.name.replace(/^graph_/, ''), what: x.what, inputs: x.inputs, outputs: x.outputs });
      const pub = new Map((published ? published.tools() : []).map((/** @type {any} */ x) => [x.id, { published: names(x) }]));
      // The one just built is not published yet: its page is written first, and must not guess the names.
      const next = openId && published ? published.proposed() : null;
      if (next) pub.set(openId, { ifPublished: names(next), publishing: PUBLISHING + (forChat(next) ? AS_TOOL : '') });
      return ok(lib.list().map((/** @type {any} */ r) => ({ id: r.id, title: r.id === openId ? (comp.doc().title || r.title) : r.title, boxes: r.id === openId ? live : r.parts, open: r.id === openId, ...pub.get(r.id) })));
    }
    case 'open_graph': {
      if (!lib.list().some((/** @type {any} */ r) => r.id === a.id)) return no(`No graph with the id ${a.id}. list_graphs gives the ids.`);
      await lib.open(String(a.id));
      return ok(graphOf(comp));
    }
    case 'new_graph': {
      const id = await lib.create(String(a.title || 'New graph').slice(0, 120));
      return id ? ok({ id, title: comp.doc().title }) : no('The graph could not be created.');
    }
    case 'read_graph':
      return comp.docId() ? ok(graphOf(comp)) : no('No graph is open. Use open_graph or new_graph.');
    case 'list_box_types':
      return ok(boxTypes(comp));
    case 'add_box': {
      if (!comp.docId()) return no('No graph is open. Use open_graph or new_graph.');
      const key = String(a.type || '');
      const entry = boxTypes().find((b) => b.type === key);
      if (!entry) return no(`No box type ${key}. list_box_types gives them.`);
      const back = backIn(comp, a.settings); if (back.lost.length) return no(lostNote(back.lost));
      // A model's coordinates count only where a person can find the box again.
      const near = (/** @type {any} */ v) => Number.isFinite(v) && Math.abs(v) <= 1e5;
      const spot = near(a.x) && near(a.y) ? { x: Number(a.x), y: Number(a.y) } : freeSpot(comp);
      const id = comp.place(entry.box, spot.x, spot.y);
      if (!id) return no(`The ${key} box could not be placed.`);
      const preset = creativePresets().find((p) => p.id === key);
      if (preset) comp.setSettings(id, preset.settings);
      const { kept, says } = given(comp, entry.box, back.v);
      if (Object.keys(kept).length) comp.setSettings(id, kept);
      return ok({ id, type: entry.box, preset: preset ? key : null, ...says });
    }
    case 'connect_boxes': {
      const d = comp.doc();
      const to = d.parts.find((/** @type {any} */ p) => p.id === a.to);
      if (!to || !d.parts.some((/** @type {any} */ p) => p.id === a.from)) return no('Both boxes must be in the open graph (read_graph gives the ids).');
      const spec = comp.session().specs.get(to.type);
      const port = String(a.port || (spec && spec.inputs && spec.inputs[0] ? spec.inputs[0].name : 'in'));
      const w = comp.wire(String(a.from), String(a.to), port);
      if (!w || !w.ok) {
        // Say what would fit, so the model can fix the arrow (a bare "unknown-port" sent weaker models round in circles:
        // nemotron tried eight arrows in the P5-L spike; qwen3.8 guessed right the second time).
        const from = d.parts.find((/** @type {any} */ p) => p.id === a.from);
        const fromSpec = comp.session().specs.get(from.type);
        const ins = spec && Array.isArray(spec.inputs) ? spec.inputs : [];
        const takes = ins.length
          ? `a ${to.type} box takes: ${ins.map((/** @type {any} */ p) => `${p.name} (${(p.accepts || []).join(' or ')})`).join(', ')}`
          : `a ${to.type} box takes no input — it brings something in`;
        return no(`The arrow was refused (${(w && w.reason) || 'unknown'}): ${takes}; the ${from.type} box gives ${(fromSpec && fromSpec.output) || 'a value'}.`);
      }
      if (a.label) comp.label(w.id, String(a.label));
      return ok({ id: w.id, from: a.from, to: a.to, port, label: a.label || '' });
    }
    case 'set_box': {
      const box = comp.doc().parts.find((/** @type {any} */ p) => p.id === a.id);
      if (!box) return no(`No box ${a.id} in the open graph.`);
      if (!a.settings || typeof a.settings !== 'object') return no('settings must be an object.');
      const back = backIn(comp, a.settings); if (back.lost.length) return no(lostNote(back.lost));
      const { kept, says } = given(comp, box.type, back.v);
      if (Object.keys(kept).length) comp.setSettings(String(a.id), kept);
      return ok({ id: a.id, settings: toldOf(comp.doc().parts.find((/** @type {any} */ p) => p.id === a.id)), ...says });
    }
    // What a model built wrong, it takes back (COMPUTER_BACKEND_PLAN step 1). Undo in the Computer brings a box or an arrow back.
    case 'remove_box': {
      const d = comp.doc();
      if (!d.parts.some((/** @type {any} */ p) => p.id === a.id)) return no(`No box ${a.id} in the open graph (read_graph gives the ids).`);
      const arrows = d.wires.filter((/** @type {any} */ w) => w.from === a.id || w.to === a.id).map((/** @type {any} */ w) => w.id);
      comp.remove([a.id]);
      return ok({ removed: a.id, arrows_removed: arrows });
    }
    case 'remove_arrow': {
      if (!comp.unwire(String(a.id || ''))) return no(`No arrow ${a.id} in the open graph (read_graph gives each arrow's id).`);
      return ok({ removed: a.id });
    }
    case 'rename_graph': {
      const title = String(a.title || '').trim().slice(0, 120);
      if (!title) return no('title must be a few words.');
      const id = a.id ? String(a.id) : comp.docId();
      if (!id) return no('No graph is open. Use open_graph or new_graph, or give the id of a graph.');
      if (id !== comp.docId() && !lib.list().some((/** @type {any} */ r) => r.id === id)) return no(`No graph with the id ${id}. list_graphs gives the ids.`);
      await lib.rename(id, title);
      return ok({ id, title });
    }
    case 'run_graph': {
      if (!comp.docId()) return no('No graph is open. Use open_graph or new_graph.');
      if (a.from && !comp.doc().parts.some((/** @type {any} */ p) => p.id === a.from)) return no(`No box ${a.from} in the open graph.`);
      // docs/archive/plans/COMPUTER_VOICE_PLAN.md K-V8: a model never starts a conversation (the box refuses
      // anyway: only a person's ● Start opens the microphone).
      if (a.from && comp.doc().parts.some((/** @type {any} */ p) => p.id === a.from && p.type === 'converse')) return no(CONVERSE_NOTE);
      if (handed(comp.doc())) return no(HANDED_NOTE);
      if (published && published.running()) return no('The Computer is running a published graph at the moment. Try again when it has finished.');
      // `run` settles at the END of the run, however long: it is raced, never awaited alone. `ended` is the run bar's own
      // sentence: a run that paused or met its limit left boxes "stale" with no error, and a model made up a reason (M12).
      const run = Promise.resolve(comp.run(a.from ? { mode: 'from', seeds: [String(a.from)] } : {})).then(async (/** @type {any} */ r) => {
        while (comp.running()) await new Promise((next) => setTimeout(next, 250));   // it joined a run already going
        return r && !r.busy ? { ended: outcomeText(r, { nameOf: faceNamesIn(comp.doc()) }) } : {};
      });
      /** @type {any} */ let timer = null;
      const end = await Promise.race([run, new Promise((r) => { timer = setTimeout(() => r(null), Number((/** @type {any} */ (window).__lolChatTestFlags || {}).publishedWaitMs) || RUN_WAIT_MS); })]);
      clearTimeout(timer);
      return ok({ ...(end || { still_running: 'The graph is still running: this is what is done so far. Call read_graph in a while for the rest; do not run it again.' }), ...graphOf(comp) });
    }
    default:
      return no(`No tool named ${name}.`);
  }
}

/** Answer main's calls (the page side of src/main/mcp.ts). */
export function installMcpTools() {
  const door = mcpDoor();
  if (!door) return false;
  /** @type {Map<string, AbortController>} */ const going = new Map();
  door.onCall(async (/** @type {any} */ msg) => {
    const id = String(msg && msg.id);
    if (msg && msg.gone) { going.get(id)?.abort(); return; }
    const ctl = new AbortController();
    going.set(id, ctl);
    let out;
    try { out = await runTool(String(msg && msg.name), msg && msg.args, ctl.signal); } catch (e) { out = no(String(/** @type {any} */ (e)?.message || e)); }
    going.delete(id);
    void door.answer(id, out);
  });
  return true;
}
