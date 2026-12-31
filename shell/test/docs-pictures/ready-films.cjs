// The ready-made films of LOL Motion (assets/films, renderer/chat/projects/film-ready.mjs), drawn by the film's own page, on the processor, with
// no window on the screen. It says what each film's check found, and:
//   npx electron test/docs-pictures/ready-films.cjs cards                        writes assets/films/<id>/card.webp again (the shot and the moment are in CARDS)
//   npx electron test/docs-pictures/ready-films.cjs <a folder> [en|fr|other] [id,id…]   a contact sheet a film: each shot at three moments ('other': another subject, longer words, ready-other.json)
// From shell/, with ELECTRON_RUN_AS_NODE unset.
process.on('uncaughtException', (e) => { console.log('STOPPED', e && e.stack || e); process.exit(1); });
const { app, BrowserWindow } = require('electron'); const http = require('http'); const fs = require('fs'); const os = require('os'); const path = require('path'); const { pathToFileURL } = require('url');
const SHELL = path.join(__dirname, '..', '..'); const LIB = path.join(SHELL, 'assets', 'agent-page'); const FILMS = path.join(SHELL, 'assets', 'films');
const given = process.argv.slice(process.argv.findIndex((x) => /ready-films\.cjs$/.test(x)) + 1); const cards = given[0] === 'cards'; const words = cards ? 'en' : given[1] || 'en'; const only = ((cards ? given[1] : given[2]) || '').split(',').filter(Boolean); const at = !cards && given[3] ? given[3].split(',').map(Number) : null;
/** The moment of each film's small picture, in its seconds. */ const CARDS = JSON.parse(fs.readFileSync(path.join(__dirname, 'ready-cards.json'), 'utf8'));
app.disableHardwareAcceleration(); app.commandLine.appendSwitch('disable-gpu'); app.commandLine.appendSwitch('enable-unsafe-swiftshader');
const data = fs.mkdtempSync(path.join(os.tmpdir(), 'lol-ready-films-')); app.setPath('userData', data); app.on('window-all-closed', () => {});
const TYPE = { '.html': 'text/html; charset=utf-8', '.mjs': 'text/javascript', '.json': 'application/json', '.ttf': 'font/ttf' };
app.whenReady().then(async () => {
  const M = await import(pathToFileURL(path.join(SHELL, 'renderer/chat/projects/film-ready.mjs')).href); const read = async (/** @type {string} */ rel) => fs.readFileSync(path.join(FILMS, rel), 'utf8').replace(/\r\n/g, '\n');
  const other = words === 'other' ? JSON.parse(fs.readFileSync(path.join(__dirname, 'ready-other.json'), 'utf8')) : null; let files = new Map(); let wrong = 0;
  const srv = http.createServer((q, r) => { const p = decodeURIComponent(new URL(String(q.url), 'http://x').pathname); const own = files.get(p === '/' ? 'index.html' : p.slice(1)); if (own !== undefined) { r.writeHead(200, { 'content-type': TYPE[path.extname(p) || '.html'], 'cache-control': 'no-store' }).end(own); return; } fs.readFile(path.join(LIB, path.basename(p)), (e, b) => { if (e) r.writeHead(404).end(); else r.writeHead(200, { 'content-type': TYPE[path.extname(p)] || 'application/octet-stream' }).end(b); }); });
  await new Promise((k) => { srv.listen(0, '127.0.0.1', () => k(null)); }); const { port } = srv.address();
  for (const id of M.READY) {
    if ((only.length && !only.includes(id)) || !fs.existsSync(path.join(FILMS, id, 'film.json'))) continue; const from = Date.now();
    ({ files } = await M.readyFilm(id, words === 'fr' ? 'fr' : 'en', read)); if (other) for (const [s, l] of Object.entries(other[id])) files.set(`shots/${s}/shot.mjs`, M.withWords(files.get(`shots/${s}/shot.mjs`), l));
    if (/"style": "matiere"/.test(files.get('film.json'))) files.set('film.json', files.get('film.json').replace('"width": 1920, "height": 1080', '"width": 640, "height": 360'));      // matter and light, on the processor: nine times less to draw, and the same picture
    const w = new BrowserWindow({ show: false, width: 900, height: 700, webPreferences: { backgroundThrottling: false } }); const said = []; w.webContents.on('console-message', (e) => { if (e.level === 'error') said.push(e.message.slice(0, 300)); });
    const js = (/** @type {string} */ s) => w.webContents.executeJavaScript(`(async () => { ${s} })()`, true); await w.loadURL(`http://127.0.0.1:${port}/`);
    const f = await js(`for (let i = 0; i < 3000 && !window.lolFilm; i += 1) await new Promise((k) => setTimeout(k, 20)); if (!window.lolFilm) return null; ${cards || at ? '' : 'await lolFilm.checked;'} return { faults: lolFilm.faults, seconds: lolFilm.seconds, shots: lolFilm.shots.map(({ name, seconds, start }) => ({ name, seconds, start })) };`);
    if (!f) { wrong += 1; console.log(id, 'NOT DRAWN', said.join(' | ')); w.destroy(); continue; }
    wrong += f.faults.length; const picture = (/** @type {number[]} */ times, /** @type {number} */ W, /** @type {number} */ C, /** @type {string} */ type, /** @type {number} */ q) => js(`const T = ${JSON.stringify(times)}; let c = null, g = null, H = 0; for (let i = 0; i < T.length; i += 1) { const p = await lolFilm.at(T[i]); if (!c) { H = Math.round(${W} * p.height / p.width); c = document.createElement('canvas'); c.width = ${W * C}; c.height = H * Math.ceil(T.length / ${C}); g = c.getContext('2d'); g.imageSmoothingQuality = 'high'; } g.drawImage(p, (i % ${C}) * ${W}, Math.floor(i / ${C}) * H, ${W}, H); } return c.toDataURL('${type}', ${q});`);
    const url = cards ? await picture([CARDS[id]], 320, 1, 'image/webp', 0.82) : await picture(at || f.shots.flatMap((s) => [Math.min(1, s.seconds * 0.35), s.seconds * 0.62, s.seconds - 0.35].map((t) => s.start + t)), 640, 3, 'image/jpeg', 0.86);
    const b = Buffer.from(url.split(',')[1], 'base64'); const out = cards ? path.join(FILMS, id, 'card.webp') : path.join(path.resolve(given[0]), `${id}${words === 'en' ? '' : `-${words}`}${at ? '-at' : ''}.jpg`); fs.mkdirSync(path.dirname(out), { recursive: true }); fs.writeFileSync(out, b);
    console.log(`${id} ${words}: ${f.shots.length} shots, ${f.seconds.toFixed(1)} s, ${b.length} bytes, ${((Date.now() - from) / 1000).toFixed(0)} s to draw, ${f.faults.length} faults${f.faults.map((x) => `\n    ${x}`).join('')}${said.filter((x) => !f.faults.includes(x)).map((x) => `\n    console: ${x}`).join('')}`); w.destroy();
  }
  srv.close(); app.exit(wrong ? 1 : 0);
}).catch((e) => { console.log('STOPPED', e && e.stack || e); app.exit(1); });
app.on('quit', () => { try { fs.rmSync(data, { recursive: true, force: true }); } catch { /* the system's own cleaning takes it */ } });
