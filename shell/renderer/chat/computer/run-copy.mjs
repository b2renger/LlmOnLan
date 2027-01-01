// @ts-check
// One run of a published graph, as a page or a chat gets it: what was given is checked, a COPY of the graph runs with a
// runner of its own, and what came out is read by name. Two callers, so that a graph answers the same outside as inside:
// computer/published.mjs (the Computer's window) and assets/export-app/engine.mjs (an exported app, docs/plans/EXPORT_PROJECT_PLAN.md).
// It knows no panel, no question to the person, no door of main.

import { t } from '../core/i18n.mjs';
import { createRunner } from '../graph/runner.mjs';
import { partById, patchPart } from '../graph/model.mjs';
import { answerText, copyFor, resultOf, slug } from '../graph/publish.mjs';
import { outcomeText } from './runbar.mjs';
import '../strings/publish.en.mjs';

/** The longest a run lasts, its wait in the line included. */
export const RUN_MS = 20 * 60 * 1000;

/** A box's name in a list: its kind, and its first words. @param {any} p @param {Map<string, any>} specs */
export function boxName(p, specs) {
  const s = p.settings || {};
  const words = String(s.title || s.instruction || s.task || s.text || '').replace(/\s+/g, ' ').trim();
  const kind = (specs.get(p.type) || {}).label || p.type;
  return words ? `${kind}: ${words.length > 42 ? `${words.slice(0, 42)}…` : words}` : kind;
}

/** An input or an output, in words: "photo (a picture)". @param {any} x */
export const doorWords = (x) => `${x.name} (${x.kind === 'picture' ? t('publish.aPicture') : t('publish.aText')})`;

/** What a page gives, checked and read, by the graph's own names. Throws a sentence the page can show.
 * @param {any} tool @param {any} inputs @param {any} intake `app.intake` @returns {Promise<Record<string, any>>} */
export async function givenBy(tool, inputs, intake) {
  /** @type {Record<string, any>} */ const given = {};
  for (const [k, v] of Object.entries(inputs || {})) given[slug(k)] = v;
  if (tool.inputs.some((/** @type {any} */ x) => !String(given[x.name] || '').trim())) throw new Error(t('publish.pageNeeds', { name: tool.title, list: tool.inputs.map(doorWords).join(', ') }));
  // Left out in silence, the graph answers about what its own box holds: a photo described as the one-pixel test the agent had put there.
  const extra = Object.keys(given).filter((k) => String(given[k] ?? '').trim() && !tool.inputs.some((/** @type {any} */ x) => x.name === k));
  if (extra.length) throw new Error(t('publish.pageExtra', { name: tool.title, list: extra.join(', ') }));
  for (const x of tool.inputs.filter((/** @type {any} */ i) => i.kind === 'picture')) {
    const m = /^data:(image\/[a-z0-9.+-]+);base64,([A-Za-z0-9+/=]+)$/.exec(given[x.name]);   // never an address: nothing is fetched for a page
    const pic = m ? await intake.fromFile(new File([Uint8Array.from(atob(m[2]), (c) => c.charCodeAt(0))], x.name, { type: m[1] })) : { error: t('publish.pageNotPicture', { name: x.name }) };
    if (pic.error) throw new Error(pic.error);
    given[x.name] = pic;
  }
  return given;
}

/**
 * @param {any} from the person's graph: never touched
 * @param {any} args what `givenBy` gave, or a chat's texts
 * @param {{ app: any, sandbox: () => any, sandboxNow: () => any, specs: Map<string, any>, until: number, pictures?: boolean,
 *   onStep?: ((s: {text: string, done: number, of: number}) => void)|null, onEvent?: () => void,
 *   onLive?: (live: {runner: any, done: () => number}|null) => void, stopped?: () => string }} o
 *   `until`: when it must have ended; `onLive`: the runner while it runs, then null; `stopped`: what to say when a person ended it, or ''
 * @returns {Promise<{text: string, isError?: boolean, values?: Record<string, string>}>}
 */
export async function runCopy(from, args, o) {
  const { app, specs } = o;
  const no = (/** @type {string} */ text) => ({ text, isError: true });
  const { doc, missing } = copyFor(from, specs, args);
  if (missing.length) return no(`Give a text for: ${missing.join(', ')}.`);
  const ended = () => (o.stopped ? o.stopped() : '');
  if (ended()) return no(ended());
  if (Date.now() >= o.until) return no('It waited too long for the runs before it. Try again.');

  let now = doc;
  const set = (/** @type {string[]} */ ids, /** @type {any} */ patch) => { for (const id of ids) now = patchPart(now, id, patch, { now: app.now }); };
  const own = {
    app, host: null, specs, doc: () => now, thread: () => null, docId: () => from.id,
    patchPart: (/** @type {string} */ id, /** @type {any} */ patch) => set([id], patch), patchParts: set,
    sandbox: o.sandbox, sandboxNow: o.sandboxNow, selected: () => [], on: () => () => {},
  };
  // What a box asks `app.host` while it runs is about the copy. `docId` keeps the graph's own id there (a File box
  // writes in the graph's project); the runner gets none, so the graph's run history keeps the person's runs only.
  const forBoxes = Object.create(app, { host: { value: { session: own, runner: null, canvas: null } } });
  const runner = createRunner({ session: { ...own, docId: () => '' }, app: forBoxes });
  forBoxes.host.runner = runner;
  let of = 0; let done = 0; let text = '';
  const off = runner.on((/** @type {any} */ ev) => {
    if (o.onEvent) o.onEvent();
    if (!o.onStep) return;
    if (ev.type === 'start') of = ev.n;
    else if (ev.type === 'part' && ev.state === 'running') text = boxName(partById(now, ev.partId) || {}, specs);
    else if (ev.type === 'part' && ev.state === 'done') done += 1;
    else return;
    if (text) o.onStep({ text, done: Math.min(done, of), of });
  });
  if (o.onLive) o.onLive({ runner, done: () => now.parts.filter((/** @type {any} */ p) => p.state === 'done').length });
  let late = false;
  const timer = setTimeout(() => { late = true; runner.stop(); }, Math.max(0, o.until - Date.now()));
  let report;
  try { report = await runner.run({}); } finally { clearTimeout(timer); off(); if (o.onLive) o.onLive(null); }

  const out = resultOf(from, now, specs, !!o.pictures);
  if (!out.missing.length) return { text: answerText(out.values), values: out.values };
  if (ended()) return no(ended());
  // What failed, in the boxes' own words; else what ended the run (Stop, the limit, a hidden window).
  const why = late ? 'It was not finished after 20 minutes, so it was stopped.' : (report.errors || []).map((/** @type {any} */ e) => e.message).join(' ') || outcomeText(report);
  const got = Object.keys(out.values).length ? `\n\nWhat did come out:\n${answerText(out.values)}` : '';
  return no(`The graph gave nothing for: ${out.missing.join(', ')}. ${why}${got}`);
}
