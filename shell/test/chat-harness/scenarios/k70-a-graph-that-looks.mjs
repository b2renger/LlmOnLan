// @ts-check
// The two ready graphs that look through the camera (docs/plans/COMPUTER_SENSES_PLAN.md step 5), as a person meets them: opened
// from the Learn shelf, ▶ Live, ● Start, all by real clicks. The camera is a drawing of ours on a canvas: squares for the
// things on a table, a figure of sticks for a body (nobody is filmed in these tests).
//   - Without more, the models are stand-ins of a few lines that read that drawing, where the real ones run (as k55-watch).
//   - With LOL_SENSES_DIR (as k56-watch-real) each graph is looked at once more, with the real models on the processor and
//     the drawings of test/docs-pictures/files. LOL_SENSES_DIR=release downloads the files from our published release, as a
//     client does. Without it those two say so and check nothing.
// LOL_K70_SHOTS=<folder>: the pictures of the real look, at twice the size, for a page or a tutorial.
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { templateById } from '../../../renderer/chat/computer/tutorial/registry.mjs';

const FARM_ERRORS = [/Failed to load resource/, /net::ERR_/];
const sleep = (/** @type {number} */ ms) => new Promise((r) => setTimeout(r, ms));
const DIR = process.env.LOL_SENSES_DIR || '';
const DRAWINGS = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', '..', 'docs-pictures', 'files');

/** An "ONNX Runtime" whose model sees a cup in each red square and a book in each blue one, by the columns of the picture. */
const ORT = `
export const env = { wasm: {} };
export class Tensor { constructor(type, data, dims) { this.data = data; this.dims = dims; } async getData() { return this.data; } }
export const InferenceSession = { async create(model, o) {
  if (o.executionProviders[0] !== 'wasm') throw new Error('no graphics card here');
  return { inputNames: ['images'], async run(feeds) {
    const d = feeds.images.data, N = 640 * 640, found = [];
    let open = null;
    for (let x = 0; x < 640; x += 4) {
      const i = 320 * 640 + x, r = d[i], b = d[2 * N + i];
      const c = r > 0.7 && b < 0.4 ? 41 : b > 0.7 && r < 0.4 ? 73 : -1;
      if (open && open.c !== c) { found.push(open); open = null; }
      if (c >= 0) { if (!open) open = { c, l: x, r: x }; open.r = x + 4; }
    }
    const boxes = new Float32Array(found.length * 4 + 4), scores = new Float32Array((found.length + 1) * 80);
    found.forEach((f, k) => { boxes.set([f.l, 290, f.r, 350], k * 4); scores[k * 80 + f.c] = 0.9; });
    return { boxes: new Tensor('float32', boxes, [1, found.length + 1, 4]), scores: new Tensor('float32', scores, [1, found.length + 1, 80]) };
  } };
} };`;
/** A "PoseLandmarker" that reads the twelve coloured dots of the figure: dot k is rgb(255, 20 * k, 0). */
const POSE = `
exports.PoseLandmarker = { createFromOptions: async function () {
  const c = new OffscreenCanvas(640, 480), g = c.getContext('2d', { willReadFrequently: true });
  const names = [11, 13, 15, 12, 14, 16, 23, 27, 24, 28];
  return { detectForVideo: function (frame) {
    g.drawImage(frame, 0, 0, 640, 480);
    const d = g.getImageData(0, 0, 640, 480).data, sum = names.map(() => [0, 0, 0]);
    for (let i = 0; i < 640 * 480; i++) {
      if (d[i * 4] < 235 || d[i * 4 + 2] > 40) continue;
      const k = Math.round(d[i * 4 + 1] / 20);
      if (!sum[k] || Math.abs(d[i * 4 + 1] - 20 * k) > 6) continue;
      sum[k][0] += i % 640; sum[k][1] += Math.floor(i / 640); sum[k][2]++;
    }
    if (sum[0][2] < 10 || sum[3][2] < 10) return { landmarks: [] };
    const points = Array.from({ length: 33 }, () => ({ x: 0.5, y: 0.5, visibility: 0 }));
    names.forEach((n, k) => { if (sum[k][2] >= 10) points[n] = { x: sum[k][0] / sum[k][2] / 640, y: sum[k][1] / sum[k][2] / 480, visibility: 1 }; });
    return { landmarks: [points] };
  } };
} };`;

/** The models' files over http: the stand-ins with their sums, or the real ones, and the client told to ask there. @param {any} h @param {boolean} real */
async function serve(h, real) {
    if (real && DIR === 'release') { fs.writeFileSync(path.join(h.tmpDir, 'senses.json'), '{}'); return { close() {} }; }
    /** @type {Record<string, Buffer>} */ const files = {
        'mediapipe-0.10.35.cjs': Buffer.from(POSE), 'mediapipe-0.10.35-wasm.js': Buffer.from('var ModuleFactory = async function () { return {}; };'),
        'mediapipe-0.10.35.wasm': Buffer.from('not really wasm'), 'pose_landmarker_lite.task': Buffer.from('not really a model'),
        'onnxruntime-web-1.31.1.mjs': Buffer.from(ORT), 'onnxruntime-web-1.31.1.wasm': Buffer.from('not really wasm'), 'LibreYOLO26n.onnx': Buffer.from('not really a model'),
    };
    const srv = http.createServer((q, r) => {
        const name = path.basename(decodeURIComponent(String(q.url)));
        const body = real ? fs.existsSync(path.join(DIR, name)) && fs.readFileSync(path.join(DIR, name)) : files[name];
        r.writeHead(body ? 200 : 404); r.end(body || '');
    });
    await new Promise((ok) => srv.listen(0, '127.0.0.1', () => ok(null)));
    const base = `http://127.0.0.1:${/** @type {any} */ (srv.address()).port}/`;
    fs.rmSync(path.join(h.tmpDir, 'senses'), { recursive: true, force: true });
    fs.writeFileSync(path.join(h.tmpDir, 'senses.json'), JSON.stringify(real ? { base } : { base, files: Object.fromEntries(Object.entries(files).map(([n, b]) => [n, { bytes: b.length, sha256: crypto.createHash('sha256').update(b).digest('hex') }])) }));
    return srv;
}

/** The camera: a canvas that shows `window.__scene`, 15 pictures a second. A scene is {things: 'cup cup book'}, {limbs: [six directions]},
 * {picture: n} or nothing. @param {any} h @param {string[]} [pictures] */
const camera = (h, pictures = []) => h.eval(async (/** @type {string[]} */ urls) => {
    const w = /** @type {any} */ (window);
    const imgs = await Promise.all(urls.map(async (u) => { const i = new Image(); i.src = u; await i.decode(); return i; }));
    const c = document.createElement('canvas');
    c.width = 640; c.height = 480;
    const g = /** @type {any} */ (c.getContext('2d'));
    w.__scene = {};
    clearInterval(w.__film);
    let n = 0;
    w.__film = setInterval(() => {
        const s = w.__scene;
        g.fillStyle = `rgb(60, ${60 + (n++ % 2)}, 60)`; g.fillRect(0, 0, 640, 480);
        if (s.picture !== undefined) g.drawImage(imgs[s.picture], Math.sin(n / 12) * 6, 0, 640, 480);
        for (const [i, what] of (s.things || '').split(' ').filter(Boolean).entries()) { g.fillStyle = what === 'cup' ? 'rgb(230, 40, 40)' : 'rgb(40, 40, 230)'; g.fillRect(30 + i * 90, 205, 60, 70); }
        if (!s.limbs) return;
        const dot = (/** @type {number} */ k, /** @type {number[]} */ [x, y]) => { g.fillStyle = `rgb(255, ${20 * k}, 0)`; g.beginPath(); g.arc(x, y, 8, 0, 7); g.fill(); return [x, y]; };
        const go = (/** @type {number[]} */ [x, y], /** @type {number} */ side, /** @type {number} */ a, /** @type {number} */ long) => [x + side * Math.sin(a * Math.PI / 180) * long, y + Math.cos(a * Math.PI / 180) * long];
        // As the camera sees them: the person's left arm is at the picture's right. Watch turns it over.
        for (const [side, arm, leg, k] of [[1, 0, 4, 0], [-1, 2, 5, 3]]) {
            const elbow = dot(k + 1, go(dot(k, [320 + side * 40, 170]), side, s.limbs[arm], 65));
            dot(k + 2, go(elbow, side, s.limbs[arm + 1], 60));
            dot(7 + (k ? 2 : 0), go(dot(6 + (k ? 2 : 0), [320 + side * 25, 290]), side, s.limbs[leg], 150));
        }
    }, 66);
    w.__cams = [];
    navigator.mediaDevices.getUserMedia = async () => { const s = c.captureStream(); w.__cams.push(s); return s; };
    w.__lolChatTestFlags = { ...w.__lolChatTestFlags, eyeOnCpu: true };
    return true;
}, pictures.map((f) => `data:image/jpeg;base64,${fs.readFileSync(path.join(DRAWINGS, f)).toString('base64')}`));
/** For `tell`, in the pose game: which pose, arms only or not, and the directions found. */
const TURN = "return turn + ' ' + armsOnly + ' ' + (mine ? mine.map((a) => (a === null ? '-' : Math.round(a))).join(',') : 'nobody')";
const show = (/** @type {any} */ h, /** @type {any} */ scene) => h.eval((/** @type {any} */ s) => { /** @type {any} */ (window).__scene = s; return true; }, scene);

const at = (/** @type {string} */ id, /** @type {string} */ sel = '') => `#lolcomputer .graph-part[data-id="${id}"] ${sel}`;
const valueOf = async (/** @type {any} */ h, /** @type {string} */ id) => { const p = (await h.computer.doc()).parts.find((/** @type {any} */ x) => x.id === id); return p && p.value ? p.value.data : null; };
/** Ask until it answers, or say what it answered last. @param {() => Promise<any>} ask @param {(v: any) => boolean} ok @param {string} what */
async function until(ask, ok, what, ms = 20000) {
    const end = Date.now() + ms;
    let v;
    do { v = await ask(); if (ok(v)) return v; await sleep(150); } while (Date.now() < end);
    throw new Error(`${what}: ${JSON.stringify(v)}`);
}

/** The template, opened from the Learn shelf by a click; its boxes' new ids, by the ids it was written with.
 * @param {any} h @param {string} id @returns {Promise<Record<string, string>>} */
async function openGraph(h, id) {
    const tpl = /** @type {any} */ (templateById(id));
    await h.fresh();
    await h.view('computer');
    await h.waitFor(() => (window.LolComputer && window.LolComputer.debug.computer.docId() && window.LolComputer.app.tutorial ? true : null), { timeout: 20000 });
    const was = await h.computer.call('docId');
    const row = `#lolcomputer .comp-template[data-template="${id}"]`;
    if (!await h.eval((/** @type {string} */ s) => { const e = /** @type {any} */ (document.querySelector(s)); return !!(e && e.offsetParent); }, row)) await h.input.click('#lolcomputer .comp-learn');
    await h.input.click(row);
    await h.waitFor((/** @type {string} */ prev, /** @type {number} */ n) => { const c = window.LolComputer.debug.computer; return c.docId() !== prev && c.doc() && c.doc().parts.length === n ? true : null; }, { timeout: 15000, args: [was, tpl.doc.parts.length] });
    await sleep(1500);      // it is framed, and its boxes have drawn
    const parts = (await h.computer.doc()).parts;
    return Object.fromEntries(tpl.doc.parts.map((/** @type {any} */ p, /** @type {number} */ i) => [p.id, parts[i].id]));
}

/** What a person could not read: a box with anything in it that scrolls (but the field of a program), or a box outside the window. */
const spoiled = (/** @type {any} */ h) => h.eval(() => {
    const stage = /** @type {any} */ (document.querySelector('#lolcomputer .graph-stage, #lolcomputer .comp-stage, #lolcomputer .graph-canvas')).getBoundingClientRect();
    return Array.from(document.querySelectorAll('#lolcomputer .graph-part[data-id]')).flatMap((el) => {
        const type = el.getAttribute('data-type');
        const cut = Array.from(el.querySelectorAll('.graph-part-body, .graph-part-body *')).filter((/** @type {any} */ e) => e.offsetParent && !e.matches('.graph-code-text, .graph-preview-source') && e.scrollHeight - e.clientHeight > 1 && /auto|scroll/.test(getComputedStyle(e).overflowY));
        const r = el.getBoundingClientRect();
        return [
            ...cut.map((e) => `${type} ${e.className}: cut by ${e.scrollHeight - e.clientHeight}`),
            ...(r.left < stage.left - 1 || r.right > stage.right + 1 || r.top < stage.top - 1 || r.bottom > stage.bottom + 1 ? [`${type} is outside: ${Math.round(r.right)}x${Math.round(r.bottom)} of ${Math.round(stage.right)}x${Math.round(stage.bottom)}`] : []),
        ];
    });
});

const live = (/** @type {any} */ h) => h.eval(() => { const s = window.LolComputer.app.host.session.sandboxNow(); const l = s && s.liveNow(); return l ? l.state() : null; });
async function pressLive(/** @type {any} */ h, /** @type {string} */ id) {
    await h.waitFor((/** @type {string} */ s) => !!document.querySelector(`${s}:not([disabled])`), { timeout: 15000, args: [at(id, '.graph-preview-live')] });
    await h.input.click(at(id, '.graph-preview-live'));
    await until(() => live(h), (v) => v === 'running', 'the sketch is ▶ Live');
}
async function pressStart(/** @type {any} */ h, /** @type {string} */ id) {
    await h.input.click(at(id, '.graph-converse-start'));
    await h.waitFor((/** @type {string} */ s, /** @type {string} */ n) => { const c = /** @type {any} */ (document.querySelector(s)); return (c && !c.hidden && c.width) || /** @type {any} */ (document.querySelector(n)).textContent.startsWith('It ') ? true : null; }, { timeout: 60000, args: [at(id, '.graph-watch-picture'), at(id, '.graph-converse-note')] });
}
async function pressStop(/** @type {any} */ h, /** @type {string} */ id) {
    await h.input.click(at(id, '.graph-converse-end'));
    await sleep(400);
    h.eq(await h.eval(() => /** @type {any} */ (window).__cams.flatMap((/** @type {any} */ s) => s.getTracks().map((/** @type {any} */ t) => t.readyState)).join()), 'ended', 'Stop: the camera is off');
}
/** What the sketch knows, written down by a few lines more at its end: the code of the box stays what it is above them.
 * @param {any} h @param {string} id @param {string} body */
async function tell(h, id, body) {
    const source = (await h.computer.doc()).parts.find((/** @type {any} */ p) => p.id === id).settings.source;
    await h.computer.set(id, { source: `${source}\nlet lastTold = '';\nsetInterval(() => { const s = (() => { ${body}; })(); if (s !== lastTold) { lastTold = s; console.log('TOLD ' + s); } }, 50);` });
}
const told = (/** @type {any} */ h) => h.eval(() => { const l = window.LolComputer.app.host.session.sandboxNow().liveNow(); const all = l ? l.logs().map((/** @type {any} */ x) => x.text).filter((/** @type {string} */ s) => s.startsWith('TOLD ')) : []; return (all[all.length - 1] || 'TOLD ').slice(5); });
/** The sketch's errors, as the box says them. */
const faults = (/** @type {any} */ h) => h.eval(() => Array.from(document.querySelectorAll('#lolcomputer .graph-preview-error')).filter((e) => !(/** @type {any} */ (e)).hidden && e.textContent).map((e) => e.textContent));
/** The picture of the real look: the window at twice its size; with a scene, a second after the camera shows it. @param {any} h @param {string} name @param {any} [scene] */
async function picture(h, name, scene) {
    await h.screenshot(name);
    const to = process.env.LOL_K70_SHOTS;
    if (!to) return;
    const [width, height] = await h.eval(() => [innerWidth, innerHeight]);
    await h.cdp.send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 2, mobile: false });
    await sleep(900);
    if (scene) { await show(h, scene); await sleep(1000); }
    fs.mkdirSync(to, { recursive: true });
    fs.writeFileSync(path.join(to, `${name}.png`), Buffer.from((await h.cdp.send('Page.captureScreenshot', { format: 'png' })).data, 'base64'));
    await h.cdp.send('Emulation.clearDeviceMetricsOverride');
    await sleep(300);
}

/** @param {string} name @param {boolean} real @param {(h: any) => Promise<void>} go */
const scenario = (name, real, go) => ({
    name: `k70-a-graph-that-looks-${name}`,
    needsMock: true,
    timeoutMs: 180000,
    allowConsoleErrors: FARM_ERRORS,
    async run(/** @type {any} */ h) {
        if (real && !DIR) { console.log(`k70 ${name}: NOT CHECKED. Give the folder of the real files as LOL_SENSES_DIR.`); return; }
        const srv = await serve(h, real);
        try { await go(h); } finally { await h.eval(() => { clearInterval(/** @type {any} */ (window).__film); return true; }); srv.close(); }
    },
});

export default [
    scenario('counts-what-is-on-the-table', false, async (h) => {
        const b = await openGraph(h, 'count-on-a-table');
        h.eq(await spoiled(h), [], 'it opens whole');
        await h.screenshot('k70-table-opened');
        h.assert(await h.eval((/** @type {string} */ s) => !!document.querySelector(s), at(b.t_drawing, 'img')), 'the example is drawn before any camera');
        await camera(h);
        await tell(h, b.t_drawing, "const c = now(steps), m = mostOf(steps); return Object.keys(m).sort().map((n) => n + ':' + (c[n] || 0) + '/' + m[n]).join(',')");
        await show(h, { things: 'cup cup book' });
        await pressLive(h, b.t_drawing);
        await pressStart(h, b.t_watch);
        // The table of the Text box, as a person reads it.
        const table = () => h.eval((/** @type {string} */ s) => Array.from(document.querySelectorAll(s)).map((r) => Array.from(r.children).map((c) => c.textContent).join(' ')).join(', '), at(b.t_table, 'tr'));
        await until(table, (v) => v === 'On the table now How many, book 1, cup 2', 'two cups and a book in the table');
        await until(() => told(h), (v) => v === 'book:1/1,cup:2/2', 'and in the sketch');
        await sleep(1200);
        await show(h, { things: 'cup cup cup cup book' });
        await until(table, (v) => /cup 4/.test(v), 'two more cups are put down');
        await until(() => told(h), (v) => v === 'book:1/1,cup:4/4', 'the sketch has them too');
        await sleep(2500);
        h.eq(await spoiled(h), [], 'nothing is cut while it watches');
        await h.screenshot('k70-table');
        await show(h, { things: 'cup' });
        await until(table, (v) => v === 'On the table now How many, cup 1', 'all but one are taken away');
        await until(() => told(h), (v) => v === 'book:0/1,cup:1/4', 'the sketch remembers what was there');
        await sleep(1500);
        await h.screenshot('k70-table-after');
        await show(h, {});
        await until(() => valueOf(h, b.t_count), (v) => v === 'Nothing I know. Put a cup down.', 'an empty table');
        h.eq([await live(h), await faults(h)], ['running', []], 'the sketch beside it went on');
        await pressStop(h, b.t_watch);
    }),
    scenario('compares-two-poses', false, async (h) => {
        const b = await openGraph(h, 'pose-game');
        h.eq(await spoiled(h), [], 'it opens whole');
        await h.screenshot('k70-pose-opened');
        h.assert(await h.eval((/** @type {string} */ s) => !!document.querySelector(s), at(b.g_game, 'img')), 'the example is drawn before any camera');
        await camera(h);
        await tell(h, b.g_game, TURN);
        await show(h, { limbs: [10, 5, 10, 5, 3, 3] });
        await pressLive(h, b.g_game);
        await pressStart(h, b.g_watch);
        const game = async () => { const [turn, arms, limbs] = (await told(h)).split(' '); return { turn: Number(turn), arms: arms === 'true', limbs }; };
        await until(game, (v) => v.limbs && v.limbs !== 'nobody', 'somebody is there');
        await sleep(2500);
        h.eq((await game()).turn, 0, 'arms down: the first pose waits');
        h.eq(await spoiled(h), [], 'nothing is cut while it watches');
        const poses = [[90, 180, 90, 180], [175, 175, 10, 5], [90, 90, 90, 90], [170, 175, 170, 175], [175, 175, 90, 90], [130, 130, 130, 130, 38, 38]];
        for (const [i, limbs] of poses.entries()) {
            if (i === 5) {      // the star wants the legs too, unless one is seated
                await show(h, { limbs: [...limbs.slice(0, 4), 3, 3] });
                await sleep(2500);
                h.eq((await game()).turn, 5, 'the star with the legs together: not yet');
            }
            await show(h, { limbs: [...limbs, 3, 3].slice(0, 6) });
            if (i === 1) { await sleep(700); await h.screenshot('k70-pose'); }
            await until(game, (v) => v.turn === (i + 1) % 6, `pose ${i + 1} held: the next one comes`);
        }
        // Seated: a click on the picture's own button, and the star is for the arms.
        await show(h, { limbs: [10, 5, 10, 5, 3, 3] });
        await sleep(400);
        const box = await h.eval((/** @type {string} */ s) => { const r = /** @type {any} */ (document.querySelector(s)).getBoundingClientRect(); return [r.left, r.top, r.width, r.height]; }, at(b.g_game, 'iframe'));
        await h.input.click({ x: box[0] + box[2] * 128 / 960, y: box[1] + box[3] * 543 / 600 });
        await until(game, (v) => v.arms, 'Arms only is on');
        for (const [i, limbs] of poses.entries()) { await show(h, { limbs: [...limbs.slice(0, 4), 3, 3] }); await until(game, (v) => v.turn === (i + 1) % 6, `seated, pose ${i + 1}`); }
        await show(h, {});
        await until(game, (v) => v.limbs === 'nobody', 'nobody is there any more');
        await sleep(300);
        await h.screenshot('k70-pose-nobody');
        h.eq([await live(h), await faults(h)], ['running', []], 'the sketch went on to the end');
        await pressStop(h, b.g_watch);
    }),
    scenario('with-the-real-model-table', true, async (h) => {
        const b = await openGraph(h, 'count-on-a-table');
        await picture(h, 'k70-real-table-opened');
        await camera(h, ['drawn-cups-1.jpg', 'drawn-cups-2.jpg', 'drawn-cups-3.jpg']);
        await show(h, { picture: 0 });
        await pressLive(h, b.t_drawing);
        await pressStart(h, b.t_watch);
        for (const i of [0, 1, 2]) {
            await show(h, { picture: i });
            /** @type {Record<string, number>} */ const said = {};
            for (const end = Date.now() + 7000; Date.now() < end;) { const v = JSON.stringify(await valueOf(h, b.t_count)); said[v] = (said[v] || 0) + 1; await sleep(200); }
            const state = await h.eval((/** @type {string} */ s) => /** @type {any} */ (document.querySelector(s)).textContent, at(b.t_watch, '.graph-converse-state'));
            console.log(`k70 drawn-cups-${i + 1}: ${JSON.stringify(said)}; ${state}`);
            await picture(h, `k70-real-table-${i + 1}`);
            const v = await valueOf(h, b.t_count);
            h.assert(new RegExp(`\\| cup \\| ${[2, 1, 2][i]} \\|`).test(v), `drawing ${i + 1}: the cups: ${v}`);
        }
        h.eq([await spoiled(h), await live(h), await faults(h)], [[], 'running', []], 'nothing is cut, and the sketch runs');
        await pressStop(h, b.t_watch);
    }),
    scenario('with-the-real-model-pose', true, async (h) => {
        const b = await openGraph(h, 'pose-game');
        await picture(h, 'k70-real-pose-opened');
        await camera(h, ['drawn-body.jpg', 'drawn-pose.jpg']);      // the second: the first pose, about ten degrees off
        await show(h, { picture: 0 });
        await pressLive(h, b.g_game);
        await pressStart(h, b.g_watch);
        await sleep(6000);
        const v = await valueOf(h, b.g_watch);
        const state = await h.eval((/** @type {string} */ s) => /** @type {any} */ (document.querySelector(s)).textContent, at(b.g_watch, '.graph-converse-state'));
        const { limbsOf, comparePoses, POSES } = new Function('lol', `${/** @type {any} */ (templateById('pose-game')).doc.parts.find((/** @type {any} */ p) => p.id === 'g_game').settings.source}\nreturn { limbsOf, comparePoses, POSES };`)({ on() {} });
        const mine = limbsOf(v.found[0].points, 640, 480);
        console.log(`k70 drawn-body: ${mine.map(Math.round)}; ${POSES.map((/** @type {any} */ p) => `${p.name} ${Math.round(100 * comparePoses(mine, p.limbs).reduce((/** @type {number} */ s, /** @type {number} */ c) => s + c, 0) / p.limbs.length)}`).join(', ')}; ${state}`);
        await picture(h, 'k70-real-pose');
        h.assert(mine[0] > 90 && mine[1] > 150 && mine[2] < 60, `the left arm is up, the right one down: ${mine.map(Math.round)}`);
        h.eq([await spoiled(h), await live(h), await faults(h)], [[], 'running', []], 'nothing is cut, and the sketch runs');
        await picture(h, 'k70-real-pose-held', { picture: 1 });
        // The same game again, and what it knows written down: another pose does not win the first one, the right one does.
        await show(h, { picture: 0 });
        await h.input.click(at(b.g_game, '.graph-preview-live'));
        await tell(h, b.g_game, TURN);
        await pressLive(h, b.g_game);
        await until(() => told(h), (x) => /^0 false \d/.test(x), 'the body of the first drawing');
        await sleep(2500);
        h.assert((await told(h)).startsWith('0 '), 'one arm up is not the cactus');
        await show(h, { picture: 1 });
        console.log(`k70 drawn-pose, the first pose: won with ${await until(() => told(h), (x) => x.startsWith('1 '), 'the real model wins the first pose')}`);
        await pressStop(h, b.g_watch);
    }),
];
