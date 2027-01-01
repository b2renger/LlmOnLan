// A film of LOL Motion in a real Safari, beside Electron's Chromium (2027-01-01): which shots are drawn, at the address of "Open in browser" (127.0.0.1) and at the
// address a shared film has (this computer's on the network). On GitHub's Mac: .github/workflows/mac-one.yml, when safari.txt is beside this file.
//   node docs/spike/mac-one/safari.mjs <folder for what it finds>      after `npm run build` in shell/, and on a Mac `sudo safaridriver --enable`
// The same browser is also asked what a PLAIN page gets of it (PROBE): a Mac whose Safari draws nothing at all says nothing of a film. GitHub's macos-26 (Apple chip) is one, for
// every project: https://github.com/actions/runner-images/issues/15474. The first lines of the table say which it is.
// There, a page may not read back what the graphics card drew. So the film is also opened with its canvases drawn by the processor (LINE, put first in its page by a relay of this trial): our own code in a real Safari, without the card.
// It is a measure and judges nothing: it ends well, whatever Safari draws. The table (table.md) says what was not measured. Nothing new is installed: Safari is asked over HTTP (WebDriver).
// LOL_TRIAL_NO_GPU=1: no graphics card (half a minute for each browser at each address, on the studio's computer). LOL_TRIAL_HERE=1: nothing is opened to the network, its address is a name that Electron alone knows (a trial of the trial, on any computer).
process.on('uncaughtException', (e) => { console.log('STOPPED', (e && e.stack) || e); process.exit(1); });
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import zlib from 'node:zlib';
import { execFile, spawn } from 'node:child_process';
import { createRequire } from 'node:module';
import { fileURLToPath, pathToFileURL } from 'node:url';

const ME = fileURLToPath(import.meta.url); const SHELL = path.join(path.dirname(ME), '..', '..', '..', 'shell'); const require = createRequire(path.join(SHELL, 'package.json'));
const wait = (ms) => new Promise((r) => { setTimeout(r, ms); }); const words = (e) => String((e && e.message) || e).replace(/\s+/g, ' ').slice(0, 300);
const within = (ms, p, what) => { let t; return Promise.race([p, new Promise((_, no) => { t = setTimeout(() => no(new Error(`${what}: nothing after ${Math.round(ms / 1000)} s`)), ms); })]).finally(() => clearTimeout(t)); };

// ---- asked of the page, in either browser ----
const SEE = () => { const nav = performance.getEntriesByType('navigation')[0]; const has = (/** @type {() => any} */ f) => { try { return !!f(); } catch { return false; } };
  let card = ''; try { const gl = document.createElement('canvas').getContext('webgl2'); card = gl.getParameter((gl.getExtension('WEBGL_debug_renderer_info') || {}).UNMASKED_RENDERER_WEBGL || gl.RENDERER); } catch { /* none */ }
  return { secure: isSecureContext, agent: navigator.userAgent, card, has: { ImageDecoder: 'ImageDecoder' in window, VideoDecoder: 'VideoDecoder' in window, VideoEncoder: 'VideoEncoder' in window, 'canvas filter': 'filter' in CanvasRenderingContext2D.prototype, WebGL2: has(() => document.createElement('canvas').getContext('webgl2')), 'WebGL2 off the page': has(() => new OffscreenCanvas(8, 8).getContext('webgl2')), 'float16 canvas': has(() => document.createElement('canvas').getContext('2d', { colorType: 'float16' }).getContextAttributes().colorType === 'float16'), 'the page\'s key': has(() => nav.serverTiming.some((x) => x.name === 'lol' && x.description)) } }; };
const READY = () => { const f = window.lolFilm; if (f && !window.lolTrial) { window.lolTrial = 1; f.checked.finally(() => { window.lolTrial = 2; }); } return { film: !!f, checked: window.lolTrial === 2, faults: f ? f.faults.map(String) : [], shots: f ? f.shots.map(({ name, start, seconds }) => ({ name, start, seconds })) : [], text: f ? '' : document.scripts.length ? document.body.innerText.slice(0, 300) : 'nothing: it is empty' }; };
/** One picture of the film, and the same very small, for the comparison. */
const SHOT = async (at) => { const from = performance.now(); const c = await window.lolFilm.at(at); const ms = Math.round(performance.now() - from); const s = document.createElement('canvas'); s.width = 64; s.height = 36; const g = s.getContext('2d', { willReadFrequently: true }); g.imageSmoothingQuality = 'high'; g.drawImage(c, 0, 0, 64, 36); return { ms, small: [...g.getImageData(0, 0, 64, 36).data].filter((_, i) => i % 4 < 3), picture: c.toDataURL('image/jpeg', 0.8).split(',')[1] }; };
const HEARD = () => window.heard;
/** Put before everything else in a page: each 2D canvas asks `willReadFrequently`, so the processor draws it. A WebGL canvas is copied in a drawing by hand (readPixels): Safari's own copy gives nothing on GitHub's Macs, after 15 s, and the page's
 * other canvases are probably lost with it (run 53075132169: the shots without WebGL were black too). `card` false: a page without WebGL. */
const LINE = (card) => {
  const all = new WeakMap(); const hand = (c) => { const gl = all.get(c); const w = c.width; const h = c.height; const was = [gl.getParameter(gl.READ_FRAMEBUFFER_BINDING), gl.getParameter(gl.PIXEL_PACK_BUFFER_BINDING)]; const from = new Uint8Array(w * h * 4);
    gl.bindFramebuffer(gl.READ_FRAMEBUFFER, null); gl.bindBuffer(gl.PIXEL_PACK_BUFFER, null); gl.readPixels(0, 0, w, h, gl.RGBA, gl.UNSIGNED_BYTE, from); gl.bindFramebuffer(gl.READ_FRAMEBUFFER, was[0]); gl.bindBuffer(gl.PIXEL_PACK_BUFFER, was[1]);
    const s = document.createElement('canvas'); s.width = w; s.height = h; const g = s.getContext('2d'); const d = g.createImageData(w, h); for (let y = 0; y < h; y += 1) d.data.set(from.subarray((h - 1 - y) * w * 4, (h - y) * w * 4), y * w * 4);      // WebGL counts its lines from below
    for (let i = 3; i < from.length; i += 4) { const a = d.data[i]; if (a && a < 255) for (let k = i - 3; k < i; k += 1) d.data[k] = d.data[k] * 255 / a; } g.putImageData(d, 0, 0); return s; };      // and gives its colours multiplied by their alpha
  for (const C of [HTMLCanvasElement, OffscreenCanvas]) { const get = C.prototype.getContext; C.prototype.getContext = function (kind, how) { if (kind === '2d') return get.call(this, kind, { ...how, willReadFrequently: true }); if (!card && /webgl/.test(kind)) return null; const g = get.call(this, kind, how); if (g && kind === 'webgl2') all.set(this, g); return g; }; }
  for (const G of [CanvasRenderingContext2D, OffscreenCanvasRenderingContext2D]) { const draw = G.prototype.drawImage; G.prototype.drawImage = function (what, ...where) { return draw.call(this, all.has(what) ? hand(what) : what, ...where); }; }
};
/** A page with nothing of ours: one block of plain HTML on its left half, over the page's own ground. */
const PLAIN = '<!doctype html><meta charset="utf-8"><title>plain</title><body style="margin:0;background:#21495c"><div style="width:50vw;height:100vh;background:#e9b44c;font:700 48px sans-serif">Plain HTML</div>';
/** What that page is asked, one at a time. `need`: without it no film can be drawn, whoever wrote it. */
const ASKED = /** @type {[string, string, boolean][]} */ ([
  ['reader', 'a canvas of 64x36, willReadFrequently (our small copies): filled, read back', true], ['small', 'a canvas of 64x36, no option: filled, read back', true], ['often', 'a canvas of 1280x720, willReadFrequently: filled, read back', true],
  ['sheet', 'a canvas of 1280x720, no option (the film\'s sheets): filled, read back', true], ['float16', 'a canvas of 1280x720, colorType float16 (the blur of an .mp4): filled, read back', false],
  ['pattern', 'createPattern from a canvas of 512x512 (the grain of our styles), painted in a small canvas', true], ['copy', 'drawImage of a canvas of 1280x720 in a small canvas', true], ['bitmap', 'an OffscreenCanvas of 1280x720, transferToImageBitmap, drawn in a small canvas', false],
  ['many', 'canvases of 1280x720 kept one after the other, up to 60', false], ['webgl', 'a WebGL2 canvas of 1280x720 (matter\'s options), cleared, read, then drawn in a small canvas', false]]);
/** One question. Judged by a colour put there and read again, never by "no error": without memory for a canvas, Safari's drawImage, getImageData and toDataURL give nothing and say nothing. */
const PROBE = async (what) => {
  const from = performance.now(); const COLOUR = [233, 180, 76]; const near = (p) => p[3] === 255 && COLOUR.every((v, i) => Math.abs(v - p[i]) < 4);
  const make = (w, h, how, off) => { const c = off ? new OffscreenCanvas(w, h) : Object.assign(document.createElement('canvas'), { width: w, height: h }); const g = c.getContext('2d', how); if (!g) throw new Error('getContext gives nothing'); g.fillStyle = 'rgb(233,180,76)'; g.fillRect(0, 0, w, h); return { c, g }; };
  const point = (g, x, y) => [...g.getImageData(x, y, 1, 1).data]; const done = (ok, says) => ({ ok, says, ms: Math.round(performance.now() - from) }); const colour = (p) => (near(p) ? 'its colour' : `NOT its colour: ${p.join(', ')}`);
  const url = (c) => { const n = c.toDataURL('image/jpeg', 0.8).length; return { ok: n > 200, says: `toDataURL ${n > 200 ? `of ${n} characters` : `gives NOTHING (${n} characters)`}` }; };
  const alone = (w, h, how) => { const { c, g } = make(w, h, how); const p = point(g, w / 2, h / 2); const u = url(c); const kind = how && how.colorType ? `; the canvas given is ${(g.getContextAttributes ? g.getContextAttributes().colorType : '') || 'an ordinary one, the option is not known'}` : ''; return done(near(p) && u.ok, `${colour(p)}; ${u.says}${kind}`); };
  const into = (paint) => { const s = document.createElement('canvas'); s.width = 64; s.height = 36; const g = s.getContext('2d', { willReadFrequently: true }); paint(g); return point(g, 32, 18); };
  if (what === 'reader') return alone(64, 36, { willReadFrequently: true }); if (what === 'small') return alone(64, 36); if (what === 'often') return alone(1280, 720, { willReadFrequently: true }); if (what === 'sheet') return alone(1280, 720); if (what === 'float16') return alone(1280, 720, { colorType: 'float16' });
  if (what === 'pattern') { const { c } = make(512, 512); const p = into((g) => { g.fillStyle = g.createPattern(c, 'repeat'); g.fillRect(0, 0, 64, 36); }); return done(near(p), colour(p)); }
  if (what === 'copy') { const { c } = make(1280, 720); const p = into((g) => g.drawImage(c, 0, 0, 64, 36)); return done(near(p), colour(p)); }
  if (what === 'bitmap') { const { c } = make(1280, 720, undefined, true); const b = c.transferToImageBitmap(); const p = into((g) => g.drawImage(b, 0, 0, 64, 36)); return done(near(p), colour(p)); }
  if (what === 'many') { const kept = []; let why = ''; while (kept.length < 60 && !why && performance.now() - from < 30e3) { try { const one = make(1280, 720); const p = point(one.g, 640, 360); if (near(p)) kept.push(one); else why = colour(p); } catch (e) { why = String((e && e.message) || e); } } let first = 'none'; if (kept.length) try { first = colour(point(kept[0].g, 640, 360)); } catch (e) { first = String((e && e.message) || e); }
    const n = kept.length; for (const { c } of kept) c.width = 0; return done(n === 60 && first === 'its colour', `${n} of 60${why ? `, and the next one: ${why}` : n < 60 ? ', then 30 seconds were over' : ''}; the first one, read again: ${first}`); }
  const c = Object.assign(document.createElement('canvas'), { width: 1280, height: 720 }); const gl = c.getContext('webgl2', { alpha: false, antialias: false, depth: false, powerPreference: 'high-performance' }); if (!gl) throw new Error('getContext gives nothing');
  gl.clearColor(233 / 255, 180 / 255, 76 / 255, 1); gl.clear(gl.COLOR_BUFFER_BIT); const a = new Uint8Array(4); gl.readPixels(640, 360, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, a); const p = into((g) => g.drawImage(c, 0, 0, 64, 36)); return done(near([...a]) && near(p), `read in WebGL: ${colour([...a])}; in the small canvas: ${colour(p)}`);
};
/** Around what is asked, in either browser: an error comes back whole, its file and line with it (Safari's own message is the same sentence for everything). */
const whole = (/** @type {string} */ call) => `Promise.resolve().then(() => ${call}).then((ok) => ({ ok }), (e) => ({ no: String((e && e.message) || e), at: [e && e.name, String((e && e.stack) || '').split(location.origin).join('').split(String.fromCharCode(10)).map((l) => l.trim()).filter(Boolean).slice(0, 7).join(' < ')].filter(Boolean).join(': ') }))`;
const told = (r) => { if ('no' in r) throw Object.assign(new Error(r.no), { at: r.at }); return r.ok; };

// ---- what a picture of the window shows ----
/** A PNG of 8 or 16 bits a colour (WebDriver's, Electron's): the colour at a place, 0 to 1 each way, and how many colours a grid of it has. */
function png(/** @type {Buffer} */ file) {
  let w = 0; let h = 0; let b = 1; let n = 4; const parts = []; for (let i = 8; i < file.length;) { const size = file.readUInt32BE(i); const kind = file.toString('latin1', i + 4, i + 8); const d = file.subarray(i + 8, i + 8 + size); if (kind === 'IHDR') { w = d.readUInt32BE(0); h = d.readUInt32BE(4); b = d[8] / 8; n = { 2: 3, 6: 4 }[d[9]]; if (b < 1 || !n || d[12]) throw new Error('a PNG of another kind'); } if (kind === 'IDAT') parts.push(d); i += 12 + size; }
  const raw = zlib.inflateSync(Buffer.concat(parts)); const px = b * n; const line = w * px; const all = Buffer.alloc(line * h);
  for (let y = 0; y < h; y += 1) { const f = raw[y * (line + 1)]; for (let x = 0; x < line; x += 1) { const l = x >= px ? all[y * line + x - px] : 0; const u = y ? all[(y - 1) * line + x] : 0; const c = x >= px && y ? all[(y - 1) * line + x - px] : 0; const q = l + u - c; const [dl, du, dc] = [Math.abs(q - l), Math.abs(q - u), Math.abs(q - c)];
    all[y * line + x] = raw[y * (line + 1) + 1 + x] + [0, l, u, (l + u) >> 1, dl <= du && dl <= dc ? l : du <= dc ? u : c][f]; } }
  const at = (fx, fy) => { const i = Math.min(h - 1, Math.floor(fy * h)) * line + Math.min(w - 1, Math.floor(fx * w)) * px; return [all[i], all[i + b], all[i + 2 * b]]; };
  const seen = new Set(); for (let y = 0; y < 36; y += 1) for (let x = 0; x < 64; x += 1) seen.add(at((x + 0.5) / 64, (y + 0.5) / 36).map((v) => v >> 5).join()); return { at, colours: seen.size };
}
const like = (p, q) => p.every((v, i) => Math.abs(v - q[i]) < 40);      // a screen's own colours are not ours to the last digit
/** A picture of the window, kept in `out`; what it shows, or why there is none. Never in the way of what is measured. @returns {Promise<{ shows: string, at?: (fx: number, fy: number) => number[] }>} */
async function look(b, out, name) { try { const p = await b.window(); fs.writeFileSync(path.join(out, name), p); const seen = png(p); return { at: seen.at, shows: `${name}: ${seen.colours < 2 ? 'ONE COLOUR, nothing is drawn' : `something is drawn (${seen.colours} colours)`}` }; } catch (e) { return { shows: `${name}: no picture of the window (${words(e)})` }; } }
/** What a plain page gets of a browser. */
async function probe(b, name, host, out, page = 'plain') {
  const file = name.replace(/\W+/g, '-').toLowerCase(); const r = { name, page: '', drawn: /** @type {boolean | null} */ (null), lines: [] };
  try { await b.open(`${host}${page}`); await wait(500); const w = await look(b, out, `${file}-plain.png`); const block = !!w.at && like(w.at(0.25, 0.6), [233, 180, 76]); const ground = !!w.at && like(w.at(0.75, 0.6), [33, 73, 92]); r.drawn = w.at ? block && ground : null; r.page = w.at ? `the page's ground ${ground ? 'is drawn' : 'is NOT drawn'}, its block of HTML ${block ? 'is drawn' : 'is NOT drawn'} (${w.shows})` : w.shows; }
  catch (e) { r.page = `the plain page does not open: ${words(e)}`; return r; }
  for (const [what, , need] of ASKED) { let l; try { l = await b.ask(PROBE, what, 90e3); } catch (e) { l = { ok: false, says: words(e), at: e.at }; } r.lines.push({ what, need, ...l }); console.log(`${new Date().toISOString().slice(11, 19)} ${name}, a plain page, ${what}: ${l.ok ? 'yes' : 'NO'}, ${l.says}`); if (/nothing after|script timeout/.test(l.says)) break; }
  return r;
}
const given = (p) => p.lines.length === ASKED.length && p.lines.every((l) => l.ok || !l.need); const sound = (p) => p.drawn !== false && given(p);

// ---- the film, its canvases drawn by the processor ----
const BY = 'drawn by the processor'; const FLAT = `${BY}, without WebGL`; const SOFT = `plain-${BY.replace(/ /g, '-')}`;
/** What a round is compared to, when it is not the first one. @type {Record<string, string>} */ const TWIN = { [`Chromium, ${BY}`]: 'Chromium, here', [`Chromium, ${FLAT}`]: `Chromium, ${FLAT}`, [`Safari, ${BY}`]: `Chromium, ${BY}`, [`Safari, ${FLAT}`]: `Chromium, ${FLAT}` };
/** The film at `url` with LINE first in its page, from a server of this trial on 127.0.0.1. `flat`: in a drawn style (the film's own, Matter and light, makes its charts with WebGL) and without WebGL. All the rest passes as it is, both ways. */
const relay = (/** @type {string} */ url, flat = false) => new Promise((ok, no) => {
  const to = new URL(url); const server = http.createServer((q, a) => {
    const page = /^\/(?:index\.html)?(?:\?|$)/.test(q.url); const list = flat && /^\/film\.json(?:\?|$)/.test(q.url);
    const p = http.request({ host: to.hostname, port: to.port, path: q.url, method: q.method, headers: { ...q.headers, host: to.host } }, (r) => {
      if (r.statusCode !== 200 || !(page || list)) { a.writeHead(r.statusCode, r.headers); r.pipe(a); return; }
      const all = []; r.on('data', (d) => all.push(d)); r.on('end', () => { const was = Buffer.concat(all).toString('utf8'); const now = page ? was.replace('<meta charset="utf-8">', (m) => `${m}<script>(${LINE})(${!flat});</script>`) : JSON.stringify({ ...JSON.parse(was), style: 'affiche' }); const head = { ...r.headers }; delete head['content-length']; if (now === was) { a.writeHead(500).end('the trial did not find where to put its line'); return; } a.writeHead(200, head); a.end(now); });
    }); p.on('error', () => a.destroy()); q.pipe(p); });
  server.on('error', no); server.listen(0, '127.0.0.1', () => ok({ url: `http://127.0.0.1:${server.address().port}/`, end: () => server.close() }));
});
/** A page that holds the film in a frame, as LlmOnLan's window does: only then does it say what it has to say of each shot. */
const HOST = '<!doctype html><meta charset="utf-8"><title>host</title><body style="margin:0"><script>window.heard = { shots: [], faults: [], checked: false }; addEventListener("message", (e) => { const m = e.data && e.data.lolFilm; if (!m) return; if (m.shots) heard.shots = m.shots.map(({ id, name, state, why }) => ({ id, name, state, why })); if (m.faults) heard.faults = m.faults; if (m.checked) heard.checked = true; }); const f = document.createElement("iframe"); f.style.cssText = "width:100vw;height:100vh;border:0"; f.src = decodeURIComponent(location.search.slice(1)); document.body.append(f);</script>';

/** One browser at one address. `b`: { open(url), ask(fn, arg, ms), window() }. Whatever fails is written down, and the next thing is asked. */
async function round(b, name, film, host, out) {
  const r = { name, film: film.replace(/:\d+\/$/, ''), shots: [], faults: [], said: [], windows: [] }; const file = name.replace(/\W+/g, '-').toLowerCase(); const from = Date.now(); const at = (/** @type {string} */ what) => console.log(`${new Date().toISOString().slice(11, 19)} ${name}: ${what}`); at('starts');
  const until = async (ms, fn, ok, what) => { const end = Date.now() + ms; let last = null; for (;;) { try { last = await b.ask(fn, null, 30e3); if (ok(last)) return last; } catch (e) { if (!last) last = { no: words(e) }; } if (Date.now() > end) throw Object.assign(new Error(`${what}: not after ${ms / 1000} s`), { last }); await wait(400); } };
  try {
    await b.open(film); Object.assign(r, await b.ask(SEE, null, 30e3)); const open = Date.now();
    let f; try { f = await until(240e3, READY, (x) => x.checked || (!x.film && x.text.trim() && Date.now() - open > 60e3), 'the film\'s own check'); } catch (e) { f = e.last; r.slow = words(e); if (!f || !f.film) throw new Error(f && f.text ? `the page says: ${f.text}` : words(e)); }
    if (!f.film) throw new Error(`the page says: ${f.text}`); if (f.faults.length) r.faults = f.faults; at(r.slow || 'its check is done');
    for (const s of f.shots) { const one = { name: s.name }; r.shots.push(one); try { const p = await b.ask(SHOT, s.start + s.seconds / 2, 90e3); fs.writeFileSync(path.join(out, `${file}-${r.shots.length}.jpg`), Buffer.from(p.picture, 'base64')); one.ms = p.ms; one.small = p.small; } catch (e) { one.no = words(e); if (e.at) one.at = e.at; } if (r.shots.length === 1) r.windows.push((await look(b, out, `${file}-window-1.png`)).shows); at(`${s.name}: ${one.no || `${one.ms} ms`}`); if (/nothing after|script timeout/.test(one.no || '')) break; }      // the film draws one picture at a time: the next ones would wait for that one
    r.windows.push((await look(b, out, `${file}-window.png`)).shows);
  } catch (e) { r.not = words(e); }
  if (!r.not) try { await b.open(`${host}?${encodeURIComponent(film)}`); const h = await until(240e3, HEARD, (x) => x.checked, 'the film in a frame'); r.said = h.shots; r.faults = [...new Set([...r.faults, ...h.faults])]; } catch (e) { r.frame = words(e); if (e.last && e.last.shots) r.said = e.last.shots; }
  at(r.not || r.frame || 'heard in a frame');
  r.seconds = Math.round((Date.now() - from) / 1000); return r;
}

// ---- the witness: this file, started by Electron ----
function witness(plan) {
  const { app, BrowserWindow } = require('electron'); const done = { rounds: [], plain: [] };
  app.setPath('userData', plan.data); app.on('window-all-closed', () => {});
  if (plan.noGpu) { app.disableHardwareAcceleration(); app.commandLine.appendSwitch('enable-unsafe-swiftshader'); }
  if (plan.name) app.commandLine.appendSwitch('host-resolver-rules', `MAP ${plan.name} 127.0.0.1`);
  app.whenReady().then(async () => {
    for (const [name, film, without] of [['Chromium', ''], [`Chromium, ${BY}`, ''], ...plan.rounds]) {
      const win = new BrowserWindow({ show: false, width: 1280, height: 900, webPreferences: { backgroundThrottling: false } }); const page = win.webContents; if (process.platform === 'darwin') win.showInactive();      // a window that nobody sees may stop drawing there (the harness's --show)
      if (without) { await win.loadURL('about:blank'); page.debugger.attach('1.3'); await page.debugger.sendCommand('Page.enable'); await page.debugger.sendCommand('Page.addScriptToEvaluateOnNewDocument', { source: 'delete window.ImageDecoder; delete CanvasRenderingContext2D.prototype.filter;' }); }
      const b = { open: (url) => within(60e3, win.loadURL(url), 'the page'), ask: async (fn, arg, ms) => told(await within(ms, page.executeJavaScript(whole(`(${fn})(${JSON.stringify(arg)})`)), 'the page')), window: async () => (await within(20e3, page.capturePage(undefined, { stayHidden: process.platform !== 'darwin' }), 'the picture')).toPNG() };
      if (film) done.rounds.push(await round(b, name, film, plan.host, plan.out)); else done.plain.push(await probe(b, name, plan.host, plan.out, name === 'Chromium' ? undefined : SOFT)); fs.writeFileSync(path.join(plan.out, 'witness.json'), JSON.stringify(done)); win.destroy();
    }
    app.exit(0);
  }).catch((e) => { console.log('STOPPED', (e && e.stack) || e); app.exit(1); });
}

// ---- Safari, by WebDriver ----
/** @returns {Promise<any>} its `value`; an answer that is a refusal is thrown */
const ask = (port, method, at, body, ms) => within(ms, new Promise((ok, no) => {
  const text = body === undefined ? '' : JSON.stringify(body); const req = http.request({ host: 'localhost', port, path: at, method, headers: { 'content-type': 'application/json', 'content-length': Buffer.byteLength(text) } }, (res) => { const all = []; res.on('data', (d) => all.push(d)); res.on('end', () => { try { const v = JSON.parse(Buffer.concat(all).toString('utf8')).value; if (res.statusCode < 300) ok(v); else no(new Error(`${v.error}: ${v.message}`)); } catch (e) { no(e); } }); });
  req.on('error', no); req.end(text);
}), `safaridriver ${at.replace(/\/session\/[^/]+/, '')}`);
async function safari(rounds, host, out, keep, plain) {
  const port = 4870; const driver = spawn('safaridriver', ['-p', String(port)], { stdio: 'inherit' }); let died = ''; driver.on('error', (e) => { died = words(e); }); driver.on('exit', (c) => { died ||= `safaridriver ended (${c})`; });
  let at = '';
  try {
    for (let i = 0; ; i += 1) { if (died) throw new Error(died); try { await ask(port, 'GET', '/status', undefined, 5e3); break; } catch (e) { if (i > 30) throw e; await wait(500); } }
    const s = await ask(port, 'POST', '/session', { capabilities: { alwaysMatch: { browserName: 'safari' } } }, 120e3); at = `/session/${s.sessionId}`; const c = s.capabilities || {}; const what = `Safari ${c.browserVersion || '?'} (macOS ${c['safari:platformVersion'] || '?'})`; console.log(what);
    await ask(port, 'POST', `${at}/timeouts`, { script: 95e3, pageLoad: 60e3 }, 10e3); await ask(port, 'POST', `${at}/window/rect`, { width: 1280, height: 900 }, 10e3).catch(() => {});
    const b = { open: (url) => ask(port, 'POST', `${at}/url`, { url }, 70e3), window: async () => Buffer.from(await ask(port, 'GET', `${at}/screenshot`, undefined, 60e3), 'base64'),
      ask: async (fn, arg, ms) => told(await ask(port, 'POST', `${at}/execute/async`, { script: `const done = arguments[arguments.length - 1]; const given = arguments[0]; ${whole(`(${fn})(given)`)}.then(done);`, args: [arg] }, ms + 10e3)) };
    // What nothing can spoil comes first. The ordinary plain page ends with Safari's own copy of a WebGL canvas, which hangs its graphics process for 15 s on GitHub's Macs: nothing says that the next page finds it well again.
    plain(await probe(b, `Safari, ${BY}`, host, out, SOFT)); for (const [name, film] of rounds.filter(([n]) => TWIN[n])) keep({ what, ...await round(b, name, film, host, out) });
    const first = await probe(b, 'Safari', host, out); plain(first);
    for (const [name, film] of rounds.filter(([n]) => !TWIN[n])) keep(!sound(first) ? { name, what, not: 'a plain page is not given its canvases either', shots: [], faults: [], said: [] } : { what, ...await round(b, name, film, host, out) });
    if (sound(first)) plain(await probe(b, 'Safari, after the film', host, out));      // the film may have cost that browser what it had: then these lines are not the first ones
  } catch (e) { for (const [name] of rounds) keep({ name, not: words(e), shots: [], faults: [], said: [] }); } finally { if (at) await ask(port, 'DELETE', at, undefined, 20e3).catch(() => {}); driver.kill(); }
}

// ---- the film ----
const MATTER = `import { spring } from '/lol-stage.mjs';
export default (k) => ({ ground: '#12324a', size: 'close', words: [{ say: 'Matter', on: 'floor', at: 0.8 }], things: (t) => ({
  pot: [{ kind: 'cone', at: [0, 0.35, 0], size: [0.34, 0.35, 0.48], round: 0.03, color: 'a', matter: 'clay' }], ball: { kind: 'ball', at: [0, 0.7 + 0.4 * spring(t, 0.2, 1, 0.45), 0], size: [0.3, 0.3, 0.3], color: 'b', matter: 'chrome' } }) });`;
const SPACE = `import { space } from '/lol-scene.mjs';
export default (k) => space((w) => { w.light('day'); w.ground('#c9b79c'); const b = w.ball('ball', 1, { foot: [0, 0, 0], color: 'a' }); const c = w.box('crate', [0.8, 0.8, 0.8], { foot: [2, 0, 0], color: 'b' }); w.turn(c, [[0, 0], [w.SECONDS, 90]], 'around'); w.camera([b, c], 'three-quarter', { orbit: 20 }); });`;
// Drawn with what Safari's canvas does not say that it lacks: a photo as it is, then in the strong tones of the style "bd"; the shot before ends in black.
const TONES = `import { style, picture } from '/lol-motion.mjs';
export default async (k) => { const bd = style('bd'); const photo = await picture('shots/10-tones/photo.png'); return { draw(g, t) { bd.set(g, 'mer'); bd.photo(g, photo, { x: 340 + t, y: 360, w: 520, h: 420, plain: true }); bd.photo(g, photo, { x: 940 + t, y: 360, w: 520, h: 420 }); } }; };`;
const DRAWN = `export default (k) => ({ draw(g, t, s) { g.fillStyle = '#21495c'; g.fillRect(0, 0, s.width, s.height); g.fillStyle = '#e9b44c'; g.fillRect(80 + 60 * t, 500, 160, 160); } });`;
const built = (/** @type {string} */ f) => require(path.join(SHELL, 'build', 'main', f));
async function made() {
  const { indexHtml } = await import(pathToFileURL(path.join(SHELL, 'renderer', 'chat', 'projects', 'film.mjs')).href);
  const data = fs.mkdtempSync(path.join(os.tmpdir(), 'lol-safari-'));      // not in `out`: a project's path has a length it may not pass
  const root = path.join(data, 'LOL Studio Projects'); fs.mkdirSync(root);
  const deps = { dataDir: () => data, projectsRoot: () => root, charts: () => require(path.join(SHELL, 'assets', 'agent-page', 'lol-chart.mjs')) }; const tables = built('tables.js').createTables(deps);
  const born = await built('projects.js').createProjectsApi({ rootDir: root }).create({ name: 'Safari', kind: 'film' }); if (!born.ok) throw new Error(`the film: ${JSON.stringify(born)}`); const id = born.project.id; const dir = path.join(root, id);
  const put = (file, what) => { const at = path.join(dir, 'shots', file); fs.mkdirSync(path.dirname(at), { recursive: true }); fs.writeFileSync(at, what); return what; }; const hand = (f) => fs.readFileSync(path.join(SHELL, 'test', 'fixtures', 'hand', f)); const photo = fs.readFileSync(path.join(SHELL, 'test', 'docs-pictures', 'files', 'plage.png'));
  const chart = (kind, more = {}) => ({ table: 'table-1', kind, names: 'Month', values: 'Visitors', title: 'Visitors, month by month', ...more });
  put('04-clip/clip.mp4', hand('effect.mp4')); tables.mark(put('05-clip-of-a-table/clip.mp4', Buffer.concat([hand('effect.mp4'), Buffer.from([0, 0, 0, 8]), Buffer.from('free')])));      // the same video, other bytes: that one alone is marked
  put('06-over/shot.mjs', DRAWN); put('06-over/over.webp', hand('over.webp')); put('07-matter/shot.mjs', MATTER); put('08-space/shot.mjs', SPACE); put('09-photo/photo.png', photo); put('10-tones/shot.mjs', TONES); put('10-tones/photo.png', photo);
  fs.writeFileSync(path.join(dir, 'index.html'), indexHtml('en')); fs.writeFileSync(path.join(dir, 'film.json'), JSON.stringify({ title: 'Safari', style: 'matiere', lang: 'en', width: 1280, height: 720, shots: [
    { id: '01-bars', name: 'a chart of bars', seconds: 6, chart: chart('bars') }, { id: '02-number', name: 'a big number', seconds: 4, chart: chart('number', { title: 'The best month', show: 'max' }) }, { id: '03-line', name: 'a line', seconds: 4, chart: chart('line') },
    { id: '04-clip', name: 'a clip', seconds: 3, file: 'clip.mp4' }, { id: '05-clip-of-a-table', name: 'a clip made of a table', seconds: 3, file: 'clip.mp4', maker: 'comfyq' }, { id: '06-over', name: 'an animated drawing over a shot', seconds: 3, over: true },
    { id: '07-matter', name: 'matter and light', seconds: 3 }, { id: '08-space', name: '3D', seconds: 3, maker: '3d', black: 0.5 }, { id: '09-photo', name: 'a photo, with words over it', seconds: 3, file: 'photo.png', words: 'At the sea\nall summer' }, { id: '10-tones', name: 'a photo in the tones of a style', seconds: 3 }] }, null, 2));
  const rows = [['January', 212], ['February', 180], ['March', 264], ['April', 391], ['May', 420], ['June', 502], ['July', 655], ['August', 610]]; const added = tables.add(id, 'table-1', { name: 'visitors.csv', columns: [{ name: 'Month', kind: 'names', unit: '' }, { name: 'Visitors', kind: 'number', unit: '' }], rows }); if (!added.ok) throw new Error(`the table: ${added.code}`);
  const here = process.env.LOL_TRIAL_HERE ? 'lan.test' : ''; const assets = (f) => path.join(SHELL, 'assets', f);
  const studio = built('studio.js').createStudio({ ...deps, farm: () => null, runtime: () => null, emit: () => {}, tables, ...(here ? { lan: { host: '127.0.0.1', addresses: () => [here] } } : {}), pageLibs: assets('agent-page'), threeLib: assets('three-r187'), scultaLib: assets('sculta-0.6.0') });
  const mine = await studio.serve(id); const all = await studio.share(id, true); if (!mine.ok || !all.ok) throw new Error(`the film is not served: ${JSON.stringify([mine, all])}`);
  return { end: () => { studio.dispose(); built('removeTree.js').removeTree(data); }, data, here, mine: mine.url, network: all.urls.find((u) => !/\/\/169\.254\./.test(u)) || '' };
}

// ---- the table ----
/** How far two pictures are, 0 to 255, where they differ the most: the mean of a tile, 48 of them. */
const apart = (a, b) => { let most = 0; for (let y = 0; y < 36; y += 6) for (let x = 0; x < 64; x += 8) { let n = 0; for (let j = y; j < y + 6; j += 1) for (let i = (j * 64 + x) * 3; i < (j * 64 + x + 8) * 3; i += 1) n += Math.abs(a[i] - b[i]); most = Math.max(most, n / 144); } return Math.round(most); };
const SAME = 12;
const row = (/** @type {any[]} */ l) => `| ${l.map((x) => String(x).replace(/\|/g, '/')).join(' | ')} |`;
/** First what the film's lines are worth on this computer, then what a plain page got, question by question. */
function plainly(plains, surfaces) {
  const soft = plains.find((x) => x.name === `Safari, ${BY}`); const p = plains.find((x) => x.name === 'Safari'); const after = plains.find((x) => x.name === 'Safari, after the film'); const not = 'So the columns "Safari, here" and "Safari, network" are not asked, and nothing here says what a person\'s Safari does with the graphics card';
  const says = !p ? (soft ? 'The ordinary plain page was not asked: nothing is known of the columns "Safari, here" and "Safari, network".' : 'Safari was not asked on this computer.') : p.drawn === false ? `**This computer's Safari does not draw a plain page, with no film and no line of ours in it**: ${p.page}. ${not}.`
    : !sound(p) ? `**This computer's Safari does not give a plain page the canvases that a film needs**, with no film in it: see the lines that say NO. ${not}.`
    : after && !sound(after) ? '**A plain page was drawn before the film, and no longer is after it** (the lines that say NO in the second column): the film takes from this Safari what it had. Look at the film first.'
    : p.drawn === null ? '**A plain page gets its canvases from this computer\'s Safari, but no picture of its window could be read**: whether the page itself is drawn is not known.' : p.lines.some((l) => !l.ok) ? '**This computer\'s Safari draws a plain page and its canvases, but not all that was asked**: compare the lines that say NO with the shots that are not drawn.' : '**A plain page gets from this Safari all that was asked**: for a shot that is not drawn in the table of the film, look at the film first.';
  const cell = (q, what) => { const l = q.lines.find((x) => x.what === what); return !l ? 'not asked' : `${l.ok ? 'yes' : '**NO**'}: ${l.says}${l.ms === undefined ? '' : `, ${l.ms} ms`}${l.at ? ` (${l.at})` : ''}`; };
  const without = !soft ? '' : given(soft) ? `**What the columns "Safari, ${BY}" are worth**: a plain page whose canvases the processor draws gets all it needs. They are our own code in a real Safari, without the graphics card: each 2D canvas asks \`willReadFrequently\`, and the trial copies a WebGL canvas in a drawing by hand${soft.lines.some((l) => l.what === 'webgl' && !l.ok) ? ', which FAILS here (the line of WebGL2 below): believe the column "without WebGL" only' : ''}. They do not say how fast it goes, nor that Safari's own copy of a WebGL canvas works, nor what the card would draw. If the clips alone fail, it may be this computer: a video's pictures need the card's memory too.`
    : `**The columns "Safari, ${BY}" are worth nothing here either**: a plain page does not get even those canvases (the lines that say NO below).`;
  return [(p && sound(p) ? [says, without] : [without, says]).filter(Boolean).join(' '), '', row(['a plain page, without a film', ...plains.map((q) => q.name)]), row(['---', ...plains.map(() => '---')]), row(['the page itself, in a picture of the window', ...plains.map((q) => `${q.drawn ? 'yes' : q.drawn === null ? '?' : '**NO**'}: ${q.page}`)]), ...ASKED.map(([what, label]) => row([label, ...plains.map((q) => cell(q, what))])), '', ...(surfaces ? [`This Mac's log says "IOSurface creation failed" (no memory for a drawing): ${surfaces}. Alone it proves nothing: others counted hundreds on a Mac whose Safari draws.`, ''] : [])];
}
function table(all, names, plains, surfaces) {
  const against = (r) => all.find((x) => x.name === (TWIN[r.name] || names[0])); const flat = (r) => r.name.endsWith(FLAT); const shots = (all.find((r) => r.shots.length) || { shots: [] }).shots.map((s) => s.name);
  const cell = (r, i) => { if (!r || r.not) return 'not measured'; const s = r.shots[i]; const said = r.said[i] || {}; if (!s) return 'not measured'; if (flat(r) && /WebGL/.test(s.no || '')) return 'not asked: it needs WebGL'; if (s.no) return `**no**: ${s.no}`; const model = against(r); if (said.state === 'broken') return `**no**: ${said.why}`; const m = model && model.shots[i]; const n = m && m.small ? apart(s.small, m.small) : null;
    return `${n === null ? 'a picture, with nothing to compare it to' : n > SAME ? '**another picture**' : 'drawn'}${n === null || r === model ? '' : ` (${n})`}, ${s.ms} ms${said.why ? `; its line says: ${said.why}` : ''}`; };
  const by = names.map((n) => all.find((r) => r.name === n)); const facts = [...new Set(by.flatMap((r) => Object.keys((r && r.has) || {})))];
  return [...plainly(plains, surfaces), row(['a shot of the film', ...names]), row(['---', ...names.map(() => '---')]), ...shots.map((s, i) => row([s, ...by.map((r) => cell(r, i))])), '', `(n): how far from "${names[0]}", 0 to 255, where it differs the most (for Safari, ${BY}: from Chromium's column of the same name); over ${SAME}, look at the two pictures. Each at the middle of its shot. "${FLAT}": the same film in a drawn style.`, '',
    row(['the browser has', ...names.filter((n) => !TWIN[n])]), row(['---', ...names.filter((n) => !TWIN[n]).map(() => '---')]), ...['secure', ...facts].map((f) => row([f === 'secure' ? 'a secure address' : f, ...by.filter((_, i) => !TWIN[names[i]]).map((r) => (!r || !r.has ? '?' : (f === 'secure' ? r.secure : r.has[f]) ? 'yes' : 'NO'))])), '',
    ...by.flatMap((r, i) => [`- **${names[i]}**: ${r ? [r.what, r.film, r.card && `it draws with ${r.card}`, r.agent && (/(?:Chrome|Version)\/[\d.]+/.exec(r.agent) || [''])[0], r.not && `NOT MEASURED: ${r.not}`, r.frame && `in a frame: ${r.frame}`, r.slow, r.seconds && `${r.seconds} s`].filter(Boolean).join('; ') : 'NOT MEASURED'}`, ...(r ? [...r.faults.filter((f) => !flat(r) || !/WebGL/.test(f)).map((f) => `  - its check says: ${f}`), ...(r.windows || []).map((w, j) => `  - the film's page, ${j ? 'after its last shot' : 'after its first shot'}, in a picture of the window: ${w}`), ...r.shots.filter((s) => s.at && !(flat(r) && /WebGL/.test(s.no))).map((s) => `  - "${s.name}" stops at: ${s.at}`)] : [])]), ''].join('\n');
}

async function main(out) {
  fs.mkdirSync(out, { recursive: true }); const film = await made(); const host = http.createServer((q, res) => { res.writeHead(200, { 'content-type': 'text/html; charset=utf-8' }).end(q.url === '/plain' ? PLAIN : q.url === `/${SOFT}` ? PLAIN.replace('<title>', () => `<script>(${LINE})(true);</script><title>`) : HOST); }); await new Promise((r) => { host.listen(0, '127.0.0.1', r); }); const at = `http://127.0.0.1:${host.address().port}/`;
  const C = ['Chromium, here', 'Chromium, network', 'Chromium without what Safari lacks', `Chromium, ${BY}`, `Chromium, ${FLAT}`]; const F = ['Safari, here', 'Safari, network', `Safari, ${BY}`, `Safari, ${FLAT}`]; const soft = await relay(film.mine); const flat = await relay(film.mine, true); const names = [...C, ...F]; const all = []; const plains = []; let surfaces = '';
  const show = () => { fs.writeFileSync(path.join(out, 'rounds.json'), JSON.stringify(all.map((r) => ({ ...r, shots: r.shots.map(({ small, ...s }) => s) })), null, 1)); const t = table(all, names, plains, surfaces); fs.writeFileSync(path.join(out, 'table.md'), t); return t; }; const keep = (r) => { if (!all.some((x) => x.name === r.name)) all.push(r); show(); }; const plain = (p) => { plains.push(p); fs.writeFileSync(path.join(out, 'plain.json'), JSON.stringify(plains, null, 1)); show(); };
  const on = (l, name, url, ...more) => (url ? l.push([name, url, ...more]) : keep({ name, not: 'this computer has no address on a network', shots: [], faults: [], said: [] }));
  const rounds = /** @type {any[]} */ ([]); on(rounds, C[0], film.mine); on(rounds, C[1], film.network); on(rounds, C[2], film.mine, true); on(rounds, C[3], soft.url); on(rounds, C[4], flat.url); const theirs = /** @type {any[]} */ ([]); on(theirs, F[3], flat.url); on(theirs, F[2], soft.url); on(theirs, F[0], film.mine); on(theirs, F[1], film.network);      // without WebGL first: nothing can spoil it
  setTimeout(() => { console.log(`No more time: what is below was measured before.\n${show()}`); process.exit(0); }, 18 * 60e3).unref();      // the workflow's own limit is 20 minutes, and would leave no table
  // Safari first: it is what this is for, and the time is counted. What it is compared to comes after.
  if (process.platform === 'darwin') await safari(theirs, at, out, keep, plain); else for (const [name] of theirs) keep({ name, not: 'no Safari on this computer', shots: [], faults: [], said: [] });
  if (process.platform === 'darwin') surfaces = await new Promise((r) => { execFile('/usr/bin/log', ['show', '--style', 'compact', '--last', '20m', '--predicate', 'eventMessage CONTAINS "IOSurface creation failed"'], { timeout: 120e3, maxBuffer: 256e6 }, (e, text) => { const l = String(text || '').split('\n').filter((x) => x.includes('IOSurface creation failed')); r(e ? `not read (${words(e)})` : `${l.length} times in the last 20 minutes${l.length ? `, first: ${l[0].slice(0, 300)}` : ''}`); }); });
  const plan = path.join(out, 'plan.json'); fs.writeFileSync(plan, JSON.stringify({ out, data: path.join(film.data, 'electron'), rounds, host: at, name: film.here, noGpu: !!process.env.LOL_TRIAL_NO_GPU })); const env = { ...process.env }; delete env.ELECTRON_RUN_AS_NODE;
  const code = await new Promise((r) => { const p = spawn(require('electron'), [ME, '--witness', plan], { env, stdio: 'inherit' }); const t = setTimeout(() => p.kill(), 8 * 60e3); p.on('error', (e) => r(words(e))); p.on('exit', (c) => { clearTimeout(t); r(c); }); });
  const seen = path.join(out, 'witness.json'); const seenThere = fs.existsSync(seen) ? JSON.parse(fs.readFileSync(seen, 'utf8')) : { rounds: [], plain: [] }; seenThere.plain.forEach(plain); for (const r of seenThere.rounds) keep(r); for (const [name] of rounds) keep({ name, not: `Electron ended before (${code})`, shots: [], faults: [], said: [] });
  console.log(show()); host.close(); soft.end(); flat.end(); film.end(); setTimeout(() => process.exit(0), 500).unref();
}

if (process.versions.electron && process.argv.includes('--witness')) witness(JSON.parse(fs.readFileSync(process.argv[process.argv.indexOf('--witness') + 1], 'utf8')));
else main(path.resolve(process.argv[2] || 'safari-out')).catch((e) => { console.log('STOPPED', (e && e.stack) || e); process.exit(1); });
