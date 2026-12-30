// node texts.mjs <base url> <out.json> <width> <cond:n,cond:n,…>   French texts under several samplings; count.ps1 -file <out.json> [-words] counts the words Windows refuses.
import fs from 'node:fs';
const [, , BASE, OUT, W, SPEC] = process.argv;
const PLACES = ['une gare la nuit', 'un marché couvert', 'une piscine vide', 'un atelier de sérigraphie', 'une bibliothèque un dimanche', 'un parking souterrain', 'une serre tropicale', 'un tram à 6 h du matin', 'un phare en hiver', 'une cour de récréation', 'un cinéma de quartier', 'un chantier naval'];
const ASK = [(p) => `On te donne un mot. Propose exactement trois idées d'affiche en français, chacune avec un titre et deux phrases qui décrivent l'image.\n\n${p}`,
  (p) => `On te donne le nom d'un lieu. Propose exactement trois ambiances sonores pour ce lieu, en français, chacune avec un titre court et deux phrases.\n\n${p}`,
  (p) => `Écris en français un court texte de 120 mots, pour des étudiants en design, qui décrit ce lieu et ses matières.\n\n${p}`];
const off = { chat_template_kwargs: { enable_thinking: false }, max_tokens: 900 }; const on = { max_tokens: 8000 };
const C = { now: off, card: { ...off, temperature: 0.7, top_p: 0.8, top_k: 20 }, card_pp1: { ...off, temperature: 0.7, top_p: 0.8, top_k: 20, presence_penalty: 1 }, card_pp0: { ...off, temperature: 0.7, top_p: 0.8, top_k: 20, presence_penalty: 0 }, think_now: on, think_pp0: { ...on, presence_penalty: 0 }, think_cool: { ...on, temperature: 0.6 } };
const spec = SPEC.split(',').map((x) => x.split(':')); const jobs = [];
for (let i = 0; i < Math.max(...spec.map((x) => +x[1])); i++) for (const [c, n] of spec) if (i < +n) jobs.push({ c, i });
const out = []; const t0 = Date.now();
await Promise.all(Array.from({ length: +W }, async () => { for (let j; (j = jobs.shift());) {
  const r = await fetch(`${BASE}/chat/completions`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ model: 'assistant', messages: [{ role: 'user', content: ASK[j.i % 3](PLACES[(j.i * 5) % 12]) }], ...C[j.c] }) }).catch((e) => ({ status: 0, json: async () => ({ e: e.message }) }));
  const b = await r.json().catch(() => ({})); const ch = (b.choices || [])[0] || {};
  out.push({ ...j, status: r.status, end: ch.finish_reason, tok: b.usage?.completion_tokens, text: ch.message?.content || '', note: ch.message?.content ? '' : JSON.stringify(b).slice(0, 160) });
} }));
fs.writeFileSync(OUT, JSON.stringify(out)); console.log(`${BASE}: ${out.length} in ${((Date.now() - t0) / 1000).toFixed(0)} s; status ${[...new Set(out.map((o) => o.status))]}; ends ${[...new Set(out.map((o) => o.end))]}; ${[...new Set(out.map((o) => o.note).filter(Boolean))].slice(0, 2).join(' / ')}`);
