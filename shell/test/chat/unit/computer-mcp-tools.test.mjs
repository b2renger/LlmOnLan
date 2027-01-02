// The Computer's MCP tools that take back what a model built (COMPUTER_BACKEND_PLAN step 1), over the graph model's own
// functions; the real doors (canvas, library, armed outputs) are in the harness, k19-mcp-tools.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { createDoc, removeParts, removeWire } from '../../../renderer/chat/graph/model.mjs';
import { runTool } from '../../../renderer/chat/computer/mcp-tools.mjs';

const read = (p) => fs.readFileSync(new URL('../../../' + p, import.meta.url), 'utf8');

/** A Computer with one graph: a → b → c. @param {(tool: (n: string, a?: any) => Promise<any>, now: () => any) => Promise<void>} body */
async function withGraph(body, { armed = false } = {}) {
  const g = /** @type {any} */ (globalThis);
  const saved = g.window;
  const part = (id) => ({ id, type: 'note', x: 0, y: 0, w: 200, h: 100, settings: {}, state: 'done', value: { kind: 'text', data: id } });
  let doc = { ...createDoc({ id: 'g1', now: () => 1 }), title: 'First', parts: ['a', 'b', 'c'].map(part), wires: [{ id: 'w1', from: 'a', to: 'b', port: 'in' }, { id: 'w2', from: 'b', to: 'c', port: 'in' }] };
  const other = { id: 'g2', title: 'Other', parts: 0 };
  const comp = {
    docId: () => 'g1', doc: () => doc, running: () => g.window.busy === true,
    // As the real one (host.mjs start → runner.run): it settles at the END of the run, with its report.
    run: async () => { while (g.window.busy === true) await new Promise((r) => setTimeout(r, 20)); return g.window.report || { ran: 1, errors: [], ms: 0 }; },
    setSettings: (id, more) => { doc = { ...doc, parts: doc.parts.map((p) => (p.id === id ? { ...p, settings: { ...p.settings, ...more } } : p)) }; },
    remove: (ids) => { doc = removeParts(doc, ids); return true; },
    place: (type, x, y) => { doc = { ...doc, parts: [...doc.parts, { ...part('new' + doc.parts.length), type, x, y }] }; return doc.parts.at(-1).id; },
    unwire: (id) => { if (!doc.wires.some((w) => w.id === id)) return false; doc = removeWire(doc, id); return true; },
  };
  const library = { list: () => [{ id: 'g1', title: doc.title, parts: 3 }, other], rename: async (id, title) => { if (id === 'g1') doc = { ...doc, title }; else other.title = title; } };
  const off = async () => null;
  g.window = { lol: { io: { armed: async () => armed, send: off, arm: off, panic: off } }, LolComputer: { debug: { computer: comp, library } } };
  try { await body((name, args) => runTool(name, args), () => ({ doc, other })); } finally { g.window = saved; }
}

export default (test) => {
  test('read_graph gives each arrow its id; remove_arrow takes that arrow only, and says so when there is none', () => withGraph(async (tool, now) => {
    const arrows = JSON.parse((await tool('read_graph')).text).arrows;
    assert.deepEqual(arrows.map((w) => w.id), ['w1', 'w2']);
    assert.deepEqual(JSON.parse((await tool('remove_arrow', { id: 'w1' })).text), { removed: 'w1' });
    assert.deepEqual(now().doc.wires.map((w) => w.id), ['w2']);
    assert.equal(now().doc.parts.length, 3, 'the boxes stay');
    const none = await tool('remove_arrow', { id: 'w1' });
    assert.ok(none.isError && /No arrow w1/.test(none.text));
    assert.equal((await tool('remove_arrow')).isError, true);
  }));

  test('remove_box takes the box and its arrows, and names them', () => withGraph(async (tool, now) => {
    assert.deepEqual(JSON.parse((await tool('remove_box', { id: 'b' })).text), { removed: 'b', arrows_removed: ['w1', 'w2'] });
    assert.deepEqual([now().doc.parts.map((p) => p.id), now().doc.wires], [['a', 'c'], []]);
    assert.equal(now().doc.parts[1].state, 'stale', 'what read the removed box is no longer up to date');
    const none = await tool('remove_box', { id: 'b' });
    assert.ok(none.isError && /No box b/.test(none.text));
  }));

  test('list_graphs says who publishes the open graph, and nothing of it once it is published', () => withGraph(async (tool) => {
    const row = { id: 'g1', name: 'graph_first', what: '', inputs: /** @type {any[]} */ ([]), outputs: [] };
    const app = { published: { has: () => false, tools: () => /** @type {any[]} */ ([]), proposed: () => /** @type {any} */ (row) } };
    /** @type {any} */ (globalThis).window.LolComputer.app = app;
    const [open, other] = JSON.parse((await tool('list_graphs')).text);
    assert.equal(open.ifPublished.run, 'first');
    assert.match(open.publishing, /person.*press Publish, turn Published on/);
    assert.match(open.publishing, /Then it is a tool/);
    assert.equal(other.publishing, undefined);
    row.inputs = [{ name: 'photo', kind: 'picture' }];
    assert.match(JSON.parse((await tool('list_graphs')).text)[0].publishing, /Tell them so\.$/, 'a graph that takes a picture is no tool of a chat');
    Object.assign(app.published, { tools: () => [row], proposed: () => null });
    const [done] = JSON.parse((await tool('list_graphs')).text);
    assert.deepEqual([done.published.run, done.publishing], ['first', undefined]);
  }));

  test('add_box: a place no person would find again is not taken', () => withGraph(async (tool, now) => {
    const at = async (a) => { const { id } = JSON.parse((await tool('add_box', { type: 'note', ...a })).text); const p = now().doc.parts.find((q) => q.id === id); return [p.x, p.y]; };
    assert.deepEqual(await at({ x: -300, y: 400 }), [-300, 400]);
    const free = await at({});
    for (const a of [{ x: 1e12, y: 0 }, { x: 0, y: -1e9 }, { x: 'left', y: 3 }]) { const [x, y] = await at(a); assert.ok(y === free[1] && x < 1e4, JSON.stringify([a, x, y])); }
  }));

  test('a setting the box does not have is not kept, and the answer names those it has; list_box_types names them before', () => withGraph(async (tool, now) => {
    const { specMap } = await import('../../../renderer/chat/graph/parts/index.mjs');
    /** @type {any} */ (globalThis).window.LolComputer.debug.computer.session = () => ({ specs: specMap() });
    const added = JSON.parse((await tool('add_box', { type: 'collect', settings: { format: 'template', template: '{item}!' } })).text);
    assert.deepEqual([added.not_settings, added.settings_of_this_box], [['format'], ['mode', 'template', 'separator']]);
    assert.deepEqual(now().doc.parts.at(-1).settings, { template: '{item}!' });
    const set = JSON.parse((await tool('set_box', { id: added.id, settings: { mode: 'numbered', join: 1 } })).text);
    assert.deepEqual([set.settings, set.not_settings], [{ template: '{item}!', mode: 'numbered' }, ['join']]);
    assert.ok(!('not_settings' in JSON.parse((await tool('set_box', { id: added.id, settings: { mode: 'json' } })).text)), 'and nothing is said when nothing is wrong');
    const types = JSON.parse((await tool('list_box_types')).text); const of = (t) => types.find((x) => x.type === t).settings;
    assert.equal(of('collect'), 'mode, template, separator');
    assert.ok(!/url/.test(of('fetch')), 'what only a person sets is not offered');
    // Nor the two settings of its later jobs, which a version may not have: a picture of theirs, and a length they measure.
    assert.equal(of('watch'), 'job, mirror');
    const eye = JSON.parse((await tool('add_box', { type: 'watch', settings: { job: 'body', dataUrl: 'data:image/png;base64,AAAA', mm: 80 } })).text);
    assert.deepEqual([eye.left_for_a_person, now().doc.parts.at(-1).settings], [['dataUrl', 'mm'], { job: 'body' }]);
    for (const x of types) assert.equal(typeof x.settings, 'string', x.type);
  }));

  test('rename_graph: the open graph by default, another by its id, never an empty title or an unknown id', () => withGraph(async (tool, now) => {
    assert.deepEqual(JSON.parse((await tool('rename_graph', { title: '  Caption a photo ' })).text), { id: 'g1', title: 'Caption a photo' });
    assert.equal(now().doc.title, 'Caption a photo');
    await tool('rename_graph', { id: 'g2', title: 'Second' });
    assert.equal(now().other.title, 'Second');
    assert.equal((await tool('rename_graph', { title: '  ' })).isError, true);
    assert.equal((await tool('rename_graph', { id: 'nope', title: 'x' })).isError, true);
    assert.equal(now().doc.title, 'Caption a photo');
  }));

  test('a photo and a whole document stay in their boxes: a model reads that they are there, and writing that back changes nothing', () => withGraph(async (tool, now) => {
    const photo = `data:image/jpeg;base64,${'A'.repeat(480000)}`; const book = 'word '.repeat(40000);
    const long = JSON.parse((await tool('set_box', { id: 'a', settings: { dataUrl: photo, name: 'photo.jpg', pages: [{ text: book }], code: 'x'.repeat(9000) } })).text).settings;
    const read = await tool('read_graph'); const box = JSON.parse(read.text).boxes[0].settings;
    assert.ok(read.text.length < 60000, `${read.text.length} characters: one photo was 487,180 (359,000 tokens) before 2026-12-30`);
    assert.deepEqual(box, long, 'the same words from both');
    assert.equal(box.dataUrl, '(a picture, 352 KB: it stays in the box)'); assert.equal(box.name, 'photo.jpg');
    assert.match(box.pages[0].text, /… \(cut here: 200000 characters in all, the rest stays in the box\)$/); assert.equal(box.code.length, 9000, 'code is whole, to be worked on');
    await tool('set_box', { id: 'a', settings: { ...box, name: 'other.jpg' } });
    const kept = now().doc.parts[0].settings;
    assert.deepEqual([kept.dataUrl === photo, kept.pages[0].text === book, kept.name], [true, true, 'other.jpg']);
  }));

  test('a Watch box shows a model what its job uses: no size of a tag nor picture to follow where it looks for hands, and nothing is said of them when it writes the settings back', () => withGraph(async (tool, now) => {
    const box = now().doc.parts[1], both = { mirror: true, mm: 50, dataUrl: 'data:image/png;base64,AAAA' }; box.type = 'watch';
    const shown = async (/** @type {any} */ s) => { now().doc.parts[1].settings = s; return JSON.parse((await tool('read_graph')).text).boxes[1].settings; };
    const hands = await shown({ job: 'hands', ...both, dataUrl: '' });
    assert.deepEqual([hands, await shown({ job: 'tags', ...both }), await shown({ job: 'picture', ...both })],
      [{ job: 'hands', mirror: true }, { job: 'tags', mirror: true, mm: 50 }, { job: 'picture', mirror: true, dataUrl: '(a picture, 1 KB: it stays in the box)' }]);
    await shown({ job: 'hands', ...both });
    assert.deepEqual(JSON.parse((await tool('set_box', { id: 'b', settings: { ...hands, mirror: false } })).text), { id: 'b', settings: { job: 'hands', mirror: false } });
  }));

  test('a setting or a value that is a picture, a sound, a video or a file is told by its kind and size, however small; the words written back change nothing', () => withGraph(async (tool, now) => {
    const B = 'QUJD'.repeat(20), small = { a: `data:image/png;base64,${B}`, b: `data:audio/wav;base64,${B}`, c: `data:video/mp4;base64,${B}`, d: `data:application/pdf;base64,${B}`, e: `data:image/svg+xml,<svg>${B}</svg>` };
    const [, box] = now().doc.parts; box.settings = { ...small, list: [small], note: 'data: is a word' }; box.value = { kind: 'list', data: [{ kind: 'image', data: { dataUrl: small.a, name: 'x' } }] };
    now().doc.parts[2].value = { kind: 'text', data: small.b };
    const read = await tool('read_graph'), told = JSON.parse(read.text).boxes[1].settings;
    assert.ok(!read.text.includes('QUJD'), read.text.slice(0, 3000));
    const words = ['a picture', 'a sound', 'a video', 'a file', 'a picture'].map((x) => `(${x}, 1 KB: it stays in the box)`);
    assert.deepEqual([['a', 'b', 'c', 'd', 'e'].map((k) => told[k]), told.list[0].c, told.note], [words, words[2], 'data: is a word']);
    await tool('set_box', { id: 'b', settings: { ...told, note: 'new' } });
    const kept = now().doc.parts[1].settings;
    assert.deepEqual([kept.a, kept.c, kept.list[0].d, kept.note], [small.a, small.c, small.d, 'new']);
    // In the middle of a text a small one goes out as it is: a model copies a hundred characters.
    const page = `<p>One</p><img src="${small.a}">`; kept.note = page;
    assert.equal(JSON.parse((await tool('read_graph')).text).boxes[1].settings.note, page);
  }));

  test('a photo in the middle of a page stays in the box under a name of its own; the page that the model writes back, in that box or another, has its bytes again', () => withGraph(async (tool, now) => {
    const photo = `data:image/jpeg;base64,${'QUJD'.repeat(9000)}==`, sound = `data:audio/wav;base64,${'UklG'.repeat(3000)}`;
    const page = `<h1>One</h1><img src="${photo}" alt="a cat">\n<script>const s = '${sound}', again = "${photo}";</script>`;
    now().doc.parts[0].settings = { code: page }; now().doc.parts[2].value = { kind: 'text', data: page };
    const read = JSON.parse((await tool('read_graph')).text), seen = read.boxes[0].settings.code;
    assert.ok(JSON.stringify(read).length < 3000, `${JSON.stringify(read).length} characters`); assert.match(read.note, /Keep each one where it is/);
    assert.match(seen, /^<h1>One<\/h1><img src="data:image\/jpeg;base64,STAYS-IN-THE-BOX-[0-9a-f]{8}" alt="a cat">\n<script>const s = 'data:audio\/wav;base64,STAYS-IN-THE-BOX-[0-9a-f]{8}', again = "data:image/);
    assert.match(read.boxes[2].value, /STAYS-IN-THE-BOX-/, 'an answer too');

    const wrote = await tool('set_box', { id: 'a', settings: { code: seen.replace('One', 'Two') } });
    assert.equal(now().doc.parts[0].settings.code, page.replace('One', 'Two')); assert.ok(!wrote.text.includes('QUJDQUJD'), 'nor in what the tool answers');
    await tool('add_box', { type: 'note', settings: { text: seen } }); assert.equal(now().doc.parts.at(-1).settings.text, page, 'another box');
    const bare = seen.match(/STAYS-IN-THE-BOX-[0-9a-f]{8}/)[0]; await tool('set_box', { id: 'b', settings: { code: `<img src='${bare}'>` } });
    assert.equal(now().doc.parts[1].settings.code, `<img src='${photo}'>`, 'the name alone is enough');

    const boxes = now().doc.parts.length, before = now().doc.parts[0].settings.code, odd = seen.replace(bare, 'STAYS-IN-THE-BOX-00000000');
    for (const out of [await tool('set_box', { id: 'a', settings: { code: odd } }), await tool('add_box', { type: 'note', settings: { text: odd } })]) { assert.equal(out.isError, true); assert.match(out.text, /^Nothing was changed: no box of the open graph holds .*STAYS-IN-THE-BOX-00000000/); }
    assert.deepEqual([now().doc.parts.length, now().doc.parts[0].settings.code], [boxes, before], 'a name that no box knows never takes the place of a picture');
    now().doc.parts[0].settings = { code: 'x' }; now().doc.parts[1].settings = {}; now().doc.parts[2].value = null; now().doc.parts.at(-1).settings = {};
    assert.equal(JSON.parse((await tool('read_graph')).text).note, undefined, 'no word of it where there is none');
  }));

  test('run_graph answers before Open WebUI stops listening (300 s), and says the graph goes on', () => withGraph(async (tool) => {
    const w = /** @type {any} */ (globalThis).window; w.busy = true; w.__lolChatTestFlags = { publishedWaitMs: 40 };
    const late = setTimeout(() => { w.busy = false; }, 1500);
    const t0 = Date.now(); const out = JSON.parse((await tool('run_graph')).text); clearTimeout(late);
    assert.ok(Date.now() - t0 < 1200, `${Date.now() - t0} ms`);
    assert.match(out.still_running, /read_graph/);
    w.busy = false; const whole = JSON.parse((await tool('run_graph')).text);
    assert.deepEqual([whole.still_running, /1 box ran/.test(whole.ended)], [undefined, true], whole.ended);
  }));

  test('run_graph says why a run stopped: a box left "stale" has no error of its own', () => withGraph(async (tool) => {
    const w = /** @type {any} */ (globalThis).window; w.report = { ran: 1, errors: [], ms: 3, yielded: true, yieldedBy: { partId: 'b', message: 'The farm is full.', hidden: false } };
    assert.match(JSON.parse((await tool('run_graph')).text).ended, /The farm is full\./);
  }));

  test('while the outputs are armed, none of them changes anything', () => withGraph(async (tool, now) => {
    for (const [name, args] of /** @type {Array<[string, any]>} */ ([['remove_box', { id: 'b' }], ['remove_arrow', { id: 'w1' }], ['rename_graph', { title: 'x' }]])) {
      const out = await tool(name, args);
      assert.ok(out.isError && /outputs are armed/.test(out.text), name);
    }
    assert.deepEqual([now().doc.parts.length, now().doc.wires.length, now().doc.title], [3, 2, 'First']);
    assert.equal((await tool('read_graph')).isError, undefined, 'reading still works');
  }, { armed: true }));

  test('every tool main declares is one the page runs, and the other way round', () => {
    const src = read('src/main/mcp.ts');
    const declared = [...src.slice(src.indexOf('export const TOOLS')).matchAll(/\{ name: '([a-z_]+)'/g)].map((m) => m[1]).sort();
    const run = [...read('renderer/chat/computer/mcp-tools.mjs').matchAll(/^ {4}case '([a-z_]+)'/gm)].map((m) => m[1]).sort();
    assert.ok(declared.length >= 12);
    assert.deepEqual(run, declared);
  });
};
