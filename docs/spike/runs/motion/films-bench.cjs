// The films' bench (MOTION_IDEAS_PLAN step 0): one sentence of films-bench.json, one film, made by the real client as a person gets it. The sentence is
// typed in LOL Motion, the table is given in its own box, Make the film is pressed; the agent, the film's check, the look and its corrections do the rest.
//
//   npm --prefix shell run build
//   node docs/spike/runs/motion/films-bench.cjs <plateau|tableau|poeme|cuisine> <name of this draw> --farm <host:self port> --sidecar <a folder with python/> --out <folder> [--style id] [--pasted] [--cpu] [--mp4] [--cdp 9481]
//   node docs/spike/runs/motion/films-bench.cjs count <out>/<name of a draw>      the words and the figures of a film that is made
//
// Each film has a client of its own, on a profile that is thrown away: no film knows the one before. Kept in <out>/<name>: the film's folder (film), and as it was when every shot was drawn for the first time (first), film.jpg (six moments a
// shot, taken from the page that plays in the client, so the charts are in it), shot-N.jpg (each shot near its end, larger), run.json (times, the check, the look), chat.txt. Nothing else is pressed: the style, the
// colours and the length are those of the form (--style changes the first). --pasted leaves the table in the sentence. --cpu draws on the processor.
// Not the whole client: a stand-in answers in place of Open WebUI, which LOL Motion does not use. LOL_DSH_DIR: the coding agent's runtime.
process.on('uncaughtException', (e) => { console.log('STOPPED', e && e.stack || e); process.exit(1); });
const fs = require('fs'); const http = require('http'); const os = require('os'); const path = require('path'); const { pathToFileURL } = require('url'); const { spawn, execFileSync } = require('child_process');
const SHELL = path.resolve(__dirname, '..', '..', '..', '..', 'shell'); const { connect } = require(path.join(SHELL, 'test', 'chat-harness', 'cdp.js'));
const B = JSON.parse(fs.readFileSync(path.join(__dirname, 'films-bench.json'), 'utf8')); const [id, name] = process.argv.slice(2); const has = (n) => process.argv.includes(`--${n}`); const arg = (n, or = '') => (has(n) ? process.argv[process.argv.indexOf(`--${n}`) + 1] : or);
const CDP = Number(arg('cdp', '9481')); const MOST_MS = Number(arg('minutes', '20')) * 60000; const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const get = (url) => new Promise((ok, no) => { http.get(url, (r) => { let b = ''; r.on('data', (c) => { b += c; }); r.on('end', () => { try { ok(JSON.parse(b)); } catch (e) { no(e); } }); }).on('error', no); });
const load = (...p) => import(pathToFileURL(path.join(SHELL, ...p)).href);

// ---- the client ---------------------------------------------------------------------------------------------------------------
/** What answers in place of Open WebUI: its health, and nothing else. */
const STAND_IN = 'import sys, http.server\nport = int(sys.argv[sys.argv.index("--port") + 1])\nclass H(http.server.BaseHTTPRequestHandler):\n    def do_GET(self):\n        self.send_response(200); self.send_header("content-type", "application/json"); self.end_headers(); self.wfile.write(b"{\\"status\\": true}")\n    def do_POST(self):\n        self.send_response(404); self.end_headers()\n    def log_message(self, *a):\n        pass\nhttp.server.ThreadingHTTPServer(("127.0.0.1", port), H).serve_forever()\n';
async function start() {
  const [host, port] = arg('farm').split(':'); const snap = await get(`http://${host}:${port}/lol/self`); const people = (snap.usage || {}).clients;
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'LlmOnLan-')); const ud = path.join(root, 'userData'); fs.mkdirSync(path.join(root, 'work'), { recursive: true }); fs.mkdirSync(path.join(ud, 'logs'), { recursive: true });
  fs.writeFileSync(path.join(ud, 'shell-settings.json'), JSON.stringify({ autoUpdate: false, launchAtLogin: false, autoScan: false, theme: 'light', manualPeers: [`${host}:${port}`], selectedFarmId: snap.id, knownFarms: { [snap.id]: host } }));
  fs.writeFileSync(path.join(ud, 'logs', 'serve'), STAND_IN); const box = path.resolve(arg('sidecar'));
  const env = { ...process.env, LOL_FED_GROUP: '239.255.43.97', LOL_FED_PORT: '42197', LOL_FED_HTTP_PORT: port, LOL_SIDECAR_CMD: path.join(box, 'python', process.platform === 'win32' ? 'python.exe' : 'bin/python3') }; delete env.ELECTRON_RUN_AS_NODE; delete env.LOL_ENDPOINT;
  const child = spawn(require(path.join(SHELL, 'node_modules', 'electron')), ['-r', path.join(SHELL, 'test', 'docs-pictures', 'quiet.cjs'), SHELL, `--user-data-dir=${ud}`, `--remote-debugging-port=${CDP}`, '--disable-features=CalculateNativeWinOcclusion', '--disable-renderer-backgrounding', '--disable-backgrounding-occluded-windows', ...(has('cpu') ? ['--disable-gpu', '--enable-unsafe-swiftshader'] : [])], { env, cwd: path.join(root, 'work'), stdio: 'ignore' });
  return { child, root, people };
}
async function stop({ child, root }) { try { if (process.platform === 'win32') execFileSync('taskkill', ['/PID', String(child.pid), '/T', '/F'], { stdio: 'ignore' }); else child.kill(); } catch { /* gone */ } await sleep(1500); try { fs.rmSync(root, { recursive: true, force: true, maxRetries: 10, retryDelay: 500 }); } catch (e) { console.log('left behind:', root, e.code); } }

/** Where a thing is, when a person could press it: seen, and nothing over it. Runs in the page. */
const WHERE = (s, x) => { for (const e of document.querySelectorAll(s)) { if (x && !e.textContent.trim().includes(x)) continue; e.scrollIntoView({ block: 'nearest' }); const r = e.getBoundingClientRect(); if (r.width < 3 || r.height < 3) continue; const top = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2); if (top && (e.contains(top) || top.contains(e))) return [r.x + r.width / 2, r.y + r.height / 2]; } return null; };
function hands(send) {
  const ev = async (fn, ...args) => { const r = await send('Runtime.evaluate', { expression: `(${fn})(...${JSON.stringify(args)})`, awaitPromise: true, returnByValue: true, userGesture: true }); if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception ? r.exceptionDetails.exception.description : r.exceptionDetails.text); return r.result.value; };
  const until = async (fn, ms, ...args) => { const end = Date.now() + ms; let last; while (Date.now() < end) { try { last = await ev(fn, ...args); if (last) return last; } catch (e) { last = String(e.message); } await sleep(200); } throw new Error(`waited ${ms} ms for ${String(fn).slice(0, 120)} ${JSON.stringify(args)}: ${JSON.stringify(last)}`); };
  const click = async (sel, text = '') => { const [x, y] = await until(WHERE, 8000, sel, text); for (const type of ['mouseMoved', 'mousePressed', 'mouseReleased']) await send('Input.dispatchMouseEvent', { type, x, y, button: type === 'mouseMoved' ? 'none' : 'left', clickCount: 1 }); await sleep(250); };
  return { ev, until, click, type: async (text) => { await send('Input.insertText', { text }); await sleep(200); } };
}
/** The film's own page, a frame in the client's. */
async function filmPage() {
  const t = (await get(`http://127.0.0.1:${CDP}/json`)).find((x) => x.type === 'iframe' && /^http:\/\/(127\.0\.0\.1|localhost):\d+\//.test(x.url)); if (!t) throw new Error('no page plays');
  const ws = new WebSocket(t.webSocketDebuggerUrl); let n = 0; const wait = new Map(); await new Promise((ok, no) => { ws.onopen = ok; ws.onerror = no; }); ws.onmessage = (e) => { const m = JSON.parse(String(e.data)); const p = wait.get(m.id); if (p) { wait.delete(m.id); if (m.error) p[1](new Error(JSON.stringify(m.error))); else p[0](m.result); } };
  return hands((method, params = {}) => new Promise((ok, no) => { n += 1; wait.set(n, [ok, no]); ws.send(JSON.stringify({ id: n, method, params })); }));
}

// ---- one film -----------------------------------------------------------------------------------------------------------------
async function film() {
  const A = B.asks[id]; const out = path.resolve(arg('out'), name); fs.rmSync(out, { recursive: true, force: true }); fs.mkdirSync(out, { recursive: true }); const c = await start(); const run = { id, name, started: new Date().toString().slice(0, 24), style: arg('style', 'affiche'), pasted: has('pasted'), cpu: has('cpu'), people: c.people, seconds: 0, first: 0, log: [], ended: '' };
  const keep = () => fs.writeFileSync(path.join(out, 'run.json'), JSON.stringify(run, null, 1));
  try {
    const cdp = await connect({ port: CDP, match: /renderer[\\/]index\.html/, timeoutMs: 60000 }); await cdp.send('Emulation.setFocusEmulationEnabled', { enabled: true }); const w = hands(cdp.send); const picture = async (f) => fs.writeFileSync(path.join(out, f), Buffer.from((await cdp.send('Page.captureScreenshot', { format: 'jpeg', quality: 80 })).data, 'base64'));
    await w.until(() => window.LolChat && document.querySelector('#status-dot.ready') && 1, 150000); await w.click('.viewseg-btn[data-view="motion"]'); await w.until(() => document.querySelector('.film-home:not([hidden]) .film-about') && 1, 20000); run.lang = await w.ev(() => navigator.language);
    await w.click('.film-about'); await w.type(A.say + (A.table && has('pasted') ? `\n\n${B.table}` : ''));
    if (A.table && has('pasted')) { await w.until(() => document.querySelector('.film-table-offer:not([hidden])') && 1, 5000); for (run.left = 0; run.left < 5 && await w.ev(() => !document.querySelector('.film-table-offer').hidden); run.left += 1) await w.click('.film-table-leave'); }   // a row with one cell only cuts the table in two: an offer for each part
    if (A.table && !has('pasted')) {
      await w.click('.film-table-give'); await w.click('.film-table-paste'); await w.type(B.table); run.told = await w.until(() => { const g = document.querySelector('.film-table-goes'); return g && !g.hidden && document.querySelector('.film-table-line').textContent; }, 5000); await picture('table.jpg');
      await w.click('dialog .chat-dialog-ok'); await w.until(() => document.querySelector('.film-table-list li') && 1, 5000);
    }
    if (run.style !== 'affiche') await w.click(`.film-styles [data-id="${run.style}"]`); await picture('asked.jpg'); await w.click('.film-make'); const t0 = Date.now(); const at = () => Math.round((Date.now() - t0) / 1000);
    const copy = async (x, to) => fs.cpSync(await w.ev(async (p) => (await window.LolChat.app.projects.path(p)).path, x.projectId), path.join(out, to), { recursive: true, filter: (f) => !/[\\/](\.git|node_modules)([\\/]|$)/.test(f) });
    const state = () => w.ev(() => { const d = window.LolChat.debug.film; const x = d && d.state(); return x && { ...x, panel: [...document.querySelectorAll('.film-shot')].map((e) => e.innerText.replace(/\s+/g, ' ').slice(0, 400)), unsaid: [...document.querySelectorAll('.film-unsaid-one')].map((e) => e.textContent) }; }).catch(() => null);
    const over = (s) => s && s.film && s.film.shots.length && !s.busy && !s.looking && !s.owed && !s.rests && s.checked && !s.jobs.some((j) => j[1] !== 'failed') && s.states.every((y) => y[1] !== 'todo'); let s = null; let last = '';
    while (Date.now() - t0 < MOST_MS) {
      const now = await state(); if (now) s = now;
      if (s) { const line = { busy: !!s.busy, looking: !!s.looking, left: s.owed ? [s.owed.left, s.owed.mend] : 0, rests: !!s.rests, checked: !!s.checked, states: s.states.map((y) => y[1]).join(' '), faults: s.faults }; const k = JSON.stringify(line); if (k !== last) { run.log.push({ at: at(), ...line }); last = k; keep(); } if (!run.drawn && line.states && !/busy|todo/.test(line.states)) { run.drawn = at(); await copy(s, 'first').catch((e) => { run.noFirst = String(e.message); }); } if (!run.first && s.checked && !s.busy && s.states.length) { run.first = at(); run.atFirst = { states: s.states, faults: s.faults }; } }
      if (at() > 8 && over(s)) { const t = at(); await sleep(5000); if (over(await state())) { run.seconds = t; run.ended = 'made'; break; } }
      await sleep(1000);
    }
    if (!run.ended) { run.seconds = at(); run.ended = 'not ended in time'; } await picture('client.jpg');
    Object.assign(run, { look: s && s.look, says: s && s.says, back: s && s.back, faults: s && s.faults, states: s && s.states, panel: s && s.panel, unsaid: s && s.unsaid, shots: s && s.film && s.film.shots, tables: s && s.tables }); keep();
    if (s && s.projectId) await copy(s, 'film');
    const talk = await w.ev(() => [...document.querySelectorAll('#lolchat .chat-msg')].map((m) => `${m.className.includes('user') ? 'YOU' : 'AGENT'}: ${m.textContent.trim().slice(0, 20000)}`)); fs.writeFileSync(path.join(out, 'chat.txt'), talk.join('\n\n')); run.turns = talk.filter((x) => x.startsWith('YOU')).length; keep();
    const f = await filmPage(); run.film = await f.until(() => window.lolFilm && { seconds: lolFilm.seconds, shots: lolFilm.shots.map(({ name: n, seconds, start: from }) => ({ name: n, seconds, start: from })), faults: lolFilm.faults }, 20000); keep();
    // Six moments a shot, twelve when the film has one or two: a turn cannot be told from a squash on three.
    const many = run.film.shots.length < 3 ? 12 : 6; const times = run.film.shots.flatMap((x) => Array.from({ length: many }, (_, i) => x.start + x.seconds * (i + 0.5) / many));
    const url = await f.ev(async (T, C, W) => { let k = null; let g = null; let H = 0; for (let i = 0; i < T.length; i += 1) { const p = await lolFilm.at(T[i]); if (!k) { H = Math.round(W * p.height / p.width); k = document.createElement('canvas'); k.width = W * C; k.height = H * Math.ceil(T.length / C); g = k.getContext('2d'); } const x = (i % C) * W; const y = Math.floor(i / C) * H; g.imageSmoothingQuality = 'high'; g.drawImage(p, x, y, W, H); g.fillStyle = '#000'; g.fillRect(x, y, 46, 18); g.fillStyle = '#fff'; g.font = '13px sans-serif'; g.textAlign = 'left'; g.textBaseline = 'alphabetic'; g.fillText(T[i].toFixed(1), x + 5, y + 14); } return k.toDataURL('image/jpeg', 0.86); }, times, many === 12 ? 4 : 6, many === 12 ? 560 : 420);
    fs.writeFileSync(path.join(out, 'film.jpg'), Buffer.from(url.split(',')[1], 'base64'));
    for (const [i, x] of run.film.shots.entries()) fs.writeFileSync(path.join(out, `shot-${i + 1}.jpg`), Buffer.from((await f.ev(async (T) => { const p = await lolFilm.at(T); const k = document.createElement('canvas'); k.width = 1280; k.height = Math.round(1280 * p.height / p.width); k.getContext('2d').drawImage(p, 0, 0, k.width, k.height); return k.toDataURL('image/jpeg', 0.88); }, x.start + x.seconds * 0.75)).split(',')[1], 'base64'));
    if (has('mp4')) { const n = await f.ev(async () => { const from = performance.now(); window.lolBench = new Uint8Array(await (await lolFilm.make()).arrayBuffer()); return [window.lolBench.length, performance.now() - from]; }); let all = Buffer.alloc(0); for (let i = 0; i < n[0]; i += 3e6) all = Buffer.concat([all, Buffer.from(await f.ev((a, b) => { const x = window.lolBench.slice(a, b); let t = ''; for (let j = 0; j < x.length; j += 8192) t += String.fromCharCode.apply(null, x.subarray(j, j + 8192)); return btoa(t); }, i, i + 3e6), 'base64')]); fs.writeFileSync(path.join(out, 'film.mp4'), all); run.mp4 = Math.round(n[1] / 1000); }
  } catch (e) { run.ended = run.ended || 'the bench failed'; run.error = String(e.stack || e).slice(0, 900); console.log('ERROR', run.error); } finally { keep(); await stop(c); }
  console.log(`${id} ${name}: ${run.ended}, ${run.first} s then ${run.seconds} s, ${(run.states || []).length} shots (${(run.states || []).map((x) => x[1]).join(' ')}), ${(run.turns || 0)} messages, faults ${JSON.stringify(run.faults)}, look: ${run.look}`);
}

// ---- the count ----------------------------------------------------------------------------------------------------------------
/** The words that must be there, letter for letter (only the two apostrophes and the spaces are the same), and every figure on screen that the sentence and the table do not give. */
async function count(dir) {
  const run = JSON.parse(fs.readFileSync(path.join(dir, 'run.json'), 'utf8')); const A = B.asks[run.id]; const { wordsIn } = await load('renderer', 'chat', 'projects', 'film-words.mjs'); const { chartOf } = await load('assets', 'agent-page', 'lol-chart.mjs'); const plain = (x) => String(x).replace(/[’ʼ]/g, "'").replace(/[\s\u00a0\u202f]+/g, ' ').trim();
  const rows = B.table.split('\n').slice(1).map((l) => l.split(';')); const table = { id: 'table-1', columns: [{ name: 'Mois', kind: 'date' }, { name: 'Entrées', kind: 'number' }, { name: 'Prêts', kind: 'number' }], rows: rows.map(([m, a, b]) => [m, a === '' ? null : Number(a), b === '' ? null : Number(b)]) };
  const seen = []; for (const s of run.shots || []) { if (s.chart) { const d = chartOf(s.chart, table, { lang: 'fr', fr: true, seconds: Number(s.seconds) }); seen.push({ id: s.id, chart: s.chart, title: d.title, figure: d.figure, wrong: d.broken || d.nothing || '', rows: (d.rows || []).length, notes: d.notes, texts: [d.title || ''] }); continue; } let p = null; try { p = wordsIn(fs.readFileSync(path.join(dir, 'film', 'shots', s.id, 'shot.mjs'), 'utf8')); } catch { /* no program */ } seen.push({ id: s.id, maker: s.maker || '', seconds: s.seconds, texts: p ? p.words.map((x) => x.text) : ['?'], more: p ? p.more : '?' }); }
  const all = seen.flatMap((x) => x.texts).map(plain); const joined = plain(seen.flatMap((x) => x.texts).join(' ')); const kept = A.words.filter((x) => all.some((t) => t.includes(plain(x))) || joined.includes(plain(x)));
  const list = JSON.parse(fs.readFileSync(path.join(dir, 'film', 'film.json'), 'utf8')); console.log(`\n${run.name} (${run.id}, ${run.style}), the client's language ${run.lang}, the film's ${list.lang}: ${run.film ? run.film.seconds.toFixed(1) : '?'} s for ${A.seconds}; ${kept.length} of ${A.words.length} texts kept${kept.length < A.words.length ? `; not found in one piece: ${A.words.filter((x) => !kept.includes(x)).join(' | ')}` : ''}`);
  for (const x of seen) console.log(`  ${x.id} ${x.maker || ''} ${x.chart ? `CHART ${JSON.stringify(x.chart)} → “${x.title}”${x.figure ? `, ${x.figure.text} ${x.figure.of || ''}` : ''}, ${x.rows} rows ${x.wrong} ${(x.notes || []).join(' ')}` : `${JSON.stringify(x.texts)}${x.more ? ` and ${x.more} worked out` : ''}`}`);
  const extra = all.flatMap((t) => plain(t).match(/\d[\d ]*(?:,\d+)?/g) || []).map((x) => x.trim()); if (extra.length) console.log('  figures on screen, outside the charts:', extra.join(' | '));
  const drawn = run.log.find((x) => x.states && !/busy|todo/.test(x.states)); const talk = fs.existsSync(path.join(dir, 'chat.txt')) ? fs.readFileSync(path.join(dir, 'chat.txt'), 'utf8') : ''; const n = (re) => (talk.match(re) || []).length;
  console.log(`  all shots drawn at ${drawn ? drawn.at : '?'} s, finished at ${run.seconds} s (${run.ended}); corrections: ${n(/^YOU: The film checked itself/gm)} for the check, ${n(/^YOU: The farm's model looked/gm)} for the look; ${run.back || 'no file put back'}`);
  console.log('  the client says not given:', JSON.stringify(run.unsaid), '\n  faults the check ever said:', JSON.stringify([...new Set(run.log.flatMap((x) => x.faults))]), '\n  at the end:', JSON.stringify(run.faults));
}

if (id === 'count') count(path.resolve(name)).catch((e) => { console.log(e); process.exit(1); });
else if (!B.asks[id] || !name || !arg('farm') || !arg('sidecar') || !arg('out')) { console.log('usage: see the head of this file'); process.exit(2); }
else film().then(() => process.exit(0), (e) => { console.log('STOPPED', e); process.exit(1); });
