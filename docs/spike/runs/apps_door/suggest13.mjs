// Step 2 (2026-12-30): thirteen Craft apps behind the client's own door; does the answer offer the right app, or none? One question a request, no tool is run:
// a first call to the door for an app counts as choosing it (list_apps answered once, then the model goes on).
//   REQS=requests13.json DOOR=<checkout>/shell/build/main/appsDoor.js node suggest13.mjs <condition: list|nolist|none> <out.json> [gate] [at once]
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
const [cond, out, gate = 'http://127.0.0.1:4780/v1', par = '4'] = process.argv.slice(2);
const here = path.dirname(new URL(import.meta.url).pathname.replace(/^\/(\w:)/, '$1'));
const reqs = JSON.parse(fs.readFileSync(path.join(here, process.env.REQS || 'requests.json'), 'utf8'));
const NAMES = { soundcraft: /sound\s?craft/i, deckcraft: /deck\s?craft/i, wordcraft: /word\s?craft/i, gridcraft: /grid\s?craft/i, pdfcraft: /pdf\s?craft/i, photocraft: /photo\s?craft/i, vectorcraft: /vector\s?craft/i, designcraft: /design\s?craft/i, figcraft: /fig\s?craft/i, effectcraft: /effect\s?craft/i, filmcraft: /film\s?craft/i, anicraft: /ani\s?craft/i, cadcraft: /cad\s?craft/i, blender: /blender/i, twinmotion: /twin\s?motion/i, unreal: /unreal/i, comfyq: /comfy\s?q/i, computer: /the computer|le computer|llmonlan'?s? computer|node graph|graphe de n/i };
// The door's own words, asked of the door itself, so both halves of step 0 test one text.
async function door() {
  if (cond === 'none') return { instructions: '', tools: [], call: async () => '' };
  const p = spawn(process.execPath, [path.join(here, 'door-real.mjs'), path.join(os.tmpdir(), 'lol-sugg-root')], { stdio: ['pipe', 'pipe', 'inherit'] });
  let buf = ''; let n = 0; const wait = new Map(); p.stdout.setEncoding('utf8');
  p.stdout.on('data', (d) => { buf += d; let i; while ((i = buf.indexOf('\n')) >= 0) { const m = JSON.parse(buf.slice(0, i)); buf = buf.slice(i + 1); wait.get(m.id)?.(m.result); } });
  const rpc = (method, params = {}) => new Promise((r) => { const id = ++n; wait.set(id, r); p.stdin.write(JSON.stringify({ jsonrpc: '2.0', id, method, params }) + '\n'); });
  const hi = await rpc('initialize');
  return { instructions: hi.instructions, tools: (await rpc('tools/list')).tools, call: async (name, args) => (await rpc('tools/call', { name, arguments: args })).content[0].text, stop: () => p.stdin.end() };
}
const d = await door();
const tools = d.tools.map((t) => ({ type: 'function', function: { name: t.name, description: t.description, parameters: t.inputSchema } }));
const system = ['Today is Tuesday, 29 December 2026.', d.instructions].filter(Boolean).join('\n\n');
const rows = new Array(reqs.length);
async function one(q, i) {
  const t0 = Date.now(); const messages = [{ role: 'system', content: system }, { role: 'user', content: q.ask }];
  let said = ''; const called = []; let steps = 0; let error = '';
  for (; steps < 3; steps++) {
    const r = await fetch(`${gate}/chat/completions`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ model: 'assistant', messages, ...(tools.length ? { tools } : {}), max_tokens: 4096 }) });
    const j = await r.json(); if (!j.choices) { error = JSON.stringify(j).slice(0, 200); break; }
    const m = j.choices[0].message; said += `${m.content || ''}\n`;
    if (!m.tool_calls?.length) { steps++; break; }
    messages.push({ role: 'assistant', content: m.content || '', tool_calls: m.tool_calls });
    let stop = false;
    for (const c of m.tool_calls) {
      let a = {}; try { a = JSON.parse(c.function.arguments || '{}'); } catch { /* counted as no app */ }
      called.push(`${c.function.name}:${a.app || ''}`);
      if (c.function.name !== 'list_apps') stop = true;
      messages.push({ role: 'tool', tool_call_id: c.id, content: c.function.name === 'list_apps' ? await d.call('list_apps', {}) : '' });
    }
    if (stop) { steps++; break; }
  }
  const named = Object.keys(NAMES).filter((k) => NAMES[k].test(said) || called.some((c) => c.replace('lol-graphs', 'computer').endsWith(`:${k}`)));
  const right = q.want.length ? q.want.some((w) => named.includes(w)) : named.length === 0;
  const wrong = named.filter((k) => !q.want.includes(k) && !q.may.includes(k));
  rows[i] = { id: q.id, ask: q.ask, want: q.want, named, called, right, wrong, steps, seconds: (Date.now() - t0) / 1000, said: said.trim(), error }; fs.appendFileSync(out + 'l', JSON.stringify(rows[i]) + '\n');
}
let next = 0;
await Promise.all(Array.from({ length: Number(par) }, async () => { while (next < reqs.length) { const i = next++; await one(reqs[i], i); } }));
d.stop?.();
const pos = rows.filter((r) => r.want.length); const neg = rows.filter((r) => !r.want.length);
const med = (l) => [...l].sort((a, b) => a - b)[Math.floor(l.length / 2)];
const sum = { cond, offered: `${pos.filter((r) => r.right).length}/${pos.length}`, wrongApp: pos.filter((r) => r.wrong.length).map((r) => r.id), falseSuggestion: neg.filter((r) => r.named.length).map((r) => r.id), missed: pos.filter((r) => !r.right).map((r) => r.id), medianSeconds: med(rows.map((r) => r.seconds)), medianSecondsNoApp: med(neg.map((r) => r.seconds)), errors: rows.filter((r) => r.error).length };
fs.writeFileSync(out, JSON.stringify({ sum, rows }, null, 1)); console.log(JSON.stringify(sum));
