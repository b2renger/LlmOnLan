// @ts-check
// A film shared on the network, opened as another computer opens it: at http://<an address>, which no browser takes for a secure page, so with no VideoDecoder and no ImageDecoder
// (review of v0.2.39, 2027-01-01). Its clips are drawn all the same, by a <video>, at the moment that is asked, and a drawing of AniCraft moves as here, put together by hand; what is in refs/ is not given, and the panel says it by Share.
// In the real page with the real runner over the mock dsh. The address is one of the documentation (192.0.2.10), led to this computer by the browser: nothing listens on the network.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const TEST = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', '..');

const ERRORS = [/Failed to load resource/, /net::ERR_/, /^Shot “/, /^Plan « /];
const st = (/** @type {any} */ h) => h.eval(() => window.LolChat.debug.film.state());
const until = (/** @type {any} */ h, /** @type {(s: any) => any} */ ok, timeout = 40000) => h.waitFor((/** @type {string} */ src) => { const d = window.LolChat.debug.film; const s = d && d.state(); return s && (0, eval)(src)(s) ? s : null; }, { timeout, args: [String(ok)] })
    .catch(async (/** @type {Error} */ e) => { const s = await st(h); throw new Error(`${e.message}\nwanted ${ok}\nis ${JSON.stringify({ says: s.says, busy: s.busy, checked: s.checked, states: s.states, faults: s.faults })}`); });
const say = (/** @type {any} */ h, /** @type {string} */ text) => h.eval((/** @type {string} */ x) => { const a = window.LolChat.app; void a.controller.send({ threadId: a.state.threadId, text: x }); return true; }, text);
/** The other computer: its page, then a line in it. */
const other = (/** @type {any} */ h, /** @type {string} */ op, /** @type {string} */ arg = '') => h.eval((/** @type {string} */ o, /** @type {string} */ a) => /** @type {any} */ (window).lolHarness.otherComputer(o, a), op, arg);
/** A clip whose picture says which one it is: each is a grey a little lighter than the one before. */
const MAKE = `(async () => { const M = await import('/lol-mediabunny.mjs'); const c = document.createElement('canvas'); c.width = 320; c.height = 180; const g = c.getContext('2d'); const out = new M.Output({ format: new M.Mp4OutputFormat({ fastStart: 'in-memory' }), target: new M.BufferTarget() }); const src = new M.CanvasSource(c, { codec: 'avc', quality: M.QUALITY_HIGH });
    out.addVideoTrack(src, { frameRate: 30 }); await out.start(); for (let i = 0; i < 45; i += 1) { g.fillStyle = 'rgb(' + [20 + i * 5, 20 + i * 5, 20 + i * 5] + ')'; g.fillRect(0, 0, 320, 180); await src.add(i / 30, 1 / 30); } await out.finalize(); return btoa(String.fromCharCode(...new Uint8Array(out.target.buffer))); })()`;
/** Which pictures of it are given for some moments, then for thirty that follow, and the time of each. */
const AT = [0, 0.5, 0.21, 0.92, 0.92, 1.4, 9];
const LOOK = `(async () => { const { clip } = await import('/lol-motion.mjs'); const c = await clip('shots/02-b/grey.mp4'); const k = document.createElement('canvas'); k.width = k.height = 4; const g = k.getContext('2d', { willReadFrequently: true });
    const at = async (t) => { g.drawImage(await c.at(t), 0, 0, 4, 4); return Math.round((g.getImageData(1, 1, 1, 1).data[0] - 20) / 5); }; const seen = []; for (const t of ${JSON.stringify(AT)}) seen.push(await at(t)); const from = performance.now(); const row = []; for (let i = 0; i < 30; i += 1) row.push(await at(i / 30));
    return { safe: isSecureContext, decoder: typeof VideoDecoder + ' ' + typeof ImageDecoder, size: [c.width, c.height, Math.round(c.seconds * 10)], seen, row, ms: Math.round((performance.now() - from) / 30) }; })()`;
/** The film's own page in each shot once the passage to it is over, small, once it has looked at itself: a new time beside the bar says that the picture is there. */
const PAGE = `(async () => { const until = async (ok) => { for (let i = 0; i < 600; i += 1) { const x = ok(); if (x) return x; await new Promise((r) => setTimeout(r, 100)); } throw new Error('waited a minute: ' + ok); };
    const root = await until(() => [...document.body.children].map((e) => e.shadowRoot).find((r) => r && r.querySelector('.stage'))); const $ = (s) => root.querySelector(s); await until(() => !/^(Vérification|Checking)/.test($('.state').textContent)); const k = document.createElement('canvas'); k.width = 32; k.height = 18; const g = k.getContext('2d', { willReadFrequently: true }); const seen = [];
    for (const t of [1.6, 3.6, 5.6, 7.6, 9.6]) { const was = $('output').textContent; $('input').value = String(t); $('input').dispatchEvent(new Event('input')); await until(() => $('output').textContent !== was); g.drawImage($('.stage'), 0, 0, 32, 18); seen.push([...g.getImageData(0, 0, 32, 18).data]); }
    return { seen, seconds: $('input').max, says: [$('.state').textContent, $('.said').textContent, $('ul').textContent].join(' | '), three: (await fetch('vendor/three/three.module.js')).status }; })()`;

export default [
    {
        name: 'k67-a-shared-film-plays-its-clips-on-another-computer',
        needsMock: true,
        timeoutMs: 180000,
        allowConsoleErrors: ERRORS,
        async run(/** @type {any} */ h) {
            await h.fresh(); await h.view('motion');
            await h.waitFor(() => (document.querySelector('#lolchat .film-home:not([hidden]) .film-about') && window.LolChat.app.farm.get().present ? true : null));
            await h.eval(() => { const e = /** @type {any} */ (document.querySelector('.film-about')); e.value = 'write film.json: {"title":"Au loin","lang":"fr","shots":[]}'; e.dispatchEvent(new Event('input', { bubbles: true })); /** @type {any} */ (document.querySelector('.film-make')).click(); return true; });
            const id = (await until(h, (s) => s.projectId && !s.busy && s.film)).projectId; const dir = path.join(h.tmpDir, 'projects', id); const hand = path.join(TEST, 'fixtures', 'hand');
            fs.mkdirSync(path.join(dir, 'refs'), { recursive: true }); for (const s of ['02-b', '04-d']) fs.mkdirSync(path.join(dir, 'shots', s), { recursive: true });
            fs.copyFileSync(path.join(hand, 'effect.mp4'), path.join(dir, 'shots', '02-b', 'clip-1.mp4')); fs.copyFileSync(path.join(hand, 'over.webp'), path.join(dir, 'shots', '04-d', 'over.webp')); fs.copyFileSync(path.join(TEST, 'docs-pictures', 'files', 'plage.png'), path.join(dir, 'refs', 'plage.png'));
            const film = { title: 'Au loin', lang: 'fr', width: 640, height: 360, style: 'affiche', palette: 'rouge', sound: { file: 'refs/musique.mp3' }, shots: [{ id: '01-a', name: 'Un carré', seconds: 2, ask: 'Un carré.' }, { id: '02-b', name: 'Le clip', seconds: 2, ask: 'Un clip.', maker: 'comfyq', file: 'clip-1.mp4' }, { id: '03-c', name: 'La plage', seconds: 2, ask: 'Leur photo.' }, { id: '04-d', name: 'Le dessin', seconds: 2, ask: 'Un dessin.', over: true }, { id: '05-e', name: 'La boule', seconds: 2, ask: 'En 3D.' }] };
            const rate = 8000; const wav = Buffer.alloc(44 + rate * 2); wav.write('RIFF', 0); wav.writeUInt32LE(36 + rate * 2, 4); wav.write('WAVEfmt ', 8); wav.writeUInt32LE(16, 16); wav.writeUInt16LE(1, 20); wav.writeUInt16LE(1, 22); wav.writeUInt32LE(rate, 24); wav.writeUInt32LE(rate * 2, 28); wav.writeUInt16LE(2, 32); wav.writeUInt16LE(16, 34); wav.write('data', 36); wav.writeUInt32LE(rate * 2, 40); fs.writeFileSync(path.join(dir, 'refs', 'musique.mp3'), wav);
            const square = (/** @type {string} */ c) => `export default () => ({ draw(g, t) { g.fillStyle = '${c}'; g.fillRect(100 + t * 200, 100, 160, 160); } });`;
            await say(h, `write film.json: ${JSON.stringify(film)}\nalso write shots/01-a/shot.mjs: ${square('#12b04a')}\nalso write shots/03-c/shot.mjs: const photo = await picture('refs/plage.png'); export default (k) => ({ draw(g, t) { k.photo(g, photo); g.fillStyle = '#fff'; g.fillRect(t * 300, 20, 60, 60); } });\nalso write shots/04-d/shot.mjs: ${square('#1240b0')}\nalso write shots/05-e/shot.mjs: import { space } from '/lol-scene.mjs'; export default () => space((w) => { w.light('studio'); w.ground('ground'); const b = w.ball('ball', 1, { color: 'a' }); w.drop(b, 0.1, 1.5, 3); w.camera([b]); });`);
            const here = await until(h, (s) => !s.busy && s.checked && s.film && s.film.shots.length === 5); h.eq(here.states.map((/** @type {any} */ x) => x[1]), ['made', 'made', 'made', 'made', 'made'], JSON.stringify(here.faults));

            // By Share: what stays on this computer, with the names of the shots.
            // three.js is copied into a film by its Preview; the film's own page had it copied already: taken away here, as from a film that is received, it is there again before anybody can press Share.
            const three = path.join(dir, 'vendor', 'three', 'three.module.js'); h.assert(fs.existsSync(three), 'the film in LOL Motion'); fs.rmSync(path.join(dir, 'vendor'), { recursive: true });
            await h.eval(() => { window.LolChat.app.work.open('project'); return true; }); await h.waitFor(() => (document.querySelector('#lolchat .chat-proj-share') && window.LolChat.debug.project.state().serveUrl ? true : null), { timeout: 20000 }); await h.click('#lolchat .chat-proj-share');
            const note = await h.waitFor(() => { const n = document.querySelector('#lolchat .chat-proj-share-note'); return n && /La plage/.test(n.textContent || '') ? n.textContent : null; }, { timeout: 20000 });
            h.assert(/does not see it, or hear it, in “La plage”\./.test(note) && /plays the film without it\./.test(note) && !/Le dessin/.test(note), note); await h.screenshot('k67-share');
            const { serveUrl: url, lan } = await h.eval(() => window.LolChat.debug.project.state()); h.assert(/^http:\/\/192\.0\.2\.10:\d+\/$/.test(lan[0]), lan[0]);

            for (let i = 0; i < 200 && !fs.existsSync(three); i += 1) await new Promise((ok) => setTimeout(ok, 100)); h.assert(fs.existsSync(three), 'three.js, by the Preview of the panel alone');

            // The same film, here and there.
            await other(h, 'open', url); fs.writeFileSync(path.join(dir, 'shots', '02-b', 'grey.mp4'), Buffer.from(await other(h, 'eval', MAKE), 'base64')); const near = await other(h, 'eval', LOOK); const nearPage = await other(h, 'eval', PAGE);
            await other(h, 'open', lan[0]); const far = await other(h, 'eval', LOOK); const farPage = await other(h, 'eval', PAGE);
            // A film that has a table asks its own server and nobody else (studio.ts ▸ OWN_ONLY): its clips play there as well.
            const tables = path.join(h.tmpDir, 'lol-studio', 'tables', id); fs.mkdirSync(tables, { recursive: true }); fs.writeFileSync(path.join(tables, 'table-1.json'), '{"columns":[],"rows":[]}');
            await other(h, 'open', lan[0]); const shut = await other(h, 'eval', "fetch('film.json').then((r) => r.headers.get('content-security-policy'))"); h.assert(/default-src 'self'/.test(shut || ''), `${shut}`); h.eq((await other(h, 'eval', LOOK)).seen, far.seen, 'with a table'); await other(h, 'close');
            h.note(`the clip's pictures at ${AT.join(', ')}: here ${near.seen} (${near.ms} ms each), there ${far.seen} (${far.ms} ms each); thirty in a row: here ${near.row}; there ${far.row}`); h.note(`the page there: ${farPage.says}`); h.note(`the page here: ${nearPage.says}`);
            h.eq([near.safe, near.decoder, far.safe, far.decoder], [true, 'function function', false, 'undefined undefined'], 'a page of another computer'); h.eq(far.size, near.size);
            const want = AT.map((t) => Math.min(44, Math.floor(t * 30 + 1e-6))); h.eq(near.seen, want, 'by the decoder, the picture of each moment'); const off = [...want.map((w, i) => Math.abs(w - far.seen[i])), ...far.row.map((/** @type {number} */ x, /** @type {number} */ i) => Math.abs(x - i))]; h.assert(Math.max(...off) <= 1, `by the <video>, that picture or the one beside it: ${off}`);
            const apart = nearPage.seen.map((/** @type {number[]} */ p, /** @type {number} */ i) => p.reduce((n, v, j) => n + Math.abs(v - farPage.seen[i][j]), 0) / p.length).map((/** @type {number} */ x) => Math.round(x * 10) / 10); const red = farPage.seen[3].slice((9 * 32 + 16) * 4, (9 * 32 + 16) * 4 + 3);
            h.note(`its five shots there, away from here: ${apart} of 255; the middle of the drawing: ${red}`); h.eq([farPage.seconds, farPage.three], ['10', 200], 'the film plays, without the music that stayed here');
            h.assert(apart[0] < 4 && apart[1] < 6 && apart[4] < 4, `the square, the clip and the 3D are as here: ${apart}`); h.assert(apart[2] > 8, 'the photo is not there, and the shot says it'); h.assert(red[0] > 180 && red[1] < 90 && red[2] < 90, `the drawing of AniCraft, over its shot: ${red}`); h.assert(apart[3] < 0.5, `and at the same moment of its movement: ${apart}`);
        },
    },
];
