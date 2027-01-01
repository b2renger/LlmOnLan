// @ts-check
// The words a film writes over a picture or a clip (MOTION_IDEAS_PLAN step 8): "words" in the shot's line of film.json. Here: how they are read there is
// chosen by what is under them, in every style; what is too long for the picture or for the seconds is known; and they stay through the agent's turns.
// How it looks was seen on sheets, ten clips in every palette (docs/DEVLOG.md, 2027-01-01). The field: film-panel.test.mjs; the real client: harness k68.
import assert from 'node:assert/strict';
import { STYLES, aboutOver, askLook, askShots, takesWords, withHands } from '../../../renderer/chat/projects/film.mjs';
import { contrast, reads, rgb } from '../../../assets/agent-page/lol-colours.mjs';
import { wordsOver } from '../../../assets/agent-page/lol-shapes.mjs';
import { canvas, drawn } from './film-ready.test.mjs';

export default (/** @type {any} */ test) => {
  /** What a picture is under the words: the same colour everywhere, two by turns, or a colour for each place. @param {(t: number) => string[]|((x: number, y: number) => string)} what */
  const look = async (/** @type {string} */ name, /** @type {string} */ palette, /** @type {(t: number) => string[]|((x: number, y: number) => string)} */ what, text = 'Portes ouvertes\nSamedi, 10 h', o = {}) => {
    const { style, overPicture } = await import('../../../assets/agent-page/lol-styles.mjs'); const k = style(name, { palette }); let now = /** @type {any} */ (['#000000']);
    const doc = /** @type {any} */ (globalThis).document; const own = doc.createElement; doc.createElement = () => { const c = canvas(); const g = c.getContext('2d'); g.getImageData = (/** @type {number} */ x, /** @type {number} */ y, /** @type {number} */ w, /** @type {number} */ h) => { const one = (/** @type {string} */ hex) => { const [r, v, b] = rgb(hex); return (255 * 2 ** 24) + (b * 65536) + (v * 256) + r; }; const px = typeof now === 'function' ? [] : now.map(one); const all = new Uint32Array(w * h); for (let i = 0; i < all.length; i += 1) all[i] = px.length ? px[i % px.length] : one(now(x + i % w, y + Math.floor(i / w))); return { data: new Uint8ClampedArray(all.buffer) }; }; return c; };
    try { return { k, ...await overPicture(k, text, { width: 1920, height: 1080, seconds: 6, from: 0.1, paint: (_g, t) => { now = what(t); }, ...o }) }; } finally { doc.createElement = own; }
  };

  test('words over a picture: in every style they are read on a dark one, a light one and a busy one, and on a clip that goes from one to the other', () => drawn(async () => {
    for (const [name, palettes] of Object.entries(STYLES)) for (const palette of palettes) {
      const at = async (/** @type {(t: number) => string[]} */ what) => (await look(name, palette, what)).way; const night = await at(() => ['#101018']); const day = await at(() => ['#f4f4f0']);
      const light = contrast((await look(name, palette, () => ['#101018'])).k.hex('letters'), '#000000') > 4.5;
      // Letters that are light already have no other ink for a light picture; dark ones, an ink on paper too, turn light on a dark one.
      assert.deepEqual([night, day], light ? [{ backed: false }, { backed: true }] : [{ backed: false, dark: true }, { backed: false }], `${name}/${palette}`);
      // Black and white side by side, and a clip that turns from night to day: no letters alone are read on that.
      assert.deepEqual([await at(() => ['#000000', '#ffffff']), await at((t) => [t < 5 ? '#101018' : '#f4f4f0'])], [{ backed: true }, { backed: true }], `${name}/${palette}`);
    }
    // A lamp behind the first word of the small line alone: little of all that is written, too much of that line.
    assert.deepEqual((await look('affiche', 'rouge', () => (x, y) => (x < 200 && y > 935 ? '#ffffff' : '#101018'), 'Portes ouvertes à tous\nSamedi, 10 h')).way, { backed: true });
  }));

  test('words over a picture: one point in twenty may be hard to read, no more, and every look counts', () => {
    const px = (/** @type {number} */ bad) => Array.from({ length: 100 }, (_, i) => (i < bad ? [255, 255, 255] : [0, 0, 0])); assert.deepEqual([reads(['#ffffff'], [px(5)]), reads(['#ffffff'], [px(6)]), reads(['#ffffff'], [px(0), px(6), px(0)]), reads(['#ffffff', '#000000'], [px(50)])], [true, false, false, true]);
    assert.deepEqual([reads(['#1660b8'], [[[200, 200, 200]]], true), reads(['#1660b8'], [[[20, 20, 20]]], true)], [true, false], 'an ink printed over the dark is dark');
  });

  test('words over a picture: a moment that does not open leaves them a ground; what is too long for the picture or for the seconds is known', () => drawn(async () => {
    const calm = () => ['#101018']; assert.deepEqual((await look('affiche', 'rouge', () => { throw new Error('gone'); })).way, { backed: true });
    const short = await look('affiche', 'rouge', calm, 'Merci'); assert.ok(!short.long && short.need < 1.2, String(short.need)); const long = await look('affiche', 'rouge', calm, 'un mot après un autre '.repeat(60).trim()); assert.ok(long.long && long.need > 60);
    for (const [width, height] of [[1920, 1080], [1080, 1920], [1080, 1080]]) for (const text of ['Merci', 'Portes ouvertes de l’école\nSamedi 7 février, de 10 h à 17 h, entrée libre par la cour', 'Une phrase entière, bien plus longue qu’un titre, que l’on veut lire sur le plan sans se presser, du début à la fin']) for (const name of Object.keys(STYLES)) {
      /** @type {number[][]} */ const boxes = []; const r = await look(name, '', calm, text, { width, height }); const c = canvas(); Object.assign(c, { width, height }); const g = c.getContext('2d'); g.lolText = (/** @type {string} */ _s, /** @type {number} */ x, /** @type {number} */ y, /** @type {number} */ w, /** @type {number} */ h, /** @type {number} */ size) => boxes.push([x, y, w, h, size]);
      r.draw(g, 0.05); assert.equal(boxes.length, 0, 'not before they arrive'); r.draw(g, 5.9); assert.ok(boxes.length && !r.long, `${name} ${width}`); for (const [x, y, w, h, size] of boxes) assert.ok(x >= width * 0.05 && y >= height * 0.05 && x + w <= width * 0.95 && y + h <= height * 0.95 && size >= height / 45, `${name} ${width}x${height}: ${[x, y, w, h, size].map(Math.round)}`);
    }
  }));

  const film = { title: 'F', width: 1920, height: 1080, style: 'affiche', palette: 'rouge', lang: 'en', shots: /** @type {any[]} */ ([]) }; const has = (/** @type {any[]} */ ...shots) => ({ ...film, shots });
  test('words over a picture: a list whoever wrote it, and which shots take them', () => {
    assert.deepEqual([wordsOver({ words: ' A\nB ' }), wordsOver({ words: ['A', { say: 'B' }, 3, null] }), wordsOver({}), wordsOver(null)], ['A\nB', 'A\nB', '', '']);
    assert.deepEqual([{ file: 'x.mp4' }, { maker: 'comfyq' }, { maker: 'blender' }, {}, { maker: '3d' }, { file: 'x.mp4', chart: { table: 'table-1', kind: 'bars' } }].map(takesWords), [true, true, true, false, false, false]);
  });
  test('words over a picture: they stay when the agent writes the list without them, "" takes them off, and a shot it draws itself gets none back', () => {
    const was = has({ id: 'a', file: 'x.mp4', words: 'Merci', wordsByHand: true }); const after = (/** @type {any} */ s) => { const s2 = withHands(has({ id: 'a', ...s }), ['shots/a/x.mp4', 'shots/a/shot.mjs'], was, ['shots/a/x.mp4']).shots[0]; return [s2.words, s2.wordsByHand]; };
    assert.deepEqual([after({ file: 'x.mp4' }), after({ file: 'x.mp4', words: 'Merci' }), after({ file: 'x.mp4', words: '' }), after({ file: 'x.mp4', words: 'Bravo', wordsByHand: true }), after({})], [['Merci', true], ['Merci', true], ['', undefined], ['Bravo', undefined], [undefined, undefined]]);
    const same = has({ id: 'a', file: 'x.mp4' }); assert.equal(withHands(same, ['shots/a/x.mp4'], same, ['shots/a/x.mp4']), same, 'a film without such words is not touched');
  });
  test('words over a picture: the agent is told of them only where they matter: a film that has such a shot, a scene for Blender, the pictures of the look', () => {
    assert.equal(aboutOver(has({ id: 'a' }, { id: 'c', chart: { table: 'table-1', kind: 'bars' } })), ''); assert.match(aboutOver(has({ id: 'a' }, { id: 'b', maker: 'comfyq' })), /this shot is a file: “b”\./);
    const scene = { id: 'a', maker: 'blender', ask: 'A chair turns', words: 'La chaise' }; assert.match(askShots(has(scene), ['a']), /at the bottom left: "La chaise"\. Draw no letters/); assert.doesNotMatch(askShots(has({ ...scene, maker: '3d' }), ['a']) + askShots(has({ ...scene, words: undefined }), ['a']), /Draw no letters/);
    const cells = [{ id: 'a', n: 1, at: 1, i: 0 }]; assert.match(askLook(has(scene), cells), /written over it afterwards/); assert.doesNotMatch(askLook(has(scene), cells), /La chaise/); assert.doesNotMatch(askLook(has({ ...scene, words: undefined }), cells), /written over it/);
  });
};
