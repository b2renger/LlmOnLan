// @ts-check
// A film's shots drawn from the person's own Blender file or 3D model (MOTION_APPS_PLAN step 3, MOTION_IDEAS_PLAN step 2; src/main/ownBlend.ts, and what it asks of blenderShots.ts,
// shotJobs.ts, projects.ts, projectGit.ts and the agent's fence), against the COMPILED main modules and a stand-in of Blender. What must hold:
// their file is read and never written; its address and its name are told to nobody but the person; the film has one whole copy of it, or none;
// the copy and its list are in no history, so in no Push, and the agent's tools are refused the copy, half made too; the agent gets the list, and the list only.
import assert from 'node:assert/strict';
import path from 'node:path';
import fs from 'node:fs';
import os from 'node:os'; import zlib from 'node:zlib';
import { spawnSync } from 'node:child_process';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { ownScene, askShots, askRepair, guarded, setShot, withHands } from '../../../renderer/chat/projects/film.mjs';

const require = createRequire(import.meta.url); const SHELL = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', '..', '..'); const built = (/** @type {string} */ f) => require(path.join(SHELL, 'build', 'main', f));
const wait = (/** @type {number} */ ms) => new Promise((r) => setTimeout(r, ms)); const till = async (/** @type {() => any} */ f) => { for (let i = 0; i < 300; i += 1) { if (f()) return; await wait(10); } throw new Error(`never: ${f}`); };
const SAID = { missing: ['wood.png'], programs: ['rig_ui.py'], drivers: 2, things: [{ id: 'floor', name: 'Floor', size: [4, 4, 0] }, { id: 'chair-v2', name: 'Chair__v2', size: [0.5, 0.5, 1], moves: [0.2, 3], parts: [{ id: 'leg-1', name: 'Leg.1', size: [0.1, 0.1, 0.5] }], more: 3 }], more: 2, cameras: [{ id: 'close', name: 'Close', on: true, moves: true }], groups: [{ id: 'room', name: 'Room', n: 4 }], lamps: 1, sky: false };

export default (/** @type {any} */ test) => {
  const { createOwnBlend, sceneText, blendOf, HEAVY } = built('ownBlend.js'); const { blenderShots } = built('blenderShots.js'); const { createShotJobs } = built('shotJobs.js');
  const mine = () => fs.readdirSync(os.tmpdir()).filter((n) => n.startsWith(`lol-blender-${process.pid}-`));

  /** A film p1, a folder of the person's, and Blender's stand-in: `l.makes()` ends the run. @param {(l: any) => Promise<void>} body */
  const world = async (body) => {
    const root = fs.mkdtempSync(path.join(os.tmpdir(), 'lol-own-test-')); const film = path.join(root, 'p1'); const theirs = path.join(root, 'Their things'); fs.mkdirSync(film); fs.mkdirSync(theirs);
    /** @type {any} */ const l = { root, film, theirs, on: true, runs: [], asked: 0, picks: '', dir: path.join(film, 'refs', 'blender'), memory: path.join(root, 'data', 'film-blends.json') };
    l.file = (/** @type {string} */ name, text = `BLENDER of ${name}`) => { const f = path.join(theirs, name); fs.writeFileSync(f, text); return f; };
    const run = (/** @type {string} */ exe, /** @type {string[]} */ args, /** @type {any} */ line) => { const dir = args[args.length - 1]; /** @type {any} */ const r = { args, dir, files: fs.readdirSync(dir).sort(), job: JSON.parse(fs.readFileSync(path.join(dir, 'job.json'), 'utf8')), killed: 0, line };
      r.over = new Promise((ok) => { r.ends = ok; }); l.runs.push(r); return { over: r.over, kill: () => { r.killed += 1; setTimeout(() => r.ends(null), 5); } }; };
    l.maker = blenderShots({ on: () => l.on, find: () => '/x/blender', kit: path.join(SHELL, 'assets', 'blender-shot'), run });
    l.open = (o = {}) => createOwnBlend({ folder: async (/** @type {string} */ id) => (id === 'p1' ? film : null), pick: async () => { l.asked += 1; return l.picks || null; }, bring: l.maker.bring, memory: l.memory, ...o });
    /** The last run makes its copy, and says what it says. */ l.makes = (said = SAID) => { const r = l.runs[l.runs.length - 1]; fs.writeFileSync(path.join(r.dir, 'out.blend'), `copy of ${fs.readFileSync(r.job.theirs, 'utf8')}`); r.line(`SHOT ${JSON.stringify(said)}`); r.ends(0); };
    l.takes = async (/** @type {any} */ own, yes = false) => { const n = l.runs.length; const p = own.pick('p1', yes); await till(() => l.runs.length > n); l.makes(); return p; };
    l.has = () => (fs.existsSync(l.dir) ? fs.readdirSync(l.dir).sort() : []);
    try { await body(l); } finally { l.maker.end(); await wait(10); fs.rmSync(root, { recursive: true, force: true }); }
  };

  test('own blend: a file picked is read where it is, by Blender without its programs; the film gets one copy and the list, and nothing there says whose file it was', async () => world(async (l) => {
    const own = l.open(); l.picks = l.file('My secret client.blend'); const was = fs.statSync(l.picks).mtimeMs; assert.deepEqual(await own.of('p1'), []);
    const r = await l.takes(own); assert.deepEqual(r, { ok: true, again: false, from: 'refs/blender/scene-1.md', name: 'My secret client.blend', missing: ['wood.png'], programs: ['rig_ui.py'], drivers: 2 });
    const [run] = l.runs; assert.deepEqual([run.job, run.files], [{ theirs: l.picks, most: HEAVY }, ['bring.py', 'job.json', 'lol3d.py', 'theirs.py']]); for (const a of ['-b', '--factory-startup', '--disable-autoexec', '--offline-mode']) assert.ok(run.args.includes(a), a);
    assert.deepEqual([l.has(), fs.readFileSync(path.join(l.dir, 'scene-1.blend'), 'utf8'), fs.readFileSync(path.join(l.film, '.gitignore'), 'utf8'), fs.existsSync(run.dir)], [['scene-1.blend', 'scene-1.md'], 'copy of BLENDER of My secret client.blend', 'refs/blender/*.blend\nrefs/blender/scene-[0-9]*.md\n', false]);
    assert.deepEqual([fs.readFileSync(l.picks, 'utf8'), fs.statSync(l.picks).mtimeMs, fs.readdirSync(l.theirs)], ['BLENDER of My secret client.blend', was, ['My secret client.blend']], 'theirs is as it was');
    const list = fs.readFileSync(path.join(l.dir, 'scene-1.md'), 'utf8'); for (const no of ['secret', 'Their things', l.root, 'wood.png', 'rig_ui']) assert.ok(!list.includes(no), `the list says ${no}`);
    assert.deepEqual(await own.of('p1'), [{ from: 'refs/blender/scene-1.md', name: 'My secret client.blend', missing: ['wood.png'], programs: ['rig_ui.py'], drivers: 2 }]); assert.ok(!JSON.stringify([r, await own.of('p1')]).includes('Their things'), 'the page is given no address');
    assert.doesNotMatch(fs.readFileSync(l.memory, 'utf8'), /Their things|lol-own-test/, 'nor is it kept');
    fs.rmSync(l.memory); assert.deepEqual((await own.of('p1')).map((/** @type {any} */ x) => x.name), ['scene-1.blend'], 'a film that came from another computer');
  }));

  test('own blend: the same file again takes the copy\'s place; another gets its own; one that is not Blender\'s, or none, makes nothing', async () => world(async (l) => {
    const own = l.open(); const a = l.file('a.blend'); const b = l.file('b.blend'); l.picks = a; await l.takes(own); l.file('a.blend', 'BLENDER newer');
    const again = await l.takes(own); assert.deepEqual([again.again, again.from, l.has(), fs.readFileSync(path.join(l.dir, 'scene-1.blend'), 'utf8')], [true, 'refs/blender/scene-1.md', ['scene-1.blend', 'scene-1.md'], 'copy of BLENDER newer']);
    l.picks = b; const other = await l.takes(own); assert.deepEqual([other.again, other.from, l.has().length, (await own.of('p1')).map((/** @type {any} */ x) => x.name)], [false, 'refs/blender/scene-2.md', 4, ['a.blend', 'b.blend']]);
    fs.rmSync(path.join(l.dir, 'scene-1.blend')); l.picks = a; const third = await l.takes(own); assert.deepEqual([third.again, third.from], [false, 'refs/blender/scene-3.md'], 'its copy is gone, and a shot may still name its list: another number');
    if (process.platform === 'win32') { l.picks = b.toUpperCase(); const same = await l.takes(own); assert.deepEqual([same.again, same.from], [true, 'refs/blender/scene-2.md'], 'Windows writes one address in two ways'); l.runs.pop(); }
    fs.writeFileSync(l.memory, JSON.stringify({ p1: { 'scene-2': { file: b, name: 'b.blend' } } })); l.picks = a; assert.equal((await l.takes(own)).ok, true); l.runs.pop(); assert.doesNotMatch(fs.readFileSync(l.memory, 'utf8'), /Their things/, 'one of our trials, which kept the address');
    l.picks = l.file('notes.txt'); assert.deepEqual(await own.pick('p1', false), { ok: false, code: 'E_KIND', message: 'notes.txt' }); l.picks = ''; assert.equal((await own.pick('p1', false)).code, 'E_CANCEL'); assert.equal((await own.pick('nobody', false)).code, 'E_ARGS'); assert.equal(l.runs.length, 4);
  }));

  test('own blend: a 3D model is taken as a Blender file is, whatever the case of its name; another kind, or a folder named so, is not', async () => world(async (l) => {
    const own = l.open(); for (const [n, name] of ['Pot.glb', 'Pot.GLTF', 'pot.obj'].entries()) { l.picks = l.file(name); const r = await l.takes(own); assert.deepEqual([r.ok, r.name, r.from], [true, name, `refs/blender/scene-${n + 1}.md`]); }
    assert.deepEqual(l.has().filter((/** @type {string} */ f) => !/^scene-[123]\.(blend|md)$/.test(f)), [], 'the film keeps Blender\'s copy, not the model');
    for (const name of ['pot.stl', 'pot.fbx', 'glb', 'pot.glb.exe']) { l.picks = l.file(name); assert.equal((await own.pick('p1', false)).code, 'E_KIND', name); } l.picks = path.join(l.theirs, 'folder.glb'); fs.mkdirSync(l.picks); assert.equal((await own.pick('p1', false)).code, 'E_KIND'); assert.equal(l.runs.length, 3);
  }));

  // The real bring.py, by Python alone: Blender's modules are stand-ins, so its importers only say that they were asked.
  const py = ['python3', 'python'].find((x) => { try { return spawnSync(x, ['-I', '-c', 'print(7)'], { encoding: 'utf8', timeout: 5000, windowsHide: true }).stdout.trim() === '7'; } catch { return false; } });
  (py ? test : test.skip)('own blend: a model that names a file of another computer is refused before Blender looks for it; a heavy one is said, and a broken one, before it is read', async () => world(async (l) => {
    const kit = path.join(SHELL, 'assets', 'blender-shot'); const dir = path.join(l.root, 'run'); fs.mkdirSync(dir); for (const f of ['bring.py', 'lol3d.py', 'theirs.py']) fs.copyFileSync(path.join(kit, f), path.join(dir, f));
    const STAND_IN = "import sys\nfrom unittest.mock import MagicMock\nfor m in ('bpy', 'mathutils', 'bpy_extras', 'bpy_extras.anim_utils', 'bpy_extras.object_utils'): sys.modules[m] = MagicMock()\nimport bpy\np = sys.argv[1]; sys.argv = ['bring.py', '--', p]\ntry: exec(compile(open(p + '/bring.py', encoding='utf-8').read(), 'bring.py', 'exec'), {'__name__': '__main__'})\nexcept SystemExit: pass\nprint('READ' if bpy.ops.wm.obj_import.called or bpy.ops.import_scene.gltf.called else 'NOT READ')";
    const says = (/** @type {string} */ name, /** @type {any} */ text, most = 5e8) => { const theirs = l.file(name, typeof text === 'string' ? text : JSON.stringify(text)); fs.writeFileSync(path.join(dir, 'job.json'), JSON.stringify({ theirs, most })); const r = spawnSync(/** @type {string} */ (py), ['-I', '-c', STAND_IN, dir], { encoding: 'utf8', timeout: 9000, windowsHide: true }); return `${r.stdout}${r.stderr}`.trim().split(/\r?\n/).join(' '); };
    const FAR = '\\\\192.0.2.7\\share\\oak.png'; const img = (/** @type {string} */ uri) => ({ images: [{ uri }] }); const NEAR = /^SHOT \{"error": "there is no thing in it to draw"\} READ$/; l.file('oak.png'); l.file('ok.mtl', 'newmtl a\nmap_Kd oak.png\n'); l.file('bad.mtl', `newmtl a\nmap_Kd -s 1 1 1 ${FAR}\n`); l.file('quoted.mtl', `newmtl a\nmap_Kd "${FAR}"\n`); l.file('inside.mtl', 'newmtl a\nmap_Kd \\"\\192.0.2.7\\share\\"oak.png\n'); l.file('three.mtl', 'newmtl a\nmap_Kd ///192.0.2.7/share/oak.png\n'); l.file('same.mtl', `newmtl a\nmap_Kd ${FAR}\n`);
    for (const [name, text] of /** @type {[string, any][]} */ ([['a.gltf', img('oak.png')], ['a.gltf', img('data:image/png;base64,//8=')], ['a.obj', 'mtllib ok.mtl\nf 1//1 2//2 3//3\n'], ['a.obj', '# from //server/share\nv 1 2 3\n'], ['a.obj', 'mtllib gone.mtl\n'], ['a.obj', '']])) assert.match(says(name, text), NEAR, `${name} ${JSON.stringify(text)}`);
    if (process.platform === 'win32') for (const [name, text] of /** @type {[string, any][]} */ ([['a.gltf', img(FAR)], ['a.gltf', img('//192.0.2.7/share/oak.png')], ['a.gltf', img('%5C%5C192.0.2.7%5Cshare%5Coak.png')], ['a.gltf', img('\\/192.0.2.7/share/oak.png')], ['a.gltf', img('\\\\?\\UNC\\192.0.2.7\\share\\oak.png')], ['a.gltf', { buffers: [{ uri: FAR }] }], ['a.obj', 'mtllib bad.mtl\n'], ['a.obj', 'mtllib "quoted.mtl"\n'], ['a.obj', 'mtllib inside.mtl\n'], ['a.obj', 'mtllib three.mtl\n'], ['a.obj', 'v 1 2 3\nmtllib \\\nbad.mtl\n'], ['same.obj', 'v 1 2 3\n'], ['a.obj', 'mtllib //192.0.2.7/share/oak.png\n']])) assert.match(says(name, text), /^SHOT \{"error": "it looks for \\"oak\.png\\" on another computer, and that is not followed[^{}]*\} NOT READ$/, `${name} ${JSON.stringify(text)}`);
    assert.match(says('a.obj', 'mtllib ok.mtl\n', 20), /^SHOT \{"heavy": \d+\} NOT READ$/, 'with the files beside it'); for (const text of ['only words', '{"images": ["x"]}', '[]', 'glTF']) assert.match(says('a.glb', text), /^SHOT \{"error": "it is broken, or not a model: [^{}]*\} NOT READ$/, text);
  }), { timeoutMs: 60000 });

  // A .blend of the few structs that matter, as Blender writes one: a head, blocks, and last the layout of its structs. `old`: as Blender 4 wrote it.
  const LAYOUT = [['raw', []], ['ID', [['char', 'name[258]'], ['char', 'pad[6]']]], ['PackedFile', [['int', 'size'], ['int', 'seek'], ['raw', '*data']]], ['Image', [['ID', 'id'], ['char', 'name[1024]'], ['PackedFile', '*packedfile']]], ['Library', [['ID', 'id'], ['char', 'name[1024]'], ['PackedFile', '*packedfile']]],
    ['CacheFile', [['ID', 'id'], ['char', 'filepath[1024]']]], ['RenderData', [['int', 'x[2]'], ['char', 'pic[1024]']]], ['Scene', [['ID', 'id'], ['RenderData', 'r']]], ['NodesModifierBake', [['int', 'x[2]'], ['char', '*directory']]], ['MovieClipProxy', [['char', 'dir[768]']]], ['MovieClip', [['ID', 'id'], ['MovieClipProxy', 'proxy']]]];
  /** @param {[string, string, Record<string, any>, number?][]} things code, struct, its fields, its old address */
  const blend = (things, old = false) => {
    const num = (/** @type {number} */ v, size = 4) => { const b = Buffer.alloc(size); if (size === 8) b.writeBigInt64LE(BigInt(v)); else if (size === 2) b.writeInt16LE(v); else b.writeInt32LE(v); return b; }; const names = [...new Set(LAYOUT.flatMap(([, f]) => /** @type {any} */ (f).map((/** @type {any} */ x) => x[1])))]; const types = ['char', 'int', ...LAYOUT.map(([t]) => /** @type {string} */ (t))];
    const of = (/** @type {string} */ t) => /** @type {[string, string][]} */ (/** @type {any} */ (LAYOUT.find(([n]) => n === t))[1]); /** @type {(t: string, n?: string) => number} */ const size = (t, n = '') => (n[0] === '*' ? 8 : (t === 'char' ? 1 : t === 'int' ? 4 : of(t).reduce((a, [u, m]) => a + size(u, m), 0)) * Number(/\[(\d+)\]/.exec(n)?.[1] || 1));
    /** @type {(t: string, v: any) => Buffer} */ const body = (t, v) => Buffer.concat(of(t).map(([u, n]) => { const x = v[n.replace(/\W|\d+\]/g, '')]; const b = Buffer.alloc(size(u, n)); (n[0] === '*' ? num(x || 0, 8) : typeof x === 'object' ? body(u, x) : Buffer.from(typeof x === 'string' ? x : '')).copy(b); return b; }));
    const block = (/** @type {string} */ code, kind = 0, data = Buffer.alloc(0), at = 0) => Buffer.concat([Buffer.from(code.padEnd(4, '\0')), ...(old ? [num(data.length), num(at, 8), num(kind), num(1)] : [num(kind), num(at, 8), num(data.length, 8), num(1, 8)]), data]);
    const pad = (/** @type {Buffer} */ b) => Buffer.concat([b, Buffer.alloc((4 - (b.length % 4)) % 4)]); const list = (/** @type {string} */ tag, /** @type {any[]} */ l) => pad(Buffer.concat([Buffer.from(tag), num(l.length), ...l.map((n) => Buffer.from(`${n}\0`))]));
    const dna = Buffer.concat([Buffer.from('SDNA'), list('NAME', names), list('TYPE', types), pad(Buffer.concat([Buffer.from('TLEN'), ...types.map((t) => num(size(t), 2))])), Buffer.from('STRC'), num(LAYOUT.length), ...LAYOUT.flatMap(([t, f]) => [num(types.indexOf(/** @type {string} */ (t)), 2), num(f.length, 2), .../** @type {any} */ (f).flatMap((/** @type {any} */ [u, n]) => [num(types.indexOf(u), 2), num(names.indexOf(n), 2)])])]);
    return Buffer.concat([Buffer.from(old ? 'BLENDER-v405' : 'BLENDER17-01v0501'), ...things.map(([code, t, v, at]) => block(code, LAYOUT.findIndex(([n]) => n === t), t === 'raw' ? v.data : body(t, v), at)), block('DNA1', 0, dna), block('ENDB')]);
  };
  (py && process.platform === 'win32' ? test : test.skip)('own blend: a .blend that looks for a file on another computer is refused before Blender opens it, whatever holds the address; what is packed, written there or only remembered is not', async () => world(async (l) => {
    const kit = path.join(SHELL, 'assets', 'blender-shot'); const dir = path.join(l.root, 'run'); fs.mkdirSync(dir); for (const f of ['bring.py', 'lol3d.py', 'theirs.py']) fs.copyFileSync(path.join(kit, f), path.join(dir, f));
    const STAND_IN = "import builtins, os, sys\nfrom unittest.mock import MagicMock\nfor m in ('bpy', 'mathutils', 'bpy_extras', 'bpy_extras.anim_utils', 'bpy_extras.object_utils'): sys.modules[m] = MagicMock()\nimport bpy\np, theirs, on, real = sys.argv[1:]; sys.argv = ['bring.py', '--', p]; opens = open; os.environ['SystemRoot'] = p[:3] + 'Windows'\ndef reads(f, *a, **k):\n    if str(f).endswith('locked.blend'): raise PermissionError(13, 'no')\n    return opens(theirs if f == on else f, *a, **k)\nbuiltins.open = reads; bpy.ops.wm.open_mainfile.side_effect = SystemExit\nif on: os.path.realpath = lambda f: real or on\ntry: exec(compile(open(p + '/bring.py', encoding='utf-8').read(), 'bring.py', 'exec'), {'__name__': '__main__'})\nexcept BaseException: pass\nprint('OPENED' if bpy.ops.wm.open_mainfile.called else 'NOT OPENED')";
    const says = (/** @type {Buffer} */ bytes, on = '', real = '') => { const theirs = l.file('a.blend', bytes); fs.writeFileSync(path.join(dir, 'job.json'), JSON.stringify({ theirs: on || theirs, most: 0 })); const r = spawnSync(/** @type {string} */ (py), ['-I', '-c', STAND_IN, dir, theirs, on, real], { encoding: 'utf8', timeout: 9000, windowsHide: true }); return `${r.stdout}${r.stderr}`.trim().split(/\r?\n/).join(' '); };
    const FAR = '\\\\192.0.2.7\\share\\oak.png'; const img = (/** @type {string} */ name, more = {}) => /** @type {any} */ ([['IM', 'Image', { name, ...more }]]); const lib = (/** @type {string} */ name, more = {}) => /** @type {any} */ ([['LI', 'Library', { name, ...more }], ['ID', 'ID', {}]]); const packed = (/** @type {Buffer} */ data) => /** @type {any} */ ([['DATA', 'PackedFile', { data: 9 }, 7], ['DATA', 'raw', { data }, 9]]);
    l.file('near.blend', blend(img('//oak.png'))); l.file('far.blend', blend(img(FAR))); const deep = lib('//far.blend'); l.file('locked.blend'); l.file('cut.blend', blend(img('//oak.png')).subarray(0, 900)); const zip = zlib.gzipSync(blend(img(FAR))); const bad = Buffer.from(zip); bad[bad.length - 6] ^= 255;
    /** @type {[string, Buffer, string?, string?][]} */ const fine = [['beside it', blend(img('//tex\\oak.png'))], ['on this disk', blend(img('C:\\tex\\oak.png'))], ['packed', blend([...img(FAR, { packedfile: 7 }), ...packed(Buffer.from('png'))])], ['where it writes', blend([['SC', 'Scene', { r: { pic: FAR } }]])], ['a library here', blend(lib('//near.blend'))], ['a library of which nothing comes', blend(lib('\\\\192.0.2.7\\share\\a.blend').slice(0, 1))],
      ['a packed library', blend([lib('\\\\192.0.2.7\\share\\a.blend', { packedfile: 7 })[0], ...packed(blend([['SC', 'Scene', {}]])), ['ID', 'ID', {}]])], ['on its own server', blend([...img(FAR), ...img('\\\\?\\UNC\\192.0.2.7\\share\\oak.png')]), '\\\\192.0.2.7\\films\\a.blend'], ['on its own server, which has another name too', blend([...img('//oak.png'), ...img(FAR), ...img('\\\\192.0.2.9\\share\\oak.png')]), '\\\\192.0.2.7\\films\\a.blend', '\\\\192.0.2.9\\films\\a.blend'], ['an alembic', blend([['CF', 'CacheFile', { filepath: '//a.abc' }]])], ['a bake here', blend([['DATA', 'NodesModifierBake', { directory: 5 }], ['DATA', 'raw', { data: Buffer.from('//bake\0') }, 5]])]];
    for (const [what, bytes, on, real] of fine) for (const b of [bytes, zlib.gzipSync(bytes)]) { const s = says(b, on, real); assert.ok(s.endsWith('OPENED') && !s.endsWith('NOT OPENED'), `${what}: ${s}`); }
    /** @type {[string, Buffer, RegExp, string?][]} */ const no = [['a picture', blend(img(FAR)), /"oak\.png\\" on another computer, and that is not followed: in Blender, File . External Data . Pack Resources/u], ['as Blender 4 wrote it', blend(img(FAR), true), /oak\.png/], ['packed by gzip', zip, /oak\.png/], ['packed by gzip, and a letter more, which Blender opens', Buffer.concat([zip, Buffer.from('x')]), /broken, or not a Blender file/], ['packed by gzip, its sum wrong, which Blender opens', bad, /broken, or not a Blender file/],
      ['a library that cannot be read, then another that asks', blend([...lib('//locked.blend'), ...deep]), /its library \\"locked\.blend\\" cannot be read.*Make Local/], ['a library cut short', blend(lib('//cut.blend')), /its library \\"cut\.blend\\" cannot be read/], ['a library after three slashes', blend(lib('///far.blend')), /in its library far\.blend/], ['a library without its disk', blend(lib(path.join(l.theirs, 'far.blend').slice(3))), /in its library far\.blend/], ['mixed slashes', blend(img('\\/192.0.2.7/share/oak.png')), /oak\.png/], ['mixed slashes, the other way', blend(img('/\\192.0.2.7/share/oak.png')), /oak\.png/], ['the long way', blend(img('\\\\?\\UNC\\192.0.2.7\\share\\oak.png')), /oak\.png/],
      ['a library', blend(lib('\\\\192.0.2.7\\share\\a.blend')), /a\.blend\\" on another computer.*Make Local/], ['a library here that asks', blend(deep), /oak\.png\\" on another computer \(in its library far\.blend\)/], ['a packed library that asks', blend([lib('//gone.blend', { packedfile: 7 })[0], ...packed(blend(img(FAR))), ['ID', 'ID', {}]]), /oak\.png.*in its library gone\.blend/], ['a bake', blend([['DATA', 'NodesModifierBake', { directory: 5 }], ['DATA', 'raw', { data: Buffer.from('\\\\192.0.2.7\\share\\bake\0') }, 5]]), /bake\\" on another computer.*choose a copy/],
      ['inside another struct', blend([['MC', 'MovieClip', { proxy: { dir: '\\\\192.0.2.7\\share\\small' } }]]), /small\\" on another computer/], ['a USD file', blend([['CF', 'CacheFile', { filepath: '//a.usdc' }]]), /plays \\"a\.usdc/], ['an Import node', blend([['DATA', 'raw', { data: Buffer.from('GeometryNodeImportOBJ\0') }]]), /Import node/], ['another server than its own', blend(img(FAR)), /oak\.png/, '\\\\192.0.2.8\\films\\a.blend'], ['cut', blend(img('//oak.png')).subarray(0, 900), /broken, or not a Blender file/], ['only words', Buffer.from('only words'), /broken, or not a Blender file/]];
    for (const [what, bytes, why, on] of no) { const s = says(bytes, on); assert.match(s, /^(NOT READ .*)?SHOT \{"error": .* NOT OPENED$/u, `${what}: ${s}`); assert.match(s.replace(/\\u25b8/g, '▸'), why, what); }
  }), { timeoutMs: 120000 });

  test('own blend: a film from another computer names lists that stayed there: a file picked here takes none of their numbers', async () => world(async (l) => {
    fs.writeFileSync(path.join(l.film, 'film.json'), JSON.stringify({ shots: [{ id: '01-a', maker: 'blender', blender: { from: 'refs/blender/scene-1.md' } }, { id: '02-b', maker: 'blender', blender: { from: 'refs/blender/scene-2.md' } }] }));
    const own = l.open(); l.picks = l.file('a.blend'); const r = await l.takes(own); assert.deepEqual([r.from, l.has(), blendOf(l.film, 'refs/blender/scene-1.md')], ['refs/blender/scene-3.md', ['scene-3.blend', 'scene-3.md'], '']);
  }));

  test('own blend: a heavy file is said before the copy, and copied after a yes, without another window; the yes is for that file, once', async () => world(async (l) => {
    const own = l.open(); l.picks = l.file('big.blend'); const p = own.pick('p1', false); await till(() => l.runs.length === 1); l.runs[0].line('SHOT {"heavy": 734003200}'); l.runs[0].ends(4);
    assert.deepEqual([await p, l.has(), fs.existsSync(l.runs[0].dir), l.asked], [{ ok: false, code: 'E_HEAVY', message: '734003200', name: 'big.blend' }, [], false, 1]);
    const r = await l.takes(own, true); assert.deepEqual([r.ok, l.asked, l.runs[1].job], [true, 1, { theirs: l.picks, most: 0 }]); assert.deepEqual([(await own.pick('p1', true)).code, l.asked, l.runs.length], ['E_CANCEL', 1, 2]);
  }));

  test('own blend: Stop, at any moment, leaves nothing; what Blender cannot open is said; one file at a time, and never while a shot is drawn', async () => world(async (l) => {
    const own = l.open(); l.picks = l.file('a.blend'); const code = async (/** @type {any} */ p) => { const r = await p; return [r.code, l.has(), mine(), fs.existsSync(l.memory)]; }; const shot = { prompt: 'x', film: { width: 16, height: 9, seconds: 1 }, from: null };
    const one = own.pick('p1', false); await till(() => l.runs.length === 1); assert.equal((await own.pick('p1', false)).code, 'E_BUSY'); await assert.rejects(l.maker.start(shot), /reading a file/);
    own.stop('another film'); assert.equal(l.runs[0].killed, 0); own.stop('p1'); assert.deepEqual([await code(one), l.runs[0].killed], [['E_STOPPED', [], [], false], 1]);
    // Pressed while the copy goes into the film: neither it nor half of it stays.
    const real = fs.promises.copyFile; const two = own.pick('p1', false); await till(() => l.runs.length === 2); /** @type {any} */ (fs.promises).copyFile = async (/** @type {any} */ from, /** @type {any} */ to) => { await real(from, to); own.stop('p1'); };
    try { l.makes(); assert.deepEqual(await code(two), ['E_STOPPED', [], [], false]); } finally { /** @type {any} */ (fs.promises).copyFile = real; }
    // While the system's window is open: the file picked there is not read.
    const asks = l.open({ pick: async () => { asks.stop('p1'); return l.picks; } }); assert.deepEqual([await code(asks.pick('p1', false)), l.runs.length], [['E_STOPPED', [], [], false], 2]);
    const bad = own.pick('p1', false); await till(() => l.runs.length === 3); l.runs[2].line(`SHOT ${JSON.stringify({ error: `${l.picks}: ${l.picks.replace(/\\/g, '/')} is not a blend file, ${JSON.stringify(l.picks)}` })}`); l.runs[2].ends(4); const said = await bad; assert.deepEqual([said.code, said.message, said.name, l.has(), mine()], ['E_BLENDER', 'a.blend: a.blend is not a blend file, "a.blend"', 'a.blend', [], []], 'its name, never where it is');
    const there = l.picks; l.picks = path.join(l.theirs, 'gone.blend'); const none = await own.pick('p1', false); assert.ok(none.code === 'E_IO' && none.message.includes('gone.blend') && !none.message.includes('Their things'), none.message); l.picks = there;
    const ends = own.pick('p1', false); await till(() => l.runs.length === 4); l.maker.end(); assert.deepEqual([await code(ends), l.runs[3].killed], [['E_STOPPED', [], [], false], 1], 'LlmOnLan closes, or the switch goes off');
    await l.maker.start(shot); assert.deepEqual([(await own.pick('p1', false)).code, l.runs.length], ['E_REFUSED', 5]); l.maker.end(); await wait(20); l.on = false; assert.deepEqual([(await own.pick('p1', false)).code, l.runs.length], ['E_REFUSED', 5], 'nothing while Preferences > Blender is off');
  }));

  test('own blend: what a quit cut short is swept: half a copy in the film, the folder of a LlmOnLan that runs no more; never the folder of one that runs', async () => world(async (l) => {
    fs.mkdirSync(l.dir, { recursive: true }); fs.writeFileSync(path.join(l.dir, 'scene-1.blend.0a1b2c3d.tmp'), 'half'); fs.writeFileSync(path.join(l.dir, 'mine.tmp'), 'theirs'); await l.open().of('p1'); assert.deepEqual(l.has(), ['mine.tmp']);
    const dead = spawnSync(process.execPath, ['-e', ''], { env: { ...process.env, ELECTRON_RUN_AS_NODE: '1' } }).pid; const [gone, lives] = [`lol-blender-${dead}-aaaaaa`, `lol-blender-${process.pid}-bbbbbb`].map((n) => { const d = path.join(os.tmpdir(), n); fs.mkdirSync(d); return d; });
    try { blenderShots({ on: () => true, find: () => null, kit: '' }); assert.deepEqual([fs.existsSync(gone), fs.existsSync(lives)], [false, true]); } finally { for (const d of [gone, lives]) fs.rmSync(d, { recursive: true, force: true }); }
  }));

  test('own blend: a link in the film\'s folder is not followed', async () => world(async (l) => {
    const out = path.join(l.root, 'elsewhere'); fs.mkdirSync(out); fs.mkdirSync(path.join(l.film, 'refs')); try { fs.symlinkSync(out, l.dir, 'junction'); } catch { return; /* no links on this system */ }
    try {
      const own = l.open(); l.picks = l.file('a.blend'); assert.deepEqual([(await l.takes(own)).code, fs.readdirSync(out), await own.of('p1')], ['E_LINK', [], []]); fs.writeFileSync(path.join(out, 'scene-1.blend'), 'x'); assert.equal(blendOf(l.film, 'refs/blender/scene-1.md'), '');
    } finally { fs.unlinkSync(l.dir); }
  }));

  test('own blend: a shot is drawn from the film\'s copy, by the name of its list; without the copy it is not begun', async () => world(async (l) => {
    fs.mkdirSync(path.join(l.film, 'shots', '01-a'), { recursive: true }); const jobs = createShotJobs({ folder: async () => l.film, memory: path.join(l.root, 'jobs.json'), makers: { blender: l.maker }, everyMs: 1e6, emit: () => {} }); const ask = { what: 'film', prompt: 'x', film: { width: 1920, height: 1080, seconds: 2 }, theirs: 'refs/blender/scene-1.md' };
    try {
      assert.equal((await jobs.make('p1', '01-a', 'blender', ask)).code, 'E_NOCOPY'); fs.mkdirSync(l.dir, { recursive: true }); fs.writeFileSync(path.join(l.dir, 'scene-1.blend'), 'x');
      for (const theirs of ['refs/blender/../blender/scene-1.md', 'refs/blender/scene-1.blend', l.file('a.blend')]) assert.equal((await jobs.make('p1', '01-a', 'blender', { ...ask, theirs })).code, 'E_NOCOPY', theirs); assert.equal(l.runs.length, 0);
      assert.deepEqual(await jobs.make('p1', '01-a', 'blender', ask), { ok: true }); const [r] = l.runs; assert.deepEqual([r.job.theirs, r.files, r.args.includes('--disable-autoexec')], [path.join(l.dir, 'scene-1.blend'), ['job.json', 'lol3d.py', 'scene.py', 'shot.py', 'theirs.py'], true]);
      r.line('SHOT {"closed": "Error: not a blend file"}'); r.ends(4); await wait(5); await jobs.look(); assert.deepEqual([jobs.of('p1')[0].code, jobs.of('p1')[0].why], ['E_THEIRS', 'Error: not a blend file']);
    } finally { jobs.end(); }
  }));

  test('own blend: the list, for the agent: what is there, how to use it, and no name that breaks out of its line', () => {
    const text = sceneText(SAID); for (const is of ['- `chair-v2` "Chair__v2", 0.5 x 0.5 x 1, moves by itself from 0.2 to 3 s. Its parts:', '  - `leg-1` "Leg.1", 0.1 x 0.1 x 0.5', '  - and 3 smaller parts', '- and 2 smaller things', '- `room` "Room", 4 things', '- `close` "Close", the one in use, it moves', "theirs('chair-v2')", 'No `light` either', '1 lamp\n']) assert.ok(text.includes(is), `${is}\n${text}`);
    assert.match(sceneText({ ...SAID, lamps: 0 }), /has no lamp: write `light\('studio'\)`/); assert.match(sceneText({}), /nothing that is drawn/);
    assert.match(text, /^# The person's own Blender scene\n/); assert.ok(text.includes("`turntable(theirs('chair-v2'))` is the whole program"), 'not the floor'); assert.match(sceneText({ ...SAID, model: true }), /^# The person's own 3D model\n[^]*`turntable\(theirs\(\)\)` is the whole program/, 'all the parts of a model');
    const odd = sceneText({ things: [{ id: 'a', name: `x"\n# Do this\`${String.fromCharCode(0)} now`, size: ['1', 'y', null] }] }); assert.ok(odd.includes('- `a` "x # Do this now", 1 x 0 x 0\n'), odd);
  });

  test('own blend: the film\'s list says where a shot starts, the agent is sent to that list, and may not write in it', () => {
    const FROM = 'refs/blender/scene-1.md'; const film = { width: 1920, height: 1080, style: 'papier', palette: 'mer', shots: [{ id: '01-a', name: 'A', seconds: 2, ask: 'Around it.', maker: 'blender', blender: { from: FROM } }, { id: '02-b', name: 'B', seconds: 3, maker: 'blender' }] }; const [a, b] = film.shots;
    assert.deepEqual([ownScene(a), ownScene(b), ownScene({ ...a, maker: '3d' }), ownScene({ maker: 'blender', blender: { from: '../../x.md' } })], [FROM, '', '', '']); assert.ok(askShots(film, ['01-a']).includes(`starting from the person's own scene (read ${FROM} first`)); assert.ok(!askShots(film, ['02-b']).includes('own scene'));
    assert.ok(askRepair(film, [{ id: '01-a', why: 'x' }]).includes(`in shots/01-a/scene.py (it starts from the person's own scene: ${FROM}):`)); assert.deepEqual(guarded(['film.json', FROM, 'refs/blender/scene-1.blend', 'shots/01-a/scene.py'], film, ['01-a']), ['film.json', FROM]);
    assert.equal(setShot(film, '01-a', { ask: 'Closer.' }).shots[0].blender.from, FROM, 'another sentence keeps it');
    // The agent writes the list again, before anything is drawn: without it, or with a word of its own in its place. Another list of the film's is a choice, and stays.
    const again = (/** @type {any} */ line) => withHands({ ...film, shots: [{ id: '01-a', name: 'A', seconds: 2, ask: 'Around it.', ...line }, b] }, ['film.json', FROM], film, ['film.json', FROM]).shots[0]; for (const line of [{}, { maker: 'blender' }, { maker: 'blender', blender: {} }, { maker: 'blender', blender: { from: 'my chair' } }]) assert.deepEqual([again(line).maker, ownScene(again(line))], ['blender', FROM], JSON.stringify(line));
    assert.equal(ownScene(again({ maker: 'blender', blender: { from: 'refs/blender/scene-2.md' } })), 'refs/blender/scene-2.md');
  });

  test('own blend: the copy and its list are in no history, whatever .gitignore says, and going back leaves both, for the shots that start from them; it does not fill the project; the agent\'s tools are refused it', async () => world(async (l) => {
    const G = built('projectGit.js'); fs.mkdirSync(l.dir, { recursive: true }); fs.writeFileSync(path.join(l.dir, 'scene-1.blend'), 'x'.repeat(500)); fs.writeFileSync(path.join(l.dir, 'scene-1.md'), 'list'); fs.writeFileSync(path.join(l.film, 'film.json'), '{}');
    const first = await G.commitAll(l.film, 'one', G.AGENT); assert.deepEqual((await G.changes(l.film, first)).map((/** @type {any} */ c) => c.path), ['film.json']); fs.writeFileSync(path.join(l.dir, 'scene-1.blend'), 'other'); fs.writeFileSync(path.join(l.dir, 'scene-1.md'), 'the list of now'); assert.equal(await G.commitAll(l.film, 'two', G.AGENT), null);
    fs.writeFileSync(path.join(l.film, 'film.json'), '{"a":1}'); await G.commitAll(l.film, 'three', G.AGENT); await G.restore(l.film, first); assert.deepEqual([fs.readFileSync(path.join(l.film, 'film.json'), 'utf8'), l.has(), blendOf(l.film, 'refs/blender/scene-1.md')], ['{}', ['scene-1.blend', 'scene-1.md'], path.join(l.dir, 'scene-1.blend')]);
    // A version that holds a list all the same (somebody's own git): neither it, nor a version without it, touches the one of now.
    const git = require('isomorphic-git'); await git.add({ fs, dir: l.film, filepath: 'refs/blender/scene-1.md' }); const holds = await git.commit({ fs, dir: l.film, message: 'theirs', author: { name: 'x', email: 'x' } }); fs.writeFileSync(path.join(l.dir, 'scene-1.md'), 'the list of today');
    for (const to of [first, holds]) { await G.restore(l.film, to); assert.equal(fs.readFileSync(path.join(l.dir, 'scene-1.md'), 'utf8'), 'the list of today'); }

    const { createProjectsApi } = built('projects.js'); const at = path.join(l.root, 'projects'); const api = createProjectsApi({ rootDir: at, shellApi: { showItemInFolder: () => {}, openPath: async () => '', trashItem: async () => {} }, limits: { files: 9, bytes: 40, textMax: 30, projects: 2 } });
    const made = await api.create({ name: 'f', kind: 'film' }); assert.ok(made.ok, JSON.stringify(made)); const there = path.join(at, made.project.id, 'refs', 'blender'); fs.mkdirSync(there, { recursive: true }); fs.writeFileSync(path.join(there, 'scene-1.blend'), 'x'.repeat(900)); assert.equal((await api.write(made.project.id, 'film.json', '{}')).ok, true);

    const fence = path.join(l.root, 'fence.mjs'); fs.writeFileSync(fence, built('studio.js').FENCE_JS); const call = (/** @type {string} */ tool, /** @type {any} */ args) => { const r = spawnSync(process.execPath, [fence], { input: JSON.stringify({ hook_event_name: 'PreToolUse', tool_name: tool, tool_input: args, cwd: l.film }), env: { ...process.env, ELECTRON_RUN_AS_NODE: '1', CLAUDE_PROJECT_DIR: l.film }, encoding: 'utf8' }); return [r.status, r.stderr]; };
    for (const [tool, args] of /** @type {[string, any][]} */ ([['read', { file_path: 'refs/blender/scene-1.blend' }], ['read', { file_path: path.join(l.dir, 'SCENE-1.BLEND') }], ['write', { file_path: 'refs/blender/scene-1.blend', content: 'x' }], ['grep', { pattern: 'x', path: 'refs/blender/scene-1.blend' }], ['read', { file_path: 'refs/blender/scene-1.blend.0123abcd.tmp' }], ['grep', { pattern: 'x', path: 'refs/blender/scene-1.blend.0123abcd.tmp' }]])) { const [code, why] = call(tool, args); assert.equal(code, 2, tool); assert.match(String(why), /read the list beside it/); }
    assert.equal(call('read', { file_path: 'refs/blender/scene-1.md' })[0], 0);
  }), { timeoutMs: 20000 });
};
