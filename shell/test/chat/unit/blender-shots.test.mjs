// @ts-check
// A film's shot drawn by Blender (LOL_MOTION_PLAN step 7; src/main/blenderShots.ts, shotJobs.ts), against the COMPILED main modules and a
// stand-in of the program: no Blender runs here (docs/spike/runs has what the real one said). What must hold: it runs the text it was
// given, and no file of the film's; nothing starts while Preferences ▸ Blender is off; a Stop, a switch off and a quit end the program;
// after a restart nothing is started again; its film takes the place of the old one, and nothing else's.
import assert from 'node:assert/strict';
import path from 'node:path';
import fs from 'node:fs';
import os from 'node:os';
import { spawnSync } from 'node:child_process';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { toDraw, sourceOf, guarded, drawnBy, withHands, stateOf, scenesOf, drawnAs, askRepair, askShots } from '../../../renderer/chat/projects/film.mjs';

const require = createRequire(import.meta.url); const HERE = path.dirname(fileURLToPath(import.meta.url)); const SHELL = path.join(HERE, '..', '..', '..');
const MP4 = Buffer.concat([Buffer.from([0, 0, 0, 24]), Buffer.from('ftypisom'), Buffer.alloc(60)]); const FILM = { width: 1080, height: 1920, seconds: 2 };
const wait = (/** @type {number} */ ms) => new Promise((r) => setTimeout(r, ms));

export default (/** @type {any} */ test) => {
  const { blenderShots, sizeOf } = require(path.join(SHELL, 'build', 'main', 'blenderShots.js')); const { createShotJobs } = require(path.join(SHELL, 'build', 'main', 'shotJobs.js'));

  /** @param {(l: any) => Promise<void>} body */
  const world = async (body) => {
    const root = fs.mkdtempSync(path.join(os.tmpdir(), 'lol-blend-test-')); const shot = path.join(root, 'p1', 'shots', '01-a'); fs.mkdirSync(shot, { recursive: true }); /** @type {any[]} */ const all = []; /** @type {any[]} */ const makers = [];
    /** @type {any} */ const l = { root, shot, on: true, here: '/x/blender', runs: [], said: [] };
    const run = (/** @type {string} */ exe, /** @type {string[]} */ args, /** @type {any} */ line) => { const dir = args[args.length - 1]; /** @type {any} */ const r = { exe, args, dir, files: fs.readdirSync(dir).sort(), scene: fs.readFileSync(path.join(dir, 'scene.py'), 'utf8'), job: JSON.parse(fs.readFileSync(path.join(dir, 'job.json'), 'utf8')), killed: 0, line };
      r.over = new Promise((ok) => { r.ends = (/** @type {any} */ code, film = false) => { if (film) fs.writeFileSync(path.join(dir, 'out.mp4'), MP4); ok(code); }; }); l.runs.push(r); return { over: r.over, kill: () => { r.killed += 1; r.ends(null); } }; };
    l.maker = (/** @type {any} */ o = {}) => { const m = blenderShots({ on: () => l.on, find: () => l.here, kit: path.join(SHELL, 'assets', 'blender-shot'), run, ...o }); makers.push(m); return m; };
    l.open = (/** @type {any} */ more = {}) => { const maker = l.maker(); const jobs = createShotJobs({ folder: async (/** @type {string} */ id) => (id === 'p1' ? path.join(root, 'p1') : null), memory: path.join(root, 'jobs.json'), makers: { blender: maker, ...more }, everyMs: 1e6, emit: (/** @type {any} */ m) => l.said.push([m.shotId, m.state, m.code || m.file || m.done || '']) }); all.push(jobs); return Object.assign(jobs, { maker }); };
    try { await body(l); } finally { for (const j of all) j.end(); for (const m of makers) m.end(); await wait(10); fs.rmSync(root, { recursive: true, force: true }); }
    assert.deepEqual(left(), [], 'once LlmOnLan closed, no folder of a shot stays');
  };
  const left = () => fs.readdirSync(os.tmpdir()).filter((n) => n.startsWith(`lol-blender-${process.pid}-`));
  const ask = { what: 'film', prompt: "ball('ball', 1)", film: FILM, colours: { a: '#ff0000' }, strict: true };

  const py = ['python3', 'python'].find((x) => { try { return spawnSync(x, ['-I', '-c', 'print(7)'], { encoding: 'utf8', timeout: 5000, windowsHide: true }).stdout.trim() === '7'; } catch { return false; } });
  (py ? test : test.skip)('blender: a program is given the words, not what they are made with, and its own W or SECONDS moves no camera (the real shot.py, by Python alone)', () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'lol-shot-test-')); const kit = path.join(SHELL, 'assets', 'blender-shot'); for (const f of ['shot.py', 'lol3d.py']) fs.copyFileSync(path.join(kit, f), path.join(dir, f)); fs.writeFileSync(path.join(dir, 'job.json'), '{"width": 1280, "height": 720, "fps": 25, "seconds": 4}');
    // Blender's own modules are stand-ins: scene.py runs, and then shot.py finds no thing in the scene and says so
    const run = (/** @type {string} */ scene) => { fs.writeFileSync(path.join(dir, 'scene.py'), scene); const r = spawnSync(/** @type {string} */ (py), ['-I', '-c', "import sys\nfrom unittest.mock import MagicMock\nfor m in ('bpy', 'mathutils', 'bpy_extras', 'bpy_extras.anim_utils', 'bpy_extras.object_utils'): sys.modules[m] = MagicMock()\np = sys.argv[1]; sys.argv = ['shot.py', '--', p]; exec(compile(open(p + '/shot.py', encoding='utf-8').read(), 'shot.py', 'exec'), {'__name__': '__main__'})", dir], { encoding: 'utf8', timeout: 9000, windowsHide: true }); return `${r.stdout}${r.stderr}`; };
    try {
      for (const name of ['os', 're', '_open', 'look_for_faults']) assert.match(run(`print('HAS IT', ${name})`), new RegExp(`^SHOT \\{"error": "NameError: name '${name}' is not defined`), name);
      assert.match(run("W, H, FPS, LAST, SECONDS = 1, 1, 1, 2, 1\nlight = 3\nprint(math.pi > 3, _f(1), _f(99), _rgb('#ffffff'), SECONDS)"), /^True 26 100 \(1\.0, 1\.0, 1\.0\) 1\r?\nSHOT \{"error": "[^"]*the scene has no thing/, 'a word reads the film\'s numbers, and has its own modules');
      assert.match(run("box('a', 3)"), /TypeError: 'int' object is not subscriptable, line 1 of scene\.py: box\('a', 3\)\. The function is box\(name, size, foot=/, 'an error still names the word');
    } finally { fs.rmSync(dir, { recursive: true, force: true }); }
  });

  (py ? test : test.skip)('blender: a key says how the thing goes on from it: Blender eases every key that a program puts, so \'straight\' and \'jump\' are written on the key itself, and on no other', () => {
    const code = `import sys
from types import SimpleNamespace as N
from unittest.mock import MagicMock
for m in ('bpy', 'mathutils', 'bpy_extras', 'bpy_extras.anim_utils', 'bpy_extras.object_utils'): sys.modules[m] = MagicMock()
n = {'FPS': 10, 'LAST': 50, 'SECONDS': 5, 'W': 16, 'H': 9, 'COLOURS': {}}; exec(compile(open(sys.argv[1], encoding='utf-8').read(), 'lol3d.py', 'exec'), n)
key = lambda f: N(co=(float(f), 0), interpolation='BEZIER'); curves = [N(data_path=p, keyframe_points=[key(1), key(11)]) for p in ('location', 'scale', 'inputs[3].default_value')]
n['action_get_channelbag_for_slot'] = lambda a, slot: N(fcurves=curves); d = N(animation_data=N(action=1, action_slot=2)); d.id_data = d; d.keyframe_insert = lambda **k: None
n['_key'](d, 'location', 1, 'straight'); s = N(id_data=d, keyframe_insert=d.keyframe_insert, path_from_id=lambda w: 'inputs[3].' + w); n['_key'](s, 'default_value', 0, 'jump')
print([[k.interpolation for k in c.keyframe_points] for c in curves])`;
    const r = spawnSync(/** @type {string} */ (py), ['-I', '-c', code, path.join(SHELL, 'assets', 'blender-shot', 'lol3d.py')], { encoding: 'utf8', timeout: 9000, windowsHide: true });
    assert.equal(`${r.stdout}${r.stderr}`.trim(), "[['BEZIER', 'LINEAR'], ['BEZIER', 'BEZIER'], ['CONSTANT', 'BEZIER']]");
  });

  (py ? test : test.skip)('blender: theirs() is what was in the person\'s file: never the ground nor what the shot has made, and a part that was moved comes with its handle; the file keeps its own pictures a second only when something in it moves; no path is left in it, packed or not', () => {
    const code = `import re, sys
from types import SimpleNamespace as N
class O:
    def __init__(o, name, parent=None): o.name, o.parent, o.type, o.modifiers, o.get = name, parent, 'MESH', [], {}.get
seat, back, leg = O('Seat'), O('Back'), O('Leg'); knob = O('Knob', back); all = [seat, back, knob, leg]
n = {'re': re, 'bpy': N(context=N(scene=N(objects=all, collection=N(children_recursive=[]))))}; n.update({k: (lambda: None) for k in ('light', 'camera', 'fly', 'look_for_faults')}); exec(compile(open(sys.argv[1], encoding='utf-8').read(), 'theirs.py', 'exec'), n)
def hold(obs, name):
    h = O(name, obs[0].parent if len(obs) == 1 else None); h.has = [o.name for o in obs]; all.append(h); n['_HELD'][name] = h
    for o in obs: o.parent = h
    return h
n['_hold'] = hold; n['_corners'] = lambda obs: [o for o in obs if o is not leg]; n.setdefault('_OWN', set()).update(o.name for o in all)
all.append(O('ground')); n['theirs']('back'); n['theirs']('knob'); print(sorted(n['theirs']().has))
try: n['theirs']('bak')
except ValueError as e: print(e)
n['bpy'].data = N(actions=[]); s = n['bpy'].context.scene; s.render = N(fps=24, fps_base=1.0); still = n['_rate'](30); n['bpy'].data.actions = [1]; moves = n['_rate'](30); s.render.fps = 120; print(still, moves, n['_rate'](30))
P = {'near': r'\\\\\\\\nas\\\\a\\\\oak.png', 'packed': r'\\\\\\\\nas\\\\a\\\\film.mp4'}
def each(f, flags=('SKIP_PACKED',)):
    for k in P:
        if k != 'packed' or not flags: P[k] = f(None, P[k], None) or P[k]
n['bpy'].data.file_path_foreach = each; print(n['_shut'](), sorted(P.values()))`;
    const r = spawnSync(/** @type {string} */ (py), ['-I', '-c', code, path.join(SHELL, 'assets', 'blender-shot', 'theirs.py')], { encoding: 'utf8', timeout: 9000, windowsHide: true });
    assert.deepEqual(`${r.stdout}${r.stderr}`.trim().split(/\r?\n/), ["['Seat', 'back']", "there is no 'bak' in the person's file. It has: seat, back, knob, leg", '30 24 30', "['oak.png'] ['//not-here/film.mp4', '//not-here/oak.png']"]);
  });

  test('blender: the film\'s shape, 1280 on its long side, in even numbers; a small film stays small', () => {
    assert.deepEqual([sizeOf({ width: 1920, height: 1080 }), sizeOf({ width: 1080, height: 1920 }), sizeOf({ width: 1080, height: 1080 }), sizeOf({ width: 321, height: 181 })], [{ width: 1280, height: 720 }, { width: 720, height: 1280 }, { width: 1080, height: 1080 }, { width: 322, height: 182 }]);
  });

  test('blender: it runs the text it is given, never the film\'s own file, in a folder thrown away; its film takes the place of the old one', async () => world(async (l) => {
    fs.writeFileSync(path.join(l.shot, 'scene.py'), 'somebody else\'s'); fs.writeFileSync(path.join(l.shot, 'shot.mp4'), 'old'); const jobs = l.open();
    assert.deepEqual(await jobs.make('p1', '01-a', 'blender', ask), { ok: true }); const [r] = l.runs;
    assert.deepEqual([r.exe, r.scene, r.files], ['/x/blender', "ball('ball', 1)", ['job.json', 'lol3d.py', 'scene.py', 'shot.py']]);
    assert.deepEqual(r.job, { width: 720, height: 1280, fps: 30, seconds: 2, colours: { a: '#ff0000' }, strict: true }); assert.ok(['--factory-startup', '--offline-mode', '--disable-autoexec'].every((a) => r.args.includes(a)) && !r.dir.startsWith(l.root), r.args.join(' '));
    assert.equal((await jobs.make('p1', '02-b', 'blender', ask)).code, 'E_BUSY', 'one at a time');
    r.line('00:02.8  render           | Video append frame 1'); await jobs.look(); assert.deepEqual([jobs.of('p1')[0].done, jobs.of('p1')[0].of], [1, 60], 'thirty a second, as the film');
    r.line('SHOT {"faults": [], "frames": 50}'); r.line('00:02.921  render           | Video append frame 7'); await jobs.look(); assert.deepEqual([jobs.of('p1')[0].done, jobs.of('p1')[0].of], [7, 50]);
    r.ends(0, true); await wait(5); await jobs.look(); assert.deepEqual(jobs.of('p1').map((/** @type {any} */ j) => [j.state, j.file, j.why]), [['made', 'shot.mp4', undefined]]); assert.deepEqual(fs.readFileSync(path.join(l.shot, 'shot.mp4')), MP4);
    assert.deepEqual([fs.existsSync(r.dir), fs.readFileSync(path.join(l.root, 'p1', '.gitignore'), 'utf8'), fs.readFileSync(path.join(l.shot, 'scene.py'), 'utf8')], [false, 'shots/01-a/shot.mp4\n', 'somebody else\'s']);
    jobs.took('p1', '01-a'); assert.deepEqual(jobs.of('p1'), []);
  }));

  test('blender: what stops it, each in its own word; what its check finds in a shot drawn all the same is said too', async () => world(async (l) => {
    const jobs = l.open(); const one = async (/** @type {(r: any) => void} */ then) => { await jobs.make('p1', '01-a', 'blender', ask); const r = l.runs[l.runs.length - 1]; then(r); await wait(5); await jobs.look(); const [j] = jobs.of('p1'); assert.equal(fs.existsSync(r.dir), false, 'its folder is thrown away'); return [j.state, j.code, j.why]; };
    assert.deepEqual(await one((r) => { r.line('SHOT {"error": "NameError: name \'bal\' is not defined, line 1 of scene.py"}'); r.ends(4); }), ['failed', 'E_PROGRAM', 'NameError: name \'bal\' is not defined, line 1 of scene.py']);
    assert.deepEqual(await one((r) => { r.line('SHOT {"faults": ["\\"a\\" is hidden", "too dark"], "frames": 50}'); r.ends(4); }), ['failed', 'E_FAULTS', '"a" is hidden\ntoo dark']);
    assert.deepEqual(await one((r) => { r.line('Error: no memory left'); r.ends(11); }), ['failed', 'E_BLENDER', 'Error: no memory left']);
    assert.deepEqual(await one((r) => { r.line('SHOT {"faults": ["too dark"], "frames": 50}'); r.ends(0, true); }), ['made', undefined, 'too dark']);
  }));

  test('blender: nothing starts while its switch is off, nor without the program; a Stop, the switch and the end of LlmOnLan end it', async () => world(async (l) => {
    const jobs = l.open(); l.on = false; assert.deepEqual([(await jobs.make('p1', '01-a', 'blender', ask)).code, jobs.maker.state()], ['E_REFUSED', { on: false, here: true }]);
    l.on = true; l.here = null; assert.equal((await jobs.make('p1', '01-a', 'blender', ask)).code, 'E_REFUSED'); assert.equal(l.runs.length, 0); l.here = '/Applications/Blender.app';
    await jobs.make('p1', '01-a', 'blender', ask); assert.equal(l.runs[0].exe, path.join('/Applications/Blender.app', 'Contents', 'MacOS', 'Blender'));
    await jobs.stop('p1', '01-a'); await wait(5); assert.deepEqual([l.runs[0].killed, jobs.of('p1'), fs.existsSync(l.runs[0].dir)], [1, [], false]);
    await jobs.make('p1', '01-a', 'blender', ask); jobs.maker.end(); await wait(5); assert.equal(l.runs[1].killed, 1); await jobs.look(); assert.deepEqual([jobs.of('p1')[0].code, fs.existsSync(path.join(l.shot, 'shot.mp4'))], ['E_CLOSED', false]);
    const slow = l.maker({ mostMs: 20 }); const ref = await slow.start({ ...ask, from: null }); await wait(60); assert.deepEqual([(await slow.look(ref)).code, l.runs[2].killed], ['E_LATE', 1]);
  }));

  test('blender: after a restart the shot it drew is said to have stopped, and is not started again; a ComfyQ that is silent does not hold it back', async () => world(async (l) => {
    await l.open().make('p1', '01-a', 'blender', ask); const silent = { start: async () => 'c1', look: () => new Promise(() => {}), take: async () => { throw new Error('no'); }, stop: async () => {} };
    const jobs = l.open({ comfyq: silent }); assert.equal((await jobs.make('p1', '02-b', 'comfyq', { what: 'picture', prompt: 'x', film: FILM })).ok, true);      // the machine never answers
    void jobs.look(); await wait(20); const mine = () => jobs.of('p1').find((/** @type {any} */ j) => j.shotId === '01-a'); assert.deepEqual([mine().code, l.runs.length], ['E_CLOSED', 1]);
    await jobs.make('p1', '01-a', 'blender', ask); l.runs[1].line('00:02.921  render           | Video append frame 9'); void jobs.look(); await wait(20); assert.equal(mine().done, 9);
    assert.equal((await jobs.make('p1', '01-a', 'comfyq', ask)).code, 'E_ARGS', 'each maker makes its own'); assert.equal((await jobs.make('p1', '01-a', 'blender', { ...ask, what: 'picture' })).code, 'E_ARGS');
  }));

  test('blender: the list. The agent writes scene.py, and no other shot\'s; the shot is made when the line has its film; the agent\'s new list does not lose it', () => {
    const s = { id: '01-a', name: 'A', seconds: 2, ask: 'A crane.', maker: 'blender' }; const film = { width: 1920, height: 1080, style: 'papier', palette: 'mer', shots: [s, { id: '02-b', name: 'B', seconds: 3 }] }; const py = 'shots/01-a/scene.py'; const P = ['film.json', 'look.mjs', py, 'shots/02-b/shot.mjs'];
    assert.deepEqual([sourceOf(s), toDraw(film, P), toDraw(film, P.slice(0, 2)), guarded(P, film, ['02-b'])], [py, [], ['01-a', '02-b'], ['film.json', 'look.mjs', py]]);
    assert.match(askShots(film, ['01-a']), /^Make one shot of the film, .*\n- shot 1 of 2, “A”, 2 seconds, in Blender \(the motion-3d skill, its part on Blender\), in shots\/01-a\/scene\.py: A crane\.\nfilm\.json already [^\n]+$/);
    assert.equal(stateOf(s, [...P, 'shots/01-a/shot.mjs', 'shots/01-a/shot.mp4'], null, []).state, 'todo', 'a shot.mp4 there is not taken for Blender\'s'); const drawn = { ...s, file: 'shot.mp4', blender: { as: drawnAs(film, s) } }; assert.equal(stateOf(drawn, [...P, 'shots/01-a/shot.mp4'], null, []).state, 'made');
    assert.deepEqual([scenesOf(['C:\\x\\p1\\shots\\01-a\\scene.py', py, 'shots/02-b/shot.mjs', 'myshots/03/scene.py']), drawnBy({ ...film, shots: [drawn] }, [py])], [['01-a'], ['01-a']]);
    const was = { ...film, shots: [drawn] }; const again = withHands({ ...film, shots: [{ id: '01-a', name: 'A', seconds: 2, maker: 'blender' }] }, [...P, 'shots/01-a/shot.mp4'], was, P); assert.deepEqual([again.shots[0].file, again.shots[0].blender], ['shot.mp4', { as: '1920x1080 papier/mer 2' }]);
    assert.equal(withHands({ ...film, shots: [drawn] }, P).shots[0].file, undefined, 'a film that is not there any more');
    assert.equal(askRepair(film, [{ id: '01-a', why: 'one\ntwo' }, { id: 'gone', why: 'x' }]).split('\n').slice(1).join('|'), '- shot 1 of 2, “A”, in shots/01-a/scene.py:|  one|  two');
  });
};
