// @ts-check
// A film's tables, as main keeps and serves them (src/main/tables.ts; studio.ts ▸ fileServer and FENCE_JS), against the COMPILED modules and real
// files, folders and requests. What must hold: the rows stand outside the project, so in no history, no Push and no reach of the agent's file
// tools; the film's page gets them, a share on the network the columns that its charts show and nothing else; nothing says what is in them;
// and nothing is left once the film is deleted. How a table is read: tables.test.mjs. The panel: harness k60.
import assert from 'node:assert/strict';
import path from 'node:path';
import fs from 'node:fs';
import os from 'node:os';
import http from 'node:http';
import { spawnSync } from 'node:child_process';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const require = createRequire(import.meta.url); const SHELL = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', '..', '..'); const built = (/** @type {string} */ f) => require(path.join(SHELL, 'build', 'main', f));
const FILM = 'visiteurs-abcd1234'; const TABLE = { name: 'MARK-FILE.csv', columns: [{ name: 'Élève', kind: 'names', unit: '' }, { name: 'Mois', kind: 'names', unit: '' }, { name: 'Vis', kind: 'number', unit: '' }], rows: [['MARK-PUPIL', 'janvier', 212], ['Tom', 'février', null]] };
/** @returns {Promise<{status: number, body: string}>} */
const get = (/** @type {string} */ base, /** @type {string} */ at, host = '') => new Promise((ok, no) => { const u = new URL(base); const req = http.request({ host: '127.0.0.1', port: u.port, path: at, headers: { host: host || u.host } }, (res) => { let body = ''; res.setEncoding('utf8'); res.on('data', (d) => { body += d; }); res.on('end', () => ok({ status: res.statusCode || 0, body })); }); req.on('error', no); req.end(); });

export default (/** @type {any} */ test) => {
  const { createTables, installTables, sound } = built('tables.js');
  /** A data folder with a film in it. @param {(l: any) => Promise<void> | void} body */
  const world = async (body) => {
    const data = fs.mkdtempSync(path.join(os.tmpdir(), 'lol-tables-test-')); const root = path.join(data, 'LOL Studio Projects'); const film = path.join(root, FILM); fs.mkdirSync(film, { recursive: true });
    const deps = { dataDir: () => data, projectsRoot: () => root }; const tables = createTables(deps); const said = /** @type {any[]} */ ([]); const was = [console.warn, console.error, console.log]; for (const k of /** @type {const} */ (['warn', 'error', 'log'])) console[k] = (...a) => { said.push(a.map(String).join(' ')); };
    const all = (/** @type {string} */ dir) => /** @type {string[]} */ (fs.existsSync(dir) ? fs.readdirSync(dir, { recursive: true }) : []).map(String).filter((f) => fs.statSync(path.join(dir, f)).isFile());
    /** The files, under this folder, that hold one of the marks. */ const marked = (/** @type {string} */ dir) => all(dir).filter((f) => /MARK-/.test(fs.readFileSync(path.join(dir, f), 'latin1')));
    try { await body({ data, root, film, deps, tables, marked, all, at: path.join(data, 'lol-studio', 'tables', FILM), charts: (/** @type {any[]} */ ...c) => fs.writeFileSync(path.join(film, 'film.json'), JSON.stringify({ shots: [{ id: '01-a' }, ...c.map((chart, i) => ({ id: `0${i + 2}-c`, chart }))] })) }); } finally { [console.warn, console.error, console.log] = was; built('removeTree.js').removeTree(data); }
    assert.ok(!said.some((x) => /MARK-/.test(x)), 'the log says nothing of a table');
  };

  test('tables: kept beside the projects, told without a row, taken out, and in no version of the film', async () => world(async (l) => {
    assert.deepEqual(l.tables.add(FILM, 'table-1', TABLE), { ok: true }); assert.deepEqual(l.tables.of(FILM), [{ id: 'table-1', name: TABLE.name, columns: TABLE.columns, rows: 2 }]); assert.ok(!JSON.stringify(l.tables.of(FILM)).includes('PUPIL'));
    assert.deepEqual([l.marked(l.data), l.all(l.film)], [[path.join('lol-studio', 'tables', FILM, 'table-1.json')], []], 'one file has it, and it is not in the project');
    const G = built('projectGit.js'); l.charts({ table: 'table-1', names: 'Mois', values: 'Vis' }); const oid = await G.commitAll(l.film, 'one', G.AGENT); assert.deepEqual((await G.changes(l.film, oid)).map((/** @type {any} */ c) => c.path), ['film.json']);
    assert.deepEqual(l.tables.add(FILM, 'table-1', TABLE), { ok: false, code: 'E_THERE' }, 'never over another'); assert.deepEqual(l.tables.remove(FILM, 'table-1'), { ok: true }); assert.deepEqual([l.tables.of(FILM), l.marked(l.data)], [[], []]);
    for (let n = 1; n <= 20; n += 1) assert.ok(l.tables.add(FILM, `table-${n}`, TABLE).ok); assert.deepEqual([l.tables.add(FILM, 'table-21', TABLE).code, l.tables.of(FILM)[9].id], ['E_MANY', 'table-10']);
  }));

  test('tables: only a table is kept, under its own film and its own number', async () => world((l) => {
    for (const [film, id] of [['nowhere-abcd1234', 'table-1'], ['../x', 'table-1'], [FILM, '../table-1'], [FILM, 'table-0'], [FILM, 'table-1.json'], [FILM, 'x'], [null, 'table-1'], [FILM, 7]]) assert.deepEqual(l.tables.add(film, id, TABLE), { ok: false, code: 'E_ARGS' }, `${film} ${id}`);
    const bad = (/** @type {any} */ o) => sound({ ...TABLE, ...o }); assert.deepEqual([null, 'x', [], bad({ columns: [] }), bad({ rows: [['a', 'b']] }), bad({ rows: [['a', 'b', '12']] }), bad({ rows: [['a', 'b', Infinity]] }), bad({ rows: [[1, 'b', 1]] }), bad({ columns: [TABLE.columns[0], TABLE.columns[0], TABLE.columns[2]] }), bad({ columns: [{ name: 'a\nb', kind: 'names', unit: '' }, ...TABLE.columns.slice(1)] }), bad({ columns: [{ name: 'a', kind: 'x', unit: '' }, ...TABLE.columns.slice(1)] })].map((x) => sound(x)), Array(11).fill(null));
    assert.deepEqual(Object.keys(sound({ ...TABLE, more: 'x' })), ['name', 'columns', 'rows']); assert.deepEqual(l.all(path.join(l.data, 'lol-studio')), []);
    fs.mkdirSync(l.at, { recursive: true }); fs.writeFileSync(path.join(l.at, 'table-1.json'), '{"name":"MARK-HALF'); assert.deepEqual([l.tables.of(FILM), l.tables.page(FILM, 'table-1', false)], [[], null], 'a file that is not one: no table, and no word of it');
  }));

  test('tables: they go 30 days after the folder of their film; not when it is only hidden, nor when the films cannot be listed or their whole folder is away', async () => world(async (l) => {
    const other = 'autre-abcd1234'; fs.mkdirSync(path.join(l.root, other)); l.tables.add(FILM, 'table-1', TABLE); l.tables.add(other, 'table-1', TABLE);
    l.tables.sweep(); assert.equal(l.marked(l.data).length, 2, 'both are there'); fs.renameSync(l.film, `${l.film}.away`); const day = 864e5; const now = Date.now(); l.tables.sweep(now); l.tables.sweep(now + 29 * day); assert.equal(l.marked(l.data).length, 2, 'the film is not found: its tables wait'); fs.renameSync(`${l.film}.away`, l.film); l.tables.sweep(now + 40 * day); assert.equal(l.tables.of(FILM).length, 1, 'back from the bin, with its table');
    fs.rmSync(l.film, { recursive: true }); l.tables.sweep(now + 50 * day); l.tables.sweep(now + 79 * day); assert.equal(l.marked(l.data).length, 2, 'counted again from the second time'); l.tables.sweep(now + 81 * day); assert.deepEqual([l.marked(l.data), fs.existsSync(l.at)], [[path.join('lol-studio', 'tables', other, 'table-1.json')], false]);
    fs.writeFileSync(path.join(l.data, 'a file'), ''); createTables({ dataDir: () => l.data, projectsRoot: () => path.join(l.data, 'a file') }).sweep(); assert.equal(l.marked(l.data).length, 1, 'no answer is no deletion');
    fs.renameSync(l.root, `${l.root} 2`); l.tables.sweep(); assert.equal(l.marked(l.data).length, 1, 'the folder of the films renamed, or not back yet'); fs.renameSync(`${l.root} 2`, l.root); l.tables.sweep(); assert.equal(l.marked(l.data).length, 1);
    const projects = built('projects.js').createProjectsApi({ rootDir: l.root }); const made = await projects.create({ name: 'Hidden', kind: 'film' }); const id = made.project.id; l.tables.add(id, 'table-1', TABLE); assert.ok((await projects.forget(id)).ok); l.tables.sweep(); assert.equal(l.tables.of(id).length, 1, 'hidden: its folder is there, and so is its table');
    fs.rmSync(l.root, { recursive: true }); fs.mkdirSync(l.root); l.tables.sweep(now); l.tables.sweep(now + 31 * day); assert.deepEqual(l.marked(l.data), []);
  }));

  test('tables: a film whose folder gets another name keeps them; a copy of the folder does not take them', async () => world(async (l) => {
    let at = 1000; const projects = built('projects.js').createProjectsApi({ rootDir: l.root, now: () => (at += 1) }); const made = async (/** @type {string} */ name) => (await projects.create({ name, kind: 'film' })).project.id; const id = await made('Musée'); const other = await made('Autre'); l.tables.add(id, 'table-1', TABLE);
    const dir = (/** @type {string} */ x) => path.join(l.root, x); const next = 'expo-abcd1234'; const copy = 'copie-abcd1234'; fs.cpSync(dir(id), dir(copy), { recursive: true }); l.tables.sweep(); assert.deepEqual([id, copy, other].map((x) => l.tables.of(x).length), [1, 0, 0]); fs.rmSync(dir(copy), { recursive: true });
    fs.renameSync(dir(id), dir(next)); l.tables.sweep(); assert.deepEqual([next, other].map((x) => l.tables.of(x).length), [1, 0], 'they follow it'); assert.equal(await l.tables.text(next, 'table-1') !== null, true); fs.renameSync(dir(next), dir(id)); l.tables.sweep(); assert.equal(l.tables.of(id).length, 1, 'and back');
    fs.cpSync(dir(id), dir(copy), { recursive: true }); fs.renameSync(dir(id), dir(next)); l.tables.sweep(); assert.deepEqual([next, copy].map((x) => l.tables.of(x).length), [0, 0], 'two that could be it: not guessed'); assert.equal(l.marked(l.data).length, 1, 'and kept'); fs.renameSync(dir(next), dir(id)); l.tables.sweep(); assert.equal(l.tables.of(id).length, 1);
  }));

  test('tables: the film’s page gets its table; the network the columns that a chart names, and no name of a file; a file of the project never passes for one', async () => world(async (l) => {
    const studio = built('studio.js').createStudio({ ...l.deps, farm: () => null, runtime: () => null, emit: () => {}, tables: l.tables, lan: { host: '127.0.0.1', addresses: () => ['192.0.2.10'] }, pageLibs: path.join(SHELL, 'assets', 'agent-page') });
    try {
      const own = (await studio.serve(FILM)).url; const lan = (await studio.share(FILM, true)).urls[0]; const here = (/** @type {string} */ at) => get(own, at); const there = (/** @type {string} */ at) => get(lan, at, new URL(lan).host); const at = '/lol-table/table-1.json';
      fs.mkdirSync(path.join(l.film, 'lol-table')); fs.writeFileSync(path.join(l.film, 'lol-table', 'table-1.json'), '{"rows":[["invented",9]]}'); fs.writeFileSync(path.join(l.film, 'index.html'), 'x');
      for (const p of [at, '/LOL-TABLE/table-1.json', '/lol-table/', '/lol-table', '/x/../lol-table/table-1.json', '/lol%2Dtable/table-1.json', '/lol-table%2Ftable-1.json']) assert.deepEqual([(await here(p)).status, (await there(p)).status], [404, 404], `${p}: no table here`);
      l.tables.add(FILM, 'table-1', TABLE); l.charts();
      const page = JSON.parse((await here(at)).body); assert.deepEqual(page, { id: 'table-1', name: TABLE.name, columns: TABLE.columns, rows: [[null, null, null], [null, null, null]] }, 'no chart yet: the columns, and no cell'); assert.equal((await there(at)).status, 404, 'a table that no chart uses is not on the network');
      l.charts({ table: 'table-1', kind: 'bars', names: 'Mois', values: 'Vis' }, { table: 'table-2', names: 'Élève', values: 'Vis' });
      assert.deepEqual(JSON.parse((await here(at)).body).rows, [[null, 'janvier', 212], [null, 'février', null]], 'the pupils are in no chart: not even the film’s page has them');
      const shared = await there(at); assert.deepEqual(JSON.parse(shared.body), { id: 'table-1', name: '', columns: TABLE.columns.slice(1), rows: [['janvier', 212], ['février', null]] }); assert.ok(!/MARK-/.test(shared.body));
      l.charts({ table: 'table-1', kind: 'bars', names: 'Élève', values: 'Vis' }); assert.deepEqual([JSON.parse((await here(at)).body).rows[0], JSON.parse((await there(at)).body).rows[0]], [['MARK-PUPIL', null, 212], ['MARK-PUPIL', 212]], 'the list as it is now, at each request');
      fs.writeFileSync(path.join(l.film, 'film.json'), '{ half'); assert.equal((await there(at)).status, 404); assert.deepEqual([(await here('/lol-table/table-9.json')).status, (await here('/lol-table/..%2Ftable-1.json')).status, (await here('/index.html')).status], [404, 404, 200]);
      // What this build does today, and the merge has to know: the film's own page library is not on the network, so a film that is shared there does not play.
      assert.deepEqual([(await here('/lol-film.mjs')).status, (await there('/lol-film.mjs')).status, (await there('/lol-agent.mjs')).status], [200, 200, 404]);
    } finally { await studio.dispose(); }
  }));

  test('tables: a ComfyQ card gets the whole table, from main and not by a call of the page', async () => world(async (l) => {
    l.tables.add(FILM, 'table-1', TABLE); l.charts(); assert.equal(await l.tables.text(FILM, 'table-1'), 'Élève\tMois\tVis\nMARK-PUPIL\tjanvier\t212\nTom\tfévrier\t', 'whole, whatever the charts show');
    assert.deepEqual([await l.tables.text(FILM, 'table-2'), await l.tables.text(FILM, '../table-1'), await l.tables.text('nowhere-abcd1234', 'table-1')], [null, null, null]);
    const doors = /** @type {string[]} */ ([]); installTables(l.tables, (/** @type {string} */ c) => { doors.push(c); }); assert.deepEqual(doors, ['lol:tables:of', 'lol:tables:add', 'lol:tables:remove']);
  }));

  test('tables: the agent’s tools do not reach them, and it writes no program that asks for one', async () => world((l) => {
    l.tables.add(FILM, 'table-1', TABLE); const file = path.join(l.at, 'table-1.json'); const fence = path.join(l.data, 'fence.mjs'); fs.writeFileSync(fence, built('studio.js').FENCE_JS);
    const call = (/** @type {string} */ tool, /** @type {any} */ args) => { const r = spawnSync(process.execPath, [fence], { input: JSON.stringify({ hook_event_name: 'PreToolUse', tool_name: tool, tool_input: args, cwd: l.film }), env: { ...process.env, ELECTRON_RUN_AS_NODE: '1', CLAUDE_PROJECT_DIR: l.film }, encoding: 'utf8' }); return [r.status, r.stderr]; };
    for (const [tool, args] of /** @type {[string, any][]} */ ([['read', { file_path: file }], ['read', { file_path: `../../lol-studio/tables/${FILM}/table-1.json` }], ['grep', { pattern: 'janvier', path: l.at }], ['grep', { pattern: 'janvier', path: l.data }], ['grep', { pattern: '.', path: '../..' }], ['glob', { pattern: '../../lol-studio/**' }], ['glob', { pattern: '*', path: l.at }], ['list', { path: path.join(l.data, 'lol-studio') }], ['write', { file_path: file, content: '{}' }]])) assert.equal(call(tool, args)[0], 2, `${tool} ${JSON.stringify(args)}`);
    for (const [tool, args] of /** @type {[string, any][]} */ ([['write', { file_path: 'shots/01-a/shot.mjs', content: "const t = await (await fetch('/lol-table/table-1.json')).json();" }], ['edit', { file_path: 'look.mjs', old_string: 'x', new_string: 'fetch(`${origin}/LOL-table/${id}.json`)' }], ['write', { file_path: 'shots/01-a/scene.py', content: 'bpy.data.texts.load("C:\\\\x\\\\lol-studio\\\\tables\\\\t")' }]])) { const [code, why] = call(tool, args); assert.equal(code, 2); assert.match(String(why), /a chart is a line of film\.json/); }
    assert.equal(call('write', { file_path: 'film.json', content: '{"shots":[{"id":"01-a","chart":{"table":"table-1","kind":"bars","names":"Mois","values":"Vis"}}]}' })[0], 0); assert.equal(call('write', { file_path: 'a.css', content: '.lol-table { color: red }' })[0], 0);
  }), { timeoutMs: 30000 });
};
