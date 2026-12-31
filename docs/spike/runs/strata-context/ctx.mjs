// node ctx.mjs <folder that holds "wc-work/LlmOnLan Farm test/.strata"> <out.log> "hold:ctx:places:fillTokens,..." : the real Strata, the card held to a small one's size, a long window: does it start, does it find a sentence at the far end, what it takes, how fast.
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
for (const r of runs.split(',')) { const [hold, ctx, places, fill] = r.split(':').map(Number); const plan = strata.cardPlan({ vision: true, parallel: places }, hold, 0);
  const reserveMib = 97887 - hold * 1024 + plan.reserveMib; peak = 0; low = 999; const t0 = Date.now(); const used0 = base; const said = [];
  const st = await strata.start({ contextLength: ctx, parallel: places, vision: true, strata: s0 }, { reader: plan.reader, reserveMib, onLine: (l) => said.push(l) });
  log(`== a card of ${hold} GB, ${ctx / 1024}K each, ${places} at once: ${st.ok ? 'started' : 'NOT STARTED'} in ${((Date.now() - t0) / 1000).toFixed(0)} s; on the card ${((smi('used') - used0) / 1024).toFixed(1)} GB; memory free ${(await commit()).toFixed(0)} GB${st.ok ? '' : ` | ${st.message}`}`);
  fs.appendFileSync(`${OUT}.said`, `== ${r}\n${said.join('\n')}\n`); if (!st.ok) continue;
  log(`   a short question: ${say(await ask('Count from 1 to 80, in digits, separated by spaces.', 260))}`);
  if (fill) { peak = 0; const a = await ask(long(fill, 1)); log(`   one long text: ${say(a)}; right: ${a.text.includes('7037')}; most on the card ${((peak - used0) / 1024).toFixed(1)} GB`);
    if (places > 1) { peak = 0; const t = Date.now(); const all = await Promise.all(Array.from({ length: places }, (_, k) => ask(long(fill, k + 2)))); all.forEach((x, k) => log(`   ${places} long texts at once, ${k + 1}: ${say(x)}; right: ${x.text.includes(String(7000 + (k + 2) * 37))}`)); log(`   all in ${((Date.now() - t) / 1000).toFixed(0)} s; most on the card ${((peak - used0) / 1024).toFixed(1)} GB; least memory free ${low.toFixed(0)} GB`); }
    log(`   a short question after: ${say(await ask('Count from 1 to 80, in digits, separated by spaces.', 260))}`); }
  const e = path.join(root, 'local', 'Strata'); for (const d of ['launch', 'runtime']) for (const n of fs.existsSync(path.join(e, d)) ? fs.readdirSync(path.join(e, d)) : []) if (n.endsWith('.log')) fs.copyFileSync(path.join(e, d, n), `${OUT}.${r.replace(/:/g, '-')}.${n}`);
}
const z = await strata.stop(s0); log(`stopped: ${JSON.stringify(z)}; the card ${smi('used')} MiB`); process.exit(0);
