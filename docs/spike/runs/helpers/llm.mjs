// HELPER_MODELS_PLAN steps 2 and 3: the three jobs asked of a model behind an OpenAI door, one after the other, thinking off.
//   node llm.mjs <base /v1> <model> <label> [out.json]      HELPER_EXTRA='{"reasoning_effort":"none"}' adds to each request
// Right = the exact label (job 1 also counts an app the request allows as "allowed"); a field is right when it is equal, a
// null included.
import fs from 'node:fs';
import { job1, job2, job3 } from './examples.mjs';

const [base, model, label, out] = process.argv.slice(2);
const extra = JSON.parse(process.env.HELPER_EXTRA || '{}');
const list = (o) => Object.entries(o).map(([k, v]) => `- ${k}: ${v}`).join('\n');
async function ask(prompt, schema) {
  const t = performance.now();
  const r = await fetch(`${base}/chat/completions`, { method: 'POST', signal: AbortSignal.timeout(60000), headers: { 'content-type': 'application/json', authorization: `Bearer ${process.env.LOL_KEY || 'none'}` },
    body: JSON.stringify({ model, temperature: 0, max_tokens: 200, chat_template_kwargs: { enable_thinking: false }, response_format: { type: 'json_schema', json_schema: { name: 'answer', strict: true, schema } }, messages: [{ role: 'user', content: prompt }], ...extra }) });
  const j = await r.json(); const ms = performance.now() - t;
  let v = null; try { const c = j.choices[0].message.content; v = JSON.parse(/\{[\s\S]*\}/.exec(c)?.[0] ?? c); } catch { /* not JSON: wrong */ }
  return { v, ms, tokens: j.usage && [j.usage.prompt_tokens, j.usage.completion_tokens], raw: v ? undefined : JSON.stringify(j).slice(0, 300) };
}
const rows = [];
await ask('Say ok.', { type: 'object', properties: { ok: { type: 'boolean' } }, required: ['ok'], additionalProperties: false });
for (const [job, items] of [[1, job1], [2, job2]]) for (const x of items) {
  const a = await ask(`${x.q}\n${list(x.options)}\n\nText: ${JSON.stringify(x.text)}`, { type: 'object', properties: { answer: { type: 'string', enum: Object.keys(x.options) } }, required: ['answer'], additionalProperties: false });
  const got = a.v && a.v.answer; rows.push({ job, id: x.id, got, want: x.right, ok: x.right.includes(got), allowed: x.right.includes(got) || x.ok.includes(got), ms: a.ms, tokens: a.tokens, raw: a.raw });
}
for (const x of job3) {
  const a = await ask(`Read ${x.what} from the sentence. A field the sentence does not give is null: never guess.\n${list(Object.fromEntries(Object.entries(x.fields).map(([k, f]) => [k, f[1]])))}\n\nSentence: ${JSON.stringify(x.text)}`,
    { type: 'object', properties: Object.fromEntries(Object.entries(x.fields).map(([k, f]) => [k, { type: [f[0], 'null'] }])), required: Object.keys(x.fields), additionalProperties: false });
  const wrong = Object.keys(x.fields).filter((k) => !a.v || a.v[k] !== x.right[k]);
  rows.push({ job: 3, id: x.id, got: a.v, want: x.right, wrong, invented: wrong.filter((k) => x.right[k] === null), ok: !wrong.length, ms: a.ms, tokens: a.tokens, raw: a.raw });
}
const med = (l) => l.sort((a, b) => a - b)[Math.floor(l.length / 2)];
for (const job of [1, 2, 3]) { const l = rows.filter((r) => r.job === job); console.log(`job ${job}: ${l.filter((r) => r.ok).length}/${l.length} right${job === 1 ? `, ${l.filter((r) => r.allowed).length} with the allowed ones` : ''}, median ${Math.round(med(l.map((r) => r.ms)))} ms, slowest ${Math.round(Math.max(...l.map((r) => r.ms)))} ms`); }
for (const r of rows.filter((r) => !r.ok)) console.log(' ', r.id, 'got', JSON.stringify(r.got), 'want', JSON.stringify(r.want), r.wrong ? r.wrong.join(',') : '', r.raw || '');
if (out) fs.writeFileSync(out, JSON.stringify({ label, model, rows }, null, 1));
