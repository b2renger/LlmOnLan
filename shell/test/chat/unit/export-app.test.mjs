// @ts-check
// "Export as an app…" (docs/plans/EXPORT_PROJECT_PLAN.md): which files leave and which stay, what of a graph leaves, the engine's
// files, the folder that is written; and the small server of the app, whose doors answer a hostile request as the Preview's do.
// The app itself, running a graph in a page, is in the harness (k69).
import assert from 'node:assert/strict';
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { leaving, lost } from '../../../renderer/chat/graph/outside.mjs';
import { graphsOf } from '../../../renderer/chat/ui/export-app.mjs';
import { toolOf } from '../../../renderer/chat/graph/publish.mjs';
import { normaliseDoc } from '../../../renderer/chat/graph/model.mjs';
import { specMap } from '../../../renderer/chat/graph/parts/index.mjs';
import { check, createApp, readSettings } from '../../../assets/export-app/server.mjs';

const require = createRequire(import.meta.url);
const SHELL = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', '..', '..');
const X = require(path.join(SHELL, 'build', 'main', 'exportApp.js'));
const S = require(path.join(SHELL, 'build', 'main', 'studio.js'));
const { removeTree } = require(path.join(SHELL, 'build', 'main', 'removeTree.js'));   // never rmSync: Electron's goes through a link
const { pageGraphs } = require(path.join(SHELL, 'build', 'main', 'pageGraphs.js'));
const ID = 'demo-abcd1234';
const specs = specMap();

/** A project on the disk. @param {Record<string, string>} files */
function project(files) {
  const top = fs.mkdtempSync(path.join(os.tmpdir(), 'lol-export-'));
  const dir = path.join(top, 'projects', ID);
  for (const [rel, body] of Object.entries({ 'project.json': '{"name":"Demo"}', ...files })) { fs.mkdirSync(path.dirname(path.join(dir, rel)), { recursive: true }); fs.writeFileSync(path.join(dir, rel), body); }
  return { top, dir, root: path.join(top, 'projects'), done: () => removeTree(top) };
}
const paths = (/** @type {any[]} */ list) => list.map((f) => f.path).sort();

const part = (/** @type {string} */ id, /** @type {string} */ type, settings = {}) => ({ id, type, x: 0, y: 0, w: 200, h: 100, settings, state: 'done', value: { kind: 'text', data: `PRIVATE answer of ${id}` }, error: null, stats: null });
const wire = (/** @type {string} */ from, /** @type {string} */ to, port = 'in') => ({ id: `${from}-${to}`, from, to, port, label: '', back: false });
/** photo → ask → shown; the ask also feeds a voice; a web page feeds the ask when `web`; a memo nothing reads. */
const graph = (web = false) => ({
  id: 'g1', threadId: null, title: 'Caption', createdAt: 5, updatedAt: 9, rev: 3, view: { x: 0, y: 0, zoom: 1 },
  parts: [part('photo', 'image', { dataUrl: 'data:image/png;base64,PRIVATE', name: 'PRIVATE.png', w: 9, h: 9 }), part('tone', 'note', { text: 'kind' }), part('ask', 'ask', { instruction: 'Describe.' }), part('shown', 'preview', { mode: 'markdown' }),
    part('voice', 'speak', {}), part('memo', 'note', { text: 'PRIVATE memo' }), ...(web ? [part('web', 'fetch', { url: 'http://PRIVATE.example/' })] : [])],
  wires: [wire('photo', 'ask'), wire('tone', 'ask'), wire('ask', 'shown', 'content'), wire('ask', 'voice'), ...(web ? [wire('web', 'ask')] : [])],
  settings: { publish: { on: true, name: 'Caption', what: '', inputs: [{ part: 'photo', name: 'photo' }], outputs: [{ part: 'shown', name: 'caption' }] }, other: 'PRIVATE' },
});

/** One request, its path sent as it is written. @returns {Promise<{status: number, body: string, headers: any}>} */
const ask = (/** @type {number} */ port, /** @type {string} */ at, /** @type {any} */ o = {}) => new Promise((ok, bad) => {
  const r = http.request({ host: '127.0.0.1', port, path: at, method: o.method || 'GET', headers: { host: `127.0.0.1:${port}`, ...o.headers } }, (a) => { let body = ''; a.setEncoding('utf8').on('data', (c) => { body += c; }).on('end', () => ok({ status: a.statusCode || 0, body, headers: a.headers })); });
  r.on('error', bad); r.end(o.body);
});
const listen = (/** @type {any} */ server) => new Promise((ok) => { server.listen(0, '127.0.0.1', () => ok(server.address().port)); });

export default (/** @type {any} */ test) => {
  test('a graph leaves with the boxes its outputs are made from, and nothing a person put in to try it', () => {
    const out = leaving(graph(), specs);
    assert.deepEqual(out.parts.map((/** @type {any} */ p) => p.id), ['photo', 'tone', 'ask', 'shown']);
    assert.ok(!JSON.stringify(out).includes('PRIVATE'), 'no answer, no memo, not the photo it was tried with');
    const back = normaliseDoc(out, { specs });
    assert.deepEqual(back.dropped, []);
    assert.deepEqual(toolOf(back.doc, specs).inputs, toolOf(graph(), specs).inputs, 'the same names for the page');
    assert.deepEqual(toolOf(back.doc, specs).outputs, toolOf(graph(), specs).outputs);
  });

  // Publish proposes no Image box that holds a picture, so it is no way in: the picture leaves, and the sheet said that it stays (review, 2027-01-01).
  test('what a person put in a box that the page does not fill goes with the graph, and the export names it', async () => {
    const g = { ...graph(), parts: [part('q', 'note', { text: 'Is Lea on it?' }), part('p', 'image', { dataUrl: 'data:image/png;base64,MINE', name: 'Lea at school.png', w: 9, h: 9 }), part('pasted', 'image', { dataUrl: 'data:image/png;base64,MINE', name: '', w: 9, h: 9 }),
      part('given', 'note', { text: 'PRIVATE: what it was tried with' }), part('ask', 'ask', { instruction: 'Describe.' }), part('fed', 'note', { text: 'typed before the arrow' }), part('blank', 'note', { text: ' ' }), part('shown', 'preview', { mode: 'markdown' }), part('memo', 'note', { text: 'PRIVATE memo' })],
    wires: [wire('q', 'ask'), wire('p', 'ask'), wire('pasted', 'ask'), wire('given', 'ask'), wire('blank', 'ask'), wire('ask', 'fed'), wire('fed', 'shown', 'content')],
    settings: { publish: { on: true, name: 'Caption', what: '', inputs: [{ part: 'given', name: 'text' }], outputs: [{ part: 'shown', name: 'caption' }] } } };
    const app = { repo: { listGraphs: async () => [g], kvGet: async (/** @type {string} */ _k, /** @type {any} */ or) => or } };
    const out = await graphsOf(app, ID, { asks: true, words: ['caption'] }); const gone = JSON.stringify(out.graphs);
    assert.ok(gone.includes('base64,MINE') && gone.includes('Lea at school.png') && gone.includes('typed before the arrow') && !gone.includes('PRIVATE'), 'a graph may need a picture or a text that does not change: it is not emptied');
    assert.deepEqual(out.filled, ['Text: Is Lea on it?', 'Image: Lea at school.png', 'Image', 'Text: typed before the arrow'].map((box) => ({ graph: 'Caption', box })));
    assert.deepEqual((await graphsOf({ repo: { ...app.repo, listGraphs: async () => [graph()] } }, ID, { asks: true, words: ['caption'] })).filled, [{ graph: 'Caption', box: 'Text: kind' }], 'the photo that the page gives is not one of them');
  });

  test('a box that does not work outside is named, whether an answer needs it or not; its settings stay', () => {
    assert.deepEqual(lost(graph(true), specs).map((x) => [x.part.id, x.stops]), [['voice', false], ['web', true]]);
    const out = leaving(graph(true), specs);
    assert.deepEqual(out.parts.find((/** @type {any} */ p) => p.id === 'web').settings, {}, 'no address');
    // An Agent box with a folder of documents (EXPLORE_DOCUMENTS_PLAN step 2): named, and not even the folder's name leaves.
    const g = graph(); g.parts.push(part('agent', 'agent', { task: 'PRIVATE task', folder: 'PRIVATE folder' })); g.wires.push(wire('agent', 'ask'));
    assert.deepEqual(lost(g, specs).map((x) => [x.part.id, x.stops]), [['voice', false], ['agent', true]]); assert.ok(!JSON.stringify(leaving(g, specs)).includes('PRIVATE'));
  });

  test('a way in that no answer is made from stays one: the page gives it, and would be refused', () => {
    const g = graph(); g.parts.push(part('name', 'note', { text: 'PRIVATE name' })); g.wires.push(wire('name', 'voice'));
    g.settings.publish.inputs.push({ part: 'name', name: 'name' });
    const out = leaving(g, specs);
    assert.deepEqual(toolOf(normaliseDoc(out, { specs }).doc, specs).inputs.map((/** @type {any} */ x) => x.name), ['photo', 'name']);
    assert.ok(!JSON.stringify(out).includes('PRIVATE'));
  });

  test('what leaves is what the page leads to, file by file; the rest is shown, and stays', async () => {
    const p = project({
      'index.html': '<link rel="stylesheet" href="css/a.css?v=2"><img src=img/one.png><script type="importmap">{"imports":{"tools/":"./js/tools/","three":"./vendor/three/three.module.js"}}</script><script type="module" src="./js/main.mjs"></script><a href="sub/">more</a>',
      'css/a.css': '@import "b.css"; body { background: url(../img/two.png) }', 'css/b.css': 'p { color: red }',
      'js/main.mjs': "import { x } from 'tools/x.mjs'; import * as T from 'three'; import { run } from '/lol-computer.mjs'; import '/lol-agent.mjs';\nconst GRAPH = 'caption_my_photo'; fetch('data/list.json'); for (let i = 0; i < 3; i += 1) load(`img/n${i}.png`); const s = 'https://cdn.example.com/x.js'; fetch('refs/given.png'); fetch('keys.json'); const up = '../../outside.json';",
      'js/tools/x.mjs': 'export const x = 1;', 'data/list.json': '["img/three.png"]', 'sub/index.html': 'hello',
      'img/one.png': '1', 'img/two.png': '2', 'img/three.png': '3', 'img/n0.png': 'n',
      'passwords.txt': 'PRIVATE', 'notes.md': 'PRIVATE', '.env': 'PRIVATE', '.gitignore': 'keys.json\nbig/\n', 'keys.json': 'PRIVATE', 'big/x.txt': 'PRIVATE', 'refs/given.png': 'PRIVATE', 'refs/other.txt': 'PRIVATE',
      '.git/config': 'PRIVATE', 'node_modules/a/index.js': 'PRIVATE', '../outside.json': 'PRIVATE',
    });
    try {
      const plan = await X.pagePlan(p.root, ID, { three: path.join(SHELL, 'assets', 'three-r187') });
      assert.deepEqual(paths(plan.copy), ['css/a.css', 'css/b.css', 'data/list.json', 'img/one.png', 'img/three.png', 'img/two.png', 'index.html', 'js/main.mjs', 'js/tools/x.mjs', 'sub/index.html', 'vendor/three/LICENSE', 'vendor/three/three.core.js', 'vendor/three/three.module.js']);
      assert.deepEqual(plan.refused, [{ path: 'refs/given.png', why: 'refs' }, { path: 'keys.json', why: 'ignored' }]);
      assert.deepEqual(paths(plan.others), ['img/n0.png', 'notes.md', 'passwords.txt'], 'a name a program makes up is not seen: a person ticks it');
      assert.deepEqual([plan.ours, plan.sites, plan.asks, plan.words.includes('caption_my_photo')], [['/lol-agent.mjs'], ['cdn.example.com'], true, true]);
    } finally { p.done(); }
  });

  test('a file is judged as the disk has it: other capitals, or a link, do not take out what stays', async () => {
    const p = project({ 'index.html': "fetch('project.json'); fetch('Project.JSON'); fetch('.gitignore'); fetch('KEYS.json'); fetch('pics/given.png'); fetch('hist/config')", '.gitignore': 'keys.json\n', 'keys.json': 'PRIVATE', 'refs/given.png': 'PRIVATE', '.git/config': 'PRIVATE' });
    const links = [['refs', 'pics'], ['.git', 'hist']].map(([to, at]) => { fs.symlinkSync(path.join(p.dir, to), path.join(p.dir, at), 'junction'); return path.join(p.dir, at); });
    try {
      const plan = await X.pagePlan(p.root, ID);
      assert.deepEqual([paths(plan.copy), plan.others], [['index.html'], []]);
      assert.deepEqual(plan.refused.filter((/** @type {any} */ f) => f.why === 'refs'), [{ path: 'pics/given.png', why: 'refs' }]);
    } finally { for (const l of links) fs.unlinkSync(l); p.done(); }
  });

  test('a link of the project that leads out of it is not followed', async () => {
    const p = project({ 'index.html': '<script src="out/secret.js"></script>' });
    try {
      fs.mkdirSync(path.join(p.top, 'elsewhere')); fs.writeFileSync(path.join(p.top, 'elsewhere', 'secret.js'), 'PRIVATE');
      fs.symlinkSync(path.join(p.top, 'elsewhere'), path.join(p.dir, 'out'), 'junction');
      const plan = await X.pagePlan(p.root, ID);
      assert.deepEqual([paths(plan.copy), plan.others], [['index.html'], []]);
    } finally { fs.unlinkSync(path.join(p.dir, 'out')); p.done(); }
  });

  /** `file` is held by another program while `fn` works. @param {string} file @param {() => Promise<any>} fn */
  const held = async (file, fn) => {
    const was = [fs.readFileSync, fs.promises.readFile]; const busy = (/** @type {any} */ f) => { if (path.resolve(String(f)) === path.resolve(file)) throw Object.assign(new Error(`EBUSY: resource busy or locked, open '${f}'`), { code: 'EBUSY' }); };
    /** @type {any} */ (fs).readFileSync = (/** @type {any} */ f, /** @type {any[]} */ ...o) => { busy(f); return /** @type {any} */ (was[0])(f, ...o); }; /** @type {any} */ (fs.promises).readFile = async (/** @type {any} */ f, /** @type {any[]} */ ...o) => { busy(f); return /** @type {any} */ (was[1]).call(fs.promises, f, ...o); };
    try { return await fn(); } finally { /** @type {any} */ (fs).readFileSync = was[0]; /** @type {any} */ (fs.promises).readFile = was[1]; }
  };

  test('a .gitignore that another program holds stops the export: what it keeps out is not known then', async () => {
    const p = project({ 'index.html': "fetch('keys.json'); fetch('data/marks.csv')", '.gitignore': 'keys.json\n', 'keys.json': 'PRIVATE', 'data/.gitignore': 'marks.csv\n', 'data/marks.csv': 'PRIVATE' });
    const api = X.createExport({ projectsRoot: () => p.root, appPath: SHELL, name: async () => 'Demo', pick: async () => null, reveal() {} });
    try {
      assert.deepEqual([paths((await api.plan(ID)).copy), paths((await api.plan(ID)).refused)], [['index.html'], ['data/marks.csv', 'keys.json']]);
      for (const at of ['.gitignore', 'data/.gitignore']) {
        const r = await held(path.join(p.dir, at), () => api.plan(ID));
        assert.deepEqual([r.ok, r.message], [false, 'The project could not be read: another program holds a file.'], `${at}: ${JSON.stringify(r)}`);
      }
    } finally { p.done(); }
  });

  // A Mac often writes é as two signs in the name of a file; typed in .gitignore it is one. The same name to a person, and to a Mac's disk.
  test('what .gitignore keeps out stays, in either way of writing an accent', async () => {
    const [one, two] = ['NFC', 'NFD'].map((form) => 'élèves.csv'.normalize(form));
    for (const line of [one, two]) for (const name of [one, two]) {
      const plan = async (/** @type {string} */ rules) => { const p = project({ 'index.html': `fetch('${name}')`, '.gitignore': rules, [name]: 'x', 'other.csv': 'x' }); try { return await X.pagePlan(p.root, ID); } finally { p.done(); } };
      const out = await plan(`${line}\n`); assert.deepEqual([paths(out.copy), paths(out.others)], [['index.html'], ['other.csv']]);
      const but = await plan(`*.csv\n!${line}\n`); assert.deepEqual([paths(but.copy), paths(but.others)], [['index.html', name].sort(), []], 'an exception lets it go');
    }
  });

  test('every other file of the project can be ticked, however many; one the page names in other capitals goes, and is not also among those that stay', async () => {
    const p = project({ 'index.html': '<img src="Photo.PNG">', 'photo.png': 'x', ...Object.fromEntries(Array.from({ length: 340 }, (_, i) => [`img/n${i}.png`, 'x'])) });
    try {
      const plan = await X.pagePlan(p.root, ID); assert.equal(plan.others.filter((/** @type {any} */ f) => f.path.startsWith('img/')).length, 340);
      if (!fs.existsSync(path.join(p.dir, 'Photo.PNG'))) return;   // a disk where these are two names: the page shows no picture here either
      assert.deepEqual([paths(plan.copy), plan.others.some((/** @type {any} */ f) => f.path === 'photo.png')], [['Photo.PNG', 'index.html'], false], 'under the name the page says: the other computer may tell them apart');
    } finally { p.done(); }
  });

  test('a folder of the project replaced by a link while the window is open: nothing of where it leads is copied', async () => {
    const p = project({ 'index.html': "fetch('data/list.json')", 'data/list.json': '[]' }); const data = path.join(p.dir, 'data');
    const into = path.join(p.top, 'Desktop'); const out = path.join(p.top, 'elsewhere'); fs.mkdirSync(into); fs.mkdirSync(out); fs.writeFileSync(path.join(out, 'list.json'), 'PRIVATE');
    const api = X.createExport({ projectsRoot: () => p.root, appPath: SHELL, name: async () => 'Demo', pick: async () => { fs.renameSync(data, `${data}-was`); fs.symlinkSync(out, data, 'junction'); return into; }, reveal() {} });
    try {
      const r = await api.write(ID, { files: ['index.html', 'data/list.json'], graphs: [], address: 'http://127.0.0.1:11434/v1', model: 'm' });
      assert.deepEqual([r.ok, fs.readdirSync(into)], [false, []]); assert.match(r.message, /changed since this list/);
    } finally { if (fs.lstatSync(data).isSymbolicLink()) fs.unlinkSync(data); p.done(); }
  });

  // Windows keeps con, aux, nul, com1… for its devices. Node makes such a folder; the Explorer neither opens nor copies it (Windows 11, 2027-01-01).
  test('a project named as a device of Windows gives a folder that opens', () => {
    const top = fs.mkdtempSync(path.join(os.tmpdir(), 'lol-export-'));
    try { for (const [name, want] of [['Con', 'con-app'], ['AUX', 'aux-app'], ['nul', 'nul-app'], ['COM1', 'com1-app'], ['Con', 'con-app-2'], ['Concert', 'concert']]) assert.equal(path.basename(X.writeApp(top, name, new Map([['start.cmd', 'x']]))), want); } finally { removeTree(top); }
  });

  test('the folder: a new one each time, the same engine as here, every licence, no key; and only the list that was seen', async () => {
    const p = project({ 'index.html': "<script type=module>import '/lol-computer.mjs'</script>", 'more.txt': 'ticked' });
    const into = path.join(p.top, 'Desktop'); fs.mkdirSync(into);
    /** @type {any} */ let picked = into; /** @type {string[]} */ const shown = [];
    const api = X.createExport({ projectsRoot: () => p.root, appPath: SHELL, name: async () => 'Été à la plage', pick: async () => picked, reveal: (/** @type {string} */ d) => shown.push(d) });
    const o = { files: ['index.html', 'more.txt'], graphs: [{ name: 'graph_caption', doc: leaving(graph(), specs) }], address: 'http://127.0.0.1:11434/v1', model: 'gemma4:e4b' };
    try {
      const made = await api.write(ID, o);
      assert.deepEqual([made.ok, made.folder], [true, 'ete-a-la-plage'], JSON.stringify(made));
      assert.equal((await api.write(ID, o)).folder, 'ete-a-la-plage-2', 'never over one that is there');
      const dir = path.join(into, 'ete-a-la-plage'); assert.deepEqual(shown[0], dir);
      const has = (/** @type {string} */ rel) => fs.readFileSync(path.join(dir, rel), 'utf8');
      assert.deepEqual(fs.readdirSync(dir).sort(), ['LICENSES', 'README.md', 'engine', 'graphs', 'page', 'server.mjs', 'settings.json', 'start.cmd', 'start.command']);
      assert.deepEqual(fs.readdirSync(path.join(dir, 'page')).sort(), ['index.html', 'more.txt']);
      const s = JSON.parse(has('settings.json')); assert.deepEqual([s.name, s.model, s.key, s.network, s.port >= 1024 && s.port < 65536], ['Été à la plage', 'gemma4:e4b', '', false, true]);
      assert.deepEqual(fs.readdirSync(path.join(dir, 'LICENSES')).sort(), ['LlmOnLan.txt', 'd3.txt', 'matter.txt', 'p5.txt', 'three.txt']);
      assert.match(has('LICENSES/p5.txt'), /GNU LESSER GENERAL PUBLIC LICENSE/i);
      assert.equal(has('engine/chat/graph/runner.mjs'), fs.readFileSync(path.join(SHELL, 'renderer/chat/graph/runner.mjs'), 'utf8'));
      assert.equal(has('engine/chat/sandbox/lib/p5.min.js'), fs.readFileSync(path.join(SHELL, 'renderer/chat/sandbox/lib/p5.min.js'), 'utf8'));
      assert.match(has('start.cmd'), /^@echo off\r\n/); assert.ok(!has('start.command').includes('\r'));
      const readme = has('README.md'); assert.match(readme, /ollama pull gemma4:e4b/); assert.ok(!/<!--|\{\w+\}|LlmOnLan farm, at/.test(readme), readme);
      assert.ok(!/api key|openai|paid/i.test(readme), 'no paid service is offered');

      for (const [files, why] of [[['index.html', 'project.json'], 'the app\'s own'], [['index.html', '../../outside.txt'], 'out of it'], [['more.txt'], 'a page that changed']]) {
        assert.match((await api.write(ID, { ...o, files })).message, /changed since this list/, String(why));
      }
      assert.match((await api.write(ID, { ...o, address: 'https://api.example.com/v1' })).message, /begin with http:/);
      assert.match((await api.write(ID, { ...o, model: 'gemma4:31b-cloud' })).message, /cloud/);
      picked = p.dir; assert.match((await api.write(ID, o)).message, /outside your LOL Vibe projects/);
      picked = null; assert.equal((await api.write(ID, o)).code, 'E_CANCEL');
      assert.deepEqual(fs.readdirSync(into).sort(), ['ete-a-la-plage', 'ete-a-la-plage-2'], 'a refusal writes nothing');
      picked = path.join(into, 'gone', 'further'); const gone = await api.write(ID, o); assert.equal(gone.message, 'The app could not be written: a file or a folder is not there any more.', 'a sentence, and never the path');
      assert.match((await api.write(ID, { ...o, address: 'my farm' })).message, /begin with http:/);
      // A disk that keeps no such bit (a USB stick on some systems): the app is there all the same.
      const real = fs.chmodSync; picked = into; fs.chmodSync = () => { throw Object.assign(new Error('EPERM: chmod'), { code: 'EPERM' }); };
      try { assert.equal((await api.write(ID, o)).folder, 'ete-a-la-plage-3'); } finally { fs.chmodSync = real; }
      fs.writeFileSync(path.join(p.dir, 'film.json'), '{}'); assert.match((await api.plan(ID)).message, /film/);
    } finally { p.done(); }
  });

  test('a page without a graph takes no engine, and its README speaks of no AI', async () => {
    const p = project({ 'index.html': 'hello' });
    try {
      const files = await X.appFiles({ projectsRoot: () => p.root, appPath: SHELL }, ID, 'Poster', { files: ['index.html'], graphs: [], address: 'http://127.0.0.1:11434/v1', model: 'gemma4:e4b' });
      assert.deepEqual([...files.keys()].sort(), ['LICENSES/LlmOnLan.txt', 'README.md', 'page/index.html', 'server.mjs', 'settings.json', 'start.cmd', 'start.command']);
      assert.ok(!/ollama|farm/i.test(String(files.get('README.md')).replace(/LlmOnLan/g, '')), String(files.get('README.md')));
    } finally { p.done(); }
  });

  test('a page with the project\'s own p5.js takes it with its licence, and needs no site', async () => {
    const p = project({ 'index.html': '<script src="vendor/p5/p5.min.js"></script><script src="sketch.js"></script>', 'sketch.js': 'function setup() { createCanvas(100, 100); }' });
    try {
      const deps = { projectsRoot: () => p.root, appPath: SHELL }; const plan = await X.createExport({ ...deps, name: async () => 'Sketch', pick: async () => null, reveal: () => {} }).plan(ID);
      assert.deepEqual([paths(plan.copy), plan.sites, plan.ours], [['index.html', 'sketch.js', 'vendor/p5/LICENSE', 'vendor/p5/p5.min.js'], [], []]);
      const files = await X.appFiles(deps, ID, 'Sketch', { files: paths(plan.copy), graphs: [], address: 'http://127.0.0.1:11434/v1', model: 'm' });
      assert.ok(files.has('page/vendor/p5/p5.min.js') && /GNU LESSER/i.test(String(files.get('LICENSES/p5.txt'))));
    } finally { p.done(); }
  });

  test('the engine: every module it leads to is a file of ours, and the licence is the repository\'s', () => {
    const chat = path.join(SHELL, 'renderer', 'chat'); const files = X.engineFiles(chat);
    assert.ok(files.length > 100 && files.includes('app/ask.mjs') && files.includes('sandbox/runner.html') && files.includes('css/sandbox.css') && files.includes('sandbox/lib/p5.LICENSE.txt'), `${files.length}`);
    for (const f of files) assert.ok(fs.existsSync(path.join(chat, f)), f);
    assert.equal(fs.readFileSync(path.join(SHELL, 'assets', 'export-app', 'LICENSE'), 'utf8').replace(/\r/g, ''), fs.readFileSync(path.join(SHELL, '..', 'LICENSE'), 'utf8').replace(/\r/g, ''));
  });

  // What a stranger could try, asked of the app's server AND of the Preview's in LlmOnLan: one list, so that neither door is the weaker.
  test('the doors: a hostile request gets the same refusal as at the Preview', async () => {
    const p = project({ 'index.html': 'the page', 'a.txt': 'a', '../secret.txt': 'PRIVATE' });
    const app = path.join(p.top, 'app'); fs.mkdirSync(path.join(app, 'page'), { recursive: true }); fs.mkdirSync(path.join(app, 'elsewhere'));
    for (const [rel, body] of [['page/index.html', 'the page'], ['page/a.txt', 'a'], ['settings.json', '{"key":"PRIVATE"}'], ['secret.txt', 'PRIVATE'], ['elsewhere/x.txt', 'PRIVATE']]) fs.writeFileSync(path.join(app, rel), body);
    fs.symlinkSync(path.join(app, 'elsewhere'), path.join(app, 'page', 'out'), 'junction'); fs.symlinkSync(path.join(app, 'elsewhere'), path.join(p.dir, 'out'), 'junction');
    const pages = pageGraphs(() => {});
    const studio = S.createStudio({ dataDir: () => p.top, projectsRoot: () => p.root, farm: () => null, runtime: () => null, emit: () => {}, pageLibs: path.join(SHELL, 'assets', 'agent-page'), pageAsks: pages.handle });
    const server = createApp(app, { name: 'x', address: 'http://127.0.0.1:9/v1', model: 'm', key: 'PRIVATE', port: 0, network: false });
    try {
      const served = await studio.serve(ID); const here = Number(new URL(served.url).port); const there = await listen(server);
      const json = { 'content-type': 'application/json' };
      for (const [port, door, whose] of /** @type {[number, string, string]} */ ([[here, '/lol-computer/run', 'the Preview'], [there, '/lol-ai/chat/completions', 'the app']])) {
        const own = { origin: `http://127.0.0.1:${port}`, ...json };
        /** @type {[number, string, any?][]} */ const table = [
          [200, '/'], [200, '/a.txt'], [200, '/a.txt?x=1'], [200, '/a.txt', { method: 'HEAD' }], [200, '/', { headers: { host: `localhost:${port}` } }],
          [403, '/', { headers: { host: `evil.example:${port}` } }], [403, '/', { headers: { host: '127.0.0.1' } }], [403, '/', { headers: { host: `192.168.1.20:${port}` } }],
          [404, '/../settings.json'], [404, '/..%2fsettings.json'], [404, '/%2e%2e/settings.json'], [404, '/..%5csettings.json'], [404, '/..\\settings.json'], [404, '/settings.json'], [404, '/../secret.txt'], [404, '/%2e%2e%2fsecret.txt'],
          [404, '/out/x.txt'], [404, '/.git/config'], [404, '/a.txt::$DATA'], [404, '/a.txt%00.html'], [404, '/a.txt.'], [404, '/c:/windows/win.ini'], [404, '//c:/windows/win.ini'], [404, '/nothing.html'],
          [405, '/', { method: 'PUT', body: 'x' }], [405, '/a.txt', { method: 'DELETE' }], [405, '/', { method: 'POST', headers: own, body: '{}' }],
          [403, door, { method: 'POST', headers: json, body: '{}' }], [403, door, { method: 'POST', headers: { ...own, origin: 'http://evil.example' }, body: '{}' }], [403, door, { method: 'POST', headers: { ...own, origin: 'null' }, body: '{}' }],
          [403, door, { method: 'POST', headers: { ...own, origin: `http://localhost:${port}` }, body: '{}' }], [403, door, { method: 'POST', headers: { ...own, host: `evil.example:${port}`, origin: `http://evil.example:${port}` }, body: '{}' }],
          [415, door, { method: 'POST', headers: { ...own, 'content-type': 'text/plain' }, body: '{}' }], [400, door, { method: 'POST', headers: own, body: '{' }], [413, door, { method: 'POST', headers: own, body: `"${'x'.repeat(25 * 1024 * 1024)}"` }],
        ];
        for (const [want, at, o] of table) {
          const r = await ask(port, at, o);
          assert.equal(r.status, want, `${whose}: ${o ? JSON.stringify(o).slice(0, 160) : ''} ${at}`);
          assert.ok(!r.body.includes('PRIVATE'), `${whose} gave ${at}`);
        }
        assert.equal((await ask(port, '/')).headers['x-content-type-options'], 'nosniff');
        assert.equal((await ask(port, '/')).headers['access-control-allow-origin'], undefined, 'no other site may read an answer');
      }
    } finally { await studio.dispose?.(); server.close(); for (const d of [path.join(app, 'page', 'out'), path.join(p.dir, 'out')]) fs.unlinkSync(d); p.done(); }
  });

  test('a question goes to the AI of settings.json with its model and its key, and the page learns neither; a wrong one is said in a sentence', async () => {
    /** @type {any[]} */ const got = []; let kind = 'ollama';
    const ai = http.createServer((q, r) => {
      let t = ''; q.on('data', (c) => { t += c; }).on('end', () => {
        if (q.url === '/api/version') { r.writeHead(kind === 'ollama' ? 200 : 404).end('{}'); return; }
        if (q.url === '/v1/models') { r.end('{"data":[{"id":"small:latest"}]}'); return; }
        const b = JSON.parse(t); got.push({ headers: q.headers, body: b, url: q.url });
        if (b.model === 'absent') { r.writeHead(404, { 'content-type': 'application/json' }).end('{"error":{"message":"model absent not found"}}'); return; }
        if (b.model === 'moved') { r.writeHead(302, { location: 'http://evil.example/' }).end(); return; }
        r.writeHead(200, { 'content-type': 'text/event-stream' }); r.write('data: one\n\n'); setTimeout(() => r.end('data: [DONE]\n\n'), 20);
      });
    });
    const at = await listen(ai); const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'lol-export-'));
    const s = { name: 'x', address: `http://127.0.0.1:${at}/v1`, model: 'small', key: 'SECRET', port: 0, network: false }; const server = createApp(dir, s); const port = await listen(server);
    const say = (/** @type {any} */ body) => ask(port, '/lol-ai/chat/completions', { method: 'POST', headers: { origin: `http://127.0.0.1:${port}`, 'content-type': 'application/json', cookie: 'c=1' }, body: JSON.stringify(body) });
    try {
      const r = await say({ model: 'ai', messages: [], think: false }); assert.deepEqual([r.status, r.body], [200, 'data: one\n\ndata: [DONE]\n\n']);
      assert.deepEqual([got[0].url, got[0].body.model, got[0].body.reasoning_effort, got[0].headers.authorization, got[0].headers.cookie, got[0].headers.origin], ['/v1/chat/completions', 'small', 'none', 'Bearer SECRET', undefined, undefined]);
      kind = 'farm'; await say({ messages: [], think: false }); assert.equal(got[1].body.reasoning_effort, undefined, 'the farm has its own word for it');
      assert.equal(await check(s), '');
      s.model = 'moved'; const moved = await say({ messages: [] }); assert.deepEqual([moved.status, moved.headers.location], [502, undefined], 'never sent elsewhere');
      s.model = 'absent'; assert.match((await say({ messages: [] })).body, /has no model named absent/); kind = 'ollama'; assert.match((await say({ messages: [] })).body, /ollama pull absent/); assert.match(await check(s), /ollama pull absent/);
      ai.closeAllConnections(); ai.close(); const gone = await say({ messages: [] }); assert.equal(gone.status, 502); assert.match(gone.body, /not answering on this computer\. Start Ollama/); assert.match(await check(s), /Start Ollama/);
    } finally { ai.close(); server.close(); removeTree(dir); }
  });

  test('settings.json: an address on the internet, a cloud model, a mistake: each is said, and the app does not start', () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'lol-export-')); const put = (/** @type {any} */ x) => { fs.writeFileSync(path.join(dir, 'settings.json'), typeof x === 'string' ? x : JSON.stringify(x)); return () => readSettings(dir); };
    try {
      const good = { address: 'http://127.0.0.1:11434/v1/', model: 'm' };
      assert.deepEqual(put(`\uFEFF${JSON.stringify(good)}`)(), { name: 'This app', address: 'http://127.0.0.1:11434/v1', model: 'm', key: '', port: 0, network: false }, 'Notepad\'s mark at the start is read over');
      assert.equal(put({ ...good, network: 'false' })().network, false, 'only the word true opens it');
      assert.throws(put({ ...good, address: 'https://api.example.com/v1' }), /must be like http:/); assert.throws(put({ ...good, model: 'x:cloud' }), /cloud, on the internet/); assert.throws(put({ ...good, model: '' }), /"model" is empty/); assert.throws(put('{ oops'), /cannot be read/);
    } finally { removeTree(dir); }
  });
};
