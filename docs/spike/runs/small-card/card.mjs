// node card.mjs <host> <out folder>: a farm with one small card, asked as one person's client asks, one request at a time.
// Written 2027-01-01 before the first answer. What is read: the first word on a new text (bar: 5 s), tokens a second once under
// way (bar: 15), a picture, a tool, a sum with thinking, then texts of about 32,000, 128,000 and 300,000 tokens whose first line
// holds a code asked for at the end, each with a second question on the same text. Each speed twice or more. Stops at the first 429.
import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path';
process.on('uncaughtException', (e) => { console.log('STOPPED', e && e.stack || e); process.exit(1); });
const [, , HOST, OUT, PICTURE] = process.argv; const rows = [];
const clock = () => { const d = new Date(); return [d.getHours(), d.getMinutes(), d.getSeconds()].map((n) => String(n).padStart(2, '0')).join(':'); };
const note = (o) => { rows.push({ at: clock(), ...o }); fs.writeFileSync(path.join(OUT, 'card.json'), JSON.stringify(rows, null, 1)); console.log(clock(), JSON.stringify(o).slice(0, 420)); };
const W = 'river stone lamp paper green window market copper silent garden winter ladder orange harbour velvet thunder pencil island mirror candle forest bridge silver meadow'.split(' ');
const filler = (tokens, seed) => { let x = seed; const out = []; for (let i = 0; i < tokens / 14; i++) { const w = []; for (let k = 0; k < 9; k++) { x = (x * 1103515245 + 12345) % 2147483648; w.push(W[x % W.length]); } out.push(`${i}. ${w.join(' ')}.`); } return out.join('\n'); };
const ask = (messages, { max = 300, thinking = false, temperature = 0, tools } = {}) => new Promise((resolve, reject) => {
    const t0 = performance.now(); let first = 0, last = 0, text = '', think = 0, usage = null, rest = '', finish = '', call = '';
    const body = JSON.stringify({ model: 'assistant', stream: true, stream_options: { include_usage: true }, max_tokens: max, temperature, chat_template_kwargs: { enable_thinking: thinking }, messages, ...(tools ? { tools } : {}) });
    const r = http.request({ host: HOST, port: 4000, path: '/v1/chat/completions', method: 'POST', headers: { 'content-type': 'application/json', authorization: 'Bearer lol', 'content-length': Buffer.byteLength(body) } }, (res) => {
        if (res.statusCode !== 200) { let b = ''; res.on('data', (c) => { b += c; }); res.on('end', () => { console.log(clock(), 'HTTP', res.statusCode, b.slice(0, 300)); if (res.statusCode === 429) process.exit(3); resolve({ error: res.statusCode, body: b.slice(0, 300) }); }); return; }
        res.setEncoding('utf8'); res.on('data', (c) => { rest += c; const ls = rest.split('\n'); rest = ls.pop(); for (const l of ls) { if (!l.startsWith('data: ') || l.includes('[DONE]')) continue; let j; try { j = JSON.parse(l.slice(6)); } catch { continue; } if (j.usage) usage = j.usage; const ch = (j.choices || [])[0]; if (!ch) continue; const d = ch.delta || {}; if (ch.finish_reason) finish = ch.finish_reason;
            if (d.tool_calls) call += d.tool_calls.map((x) => (x.function ? (x.function.name || '') + (x.function.arguments || '') : '')).join(''); const r1 = d.reasoning_content || d.reasoning; if (r1) think += r1.length; if (d.content || r1 || d.tool_calls) { if (!first) first = performance.now(); last = performance.now(); } if (d.content) text += d.content; } });
        res.on('end', () => { const out = usage ? usage.completion_tokens : null; resolve({ first: +((first - t0) / 1000).toFixed(2), total: +((performance.now() - t0) / 1000).toFixed(1), prompt: usage && usage.prompt_tokens, cached: usage && usage.prompt_tokens_details && usage.prompt_tokens_details.cached_tokens, out, rate: out > 20 ? +((out - 1) / ((last - first) / 1000)).toFixed(1) : null, finish, think, call, text }); }); });
    r.on('error', reject); r.setTimeout(900000, () => r.destroy(new Error('15 min'))); r.end(body); });
const show = (what, r, more = {}) => note({ what, first: r.first, rate: r.rate, prompt: r.prompt, cached: r.cached, out: r.out, total: r.total, finish: r.finish, error: r.error, ...more });
const U = (content) => ({ role: 'user', content }); const A = (content) => ({ role: 'assistant', content });

show('hello', await ask([U('Dis bonjour en une phrase.')], { max: 60 }));
for (const run of [1, 2]) {                                                            // a new text of about 4,000 tokens, then two questions more
    const m = [U(`${filler(4000, 11 + run)}\n\nÉcris en français un texte de 250 mots inspiré par cinq mots de cette liste.`)];
    for (const [i, next] of ['', 'Raconte maintenant la même chose du point de vue d’un enfant, en 250 mots.', 'Propose une affiche pour ce texte : composition, couleurs, typographie, en 250 mots.'].entries()) { if (next) m.push(U(next)); const r = await ask(m, { max: 400, temperature: 0.6 }); m.push(A(r.text)); show(`4,000 tokens, run ${run}, question ${i + 1}`, r); }
}
for (const run of [1, 2]) show(`a page of code, run ${run}`, await ask([U(`Write one HTML file: a p5.js sketch of ${run === 1 ? 'a flock of birds' : 'rain on a window'} that reacts to the mouse. Only the code.`)], { max: 1500, temperature: 0.6 }));
if (PICTURE) { const url = `data:image/${PICTURE.endsWith('png') ? 'png' : 'jpeg'};base64,${fs.readFileSync(PICTURE).toString('base64')}`; for (const q of ['List the objects on this table, one a line.', 'What is lying on the sheet of paper?']) { const r = await ask([U([{ type: 'image_url', image_url: { url } }, { type: 'text', text: q }])], { max: 200 }); show(`a picture: ${q}`, r, { text: (r.text || '').slice(0, 300) }); } }
{ const tools = [{ type: 'function', function: { name: 'set_light', description: 'Turn a lamp on or off.', parameters: { type: 'object', properties: { room: { type: 'string' }, on: { type: 'boolean' } }, required: ['room', 'on'] } } }]; const r = await ask([U('Éteins la lampe de l’atelier.')], { max: 200, tools }); show('a tool', r, { call: r.call }); }
{ const r = await ask([U('A class of 27 shares 4 printers; each poster takes 18 minutes and each student prints 2. How many hours until the last poster is out, all printers running without a pause? Give the number.')], { max: 6000, thinking: true }); show('a sum with thinking (27 x 2 = 54 posters, 14 rounds, 4.2 h)', r, { think: r.think, text: (r.text || '').slice(-200) }); }
for (const [size, seed] of [[32000, 5], [128000, 6], [300000, 7]]) {
    const code = `HERON-${size / 1000}-${seed * 731}`; const m = [U(`The code is ${code}.\n${filler(size * 0.93, seed)}\n\nWhat is the code given on the very first line? Then write 150 words on a river.`)];
    const r = await ask(m, { max: 300 }); show(`a text of about ${size} tokens`, r, { found: (r.text || '').includes(code) }); if (r.error) continue;
    m.push(A(r.text), U('And in 150 words, the same river in winter.')); show(`the same text, a second question (${size})`, await ask(m, { max: 300 }));
}
console.log('done');
