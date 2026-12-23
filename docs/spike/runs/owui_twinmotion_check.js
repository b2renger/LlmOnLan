// Open WebUI's side of the Twinmotion tool (TWINMOTION_MCP_PLAN, the owner 2026-12-23), against a released sidecar, with
// no Twinmotion: a stand-in MCP server that answers as Twinmotion's is documented to (Streamable HTTP at /mcp, no key,
// on 127.0.0.1 only, its tools named with a dot as Epic's page writes them: `EnvironmentToolset.SetTimeAndLocation`),
// the client's env as configBridge builds it while the switch is on (`http://localhost:<port>/mcp`), and a stand-in model
// that calls the tool. Passes when:
//   1. Open WebUI lists `server:mcp:lol-twinmotion` from the env;
//   2. a chat with it on reaches the stand-in: the tool listed, then CALLED with the model's arguments, no Authorization
//      header and no Origin (Twinmotion's server has no key);
//   3. the tool's answer reaches the model in the next request.
//   REH_SIDECAR=<sidecar> node shell/test/on-electron.js docs/spike/runs/owui_twinmotion_check.js [base port] [unreal]
// With `unreal` (UNREAL_MCP_PLAN, 2026-12-23): the stand-in answers as Epic's page describes the Unreal Editor's server
// (127.0.0.1, no key, four meta-tools behind which its tools sit, and an Origin allow-list: a request carrying another
// Origin is refused), the entry is `lol-unreal` (`http://127.0.0.1:<port>/mcp`), and the model goes through `call_tool`.
// Ports: base (the stand-in Twinmotion), base+1 (the model), base+2 (Open WebUI). `npm run build` in shell/ first.
const fs = require('fs'); const os = require('os'); const path = require('path'); const http = require('http');
const { spawn } = require('child_process');
const REPO = path.join(__dirname, '..', '..', '..');
const SHELL = path.join(REPO, 'shell'); const BUILD = path.join(SHELL, 'build', 'main');
const root = fs.mkdtempSync(path.join(os.tmpdir(), 'lol-owui-twinmotion-'));
const USER_DATA = path.join(root, 'userData'); fs.mkdirSync(USER_DATA, { recursive: true });
const resolved = require.resolve('electron', { paths: [BUILD] });
require.cache[resolved] = { id: resolved, filename: resolved, loaded: true, exports: { app: { isPackaged: false, getPath: (n) => (n === 'temp' ? os.tmpdir() : USER_DATA), getVersion: () => '0.0.0-check', getAppPath: () => SHELL } } };
const CB = require(path.join(BUILD, 'configBridge.js'));
const { owuiSignIn } = require(`${SHELL}/test/owui-signin.js`);
const BASE = Number(process.argv[2] || 41975);
const UE = process.argv[3] === 'unreal';
const ID = UE ? 'lol-unreal' : 'lol-twinmotion';
const [P_TW, P_MODEL, P_OWUI] = [BASE, BASE + 1, BASE + 2];
const SIDECAR = path.resolve(process.env.REH_SIDECAR);
const tag = path.basename(path.dirname(SIDECAR)) + '/' + path.basename(SIDECAR);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const t0 = Date.now(); const log = (m) => console.log(`[${((Date.now() - t0) / 1000).toFixed(1)}s] ${m}`);
const TOOLS = UE ? [
    { name: 'list_toolsets', description: 'List the toolsets.', inputSchema: { type: 'object', properties: {} } },
    { name: 'describe_toolsets', description: 'Describe toolsets.', inputSchema: { type: 'object', properties: { toolsets: { type: 'array', items: { type: 'string' } } } } },
    { name: 'describe_tools', description: 'Describe tools.', inputSchema: { type: 'object', properties: { tools: { type: 'array', items: { type: 'string' } } } } },
    { name: 'call_tool', description: 'Call a tool by name with its arguments.', inputSchema: { type: 'object', properties: { tool: { type: 'string' }, arguments: { type: 'object' } }, required: ['tool'] } },
] : [
    { name: 'EnvironmentToolset.SetTimeAndLocation', description: 'Set the time of day (HH:MM) of the open scene.', inputSchema: { type: 'object', properties: { time: { type: 'string' } }, required: ['time'] } },
    { name: 'TwinmotionStatisticsToolset.GetSceneStatistics', description: 'Summary of the open scene: objects, materials, triangles, lights, video memory.', inputSchema: { type: 'object', properties: {} } },
];
const mcpSeen = [];   // every request the stand-in Twinmotion got: method, tool, headers that matter

(async () => {
    let owui = null; let tw = null; let model = null; let result = 'FAILED';
    try {
        // The stand-in Twinmotion: stateless Streamable HTTP, JSON answers, POST only, 127.0.0.1 only.
        tw = http.createServer((req, res) => {
            let s = ''; req.on('data', (d) => { s += d; }); req.on('end', () => {
                if (req.method !== 'POST' || !req.url.startsWith('/mcp')) { res.writeHead(405); return res.end(); }
                // Unreal's Origin allow-list (localhost, 127.0.0.1, [::1]): another Origin is refused; none passes.
                if (UE && req.headers.origin && !/^https?:\/\/(localhost|127\.0\.0\.1|\[::1\])(:\d+)?$/.test(req.headers.origin)) { res.writeHead(403); return res.end(); }
                let m = {}; try { m = JSON.parse(s); } catch { /* none */ }
                mcpSeen.push({ method: m.method, tool: m.params && m.params.name, args: m.params && m.params.arguments, auth: req.headers.authorization || null, origin: req.headers.origin || null });
                const j = (o) => { res.writeHead(200, { 'content-type': 'application/json' }); res.end(JSON.stringify({ jsonrpc: '2.0', id: m.id, ...o })); };
                if (m.method === 'initialize') return j({ result: { protocolVersion: (m.params && m.params.protocolVersion) || '2025-06-18', capabilities: { tools: {} }, serverInfo: { name: 'Twinmotion stand-in', version: '0' } } });
                if (typeof m.method === 'string' && m.method.startsWith('notifications/')) { res.writeHead(202); return res.end(); }
                if (m.method === 'tools/list') return j({ result: { tools: TOOLS } });
                if (m.method === 'tools/call') return j({ result: { content: [{ type: 'text', text: UE ? `Spawned ${JSON.stringify((m.params.arguments || {}).tool)} (stand-in): Time set to 18:45.` : `Time set to ${(m.params.arguments || {}).time} (stand-in).` }] } });
                if (m.method === 'ping') return j({ result: {} });
                return j({ error: { code: -32601, message: 'no such method' } });
            });
        });
        await new Promise((r) => tw.listen(P_TW, '127.0.0.1', r));
        // The stand-in model: call the Twinmotion tool once, then answer with what it said.
        const bodies = [];
        model = http.createServer((req, res) => {
            let s = ''; req.on('data', (d) => { s += d; }); req.on('end', () => {
                if (req.url.endsWith('/models')) { res.writeHead(200, { 'content-type': 'application/json' }); return res.end(JSON.stringify({ object: 'list', data: [{ id: 'tooly', object: 'model' }] })); }
                let b = {}; try { b = JSON.parse(s); } catch { /* none */ }
                bodies.push(b);
                const names = (b.tools || []).map((t) => t.function && t.function.name);
                const toolName = names.find((n) => (UE ? /call_tool$/ : /SetTimeAndLocation/).test(n || ''));
                const toolMsgs = (b.messages || []).filter((m) => m.role === 'tool');
                log(`model body ${bodies.length}: tools offered ${JSON.stringify(names)}; tool answers so far ${toolMsgs.length}`);
                const msg = toolName && !toolMsgs.length
                    ? { role: 'assistant', content: null, tool_calls: [{ id: 'c1', type: 'function', function: { name: toolName, arguments: JSON.stringify(UE ? { tool: 'ActorToolset.SpawnPointLight', arguments: { z: 200 } } : { time: '18:45' }) } }] }
                    : { role: 'assistant', content: `Final: ${toolMsgs.length ? String(toolMsgs[0].content).slice(0, 300) : 'no tool'}` };
                const chunk = (delta, fin) => `data: ${JSON.stringify({ id: 'x', object: 'chat.completion.chunk', created: 1, model: 'tooly', choices: [{ index: 0, delta, finish_reason: fin }] })}\n\n`;
                if (b.stream) {
                    res.writeHead(200, { 'content-type': 'text/event-stream' });
                    if (msg.tool_calls) res.write(chunk({ role: 'assistant', tool_calls: msg.tool_calls.map((c, i) => ({ index: i, ...c })) }, null)), res.write(chunk({}, 'tool_calls'));
                    else res.write(chunk({ role: 'assistant', content: msg.content }, null)), res.write(chunk({}, 'stop'));
                    return res.end('data: [DONE]\n\n');
                }
                res.writeHead(200, { 'content-type': 'application/json' });
                res.end(JSON.stringify({ id: 'x', object: 'chat.completion', created: 1, model: 'tooly', choices: [{ index: 0, message: msg, finish_reason: msg.tool_calls ? 'tool_calls' : 'stop' }] }));
            });
        });
        await new Promise((r) => model.listen(P_MODEL, '127.0.0.1', r));
        // The client's env with the switch on, as configBridge builds it.
        if (UE) CB.setUnrealTools({ url: CB.unrealUrl(P_TW) }); else CB.setTwinmotionTools({ url: CB.twinmotionUrl(P_TW) });
        const env = { ...process.env, ...CB.buildSidecarEnv({ endpoint: `http://127.0.0.1:${P_MODEL}/v1`, dataDir: path.join(root, 'data') }) };
        delete env.ELECTRON_RUN_AS_NODE;
        log(`TOOL_SERVER_CONNECTIONS: ${env.TOOL_SERVER_CONNECTIONS}`);
        const py = path.join(SIDECAR, 'python', 'python.exe');
        owui = spawn(py, [path.join(SIDECAR, 'launcher.py'), 'serve', '--host', '127.0.0.1', '--port', String(P_OWUI)], { cwd: USER_DATA, env, windowsHide: true, stdio: ['ignore', 'pipe', 'pipe'] });
        const out = fs.createWriteStream(path.join(root, 'owui.log')); owui.stdout.pipe(out); owui.stderr.pipe(out);
        const url = `http://127.0.0.1:${P_OWUI}`;
        const end = Date.now() + 240000;
        while (Date.now() < end) { try { if ((await fetch(`${url}/health`)).status === 200) break; } catch { /* not yet */ } await sleep(1000); }
        log(`Open WebUI (${tag}) answers /health`);
        const tok = await owuiSignIn(url);
        const H = { authorization: `Bearer ${tok}`, 'content-type': 'application/json' };
        const listed = await (await fetch(`${url}/api/v1/tools/`, { headers: H })).json();
        const ids = (Array.isArray(listed) ? listed : []).map((t) => t.id);
        log(`1. tools listed: ${JSON.stringify(ids)}`);
        const um = 'u1', am = 'a1'; const q = 'Set the time to 18:45 in Twinmotion.';
        const chat = await (await fetch(`${url}/api/v1/chats/new`, { method: 'POST', headers: H, body: JSON.stringify({ chat: { title: 'Twinmotion check', models: ['tooly'], messages: [{ id: um, role: 'user', content: q }, { id: am, role: 'assistant', content: '', parentId: um }], history: { currentId: am, messages: { [um]: { id: um, role: 'user', content: q, childrenIds: [am], parentId: null }, [am]: { id: am, role: 'assistant', content: '', childrenIds: [], parentId: um, model: 'tooly' } } } } }) })).json();
        const r = await fetch(`${url}/api/chat/completions`, { method: 'POST', headers: H, body: JSON.stringify({ model: 'tooly', stream: true, chat_id: chat.id, id: am, session_id: 'check-session', messages: [{ role: 'user', content: q }], tool_ids: [`server:mcp:${ID}`], params: { function_calling: 'native' } }) });
        log(`chat sent: HTTP ${r.status} ${(await r.text()).slice(0, 100)}`);
        let saved = null; const until = Date.now() + 120000;
        while (Date.now() < until) {
            const c = await (await fetch(`${url}/api/v1/chats/${chat.id}`, { headers: H })).json();
            const m = c && c.chat && c.chat.history && c.chat.history.messages && c.chat.history.messages[am];
            if (m && m.done !== false && /Final:/.test(JSON.stringify(m))) { saved = m; break; }
            await sleep(1500);
        }
        log(`the stand-in Twinmotion saw: ${JSON.stringify(mcpSeen)}`);
        const call = mcpSeen.find((x) => x.method === 'tools/call');
        const one = ids.includes(`server:mcp:${ID}`);
        const two = mcpSeen.some((x) => x.method === 'tools/list') && !!call && (UE ? call.tool === 'call_tool' && call.args && call.args.tool === 'ActorToolset.SpawnPointLight'
            : call.tool === 'EnvironmentToolset.SetTimeAndLocation' && call.args && call.args.time === '18:45') && mcpSeen.every((x) => !x.auth);
        const three = !!saved && /Time set to 18:45/.test(JSON.stringify(saved));
        log(`the saved answer: ${JSON.stringify((saved || {}).content || '').slice(0, 200)}`);
        log(`1. listed: ${one}; 2. the dotted tool called with its arguments, no key${call ? `, Origin ${call.origin}` : ''}: ${two}; 3. its answer reached the model: ${three}`);
        result = one && two && three ? 'PASSED' : 'FAILED';
    } catch (e) { log(`error: ${e.stack || e.message}`); }
    finally {
        if (owui) { try { require('child_process').execFileSync('taskkill', ['/PID', String(owui.pid), '/T', '/F'], { stdio: 'ignore' }); } catch { /* gone */ } }
        if (tw) tw.close(); if (model) model.close();
        await sleep(2000);
        if (result !== 'PASSED') { try { log(`Open WebUI's log (end): ${fs.readFileSync(path.join(root, 'owui.log'), 'utf8').split('\n').filter((l) => /mcp|twinmotion|tool|error|Error/i.test(l)).slice(-12).join(' | ').slice(0, 2500)}`); } catch { /* none */ } }
        try { fs.rmSync(root, { recursive: true, force: true }); } catch (e) { log(`left ${root}: ${e.message}`); }
        log(`${result} (${tag})`);
        process.exit(result === 'PASSED' ? 0 : 1);
    }
})();
