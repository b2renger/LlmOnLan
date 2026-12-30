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
    const hand = mod.createHandWork({ folder: async (/** @type {string} */ id) => (id === 'p1' ? path.join(root, 'p1') : null), emit: (/** @type {any} */ m) => said.push(`${m.app} ${m.state}${m.why ? ` ${m.why}` : ''}`), everyMs: 1e6, run, find: () => (o.away ? null : 'cli'),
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
      const made = JSON.parse(fs.readFileSync(at('drawing.anicraft'), 'utf8')); assert.equal(made.filter((/** @type {any} */ s) => s.cmd === 'file.import').length, 2); assert.equal(made.find((/** @type {any} */ s) => s.cmd === 'element.set_transform').params.sx, 2, '640 wide on 1280');
    });
    await world({}, async ({ hand, at }) => { fs.writeFileSync(at('drawing.anicraft'), 'mine'); await hand.open('p1', '01-a', 'anicraft', FILM, [PNG]); assert.deepEqual(JSON.parse(fs.readFileSync(at('drawing.anicraft'), 'utf8')).find((/** @type {any} */ s) => s.cmd === 'library.delete').params.items, [{ bitmap: 4 }]); });
    await world({ guide: false }, async ({ hand, at }) => { fs.writeFileSync(at('drawing.anicraft'), 'mine'); assert.equal((await hand.open('p1', '01-a', 'anicraft', FILM, [PNG])).ok, true); assert.equal(fs.readFileSync(at('drawing.anicraft'), 'utf8'), 'mine', 'they took the guide off: the file is as they left it'); });
  });

  test('hand: a film whose folder moved shows its own shot, not the one of the old folder', () => {
    const dir = path.resolve('/films/new/shots/01-a'); const text = (/** @type {string} */ p) => `{"a": {"path": ${JSON.stringify(p)}, "x": 1}}`;
    assert.equal(mod.relinked(text(path.resolve('/films/old/shots/01-a/shot.mp4')), dir), text('shot.mp4')); assert.equal(mod.relinked(text('C:\\films\\old\\shots\\01-a\\shot.mp4'), dir), text('shot.mp4'));
    for (const same of [path.join(dir, 'shot.mp4'), 'shot.mp4', path.resolve('/films/old/shots/02-b/shot.mp4'), path.resolve('/music/song.mp4')]) assert.equal(mod.relinked(text(same), dir), text(same));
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
