// How fast this computer draws a film with matter and light (FILM_CRAFT_PLAN; the style `matiere`): electron test/film-pace.cjs
// It opens three shots of the film library, with no window on the screen, and prints one line: the card WebGL draws on, the milliseconds a
// picture costs at 1920 x 1080 and at half, the size the player would choose, and the seconds an .mp4 of 6 s takes. It judges nothing: a
// processor that draws in a card's place (GitHub's computers) says "SwiftShader" or "Paravirtual", and its figures are not a person's Mac's.
const { app, BrowserWindow } = require('electron'); const http = require('node:http'); const fs = require('node:fs'); const os = require('node:os'); const path = require('node:path');
const LIB = path.join(__dirname, '..', 'assets', 'agent-page'); const data = fs.mkdtempSync(path.join(os.tmpdir(), 'lol-film-pace-')); app.setPath('userData', data);
const FILM = `import { film } from '/lol-motion.mjs'; import { style } from '/lol-styles.mjs'; import { stage, spring, around, breathe } from '/lol-stage.mjs';
const k = style('matiere'); const petals = (p) => around(7, { kind: 'ball', at: [0, 0.3 * p, 0], size: [0.13 * p + 0.001, 0.24 * p + 0.001, 0.05], color: 'c', matter: 'clay' }, { at: [0, 1.75, 0.02] });
const shots = stage([
  { name: 'flower', seconds: 2, ground: '#12324a', size: 'close', to: 'medium', leave: 'up', words: [{ say: 'it opens', on: 'floor', at: 0.3 }], things: (t) => ({ pot: { kind: 'cone', at: [0, 0.35, 0], size: [0.34, 0.35, 0.48], round: 0.03, color: 'a', matter: 'clay' }, stem: { kind: 'tube', at: [0, 1.2, 0], size: [0.035, 0.5, 0.035], color: 'd', matter: 'clay' }, flower: petals(spring(t, 0.2, 1, 0.45)) }) },
  { name: 'metal', seconds: 2, ground: 'night', size: 'close', mirror: 0.3, leave: 'in', words: [{ say: 'chrome', on: 'wall', at: 0.2 }], things: (t) => ({ it: [0, 1, 2, 3].map((i) => ({ kind: 'ball', at: [i * 0.5 - 0.75, 0.6 + 0.1 * breathe(t, i), 0], size: 0.36, matter: 'chrome', meld: 0.3 })) }) },
  { name: 'glass', seconds: 2, ground: 'day', size: 'medium', words: [{ say: 'the end', on: 'caption', at: 0.2 }], things: (t) => ({ it: [{ kind: 'box', at: [0, 0.6, 0], size: [0.6, 0.6, 0.2], round: 0.1, matter: 'glass', color: 'b', turn: [0, 30 * t, 0] }, { kind: 'ring', at: [0, 0.8, -0.6], size: [0.6, 0, 0.1], color: 'a' }] }) },
], { width: 1920, height: 1080, hex: k.hex });
const f = await film({ title: 'pace', style: k, width: 1920, height: 1080, shots, bare: true }); await f.checked;
const time = async (n, playing) => { const ms = []; for (let i = 0; i < n; i += 1) { const t = performance.now(); await f.at(f.seconds * (i + 0.5) / n, playing); ms.push(performance.now() - t); } return ms.sort((x, y) => x - y)[n >> 1]; };
const gl = document.createElement('canvas').getContext('webgl2'); const info = gl.getExtension('WEBGL_debug_renderer_info'); const card = gl.getParameter(info ? info.UNMASKED_RENDERER_WEBGL : gl.RENDERER);
const whole = await time(9); const play = await time(9, true); const m = performance.now(); const mp4 = await f.make(); const made = (performance.now() - m) / 1000;
window.said = { card, faults: f.faults, msWhole: Math.round(whole), msPlaying: Math.round(play), msPerMillionPoints: +globalThis.lolPace.ms.toFixed(1), mp4Seconds: +made.toFixed(1), mp4MB: +(mp4.size / 1e6).toFixed(1), filmSeconds: f.seconds };`;
app.whenReady().then(async () => {
  const page = '<!doctype html><html lang="en"><meta charset="utf-8"><body><script type="module" src="/pace.mjs"></script></body></html>';
  const srv = http.createServer((q, r) => { const p = new URL(String(q.url), 'http://x').pathname; const js = { 'content-type': 'text/javascript' }; if (p === '/') { r.writeHead(200, { 'content-type': 'text/html' }).end(page); return; } if (p === '/pace.mjs') { r.writeHead(200, js).end(FILM); return; } fs.readFile(path.join(LIB, path.basename(p)), (e, b) => { if (e) r.writeHead(404).end(); else r.writeHead(200, js).end(b); }); });
  await new Promise((k) => { srv.listen(0, '127.0.0.1', () => k(null)); }); const { port } = /** @type {any} */ (srv.address());
  const w = new BrowserWindow({ show: false, width: 700, height: 500, webPreferences: { backgroundThrottling: false } }); /** @type {string[]} */ const errors = []; w.webContents.on('console-message', (e) => { if (e.level === 'error') errors.push(e.message.slice(0, 400)); });
  await w.loadURL(`http://127.0.0.1:${port}/`); let said = null; const until = Date.now() + 15 * 60000;
  while (!said && !errors.length && Date.now() < until) { await new Promise((k) => setTimeout(k, 300)); said = await w.webContents.executeJavaScript('window.said || null'); }
  console.log(`[film-pace] ${JSON.stringify(said || { failed: errors[0] || 'no answer in 15 minutes' })}`); srv.close(); app.exit(said ? 0 : 1);
}).catch((e) => { console.log(`[film-pace] ${e}`); app.exit(1); });
app.on('quit', () => { try { fs.rmSync(data, { recursive: true, force: true }); } catch { /* the system's own cleaning takes it */ } });
