// @ts-check
// The film's panel (renderer/chat/ui/film-panel.mjs) on the runner's small DOM, with a preload that only notes what it is told: what must
// hold between a shot and the job that runs for it in main (src/main/shotJobs.ts). The panel in the real client: harness k51.
import assert from 'node:assert/strict';
import { EV } from '../../../renderer/chat/core/events.mjs';
import { t } from '../../../renderer/chat/core/i18n.mjs';
import { newFilm, filmText, readFilm } from '../../../renderer/chat/projects/film.mjs';
import { type } from '../../../renderer/chat/projects/film-words.mjs';
import { install } from '../../../renderer/chat/ui/film-panel.mjs';
import { install as installProject } from '../../../renderer/chat/ui/project-panel.mjs';
import { install as installPictures } from '../../../renderer/chat/app/pictures.mjs';
import { createTables } from '../../../renderer/chat/ui/film-tables.mjs';

const tick = (ms = 10) => new Promise((r) => setTimeout(r, ms));
/** Until it is so (3 s at most), then one beat more for what should not come: a fixed wait was too short on GitHub's Mac (2027-01-01). */ const until = async (/** @type {() => any} */ ok) => { for (let i = 0; i < 300 && !ok(); i += 1) await tick(); await tick(30); };
// The panel takes the preload's door once, for good: the same object for every test.
/** @type {any} */ let main = null; /** @type {(m: any) => void} */ let say = () => {};
const shots = { cards: async () => main.cards || { ok: false, message: 'off' }, guide: async (/** @type {string} */ id) => { main.guided.push(id); return main.guide || { ok: false, code: 'E_NOCARD', message: 'off' }; }, tables: async () => main.tables || [], blender: async () => ({ on: false, here: false }), of: async () => main.jobs, make: async (/** @type {any[]} */ ...a) => { main.made.push(a); return main.makes; }, stop: async (/** @type {string} */ p, /** @type {string} */ s) => { main.told.push(`stop ${p} ${s}`); return main.stops; }, took: async (/** @type {string} */ p, /** @type {string} */ s) => { main.read.push(`${p} ${s}`); return true; }, scenes: async () => [], scene: async () => ({ ok: false, code: 'E_ARGS', message: 'not here' }), sceneStop: async () => true, onEvent: (/** @type {any} */ fn) => { say = fn; } };
/** What main has of the films' tables, and what it answers next to one more (nothing: it is kept). */ const gave = { kept: /** @type {any[]} */ ([]), no: /** @type {any[]} */ ([]) };
const tables = { of: async () => [], seen: async () => false, remove: async () => ({ ok: true }), add: async (/** @type {any[]} */ ...a) => { const no = gave.no.shift(); if (no) return no; gave.kept.push([a[0], a[1], a[2].name, a[2].rows]); return { ok: true }; } };

/** What the panel asks of a page that the runner's DOM has not. */
function page() {
  const doc = /** @type {any} */ (globalThis).__chatTestDom.createDocument(); const el = Object.getPrototypeOf(doc.createElement('i'));
  Object.defineProperties(el, {
    dataset: { get() { this.data_ = this.data_ || {}; return this.data_; } }, childElementCount: { get() { return this.children.length; } },
    replaceWith: { value(/** @type {any} */ n) { this.parentNode.replaceChild(n, this); } }, focus: { value() {} }, select: { value() {} }, closest: { value: () => null },
    prepend: { value(/** @type {any} */ n) { if (this.firstChild !== n) this.insertBefore(n, this.firstChild); } },
  });
  const win = { lol: { shots, tables }, navigator: { language: 'en' }, setTimeout, addEventListener() {}, removeEventListener() {} };
  return Object.assign(doc, { body: doc.createElement('body'), defaultView: win, activeElement: null, addEventListener() {}, removeEventListener() {} });
}

export default (/** @type {any} */ test) => {
  /** A film of LOL Motion, open. @param {any[]} list its shots @param {any[]} jobs what main says of it @param {(l: any) => Promise<void>} body @param {any} [stops] main's answer to a Stop */
  const open = async (list, jobs, body, stops = { ok: true }, more = /** @type {Record<string, string>} */ ({})) => {
    const g = /** @type {any} */ (globalThis); const was = [g.document, g.window]; const doc = page(); g.document = doc; g.window = doc.defaultView;
    main = { guided: [],  jobs: jobs.map((j) => ({ projectId: 'p1', what: 'picture', state: 'waiting', ahead: 3, ...j })), told: [], read: [], stops, made: [], makes: { ok: false, code: 'E_ARGS', message: 'not here' }, path: [], asked: [], answer: { ok: true, value: { text: 'A red bicycle.' } } };
    const files = new Map([['film.json', filmText({ ...newFilm({}), shots: list })], ...Object.entries(more)]); const sent = /** @type {any[]} */ ([]); const thread = { id: 't1', studio: { projectId: 'p1' } }; /** @type {any} */ let slot = null; /** @type {Array<[string, (p: any) => void]>} */ const hears = []; let streaming = false;
    const app = {
      registry: { add: (/** @type {string} */ _s, /** @type {any} */ item) => { slot = item; } }, bus: { on: (/** @type {string} */ ev, /** @type {any} */ fn) => { /** @type {[string, any]} */ const one = [ev, fn]; hears.push(one); return () => { hears.splice(hears.indexOf(one), 1); }; } }, state: { pageVisible: true }, gov: { canStart: () => true }, now: () => Date.now(),
      farm: { get: () => ({ models: [], defaultModel: 'm', comfyq: { models: 4 } }) }, repo: { kvGet: async (/** @type {string} */ _k, /** @type {any} */ d) => d, kvSet: async () => {}, getThread: async () => thread, getPath: async () => main.path }, ask: { json: async (/** @type {any} */ q) => { main.asked.push(q); return main.answer; } }, dialogs: { confirm: async (/** @type {any} */ o) => (main.box ? main.box(o.body) : true), toast: (/** @type {string} */ words) => { main.told.push(words); } },
      controller: { current: () => ({ thread }), isStreaming: () => streaming, isEnding: () => false, selectThread: async () => {}, send: async (/** @type {any} */ x) => { sent.push(x); } },
      projects: { list: async () => ({ ok: true, projects: [] }), meta: async () => ({ ok: true, project: { name: 'Film', kind: 'film' } }), listFiles: async () => ({ ok: true, files: [...files.keys()].map((path) => ({ path })) }), read: async (/** @type {string} */ _p, /** @type {string} */ f) => (files.has(f) ? { ok: true, text: files.get(f) } : { ok: false, message: 'none' }), write: async (/** @type {string} */ _p, /** @type {string} */ f, /** @type {string} */ text) => { files.set(f, text); return { ok: true }; } },
    };
    try {
      install(app); await tick(); doc.body.dataset.view = 'motion'; const host = doc.createElement('div'); const panel = slot.create(host, app); panel.show({ thread }); await tick();
      const tell = (/** @type {string} */ ev, /** @type {any} */ p) => { for (const [e, fn] of hears) if (e === ev) fn(p); };
      const l = {
        tell, host, files, sent, tick: () => tell(EV.FARM_TICK, {}), told: main.told, read: main.read, says: () => panel.debug.state().says, jobs: () => panel.debug.state().jobs.map((/** @type {any[]} */ j) => j.slice(0, 2)), shots: () => /** @type {any} */ (readFilm(files.get('film.json'))).film.shots.map((/** @type {any} */ s) => [s.id, s.maker]),
        line: () => host.querySelector('.film-why').textContent, click: async (/** @type {string} */ sel) => { host.querySelector(sel).dispatchEvent({ type: 'click' }); await tick(); },
        choose: async (/** @type {string} */ sel, /** @type {string} */ v) => { const s = host.querySelector(sel); s.value = v; s.dispatchEvent({ type: 'change' }); await tick(); },
        /** A turn of the agent that leaves this list. */ turn: async (/** @type {any[]} */ next, /** @type {Record<string, string>} */ writes = {}, changes = [{ path: 'film.json' }], middle = async () => {}) => {
          const message = { id: 'm', threadId: 't1', status: 'done', changes }; streaming = true; const first = /** @type {any[]} */ ([]); l.also = []; tell(EV.STREAM_START, { message, first, also: l.also }); await Promise.all(first); await middle(); files.set('film.json', filmText({ ...newFilm({}), shots: next })); for (const [f, text] of Object.entries(writes)) files.set(f, text); tell(EV.FARM_TICK, {}); await tick(); l.meanwhile = main.told.slice();
          streaming = false; tell(EV.STREAM_END, { message }); await tick(30);
        }, meanwhile: /** @type {string[]} */ ([]), also: /** @type {string[]} */ ([]), /** The panel, taken away by the workbench. */ close: () => panel.destroy(), app, /** The film, opened again. */ again: async () => { const at = doc.createElement('div'); const p = slot.create(at, app); p.show({ thread }); await tick(); return { at, state: () => p.debug.state(), gone: () => p.destroy() }; }, /** The panel, brought back, with no film open. */ home: async () => { const at = doc.createElement('div'); const p = slot.create(at, app); p.show({ thread: null }); await tick(); return { at, gone: () => p.destroy(), type: (/** @type {string} */ sel, /** @type {string} */ v) => { const el = at.querySelector(sel); el.value = v; el.dispatchEvent({ type: 'input' }); }, click: async (/** @type {string} */ sel) => { at.querySelector(sel).dispatchEvent({ type: 'click' }); await tick(); } }; }, list: () => /** @type {any} */ (readFilm(files.get('film.json'))).film.shots,
      };
      try { await body(l); } finally { panel.destroy(); }   // a red test leaves no panel that answers in the next one
    } finally { [g.document, g.window] = was; }
  };
  const shot = (/** @type {string} */ id, /** @type {any} */ more = {}) => ({ id, name: id, ask: 'a red bicycle', seconds: 3, ...more }); const mine = shot('01-a', { maker: 'comfyq' }); const job = { shotId: '01-a', maker: 'comfyq' };

  test('film panel: the job of a shot that stays its maker\'s goes on, whatever else is changed', async () => open([mine, shot('02-b')], [job], async (l) => {
    await l.click('.film-shot-head'); assert.equal(l.line(), t('film.cqWaiting', { n: 3, start: '?' })); await l.choose('.film-secs', '5'); await l.turn([{ ...mine, ask: 'a blue bicycle' }, shot('02-b')]); assert.deepEqual([l.told, l.jobs()], [[], [['01-a', 'waiting']]]);
  }));

  test('film panel: a shot that the agent gives to a ready-made card of ComfyQ is never booked by itself, however it writes the card; without a card its first picture is, as before', async () => {
    const turn = async (/** @type {any} */ more) => { let made = /** @type {any[]} */ ([]); await open([shot('01-a')], [], async (l) => { main.path = [{ role: 'user', content: 'Make shot 1 with ComfyQ, its moving title' }]; const next = [shot('01-a', { maker: 'comfyq', ...more })]; await l.turn(next); await l.turn(next, {}, []); l.tick(); await tick(30); made = main.made.map((/** @type {any[]} */ a) => [a[1], a[2], a[3].what]); }); return made; };
    assert.deepEqual(await turn({}), [['01-a', 'comfyq', 'picture']], 'the control: this turn does book when no card is named (a second one, that changes nothing, ends the wait for the look: this page never plays)');
    for (const more of [{ comfyq: { card: 'moving_title' } }, { comfyq: { card: 'Moving title', fields: { prompt: 'Hello' } } }, { comfyq: 'Moving title' }, { card: 'Moving title' }, { comfyq: { title: 'Moving title' } }, { comfyq: { card: { id: 'moving_title' } } }]) assert.deepEqual(await turn(more), [], JSON.stringify(more));
    // In line already as an ordinary picture, then given to a card before its turn came.
    await open([shot('01-a')], [], async (l) => { main.path = [{ role: 'user', content: 'Make shot 1 with ComfyQ' }]; await l.turn([shot('01-a', { maker: 'comfyq' })]); assert.deepEqual(main.made, [], 'it waits for the look'); await l.turn([shot('01-a', { maker: 'comfyq', comfyq: { card: 'moving_title' } })], {}, []); l.tick(); await tick(30); assert.deepEqual(main.made, []); });
  });

  test('film panel: a list that the agent wrote again without what the person set has it back, also when the panel is gone: a chart, the form of a card, its table, a note', async () => {
    const chart = { table: 'table-1', kind: 'bars', names: 'Mois', values: 'Vis', title: '' }; const comfyq = { card: 'moving_rows', title: 'Moving rows', table: 'table-1' }; const had = [shot('01-a', { chart }), shot('02-b', { maker: 'comfyq', comfyq }), shot('03-c', { notes: [{ at: 1, what: 'plus grand' }] })];
    const again = [shot('01-a'), shot('02-b', { maker: 'comfyq', comfyq: { card: 'Moving rows' } }), shot('03-c')];
    for (const gone of [false, true]) await open(had, [], async (l) => { await l.turn(again, {}, undefined, async () => { if (gone) l.close(); }); const [a, b, c] = l.list(); assert.deepEqual([a.chart, b.comfyq, (c.notes || []).length], [chart, comfyq, 1], gone ? 'the panel is gone' : 'the panel is there'); });
    // A shot that the agent drew in the chart's place stays drawn.
    await open(had, [], async (l) => { await l.turn(again, { 'shots/01-a/shot.mjs': 'export default () => ({ draw() {} })' }, undefined, async () => l.close()); assert.equal(l.list()[0].chart, undefined); });
  });

  // ---- what a person gives before the film is made, and what could not be kept
  /** The box of a table, answered: `lines` are put in it first, when there are. @param {any} box @param {string} [lines] */
  const answer = async (box, lines) => { await tick(); const area = box.querySelector('.film-table-paste'); if (lines) { area.value = lines; area.dispatchEvent({ type: 'input', inputType: 'insertFromPaste' }); } return area.value; };
  const ROWS = 'Mois;Vis\njanvier;12\nmars;14';

  test('film panel: a film that was being prepared is there again when the panel comes back: its table, its sentence, its look, its colours; the film that is made gets the table, once', async () => open([shot('01-a')], [], async (l) => {
    Object.assign(gave, { kept: [], no: [] }); const one = await l.home(); one.type('.film-about', 'Nos visiteurs'); for (const id of ['riso', 'tall']) one.at.querySelectorAll('.film-pick').find((/** @type {any} */ b) => b.dataset.id === id).dispatchEvent({ type: 'click' }); one.at.querySelector('.film-length').value = '30';
    main.box = async (/** @type {any} */ box) => { await answer(box, ROWS); return true; }; await one.click('.film-table-give'); const list = (/** @type {any} */ h) => h.at.querySelector('.film-table-list').textContent; await until(() => list(one)); const said = list(one); assert.match(said, /Mois, Vis\. 2 rows/);
    const pick = one.at.querySelector('.film-colours'); pick.value = 'own-edit'; pick.dispatchEvent({ type: 'change' }); await tick(30); const codes = (/** @type {any} */ h) => h.at.querySelectorAll('.film-own-code').map((/** @type {any} */ x) => x.value); one.type('.film-own-code', '#12'); const five = codes(one); assert.equal(five[0], '#12', 'half typed');
    one.gone(); const two = await l.home(); await tick(); const pressed = two.at.querySelectorAll('.film-pick').filter((/** @type {any} */ b) => b.getAttribute('aria-pressed') === 'true').map((/** @type {any} */ b) => b.dataset.id);
    assert.deepEqual([two.at.querySelector('.film-about').value, pressed, two.at.querySelector('.film-length').value, two.at.querySelector('.film-colours').value, two.at.querySelector('.film-own').hidden, codes(two), list(two)], ['Nos visiteurs', ['riso', 'tall'], '30', 'own', false, five, said]);
    // The film is made (the form's Make it asks this of its tables): refused the first time, nothing is lost of it.
    const its = createTables(l.app, two.at.ownerDocument || /** @type {any} */ (globalThis).document, () => ''); gave.no = [{ ok: false, code: 'E_FULL' }]; await assert.rejects(its.settle('p2')); const settled = await its.settle('p3'); assert.deepEqual(gave.kept, [['p3', 'table-1', '', [['janvier', 12], ['mars', 14]]]]); settled(); await its.settle('p4'); assert.equal(gave.kept.length, 1, 'not the next film\'s too'); two.type('.film-about', ''); await two.click('.film-own-cancel'); two.gone(); its.off();
  }));

  test('film panel: a table that could not be kept: its box opens again with the lines, their name and what was said of them', async () => open([shot('01-a')], [], async (l) => {
    Object.assign(gave, { kept: [], no: [{ ok: false, code: 'E_WRITE' }] }); const seen = /** @type {string[]} */ ([]); let n = 0;
    main.box = async (/** @type {any} */ box) => { n += 1; seen.push(await answer(box, n === 1 ? 'Mois;Vis\njanvier;1,234' : '')); if (n === 1) box.querySelector('.film-table-as').dispatchEvent({ type: 'click' }); return n < 3; };
    await l.click('.film-table-give'); await until(() => seen.length > 1 && gave.kept.length); assert.deepEqual([seen, gave.kept], [['Mois;Vis\njanvier;1,234', 'Mois;Vis\njanvier;1,234'], [['p1', 'table-1', '', [['janvier', 1234]]]]]);
  }));

  test('film panel: every table of a drop is opened, one after the other, and a picture dropped with them does not lose them', async () => open([shot('01-a')], [], async (l) => {
    Object.assign(gave, { kept: [], no: [] }); const g = /** @type {any} */ (globalThis); const names = /** @type {string[]} */ ([]); let open_ = 0; let most = 0; main.box = async (/** @type {any} */ box) => { open_ += 1; most = Math.max(most, open_); await tick(20); names.push(box.querySelector('.film-table-from').textContent); open_ -= 1; return true; };
    const app = { ...l.app, els: { main: g.document.createElement('main') }, SLOTS: {}, state: { ...l.app.state, threadId: 't1' } }; l.app.state.threadId = 't1'; installPictures(app); const csv = (/** @type {string} */ name) => new File([ROWS], name, { type: 'text/csv' }); const png = new File([new Uint8Array(4)], 'a.png', { type: 'image/png' });
    app.els.main.dispatchEvent({ type: 'drop', preventDefault() {}, dataTransfer: { types: ['Files'], items: [], files: [csv('un.csv'), png, csv('deux.csv')] } }); await until(() => names.length > 1 && gave.kept.length > 1); assert.deepEqual([names, most, gave.kept.map((x) => x[2])], [['un.csv', 'deux.csv'], 1, ['un.csv', 'deux.csv']]);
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

  // ---- the words of a shot, in fields (MOTION_IDEAS_PLAN step 1); what is written and read of them: film-words.test.mjs
  const AT = 'shots/01-a/shot.mjs'; const program = (/** @type {string} */ a, b = '8h30') => `export default (k) => ({ draw(g) { k.title(g, '${a}'); k.text(g, '${b}'); } });\n`;
  const fields = (/** @type {any} */ l) => l.host.querySelectorAll('.film-word').map((/** @type {any} */ e) => e.value); const typed = (/** @type {any} */ l) => /** @type {any} */ (readFilm(l.files.get('film.json'))).film.shots[0].typed;

  test('film panel: a word changed in its field is changed in the shot\'s program and kept in the list; nothing is asked of the agent', async () => open([shot('01-a')], [], async (l) => {
    await l.click('.film-shot-head'); assert.deepEqual(fields(l), ['Lina', '8h30']); await l.choose('.film-word', "  L'été ");
    assert.equal(l.files.get(AT), program("L\\'été")); assert.deepEqual([fields(l), typed(l).map((/** @type {any} */ x) => [x.i, x.now]), l.sent], [["L'été", '8h30'], [[0, "L'été"]], []]);
    // The file is another one by now, and the panel has not seen it: nothing is written over it.
    l.files.set(AT, program('Autre')); await l.choose('.film-word', 'Léna'); assert.equal(l.files.get(AT), program('Autre')); assert.ok(l.host.textContent.includes(t('film.wordMoved')), l.host.textContent); await l.choose('.film-secs', '5'); assert.deepEqual([fields(l), typed(l)[0].now], [['Autre', '8h30'], "L'été"], 'nor in the list');
  }, undefined, { [AT]: program('Lina') }));

  test('film panel: the agent draws the shot again with its first words, and writes the list without the person\'s: theirs are back in both, and it is said; words it replaced are said to be gone', async () => open([shot('01-a')], [], async (l) => {
    await l.click('.film-shot-head'); await l.choose('.film-word', 'Léna'); await l.turn([shot('01-a')], { [AT]: program('Lina', '9 h') });
    assert.equal(l.files.get(AT), program('Léna', '9 h')); assert.deepEqual([typed(l)[0].now, fields(l), l.says()], ['Léna', ['Léna', '9 h'], t('film.wordsBack', { words: '“Léna”' })]);
    await l.turn([shot('01-a')], { [AT]: program('Salut') }); assert.deepEqual([l.files.get(AT), typed(l), l.says()], [program('Salut'), undefined, t('film.wordsGone', { words: '“Léna”' })]);
    await l.turn([shot('01-a')]); assert.equal(l.says(), '', 'said once'); assert.deepEqual(l.sent, []);
  }, undefined, { [AT]: program('Lina') }));

  test('film panel: a figure that is in nothing the person wrote is said under the film, and its button opens the shot; no more once they have typed it, nor when the film\'s subject is not known', async () => {
    const line = (/** @type {any} */ l) => { const p = l.host.querySelector('.film-unsaid'); return p.hidden ? '' : p.querySelectorAll('.film-unsaid-one').map((/** @type {any} */ b) => b.textContent).join(' + '); };
    await open([shot('01-a')], [], async (l) => { assert.equal(line(l), '8h30 (shot 1)'); await l.click('.film-unsaid-one'); assert.deepEqual(fields(l), ['Lina', '8h30']); const second = l.host.querySelectorAll('.film-word')[1]; second.value = '9 h'; second.dispatchEvent({ type: 'change' }); await tick(); assert.deepEqual([l.files.get(AT), line(l), l.sent], [program('Lina', '9 h'), '', []]); }, undefined, { [AT]: program('Lina'), 'subject.md': 'Bienvenue' });
    await open([shot('01-a')], [], async (l) => { assert.equal(line(l), ''); }, undefined, { [AT]: program('Lina') });
  });

  test('film panel: words over a clip are one field, a line of the list, and nothing is asked of the agent; a list it writes without them gets them back, and it is told of them once a film has such a shot', async () => open([shot('01-a', { file: 'x.mp4' }), shot('02-b')], [], async (l) => {
    const line = () => { const s = /** @type {any} */ (readFilm(l.files.get('film.json'))).film.shots[0]; return [s.words, s.wordsByHand]; }; const unsaid = () => l.host.querySelector('.film-unsaid').hidden;
    await l.click('.film-shot-head'); assert.deepEqual(fields(l), ['']); await l.choose('.film-word', ' Portes ouvertes\n7 février '); assert.deepEqual([line(), l.sent, unsaid()], [['Portes ouvertes\n7 février', true], [], true], 'what they typed is theirs');
    await l.turn([shot('01-a', { file: 'x.mp4' }), shot('02-b')]); assert.deepEqual([line(), fields(l), l.also.length], [['Portes ouvertes\n7 février', true], ['Portes ouvertes\n7 février'], 1]); assert.match(l.also[0], /“01-a”(?!.*“02-b”).*"words"/);
    await l.turn([shot('01-a', { file: 'x.mp4', words: 'Le 9 mars', wordsByHand: true }), shot('02-b')]); assert.deepEqual([line(), unsaid()], [['Le 9 mars', undefined], false], 'a date the agent wrote is said');
    await l.choose('.film-word', 'x'.repeat(201)); assert.deepEqual(line(), ['Le 9 mars', undefined], 'too long is not kept'); await l.choose('.film-word', ''); assert.deepEqual(line(), [undefined, undefined]);
    await l.choose('.film-word', 'Une fois'); await l.turn([shot('01-a', { file: 'x.mp4', words: '' }), shot('02-b')]); assert.deepEqual(line(), ['', undefined], 'taken off, when that was asked');
  }, undefined, { 'shots/01-a/x.mp4': '', 'subject.md': 'Bienvenue' }));

  test('film panel: a shot by a card of ComfyQ, or by Blender, has the same field before its picture is there; a drawn shot has not', async () => {
    const has = async (/** @type {any} */ s) => { /** @type {any} */ let n = 0; await open([s], [], async (l) => { await l.click('.film-shot-head'); n = l.host.querySelector('.film-words').querySelectorAll('.film-word').length; }); return n; };
    assert.deepEqual([await has({ ...mine, comfyq: { card: 'c1' } }), await has(mine), await has(shot('01-a', { maker: 'blender', words: 'A' })), await has(shot('01-a', { words: 'A' }))], [1, 1, 1, 0]);
  });

  // The farm's place is given back a moment after a reply has said its end (controller.mjs, `isEnding`): the press was refused then, and a message was not.
  test('film panel: a shot redone in the instant a reply ends leaves, and the controller makes it wait; while anything else holds the farm\'s place it is refused, and says why', async () => open([shot('01-a')], [], async (l) => {
    const press = async () => { l.host.querySelector('.film-change').value = ''; await l.click('.film-redo'); await tick(); };
    await l.click('.film-shot-head'); l.app.gov.canStart = () => false; await press(); assert.deepEqual([l.sent.length, l.says()], [0, t('ask.busy')]);
    l.app.controller.isEnding = () => true; await press(); assert.deepEqual([l.sent.length, l.sent[0] && l.sent[0].threadId, l.says()], [1, 't1', '']); assert.match(l.sent[0].text, /^Redo one shot of the film, and write no other file:\n- shot 1 of 1, /);
  }, undefined, { 'shots/01-a/shot.mjs': 'export default () => ({});' }));

  // It went on with a change of look.mjs that was not there any more, and the same fault came again (2027-01-01).
  test('film panel: what was put back after a redo is said to the agent beside its next message, once; an ordinary message says nothing of it', async () => open([shot('01-a')], [], async (l) => {
    const look = 'export const egg = { color: "c" };'; const back = (/** @type {string[]} */ also) => also.filter((x) => x.startsWith('(LlmOnLan put back')); const redo = async (/** @type {string} */ text) => { l.host.querySelector('.film-change').value = ''; await l.click('.film-redo'); await tick(); await l.turn([shot('01-a')], { 'look.mjs': text, 'shots/01-a/shot.mjs': `// ${text}` }, [{ path: 'look.mjs' }, { path: 'shots/01-a/shot.mjs' }]); };
    l.app.controller.send = () => new Promise(() => {});      // on its way until the turn is over, as the real one
    await l.click('.film-shot-head'); await redo('export const egg = { color: "white" };'); assert.deepEqual([l.files.get('look.mjs'), back(l.also)], [look, []]);
    await redo(look); assert.equal(back(l.also).length, 1); assert.match(back(l.also)[0], /: look\.mjs\. It is as it was before, .+ read it again\./);
    await l.turn([shot('01-a')]); assert.deepEqual(back(l.also), []);
  }, undefined, { 'index.html': '<script type="module" src="/lol-film.mjs"></script>', 'look.mjs': 'export const egg = { color: "c" };', 'shots/01-a/shot.mjs': 'export default () => ({});' }));

  // The turn kept the list it found on the disk, and gave back after it what had been taken out (MOTION_IDEAS_PLAN, seen on the way).
  test('film panel: a message sent before the list is written down: the turn begins on the list the person sees, and what they took out does not come back, also when the panel is gone', async () => {
    for (const gone of [false, true]) await open([shot('01-a', { changes: ['Close on her.', 'And it snows.'] })], [], async (l) => {
      const p = l.app.projects; const write = p.write; /** @type {any} */ let slow = null; p.write = (/** @type {[string, string, string]} */ ...a) => { p.write = write; slow = tick(60).then(() => write(...a)); return slow; };
      await l.click('.film-shot-head'); await l.choose('.film-changes', 'And it snows.'); assert.equal(l.list()[0].changes.length, 2, 'not written yet'); if (gone) l.close();
      /** @type {any} */ let began = null; await l.turn([shot('01-a', { ask: 'a blue bicycle' })], {}, undefined, async () => { began = l.list()[0].changes; await slow; });
      assert.deepEqual([began, l.list()[0].changes, l.list()[0].ask], [['And it snows.'], ['And it snows.'], 'a blue bicycle'], gone ? 'the panel is gone' : 'the panel is there');
    });
  });

  // That Save was not among what the person's hand writes: who read the project in that moment had the list of before, and wrote it over what was saved (the DEVLOG of 2027-01-01, film-races, seen and not touched).
  test('film panel: the list saved in the Code tab and not written yet: the film opened then, and a turn begun then, go on from what was saved, and nothing is written over it', async () => {
    for (const how of ['film', 'turn']) await open([shot('01-a', { changes: ['And it snows.'] })], [], async (l) => {
      /** @type {any} */ let code = null; installProject({ registry: { add: (/** @type {string} */ _s, /** @type {any} */ i) => { if (i.id === 'project') code = i; } } });
      const at = l.host.ownerDocument.createElement('div'); const panel = code.create(at, { ...l.app, controller: { current: () => ({}) } }); panel.show({ thread: { id: 't1', studio: { projectId: 'p1' } } }); await tick();
      l.close(); at.querySelectorAll('.chat-proj-file').find((/** @type {any} */ b) => b.textContent === 'film.json').dispatchEvent({ type: 'click' }); await tick(); const area = at.querySelector('.chat-proj-code');
      const p = l.app.projects; const write = p.write; /** @type {any} */ let slow = null; p.write = (/** @type {[string, string, string]} */ ...a) => { p.write = write; slow = tick(60).then(() => write(...a)); return slow; };
      area.value = filmText({ ...newFilm({}), shots: [shot('01-a'), shot('02-typed')] }); at.querySelector('.chat-proj-save').dispatchEvent({ type: 'click' }); panel.destroy(); assert.equal(l.list().length, 1, 'not written yet');
      if (how === 'turn') { /** @type {any} */ let began = null; await l.turn([shot('01-a'), shot('02-typed')], {}, undefined, async () => { began = l.list().length; await slow; }); assert.deepEqual([began, l.list()[0].changes], [2, undefined], 'the turn'); return; }
      const film = await l.again(); await slow; await tick(30); const style = film.at.querySelector('.film-style-now'); style.value = 'neon'; style.dispatchEvent({ type: 'change' }); await tick(); film.gone();
      assert.deepEqual([/** @type {any} */ (readFilm(l.files.get('film.json'))).film.style, l.list().map((/** @type {any} */ s) => s.id)], ['neon', ['01-a', '02-typed']], 'the film opened');
    });
  });

  // The put-back was waited for by a panel already open and by one line told to the agent, not by a panel opened then nor by what the next turn begins from (the review of 2027-01-01, 2 and 5).
  const five = { ground: '#102030', ink: '#ffffff', a: '#ff0000', b: '#00ff00', c: '#ffff00' }; const own = shot('01-a', { ...type({}, 0, 'Lundi', 'Vendredi'), notes: [{ at: 1, what: 'bigger' }] });
  /** The person set colours, a word and a note; the agent writes the shot and the list again without them, and each write that gives them back takes 40 ms. @param {(x: {l: any, turn: (id: string) => Promise<() => void>, has: () => any[]}) => Promise<void>} body @param {(...a: any[]) => Promise<any>} [writes] */
  const reply = (body, writes) => open([own], [], async (l) => {
    l.files.set('film.json', filmText(/** @type {any} */ ({ ...newFilm({}), shots: [own], colors: five }))); l.close(); const p = l.app.projects; const write = p.write; p.write = (/** @type {any[]} */ ...a) => tick(40).then(() => (writes || write)(...a));
    const has = () => { const f = /** @type {any} */ (readFilm(l.files.get('film.json'))).film; return [!!f.colors, (f.shots[0].typed || []).length, (f.shots[0].notes || []).length, /title\(g, '(.*?)'/.exec(String(l.files.get(AT)))?.[1]]; };
    /** A turn, up to its last word: what is given back is under way. */ const turn = async (/** @type {string} */ id) => { const message = { id, parentId: 'u', threadId: 't1', status: 'done', changes: [{ path: 'film.json' }, { path: AT }] }; const first = /** @type {any[]} */ ([]); l.tell(EV.STREAM_START, { message, first, also: [] }); await Promise.all(first);
      return () => { l.files.set(AT, program('Lundi')); l.files.set('film.json', filmText({ ...newFilm({}), shots: [shot('01-a')] })); l.tell(EV.STREAM_END, { message }); }; };
    await body({ l, turn, has }); l.app.projects.write = write;
  }, undefined, { [AT]: program('Vendredi') });
  const mineAll = [true, 1, 1, 'Vendredi'];
  test('film panel: a film opened at the instant a reply ends waits for what the person had set to be given back: their next change does not write it away', async () => reply(async ({ l, turn, has }) => {
    (await turn('m1'))(); const film = await l.again(); assert.deepEqual([film.state().film, film.state().busy], [null, false], 'nothing of the agent\'s list is shown, and the panel is not at work'); await until(() => film.state().film); await tick(30); assert.deepEqual(has(), mineAll);
    film.at.querySelector('.film-shot-head').dispatchEvent({ type: 'click' }); await tick(); const s = film.at.querySelector('.film-secs'); s.value = '5'; s.dispatchEvent({ type: 'change' }); await tick(200); film.gone(); assert.deepEqual([l.list()[0].seconds, has()], [5, mineAll]);
  }));
  test('film panel: a message sent at the instant a reply ends begins on what the person had set: a second turn that loses it gives it back too', async () => reply(async ({ turn, has }) => {
    (await turn('m1'))(); const end = await turn('m2'); assert.deepEqual(has(), mineAll, 'as the second turn begins'); end(); assert.deepEqual(has(), [false, 0, 0, 'Lundi']); await tick(400); assert.deepEqual(has(), mineAll);
  }));
  test('film panel: what can\'t be given back holds nothing: the film opens, is free, and keeps what is changed then; the next message leaves', async () => {
    for (const fails of [async () => ({ ok: false, code: 'E_IO', message: 'disk full' }), async () => { throw new Error('disk full'); }]) await reply(async ({ l, turn }) => {
      (await turn('m1'))(); const film = await l.again(); await until(() => film.state().film); assert.equal(film.state().busy, false); l.app.projects.write = async (/** @type {string} */ _p, /** @type {string} */ f, /** @type {string} */ text) => { l.files.set(f, text); return { ok: true }; };
      film.at.querySelector('.film-shot-head').dispatchEvent({ type: 'click' }); await tick(); const s = film.at.querySelector('.film-secs'); s.value = '7'; s.dispatchEvent({ type: 'change' }); await tick(60); assert.equal(l.list()[0].seconds, 7); await turn('m2'); film.gone();
    }, fails);
  });

  test('film panel: a shot without a word to change says why', async () => {
    const says = async (/** @type {any} */ s, /** @type {Record<string, string>} */ more) => { let words = ''; await open([s], [], async (l) => { await l.click('.film-shot-head'); words = l.host.querySelector('.film-words').textContent; }, undefined, more); return words; };
    assert.deepEqual([await says(shot('01-a'), {}), await says(shot('01-a'), { [AT]: 'export default (k) => ({ draw(g) {} });' }), await says(shot('01-a'), { [AT]: 'k.title(g, `${n} vélos`)' }), await says(shot('01-a'), { [AT]: "k.title(g, 'open" }), await says(shot('01-a', { maker: 'blender' }), { 'shots/01-a/scene.py': '' }), await says(shot('01-a', { file: 'x.mp4' }), { 'shots/01-a/x.mp4': '' }), await says(shot('01-a', { effect: true }), { [AT]: "k.title(g, 'Lina')", 'shots/01-a/effect.mp4': '' })],
      ['', t('film.wordsNone'), t('film.wordsAway'), t('film.wordsAway'), `${t('film.words')}${t('film.wordsBlender')}`, `${t('film.words')}${t('film.wordsFile')}`, `${t('film.words')}${t('film.wordsEffect')}`], 'one that plays as EffectCraft made it has its fields, and says that the film waits for it');
  });
};
