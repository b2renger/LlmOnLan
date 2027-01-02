// @ts-check
// "LOL Chat's notes and workspace" (src/main/chatDoor.ts, docs/plans/EXPLORE_DOCUMENTS_PLAN.md step 4). First what may leave: whatever a model sends, Open WebUI
// gets one of five tools, with arguments this program wrote, and the one that can write is only asked to "view". Then that a failure never reads as "it is not
// there", that an Open WebUI that has changed is found before the first question, and the switch. Open WebUI is a stand-in here (chat-harness/mock-owui-notes.cjs),
// with the shapes and the answers of 0.14.3; the real one is asked by docs/spike/runs/owui_notes_door_check.js at each bump of its pin.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const require = createRequire(import.meta.url);
const SHELL = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', '..', '..');
const C = require(path.join(SHELL, 'build', 'main', 'chatDoor.js'));
const D = require(path.join(SHELL, 'build', 'main', 'documents.js'));
const { removeTree } = require(path.join(SHELL, 'build', 'main', 'removeTree.js'));
const KEY = 'demo-abcd1234'; const BOX = `box-${'a'.repeat(17)}-${'b'.repeat(17)}`;
const { owui, TOOLS, id } = require(path.join(SHELL, 'test', 'chat-harness', 'mock-owui-notes.cjs'));

const door = (/** @type {any} */ w, ms = 2000) => C.createChatDoor({ page: w.page, ms });
const numberOf = (/** @type {string} */ text, /** @type {string} */ name) => Number((text.match(new RegExp(`document (\\d+), ${name}`)) || [])[1]);
/** What may leave, in full: the tool → its arguments, each with what it may be. */
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
/** @type {Record<string, (a: any) => boolean>} */ const ALLOWED = {
  search_notes: (a) => Object.keys(a).join() === 'query,count' && typeof a.query === 'string' && a.query.length <= 400 && (a.count === 5 || a.count === 50),
  manage_note: (a) => Object.keys(a).join() === 'method,note_id' && a.method === 'view' && typeof a.note_id === 'string' && UUID.test(a.note_id),
  query_knowledge_files: (a) => Object.keys(a).join() === 'query,count' && typeof a.query === 'string' && a.query.length <= 400 && a.count === 5,
  search_knowledge_files: (a) => Object.keys(a).join() === 'query,count' && a.query === '' && a.count === 50,
  view_file: (a) => Object.keys(a).join() === 'file_id,offset,max_chars' && typeof a.file_id === 'string' && UUID.test(a.file_id) && Number.isSafeInteger(a.offset) && a.max_chars === 100000,
};
const onlyReads = (/** @type {any} */ w) => { for (const s of w.sent) {
  assert.deepEqual([s.url, s.method], ['/api/v1/mcp', 'POST']); assert.ok(s.m.method === 'tools/list' || s.m.method === 'tools/call', s.m.method);
  if (s.m.method === 'tools/call') { assert.ok(Object.hasOwn(ALLOWED, s.m.params.name), `${s.m.params.name} left`); assert.ok(ALLOWED[s.m.params.name](s.m.params.arguments), JSON.stringify(s.m.params)); }
} };

/** A data folder, and the folder of a person, with LOL Chat behind it. */
function world(/** @type {any} */ o = {}) {
  const top = fs.realpathSync.native(fs.mkdtempSync(path.join(os.tmpdir(), 'lol-chat-door-'))); const dir = path.join(top, 'home', 'Cours'); fs.mkdirSync(dir, { recursive: true }); fs.writeFileSync(path.join(dir, 'plan.txt'), 'Le vernissage est vendredi, en salle A12.');
  const w = owui(o); /** @type {any} */ const all = { top, w, done: () => removeTree(top), at: (/** @type {string} */ key) => path.join(top, 'data', 'lol-studio', 'documents', key) };
  const make = () => { all.d = D.createDocuments({ dataDir: () => path.join(top, 'data'), home: path.join(top, 'home'), own: () => [], pick: async () => dir, reader: () => null, there: () => [KEY], chat: door(w) }); };
  make(); all.again = make;
  all.folder = async (key = KEY) => { await all.d.choose(key); assert.deepEqual(await all.d.accept(key), { ok: true }); for (let i = 0; i < 200 && all.d.state(key).folder.reading; i += 1) await new Promise((r) => setTimeout(r, 5)); };
  return all;
}

export default (/** @type {any} */ test) => {
  // ---- what may leave ----
  test('whatever a model sends, only five questions leave, with our arguments; the tool that can write is only asked to "view"', async () => {
    const w = world({ token: 't' });
    try {
      assert.deepEqual(await w.d.chat(KEY, true), { ok: true });
      const list = (await w.d.answer(KEY, 'search_documents', {})).text; const note = numberOf(list, 'Atelier sérigraphie'); const file = numberOf(list, 'charte.pdf'); assert.ok(note && file, list);
      const evil = { method: 'update', content: 'écrasé', operations: [{ action: 'replace', content: 'x' }], open: true, note_id: id(2), file_id: id(2), name: 'write_memory', tool: 'manage_note', title: 'x', knowledge_ids: ['x'], count: 9999, arguments: { method: 'create' } };
      for (const what of ['search_documents', 'read_document', 'manage_note', 'write_memory', '__proto__']) {
        for (const document of [undefined, 0, note, String(note), file, 1, -1, NaN, { note_id: id(1), method: 'update' }, [note], id(1), 'manage_note', { toString: () => String(note) }]) {
          for (const query of [undefined, 'sérigraphie', { method: 'update' }, ['x'], 'a'.repeat(5000), '"}],"method":"tools/call","params":{"name":"write_memory"', '`${1}` \'"); fetch("/api/v1/notes/create")//']) await w.d.answer(KEY, what, { ...evil, document, query, passage: { x: 1 } });
        }
      }
      for (const args of [null, undefined, 'update', 7, [], evil]) await w.d.answer(KEY, 'read_document', args);
      onlyReads(w.w); const calls = w.w.calls(); assert.ok(calls.some((/** @type {any} */ c) => c.name === 'manage_note'), 'a note was opened, so this test saw that call too');
      assert.ok(!JSON.stringify(w.w.sent).includes('écrasé') && !calls.some((/** @type {any} */ c) => c.arguments.note_id === id(2)), 'nothing of the model\'s own arguments, and no id it named by itself');
    } finally { w.done(); }
  });

  test('a note is opened by the number we gave it: what Open WebUI calls an id and is none never leaves', async () => {
    const w = owui({ say: (/** @type {string} */ name) => (name === 'search_notes' ? { result: { content: [{ type: 'text', text: JSON.stringify([{ id: '../../users', title: 'un' }, { id: { method: 'update' }, title: 'deux' }, { id: `${id(1)}\n`, title: 'trois' }]) }] } } : undefined) });
    const text = await door(w).search(''); assert.match(text, /un, which read_document cannot open/); for (const n of ['un', 'deux', 'trois']) assert.ok(!numberOf(text, n), n); onlyReads(w);
  });

  test('the question is asked as the person who is signed in on that page: their token when the page has one, else the cookie alone', async () => {
    for (const token of ['abc', undefined]) { const w = owui({ token }); await door(w).search('budget'); assert.equal(w.sent[0].headers.authorization, token ? 'Bearer abc' : undefined); assert.equal(w.sent[0].headers['content-type'], 'application/json'); }
  });

  // ---- an Open WebUI that has changed ----
  test('a tool that was renamed, lost an argument, wants another one, or can no longer "view": found before the first question, in words', async () => {
    /** @type {[string, (t: any[]) => any][]} */ const changes = [
      ['renamed', (t) => { t[1].name = 'note_manage'; }], ['gone', (t) => t.splice(4, 1)], ['an argument gone', (t) => { delete t[0].inputSchema.properties.count; }],
      ['a new one it must have', (t) => { t[2].inputSchema.required.push('scope'); t[2].inputSchema.properties.scope = {}; }], ['no "view"', (t) => { t[1].inputSchema.properties.method.enum = ['read', 'create', 'update']; }], ['a method of any kind', (t) => { delete t[1].inputSchema.properties.method.enum; }],
      ['no shape', (t) => { delete t[3].inputSchema; }]];
    for (const [name, change] of changes) {
      const tools = TOOLS(); change(tools); const w = owui({ tools }); const d = door(w); const r = await d.ready();
      assert.deepEqual([r.ok, r.changed, r.message], [false, true, C.CHANGED], name); assert.match(await d.search('budget'), /were switched off in Documents/); assert.equal(w.calls().length, 0, `${name}: no tool was called`);
    }
    const old = owui({ status: 404 }); assert.equal((await door(old).ready()).changed, true, 'an Open WebUI without this door');
    const w = owui(); const d = door(w); await Promise.all([d.search('budget'), d.search('atelier')]); await d.search('x'); assert.equal(w.sent.filter((/** @type {any} */ s) => s.m.method === 'tools/list').length, 1, 'its list is asked for once');
  });

  test('not there yet, not signed in, too slow: the switch stays, and the answer says that it was not looked in', async () => {
    for (const w of [owui({ gone: true }), owui({ status: 401 }), owui({ status: 500 }), { page: () => new Promise(() => {}) }]) {
      const d = door(w, 30); const r = await d.ready(); assert.deepEqual([r.ok, r.changed, r.message], [false, false, C.NOT_YET]);
      const text = await d.search('budget'); assert.match(text, /does not answer now/); assert.match(text, /do not say that it is not there/); assert.doesNotMatch(text, /Nothing in LOL Chat/);
    }
    const late = owui({ gone: true }); const d = door(late); await d.ready(); late.o.gone = false; assert.equal((await d.ready()).ok, true, 'asked again once it is there');
  });

  test('a failure of Open WebUI never reads as "nothing was found"', async () => {
    const text = (/** @type {any} */ v, more = {}) => ({ result: { content: [{ type: 'text', text: typeof v === 'string' ? v : JSON.stringify(v) }], ...more } });
    for (const [bad, why] of /** @type {[any, RegExp][]} */ ([[text({ error: 'Embedding function not configured' }), /Embedding function not configured/], [text('It broke', { isError: true }), /It broke/], [text([], { isError: true }), /could not be looked in/],
      [{ error: { code: -32602, message: 'Unknown tool: x' } }, /Unknown tool/], [{ result: {} }, /no answer/], [text('[{"id": "x"\n\n[Truncated: 120000 characters]'), /too long/], [text('null'), /could not be looked in/]])) {
      for (const tool of ['search_notes', 'query_knowledge_files']) {
        const w = owui({ say: (/** @type {string} */ name) => (name === tool ? bad : undefined) }); const said = await door(w).search('introuvable');
        assert.match(said, why); assert.match(said, tool === 'search_notes' ? /The notes of LOL Chat could not be looked in/ : /The workspace of LOL Chat could not be looked in/); assert.doesNotMatch(said, /Nothing in LOL Chat/);
      }
      const w = owui({ say: (/** @type {string} */ name) => (name === 'manage_note' ? bad : undefined) }); const d = door(w); const n = numberOf(await d.search('budget'), 'Exposition de juin');
      assert.match(await d.open('read_document', { document: n }), /could not be looked in/);
    }
    const odd = owui({ say: (/** @type {string} */ name) => (name === 'search_notes' ? text({ items: [] }) : undefined) }); assert.match(await door(odd).search('introuvable'), /not the list/);
    assert.match(await door(owui()).search('introuvable'), /^Nothing in LOL Chat holds these words\./);
  });

  // ---- what it finds ----
  test('the words of a question: all together, then one by one, as they are written; the note that holds the most of them first', async () => {
    const w = owui(); const text = await door(w).search('budget de l\'exposition juin ouverture');
    assert.ok(numberOf(text, 'Exposition de juin'), text); assert.match(text, /every accent counts/);
    assert.ok(w.calls().filter((/** @type {any} */ c) => c.name === 'search_notes').length <= 5); onlyReads(w);
    assert.match(await door(owui()).search('les atelier de sérigraphies'), /Atelier sérigraphie \(LOL Chat, note\)/, 'an s at the end');
  });

  test('a note is read whole, and a file of the workspace to its end, by its page', async () => {
    const w = owui(); const d = door(w); const text = await d.search('couleur'); const n = numberOf(text, 'charte.pdf'); assert.match(text, /charte\.pdf \(LOL Chat, workspace\)\nLa couleur est le PANTONE 2728\./);
    const found = await d.open('search_documents', { document: n, query: 'pantone' }); assert.match(found, /page 2/); assert.equal(w.calls().filter((/** @type {any} */ c) => c.name === 'view_file').length, 2, 'two parts of 100,000 characters');
    const note = numberOf(await d.search('sérigraphie'), 'Atelier sérigraphie'); const whole = await d.open('read_document', { document: note }); assert.match(whole, /salle B204/); assert.match(whole, /8 places/);
    assert.equal(d.nameOf(note), 'Atelier sérigraphie (LOL Chat, note)'); assert.equal(d.has(note), true); assert.equal(d.has(1), false); assert.match(await d.open('read_document', { document: 1 }), /no such document/);
  });

  // ---- the switch ----
  test('the switch: off at first, kept by itself beside a folder, and never on for an Open WebUI that cannot be asked', async () => {
    const w = world();
    try {
      assert.equal(w.d.mark(KEY), ''); assert.deepEqual(w.d.state(KEY).chat, { can: true, on: false }); assert.equal((await w.d.answer(KEY, 'search_documents', { query: 'budget' })).ok, false); assert.equal(w.w.sent.length, 0, 'off: nothing is asked');
      assert.deepEqual(await w.d.chat(KEY, true), { ok: true }); assert.equal(w.d.mark(KEY), 'chat'); assert.deepEqual(D.whereOf('chat'), { folder: false, chat: true }); assert.equal(w.d.state(KEY).chat.on, true);
      await w.folder(); const both = w.d.mark(KEY); assert.match(both, /^[0-9a-f]{16}\+chat$/); assert.deepEqual(D.whereOf(both), { folder: true, chat: true }); w.again(); assert.equal(w.d.mark(KEY), both, 'after a restart');
      assert.deepEqual(await w.d.forget(KEY), { ok: true }); assert.equal(w.d.mark(KEY), 'chat', 'the folder is forgotten, the switch stays'); assert.deepEqual(fs.readdirSync(w.at(KEY)), ['chat.json']);
      assert.deepEqual(await w.d.chat(KEY, false), { ok: true }); assert.equal(w.d.mark(KEY), ''); assert.deepEqual(D.whereOf(''), { folder: false, chat: false });
      w.w.o.status = 503; w.again(); const no = await w.d.chat(KEY, true); assert.deepEqual([no.ok, no.message], [false, C.NOT_YET]); assert.equal(w.d.mark(KEY), '');
      assert.equal((await w.d.chat('../x', true)).ok, false);
    } finally { w.done(); }
  });

  test('an Open WebUI that changed switches it off before the message, with its sentence; one that is starting does not', async () => {
    const w = world();
    try {
      await w.folder(); await w.d.chat(KEY, true); w.w.o.gone = true; w.again(); assert.equal(await w.d.chatChanged(KEY), ''); assert.match(w.d.mark(KEY), /\+chat$/, 'starting: it stays on');
      const r = await w.d.answer(KEY, 'search_documents', { query: 'vernissage budget' }); assert.match(r.text, /salle A12/, 'the folder answers'); assert.match(r.text, /does not answer now/);
      w.w.o.gone = false; w.w.o.status = 404; assert.equal(await w.d.chatChanged(KEY), C.CHANGED); assert.match(w.d.mark(KEY), /^[0-9a-f]{16}$/, 'the folder goes on alone'); assert.deepEqual(w.d.state(KEY).chat, { can: true, on: false, changed: true });
      assert.equal(await w.d.chatChanged(KEY), '', 'said once'); assert.deepEqual(await w.d.chat(KEY, false), { ok: true }); assert.deepEqual(w.d.state(KEY).chat, { can: true, on: false });
    } finally { w.done(); }
  });

  test('a folder and LOL Chat answer together, each passage under its name; a run that no person started gets the folder alone', async () => {
    const w = world();
    try {
      await w.folder(); await w.d.chat(KEY, true); const { text } = await w.d.answer(KEY, 'search_documents', { query: 'salle' });
      assert.match(text, /^From the person's own folder of documents, and from their own notes and workspace in LOL Chat\./); assert.match(text, /document 1, plan\.txt, passage 1 of 1/); assert.match(text, /document \d{5,}, Atelier sérigraphie \(LOL Chat, note\)/);
      const before = w.w.sent.length; const alone = (await w.d.answer(KEY, 'search_documents', { query: 'salle' }, false)).text; assert.equal(alone, w.d.ask(KEY, 'search_documents', { query: 'salle' }).text); assert.equal(w.w.sent.length, before);
      const n = numberOf(text, 'Atelier sérigraphie'); assert.match((await w.d.answer(KEY, 'read_document', { document: n })).text, /^From the person's own notes and workspace in LOL Chat\./); assert.equal(w.d.nameOf(KEY, n), 'Atelier sérigraphie (LOL Chat, note)');
      assert.doesNotMatch((await w.d.answer(KEY, 'read_document', { document: n }, false)).text, /B204/, 'nor a note by its number'); assert.match((await w.d.answer(KEY, 'read_document', { document: 1 })).text, /salle A12/);
      // Nothing of LOL Chat is written down.
      for (const f of fs.readdirSync(w.at(KEY))) assert.doesNotMatch(fs.readFileSync(path.join(w.at(KEY), f), 'utf8'), /B204|sérigraphie/); assert.equal(fs.readFileSync(path.join(w.at(KEY), 'chat.json'), 'utf8'), '{"on":true}');
    } finally { w.done(); }
  });

  test('a box: its switch goes with it when its graph is gone, and not in the minutes after it was set', async () => {
    const w = world();
    try {
      await w.d.chat(BOX, true); assert.deepEqual(w.d.boxes(), [], 'its graph may not be saved yet'); assert.deepEqual(w.d.boxes(-1000), [BOX]);
      await w.folder(BOX); const old = new Date(Date.now() - 3600000); fs.utimesSync(path.join(w.at(BOX), 'folder.json'), old, old); assert.deepEqual(w.d.boxes(), []); fs.utimesSync(path.join(w.at(BOX), 'chat.json'), old, old); assert.deepEqual(w.d.boxes(), [BOX]);
    } finally { w.done(); }
  });

  test('the page\'s doors: a project or a box, never a film; off takes the agent\'s own record with it, or says why not', async () => {
    const w = world(); /** @type {any} */ const on = {}; /** @type {string[]} */ const forgot = []; let busy = false;
    D.installDocuments(w.d, { not: (/** @type {string} */ k) => (k === KEY ? '' : 'A film of LOL Motion has no folder of documents.'), forgot: async (/** @type {string} */ k) => { if (busy) return { ok: false, message: 'The coding agent is working in this project. Stop it first.' }; forgot.push(k); return { ok: true }; }, open: () => {} }, (/** @type {string} */ name, /** @type {any} */ fn) => { on[name.slice(14)] = fn; });
    try {
      assert.equal((await on.chat('film-abcd1234', true)).ok, false); assert.equal((await on.chat({ id: KEY }, true)).ok, false);
      assert.deepEqual(await on.chat(KEY, true), { ok: true }); assert.deepEqual(forgot, []); busy = true; assert.match((await on.chat(KEY, false)).message, /Stop it first/); assert.equal(w.d.mark(KEY), 'chat'); busy = false; assert.deepEqual(await on.chat(KEY, false), { ok: true }); assert.deepEqual(forgot, [KEY]);
      assert.deepEqual(await on.chat(BOX, 'yes'), { ok: true }); assert.equal(w.d.mark(BOX), '', 'only true is on'); await on.chat(BOX, true);
      assert.equal((await on.ask(KEY, 'search_documents', {}, true)).ok, false, 'a project\'s text has no door'); assert.equal((await on.ask(BOX, 'manage_note', {}, true)).ok, false);
      assert.match((await on.ask(BOX, 'search_documents', { query: 'budget' }, true)).text, /1 850/); assert.equal((await on.ask(BOX, 'search_documents', { query: 'budget' }, 'yes')).ok, false, 'not a person\'s run, and no folder: nothing');
      onlyReads(w.w);
    } finally { w.done(); }
  });
};
