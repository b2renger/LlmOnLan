// node talks.mjs <base url> <out.json> <width> <long texts.json from texts.mjs … long>
// Long conversations made of earlier long texts: does the next reply end by itself, or repeat itself? ~8k tokens (4 turns) and ~40k (20 turns).
import fs from 'node:fs';
const [, , BASE, OUT, W, TEXTS] = process.argv;
const T = JSON.parse(fs.readFileSync(TEXTS, 'utf8')).filter((x) => x.text).map((x) => x.text);
const NEXT = ['Reprends tout ce que tu as écrit et fais-en une synthèse de 400 mots, en français.', 'Continue avec un nouveau texte de 600 mots, dans le même esprit, sur un autre lieu.', 'Donne en français 30 idées nouvelles qui ne sont dans aucune de tes réponses, une phrase chacune.', 'Compare en français les lieux dont tu as parlé, dans un tableau de 15 lignes, puis conclus en 150 mots.'];
const C = { now: {}, card_pp1: { temperature: 0.7, top_p: 0.8, top_k: 20, presence_penalty: 1 } };
const jobs = []; for (let i = 0; i < 24; i++) for (const c of Object.keys(C)) { jobs.push({ c: `${c} 8k`, i, turns: 4 }); if (i < 8) jobs.push({ c: `${c} 40k`, i, turns: 20 }); }
const again = (t) => { const n = new Map(); for (const l of t.split(/\n|(?<=[.!?])\s/).map((x) => x.trim()).filter((x) => x.length > 25)) n.set(l, (n.get(l) || 0) + 1); return [...n.values()].filter((v) => v > 2).length; };
const out = []; const t0 = Date.now();
await Promise.all(Array.from({ length: +W }, async () => { for (let j; (j = jobs.shift());) {
  const messages = []; for (let k = 0; k < j.turns; k++) messages.push({ role: 'user', content: k ? 'Un autre texte, sur un autre lieu.' : 'Écris-moi un long texte en français sur un lieu.' }, { role: 'assistant', content: T[(j.i * 7 + k) % T.length] });
  messages.push({ role: 'user', content: NEXT[j.i % 4] });
  const r = await fetch(`${BASE}/chat/completions`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ model: 'assistant', max_tokens: 8000, chat_template_kwargs: { enable_thinking: false }, messages, ...C[j.c.split(' ')[0]] }) }).catch((e) => ({ status: 0, json: async () => ({ e: e.message }) }));
  const b = await r.json().catch(() => ({})); const ch = (b.choices || [])[0] || {}; const text = ch.message?.content || '';
  out.push({ ...j, status: r.status, end: ch.finish_reason, in: b.usage?.prompt_tokens, tok: b.usage?.completion_tokens, again: again(text), text, note: text ? '' : JSON.stringify(b).slice(0, 160) });
} }));
fs.writeFileSync(OUT, JSON.stringify(out)); console.log(`${out.length} replies in ${((Date.now() - t0) / 1000).toFixed(0)} s; status ${[...new Set(out.map((o) => o.status))]}`);
for (const c of [...new Set(out.map((o) => o.c))].sort()) { const r = out.filter((o) => o.c === c); const m = (k) => Math.round(r.reduce((a, o) => a + (o[k] || 0), 0) / r.length); console.log(`${c}: ${r.length} replies, ${m('in')} tokens read, ${m('tok')} written, longest ${Math.max(...r.map((o) => o.tok || 0))}, ${r.filter((o) => o.end !== 'stop').length} not ended by themselves, ${r.filter((o) => o.again).length} that say a line three times`); }
