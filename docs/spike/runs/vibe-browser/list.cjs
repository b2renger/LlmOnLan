// VIBE_BROWSER_PLAN, the trial: how many tools each road shows, and how long their descriptions are. No window, no model.
const { hands, WORK } = require(__dirname + '/lib.cjs'); const fs = require('fs');
(async () => { for (const arm of ['window', 'playwright']) { const out = WORK + '/list/' + arm; const h = await hands(arm, 'http://127.0.0.1:9/index.html', out); const t = await h.list(); const as = (x) => JSON.stringify(x.map((t) => ({ type: 'function', function: { name: 'mcp__page__' + t.name, description: t.description, parameters: t.inputSchema } })));
  console.log(arm, t.length, 'tools', as(t).length, 'characters'); fs.writeFileSync(out + '/tools-openai.json', as(t));
  if (arm === 'playwright') { const all = JSON.parse(fs.readFileSync(out + '/all-tools.json')); console.log('stock', all.length, 'tools', as(all).length, 'characters', all.map((x) => x.name).join(' ')); fs.writeFileSync(out + '/stock-openai.json', as(all)); }
  await h.close(); } process.exit(0); })();
