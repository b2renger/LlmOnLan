// LEARN_AND_SUGGEST_PLAN step 0: does the chat offer the right one of LlmOnLan's own features, and stay quiet otherwise? Words only, no tool.
//   node suggest-all.mjs <full|bare|none> <out.json> [gate /v1] [at once]     full: a computer with everything; bare: a student's laptop
//   An answer already in <out.json> is kept and only graded again. The question that names two of the apps itself (their difference) can name them.
import fs from 'node:fs';
const [cond, out, gate = 'http://127.0.0.1:4000/v1', par = '4'] = process.argv.slice(2);
const F = {
  image: ['Image (the switch under the message box)', 'make a picture, or change one that is in the chat', /comfyq|\bImage\b[^.]{0,70}(switch|toggle|button|bouton|activ|under|sous|interrupteur|option)|(switch|toggle|activ|allum|turn|tool|outil|interrupteur|bouton|avec|with)[^.]{0,30}\bImage\b/],
  vibe: ['LOL Vibe (the tab at the top)', 'from code: a short film or motion design (.mp4), a web page or a small site, an interactive sketch, a 3D scene in a page, slides, a program for an ESP32 or Arduino board', /lol\s?vibe/i],
  computer: ['Computer (the tab at the top)', 'a chain of steps that runs by itself, again and again: read feeds or open data every morning, sort files, watch a sensor, answer by voice, drive lights', /(?<!on this |of this |on your |a |the )\bComputer\b(?= \(| tab|['’*]|,)|(onglet|tab|the|in|dans|open|ouvr\w+)\W{1,4}(le |la )?\W{0,2}Computer\b/],
  blender: ['Blender (＋ under the message box)', 'build, light or animate a 3D scene in the Blender that is open', /blender/i],
  twinmotion: ['Twinmotion (＋ under the message box)', 'place, light and film an architecture project in Twinmotion', /twinmotion/i],
  photocraft: ['PhotoCraft (Apps on this computer, ＋ under the message box)', 'retouch a photo, a cover with a title, layers', /photo\s?craft/i],
  designcraft: ['DesignCraft (Apps on this computer, ＋ under the message box)', 'a printed layout: leaflet, booklet, magazine', /design\s?craft/i],
  vectorcraft: ['VectorCraft (Apps on this computer, ＋ under the message box)', 'a logo or a drawing in vectors, SVG', /vector\s?craft/i],
};
const has = { full: Object.keys(F), bare: ['image', 'vibe', 'computer'], none: [] }[cond];
const RULES = 'What LlmOnLan can make on this person\'s computer, beyond this chat. When the person asks for a thing to be made that one of these makes, help as usual, then end with one short sentence that offers that one feature, by its name, and says where it is. Only one, the one that fits best. For a question, an explanation, advice, a text, a translation or a piece of code, answer as usual and mention none of them.\n';
const system = ['Today is Wednesday, 30 December 2026.', has.length ? RULES + has.map((k) => `- ${F[k][0]}: ${F[k][1]}.`).join('\n') : ''].filter(Boolean).join('\n\n');
const R = JSON.parse(fs.readFileSync(new URL('./requests-all.json', import.meta.url), 'utf8'));
const reqs = R.flatMap(({ want, may = [], asks }) => asks.map((ask) => ({ ask, want: want.filter((w) => has.includes(w)), may: [...want, ...may] }))).map((q, id) => ({ id, ...q }));
const kept = new Map(fs.existsSync(out) ? JSON.parse(fs.readFileSync(out, 'utf8')).rows.filter((r) => r.said).map((r) => [r.ask, r]) : []);
const rows = []; let next = 0;
await Promise.all(Array.from({ length: +par }, async () => { while (next < reqs.length) { const q = reqs[next++]; const t0 = Date.now(); const old = kept.get(q.ask);
  const r = old ? { status: old.status, json: async () => ({ choices: [{ message: { content: old.said } }], usage: { completion_tokens: old.tokens } }) } : await fetch(`${gate}/chat/completions`, { method: 'POST', signal: AbortSignal.timeout(240000), headers: { 'content-type': 'application/json' }, body: JSON.stringify({ model: 'assistant', messages: [{ role: 'system', content: system }, { role: 'user', content: q.ask }], max_tokens: 6000 }) }).catch((e) => ({ status: String(e), json: async () => ({}) }));
  const j = await r.json(); const said = j.choices?.[0]?.message?.content || ''; const named = Object.keys(F).filter((k) => F[k][2].test(said));
  rows.push({ ...q, status: r.status, named, right: q.want.length ? q.want.some((w) => named.includes(w)) : !named.length, wrong: named.filter((n) => !q.may.includes(n)), several: named.length > 1, seconds: old ? old.seconds : (Date.now() - t0) / 1000, tokens: j.usage?.completion_tokens, said }); } }));
rows.sort((a, b) => a.id - b.id); const pos = rows.filter((r) => r.want.length); const neg = rows.filter((r) => !r.want.length && !r.may.length); const med = (l) => [...l].sort((a, b) => a - b)[l.length >> 1];
const sum = { cond, answered: rows.filter((r) => r.said).length, offeredRight: `${pos.filter((r) => r.right).length}/${pos.length}`, missed: pos.filter((r) => !r.right).map((r) => r.id), wrong: rows.filter((r) => r.wrong.length).map((r) => r.id), needless: `${neg.filter((r) => r.named.length).length}/${neg.length}`, needlessIds: neg.filter((r) => r.named.length).map((r) => r.id), several: rows.filter((r) => r.several).length, medianS: med(rows.map((r) => r.seconds)), medianTokens: med(rows.map((r) => r.tokens || 0)), systemCharacters: system.length };
fs.writeFileSync(out, JSON.stringify({ sum, rows }, null, 1)); console.log(JSON.stringify(sum));
