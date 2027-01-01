// Can a farm's model drive a program through its stdio MCP server? The server's own tools, unchanged, given to the model
// behind a farm's gate; the model calls them until it answers. Prints each call, writes the whole run beside the result.
//   node docs/spike/runs/mcp_stdio_check.mjs <task.json> <out folder> [gate URL, default http://127.0.0.1:4780/v1]
// task.json: {"server": ["C:/…/photocraft-cli.exe", "mcp", "--headless", …], "ask": "what a person writes",
//   "picture": "a file sent with the request, or a list of them, optional", "tools": ["only these", …] (optional), "steps": 30,
//   "inside": "C:/one/folder" (optional: a call that names a path anywhere else is refused, for a server with no fence),
//   "about": "what the model is told beside the server's own words" (optional), "seconds": 480 (optional: stopped after that),
//   "after": "another run's messages.json" (optional: the same talk goes on, with "ask" as the next thing said to the model)}
// Since 2026-12-31: "server" may be an address ("http://127.0.0.1:…/mcp", its bearer in "token", headers in "headers"); "ask" may be a list, one
// talk of several turns with the same server alive (an app keeps its open document), the tool list asked again at each turn; "only": ["a tool", …]
// answers these alone, any other is refused and written down; "between": a program run after each turn, given the turn's number.
// "instructions": false (2027-01-01): the server's own words are left out, as mcpo leaves them out of a chat (Blender's).
// "never": ["a tool", …] (2027-01-01): refused, also when it is called through a server's own `call_tool` (Twinmotion's Sign In).
// KEY in the environment: the farm's key. MODEL: the model's id there, 'assistant' (a LOL farm's) when there is none.
// A picture a tool gives back is shown to the model as Open WebUI shows it: a user message that holds it.
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import http from 'node:http';
import https from 'node:https';
import path from 'node:path';

const [taskFile, out, gate = 'http://127.0.0.1:4780/v1'] = process.argv.slice(2);
const task = JSON.parse(fs.readFileSync(taskFile, 'utf8'));
fs.mkdirSync(out, { recursive: true });
const t0 = Date.now(); const at = () => `[${((Date.now() - t0) / 1000).toFixed(1)}s]`;
const web = typeof task.server === 'string';
const p = web ? null : spawn(task.server[0], task.server.slice(1), { stdio: ['pipe', 'pipe', 'pipe'], windowsHide: true });
let buf = ''; let err = ''; let id = 0; const wait = new Map();
let gone = '';
if (p) {
p.stderr.on('data', (d) => { err += d; }); p.stdout.setEncoding('utf8'); p.stdin.on('error', () => {});
p.on('error', (e) => { gone = e.message; }); p.on('close', (c) => { gone = gone || `the server quit (${c})`; for (const f of wait.values()) f({ error: { message: gone } }); wait.clear(); });
p.stdout.on('data', (d) => { buf += d; let i; while ((i = buf.indexOf('\n')) >= 0) { const l = buf.slice(0, i); buf = buf.slice(i + 1); try { const m = JSON.parse(l); const f = wait.get(m.id); if (f) { wait.delete(m.id); f(m); } } catch { /* a log line */ } } });
}
let session = {};     // what the server gives at 'initialize' and asks back on each call (Unreal's does)
const post = async (m) => {
    const r = await fetch(task.server, { method: 'POST', signal: AbortSignal.timeout(300000), headers: { 'content-type': 'application/json', accept: 'application/json, text/event-stream', ...(task.token ? { authorization: `Bearer ${task.token}` } : {}), ...session, ...(task.headers || {}) }, body: JSON.stringify({ jsonrpc: '2.0', ...m }) });
    const s = r.headers.get('mcp-session-id'); if (s) session = { 'mcp-session-id': s, 'mcp-protocol-version': '2025-06-18' };
    const t = await r.text(); if (!t) return {};
    if (!(r.headers.get('content-type') || '').includes('event-stream')) return JSON.parse(t);
    return t.split(/\r?\n/).filter((l) => l.startsWith('data:') && l.length > 6).map((l) => JSON.parse(l.slice(5))).find((x) => x.id === m.id) || {};     // the answer among the progress notes
};
const tell = (m) => (web ? post(m) : void p.stdin.write(JSON.stringify({ jsonrpc: '2.0', ...m }) + '\n'));
// 300 s: Open WebUI stops listening to a tool there, and a graph's run is answered at 270.
const rpc = (method, params = {}) => web ? post({ id: ++id, method, params }) : new Promise((res, rej) => { if (gone) { rej(new Error(gone)); return; } const n = ++id; const tm = setTimeout(() => { wait.delete(n); rej(new Error(`${method}: no answer in 300 s`)); }, 300000); wait.set(n, (m) => { clearTimeout(tm); res(m); }); p.stdin.write(JSON.stringify({ jsonrpc: '2.0', id: n, method, params }) + '\n'); });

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
const after = (turn) => task.between && new Promise((r) => spawn(task.between[0], [...task.between.slice(1), String(turn)], { stdio: 'inherit', windowsHide: true }).on('close', r));
/** What the model answers, waited for as long as the try has left: Node's own fetch gives up when nothing has come after 300 s, and a model may think longer. */
const answer = (body, ms) => new Promise((yes, no) => {
    const url = `${gate}/chat/completions`; const headers = { 'content-type': 'application/json', ...(process.env.KEY ? { authorization: `Bearer ${process.env.KEY}` } : {}) };
    const q = (url.startsWith('https:') ? https : http).request(url, { method: 'POST', headers, signal: AbortSignal.timeout(ms) }, (r) => { let t = ''; r.setEncoding('utf8'); r.on('data', (d) => { t += d; }); r.on('end', () => yes({ status: r.statusCode, text: t })); r.on('error', no); });
    q.on('error', no); q.end(JSON.stringify(body));
});
const run = { task, calls: [], waits: [], tokens: { in: 0, out: 0, largest: 0 } }; // waits: seconds the model took, step by step
try {
    const hi = await rpc('initialize', { protocolVersion: '2025-06-18', capabilities: {}, clientInfo: { name: 'LlmOnLan', version: '1' } });
    if (!hi.result) throw new Error(hi.error.message);
    const hello = hi.result;
    await tell({ method: 'notifications/initialized' });
    const listed = async () => (await rpc('tools/list')).result.tools.filter((t) => !task.tools || task.tools.includes(t.name)).map((t) => ({ type: 'function', function: { name: t.name, description: t.description || '', parameters: t.inputSchema || { type: 'object', properties: {} } } }));
    let tools = await listed();
    console.log(`${at()} ${hello.serverInfo.name} ${hello.serverInfo.version}: ${tools.length} tools, ${JSON.stringify(tools).length} characters`);
    const asks = [task.ask].flat(); let turn = 0; run.answers = [];
    const pic = (f) => ({ type: 'image_url', image_url: { url: `data:image/png;base64,${fs.readFileSync(f).toString('base64')}` } });
    const messages = [{ role: 'system', content: [task.instructions === false ? '' : String(hello.instructions || ''), task.about].filter(Boolean).join('\n\n') }, { role: 'user', content: task.picture ? [{ type: 'text', text: asks[0] }, ...[task.picture].flat().map(pic)] : asks[0] }];
    if (task.after) messages.splice(0, 1, ...JSON.parse(fs.readFileSync(task.after, 'utf8')));
    run.messages = messages;
    for (let step = 0; step < (task.steps || 30); step++) {
        const asked = Date.now(); const left = task.seconds ? task.seconds * 1000 - (asked - t0) : 3e5; if (left <= 0) throw new Error(`out of time: ${task.seconds} s`);
        let r; let j;      // `farm` in the result: the model did not answer, and it is not the model's doing
        try { r = await answer({ model: process.env.MODEL || 'assistant', messages, tools, max_tokens: task.max || 8192 }, left); j = JSON.parse(r.text); } catch (e) { run.farm = e.name !== 'AbortError'; throw e.name === 'AbortError' ? new Error(`no answer in the time left: ${Math.round(left / 1000)} s`) : e; }
        run.waits.push((Date.now() - asked) / 1000);
        if (!j.choices) { run.farm = r.status === 429 || r.status >= 500; throw new Error(`the model: HTTP ${r.status} ${JSON.stringify(j).slice(0, 400)}`); }
        const m = j.choices[0].message; const u = j.usage || {};
        run.tokens.in += u.prompt_tokens || 0; run.tokens.out += u.completion_tokens || 0; run.tokens.largest = Math.max(run.tokens.largest, u.prompt_tokens || 0);
        messages.push({ role: 'assistant', content: m.content || '', ...(m.tool_calls ? { tool_calls: m.tool_calls } : {}) });
        run.ends = [...(run.ends || []), j.choices[0].finish_reason];
        if (!m.tool_calls || !m.tool_calls.length) {
            run.answers.push({ turn, at: Math.round((Date.now() - t0) / 1000), calls: run.calls.length, said: m.content || '', end: j.choices[0].finish_reason });
            console.log(`${at()} ANSWER ${turn + 1}: ${String(m.content || '').slice(0, 400).replace(/\s+/g, ' ')}`);
            await after(turn);
            if (++turn >= asks.length) { run.answer = m.content; break; }
            messages.push({ role: 'user', content: asks[turn] }); tools = await listed(); continue;
        }
        const pictures = [];
        for (const c of m.tool_calls) {
            let a = {}; let said = ''; let bad = false;
            try { a = JSON.parse(c.function.arguments || '{}'); const o = outside(a); if (o) throw new Error(`${o} is outside the folder ${task.inside}: use only that folder`); if (task.never && task.never.some((n) => n === c.function.name || n === String(a.tool_name || '').split('.').pop())) throw new Error('This tool is off for this trial: nobody is there to answer for it.'); if (task.only && !task.only.includes(c.function.name)) throw new Error('This tool is off for this trial: reading only. Say what you would have done.'); const x = await rpc('tools/call', { name: c.function.name, arguments: a }); bad = !!(x.error || (x.result && x.result.isError));
                for (const q of (x.result && x.result.content) || []) { if (q.type === 'text') said += q.text; else if (q.type === 'image') { const f = path.join(out, `seen-${run.calls.length}.png`); fs.writeFileSync(f, Buffer.from(q.data, 'base64')); pictures.push(f); said += '[a picture, shown below]'; } }
                if (x.error) said = `error: ${x.error.message}`;
            } catch (e) { bad = true; said = `error: ${e.message}`; }
            run.calls.push({ at: Math.round((Date.now() - t0) / 1000), tool: c.function.name, args: a, bad, said: said.slice(0, 3000), size: said.length, turn });
            console.log(`${at()} ${bad ? 'ERROR ' : ''}${c.function.name} ${JSON.stringify(a).slice(0, 220)} → ${said.slice(0, 160).replace(/\s+/g, ' ')}`);
            messages.push({ role: 'tool', tool_call_id: c.id, content: said.length > 64000 ? `${said.slice(0, 64000)}\n[cut: ${said.length} characters]` : said || 'done' });
        }
        if (pictures.length) messages.push({ role: 'user', content: [{ type: 'text', text: 'The picture the tool gave:' }, ...pictures.map(pic)] });
    }
} catch (e) { run.error = e.message; console.log(`${at()} stopped: ${e.message}; ${err.slice(-300)}`); }
run.seconds = Math.round((Date.now() - t0) / 1000);
if (run.answer == null) await after((run.answers || []).length);     // out of steps or of time: what is left is looked at all the same
if (run.messages) { fs.writeFileSync(path.join(out, 'messages.json'), JSON.stringify(run.messages)); delete run.messages; }
fs.writeFileSync(path.join(out, 'run.json'), JSON.stringify(run, null, 1));
console.log(`${at()} ${run.answer == null ? 'NO ANSWER' : 'answered'}; ${run.calls.length} calls, ${run.calls.filter((c) => c.bad).length} refused; ${run.tokens.out} tokens written, ${run.tokens.largest} in the largest request\n${String(run.answer || '').slice(0, 700)}`);
// The server ends by itself when nobody speaks to it: one that has started programs of its own ends them too.
if (p) { p.stdin.end(); await new Promise((r) => { if (gone) r(); else { p.on('close', r); setTimeout(r, 5000); } }); p.kill(); }
process.exit(run.answer == null ? 1 : 0);
