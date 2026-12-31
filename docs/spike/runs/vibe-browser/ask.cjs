// tokens of a text or a tool list, by the farm's own count (prompt_tokens), needs the spark lock
const fs = require('fs'); const F = process.env.TRIAL_FARM;
async function count(body) { const r = await fetch(F + '/chat/completions', { method: 'POST', headers: { 'content-type': 'application/json', authorization: 'Bearer lol' }, body: JSON.stringify({ model: 'assistant', max_tokens: 1, messages: [{ role: 'user', content: 'x' }], ...body }) }); const j = await r.json(); if (!j.usage) throw new Error(JSON.stringify(j).slice(0, 300)); return j.usage.prompt_tokens; }
(async () => {
  const W = process.env.TRIAL_WORK, base = await count({}); console.log('base', base);
  for (const [n, f] of [['window tools', 'list/window/tools-openai.json'], ['playwright filtered', 'list/playwright/tools-openai.json'], ['playwright stock', 'list/playwright/stock-openai.json']]) console.log(n, await count({ tools: JSON.parse(fs.readFileSync(W + '/' + f)) }) - base);
  if (fs.existsSync(W + '/sizes')) for (const f of fs.readdirSync(W + '/sizes').filter((x) => x.endsWith('.txt'))) console.log(f, await count({ messages: [{ role: 'user', content: 'x' + fs.readFileSync(W + '/sizes/' + f, 'utf8') }] }) - base);
  const pics = process.argv.slice(2); for (const p of pics) { const b = fs.readFileSync(p); console.log(p.split(/[\\/]/).slice(-3).join('/'), b.readUInt32BE(16) + 'x' + b.readUInt32BE(20), Math.round(b.length / 1024) + ' KB', await count({ messages: [{ role: 'user', content: [{ type: 'text', text: 'x' }, { type: 'image_url', image_url: { url: 'data:image/png;base64,' + b.toString('base64') } }] }] }) - base); }
})().catch((e) => { console.log('ERR', e.message); process.exit(1); });
