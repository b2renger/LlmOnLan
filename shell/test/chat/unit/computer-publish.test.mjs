// A graph published as a tool (COMPUTER_BACKEND_PLAN step 2): the names, what may be published, and a call that runs a copy
// through the real runner and the real boxes, with a stand-in farm. The panel and the armed outputs are in the harness.
import assert from 'node:assert/strict';
import { answerText, blocked, byName, canComeOut, canGoIn, copyFor, doorName, forChat, namedTools, publishOf, resultOf, slug, suggest, toolOf, unique } from '../../../renderer/chat/graph/publish.mjs';
import { createDoc, setSettings } from '../../../renderer/chat/graph/model.mjs';
import { specMap } from '../../../renderer/chat/graph/parts/index.mjs';
import { restoreProgram } from '../../../renderer/chat/graph/undo.mjs';
import { fromJson, toJson } from '../../../renderer/chat/graph/serialize.mjs';
import { createDocStore } from '../../../renderer/chat/computer/docstore.mjs';
import { runCopy } from '../../../renderer/chat/computer/run-copy.mjs';

const specs = specMap();
const part = (id, type, settings = {}, more = {}) => ({ id, type, x: 0, y: 0, w: 200, h: 100, settings, state: 'done', value: { kind: 'text', data: `old ${id}` }, error: null, stats: null, ...more });
const wire = (id, from, to, port = 'in', label = '') => ({ id, from, to, port, label, back: false });
/** idea → ask → a page; a second text (the tone) also feeds the ask; a note to self nothing reads. */
const graph = (publish, more = {}) => ({
  ...createDoc({ id: 'g1', now: () => 5 }), title: 'Légende ma photo',
  parts: [part('idea', 'note', { text: 'a boat' }), part('tone', 'note', { text: 'kind' }), part('ask', 'ask', { instruction: 'Write.' }), part('page', 'preview', { mode: 'markdown' }), part('memo', 'note', { text: 'to do' })],
  wires: [wire('w1', 'idea', 'ask', 'in', 'idea'), wire('w2', 'tone', 'ask', 'in', 'tone'), wire('w3', 'ask', 'page', 'content')],
  settings: publish ? { publish } : {}, ...more,
});
const PUB = { on: true, name: 'Légende', what: 'Writes a caption.', inputs: [{ part: 'idea', name: 'Idée' }], outputs: [{ part: 'page', name: 'caption' }] };

export default (test) => {
  test('a name a program can use, and never twice the same', () => {
    assert.equal(slug('Légende ma photo !'), 'legende_ma_photo');
    assert.equal(slug('写真'), '');
    assert.equal(slug('x'.repeat(80)).length, 40);
    assert.deepEqual(unique(['Photo', 'photo', '', ''], 'text'), ['photo', 'photo_2', 'text', 'text_2']);
    assert.deepEqual(unique(['a', 'a 2', 'a'], 'text'), ['a', 'a_2', 'a_3']);
  });

  test('what can go in and come out: a text nothing feeds, the ends first, never a note nobody reads', () => {
    const g = graph(null);
    assert.deepEqual(canGoIn(g).map((p) => p.id), ['idea', 'tone']);
    assert.deepEqual(canComeOut(g, specs).map((p) => p.id), ['page', 'ask']);
    const s = suggest(g, specs);
    assert.deepEqual([s.on, s.name, s.inputs, s.outputs], [false, 'Légende ma photo', [{ part: 'idea', name: 'idea' }, { part: 'tone', name: 'tone' }], [{ part: 'page', name: 'answer' }]]);
  });

  test('the names proposed are the arrows\' own, on both sides: a page written beside the graph reads them', () => {
    const g = graph(null);
    g.wires[2].label = 'Idées';
    assert.deepEqual(suggest(g, specs).outputs, [{ part: 'page', name: 'idees' }], 'what a view shows has the name of the arrow into it');
    assert.equal(doorName(g, g.parts[2], 'outputs'), 'Idées', 'an Instruction ticked as well: the arrow that leaves it');
    assert.equal(doorName(g, g.parts[0], 'inputs'), 'idea', 'ticked again, a way in keeps its arrow\'s name');
    g.wires.pop();
    assert.equal(doorName(g, g.parts[2], 'outputs'), 'answer', 'an arrow into an Instruction names what the model is given, not its answer');
  });

  test('the tool a chat sees: its name, its sentence, one text for each door', () => {
    const t = toolOf(graph(PUB), specs);
    assert.deepEqual(t.inputSchema, { type: 'object', properties: { idee: { type: 'string', description: 'Idée' } }, required: ['idee'] });
    assert.match(t.description, /^Writes a caption\. .*Gives: caption/);
    const [a, b] = namedTools([{ ...t, id: 'late', at: 9 }, { ...t, id: 'first', at: 1 }]);
    assert.deepEqual([a.id, a.name, b.id, b.name], ['first', 'graph_legende', 'late', 'graph_legende_2'], 'the older graph keeps the plain name');
    assert.equal(toolOf(graph({ ...PUB, on: false }), specs), null);
    assert.equal(toolOf(graph(null), specs), null);
  });

  test('what can not be published: a box that waits for a person, a file nobody has run, nothing that comes out', () => {
    for (const type of ['button', 'confirm', 'dialog', 'converse', 'watch', 'receive', 'trigger']) {
      const g = graph(PUB);
      g.parts.push(part('w', type));
      assert.deepEqual(blocked(g, specs), { why: 'waits', type });
      assert.equal(toolOf(g, specs), null, type);
    }
    const file = graph(PUB);
    file.settings = { ...file.settings, handed: true };
    file.parts.push(part('f', 'fetch', { url: 'https://example.org/' }));
    assert.equal(blocked(file, specs).why, 'handed');
    assert.equal(blocked(graph({ ...PUB, outputs: [{ part: 'gone', name: 'x' }] }), specs).why, 'no-output', 'its box was deleted');
  });

  test('a box that no longer serves leaves the doors: a text that something feeds now is no input', () => {
    const g = graph(PUB);
    g.wires.push(wire('w9', 'tone', 'idea'));
    assert.deepEqual(publishOf(g, specs).inputs, []);
  });

  test('the copy: the chat\'s text in its box, no old answer, and the person\'s graph as it was', () => {
    const g = graph(PUB);
    const before = JSON.stringify(g);
    const { doc, missing } = copyFor(g, specs, { idee: 'a cat' });
    assert.deepEqual(missing, []);
    assert.deepEqual(doc.parts.map((p) => [p.id, p.value, p.state]).slice(0, 2), [['run:idea', null, 'idle'], ['run:tone', null, 'idle']]);
    assert.deepEqual([doc.parts[0].settings.text, doc.parts[1].settings.text], ['a cat', 'kind']);
    assert.deepEqual([doc.wires[0].from, doc.wires[0].to, doc.wires[0].label], ['run:idea', 'run:ask', 'idea']);
    assert.equal(doc.settings.publish, undefined);
    assert.equal(JSON.stringify(g), before);
    assert.deepEqual(copyFor(g, specs, {}).missing, ['idee']);
    assert.deepEqual(copyFor(g, specs, { idee: '  ' }).missing, ['idee']);
  });

  test('what comes out: a page gives the text it was given to show, and an empty box is named', () => {
    const g = graph({ ...PUB, outputs: [{ part: 'page', name: 'caption' }, { part: 'ask', name: 'raw' }] });
    const { doc } = copyFor(g, specs, { idee: 'a cat' });
    const done = { ...doc, parts: doc.parts.map((p) => (p.id === 'run:ask' ? { ...p, state: 'done', value: { kind: 'text', data: 'A cat asleep.' } } : p.id === 'run:page' ? { ...p, state: 'done' } : p)) };
    assert.deepEqual(resultOf(g, done, specs), { values: { caption: 'A cat asleep.', raw: 'A cat asleep.' }, missing: [] });
    assert.deepEqual(resultOf(g, doc, specs), { values: {}, missing: ['caption', 'raw'] });
  });

  test('the only answer of several says its name: it is the way the graph took', () => {
    assert.equal(answerText({ refused: 'Dear Paul, no.' }, 2), '## refused\nDear Paul, no.');
    assert.equal(answerText({ caption: 'A cat.' }, 1), 'A cat.', 'a graph with one answer gives its text alone');
    assert.match(answerText({ a: '1', b: '2' }, 2), /^## a\n1\n\n## b\n2$/);
  });

  test('only a person publishes: a copy, a file and an undo change nothing of it', async () => {
    const g = graph(PUB);
    assert.equal(toJson(g, { specs }).settings.publish, undefined, 'a file does not carry it');
    let n = 0;
    const forged = fromJson({ ...toJson(g, { specs }), settings: { publish: PUB } }, { specs, newId: () => `n${n += 1}` });
    assert.equal(forged.doc.settings.publish, undefined, 'and a file that claims it is not believed');

    const rows = new Map([['g1', { ...g, threadId: null }]]);
    const store = createDocStore({ app: { repo: { getGraph: async (id) => rows.get(id), putGraph: async (d) => { rows.set(d.id, d); }, listGraphs: async () => [...rows.values()] }, newId: () => 'copy', now: () => 7 }, specs });
    const id = await store.duplicate('g1');
    assert.deepEqual([rows.get(id).settings.publish.on, rows.get(id).settings.publish.name], [false, 'Légende']);
    assert.equal(rows.get('g1').settings.publish.on, true, 'the first one stays published');

    const old = graph(null);
    assert.equal(restoreProgram(setSettings(g, 'idea', { text: 'later' }, { specs }), old).settings.publish.on, true, 'undoing an edit from before it was published');
  });

  test('no undo takes the name of an Agent box\'s folder away, or gives one back: the panel tells who can learn what is in it by that name, and main keeps the folder', () => {
    const agent = (/** @type {any} */ settings) => ({ ...graph(PUB), parts: [{ id: 'a', type: 'agent', x: 0, y: 0, w: 300, h: 300, state: 'done', settings }] }); const label = (/** @type {any} */ now, /** @type {any} */ then) => restoreProgram(now, then).parts[0];
    const given = agent({ task: 'What are the rules?', folder: 'Cours 2026' });
    assert.deepEqual(label(given, agent({ task: '', folder: '' })).settings, { task: '', folder: 'Cours 2026' }, 'the task is taken back, and not the folder');
    assert.deepEqual(label(agent({ task: 'x', folder: '' }), given).settings.folder, '', 'forgotten since: its name does not come back'); assert.equal(label(given, agent({ task: 'What are the rules?', folder: '' })).state, 'done', 'and it makes no answer old');
  });

  test('a picture (step 3): an Image box is a door, for a page only; a page gets pictures back, a chat is told there is one', () => {
    const g = graph({ ...PUB, inputs: [{ part: 'idea', name: 'Idée' }, { part: 'shot', name: 'Ma photo' }], outputs: [{ part: 'page', name: 'caption' }, { part: 'made', name: 'Affiche' }] });
    g.parts.push(part('shot', 'image', { dataUrl: '', name: '' }), part('logo', 'image', { dataUrl: 'data:image/png;base64,AA==', name: 'logo.png' }), part('made', 'image'));
    g.wires.push(wire('w4', 'shot', 'ask'), wire('w5', 'logo', 'ask'), wire('w6', 'ask', 'made', 'file'));
    assert.deepEqual(canGoIn(g).map((p) => p.id), ['idea', 'tone', 'shot', 'logo']);
    assert.deepEqual(suggest({ ...g, settings: {} }, specs).inputs.map((d) => [d.part, d.name]), [['idea', 'idea'], ['tone', 'tone'], ['shot', 'picture']], 'a picture the box holds stays its own');
    const [tool] = namedTools([toolOf(g, specs)]);
    assert.deepEqual([tool.inputs, tool.outputs, tool.what], [[{ name: 'idee', kind: 'text' }, { name: 'ma_photo', kind: 'picture' }], [{ name: 'caption', kind: 'text' }, { name: 'affiche', kind: 'picture' }], 'Writes a caption.']);
    assert.equal(forChat(tool), false);
    assert.equal(forChat(namedTools([toolOf(graph(PUB), specs)])[0]), true);

    const pic = { dataUrl: 'data:image/jpeg;base64,/9j/', name: 'ma_photo', w: 8, h: 4 };
    assert.deepEqual(copyFor(g, specs, { idee: 'x', ma_photo: 'data:image/jpeg;base64,/9j/' }).missing, ['ma_photo'], 'a bare address or text is no picture: the intake made it one, or it is refused');
    const { doc, missing } = copyFor(g, specs, { idee: 'x', ma_photo: pic });
    assert.deepEqual([missing, doc.parts.find((p) => p.id === 'run:shot').settings, doc.parts.find((p) => p.id === 'run:logo').settings.name], [[], pic, 'logo.png']);
    const done = { ...doc, parts: doc.parts.map((p) => (p.id === 'run:ask' ? { ...p, state: 'done', value: { kind: 'text', data: 'A cat.' } } : p.id === 'run:made' ? { ...p, state: 'done', value: { kind: 'image', data: { dataUrl: 'data:image/png;base64,BB==', name: 'a' } } } : { ...p, state: 'done' })) };
    assert.deepEqual(resultOf(g, done, specs, true).values, { caption: 'A cat.', affiche: 'data:image/png;base64,BB==' });
    assert.match(resultOf(g, done, specs).values.affiche, /^\(a picture/);

    // The same picture given as text, or inside an object: a page has its bytes, a chat read 24,000 characters of them.
    const url = `data:image/png;base64,${'QUJD'.repeat(9000)}`, says = (/** @type {any} */ value) => ({ ...done, parts: done.parts.map((p) => (p.id === 'run:ask' ? { ...p, value } : p)) });
    for (const [value, chat] of [[{ kind: 'text', data: `Here: ${url} (a cat)` }, 'Here: (a picture, 26 KB: it can be seen in LOL Computer only) (a cat)'], [{ kind: 'json', data: { made: url } }, '{\n  "made": "(a picture, 26 KB: it can be seen in LOL Computer only)"\n}']]) {
      assert.equal(resultOf(g, says(value), specs).values.caption, chat); assert.ok(resultOf(g, says(value), specs, true).values.caption.includes(url));
    }

    // A Preview that draws: its picture for a page, the code it was given for a chat.
    const svg = { ...g, parts: g.parts.map((p) => (p.id === 'page' ? { ...p, settings: { mode: 'svg' } } : p)) };
    assert.equal(toolOf(svg, specs).outputs[0].kind, 'picture');
    const drew = { ...done, parts: done.parts.map((p) => (p.id === 'run:page' ? { ...p, value: { kind: 'image', data: { dataUrl: 'data:image/png;base64,CC==', w: 4, h: 4 } } } : p)) };
    assert.equal(resultOf(svg, drew, specs, true).values.caption, 'data:image/png;base64,CC==');
    assert.equal(resultOf(svg, drew, specs).values.caption, 'A cat.');
  });

  test('two ways, yes and no, both an answer: the one taken comes out, the other is not there, and it is no error', async () => {
    // word → a Condition that lets yes through → its answer, and one that lets no through → its own
    const g = { ...graph({ on: true, name: 'Two ways', what: '', inputs: [{ part: 'idea', name: 'word' }], outputs: [{ part: 'good', name: 'good' }, { part: 'bad', name: 'bad' }] }),
      parts: [part('idea', 'note', { text: 'yes' }), part('isyes', 'condition', { branch: 'yes' }), part('isno', 'condition', { branch: 'no' }), part('good', 'note', {}), part('bad', 'note', {})],
      wires: [wire('w1', 'idea', 'isyes'), wire('w2', 'idea', 'isno'), wire('w3', 'isyes', 'good'), wire('w4', 'isno', 'bad')] };
    const ask = (word) => runCopy(g, { word }, { app: { now: () => 5 }, sandbox: () => null, sandboxNow: () => null, specs, until: Date.now() + 60000, pictures: true });
    assert.deepEqual(await ask('yes'), { text: '## good\nyes', values: { good: 'yes' } }, 'a chat reads the text: it says which way was taken');
    assert.deepEqual(await ask('no'), { text: '## bad\nno', values: { bad: 'no' } });
    const none = await ask('maybe');
    assert.equal(none.isError, true, 'neither way: nothing came out, and it says so');
    assert.match(none.text, /gave nothing for: good, bad/);
  });

  test('the name a page writes: as the panel shows it, as a chat sees it, or the graph\'s own title', () => {
    const list = namedTools([toolOf(graph(PUB), specs), { ...toolOf(graph(PUB), specs), id: 'g2', at: 9 }]);
    for (const n of ['legende', 'graph_legende', 'Légende', ' LÉGENDE ']) assert.equal(byName(list, n).id, 'g1', n);
    assert.equal(byName(list, 'legende_2').id, 'g2');
    for (const n of ['', null, 'other', 'graph_']) assert.equal(byName(list, n), null, String(n));
  });
};
