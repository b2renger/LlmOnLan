// Can a farm's model drive a program through its stdio MCP server? The server's own tools, unchanged, given to the model
// behind a farm's gate; the model calls them until it answers. Prints each call, writes the whole run beside the result.
//   node docs/spike/runs/mcp_stdio_check.mjs <task.json> <out folder> [gate URL, default http://127.0.0.1:4780/v1]
// task.json: {"server": ["C:/…/photocraft-cli.exe", "mcp", "--headless", …], "ask": "what a person writes",
//   "picture": "a file sent with the request, or a list of them, optional", "tools": ["only these", …] (optional), "steps": 30,
//   "inside": "C:/one/folder" (optional: a call that names a path anywhere else is refused, for a server with no fence),
//   "about": "what the model is told beside the server's own words" (optional), "seconds": 480 (optional: stopped after that),
//   "after": "another run's messages.json" (optional: the same talk goes on, with "ask" as the next thing said to the model)}
// KEY in the environment: the farm's key.
// A picture a tool gives back is shown to the model as Open WebUI shows it: a user message that holds it.
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

const [taskFile, out, gate = 'http://127.0.0.1:4780/v1'] = process.argv.slice(2);
const task = JSON.parse(fs.readFileSync(taskFile, 'utf8'));
fs.mkdirSync(out, { recursive: true });
const t0 = Date.now(); const at = () => `[${((Date.now() - t0) / 1000).toFixed(1)}s]`;
const p = spawn(task.server[0], task.server.slice(1), { stdio: ['pipe', 'pipe', 'pipe'], windowsHide: true });
let buf = ''; let err = ''; let id = 0; const wait = new Map();
p.stderr.on('data', (d) => { err += d; }); p.stdout.setEncoding('utf8'); p.stdin.on('error', () => {});
let gone = ''; p.on('error', (e) => { gone = e.message; }); p.on('close', (c) => { gone = gone || `the server quit (${c})`; for (const f of wait.values()) f({ error: { message: gone } }); wait.clear(); });
p.stdout.on('data', (d) => { buf += d; let i; while ((i = buf.indexOf('\n')) >= 0) { const l = buf.slice(0, i); buf = buf.slice(i + 1); try { const m = JSON.parse(l); const f = wait.get(m.id); if (f) { wait.delete(m.id); f(m); } } catch { /* a log line */ } } });
const rpc = (method, params = {}) => new Promise((res, rej) => { if (gone) { rej(new Error(gone)); return; } const n = ++id; const tm = setTimeout(() => { wait.delete(n); rej(new Error(`${method}: no answer in 120 s`)); }, 120000); wait.set(n, (m) => { clearTimeout(tm); res(m); }); p.stdin.write(JSON.stringify({ jsonrpc: '2.0', id: n, method, params }) + '\n'); });

const inside = task.inside && path.resolve(task.inside).toLowerCase();
/** The first path in a call's arguments that leaves the task's folder, or ''. A string inside a string (JSON in text) is looked at too. */
const outside = (v) => {
    if (!inside) return '';
    for (const m of JSON.stringify(v).replace(/\\\\+/g, '/').matchAll(/(?:[A-Za-z]:\/|\/\/|file:|(?<![\w.])\/(?=\w)|\.\.\/)[^"'\\]*/g)) {
        const f = path.resolve(inside, m[0].replace(/^file:\/*/, '')).toLowerCase();
        if (f !== inside && !f.startsWith(inside + path.sep)) return m[0];
    }
    return '';
};
const run = { task, calls: [], waits: [], tokens: { in: 0, out: 0, largest: 0 } }; // waits: seconds the model took, step by step
try {
    const hi = await rpc('initialize', { protocolVersion: '2025-06-18', capabilities: {}, clientInfo: { name: 'LlmOnLan', version: '1' } });
    if (!hi.result) throw new Error(hi.error.message);
    const hello = hi.result;
    p.stdin.write(JSON.stringify({ jsonrpc: '2.0', method: 'notifications/initialized' }) + '\n');
    const all = (await rpc('tools/list')).result.tools.filter((t) => !task.tools || task.tools.includes(t.name));
    const tools = all.map((t) => ({ type: 'function', function: { name: t.name, description: t.description || '', parameters: t.inputSchema || { type: 'object', properties: {} } } }));
    console.log(`${at()} ${hello.serverInfo.name} ${hello.serverInfo.version}: ${tools.length} tools, ${JSON.stringify(tools).length} characters`);
    const pic = (f) => ({ type: 'image_url', image_url: { url: `data:image/png;base64,${fs.readFileSync(f).toString('base64')}` } });
    const messages = [{ role: 'system', content: [String(hello.instructions || ''), task.about].filter(Boolean).join('\n\n') }, { role: 'user', content: task.picture ? [{ type: 'text', text: task.ask }, ...[task.picture].flat().map(pic)] : task.ask }];
    if (task.after) messages.splice(0, 1, ...JSON.parse(fs.readFileSync(task.after, 'utf8')));
    run.messages = messages;
    for (let step = 0; step < (task.steps || 30); step++) {
        const asked = Date.now(); const left = task.seconds ? task.seconds * 1000 - (asked - t0) : 3e5; if (left <= 0) throw new Error(`out of time: ${task.seconds} s`);
        let r; let j;      // `farm` in the result: the model did not answer, and it is not the model's doing
        try { r = await fetch(`${gate}/chat/completions`, { method: 'POST', signal: AbortSignal.timeout(left), headers: { 'content-type': 'application/json', ...(process.env.KEY ? { authorization: `Bearer ${process.env.KEY}` } : {}) }, body: JSON.stringify({ model: 'assistant', messages, tools, max_tokens: 8192 }) }); j = await r.json(); } catch (e) { run.farm = e.name !== 'TimeoutError'; throw e; }
        run.waits.push((Date.now() - asked) / 1000);
        if (!j.choices) { run.farm = r.status === 429 || r.status >= 500; throw new Error(`the model: HTTP ${r.status} ${JSON.stringify(j).slice(0, 400)}`); }
        const m = j.choices[0].message; const u = j.usage || {};
        run.tokens.in += u.prompt_tokens || 0; run.tokens.out += u.completion_tokens || 0; run.tokens.largest = Math.max(run.tokens.largest, u.prompt_tokens || 0);
        messages.push({ role: 'assistant', content: m.content || '', ...(m.tool_calls ? { tool_calls: m.tool_calls } : {}) });
        if (!m.tool_calls || !m.tool_calls.length) { run.answer = m.content; break; }
        const pictures = [];
        for (const c of m.tool_calls) {
            let a = {}; let said = ''; let bad = false;
            try { a = JSON.parse(c.function.arguments || '{}'); const o = outside(a); if (o) throw new Error(`${o} is outside the folder ${task.inside}: use only that folder`); const x = await rpc('tools/call', { name: c.function.name, arguments: a }); bad = !!(x.error || (x.result && x.result.isError));
                for (const q of (x.result && x.result.content) || []) { if (q.type === 'text') said += q.text; else if (q.type === 'image') { const f = path.join(out, `seen-${run.calls.length}.png`); fs.writeFileSync(f, Buffer.from(q.data, 'base64')); pictures.push(f); said += '[a picture, shown below]'; } }
                if (x.error) said = `error: ${x.error.message}`;
            } catch (e) { bad = true; said = `error: ${e.message}`; }
            run.calls.push({ at: Math.round((Date.now() - t0) / 1000), tool: c.function.name, args: a, bad, said: said.slice(0, 3000) });
            console.log(`${at()} ${bad ? 'ERROR ' : ''}${c.function.name} ${JSON.stringify(a).slice(0, 220)} → ${said.slice(0, 160).replace(/\s+/g, ' ')}`);
            messages.push({ role: 'tool', tool_call_id: c.id, content: said.length > 24000 ? `${said.slice(0, 24000)}\n[cut: ${said.length} characters]` : said || 'done' });
        }
        if (pictures.length) messages.push({ role: 'user', content: [{ type: 'text', text: 'The picture the tool gave:' }, ...pictures.map(pic)] });
    }
} catch (e) { run.error = e.message; console.log(`${at()} stopped: ${e.message}; ${err.slice(-300)}`); }
run.seconds = Math.round((Date.now() - t0) / 1000);
if (run.messages) { fs.writeFileSync(path.join(out, 'messages.json'), JSON.stringify(run.messages)); delete run.messages; }
fs.writeFileSync(path.join(out, 'run.json'), JSON.stringify(run, null, 1));
console.log(`${at()} ${run.answer == null ? 'NO ANSWER' : 'answered'}; ${run.calls.length} calls, ${run.calls.filter((c) => c.bad).length} refused; ${run.tokens.out} tokens written, ${run.tokens.largest} in the largest request\n${String(run.answer || '').slice(0, 700)}`);
// The server ends by itself when nobody speaks to it: one that has started programs of its own ends them too.
p.stdin.end(); await new Promise((r) => { if (gone) r(); else { p.on('close', r); setTimeout(r, 5000); } });
p.kill(); process.exit(run.answer == null ? 1 : 0);
