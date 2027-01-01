// @ts-check
// "Apps on this computer" (src/main/appsDoor.ts, APPS_DOOR_PLAN), against the COMPILED main modules, through the real
// listener, with a stand-in app on stdio. What must hold: a chat's files and documents are its own; no path of this
// computer and no app that is off (with "let the chat suggest" off) reaches the model; a path outside the folder is
// refused before the app sees it; the file window's pick lands in the folder and nothing is written over; a link opens
// only the file it was signed for.
import assert from 'node:assert/strict';
import path from 'node:path';
import fs from 'node:fs';
import os from 'node:os';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const require = createRequire(import.meta.url);
const BUILD = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', '..', '..', 'build', 'main');
const PNG = Buffer.from([137, 80, 78, 71, 1, 2, 3]).toString('base64');

// An app with one document a process, as PhotoCraft's server: it writes over files, and says where it works.
const APP = String.raw`
const fs = require('fs'); const path = require('path'); const folder = process.argv[2]; let doc = 'nothing'; let buf = '';
const tool = (name, description) => ({ name, description, inputSchema: { type: 'object', properties: {} } });
const TOOLS = [tool('doc_set', 'Sets the document and nothing else. Then more words.'), tool('doc_get', 'Reads the document.'), { ...tool('save', 'Saves a file.'), inputSchema: { type: 'object', properties: { path: { type: 'string' }, text: { type: 'string' } } } }, tool('where', 'Says where.'), tool('agent_folders', 'The folders.'), tool('command_run', 'Runs a command.'), tool('look', 'A picture.'), tool('crash', 'Stops.'), tool('slow', 'Waits.'), tool('standin_info', 'Says its name.')];
if (path.basename(folder).startsWith('lol-app-test-')) fs.writeFileSync(path.join(folder, 'state.json'), '{}');
const text = (t, isError) => ({ content: [{ type: 'text', text: t }], isError: !!isError });
const run = { standin_info: () => text('I am Stand In'), doc_set: (a) => { doc = a.text; return text('set'); }, doc_get: () => text(doc),
  save: (a) => { if (a.file) return text('unknown argument file for save', true); fs.writeFileSync(path.resolve(folder, a.path), a.text || 'x'); return text(JSON.stringify({ path: a.path })); },
  where: () => text(JSON.stringify({ json: folder }) + ' ' + folder + ' ' + folder.replace(/\\/g, '/') + '/cover.png ' + '\\\\?\\' + folder + path.sep + 'a.png ' + path.join(require('os').homedir(), 'Fonts')),
  command_run: (a) => text('{"error":"unknown command ' + String.fromCharCode(96) + a.id + String.fromCharCode(96) + '"}', true),
  look: () => ({ content: [{ type: 'text', text: 'seen' }, { type: 'image', data: '${PNG}', mimeType: 'image/png' }] }) };
const send = (id, result) => process.stdout.write(JSON.stringify({ jsonrpc: '2.0', id, result }) + '\n');
process.stdout.write('a log line\n');
process.stdin.on('end', () => process.exit(0));
process.stdin.on('data', (d) => { buf += d; let i; while ((i = buf.indexOf('\n')) >= 0) { const m = JSON.parse(buf.slice(0, i)); buf = buf.slice(i + 1); if (m.id == null) continue;
  if (m.method === 'initialize') send(m.id, { protocolVersion: '2025-06-18', capabilities: {}, serverInfo: { name: 'standin', version: '1.2' }, instructions: 'Edits pictures. Paths are relative; agent_folders tells where. Works in ' + folder });
  else if (m.method === 'tools/list') send(m.id, { tools: TOOLS });
  else if (m.params.name === 'crash') process.exit(3);
  else if (m.params.arguments && m.params.arguments.refuse) process.stdout.write(JSON.stringify({ jsonrpc: '2.0', id: m.id, error: { code: -32602, message: m.params.arguments.refuse === 1 ? 'unknown argument "refuse" for ' + m.params.name + ' in ' + folder : m.params.arguments.refuse } }) + '\n');
  else if (m.params.name === 'slow') setTimeout(() => send(m.id, text(doc)), 150);
  else { try { send(m.id, run[m.params.name](m.params.arguments)); } catch (e) { send(m.id, text(e.message, true)); } } } });
`;

export default async (/** @type {any} */ test) => {
  const M = require(path.join(BUILD, 'mcp.js'));
  const D = require(path.join(BUILD, 'appsDoor.js'));
  const { makeFileWindow } = require(path.join(BUILD, 'fileWindow.js'));

  async function door(/** @type {any} */ over = {}) {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'lol-apps-')); const script = path.join(dir, 'app.cjs'); fs.writeFileSync(script, APP);
    const st = { on: new Set(['standin', 'other']), suggest: true, installed: new Set(['standin', 'off', 'gone']), picks: /** @type {any[]} */ ([]), titles: /** @type {string[]} */ ([]), opens: /** @type {any[]} */ ([]), pickMs: 60, ...over };
    st.installed.delete('gone');
    const rows = [
      { id: 'standin', name: 'Stand In', what: 'stand in for an app', at: ['x'], args: (/** @type {string} */ f) => [script, f], hide: ['agent_folders'], opens: ['png', 'jpg'], page: 'https://x', ...over.row },
      { id: 'off', name: 'Off App', what: 'be switched off', at: ['x'], args: (/** @type {string} */ f) => [script, f], page: 'https://x' },
      { id: 'gone', name: 'Gone App', what: 'be absent', at: ['x'], args: () => [], page: 'https://x' },
      { id: 'other', name: 'Other', what: 'have a tool of its own', at: [], tool: 'Other' },
      { id: 'other-off', name: 'Other Off', what: 'be off and not looked for', at: [], tool: 'Other Off' },
    ];
    const apps = D.makeAppsDoor({ root: () => path.join(dir, 'apps'), on: (/** @type {string} */ id) => st.on.has(id), suggest: () => st.suggest, secret: 'install-token', base: 'http://127.0.0.1:PORT',
      find: (/** @type {any} */ r) => (st.installed.has(r.id) ? process.execPath : null), rows,
      askFile: makeFileWindow((/** @type {any} */ { title, opens }) => { st.titles.push(title); st.opens.push(opens); const p = st.picks.shift(); return typeof p === 'function' ? p() : Promise.resolve(p || []); }, st.pickMs) });
    const srv = await M.startMcpServer({ token: 'tk', version: '0', tools: () => M.TOOLS, call: async () => ({ text: 'page' }), apps }, 0);
    const port = srv.address().port;
    const ask = async (/** @type {string} */ method, /** @type {any} */ params = {}, chat = 'chat-1', token = 'tk', signal = /** @type {AbortSignal|undefined} */ (undefined)) => (await fetch(`http://127.0.0.1:${port}/apps`, { method: 'POST', headers: { 'content-type': 'application/json', authorization: `Bearer ${token}`, 'X-LOL-Chat': chat }, body: JSON.stringify({ jsonrpc: '2.0', id: 1, method, params }), signal })).json();
    const call = async (/** @type {string} */ name, /** @type {any} */ args = {}, chat = 'chat-1', signal = /** @type {AbortSignal|undefined} */ (undefined)) => { const r = (await ask('tools/call', { name, arguments: args }, chat, 'tk', signal)).result; return { text: r.content[0].text, bad: r.isError, more: r.content.slice(1) }; };
    const run = (/** @type {string} */ tool, /** @type {any} */ args = {}, chat = 'chat-1') => call('run_tool', { app: 'standin', tool, arguments: args }, chat);
    return { st, dir, apps, port, ask, call, run, folders: () => fs.readdirSync(path.join(dir, 'apps')), close: async () => { await apps.stop(); srv.closeAllConnections(); srv.close(); fs.rmSync(dir, { recursive: true, force: true, maxRetries: 5, retryDelay: 50 }); } };
  }

  test('apps door: the list is in the instructions, the same at each message; an app not here is not named; a switch changes it', async () => {
    const d = await door();
    try {
      const words = (await d.ask('initialize')).result.instructions;
      assert.match(words, /- Stand In \(standin, on\): stand in for an app\n- Off App \(off, off\): be switched off\n- Other \(other, on\)/);
      assert.ok(!/Gone App|Other Off/.test(words), words);
      assert.deepEqual((await d.ask('tools/list')).result.tools.map((/** @type {any} */ t) => t.name), ['list_apps', 'find_tools', 'describe_tools', 'run_tool', 'ask_for_file']);
      await d.run('doc_get');
      assert.equal((await d.ask('initialize')).result.instructions, words, 'an app that runs changes nothing: the engine keeps the conversation it has read');
      const off = await d.call('find_tools', { app: 'off' });
      assert.ok(off.bad && /Off App is switched off\. The person switches it on in LlmOnLan: Preferences, Creative apps/.test(off.text), off.text);
      assert.match((await d.call('find_tools', { app: 'Other' })).text, /has its own tool in this chat, called directly/);
      assert.equal(d.apps.select(), true);
      assert.deepEqual(d.apps.list().map((/** @type {any} */ a) => [a.id, a.installed, a.on]), [['standin', true, true], ['off', true, false], ['gone', false, false]]);
    } finally { await d.close(); }
  });

  test('apps door: a computer with no creative app: the tabs are named, with what they do not make, and no tool goes along; off, nothing is named', async () => {
    const d = await door({ installed: new Set(['gone']), on: new Set() });
    try {
      const words = (await d.ask('initialize')).result.instructions;
      for (const t of D.TABS) assert.ok(words.includes(`- ${t.name}: ${t.what}.`), t.name);
      assert.match(words, /LOL Vibe: [^\n]*Not a leaflet/); assert.ok(!/find_tools|Creative apps of|Stand In|Off App/.test(words), words);
      assert.deepEqual((await d.ask('tools/list')).result.tools, [], 'five tools that lead nowhere are not sent with each message');
      assert.equal(d.apps.select(), true, 'new chats have it on every computer');
      d.st.suggest = false;
      assert.ok(!/LOL (Motion|Vibe|Computer)/.test((await d.ask('initialize')).result.instructions)); assert.equal(d.apps.select(), false);
    } finally { await d.close(); }
  });

  test('apps door: with "let the chat suggest" off, no app that is off is named in any answer', async () => {
    const d = await door({ suggest: false });
    try {
      const said = [(await d.ask('initialize')).result.instructions, (await d.call('list_apps')).text, (await d.call('find_tools', { app: 'nothing' })).text, (await d.call('find_tools', { app: 'standin' })).text];
      for (const s of said) assert.ok(!/off app|\boff\b|LOL (Motion|Vibe|Computer)/i.test(s), s);
      assert.match(said[2], /No app "nothing" here\. The apps: standin, other\./);
      assert.match((await d.call('find_tools', { app: 'off' })).text, /^No app "off" here\. The apps: standin, other\.$/);
      assert.equal(d.apps.select(), false, 'not selected in new chats');
      d.st.on.clear();
      assert.match((await d.ask('initialize')).result.instructions, /None is switched on now\.$/);
    } finally { await d.close(); }
  });

  test('apps door: two chats share neither a file nor a document; a chat keeps its folder; its name is ours', async () => {
    const d = await door();
    try {
      await d.run('doc_set', { text: 'one' }, 'chat-1'); await d.run('doc_set', { text: 'two' }, 'temporary:../../x');
      await d.run('save', { path: 'cover.png', text: 'A' }, 'chat-1'); await d.run('save', { path: 'cover.png', text: 'B' }, 'temporary:../../x');
      assert.deepEqual([(await d.run('doc_get', {}, 'chat-1')).text, (await d.run('doc_get', {}, 'temporary:../../x')).text], ['one', 'two']);
      const f = d.folders(); assert.equal(f.length, 2);
      for (const n of f) assert.match(n, /^\d{4}-\d{2}-\d{2}-[0-9a-f]{8}$/);
      assert.deepEqual(f.map((n) => fs.readFileSync(path.join(d.dir, 'apps', n, 'cover.png'), 'utf8')).sort(), ['A', 'B']);
      await d.apps.stop();
      assert.match((await d.run('doc_get', {}, 'chat-1')).text, /^Stand In was started again: nothing was open in it\./, 'its document went with its process, and the model is told');
      // The day the chat began stays in its folder's name.
      const mine = f.find((n) => n.endsWith(D.chatKey('chat-1'))) || ''; await d.apps.stop();
      const old = `2026-01-02-${D.chatKey('chat-1')}`; fs.renameSync(path.join(d.dir, 'apps', mine), path.join(d.dir, 'apps', old));
      await d.run('doc_get', {}, 'chat-1');
      assert.ok(d.folders().includes(old)); assert.equal(d.folders().length, 2);
      // No chat named (an older Open WebUI leaves the words as they are): one folder a day.
      await d.run('doc_get', {}, ''); await d.run('doc_get', {}, '{{CHAT_ID}}');
      assert.deepEqual(d.folders().filter((n) => n.endsWith('-shared00')).length, 1);
    } finally { await d.close(); }
  });

  test('apps door: a path outside the chat\'s folder is refused before the app sees it; words to draw are not paths', async () => {
    const d = await door();
    try {
      const secret = path.join(d.dir, 'secret.txt'); fs.writeFileSync(secret, 'mine');
      for (const p of ['../secret.txt', 'a/../../secret.txt', '..\\secret.txt', secret, '/etc/passwd', '~/x', 'file:///etc/passwd', '\\\\server\\share\\x']) {
        const r = await d.run('save', { path: p });
        assert.ok(r.bad && /outside this chat's folder/.test(r.text), `${p}: ${r.text}`);
        assert.ok((await d.run('save', { deep: [{ file: p }], path: 'ok.png' })).bad, `${p}, deeper`);
      }
      assert.equal(fs.readFileSync(secret, 'utf8'), 'mine');
      assert.ok(!(await d.run('save', { path: 'ok.png', text: '/ Atelier / ../ 24' })).bad, 'a title may begin with a slash');
      assert.ok(!(await d.run('save', { path: './é (1).png' })).bad);
    } finally { await d.close(); }
  });

  test('apps door: a Mac: each app is looked for inside its .app, one without its tool says what to install, a path inside a text is seen', () => {
    const row = (/** @type {string} */ id) => D.APPS.find((/** @type {any} */ r) => r.id === id);
    for (const id of ['photocraft', 'vectorcraft', 'cadcraft', 'pdfcraft']) assert.ok(row(id).at.includes(`/Applications/${row(id).name}.app/Contents/MacOS/${id}-cli`), id);
    const has = (/** @type {string[]} */ ...l) => (/** @type {string} */ p) => l.includes(p);
    assert.match(D.macNeeds(row('soundcraft'), 'darwin', has('/Applications/SoundCraft.app')), /brew install soundcraft-cli$/);
    assert.equal(D.macNeeds(row('soundcraft'), 'darwin', has('/Applications/SoundCraft.app', '/opt/homebrew/bin/soundcraft-cli')), '');
    assert.equal(D.macNeeds(row('soundcraft'), 'darwin', has()), '', 'not here at all: its page'); assert.equal(D.macNeeds(row('soundcraft'), 'win32', has('/Applications/SoundCraft.app')), '');
    // FilmCraft and GridCraft have no limit of their own: ours reads the whole text, with this computer's kind of path.
    const f = path.join(os.tmpdir(), 'chat'); const own = JSON.stringify({ path: path.join(f, 'clip.mp4').replace(/\\/g, '/') });
    if (path.sep === '/') {
      for (const s of ['{"path":"/Users/me/.ssh/id_rsa"}', 'open /etc/passwd', '=IMPORT(/Volumes/x/a.csv)']) assert.ok(D.strays({ script: s }, f, true), s);
      assert.equal(D.strays({ script: own }, f, true), null, 'the chat\'s own folder');
    } else assert.ok(D.strays({ script: '{"path":"C:/Users/me/x"}' }, f, true));
    for (const s of ['and/or', '1/2', '<b>x</b>', 'A1/B2', 'km/h']) assert.equal(D.strays({ script: s }, f, true), null, s);
  });

  test('apps door: no path of this computer in what the model reads, and the app\'s folder tool is not offered', async () => {
    const d = await door();
    try {
      const found = (await d.call('find_tools', { app: 'standin' })).text;
      assert.match(found, /^Edits pictures\. Works in/);
      assert.ok(!found.includes('agent_folders') && !found.includes(d.dir), found);
      assert.match(found, /doc_set: Sets the document and nothing else\.\n/);
      assert.ok((await d.run('agent_folders')).bad);
      const { text } = await d.run('where');
      for (const s of [path.basename(d.dir), os.homedir(), os.homedir().replace(/\\/g, '/'), os.homedir().replace(/\\/g, '\\\\'), '?']) assert.ok(!text.includes(s), `${s} in ${text}`);
      assert.match(text, /\{"json":""\} {2}cover\.png a\.png ~/);
    } finally { await d.close(); }
  });

  test('apps door: a saved picture comes as a line for the answer; its link opens that file and no other', async () => {
    const d = await door();
    try {
      const r = await d.run('save', { path: 'ma couverture (été).png', text: 'pixels' });
      const line = /put in your answer, as written: !\[ma couverture \(été\)\.png\]\((http:\/\/127\.0\.0\.1:PORT\/apps\/files\/[^() ]+)\)$/.exec(r.text);
      assert.ok(line, r.text);
      const url = line[1].replace('PORT', String(d.port));
      const got = await fetch(url);
      assert.deepEqual([got.status, got.headers.get('content-type'), await got.text()], [200, 'image/png', 'pixels']);
      assert.equal((await fetch(url.replace(/sig=.{4}/, 'sig=0000'))).status, 404);
      // Saved again under its name, the file has another address (the page would show the picture it has); both open it.
      await new Promise((ok) => setTimeout(ok, 20));
      const again = /\((http[^() ]+)\)$/.exec((await d.run('save', { path: 'ma couverture (été).png', text: 'new pixels' })).text)[1].replace('PORT', String(d.port));
      assert.notEqual(again, url); assert.deepEqual([await (await fetch(again)).text(), await (await fetch(url)).text()], ['new pixels', 'new pixels']);
      const folder = d.folders()[0]; fs.writeFileSync(path.join(d.dir, 'apps', folder, 'other.png'), 'x'); fs.writeFileSync(path.join(d.dir, 'secret.txt'), 'mine');
      assert.equal((await fetch(url.replace(/files\/([^/]+)\/[^?]+/, 'files/$1/other.png'))).status, 404, 'another file with this one\'s signature');
      for (const rel of ['../secret.txt', `${folder}/../../secret.txt`, `${folder}/..\\..\\secret.txt`, folder, 'secret.txt', `${folder}/nothing.png`]) assert.equal(d.apps.fileFor(rel, D.signOf('install-token', rel)), null, rel);
      assert.equal((await d.run('doc_get')).text, 'nothing', 'nothing saved: no line');
      assert.match((await d.run('save', { path: 'cover.psd' })).text, /as written: \[cover\.psd\]\(http/, 'a file that is not a picture is a plain link');
      const seen = await d.run('look');
      assert.deepEqual([seen.text, seen.more], ['seen', [{ type: 'image', data: PNG, mimeType: 'image/png' }]]);
    } finally { await d.close(); }
  });

  test('apps door: an app with no folder limit of its own: every text is looked at, some commands never pass, and its recipe comes with its tools', async () => {
    const d = await door({ row: { loose: true, never: /"mic\.record"/i, tips: 'Use save, not doc_set.' } });
    try {
      for (const a of [{ text: 'open C:\\Users\\x\\a.txt' }, { text: '{"import":"d:/films/a.mp4"}' }, { name: '..\\..\\a' }, { title: 'see ~/x' }, { label: '\\\\server\\share' }, { text: 'file:///c:/x' }]) {
        assert.match((await d.run('save', { path: 'ok.png', ...a })).text, /outside this chat's folder/, JSON.stringify(a));
      }
      assert.ok(!(await d.run('save', { path: 'ok.png', text: 'At 10:30, a/b and 1:2, see https://x.org/a' })).bad, 'words that are no path pass');
      assert.match((await d.run('command_run', { steps: [{ id: 'mic.record' }] })).text, /not available here/);
      assert.match((await d.call('find_tools', { app: 'standin' })).text, /Use save, not doc_set\.\n\nFiles: this chat/);
    } finally { await d.close(); }
    for (const r of D.APPS) assert.ok(!r.tips || r.tips.length < 1200, `${r.id}: a recipe is read each time the app is used (${r.tips?.length})`);
    const film = D.APPS.find((/** @type {any} */ r) => r.id === 'filmcraft'); const grid = D.APPS.find((/** @type {any} */ r) => r.id === 'gridcraft');
    assert.ok(film.loose && grid.loose);
    for (const id of ['mediaBrowser.scan', 'audio.voiceover.start', 'mixer.recordArm', 'transcript.downloadModel', 'tts.downloadVoices', 'help.about', 'file.reveal', 'file.importFromMediaBrowser', 'media.makeOffline']) assert.ok(film.never.test(JSON.stringify({ command: id })), id);
    for (const id of ['file.import', 'timeline.addClip', 'export.start', 'mixer.setGain']) assert.ok(!film.never.test(JSON.stringify({ command: id })), id);
  });

  test('apps door: a bare file name is completed by the chat\'s folder, for apps that want a whole path; nothing else is touched', () => {
    const f = path.join(os.tmpdir(), 'chat'); const at = (/** @type {string} */ n) => path.join(f, n);
    assert.deepEqual(D.placed({ path: 'logo.svg', params: { output: './out/title.mp4', files: ['a.png', 'b.png'] }, steps: [{ filePath: 'x.wav' }] }, f),
      { path: at('logo.svg'), params: { output: at('out/title.mp4'), files: [at('a.png'), at('b.png')] }, steps: [{ filePath: at('x.wav') }] });
    const same = { path: 'transform/opacity', d: { path: 'M 10 10.5 L 20 20.75 Z' }, text: 'notes.txt', name: 'boat.png', output: at('whole.png'), src: 'https://x.org/a.png', source: 'Comp 1', n: 3, none: null };
    assert.deepEqual(D.placed(same, f), same);
  });

  test('apps door: a call at the wrong level is answered with the right one; an app that stops is started again', async () => {
    const d = await door();
    try {
      assert.equal((await d.run('find_tools')).text, (await d.call('find_tools', { app: 'standin' })).text);
      assert.match((await d.run('lol-apps_describe_tools', { tools: ['save'] })).text, /^## save\nSaves a file\./);
      assert.equal((await d.run('standin_doc_get')).text, 'nothing');
      assert.match((await d.run('command_run', { id: 'doc_get' })).text, /doc_get is one of Stand In's tools, not a command: run_tool with "tool": "doc_get"/);
      assert.match((await d.run('nope')).text, /has no tool nope\. Its tools: doc_set, doc_get, save, where, command_run, look, crash, slow, standin_info\./);
      assert.match((await d.call('describe_tools', { app: 'standin', tools: ['save', 'nope'] })).text, /^## save\nSaves a file\.\narguments: \{.*\}\n\nNo tool named nope\. Stand In's tools: doc_set, doc_get, save, [^\n]+\.$/);
      assert.match((await d.call('describe_tools', { app: 'standin', tools: ['type.create'] })).text, /^No tool named type\.create\. Stand In's tools: doc_set/);
      assert.equal((await d.run('save', { file: 'a.png' })).text, 'unknown argument file for save\nsave takes: path, text.');
      // Refused with a protocol error (most of the real apps), ignored without a word (WordCraft's filter), or a list cut short: what the tool takes is said each time.
      const no = await d.run('save', { refuse: 1 }); assert.ok(no.bad); assert.match(no.text, /^unknown argument "refuse" for save in [^\n]*\nsave takes: path, text\.$/); assert.ok(!no.text.includes(d.dir), no.text);
      assert.match((await d.run('save', { refuse: 'save: missing string argument `path`' })).text, /`path`\nsave takes: path, text\.$/, 'VectorCraft\'s words for it');
      assert.match((await d.run('save', { path: 'c.png', filter: 'x' })).text, /^\{"path":"c\.png"\}\nsave has no argument filter\. save takes: path, text\.\n\nSaved in/);
      await d.run('doc_set', { text: 'a'.repeat(70000) }); assert.match((await d.run('doc_get')).text, /a\n… cut here \(70000 characters\): ask for less at once\.\ndoc_get takes: no argument\.$/);
      assert.ok(!/takes/.test((await d.run('save', { path: 'd.png' })).text), 'and not when nothing is wrong');
      assert.equal((await d.call('run_tool', { app: 'standin', tool: 'doc_set', arguments: '{"text":"as a string"}' })).text, 'set');
      assert.ok((await d.call('run_tool', { app: 'standin', tool: 'doc_set', arguments: 'text' })).bad);
      const slow = d.run('slow'); const next = d.run('doc_set', { text: 'after' });
      assert.deepEqual([(await slow).text, (await next).text], ['as a string', 'set'], 'one chat\'s calls go one after another');
      const crash = await d.run('crash');
      assert.ok(crash.bad && /Stand In stopped\./.test(crash.text), crash.text);
      assert.match((await d.run('doc_get')).text, /started again: nothing was open in it.*\n\nnothing$/s);
    } finally { await d.close(); }
  });

  test('apps door: a tool whose own name starts with the app\'s is called by that name, with or without the app in front', async () => {
    const d = await door();
    try { for (const t of ['standin_info', 'standin_standin_info', 'standin.doc_get']) assert.ok(!(await d.run(t)).bad, t); } finally { await d.close(); }
  });

  test('apps door: the file window: what is picked is copied in, never over another; Cancel is a no; a late pick waits for the next call', async () => {
    const d = await door();
    try {
      const from = path.join(d.dir, 'Photos'); fs.mkdirSync(from); const a = path.join(from, 'IMG 1.jpg'); const b = path.join(from, 'b.png'); fs.writeFileSync(a, 'one'); fs.writeFileSync(b, 'b');
      d.st.picks.push([a], [a, b], []);
      const first = await d.call('ask_for_file', { app: 'standin' });
      assert.equal(first.text, 'The person picked a file, now in this chat\'s folder: "IMG 1.jpg". Open it in the app by that name.');
      assert.deepEqual(d.st.titles, ['Pick a file for Stand In']); assert.deepEqual(d.st.opens, [['png', 'jpg']], 'the window is told what this app opens');
      assert.match((await d.call('ask_for_file', { app: 'standin' })).text, /picked 2 files, now in this chat's folder: "IMG 1-2\.jpg", "b\.png"/);
      assert.match((await d.call('ask_for_file', { app: 'standin' })).text, /closed the file window without picking a file/);
      const folder = path.join(d.dir, 'apps', d.folders()[0]);
      assert.deepEqual(fs.readdirSync(folder).sort(), ['IMG 1-2.jpg', 'IMG 1.jpg', 'b.png']);
      /** @type {(v: string[]) => void} */ let choose = () => {};
      d.st.picks.push(() => new Promise((r) => { choose = r; }));
      const waiting = d.call('ask_for_file', { app: 'standin' });
      assert.ok((await d.call('ask_for_file', { app: 'standin' }, 'chat-2')).bad, 'one window at a time');
      assert.match((await waiting).text, /still open and nothing is picked yet/);
      choose([b]); await new Promise((r) => setTimeout(r, 20));
      assert.match((await d.call('ask_for_file', { app: 'standin' })).text, /"b-2\.png"/, 'the pick made meanwhile');
      assert.equal(d.st.titles.length, 4, 'and no new window');
      assert.ok((await d.call('ask_for_file', { app: 'off' })).bad, 'an app that is off opens no window'); assert.equal(d.st.titles.length, 4);
    } finally { await d.close(); }
  });

  test('apps door: Stop in the chat while the file window is open: the file picked then is the next call\'s, with no second window', async () => {
    const d = await door({ pickMs: 5000 });
    try {
      const file = path.join(d.dir, 'late.png'); fs.writeFileSync(file, 'late');
      /** @type {(v: string[]) => void} */ let choose = () => {};
      d.st.picks.push(() => new Promise((r) => { choose = r; }));
      const stop = new AbortController();
      const stopped = d.call('ask_for_file', { app: 'standin' }, 'chat-1', stop.signal).catch((e) => e.name);
      while (!d.st.titles.length) await new Promise((r) => setTimeout(r, 5));
      stop.abort(); assert.equal(await stopped, 'AbortError');
      await new Promise((r) => setTimeout(r, 60)); choose([file]); await new Promise((r) => setTimeout(r, 30));
      assert.match((await d.call('ask_for_file', { app: 'standin' })).text, /picked a file, now in this chat's folder: "late\.png"/);
      assert.equal(d.st.titles.length, 1, 'one window for one file');
    } finally { await d.close(); }
  });

  // Twinmotion 2027.1, as Epic's launcher put it here (2027-01-01): no Twinmotion.exe at its root any more, and a folder of the person's own.
  (process.platform === 'win32' ? test : test.skip)('apps door: Twinmotion is found in its old place and in 2027.1\'s, in Program Files or in the person\'s own folder', () => {
    const row = D.APPS.find((/** @type {any} */ r) => r.id === 'twinmotion'); const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'lol-apps-'));
    const PF = process.env.ProgramFiles || 'C:\\Program Files'; const in_ = { PF: path.join(dir, 'pf'), home: path.join(dir, 'home') };
    const moved = { ...row, at: row.at.map((/** @type {string} */ p) => p.replace(PF, in_.PF).replace(os.homedir(), in_.home)) };
    try {
      assert.equal(D.findApp(moved), null);
      for (const [where, file] of [['PF', 'Twinmotion2026.1/Twinmotion.exe'], ['PF', 'Twinmotion2027.1/Twinmotion/Binaries/Win64/x.exe'], ['home', 'Twinmotion2027.1/Twinmotion/Binaries/Win64/x.exe']]) {
        const f = path.join(in_[/** @type {'PF'|'home'} */ (where)], 'Epic Games', file); fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, '');
        assert.ok(D.findApp(moved), `${where} ${file}`); fs.rmSync(in_[/** @type {'PF'|'home'} */ (where)], { recursive: true });
      }
    } finally { fs.rmSync(dir, { recursive: true, force: true }); }
  });
  test('apps door: no key, no answer; Test connection starts the app and leaves nothing; the real table is whole', async () => {
    const d = await door();
    try {
      const no = await d.ask('initialize', {}, 'c', 'wrong');
      assert.match(no.message, /the person switches on the Apps on this computer tool in this chat/);
      const left = () => fs.readdirSync(os.tmpdir()).filter((n) => n.startsWith('lol-app-test-')); const before = left();
      assert.deepEqual(await d.apps.test('standin'), { ok: true, name: 'Stand In', version: '1.2', tools: 9 });
      assert.deepEqual(left().filter((n) => !before.includes(n)), [], 'the folder of the test is gone, with what the app wrote in it');
      assert.deepEqual(await d.apps.test('gone'), { ok: false, why: 'it is not installed on this computer' });
      assert.deepEqual(await d.apps.test('other'), { ok: false, why: 'no such app' });
      assert.equal(fs.existsSync(path.join(d.dir, 'apps')), false, 'nothing of it in the data folder');
      assert.equal(new Set(D.APPS.map((/** @type {any} */ r) => r.id)).size, D.APPS.length);
      const asks = D.APPS.map((/** @type {any} */ r) => r.ask).filter(Boolean); assert.equal(new Set(asks).size, asks.length, 'each app has an example of its own');
      for (const r of D.APPS) { assert.ok(r.what && !!r.args !== !!r.tool, r.id); if (r.args) assert.ok(r.at.length && /^https:/.test(r.page) && r.ask, r.id); assert.doesNotThrow(() => D.findApp(r)); }
    } finally { await d.close(); }
  });
};
