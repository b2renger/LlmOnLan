// A film of LOL Motion in a real Safari, beside Electron's Chromium (2027-01-01): which shots are drawn, at the address of "Open in browser" (127.0.0.1) and at the
// address a shared film has (this computer's on the network). On GitHub's Mac: .github/workflows/mac-one.yml, when safari.txt is beside this file.
//   node docs/spike/mac-one/safari.mjs <folder for what it finds>      after `npm run build` in shell/, and on a Mac `sudo safaridriver --enable`
// It is a measure and judges nothing: it ends well, whatever Safari draws. The table (table.md) says what was not measured. Nothing new is installed: Safari is asked over HTTP (WebDriver).
// LOL_TRIAL_NO_GPU=1: no graphics card (half a minute for each browser at each address, on the studio's computer). LOL_TRIAL_HERE=1: nothing is opened to the network, its address is a name that Electron alone knows (a trial of the trial, on any computer).
process.on('uncaughtException', (e) => { console.log('STOPPED', (e && e.stack) || e); process.exit(1); });
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import { spawn } from 'node:child_process';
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
/** A page that holds the film in a frame, as LlmOnLan's window does: only then does it say what it has to say of each shot. */
const HOST = '<!doctype html><meta charset="utf-8"><title>host</title><body style="margin:0"><script>window.heard = { shots: [], faults: [], checked: false }; addEventListener("message", (e) => { const m = e.data && e.data.lolFilm; if (!m) return; if (m.shots) heard.shots = m.shots.map(({ id, name, state, why }) => ({ id, name, state, why })); if (m.faults) heard.faults = m.faults; if (m.checked) heard.checked = true; }); const f = document.createElement("iframe"); f.style.cssText = "width:100vw;height:100vh;border:0"; f.src = decodeURIComponent(location.search.slice(1)); document.body.append(f);</script>';

/** One browser at one address. `b`: { open(url), ask(fn, arg, ms), window?() }. Whatever fails is written down, and the next thing is asked. */
async function round(b, name, film, host, out) {
  const r = { name, film: film.replace(/:\d+\/$/, ''), shots: [], faults: [], said: [] }; const file = name.replace(/\W+/g, '-').toLowerCase(); const from = Date.now(); const at = (/** @type {string} */ what) => console.log(`${new Date().toISOString().slice(11, 19)} ${name}: ${what}`); at('starts');
  const until = async (ms, fn, ok, what) => { const end = Date.now() + ms; let last = null; for (;;) { try { last = await b.ask(fn, null, 30e3); if (ok(last)) return last; } catch (e) { if (!last) last = { no: words(e) }; } if (Date.now() > end) throw Object.assign(new Error(`${what}: not after ${ms / 1000} s`), { last }); await wait(400); } };
  try {
    await b.open(film); Object.assign(r, await b.ask(SEE, null, 30e3)); const open = Date.now();
    let f; try { f = await until(240e3, READY, (x) => x.checked || (!x.film && x.text.trim() && Date.now() - open > 60e3), 'the film\'s own check'); } catch (e) { f = e.last; r.slow = words(e); if (!f || !f.film) throw new Error(f && f.text ? `the page says: ${f.text}` : words(e)); }
    if (!f.film) throw new Error(`the page says: ${f.text}`); if (f.faults.length) r.faults = f.faults; at(r.slow || 'its check is done');
    for (const s of f.shots) { const one = { name: s.name }; r.shots.push(one); try { const p = await b.ask(SHOT, s.start + s.seconds / 2, 90e3); fs.writeFileSync(path.join(out, `${file}-${r.shots.length}.jpg`), Buffer.from(p.picture, 'base64')); one.ms = p.ms; one.small = p.small; } catch (e) { one.no = words(e); } at(`${s.name}: ${one.no || `${one.ms} ms`}`); if (/nothing after|script timeout/.test(one.no || '')) break; }      // the film draws one picture at a time: the next ones would wait for that one
    if (b.window) fs.writeFileSync(path.join(out, `${file}-window.png`), await b.window());
  } catch (e) { r.not = words(e); }
  if (!r.not) try { await b.open(`${host}?${encodeURIComponent(film)}`); const h = await until(240e3, HEARD, (x) => x.checked, 'the film in a frame'); r.said = h.shots; r.faults = [...new Set([...r.faults, ...h.faults])]; } catch (e) { r.frame = words(e); if (e.last && e.last.shots) r.said = e.last.shots; }
  at(r.not || r.frame || 'heard in a frame');
  r.seconds = Math.round((Date.now() - from) / 1000); return r;
}

// ---- the witness: this file, started by Electron ----
function witness(plan) {
  const { app, BrowserWindow } = require('electron'); const done = [];
  app.setPath('userData', plan.data); app.on('window-all-closed', () => {});
  if (plan.noGpu) { app.disableHardwareAcceleration(); app.commandLine.appendSwitch('enable-unsafe-swiftshader'); }
  if (plan.name) app.commandLine.appendSwitch('host-resolver-rules', `MAP ${plan.name} 127.0.0.1`);
  app.whenReady().then(async () => {
    for (const [name, film, without] of plan.rounds) {
      const win = new BrowserWindow({ show: false, width: 1280, height: 900, webPreferences: { backgroundThrottling: false } }); const page = win.webContents; if (process.platform === 'darwin') win.showInactive();      // a window that nobody sees may stop drawing there (the harness's --show)
      if (without) { await win.loadURL('about:blank'); page.debugger.attach('1.3'); await page.debugger.sendCommand('Page.enable'); await page.debugger.sendCommand('Page.addScriptToEvaluateOnNewDocument', { source: 'delete window.ImageDecoder; delete CanvasRenderingContext2D.prototype.filter;' }); }
      const b = { open: (url) => within(60e3, win.loadURL(url), 'the page'), ask: (fn, arg, ms) => within(ms, page.executeJavaScript(`(${fn})(${JSON.stringify(arg)})`), 'the page') };
      done.push(await round(b, name, film, plan.host, plan.out)); fs.writeFileSync(path.join(plan.out, 'witness.json'), JSON.stringify(done)); win.destroy();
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
async function safari(rounds, host, out, keep) {
  const port = 4870; const driver = spawn('safaridriver', ['-p', String(port)], { stdio: 'inherit' }); let died = ''; driver.on('error', (e) => { died = words(e); }); driver.on('exit', (c) => { died ||= `safaridriver ended (${c})`; });
  let at = '';
  try {
    for (let i = 0; ; i += 1) { if (died) throw new Error(died); try { await ask(port, 'GET', '/status', undefined, 5e3); break; } catch (e) { if (i > 30) throw e; await wait(500); } }
    const s = await ask(port, 'POST', '/session', { capabilities: { alwaysMatch: { browserName: 'safari' } } }, 120e3); at = `/session/${s.sessionId}`; const c = s.capabilities || {}; const what = `Safari ${c.browserVersion || '?'} (macOS ${c['safari:platformVersion'] || '?'})`; console.log(what);
    await ask(port, 'POST', `${at}/timeouts`, { script: 95e3, pageLoad: 60e3 }, 10e3); await ask(port, 'POST', `${at}/window/rect`, { width: 1280, height: 900 }, 10e3).catch(() => {});
    const b = { open: (url) => ask(port, 'POST', `${at}/url`, { url }, 70e3), window: async () => Buffer.from(await ask(port, 'GET', `${at}/screenshot`, undefined, 60e3), 'base64'),
      ask: async (fn, arg, ms) => { const r = await ask(port, 'POST', `${at}/execute/async`, { script: `const done = arguments[arguments.length - 1]; Promise.resolve().then(() => (${fn})(arguments[0])).then((ok) => done({ ok }), (e) => done({ no: String((e && e.message) || e) }));`, args: [arg] }, ms + 10e3); if ('no' in r) throw new Error(r.no); return r.ok; } };
    for (const [name, film] of rounds) keep({ what, ...await round(b, name, film, host, out) });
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
function table(all, names) {
  const model = all.find((r) => r.name === names[0]); const shots = (all.find((r) => r.shots.length) || { shots: [] }).shots.map((s) => s.name);
  const cell = (r, i) => { if (!r || r.not) return 'not measured'; const s = r.shots[i]; const said = r.said[i] || {}; if (!s) return 'not measured'; if (s.no) return `**no**: ${s.no}`; if (said.state === 'broken') return `**no**: ${said.why}`; const m = model && model.shots[i]; const n = m && m.small ? apart(s.small, m.small) : null;
    return `${n === null ? 'a picture, with nothing to compare it to' : n > SAME ? '**another picture**' : 'drawn'}${n === null || r === model ? '' : ` (${n})`}, ${s.ms} ms${said.why ? `; its line says: ${said.why}` : ''}`; };
  const row = (l) => `| ${l.map((x) => String(x).replace(/\|/g, '/')).join(' | ')} |`; const by = names.map((n) => all.find((r) => r.name === n)); const facts = [...new Set(by.flatMap((r) => Object.keys((r && r.has) || {})))];
  return [row(['shot', ...names]), row(['---', ...names.map(() => '---')]), ...shots.map((s, i) => row([s, ...by.map((r) => cell(r, i))])), '', `(n): how far from "${names[0]}", 0 to 255, where it differs the most; over ${SAME}, look at the two pictures. Each at the middle of its shot.`, '',
    row(['the browser has', ...names]), row(['---', ...names.map(() => '---')]), ...['secure', ...facts].map((f) => row([f === 'secure' ? 'a secure address' : f, ...by.map((r) => (!r || !r.has ? '?' : (f === 'secure' ? r.secure : r.has[f]) ? 'yes' : 'NO'))])), '',
    ...by.flatMap((r, i) => [`- **${names[i]}**: ${r ? [r.what, r.film, r.card && `it draws with ${r.card}`, r.agent && (/(?:Chrome|Version)\/[\d.]+/.exec(r.agent) || [''])[0], r.not && `NOT MEASURED: ${r.not}`, r.frame && `in a frame: ${r.frame}`, r.slow, r.seconds && `${r.seconds} s`].filter(Boolean).join('; ') : 'NOT MEASURED'}`, ...(r ? r.faults.map((f) => `  - its check says: ${f}`) : [])]), ''].join('\n');
}

async function main(out) {
  fs.mkdirSync(out, { recursive: true }); const film = await made(); const host = http.createServer((_, res) => { res.writeHead(200, { 'content-type': 'text/html; charset=utf-8' }).end(HOST); }); await new Promise((r) => { host.listen(0, '127.0.0.1', r); }); const at = `http://127.0.0.1:${host.address().port}/`;
  const C = ['Chromium, here', 'Chromium, network', 'Chromium without what Safari lacks']; const F = ['Safari, here', 'Safari, network']; const names = [...C, ...F]; const all = [];
  const show = () => { fs.writeFileSync(path.join(out, 'rounds.json'), JSON.stringify(all.map((r) => ({ ...r, shots: r.shots.map(({ small, ...s }) => s) })), null, 1)); const t = table(all, names); fs.writeFileSync(path.join(out, 'table.md'), t); return t; }; const keep = (r) => { if (!all.some((x) => x.name === r.name)) all.push(r); show(); };
  const on = (l, name, url, ...more) => (url ? l.push([name, url, ...more]) : keep({ name, not: 'this computer has no address on a network', shots: [], faults: [], said: [] }));
  const rounds = /** @type {any[]} */ ([]); on(rounds, C[0], film.mine); on(rounds, C[1], film.network); on(rounds, C[2], film.mine, true); const theirs = /** @type {any[]} */ ([]); on(theirs, F[0], film.mine); on(theirs, F[1], film.network);
  setTimeout(() => { console.log(`No more time: what is below was measured before.\n${show()}`); process.exit(0); }, 18 * 60e3).unref();      // the workflow's own limit is 20 minutes, and would leave no table
  // Safari first: it is what this is for, and the time is counted. What it is compared to comes after.
  if (process.platform === 'darwin') await safari(theirs, at, out, keep); else for (const [name] of theirs) keep({ name, not: 'no Safari on this computer', shots: [], faults: [], said: [] });
  const plan = path.join(out, 'plan.json'); fs.writeFileSync(plan, JSON.stringify({ out, data: path.join(film.data, 'electron'), rounds, host: at, name: film.here, noGpu: !!process.env.LOL_TRIAL_NO_GPU })); const env = { ...process.env }; delete env.ELECTRON_RUN_AS_NODE;
  const code = await new Promise((r) => { const p = spawn(require('electron'), [ME, '--witness', plan], { env, stdio: 'inherit' }); const t = setTimeout(() => p.kill(), 8 * 60e3); p.on('error', (e) => r(words(e))); p.on('exit', (c) => { clearTimeout(t); r(c); }); });
  const seen = path.join(out, 'witness.json'); for (const r of fs.existsSync(seen) ? JSON.parse(fs.readFileSync(seen, 'utf8')) : []) keep(r); for (const [name] of rounds) keep({ name, not: `Electron ended before (${code})`, shots: [], faults: [], said: [] });
  console.log(show()); host.close(); film.end(); setTimeout(() => process.exit(0), 500).unref();
}

if (process.versions.electron && process.argv.includes('--witness')) witness(JSON.parse(fs.readFileSync(process.argv[process.argv.indexOf('--witness') + 1], 'utf8')));
else main(path.resolve(process.argv[2] || 'safari-out')).catch((e) => { console.log('STOPPED', (e && e.stack) || e); process.exit(1); });
