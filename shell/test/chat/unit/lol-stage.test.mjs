// assets/agent-page/lol-stage.mjs and lol-matter.mjs, the films with matter and light (FILM_CRAFT_PLAN), in Node: no picture is drawn here
// (the harness's k51-j draws them). What these tests protect:
//   - the skill's own example runs, whole, in the three shapes a film may have, with nothing wrong said of it;
//   - each fault is said, in words, and only when it is there: a film a model writes is corrected from these sentences alone;
//   - the skill names only verbs, forms and matters the library has;
//   - the movements start where they are, end where they must, and never go through the ground.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ASSETS = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', '..', '..', 'assets');
const skill = () => fs.readFileSync(path.join(ASSETS, 'skills', 'motion-matter', 'SKILL.md'), 'utf8').replace(/\r\n/g, '\n');
/** A canvas that measures letters as a bold sans serif does, about, and draws nothing. */
const canvas = () => { const c = { width: 1, height: 1, getContext: () => g }; const g = { canvas: c, font: '', scale() {}, fillText() {}, fillRect() {}, measureText: (/** @type {string} */ s) => { const px = Number((/(\d+(\.\d+)?)px/.exec(g.font) || [])[1]) || 10; return { width: s.length * px * 0.56, actualBoundingBoxAscent: px * 0.73, actualBoundingBoxDescent: /[gjpqyç,]/.test(s) ? px * 0.2 : 0 }; }, getImageData: (/** @type {number} */ _x, /** @type {number} */ _y, /** @type {number} */ w, /** @type {number} */ h) => ({ data: new Uint8ClampedArray(w * h * 4) }) }; return c; };
const SHAPES = [[1920, 1080], [1080, 1080], [1080, 1920]];

export default (test) => {
  /** @type {any} */ let L = null; /** @type {any} */ let M = null;
  const ready = async () => {
    if (L) return; const g = /** @type {any} */ (globalThis); const had = g.document;
    g.document = { documentElement: { lang: 'en' }, createElement: canvas };
    try { M = await import('../../../assets/agent-page/lol-matter.mjs'); L = await import('../../../assets/agent-page/lol-stage.mjs'); } finally { if (had === undefined) delete g.document; else g.document = had; }
  };
  /** What the check says of each shot of a list: solid letters are cut out while it looks, so the canvas is there. */
  const said = (/** @type {any[]} */ list, [width, height] = SHAPES[0]) => { const g = /** @type {any} */ (globalThis); const had = g.document; g.document = { createElement: canvas }; try { return L.stage(list, { width, height, hex: (/** @type {string} */ r) => ({ a: '#d6533a', b: '#2f6fb0', c: '#e7a534', d: '#4c8f5a', ink: '#16130f', white: '#f4efe6', ground: '#e9e2d6' }[r]) }).map((/** @type {any} */ s) => (s.check ? s.check({ seconds: s.seconds }) : null)); } finally { if (had === undefined) delete g.document; else g.document = had; } };
  const ball = { kind: 'ball', at: [0, 0.5, 0], size: [0.5, 0.5, 0.5], color: 'a' };
  /** A film of two shots with nothing wrong in it; one thing changed in its first one. */
  const film = (/** @type {any} */ change = {}, last = {}) => [
    { seconds: 3, ground: 'day', size: 'medium', leave: 'up', words: [{ say: 'one', on: 'floor', at: 0.4 }], things: () => ({ ball }), ...change },
    { seconds: 3, ground: 'night', size: 'wide', words: [{ say: 'two', on: 'caption', at: 0.6 }], things: () => ({ ball }), ...last }];

  test('motion-matter: its example runs in a wide film, a square one and a phone’s, and has no fault', async () => {
    await ready();
    const code = [...skill().matchAll(/```js\n([\s\S]*?)```/g)].map((m) => m[1].replace(/^import .*\n/gm, '')); assert.equal(code.length, 2);
    const look = new Function('around', `${code[0].replace(/export const/g, 'const')}\nreturn { POT, stem, petals };`)(L.around);
    const shot = new Function('spring', 'breathe', 'POT', 'stem', 'petals', `return (${code[1].trim().replace(/^export default /, '').replace(/;$/, '')})`)(L.spring, L.breathe, look.POT, look.stem, look.petals)({});
    for (const shape of SHAPES) assert.deepEqual(said([{ ...shot, seconds: 3.4 }, ...film().slice(1)], shape), [[], []], shape.join(' x '));
  });

  test('lol-subjects: a person with a volume draws every pose the skill names, and sits on a seat of their own', async () => {
    const { SUBJECTS } = await import('../../../assets/agent-page/lol-subjects.mjs'); const md = fs.readFileSync(path.join(ASSETS, 'skills', 'motion-matter', 'SKILL.md'), 'utf8');
    const drawn = (/** @type {any} */ o) => { /** @type {any[]} */ const all = []; const g = { save() {}, restore() {}, scale() {}, translate() {}, rotate() {} }; const k = { volume: true, shape: (/** @type {any} */ _g, /** @type {any} */ s, /** @type {string} */ c, /** @type {any} */ x) => all.push({ s, c, x }) }; SUBJECTS.person.draw(k, g, o); return all; };
    const poses = (/`pose`: ([^;]+);/.exec(md) || ['', ''])[1].split(', '); assert.equal(poses.length, 9);
    for (const pose of poses) for (const face of [1, -1]) for (const { s } of drawn({ pose, face, t: 0.3, who: 2 })) assert.doesNotMatch(JSON.stringify(s), /null|NaN/, pose);
    const n = drawn({ pose: 'stand' }).length; for (const pose of ['sit', 'type']) { assert.equal(drawn({ pose }).length, n + 1, `${pose}: a seat`); assert.equal(drawn({ pose, seat: false }).length, n, `${pose}: no seat`); }
    assert.equal(drawn({ pose: 'sit', top: 'c' }).filter((x) => x.c === 'c').length, 3, 'a body and two arms: the seat takes another colour');
  });

  test('lol-subjects: a scarf and a hat sit on the neck and on the head in every pose, seated too, and the skills name them', async () => {
    const { SUBJECTS } = await import('../../../assets/agent-page/lol-subjects.mjs'); const { path: line } = await import('../../../assets/agent-page/lol-shapes.mjs');
    for (const pose of ['stand', 'walk', 'wave', 'point', 'think', 'cheer', 'sit', 'type', 'hold']) {
      let dy = 0; /** @type {number[]} */ const was = []; const g = { save() { was.push(dy); }, restore() { dy = /** @type {number} */ (was.pop()); }, scale() {}, translate(/** @type {number} */ _x, /** @type {number} */ y) { dy += y; }, rotate() {} }; /** @type {Record<string, number[]>} */ const at = {};
      const k = { volume: true, shape: (/** @type {any} */ _g, /** @type {any} */ s, /** @type {string} */ c) => { const ys = (typeof s === 'string' ? line(s) : s).flatMap((/** @type {any} */ q) => q.p.map((/** @type {number[]} */ p) => p[1] + dy)); at[c] = [Math.min(...ys, ...(at[c] || [])), Math.max(...ys, ...(at[c] || []))]; }, line() {} };
      SUBJECTS.person.draw(k, g, { pose, t: 0.3, top: 'body', skin: 'face', hairColor: 'hair', legs: 'ink', scarf: 'scarf', hat: 'hat', seat: 'seat' });
      const head = at.hair[0]; assert.ok(at.scarf[0] - head > 120 && at.scarf[0] - head < 160, `${pose}: the scarf starts under the face, ${Math.round(at.scarf[0] - head)} below the top of the hair`); assert.ok(at.hat[0] < head && at.hat[1] < head + 90, `${pose}: the hat is on the head`);
    }
    for (const s of ['motion', 'motion-matter']) { const md = fs.readFileSync(path.join(ASSETS, 'skills', s, 'SKILL.md'), 'utf8'); assert.match(md, /`scarf`, `hat`: (a colour|colours)/, s); }
    assert.match(fs.readFileSync(path.join(ASSETS, 'skills', 'motion', 'SKILL.md'), 'utf8'), /for one shot, in its `put`: `scarf: 'c'`/, 'a shot made again may write its own file only, and the person is described in look.mjs: the agent drew the scarf by hand (2026-12-31)');
  });

  test('lol-film: the letters it may name are those that come with LlmOnLan, with their licence, and the skill says them', () => {
    const at = path.join(ASSETS, 'agent-page'); const named = JSON.parse((/const LETTERS = (\[[^\]]+\])/.exec(fs.readFileSync(path.join(at, 'lol-film.mjs'), 'utf8')) || ['', '[]'])[1].replace(/'/g, '"'));
    const files = fs.readdirSync(at).filter((f) => f.endsWith('.ttf')); assert.deepEqual(files, named.map((/** @type {string} */ n) => `lol-${n}.ttf`).sort());
    const licence = fs.readFileSync(path.join(at, 'lol-letters.LICENSE.txt'), 'utf8'); const md = fs.readFileSync(path.join(ASSETS, 'skills', 'motion-matter', 'SKILL.md'), 'utf8');
    for (const f of files) { assert.equal(fs.readFileSync(path.join(at, f)).readUInt32BE(0), 0x00010000, `${f}: a TrueType file`); assert.ok(licence.includes(`${f} is `), `${f}: its licence`); assert.ok(md.includes(`\`${f.slice(4, -4)}\``), `${f}: in the skill`); }
    assert.equal(licence.split('SIL OPEN FONT LICENSE Version 1.1').length - 1, 1, 'its text once'); assert.equal((licence.match(/^lol-\S+\.ttf is .+\r?\nCopyright /gm) || []).length, files.length, 'and each maker\'s notice');
  });

  test('lol-stage: a film with nothing wrong has no fault, and a line without things is left as it is', async () => {
    await ready();
    for (const shape of SHAPES) assert.deepEqual(said(film(), shape), [[], []], shape.join(' x '));
    const other = { seconds: 3, file: 'by-hand.mp4' }; const list = [film()[0], other, film()[1]]; const out = L.stage(list, { width: 1920, height: 1080 });
    assert.equal(out[1], other); assert.deepEqual(said(list), [[], null, []]);
  });

  test('lol-stage: each shot has a place, never the same twice running, and a word on it is still read', async () => {
    await ready(); const x = { things: () => ({}) }; const places = L.placesOf(Array(9).fill(x)); assert.ok(places.every((/** @type {string} */ p, /** @type {number} */ i) => L.PLACES.includes(p) && p !== places[i - 1]), places.join());
    assert.deepEqual(L.placesOf([x, { ...x, set: 'arch' }, x, x, {}, { ...x, set: 'sky' }]), ['window', 'arch', 'disc', 'window', '', 'arch']); // a line without things has none; a place that does not exist is chosen
    const lum = (/** @type {string} */ c) => M.lin(c).reduce((/** @type {number} */ s, /** @type {number} */ v, /** @type {number} */ i) => s + v * [0.2126, 0.7152, 0.0722][i], 0);
    for (const wall of ['#f2ead8', '#12324a', '#0c0d12', '#f1b434', '#c8412e', '#2f7d4f', '#8a8a8a']) for (const color of ['a', 'b', 'c', 'd', '#ffffff']) for (const kind of ['disc', 'arch']) {
      const ink = lum(wall) > 0.18 ? '#17150f' : '#f7f0e0'; const P = { studio: { wall, ink }, S: 3, wallZ: -2, big: [{}], things: () => ({ ball: { ...ball, color } }), body: { mid: [0, 0.5, 0], lo: [-0.5, 0, -0.5], hi: [0.5, 1, 0.5] }, camera: () => ({ eye: [0, 1, 6] }) };
      const { shape, shapeColor } = L.placeOf(P, kind); assert.ok(shape.every(Number.isFinite) && shape[2] >= 0.4 && shape[2] <= 3.2, JSON.stringify(shape));
      const [hi, lo] = [lum(ink), lum(shapeColor)].sort((a, b) => b - a); const [h2, l2] = [lum(ink), lum(wall)].sort((a, b) => b - a); const least = Math.min(4.5, (h2 + 0.05) / (l2 + 0.05)); assert.ok((hi + 0.05) / (lo + 0.05) >= least - 0.05, `${ink} on ${shapeColor}, wall ${wall}`);
    }
  });

  test('lol-stage: a word shines when it is light, on the wall or on the floor, and lights nothing beside it; one that cannot is told', async () => {
    await ready(); const dull = /“one” does not shine, whatever its glow/;
    const one = (/** @type {any} */ word, ground = 'night') => said(film({ ground, words: [{ say: 'one', at: 0.4, glow: 1.5, ...word }] }, { ground: 'day' }))[0].join(' | ');
    for (const on of ['floor', 'wall']) { assert.doesNotMatch(one({ on }), dull, `${on}, at night`); assert.match(one({ on }, 'day'), dull, `${on}, dark letters by day`); assert.doesNotMatch(one({ on, glow: undefined }, 'day'), dull); }
    assert.match(one({ on: 'caption' }), dull); assert.doesNotMatch(one({ on: 'floor', color: 'a' }, 'day'), dull, 'a red word on a light floor');
    const word = { kind: 'cut', at: [0, 0.3, 1], size: [1, 0.3, 0.05], half: 2, up: 1, color: '#f4efe6', glow: 1.5 }; const moon = { ...ball, glow: 1 };
    assert.deepEqual(L.lampOf([word], true), {}, 'the lamp of a shot is what shines in it, never its title'); assert.deepEqual(L.lampOf([word, moon], true), L.lampOf([moon], true));
  });

  test('lol-stage: a mark is on its thing from its moment to the end, while the camera and the thing move; one that shows nothing is told', async () => {
    await ready(); const g = /** @type {any} */ (globalThis); const had = g.document; g.document = { createElement: canvas };
    const moves = (/** @type {number} */ t) => ({ ball: { ...ball, at: [t - 1.5, 0.5, 0] }, post: { kind: 'box', at: [2.6, 0.9, -1], size: [0.1, 0.9, 0.1], color: 'b' } });
    const shot = (/** @type {any} */ x) => film({ words: [], things: moves, ...x });
    try {
      const [s] = L.stage(shot({ marks: [{ on: 'ball', at: 0.5 }, { on: 'post', as: 'circle', at: 0 }] }), { width: 1920, height: 1080 });
      assert.deepEqual(s.marked(0.2).map((/** @type {any} */ m) => m.on), ['post'], 'each at its own moment'); const at = [0.5, 1.5, 2.6].map((t) => s.marked(t)); assert.ok(at.every((l) => l.length === 2));
      assert.ok(at[0][0].x < at[1][0].x && at[1][0].x < at[2][0].x, 'it goes with the ball'); for (const l of at) { assert.ok(l[0].x < l[1].x && Math.abs(l[0].w / l[0].h - 1) < 0.35, 'as wide as it is high'); assert.equal(l[0].side, at[0][0].side, 'an arrow never changes side'); assert.equal(l[1].side, -1, 'and comes from where there is room'); }
    } finally { if (had === undefined) delete g.document; else g.document = had; }
    const one = (/** @type {any} */ x) => said(shot(x))[0].join(' | ');
    assert.equal(one({ marks: [{ on: 'ball' }] }), one({}), 'a good mark, in a shot whose end carries everything away: nothing is said of it');
    assert.match(one({ marks: { on: 'house', as: 'arrow' } }), /marks: \{"on":"house","as":"arrow"\} is not right\. on: a thing of things by its name \(ball, post\)/); assert.match(one({ marks: [{ on: 'ball', as: 'star' }] }), /as: 'arrow' or 'circle'/); assert.match(one({ things: () => [ball], marks: [{ on: 'ball' }] }), /by its name \(things: \{ name/);
    const wall = { kind: 'box', at: [0, 1, 1.2], size: [2, 1, 0.1], color: 'b' }; assert.match(one({ things: () => ({ ball, wall }), marks: [{ on: 'ball' }] }), /the mark on “ball” shows nothing for 2\.\d s: the thing is hidden or out of the picture/); assert.doesNotMatch(one({ things: () => ({ ball, wall: { ...wall, matter: 'glass' } }), marks: [{ on: 'ball' }] }), /shows nothing/, 'behind a glass it is seen');
  });

  test('lol-stage: each fault is said in words, with what to do', async () => {
    await ready();
    const one = (/** @type {any} */ change) => said(film(change))[0].join(' | ');
    assert.match(one({ leave: undefined }), /it has no leave: the cut after it is dead/);
    assert.match(one({ things: (/** @type {number} */ t) => ({ ball: { ...ball, at: [0, L.fall(t, 0, 2), 0] } }) }), /in things, a ball of “ball” has a place, a size or a turn that is not a number at 0\.2 s/);
    assert.match(one({ things: () => ({ sun: { ...ball, matter: 'light' } }) }), /in things, “sun” has matter: 'light', which does not exist: lacquer, clay, .* For a light: glow: 2\./); assert.match(one({ things: () => ({ sun: [ball, { ...ball, kind: 'sphere' }] }) }), /“sun” has kind: 'sphere', which does not exist: ball, box, tube, ring, disc, cone, figure\./);
    // A line that comes too late is brought forward first (it was asked at 1 s, of 2.4): it is said only when that is not enough.
    assert.match(one({ words: [{ say: 'a whole sentence that somebody has to read', on: 'caption', at: 1 }], seconds: 2.4 }), /the line “a whole sentence that somebody has to read” stays 2\.1 s, it needs/);
    assert.match(one({ things: (/** @type {number} */ t) => ({ ball: t < 1.6 ? { ...ball, at: [0, 0.5, 40] } : ball }), see: 'ball', words: [{ say: 'one', on: 'caption', at: 0.4 }] }), /nothing is in the picture/);
    assert.match(one({ words: ['a', 'b', 'c'].map((say) => ({ say, on: 'floor', at: 0.3 })) }), /3 words at once/);
    assert.match(one({ things: () => ({ ball, seeds: Array.from({ length: 24 }, (_, i) => ({ ...ball, at: [i / 12 - 1, 0.1, 0.5], size: [0.02, 0.02, 0.02] })) }) }), /26 forms at once, letters included: the picture holds 22/);
    assert.throws(() => said(film({ see: 'cat' })), /see: "cat" names nothing in things \(ball\)/);
    assert.match(said(film({ words: [] }, { ground: 'day', size: 'medium' }))[1].join(), /it looks like the shot before it/);
    assert.match(said(film({}, { words: [] }))[1].join(), /the last shot says nothing/);
    // Before a wall of things, a word on the wall behind them cannot be read; without them, it can.
    const wall = { kind: 'box', at: [0, 1.5, 0.6], size: [6, 3, 0.1], color: 'b' }; const words = [{ say: 'hello', on: 'wall', at: 0.2 }];
    assert.match(one({ words, see: 'ball', things: () => ({ ball, wall }) }), /“hello” can be read for .*a thing hides it for/); assert.equal(one({ words }), '');
  });

  // The bread of 2026-12-31, made in LOL Motion: the oven's fire was drawn inside the oven, and the film showed a black box.
  test('lol-stage: a thing shut inside another for the whole shot is told, with the depth that brings it out', async () => {
    await ready(); const one = (/** @type {any} */ things) => said(film({ words: [], things }))[0].join(' ');
    const oven = { kind: 'box', at: [-0.55, 0.62, -0.1], size: [0.5, 0.62, 0.4], round: 0.06, color: 'a' }; const fire = (/** @type {number} */ z) => ({ kind: 'box', at: [-0.55, 0.62, z], size: [0.34, 0.28, 0.015], color: 'c', glow: 2 });
    assert.match(one(() => ({ oven, fire: fire(0.115) })), /“fire” is shut inside “oven” for the whole shot: nobody sees it\. Bring it out in front \(z above 0\.3\)/);
    for (const [why, things] of /** @type {[string, any][]} */ ([['in front', () => ({ oven, fire: fire(0.31) })], ['through glass', () => ({ oven: { ...oven, matter: 'glass' }, fire: fire(0.115) })], ['it comes out', (/** @type {number} */ t) => ({ oven, fire: fire(0.115 + 0.2 * Math.min(1, t)) })], ['its own part', () => ({ oven: [oven, fire(0.115)] })]])) assert.doesNotMatch(one(things), /shut inside/, why);
  });

  // Four films of the farm's model, 2026-12-31: letters beside a flat row were tiny, those of a thing on one side were cut by the edge, those of
  // a shot that begins on a detail came before the camera could show them, and a phone's picture kept a phrase on one line, small.
  test('lol-stage: solid letters are whole and large enough, whatever they stand beside, in the three shapes', async () => {
    await ready();
    const row = { row: Array.from({ length: 8 }, (_, i) => ({ kind: 'box', at: [i * 0.5 - 1.75, 0.14, 0], size: [0.14, 0.14, 0.14], color: 'c' })) };
    for (const shape of SHAPES) for (const change of [{ things: () => row, words: [{ say: 'a long row', on: 'floor', at: 0.3 }] }, { side: 'left', seconds: 4.8, words: [{ say: 'au four', on: 'wall', at: 0.4 }, { say: 'le pain', on: 'floor', at: 2.4 }] }, { side: 'right', to: 'close', words: [{ say: 'le pain', on: 'floor', at: 0.4 }, { say: 'au four', on: 'wall', at: 0.4 }] }, { size: 'macro', to: 'close', words: [{ say: 'the puddle', on: 'floor', at: 0.3 }] }]) assert.deepEqual(said(film(change), shape)[0], [], `${shape.join(' x ')} ${JSON.stringify(change.words)}`);
  });

  test('lol-stage: the thing fills the picture until its word comes, then the camera makes room for it', async () => {
    await ready(); const at = (/** @type {any} */ word) => { const [s] = /** @type {any[]} */ (L.stage(film({ words: [word] }), { width: 1920, height: 1080 })); return [0.3, 2].map((t) => s.heights(t).ball); };
    const g = /** @type {any} */ (globalThis); const had = g.document; g.document = { createElement: canvas };
    try { for (const on of ['wall', 'floor']) { const [before, after] = at({ say: 'one', on, at: 1.2 }); assert.ok(before > after * 1.15 && before > 0.6, `${on}: ${before} then ${after}`); } } finally { if (had === undefined) delete g.document; else g.document = had; }
  });

  // A film of the farm's model, 2026-12-31: six drops that became a cloud were six clouds, sliding through each other.
  test('lol-matter: melt: a figure grows once out of what gathers, and both ends are what was given', async () => {
    await ready(); const drops = [-1, 0, 1].map((x) => ({ ...ball, at: [x, 1, 0], size: [0.2, 0.2, 0.2] })); const cloud = { kind: 'figure', fig: { asp: 2 }, at: [0, 2, 0], size: [1, 0.5, 0.2] }; const kinds = (/** @type {number} */ p) => M.melt(drops, [cloud], p).map((/** @type {any} */ f) => f.kind).join(' ');
    assert.deepEqual([0, 0.3, 0.55, 0.8, 1].map(kinds), ['ball ball ball', 'ball ball ball', 'ball ball ball figure', 'figure', 'figure']); assert.deepEqual(M.melt(drops, [cloud], 1)[0].size, [1, 0.5, 0.2]);
    const half = M.melt(drops, [cloud], 0.5); assert.ok(half[2].at[0] - half[0].at[0] < 1, 'they gather'); assert.equal(M.melt(drops, [ball], 0.5).length, 3, 'forms bend into each other as before');
  });

  // Three films of the farm's model, counted on 2027-01-01: melt([AFFICHE, FACE], p) drew the two one in the other, from start to end.
  test('lol-matter: melt: two things in one list melt as two things do', async () => {
    await ready(); const post = [ball, { ...ball, kind: 'box', at: [0, 2, 0], color: 'b' }]; const cone = { ...ball, kind: 'cone', at: [1, 1, 0], color: 'c' };
    for (const p of [0, 0.3, 0.7, 1]) { assert.deepEqual(M.melt([post, cone], p), M.melt(post, cone, p)); assert.deepEqual(M.melt([ball, cone], p, { meld: 0 }), M.melt(ball, cone, p, { meld: 0 })); }
    assert.equal(M.melt([ball, cone], 1).length, 1); assert.deepEqual(M.melt(post, [cone], 1).map((/** @type {any} */ f) => f.kind), ['cone', 'cone'], 'a thing of two forms is still one thing');
  });

  test('lol-stage: solid letters under a thin tall thing are as large as it is tall, not as it is wide', async () => {
    await ready(); const g = /** @type {any} */ (globalThis); const had = g.document; g.document = { createElement: canvas }; const thread = { kind: 'tube', at: [0, 0.8, 0], size: [0.03, 0.75, 0.03], color: 'a' };
    try { const [s] = /** @type {any[]} */ (L.stage(film({ things: () => ({ thread }), words: [{ say: 'it lights the room', on: 'floor', at: 1.2 }] }), { width: 1080, height: 1080 })); const high = s.heights(2.6).thread; assert.ok(high < 0.65, `in a square film the camera draws back for them: the thread is ${high} of the picture high, and was 0.73 when they were small`); } finally { if (had === undefined) delete g.document; else g.document = had; }
  });

  test('lol-stage: a moment is the same whatever was asked before it, and a colour that does not exist is refused', async () => {
    await ready();
    const list = film(); const twice = said([...list]); assert.deepEqual(said([...list]), twice);
    assert.throws(() => M.lin('teal'), /'teal'/); assert.deepEqual(M.lin('#fff').map(Math.round), [1, 1, 1]);
  });

  test('lol-matter: movements start at 0, end at 1, and what falls never goes through the ground', async () => {
    await ready();
    for (const f of [L.out, L.into, L.both, L.wind]) assert.deepEqual([f(0, 1, 2), f(1, 1, 2), f(2, 1, 2), f(9, 1, 2)].map((x) => Math.abs(x)), [0, 0, 1, 1]);
    const s = Array.from({ length: 60 }, (_, i) => L.spring(i / 10, 1, 1, 0.45)); assert.ok(s.slice(0, 11).every((x) => x === 0) && Math.max(...s) > 1.05 && Math.max(...s) < 1.4 && Math.abs(s[59] - 1) < 0.01);
    assert.ok(L.wind(1.3, 1, 2) < 0, 'a step back first');
    for (let t = 0; t < 4; t += 0.02) { const f = L.fall(t, 0.5, 2); assert.ok(f.y >= 0 && f.y <= 2 && f.tall > 0.3 && f.tall < 1.6, `${t}: ${JSON.stringify(f)}`); assert.equal(f.hit > 0, t > 0.5 + Math.sqrt(2 * 2 / 22)); }
    const q = L.squash([1, 1, 1], 0.5); assert.ok(Math.abs(q[0] * q[1] * q[2] - 1) < 1e-9, 'its volume stays');
    const petals = L.around(4, { kind: 'ball', at: [0, 1, 0], size: 0.1 }); assert.deepEqual(petals.map((/** @type {any} */ p) => p.at.map((/** @type {number} */ v) => Math.round(v) + 0)), [[0, 1, 0], [-1, 0, 0], [0, -1, 0], [1, 0, 0]]);
    const m = (/** @type {number} */ p) => L.melt([ball], [{ ...ball, at: [2, 0.5, 0] }], p)[0].at[0]; assert.deepEqual([m(0), m(1)], [0, 2]);
  });

  // Twelve films of the farm's model, 2026-12-31, looked at by eye: what the pictures showed and the check did not say.
  test('lol-stage: a thing beside the picture is not in it, and small things together are not tiny', async () => {
    await ready(); const one = (/** @type {any} */ change) => said(film({ words: [], ...change }))[0].join(' | ');
    const g = /** @type {any} */ (globalThis); const had = g.document; g.document = { createElement: canvas };
    try { const [shot] = /** @type {any[]} */ (L.stage(film({ words: [], see: 'ball', things: () => ({ ball, far: { ...ball, at: [-30, 0.5, 0] } }) }), { width: 1920, height: 1080 })); const high = shot.heights(1); assert.ok(high.far === 0 && high.ball > 0.4, `far on one side, at the height of the eye: ${JSON.stringify(high)}`); } finally { if (had === undefined) delete g.document; else g.document = had; }
    const crowd = Object.fromEntries(Array.from({ length: 6 }, (_, i) => [`seed${i}`, { kind: 'box', at: [i * 0.8 - 2, 0.2, 0], size: [0.2, 0.2, 0.2], color: 'c' }])); assert.equal(one({ size: 'wide', things: () => crowd }), '', 'six small boxes that fill the width');
  });

  test('lol-stage: a shot starts when there is something to see, and ends when it should', async () => {
    await ready(); const [s] = L.stage(film({ words: [], see: 'ball', things: (/** @type {number} */ t) => ({ ball: { ...ball, at: [0, 0.5 + 12 * Math.max(0, 1 - t / 0.5), 0] } }) }), { width: 1920, height: 1080 });
    assert.ok(s.heights(0).ball > 0.12, `it falls from above: ${JSON.stringify(s.heights(0))} at the cut`);
    /** @type {number[]} */ const last = []; const [own] = L.stage(film({ words: [], leave: undefined, things: (/** @type {number} */ t) => { last.push(t); return { ball: { ...ball, at: [0, 0.5 + 12 * Math.max(0, 1 - t / 0.5), 0] } }; } }), { width: 1920, height: 1080 }); own.heights(1); last.length = 0; own.heights(3); assert.ok(Math.max(...last) > 2.99 && Math.max(...last) <= 3.001, 'its last moment is the shot’s last');
    /** @type {number[]} */ const seen = []; const [heard] = L.stage(film({ words: [], sound: [], things: (/** @type {number} */ t) => { seen.push(t); return { ball: { ...ball, at: [0, 0.5 + 12 * Math.max(0, 1 - t / 0.5), 0] } }; } }), { width: 1920, height: 1080 }); heard.heights(1); seen.length = 0; heard.heights(0); assert.deepEqual([...new Set(seen)], [0], 'a shot with its own sounds keeps its time');
  });

  test('lol-stage: at the cut the thing is still in the picture, whatever way the camera leaves, in the three shapes', async () => {
    await ready(); for (const [width, height] of SHAPES) for (const leave of ['left', 'right', 'up', 'down']) { const list = L.stage(film({ words: [], leave }, { words: [] }), { width, height }); const [end, start] = [list[0].heights(2.999).ball, list[1].heights(0.001).ball]; assert.ok(end > 0.06 && start > 0.06, `${width} x ${height}, ${leave}: ${end} of the picture before the cut, ${start} after`); }
  });

  test('lol-stage: a word on the wall is measured down to the line its letters stand on, and keeps its feet', async () => {
    await ready(); const g = /** @type {any} */ (globalThis); const had = g.document; g.document = { createElement: canvas };
    try { for (const [text, rows, foot] of /** @type {[string, number, number][]} */ ([['maman', 1, 1], ['nuage', 1, 0.73 / 0.93], ['le mur', 2, 1]])) { const { lines } = L.wallWord(text, rows); assert.equal(lines.length, 4 * rows); assert.ok(lines.every((/** @type {number} */ y) => y > 0 && y < 1) && Math.abs(Math.max(...lines) - foot) < 0.09, `${text}: ${lines.map((/** @type {number} */ y) => y.toFixed(2))}, its line is at ${foot.toFixed(2)}`); } } finally { if (had === undefined) delete g.document; else g.document = had; }
    for (const top of [0.6, 0.9, 1.2]) assert.equal(said(film({ see: 'ball', words: [{ say: 'maman', on: 'wall', at: 0.2 }], things: () => ({ ball, low: { kind: 'box', at: [0, top / 2, 0.4], size: [6, top / 2, 0.05], color: 'b' } }) }))[0].join(' '), '', `a low wall of ${top}: the word stands above it`);
  });

  test('lol-matter: a movement whose end is written before its start is as long as that end says, and never runs backwards', async () => {
    await ready(); // one film in ten of the farm's model: out(t, 0.72, 0.45) for "from 0.72 s, lasting 0.45 s", as spring() has it; a table top left its legs
    for (const f of [L.out, L.into, L.both, L.wind]) { const v = [0, 0.5, 0.72, 1.17, 3].map((t) => Math.abs(f(t, 0.72, 0.45))); assert.deepEqual(v.slice(0, 3), [0, 0, 0]); assert.ok(v.slice(3).every((x) => Math.abs(x - 1) < 1e-9), `${f.name}: ${v}`); }
    assert.ok([L.out, L.into, L.both].every((f) => Number.isFinite(f(1, 1, 0)) && Number.isFinite(f(1, 1, 1))), 'a length of nothing is a step, not a hole');
  });
  test('lol-matter: the sun and the moon shine, and so throw no shadow, unless the film says how much they glow', async () => {
    await ready(); const drawn = { kind: 'figure', fig: {}, at: [0, 1, 0], size: [0.5, 0.5, 0.1] };
    assert.deepEqual(['sun', 'moon', 'tree'].map((name) => M.sound({ ...drawn, name }).glow), [1, 1, undefined]); assert.equal(M.sound({ ...drawn, name: 'sun', glow: 0.3 }).glow, 0.3);
  });
  test('lol-figures: an outline turned on a lathe is rounded between its points, and keeps its corners and its straight sides', async () => {
    await ready(); const { rounder } = await import('../../../assets/agent-page/lol-figures.mjs');
    const ring = Array.from({ length: 56 }, (_, i) => [100 * Math.cos(i / 28 * Math.PI), 100 * Math.sin(i / 28 * Math.PI)]); const off = (/** @type {number[][]} */ p) => Math.max(...p.map((x, i) => { const y = p[(i + 1) % p.length]; return Math.abs(100 - Math.hypot((x[0] + y[0]) / 2, (x[1] + y[1]) / 2)); }));
    assert.ok(off(ring) > 0.15 && off(rounder(ring)) < 0.01, `${off(ring)} then ${off(rounder(ring))}`);
    const mug = [[-80, 0], [80, 0], [70, 150], [68, 158], [62, 163], [55, 164], [-55, 164], [-62, 163], [-68, 158], [-70, 150]]; assert.ok(rounder(mug).every(([x, y]) => y > 150 || Math.abs(Math.abs(x) - (80 - y / 15)) < 0.01 || y < 0.01), 'a straight side stays straight');
  });
  test('lol-matter: a bulb has its rays when it glows, not before', async () => {
    await ready(); const bulb = { kind: 'figure', name: 'bulb', fig: {}, at: [0, 1, 0], size: [0.5, 0.5, 0.1] };
    assert.deepEqual([{}, { glow: 0.2 }, { glow: 2 }, { on: 1 }].map((x) => M.sound({ ...bulb, ...x }).on), [0, 0, 1, 1]);
  });
  test('lol-stage: a word goes off a small light: a star on a letter is a letter lost', async () => {
    await ready(); const g = /** @type {any} */ (globalThis); const had = g.document; g.document = { createElement: canvas };
    try {
      const word = (/** @type {any} */ more) => L.stage(film({ see: 'ball', words: [{ say: 'il fait nuit', on: 'wall', at: 0.4 }], things: () => ({ ball, ...more }) }), { width: 1920, height: 1080 })[0].wall(); const alone = word({});
      const star = { kind: 'ball', at: [alone.cx + alone.wide * 0.2, alone.cy, alone.z + 0.15], size: [0.09, 0.09, 0.09], color: 'c', glow: 1.5 }; const now = word({ star });
      assert.ok(Math.abs(star.at[0] - now.cx) > now.wide / 2 || Math.abs(star.at[1] - now.cy) > now.high / 2, JSON.stringify([star.at, now.cx, now.cy, now.wide, now.high]));
    } finally { if (had === undefined) delete g.document; else g.document = had; }
  });
  test('lol-matter: a small thing melts like a drop: five beads do not become one big pear', async () => {
    await ready(); const bead = { kind: 'ball', size: [0.02, 0.02, 0.02], meld: 0.3 };
    assert.equal(M.melds(bead), 0.05); assert.equal(M.melds({ ...bead, size: [0.5, 0.3, 0.4] }), 0.3); assert.equal(M.melds({ ...bead, size: 0.02 }), 0.05); assert.equal(M.melds({ kind: 'ball', size: [1, 1, 1] }), 0);
  });
  test('lol-matter: edt: the distance to the nearest point, as counted one by one', async () => {
    await ready(); const [w, h] = [23, 17]; let n = 7; const rnd = () => { n = (n * 48271) % 2147483647; return n / 2147483647; };
    for (const some of [0.02, 0.3, 1]) { const q = Float32Array.from({ length: w * h }, () => (rnd() < some ? (rnd() < 0.5 ? 0 : rnd() * 0.25) : 1e20)); q[40] = 0; const far = M.edt(q.slice(), w, h);
      for (let y = 0; y < h; y += 1) for (let x = 0; x < w; x += 1) { let best = 1e20; for (let v = 0; v < h; v += 1) for (let u = 0; u < w; u += 1) best = Math.min(best, (x - u) ** 2 + (y - v) ** 2 + q[v * w + u]); assert.ok(Math.abs(far[y * w + x] - best) < 1e-3, JSON.stringify([some, x, y, far[y * w + x], best])); } }
    assert.ok(M.edt(new Float32Array(w * h).fill(1e20), w, h).every((/** @type {number} */ v) => v >= 1e19), 'nothing there: far everywhere'); assert.ok(M.edt(new Float32Array(w * h), w, h).every((/** @type {number} */ v) => v === 0));
  });
  test('lol-subjects: the globe can turn: its meridians are half ellipses, its parallels are flat when it has a volume', async () => {
    const { SUBJECTS } = await import('../../../assets/agent-page/lol-subjects.mjs'); const lines = (/** @type {boolean} */ volume, /** @type {number} */ t) => { const all = /** @type {any[]} */ ([]); SUBJECTS.globe.draw({ volume, shape() {}, line: (/** @type {any} */ _, /** @type {any} */ q) => all.push(q[0].p) }, null, { t }); return all; };
    for (const t of [0.3, 1, 2]) { const all = lines(true, t); const down = all.filter((p) => p[0][1] === -290); const flat = all.filter((p) => p[0][1] !== -290); assert.deepEqual([down.length, flat.length], [4, 3]);
      for (const p of down) { const wide = Math.max(...p.map((/** @type {number[]} */ q) => Math.abs(q[0]))); if (wide > 5) for (const [x, y] of p) assert.ok(Math.abs((x / wide) ** 2 + ((y + 150) / 140) ** 2 - 1) < 0.02, JSON.stringify([t, x, y, wide])); }
      for (const p of flat) assert.ok(p.every((/** @type {number[]} */ q) => Math.abs(q[1] - p[0][1]) < 1e-6)); }
    assert.ok(lines(false, 1).some((p) => p[0][1] !== -290 && p.some((/** @type {number[]} */ q) => q[1] > p[0][1] + 5)), 'drawn flat, its parallels are curved: that is its volume');
  });
  test('lol-matter: melt: a colour is one or the other, but for a moment in the middle', async () => {
    await ready(); const at = (/** @type {number} */ p) => L.melt([{ ...ball, color: '#d6533a' }], [{ ...ball, color: '#4c8f5a' }], p)[0]; const red = M.lin('#d6533a'); const green = M.lin('#4c8f5a'); const near = (/** @type {any} */ f, /** @type {number[]} */ c) => (f.rgb || M.lin(f.color)).every((/** @type {number} */ v, /** @type {number} */ i) => Math.abs(v - c[i]) < 1e-6);
    assert.ok([0, 0.1, 0.2].every((p) => near(at(p), red)) && [0.6, 0.8, 1].every((p) => near(at(p), green)), 'two colours half mixed are a grey lump');
  });

  test('motion-matter: the skill names only verbs, forms and matters the library has', async () => {
    await ready();
    const s = skill(); const verbs = [...new Set([...s.matchAll(/`([a-z]+)\((?:t|forms|formsA|n|\[a|a),/g)].map((m) => m[1]))].filter((v) => v !== 'things' && v !== 'print');
    assert.ok(verbs.length >= 12, verbs.join()); assert.deepEqual(verbs.filter((v) => typeof L[v] !== 'function'), []);
    const names = (/** @type {RegExp} */ r) => [...(r.exec(s) || ['', ''])[1].matchAll(/`'?([a-z]+)'?`/g)].map((m) => m[1]);
    assert.deepEqual(names(/`matter`:\n([\s\S]*?)`at` is the CENTRE/).sort(), Object.keys(M.MATTER).sort());
    for (const kind of ['ball', 'box', 'tube', 'disc', 'cone', 'ring']) { assert.ok(s.includes(`\`${kind}\` [`) || s.includes(`\`${kind}\` the same`), kind); assert.deepEqual(said(film({ things: () => ({ it: { kind, at: [0, 0.5, 0], size: [0.4, 0.4, 0.3], color: 'b' } }) }))[0], [], kind); }
  });
};
