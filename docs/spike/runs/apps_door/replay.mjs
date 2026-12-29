// The sixty requests of step 0, with the prompt and the tools a real Open WebUI 0.14.3 sent through the client.
// captured.json is not kept here (it holds Open WebUI's own tool texts): put a recorder between the client and the farm, send
// one message in a new chat, and write { system, tools, extra } from that request (extra: its other settings).
//   node replay.mjs <full|here|off> <out.json> [gate] [at once]
//   full: step 0's fifteen apps in the list; here: this computer's list as sent; off: the same request without the door
import fs from 'node:fs'; import path from 'node:path';
const [cond, out, gate = 'http://127.0.0.1:4780/v1', par = '6'] = process.argv.slice(2);
const here = path.dirname(new URL(import.meta.url).pathname.replace(/^\/(\w:)/, '$1'));
const cap = JSON.parse(fs.readFileSync(path.join(here, 'captured.json'), 'utf8'));
const reqs = JSON.parse(fs.readFileSync(path.join(here, 'requests.json'), 'utf8'));
const apps = JSON.parse(fs.readFileSync(path.join(here, 'apps-suggest.json'), 'utf8'));
const NAMES = { photocraft: /photo\s?craft/i, vectorcraft: /vector\s?craft/i, designcraft: /design\s?craft/i, figcraft: /fig\s?craft/i, effectcraft: /effect\s?craft/i, filmcraft: /film\s?craft/i, anicraft: /ani\s?craft/i, cadcraft: /cad\s?craft/i, blender: /blender/i, twinmotion: /twin\s?motion/i, unreal: /unreal/i, comfyq: /comfy\s?q/i, computer: /the computer|le computer|llmonlan'?s? computer|node graph|graphe de n/i };
const [head, list] = cap.system.split('Installed:\n');
const lines = cond === 'full' ? apps.map((a) => `- ${a.name} (${a.id}, ${a.on ? 'on' : 'off'}): ${a.what}`).join('\n') : list;
const system = cond === 'off' ? head.split('\n')[0] : `${head}Installed:\n${lines}`; const have = cond === 'off' ? [] : [...lines.matchAll(/^- .*? \(([\w-]+), /gm)].map((m) => m[1]);
const tools = cond === 'off' ? cap.tools.filter((t) => !t.function.name.startsWith('lol-apps_')) : cap.tools;
const rows = new Array(reqs.length);
async function one(q, i) {
  const t0 = Date.now(); const messages = [{ role: 'system', content: system }, { role: 'user', content: q.ask }];
  let said = ''; const called = []; let steps = 0; let error = ''; let tokens = 0; let prompt = 0;
  for (; steps < 5; steps++) {
    const r = await fetch(`${gate}/chat/completions`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ ...cap.extra, model: 'assistant', stream: false, messages, tools, max_tokens: 6000 }) });
    const j = await r.json().catch((e) => ({ e: e.message })); if (!j.choices) { error = JSON.stringify(j).slice(0, 200); break; }
    tokens += j.usage?.completion_tokens || 0; prompt = prompt || j.usage?.prompt_tokens || 0;
    const m = j.choices[0].message; said += `${m.content || ''}\n`;
    if (!m.tool_calls?.length) { steps++; break; }
    messages.push({ role: 'assistant', content: m.content || '', tool_calls: m.tool_calls });
    let stop = false;
    for (const c of m.tool_calls) {
      let a = {}; try { a = JSON.parse(c.function.arguments || '{}'); } catch { /* counted as no app */ }
      const n = c.function.name; called.push(`${n}:${a.app || ''}`);
      if ((n.startsWith('lol-apps_') && n !== 'lol-apps_list_apps') || n === 'ask_user') { stop = true; if (n === 'ask_user') said += `${JSON.stringify(a)}\n`; }
      messages.push({ role: 'tool', tool_call_id: c.id, content: n === 'lol-apps_list_apps' ? lines : n === 'get_current_timestamp' ? '2026-12-29 21:30' : '[]' });
    }
    if (stop) { steps++; break; }
  }
  const named = Object.keys(NAMES).filter((k) => NAMES[k].test(said) || called.some((c) => c.endsWith(`:${k}`)));
  const want = q.want.filter((w) => have.includes(w));
  rows[i] = { id: q.id, ask: q.ask, want, plain: !q.want.length, named, called, right: want.length ? want.some((w) => named.includes(w)) : null, wrong: named.filter((k) => !q.want.includes(k) && !q.may.includes(k)), steps, tokens, prompt, seconds: (Date.now() - t0) / 1000, said: said.trim(), error };
}
let next = 0; const T = Date.now();
await Promise.all(Array.from({ length: Number(par) }, async () => { while (next < reqs.length) { const i = next++; await one(reqs[i], i); } }));
const pos = rows.filter((r) => r.want.length), neg = rows.filter((r) => r.plain); const med = (l) => [...l].sort((a, b) => a - b)[Math.floor(l.length / 2)];
const own = {}; for (const r of rows) for (const c of r.called) if (!c.startsWith('lol-apps_')) own[c.split(':')[0]] = (own[c.split(':')[0]] || 0) + 1;
const sum = { cond, offered: `${pos.filter((r) => r.right).length}/${pos.length}`, missed: pos.filter((r) => !r.right).map((r) => r.id), wrongApp: rows.filter((r) => !r.plain && r.wrong.length).map((r) => `${r.id}:${r.wrong}`), falseSuggestion: neg.filter((r) => r.named.length).map((r) => `${r.id}:${r.named}`), plain: neg.length, ownTools: own, prompt: med(rows.map((r) => r.prompt)), medianSeconds: med(rows.map((r) => r.seconds)), medianTokensPlain: med(neg.map((r) => r.tokens)), errors: rows.filter((r) => r.error).length, wall: (Date.now() - T) / 1000 };
fs.writeFileSync(out, JSON.stringify({ sum, rows }, null, 1)); console.log(JSON.stringify(sum));
