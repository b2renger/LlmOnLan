// Does a farm's model itself use Open WebUI's ComfyQ tool (COMFYQ_PLAN step 4, HUMAN_TESTS T13 C step 5)? Two turns as a
// person writes them, against a REAL farm's model through its gate, as a client chats; the farm's own ComfyQ list and
// guides, read from its open routes (`/lol/comfyq`, `/lol/comfyq/guide`); everything that would book, wait or fetch
// (book, job, output, cancel) answered by a stand-in here: NO ComfyQ job is ever booked. Open WebUI in a temporary
// folder, our compiled listener (shell/build/main, `npm run build` first) on spare ports.
//   REH_SIDECAR=<sidecar> node shell/test/on-electron.js docs/spike/runs/owui_comfyq_model_check.js [base port] [farm /lol/self URL]
// LOL_CQ_LANG=fr writes the two turns in French (a French school); LOL_CQ_BOTH=1 also switches on the LlmOnLan Computer
// tool, whose two ComfyQ tools only write prompts (comfyq_models, comfyq_prompt_guide), as a person might.
// Passes when the model calls list_models first, then model_guide, generate and get_result; exactly one booking reaches
// the stand-in, for the first model of the list; and the final answer carries the video's link. Night n° 44
// (2026-12-23), the live farm's Qwen4 on Basalt: 0 of 2 before machineKey and modelId (it wrote the machine's name and
// a shortened id), 3 of 3 after (0.14.3 once, 0.14.0 twice).
const fs = require('fs'); const os = require('os'); const path = require('path'); const http = require('http');
const { spawn } = require('child_process');
const REPO = path.join(__dirname, '..', '..', '..');
const SHELL = path.join(REPO, 'shell'); const BUILD = process.env.LOL_CQ_BUILD || path.join(SHELL, 'build', 'main');   // LOL_CQ_BUILD: another compiled build, to compare
const root = fs.mkdtempSync(path.join(os.tmpdir(), 'lol-owui-cqmodel-'));
const USER_DATA = path.join(root, 'userData'); fs.mkdirSync(USER_DATA, { recursive: true });
const resolved = require.resolve('electron', { paths: [BUILD] });
require.cache[resolved] = { id: resolved, filename: resolved, loaded: true, exports: { app: { isPackaged: false, getPath: (n) => (n === 'temp' ? os.tmpdir() : USER_DATA), getVersion: () => '0.0.0-check', getAppPath: () => SHELL } } };
const M = require(path.join(BUILD, 'mcp.js')); const P = require(path.join(BUILD, 'comfyqPrompts.js')); const T = require(path.join(BUILD, 'comfyqTools.js')); const CB = require(path.join(BUILD, 'configBridge.js'));
const { owuiSignIn } = require(`${SHELL}/test/owui-signin.js`);
const BASE = Number(process.argv[2] || 41975);
const [P_MCP, P_OWUI, P_FARM] = [BASE, BASE + 2, BASE + 3];
const SELF = (process.argv[3] || 'http://127.0.0.1:41997/lol/self').replace(/\/lol\/self$/, '');
const SIDECAR = path.resolve(process.env.REH_SIDECAR);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const t0 = Date.now(); const log = (m) => console.log(`[${((Date.now() - t0) / 1000).toFixed(1)}s] ${m}`);
const PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==', 'base64');
const MP4 = Buffer.from('00000018667479706d703432000000006d703432', 'hex');
const calls = []; const booked = [];

(async () => {
    let owui = null; let srv = null; let farm = null; let result = 'FAILED';
    try {
        const self = await (await fetch(`${SELF}/lol/self`)).json();
        const MODEL_URL = `http://127.0.0.1:${self.proxyPort}/v1`;
        const LIST = await (await fetch(`${SELF}/lol/comfyq`)).json();
        if (!LIST || !Array.isArray(LIST.machines) || !LIST.machines.length) throw new Error(`the farm lists no ComfyQ machine: ${JSON.stringify(LIST).slice(0, 200)}`);
        const first = LIST.machines.find((m) => (m.models || []).length);
        log(`the farm: ${self.version}, ${self.backend && self.backend.model}; ComfyQ: ${LIST.machines.map((m) => `${m.name} ${(m.models || []).map((x) => x.id).join('/')}`).join(', ')}`);
        let bookedAt = 0;
        farm = http.createServer((req, res) => {
            const u = new URL(req.url, 'http://x');
            const j = (s, o) => { res.writeHead(s, { 'content-type': 'application/json' }); res.end(JSON.stringify(o)); };
            let body = ''; req.on('data', (d) => { body += d; }); req.on('end', () => {
                if (u.pathname === '/lol/comfyq') return j(200, LIST);
                if (u.pathname === '/lol/comfyq/guide') return fetch(`${SELF}/lol/comfyq/guide?${u.searchParams}`).then(async (g) => j(g.status, await g.json())).catch((e) => j(502, { error: String(e.message) }));
                if (u.pathname === '/lol/comfyq/book') { booked.push(JSON.parse(body || '{}')); bookedAt = Date.now(); return j(200, { ok: true, job: 'job-n44-stand-in' }); }
                if (u.pathname === '/lol/comfyq/job') return j(200, Date.now() - bookedAt < 20000 ? { status: 'scheduled', ahead: 1, startsAt: Date.now() + 30e3 } : { status: 'completed', outputs: [{ kind: 'image', file: 'out/first.png', mime: 'image/png', bytes: PNG.length }, { kind: 'video', file: 'out/clip.mp4', mime: 'video/mp4', bytes: MP4.length }] });
                if (u.pathname === '/lol/comfyq/output') { const f = u.searchParams.get('file'); res.writeHead(200, { 'content-type': f.endsWith('.png') ? 'image/png' : 'video/mp4' }); return res.end(f.endsWith('.png') ? PNG : MP4); }
                if (u.pathname === '/lol/comfyq/cancel') return j(200, { ok: true });
                j(404, { error: 'not here' });
            });
        });
        await new Promise((r) => farm.listen(P_FARM, '127.0.0.1', r));
        const token = 'check-token-' + Math.random().toString(16).slice(2);
        const comfyq = T.makeComfyq({ farm: () => ({ self: `http://127.0.0.1:${P_FARM}`, key: null }), resultsDir: () => path.join(root, 'results'), secret: token, base: `http://127.0.0.1:${P_MCP}` });
        const wrapped = { ...comfyq, call: async (n, a) => { const s = (Date.now() - t0) / 1000; const out = await comfyq.call(n, a); calls.push({ at: Math.round(s), tool: n, args: a, text: out.text.slice(0, 300), isError: !!out.isError }); log(`tool ${n}(${JSON.stringify(a).slice(0, 300)}) → ${out.isError ? 'ERROR ' : ''}${out.text.slice(0, 200)}`); return out; } };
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
        await turn(1, FR ? 'Qu\'est-ce que ComfyQ peut faire ?' : 'What can ComfyQ make?');
        const a2 = await turn(2, FR ? 'Utilise le premier : un court plan d\'un bateau en papier qui dérive sur un étang calme à l\'aube, de la brume sur l\'eau, la caméra le suit lentement.' : 'Use the first one: a short clip of a paper boat drifting on a still pond at dawn, mist on the water, the camera slowly following it.');
        log(`tool calls in order: ${calls.map((c) => c.tool).join(' → ')}`);
        log(`booked: ${JSON.stringify(booked).slice(0, 700)}`);
        const link = /\/comfyq\/files\/[^)\s"]+/.test(a2);
        const names = calls.map((c) => c.tool).filter((n) => !n.startsWith('computer:'));
        const ok = names[0] === 'list_models' && names.includes('model_guide') && names.includes('generate') && names.includes('get_result') && booked.length === 1 && booked[0].machine === first.key && booked[0].model === first.models[0].id;
        log(`the final answer carries the video's link: ${link}`);
        // The picture, shown in the answer (2026-12-23: Open WebUI draws a tool's image item only inside the collapsed
        // call): a Markdown image whose link, copied whole by the model, answers.
        const picM = /!\[[^\]]*\]\((http:\/\/127\.0\.0\.1:\d+\/comfyq\/files\/[^)\s]+?\.png\?sig=[0-9a-f]+)\)/.exec(a2);
        let picOk = false; if (picM) { const pr = await fetch(picM[1]); picOk = pr.status === 200 && /^image\//.test(pr.headers.get('content-type') || ''); }
        log(`the final answer shows the picture (a Markdown image whose link answers): ${picOk} ${picM ? picM[1] : 'none'}`);
        result = ok ? (link && picOk ? 'PASSED' : `PASSED, but ${link ? '' : 'the video link '}${picOk ? '' : 'the picture '}not in the answer`) : 'FAILED';
    } catch (e) { log(`error: ${e.stack || e.message}`); }
    finally {
        if (owui) { try { require('child_process').execFileSync('taskkill', ['/PID', String(owui.pid), '/T', '/F'], { stdio: 'ignore' }); } catch { /* gone */ } }
        if (srv) srv.close(); if (farm) farm.close();
        await sleep(2000);
        try { fs.rmSync(root, { recursive: true, force: true }); } catch (e) { log(`left ${root}: ${e.message}`); }
        log(result);
        process.exit(/^PASSED/.test(result) ? 0 : 1);
    }
})();
