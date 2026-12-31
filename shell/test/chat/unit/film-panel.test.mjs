// @ts-check
// The film's panel (renderer/chat/ui/film-panel.mjs) on the runner's small DOM, with a preload that only notes what it is told: what must
// hold between a shot and the job that runs for it in main (src/main/shotJobs.ts). The panel in the real client: harness k51.
import assert from 'node:assert/strict';
import { EV } from '../../../renderer/chat/core/events.mjs';
import { t } from '../../../renderer/chat/core/i18n.mjs';
import { newFilm, filmText, readFilm } from '../../../renderer/chat/projects/film.mjs';
import { install } from '../../../renderer/chat/ui/film-panel.mjs';

const tick = (ms = 10) => new Promise((r) => setTimeout(r, ms));
// The panel takes the preload's door once, for good: the same object for every test.
/** @type {any} */ let main = null; /** @type {(m: any) => void} */ let say = () => {};
const shots = { cards: async () => ({ ok: false, message: 'off' }), blender: async () => ({ on: false, here: false }), of: async () => main.jobs, make: async () => ({ ok: false, code: 'E_ARGS', message: 'not here' }), stop: async (/** @type {string} */ p, /** @type {string} */ s) => { main.told.push(`stop ${p} ${s}`); return main.stops; }, took: async (/** @type {string} */ p, /** @type {string} */ s) => { main.read.push(`${p} ${s}`); return true; }, scenes: async () => [], scene: async () => ({ ok: false, code: 'E_ARGS', message: 'not here' }), sceneStop: async () => true, onEvent: (/** @type {any} */ fn) => { say = fn; } };

/** What the panel asks of a page that the runner's DOM has not. */
function page() {
  const doc = /** @type {any} */ (globalThis).__chatTestDom.createDocument(); const el = Object.getPrototypeOf(doc.createElement('i'));
  Object.defineProperties(el, {
    dataset: { get() { this.data_ = this.data_ || {}; return this.data_; } }, childElementCount: { get() { return this.children.length; } },
    replaceWith: { value(/** @type {any} */ n) { this.parentNode.replaceChild(n, this); } }, focus: { value() {} },
    prepend: { value(/** @type {any} */ n) { if (this.firstChild !== n) this.insertBefore(n, this.firstChild); } },
  });
  const win = { lol: { shots }, navigator: { language: 'en' }, setTimeout, addEventListener() {}, removeEventListener() {} };
  return Object.assign(doc, { body: doc.createElement('body'), defaultView: win, activeElement: null, addEventListener() {} });
}

export default (/** @type {any} */ test) => {
  /** A film of LOL Motion, open. @param {any[]} list its shots @param {any[]} jobs what main says of it @param {(l: any) => Promise<void>} body @param {any} [stops] main's answer to a Stop */
  const open = async (list, jobs, body, stops = { ok: true }) => {
    const g = /** @type {any} */ (globalThis); const was = [g.document, g.window]; const doc = page(); g.document = doc; g.window = doc.defaultView;
    main = { jobs: jobs.map((j) => ({ projectId: 'p1', what: 'picture', state: 'waiting', ahead: 3, ...j })), told: [], read: [], stops };
    const files = new Map([['film.json', filmText({ ...newFilm({}), shots: list })]]); const thread = { id: 't1', studio: { projectId: 'p1' } }; /** @type {any} */ let slot = null; /** @type {Array<[string, (p: any) => void]>} */ const hears = []; let streaming = false;
    const app = {
      registry: { add: (/** @type {string} */ _s, /** @type {any} */ item) => { slot = item; } }, bus: { on: (/** @type {string} */ ev, /** @type {any} */ fn) => { hears.push([ev, fn]); return () => {}; } }, state: { pageVisible: true }, gov: { canStart: () => true }, now: () => Date.now(),
      farm: { get: () => ({ models: [], defaultModel: 'm', comfyq: { models: 4 } }) }, repo: { kvGet: async (/** @type {string} */ _k, /** @type {any} */ d) => d, kvSet: async () => {}, getThread: async () => thread, getPath: async () => [] }, dialogs: { confirm: async () => true },
      controller: { current: () => ({ thread }), isStreaming: () => streaming, selectThread: async () => {} },
      projects: { meta: async () => ({ ok: true, project: { name: 'Film', kind: 'film' } }), listFiles: async () => ({ ok: true, files: [...files.keys()].map((path) => ({ path })) }), read: async (/** @type {string} */ _p, /** @type {string} */ f) => (files.has(f) ? { ok: true, text: files.get(f) } : { ok: false, message: 'none' }), write: async (/** @type {string} */ _p, /** @type {string} */ f, /** @type {string} */ text) => { files.set(f, text); return { ok: true }; } },
    };
    try {
      install(app); await tick(); doc.body.dataset.view = 'motion'; const host = doc.createElement('div'); const panel = slot.create(host, app); panel.show({ thread }); await tick();
      const tell = (/** @type {string} */ ev, /** @type {any} */ p) => { for (const [e, fn] of hears) if (e === ev) fn(p); };
      const l = {
        host, told: main.told, read: main.read, says: () => panel.debug.state().says, jobs: () => panel.debug.state().jobs.map((/** @type {any[]} */ j) => j.slice(0, 2)), shots: () => /** @type {any} */ (readFilm(files.get('film.json'))).film.shots.map((/** @type {any} */ s) => [s.id, s.maker]),
        line: () => host.querySelector('.film-why').textContent, click: async (/** @type {string} */ sel) => { host.querySelector(sel).dispatchEvent({ type: 'click' }); await tick(); },
        choose: async (/** @type {string} */ sel, /** @type {string} */ v) => { const s = host.querySelector(sel); s.value = v; s.dispatchEvent({ type: 'change' }); await tick(); },
        /** A turn of the agent that leaves this list. */ turn: async (/** @type {any[]} */ next) => {
          const message = { id: 'm', threadId: 't1', status: 'done', changes: [{ path: 'film.json' }] }; streaming = true; tell(EV.STREAM_START, { message }); files.set('film.json', filmText({ ...newFilm({}), shots: next })); tell(EV.FARM_TICK, {}); await tick(); l.meanwhile = main.told.slice();
          streaming = false; tell(EV.STREAM_END, { message }); await tick(30);
        }, meanwhile: /** @type {string[]} */ ([]),
      };
      await body(l); panel.destroy();
    } finally { [g.document, g.window] = was; }
  };
  const shot = (/** @type {string} */ id, /** @type {any} */ more = {}) => ({ id, name: id, ask: 'a red bicycle', seconds: 3, ...more }); const mine = shot('01-a', { maker: 'comfyq' }); const job = { shotId: '01-a', maker: 'comfyq' };

  test('film panel: the job of a shot that stays its maker\'s goes on, whatever else is changed', async () => open([mine, shot('02-b')], [job], async (l) => {
    await l.click('.film-shot-head'); assert.equal(l.line(), t('film.cqWaiting', { n: 3, start: '?' })); await l.choose('.film-secs', '5'); await l.turn([{ ...mine, ask: 'a blue bicycle' }, shot('02-b')]); assert.deepEqual([l.told, l.jobs()], [[], [['01-a', 'waiting']]]);
  }));

  test('film panel: a shot given back to the agent by the menu takes its job out of ComfyQ\'s line: no line and no Stop would show it any more', async () => open([mine], [job], async (l) => {
    await l.click('.film-shot-head'); await l.choose('.film-maker', ''); assert.deepEqual(l.shots(), [['01-a', undefined]]); assert.deepEqual([l.told, l.jobs()], [['stop p1 01-a'], []]);
  }));

  test('film panel: a shot taken off the list, by the person or by the agent, takes its job with it, when the agent has finished', async () => {
    await open([mine, shot('02-b')], [job], async (l) => { await l.click('.film-shot-head'); await l.click('.film-drop'); assert.deepEqual(l.shots(), [['02-b', undefined]]); assert.deepEqual([l.told, l.jobs()], [['stop p1 01-a'], []]); });
    await open([mine, shot('02-b')], [job], async (l) => { await l.turn([shot('02-b')]); assert.deepEqual(l.meanwhile, [], 'not while the agent writes the list'); assert.deepEqual([l.told, l.jobs()], [['stop p1 01-a'], []]); });
  });

  test('film panel: a job left behind before is stopped when its film is opened; one that main books for such a shot too', async () => open([shot('01-a')], [job], async (l) => {
    assert.deepEqual([l.told, l.jobs()], [['stop p1 01-a'], []]); say({ projectId: 'p1', shotId: '01-a', maker: 'comfyq', what: 'picture', state: 'waiting' }); await tick(); assert.deepEqual([l.told.length, l.jobs()], [2, []]);
  }));

  test('film panel: why ComfyQ did not make a shot is on its line while the shot is ComfyQ\'s; the line of its next maker is its own, and nobody keeps the old reason', async () => {
    const failed = { ...job, state: 'failed', why: 'no card answers' }; const words = t('film.cqFailed', { why: 'no card answers' });
    await open([mine], [failed], async (l) => { await l.click('.film-shot-head'); assert.deepEqual([l.line(), l.read, l.jobs()], [words, [], [['01-a', 'failed']]]); await l.choose('.film-maker', ''); assert.deepEqual([l.read, l.jobs()], [['p1 01-a'], []]); });
    await open([shot('01-a', { maker: 'blender' }), shot('02-b')], [failed, { ...failed, shotId: '03-gone' }], async (l) => { await l.click('.film-shot-head'); assert.ok(!l.host.textContent.includes('no card answers'), l.host.textContent); assert.deepEqual([l.read, l.jobs(), l.told], [['p1 01-a', 'p1 03-gone'], [], []]); });
    await open([shot('01-a', { maker: 'blender' })], [{ ...failed, code: 'E_SILENT' }], async (l) => { await l.click('.film-shot-head'); assert.ok(l.says().includes(t('film.cqSilent', { why: 'no card answers' })) && l.line() !== t('film.cqSilent', { why: 'no card answers' }), 'it may be booked all the same: said under the film'); assert.deepEqual(l.jobs(), []); });
  });

  test('film panel: ComfyQ did not confirm that it stopped: said under the film, and never on the line of the shot\'s new maker', async () => {
    const words = (/** @type {string} */ why) => t('film.cqLeft', { why });
    await open([mine], [job], async (l) => { await l.click('.film-shot-head'); await l.choose('.film-maker', ''); assert.ok(l.says().includes(words('off')), l.says()); assert.deepEqual(l.jobs(), []); }, { ok: false, code: 'E_LEFT', message: 'off' });
    await open([shot('01-a', { maker: 'blender' })], [{ shotId: '01-a', maker: 'blender', what: 'film', state: 'running', done: 2, of: 72 }], async (l) => {
      say({ projectId: 'p1', shotId: '01-a', maker: 'comfyq', what: 'picture', state: 'failed', code: 'E_LEFT', why: 'asleep' }); await tick();
      assert.ok(l.says().includes(words('asleep')), l.says()); assert.equal(l.line(), t('film.blRunning', { n: 2, of: 72 })); assert.deepEqual([l.told, l.jobs()], [[], [['01-a', 'running']]]);
    });
  });
};
