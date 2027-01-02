import fs from 'node:fs';
const src = fs.readFileSync(process.argv[2], 'utf8'); const PL = eval(src.match(/const PLACES = (\[[\s\S]*?\]);/)[1]);
const p = PL[8];   // not one of the 48: the run never asked this place for a text of 120 words; asked once with each room, to see where the tokens go
const m = `Écris en français un court texte de 120 mots, pour des étudiants en design, qui décrit ce lieu et ses matières.\n\n${p}`;
for (const room of [900, 4000]) { const r = await fetch('http://10.10.16.218:4000/v1/chat/completions', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ model: 'assistant', messages: [{ role: 'user', content: m }], chat_template_kwargs: { enable_thinking: false }, max_tokens: room }) });
  const b = await r.json(); const c = b.choices[0]; const think = c.message.reasoning_content || c.message.reasoning || ''; console.log(room, c.finish_reason, b.usage.completion_tokens, 'tokens; text', (c.message.content || '').length, 'letters; thought', think.length, 'letters:', think.slice(0, 160).replace(/\n/g, ' ')); }
