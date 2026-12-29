// Does a farm's model use Open WebUI's ComfyQ tool when ComfyQ's OWN MCP server answers it (COMFYQ_HANDOVER_PLAN,
// shell/src/main/comfyqOwn.ts)? Two turns as a person writes them, against a REAL farm's model through its gate, and a real
// ComfyQ machine READ ONLY: a stand-in in front of it passes on initialize, tools/list, the list and the guides, and
// answers what would book, wait or cancel itself. NO job is booked, unless LOL_CQ_REAL=1 lets ONE booking through.
//   REH_SIDECAR=<sidecar> node shell/test/on-electron.js docs/spike/runs/owui_comfyq_own_check.js [base port] [farm /lol/self URL] [ComfyQ host:port]
// LOL_CQ_LANG=fr: in French. LOL_CQ_BOTH=1: the LlmOnLan Computer tool on too. LOL_CQ_BUILD: another compiled build.
// Passes when the model lists, reads a guide, books once, follows the job; the booking's name is LlmOnLan and no answer
// asks the person for one; and the final answer shows the picture (a Markdown image whose link answers).
const fs = require('fs'); const os = require('os'); const path = require('path'); const http = require('http');
const { spawn } = require('child_process');
const REPO = path.join(__dirname, '..', '..', '..');
const SHELL = path.join(REPO, 'shell'); const BUILD = process.env.LOL_CQ_BUILD || path.join(SHELL, 'build', 'main');   // LOL_CQ_BUILD: another compiled build, to compare
const root = fs.mkdtempSync(path.join(os.tmpdir(), 'lol-owui-cqmodel-'));
const USER_DATA = path.join(root, 'userData'); fs.mkdirSync(USER_DATA, { recursive: true });
const resolved = require.resolve('electron', { paths: [BUILD] });
require.cache[resolved] = { id: resolved, filename: resolved, loaded: true, exports: { app: { isPackaged: false, getPath: (n) => (n === 'temp' ? os.tmpdir() : USER_DATA), getVersion: () => '0.0.0-check', getAppPath: () => SHELL } } };
const M = require(path.join(BUILD, 'mcp.js')); const P = require(path.join(BUILD, 'comfyqPrompts.js')); const T = require(path.join(BUILD, 'comfyqTools.js')); const O = require(path.join(BUILD, 'comfyqOwn.js')); const CB = require(path.join(BUILD, 'configBridge.js'));
const { owuiSignIn } = require(`${SHELL}/test/owui-signin.js`);
const BASE = Number(process.argv[2] || 41975);
const [P_MCP, P_OWUI, P_FARM, P_CQ] = [BASE, BASE + 2, BASE + 3, BASE + 4];
const REAL = process.argv[4] || '10.10.17.79:3000'; const ONE_JOB = process.env.LOL_CQ_REAL === '1';
const SELF = (process.argv[3] || 'http://127.0.0.1:41997/lol/self').replace(/\/lol\/self$/, '');
const SIDECAR = path.resolve(process.env.REH_SIDECAR);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const t0 = Date.now(); const log = (m) => console.log(`[${((Date.now() - t0) / 1000).toFixed(1)}s] ${m}`);
const PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==', 'base64');
const calls = []; const booked = [];

(async () => {
    let owui = null; let srv = null; let farm = null; let cq = null; let result = 'FAILED';
    try {
        const self = await (await fetch(`${SELF}/lol/self`)).json();
        const MODEL_URL = `http://127.0.0.1:${self.proxyPort}/v1`;
        log(`the farm: ${self.version}, ${self.backend && self.backend.model}; ComfyQ: ${REAL}, ${ONE_JOB ? 'ONE real job allowed' : 'read only'}`);
        // ComfyQ, with a hand on the door: what books, waits or cancels is answered here (or let through once).
        let polls = 0; let let1 = false;
        const pass = async (msg) => (await fetch(`http://${REAL}/mcp`, { method: 'POST', headers: { 'content-type': 'application/json', accept: 'application/json, text/event-stream' }, body: JSON.stringify(msg), signal: AbortSignal.timeout(110000) })).json();
        cq = http.createServer((req, res) => {
            let body = ''; req.on('data', (d) => { body += d; }); req.on('end', async () => {
                const send = (o) => { res.writeHead(200, { 'content-type': 'application/json' }); res.end(JSON.stringify(o)); };
                try {
                    const m = JSON.parse(body); const n = m.method === 'tools/call' ? m.params.name : null; const a = (m.params && m.params.arguments) || {};
                    const say = (o, more = []) => send({ jsonrpc: '2.0', id: m.id, result: { content: [{ type: 'text', text: JSON.stringify(o, null, 1) }, ...more] } });
                    if (n === 'comfyq_generate') {
                        booked.push(a);
                        if (ONE_JOB && !let1) { let1 = true; return send(await pass(m)); }
                        if (ONE_JOB) return send({ jsonrpc: '2.0', id: m.id, result: { isError: true, content: [{ type: 'text', text: 'One job only in this check.' }] } });
                        return say({ job: 'n50-stand-in@f9097458', card: a.card, name: a.name, status: 'scheduled', ahead: 1, next: 'Waiting in line. Call comfyq_job with wait_seconds to follow it.' });
                    }
                    if (n === 'comfyq_job' && !ONE_JOB) return ++polls < 2 ? say({ job: a.job, status: 'processing', typical: 'about 20 s', next: 'Running. Call comfyq_job with wait_seconds to follow it.' })
                        : say({ job: a.job, status: 'completed', results: [{ n: 1, kind: 'image', file: 'first.png', link: `http://${REAL}/images/first.png`, reuse: 'job:n50-stand-in#1', shown: 'in the chat' }], next: 'Done. Pictures and sounds show in the chat; give the person the links for the other files.' }, [{ type: 'image', data: PNG.toString('base64'), mimeType: 'image/png' }]);
                    if (n === 'comfyq_cancel' || n === 'comfyq_upload') return say({ status: 'cancelled', reason: 'the check' });
                    return send(await pass(m));
                } catch (e) { res.writeHead(502); res.end(String(e.message)); }
            });
        });
        await new Promise((r) => cq.listen(P_CQ, '127.0.0.1', r));
        farm = http.createServer((req, res) => { res.writeHead(200, { 'content-type': 'application/json' }); res.end(JSON.stringify({ machines: [{ key: `127.0.0.1:${P_CQ}`, name: 'the check', models: [] }] })); });
        await new Promise((r) => farm.listen(P_FARM, '127.0.0.1', r));
        const token = 'check-token-' + Math.random().toString(16).slice(2);
        let keptAt = null;
        const deps = { farm: () => ({ self: `http://127.0.0.1:${P_FARM}`, key: null }), resultsDir: () => path.join(root, 'results'), secret: token, base: `http://127.0.0.1:${P_MCP}`, kept: () => keptAt, keep: (x) => { keptAt = x; } };
        const own = O.makeComfyqOwn(deps);
        const open = async () => { const f = await own.open(); return { ...f, call: async (n, a) => { const out = await f.call(n, a); calls.push({ tool: n, args: a, isError: !!out.isError }); log(`tool ${n}(${JSON.stringify(a).slice(0, 400)}) → ${out.isError ? 'ERROR ' : ''}${out.text.replace(/\s+/g, ' ').slice(0, 260)}`); return out; } }; };
        const wrapped = { ...T.makeComfyq(deps), open };
        const computer = P.withComfyq({ tools: () => M.TOOLS, call: async () => ({ text: 'The Computer is not open in this check.', isError: true }) });
        const computerSeen = { tools: computer.tools, call: async (n, a) => { calls.push({ at: Math.round((Date.now() - t0) / 1000), tool: `computer:${n}`, args: a, text: '', isError: false }); log(`Computer tool ${n}(${JSON.stringify(a).slice(0, 200)})`); return computer.call(n, a); } };
        srv = await M.startMcpServer({ token, version: '0', ...computerSeen, comfyq: wrapped }, P_MCP);
        if (!srv) throw new Error(`port ${P_MCP} taken`);
        CB.setComputerMcp({ url: `http://127.0.0.1:${P_MCP}/mcp`, token, comfyqUrl: `http://127.0.0.1:${P_MCP}/comfyq` });
        const env = { ...process.env, ...CB.buildSidecarEnv({ endpoint: MODEL_URL, dataDir: path.join(root, 'data') }) };
        delete env.ELECTRON_RUN_AS_NODE;
        owui = spawn(path.join(SIDECAR, 'python', 'python.exe'), [path.join(SIDECAR, 'launcher.py'), 'serve', '--host', '127.0.0.1', '--port', String(P_OWUI)], { cwd: USER_DATA, env, windowsHide: true, stdio: ['ignore', 'pipe', 'pipe'] });
        const out = fs.createWriteStream(path.join(root, 'owui.log')); owui.stdout.pipe(out); owui.stderr.pipe(out);
        const url = `http://127.0.0.1:${P_OWUI}`;
        const end = Date.now() + 240000;
        while (Date.now() < end) { try { if ((await fetch(`${url}/health`)).status === 200) break; } catch { /* not yet */ } await sleep(1000); }
        const tok = await owuiSignIn(url);
        const H = { authorization: `Bearer ${tok}`, 'content-type': 'application/json' };
        const models = await (await fetch(`${url}/api/models`, { headers: H })).json();
        const mid = ((models.data || models || [])[0] || {}).id;
        log(`Open WebUI ready; model "${mid}" (the live farm's)`);
        // Two turns, as the page sends them: a saved chat, each reply written into it by Open WebUI.
        const history = {}; const msgs = []; let parent = null; let chatId = null;
        const turn = async (n, text) => {
            const um = `u${n}`, am = `a${n}`;
            history[um] = { id: um, role: 'user', content: text, parentId: parent, childrenIds: [am] };
            history[am] = { id: am, role: 'assistant', content: '', parentId: um, childrenIds: [], model: mid };
            if (parent) history[parent].childrenIds = [um];
            msgs.push({ role: 'user', content: text });
            const chat = { title: 'ComfyQ with Qwen4', models: [mid], history: { currentId: am, messages: history }, messages: Object.values(history) };
            if (!chatId) chatId = (await (await fetch(`${url}/api/v1/chats/new`, { method: 'POST', headers: H, body: JSON.stringify({ chat }) })).json()).id;
            else await fetch(`${url}/api/v1/chats/${chatId}`, { method: 'POST', headers: H, body: JSON.stringify({ chat }) });
            const sent = Date.now();
            const r = await fetch(`${url}/api/chat/completions`, { method: 'POST', headers: H, body: JSON.stringify({ model: mid, stream: true, chat_id: chatId, id: am, parent_id: um, session_id: 'check-session', messages: msgs, tool_ids: process.env.LOL_CQ_BOTH ? ['server:mcp:lol-computer', 'server:mcp:lol-comfyq'] : ['server:mcp:lol-comfyq'], params: { function_calling: 'native' } }) });
            await r.text();
            let saved = null; const until = Date.now() + 400000;
            while (Date.now() < until) { const c = await (await fetch(`${url}/api/v1/chats/${chatId}`, { headers: H })).json(); const m = c && c.chat && c.chat.history && c.chat.history.messages && c.chat.history.messages[am]; if (m && m.done === true) { saved = m; break; } await sleep(2000); }
            const content = String((saved || {}).content || '');
            log(`turn ${n} saved after ${((Date.now() - sent) / 1000).toFixed(0)} s; its answer: ${JSON.stringify(content.replace(/<details[\s\S]*?<\/details>/g, '').trim().slice(0, 900))}`);
            history[am].content = content; msgs.push({ role: 'assistant', content: content.replace(/<details[\s\S]*?<\/details>/g, '').trim() }); parent = am;
            return content;
        };
        const FR = process.env.LOL_CQ_LANG === 'fr';
        await turn(1, FR ? 'Qu\'est-ce que ComfyQ peut faire ?' : 'What can ComfyQ make right now?');
        const a2 = await turn(2, FR ? 'Fais-moi une image : un bateau en papier qui dérive sur un étang calme à l\'aube, de la brume sur l\'eau.' : 'Make me a picture: a paper boat drifting on a still pond at dawn, mist on the water.');
        log(`tool calls in order: ${calls.map((c) => c.tool).join(' → ')}`);
        log(`booked: ${JSON.stringify(booked).slice(0, 700)}`);
        const names = calls.map((c) => c.tool).filter((n) => !n.startsWith('computer:'));
        const asked = msgs.filter((m) => m.role === 'assistant').some((m) => /\b(your name|which name|votre nom|quel nom|ton nom)\b/i.test(m.content));
        const tries = names.filter((n) => n === 'comfyq_generate').length;
        const ok = names.includes('comfyq_list_cards') && names.includes('comfyq_card_guide') && names.includes('comfyq_generate') && booked.length === 1 && booked[0].name === 'LlmOnLan' && !asked;
        log(`booked once: ${booked.length === 1} (${tries} tries); the name sent: ${booked.map((x) => x.name).join(', ')}; the person asked for a name: ${asked}`);
        // The picture, shown in the answer (2026-12-23: Open WebUI draws a tool's image item only inside the collapsed
        // call): a Markdown image whose link, copied whole by the model, answers.
        const picM = /!\[[^\]]*\]\((http:\/\/127\.0\.0\.1:\d+\/comfyq\/files\/[^)\s]+?\.png\?sig=[0-9a-f]+)\)/.exec(a2);
        let picOk = false; if (picM) { const pr = await fetch(picM[1]); picOk = pr.status === 200 && /^image\//.test(pr.headers.get('content-type') || ''); }
        log(`the final answer shows the picture (a Markdown image whose link answers): ${picOk} ${picM ? picM[1] : 'none'}`);
        result = ok && picOk ? 'PASSED' : 'FAILED';
        if (picOk && process.env.LOL_CQ_KEEP) { const rel = decodeURIComponent(new URL(picM[1]).pathname.split('/comfyq/files/')[1]); fs.copyFileSync(path.join(root, 'results', ...rel.split('/')), process.env.LOL_CQ_KEEP); log(`the picture copied to ${process.env.LOL_CQ_KEEP}`); }
    } catch (e) { log(`error: ${e.stack || e.message}`); }
    finally {
        if (owui) { try { require('child_process').execFileSync('taskkill', ['/PID', String(owui.pid), '/T', '/F'], { stdio: 'ignore' }); } catch { /* gone */ } }
        if (srv) srv.close(); if (farm) farm.close(); if (cq) cq.close();
        await sleep(2000);
        try { fs.rmSync(root, { recursive: true, force: true }); } catch (e) { log(`left ${root}: ${e.message}`); }
        log(result);
        process.exit(/^PASSED/.test(result) ? 0 : 1);
    }
})();
