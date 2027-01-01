// Are replies whole when N people ask at once? Each asks for a different run of numbers, whose right answer is known:
// a reply that stops early, skips or mixes with a neighbour's fails. node whole.mjs <N> <rounds> <url> <model> [think]
const [N, R, URL_, MODEL, THINK] = [Number(process.argv[2]), Number(process.argv[3]), process.argv[4], process.argv[5], process.argv[6] === 'think'];
let ok = 0; const bad = []; const t0 = Date.now(); let toks = 0;
for (let r = 0; r < R; r++) await Promise.all(Array.from({ length: N }, async (_, p) => {
  const a = 1000 * (p + 1) + 7 * r, n = 150; const want = Array.from({ length: n }, (_, i) => a + i).join(', ');
  const body = { model: MODEL, max_tokens: THINK ? 6000 : 2000, temperature: 0, chat_template_kwargs: { enable_thinking: THINK },
    messages: [{ role: 'user', content: `Write every whole number from ${a} to ${a + n - 1}, in order, separated by a comma and a space, on one line. Nothing else.` }] };
  try {
    const res = await fetch(URL_, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body), signal: AbortSignal.timeout(180000) });
    const j = await res.json(); const c = j.choices?.[0]; const got = (c?.message?.content || '').trim().replace(/\s+/g, ' ').replace(/\.$/, ''); toks += j.usage?.completion_tokens || 0;
    if (got === want) ok++; else { const g = got.split(', '); let k = 0; while (k < g.length && Number(g[k]) === a + k) k++; bad.push({ r, p, status: res.status, finish: c?.finish_reason, right: k, of: n, tail: got.slice(-40), err: j.error?.message?.slice(0, 120) }); }
  } catch (e) { bad.push({ r, p, err: String(e.message) }); }
}));
const s = (Date.now() - t0) / 1000;
console.log(JSON.stringify({ N, rounds: R, asked: N * R, whole: ok, bad: bad.length, seconds: +s.toFixed(1), tokensPerSecond: Math.round(toks / s) })); for (const b of bad.slice(0, 8)) console.log(JSON.stringify(b));
