// @ts-check
// Watch with the REAL models (docs/plans/COMPUTER_SENSES_PLAN.md): MediaPipe 0.10.35 and LibreYOLO26, on the processor, a few
// seconds each. They are 60 MB and not in the repository: put them in a folder under the names of src/main/senses.ts and give
// it as LOL_SENSES_DIR. Without it each scenario says so and checks nothing. The files go through the real senses.ts, so
// a file that is not the pinned one fails here too. LOL_SENSES_DIR=release downloads them from our published release, as a client does. The camera is a drawing of ours that moves (no picture of a person is
// used anywhere in these tests).
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const FARM_ERRORS = [/Failed to load resource/, /net::ERR_/];
const DIR = process.env.LOL_SENSES_DIR || '';
const DRAWINGS = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', '..', 'docs-pictures', 'files');
const at = (/** @type {string} */ id, /** @type {string} */ sel) => `#lolcomputer .graph-part[data-id="${id}"] ${sel}`;

/** The folder over http, and the client told to ask there. @param {any} h */
async function serveReal(h) {
    if (DIR === 'release') { fs.writeFileSync(path.join(h.tmpDir, 'senses.json'), '{}'); return { close() {} }; }
    const srv = http.createServer((q, r) => {
        const f = path.join(DIR, path.basename(decodeURIComponent(String(q.url))));
        if (!fs.existsSync(f)) { r.writeHead(404); r.end(); return; }
        r.writeHead(200); fs.createReadStream(f).pipe(r);
    });
    await new Promise((ok) => srv.listen(0, '127.0.0.1', () => ok(null)));
    fs.writeFileSync(path.join(h.tmpDir, 'senses.json'), JSON.stringify({ base: `http://127.0.0.1:${/** @type {any} */ (srv.address()).port}/` }));
    return srv;
}

/** The camera: a drawing on a canvas, that goes `dx` of its width to the right and back, 15 pictures a second. Several
 * drawings: one after the other, 2.5 seconds each from the camera's opening, and the last one stays.
 * @param {any} h @param {string[]} files @param {number} dx @param {number} [fps] */
const camera = (h, files, dx, fps = 15) => h.eval(async (urls, far, every) => {
    const w = /** @type {any} */ (window);
    const imgs = await Promise.all(urls.map(async (/** @type {string} */ u) => { const i = new Image(); i.src = u; await i.decode(); return i; }));
    let opened = Infinity;
    const c = document.createElement('canvas');
    c.width = 640; c.height = 480;
    const g = /** @type {any} */ (c.getContext('2d'));
    let n = 0;
    clearInterval(w.__film);
    w.__film = setInterval(() => { g.fillStyle = '#90a3ab'; g.fillRect(0, 0, 640, 480); const i = Math.max(0, Math.min(imgs.length - 1, Math.floor((performance.now() - opened) / 2500))); g.drawImage(imgs[i], Math.sin(n++ / 12) * far * 640, 0, 640, 480); }, every);
    w.__cams = [];
    navigator.mediaDevices.getUserMedia = async () => { opened = performance.now(); const s = c.captureStream(); w.__cams.push(s); return s; };
    return true;
}, files.map((f) => `data:image/jpeg;base64,${fs.readFileSync(path.join(DRAWINGS, f)).toString('base64')}`), dx, 1000 / fps);

/** One job from ● Start to ■ Stop: five seconds of values, nine for several drawings. @param {any} h @param {string} job @param {string[]} files */
async function look(h, job, files) {
    await camera(h, files, files.length > 1 ? 0 : 0.06);
    const id = await h.computer.place('watch', 40, 40);
    await h.computer.set(id, { job });
    await h.input.click(at(id, '.graph-converse-start'));
    const words = () => h.eval((a, b) => `${/** @type {any} */ (document.querySelector(a)).textContent} | ${/** @type {any} */ (document.querySelector(b)).textContent}`, at(id, '.graph-converse-state'), at(id, '.graph-converse-note'));
    await h.waitFor((s, n) => { const c = document.querySelector(s); return (c && !c.hidden) || document.querySelector(n).textContent ? true : null; }, { timeout: 60000, args: [at(id, '.graph-watch-picture'), at(id, '.graph-converse-note')] });
    /** @type {any[]} */ const values = [];
    const until = Date.now() + (files.length > 1 ? 9000 : 5000);
    while (Date.now() < until) {
        const p = (await h.computer.doc()).parts.find((/** @type {any} */ x) => x.id === id);
        if (p.value && JSON.stringify(values.at(-1)) !== JSON.stringify(p.value.data)) values.push(p.value.data);
        await new Promise((r) => setTimeout(r, 200));
    }
    const said = await words();
    await h.screenshot(`k56-${job}`);
    // Had anything in the closed page asked for the internet, by any door, the box would have stopped and said so (k55 has the control).
    h.assert(/pictures a second/.test(said) && !/internet|stopped/i.test(said), `${job}: still watching, nothing asked for the internet: ${said}`);
    await h.input.click(at(id, '.graph-converse-end'));
    await new Promise((r) => setTimeout(r, 300));
    h.eq(await h.eval(() => /** @type {any} */ (window).__cams.flatMap((/** @type {any} */ s) => s.getTracks().map((/** @type {any} */ t) => t.readyState)).join()), 'ended', `${job}: the camera is off`);
    console.log(`k56 ${job}: ${said}; ${values.length} values`);
    return values;
}

/** @param {string} job @param {string[]} files @param {(h: any, values: any[]) => void} check */
const scenario = (job, files, check) => ({
    name: `k56-watch-real-${job}`,
    needsMock: true,
    timeoutMs: 120000,
    allowConsoleErrors: FARM_ERRORS,
    async run(/** @type {any} */ h) {
        if (!DIR) { console.log(`k56 ${job}: NOT CHECKED. Give the folder of the real files as LOL_SENSES_DIR.`); return; }
        const srv = await serveReal(h);
        try {
            await h.fresh();
            await h.view('computer');
            await h.waitFor(() => (window.LolComputer && window.LolComputer.debug.computer.docId() ? true : null), { timeout: 20000 });
            await h.eval(() => { /** @type {any} */ (window).__lolChatTestFlags = { .../** @type {any} */ (window).__lolChatTestFlags, eyeOnCpu: true }; return true; });
            check(h, await look(h, job, files));
        } finally { srv.close(); }
    },
});

/** The ▶ Live sketch beside the long run: it shares its thread with the closed page of Watch, and writes down how long that
 * thread was held. @param {number} every how often it writes, in ms */
const BESIDE = (every) => `let was = performance.now(), held = 0, over = 0;
function beat() { const now = performance.now(), d = now - was; was = now; if (d > held) held = d; if (d > 20) over++; setTimeout(beat, 4); }
beat();
setInterval(() => { console.log('HELD ' + Math.round(held) + ' ' + over); held = 0; over = 0; }, ${every});
function setup() { createCanvas(80, 60); }
function draw() { background(20); }`;

/** How far the client's memory climbed over a long run, in MB: the lowest reading of the second half less the lowest of the
 * first. Its readings are a sawtooth, 400 MB high, the garbage collector's (ten minutes of objects on a card, 2026-12-31), so
 * the first against the last compares two moments of the tooth; what is really kept raises the low points. Under CLIMB_MAX it
 * holds. @param {number[]} mb */
export const climbOf = (mb) => { const half = Math.ceil(mb.length / 2); return Math.min(...mb.slice(half)) - Math.min(...mb.slice(0, half)); };
export const CLIMB_MAX = 200;

/** The long run, for a computer whose graphics card is free: LOL_WATCH_MINUTES=10 [LOL_WATCH_JOB=objects] LOL_SENSES_DIR=…
 * It uses the graphics card when there is one, writes a line every 30 seconds, and fails when the speed falls or the memory
 * climbs. LOL_WATCH_CARD=1: it also fails when it is not on the graphics card. */
const long = {
    name: 'k56-watch-real-for-minutes',
    needsMock: true,
    timeoutMs: (Number(process.env.LOL_WATCH_MINUTES) || 0) * 60000 + 180000,
    allowConsoleErrors: FARM_ERRORS,
    async run(/** @type {any} */ h) {
        const minutes = Number(process.env.LOL_WATCH_MINUTES) || 0;
        if (!DIR || !minutes) { console.log('k56 minutes: NOT CHECKED. Give LOL_SENSES_DIR and LOL_WATCH_MINUTES.'); return; }
        const job = process.env.LOL_WATCH_JOB || 'hands';
        const srv = await serveReal(h);
        try {
            await h.fresh();
            await h.view('computer');
            await h.waitFor(() => (window.LolComputer && window.LolComputer.debug.computer.docId() ? true : null), { timeout: 20000 });
            await camera(h, [{ hands: 'drawn-hand.jpg', body: 'drawn-body.jpg', face: 'drawn-face.jpg', objects: 'drawn-cups-1.jpg' }[job] || 'drawn-hand.jpg'], 0.06, 30);
            const every = Math.max(1000, minutes * 400);        // a sketch keeps 200 lines
            const live = await h.computer.place('preview', 460, 40);
            await h.computer.set(live, { mode: 'p5', source: BESIDE(every) });
            await h.waitFor((s) => !!document.querySelector(`${s}:not([disabled])`), { timeout: 15000, args: [at(live, '.graph-preview-live')] });
            await h.click(at(live, '.graph-preview-live'));
            /** @returns {Promise<number[][]>} for each stretch: the longest hold in ms, and how many were over 20 ms */
            const held = () => h.eval(() => { const l = window.LolComputer.app.host.session.sandboxNow()?.liveNow(); return l ? l.logs().filter((/** @type {any} */ x) => x.text.startsWith('HELD ')).map((/** @type {any} */ x) => x.text.split(' ').slice(1).map(Number)) : []; });
            const lines = async (/** @type {number} */ n) => { while ((await held()).length < n) await new Promise((r) => setTimeout(r, 200)); };
            await lines(3);
            const before = (await held()).length;
            const id = await h.computer.place('watch', 40, 40);
            await h.computer.set(id, { job });
            await h.input.click(at(id, '.graph-converse-start'));
            await h.waitFor((s, n) => { const c = document.querySelector(s); return (c && !c.hidden) || document.querySelector(n).textContent ? true : null; }, { timeout: 120000, args: [at(id, '.graph-watch-picture'), at(id, '.graph-converse-note')] });
            await lines((await held()).length + 1);
            const ready = (await held()).length;
            const told = await h.eval((s, n) => ({ where: document.querySelector(s).title, note: document.querySelector(n).textContent }), at(id, '.graph-converse-state'), at(id, '.graph-converse-note'));
            h.note(`${job}: ${told.where} ${told.note}`);
            console.log(`k56 ${job}: ${told.where} ${told.note}`);
            if (process.env.LOL_WATCH_CARD === '1') h.eq(told.where, 'On the graphics card.', 'LOL_WATCH_CARD=1');
            // The memory climbs while the first pictures settle, on the graphics card's side above all: 1111 MB at 8 s, then 1454,
            // 1384 and 1422 (RTX PRO 6000, 2026-12-31). The minutes, and the limits, are counted from 30 seconds on.
            await new Promise((r) => setTimeout(r, 30000));
            /** @type {{fps: number, mb: number}[]} */ const rows = [];
            const t0 = Date.now();
            while (Date.now() - t0 < minutes * 60000) {
                await new Promise((r) => setTimeout(r, Math.min(30000, minutes * 60000 / 4)));
                const r = await h.eval(async (s, box) => { const m = /(\d+) pictures/.exec(/** @type {any} */ (document.querySelector(s)).textContent); return { fps: m ? Number(m[1]) : 0, mb: await /** @type {any} */ (window).lolHarness.memory(), by: /** @type {any} */ (document.querySelector(box)).dataset.watching }; }, at(id, '.graph-converse-state'), at(id, '[data-watching]'));
                rows.push(r);
                console.log(`k56 ${job}, ${Math.round((Date.now() - t0) / 1000)} s: ${r.fps} pictures a second on the ${r.by}, the client's processes hold ${r.mb} MB`);
            }
            const all = await held();
            const worst = (/** @type {number[][]} */ l) => Math.max(0, ...l.map((x) => x[0]));
            const over = (/** @type {number[][]} */ l) => Math.round(l.reduce((sum, x) => sum + x[1], 0) / Math.max(1, l.length) * 60000 / every);
            // The first stretch is the sketch's own start.
            const cost = `the ▶ Live sketch's thread was held at most ${worst(all.slice(1, before))} ms before ● Start, ${worst(all.slice(before, ready))} ms while it got ready, ${worst(all.slice(ready))} ms while it watched; holds over 20 ms: ${over(all.slice(1, before))} a minute before, ${over(all.slice(ready))} while it watched`;
            h.note(`${job}: ${cost}`);
            console.log(`k56 ${job}: ${cost}`);
            h.eq(await h.eval(() => window.LolComputer.app.host.session.sandboxNow().liveNow()?.state() || 'gone'), 'running', 'the sketch beside it went on to the end');
            await h.input.click(at(id, '.graph-converse-end'));
            const first = rows[0], last = rows[rows.length - 1];
            h.assert(last.fps >= first.fps * 0.8, `the speed holds: ${first.fps} then ${last.fps}`);
            const climb = climbOf(rows.map((r) => r.mb));
            h.note(`${job}: the memory's low point moved by ${climb} MB from the first half to the second`);
            h.assert(climb < CLIMB_MAX, `the memory holds: its low point climbed by ${climb} MB`);
        } finally { srv.close(); }
    },
};

export default [
    long,
    scenario('hands', ['drawn-hand.jpg'], (h, values) => {
        const got = values.filter((v) => v.count === 1).map((v) => v.found[0]);
        h.assert(got.length >= 4 && got.length > values.length * 0.8, `a hand in ${got.length} of ${values.length} values`);
        console.log(`k56 hands: ${got.map((f) => f.side).join(' ')}`);
        const { points: p, side } = got[0];
        h.eq(Object.keys(p).length, 21);
        h.assert(p.middle_finger_tip.y < p.index_finger_mcp.y && p.index_finger_mcp.y < p.wrist.y, 'the fingers are above the wrist');
        // In the drawing the thumb is at the picture's left; as in a mirror, at the right.
        h.assert(p.thumb_tip.x > p.pinky_tip.x, 'mirrored');
        // Which hand it is, the model guesses, and it changes its mind on a drawing (right first, then left): only that it says one.
        h.assert(side === 'left' || side === 'right', `a side: ${side}`);
        h.assert(got.filter((f, i) => !i || f.points.wrist.x !== got[i - 1].points.wrist.x).length >= 4, 'and it is followed as it moves');
    }),
    scenario('body', ['drawn-body.jpg'], (h, values) => {
        const got = values.filter((v) => v.count === 1).map((v) => v.found[0].points);
        h.assert(got.length >= 4 && got.length > values.length * 0.8, `a body in ${got.length} of ${values.length} values`);
        const p = got[0];
        // The drawing raises its left arm.
        h.assert(p.left_wrist.y < p.nose.y && p.right_wrist.y > p.right_shoulder.y, `the left arm is the raised one: ${JSON.stringify([p.left_wrist, p.right_wrist])}`);
        h.assert(p.left_shoulder.x < p.right_shoulder.x, 'mirrored');
        h.assert(p.left_ankle.y > p.left_knee.y && p.left_knee.y > p.left_hip.y, 'and it stands');
    }),
    scenario('face', ['drawn-face.jpg'], (h, values) => {
        const got = values.filter((v) => v.count === 1).map((v) => v.found[0]);
        h.assert(got.length >= 4 && got.length > values.length * 0.8, `a face in ${got.length} of ${values.length} values`);
        const p = got[0].points;
        h.eq(Object.keys(got[0]).sort(), ['h', 'points', 'w', 'what', 'x', 'y'], 'a place and nine points: nothing about what the face looks like or feels');
        h.eq(Object.keys(p).length, 9);
        h.assert(p.left_eye.x < p.nose_tip.x && p.nose_tip.x < p.right_eye.x && p.chin.y > p.mouth_bottom.y, 'the points are where a face has them, mirrored');
    }),
    // A blue cup that stays, and a red one taken away, then put back somewhere else and turned.
    scenario('objects', ['drawn-cups-1.jpg', 'drawn-cups-2.jpg', 'drawn-cups-3.jpg'], (h, values) => {
        // As in a mirror: the blue cup is on the right in the drawing's left, so x is above 0.7 for it.
        const cups = values.map((v) => v.found.filter((/** @type {any} */ f) => f.what === 'cup'));
        const blue = (/** @type {any} */ f) => f.x > 0.7;
        const red = cups.map((l) => l.filter((/** @type {any} */ f) => !blue(f))[0]);
        h.eq([...new Set(cups.flat().filter(blue).map((/** @type {any} */ f) => f.number).filter(Boolean))].length, 1, 'the blue cup has one number from the first to the last');
        const before = red.find((f) => f && f.number);
        const gone = red.findIndex((f, i) => !f && red.slice(0, i).some((g) => g === before));
        const after = red.slice(gone).filter((f) => f && f.number);
        h.assert(before && gone > 0 && after.length >= 1, `the red cup was seen, left, and came back: ${JSON.stringify(red.map((f) => f && [f.x, f.number]))}`);
        h.assert(Math.abs(after[0].x - before.x) > 0.03 || Math.abs(after[0].y - before.y) > 0.03, 'somewhere else');
        h.assert(after.every((f) => f.number === before.number), `with the number it had: ${before.number} then ${after.map((f) => f.number).join(' ')}`);
        h.assert(!JSON.stringify(values).includes('colours'), 'and its colours stay in the box');
    }),
];
