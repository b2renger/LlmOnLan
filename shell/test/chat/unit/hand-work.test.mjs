// @ts-check
// A film's shot changed by hand in EffectCraft or AniCraft (LOL_MOTION_PLAN step 4, src/main/handWork.ts), against the COMPILED main
// module and a stand-in command line. What must hold: a save is enough; a work is drawn again only when it or its shot is newer, and
// once; what a person made is never written while its window is open, nor lost when the shot is made again; nothing a page sends
// leaves the project's folder.
import assert from 'node:assert/strict';
import path from 'node:path';
import fs from 'node:fs';
import os from 'node:os';
import { EventEmitter } from 'node:events';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const require = createRequire(import.meta.url);
const BUILD = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', '..', '..', 'build', 'main', 'handWork.js');
const MP4 = new Uint8Array(200); MP4.set([0, 0, 0, 24, 0x66, 0x74, 0x79, 0x70]);
const PNG = new Uint8Array(64); PNG.set([0x89, 0x50, 0x4e, 0x47, 13, 10, 26, 10]); new DataView(PNG.buffer).setUint32(16, 640);
const FILM = { width: 1280, height: 720, seconds: 2 };

export default (/** @type {any} */ test) => {
  const mod = require(BUILD);
  /** @param {any} o @param {(l: any) => Promise<void>} body */
  const world = async (o, body) => {
    const root = fs.mkdtempSync(path.join(os.tmpdir(), 'lol-hand-test-')); /** @type {any[]} */ const said = []; /** @type {string[][]} */ const ran = []; /** @type {any[]} */ const windows = [];
    fs.mkdirSync(path.join(root, 'p1', 'shots', '01-a'), { recursive: true });
    const run = async (/** @type {string} */ _cli, /** @type {string[]} */ args) => {
      ran.push(args); const after = (/** @type {string} */ n) => args[args.indexOf(n) + 1];
      if (o.fails && (args[0] === 'render' || args[0] === 'webp')) throw new Error('the program said no');
      if (args.includes('--save-as')) fs.writeFileSync(after('--save-as'), JSON.stringify({ items: { 3: { id: 3, kind: { type: 'Comp' } }, 2: { id: 2, kind: { type: 'Comp' } }, 1: { id: 1, kind: { type: 'Footage' } } } }));
      else if (args[0] === 'info') return JSON.stringify({ layers: o.guide === false ? [{ id: 1, name: 'My drawing' }] : [{ id: 7, name: 'The shot (a guide)' }, { id: 1, name: 'My drawing' }] });
      else if (args[0] === 'exec') return JSON.stringify({ items: [{ bitmap: 4, name: 'shot-0001.png' }, { bitmap: 9, name: 'a photo of mine.png' }, { name: 'Ball' }] });
      else if (args.includes('--out')) fs.writeFileSync(after('--out'), 'given');
      else if (args.includes('--save')) fs.writeFileSync(after('--save'), fs.readFileSync(args[2], 'utf8'));
      return '{}';
    };
    const hand = mod.createHandWork({ folder: async (/** @type {string} */ id) => (id === 'p1' ? path.join(root, 'p1') : null), emit: (/** @type {any} */ m) => said.push(`${m.app} ${m.state}${m.code ? ` ${m.code}` : ''}${m.why ? ` ${m.why}` : ''}`), memory: path.join(root, 'hand-work.json'), everyMs: 1e6, platform: o.platform || 'win32', run, find: () => (o.away ? null : 'cli'),
      show: () => { const w = new EventEmitter(); windows.push(w); setImmediate(() => w.emit('spawn')); return w; } });
    const at = (/** @type {string} */ f) => path.join(root, 'p1', 'shots', '01-a', f);
    /** Two looks, as two turns of the clock. */ const looks = async () => { await hand.look(); await hand.look(); };
    const later = (/** @type {string} */ f, /** @type {number} */ s) => { const t = Date.now() / 1000 + s; fs.utimesSync(at(f), t, t); };
    try { hand.watch('p1'); await body({ hand, root, at, looks, later, said, ran, windows }); } finally { hand.stop(); fs.rmSync(root, { recursive: true, force: true }); }
  };

  test('hand: a save in EffectCraft is enough, and it is drawn once', () => world({}, async ({ hand, at, looks, later, said, ran, windows, root }) => {
    assert.deepEqual(await hand.open('p1', '01-a', 'effectcraft', FILM), { ok: false, code: 'E_MISSING', message: 'the shot has no film yet' });
    assert.deepEqual(await hand.base('p1', '01-a', MP4), { ok: true }); assert.deepEqual(await hand.open('p1', '01-a', 'effectcraft', FILM), { ok: true });
    assert.deepEqual(JSON.parse(ran[0][4]), { name: 'Shot', width: 1280, height: 720, frameRate: 30, duration: 2 });
    await looks(); assert.deepEqual(said, [], 'nothing was done in it yet');
    later('effect.ecproj', 5); await hand.look(); assert.equal(said.length, 0, 'still being written, perhaps'); await hand.look();
    assert.deepEqual(said, ['effectcraft drawing', 'effectcraft done']); assert.equal(ran.at(-1)?.[ran.at(-1)?.indexOf('--comp') + 1], '2', 'the first composition');
    await looks(); await looks(); assert.equal(said.length, 2);
    // The window is open: a second one is refused; closed, it is said.
    assert.equal((await hand.open('p1', '01-a', 'effectcraft', FILM)).code, 'E_OPEN'); windows[0].emit('exit'); assert.equal(said.at(-1), 'effectcraft closed'); assert.equal((await hand.open('p1', '01-a', 'effectcraft', FILM)).ok, true);
    assert.deepEqual(fs.readFileSync(path.join(root, 'p1', '.gitignore'), 'utf8').split('\n'), ['shots/01-a/shot.mp4', 'shots/*/effect.mp4', 'shots/*/over.webp', '']);
  }));

  test('hand: on a Mac the program runs on without its window: asked again, the file is opened as it is, and what the person left is theirs until they quit', () => world({ platform: 'darwin' }, async ({ hand, at, looks, later, said, ran, windows, root }) => {
    const other = path.join(root, 'secret.png'); fs.writeFileSync(other, 'x'); const from = (/** @type {string} */ p) => JSON.stringify({ items: { 1: { id: 1, kind: { type: 'Footage', path: p } }, 2: { id: 2, kind: { type: 'Comp' } } } });
    fs.writeFileSync(at('drawing.anicraft'), 'mine'); assert.equal((await hand.open('p1', '01-a', 'anicraft', FILM, [PNG])).ok, true); const steps = ran.length; const was = fs.readFileSync(at('drawing.anicraft'), 'utf8');
    assert.equal((await hand.open('p1', '01-a', 'anicraft', FILM, [PNG])).ok, true); assert.equal(windows.length, 2); assert.equal(ran.length, steps, 'nothing is written under the program'); assert.equal(fs.readFileSync(at('drawing.anicraft'), 'utf8'), was);
    // A save just before the second press is still drawn.
    later('drawing.anicraft', 5); await hand.open('p1', '01-a', 'anicraft', FILM, [PNG]); await looks(); assert.deepEqual(said, ['anicraft drawing', 'anicraft done']);
    // The program is quit: what is written afterwards is not the person's.
    fs.writeFileSync(at('shot.mp4'), MP4); fs.writeFileSync(at('effect.ecproj'), from('shot.mp4')); assert.equal((await hand.open('p1', '01-a', 'effectcraft', FILM)).ok, true); windows.at(-1).emit('exit'); assert.equal(said.at(-1), 'effectcraft closed');
    fs.writeFileSync(at('effect.ecproj'), from(other)); later('effect.ecproj', 9); await looks(); assert.equal(said.at(-1), `effectcraft failed E_OUTSIDE ${other}`);
  }));

  test('hand: a shot made again goes under the work, which is not touched; the drawing over it is not drawn again', () => world({}, async ({ hand, at, looks, later, said }) => {
    await hand.base('p1', '01-a', MP4);
    fs.writeFileSync(at('effect.ecproj'), JSON.stringify({ mine: 1, items: { 2: { id: 2, kind: { type: 'Comp' } } } })); fs.writeFileSync(at('drawing.anicraft'), 'mine too');
    await looks(); assert.deepEqual(said, ['effectcraft drawing', 'effectcraft done', 'anicraft drawing', 'anicraft done'], 'works saved while LlmOnLan was closed');
    const was = [fs.readFileSync(at('effect.ecproj'), 'utf8'), fs.readFileSync(at('drawing.anicraft'), 'utf8')]; said.length = 0;
    await hand.base('p1', '01-a', MP4); later('shot.mp4', 9); await looks(); await looks();
    assert.deepEqual(said, ['effectcraft drawing', 'effectcraft done']); assert.deepEqual([fs.readFileSync(at('effect.ecproj'), 'utf8'), fs.readFileSync(at('drawing.anicraft'), 'utf8')], was);
  }));

  test('hand: a work that cannot be drawn is said once, with the program\'s own words, until it changes', () => world({ fails: true }, async ({ at, looks, later, said }) => {
    fs.writeFileSync(at('drawing.anicraft'), 'x'); await looks(); await looks(); await looks();
    assert.deepEqual(said, ['anicraft drawing', 'anicraft failed the program said no']); later('drawing.anicraft', 9); await looks(); assert.equal(said.length, 4);
    assert.equal(fs.existsSync(at('over.webp')), false);
  }));

  test('hand: AniCraft opened again has the pictures of today under it, and the person\'s own layers and pictures', async () => {
    const steps = mod.guideSteps(['a.png', 'b.png'], FILM, 2, { layer: 7, bitmaps: [4] }).map((/** @type {any} */ s) => s.cmd);
    assert.deepEqual(steps.slice(0, 3), ['layer.select', 'layer.toggle_lock', 'library.delete']); assert.equal(steps.includes('layer.new'), false);
    assert.equal(mod.guideSteps(['a.png'], FILM, 2, null).at(-2).params.name, 'My drawing');
    await world({}, async ({ hand, at, ran }) => {
      assert.equal((await hand.open('p1', '01-a', 'anicraft', FILM, [PNG, PNG])).ok, true); assert.deepEqual(ran.map((/** @type {string[]} */ a) => a[0]), ['new', 'run']);
      const made = JSON.parse(fs.readFileSync(at('drawing.anicraft'), 'utf8')); assert.equal(made.filter((/** @type {any} */ s) => s.cmd === 'file.import').length, 2); assert.deepEqual(made.find((/** @type {any} */ s) => s.cmd === 'element.set_transform').params, { sx: 2, sy: 2, x: 0, y: 0 }, '640 wide on 1280, from corner to corner');
    });
    await world({}, async ({ hand, at }) => { fs.writeFileSync(at('drawing.anicraft'), 'mine'); await hand.open('p1', '01-a', 'anicraft', FILM, [PNG]); assert.deepEqual(JSON.parse(fs.readFileSync(at('drawing.anicraft'), 'utf8')).find((/** @type {any} */ s) => s.cmd === 'library.delete').params.items, [{ bitmap: 4 }]); });
    await world({ guide: false }, async ({ hand, at }) => { fs.writeFileSync(at('drawing.anicraft'), 'mine'); assert.equal((await hand.open('p1', '01-a', 'anicraft', FILM, [PNG])).ok, true); assert.equal(fs.readFileSync(at('drawing.anicraft'), 'utf8'), 'mine', 'they took the guide off: the file is as they left it'); });
  });

  test('hand: a film whose folder moved shows its own shot, not the one of the old folder', () => {
    const dir = path.resolve('/films/new/shots/01-a'); const text = (/** @type {string} */ p) => `{"a": {"path": ${JSON.stringify(p)}, "x": 1}}`;
    assert.equal(mod.relinked(text(path.resolve('/films/old/shots/01-a/shot.mp4')), dir), text('shot.mp4')); assert.equal(mod.relinked(text('C:\\films\\old\\shots\\01-a\\shot.mp4'), dir), text('shot.mp4'));
    for (const same of [path.join(dir, 'shot.mp4'), 'shot.mp4', path.resolve('/films/old/shots/02-b/shot.mp4'), path.resolve('/music/song.mp4')]) assert.equal(mod.relinked(text(same), dir), text(same));
  });

  // ---- what a work names (the review of 2026-12-31): a film can come from somebody else, and the agent writes in its folder.
  /** A project of EffectCraft with these addresses, each where the real one keeps it (0.27.0). @param {Record<string, any>} o */
  const work = (o) => JSON.stringify({ items: {
    1: { id: 1, name: 'https://words.example // a name', kind: { type: 'Footage', path: o.path || 'shot.mp4', sequence: o.sequence || [] }, proxy: o.proxy ? { footage: { path: o.proxy } } : null, comment: '//not/a/file' },
    2: { id: 2, kind: { type: 'Comp', layers: [{ props: { children: [{ match: 'lut', value: { t: 'Str', v: o.lut || '' }, ui: { kind: 'File', options: ['/White/Black'] } }, { value: { t: 'Text', v: { text: '//a title, C:/like/this', font: 'Inter' } }, expr: { text: '// C:/not/a/file.txt' } }] } }] } } } });
  /** Nothing was asked of the program: no address was given to it. */ const drawn = (/** @type {string[][]} */ ran) => ran.filter((a) => a[0] === 'render' || a[0] === 'webp').length;

  test('hand: a work that names another computer is never drawn, nor opened from here, whichever key names it', async () => {
    for (const o of [{ path: '\\\\srv\\share\\x.mp4' }, { sequence: ['shot.mp4', '//srv/share/1.png'] }, { proxy: 'https://srv/x.mp4' }, { lut: '\\\\?\\UNC\\srv\\share\\a.cube' }, { lut: ' \\/srv/a.cube' }, { lut: 'file://srv/a.cube' }]) await world({}, async ({ hand, at, looks, said, ran }) => {
      fs.writeFileSync(at('shot.mp4'), MP4); fs.writeFileSync(at('effect.ecproj'), work(o)); await looks(); await looks();
      assert.equal(drawn(ran), 0, JSON.stringify(o)); assert.match(said.at(-1) || '', /^effectcraft failed E_NETWORK .*srv/, JSON.stringify(o)); assert.equal(said.filter((s) => / failed /.test(s)).length, 1, 'said once');
      hand.watch(''); hand.watch('p1'); await looks(); assert.equal(said.filter((s) => / failed /.test(s)).length, 2, 'and once more when the film is on screen again');
      assert.equal((await hand.open('p1', '01-a', 'effectcraft', FILM)).code, 'E_NETWORK'); await looks(); assert.equal(drawn(ran), 0);
    });
    await world({}, async ({ hand, at, looks, said, ran }) => { fs.writeFileSync(at('drawing.anicraft'), JSON.stringify({ document: { scenes: [{ timeline: { layers: [{ video: { id: 9, path: '//srv/share/x.mp4' } }] } }] } })); await looks(); assert.equal(drawn(ran), 0); assert.match(said.at(-1) || '', /^anicraft failed E_NETWORK/); assert.equal((await hand.open('p1', '01-a', 'anicraft', FILM, [PNG])).code, 'E_NETWORK'); });
  });

  test('hand: a work whose files are all in the film\'s folder is drawn by itself, by its whole address or a short one, and words are not addresses', () => world({}, async ({ at, looks, said, ran, root }) => {
    fs.mkdirSync(path.join(root, 'p1', 'assets')); fs.writeFileSync(path.join(root, 'p1', 'assets', 'logo.png'), 'x'); fs.writeFileSync(at('shot.mp4'), MP4);
    fs.writeFileSync(at('effect.ecproj'), work({ path: at('shot.mp4'), sequence: [path.join(root, 'p1', 'assets', 'logo.png'), '../../assets/logo.png', at('not there.png')], lut: at('look.cube') })); await looks();
    assert.deepEqual(said, ['effectcraft drawing', 'effectcraft done']); assert.equal(drawn(ran), 1);
  }));

  test('hand: a work that names a file elsewhere on this computer waits until it was opened from here, and only what it named then is taken', () => world({}, async ({ hand, at, looks, later, said, ran, windows, root }) => {
    const mine = path.join(root, 'mine.png'); const other = path.join(root, 'secret.png'); for (const f of [mine, other]) fs.writeFileSync(f, 'x');
    fs.writeFileSync(at('shot.mp4'), MP4); fs.writeFileSync(at('effect.ecproj'), work({ path: mine })); await looks(); await looks();
    assert.deepEqual(said, ['effectcraft drawing', `effectcraft failed E_OUTSIDE ${mine}`]); assert.equal(drawn(ran), 0); assert.equal(fs.existsSync(path.join(root, 'p1', 'hand-work.json')), false);
    assert.equal((await hand.open('p1', '01-a', 'effectcraft', FILM)).ok, true); await looks(); assert.equal(said.at(-1), 'effectcraft done', 'opened once: drawn'); assert.equal(drawn(ran), 1);
    // Another file, put in while its window is open: the person's. The same after it is closed: whoever wrote it, they did not.
    fs.writeFileSync(at('effect.ecproj'), work({ path: mine, lut: `${mine}.cube` })); later('effect.ecproj', 9); await looks(); assert.equal(drawn(ran), 2); windows[0].emit('exit');
    fs.writeFileSync(at('effect.ecproj'), work({ path: other })); later('effect.ecproj', 19); await looks(); assert.equal(drawn(ran), 2); assert.equal(said.at(-1), `effectcraft failed E_OUTSIDE ${other}`);
    fs.writeFileSync(at('effect.ecproj'), work({ path: '../../../secret.png' })); later('effect.ecproj', 29); await looks(); assert.equal(drawn(ran), 2, 'a short address that climbs out');
    fs.writeFileSync(at('effect.ecproj'), work({ path: mine })); later('effect.ecproj', 39); await looks(); assert.equal(drawn(ran), 3);
    // Remembered in LlmOnLan's own data: another start of LlmOnLan knows it.
    /** @type {string[]} */ const then = []; const again = mod.createHandWork({ folder: async () => path.join(root, 'p1'), emit: (/** @type {any} */ m) => then.push(m.state), memory: path.join(root, 'hand-work.json'), everyMs: 1e6, find: () => 'cli', run: async (/** @type {string} */ _c, /** @type {string[]} */ a) => { fs.writeFileSync(a[a.indexOf('--out') + 1], 'given'); return ''; } });
    later('effect.ecproj', 49); again.watch('p1'); await new Promise((r) => setTimeout(r, 50)); await again.look(); await again.look(); again.stop(); assert.deepEqual(then, ['drawing', 'done']);
  }));

  test('hand: a file in the folder that may name others counts as one from elsewhere', () => world({}, async ({ at, looks, said, ran }) => {
    fs.writeFileSync(at('shot.mp4'), MP4); fs.writeFileSync(at('room.gltf'), '{}'); fs.writeFileSync(at('effect.ecproj'), work({ path: 'room.gltf' })); await looks(); assert.equal(drawn(ran), 0); assert.match(said.at(-1) || '', /E_OUTSIDE/);
  }));

  test('hand: nothing is written through a link: not a shot\'s folder, not `shots`, not a file prepared beside', async () => {
    await world({}, async ({ hand, at, looks, said, ran, root }) => {
      const away = path.join(root, 'away'); fs.mkdirSync(away); fs.writeFileSync(path.join(away, 'effect.ecproj'), work({})); fs.writeFileSync(path.join(away, 'shot.mp4'), MP4);
      fs.symlinkSync(away, path.join(root, 'p1', 'shots', '02-b'), 'junction'); const was = fs.readdirSync(away);
      // What is prepared beside a file is ours, whatever stood there under its name.
      fs.writeFileSync(path.join(away, 'mine.txt'), 'mine'); fs.linkSync(path.join(away, 'mine.txt'), at('shot.mp4.handwork.tmp')); assert.equal((await hand.base('p1', '01-a', MP4)).ok, true); assert.equal(fs.readFileSync(path.join(away, 'mine.txt'), 'utf8'), 'mine'); fs.rmSync(path.join(away, 'mine.txt'));
      assert.equal((await hand.base('p1', '02-b', MP4)).code, 'E_LINK'); for (const app of ['effectcraft', 'anicraft']) assert.equal((await hand.open('p1', '02-b', app, FILM, [PNG])).code, 'E_LINK');
      await looks(); await looks(); assert.deepEqual(fs.readdirSync(away), was); assert.equal(drawn(ran), 0); assert.deepEqual(said, ['effectcraft failed E_LINK']);
      // A picture seen through a link inside the film is not in the film.
      fs.symlinkSync(away, path.join(root, 'p1', 'pictures'), 'junction'); fs.writeFileSync(path.join(away, 'a.png'), 'x'); fs.writeFileSync(at('effect.ecproj'), work({ path: path.join(root, 'p1', 'pictures', 'a.png') })); await looks(); assert.equal(drawn(ran), 0); assert.match(said.at(-1) || '', /E_OUTSIDE/);
      fs.unlinkSync(path.join(root, 'p1', 'shots', '02-b')); fs.unlinkSync(path.join(root, 'p1', 'pictures'));
    });
    await world({}, async ({ hand, root }) => {
      const away = path.join(root, 'away'); fs.mkdirSync(away); fs.rmSync(path.join(root, 'p1', 'shots'), { recursive: true }); fs.symlinkSync(away, path.join(root, 'p1', 'shots'), 'junction');
      assert.equal((await hand.base('p1', '01-a', MP4)).code, 'E_LINK'); assert.deepEqual(fs.readdirSync(away), []); fs.unlinkSync(path.join(root, 'p1', 'shots'));
    });
  });

  test('hand: nothing a page sends goes out of the project, and a program that is not here is said', async () => {
    await world({ away: true }, async ({ hand, root }) => {
      for (const id of ['../../x', 'A', '', '.', 'a/b', 'a\\b']) { assert.equal((await hand.base('p1', id, MP4)).code, 'E_ARGS'); assert.equal((await hand.open('p1', id, 'anicraft', FILM, [])).code, 'E_ARGS'); }
      assert.equal((await hand.base('other', '01-a', MP4)).code, 'E_ARGS'); assert.equal((await hand.base('p1', '01-a', new Uint8Array(200))).code, 'E_ARGS');
      assert.equal((await hand.open('p1', '01-a', 'anicraft', FILM, [])).code, 'E_APP'); assert.deepEqual(hand.apps().map((/** @type {any} */ a) => [a.id, a.here]), [['effectcraft', false], ['anicraft', false]]);
      /** @type {Record<string, any>} */ const doors = {}; mod.installHandWork({ ...hand, open: async (/** @type {any[]} */ ...a) => a }, (/** @type {string} */ c, /** @type {any} */ fn) => { doors[c] = fn; });
      for (const args of [['p1', '01-a', 'blender', FILM], ['p1', '01-a', 'anicraft', { ...FILM, width: 1e9 }], ['p1', '01-a', 'anicraft', null], [{}, '01-a', 'anicraft', FILM]]) assert.equal((await doors['lol:hand:open'](...args)).code, 'E_ARGS');
      assert.equal((await doors['lol:hand:open']('p1', '01-a', 'anicraft', FILM, [PNG.buffer, new ArrayBuffer(64), 'x']))[4].length, 1); assert.equal((await doors['lol:hand:base']('p1', '01-a', 'text')).code, 'E_ARGS');
      assert.deepEqual(fs.readdirSync(root), ['p1']);
    });
  });
};
