// N people at the same instant, one short choice each: how long the last one waits.
//   node burst.mjs <people> [base /v1] [model]
import { job1 } from './examples.mjs';
const base = process.argv[3] || 'http://127.0.0.1:8000/v1', model = process.argv[4] || 'neutrino-2';
const N = Number(process.argv[2]); const list = (o) => Object.entries(o).map(([k, v]) => `- ${k}: ${v}`).join('\n');
const t0 = performance.now();
const r = await Promise.all(Array.from({ length: N }, async (_, i) => { const x = job1[i % job1.length]; const t = performance.now();
  try { const a = await fetch(`${base}/chat/completions`, { method: 'POST', signal: AbortSignal.timeout(180000), headers: { 'content-type': 'application/json' }, body: JSON.stringify({ model, reasoning_effort: 'none', temperature: 0, max_tokens: 60, response_format: { type: 'json_schema', json_schema: { name: 'a', strict: true, schema: { type: 'object', properties: { answer: { type: 'string', enum: Object.keys(x.options) } }, required: ['answer'], additionalProperties: false } } }, messages: [{ role: 'user', content: `${x.q}\n${list(x.options)}\n\nText: ${JSON.stringify(x.text)}` }] }) });
    const j = await a.json(); return { s: a.status, ms: performance.now() - t, ok: x.right.concat(x.ok || []).includes(JSON.parse(j.choices[0].message.content).answer) }; } catch (e) { return { s: String(e.name || e), ms: performance.now() - t, ok: false }; } }));
const ms = r.map((x) => x.ms).sort((a, b) => a - b);
console.log(`${N} at once: ${r.filter((x) => x.s === 200).length} answered, ${r.filter((x) => x.ok).length} right, middle ${Math.round(ms[N >> 1])} ms, last ${Math.round(ms[N - 1])} ms`);
