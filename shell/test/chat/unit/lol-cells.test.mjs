// @ts-nocheck: stand-ins of a canvas and of a graphics card.
// What each form of one picture reads from the pictures that forms share (lol-matter.mjs: eight figures, six prints, eight solid words). No picture is
// drawn: the card and the canvas only note what they are told. Found by the review of 2026-12-31, on films of the farm's model.
import assert from 'node:assert/strict';

let sent = null; /** What the card was last given by name: lampC, bloom, mirror. */ const given = {}; let uploads = 0; let told = []; const lost = [];
/** The stand-in of a card is reset, as a real one is when its driver restarts. */ const lose = () => lost.splice(0).forEach((f) => f());
const gl = () => new Proxy({}, { get: (o, k) => {
  if (k in o) return o[k]; if (/^[A-Z0-9_]+$/.test(String(k))) return k;
  if (k === 'getUniformLocation') return (_p, n) => n; if (k === 'uniform4fv') return (n, d) => { if (String(n).startsWith('F')) sent = Float32Array.from(d); };
  if (/^uniform[134]f$/.test(String(k))) return (n, ...v) => { given[n] = v.map((x) => Number(x.toFixed(4))); };
  if (/^tex(Sub)?Image2D$/.test(String(k))) return (...a) => { if (a[a.length - 1] !== null) uploads += 1; };   // null: room made for the picture itself, which changes size with the card's speed
  if (/InfoLog$/.test(String(k))) return () => ''; if (k === 'getParameter') return () => 16384;
  return () => ({}); }, set: (o, k, v) => { o[k] = v; return true; } });
const canvas = () => { const c = { width: 1, height: 1, addEventListener: (n, f) => { if (n === 'webglcontextlost') lost.push(f); }, getContext: (kind) => (/webgl/.test(kind) ? (c.gl ||= gl()) : g), transferToImageBitmap: () => ({ width: 1, height: 1, close() {} }) };
  let m = [1, 0, 0, 1, 0, 0]; const kept = []; const by = ([a, b, x, d, e, f]) => { const [A, B, C, D, E, F] = m; m = [A * a + C * b, B * a + D * b, A * x + C * d, B * x + D * d, A * e + C * f + E, B * e + D * f + F]; };
  const own = { canvas: c, font: '', save: () => kept.push([m, { ...own }]), restore: () => { const was = kept.pop(); if (!was) return; m = was[0]; for (const k of Object.keys(own)) if (!(k in was[1])) delete own[k]; Object.assign(own, was[1]); }, translate: (x, y) => by([1, 0, 0, 1, x, y]), scale: (x, y) => by([x, 0, 0, y, 0, 0]), rotate: (r) => by([Math.cos(r), Math.sin(r), -Math.sin(r), Math.cos(r), 0, 0]), getTransform: () => ({ a: m[0], b: m[1], c: m[2], d: m[3], e: m[4], f: m[5] }) };
  const g = new Proxy(own, { get: (o, k) => { if (k in o) return o[k];
    if (k === 'measureText') return (s) => { const px = Number((/(\d+(\.\d+)?)px/.exec(o.font) || [])[1]) || 10; const low = o.textBaseline === 'middle' ? 0.36 : 0; return { width: s.length * px * 0.56, actualBoundingBoxAscent: px * (0.73 - low), actualBoundingBoxDescent: px * low }; };
    if (/ImageData$/.test(String(k)) && k !== 'putImageData') return (...a) => { const [w, h] = a.slice(-2); return { data: new Uint8ClampedArray(w * h * 4), width: w, height: h }; };
    if (/^create/.test(String(k))) return () => ({ addColorStop() {} });
    return (...a) => { told.push(k === 'fillRect' ? [k, o.globalCompositeOperation || '', o.fillStyle] : [k, a[0]]); }; }, set: (o, k, v) => { o[k] = v; return true; } }); return c; };

export default (test) => {
  let L; const names = ['document', 'OffscreenCanvas', 'Path2D', 'ImageData'];
  /** With the stand-ins in place, and what was there put back. */
  const as = async (fn) => { const had = names.map((n) => Object.getOwnPropertyDescriptor(globalThis, n)); const put = (n, value) => Object.defineProperty(globalThis, n, { value, configurable: true, writable: true });
    put('document', { documentElement: { lang: 'en' }, createElement: canvas, fonts: { ready: Promise.resolve() } }); put('OffscreenCanvas', class { constructor() { return canvas(); } }); put('Path2D', class { addPath() {} }); put('ImageData', class { constructor(d, w, h) { Object.assign(this, { data: d, width: w, height: h }); } });
    try { L ||= await import('../../../assets/agent-page/lol-stage.mjs?cells'); return await fn(); } finally { names.forEach((n, i) => (had[i] ? Object.defineProperty(globalThis, n, had[i]) : delete globalThis[n])); } };
  const film = (list) => L.stage(list.map((s, i) => ({ id: `s${i}`, name: `s${i}`, seconds: 3, ground: 'day', size: 'wide', leave: 'up', words: [], ...s })), { width: 1920, height: 1080, hex: (r) => ({ a: '#d6533a', b: '#2f6fb0', c: '#e7a534', d: '#4c8f5a', ink: '#16130f', white: '#f4efe6', ground: '#e9e2d6' }[r]) });
  /** The cell of each form of a kind in one picture, and what was painted for it. */
  const cells = (shot, t, kind) => { sent = null; uploads = 0; told = []; shot.draw(canvas().getContext('2d'), t, { seconds: 3 }); const all = []; for (let i = 0; i < sent.length; i += 24) if (sent[i + 7] === 0 || sent[i + 3] === kind) all.push(sent.slice(i, i + 24)); return all.filter((f) => f[3] === kind && f[4]).map((f) => f[20]); };
  const box = (print, i) => ({ kind: 'box', at: [-3 + i, 0.5, 0], size: [0.4, 0.5, 0.05], color: '#e9dcc4', print }); const words = () => told.filter((x) => x[0] === 'fillText').map((x) => x[1]);

  test('lol-cells: a drawing on a box stands on the box’s colour, wherever it leaves it bare', () => as(() => {
    const [s] = film([{ things: () => ({ board: box((g, w, h) => { g.clearRect(0, 0, w, h); g.fillText('a line', 0, 0); }, 0) }) }]); cells(s, 1.5, 1);
    const at = told.findIndex((x) => x[0] === 'fillText' && x[1] === 'a line'); assert.deepEqual(told.slice(at).find((x) => x[0] === 'fillRect'), ['fillRect', 'destination-over', '#e9dcc4']);
  }));

  test('lol-cells: one helper given two words makes two prints, and a print that moves is painted again', () => as(() => {
    const poster = (word) => (g) => { g.fillText(word, 0, 0); }; const [two] = film([{ things: () => ({ left: box(poster('SOUPE'), 0), right: box(poster('PAIN'), 2) }) }]);
    const at = cells(two, 1.5, 1); assert.equal(new Set(at).size, 2); assert.deepEqual(words(), ['SOUPE', 'PAIN']); cells(two, 1.6, 1); assert.deepEqual([words(), uploads], [[], 0], 'what does not move is painted once');
    const sky = (c) => (g) => { const all = g.createLinearGradient(0, 0, 0, 9); all.addColorStop(0, c); g.fillStyle = all; g.fillRect(0, 0, 9, 9); }; const photo = (src) => (g) => { g.drawImage({ src }, 0, 0); };
    for (const [a, b] of [[sky('#112'), sky('#fa8')], [photo('a.png'), photo('b.png')]]) { const [pair] = film([{ things: () => ({ left: box(a, 0), right: box(b, 2) }) }]); assert.equal(new Set(cells(pair, 1.5, 1)).size, 2, 'two skies, or two photos'); }
    const [clock] = film([{ things: (t) => ({ clock: box((g) => { g.fillText(`t=${t.toFixed(1)}`, 0, 0); }, 0) }) }]); cells(clock, 0.5, 1); cells(clock, 2.5, 1); assert.deepEqual(words(), ['t=2.5']); assert.equal(uploads, 1, 'it alone goes to the card');
  }));

  test('lol-cells: a drawing on a box leaves nothing behind for the words measured after it, tidy or not, nor when it fails', () => as(() => {
    const own = L.wallWord('Midi', 1); for (const [say, paint] of /** @type {[string, any][]} */ ([['Hier', (g) => { g.textBaseline = 'middle'; g.fillText('menu', 0, 0); }], ['Lune', (g) => { g.save(); g.textBaseline = 'middle'; g.fillText('menu', 1, 0); g.restore(); }], ['Mars', (g) => { g.textBaseline = 'middle'; throw new Error('its own'); }]])) {
      const [s] = film([{ things: () => ({ board: box(paint, 0) }) }]); try { cells(s, 1.5, 1); } catch (e) { assert.match(String(e), /its own/); } const w = L.wallWord(say, 1); assert.deepEqual([w.lines, w.top, w.low], [own.lines, own.top, own.low], say); }
  }));

  test('lol-cells: more figures or prints than one picture holds is a fault that says what to do; as many as it holds is none', () => as(() => {
    const people = (n) => ({ things: () => Object.fromEntries(Array.from({ length: n }, (_, i) => [`p${i}`, { kind: 'figure', name: 'person', who: i + 1, at: [-4 + i * 0.8, 0, 0], high: 1.2 }])) }); const days = (n) => ({ things: () => Object.fromEntries(Array.from({ length: n }, (_, i) => [`d${i}`, box(`day ${i}`, i)])) });
    const said = (shot) => film([shot, { things: () => ({}) }])[0].check({ seconds: 3 }).filter((x) => /different/.test(x));
    assert.match(said(people(9))[0], /^9 different figures at once: the picture holds 8, .* Give several the same who, pose and colours/); assert.match(said(days(7))[0], /^7 different prints at once: the picture holds 6/); assert.deepEqual([said(people(8)), said(days(6))], [[], []]);
    const [same] = film([{ things: () => Object.fromEntries(Array.from({ length: 12 }, (_, i) => [`p${i}`, { kind: 'figure', name: 'person', who: i % 3, at: [-4 + i * 0.7, 0, 0], high: 1.2 }])) }]); assert.equal(new Set(cells(same, 1.5, 7)).size, 3, 'twelve people, three of them different'); assert.deepEqual(same.check({ seconds: 3 }).filter((x) => /different/.test(x)), []);
  }));

  // Two of its films, counted on 2027-01-01: a robot that was to raise its hand, and somebody who was to reach for a book, stood still, and nothing was said.
  test('lol-cells: a pose that does not exist, or that is given to something that has none, is said; the nine of a person are not', () => as(() => {
    const said = (who) => film([{ things: () => ({ who: { kind: 'figure', at: [0, 0, 0], high: 1.6, ...who } }) }, { things: () => ({}) }])[0].check({ seconds: 3 }).filter((x) => /pose/.test(x));
    assert.deepEqual(said({ name: 'person', pose: 'reach' }), ["in things, “who” has pose: 'reach', which does not exist: stand, walk, wave, point, think, cheer, sit, type, hold."]); assert.deepEqual(said({ name: 'robot', pose: 'wave' }), ["in things, “who” has pose: 'wave', which does nothing to robot: only a person and a hand have a pose."]);
    for (const pose of [undefined, 'stand', 'walk', 'wave', 'point', 'think', 'cheer', 'sit', 'type', 'hold']) assert.deepEqual(said({ name: 'person', pose }), [], pose); assert.deepEqual(said({ name: 'robot' }), []);
    for (const pose of [undefined, 'open', 'hold', 'point']) assert.deepEqual(said({ name: 'hand', pose }), [], `a hand, ${pose}`); assert.deepEqual(said({ name: 'hand', pose: 'wave' }), ["in things, “who” has pose: 'wave', which does not exist: open, hold, point."]);
  }));

  // Films of the farm's model, counted on 2027-01-01: of 156, 13 wrote the colour of a lamp or the halo beside `more`, 9 the floor that reflects inside it. A blue lamp was orange, a wet floor dry, and nothing was said.
  test('lol-cells: the colour of a lamp, the halo and the floor that reflects are heard beside `more` and inside it', () => as(() => {
    const lamp = [1, 2, 1, 3]; const shown = (shot) => { const [s] = film([{ things: () => ({ board: box(1, 0) }), ...shot }]); cells(s, 1.5, 1); return ['lamp', 'lampC', 'bloom', 'mirror'].map((n) => given[n]); };
    const right = shown({ more: () => ({ lamp, lampColor: '#9fd4ff', bloom: 0.45 }), mirror: 0.3 }); assert.deepEqual([right[0], right[2], right[3]], [lamp, [0.45], [0.3]]); assert.notDeepEqual(right[1], shown({ more: { lamp } })[1]);
    assert.deepEqual(shown({ lampColor: '#9fd4ff', bloom: 0.45, more: (t) => ({ lamp, mirror: t > 9 ? 0 : 0.3 }) }), right, 'each on the other side'); assert.deepEqual(shown({ lampColor: '#ff0000', bloom: 1, mirror: 0.3, more: { lamp, lampColor: '#9fd4ff', bloom: 0.45, mirror: 0.1 } }), right, 'on both sides: the one that was always read');
    assert.deepEqual(shown({ words: [{ say: 'SOIR', on: 'floor', at: 0.2 }], more: { lamp, mirror: 0.3 } })[3], [0], 'never under a word that lies on it');
  }));

  test('lol-cells: after eight solid words, two new ones in one shot are still two', () => as(() => {
    const ball = { kind: 'ball', at: [0, 0.5, 0], size: [0.5, 0.5, 0.5], color: 'a' }; const list = film([...'ABCDEFGH'].map((say) => ({ words: [{ say, on: 'floor', at: 0.2 }], things: () => ({ ball }) })).concat({ words: [{ say: 'MATIN', on: 'floor', at: 0.2 }, { say: 'SOIR', on: 'floor', at: 0.4 }], things: () => ({ ball }) }));
    for (const s of list) cells(s, 2.5, 5); assert.equal(new Set(cells(list[8], 2.6, 5)).size, 2); assert.equal(uploads, 0, 'and they are not cut again at each picture');
  }));

  // The last one: it also gives the stand-in back. lol-matter.mjs keeps its card, and the next file of tests had this one for its own (GitHub's Mac, 2027-01-01: every file in one process).
  test('lol-cells: after a card was reset, the next picture takes its prints to the new one', () => as(() => {
    const [s] = film([{ things: () => ({ board: box('encore', 0) }) }]); cells(s, 1.5, 1); cells(s, 1.6, 1); assert.equal(uploads, 0); lose(); cells(s, 1.7, 1); assert.ok(uploads > 0); lose();
  }));
};
