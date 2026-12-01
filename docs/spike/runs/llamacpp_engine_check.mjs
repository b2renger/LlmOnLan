// A llama.cpp bump's check for the engine (night n° 23, 2026-12-01; run for b12774, DEVLOG of that date): the new build
// with the farm's own argv (llamacpp.argsFor), on scratch port 18191, loopback.
// 1. the /metrics names perf.js reads are there; one short chat answers;
// 2. with the MTP draft on a quant that has no MTP head, it exits with the line explainEngineFailure quotes.
//   node docs/spike/runs/llamacpp_engine_check.mjs <repo farm dir> <new build's bin dir> <a stripped (no MTP head) model.gguf>
// Also: every flag argsFor and embed.argsFor pass must appear in the new build's `llama-server --help`.
import { spawn } from 'node:child_process';
import path from 'node:path';
import { createRequire } from 'node:module';

const [farmDir, bin, model] = process.argv.slice(2);
const require = createRequire(path.join(farmDir, 'x.js'));
const L = require('./src/llamacpp');
const PORT = 18191;
const cfg = (mtp) => ({ proxy: { host: '127.0.0.1' }, llamacpp: { host: '127.0.0.1', port: PORT, contextLength: 8192, contextResolved: 8192, ngl: 99, parallel: 2, flashAttention: true, kvCacheType: 'q8_0', mtp, draftNMax: 3, cacheRam: 8192, kvUnified: true } });
const WANT = ['tokens_predicted_total', 'tokens_predicted_seconds_total', 'prompt_tokens_total', 'prompt_seconds_total', 'prompt_tokens_cached_total', 'requests_processing', 'requests_deferred', 'kv_cache_usage_ratio'];

const run = (mtp) => {
  const args = L.argsFor(cfg(mtp), model);
  const child = spawn(path.join(bin, 'llama-server.exe'), args, { windowsHide: true, stdio: ['ignore', 'pipe', 'pipe'] });
  let log = ''; const keep = (d) => { log = (log + d).slice(-20000); };
  child.stdout.on('data', keep); child.stderr.on('data', keep);
  let exited = null; child.on('exit', (c) => { exited = c; });
  return { child, log: () => log, exited: () => exited, args };
};
const wait = async (s, ms) => {
  const t0 = Date.now();
  while (Date.now() - t0 < ms) {
    if (s.exited() !== null) return 'exited';
    try { const r = await fetch(`http://127.0.0.1:${PORT}/health`); if (r.status === 200) return 'ready'; } catch {}
    await new Promise((r) => setTimeout(r, 500));
  }
  return 'timeout';
};

const a = run(false);
try {
  const t0 = Date.now();
  const st = await wait(a, 180000);
  console.log(`1. mtp off: ${st} in ${((Date.now() - t0) / 1000).toFixed(1)} s; argv flags: ${a.args.filter((x) => /^-/.test(x)).join(' ')}`);
  if (st === 'ready') {
    const chat = await fetch(`http://127.0.0.1:${PORT}/v1/chat/completions`, { method: 'POST', headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ messages: [{ role: 'user', content: 'Say the word bonjour and nothing else.' }], max_tokens: 400, chat_template_kwargs: { enable_thinking: false } }) });
    const j = await chat.json();
    console.log('   chat:', chat.status, JSON.stringify(j.choices && j.choices[0] && j.choices[0].message && j.choices[0].message.content).slice(0, 80), j.usage ? JSON.stringify(j.usage) : '');
    const m = await (await fetch(`http://127.0.0.1:${PORT}/metrics`)).text();
    const have = new Set([...m.matchAll(/^llamacpp:([a-z_]+)/gm)].map((x) => x[1]));
    console.log('   /metrics missing:', WANT.filter((w) => !have.has(w)).join(' ') || 'none', `(${have.size} names)`);
  } else console.log(a.log().slice(-1500));
} finally { a.child.kill(); }
await new Promise((r) => setTimeout(r, 3000));

const b = run(true);
try {
  const st = await wait(b, 120000);
  const lines = b.log().split(/\r?\n/).filter((l) => /error|failed|doesn't contain|unknown/i.test(l));
  console.log(`2. mtp on a stripped quant: ${st}${b.exited() !== null ? ` (code ${b.exited()})` : ''}; explainEngineFailure's line: ${lines.some((l) => /doesn't contain MTP layers/i.test(l)) ? 'present' : 'ABSENT'}`);
  for (const l of lines.slice(-4)) console.log('   ' + l.slice(0, 200));
} finally { b.child.kill(); }
