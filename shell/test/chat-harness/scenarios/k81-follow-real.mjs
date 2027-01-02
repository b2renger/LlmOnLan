// @ts-check
// Printed tags and a picture of one's own, with the REAL OpenCV in the closed page (docs/plans/TEACH_A_MODEL_PLAN.md). It is 11 MB and the
// films are 200 MB each: neither is in the repository. Without them each scenario says so and checks nothing.
//   LOL_SENSES_DIR=<a folder with opencv-4.14.0.js, or `release`: from our published release, as a client gets it>  LOL_TEACH_FILMS=<the films of docs/spike/runs/teach/film.mjs, seed 2>  LOL_TEACH_ART=<those of art.mjs>
// What is checked here: nothing is asked of the network, what the closed page finds is where the film's truth says, and how long a look takes.
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const FARM_ERRORS = [/Failed to load resource/, /net::ERR_/];
const DIR = process.env.LOL_SENSES_DIR || '', FILMS = process.env.LOL_TEACH_FILMS || '', ART = process.env.LOL_TEACH_ART || '';
const NAME = 'opencv-4.14.0.js', RELEASE = DIR === 'release', { SENSES } = createRequire(import.meta.url)(path.join(path.dirname(fileURLToPath(import.meta.url)), '..', '..', '..', 'build', 'main', 'senses.js'));
/** Why nothing can be checked; '' when it can. */
const lacks = RELEASE && !SENSES[NAME] ? `${NAME} is not in our release yet` : !FILMS || !DIR || (!RELEASE && !fs.existsSync(path.join(DIR, NAME))) ? 'Give LOL_SENSES_DIR and LOL_TEACH_FILMS' : '';
const W = 1280, H = 720, SIZE = W * H * 1.5 + 6;

/** One film through the closed page. `given`: the poster to look for, without it the tags. @param {any} h @param {string} name @param {string} [given] */
async function look(h, name, given) {
    const film = JSON.parse(fs.readFileSync(path.join(FILMS, `${name}.json`), 'utf8'));
    const srv = http.createServer((q, r) => {
        const [what, i] = decodeURIComponent(String(q.url)).slice(1).split('/');
        r.writeHead(200, { 'Access-Control-Allow-Origin': '*' });
        if (what === 'opencv') { fs.createReadStream(path.join(DIR, NAME)).pipe(r); return; }
        if (what === 'art') { fs.createReadStream(path.join(ART, `${i}.png`)).pipe(r); return; }
        const file = path.join(FILMS, `${name}.y4m`), from = fs.statSync(file).size - SIZE * (film.frames.length - Number(i)) + 6;
        fs.createReadStream(file, { start: from, end: from + W * H - 1 }).pipe(r);
    });
    await new Promise((ok) => srv.listen(0, '127.0.0.1', () => ok(null)));
    if (RELEASE) fs.writeFileSync(path.join(h.tmpDir, 'senses.json'), '{}');
    try {
        const url = `http://127.0.0.1:${/** @type {any} */ (srv.address()).port}`;
        return { film, ...await h.eval(async (/** @type {string} */ base, /** @type {number} */ n, /** @type {number[]} */ at, /** @type {string} */ pic, /** @type {string} */ published) => {
            const { openEye } = await import('../../renderer/chat/graph/eye.mjs');
            const bytes = async (/** @type {string} */ u) => new Uint8Array(await (await fetch(`${base}/${u}`)).arrayBuffer());
            const eye = openEye(), t0 = performance.now();
            const picture = pic ? await createImageBitmap(new Blob([await bytes(`art/${pic}`)])) : undefined;
            const cv = published ? (await /** @type {any} */ (window).lol.senses.read(published)).bytes : await bytes('opencv');
            const opened = await eye.load(pic ? 'picture' : 'tags', [cv], picture), ready = performance.now() - t0;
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
        }, url, film.frames.length, film.frames.map((/** @type {any} */ f) => f.at), given || '', RELEASE ? NAME : '') };
    } finally { srv.close(); }
}
const middle = (/** @type {number[]} */ l, p = 0.5) => [...l].sort((a, b) => a - b)[Math.min(l.length - 1, Math.floor(l.length * p))];
/** How far each found corner is from its true place, in points of a picture 640 wide: the worst of the four. @param {any} f @param {any} q */
const off = (f, q) => Math.max(...f.corners.map((/** @type {number[]} */ p, /** @type {number} */ k) => Math.hypot(p[0] * 640 - (q.corners[k][0] + 0.5) / 2, p[1] * 360 - (q.corners[k][1] + 0.5) / 2)));

const PIN = { bytes: 11059007, sha256: '840050731ee0e3d8783f85226dae3e66a42ad8698d270b87072b6acdf69c2aca' };
/** The client told to get OpenCV from a folder of this computer, or left to its own list, through the real senses.ts. @param {any} h */
async function serveHere(h) {
    fs.rmSync(path.join(h.tmpDir, 'senses'), { recursive: true, force: true });
    if (RELEASE) { fs.writeFileSync(path.join(h.tmpDir, 'senses.json'), '{}'); return { once() {}, close() {} }; }
    /** @type {string[]} */ const asked = [];
    const srv = http.createServer((q, r) => { asked.push(String(q.url)); r.writeHead(200); fs.createReadStream(path.join(DIR, NAME)).pipe(r); });
    await new Promise((ok) => srv.listen(0, '127.0.0.1', () => ok(null)));
    fs.writeFileSync(path.join(h.tmpDir, 'senses.json'), JSON.stringify({ base: `http://127.0.0.1:${/** @type {any} */ (srv.address()).port}/`, files: { [NAME]: PIN } }));
    return { once: () => h.eq(asked, [`/${NAME}`], 'one file, asked for once'), close: () => srv.close() };
}
/** The camera: a drawing on a canvas 1280 wide: printed tags that stay, each [number, x, y, degrees] and 125 points wide, or a picture of
 * art.mjs that sways. @param {any} h @param {{tags?: number[][], picture?: string}} o */
const camera = (h, o) => h.eval(async (tags, url) => {
    const w = /** @type {any} */ (window), c = document.createElement('canvas');
    c.width = 1280; c.height = 720;
    const { tagCells } = await import('../../renderer/chat/graph/tag-sheet.mjs'), g = /** @type {any} */ (c.getContext('2d')), p = new Image(), t0 = performance.now();
    if (url) { p.src = url; await p.decode(); }
    const draw = () => {
        g.setTransform(1, 0, 0, 1, 0, 0); g.fillStyle = '#90a3ab'; g.fillRect(0, 0, 1280, 720);
        for (const [n, x, y, turn] of tags) {
            g.setTransform(1, 0, 0, 1, x, y); g.rotate(turn * Math.PI / 180);
            g.fillStyle = '#fff'; g.fillRect(-85, -85, 170, 170); g.fillStyle = '#000';
            tagCells(n).forEach((row, j) => row.forEach((on, i) => { if (on) g.fillRect(-62.5 + i * 15.625, -62.5 + j * 15.625, 16, 16); }));
        }
        if (url) { const s = (performance.now() - t0) / 1000, k = 420 / p.height; g.translate(640 + 120 * Math.sin(s), 360); g.rotate(0.3 * Math.sin(s * 0.7)); g.drawImage(p, -p.width * k / 2, -210, p.width * k, 420); }
    };
    clearInterval(w.__film);
    w.__cams = []; w.__asked = 0;
    w.__film = setInterval(draw, 50);
    navigator.mediaDevices.getUserMedia = async () => { w.__asked++; const s = c.captureStream(); w.__cams.push(s); return s; };
    return true;
}, o.tags || [], o.picture ? `data:image/png;base64,${fs.readFileSync(path.join(ART, `${o.picture}.png`)).toString('base64')}` : '');
const at = (/** @type {string} */ id, /** @type {string} */ sel) => `#lolcomputer .graph-part[data-id="${id}"] ${sel}`;
const text = (/** @type {any} */ h, /** @type {string} */ id, /** @type {string} */ sel) => h.eval((s) => { const e = /** @type {any} */ (document.querySelector(s)); return e && !e.hidden ? e.textContent : ''; }, at(id, sel));
const valueOf = async (/** @type {any} */ h, /** @type {string} */ id) => { const p = (await h.computer.doc()).parts.find((/** @type {any} */ x) => x.id === id); return p && p.value ? p.value.data : null; };
/** The first value that is right, within ten seconds. @param {any} h @param {string} id @param {(v: any) => any} ok @param {string} why */
async function soon(h, id, ok, why) {
    let v = null;
    for (const until = Date.now() + 10000; Date.now() < until; await new Promise((r) => setTimeout(r, 100))) { v = await valueOf(h, id); if (v && ok(v)) return v; }
    h.assert(false, `${why}: ${JSON.stringify(v).slice(0, 600)}`);
}
const start = async (/** @type {any} */ h, /** @type {string} */ id) => {
    await h.input.click(at(id, '.graph-converse-start'));
    await h.waitFor((s, n) => { const c = document.querySelector(s); return (c && !c.hidden) || document.querySelector(n).textContent ? true : null; }, { timeout: 60000, args: [at(id, '.graph-watch-picture'), at(id, '.graph-converse-note')] });
};
async function stop(/** @type {any} */ h, /** @type {string} */ id) {
    await h.input.click(at(id, '.graph-converse-end'));
    await new Promise((r) => setTimeout(r, 300));
    h.eq(await h.eval(() => /** @type {any} */ (window).__cams.flatMap((/** @type {any} */ c) => c.getTracks().map((/** @type {any} */ t) => t.readyState)).join()), 'ended', 'the camera is off');
}
/** A file dropped on the box, as from a folder. */
const dropOn = (/** @type {any} */ h, /** @type {string} */ id, /** @type {string} */ name, type = 'image/png') => h.eval((s, b64, file, kind) => {
    const f = new File([Uint8Array.from(atob(b64), (x) => x.charCodeAt(0))], file, { type: kind }), dt = new DataTransfer(); dt.items.add(f);
    for (const t of ['dragenter', 'dragover', 'drop']) /** @type {any} */ (document.querySelector(s)).dispatchEvent(new DragEvent(t, { bubbles: true, cancelable: true, dataTransfer: dt }));
    return true;
}, at(id, '.graph-watch-given'), fs.readFileSync(path.join(ART, `${name}.png`)).toString('base64'), `${name}.png`, type);

/** A page of its own, with its graph open: a box placed before that is placed nowhere. */
async function opened(/** @type {any} */ h) {
    await h.fresh();
    await h.view('computer');
    await h.waitFor(() => (window.LolComputer && window.LolComputer.debug.computer.docId() ? true : null), { timeout: 20000 });
}
const scenario = (/** @type {string} */ name, /** @type {(h: any) => Promise<void>} */ run) => ({
    name, needsMock: true, timeoutMs: 600000, allowConsoleErrors: FARM_ERRORS,
    async run(/** @type {any} */ h) {
        if (lacks) { console.log(`${name}: NOT CHECKED. ${lacks}.`); return; }
        await opened(h);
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
    // ---- the box itself: a drawn camera, the real file, every button by a real click
    scenario('k81-tags-on-the-box', async (h) => {
        const srv = await serveHere(h);
        try {
            await opened(h);
            // Tag 7, 125 points wide, turned by 30 degrees: 40 cm away for somebody who believes that the camera sees 65 degrees.
            await camera(h, { tags: [[7, 640, 360, 30]] });
            const id = await h.computer.place('watch', 40, 40);
            await h.computer.set(id, { job: 'tags', mirror: false });
            await h.waitFor((s) => /11 MB/.test(document.querySelector(s).textContent) || null, { timeout: 10000, args: [at(id, '.graph-converse-noface')] });
            h.eq(await h.eval((s) => [...document.querySelector(s).options].filter((o) => !o.hidden).map((o) => o.value).join(), at(id, 'select')), 'hands,body,face,objects,tags,picture', 'both jobs are offered by a version that can get their file');
            await start(h, id);
            const v = await soon(h, id, (x) => x.found[0] && x.found[0].cm, 'a tag');
            const f = v.found[0];
            h.eq([v.job, v.count, f.what, f.number], ['tags', 1, 'tag', 7], 'it is tag 7');
            h.assert(Math.abs(f.turn - 30) < 1 && Math.abs(f.nod) < 5 && Math.abs(f.swing) < 5, `turned by 30 degrees: ${f.turn} ${f.nod} ${f.swing}`);
            h.assert(Math.abs(f.cm.away - 40) < 1 && Math.abs(f.cm.x) < 0.5, `40 cm away: ${JSON.stringify(f.cm)}`);
            h.assert(/about right/.test(await text(h, id, '.graph-converse-noface')), 'the box says that the distance is about right');
            await h.screenshot('k81-tags');
            // The same tag, said to be at 50 cm: the camera's angle is another one, and every distance follows.
            await h.input.click(at(id, '.graph-watch-measure'));
            await soon(h, id, (x) => x.found[0] && Math.abs(x.found[0].cm.away - 50) < 1, 'measured at 50 cm');
            h.assert(/measured for this camera/.test(await text(h, id, '.graph-converse-noface')), 'and the box says so');
            h.assert(Number(await text(h, id, '.graph-converse-state').then((s) => /(\d+) pictures/.exec(s)?.[1])) >= 5, 'it keeps looking');
            await stop(h, id);
            // Two tags are no measure.
            await camera(h, { tags: [[1, 400, 360, 0], [2, 880, 360, 0]] });
            await start(h, id);
            await soon(h, id, (x) => x.count === 2, 'two tags');
            await h.input.click(at(id, '.graph-watch-measure'));
            await h.waitFor((s) => /Not measured/.test(document.querySelector(s).textContent) || null, { timeout: 5000, args: [at(id, '.graph-converse-note')] });
            await stop(h, id);
            srv.once();
        } finally { srv.close(); await h.eval(() => { localStorage.removeItem('lol:computer:camera-view'); clearInterval(/** @type {any} */ (window).__film); return true; }); }
    }),
    scenario('k81-a-picture-on-the-box', async (h) => {
        if (!ART) { console.log('k81-a-picture-on-the-box: NOT CHECKED. Give LOL_TEACH_ART.'); return; }
        const srv = await serveHere(h);
        try {
            await opened(h);
            await camera(h, { picture: 'busy' });
            const id = await h.computer.place('watch', 40, 40);
            await h.computer.set(id, { job: 'picture', mirror: false });
            await h.waitFor((s) => (document.querySelector(s).disabled ? true : null), { timeout: 10000, args: [at(id, '.graph-converse-start')] });
            h.eq(await text(h, id, '.graph-watch-verdict'), 'Drop the picture to follow here, or click to choose one.', 'no picture, no Start');
            // A nearly empty one first: what it takes to judge it is not on this computer yet, so Start says it, and no camera is opened.
            await dropOn(h, id, 'empty');
            await h.waitFor((s) => (document.querySelector(s).disabled ? null : true), { timeout: 10000, args: [at(id, '.graph-converse-start')] });
            h.assert(/before the camera opens/.test(await text(h, id, '.graph-watch-verdict')), 'not judged yet, and says when');
            await start(h, id);
            h.assert(/too empty, or repeats itself/.test(await text(h, id, '.graph-converse-note')), `refused: ${await text(h, id, '.graph-converse-note')}`);
            h.eq(await h.eval(() => /** @type {any} */ (window).__asked), 0, 'no camera was asked for');
            await h.screenshot('k81-too-empty');
            // Then the file is here: one is judged as it is dropped, and still no camera. A drawn hand is found in front of nothing, and
            // never in front of shelves: it was called good (2027-01-02).
            await dropOn(h, id, 'hand');
            h.assert(/^Weak/.test(await h.waitFor((s) => /^(Good|Weak)/.exec(document.querySelector(s).textContent)?.[0] || null, { timeout: 30000, args: [at(id, '.graph-watch-verdict')] })), `a drawn hand is weak: ${await text(h, id, '.graph-watch-verdict')}`);
            await h.screenshot('k81-weak');
            // A good one, with its details.
            await dropOn(h, id, 'busy');
            await h.waitFor((s) => /^Good/.test(document.querySelector(s).textContent) || null, { timeout: 30000, args: [at(id, '.graph-watch-verdict')] });
            h.eq(await h.eval(() => /** @type {any} */ (window).__asked), 0, 'judged without a camera');
            await new Promise((r) => setTimeout(r, 500));
            await h.screenshot('k81-good');
            // What the graph keeps of it: a small copy, and not its name.
            const held = async () => (await h.computer.doc()).parts.find((/** @type {any} */ p) => p.id === id).settings, kept = await held();
            const size = await h.eval(async (u) => { const i = new Image(); i.src = u; await i.decode(); return [i.naturalWidth, i.naturalHeight]; }, kept.dataUrl);
            h.assert(Math.max(...size) === 640 && kept.dataUrl.length < 200000 && !('name' in kept), `a small copy: ${size.join(' x ')}, ${kept.dataUrl.length} characters, ${Object.keys(kept)}`);
            // LOL_TEACH_KEPT=<an empty folder>: the pictures as the box keeps them, in place of art.mjs's own, to score the films with them (score.mjs).
            if (process.env.LOL_TEACH_KEPT) {
                /** @type {Record<string, number[]>} */ const sizes = {};
                const names = Object.keys(JSON.parse(fs.readFileSync(path.join(ART, 'art.json'), 'utf8'))).filter((n) => n !== 'busy');
                for (const name of [...names, 'busy']) {
                    const was = (await held()).dataUrl;
                    await dropOn(h, id, name);
                    while ((await held()).dataUrl === was) await new Promise((r) => setTimeout(r, 100));
                    const out = await h.eval(async (u) => {
                        const i = new Image(); i.src = u; await i.decode();
                        const c = new OffscreenCanvas(i.naturalWidth, i.naturalHeight), g = /** @type {any} */ (c.getContext('2d')); g.drawImage(i, 0, 0);
                        const d = g.getImageData(0, 0, c.width, c.height).data; let s = ''; for (let k = 0; k < d.length; k += 8192) s += String.fromCharCode(...d.subarray(k, k + 8192));
                        return { w: c.width, h: c.height, kb: Math.round(u.length / 1024), rgba: btoa(s) };
                    }, (await held()).dataUrl);
                    console.log(`kept: ${name}, ${out.w} x ${out.h}, ${out.kb} KB`);
                    sizes[name] = [out.w, out.h]; fs.writeFileSync(path.join(process.env.LOL_TEACH_KEPT, `${name}.rgba`), Buffer.from(out.rgba, 'base64'));
                }
                fs.writeFileSync(path.join(process.env.LOL_TEACH_KEPT, 'art.json'), JSON.stringify(sizes));
                await h.waitFor((s) => /^Good/.test(document.querySelector(s).textContent) || null, { timeout: 30000, args: [at(id, '.graph-watch-verdict')] });
            }
            // A file it cannot take: one sentence, and what it holds is still there.
            await dropOn(h, id, 'empty', 'application/pdf');
            await h.waitFor((s) => /not a picture \(application\/pdf\)/.test(document.querySelector(s).textContent) || null, { timeout: 5000, args: [at(id, '.graph-converse-note')] });
            h.assert(/^Good/.test(await text(h, id, '.graph-watch-verdict')), 'and the picture is still good');
            await h.screenshot('k81-not-a-picture');
            await start(h, id);
            const v = await soon(h, id, (x) => x.found[0], 'the poster');
            h.eq([v.job, v.count, v.found[0].what, Object.keys(v.found[0].points).join()], ['picture', 1, 'picture', 'top_left,top_right,bottom_right,bottom_left'], 'its four corners');
            await h.screenshot('k81-followed');
            // Another poster of the same series in its place.
            await camera(h, { picture: 'twin' });
            await h.input.click(at(id, '.graph-converse-end'));
            await new Promise((r) => setTimeout(r, 300));
            await start(h, id);
            await new Promise((r) => setTimeout(r, 4000));
            h.eq((await valueOf(h, id)).count, 0, 'another poster is not taken for it');
            await stop(h, id);
            srv.once();
        } finally { srv.close(); await h.eval(() => { clearInterval(/** @type {any} */ (window).__film); return true; }); }
    }),
];
