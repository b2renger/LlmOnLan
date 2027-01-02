// @ts-check
// The Watch box's face on the app's own session, its undo and its store, with a pretend camera, eye and picture decoder: what a file, an undo,
// an agent or a wrong file does to it. The loop alone: watch.test.mjs. The real page: chat-harness/scenarios/k55-watch.mjs and k81-follow-real.mjs.
import assert from 'node:assert/strict';
import { registerHooks } from 'node:module';
import { createSession } from '../../../renderer/chat/computer/host.mjs';
import { setSettings } from '../../../renderer/chat/graph/model.mjs';
import { t } from '../../../renderer/chat/core/i18n.mjs';

const g = /** @type {any} */ (globalThis);
const sleep = (/** @type {number} */ ms) => new Promise((r) => setTimeout(r, ms));
/** The first time it is so, within three seconds. */
const until = async (/** @type {() => any} */ ok, /** @type {string} */ what) => { for (let i = 0; i < 300; i++) { if (ok()) return; await sleep(10); } assert.fail(`never: ${what}`); };

// A Watch box of its own, whose closed page is the pretend one below. The other tests keep the real module.
const EYE = `data:text/javascript,${encodeURIComponent("const cv = ['opencv']; export const EYE_FILES = { hands: ['h'], body: ['b'], face: ['f'], objects: ['o'], tags: cv, picture: cv }; export const openEye = () => globalThis.__pretendEye();")}`;
const hooks = registerHooks({ resolve: (what, ctx, next) => (what.endsWith('/eye.mjs') && String(ctx.parentURL).endsWith('watch.mjs?box') ? { url: EYE, shortCircuit: true } : next(what, ctx)) });
const { watchPart } = await import(new URL('../../../renderer/chat/graph/parts/watch.mjs?box', import.meta.url).href);
hooks.deregister();

/** A picture file that says its name and its size: what the pretend decoder reads, and the pretend encoder writes. */
const picture = (/** @type {string} */ name, w = 1200, h = 1600) => `data:image/jpeg;base64,${btoa(`${name} ${w}x${h} ${'.'.repeat(5000)}`)}`;
const inside = (/** @type {string} */ url) => atob(url.split(',')[1]).split(' ').slice(0, 2).join(' ');
/** What the camera's true angle is, here. */
const TRUE = 80;
const half = (/** @type {number} */ a) => Math.tan(a * Math.PI / 360);
const quad = [[0.4, 0.4], [0.6, 0.4], [0.6, 0.6], [0.4, 0.6]];
/** What the eye finds. A tag of 5 cm held at 50 cm, whose distance it works out with the angle it is told. */
const finds = (/** @type {string} */ job, /** @type {number} */ view) => (job === 'hands' ? [{ side: 'Left', points: Array.from({ length: 21 }, (_, i) => [0.3 + i * 0.01, 0.4 + Math.random() * 0.01]) }]
  : [{ id: 3, corners: quad, R: [1, 0, 0, 0, -1, 0, 0, 0, -1], t: [0, 0, 10 * half(TRUE) / half(view)] }]);

/**
 * @param {any} settings
 * @param {(b: any) => Promise<void>} body
 * @param {{missing?: (names: string[]) => any}} [o] what the app says it still has to download
 */
async function withBox(settings, body, o = {}) {
  const doc = g.__chatTestDom.createDocument(), make = doc.createElement;
  /** @type {string[]} */ const log = [];
  /** @type {string[]} */ const canvases = [];
  /** @type {any[]} */ const told = [];
  const w = { missing: o.missing || (() => 0), decoded: 0 };
  const pen = (/** @type {any} */ canvas) => new Proxy({ canvas }, { get: (q, k) => (k === 'canvas' ? canvas : k === 'measureText' ? () => ({ width: 10 }) : (/** @type {any} */ i) => { if (k === 'drawImage') canvas.what = i.what; }), set: () => true });
  doc.createElement = (/** @type {string} */ tag) => {
    const e = make(tag);
    if (tag === 'canvas') Object.assign(e, { width: 0, height: 0, getContext: () => pen(e) });
    if (tag === 'video') Object.assign(e, { play: async () => {}, videoWidth: 1280, videoHeight: 720, requestVideoFrameCallback: (/** @type {any} */ f) => { setTimeout(f, 10); } });
    return e;
  };
  const kept = new Map(), track = { stop: () => log.push('camera off'), addEventListener() {} };
  const put = {
    document: doc,
    window: { lol: { senses: { missing: async (/** @type {string[]} */ n) => w.missing(n), read: async () => ({ ok: true, bytes: new Uint8Array(1) }), onProgress() {} } } },
    localStorage: { getItem: (/** @type {string} */ k) => kept.get(k) ?? null, setItem: (/** @type {string} */ k, /** @type {string} */ v) => kept.set(k, v) },
    navigator: { mediaDevices: { getUserMedia: async () => { log.push('camera on'); return { getTracks: () => [track], getVideoTracks: () => [track] }; } } },
    getComputedStyle: () => ({ getPropertyValue: () => '#fff' }),
    createImageBitmap: async (/** @type {any} */ _v, /** @type {any} */ s) => ({ width: s.resizeWidth, height: s.resizeWidth * 9 / 16, close() {} }),
    Image: class { src = ''; async decode() { w.decoded++; const [what, size] = inside(this.src).split(' '), [x, y] = size.split('x').map(Number); Object.assign(this, { what, naturalWidth: x, naturalHeight: y }); } },
    OffscreenCanvas: class {
      constructor(/** @type {number} */ x, /** @type {number} */ y) { this.width = x; this.height = y; this.what = ''; canvases.push(`${x}x${y}`); }
      getContext() { return pen(this); }
      transferToImageBitmap() { return { width: this.width, height: this.height, what: this.what, close() {} }; }
      async convertToBlob() { return new Blob([`${this.what} ${this.width}x${this.height} `]); }
    },
    __pretendEye: () => { let job = ''; return {
      async load(/** @type {string} */ j) { job = j; log.push(`eye on ${j}`); return { on: 'cpu', why: '', asked: [], ...(j === 'picture' ? { dots: [[0.5, 0.5]], trial: 1 } : {}) }; },
      async see(/** @type {any} */ _f, /** @type {number} */ _at, /** @type {number} */ view) { await sleep(5); return { asked: [], ms: 1, seen: finds(job, view) }; },
      close() { log.push('eye off'); },
    }; },
  };
  const had = Object.keys(put).map((k) => [k, Object.getOwnPropertyDescriptor(g, k)]);
  for (const [k, value] of Object.entries(put)) Object.defineProperty(g, k, { configurable: true, writable: true, value });
  let n = 0;
  const app = /** @type {any} */ ({ newId: () => `n${n++}`, now: Date.now, bus: { on: () => () => {} }, intake: { fromDrop: (/** @type {any} */ dt) => dt.reading },
    repo: { getGraph: async () => ({ id: 'G', title: 't', createdAt: 1, updatedAt: 1, rev: 1, wires: [], settings: {}, view: { x: 0, y: 0, zoom: 1 }, parts: [{ id: 'w', type: 'watch', x: 0, y: 0, w: 300, h: 480, settings }] }), putGraph: async () => {}, listGraphs: async () => [], kvGet: async () => null, kvSet: async () => {} } });
  const session = createSession(app, null);
  await session.open('G');
  // The Live sketch: what it hears.
  app.host = { session: { ...session, sandboxNow: () => ({ liveNow: () => ({ send: (/** @type {any} */ ev) => { told.push(ev); } }) }) }, debug: { run: async () => ({}) } };
  const part = () => session.doc().parts.find((/** @type {any} */ p) => p.id === 'w');
  const host = doc.createElement('div');
  let editing = false;
  const face = watchPart.render(host, part(), { app, get part() { return part(); }, commit() { editing = false; },
    update(/** @type {any} */ p) { session.apply(setSettings(session.doc(), 'w', p, { specs: session.specs, now: app.now }), { label: 'settings', undoable: !editing }); editing = true; } });
  session.on(() => face.update(part()));
  const q = (/** @type {string} */ sel) => host.querySelector(sel), fire = (/** @type {any} */ e, /** @type {string} */ type, more = {}) => e.dispatchEvent({ type, isTrusted: true, preventDefault() {}, stopPropagation() {}, ...more });
  const b = {
    log, canvases, told, kept, session, q, decoded: () => w.decoded, now: () => part().settings, is: (/** @type {any} */ f) => { w.missing = f; },
    press: (/** @type {string} */ sel) => fire(q(sel), 'click'),
    choose: (/** @type {string} */ job) => { q('select').value = job; fire(q('select'), 'change'); },
    /** @param {any} reading what the app's intake makes of the file @param {string} [type] */
    drop: (reading, type = 'image/png') => fire(host, 'drop', { dataTransfer: { types: ['Files'], files: [{ type }], reading: Promise.resolve(reading) } }),
    state: () => q('.graph-converse-state').textContent, note: () => q('.graph-converse-note').textContent, verdict: () => q('.graph-watch-verdict').textContent,
    offered: () => q('select').querySelectorAll('option').filter((/** @type {any} */ x) => !x.hidden).map((/** @type {any} */ x) => x.value).join(),
    start: async () => { fire(q('.graph-converse-start'), 'click'); await until(() => /pictures a second/.test(q('.graph-converse-state').textContent), 'it looks'); },
  };
  try { await sleep(20); await body(b); } finally {
    fire(q('.graph-converse-end'), 'click');
    await sleep(60);                               // the last look ends on the pretend world
    face.destroy();
    for (const [k, d] of /** @type {[string, any][]} */ (had)) { if (d) Object.defineProperty(g, k, d); else delete g[k]; }
  }
}
const GOOD = t('parts.watchGood');

/** @param {(name: string, fn: () => any) => void} test */
export default (test) => {
  test('the camera goes off when what it was started on changes: an undo of the job, an undo of the picture, an agent\'s set_box', async () => {
    await withBox({ job: 'tags', mirror: true }, async (b) => {
      b.choose('hands');
      await b.start();
      b.session.undo();
      await sleep(40);
      assert.deepEqual([b.now().job, b.state(), [...new Set(b.log)].sort()], ['tags', 'Camera off', ['camera off', 'camera on', 'eye off', 'eye on hands']]);
      assert.equal(b.q('.graph-watch-measure').hidden, true, 'no camera, nothing to measure');
      await b.start();
      b.session.apply(setSettings(b.session.doc(), 'w', { mirror: false }, { specs: b.session.specs, now: Date.now }), { label: 'mcp' });
      await sleep(40);
      assert.match(b.state(), /pictures a second/, 'what does not change what it looks for does not stop it');
      b.session.apply(setSettings(b.session.doc(), 'w', { job: 'face' }, { specs: b.session.specs, now: Date.now }), { label: 'mcp' });
      await sleep(40);
      assert.equal(b.state(), 'Camera off');
    });
    await withBox({ job: 'picture', mirror: false }, async (b) => {
      b.drop({ dataUrl: picture('one') });
      await until(() => b.verdict() === GOOD, 'judged');
      await b.start();
      b.session.undo();
      await sleep(40);
      assert.deepEqual([b.state(), b.log.includes('camera off'), b.verdict()], ['Camera off', true, t('parts.watchGive')]);
    });
  });

  test('Measure my camera, pressed twice on the same picture, gives the same angle', () => withBox({ job: 'tags', mirror: false }, async (b) => {
    await b.start();
    b.press('.graph-watch-measure');
    b.press('.graph-watch-measure');
    assert.deepEqual([...b.kept.values()], [String(TRUE)]);
    await sleep(60);
    b.press('.graph-watch-measure');
    assert.deepEqual([...b.kept.values(), /Not measured/.test(b.note())], [String(TRUE), false], 'and on a later one');
  }));

  test('a refused file says why, hides nothing and stops nothing; the next good one takes the sentence away', () => withBox({ job: 'picture', mirror: false, dataUrl: picture('two') }, async (b) => {
    await until(() => b.verdict() === GOOD, 'judged');
    const pdf = t('parts.imageNotAnImage', { type: 'application/pdf' });
    b.drop(null, 'application/pdf');
    await until(() => b.note() === pdf, 'a PDF is refused with a sentence');
    assert.deepEqual([b.verdict(), inside(b.now().dataUrl)], [GOOD, 'two 1200x1600'], 'the picture it holds is still there, and still good');
    await b.start();
    assert.ok(!b.note().includes(pdf), 'a Start takes it away');
    b.drop({ error: 'This one is broken.' });
    await until(() => b.note().startsWith('This one is broken.'), 'said while it looks');
    assert.match(b.state(), /pictures a second/, 'and it goes on looking');
    b.drop({ dataUrl: picture('three') });
    await until(() => b.verdict() === GOOD && !b.note(), 'the next one');
    assert.deepEqual([b.state(), inside(b.now().dataUrl)], ['Camera off', 'three 480x640']);
  }));

  test('the box keeps a small copy of the picture, and not what its file was called; the last of two drops wins', () => withBox({ job: 'picture', mirror: false }, async (b) => {
    const late = (/** @type {any} */ out, /** @type {number} */ ms) => new Promise((r) => setTimeout(() => r(out), ms));
    b.drop(late({ dataUrl: picture('first'), name: 'first.jpg' }, 80));
    b.drop(late({ dataUrl: picture('second'), name: 'second.jpg' }, 20));
    await sleep(150);
    assert.deepEqual({ ...b.now(), dataUrl: inside(b.now().dataUrl) }, { job: 'picture', mirror: false, mm: 50, dataUrl: 'second 480x640' });
    // What the eye can do nothing with, and a reading that breaks: a sentence, and the picture it holds stays.
    b.drop({ dataUrl: picture('ribbon', 4000, 700) });
    await until(() => b.note() === t('parts.watchThin', { n: 5 }), 'a ribbon is refused');
    b.drop(Promise.reject(new Error('gone')));
    await until(() => b.note() === t('parts.imageUnreadable'), 'a reading that breaks');
    assert.equal(inside(b.now().dataUrl), 'second 480x640');
    b.drop({ dataUrl: picture('banner', 4000, 800) });
    await until(() => inside(b.now().dataUrl) === 'banner 640x128' && !b.note(), 'five times as long as wide is the last one');
  }));

  test('the Live sketch is given the person\'s picture once a second, and not with each picture of the camera', () => withBox({ job: 'picture', mirror: false, dataUrl: picture('mine') }, async (b) => {
    await b.start();
    b.told.length = 0;
    await sleep(1300);
    const given = b.told.filter((/** @type {any} */ e) => e.given);
    assert.ok(given.length >= 1 && given.length * 5 <= b.told.length, `${given.length} of ${b.told.length}`);
    assert.equal(inside(given[0].given), 'mine 480x640');
  }));

  test('a graph\'s file with a picture as large as a wall: nothing is done with it where the job cannot be done, and never more than 640 points', () => withBox({ job: 'picture', mirror: false, dataUrl: picture('wall', 16000, 16000) }, async (b) => {
    assert.deepEqual([b.decoded(), b.canvases], [0, []]);
    assert.ok(b.q('.graph-watch-given').hidden && b.q('.graph-converse-start').disabled);
    assert.match(b.q('.graph-converse-noface').textContent, /“My picture” is not available in this version/);
    b.is(() => 0);
    b.choose('hands');
    b.choose('picture');
    await until(() => b.verdict() === GOOD, 'judged by a version that can');
    assert.ok(b.canvases.length && b.canvases.every((/** @type {string} */ c) => c === '640x640'), b.canvases.join());
  }, { missing: (names) => (names.includes('opencv') ? null : 0) }));

  test('the two later jobs are not in the list before the app has said that it can do them', async () => {
    /** @type {any} */ let say;
    const known = new Promise((r) => { say = r; });
    await withBox({ job: 'hands', mirror: true }, async (b) => {
      assert.equal(b.offered(), 'hands,body,face,objects');
      say();
      await until(() => b.offered() === 'hands,body,face,objects,tags,picture', 'offered');
    }, { missing: () => known.then(() => 0) });
    // A version whose list of files is without theirs never offers them.
    let asked = 0;
    await withBox({ job: 'hands', mirror: true }, async (b) => {
      await until(() => asked >= 2, 'both were asked for');
      await sleep(20);
      assert.equal(b.offered(), 'hands,body,face,objects');
    }, { missing: (names) => (names.includes('opencv') ? (asked++, null) : 0) });
  });
};
