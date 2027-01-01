// The same twenty questions and five others as docs-ask.mjs, with the product's own words (shell/renderer/docs/ask.mjs): is the STEP right too?
//   node docs-step.mjs <a checkout> <name> <host:port> <where to write> [runs]
// The right steps are in questions-steps.json, written before the first answer. The bar of the plan: the tutorial 16 of 20, the refusals 4 of 5, the step 14 of 20; else no step.
import fs from 'node:fs'; import path from 'node:path'; import crypto from 'node:crypto'; import { pathToFileURL } from 'node:url';
const [we, who, host, to, runs = '3'] = process.argv.slice(2); const { SCHEMA, prompt, read } = await import(pathToFileURL(path.join(we, 'shell/renderer/docs/ask.mjs')).href);
const { promptFor } = await import(pathToFileURL(path.join(we, 'shell/renderer/chat/app/json.mjs')).href);   // ASK_WORDS=1: as the client asks Muse Glimmer since 2027-01-01 (ask.mjs ASKED_IN_WORDS)
const here = (f) => fs.readFileSync(new URL(f, import.meta.url), 'utf8'); const STEPS = JSON.parse(here('./questions-steps.json'));
const NONE = ['comment inviter un collègue dans ma discussion', 'comment imprimer une affiche sur l’imprimante de l’école', 'comment noter les copies de mes élèves', 'how do I send an e-mail from the chat', 'how do I change my password'];
const Q = [...JSON.parse(here('./questions.json')), ...NONE.map((q) => [q, null])]; const out = [];
console.log('before the first answer: sha256', crypto.createHash('sha256').update(here('./docs-step.mjs')).update(here('./questions.json')).update(here('./questions-steps.json')).update(prompt('x')).digest('hex'), new Date().toString(), '|', prompt('').length, 'characters');
for (let run = 1; run <= +runs; run++) for (const [i, [q, ok]] of Q.entries()) {
    const t0 = Date.now(); let said = '', v = null;
    try { const r = await (await fetch(`http://${host}/v1/chat/completions`, { method: 'POST', headers: { 'content-type': 'application/json', authorization: 'Bearer lol' }, body: JSON.stringify({ model: 'assistant', stream: false, max_tokens: 2048, ...(process.env.ASK_T ? { temperature: Number(process.env.ASK_T) } : {}), chat_template_kwargs: { enable_thinking: false }, ...(process.env.ASK_WORDS ? {} : { response_format: { type: 'json_schema', json_schema: { name: 'docs', strict: true, schema: SCHEMA } } }), messages: [...(process.env.ASK_WORDS ? [{ role: 'system', content: promptFor(SCHEMA) }] : []), { role: 'user', content: prompt(q) }] }), signal: AbortSignal.timeout(90000) })).json(); said = r.choices ? r.choices[0].message.content : JSON.stringify(r); v = JSON.parse(said); } catch (e) { said = said || String(e); }
    const a = read(v); const want = a && STEPS[a.id] && (Array.isArray(STEPS[a.id]) ? STEPS[a.id] : STEPS[a.id][q]) || [];
    const good = ok ? !!a && ok.includes(a.id) : !!v && !a; out.push({ run, lang: ok ? (i < 10 ? 'fr' : 'en') : 'none', q, id: a ? a.id : v ? 'none' : 'no answer', step: a ? a.step : 0, good, goodStep: !!ok && good && want.includes(a.step), why: (v ? v.reason : said).slice(0, 200), ms: Date.now() - t0 });
}
fs.writeFileSync(to, JSON.stringify({ who, out }, null, 1));
for (let run = 1; run <= +runs; run++) { const o = out.filter((x) => x.run === run); console.log(who, 'run', run, '| tutorial', o.filter((x) => x.lang !== 'none' && x.good).length, 'of 20 | step', o.filter((x) => x.goodStep).length, 'of 20 | refused', o.filter((x) => x.lang === 'none' && x.good).length, 'of 5 |', (o.reduce((a, x) => a + x.ms, 0) / 25000).toFixed(2), 's each'); }
for (const x of out.filter((y) => !y.good || (y.lang !== 'none' && !y.goodStep))) console.log(`${x.run} | ${x.q} -> ${x.id}.${x.step} | ${x.why}`);
