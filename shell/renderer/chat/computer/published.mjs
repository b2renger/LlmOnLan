// @ts-check
// Published graphs, run for a chat (docs/plans/COMPUTER_BACKEND_PLAN.md step 2). The rules are graph/publish.mjs; this
// file keeps the list main shows to Open WebUI, runs a graph when a chat calls it, says so in the Computer, and draws the
// Publish panel.
//
// A call runs a COPY, with a runner of its own, and touches nothing a person has: opening the graph on the canvas would
// take the one they are looking at away, end their conversation, and write over the text in the box. Three things hold it
// to the Computer's rules:
//   - one run at a time on this computer: a call waits for another call, and is told "busy" while a person's run goes on;
//     host.start refuses a person's run while calls are in the line (`app.published.running()`). Stop ends the whole line;
//   - app/ask.mjs refuses a hidden Computer, so main.mjs counts this runner in its `visible` rule;
//   - the outputs stay a dry run: a call is refused while they are armed. It joins the line BEFORE it asks, and the run bar
//     can't arm while the line is not empty, so neither can slip past the other.
// Open WebUI stops listening to a tool after 300 s: a longer run is answered "still running", and the next call with the
// same text joins it (`listen`).
//
// Feature contract (computer/main.mjs's loader, `published` row, AFTER `runbar`):
//   install(app) -> void, publishing app.published = {has, call, running, executing, stop, on, forget, tools, open}

import { t } from '../core/i18n.mjs';
import { SLOTS } from '../core/registry.mjs';
import { mcpDoor, outputsDoor } from '../projects/bridge.mjs';
import { createRunner } from '../graph/runner.mjs';
import { patchPart } from '../graph/model.mjs';
import { answerText, blocked, canComeOut, canGoIn, copyFor, NAME_MAX, namedTools, publishOf, resultOf, suggest, toolOf, WHAT_MAX } from '../graph/publish.mjs';
import { outcomeText } from './runbar.mjs';
import '../strings/publish.en.mjs';

/** Open WebUI stops listening to a tool after 300 s, and eight thinking boxes on a shared farm take longer. So a call is
 * answered here at the latest: "still running, call again with the same text", and that next call joins the same run. */
const WAIT_MS = 270 * 1000;
/** A run nobody asks about any more is stopped, and an answer nobody fetched is forgotten: a graph running for no one would
 * hold the person's place on the farm. */
const ALONE_MS = 5 * 60 * 1000;
/** The longest a run lasts, its wait in the line included. */
const RUN_MS = 20 * 60 * 1000;
/** Said to every call a Stop ended. Without its second sentence a model takes the error for a hitch and calls again. */
const STOPPED = 'The person stopped it. Do not call it again unless they ask.';
const PANEL = 'publish';

/** @param {any} app */
export function install(app) {
  const host = app.host;
  const session = host && host.session;
  if (!session) return;
  const specs = session.specs;
  /** @type {Map<string, any>} graph id → its tool (graph/publish.mjs `toolOf`) */ const known = new Map();
  /** @type {Set<Function>} */ const listeners = new Set();
  /** @type {{runner: any, job: any, name: string, done: () => number}|null} the call running now */ let live = null;
  /** The runs asked for and not yet answered, by tool and texts. @type {Map<string, {end: Promise<any>, alone: any, listeners: number, dropped: boolean}>} */ const jobs = new Map();
  /** Runs wait here, one after the other. @type {Promise<any>} */ let line = Promise.resolve();
  let waiting = 0;   // the runs in the line, the running one included
  let stops = 0;     // each Stop ends every call made before it

  const tools = () => namedTools([...known.values()]);
  const say = () => { for (const fn of listeners) { try { fn(); } catch (err) { console.warn('[lolcomputer] a published run listener threw', err); } } };

  // ---- the list a chat sees ---------------------------------------------------------------------
  let sent = '';
  function push() {
    const list = tools().map(({ id: _id, ...x }) => x);
    const now = JSON.stringify(list);
    if (now === sent) return;
    sent = now;
    const door = mcpDoor();
    if (door) door.published(list);
  }
  /** @param {any} doc */
  function note(doc) {
    const tool = doc && doc.id ? toolOf(doc, specs) : null;
    if (tool) known.set(tool.id, tool); else if (doc) known.delete(doc.id);
  }

  // ---- a call -----------------------------------------------------------------------------------
  /** The graph as it is now: the open one from the canvas, another from the store. @param {string} id */
  const read = async (id) => (session.docId() === id ? session.doc() : app.repo.getGraph(id));

  /** @param {any} doc the copy @param {any} from the person's graph @param {number} until when it must have ended @param {any} job */
  async function runCopy(doc, from, until, job) {
    let now = doc;
    const set = (/** @type {string[]} */ ids, /** @type {any} */ patch) => { for (const id of ids) now = patchPart(now, id, patch, { now: app.now }); };
    const own = {
      app, host: null, specs, doc: () => now, thread: () => null, docId: () => from.id,
      patchPart: (/** @type {string} */ id, /** @type {any} */ patch) => set([id], patch), patchParts: set,
      sandbox: () => session.sandbox(), sandboxNow: () => session.sandboxNow(), selected: () => [], on: () => () => {},
    };
    // What a box asks `app.host` while it runs is about the copy. `docId` keeps the graph's own id there (a File box
    // writes in the graph's project); the runner gets none, so the graph's run history keeps the person's runs only.
    const forBoxes = Object.create(app, { host: { value: { session: own, runner: null, canvas: null } } });
    const runner = createRunner({ session: { ...own, docId: () => '' }, app: forBoxes });
    forBoxes.host.runner = runner;
    const off = runner.on(say);
    live = { runner, job, name: publishOf(from, specs).name || from.title || '', done: () => now.parts.filter((/** @type {any} */ p) => p.state === 'done').length };
    say();
    let late = false;
    const timer = setTimeout(() => { late = true; runner.stop(); }, Math.max(0, until - Date.now()));
    try { return { report: await runner.run({}), ran: now, late }; } finally { clearTimeout(timer); off(); live = null; say(); }
  }

  /** @param {string} name @param {any} args @param {number} until @param {number} mark `stops` when it was made @param {any} job @returns {Promise<{text: string, isError?: boolean}>} */
  async function one(name, args, until, mark, job) {
    const no = (/** @type {string} */ text) => ({ text, isError: true });
    const door = outputsDoor();
    if (door && await door.armed()) return no('The outputs are armed: a person is working with live devices, so no graph can be run from here until they disarm.');
    const tool = tools().find((x) => x.name === name);
    const from = tool ? await read(tool.id) : null;
    if (!from || !toolOf(from, specs)) return no('This graph is no longer published.');
    if (host.runner.running()) return no('The Computer is running a graph for the person at the moment. Tell them, and try again when it has finished.');
    const { doc, missing } = copyFor(from, specs, args);
    if (missing.length) return no(`Give a text for: ${missing.join(', ')}.`);
    if (mark !== stops) return no(STOPPED);
    if (Date.now() >= until) return no('It waited too long for the runs before it. Try again.');
    const { report, ran, late } = await runCopy(doc, from, until, job);
    const out = resultOf(from, ran, specs);
    if (!out.missing.length) return { text: answerText(out.values) };
    if (mark !== stops) return no(STOPPED);
    // What failed, in the boxes' own words; else what ended the run (Stop, the limit, a hidden window).
    const why = late ? 'It was not finished after 20 minutes, so it was stopped.' : (report.errors || []).map((/** @type {any} */ e) => e.message).join(' ') || outcomeText(report);
    const got = Object.keys(out.values).length ? `\n\nWhat did come out:\n${answerText(out.values)}` : '';
    return no(`The graph gave nothing for: ${out.missing.join(', ')}. ${why}${got}`);
  }

  /** A new run, at the end of the line. @param {string} key @param {string} name @param {any} args */
  function start(key, name, args) {
    waiting += 1;
    const until = Date.now() + RUN_MS;
    const mark = stops;
    /** @type {any} */ const job = { alone: null, listeners: 0, dropped: false, end: null };
    job.end = line.then(() => (job.dropped ? { text: '', isError: true } : one(name, args, until, mark, job)))
      .catch((/** @type {any} */ err) => ({ text: String((err && err.message) || err), isError: true }));
    line = job.end.then(() => { waiting -= 1; });
    jobs.set(key, job);
    return job;
  }
  /** Nobody wants this run any more. @param {string} key @param {any} job */
  function drop(key, job) {
    if (jobs.get(key) === job) jobs.delete(key);
    job.dropped = true;
    if (live && live.job === job) live.runner.stop();
  }
  /** Wait for a run, as long as a chat does. @param {string} key @param {any} job @param {AbortSignal} [gone] the chat hung up
   * @returns {Promise<{text: string, isError?: boolean}>} */
  async function listen(key, job, gone) {
    clearTimeout(job.alone);
    job.listeners += 1;
    const ms = Number((/** @type {any} */ (window).__lolChatTestFlags || {}).publishedWaitMs) || WAIT_MS;
    let timer = null;
    const out = await Promise.race([job.end, new Promise((r) => {
      timer = setTimeout(() => r(null), ms);
      if (gone) gone.addEventListener('abort', () => r(null), { once: true });
    })]);
    clearTimeout(timer);
    job.listeners -= 1;
    if (out) { if (jobs.get(key) === job) jobs.delete(key); return out; }
    if (!job.listeners) {
      if (gone && gone.aborted) drop(key, job);   // Stop in the chat: no one will ask again
      else job.alone = setTimeout(() => drop(key, job), ALONE_MS);
    }
    return { text: `The graph is still running${live && live.job === job ? ` (${live.done()} boxes done so far)` : ', behind another one'}. Call this tool again now with exactly the same text: it does not start again, it gives the answer when it is ready.` };
  }

  // ---- in the Computer: what runs, with its Stop ------------------------------------------------
  const bar = document.createElement('div');
  bar.className = 'comp-resume comp-published';
  bar.setAttribute('role', 'status');
  bar.hidden = true;
  const barText = document.createElement('span');
  barText.className = 'comp-resume-text';
  const barStop = document.createElement('button');
  barStop.type = 'button';
  barStop.textContent = t('publish.stop');
  barStop.addEventListener('click', () => stop());
  bar.append(barText, barStop);
  if (app.els && app.els.banner) app.els.banner.appendChild(bar);
  const stop = () => { stops += 1; if (live) live.runner.stop(); };
  listeners.add(() => {
    bar.hidden = !live;
    if (live) barText.textContent = t('publish.running', { name: live.name });
  });
  if (app.registry && typeof app.registry.add === 'function') {
    app.registry.add(SLOTS.CANCEL_HANDLERS, { id: 'computer-published', order: 410, active: () => !!live, cancel: stop });
  }

  // ---- the panel --------------------------------------------------------------------------------
  const el = (/** @type {string} */ tag, /** @type {string} */ cls, /** @type {string} */ text = '') => {
    const n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text) n.textContent = text;
    return n;
  };
  const panel = el('section', 'comp-pub');
  /** What the panel shows: the document's record, or a first proposal. */
  const draft = () => (session.doc().settings.publish ? publishOf(session.doc(), specs) : suggest(session.doc(), specs));
  /** @param {any} patch */
  const save = (patch) => {
    const doc = session.doc();
    session.apply({ ...doc, settings: { ...doc.settings, publish: { ...draft(), ...patch } } }, { label: 'publish', undoable: false });
  };
  /** A box's name in the list: its kind, and its first words. @param {any} p */
  const boxName = (p) => {
    const s = p.settings || {};
    const words = String(s.title || s.instruction || s.task || s.text || '').replace(/\s+/g, ' ').trim();
    const kind = (specs.get(p.type) || {}).label || p.type;
    return words ? `${kind}: ${words.length > 42 ? `${words.slice(0, 42)}…` : words}` : kind;
  };

  /** One list of doors. @param {'inputs'|'outputs'} side @param {any[]} boxes @param {any} p @param {string} words @param {string} hint */
  function doors(side, boxes, p, words, hint) {
    const box = el('fieldset', 'comp-pub-doors');
    box.append(el('legend', '', words), el('p', 'comp-pub-hint', hint));
    for (const part of boxes) {
      const at = p[side].findIndex((/** @type {any} */ d) => d.part === part.id);
      const row = el('div', 'comp-pub-row');
      const label = el('label', 'comp-pub-box');
      const tick = /** @type {HTMLInputElement} */ (el('input', ''));
      tick.type = 'checkbox';
      tick.checked = at >= 0;
      label.append(tick, el('span', '', boxName(part)));
      const name = /** @type {HTMLInputElement} */ (el('input', 'comp-pub-name'));
      name.type = 'text';
      name.maxLength = NAME_MAX;
      name.value = at >= 0 ? p[side][at].name : '';
      name.hidden = at < 0;
      name.setAttribute('aria-label', t('publish.doorName'));
      const others = () => draft()[side].filter((d) => d.part !== part.id);
      tick.addEventListener('change', () => save({ [side]: tick.checked ? [...others(), { part: part.id, name: side === 'inputs' ? 'text' : 'answer' }] : others() }));
      name.addEventListener('change', () => save({ [side]: draft()[side].map((d) => (d.part === part.id ? { ...d, name: name.value.trim() } : d)) }));
      label.addEventListener('mouseenter', () => session.select([part.id]));
      row.append(label, name);
      box.append(row);
    }
    return box;
  }

  function paint() {
    const doc = session.doc();
    const p = draft();
    const ins = canGoIn(doc);
    const outs = canComeOut(doc, specs);
    const stopper = blocked({ ...doc, settings: { ...doc.settings, publish: p } }, specs);
    const why = stopper.why === 'waits' ? t('publish.whyWaits', { box: (specs.get(stopper.type) || {}).label || stopper.type })
      : stopper.why === 'handed' ? t('publish.whyHanded') : stopper.why === 'no-output' ? t('publish.whyNoOutput') : '';
    const title = el('h3', 'comp-pub-title', t('publish.title'));
    const lead = el('p', 'comp-pub-hint', t('publish.lead'));

    const on = /** @type {HTMLInputElement} */ (el('input', ''));
    on.type = 'checkbox';
    on.className = 'comp-pub-on';
    on.checked = p.on && !why;
    on.disabled = !!why;
    on.addEventListener('change', () => save({ on: on.checked }));
    const sw = el('label', 'comp-pub-switch');
    sw.append(on, el('span', '', t('publish.on')));

    const field = (/** @type {string} */ words, /** @type {any} */ input, /** @type {string} */ value, /** @type {number} */ max, /** @type {string} */ key) => {
      const l = el('label', 'comp-pub-field');
      input.maxLength = max;
      input.value = value;
      input.addEventListener('change', () => save({ [key]: input.value.trim() }));
      l.append(el('span', '', words), input);
      return l;
    };
    const what = /** @type {HTMLTextAreaElement} */ (el('textarea', ''));
    what.rows = 3;
    what.placeholder = t('publish.whatExample');
    const tool = on.checked ? tools().find((x) => x.id === doc.id) : null;
    panel.replaceChildren(title, lead, sw,
      ...(why ? [el('p', 'comp-pub-why', why)] : []),
      ...(tool ? [el('p', 'comp-pub-ok', t('publish.asTool', { name: tool.name }))] : []),
      field(t('publish.name'), el('input', ''), p.name, NAME_MAX, 'name'), field(t('publish.what'), what, p.what, WHAT_MAX, 'what'),
      doors('inputs', ins, p, t('publish.inputs'), ins.length ? t('publish.inputsHint') : t('publish.noInputs')),
      doors('outputs', outs, p, t('publish.outputs'), outs.length ? t('publish.outputsHint') : t('publish.noOutputs')),
      el('p', 'comp-pub-hint', t('publish.privacy')));
  }

  const btn = /** @type {HTMLButtonElement} */ (el('button', 'comp-pub-open', t('publish.button')));
  btn.type = 'button';
  btn.title = t('publish.buttonHint');
  const drawer = () => app.drawer;
  const shown = () => !!drawer() && drawer().isOpen() && drawer().panel() === PANEL;
  function open() {
    if (!drawer() || !session.docId()) return false;
    drawer().mountPanel(PANEL, panel);
    paint();
    return drawer().showPanel(PANEL);
  }
  btn.addEventListener('click', () => { if (shown()) drawer().close(); else open(); });
  const runbar = app.els && app.els.runbar;
  if (runbar) runbar.insertBefore(btn, runbar.querySelector('.comp-run-help'));

  session.on((/** @type {any} */ ev) => {
    if (ev.type !== 'doc') return;
    if (session.docId() === ev.doc.id) { note(ev.doc); push(); }
    btn.classList.toggle('is-on', known.has(ev.doc.id));
    // Not while a name is being typed there: the edit it ends with paints it.
    if (shown() && !(ev.label !== 'publish' && !ev.loaded && panel.contains(document.activeElement))) paint();
  });

  // The library once, at the start; after that each change says itself.
  void (async () => {
    try {
      await app.repo.ready;
      for (const row of await session.store.list()) if (row.settings && row.settings.publish && row.id !== session.docId()) note(row);
    } catch (err) { console.warn('[lolcomputer] the published graphs could not be read', err); }
    push();
    btn.classList.toggle('is-on', known.has(session.doc().id));
  })();

  app.published = {
    tools,
    has: (/** @type {string} */ name) => tools().some((x) => x.name === name),
    call(/** @type {string} */ name, /** @type {any} */ args, /** @type {AbortSignal} */ gone) {
      const key = JSON.stringify([name, args]);
      const job = jobs.get(key) || start(key, name, args);
      return listen(key, job, gone);
    },
    /** Is a call running, or in the line? */
    running: () => waiting > 0,
    executing: () => !!live && live.runner.executing(),
    stop,
    on(/** @type {Function} */ fn) { listeners.add(fn); return () => listeners.delete(fn); },
    /** A graph was deleted. */
    forget(/** @type {string} */ id) { if (known.delete(id)) push(); },
    open,
  };
}
