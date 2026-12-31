// node speed.mjs <S> <out.log> "hold:ctx:places,...": the real Strata, the card held to a small one, prose written alone and two at once, the processors watched. Measured 2026-12-31 20:05-20:11 (RESULTS).
import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path'; import { execFileSync, execFile } from 'node:child_process'; import { createRequire } from 'node:module';
process.on('uncaughtException', async (e) => { console.log('STOPPED', e && e.stack || e); try { await strata.stop(s0); } catch { /* */ } process.exit(1); });
const require = createRequire(import.meta.url); const [, , S, OUT, runs] = process.argv; const strata = require('../../../../farm/src/strata.js');
const root = path.resolve(S, 'wc-work', 'LlmOnLan Farm test', '.strata'); const s0 = { root, port: 34895 };
const log = (...a) => { const l = `${new Date().toTimeString().slice(0, 8)} ${a.join(' ')}`; console.log(l); fs.appendFileSync(OUT, `${l}\n`); };
const smi = (q) => Number(execFileSync('nvidia-smi', [`--query-gpu=memory.${q}`, '--format=csv,noheader,nounits']).toString().trim());
const commit = () => new Promise((r) => execFile('powershell.exe', ['-NoProfile', '-Command', '(Get-CimInstance Win32_OperatingSystem).FreeVirtualMemory/1MB'], (e, o) => r(e ? 999 : Number(String(o).trim().replace(',', '.')))));
let peak = 0; let low = 999; let halted = false; setInterval(() => { try { peak = Math.max(peak, smi('used')); } catch { /* */ } }, 1000);
(async () => { for (;;) { const c = await commit(); low = Math.min(low, c); if (c < 14 && !halted) { halted = true; log(`HALT: ${c.toFixed(1)} GB of memory free`); await strata.stop(s0); process.exit(2); } await new Promise((r) => setTimeout(r, 3000)); } })();
const W = 'river stone lamp paper green window market copper silent garden winter ladder orange harbour velvet thunder pencil island mirror candle forest bridge silver meadow'.split(' ');
const filler = (tokens, seed) => { let x = seed; const out = []; for (let i = 0; i < tokens / 14; i++) { const w = []; for (let k = 0; k < 9; k++) { x = (x * 1103515245 + 12345) % 2147483648; w.push(W[x % W.length]); } out.push(`${i}. ${w.join(' ')}.`); } return out.join('\n'); };
const ask = (content, max = 200, key = 1) => new Promise((resolve) => { const t0 = performance.now(); let first = 0; let n = 0; let text = ''; let usage = null; let rest = '';
  const b = JSON.stringify({ model: 'x', stream: true, stream_options: { include_usage: true }, max_tokens: max, temperature: 0, chat_template_kwargs: { enable_thinking: false }, messages: [{ role: 'user', content }] });
  const q = http.request({ host: '127.0.0.1', port: s0.port, path: '/v1/chat/completions', method: 'POST', headers: { 'content-type': 'application/json', 'content-length': Buffer.byteLength(b) } }, (r) => { let raw = ''; r.on('data', (d) => { raw += d; rest += d; const ls = rest.split('\n'); rest = ls.pop(); for (const l of ls) { if (!l.startsWith('data: {')) continue; const j = JSON.parse(l.slice(6)); if (j.usage) usage = j.usage; const t = j.choices && j.choices[0] && j.choices[0].delta && j.choices[0].delta.content; if (t) { if (!first) first = performance.now(); n++; text += t; } } });
    r.on('end', () => { const t1 = performance.now(); resolve({ code: r.statusCode, text: text || raw.slice(0, 300), first: (first - t0) / 1000, speed: usage && usage.completion_tokens > 1 ? (usage.completion_tokens - 1) / ((t1 - first) / 1000) : 0, prompt: usage && usage.prompt_tokens, key }); }); });
  q.on('error', (e) => resolve({ code: 0, text: e.message, first: 0, speed: 0 })); q.setTimeout(420000, () => q.destroy(new Error('420 s'))); q.end(b); });
const say = (r) => `HTTP ${r.code}, ${r.prompt} tokens read, first word ${r.first.toFixed(1)} s, then ${r.speed.toFixed(0)} a second: ${JSON.stringify(r.text.slice(0, 70))}`;
const long = (tokens, k) => `Note: the code of the blue cupboard number ${k} is ${7000 + k * 37}.\n\n${filler(tokens, 77 + k)}\n\nWhat is the code of the blue cupboard number ${k}? Answer with the number only, then count from 1 to 60.`;
const base = smi('used'); log(`the card before: ${base} MiB used, memory free ${(await commit()).toFixed(0)} GB`);
const os = require('node:os'); const cpu = () => os.cpus().reduce((t, c) => { t[0] += c.times.idle; t[1] += Object.values(c.times).reduce((x, y) => x + y, 0); return t; }, [0, 0]);
const Q = ['Write a short story of about 200 words on a lighthouse keeper who repairs clocks.', 'Explain in about 200 words how a bicycle stays upright.', 'Describe in about 200 words a workshop where students build chairs from cardboard.', 'Give in about 200 words the steps to print a poster by hand.'];
for (const r of runs.split(',')) { const [hold, ctx, places] = r.split(':').map(Number); const plan = strata.cardPlan({ vision: true, parallel: places }, hold, 0); const t0 = Date.now();
  const st = await strata.start({ contextLength: ctx, parallel: places, vision: true, strata: s0 }, { reader: plan.reader, reserveMib: 97887 - hold * 1024 + plan.reserveMib, onLine: () => {} });
  if (!st.ok) { log(`== ${r} NOT STARTED | ${st.message}`); continue; }
  const took = ((Date.now() - t0) / 1000).toFixed(0); await ask(Q[3], 260); const c0 = cpu(); const one = []; for (const q of Q.slice(0, 3)) one.push((await ask(q, 260)).speed);
  const two = (await Promise.all(Q.slice(0, 2).map((q) => ask(q, 260)))).map((x) => x.speed); const c1 = cpu();
  log(`== ${hold} GB, ${ctx / 1024}K, ${places} places: started in ${took} s; card ${((smi('used') - base) / 1024).toFixed(1)} GB; alone ${one.map((x) => x.toFixed(0)).join(' ')} tokens a second; two at once ${two.map((x) => x.toFixed(0)).join(' ')}; the computer's processors ${(100 - 100 * (c1[0] - c0[0]) / (c1[1] - c0[1])).toFixed(0)} % busy`);
}
const z = await strata.stop(s0); log(`stopped: ${JSON.stringify(z)}; the card ${smi('used')} MiB`); process.exit(0);
