// Open WebUI's side of the ComfyQ tool server (COMFYQ_PLAN step 4), checked against a released sidecar. Re-run it on
// every pin bump (owui-contract.md ▸ ComfyQ as its own tool server). Nothing of the owner's, no ComfyQ, no job: our
// compiled listener (shell/build/main, `npm run build` first) on spare ports, a stand-in farm (the relay's job and output
// routes), a stand-in model, and Open WebUI in a temporary data folder. Passes when:
//   1. Open WebUI takes the server from the client's env: `/api/v1/tools/` lists `server:mcp:lol-comfyq`;
//   2. it lives through get_result's wait on the REAL clock (the stand-in job waits <done-after> ms; at the default
//      250 s the first call answers after its 240 s with "Call get_result again", under Open WebUI's 300 s, and Open
//      WebUI hands that to the model); then the picture comes as a file Open WebUI keeps, and the video's signed link
//      in the answer opens;
//   3. every body Open WebUI sends the model passes the farm's seat gate (farm/src/seats.js bodyRefusal: a picture by
//      address would be refused): the tool's picture, and on a next turn a picture the person attached as an Open WebUI
//      file, each go as a data: URL.
//   REH_SIDECAR=<sidecar> node shell/test/on-electron.js docs/spike/runs/owui_comfyq_check.js [base port] [done-after ms]
// Ports: base (our listener), base+1 (the model), base+2 (Open WebUI), base+3 (the stand-in farm). PASS on 0.14.0 and
// 0.14.3, 2026-12-23 (night n° 44).
const fs = require('fs'); const os = require('os'); const path = require('path'); const http = require('http');
const { spawn } = require('child_process');
const REPO = path.join(__dirname, '..', '..', '..');
const SHELL = path.join(REPO, 'shell');
const BUILD = path.join(SHELL, 'build', 'main');
const root = fs.mkdtempSync(path.join(os.tmpdir(), 'lol-owui-comfyq-'));
const USER_DATA = path.join(root, 'userData'); fs.mkdirSync(USER_DATA, { recursive: true });
const resolved = require.resolve('electron', { paths: [BUILD] });
require.cache[resolved] = { id: resolved, filename: resolved, loaded: true, exports: { app: { isPackaged: false, getPath: (n) => (n === 'temp' ? os.tmpdir() : USER_DATA), getVersion: () => '0.0.0-check', getAppPath: () => SHELL } } };
const M = require(path.join(BUILD, 'mcp.js')); const T = require(path.join(BUILD, 'comfyqTools.js')); const CB = require(path.join(BUILD, 'configBridge.js'));
const { owuiSignIn } = require(`${SHELL}/test/owui-signin.js`);
const BASE = Number(process.argv[2] || 41975);
const DONE_AFTER = Number(process.argv[3] || 250000);   // the stand-in job ends this long after its first poll
const GATE = require(path.join(REPO, 'farm', 'src', 'seats.js'));
const seenBodies = [];   // what the gate would say of each body Open WebUI sends the model
const [P_MCP, P_MODEL, P_OWUI, P_FARM] = [BASE, BASE + 1, BASE + 2, BASE + 3];
const SIDECAR = path.resolve(process.env.REH_SIDECAR);
const tag = path.basename(path.dirname(SIDECAR)) + '/' + path.basename(SIDECAR);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const t0 = Date.now(); const log = (m) => console.log(`[${((Date.now() - t0) / 1000).toFixed(1)}s] ${m}`);
const PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==', 'base64');
const MP4 = Buffer.from('00000018667479706d703432000000006d703432', 'hex');
const calls = []; // [when (s), tool, what it answered]
const EDGE = ['C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe', 'C:\\Program Files\\Microsoft\\Edge\\Application\\msedge.exe'].find((p) => fs.existsSync(p));

/** Open WebUI's own page for the chat, in a headless Edge signed in with the check's token: the pictures it DRAWS in the
 * answer ({src, w}), or null. What a person sees, not what the API keeps (2026-12-23: a tool's image item is kept, and
 * drawn only inside the collapsed call). */
async function drawnInPage(url, tok, chatId, port) {
    if (!EDGE) { log('no Edge here: the page not checked'); return null; }
    const prof = path.join(root, 'edge'); const edge = spawn(EDGE, ['--headless=new', '--disable-gpu', `--remote-debugging-port=${port}`, `--user-data-dir=${prof}`, 'about:blank'], { stdio: 'ignore', windowsHide: true });
    try {
        let ws = null;
        for (let i = 0; i < 40 && !ws; i++) { await sleep(250); try { const t = (await (await fetch(`http://127.0.0.1:${port}/json`)).json()).find((x) => x.type === 'page'); if (t) ws = new WebSocket(t.webSocketDebuggerUrl); } catch { /* not yet */ } }
        if (!ws) return null;
        await new Promise((r, j) => { ws.onopen = r; ws.onerror = j; });
        let id = 0; const pend = new Map(); ws.onmessage = (e) => { const m = JSON.parse(e.data); if (m.id && pend.has(m.id)) { pend.get(m.id)(m); pend.delete(m.id); } };
        const send = (method, params = {}) => new Promise((r) => { const i = ++id; pend.set(i, r); ws.send(JSON.stringify({ id: i, method, params })); });
        const ev = async (x) => ((await send('Runtime.evaluate', { expression: x, returnByValue: true, awaitPromise: true })).result.result || {}).value;
        await send('Page.enable'); await send('Page.navigate', { url }); await sleep(3000);
        await ev(`localStorage.setItem('token', ${JSON.stringify(tok)}); true`);
        await send('Page.navigate', { url: `${url}/c/${chatId}` });
        let got = [];
        for (let i = 0; i < 40; i++) {
            await sleep(500);
            got = await ev(`[...document.querySelectorAll('#response-content-container img')].map((i) => ({ src: i.getAttribute('src'), w: i.naturalWidth }))`) || [];
            if (got.some((g) => g.w > 0)) break;
        }
        ws.close(); return got;
    } finally {
        // Edge hands over to a browser process the spawned one does not parent: a tree kill left 16 behind (2026-12-23).
        // Every Edge whose command line holds THIS run's own profile folder (a unique temp path) is stopped.
        try { require('child_process').execFileSync('taskkill', ['/PID', String(edge.pid), '/T', '/F'], { stdio: 'ignore' }); } catch { /* gone */ }
        try { require('child_process').execFileSync('powershell.exe', ['-NoProfile', '-Command', `Get-CimInstance Win32_Process -Filter "Name='msedge.exe'" | Where-Object { $_.CommandLine -like '*${prof}*' } | ForEach-Object { Stop-Process -Id $_.ProcessId -Force -ErrorAction SilentlyContinue }`], { stdio: 'ignore' }); } catch { /* none left */ }
    }
}

(async () => {
    let owui = null; let srv = null; let model = null; let farm = null; let result = 'FAILED';
    try {
        // The stand-in farm: only the relay's job and output routes.
        let firstPoll = 0; let polls = 0;
        farm = http.createServer((req, res) => {
            const u = new URL(req.url, 'http://x');
            const j = (s, o) => { res.writeHead(s, { 'content-type': 'application/json' }); res.end(JSON.stringify(o)); };
            if (u.pathname === '/lol/comfyq/job') {
                polls++; if (!firstPoll) firstPoll = Date.now();
                return j(200, Date.now() - firstPoll < DONE_AFTER ? { status: 'scheduled', ahead: 2, startsAt: Date.now() + 120e3 }
                    : { status: 'completed', outputs: [{ kind: 'image', file: 'out/a.png', mime: 'image/png', bytes: PNG.length }, { kind: 'video', file: 'out/clip.mp4', mime: 'video/mp4', bytes: MP4.length }] });
            }
            if (u.pathname === '/lol/comfyq/output') {
                const f = u.searchParams.get('file');
                res.writeHead(200, { 'content-type': f.endsWith('.png') ? 'image/png' : 'video/mp4' });
                return res.end(f.endsWith('.png') ? PNG : MP4);
            }
            j(404, { error: 'not here' });
        });
        await new Promise((r) => farm.listen(P_FARM, '127.0.0.1', r));
        const token = 'check-token-' + Math.random().toString(16).slice(2);
        const comfyq = T.makeComfyq({ farm: () => ({ self: `http://127.0.0.1:${P_FARM}`, key: null }), resultsDir: () => path.join(root, 'results'), secret: token, base: `http://127.0.0.1:${P_MCP}` });
        const wrapped = { ...comfyq, call: async (n, a) => { const s = (Date.now() - t0) / 1000; const out = await comfyq.call(n, a); calls.push({ at: s, took: (Date.now() - t0) / 1000 - s, tool: n, text: out.text, items: (out.content || []).map((c) => c.type) }); log(`tool ${n} answered after ${calls[calls.length - 1].took.toFixed(1)} s: ${out.text.slice(0, 160)}`); return out; } };
        srv = await M.startMcpServer({ token, version: '0', tools: () => M.TOOLS, call: async () => ({ text: 'page' }), comfyq: wrapped }, P_MCP);
        if (!srv) throw new Error(`port ${P_MCP} taken`);
        // The stand-in model: get_result, again while told so, then the tool's last words as its answer.
        const bodies = [];
        model = http.createServer((req, res) => {
            let s = ''; req.on('data', (d) => { s += d; }); req.on('end', () => {
                if (req.url.endsWith('/models')) { res.writeHead(200, { 'content-type': 'application/json' }); return res.end(JSON.stringify({ object: 'list', data: [{ id: 'tooly', object: 'model' }] })); }
                let b = {}; try { b = JSON.parse(s); } catch { /* none */ }
                bodies.push(b);
                const no = GATE.bodyRefusal(Buffer.from(s));
                const imgs = []; JSON.stringify(b, (k, v) => { if (k === 'image_url') imgs.push(String(typeof v === 'string' ? v : v && v.url).slice(0, 40)); return v; });
                seenBodies.push({ n: bodies.length, refused: no ? no.code : null, images: imgs, roles: (b.messages || []).map((m) => m.role).join(',') });
                log(`model body ${bodies.length}: gate ${no ? 'REFUSES ' + no.code : 'passes'}; image parts ${JSON.stringify(imgs)}; roles ${seenBodies[seenBodies.length - 1].roles}`);
                const toolName = (b.tools || []).map((t) => t.function && t.function.name).find((n) => /get_result/.test(n || ''));
                const toolMsgs = (b.messages || []).filter((m) => m.role === 'tool');
                const last = toolMsgs.length ? String(toolMsgs[toolMsgs.length - 1].content) : '';
                const turn2 = JSON.stringify(b.messages || []).includes('And this one?');   // Open WebUI adds a user message of its own for a tool's picture
                const again = !turn2 && toolName && (toolMsgs.length === 0 || (/Call get_result again/.test(last) && toolMsgs.length < 3));
                const msg = again
                    ? { role: 'assistant', content: null, tool_calls: [{ id: `c${toolMsgs.length + 1}`, type: 'function', function: { name: toolName, arguments: JSON.stringify({ machine: '10.0.0.9:3000', job: 'job-abc123' }) } }] }
                    : { role: 'assistant', content: turn2 ? 'Turn two seen.' : `Final: ${last.slice(0, 2400)}` };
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
        CB.setComputerMcp({ url: `http://127.0.0.1:${P_MCP}/mcp`, token, comfyqUrl: `http://127.0.0.1:${P_MCP}/comfyq` });
        const env = { ...process.env, ...CB.buildSidecarEnv({ endpoint: `http://127.0.0.1:${P_MODEL}/v1`, dataDir: path.join(root, 'data') }) };
        delete env.ELECTRON_RUN_AS_NODE;
        const py = path.join(SIDECAR, 'python', 'python.exe');
        owui = spawn(py, [path.join(SIDECAR, 'launcher.py'), 'serve', '--host', '127.0.0.1', '--port', String(P_OWUI)], { cwd: USER_DATA, env, windowsHide: true, stdio: ['ignore', 'pipe', 'pipe'] });
        const out = fs.createWriteStream(path.join(__dirname, `owui-${BASE}.log`)); owui.stdout.pipe(out); owui.stderr.pipe(out);
        const url = `http://127.0.0.1:${P_OWUI}`;
        const end = Date.now() + 240000;
        while (Date.now() < end) { try { if ((await fetch(`${url}/health`)).status === 200) break; } catch { /* not yet */ } await sleep(1000); }
        log(`Open WebUI (${tag}) answers /health`);
        const tok = await owuiSignIn(url);
        const H = { authorization: `Bearer ${tok}`, 'content-type': 'application/json' };
        const listed = await (await fetch(`${url}/api/v1/tools/`, { headers: H })).json();
        const ids = (Array.isArray(listed) ? listed : []).map((t) => t.id);
        log(`1. tools listed: ${JSON.stringify(ids)}`);
        const um = 'u1', am = 'a1'; const q = 'Is my ComfyQ job done?';
        const chat = await (await fetch(`${url}/api/v1/chats/new`, { method: 'POST', headers: H, body: JSON.stringify({ chat: { title: 'ComfyQ wait check', models: ['tooly'], messages: [{ id: um, role: 'user', content: q }, { id: am, role: 'assistant', content: '', parentId: um }], history: { currentId: am, messages: { [um]: { id: um, role: 'user', content: q, childrenIds: [am], parentId: null }, [am]: { id: am, role: 'assistant', content: '', childrenIds: [], parentId: um, model: 'tooly' } } } } }) })).json();
        const sent = Date.now();
        const r = await fetch(`${url}/api/chat/completions`, { method: 'POST', headers: H, body: JSON.stringify({ model: 'tooly', stream: true, chat_id: chat.id, id: am, session_id: 'check-session', messages: [{ role: 'user', content: q }], tool_ids: ['server:mcp:lol-comfyq'], params: { function_calling: 'native' } }) });
        log(`chat sent: HTTP ${r.status} ${(await r.text()).slice(0, 120)}`);
        let saved = null; const until = Date.now() + 420_000;
        while (Date.now() < until) {
            const c = await (await fetch(`${url}/api/v1/chats/${chat.id}`, { headers: H })).json();
            const m = c && c.chat && c.chat.history && c.chat.history.messages && c.chat.history.messages[am];
            if (m && m.done !== false && /Final:/.test(JSON.stringify(m))) { saved = m; break; }
            await sleep(2000);
        }
        log(`the reply was saved ${saved ? ((Date.now() - sent) / 1000).toFixed(0) + ' s after it was sent' : 'NEVER (420 s)'}`);
        const sj = JSON.stringify(saved || {});
        log(`the saved reply (start): ${sj.slice(0, 900)}`);
        const fileUrls = [...new Set((sj.match(/\/api\/v1\/files\/[0-9a-f-]{36}\/content/g) || []))];
        log(`files Open WebUI keeps in the reply: ${JSON.stringify(fileUrls)}`);
        let pic = null;
        for (const fu of fileUrls) { const fr = await fetch(`${url}${fu}`, { headers: H }); const buf = Buffer.from(await fr.arrayBuffer()); if (fr.status === 200 && buf.equals(PNG)) pic = fu; }
        log(`the picture is in Open WebUI's files, byte for byte: ${!!pic}`);
        const link = (sj.match(/http:\/\/127\.0\.0\.1:\d+\/comfyq\/files\/[^)\s"\\]+?\.mp4\?sig=[0-9a-f]+/) || [])[0];
        let linkOk = false; if (link) { const lr = await fetch(link); linkOk = lr.status === 200 && Buffer.from(await lr.arrayBuffer()).equals(MP4); }
        log(`the video's link in the answer: ${link || 'none'} → ${linkOk ? '200, the same bytes' : 'NOT served'}`);
        // 4. The picture shows IN the answer: Open WebUI keeps a tool's image item but draws it only inside the collapsed
        // call, so get_result also gives the kept picture's signed link as a Markdown image for the answer.
        const imgLink = (sj.match(/!\[[^\]]*\]\((http:\/\/127\.0\.0\.1:\d+\/comfyq\/files\/[^)\s"\\]+?\.png\?sig=[0-9a-f]+)\)/) || [])[1];
        let imgServed = false; if (imgLink) { const ir = await fetch(imgLink); imgServed = ir.status === 200 && Buffer.from(await ir.arrayBuffer()).equals(PNG); }
        const drawn = imgLink ? await drawnInPage(url, tok, chat.id, BASE + 4) : null;
        log(`4. the picture as a Markdown image in the answer: ${imgLink || 'none'} → served ${imgServed}; drawn by Open WebUI's page: ${JSON.stringify(drawn)}`);
        const second = bodies.find((b) => (b.messages || []).filter((m) => m.role === 'tool').length === 1) || {};
        const firstTool = ((second.messages || []).find((m) => m.role === 'tool') || {}).content;
        log(`the first tool answer the model got: ${String(firstTool).slice(0, 200)}`);
        log(`polls of the stand-in farm: ${polls}; calls: ${JSON.stringify(calls.map((c) => ({ at: c.at.toFixed(0), took: c.took.toFixed(0), tool: c.tool, items: c.items })))}`);
        // Turn 2: the person attaches a picture (an Open WebUI file) and asks again, in the same chat.
        const fd = new FormData(); fd.append('file', new Blob([PNG], { type: 'image/png' }), 'mine.png');
        const up = await (await fetch(`${url}/api/v1/files/`, { method: 'POST', headers: { authorization: H.authorization }, body: fd })).json();
        log(`picture uploaded as file ${up.id}`);
        const am2 = 'a2', um2 = 'u2';
        const before2 = bodies.length;
        const msgs2 = [{ role: 'user', content: q }, { role: 'assistant', content: String((saved || {}).content || '') }, { role: 'user', content: [{ type: 'text', text: 'And this one?' }, { type: 'image_url', image_url: { url: `/api/v1/files/${up.id}/content` } }] }];
        const r2 = await fetch(`${url}/api/chat/completions`, { method: 'POST', headers: H, body: JSON.stringify({ model: 'tooly', stream: false, chat_id: chat.id, id: am2, parent_id: um2, session_id: 'check-session', messages: msgs2, tool_ids: ['server:mcp:lol-comfyq'], params: { function_calling: 'native' } }) });
        log(`turn 2: HTTP ${r2.status} ${(await r2.text()).slice(0, 160)}`);
        for (let i = 0; i < 30 && bodies.length === before2; i++) await sleep(1000);
        log(`all bodies, as the gate reads them: ${JSON.stringify(seenBodies)}`);
        const c1 = calls[0];
        const withPic = seenBodies.filter((x) => x.images.length);
        const one = ids.includes('server:mcp:lol-comfyq');
        const long = DONE_AFTER >= 240000;
        const cp = calls.find((c) => c.items.includes('image'));
        const two = cp && pic && linkOk
            && (!long || (c1 && c1.took >= 235 && c1.took < 300 && /Call get_result again/.test(c1.text) && /Call get_result again/.test(String(firstTool))));
        const three = seenBodies.length >= 3 && seenBodies.every((x) => !x.refused) && withPic.length >= 2 && withPic.every((x) => x.images.every((u) => u.startsWith('data:')))
            && withPic.some((x) => /And this one/.test(JSON.stringify(bodies[x.n - 1].messages || [])));   // the person's own picture, inline
        const four = !!imgLink && imgServed && Array.isArray(drawn) && drawn.some((d) => d.w > 0 && d.src === imgLink);
        log(`1. listed: ${one}; 2. the wait${long ? '' : ' (short: not the 240 s)'}, the picture kept, the link: ${!!two}; 3. every body passes the gate, pictures inline: ${!!three}; 4. the picture drawn in the answer: ${four}`);
        result = one && two && three && four ? 'PASSED' : 'FAILED';
    } catch (e) { log(`error: ${e.stack || e.message}`); }
    finally {
        if (owui) { try { require('child_process').execFileSync('taskkill', ['/PID', String(owui.pid), '/T', '/F'], { stdio: 'ignore' }); } catch { /* gone */ } }
        if (srv) srv.close(); if (model) model.close(); if (farm) farm.close();
        await sleep(2000);
        try { fs.rmSync(root, { recursive: true, force: true }); } catch (e) { log(`left ${root}: ${e.message}`); }
        log(`${result} (${tag})`);
        process.exit(result === 'PASSED' ? 0 : 1);
    }
})();
