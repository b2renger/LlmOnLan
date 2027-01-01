// LOL_SCRATCH=<folder> node docs/spike/runs/closed-farm/strata.mjs [out dir]: STRATA_ENGINE_PLAN step 3, the real Strata behind a scratch farm of this checkout, the card held to a small one's size. See docs/plans/EVENING_FARM_CLOSED.md.
// The farm: a copy of this checkout's farm/ on 4380 (gate), 4381, 34880 (panel), a stand-in Ollama on 11580, Strata on 34895. Strata's folder is the one the farm's own
// setup made on 2026-12-30 (<folder>/wc-work/LlmOnLan Farm test/.strata). Only the copy is changed: it reads how much of the card to leave free from a file.
// CONTEXT="131072:2 262144:1": after the cards, the panel's own Apply with that context and that many people, on the first card, then a text that fills seven eighths of it, through the farm's gate (2026-12-31).
// STRATA_ROOT: another Strata folder than the one above (a trial of a new version). LOL_VENV: the farm's Python tools, for a worktree without its own. QUALITY=1: also the 28 questions of ../../spike_bench.py, one at a time, on the first card.
// STRATA_MODEL: another model of farm/src/strata.js LIBRARY than Qwen4 (mistral-5-nano, muse-glimmer-1.5-30b), in the folder STRATA_ROOT (2027-01-01). FRENCH=24: as many French texts (../french/texts.mjs), as served, on the first card.
// C_STRATA_FAKE=1 runs it with the stand-in Strata (the script's own test: no card, no model); C_STRATA_FAKE=spill the same with a kept conversation put on the disk: it must say so and end with an error.
import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path'; import { spawn, execFileSync } from 'node:child_process'; import { fileURLToPath } from 'node:url'; import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const R = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..', '..', '..'); if (!process.env.LOL_SCRATCH) throw new Error('LOL_SCRATCH: the folder that holds the models and the programs (EVENING_FARM_CLOSED.md)'); const S = path.resolve(process.env.LOL_SCRATCH); const FARM = path.join(R, 'farm');
const OUT = path.resolve(process.argv[2] || path.join(S, 'wc-work', 'gpu')); fs.mkdirSync(OUT, { recursive: true }); const FAKE = !!process.env.C_STRATA_FAKE;
const strata = require(path.join(FARM, 'src', 'strata.js')); const { startFakeOllama } = require(path.join(FARM, 'test', 'fake-ollama.js'));
const M = strata.LIBRARY.find((m) => m.id === (process.env.STRATA_MODEL || strata.QWEN4.id)); if (!M) throw new Error(`STRATA_MODEL: one of ${strata.LIBRARY.map((m) => m.id).join(', ')}`);
const NEED_GB = 45; const FLOOR_GB = 10;   // Windows' memory: free before the start, and under what Strata is stopped
const RUNS = process.env.CARDS ? process.env.CARDS.split(' ').map((x) => { const [card, places, ...people] = x.split(':').map(Number); return { card, places, people }; }) : [   // CARDS="7:2:1:2" = one card of 7 GB (an 8 GB one beside a screen), 2 places, 1 then 2 people. A card of `card` GB: Strata gets what the farm would give it there (cardPlan: pictures read by the processor under 23 GB), and the whole card is read twice a second: engine, picture reader and all must stay inside
  { card: 8, places: 2, people: [1, 2] }, { card: 8, places: 8, people: [1, 8] }, { card: 12, places: 4, people: [1, 4] },
];
const log = (...a) => { const l = `${new Date().toTimeString().slice(0, 8)} ${a.join(' ')}`; console.log(l); fs.appendFileSync(path.join(OUT, 'strata.log'), `${l}\n`); };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const smi = (q) => Number(execFileSync('nvidia-smi', [`--query-gpu=memory.${q}`, '--format=csv,noheader,nounits']).toString().trim());
const ps = (c) => execFileSync('powershell.exe', ['-NoProfile', '-Command', c]).toString().trim();
const commitGb = () => Number(ps('(Get-CimInstance Win32_OperatingSystem).FreeVirtualMemory')) / 1048576;
const live = async () => { try { const j = await (await fetch('http://127.0.0.1:41997/lol/self', { signal: AbortSignal.timeout(5000) })).json(); return `${j.version} ${j.backend.engine} healthy ${j.healthy} clients ${j.usage && j.usage.clients}`; } catch (e) { return `NO ANSWER (${e.message})`; } };

const work = process.env.STRATA_ROOT ? path.join(OUT, 'farm') : path.join(S, 'wc-work', 'st-gpu'); const farm = path.join(work, 'farm'); const cfg = path.join(farm, 'lol.config.json'); const reserve = path.join(work, 'reserve.txt');
strata.removeTree(work); fs.mkdirSync(farm, { recursive: true });
for (const d of ['bin', 'src', 'contract', 'vllm', 'package.json', 'lol.config.example.json']) if (fs.existsSync(path.join(FARM, d))) fs.cpSync(path.join(FARM, d), path.join(farm, d), { recursive: true });
fs.cpSync(fs.realpathSync(path.join(FARM, 'node_modules')), path.join(farm, 'node_modules'), { recursive: true });
if (!/strataMod\.start\(ex, \{ \.\.\.strataMod\.cardPlan\(/.test(fs.readFileSync(path.join(farm, 'src', 'commands', 'up.js'), 'utf8'))) throw new Error('up.js moved: update this script');
fs.appendFileSync(path.join(farm, 'src', 'strata.js'), `\nmodule.exports.cardPlan = (ex) => { const p = JSON.parse(fs.readFileSync(${JSON.stringify(reserve)}, 'utf8')); return { ...p, reader: ex.vision ? p.reader : 'off' }; };\n`);
const VENV = process.env.LOL_VENV || path.join(R, 'farm', '.venv', 'Scripts'); let root = process.env.STRATA_ROOT ? path.resolve(process.env.STRATA_ROOT) : path.join(S, 'wc-work', 'LlmOnLan Farm test', '.strata'); if (FAKE) { root = path.join(work, 'strata'); require(path.join(FARM, 'test', 'fake-strata.js')).install(root, [M.id]); }
if (!fs.existsSync(path.join(root, 'app', 'strata.py'))) throw new Error(`no Strata in ${root}: a farm's own "Set up Strata" makes one`);
const TOKEN = 'proof-token'; const P = { gate: 4380, inner: 4381, panel: 34880, ollama: 11580, strata: 34895 };
fs.writeFileSync(cfg, JSON.stringify({ admin: { token: TOKEN }, beacon: { enabled: false, httpPort: P.panel }, proxy: { port: P.gate, internalPort: P.inner, host: '127.0.0.1' }, models: [{ id: 'fake-ollama:1b', default: true }], preinstall: [],
  ollama: { hosts: [`http://127.0.0.1:${P.ollama}`] }, llamacpp: { enabled: false, port: 8391 }, vllm: { enabled: false, root: '/home/ateliernum/lol-vllm-scratch-none', port: 8390 },
  websearch: { enabled: false, port: 8388 }, ocr: { enabled: false, port: 8389 }, tts: { enabled: false, port: 8387 }, classify: { enabled: false, port: 8386 }, stt: { enabled: false, port: 8385 },
  svg: { enabled: false, port: 8384, vllmPort: 8383 }, bus: { enabled: false, mqttPort: 1981, wsPort: 8382, oscPort: 9104 }, embed: { enabled: false, port: 8381 },
  external: strata.blockFor({ vramGb: 8 }, root, M, P.strata) }));
const env = { ...process.env, PYTHONDONTWRITEBYTECODE: '1', PATH: `${VENV}${path.delimiter}${process.env.PATH}` }; delete env.ELECTRON_RUN_AS_NODE;
const lol = (...a) => { const l = fs.openSync(path.join(OUT, `strata-lol-${a[0]}.log`), 'a'); return spawn(process.execPath, [path.join(farm, 'bin', 'lol.js'), ...a], { cwd: farm, env, windowsHide: true, stdio: ['ignore', l, l] }); };
const admin = (p, body) => fetch(`http://127.0.0.1:${P.panel}/lol/admin/${p}`, { method: body ? 'POST' : 'GET', headers: { authorization: `Bearer ${TOKEN}`, 'content-type': 'application/json' }, ...(body ? { body: JSON.stringify(body) } : {}) }).then((r) => r.json());
const until = async (what, fn, sec) => { for (let i = 0; i < sec; i++) { const v = await fn().catch(() => null); if (v) return v; await sleep(1000); } throw new Error(`timeout: ${what}`); };
const job = async (r) => { if (!r || !r.ok) return r; await sleep(500); return until('the job', async () => { const s = await admin('state'); return s.job && s.job.done ? s.job : (!s.job ? { ok: true } : null); }, 1300); };
// One chat through the gate, from the first simulated person's address (class-bench's own), so it takes no other place.
const ask = (content, more = {}) => new Promise((resolve) => { const t0 = performance.now(); const b = JSON.stringify({ model: 'assistant', max_tokens: M === strata.QWEN4 ? 400 : 2000, chat_template_kwargs: { enable_thinking: false }, messages: [{ role: 'user', content }], ...more });   // the two others may think all the same
  const q = http.request({ host: '127.0.0.1', port: P.gate, path: '/v1/chat/completions', method: 'POST', localAddress: '127.0.0.11', headers: { 'content-type': 'application/json', 'content-length': Buffer.byteLength(b) } }, (r) => { let t = ''; r.on('data', (c) => { t += c; }); r.on('end', () => { let j = null; try { j = JSON.parse(t); } catch { /* said below */ } const m = j && j.choices && j.choices[0].message; resolve(`${r.statusCode}, ${Math.round(performance.now() - t0)} ms${j && j.usage ? `, ${j.usage.prompt_tokens} tokens read` : ''}: ${m ? (m.tool_calls ? JSON.stringify(m.tool_calls.map((c) => c.function)) : m.content || '(empty)').replace(/\s+/g, ' ').slice(0, 220) : t.slice(0, 220)}${m && m.reasoning_content ? ` [thought ${m.reasoning_content.length} characters]` : ''}`); }); });
  q.on('error', (e) => resolve(`failed: ${e.message}`)); q.end(b); });
// The 28 questions and the texts come from programs that say no address of their own: a door that gives them the first person's. Else they ask for one more place, and a farm with all its places held refuses them (2027-01-01, 429).
const DOOR = 34896; const door = http.createServer((q, r) => { const o = http.request({ host: '127.0.0.1', port: P.gate, path: q.url, method: q.method, headers: q.headers, localAddress: '127.0.0.11' }, (a) => { r.writeHead(a.statusCode, a.headers); a.pipe(r); }); o.on('error', () => r.destroy()); q.pipe(o); }); await new Promise((ok, no) => { door.once('error', no); door.listen(DOOR, '127.0.0.1', ok); });
const bench = (n, out) => new Promise((res) => { const c = spawn(process.execPath, [path.join(R, 'docs', 'spike', 'class-bench', 'class-bench.mjs'), String(n), path.join(OUT, out), `http://127.0.0.1:${P.gate}/v1/chat/completions`, 'assistant'], { windowsHide: true }); let t = ''; for (const o of [c.stdout, c.stderr]) o.on('data', (d) => { t += d; }); c.on('close', () => res(t.trim().split('\n').slice(-6).join(' | '))); });
const quality = () => new Promise((res) => { const c = spawn(path.join(VENV, 'python.exe'), [path.join(R, 'docs', 'spike', 'spike_bench.py'), 'quality', '--base-url', `http://127.0.0.1:${DOOR}/v1`, '--model', 'assistant', '--label', `strata-${M.id}`, '--thinking', 'off', '--concurrency', '1', '--out-dir', OUT], { windowsHide: true }); let t = ''; for (const o of [c.stdout, c.stderr]) o.on('data', (d) => { t += d; }); c.on('close', () => res(t.trim().split(/\r?\n/).slice(-8).join(' | '))); });
const french = async (n) => { const o = path.join(OUT, 'french.json'); const run = (c, a) => new Promise((res) => { const p = spawn(c, a, { windowsHide: true }); let t = ''; for (const s of [p.stdout, p.stderr]) s.on('data', (d) => { t += d; }); p.on('close', () => res(t.trim().split(/\r?\n/).join(' | '))); }); const d = path.join(R, 'docs', 'spike', 'runs', 'french');
  return `${await run(process.execPath, [path.join(d, 'texts.mjs'), `http://127.0.0.1:${DOOR}/v1`, o, String(RUNS[0].places), `now:${n}`])} | ${await run('powershell.exe', ['-NoProfile', '-ExecutionPolicy', 'Bypass', '-File', path.join(d, 'count.ps1'), '-file', o, '-words'])}`; };
const mine = () => ps(`Get-CimInstance Win32_Process | Where-Object { $_.ExecutablePath -like '${root.replace(/'/g, "''")}\\*' } | ForEach-Object { "$($_.Name) $($_.ProcessId) $([math]::Round($_.WorkingSetSize/1GB,1)) GB in memory, $([math]::Round($_.PageFileUsage/1MB,1)) GB of commit" }`).split(/\r?\n/).filter(Boolean);
// The words of the chat, in every file Strata wrote (the model's own files left out), as text and as UTF-16. A file the engine holds locked cannot be read while it runs: it is
// named, and read after the stop, where one that still cannot be is a fault.
const MARK = `zanzibar${Date.now()}`;
const search = (dir, hits = [], n = { files: 0, locked: [] }) => { for (const e of fs.existsSync(dir) ? fs.readdirSync(dir, { withFileTypes: true }) : []) { const p = path.join(dir, e.name); if (e.isSymbolicLink() || (p.startsWith(path.join(root, 'models')) && !e.isDirectory() && fs.statSync(p).size > 1e9)) continue; if (e.isDirectory()) { search(p, hits, n); continue; }
  const a = Buffer.from(MARK); const u = Buffer.from(MARK, 'utf16le'); let fd = -1; let tail = Buffer.alloc(0); try { fd = fs.openSync(p, 'r'); for (;;) { const c = Buffer.alloc(1 << 24); const k = fs.readSync(fd, c); if (!k) break; const x = Buffer.concat([tail, c.subarray(0, k)]); if (x.includes(a) || x.includes(u)) { hits.push(p); break; } tail = x.subarray(-128); } n.files++; } catch (e) { if (e.code === 'ENOENT') continue; n.locked.push(`${path.relative(root, p)} (${e.code})`); } finally { if (fd >= 0) fs.closeSync(fd); } } return { hits, files: n.files, locked: n.locked }; };

// A conversation an engine keeps is its working memory: numbers, which no search for words finds. So also every file that is new or has changed since the first start, before any question, and the
// engine's own words for it: Strata from 0.2.47 on writes a folder conversation-spill after 20 quiet seconds, and says "SSD tier in" (STRATA_ENGINE_PLAN, Moving its pin).
const files = () => { const m = new Map(); for (const d of [root, strata.tmpOf(root)]) if (fs.existsSync(d)) for (const x of fs.readdirSync(d, { recursive: true, withFileTypes: true })) if (x.isFile()) { const p = path.join(x.parentPath, x.name); try { const st = fs.statSync(p); m.set(p, `${st.size} ${st.mtimeMs}`); } catch { /* gone meanwhile */ } } return m; };
const changed = (was) => [...files()].filter(([p, v]) => was.get(p) !== v).map(([p, v]) => `${path.relative(root, p)} (${(Number(v.split(' ')[0]) / 1048576).toFixed(1)} MB)`);
const words = (p) => { try { return fs.readFileSync(p, 'latin1'); } catch { return ''; } }; // locked or gone: `search` names it
const spilled = () => { const o = []; for (const [p, v] of files()) { if (/conversation-spill|ssd-tier|\bnck\w*\.tmp$|glimmer_kv_|\.kvbin$/i.test(p)) o.push(p); else if (/\.(log|txt|jsonl?)$/i.test(p) && Number(v.split(' ')[0]) < 1 << 26 && M.disks.on.test(words(p))) o.push(`${p} says it keeps conversations`); } return o; };
let bad = 0; const must = (ok, what) => { if (!ok) { bad += 1; log(`  LOOK: ${what}`); } }; let before = null;
const disk = (when, stopped = false) => { const a = search(root); const b = search(strata.tmpOf(root)); const hits = [...a.hits, ...b.hits]; const locked = [...a.locked, ...b.locked]; const sp = spilled(); const c = changed(before); log(`${when}: the words of the chat on the disk: ${hits.join(', ') || 'none'} (${a.files + b.files} files read); a kept conversation: ${sp.join(', ') || 'none'}; in its folder of pictures: ${tmpFiles()}`);
  log(`  new or changed since the first start: ${c.slice(0, 30).join(', ') || 'nothing'}${c.length > 30 ? ` and ${c.length - 30} more` : ''}`); must(!hits.length && !sp.length, 'something of the chat is on the disk');
  if (locked.length) log(`  held by the engine, not read: ${locked.join(', ')}`); must(!stopped || !locked.length, 'a file could not be read after the stop'); };
const tmpFiles = () => (fs.existsSync(strata.tmpOf(root)) ? fs.readdirSync(strata.tmpOf(root), { recursive: true }).map(String).filter((f) => /\.\w+$/.test(f)).join(', ') || 'nothing' : 'nothing, the folder is gone');
for (const [i, enc] of ['utf8', 'utf16le'].entries()) { const d = path.join(work, `probe${i}`); fs.mkdirSync(d); fs.writeFileSync(path.join(d, 'x'), Buffer.concat([Buffer.alloc((1 << 24) - 5), Buffer.from(MARK, enc)])); if (search(d).hits.length !== 1) throw new Error('the search does not find what is there'); }
log(`strata, ${M.name}; card ${smi('used')} MiB used, ${smi('free')} free; commit free ${commitGb().toFixed(1)} GB; live farm: ${await live()}`);
if (!FAKE && commitGb() < NEED_GB + FLOOR_GB) { log(`NOT RUN: Strata may take ${NEED_GB} GB of Windows' memory, ${commitGb().toFixed(1)} GB are free, and ${FLOOR_GB} stay free for the rest`); process.exit(3); }
// What Strata must leave free (`--vram-reserve-mib`), of the whole card: on Windows a program sees its own memory only, so what others hold (7 GB on 2026-12-31 at 20:21: the card was then held to 15 GB and not to 8) is not in its count.
const free = smi('total'); const hold = (gb, places) => { const p = strata.cardPlan({ vision: true, parallel: places }, gb); fs.writeFileSync(reserve, JSON.stringify({ reader: p.reader, reserveMib: FAKE ? 0 : Math.max(0, free - gb * 1024 + p.reserveMib), cardGib: p.cardGib })); };   // cardGib: what Glimmer's engine is told its card is
let most = 0; const eye = spawn('nvidia-smi', ['--query-gpu=memory.used', '--format=csv,noheader,nounits', '-lms', '500'], { windowsHide: true, stdio: ['ignore', 'pipe', 'ignore'] }); eye.stdout.on('data', (d) => { for (const x of String(d).split('\n')) if (Number(x) > most) most = Number(x); });
let up = null; let over = false; const ol = await startFakeOllama(P.ollama);
const end = async () => { if (over) return; over = true; const d = lol('down'); await new Promise((r) => d.on('exit', r)); for (let i = 0; i < 20 && up && up.exitCode === null; i++) await sleep(500); if (up && up.exitCode === null) up.kill(); await ol.close(); };
const guard = setInterval(async () => { const c = commitGb(); if (!FAKE && c < FLOOR_GB) { clearInterval(guard); log(`STOP: Windows has ${c.toFixed(1)} GB of memory left, so Strata is stopped`); await end(); process.exit(3); } }, 5000);
process.on('SIGINT', async () => { await end(); process.exit(130); });
try {
  hold(RUNS[0].card, RUNS[0].places); const free0 = smi('used'); up = lol('up', '--no-pick');
  await until('the farm', async () => { if (up.exitCode !== null) throw new Error('lol up ended'); return (await admin('state')).strata; }, 120);
  let t0 = Date.now(); let j = await job(await admin('backend', { engine: 'external' })); log(`Serve with Strata, the very first start: ${j.ok ? 'ok' : 'FAILED'} in ${Math.round((Date.now() - t0) / 1000)} s: ${j.message || j.error}`); if (!j.ok) throw new Error('it did not start'); before = files();
  let first = true;
  for (const r of RUNS) {
    hold(r.card, r.places); t0 = Date.now(); if (!first) most = 0;
    // The settings route restarts it only for a change: pictures off, then on, when the number of people is the same.
    const s = (await admin('state')).strata; if (!first || s.parallel !== r.places) { if (s.parallel === r.places) await job(await admin('strata', { action: 'settings', parallel: r.places, vision: false })); t0 = Date.now(); j = await job(await admin('strata', { action: 'settings', parallel: r.places, vision: true })); if (!j.ok) { log(`a card of ${r.card} GB, ${r.places} places: DID NOT START: ${j.error}`); bad += 1; continue; } }
    log(`a card of ${r.card} GB, ${r.places} places: started in ${Math.round((Date.now() - t0) / 1000)} s; the card took ${smi('used') - free0} MiB, ${most - free0} at the most as it started; ${mine().join('; ')}; commit free ${commitGb().toFixed(1)} GB`); first = false; most = 0;
    log('  a question:', await ask(`Le mot du jour est ${MARK}. Répète-le, puis dis en deux phrases pourquoi le ciel est bleu.`));
    {
      log('  a picture:', await ask([{ type: 'text', text: `${MARK}: give every address, version and graphics card you see, word for word.` }, { type: 'image_url', image_url: { url: `data:image/png;base64,${fs.readFileSync(path.join(R, 'docs', 'img', 'm6-farm-health.png'), 'base64')}` } }]));
      log('  a tool:', await ask('Quel temps fait-il à Nantes ?', { tools: [{ type: 'function', function: { name: 'get_weather', description: 'The weather of a city today', parameters: { type: 'object', properties: { city: { type: 'string' } }, required: ['city'] } } }] }));
      log('  thinking:', await ask('What is 17 * 23? Answer with the number.', { max_tokens: 3000, chat_template_kwargs: { enable_thinking: true } }));
      if (r === RUNS[0]) {
      if (process.env.C_STRATA_FAKE === 'spill') { const d = path.join(root, 'local', 'conversation-spill'); fs.mkdirSync(d, { recursive: true }); fs.writeFileSync(path.join(d, '0.bin'), Buffer.alloc(4096, 7)); } await sleep(FAKE ? 1000 : 35000); disk('  while it serves, after 35 seconds without a question'); }
    }
    for (const n of r.people) for (const i of [1, 2]) log(`  ${n} at once, run ${i}:`, await bench(n, `strata-${r.card}-${r.places}-${n}-${i}.json`));
    if (r === RUNS[0] && process.env.QUALITY) { const t = await quality(); log('  the 28 questions:', t); must(!/HTTP \d{3}/.test(t), 'questions refused: this is not its score'); }
    if (r === RUNS[0] && process.env.FRENCH) { const t = await french(process.env.FRENCH); log('  French:', t); must(/status 200;/.test(t), 'texts refused: this is not its French'); }
    log(`  the card's most while it answered: ${most - free0} MiB of ${r.card * 1024}; ${mine().join('; ')}`); must(FAKE || most - free0 <= r.card * 1024, `it would not stay inside a card of ${r.card} GB`);
  }
  for (const [ctx, places] of (process.env.CONTEXT || '').split(' ').filter(Boolean).map((x) => x.split(':').map(Number))) {
    hold(RUNS[0].card, places); t0 = Date.now(); most = 0; j = await job(await admin('strata', { action: 'settings', contextLength: ctx, parallel: places, vision: true })); const s = (await admin('state')).strata; const self = await (await fetch(`http://127.0.0.1:${P.panel}/lol/self`)).json();
    log(`a card of ${RUNS[0].card} GB, ${ctx / 1024}k each, ${places} places: ${j.ok ? 'ok' : 'FAILED'} in ${Math.round((Date.now() - t0) / 1000)} s: ${j.message || j.error}; the clients read ${self.backend && (self.backend.contextPerSlot || self.backend.contextLength)}`); must(j.ok && s.contextLength === ctx && s.parallel === places, 'the settings are not the ones asked for'); if (!j.ok) continue; most = 0;   // the engine before this one was on the card until now
    const w = 'river stone lamp paper green window market copper silent garden winter ladder orange harbour velvet thunder'.split(' '); let x = 7; const lines = Array.from({ length: Math.round(ctx * 0.875 / 16) }, (_, i) => `${i}. ${Array.from({ length: 9 }, () => { x = (x * 1103515245 + 12345) % 2147483648; return w[x % w.length]; }).join(' ')}.`);
    const said = await ask(`Note: the code of the blue cupboard is 7037.\n\n${lines.join('\n')}\n\nWhat is the code of the blue cupboard? Answer with the number only.`); log(`  a long text (${lines.length} lines), a sentence at its start asked for:`, said, `; the card's most ${most - free0} MiB`); must(FAKE || /7037/.test(said), 'it did not find the sentence');
  }
  await sleep(FAKE ? 1000 : 35000); disk('35 seconds after the last question');
  const panel = await admin('state'); log('the panel\'s Performance:', JSON.stringify(panel.perf));
  j = await job(await admin('backend', { engine: 'ollama' })); await sleep(3000); log(`Serve with Ollama: ${j.ok ? 'ok' : `FAILED ${j.error}`}; Strata's processes left: ${mine().join('; ') || 'none'}; the card gave back all but ${smi('used') - free0} MiB`); must(j.ok && !mine().length, 'Ollama does not serve again, or Strata is still there');
} catch (e) { bad += 1; log('FAILED', e.stack); } finally { clearInterval(guard); eye.kill(); await end(); }
await sleep(2000);
if (before) disk('after the stop', true); must(!mine().length, `its processes: ${mine().join('; ')}`);
log(`card ${smi('used')} MiB used; commit free ${commitGb().toFixed(1)} GB; live farm: ${await live()}`);
log(bad ? `${bad} to look at` : 'Strata serves behind the farm, and leaves nothing of a chat'); process.exit(bad ? 1 : 0);
