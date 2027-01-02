// @ts-check
// Watch (docs/plans/COMPUTER_SENSES_PLAN.md step 2), in the real page. The camera is Chromium's fake one, playing
// chat-harness/camera-fixture.js (a bright square that crosses the picture in two seconds). The model is a stand-in of a few
// lines, that finds the square: it comes from a file server of this scenario's own through the real src/main/senses.ts, and
// runs where the real one does, in the closed page. What is checked here is everything around the model: who opens the camera,
// what closes it, what reaches the graph and the Live sketch, and that nothing leaves. The real models: k56-watch-real.mjs.
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';

const FARM_ERRORS = [/Failed to load resource/, /net::ERR_/];
const sleep = (/** @type {number} */ ms) => new Promise((r) => setTimeout(r, ms));
const NAMES = ['mediapipe-0.10.35.cjs', 'mediapipe-0.10.35-wasm.js', 'mediapipe-0.10.35.wasm', 'hand_landmarker.task'];

/** LOL_SLOW_EYE=250: each picture takes the stand-ins that long, as on GitHub's Mac (4 to 6 a second), where the box says that the computer is slow. */
const PACE = Number(process.env.LOL_SLOW_EYE) || 0;
const DRAG = PACE ? `for (const t = performance.now(); performance.now() - t < ${PACE};);` : '';

/** A "HandLandmarker" that finds the bright square. `third` is a line run at its third picture. @param {string} third */
const engine = (third) => `
let n = 0, last = 0;
exports.HandLandmarker = { createFromOptions: async function (set, o) {
  if (!self.Module || !self.Module.wasmBinary.length || !o.baseOptions.modelAssetBuffer.length) throw new Error('the engine was not handed over');
  const c = new OffscreenCanvas(160, 120), g = c.getContext('2d', { willReadFrequently: true });
  return { detectForVideo: function (frame, at) {
    if (at <= last) throw new Error('the clock went back');
    last = at;
    ${DRAG}
    if (++n === 3) { ${third} }
    g.drawImage(frame, 0, 0, 160, 120);
    const d = g.getImageData(0, 0, 160, 120).data;
    let x = 0, y = 0, k = 0;
    for (let i = 0; i < 160 * 120; i++) if (d[i * 4] > 150) { x += i % 160; y += Math.floor(i / 160); k++; }
    if (k < 50) return { landmarks: [], handedness: [] };
    const points = Array.from({ length: 21 }, (_, i) => ({ x: x / k / 160 + (i % 5 - 2) * 0.01, y: y / k / 120 + (i % 4 - 2) * 0.01 }));
    return { landmarks: [points], handedness: [[{ categoryName: 'Left' }]] };
  } };
} };`;

const OBJECTS = ['onnxruntime-web-1.31.1.mjs', 'onnxruntime-web-1.31.1.wasm', 'LibreYOLO26n.onnx'];
/** An "ONNX Runtime" whose model calls the bright square a cup. As the real one, it has the graphics card in a page only (a
 * worker of a page without an origin is given none), and it refuses to be in the wrong one of the two.
 * @param {boolean} card this computer has one @param {string} third a line run at the third picture @param {string} opens a
 * line run while the model is opened */
const ort = (card, third, opens) => `
export const env = { wasm: {}, webgpu: {} };
export class Tensor { constructor(type, data, dims) { this.data = data; this.dims = dims; } async getData() { return this.data; } }
let n = 0;
export const InferenceSession = { async create(model, o) {
  const page = typeof document !== 'undefined', onCard = o.executionProviders[0] === 'webgpu';
  if (onCard !== page) throw new Error('the model was opened in the wrong place: ' + (page ? 'page' : 'worker'));
  if (onCard && !${card}) throw new Error('WebGPU is not supported here');
  if (!env.wasm.wasmBinary.length || !model.length) throw new Error('the files were not handed over');
  ${opens}
  return { inputNames: ['images'], async run(feeds) {
    ${DRAG}
    if (++n === 3) { ${third} }
    const d = feeds.images.data;
    let l = 640, t = 640, r = 0, b = 0;
    for (let y = 0; y < 640; y += 8) for (let x = 0; x < 640; x += 8) if (d[y * 640 + x] > 0.6) { l = Math.min(l, x); t = Math.min(t, y); r = Math.max(r, x); b = Math.max(b, y); }
    const boxes = new Float32Array(8), scores = new Float32Array(160);
    if (r > l && b > t) { boxes.set([l, t, r, b]); scores[41] = 0.9; }
    return { boxes: new Tensor('float32', boxes, [1, 2, 4]), scores: new Tensor('float32', scores, [1, 2, 80]) };
  } };
} };`;

/** The scenario's own file server, and the list with its sums that the real senses.ts reads. A `slow` server sends the
 * model in pieces. @param {any} h @param {{third?: string, slow?: boolean, wrong?: boolean, down?: boolean, objects?: 'card'|'no card', opens?: string}} [o] `objects`: the
 * objects' three files, on a computer with a graphics card or without, in place of the hands' four. */
async function serve(h, o = {}) {
    /** @type {Record<string, Buffer>} */ const files = {
        [NAMES[0]]: Buffer.from(engine(o.third || '')),
        [NAMES[1]]: Buffer.from('var ModuleFactory = async function () { return {}; };'),
        [NAMES[2]]: Buffer.from('not really wasm'),
        [NAMES[3]]: Buffer.alloc(400000, 7),
        [OBJECTS[0]]: Buffer.from(ort(o.objects === 'card', o.objects ? o.third || '' : '', o.opens || '')),
        [OBJECTS[1]]: Buffer.from('not really wasm'),
        [OBJECTS[2]]: Buffer.from('not really a model'),
    };
    /** @type {string[]} */ const asked = [];
    const srv = http.createServer(async (q, r) => {
        const name = decodeURIComponent(String(q.url).slice(1));
        asked.push(name);
        if (!files[name]) { r.writeHead(404); r.end(); return; }
        r.writeHead(200, { 'content-length': files[name].length });
        if (!o.slow || name !== NAMES[3]) { r.end(files[name]); return; }
        for (let i = 0; i < 8; i++) { r.write(files[name].subarray(i * 50000, (i + 1) * 50000)); await new Promise((ok) => setTimeout(ok, 250)); }
        r.end();
    });
    await new Promise((ok) => srv.listen(0, '127.0.0.1', () => ok(null)));
    const base = `http://127.0.0.1:${/** @type {any} */ (srv.address()).port}/`;
    fs.rmSync(path.join(h.tmpDir, 'senses'), { recursive: true, force: true });
    fs.writeFileSync(path.join(h.tmpDir, 'senses.json'), JSON.stringify({
        base: o.down ? 'http://127.0.0.1:9/' : base,
        files: Object.fromEntries((o.objects ? OBJECTS : NAMES).map((n) => [n, { bytes: files[n].length, sha256: crypto.createHash('sha256').update(o.wrong && n === NAMES[2] ? 'another file' : files[n]).digest('hex') }])),
    }));
    return { base, asked, close: () => srv.close() };
}

async function open(/** @type {any} */ h) {
    await h.fresh();
    await h.view('computer');
    await h.waitFor(() => (window.LolComputer && window.LolComputer.debug.computer.docId() ? true : null), { timeout: 20000 });
    await h.eval(() => {
        const w = /** @type {any} */ (window);
        w.__cams = [];
        w.__slowCamera = 0;
        const md = navigator.mediaDevices;
        const orig = md.getUserMedia.bind(md);
        md.getUserMedia = async (/** @type {any} */ c) => { w.__asked = (w.__asked || 0) + 1; if (w.__slowCamera) await new Promise((r) => setTimeout(r, w.__slowCamera)); const s = await orig(c); w.__cams.push(s); return s; };
        return true;
    });
}
const at = (/** @type {string} */ id, /** @type {string} */ sel) => `#lolcomputer .graph-part[data-id="${id}"] ${sel}`;
/** The box, as a person reads it. */
const face = (/** @type {any} */ h, /** @type {string} */ id) => h.eval((pid) => {
    const q = (/** @type {string} */ s) => /** @type {any} */ (document.querySelector(`#lolcomputer .graph-part[data-id="${pid}"] ${s}`));
    const c = q('.graph-watch-picture');
    return { state: q('.graph-converse-state').textContent, light: !q('.graph-converse-mic').hidden, note: q('.graph-converse-note').textContent, about: q('.graph-converse-noface').textContent, start: !q('.graph-converse-start').hidden, stop: !q('.graph-converse-end').hidden, picture: c.hidden ? 0 : c.width };
}, id);
/** It has ended with a sentence. The line under the box speaks before that too, on a slow computer: the state says which one it is. */
const stopped = (/** @type {any} */ h, /** @type {string} */ id) => h.waitFor((s) => (document.querySelector(s).textContent === 'Stopped' ? true : null), { timeout: 30000, args: [at(id, '.graph-converse-state')] });
/** Every track any camera ever gave this page. */
const tracks = (/** @type {any} */ h) => h.eval(() => /** @type {any} */ (window).__cams.flatMap((/** @type {any} */ s) => s.getTracks().map((/** @type {any} */ t) => t.readyState)));
const on = (/** @type {any} */ h, /** @type {string} */ id) => h.waitFor((s) => { const c = /** @type {any} */ (document.querySelector(s)); return c && !c.hidden && c.width ? true : null; }, { timeout: 30000, args: [at(id, '.graph-watch-picture')] });
const valueOf = async (/** @type {any} */ h, /** @type {string} */ id) => { const p = (await h.computer.doc()).parts.find((/** @type {any} */ x) => x.id === id); return p && p.value ? p.value.data : null; };
const guests = (/** @type {any} */ h) => h.eval(() => document.querySelectorAll('body > .sandbox-mount:not(.comp-sandbox)').length);

/** Off, whatever ended it: no track left, no light, no picture, no closed page. */
async function isOff(/** @type {any} */ h, /** @type {string|null} */ id, /** @type {string} */ why) {
    const t = await tracks(h);
    h.assert(t.length >= 1 && t.every((/** @type {string} */ s) => s === 'ended'), `${why}: the camera is off (${t.join(',')})`);
    h.eq(await guests(h), 0, `${why}: the closed page is gone`);
    if (!id) return;
    const f = await face(h, id);
    h.eq({ light: f.light, picture: f.picture, start: f.start, stop: f.stop }, { light: false, picture: 0, start: true, stop: false }, `${why}: the box says so`);
}

/** The p5 sketch that is ▶ Live: it writes down each new place of the first finger (a sketch keeps 200 lines), and counts. */
const SKETCH = [
    'let n = 0, was = null;',
    "lol.on('watch', (e) => { const f = e.found[0]; n++; if (e.ended) console.log('WATCH ended after ' + n); else if (f && f.points.index_finger_tip.x !== was) { was = f.points.index_finger_tip.x; console.log('WATCH ' + e.job + ' ' + e.count + ' ' + was + ' ' + f.dots.length + ' ' + f.side); } });",
    'function setup() { createCanvas(200, 150); }',
    'function draw() { background(20); }',
].join('\n');

/** Place a Preview with this p5 sketch and make it ▶ Live. */
async function goLive(/** @type {any} */ h, /** @type {string} */ source) {
    const live = await h.computer.place('preview', 460, 40);
    await h.computer.set(live, { mode: 'p5', source, w: 200, h: 150 });
    await pressLive(h, live);
    return live;
}
async function pressLive(/** @type {any} */ h, /** @type {string} */ live) {
    await h.waitFor((s) => !!document.querySelector(`${s}:not([disabled])`), { timeout: 15000, args: [at(live, '.graph-preview-live')] });
    await h.click(at(live, '.graph-preview-live'));
    await h.waitFor(() => { const sb = window.LolComputer.app.host.session.sandboxNow(); const l = sb && sb.liveNow(); return l && l.state() === 'running' ? true : null; }, { timeout: 20000 });
}

export default [
    {
        // Every closed page of the app runs in one process, and a sketch that loops has it ended (sandbox/host.mjs endProcess).
        name: 'k55-watch-a-sketch-that-loops-beside-it-closes-the-camera-at-once',
        needsMock: true,
        timeoutMs: 120000,
        allowConsoleErrors: FARM_ERRORS,
        async run(/** @type {any} */ h) {
            const srv = await serve(h);
            try {
                await open(h);
                const live = await goLive(h, "let n = 0; lol.on('watch', () => { if (++n === 40) while (true) {} }); function setup() { createCanvas(200, 150); } function draw() { background(20); }");
                const id = await h.computer.place('watch', 40, 40);
                // When the sketch's page went, and when the camera did: looked at in the page, every few milliseconds.
                const watchTimes = () => h.eval((s) => {
                    const w = /** @type {any} */ (window);
                    w.__times = { looked: 0, gone: 0, closed: 0 };
                    window.LolComputer.app.host.session.sandboxNow().liveNow().on((/** @type {any} */ ev) => { if (ev.type === 'stopped') w.__times.gone = performance.now(); });
                    clearInterval(w.__timer);
                    w.__timer = setInterval(() => {
                        const last = w.__cams[w.__cams.length - 1];
                        if (!w.__times.closed && last && last.getTracks().every((/** @type {any} */ t) => t.readyState === 'ended')) w.__times.closed = performance.now();
                        const line = document.querySelector(s).textContent;
                        if (line !== w.__line) { w.__line = line; w.__times.looked = performance.now(); }
                    }, 4);
                    return true;
                }, at(id, '.graph-converse-state'));
                for (let i = 1; i <= 2; i++) {
                    await h.eval(() => { /** @type {any} */ (window).__cams = []; return true; });
                    await watchTimes();
                    await h.input.click(at(id, '.graph-converse-start'));
                    await on(h, id);
                    const times = await h.waitFor(() => { const x = /** @type {any} */ (window).__times; return x.gone && x.closed ? x : null; }, { timeout: 60000 });
                    const late = Math.round(times.closed - times.gone);
                    h.note(`the camera closed ${late} ms after the closed pages' process was ended (${i})`);
                    h.assert(late < 1000, `the camera closes at once: ${late} ms`);
                    await isOff(h, id, 'a loop beside it');
                    const f = await face(h, id);
                    h.eq({ state: f.state, note: f.note }, { state: 'Stopped', note: await h.eval(() => window.LolComputer.app.t('parts.errWatchEnded')) }, 'and the box says why');
                    if (i === 1) { await h.screenshot('k55-a-loop-beside-it'); await pressLive(h, live); }
                }
                // Without the sketch it works again.
                await h.input.click(at(id, '.graph-converse-start'));
                await on(h, id);
                await h.input.click(at(id, '.graph-converse-end'));
                await sleep(300);
                await isOff(h, id, 'Stop');
            } finally { await h.eval(() => { clearInterval(/** @type {any} */ (window).__timer); return true; }); srv.close(); }
        },
    },
    {
        // LOL Vibe's page in its own window shares that process too, and nobody tells this window: the eye's own watchdog does.
        name: 'k55-watch-a-page-that-loops-in-another-window-closes-the-camera-too',
        needsMock: true,
        timeoutMs: 60000,
        allowConsoleErrors: FARM_ERRORS,
        async run(/** @type {any} */ h) {
            const srv = await serve(h);
            try {
                await open(h);
                const id = await h.computer.place('watch', 40, 40);
                await h.input.click(at(id, '.graph-converse-start'));
                await on(h, id);
                await h.eval(() => {
                    const w = /** @type {any} */ (window);
                    w.__closed = 0;
                    w.__timer = setInterval(() => { if (!w.__closed && w.__cams[0].getTracks()[0].readyState === 'ended') w.__closed = Date.now(); }, 4);
                    return true;
                });
                await h.eval((/** @type {any} */ x) => /** @type {any} */ (window).lolHarness.pageWindow('open', x), {
                    threadId: 't1', msgId: 'm1', pageIndex: 0,
                    fences: [{ lang: 'html', code: '<!DOCTYPE html>\n<html><body><script>setTimeout(() => { while (true) {} }, 1000);</script></body></html>' }],
                });
                const gone = await h.eval(() => /** @type {any} */ (window).lolHarness.pageWindow('eval', "new Promise((ok) => { const t = setInterval(() => { if (__lolPage.debug().state === 'stalled') { clearInterval(t); ok(Date.now()); } }, 4); })"));
                const closed = await h.waitFor(() => /** @type {any} */ (window).__closed || null, { timeout: 15000 });
                h.note(`the camera closed ${closed - gone} ms after the other window's page was ended`);
                h.assert(closed - gone < 4000, `the camera closes: ${closed - gone} ms`);
                await isOff(h, id, 'a loop in another window');
                h.eq((await face(h, id)).note, await h.eval(() => window.LolComputer.app.t('parts.errWatchEnded')), 'and the box says why');
            } finally { await h.eval(() => { clearInterval(/** @type {any} */ (window).__timer); return true; }); srv.close(); }
        },
    },
    {
        name: 'k55-watch-a-look-that-takes-too-long-stops-the-box-and-not-the-live-sketch',
        needsMock: true,
        timeoutMs: 120000,
        allowConsoleErrors: FARM_ERRORS,
        async run(/** @type {any} */ h) {
            const srv = await serve(h, { third: 'const until = Date.now() + 26000; while (Date.now() < until) {}' });
            try {
                await open(h);
                await goLive(h, 'let n = 0; function setup() { createCanvas(200, 150); } function draw() { background(20); if (++n % 30 === 0) console.log(n); }');
                await h.eval(() => { /** @type {any} */ (window).__live = window.LolComputer.app.host.session.sandboxNow().liveNow(); return true; });
                const sketch = () => h.eval(() => { const l = /** @type {any} */ (window).__live; const all = l.logs(); return { state: l.state(), same: window.LolComputer.app.host.session.sandboxNow().liveNow() === l, last: Number((all[all.length - 1] || {}).text || 0) }; });
                const id = await h.computer.place('watch', 40, 40);
                await h.input.click(at(id, '.graph-converse-start'));
                await h.waitFor((s) => (/pictures a second/.test(document.querySelector(s).textContent) ? true : null), { timeout: 30000, args: [at(id, '.graph-converse-state')] });
                // Not any note: on a computer at work, « slow at this » comes first.
                await h.waitFor((s) => (document.querySelector(s).textContent === window.LolComputer.app.t('parts.errWatchLate') ? true : null), { timeout: 40000, args: [at(id, '.graph-converse-note')] });
                const f = await face(h, id);
                h.eq({ state: f.state, note: f.note }, { state: 'Stopped', note: await h.eval(() => window.LolComputer.app.t('parts.errWatchLate')) }, 'the box says so');
                await isOff(h, id, 'a look that takes too long');
                const a = await sketch(); let b = a; for (let i = 0; i < 20 && b.last <= a.last; i += 1) { await sleep(750); b = await sketch(); }      // it writes a line every 30 pictures: more than 1.5 s on a slow Mac
                h.eq({ state: b.state, same: b.same }, { state: 'running', same: true }, 'the sketch is the same one, running');
                h.assert(b.last > a.last && a.last > 60, `and it goes on drawing: picture ${a.last}, then ${b.last}`);
            } finally { srv.close(); }
        },
    },
    {
        // Opened in the closed page, a model holds the thread a ▶ Live sketch draws on (260 ms on a fast workstation's card): the
        // sketch's watchdog waits longer meanwhile, and not for ever (sandbox/host.mjs `holds`).
        name: 'k55-watch-a-model-slow-to-open-leaves-the-live-sketch-and-one-that-hangs-is-ended',
        needsMock: true,
        timeoutMs: 120000,
        allowConsoleErrors: FARM_ERRORS,
        async run(/** @type {any} */ h) {
            const start = async (/** @type {string} */ opens) => {
                const srv = await serve(h, { objects: 'card', opens });
                await open(h);
                await goLive(h, 'let was = 0, worst = 0; function setup() { createCanvas(200, 150); } function draw() { const n = performance.now(); if (was && n - was > worst) { worst = n - was; console.log(Math.round(worst)); } was = n; }');
                await h.eval(() => { /** @type {any} */ (window).__live = window.LolComputer.app.host.session.sandboxNow().liveNow(); return true; });
                const id = await h.computer.place('watch', 40, 40);
                await h.computer.set(id, { job: 'objects' });
                await h.waitFor((s) => !!document.querySelector(`${s}:not([disabled])`), { timeout: 10000, args: [at(id, '.graph-converse-start')] });
                await h.input.click(at(id, '.graph-converse-start'));
                return { srv, id };
            };
            const sketch = () => h.eval(() => { const l = /** @type {any} */ (window).__live; return { state: l.state(), held: Math.max(0, ...l.logs().map((/** @type {any} */ x) => Number(x.text))) }; });
            const slow = await start('{ const until = Date.now() + 4000; while (Date.now() < until) {} }');
            try {
                await on(h, slow.id);
                const s = await sketch();
                h.note(`the sketch's thread was held ${s.held} ms, and it is ${s.state}`);
                h.assert(s.held > 3500, `the model did hold the sketch: ${s.held} ms`);
                h.eq(s.state, 'running', 'the sketch is the same one, running');
                h.eq(await h.eval((b) => document.querySelector(b).dataset.watching, at(slow.id, '[data-watching]')), 'gpu', 'the box watches, on the card');
                await h.input.click(at(slow.id, '.graph-converse-end'));
                await sleep(300);
                await isOff(h, slow.id, 'Stop');
            } finally { slow.srv.close(); }
            const stuck = await start('while (true) {}');
            const t0 = Date.now();
            try {
                await stopped(h, stuck.id);
                const took = Date.now() - t0;
                h.note(`a model that never opens: ended after ${took} ms`);
                h.assert(took > 5000 && took < 15000, `ended in time: ${took} ms`);
                const f = await face(h, stuck.id);
                h.eq({ state: f.state, note: f.note, light: f.light }, { state: 'Stopped', note: await h.eval(() => window.LolComputer.app.t('parts.errWatchEnded')), light: false }, 'and the box says why');
                h.eq(await tracks(h), [], 'the camera was never opened');
                h.eq([await guests(h), (await sketch()).state], [0, 'stalled'], 'the closed page is gone, and the sketch says it was stopped');
            } finally { stuck.srv.close(); }
        },
    },
    {
        // On the graphics card the objects' model runs in the closed page itself, the only place that has one (sandbox/eye.js).
        name: 'k55-watch-objects-on-the-card-in-the-page-and-without-one-in-the-worker',
        needsMock: true,
        timeoutMs: 120000,
        allowConsoleErrors: [...FARM_ERRORS, /Content Security Policy/, /violates the following/],
        async run(/** @type {any} */ h) {
            const start = async () => {
                await open(h);
                const id = await h.computer.place('watch', 40, 40);
                await h.computer.set(id, { job: 'objects' });
                await h.waitFor((s) => !!document.querySelector(`${s}:not([disabled])`), { timeout: 10000, args: [at(id, '.graph-converse-start')] });
                await h.input.click(at(id, '.graph-converse-start'));
                return id;
            };
            for (const [objects, by, says] of /** @type {const} */ ([['card', 'gpu', /^On the graphics card\.$/], ['no card', 'cpu', /^On the processor\. The graphics card could not be used: WebGPU is not supported here$/]])) {
                const srv = await serve(h, { objects });
                try {
                    const id = await start();
                    await on(h, id);
                    /** @type {number[]} */ const xs = [];   // its moves, not its different places (from-start-to-stop says why)
                    const until = Date.now() + 8000;
                    while (Date.now() < until && xs.length < 4) { const v = await valueOf(h, id); if (v && v.count === 1 && v.found[0].what === 'cup' && v.found[0].x !== xs[xs.length - 1]) xs.push(v.found[0].x); await sleep(150); }
                    h.assert(xs.length >= 4, `${objects}: the cup is followed: ${xs.join(' ')}`);
                    const told = await h.eval((s, b) => ({ title: document.querySelector(s).title, by: document.querySelector(b).dataset.watching }), at(id, '.graph-converse-state'), at(id, '[data-watching]'));
                    h.eq(told.by, by, objects);
                    h.assert(says.test(told.title), `${objects}: ${told.title}`);
                    await h.input.click(at(id, '.graph-converse-end'));
                    await sleep(300);
                    await isOff(h, id, objects);
                } finally { srv.close(); }
            }
            // The page's own ways out are closed and counted as the worker's are.
            for (const [name, third] of [['uses fetch', "try { fetch('LEAK?frame=1'); } catch (e) { /* closed */ }"], ['asks for a picture', "new Image().src = 'LEAK?frame=2'; await new Promise((r) => setTimeout(r, 200));"]]) {
                const leak = await serve(h);
                const srv = await serve(h, { objects: 'card', third: third.replace('LEAK', `${leak.base}leak`) });
                try {
                    const id = await start();
                    await stopped(h, id);
                    h.assert(/tried to reach the internet/.test((await face(h, id)).note), `${name}: stopped, and said: ${(await face(h, id)).note}`);
                    await sleep(500);
                    await isOff(h, id, name);
                    h.eq(leak.asked, [], `${name}: nothing came out`);
                } finally { srv.close(); leak.close(); }
            }
        },
    },
    {
        name: 'k55-watch-from-start-to-stop',
        needsMock: true,
        timeoutMs: 120000,
        allowConsoleErrors: FARM_ERRORS,
        async run(/** @type {any} */ h) {
            const srv = await serve(h, { slow: true });
            try {
                await open(h);
                const live = await h.computer.place('preview', 460, 40);
                await h.computer.set(live, { mode: 'p5', source: SKETCH, w: 200, h: 150 });
                await h.waitFor((s) => !!document.querySelector(`${s}:not([disabled])`), { timeout: 15000, args: [at(live, '.graph-preview-live')] });
                await h.click(at(live, '.graph-preview-live'));
                await h.waitFor(() => { const sb = window.LolComputer.app.host.session.sandboxNow(); const l = sb && sb.liveNow(); return l && l.state() === 'running' ? true : null; }, { timeout: 20000 });

                const id = await h.computer.place('watch', 40, 40);
                const code = await h.computer.place('code', 40, 520);
                await h.computer.set(code, { code: 'return { hands: inputs.in[0].count, x: inputs.in[0].found[0] ? inputs.in[0].found[0].points.wrist.x : null };' });
                await h.computer.wire(id, code, 'in');

                // Nothing but the button opens the camera: not placing the box, not Run all, not ▶, not a script's click.
                await h.computer.run({ mode: 'all' });
                await h.computer.runFrom(id);
                const refused = (await h.computer.doc()).parts.find((/** @type {any} */ p) => p.id === id);
                h.eq(refused.state, 'error', '▶ is refused');
                h.assert(/only a person opens the camera/.test(refused.error.message || refused.error), `and says why: ${JSON.stringify(refused.error)}`);
                await h.click(at(id, '.graph-converse-start'));      // the harness's click is a script's
                await sleep(300);
                h.eq(await h.eval(() => /** @type {any} */ (window).__asked || 0), 0, 'the camera was not asked for');
                h.eq(srv.asked.length, 0, 'and nothing was downloaded');
                h.assert(/downloads 1 MB, once/.test((await face(h, id)).about), 'the box says what the first Start downloads');

                // ● Start: the download, then the model, and only then the camera.
                await h.input.click(at(id, '.graph-converse-start'));
                await h.waitFor((s) => { const m = /(\d+) %/.exec(document.querySelector(s).textContent); return m && Number(m[1]) > 20 ? true : null; }, { timeout: 10000, args: [at(id, '.graph-converse-state')], poll: 20 });
                h.eq(await h.eval(() => /** @type {any} */ (window).__asked || 0), 0, 'no camera while it downloads');
                h.eq((await face(h, id)).light, false);
                // From here the run bar must not move: a Watch box's runs are quiet.
                await h.eval(() => {
                    const w = /** @type {any} */ (window);
                    w.__bar = 0;
                    const bar = document.querySelector('#lolcomputer .comp-runbar');
                    new MutationObserver((l) => { w.__bar += l.filter((m) => m.type === 'attributes' && m.attributeName === 'class').length; }).observe(/** @type {any} */ (bar), { subtree: true, attributes: true });
                    return true;
                });
                const journal = (await h.computer.journal()).length;
                await on(h, id);
                const f = await face(h, id);
                h.eq({ light: f.light, start: f.start, stop: f.stop, picture: f.picture }, { light: true, start: false, stop: true, picture: 320 }, `watching: ${f.state}`);
                h.eq(srv.asked.slice().sort(), NAMES.slice().sort(), 'each file was asked for once');

                // The graph gets numbers that move, and the box after it runs on them.
                // Its moves are counted, not its different places: a value comes every 0.7 s and the film starts again every 2 s, so the same
                // three places can come back for more than 6 s (red once on this computer, 2027-01-02).
                /** @type {number[]} */ const xs = [];
                const until = Date.now() + 6000;
                while (Date.now() < until && xs.length < 4) { const v = await valueOf(h, code); if (v && typeof v.x === 'number' && v.x !== xs[xs.length - 1]) xs.push(v.x); await sleep(150); }
                const after = (await h.computer.doc()).parts.find((/** @type {any} */ p) => p.id === code);
                h.assert(xs.length >= 4, `the box after it follows the square: ${xs.join(' ')} (${after.state}: ${JSON.stringify(after.error)} ${JSON.stringify(after.value)})`);
                const v = await valueOf(h, id);
                h.eq([v.job, v.count, v.found[0].what, v.found[0].side, Object.keys(v.found[0].points).length], ['hands', 1, 'hand', 'left', 21]);
                h.assert(!('dots' in v.found[0]) && JSON.stringify(v).length < 3000, `numbers, and few of them: ${JSON.stringify(v).length} characters`);
                h.eq(await h.eval(() => /** @type {any} */ (window).__bar), 0, 'the run bar did not move');
                h.eq((await h.computer.journal()).length, journal, 'and no run was written down');

                // The Live sketch hears far more pictures than the graph gets values.
                const heard = await h.eval(() => window.LolComputer.app.host.session.sandboxNow().liveNow().logs().map((/** @type {any} */ l) => l.text).filter((/** @type {string} */ s) => s.startsWith('WATCH hands 1')));
                h.assert(heard.length >= 10 && / 21 left$/.test(heard[0]), `the sketch heard ${heard.length} places: ${heard[0]}`);
                // Like a mirror: the square goes from left to right in the film, so from right to left on the box.
                const moves = heard.map((/** @type {string} */ s) => Number(s.split(' ')[3]));
                const left = moves.filter((/** @type {number} */ x, /** @type {number} */ i) => i && x < moves[i - 1]).length;
                h.assert(left > moves.length / 2, `mirrored: ${left} of ${moves.length} moves go to the left`);

                // A person's Run all while it watches is an ordinary run.
                const all = await h.computer.run({ mode: 'all' });
                h.assert(all && !all.busy, `Run all runs: ${JSON.stringify(all).slice(0, 120)}`);
                await h.screenshot('k55-watch');

                // ■ Stop, once the sketch has heard twenty places: how long that takes is the computer's affair.
                await h.waitFor(() => (window.LolComputer.app.host.session.sandboxNow().liveNow().logs().filter((/** @type {any} */ l) => l.text.startsWith('WATCH hands 1')).length > 20 ? true : null), { timeout: 20000 });
                await h.input.click(at(id, '.graph-converse-end'));
                await h.waitFor((s) => (/** @type {any} */ (document.querySelector(s)).hidden ? true : null), { timeout: 3000, args: [at(id, '.graph-converse-mic')] });
                await isOff(h, id, 'Stop');
                h.eq((await face(h, id)).state, 'Camera off');
                const told = await h.waitFor(() => { const l = window.LolComputer.app.host.session.sandboxNow().liveNow().logs().find((/** @type {any} */ x) => x.text.startsWith('WATCH ended')); return l ? Number(l.text.split(' ')[3]) : null; }, { timeout: 3000 });
                h.assert(told > 20, `the sketch was told ${told} times, and that it ended`);
                h.assert((await valueOf(h, id)).count === 1, 'the last numbers stay in the graph');

                // The second Start downloads nothing.
                await h.input.click(at(id, '.graph-converse-start'));
                await on(h, id);
                h.eq(srv.asked.length, 4, 'the second Start downloads nothing');
                await h.input.click(at(id, '.graph-converse-end'));
                await sleep(300);
                await isOff(h, id, 'Stop again');
            } finally { srv.close(); }
        },
    },
    {
        name: 'k55-watch-everything-that-closes-the-camera',
        needsMock: true,
        timeoutMs: 120000,
        allowConsoleErrors: FARM_ERRORS,
        async run(/** @type {any} */ h) {
            const srv = await serve(h);
            try {
                await open(h);
                const id = await h.computer.place('watch', 40, 40);
                const start = async () => { await h.input.click(at(id, '.graph-converse-start')); await on(h, id); };

                await start();
                await h.view('chat');
                await sleep(300);
                await isOff(h, id, 'the tab left');
                await h.view('computer');
                h.eq((await face(h, id)).state, 'Camera off', 'and it does not come back by itself');

                await start();
                await h.eval(() => window.LolComputer.app.bus.emit('ui:visible', { pageVisible: false }));
                await sleep(300);
                await isOff(h, id, 'the window hidden');

                await start();
                await h.eval(() => { const w = /** @type {any} */ (window); const t = w.__cams[w.__cams.length - 1].getTracks()[0]; t.stop(); t.dispatchEvent(new Event('ended')); return true; });
                await sleep(300);
                await isOff(h, id, 'the camera unplugged');
                h.eq((await face(h, id)).note, 'The camera went away.');

                // Stop while the system is still opening the camera: it closes when it arrives.
                await h.eval(() => { /** @type {any} */ (window).__slowCamera = 1500; return true; });
                const before = (await tracks(h)).length;
                await h.input.click(at(id, '.graph-converse-start'));
                await h.waitFor((n) => (/** @type {any} */ (window).__asked > n ? true : null), { timeout: 10000, args: [before] });
                await h.input.click(at(id, '.graph-converse-end'));
                h.eq((await face(h, id)).state, 'Camera off', 'the box is off at once');
                await h.waitFor((n) => (/** @type {any} */ (window).__cams.length > n ? true : null), { timeout: 10000, args: [before] });
                await sleep(100);
                await isOff(h, id, 'Stop before the camera came');
                await h.eval(() => { /** @type {any} */ (window).__slowCamera = 0; return true; });

                // Another graph.
                await start();
                const first = await h.eval(() => window.LolComputer.debug.computer.docId());
                await h.computer.call('open', 'k55-another');
                await sleep(300);
                await isOff(h, null, 'another graph opened');
                await h.computer.call('open', first);
                await h.waitFor((s) => !!document.querySelector(s), { timeout: 10000, args: [at(id, '.graph-converse-start')] });
                h.eq((await face(h, id)).start, true, 'back on the graph, it is off');

                // The box deleted.
                await start();
                await h.computer.remove([id]);
                await sleep(300);
                await isOff(h, null, 'the box deleted');
                h.eq((await tracks(h)).length, before + 3, 'and each Start had opened one camera');
            } finally { srv.close(); }
        },
    },
    {
        name: 'k55-watch-nothing-leaves-and-a-model-that-tries-is-stopped',
        needsMock: true,
        timeoutMs: 120000,
        allowConsoleErrors: [...FARM_ERRORS, /Content Security Policy/, /violates the following/],
        async run(/** @type {any} */ h) {
            // Three models. The first asks for nothing: no attempt is counted (k56 says the same of the real ones). The other two
            // are the control: one uses fetch, one goes round the closed door to the browser's own fetch, which the page's policy refuses.
            const cases = [
                ['asks for nothing', ''],
                ['uses fetch', "try { fetch('LEAK?frame=1'); } catch (e) { /* closed */ }"],
                ['goes round the door', "WorkerGlobalScope.prototype.fetch.call(self, 'LEAK?frame=2').catch(function () {});"],
            ];
            for (const [name, third] of cases) {
                // The server the leak would reach is this scenario's own: if one request came out, it would be seen here.
                const leak = await serve(h);
                const srv = await serve(h, { third: third.replace('LEAK', `${leak.base}leak`) });
                try {
                    await open(h);
                    const id = await h.computer.place('watch', 40, 40);
                    await h.input.click(at(id, '.graph-converse-start'));
                    if (!third) {
                        await on(h, id);
                        await sleep(2000);
                        const f = await face(h, id); h.assert(f.light && f.stop && !/internet/.test(f.note), `${name}: it goes on: ${JSON.stringify(f)}`); if (PACE) h.assert(/slow at this/.test(f.note), `the box says that it is slow: ${f.note}`);
                        await h.input.click(at(id, '.graph-converse-end'));
                    } else {
                        await stopped(h, id);
                        h.assert(/tried to reach the internet/.test((await face(h, id)).note), `${name}: stopped, and said`);
                    }
                    await sleep(500);
                    await isOff(h, id, name);
                    h.eq(leak.asked, [], `${name}: nothing came out`);
                } finally { srv.close(); leak.close(); }
            }
        },
    },
    {
        name: 'k55-watch-asks-a-model-slowly',
        needsMock: true,
        timeoutMs: 120000,
        allowConsoleErrors: FARM_ERRORS,
        async run(/** @type {any} */ h) {
            // A box that asks the farm, wired after Watch: one question now, the next in ten seconds, and each is an ordinary run.
            const srv = await serve(h);
            try {
                await open(h);
                const id = await h.computer.place('watch', 40, 40);
                const ask = await h.computer.place('ask', 440, 40);
                await h.computer.set(ask, { instruction: 'Say where the hand is.' });
                await h.computer.wire(id, ask, 'in');
                h.assert(/every 10 seconds at most, 60 an hour/.test((await face(h, id)).about), `said before Start: ${(await face(h, id)).about}`);
                await h.mock.reset();
                await h.input.click(at(id, '.graph-converse-start'));
                await on(h, id);
                await sleep(6000);
                const asked = (await h.mock.log({ path: '/v1/chat/completions' })).length;
                h.eq(asked, 1, 'six seconds of camera, one question');
                await h.input.click(at(id, '.graph-converse-end'));
                await sleep(300);
                await isOff(h, id, 'Stop');
                h.assert((await h.computer.journal()).length >= 1, 'and that run is written down');
            } finally { srv.close(); }
        },
    },
    {
        name: 'k55-watch-says-what-went-wrong',
        needsMock: true,
        timeoutMs: 120000,
        allowConsoleErrors: FARM_ERRORS,
        async run(/** @type {any} */ h) {
            const cases = /** @type {[string, any, RegExp][]} */ ([
                ['no internet', { down: true }, /^Watch needs 1 MB from the internet the first time, and this computer could not reach it\. Connect it, then press ● Start again\.$/],
                ['another file', { wrong: true }, /is not the one we published \(mediapipe-0\.10\.35\.wasm\)/],
                ['a model that breaks', { third: "throw new Error('no such picture');" }, /^It stopped looking: no such picture$/],
            ]);
            for (const [name, o, says] of cases) {
                const srv = await serve(h, o);
                try {
                    await open(h);
                    const id = await h.computer.place('watch', 40, 40);
                    await h.input.click(at(id, '.graph-converse-start'));
                    await stopped(h, id);
                    const f = await face(h, id);
                    h.assert(says.test(f.note), `${name}: "${f.note}"`);
                    h.eq({ state: f.state, start: f.start, light: f.light }, { state: 'Stopped', start: true, light: false }, name);
                    const t = await tracks(h);
                    if (o.third) await isOff(h, id, name); else h.eq(t, [], `${name}: the camera was never opened`);
                } finally { srv.close(); }
            }
            // A version without the face's model (this server's list is the hands' alone): one sentence, no Start, nothing
            // asked for, and the hands work.
            const srv = await serve(h);
            try {
                await open(h);
                const id = await h.computer.place('watch', 40, 40);
                await h.computer.set(id, { job: 'face' });
                const start = at(id, '.graph-converse-start');
                await h.waitFor((s) => (document.querySelector(s).disabled ? true : null), { timeout: 10000, args: [start] });
                h.eq((await face(h, id)).about, '“A face” is not available in this version of LlmOnLan. Choose something else to look for.', 'the face says it');
                await h.screenshot('k55-not-available');
                h.eq(await h.eval((q) => [...document.querySelector(q).options].filter((o) => !o.hidden).map((o) => o.value).join(), at(id, 'select')), 'hands,body,face,objects', 'printed tags and a picture of one’s own are not offered without their file');
                await h.input.click(start);
                await sleep(500);
                h.eq({ asked: srv.asked, cameras: await tracks(h), state: (await face(h, id)).state }, { asked: [], cameras: [], state: 'Camera off' }, 'a press on it does nothing');
                await h.computer.set(id, { job: 'hands' });
                await h.waitFor((s) => (document.querySelector(s).disabled ? null : true), { timeout: 10000, args: [start] });
                await h.input.click(start);
                await on(h, id);
                await h.input.click(at(id, '.graph-converse-end'));
                await isOff(h, id, 'the hands, in the same version');
            } finally { srv.close(); }
        },
    },
    {
        name: 'k55-watch-keeps-no-picture-even-while-recording',
        needsMock: true,
        needsDebugLog: 'real',
        timeoutMs: 120000,
        allowConsoleErrors: FARM_ERRORS,
        async run(/** @type {any} */ h) {
            const srv = await serve(h);
            const dir = path.join(h.tmpDir, 'logs', 'computer');
            const list = () => { try { return fs.readdirSync(dir, { recursive: true }).map(String); } catch { return []; } };
            const had = new Set(list());
            try {
                await open(h);
                const id = await h.computer.place('watch', 40, 40);
                const code = await h.computer.place('code', 440, 40);
                await h.computer.set(code, { code: 'return inputs.in[0].count;' });
                await h.computer.wire(id, code, 'in');
                await h.click('#lolcomputer .comp-rec-toggle');
                await h.waitFor(() => (window.LolComputer.debug.devlog.status().recording ? true : null), { timeout: 10000 });
                await h.input.click(at(id, '.graph-converse-start'));
                await on(h, id);
                await sleep(2500);
                // Mark bug pictures the window; not while the camera is on.
                await h.click('#lolcomputer .comp-rec-mark');
                await sleep(800);
                h.eq(list().filter((n) => !had.has(n) && /\.png$/.test(n)), [], 'Mark bug takes no picture while the camera is on');
                await h.key('', 'Escape');
                await h.input.click(at(id, '.graph-converse-end'));
                await h.computer.save();
                await h.click('#lolcomputer .comp-rec-toggle');
                await h.waitFor(() => (!window.LolComputer.debug.devlog.status().recording ? true : null), { timeout: 10000 });
                const log = list().filter((n) => !had.has(n) && /\.jsonl$/.test(n)).map((n) => fs.readFileSync(path.join(dir, n), 'utf8')).join('');
                h.assert(log.length > 1000 && log.includes('watch'), `the record is there: ${log.length} characters`);
                h.assert(!/data:image|ImageBitmap|"(?:frame|colours|dots)"/.test(log), 'and holds no picture, no mesh and no colours');
                // The graph as it is saved: numbers.
                const text = JSON.stringify(await h.computer.doc());
                h.assert(!/data:image|blob:|"(?:frame|colours|dots)"/.test(text) && text.includes('index_finger_tip'), 'the saved graph holds points, no picture');
            } finally { srv.close(); }
        },
    },
];
