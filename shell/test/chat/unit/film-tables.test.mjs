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
/** @returns {Promise<{status: number, body: string, policy: string, key: string}>} */
const get = (/** @type {string} */ base, /** @type {string} */ at, host = '', method = 'GET', dest = '') => new Promise((ok, no) => { const u = new URL(base); const req = http.request({ host: '127.0.0.1', port: u.port, path: at, method, headers: { host: host || u.host, ...(dest ? { 'sec-fetch-dest': dest } : {}) } }, (res) => { let body = ''; res.setEncoding('utf8'); res.on('data', (d) => { body += d; }); res.on('end', () => ok({ status: res.statusCode || 0, body, policy: String(res.headers['content-security-policy'] || ''), key: (/^lol;desc="(\w+)"$/.exec(String(res.headers['server-timing'] || '')) || [])[1] || '' })); }); req.on('error', no); req.end(); });
/** What a page that was just opened there is answered. @param {string} base @param {string} at */
const opened = async (base, at) => get(base, at.replace(/^\/lol-table\//, `/lol-table/${(await get(base, '/index.html', '', 'GET', 'iframe')).key}/`));

export default (/** @type {any} */ test) => {
  const { createTables, installTables, sound } = built('tables.js');
  /** A data folder with a film in it. @param {(l: any) => Promise<void> | void} body */
  const world = async (body) => {
    const data = fs.mkdtempSync(path.join(os.tmpdir(), 'lol-tables-test-')); const root = path.join(data, 'LOL Studio Projects'); const film = path.join(root, FILM); fs.mkdirSync(film, { recursive: true });
    const deps = { dataDir: () => data, projectsRoot: () => root, charts: () => require(path.join(SHELL, 'assets', 'agent-page', 'lol-chart.mjs')) }; const tables = createTables(deps); const said = /** @type {any[]} */ ([]); const was = [console.warn, console.error, console.log]; for (const k of /** @type {const} */ (['warn', 'error', 'log'])) console[k] = (...a) => { said.push(a.map(String).join(' ')); };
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

  test('tables: the film’s page gets its table; the network what the chart of that shot draws, and no name of a file; a file of the project never passes for one', async () => world(async (l) => {
    const studio = built('studio.js').createStudio({ ...l.deps, farm: () => null, runtime: () => null, emit: () => {}, tables: l.tables, lan: { host: '127.0.0.1', addresses: () => ['192.0.2.10'] }, pageLibs: path.join(SHELL, 'assets', 'agent-page') });
    try {
      const own = (await studio.serve(FILM)).url; const lan = (await studio.share(FILM, true)).urls[0]; const here = (/** @type {string} */ at) => opened(own, at); const there = (/** @type {string} */ at) => get(lan, at, new URL(lan).host); const at = '/lol-table/table-1.json';
      fs.mkdirSync(path.join(l.film, 'lol-table')); fs.writeFileSync(path.join(l.film, 'lol-table', 'table-1.json'), '{"rows":[["invented",9]]}'); fs.writeFileSync(path.join(l.film, 'index.html'), 'x');
      for (const p of [at, '/LOL-TABLE/table-1.json', '/lol-table/', '/lol-table', '/x/../lol-table/table-1.json', '/lol%2Dtable/table-1.json', '/lol-table%2Ftable-1.json']) assert.deepEqual([(await here(p)).status, (await there(p)).status], [404, 404], `${p}: no table here`);
      l.tables.add(FILM, 'table-1', TABLE); l.charts();
      const page = JSON.parse((await here(at)).body); assert.deepEqual(page, { id: 'table-1', name: TABLE.name, columns: TABLE.columns, rows: [[null, null, null], [null, null, null]] }, 'no chart yet: the columns, and no cell'); assert.equal((await there(at)).status, 404, 'a table that no chart uses is not on the network');
      l.charts({ table: 'table-1', kind: 'bars', names: 'Mois', values: 'Vis' }, { table: 'table-2', names: 'Élève', values: 'Vis' });
      assert.deepEqual(JSON.parse((await here(at)).body).rows, [[null, 'janvier', 212], [null, 'février', null]], 'the pupils are in no chart: not even the film’s page has them');
      const shared = await there(`${at}?shot=1&lang=fr`); assert.equal(shared.status, 200); assert.equal((shared.body.match(/janvier|février/g) || []).length, 1, 'one row has a number: the chart shows that one, and the other is not sent'); assert.ok(!/MARK-|Tom|Élève/.test(shared.body)); assert.deepEqual([JSON.parse(shared.body).drawn.figure.text, JSON.parse(shared.body).drawn.figure.of], ['212', 'janvier']);
      for (const q of ['', '?shot=0', '?shot=2', '?shot=9', '?shot=-1', '?shot=1.5', '?shot=x']) assert.equal((await there(`${at}${q}`)).status, 404, `${q}: a shot that has no chart of this table`);
      l.charts({ table: 'table-1', kind: 'bars', names: 'Élève', values: 'Vis' }); assert.deepEqual(JSON.parse((await here(at)).body).rows[0], ['MARK-PUPIL', null, 212], 'the list as it is now, at each request'); assert.match((await there(`${at}?shot=1`)).body, /MARK-PUPIL/);
      // Thirty rows, a chart that shows ten: the network gets those ten. A wrong column: nothing, not even the names of the others.
      l.tables.add(FILM, 'table-2', { name: 'x.csv', columns: [{ name: 'Ville', kind: 'names', unit: '' }, { name: 'Habitants', kind: 'number', unit: '' }], rows: Array.from({ length: 30 }, (_, i) => [`town-${i}`, 5000 + (i * 7919) % 30011]) }); l.charts({ table: 'table-2', kind: 'bars', names: 'Ville', values: 'Habitants' }, { table: 'table-2', kind: 'number', names: 'Ville', values: 'Habitants' }, { table: 'table-2', kind: 'bars', names: 'Ville', values: 'x' });
      const towns = async (/** @type {number} */ n) => ((await there(`/lol-table/table-2.json?shot=${n}&lang=en`)).body.match(/town-\d+/g) || []).length; assert.deepEqual([await towns(1), await towns(2), (await there('/lol-table/table-2.json?shot=3')).status, JSON.parse((await here('/lol-table/table-2.json?shot=1&lang=en')).body).rows.length], [10, 1, 404, 30]);
      fs.writeFileSync(path.join(l.film, 'film.json'), '{ half'); assert.equal((await there(at)).status, 404); assert.deepEqual([(await here('/lol-table/table-9.json')).status, (await here('/lol-table/..%2Ftable-1.json')).status, (await here('/index.html')).status], [404, 404, 200]);
      // The film's own page library is on the network too, so a film that is shared there plays; what calls the farm is not.
      assert.deepEqual([(await here('/lol-film.mjs')).status, (await there('/lol-film.mjs')).status, (await there('/lol-agent.mjs')).status], [200, 200, 404]);
    } finally { await studio.dispose(); }
  }));

  test('tables: the page of a film that has one asks its own server and nobody else, and runs no graph of the Computer; a film without one stays as it was', async () => world(async (l) => {
    let ran = 0; const studio = built('studio.js').createStudio({ ...l.deps, farm: () => null, runtime: () => null, emit: () => {}, tables: l.tables, lan: { host: '127.0.0.1', addresses: () => ['192.0.2.10'] }, pageLibs: path.join(SHELL, 'assets', 'agent-page'), pageAsks: (/** @type {string} */ _id, /** @type {any} */ _q, /** @type {any} */ res) => { ran += 1; res.writeHead(200).end(); } });
    try {
      const own = (await studio.serve(FILM)).url; const lan = (await studio.share(FILM, true)).urls[0]; fs.writeFileSync(path.join(l.film, 'index.html'), 'x'); fs.mkdirSync(path.join(l.film, 'shots', '01-a'), { recursive: true }); fs.writeFileSync(path.join(l.film, 'shots', '01-a', 'work.js'), 'x');
      const policies = async () => { const all = []; for (const at of ['/', '/shots/01-a/work.js', '/lol-film.mjs', '/film.json', '/none.html']) all.push((await get(own, at)).policy, (await get(lan, at, new URL(lan).host)).policy); return [...new Set(all)]; }; const graph = async () => (await get(own, '/lol-computer/run', '', 'POST')).status;
      l.charts(); assert.deepEqual([await policies(), await graph(), ran], [[''], 200, 1]);
      l.tables.add(FILM, 'table-1', TABLE); const [one, ...more] = await policies(); assert.deepEqual([more, await graph(), ran], [[], 403, 1]);
      const said = Object.fromEntries(one.split('; ').map((x) => [x.split(' ')[0], x.split(' ').slice(1)])); for (const k of ['default-src', 'script-src', 'style-src', 'connect-src', 'form-action']) assert.ok(said[k].every((/** @type {string} */ x) => ["'self'", 'data:', 'blob:', "'unsafe-inline'", "'unsafe-eval'"].includes(x)), k); assert.ok(one.includes(built('pageCheck.js').INSIDE), 'the page check knows this refusal by its words');
      l.tables.remove(FILM, 'table-1'); assert.deepEqual(await policies(), ['']); l.tables.mark(Buffer.from('CLIP')); fs.writeFileSync(path.join(l.film, 'shots', '01-a', 'clip.mp4'), 'CLIP'); assert.deepEqual([(await policies())[0] === one, await graph()], [true, 403], 'the table is taken out, a clip made of it is still there');
    } finally { await studio.dispose(); }
  }));

  test('tables: a page is given its tables as it opens, and none once it has given its key back: the program of a shot finds nothing to read; the next page, and the one beside it, have their own', async () => world(async (l) => {
    const studio = built('studio.js').createStudio({ ...l.deps, farm: () => null, runtime: () => null, emit: () => {}, tables: l.tables, lan: { host: '127.0.0.1', addresses: () => ['192.0.2.10'] }, pageLibs: path.join(SHELL, 'assets', 'agent-page') });
    try {
      const own = (await studio.serve(FILM)).url; const lan = (await studio.share(FILM, true)).urls[0]; fs.writeFileSync(path.join(l.film, 'index.html'), 'x'); const open = async (dest = 'iframe', at = '/') => (await get(own, at, '', 'GET', dest)).key; const ask = async (/** @type {string} */ key) => (await get(own, `/lol-table/${key}/table-1.json`)).status;
      assert.equal(await open(), '', 'a film without a table'); l.tables.add(FILM, 'table-1', TABLE); l.charts({ table: 'table-1', kind: 'bars', names: 'Mois', values: 'Vis' });
      const [one, beside, checked] = [await open(), await open(), await open('document', '/index.html')]; assert.equal(new Set([one, beside, checked, '']).size, 4); assert.deepEqual([await ask(one), await ask(one), await ask(beside), await ask(checked)], [200, 200, 200, 200], 'as many charts as it has');
      assert.equal((await get(own, `/lol-table/${one}/read`)).status, 204); assert.deepEqual([await ask(one), await ask(''), await ask('x'), (await get(own, '/lol-table/table-1.json')).status, await ask(beside)], [404, 404, 404, 404, 200]); assert.equal(await ask(await open()), 200, 'loaded again');
      for (const dest of ['empty', 'script', 'image', 'object', 'embed', 'worker', 'serviceworker']) assert.equal(await open(dest), '', `${dest}: a program that reads the page`); assert.equal((await get(lan, '/', new URL(lan).host)).key, '', 'the network gets what each chart draws, and no key');
      // In the page itself: no program of a shot is loaded before the key is given back.
      const page = fs.readFileSync(path.join(SHELL, 'assets', 'agent-page', 'lol-film.mjs'), 'utf8'); assert.match(page, /await ready\(\); const m = await import\(/); assert.equal((page.match(/await import\(new URL/g) || []).length, 1);
    } finally { await studio.dispose(); }
  }));

  test('tables: a ComfyQ card gets the whole table, from main and not by a call of the page', async () => world(async (l) => {
    l.tables.add(FILM, 'table-1', TABLE); l.charts(); assert.equal(await l.tables.text(FILM, 'table-1'), 'Élève\tMois\tVis\nMARK-PUPIL\tjanvier\t212\nTom\tfévrier\t', 'whole, whatever the charts show');
    assert.deepEqual([await l.tables.text(FILM, 'table-2'), await l.tables.text(FILM, '../table-1'), await l.tables.text('nowhere-abcd1234', 'table-1')], [null, null, null]);
    const doors = /** @type {string[]} */ ([]); installTables(l.tables, (/** @type {string} */ c) => { doors.push(c); }); assert.deepEqual(doors, ['lol:tables:of', 'lol:tables:add', 'lol:tables:remove', 'lol:tables:seen']);
  }));

  test('tables: what a card made of a table is known by its bytes: under another name, in a copy, with its line written again, it goes to no model', async () => world(async (l) => {
    const film = (/** @type {number} */ n) => Buffer.concat([Buffer.from([0, 0, 0, 24]), Buffer.from('ftypisom'), Buffer.alloc(200, n)]); const picture = (/** @type {number} */ n) => Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47, 13, 10, 26, 10]), Buffer.alloc(200, n)]);
    /** What ComfyQ gives, one after the other. */ const gives = [{ ext: 'mp4', bytes: film(1) }, { ext: 'png', bytes: picture(2) }, { ext: 'png', bytes: picture(3) }, { ext: 'mp4', bytes: film(4) }]; let made = 0; const memory = path.join(l.data, 'shot-jobs.json');
    const start = () => built('shotJobs.js').createShotJobs({ folder: async () => l.film, emit: () => {}, memory, everyMs: 1e6, tables: { ...l.tables, of: async () => [] }, makers: { comfyq: { start: async () => `job-${made}`, look: async () => ({ state: hold ? 'running' : 'made' }), take: async () => gives[made++], stop: async () => {} } } });
    let hold = false; let jobs = start(); const settle = async () => { for (let i = 0; i < 5; i += 1) { await jobs.look(); await new Promise((r) => setTimeout(r, 10)); } }; const size = { width: 1920, height: 1080, seconds: 4 };
    const book = async (/** @type {string} */ shot, /** @type {any} */ ask) => { assert.deepEqual(await jobs.make(FILM, shot, 'comfyq', { film: size, prompt: '', ...ask }), { ok: true }); await settle(); };
    const ofTable = { what: 'clip', card: { id: 'rows', settings: {}, files: {}, table: { key: 'data', id: 'table-1' } } };
    l.tables.add(FILM, 'table-1', TABLE); fs.mkdirSync(path.join(l.film, 'shots', '01-a'), { recursive: true }); const list = (/** @type {any[]} */ ...shots) => fs.writeFileSync(path.join(l.film, 'film.json'), JSON.stringify({ shots })); list({ id: '01-a' });
    const studio = built('studio.js').createStudio({ ...l.deps, farm: () => null, runtime: () => null, emit: () => {}, tables: l.tables, lan: { host: '127.0.0.1', addresses: () => ['192.0.2.10'] }, pageLibs: path.join(SHELL, 'assets', 'agent-page') });
    try {
      // Booked with its table, and landed after LlmOnLan was closed, the table taken out, and the line written again.
      hold = true; await book('01-a', ofTable); jobs.end(); hold = false; jobs = start(); l.tables.remove(FILM, 'table-1'); list({ id: '01-a', file: 'clip-1.mp4' }); await settle(); assert.equal(jobs.of(FILM)[0].file, 'clip-1.mp4'); jobs.took(FILM, '01-a'); l.tables.add(FILM, 'table-1', TABLE);
      await book('02-b', { what: 'picture', prompt: 'A bicycle.' }); jobs.took(FILM, '02-b');
      const own = (await studio.serve(FILM)).url; const lan = (await studio.share(FILM, true)).urls[0]; const here = async (/** @type {string} */ at) => (await opened(own, at)).status; const late = async (/** @type {string} */ at) => (await get(own, at)).status; const there = async (/** @type {string} */ at) => (await get(lan, at, new URL(lan).host)).status;
      const held = async (/** @type {string} */ at, why = '') => assert.deepEqual([await here(`/${at}`), await here(`/lol-table/${at}`), await late(`/lol-table/${at}`), await there(`/${at}`)], [403, 200, 404, 403], `${at} ${why}`); const free = async (/** @type {string} */ at) => assert.deepEqual([await here(`/${at}`), await here(`/lol-table/${at}`)], [200, 404], at);
      await held('shots/01-a/clip-1.mp4', 'refused where a program would look for it, given to lol-film.mjs'); await free('shots/02-b/picture-1.png'); await free('film.json');
      // The agent renames, moves, copies; the list says another maker, another name, or nothing.
      fs.mkdirSync(path.join(l.film, 'refs')); fs.mkdirSync(path.join(l.film, 'shots', '03-c')); fs.copyFileSync(path.join(l.film, 'shots', '01-a', 'clip-1.mp4'), path.join(l.film, 'refs', 'city.mp4')); fs.renameSync(path.join(l.film, 'shots', '01-a', 'clip-1.mp4'), path.join(l.film, 'shots', '03-c', 'mine.mp4'));
      for (const shots of [[{ id: '03-c', file: 'mine.mp4' }], [{ id: '03-c', maker: 'comfyq', file: 'mine.mp4', comfyq: { card: 'other' } }], [{ id: '03-c' }]]) { list(...shots); await held('shots/03-c/mine.mp4'); await held('refs/city.mp4').catch(async () => assert.deepEqual([await here('/refs/city.mp4'), await there('/refs/city.mp4')], [403, 404])); assert.equal(l.tables.seen(FILM), true); }
      // A picture made of one, and the clip that starts on it; the same picture given to a card.
      await book('03-c', { ...ofTable, what: 'picture' }); jobs.took(FILM, '03-c'); await held('shots/03-c/picture-1.png'); await book('03-c', { what: 'clip', prompt: 'It turns.', from: 'picture-1.png' }); jobs.took(FILM, '03-c'); await held('shots/03-c/clip-1.mp4');
      gives.push({ ext: 'mp4', bytes: film(5) }, { ext: 'mp4', bytes: film(6) }); await book('02-b', { what: 'clip', card: { id: 'turn', settings: {}, files: { image: 'shots/03-c/picture-1.png' } } }); jobs.took(FILM, '02-b'); await held('shots/02-b/clip-1.mp4'); await book('02-b', { what: 'clip', prompt: 'It turns.', from: 'picture-1.png' }); jobs.took(FILM, '02-b'); await free('shots/02-b/clip-2.mp4');
      // What EffectCraft starts from is that shot drawn again.
      const hand = built('handWork.js').createHandWork({ folder: async () => l.film, emit: () => {}, memory: path.join(l.data, 'hand.json'), everyMs: 1e6, tables: l.tables }); assert.deepEqual(await hand.base(FILM, '03-c', film(7)), { ok: true }); assert.deepEqual(await hand.base(FILM, '01-a', film(8)), { ok: true }); hand.stop(); await held('shots/03-c/shot.mp4'); await free('shots/01-a/shot.mp4');
      // The other roads to the model: the agent's own look at a file, the Computer's Image box, Annotate.
      const home = path.join(l.data, 'lol-studio', 'dsh'); fs.mkdirSync(home, { recursive: true }); const fence = path.join(home, 'fence.mjs'); fs.writeFileSync(fence, built('studio.js').FENCE_JS); const looks = (/** @type {string} */ file, tool = 'read_image') => spawnSync(process.execPath, [fence], { input: JSON.stringify({ hook_event_name: 'PreToolUse', tool_name: tool, tool_input: { file_path: file }, cwd: l.film }), env: { ...process.env, ELECTRON_RUN_AS_NODE: '1', CLAUDE_PROJECT_DIR: l.film }, encoding: 'utf8' }).status;
      fs.copyFileSync(path.join(l.film, 'shots', '03-c', 'picture-1.png'), path.join(l.film, 'refs', 'x.png')); assert.deepEqual([looks('shots/03-c/picture-1.png'), looks('refs/x.png'), looks('refs/x.png', 'read'), looks('shots/02-b/picture-1.png'), looks('film.json', 'read'), looks('refs/none.png')], [2, 2, 2, 0, 0, 0]);
      const api = built('projects.js').createProjectsApi({ rootDir: l.root, ofTable: l.tables.made }); assert.deepEqual([(await api.readBinary(FILM, 'refs/x.png')).code, (await api.readBinary(FILM, 'shots/02-b/picture-1.png')).ok], ['E_TABLE', true]);
      assert.equal(l.tables.seen('nowhere-abcd1234'), false); fs.mkdirSync(path.join(l.root, 'other-abcd1234')); assert.equal(l.tables.seen('other-abcd1234'), false);
      // The list of them cannot be read: a picture and a clip count as such, the rest of the film plays.
      fs.writeFileSync(path.join(l.data, 'lol-studio', 'made-of-tables'), 'half'); await held('shots/02-b/picture-1.png'); await free('film.json'); assert.deepEqual([looks('shots/02-b/picture-1.png'), looks('film.json', 'read'), l.tables.seen(FILM)], [2, 0, true]);
      const n = made; hold = false; await jobs.make(FILM, '03-c', 'comfyq', { film: size, prompt: '', ...ofTable }); gives.push({ ext: 'mp4', bytes: film(9) }, { ext: 'mp4', bytes: film(9) }); await settle(); assert.ok(made > n && !fs.existsSync(path.join(l.film, 'shots', '03-c', 'clip-2.mp4')), 'it cannot be written down: it does not land');
    } finally { jobs.end(); await studio.dispose(); }
  }), { timeoutMs: 30000 });

  test('tables: the agent’s tools do not reach them, and it writes no program that asks for one', async () => world((l) => {
    l.tables.add(FILM, 'table-1', TABLE); const file = path.join(l.at, 'table-1.json'); const fence = path.join(l.data, 'fence.mjs'); fs.writeFileSync(fence, built('studio.js').FENCE_JS);
    const call = (/** @type {string} */ tool, /** @type {any} */ args) => { const r = spawnSync(process.execPath, [fence], { input: JSON.stringify({ hook_event_name: 'PreToolUse', tool_name: tool, tool_input: args, cwd: l.film }), env: { ...process.env, ELECTRON_RUN_AS_NODE: '1', CLAUDE_PROJECT_DIR: l.film }, encoding: 'utf8' }); return [r.status, r.stderr]; };
    for (const [tool, args] of /** @type {[string, any][]} */ ([['read', { file_path: file }], ['read', { file_path: `../../lol-studio/tables/${FILM}/table-1.json` }], ['grep', { pattern: 'janvier', path: l.at }], ['grep', { pattern: 'janvier', path: l.data }], ['grep', { pattern: '.', path: '../..' }], ['glob', { pattern: '../../lol-studio/**' }], ['glob', { pattern: '*', path: l.at }], ['list', { path: path.join(l.data, 'lol-studio') }], ['write', { file_path: file, content: '{}' }]])) assert.equal(call(tool, args)[0], 2, `${tool} ${JSON.stringify(args)}`);
    for (const [tool, args] of /** @type {[string, any][]} */ ([['write', { file_path: 'shots/01-a/shot.mjs', content: "const t = await (await fetch('/lol-table/table-1.json')).json();" }], ['edit', { file_path: 'look.mjs', old_string: 'x', new_string: 'fetch(`${origin}/LOL-table/${id}.json`)' }], ['write', { file_path: 'shots/01-a/scene.py', content: 'bpy.data.texts.load("C:\\\\x\\\\lol-studio\\\\tables\\\\t")' }]])) { const [code, why] = call(tool, args); assert.equal(code, 2); assert.match(String(why), /a chart is a line of film\.json/); }
    assert.equal(call('write', { file_path: 'film.json', content: '{"shots":[{"id":"01-a","chart":{"table":"table-1","kind":"bars","names":"Mois","values":"Vis"}}]}' })[0], 0); assert.equal(call('write', { file_path: 'a.css', content: '.lol-table { color: red }' })[0], 0);
  }), { timeoutMs: 30000 });
};
