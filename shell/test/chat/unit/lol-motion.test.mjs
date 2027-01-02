// assets/agent-page/lol-motion.mjs, the film library of a project's page (LOL_MOTION_PLAN steps 1 and 1b): what needs no browser. The
// film itself, its styles, its check and its .mp4 are the harness's k47. And the skill that teaches it: its page compiles, on names the
// library exports; the bundled Mediabunny is the published file, untouched.
import assert from 'node:assert/strict';
import * as crypto from 'node:crypto';
import * as fs from 'node:fs';
import * as path from 'node:path';
import * as vm from 'node:vm';
import { fileURLToPath } from 'node:url';
import { canvas, drawn } from './film-ready.test.mjs';

const ASSETS = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', '..', '..', 'assets');

export default async (/** @type {any} */ test) => {
  const M = await import('../../../assets/agent-page/lol-motion.mjs');

  test('lol-motion: prog runs from 0 to 1 between its two moments and stays there; rand is the same every time', () => {
    for (const ease of ['linear', 'in', 'out', 'inOut', 'back', 'unknown']) {
      // Exactly: 'back' gave -1e-14 before its start, and a circle refuses a negative radius (2026-12-29, the skill's own example).
      assert.deepEqual([-1, 0, 2, 9].map((t) => M.prog(t, 0, 2, ease)), [0, 0, 1, 1], ease);
    }
    assert.ok(M.prog(1.6, 0, 2, 'back') > 1, 'back goes past its place');
    assert.equal(M.prog(1, 1, 1), 0, 'two equal moments are no division by zero');
    assert.equal(M.mix(10, 20, 0.25), 12.5);
    const all = Array.from({ length: 500 }, (_, i) => M.rand(i));
    assert.deepEqual(all, Array.from({ length: 500 }, (_, i) => M.rand(i)));
    assert.ok(all.every((x) => x >= 0 && x < 1) && new Set(all).size === 500);
  });

  test('lol-motion: a shot that ends in black is wholly black on its last picture, at 24 and at 30 a second, not touched before, and black stays while the next one comes', () => {
    for (const fps of [24, 30]) for (const [seconds, black] of [[3, 0.5], [2.4, 1], [4, 4]]) {
      const all = Array.from({ length: Math.round(seconds * fps) }, (_, i) => M.blackAt(i / fps, seconds, black));
      assert.equal(all.at(-1), 1, `${fps} a second, ${seconds} s`); assert.ok(all.every((p, i) => !i || p >= all[i - 1]) && all.every((p, i) => p === 0 || i / fps > seconds - 0.05 - black), 'only darker, and only at the end');
    }
    assert.equal(M.blackAt(3.4, 3, 0.5), 1); assert.deepEqual([0, 2, 3, 9].map((t) => M.blackAt(t, 3, 0)), [0, 0, 0, 0], 'a shot that says nothing never darkens');
    /** @type {any[]} */ const did = []; const g = { canvas: { width: 192, height: 108 }, restore() { did.push('restore'); }, resetTransform() { did.push('reset'); }, fillRect(/** @type {number[]} */ ...a) { did.push([/** @type {any} */ (g).globalAlpha, /** @type {any} */ (g).fillStyle, ...a]); } };
    M.darken(g, 0); assert.deepEqual(did, [], 'nothing is done to a shot in its light');
    M.darken(g, 0.4); assert.deepEqual([did.at(-2), did.at(-1), /** @type {any} */ (g).globalAlpha], ['reset', [0.4, '#000000', 0, 0, 192, 108], 1], 'the whole picture, whatever camera the shot left');
  });

  test('lol-motion: a text that goes before it is read is said, by what is missing, and a text with the time to read it never is', async () => {
    /** Each text whole from one moment to another, in a shot looked at eight times as the film's check does. */
    const read = async (/** @type {Record<string, number[]>} */ texts, seconds = 4, from = 0, after = 0) => {
      let asked = 0; const at = (/** @type {number} */ t) => new Map(Object.entries(texts).filter(([, [a, b]]) => t >= a && t < b).map(([s]) => [s, s]));
      const all = await M.hurried(Array.from({ length: 8 }, (_, k) => seconds * (k + 0.5) / 8).map((t) => ({ t, whole: at(t) })), seconds, async (t) => { asked += 1; return new Set(at(t).keys()); }, from, after); return { all, said: all.map((x) => x.text), asked };
    };
    const S = 'She writes in her notebook.';
    const [x] = (await read({ [S]: [3.2, 9] })).all; assert.deepEqual([x.text, x.words, Math.round(x.must * 10)], [S, 5, 15]); assert.ok(x.whole >= 0.8 && x.whole < 0.9, String(x.whole));
    assert.deepEqual((await read({ [S]: [0.6, 1.5] })).said, [S], 'gone early');
    assert.deepEqual((await read({ [S]: [2.7, 9] })).said, [], 'one word short is not worth a word');
    assert.deepEqual((await read({ 'The dough rises before the town does.': [2.3, 9] })).said, [], 'nor is a fifth of a longer text: an adult has read it');
    const long = await read({ [S]: [0.4, 3.7], 'The end': [1, 3] }); assert.deepEqual([long.said, long.asked], [[], 0], 'what the looks show long enough costs no picture');
    assert.deepEqual((await read({ 'Tonight!': [3.7, 9], '2026 …': [0.2, 0.3] })).said, [], 'one word is read as it comes');
    assert.deepEqual((await read({ 'She writes': [0.7, 0.9], 'She writes in her': [1.2, 1.4], [S]: [1.6, 9] })).said, [], 'the steps of a text written by hand are no texts');
    assert.deepEqual((await read({ 'She writes in|': [0.7, 0.9], 'She writes in her note|': [1.2, 1.4], [S]: [1.6, 9] })).said, [], 'nor behind a cursor');
    assert.deepEqual((await read({ 'We open at #': [3.7, 9], 'We open at the school': [0.2, 3] })).said, ['We open at #'], 'a figure is no cursor');
    assert.deepEqual([(await read({ [S]: [0, 1.5] })).said, (await read({ [S]: [0, 1.5] }, 4, 0.5)).said], [[], [S]], 'not read under the shot that leaves');
    assert.deepEqual([(await read({ [S]: [3, 9] })).said, (await read({ [S]: [3, 9] }, 4, 0, 0.4)).said], [[S], []], 'still read while the shot goes');
    assert.deepEqual((await read({ 'One two three four': [3.4, 9], [S]: [3.5, 9] })).said, [S, 'One two three four'], 'the worst first');
  });

  test('lol-motion: a logo is cut out from its edges only: the ground goes, what it encloses stays white, the rim keeps the mark\'s colour; a picture with no plain ground is left alone', () => {
    const N = 48; const at = (/** @type {number} */ x, /** @type {number} */ y) => (y * N + x) * 4; const mark = [32, 112, 92]; const px = new Uint8ClampedArray(N * N * 4);
    // a ring, drawn sixteen times finer so that its edge is soft, white outside and inside; and one line a single point wide
    for (let y = 0; y < N; y += 1) for (let x = 0; x < N; x += 1) { let k = 0; for (let s = 0; s < 16; s += 1) { const r = Math.hypot(x + (s % 4 + 0.5) / 4 - 24, y + (Math.floor(s / 4) + 0.5) / 4 - 24); if (r < 18 && r > 9) k += 1 / 16; } if (y === 45 && x > 5 && x < 40) k = 1; px.set([...mark.map((v) => Math.round(255 + (v - 255) * k)), 255], at(x, y)); }
    const was = px.slice(); assert.equal(M.cutOut(px, N, N), true); const a = (/** @type {number} */ x, /** @type {number} */ y) => px[at(x, y) + 3];
    assert.deepEqual([a(0, 0), a(47, 24), a(24, 2)], [0, 0, 0], 'the ground is gone'); assert.deepEqual([...px.slice(at(24, 24), at(24, 24) + 4)], [255, 255, 255, 255], 'the white inside stays'); assert.deepEqual([...px.slice(at(24, 10), at(24, 10) + 4)], [...mark, 255]); assert.equal(a(20, 45), 255, 'a line one point wide stays');
    for (let i = 0; i < px.length; i += 4) { const k = px[i + 3] / 255; for (const j of [0, 1, 2]) assert.ok(Math.abs(px[i + j] * k + 255 * (1 - k) - was[i + j]) < 12, 'put back on white, it is the picture it was'); if (k > 0.1 && k < 0.95) assert.deepEqual([...px.slice(i, i + 3)], mark, 'and its soft edge has no white in it'); }
    const photo = new Uint8ClampedArray(px.length).map((_, i) => (i % 4 === 3 ? 255 : (i * 7919) % 256)); const kept = photo.slice(); assert.equal(M.cutOut(photo, N, N), false); assert.deepEqual(photo, kept);
  });

  // Safari (read in MDN's and WebKit's sources, 2027-01-01): ImageDecoder since 27.3 only, and a canvas's `filter` behind a setting: it is ignored, and says nothing. Against Chromium's own: docs/spike/mac-one/safari.mjs.
  test('lol-motion: an animated drawing is taken apart, for a browser without ImageDecoder: each picture a whole file, its place, its time, what it goes over; a still is no fault, another file is', () => {
    const file = fs.readFileSync(path.join(ASSETS, '..', 'test', 'fixtures', 'hand', 'over.webp')); const own = (/** @type {Buffer} */ b) => b.buffer.slice(b.byteOffset, b.byteOffset + b.length); const all = M.framesOf(own(file));
    assert.deepEqual([all.width, all.height, all.frames.length, all.frames.reduce((n, f) => n + f.ms, 0)], [320, 180, 36, 3000]); assert.ok(all.frames.every((f) => !f.mix && !f.gone && f.x + f.w <= 320 && f.y + f.h <= 180 && !(f.x % 2)));
    for (const f of all.frames) { const b = Buffer.from(f.file); assert.deepEqual([b.toString('latin1', 0, 4), b.readUInt32LE(4), b.toString('latin1', 8, 16), b.readUInt32LE(16), b.readUIntLE(24, 3) + 1, b.readUIntLE(27, 3) + 1, b.toString('latin1', 30, 34)], ['RIFF', b.length - 8, 'WEBPVP8X', 10, f.w, f.h, 'VP8L']); }
    const chunk = (/** @type {string} */ name, /** @type {number[]} */ body) => { const h = Buffer.alloc(8); h.write(name, 'latin1'); h.writeUInt32LE(body.length, 4); return Buffer.concat([h, Buffer.from(body), Buffer.alloc(body.length % 2)]); }; const webp = (/** @type {Buffer[]} */ ...c) => { const body = Buffer.concat([Buffer.from('WEBP'), ...c]); const h = Buffer.alloc(8); h.write('RIFF'); h.writeUInt32LE(body.length, 4); return own(Buffer.concat([h, body])); };
    const canvas = chunk('VP8X', [18, 0, 0, 0, 9, 0, 0, 7, 0, 0]); const frame = (/** @type {number} */ flags) => chunk('ANMF', [2, 0, 0, 1, 0, 0, 3, 0, 0, 1, 0, 0, 40, 0, 0, flags, ...chunk('ALPH', [1, 2, 3]), ...chunk('VP8 ', [9, 9])]);
    const two = M.framesOf(webp(canvas, chunk('ICCP', [1, 2, 3]), frame(1), frame(2))); assert.deepEqual([two.width, two.height, two.frames.map(({ x, y, w, h, ms, mix, gone }) => [x, y, w, h, ms, mix, gone])], [10, 8, [[4, 2, 4, 2, 40, true, true], [4, 2, 4, 2, 40, false, false]]], 'a chunk of odd length is followed by one byte more');
    assert.deepEqual(M.framesOf(webp(canvas, chunk('VP8 ', Array(8).fill(0)))).frames, []); for (const bad of [Buffer.alloc(0), Buffer.from('<svg></svg>'), Buffer.alloc(64)]) assert.throws(() => M.framesOf(own(bad)), /WebP/);
  });

  test('lol-styles: the tones of a photo are the same by hand, where a canvas has no filter', async () => {
    const { tint } = await import('../../../assets/agent-page/lol-styles.mjs'); const t = (/** @type {number[]} */ rgb, /** @type {string} */ how) => { const px = new Uint8ClampedArray([...rgb, 200]); tint(px, how); return [...px]; };
    assert.deepEqual([t([255, 0, 0], 'grayscale(1)'), t([100, 20, 240], 'contrast(1.5)'), t([100, 20, 240], 'brightness(1.15)'), t([100, 20, 240], 'saturate(1)'), t([100, 20, 240], 'none')], [[54, 54, 54, 200], [86, 0, 255, 200], [115, 23, 255, 200], [100, 20, 240, 200], [100, 20, 240, 200]]);
    assert.deepEqual(t([90, 90, 90], 'saturate(1.45)'), [90, 90, 90, 200], 'a grey has no colour to push'); assert.notDeepEqual(t([40, 90, 200], 'contrast(1.35) grayscale(1)'), t([40, 90, 200], 'grayscale(1) brightness(1.35)'));
    const src = fs.readFileSync(path.join(ASSETS, 'agent-page', 'lol-styles.mjs'), 'utf8'); const used = [...src.matchAll(/image\('([^']+)'\)/g)].flatMap((m) => m[1].match(/[a-z]+\(/g) || []); assert.ok(used.length > 8); assert.deepEqual([...new Set(used)].filter((x) => !['grayscale(', 'contrast(', 'brightness(', 'saturate('].includes(x)), [], 'a tone that tint() does not know');
  });

  /** A canvas that keeps what is drawn on it: each outline, in the picture's points, and each text with its colour. */
  const kept = () => {
    const c = canvas(); Object.assign(c, { width: 1920, height: 1080 }); const g = c.getContext('2d'); /** @type {number[][][]} */ const paths = []; /** @type {string[]} */ const texts = []; /** @type {number[][]} */ let one = [];
    g.beginPath = () => { one = []; }; g.moveTo = g.lineTo = (/** @type {number} */ x, /** @type {number} */ y) => { const m = g.getTransform(); one.push([m.a * x + m.c * y + m.e, m.b * x + m.d * y + m.f]); }; g.fill = g.stroke = () => { if (one.length) paths.push(one); };
    const hex = (/** @type {any} */ v) => (typeof v === 'string' ? v : 'pattern'); g.fillText = (/** @type {string} */ t) => texts.push(`${t} ${hex(g.fillStyle)}`); g.strokeText = (/** @type {string} */ t) => texts.push(`line ${t} ${hex(g.strokeStyle)}`); return { g, paths, texts };
  };

  test('lol-styles: an arrow finds the side with room, follows its thing from that side to the end, whole, over no face; a side that is asked for is obeyed', () => drawn(async () => {
    const { style, STYLES, waysOf } = await import('../../../assets/agent-page/lol-styles.mjs'); const size = { width: 1920, height: 1080 };
    for (const name of Object.keys(STYLES).filter((n) => n !== 'matiere')) for (const from of [undefined, 'left']) {
      const k = style(name); const { g, paths } = kept(); const times = [0.3, 1, 1.7, 2.4, 3.1, 3.8]; const where = (/** @type {number} */ t) => M.mix(520, 1400, t / 4);
      // the mark is asked before its thing is put: two people stand in front of a bike that goes by
      const look = (/** @type {number} */ t, still = false) => { g.reset(); k.begin(g, t, still); k.mark(g, 'bike', { from }); k.put(g, 'bike', { x: where(t), y: 900, size: 300 }); for (const x of [760, 1160]) k.put(g, 'person', { x, y: 1000, size: 640 }); return k.marked(); };
      const first = look(1.7); const ways = waysOf(times.map((t) => look(t, true)), size); paths.length = 0; k.marks(g, first, ways); const drew = paths.slice(); const again = look(1.7); paths.length = 0; k.marks(g, again, ways); assert.deepEqual(drew, paths, 'a moment is the same picture, whatever was drawn before it');
      assert.equal(ways.size, 1, 'one side for the shot'); /** @type {number[]} */ const off = [];
      for (const t of times) {
        const had = look(t); paths.length = 0; k.marks(g, had, ways); const arrow = paths[0]; const bike = had.things.find((/** @type {any} */ x) => x.is === 'bike'); const say = `${name} ${from || ''} ${t}`; assert.equal(had.heads.length, 2, say);
        assert.ok(arrow.every(([x, y]) => x > 0 && x < 1920 && y > 0 && y < 1080), `${say}: out of the picture`);
        const near = Math.min(...arrow.map(([x, y]) => Math.hypot(Math.max(bike.x - x, 0, x - bike.x - bike.w), Math.max(bike.y - y, 0, y - bike.y - bike.h)))); assert.ok(near < 40, `${say}: ${Math.round(near)} points from it`); off.push(Math.min(...arrow.map(([x]) => x)) - bike.x);
        if (from) assert.ok(arrow.every(([x]) => x < bike.x + bike.w * 0.1), `${say}: not from the left`);
        else for (const h of had.heads) assert.ok(arrow.every(([x, y]) => Math.hypot((x - h.x - h.w / 2) / h.w, (y - h.y - h.h / 2) / h.h) > 0.5), `${say}: over a face`);
      }
      assert.ok(Math.max(...off) - Math.min(...off) < 30, `${name}: it does not follow (${off.map(Math.round)})`);
      const anew = (/** @type {number} */ x) => { g.reset(); k.begin(g, 1); const top = (/** @type {any} */ q, /** @type {any} */ c) => q.shape(c, 'M0 0L90 0L90 -300Z', 'a'); k.put(g, top, { x }); k.put(g, { top: 'b' }, { x: 1500 }); k.mark(g, top); k.mark(g, { top: 'b' }); return k.marked(); }; assert.equal(waysOf([anew(400), anew(1200)], size).size, 2, 'a drawing made anew in each picture is the same one');
      g.reset(); k.begin(g, 1); k.mark(g, { x: 900, y: 500, size: 200 }, { from: 'top' }); const spot = k.marked(); paths.length = 0; k.marks(g, spot, waysOf([spot], size)); const tip = Math.max(...paths[0].map(([, y]) => y)); assert.ok(tip > 370 && tip < 410, `${name}: a place is given by its middle, and the arrow ends at ${Math.round(tip)}`);
      g.reset(); k.begin(g, 1); k.mark(g, 'velo'); k.put(g, 'bike', { x: 900 }); assert.throws(() => waysOf([k.marked()], size), /k\.mark 'velo' \? bike/, 'what is not there is said, with what is');
      g.reset(); k.begin(g, 1); k.put(g, 'bike', { x: 900 }); assert.equal(k.marked(), null, 'a shot without a mark is not looked at again');
    }
  }));

  /** A shot whose marks are drawn as film() draws them (lol-motion.mjs, `drawn`). `at`: its arrows at a moment, each by its box; `looked`: the moments looked at. */
  const marked = async (/** @type {(k: any, g: any, t: number) => void} */ draw, seconds = 6, name = 'affiche') => {
    const { style, waysFor } = await import('../../../assets/agent-page/lol-styles.mjs'); const k = style(name); const { g, paths } = kept(); const s = { seconds }; const me = { looked: 0, at: async (/** @type {number} */ t) => {
      const one = (/** @type {number} */ m, still = false) => { g.reset(); k.begin(g, m, still); draw(k, g, m); return k.marked(); }; const had = one(t); if (!had) return [];
      const ways = await waysFor(s, had, async (/** @type {number} */ n) => { me.looked += n; return Array.from({ length: n }, (_, i) => one(seconds * (i + 0.5) / n, true)).filter(Boolean); }, { width: 1920, height: 1080 });
      paths.length = 0; k.marks(g, had, ways); const shown = had.marks.filter((/** @type {any} */ m) => m.show > 0 && had.things.some((/** @type {any} */ x) => x.name === m.on) || (m.show > 0 && m.place)).length; const each = paths.length / Math.max(1, shown);
      return Array.from({ length: paths.length && shown }, (_, i) => { const p = paths[i * each]; const [xs, ys] = [0, 1].map((j) => p.map((q) => q[j])); return { x: (Math.min(...xs) + Math.max(...xs)) / 2, y: (Math.min(...ys) + Math.max(...ys)) / 2 }; });
    } }; return me;
  };
  const during = (/** @type {number} */ from, /** @type {number} */ to, step = 0.05) => Array.from({ length: Math.round((to - from) / step) + 1 }, (_, i) => +(from + i * step).toFixed(3));
  // A correct shot stopped at some of its moments, and its .mp4 with it (the review of 2027-01-01, 3): the arrow was not asked at any of the six looks, or its thing was not there at any.
  test('lol-styles: a mark that is short, or whose thing is there for a moment only, is drawn and stops nothing; one on what is never there says so, and is looked for once', () => drawn(async () => {
    const two = await marked((k, g, t) => { k.put(g, 'bike', { x: 500, y: 900, size: 300 }); k.put(g, 'cat', { x: 1400, y: 900, size: 300, show: M.prog(t, 4, 4.4) }); if (t > 2.6 && t < 3.4) k.mark(g, 'bike'); k.mark(g, 'cat', { show: M.prog(t, 4.2, 4.6) }); });
    for (const t of during(0, 5.95)) assert.equal((await two.at(t)).length, (t > 2.6 && t < 3.4) || t > 4.2 ? 1 : 0, `at ${t}`); assert.equal(two.looked, 18, 'six moments, then one every half second, once: it can fall while the film plays');
    const blink = await marked((k, g, t) => { k.put(g, 'bike', { x: 500 }); if (t > 2.8 && t < 3.2) k.mark(g, 'bike'); }); for (const t of during(0, 5.95)) assert.equal((await blink.at(t)).length, t > 2.8 && t < 3.2 ? 1 : 0, `at ${t}`); assert.equal(blink.looked, 78, 'a shorter one: every tenth too, once');
    const star = await marked((k, g, t) => { k.put(g, 'bike', { x: 500 }); if (t > 2.6 && t < 3.4) k.put(g, 'star', { x: 1400, y: 500, size: 200 }); k.mark(g, 'star', { show: M.prog(t, 2.7, 3) }); });
    for (const t of during(0, 5.95)) assert.equal((await star.at(t)).length, t > 2.7 && t < 3.4 ? 1 : 0, `at ${t}`);
    const wrong = await marked((k, g, t) => { k.put(g, t < 3 ? 'bike' : 'cat', { x: 500 }); k.mark(g, 'bike'); if (t > 2.6 && t < 3.4) k.mark(g, 'velo'); }); assert.equal((await wrong.at(0.3)).length, 1);
    for (const t of [3.2, 3.2, 0.3]) await assert.rejects(wrong.at(t), /k\.mark 'velo' \? bike, cat, \{ x, y, size \}\./); assert.equal(wrong.looked, 78, 'said at each picture, looked for once');
    const often = await marked((k, g) => { k.put(g, 'bike', { x: 900 }); k.mark(g, 'bike'); }); await often.at(1); await often.at(5); assert.equal(often.looked, 6, 'a mark that is always there costs what it did');
  }));
  // It jumped (the same review, 7): a short one chose its side at each picture, one on a place changed with the number of marks before it, and two on one name shared the first one's `from`.
  test('lol-styles: each arrow keeps its side for the whole shot, whenever it is asked, whatever is asked before it, and whichever picture is drawn first; from and x are each one\'s own', () => drawn(async () => {
    const still = (/** @type {number[]} */ l, /** @type {string} */ say) => assert.ok(Math.max(...l) - Math.min(...l) < 3, `${say}: ${l.map(Math.round)}`);
    const where = (/** @type {number} */ t) => 300 + (t - 2.55) * 1400; const crosses = (/** @type {any} */ k, /** @type {any} */ g, /** @type {number} */ t) => { k.put(g, 'bike', { x: where(t), y: 900, size: 300 }); if (t > 2.55 && t < 3.45) k.mark(g, 'bike'); };
    const quick = await marked(crosses); const off = []; for (const t of during(2.6, 3.4)) { const [a] = await quick.at(t); off.push(a.x - where(t)); } still(off, 'a short one'); const late = await marked(crosses); await late.at(3.4); assert.equal((await late.at(2.6))[0].x - where(2.6), off[0], 'the last picture first');
    const second = await marked((k, g, t) => { k.put(g, 'person', { x: 1500, y: 1000, size: 800 }); k.put(g, 'house', { x: 420, y: 800, size: 500 }); if (t > 3) k.mark(g, { x: 1500, y: 300, size: 120 }); k.mark(g, { x: 700, y: 500, size: 100 }); });
    const tail = []; for (const t of [1, 2.9, 3.1, 5]) { const l = await second.at(t); assert.equal(l.length, t > 3 ? 2 : 1); tail.push(l[l.length - 1].x); } still(tail, 'a place, once another is asked before it');
    const part = (/** @type {number} */ t) => M.mix(300, 1500, M.prog(t, 1, 3)); const moves = await marked((k, g, t) => { k.put(g, 'bike', { x: part(t), y: 900, size: 300 }); k.mark(g, { x: part(t) + 60, y: 820, size: 90, show: M.prog(t, 0.1, 0.3) }); k.mark(g, 'bike', { x: part(t) }); }); const a = []; const b = []; for (const t of during(0.5, 5.5, 0.25)) { const [p, n] = await moves.at(t); a.push(p.x - part(t)); b.push(n.x - part(t)); } still(a, 'a place that moves, then stays'); still(b, 'a name whose x moves');
    const sides = await marked((k, g) => { for (const x of [500, 1400]) k.put(g, 'person', { x, y: 1000, size: 600 }); k.mark(g, 'person', { x: 500, from: 'left' }); k.mark(g, 'person', { x: 1400, from: 'right' }); k.mark(g, 'person', { x: 1400, from: 'top' }); }); const [l, r, top] = await sides.at(1); assert.ok(l.x < 450 && r.x > 1450 && Math.abs(top.x - 1400) < 200 && top.y < l.y - 100, JSON.stringify([l, r, top]));
  }));
  test('lol-styles: words that shine have more light than the others in every style and palette, and are read as well: nothing as light as they are touches them', () => drawn(async () => {
    const { style, STYLES } = await import('../../../assets/agent-page/lol-styles.mjs'); const { contrast } = await import('../../../assets/agent-page/lol-colours.mjs');
    for (const [name, S] of Object.entries(STYLES).filter(([n]) => n !== 'matiere')) for (const palette of Object.keys(/** @type {any} */ (S).palettes)) for (const word of ['title', 'text']) for (const color of [undefined, 'white', 'ink', 'c']) {
      const k = style(name, { palette }); const write = (/** @type {any} */ o) => { const { g, texts, paths } = kept(); k.begin(g, 2); paths.length = 0; k[word](g, 'OK', { x: 200, y: 200, size: 160, color, ...o }); return { texts, lines: paths.length }; };
      const say = `${name} ${palette} ${word} ${color || ''}`; const plain = write({}); const shines = write({ glow: true }); assert.deepEqual(write({ glow: 0 }), plain, say); assert.ok(shines.lines > plain.lines || shines.texts.some((t) => !plain.texts.includes(t)), `${say}: no more light`);
      const own = plain.texts.filter((t) => /^[OK] #/.test(t)); let from = 0; for (const t of own) { from = shines.texts.indexOf(t, from) + 1; assert.ok(from > 0, `${say}: ${t} is gone`); }
      const ring = shines.texts.filter((t) => /^line OK #/.test(t)).pop(); const letter = own[own.length - 1]; if (ring && letter && !(name === 'bd' && word === 'title')) assert.ok(contrast(letter.slice(-7), ring.slice(-7)) >= 3, `${say}: ${letter} on ${ring}`);
    }
  }));

  // Five poems of the farm's model out of six (2027-01-01) drew "the morning lays its light" as a solid yellow bar over the board: the kit could do it, and the skill did not say so.
  test('lol-styles: a ray of light is seen through in every style drawn flat, and the skill says how', () => drawn(async () => {
    const { style, STYLES } = await import('../../../assets/agent-page/lol-styles.mjs'); const names = Object.keys(STYLES).filter((n) => n !== 'matiere'); assert.ok(names.length >= 7);
    for (const name of names) {
      const inked = (/** @type {any} */ o) => { const k = style(name); const { g } = kept(); k.begin(g, 1); /** @type {number[]} */ const seen = []; const put = () => { seen.push(g.globalAlpha); }; /** @type {number[]} */ const was = []; const { save, restore } = g; g.save = () => { was.push(g.globalAlpha); save(); }; g.restore = () => { if (was.length) g.globalAlpha = /** @type {number} */ (was.pop()); restore(); }; g.globalAlpha = 1; g.fill = g.stroke = g.fillRect = g.drawImage = put; k.shape(g, 'M0 0 L400 0 L300 500 L-100 500 Z', 'c', o); return { seen, after: g.globalAlpha }; };
      const whole = inked({}); const light = inked({ soft: 0.35 }); assert.ok(Math.max(...whole.seen) > 0.9, name); assert.ok(light.seen.length > 0 && Math.max(...light.seen) <= 0.36, `${name}: ${light.seen}`); assert.equal(light.after, 1, `${name}: what is drawn next is whole`);
    }
    assert.match(fs.readFileSync(path.join(ASSETS, 'skills', 'motion', 'SKILL.md'), 'utf8'), /soft: 0\.35/);
  }));

  test('lol-styles: in neon, a glow is asked of its own corner of the picture, wide enough for all its light: with the whole picture for each, one picture took a second and more without a graphics card', () => drawn(async () => {
    const { style } = await import('../../../assets/agent-page/lol-styles.mjs'); const k = style('neon'); const { g } = kept(); const W = 1920; const H = 1080;
    /** What may be drawn on, and the outline being traced, as boxes of the picture: [left, top, right, bottom]. @type {number[]} */ let clip = [0, 0, W, H]; /** @type {number[][]} */ let one = []; /** @type {any[]} */ const was = []; const { save, restore } = g; g.shadowBlur = 0;
    const at = (/** @type {number} */ x, /** @type {number} */ y) => { const m = g.getTransform(); one.push([m.a * x + m.c * y + m.e, m.b * x + m.d * y + m.f]); }; const box = () => [Math.min(...one.map(([x]) => x)), Math.min(...one.map(([, y]) => y)), Math.max(...one.map(([x]) => x)), Math.max(...one.map(([, y]) => y))];
    g.save = () => { was.push([clip, g.shadowBlur]); save(); }; g.restore = () => { if (was.length) [clip, g.shadowBlur] = was.pop(); restore(); }; g.beginPath = () => { one = []; }; g.moveTo = g.lineTo = at; g.rect = (/** @type {number} */ x, /** @type {number} */ y, /** @type {number} */ w, /** @type {number} */ h) => { at(x, y); at(x + w, y + h); };
    g.clip = (/** @type {any} */ rule) => { if (rule !== 'evenodd') { const b = box(); clip = [Math.max(clip[0], b[0]), Math.max(clip[1], b[1]), Math.min(clip[2], b[2]), Math.min(clip[3], b[3])]; } };
    let glows = 0; let sheets = 0; const glow = (/** @type {number[]} */ b, /** @type {number} */ thick) => { if (!g.shadowBlur) return; glows += 1; sheets += (clip[2] - clip[0]) * (clip[3] - clip[1]) / W / H; const e = thick + g.shadowBlur * 1.5; const light = [Math.max(0, b[0] - e), Math.max(0, b[1] - e), Math.min(W, b[2] + e), Math.min(H, b[3] + e)]; assert.ok(clip[0] <= light[0] && clip[1] <= light[1] && clip[2] >= light[2] && clip[3] >= light[3], `its light is cut: ${clip.map(Math.round)} for ${light.map(Math.round)}`); };
    g.stroke = () => { const m = g.getTransform(); glow(box(), g.lineWidth / 2 * Math.sqrt(Math.abs(m.a * m.d - m.b * m.c))); }; g.fill = () => glow(box(), 0);
    g.fillText = (/** @type {string} */ s, /** @type {number} */ x, /** @type {number} */ y, thick = 0) => { const m = g.measureText(s); one = []; at(x, y - m.actualBoundingBoxAscent); at(x + m.width, y + m.actualBoundingBoxDescent); glow(box(), thick); }; g.strokeText = (/** @type {string} */ s, /** @type {number} */ x, /** @type {number} */ y) => g.fillText(s, x, y, g.lineWidth / 2);
    k.begin(g, 1); k.put(g, 'person', { x: 900, y: 900, size: 400, pose: 'wave', turn: 0.3 }); k.line(g, 'M200 200 L500 260', 'a', 30, { show: 0.5 }); k.title(g, 'Bonjour', { x: 200, y: 200, size: 120 }); k.text(g, 'Vendredi, à huit heures', { x: 200, y: 500, size: 50 });
    assert.ok(glows > 60 && sheets < glows * 0.05, `${glows} glows, on sheets that make ${sheets.toFixed(1)} times the picture`);
    glows = sheets = 0; k.title(g, 'Oh', { x: 900, y: 500, size: 60, glow: true }); assert.ok(glows === 6 && sheets < 0.5, `words that shine: ${glows} glows, ${sheets.toFixed(1)} times the picture`);
  }));

  // The sheet that leaves moves to the left a little before the new one has come: 8 points at the right edge had nothing behind them for a tenth of a second (2027-01-01).
  test('lol-styles: in the torn passage of cut paper, the sheet that leaves is also where it was, so no point is bare', () => drawn(async () => {
    const { style } = await import('../../../assets/agent-page/lol-styles.mjs'); const k = style('papier'); const u = {};
    for (const p of [0, 0.15, 0.25, 0.5]) { const { g } = kept(); /** @type {any[][]} */ const put = []; g.drawImage = (/** @type {any[]} */ ...a) => { put.push(a); }; k.ENTER[k.enter](g, u, {}, p, k.colors); assert.ok(put[0][0] === u && put[0][1] === 0 && put[0][2] === 0, String(p)); }
  }));
  // A film of the farm's model, counted on 2027-01-01: its second line was put at `title.x + 6`, which was no number, and no letter of it was ever drawn.
  test('lol-styles: what a title gives back says where it is, x and y as well as its four sides, so that a line is put under it', () => drawn(async () => {
    const { style } = await import('../../../assets/agent-page/lol-styles.mjs'); const k = style('affiche'); const { g, texts } = kept(); k.begin(g, 1, true);
    for (const align of ['left', 'center', 'right']) { const b = k.title(g, 'Deux ans', { x: 900, y: 300, size: 140, align }); assert.deepEqual([b.x, b.y], [b.left, b.top], align); assert.ok(b.right > b.x && b.bottom > b.y); texts.length = 0; k.text(g, 'ici', { x: b.x + 6, y: b.bottom + 30, size: 54 }); assert.ok(texts.length >= 3); }
  }));

  test('lol-motion: a logo whose ground is transparent already is not touched, however dark it is; one half on nothing, half on white, loses the white only', () => {
    const N = 48; const inside = (/** @type {number} */ i) => Math.hypot(i % N - 24, Math.floor(i / N) - 24) < 16;
    for (const mark of [[0, 0, 0], [20, 24, 48], [50, 50, 50], [32, 112, 92]]) for (const white of [0, N / 2]) {
      const px = new Uint8ClampedArray(N * N * 4); for (let i = 0; i < N * N; i += 1) px.set(inside(i) ? [...mark, 255] : i % N >= N - white ? [255, 255, 255, 255] : [0, 0, 0, 0], i * 4);
      const was = px.slice(); assert.equal(M.cutOut(px, N, N), true); if (!white) assert.deepEqual(px, was, `${mark}: as it was`);
      for (let i = 0; i < N * N; i += 1) assert.equal(px[i * 4 + 3], inside(i) ? 255 : 0, `${mark}, ${white ? 'half on white' : 'on nothing'}: the point ${i % N}, ${Math.floor(i / N)}`);
    }
  });

  test('lol-motion: words over a sheet as tall as the picture are on its ground, and over a person seen from near they are not', () => {
    const title = { x: 110, y: 100, w: 960, h: 110 }; const box = { x: 440, y: -150, w: 1020, h: 1149, thing: true };      // a night sky that a model drew behind everything, 2027-01-01: two corrections asked for nothing
    assert.equal(M.behind(title, { ...box, s: 'nuit' }, 1080), false); assert.equal(M.behind(title, { ...box, s: 'person' }, 1080), true);
    assert.equal(M.behind(title, { ...box, s: 'nuit', y: 80, h: 500 }, 1080), true); assert.equal(M.behind(title, { ...box, s: 'person', x: 1100 }, 1080), false); assert.equal(M.behind(title, { ...box, s: 'sign', h: 300, thing: false }, 1080), false);
  });
  test('lol-shapes: lines of about the same length, every word in order, and never a break French forbids', async () => {
    const { lines } = await import('../../../assets/agent-page/lol-shapes.mjs');
    const wide = (/** @type {string} */ s) => s.length * 100;
    const long = 'Une phrase beaucoup trop longue pour la largeur demandée par la personne qui a écrit ce film sans jamais le voir';
    const l = lines(long, 3000, wide);
    assert.equal(l.join(' '), long);
    assert.ok(l.length === 5 && l.every((x) => wide(x) <= 3000), JSON.stringify(l));
    // 'La température à / Paris' before (2026-12-29, the first films LOL Vibe made).
    assert.deepEqual(lines('La température à Paris', 1700, wide), ['La température', 'à Paris']);
    assert.deepEqual(lines('Court', 1700, wide), ['Court']);
    assert.deepEqual(lines('Un\nDeux trois', 1700, wide), ['Un', 'Deux trois'], 'the breaks somebody chose stay');
    const fr = lines('Samedi 6 février de 10 h à 18 h : « entrez » !', 1, wide);
    assert.deepEqual(fr, ['Samedi', '6', 'février', 'de', '10\u00a0h', 'à', '18\u00a0h\u00a0:', '«\u00a0entrez\u00a0»\u00a0!'], 'nor between a number and its unit, nor before French punctuation');
  });

  test('lol-shapes: path() reads an SVG path as points: every command, relative or not, numbers glued together', async () => {
    const { path, bounds, morph, circle, box } = await import('../../../assets/agent-page/lol-shapes.mjs');
    const size = (/** @type {any} */ s) => { const q = bounds(s); return [q.x, q.y, q.w, q.h].map((v) => Math.round(v * 10) / 10); };
    assert.deepEqual(size(path('M0 0 L100 0 L100 50 L0 50 Z')), [0, 0, 100, 50]);
    assert.deepEqual(size(path('m10,10h90v40h-90z')), [10, 10, 90, 40]);
    assert.deepEqual(size(path('M-5-5L.5.5')), [-5, -5, 5.5, 5.5], 'numbers with nothing between them');
    const round = size(path('M0 50A50 50 0 0 1 100 50A50 50 0 0 1 0 50Z'));   // a circle in two arcs
    assert.ok(round.every((v, i) => Math.abs(v - [0, 0, 100, 100][i]) < 1), JSON.stringify(round));
    assert.deepEqual(size(path('M0 50a50 50 0 01100 0a50 50 0 01-100 0z')), round, 'the same, with its flags glued');
    // the next arc's numbers are not flags: "118 A49 49 0 1 0" once read 118's first two figures as the flags of a wrong arc, and a drop came out three times its size
    assert.deepEqual(size(path('M257 118 A49 49 0 1 0 355 118 A49 49 0 1 0 257 118 Z')).slice(2), [98, 98], 'a circle whose numbers hold 0 and 1');
    const wrong = []; for (let i = 0; i < 400; i += 1) {
      const r = 5 + (i * 37) % 200; const x = r + (i * 101) % 1500; const y = r + (i * 53) % 800; const ok = (/** @type {number[]} */ q) => Math.abs(q[2] - 2 * r) < 1 + r / 50 && Math.abs(q[3] - 2 * r) < 1 + r / 50;
      for (const d of [`M${x - r} ${y} A${r} ${r} 0 1 1 ${x + r} ${y} A${r} ${r} 0 1 1 ${x - r} ${y} Z`, `M${x - r} ${y}a${r} ${r} 0 01${r}-${r}a${r} ${r} 0 01${r} ${r}a${r} ${r} 0 01-${r} ${r}a${r} ${r} 0 01-${r}-${r}z`]) if (!ok(size(path(d)))) wrong.push(d);
    }
    assert.deepEqual(wrong, [], 'circles of every size and place, written in two arcs or in four glued ones');
    assert.deepEqual(path('M0 0L10 0ZM20 20L30 20').map((/** @type {any} */ p) => p.z), [true, false], 'two outlines, one closed');
    for (const d of ['M0 0C0 50 100 50 100 0S200 -50 200 0', 'M0 0Q50 80 100 0T200 0']) { const q = size(path(d)); assert.ok(q[2] === 200 && q[1] < -5 && q[3] > 20, `${d}: ${q}`); }
    const from = circle(0, 0, 50); const to = box(0, 0, 200, 100);
    assert.deepEqual([size(morph(from, to, 0)), size(morph(from, to, 1))].map((x) => x.map(Math.round)), [[-50, -50, 100, 100], [0, 0, 200, 100]], 'one outline becomes another');
  });

  const skill = () => fs.readFileSync(path.join(ASSETS, 'skills', 'motion', 'SKILL.md'), 'utf8').replace(/\r\n/g, '\n');

  test('motion, the skill: its files are a film the page plays, on what the library exports, and it names the page\'s own buttons', async () => {
    const { indexHtml, readFilm } = await import('../../../renderer/chat/projects/film.mjs');
    const md = skill();
    assert.equal((md.match(/```html\n([\s\S]*?)```/) || [])[1], indexHtml('fr'), 'the one page of every film, LOL Motion\'s own');
    const list = /** @type {any} */ (readFilm((md.match(/```json\n([\s\S]*?)```/) || [])[1])); assert.ok(list.ok && list.film.shots.length === 1 && list.film.shots[0].ask, list.why);
    const names = (md.match(/import \{ ([^}]+) \} from '\/lol-motion\.mjs'/) || [])[1].split(', ');
    for (const n of [...names, 'picture', 'clip', 'drawing']) assert.equal(typeof (/** @type {any} */ (M)[n]), 'function', `${n} is not in the library`);
    for (const n of ['prog', 'mix', 'rand', 'circle', 'box', 'poly', 'picture', 'clip', 'drawing', 'k.set', 'k.front', 'k.put', 'k.camera', 'k.title', 'k.text', 'k.bars', 'k.photo', 'k.shape', 'k.line', 'k.mark']) assert.ok(md.includes(`${n}(`), `the skill never shows ${n}`);
    // The shot it teaches, run: the list's id is its folder, and it draws with nothing but what it imports and is given.
    assert.ok(md.includes(`shots/${list.film.shots[0].id}/shot.mjs`));
    const code = (md.match(/```js\n(import \{ prog[\s\S]*?)```/) || [])[1].replace(/^import .*$/gm, '').replace('export default', 'made =');
    /** @type {string[]} */ const drew = []; const k = new Proxy({}, { get: (_t, n) => (/** @type {any[]} */ ...a) => { drew.push(String(n)); if (n === 'camera') a[3](); return { bottom: 0 }; } });
    const box = vm.createContext({ ...Object.fromEntries(names.map((n) => [n, /** @type {any} */ (M)[n]])), lina: {}, made: null }); vm.runInContext(code, box);
    box.made(k).draw({}, 1, { seconds: 4, width: 1920, height: 1080 }); assert.deepEqual(drew, ['set', 'camera', 'put', 'put', 'front', 'title']);
    new vm.Script(`(() => {${(md.match(/```js\n(const kite[\s\S]*?)```/) || [])[1]}})`);
    const lib = fs.readFileSync(path.join(ASSETS, 'agent-page', 'lol-motion.mjs'), 'utf8');
    // The words of the page's buttons are words: `back` was there twice, and the button showed a function's code (2026-12-31).
    const says = (lib.match(/^const say = FR \? (\{[\s\S]*?^\}) : (\{[\s\S]*?^\});/m) || []).slice(1); assert.equal(says.length, 2);
    for (const w of says) for (const k of ['play', 'pause', 'sheet', 'back', 'make', 'stop']) assert.equal(vm.runInNewContext(`typeof (${w}).${k}`), 'string', k);
    for (const w of ['Planche', 'Contact sheet', 'Fabriquer le film', 'Enregistrer']) assert.ok(md.includes(w) && lib.includes(w), w);
  });

  test('motion, the skill: it names every style, palette, subject, place and pose the library has, and no other', async () => {
    const { SUBJECTS, SETS } = await import('../../../assets/agent-page/lol-subjects.mjs');
    const { STYLES } = await import('../../../assets/agent-page/lol-styles.mjs');
    const md = skill();
    const rows = [...md.matchAll(/^\| `(\w+)` \|[^|]*\| ([^|]*) \|/gm)].map((m) => [m[1], (m[2].match(/\w+/g) || [])]);
    assert.deepEqual(rows, Object.entries(STYLES).map(([n, s]) => [n, Object.keys(/** @type {any} */ (s).palettes)]));
    const things = ((md.match(/\*\*Things:\*\* ([^.]*)\./) || [])[1].match(/\w+/g) || []);
    assert.deepEqual([...things, 'person', 'crowd'].sort(), Object.keys(SUBJECTS).sort());
    const places = ((md.match(/\*\*Places,\*\*([\s\S]*?)- \*\*Colours/) || [])[1].match(/`(\w+)`/g) || []).map((x) => x.replace(/`/g, '')).filter((x) => x !== 'x');
    assert.deepEqual(places.sort(), Object.keys(SETS).sort());
    const drawn = fs.readFileSync(path.join(ASSETS, 'agent-page', 'lol-subjects.mjs'), 'utf8');
    const poses = ((md.match(/`pose` \(`([^`]+)`/) || [])[1] || '').split(' '); assert.equal(poses.length, 9); for (const w of poses) assert.ok(new RegExp(`\\b${w}\\b`).test(drawn), `${w} is not drawn`);
    const { style } = await import('../../../assets/agent-page/lol-styles.mjs'); for (const [n, last] of /** @type {[string, number][]} */ ([['skin', 3], ['hair', 3]])) { assert.match(md, new RegExp(`\`${n}0\` to \`${n}${last}\``)); assert.equal(style('affiche').colors[`${n}s`].length, last + 1); }
  });

  test('lol-mediabunny.mjs is Mediabunny 1.66.8 as published (MPL-2.0), its licence beside it', () => {
    const file = fs.readFileSync(path.join(ASSETS, 'agent-page', 'lol-mediabunny.mjs'));
    assert.equal(crypto.createHash('sha256').update(file).digest('hex'), 'e3792bdb58f6ea8de3d74a30b380057661a7621447a54df21090a0b3c8da8d8b', 'npm mediabunny@1.66.8, dist/bundles/mediabunny.min.mjs');
    assert.match(fs.readFileSync(path.join(ASSETS, 'agent-page', 'lol-mediabunny.LICENSE.txt'), 'utf8'), /^Mozilla Public License Version 2\.0/);
  });
  // The farm's model drew a hand from outlines in three films of an egg broken over a bowl: "a black club", "a red dome" (2027-01-01). The library has one, and what it holds is in it, not on it.
  test('lol-subjects: a hand holds a thing between its fingers and its thumb, its arm goes past the edge wherever it is, and the seven flat styles draw it', () => drawn(async () => {
    const { bounds, path: line } = await import('../../../assets/agent-page/lol-shapes.mjs'); const { style, STYLES } = await import('../../../assets/agent-page/lol-styles.mjs'); const egg = (/** @type {any} */ k, /** @type {any} */ g) => k.shape(g, 'M-127 0 L127 0 L127 -300 L-127 -300 Z', 'egg'); const little = (/** @type {any} */ k, /** @type {any} */ g) => { g.save(); g.translate(20, -30); k.shape(g, 'M-31 30 L31 30 L31 -34 L-31 -34 Z', 'egg'); g.restore(); };
    /** Every outline in the order it is drawn, where it is in the picture. */ const drawing = (/** @type {any} */ o) => { /** @type {{c: string, x0: number, x1: number, y0: number, y1: number}[]} */ const all = []; const { g } = kept(); g.canvas = { width: 1920, height: 1080 }; const k = style('affiche'); k.begin(g, 1); const shape = k.shape; k.shape = (/** @type {any} */ _g, /** @type {any} */ s, /** @type {string} */ c) => { const b = bounds(typeof s === 'string' ? line(s) : s); const m = g.getTransform(); const q = [[b.x, b.y], [b.x + b.w, b.y], [b.x, b.y + b.h], [b.x + b.w, b.y + b.h]].map(([x, y]) => [m.a * x + m.c * y + m.e, m.b * x + m.d * y + m.f]); all.push({ c, x0: Math.min(...q.map((p) => p[0])), x1: Math.max(...q.map((p) => p[0])), y0: Math.min(...q.map((p) => p[1])), y1: Math.max(...q.map((p) => p[1])) }); }; k.put(g, 'hand', { skin: 'skin', top: 'sleeve', t: 0, ...o }); k.shape = shape; return all; };
    for (const face of [1, -1]) for (const size of [90, 250, 540]) for (const x of [300, 960, 1700]) for (const thing of [egg, little]) {
      const all = drawing({ x, y: 700, size, face, hold: thing }); const i = all.findIndex((p) => p.c === 'egg'); const held = all[i]; const said = `${thing === egg ? '' : 'drawn small, '}face ${face}, ${size} high, at ${x}`; assert.ok(i > 0, said);
      if (thing === egg) assert.ok(Math.abs((held.x0 + held.x1) / 2 - x) < 1 && Math.abs(held.y1 - 700) < 1 && Math.abs(held.y1 - held.y0 - size) < size * 0.02, `${said}: it stands where it would alone, as high`);
      const on = (/** @type {any} */ p) => p.c === 'skin' && p.x0 < held.x1 && p.x1 > held.x0 && p.y0 < held.y1 && p.y1 > held.y0; const over = all.slice(i + 1).filter(on); assert.ok(all.slice(0, i).filter(on).length >= 4, `${said}: fingers behind it`);
      assert.ok(over.some((p) => p.x0 < held.x0) && over.some((p) => p.x1 > held.x1), `${said}: one side under the thumb, the other under the fingertips`); assert.ok(held.x1 - held.x0 > 1.6 * Math.max(...over.map((p) => Math.min(p.x1, held.x1) - Math.max(p.x0, held.x0))), `${said}: and it is seen`);
      const sleeve = all.filter((p) => p.c === 'sleeve'); assert.ok(face === 1 ? Math.min(...sleeve.map((p) => p.x0)) < 0 : Math.max(...sleeve.map((p) => p.x1)) > 1920, `${said}: the end of its arm is never seen`);
    }
    const tip = Math.max(...drawing({ x: 960, y: 540, size: 300, pose: 'point' }).map((p) => p.x1)); assert.ok(Math.abs(tip - 960) < 3, `its finger touches x: ${tip}`); /** In Matter and light it is a figure: a short arm, or the hand would be a point at the end of it, and what it holds among its own outlines. */ const { SUBJECTS } = await import('../../../assets/agent-page/lol-subjects.mjs');
    const figure = (/** @type {any} */ o) => { /** @type {number[]} */ const xs = []; let n = 0; const { g } = kept(); const see = (/** @type {any} */ _g, /** @type {any} */ s) => { const b = bounds(typeof s === 'string' ? line(s) : s); const m = g.getTransform(); n += 1; xs.push(m.a * b.x + m.e, m.a * (b.x + b.w) + m.e); }; SUBJECTS.hand.draw({ volume: true, shape: see, line: see, put() {} }, g, o); return { n, wide: Math.max(...xs) - Math.min(...xs) }; };
    const alone = figure({ pose: 'hold' }); assert.ok(alone.wide < 620, `${alone.wide} wide`); assert.equal(figure({ hold: 'pencil' }).n, alone.n + 4, 'a pencil is four outlines');
    for (const name of Object.keys(STYLES).filter((n) => n !== 'matiere')) for (const pose of ['hold', 'open', 'point']) { const k = style(name); const { g } = kept(); g.canvas = { width: 1920, height: 1080 }; let n = 0; g.fill = g.stroke = g.fillRect = g.drawImage = () => { n += 1; }; k.begin(g, 1); n = 0; k.put(g, 'hand', { x: 900, y: 700, size: 300, pose }); assert.ok(n >= 10, `${name}, ${pose}: ${n}`); }
  }));

  test('lol-subjects: what a hand holds is measured out of sight: what its drawing paints on the canvas itself, writes or marks is there once, in the hand', () => drawn(async () => {
    const { style } = await import('../../../assets/agent-page/lol-styles.mjs'); const k = style('affiche'); const { g } = kept(); g.canvas = { width: 1920, height: 1080 }; k.begin(g, 1);
    /** An empty clip hides all that is drawn, until what was before it is back. */ let hidden = false; let rects = 0; /** @type {boolean[]} */ const was = []; const [save, restore, begin] = [g.save, g.restore, g.beginPath]; g.save = () => { was.push(hidden); save(); }; g.restore = () => { hidden = was.pop() || false; restore(); }; g.beginPath = () => { rects = 0; begin(); }; g.rect = g.ellipse = g.moveTo = g.lineTo = () => { rects += 1; }; g.clip = () => { if (!rects) hidden = true; };
    /** @type {number[][]} */ const seen = []; const at = () => { const m = g.getTransform(); return [Math.round(m.e), Math.round(m.f)]; }; g.fillRect = () => { if (!hidden) seen.push(at()); }; /** @type {number[][]} */ const read = []; g.fillText = () => { if (!g.lolQuiet) read.push(at()); };
    k.put(g, 'hand', { x: 900, y: 700, size: 300, t: 0, hold: (/** @type {any} */ q, /** @type {any} */ c) => { q.shape(c, 'M0 -300 L100 0 L-100 0 Z', 'c'); c.fillStyle = '#123456'; c.fillRect(-40, -60, 80, 30); c.fillText('12', 0, -100); q.mark(c, { x: 0, y: -45, size: 40 }); } });
    const mine = seen.filter(([x, y]) => x < 1000 && y < 800); assert.deepEqual([mine, read], [[[900, 700]], [[900, 700]]]); assert.deepEqual(k.marked().marks.map((/** @type {any} */ m) => Math.round(m.place.x + m.place.w / 2)), [900]);
  }));

  test('lol-subjects: in the classroom, nobody wears the colour of its floor or its wall, nor sits on it; what was asked stays', async () => {
    const { SUBJECTS, SETS } = await import('../../../assets/agent-page/lol-subjects.mjs'); const g = new Proxy({}, { get: () => () => {}, set: () => true });
    const worn = (/** @type {string[]} */ behind, /** @type {any} */ o) => { /** @type {string[]} */ const l = []; SUBJECTS.person.draw({ behind, shape: (/** @type {any} */ _g, /** @type {any} */ _s, /** @type {string} */ c) => l.push(c), line() {}, put() {} }, g, o); return l; };
    const behind = SETS.classe.behind({}); assert.deepEqual([behind, SETS.classe.behind({ wall: 'b' })], [['c', 'd'], ['c', 'b']]); let same = 0;
    for (let who = 0; who < 200; who += 1) for (const pose of ['sit', 'stand']) { const [free, there] = [worn([], { who, pose }), worn(behind, { who, pose })]; assert.ok(!there.some((c) => behind.includes(c)), `${pose} ${who}: ${there}`); if (!free.some((c) => behind.includes(c))) { same += 1; assert.deepEqual(there, free); } }
    assert.ok(same > 40, 'who was seen already is drawn as before'); assert.ok(worn(behind, { who: 1, pose: 'sit', legs: 'c', seat: 'd' }).includes('c'), 'asked for, it is theirs');
  });
};
