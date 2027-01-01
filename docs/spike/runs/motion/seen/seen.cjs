// seen.cjs <library> <film folder> <tag> [moments a shot] [folder for pictures]: how much of the outline of each THING has the colour of what is behind it (FILM_THINGS_SEEN_PLAN step 0). One JSON line a thing and a moment.
// A thing is what one call of the shot draws: one k.put, one function of look.mjs, or k.shape and k.line written one after the other that lie on each other. Its inner edges do not count, nor what a later thing covers.
process.on('uncaughtException', (e) => { console.log('STOPPED', e && e.stack || e); process.exit(1); });
const { app, BrowserWindow } = require('electron'); const http = require('http'); const fs = require('fs'); const path = require('path');
const a = process.argv.slice(process.argv.findIndex((x) => /seen\.cjs$/.test(x)) + 1); app.setPath('userData', path.join(__dirname, 'ud-' + process.pid)); app.disableHardwareAcceleration(); app.commandLine.appendSwitch('enable-unsafe-swiftshader');
const T = { '.html': 'text/html; charset=utf-8', '.mjs': 'text/javascript', '.json': 'application/json' };
/** Runs in the page of the film, before it. */
function watch() {
  const W = 480; const FAR = 16; let H = 0; let on = false; let inside = false; Error.stackTraceLimit = 60;
  /** What was drawn, in its order: { n, thing (null: a place, or words), say }. @type {any[]} */ let pieces = []; /** @type {any[]} */ let things = []; let owner = null; let sites = {};
  const small = (c) => { const k = new OffscreenCanvas(W, H); const q = k.getContext('2d', { willReadFrequently: true }); q.imageSmoothingQuality = 'high'; q.drawImage(c, 0, 0, W, H); return q.getImageData(0, 0, W, H).data; };
  const lin = (v) => { v /= 255; return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; };
  const lab = (r, g, b) => { const R = lin(r), G = lin(g), B = lin(b); const l = Math.cbrt(0.4122214708 * R + 0.5363325363 * G + 0.0514459929 * B), m = Math.cbrt(0.2119034982 * R + 0.6806995451 * G + 0.1073969566 * B), s = Math.cbrt(0.0883024619 * R + 0.2817188376 * G + 0.6299787005 * B); return [0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s, 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s, 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s]; };
  const far = (A, i, B, j) => { const p = lab(A[i * 4], A[i * 4 + 1], A[i * 4 + 2]), q = lab(B[j * 4], B[j * 4 + 1], B[j * 4 + 2]); return 100 * Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]); };
  /** Where the shot called from: its line, and whether the call is the shot's own or one of its functions'. */
  const called = () => { const f = new Error().stack.split('\n').filter((l) => /\/(shot|look)\.mjs/.test(l)); const i = f.findIndex((l) => l.includes('/shot.mjs')); const at = /(\d+:\d+)\)?$/.exec(f[Math.max(0, i)] || ''); return { at: at ? at[1] : '?', fn: i > 0 ? (/at (?:\w+\.)?(\w+) /.exec(f[i - 1]) || ['', 'function'])[1] : '' }; };
  const around = (name, real, say) => function (g, ...r) {
    if (!on || inside || !g || !g.canvas) return real.call(this, g, ...r);
    inside = true; try {
      const c = g.canvas; if (!owner) { H = Math.round(W * c.height / c.width); owner = new Int32Array(W * H); pieces = [{ n: 0, thing: null, say: 'the ground' }]; } const n = pieces.length;
      if (!say) { const before = small(c); const out = real.call(this, g, ...r); const after = small(c); pieces.push({ n, thing: null, say: name }); for (let i = 0; i < W * H; i += 1) if (far(before, i, after, i) > 1) owner[i] = n; return out; }   // a place, or words
      const out = real.call(this, g, ...r); if (g.globalAlpha < 0.5) return out;
      const s = new OffscreenCanvas(c.width, c.height); const q = s.getContext('2d'); q.setTransform(g.getTransform()); try { real.call(this, q, ...r); } catch { return out; }
      const own = small(s); const mask = []; let left = false, right = false; for (let i = 0; i < W * H; i += 1) if (own[i * 4 + 3] > 128) { mask.push(i); const x = i % W; if (x < 3) left = true; if (x > W - 4) right = true; }
      const piece = { n, thing: null, say: say(r) }; pieces.push(piece); for (const i of mask) owner[i] = n;
      if (!mask.length || (left && right)) return out;   // from one side of the picture to the other: a place, not a thing
      const { at, fn } = called(); const last = things[things.length - 1]; const one = name === 'shape' || name === 'line'; let t = null;
      if (one && fn) t = things.find((x) => x.key === `${fn} ${at}`) || null;
      else if (one && last && last.direct) { let both = 0; for (const i of mask) both += last.mask[i]; if (both >= 0.1 * Math.min(mask.length, last.mask.reduce((x, y) => x + y, 0))) t = last; }
      if (!t) { const no = sites[at] = (sites[at] || 0) + 1; t = { key: one && fn ? `${fn} ${at}` : `${piece.say} ${at}${no > 1 ? `#${no}` : ''}`, first: n, direct: one && !fn, mask: new Uint8Array(W * H) }; things.push(t); }
      piece.thing = t; for (const i of mask) t.mask[i] = 1; return out;
    } finally { inside = false; } };
  /** After the frame, in the finished picture: the outline of each thing where nothing later covers it, and how far its colour is from the next ones, 3 points out. */
  globalThis.lolEnd = (c, marks) => { on = false; if (!owner) return []; const end = small(c); const rows = [];
    for (const t of things) { const hist = new Array(FAR + 1).fill(0); const by = {}; const on2 = {}; let edge = 0; const lost = [], kept = [];
      for (let y = 3; y < H - 3; y += 1) for (let x = 3; x < W - 3; x += 1) { const i = y * W + x; const p = pieces[owner[i]]; if (p.thing !== t) continue;
        for (const d of [1, -1, W, -W]) { if (pieces[owner[i + d]].thing === t) continue; let ok = true; for (const k of [1, 2, 3]) { const o = pieces[owner[i + k * d]]; if (o.thing === t || o.n > p.n) { ok = false; break; } } if (!ok) continue;
          const from = pieces[owner[i - d]].thing === t ? i - d : i; let most = 0; for (const k of [0, 1, 2, 3]) most = Math.max(most, far(end, from, end, i + k * d)); edge += 1; hist[Math.min(FAR, Math.floor(most))] += 1;
          (by[`${p.n - t.first + 1} ${p.say}`] ||= new Array(FAR + 1).fill(0))[Math.min(FAR, Math.floor(most))] += 1; if (most < 9) { lost.push(i); const b = pieces[owner[i + 3 * d]]; const w = b.thing ? b.thing.key : b.say; on2[w] = (on2[w] || 0) + 1; } else kept.push(i); break; } }
      const area = t.mask.reduce((x, y) => x + y, 0) / (W * H) * 100; rows.push({ key: t.key, area: +area.toFixed(2), edge, lost: lost.length, hist, by, on: on2 });
      if (marks) { const z = marks.canvas.width / W; for (const [l, col] of [[kept, '#00a000'], [lost, '#ff00ff']]) { marks.fillStyle = col; for (const i of l) marks.fillRect((i % W) * z, Math.floor(i / W) * z, z * 0.8, z * 0.8); } } }
    return rows; };
  globalThis.lolStart = () => { owner = null; pieces = []; things = []; sites = {}; on = true; };
  const WORD = { shape: (r) => `shape ${typeof r[1] === 'string' ? r[1] : '?'}`, line: (r) => `line ${typeof r[1] === 'string' ? r[1] : '?'}`, put: (r) => (typeof r[0] === 'string' ? r[0] : typeof r[0] === 'function' ? r[0].name || 'a drawing' : 'person'), hand: () => 'hand', prop: (r) => String(r[0]), set: null, front: null, title: null, text: null, bars: null, photo: null };
  globalThis.lolWatch = (k) => { const o = Object.create(k); for (const [name, say] of Object.entries(WORD)) if (typeof k[name] === 'function') o[name] = around(name, k[name], say); return o; };
}
app.whenReady().then(async () => {
  const film = path.resolve(a[1]);
  /** Seconds of black at the end of each shot: its own file is heard before the list. */ const black = JSON.parse(fs.readFileSync(path.join(film, 'film.json'), 'utf8')).shots.map((s) => { const f = path.join(film, 'shots', s.id, 'shot.mjs'); const m = fs.existsSync(f) && /\bblack:\s*([\d.]+)/.exec(fs.readFileSync(f, 'utf8')); return Number(m ? m[1] : s.black) || 0; });
  const srv = http.createServer((q, r) => { const p = decodeURIComponent(new URL(q.url, 'http://x').pathname); const lib = path.join(path.resolve(a[0]), p); const f = fs.existsSync(lib) && fs.statSync(lib).isFile() ? lib : path.join(film, p); fs.readFile(f, (e, b) => { if (e) { r.writeHead(404).end(); return; } let t = b; if (/\/shot\.mjs$/.test(p)) { t = b.toString('utf8').replace(/export default/, 'const lolReal =') + '\n;' + 'export default (k) => lolReal(globalThis.lolWatch ? globalThis.lolWatch(k) : k);\n'; } if (/\/index\.html$/.test(p)) t = b.toString('utf8').replace(/<script/, () => `<script>(${watch})()</script>\n<script`); r.writeHead(200, { 'content-type': T[path.extname(f)] || 'application/octet-stream' }).end(t); }); }).listen(0, '127.0.0.1'); await new Promise((k) => srv.on('listening', k));
  const w = new BrowserWindow({ show: false, width: 700, height: 700, webPreferences: { backgroundThrottling: false } }); const wc = w.webContents; wc.on('console-message', (e) => { if (/error|fail/i.test(e.message)) console.log('# ' + String(e.message).slice(0, 200)); });
  const js = (s) => wc.executeJavaScript(`(async () => { ${s} })()`, true); await wc.loadURL(`http://127.0.0.1:${srv.address().port}/index.html`); const N = Number(a[3]) || 8;
  const shots = await js('for (let i = 0; i < 1500 && !window.lolFilm; i++) await new Promise((k) => setTimeout(k, 20)); if (!window.lolFilm) throw new Error("no film"); await lolFilm.checked; return lolFilm.shots.map(({ start, seconds }) => ({ start, seconds }));');
  for (const [j, s] of shots.entries()) for (let i = 0; i < N; i += 1) {
    const from = j ? 0.8 : 0;   // the passage from the shot before draws the two shots in one picture (lol-motion.mjs, 0.8 s): nothing is measured there, nor while it goes black
    const t = s.start + from + (s.seconds - (black[j] ? black[j] + 0.05 : 0) - from) * (i + 0.5) / N; const pic = a[4] && i === Math.floor(N / 2);
    const o = await js(`lolStart(); const c = await lolFilm.at(${t}); const jpg = (x) => x.toDataURL('image/jpeg', 0.9); const plain = ${pic} ? jpg(c) : ''; const m = ${pic} ? Object.assign(document.createElement('canvas'), { width: c.width, height: c.height }).getContext('2d') : null; if (m) m.drawImage(c, 0, 0); const rows = lolEnd(c, m); return { rows, plain, marked: m ? jpg(m.canvas) : '' };`);
    for (const r of o.rows) console.log(JSON.stringify({ film: a[2], shot: j + 1, t: +(t - s.start).toFixed(2), ...r })); if (pic) for (const x of ['plain', 'marked']) fs.writeFileSync(path.join(a[4], `${a[2]}-${j + 1}-${x}.jpg`), Buffer.from(o[x].split(',')[1], 'base64'));
  }
  srv.close(); app.exit(0);
}).catch((e) => { console.log('FAILED', String(e && e.stack || e)); app.exit(1); });
