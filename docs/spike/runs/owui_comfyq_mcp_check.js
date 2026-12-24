// COMFYQ_HANDOVER_PLAN step 1's read-only half (night n° 45, 2026-12-24): Open WebUI given ComfyQ's OWN MCP server as its
// ComfyQ tool (the entry ComfyQ's docs/mcp.md writes), and a stand-in model that calls only comfyq_list_cards, then
// comfyq_card_guide for the first card listed, then answers. Nothing else can be called: the model is this script, so
// no job is ever booked. Open WebUI in a temporary data folder; one real ComfyQ machine, read only.
//   REH_SIDECAR=<sidecar> node shell/test/on-electron.js docs/spike/runs/owui_comfyq_mcp_check.js [base port] [machine host:port]
// Passes when: 1. Open WebUI lists the server (`server:mcp:comfyq`); 2. the model is offered ComfyQ's tools; 3. both
// calls come back to the model with ComfyQ's answers (machines and cards; a card's guide).
const fs = require('fs'); const os = require('os'); const path = require('path'); const http = require('http');
const { spawn } = require('child_process');
const REPO = path.join(__dirname, '..', '..', '..');
const SHELL = path.join(REPO, 'shell'); const BUILD = path.join(SHELL, 'build', 'main');
const root = fs.mkdtempSync(path.join(os.tmpdir(), 'lol-owui-comfyqmcp-'));
const USER_DATA = path.join(root, 'userData'); fs.mkdirSync(USER_DATA, { recursive: true });
const resolved = require.resolve('electron', { paths: [BUILD] });
require.cache[resolved] = { id: resolved, filename: resolved, loaded: true, exports: { app: { isPackaged: false, getPath: (n) => (n === 'temp' ? os.tmpdir() : USER_DATA), getVersion: () => '0.0.0-check', getAppPath: () => SHELL } } };
const CB = require(path.join(BUILD, 'configBridge.js'));
const { owuiSignIn } = require(`${SHELL}/test/owui-signin.js`);
const BASE = Number(process.argv[2] || 47160);
const MACHINE = process.argv[3] || '10.10.17.79:3000';
const [P_MODEL, P_OWUI] = [BASE, BASE + 1];
const SIDECAR = path.resolve(process.env.REH_SIDECAR);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const t0 = Date.now(); const log = (m) => console.log(`[${((Date.now() - t0) / 1000).toFixed(1)}s] ${m}`);

(async () => {
    let owui = null; let model = null; let result = 'FAILED';
    const offered = []; const toolAnswers = [];
    try {
        model = http.createServer((req, res) => {
            let s = ''; req.on('data', (d) => { s += d; }); req.on('end', () => {
                if (req.url.endsWith('/models')) { res.writeHead(200, { 'content-type': 'application/json' }); return res.end(JSON.stringify({ object: 'list', data: [{ id: 'tooly', object: 'model' }] })); }
                let b = {}; try { b = JSON.parse(s); } catch { /* none */ }
                const names = (b.tools || []).map((t) => t.function && t.function.name).filter(Boolean);
                if (names.length) offered.splice(0, offered.length, ...names);
                const toolMsgs = (b.messages || []).filter((m) => m.role === 'tool');
                const list = names.find((n) => /comfyq_list_cards$/.test(n));
                const guide = names.find((n) => /comfyq_card_guide$/.test(n));
                let msg;
                if (toolMsgs.length === 0 && list) msg = { role: 'assistant', content: null, tool_calls: [{ id: 'c1', type: 'function', function: { name: list, arguments: '{}' } }] };
                else if (toolMsgs.length === 1 && guide) {
                    const card = (String(toolMsgs[0].content).match(/[\w.-]+@[0-9a-f]{8}/) || [])[0] || '';
                    toolAnswers.push({ tool: 'comfyq_list_cards', text: String(toolMsgs[0].content), card });
                    msg = { role: 'assistant', content: null, tool_calls: [{ id: 'c2', type: 'function', function: { name: guide, arguments: JSON.stringify({ card }) } }] };
                } else {
                    if (toolMsgs.length >= 2) toolAnswers.push({ tool: 'comfyq_card_guide', text: String(toolMsgs[toolMsgs.length - 1].content) });
                    msg = { role: 'assistant', content: 'Final: read only.' };
                }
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
        const env = { ...process.env, ...CB.buildSidecarEnv({ endpoint: `http://127.0.0.1:${P_MODEL}/v1`, dataDir: path.join(root, 'data') }) };
        // ComfyQ's own server, as its docs/mcp.md writes the entry (no key: its machines have no access password now).
        env.TOOL_SERVER_CONNECTIONS = JSON.stringify([{ type: 'mcp', url: `http://${MACHINE}/mcp`, auth_type: 'none', config: { enable: true }, info: { id: 'comfyq', name: 'ComfyQ', description: 'Make pictures, videos, sounds and 3D models on the school\'s ComfyQ machines.' } }]);
        delete env.ELECTRON_RUN_AS_NODE;
        owui = spawn(path.join(SIDECAR, 'python', 'python.exe'), [path.join(SIDECAR, 'launcher.py'), 'serve', '--host', '127.0.0.1', '--port', String(P_OWUI)], { cwd: USER_DATA, env, windowsHide: true, stdio: ['ignore', 'pipe', 'pipe'] });
        const out = fs.createWriteStream(path.join(root, 'owui.log')); owui.stdout.pipe(out); owui.stderr.pipe(out);
        const url = `http://127.0.0.1:${P_OWUI}`;
        const end = Date.now() + 240000;
        while (Date.now() < end) { try { if ((await fetch(`${url}/health`)).status === 200) break; } catch { /* not yet */ } await sleep(1000); }
        const ver = String(fs.readFileSync(path.join(SIDECAR, 'OPENWEBUI_VERSION'), 'utf8')).trim();
        log(`Open WebUI ${ver} answers /health; its tool: ComfyQ's own server at http://${MACHINE}/mcp`);
        const tok = await owuiSignIn(url);
        const H = { authorization: `Bearer ${tok}`, 'content-type': 'application/json' };
        const listed = await (await fetch(`${url}/api/v1/tools/`, { headers: H })).json();
        const ids = (Array.isArray(listed) ? listed : []).map((t) => t.id);
        log(`1. tools listed: ${JSON.stringify(ids)}`);
        const um = 'u1', am = 'a1'; const q = 'What can ComfyQ make here?';
        const chat = await (await fetch(`${url}/api/v1/chats/new`, { method: 'POST', headers: H, body: JSON.stringify({ chat: { title: 'ComfyQ MCP read-only check', models: ['tooly'], messages: [{ id: um, role: 'user', content: q }, { id: am, role: 'assistant', content: '', parentId: um }], history: { currentId: am, messages: { [um]: { id: um, role: 'user', content: q, childrenIds: [am], parentId: null }, [am]: { id: am, role: 'assistant', content: '', childrenIds: [], parentId: um, model: 'tooly' } } } } }) })).json();
        const r = await fetch(`${url}/api/chat/completions`, { method: 'POST', headers: H, body: JSON.stringify({ model: 'tooly', stream: true, chat_id: chat.id, id: am, session_id: 'check-session', messages: [{ role: 'user', content: q }], tool_ids: ['server:mcp:comfyq'], params: { function_calling: 'native' } }) });
        log(`chat sent: HTTP ${r.status}`); await r.text();
        for (let i = 0; i < 90 && toolAnswers.length < 2; i++) await sleep(1000);
        log(`2. tools offered to the model: ${JSON.stringify(offered)}`);
        const [la, ga] = toolAnswers;
        log(`3a. comfyq_list_cards came back (${la ? la.text.length : 0} chars), first card: ${la ? la.card : 'none'}; start: ${la ? la.text.slice(0, 300) : '-'}`);
        log(`3b. comfyq_card_guide came back (${ga ? ga.text.length : 0} chars); start: ${ga ? ga.text.slice(0, 300) : '-'}`);
        const one = ids.includes('server:mcp:comfyq');
        const two = offered.some((n) => /comfyq_list_cards$/.test(n)) && offered.some((n) => /comfyq_generate$/.test(n));
        const three = !!(la && la.card && /machines/.test(la.text) && ga && /title|askFor|promptGuides/.test(ga.text));
        log(`1. listed: ${one}; 2. offered: ${two}; 3. both answers back: ${three}`);
        result = one && two && three ? 'PASSED' : 'FAILED';
    } catch (e) { log(`error: ${e.stack || e.message}`); }
    finally {
        if (owui) { try { require('child_process').execFileSync('taskkill', ['/PID', String(owui.pid), '/T', '/F'], { stdio: 'ignore' }); } catch { /* gone */ } }
        if (model) model.close();
        await sleep(2000);
        try { fs.rmSync(root, { recursive: true, force: true }); } catch (e) { log(`left ${root}: ${e.message}`); }
        log(result);
        process.exit(result === 'PASSED' ? 0 : 1);
    }
})();
