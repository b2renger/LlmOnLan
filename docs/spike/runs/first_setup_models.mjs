// LOL_SCRATCH=<folder> node first_setup_models.mjs <small|big|qwen4> [out dir]: FIRST_SETUP_PLAN step 0, and Qwen4's French on
// Ollama. The folder holds qwen4/ollama-0.40.21 (the program) and gets the models. Figures: RESULTS, 2026-12-31.
// A scratch Ollama 0.40.21 (the Farm app's pin) on 127.0.0.1:11560, a relay on 11561 that turns thinking off, models in
// folders of the session (C_GPU_FAKE=<a stand-in's .js> runs that instead: the script's own test). It stops its own Ollama by its own process, and by itself if Windows runs short of commit.
import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path'; import { spawn, execFileSync } from 'node:child_process'; import { fileURLToPath } from 'node:url';
const S = path.resolve(process.env.LOL_SCRATCH || '.'); const R = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..', '..'); const WC = R;
const part = process.argv[2]; const OUT = path.resolve(process.argv[3] || path.join(S, 'wc-work', 'gpu')); fs.mkdirSync(OUT, { recursive: true });
const PY = path.join(R, 'farm', '.venv', 'Scripts', 'python.exe'); const EXE = path.join(S, 'qwen4', 'ollama-0.40.21', 'ollama.exe');
const PORT = 11560; const RELAY = 11561; const OL = `http://127.0.0.1:${PORT}`; const FLOOR_GB = 10;   // free commit under which the scratch Ollama is stopped
const RUNS = {
  small: [
    { id: 'gemma4:e4b', needGb: 13, ctx: [16384], french: ['now', 'card_pp1'], picture: true },
    { id: 'gemma4:12b', needGb: 15, hold: 12, ctx: [32768, 16384], french: ['now', 'card_pp1'], picture: true },
  ],
  big: [{ id: 'gemma4:26b', needGb: 26, ctx: [16384], french: ['now', 'card_pp1'], quality: false }],
  qwen4: [{ id: 'qwen4:35b-a3b', needGb: 32, ctx: [16384], french: ['now', 'card_pp1'], quality: false, store: path.join(S, 'qwen4', 'ollama-models') }],
}[part];
if (!RUNS) { console.log('node C-gpu.mjs <small|big|qwen4> [out dir]'); process.exit(2); }
const log = (...a) => { const l = `${new Date().toTimeString().slice(0, 8)} ${a.join(' ')}`; console.log(l); fs.appendFileSync(path.join(OUT, `${part}.log`), `${l}\n`); };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const smi = (q) => Number(execFileSync('nvidia-smi', [`--query-gpu=memory.${q}`, '--format=csv,noheader,nounits']).toString().trim());
const commitGb = () => Number(execFileSync('powershell.exe', ['-NoProfile', '-Command', '(Get-CimInstance Win32_OperatingSystem).FreeVirtualMemory']).toString().trim()) / 1048576;
const live = async () => { try { const j = await (await fetch('http://127.0.0.1:41997/lol/self', { signal: AbortSignal.timeout(5000) })).json(); return `${j.version} ${j.backend.engine} healthy ${j.healthy} clients ${j.usage && j.usage.clients}`; } catch (e) { return `NO ANSWER (${e.message})`; } };
let model = ''; let child = null; let stopped = '';
const stop = () => { if (child) { try { execFileSync('taskkill', ['/PID', String(child.pid), '/T', '/F'], { stdio: 'ignore' }); } catch { /* gone */ } child = null; } };
process.on('exit', stop); for (const s of ['SIGINT', 'SIGTERM']) process.on(s, () => process.exit(130));
// The relay: texts.mjs asks for "assistant" and every client says "no thinking" the farm's way; Ollama reads reasoning_effort.
http.createServer((q, s) => { const b = []; q.on('data', (c) => b.push(c)); q.on('end', () => {
  let body = Buffer.concat(b);
  if (q.method === 'POST') { try { const j = JSON.parse(body); if (j.chat_template_kwargs?.enable_thinking !== true) j.reasoning_effort = 'none'; j.model = model; body = Buffer.from(JSON.stringify(j)); } catch { /* as it is */ } }
  const r = http.request({ host: '127.0.0.1', port: PORT, path: q.url, method: q.method, headers: { ...q.headers, 'content-length': body.length } }, (a) => { s.writeHead(a.statusCode, a.headers); a.pipe(s); });
  r.on('error', (e) => { s.writeHead(502); s.end(String(e)); }); r.end(body); }); }).listen(RELAY, '127.0.0.1');
const api = async (p, body, ms = 900000) => (await fetch(OL + p, { method: body ? 'POST' : 'GET', body: body && JSON.stringify(body), signal: AbortSignal.timeout(ms) })).json();
// Streamed: fetch gives up after 5 minutes without an answer, and a download answers at its end otherwise (2026-12-30).
const pull = (id) => new Promise((ok, no) => { const r = http.request({ host: '127.0.0.1', port: PORT, path: '/api/pull', method: 'POST' }, (a) => { let t = ''; a.on('data', (d) => { t = (t + d).slice(-4000); }); a.on('end', () => { try { ok(JSON.parse(t.trim().split('\n').pop())); } catch (e) { no(e); } }); }); r.on('error', no); r.end(JSON.stringify({ model: id, stream: true })); });
const run = (cmd, args, name) => new Promise((res) => { const f = fs.createWriteStream(path.join(OUT, name)); const c = spawn(cmd, args, { cwd: WC, env: { ...process.env, PYTHONUTF8: '1', PYTHONDONTWRITEBYTECODE: '1' }, windowsHide: true }); let t = ''; for (const o of [c.stdout, c.stderr]) o.on('data', (d) => { t += d; f.write(d); }); c.on('close', (code) => { f.end(); res({ code, t }); }); });

async function serve(m, ctx, tag) {
  stop(); await sleep(2000);
  const env = { ...process.env, OLLAMA_HOST: `127.0.0.1:${PORT}`, OLLAMA_MODELS: m.store || path.join(S, 'wc-work', 'ollama-models'), OLLAMA_NUM_PARALLEL: '2', OLLAMA_CONTEXT_LENGTH: String(ctx), OLLAMA_KV_CACHE_TYPE: 'q8_0', OLLAMA_FLASH_ATTENTION: '1', OLLAMA_MAX_LOADED_MODELS: '1', OLLAMA_KEEP_ALIVE: '-1', OLLAMA_NOPRUNE: '1', OLLAMA_NO_CLOUD: '1' };
  // A smaller card is imitated by leaving the rest free (Ollama 0.40.21 ignores OLLAMA_GPU_OVERHEAD, RESULTS 2026-12-30).
  if (m.hold) env.LLAMA_ARG_FIT_TARGET = String(Math.max(0, smi('free') - m.hold * 1024));
  const f = fs.openSync(path.join(OUT, `ollama-${tag}.log`), 'w');
  child = spawn(process.env.C_GPU_FAKE ? process.execPath : EXE, process.env.C_GPU_FAKE ? [process.env.C_GPU_FAKE] : ['serve'], { env, stdio: ['ignore', f, f], windowsHide: true });
  for (let i = 0; i < 60; i++) { try { await api('/api/version', null, 2000); return; } catch { await sleep(1000); } }
  throw new Error('the scratch Ollama does not answer');
}
const guard = setInterval(() => { if (!child) return; const c = commitGb(); if (c < FLOOR_GB) { stopped = `Windows had ${c.toFixed(1)} GB of commit left: the scratch Ollama was stopped`; log('STOP', stopped); stop(); process.exit(3); } }, 5000);

log(`part ${part}; card ${smi('used')} MiB used, ${smi('free')} free; commit free ${commitGb().toFixed(1)} GB; live farm: ${await live()}`);
for (const m of RUNS) {
  model = m.id; const tag = m.id.replace(/[^\w.-]/g, '_');
  if (commitGb() < m.needGb + FLOOR_GB) { log(`${m.id}: NOT RUN, it may take ${m.needGb} GB of commit and ${commitGb().toFixed(1)} GB are free`); continue; }
  if (smi('free') < m.needGb * 1024 * 0.9) { log(`${m.id}: NOT RUN, ${smi('free')} MiB free on the card`); continue; }
  for (const ctx of m.ctx) {
    await serve(m, ctx, `${tag}-${ctx}`);
    if (!(await api('/api/tags')).models.some((x) => x.name === m.id)) { log(`${m.id}: downloading`); const r = await pull(m.id); log(`${m.id}: ${r.status || r.error}`); if (r.error) throw new Error(r.error); }
    const before = smi('used'); const t0 = Date.now();
    await api('/api/generate', { model: m.id, prompt: 'Bonjour', think: false, stream: false, options: { num_predict: 5 } });
    const ps = (await api('/api/ps')).models[0] || {};
    const whole = ps.size_vram >= ps.size;
    log(`${m.id}${m.hold ? ` held to ${m.hold} GB` : ''}, 2 places of ${ctx}: loaded in ${((Date.now() - t0) / 1000).toFixed(0)} s; the card took ${smi('used') - before} MiB; Ollama says ${(ps.size / 1e9).toFixed(1)} GB, ${(ps.size_vram / 1e9).toFixed(1)} on the card (${whole ? 'whole' : 'NOT whole'}); commit free ${commitGb().toFixed(1)} GB`);
    for (let i = 0; i < 2; i++) {
      const r = await api('/api/generate', { model: m.id, think: false, stream: false, prompt: `Essai ${i}. ${'La lumière du matin entre par la verrière et découpe le sol en bandes claires. '.repeat(120)}\n\nÉcris 400 mots sur ce lieu.`, options: { num_predict: 500 } });
      log(`${m.id} at ${ctx}, one person: ${(r.eval_count / (r.eval_duration / 1e9)).toFixed(0)} tokens a second, ${r.prompt_eval_count} read at ${(r.prompt_eval_count / (r.prompt_eval_duration / 1e9)).toFixed(0)} a second`);
    }
    if (whole) break;   // the farm serves the largest context that stays on the card: the rest is measured on that one
  }
  if (m.picture) {
    const r = await api('/api/generate', { model: m.id, think: false, stream: false, prompt: 'Read this page: give every address, version and graphics card you see, word for word.', images: [fs.readFileSync(path.join(WC, 'docs', 'img', 'm6-farm-health.png')).toString('base64')], options: { num_predict: 400 } });
    fs.writeFileSync(path.join(OUT, `picture-${tag}.txt`), r.response || JSON.stringify(r)); log(`${m.id} reads a picture: picture-${tag}.txt (compare with docs/img/m6-farm-health.png): ${(r.response || '').replace(/\s+/g, ' ').slice(0, 200)}`);
  }
  if (m.quality !== false) {
    const q = await run(PY, ['docs/spike/spike_bench.py', 'quality', '--base-url', `http://127.0.0.1:${RELAY}/v1`, '--model', m.id, '--label', `${tag}-ollama${m.hold ? `-held${m.hold}` : ''}`, '--thinking', 'off', '--concurrency', '2', '--out-dir', OUT], `quality-${tag}.txt`);
    log(`${m.id}, the 28 questions: ${(q.t.match(/\[quality\] \{.*/) || [q.t.slice(-300)])[0]}`);
  }
  const file = path.join(OUT, `french-${tag}.json`);
  const f = await run(process.execPath, ['docs/spike/runs/french/texts.mjs', `http://127.0.0.1:${RELAY}/v1`, file, '2', m.french.map((c) => `${c}:108`).join(',')], `french-${tag}.txt`);
  log(`${m.id}, French: ${f.t.trim().split('\n').join(' | ')}`);
  const c = await run('powershell.exe', ['-NoProfile', '-ExecutionPolicy', 'Bypass', '-File', 'docs/spike/runs/french/count.ps1', '-file', file], `french-count-${tag}.txt`);
  log(`${m.id}, French words refused:\n${c.t.trim()}`);
  stop(); await sleep(4000); log(`card ${smi('used')} MiB used; commit free ${commitGb().toFixed(1)} GB; live farm: ${await live()}`);
}
clearInterval(guard); log('done'); process.exit(0);
