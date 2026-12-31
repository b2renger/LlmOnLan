// The cards of LOL Motion's styles (renderer/assets/motion/<style>.webp), drawn by the film library itself, on the processor, with no window
// on the screen: again whenever lol-subjects.mjs or lol-styles.mjs changes what they show. From shell/, with ELECTRON_RUN_AS_NODE unset:
//   npx electron test/docs-pictures/styles.cjs [a folder to write in, to look at them first]
// Not `matiere`: its card is a picture of a real film with matter and light, and shows no person.
process.on('uncaughtException', (e) => { console.log('STOPPED', e && e.stack || e); process.exit(1); });
const { app, BrowserWindow } = require('electron'); const http = require('http'); const fs = require('fs'); const os = require('os'); const path = require('path');
const LIB = path.join(__dirname, '..', '..', 'assets', 'agent-page'); const OUT = process.argv[2] ? path.resolve(process.argv[2]) : path.join(__dirname, '..', '..', 'renderer', 'assets', 'motion');
const data = fs.mkdtempSync(path.join(os.tmpdir(), 'lol-style-cards-')); app.setPath('userData', data);
const CARDS = `import { style, STYLE_NAMES } from '/lol-styles.mjs';
const out = {};
for (const name of STYLE_NAMES) if (name !== 'matiere') {
  const c = document.createElement('canvas'); c.width = 960; c.height = 540; const g = c.getContext('2d', { willReadFrequently: true });
  const k = style(name); const cam = { x: 480, zoom: 1 }; const place = name === 'neon' ? 'ville' : 'paysage';
  k.begin(g, 0.7, true); k.set(g, place, { cam });
  k.camera(g, cam, 1, () => { k.put(g, 'person', { top: 'a', legs: 'b', x: 330, y: 500, size: 330, pose: 'walk' }); k.put(g, 'robot', { x: 640, y: 500, size: 250 }); });
  k.front(g, place, { cam });
  const s = document.createElement('canvas'); s.width = 320; s.height = 180; const sg = s.getContext('2d'); sg.imageSmoothingQuality = 'high'; sg.drawImage(c, 0, 0, 320, 180);
  out[name] = s.toDataURL('image/webp', 0.82);
}
window.cards = out;`;
app.whenReady().then(async () => {
    const page = '<!doctype html><html lang="fr"><meta charset="utf-8"><script type="module" src="/cards.mjs"></script></html>';
    const srv = http.createServer((q, r) => {
        const p = new URL(String(q.url), 'http://x').pathname; const js = { 'content-type': 'text/javascript' };
        if (p === '/') r.writeHead(200, { 'content-type': 'text/html' }).end(page); else if (p === '/cards.mjs') r.writeHead(200, js).end(CARDS);
        else fs.readFile(path.join(LIB, path.basename(p)), (e, b) => { if (e) r.writeHead(404).end(); else r.writeHead(200, js).end(b); });
    });
    await new Promise((k) => { srv.listen(0, '127.0.0.1', () => k(null)); });
    const w = new BrowserWindow({ show: false, webPreferences: { backgroundThrottling: false } }); const errors = []; w.webContents.on('console-message', (e) => { if (e.level === 'error') errors.push(e.message); });
    await w.loadURL(`http://127.0.0.1:${srv.address().port}/`); let cards = null;
    for (let i = 0; i < 300 && !cards && !errors.length; i += 1) { cards = await w.webContents.executeJavaScript('window.cards || null'); if (!cards) await new Promise((k) => setTimeout(k, 200)); }
    if (cards) { fs.mkdirSync(OUT, { recursive: true }); for (const [n, u] of Object.entries(cards)) { const b = Buffer.from(u.split(',')[1], 'base64'); fs.writeFileSync(path.join(OUT, `${n}.webp`), b); console.log(n, b.length, 'bytes'); } } else console.log('NOT DRAWN:', errors[0] || 'no answer in a minute');
    srv.close(); app.exit(cards ? 0 : 1);
}).catch((e) => { console.log('NOT DRAWN:', e); app.exit(1); });
app.on('quit', () => { try { fs.rmSync(data, { recursive: true, force: true }); } catch { /* the system's own cleaning takes it */ } });
