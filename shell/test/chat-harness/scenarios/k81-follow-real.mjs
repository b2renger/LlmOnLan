// @ts-check
// Printed tags and a picture of one's own, with the REAL OpenCV in the closed page (docs/plans/TEACH_A_MODEL_PLAN.md). It is 11 MB and the
// films are 200 MB each: neither is in the repository. Without them each scenario says so and checks nothing.
//   LOL_SENSES_DIR=<a folder with opencv-4.14.0.js>  LOL_TEACH_FILMS=<the films of docs/spike/runs/teach/film.mjs, seed 2>  LOL_TEACH_ART=<those of art.mjs>
// What is checked here: nothing is asked of the network, what the closed page finds is where the film's truth says, and how long a look takes.
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';

const FARM_ERRORS = [/Failed to load resource/, /net::ERR_/];
const DIR = process.env.LOL_SENSES_DIR || '', FILMS = process.env.LOL_TEACH_FILMS || '', ART = process.env.LOL_TEACH_ART || '';
const here = DIR && FILMS && fs.existsSync(path.join(DIR, 'opencv-4.14.0.js'));
const W = 1280, H = 720, SIZE = W * H * 1.5 + 6;

/** One film through the closed page. `given`: the poster to look for, without it the tags. @param {any} h @param {string} name @param {string} [given] */
async function look(h, name, given) {
    const film = JSON.parse(fs.readFileSync(path.join(FILMS, `${name}.json`), 'utf8'));
    const srv = http.createServer((q, r) => {
        const [what, i] = decodeURIComponent(String(q.url)).slice(1).split('/');
        r.writeHead(200, { 'Access-Control-Allow-Origin': '*' });
        if (what === 'opencv') { fs.createReadStream(path.join(DIR, 'opencv-4.14.0.js')).pipe(r); return; }
        if (what === 'art') { fs.createReadStream(path.join(ART, `${i}.png`)).pipe(r); return; }
        const file = path.join(FILMS, `${name}.y4m`), from = fs.statSync(file).size - SIZE * (film.frames.length - Number(i)) + 6;
        fs.createReadStream(file, { start: from, end: from + W * H - 1 }).pipe(r);
    });
    await new Promise((ok) => srv.listen(0, '127.0.0.1', () => ok(null)));
    try {
        const url = `http://127.0.0.1:${/** @type {any} */ (srv.address()).port}`;
        return { film, ...await h.eval(async (/** @type {string} */ base, /** @type {number} */ n, /** @type {number[]} */ at, /** @type {string} */ pic) => {
            const { openEye } = await import('../../renderer/chat/graph/eye.mjs');
            const bytes = async (/** @type {string} */ u) => new Uint8Array(await (await fetch(`${base}/${u}`)).arrayBuffer());
            const eye = openEye(), t0 = performance.now();
            const picture = pic ? await createImageBitmap(new Blob([await bytes(`art/${pic}`)])) : undefined;
            const opened = await eye.load(pic ? 'picture' : 'tags', [await bytes('opencv')], picture), ready = performance.now() - t0;
            /** @type {any[]} */ const seen = []; /** @type {string[]} */ const asked = [...(opened.asked || [])];
            let error = opened.error || '';
            const wide = pic ? 640 : 1280;
            for (let i = 0; i < n && !error; i++) {
                const y = await bytes(`film/${i}`), px = new ImageData(1280, 720), d = new Uint32Array(px.data.buffer);
                for (let k = 0; k < y.length; k++) d[k] = 0xff000000 | (y[k] * 0x10101);
                const frame = await createImageBitmap(px, { resizeWidth: wide, resizeQuality: 'high' });
                const t1 = performance.now(), r = await eye.see(frame, 1 + Math.round(at[i]), 60);
                asked.push(...(r.asked || [])); error = r.error || '';
                seen.push({ found: r.seen || [], ms: r.ms, whole: performance.now() - t1 });
            }
            eye.close();
            return { opened: { on: opened.on, trial: opened.trial, dots: opened.dots && opened.dots.length }, ready, seen, asked, error };
        }, url, film.frames.length, film.frames.map((/** @type {any} */ f) => f.at), given || '') };
    } finally { srv.close(); }
}
const middle = (/** @type {number[]} */ l, p = 0.5) => [...l].sort((a, b) => a - b)[Math.min(l.length - 1, Math.floor(l.length * p))];
/** How far each found corner is from its true place, in points of a picture 640 wide: the worst of the four. @param {any} f @param {any} q */
const off = (f, q) => Math.max(...f.corners.map((/** @type {number[]} */ p, /** @type {number} */ k) => Math.hypot(p[0] * 640 - (q.corners[k][0] + 0.5) / 2, p[1] * 360 - (q.corners[k][1] + 0.5) / 2)));

const scenario = (/** @type {string} */ name, /** @type {(h: any) => Promise<void>} */ run) => ({
    name, needsMock: true, timeoutMs: 600000, allowConsoleErrors: FARM_ERRORS,
    async run(/** @type {any} */ h) {
        if (!here) { console.log(`${name}: NOT CHECKED. Give LOL_SENSES_DIR and LOL_TEACH_FILMS.`); return; }
        await h.fresh();
        await h.view('computer');
        await run(h);
    },
});

export default [
    scenario('k81-tags-in-the-closed-page', async (h) => {
        for (const film of ['tag-turned-2', 'tag-table-2', 'tag-fast-2', 'nothing-codes-2']) {
            const r = await look(h, film);
            h.eq(r.error, '', `${film}: no error`);
            h.eq(r.asked.length, 0, `${film}: nothing asked of the network (${r.asked.slice(0, 2)})`);
            const list = r.film.frames.flatMap((/** @type {any} */ f, /** @type {number} */ i) => f.truth.filter((/** @type {any} */ q) => q.kind === 'tag' && q.whole && q.cm < 100).map((/** @type {any} */ q) => ({ q, s: r.seen[i].found.find((/** @type {any} */ x) => x.id === q.id) })));
            const got = list.filter((/** @type {any} */ x) => x.s), more = r.seen.reduce((/** @type {number} */ n, /** @type {any} */ s, /** @type {number} */ i) => n + s.found.filter((/** @type {any} */ x) => !r.film.frames[i].truth.some((/** @type {any} */ q) => q.id === x.id)).length, 0);
            const ms = r.seen.map((/** @type {any} */ s) => s.ms), all = r.seen.map((/** @type {any} */ s) => s.whole);
            console.log(`k81 ${film}: read ${got.length} of ${list.length}, false ${more}, corners ${got.length ? middle(got.map((/** @type {any} */ x) => off(x.s, x.q))).toFixed(2) : '-'} points of 640; ready in ${Math.round(r.ready)} ms; a look ${middle(ms).toFixed(1)} ms, slow ones ${middle(ms, 0.95).toFixed(1)}, with the way there and back ${middle(all).toFixed(1)}`);
            h.eq(more, 0, `${film}: no tag that is not there`);
            if (list.length && film !== 'tag-fast-2') h.assert(got.length >= 0.95 * list.length, `${film}: ${got.length} of ${list.length} read`);
            if (got.length) h.assert(middle(got.map((/** @type {any} */ x) => off(x.s, x.q))) < 0.5, `${film}: the corners are in their place`);
        }
    }),
    scenario('k81-a-picture-in-the-closed-page', async (h) => {
        for (const [film, given] of [['busy-turned-2', 'busy'], ['busy-hand-2', 'busy'], ['letters-turned-2', 'letters'], ['other-turned-2', 'busy'], ['empty-turned-2', 'empty']]) {
            const r = await look(h, film, given);
            h.eq(r.error, '', `${film}: no error`);
            h.eq(r.asked.length, 0, `${film}: nothing asked of the network (${r.asked.slice(0, 2)})`);
            const list = r.film.frames.map((/** @type {any} */ f, /** @type {number} */ i) => ({ q: f.truth.find((/** @type {any} */ q) => q.id === given), s: r.seen[i].found[0] }));
            const asked = list.filter((/** @type {any} */ x) => x.q && x.q.tilt <= 50 && x.q.corners.every((/** @type {number[]} */ p) => p[0] > 0 && p[1] > 0 && p[0] < W && p[1] < H)), right = asked.filter((/** @type {any} */ x) => x.s && off(x.s, x.q) <= 5), more = list.filter((/** @type {any} */ x) => x.s && !x.q).length;
            const ms = r.seen.map((/** @type {any} */ s) => s.ms);
            console.log(`k81 ${film}, given ${given}: trial ${r.opened.trial}, right ${right.length} of ${asked.length}, false ${more}; ready in ${Math.round(r.ready)} ms; a look ${middle(ms).toFixed(1)} ms, slow ones ${middle(ms, 0.95).toFixed(1)}`);
            h.eq(more, 0, `${film}: another picture is not taken for it`);
            if (given === 'empty') h.assert(r.opened.trial < 0.3, 'a nearly empty picture fails its own trial');
            else { h.assert(r.opened.trial > 0.9, 'a full one passes it'); if (asked.length) h.assert(right.length >= 0.9 * asked.length, `${film}: ${right.length} of ${asked.length}`); }
        }
    }),
];
