// OWUI_IMAGE_EDIT_PLAN's check (approved by the owner 2026-12-23 14:21): a picture attached in an Open WebUI chat, edited
// by ComfyQ, end to end through OUR code. Open WebUI in a temporary folder with the env our configBridge builds (the
// farm offering ComfyQ); our compiled listener with its images API (comfyqImages.ts); the live farm's model as one
// person; ComfyQ through a stand-in farm relay here (default: NO job is booked anywhere), or with LOL_IMG_REAL=1 through
// the live farm's own relay: then ONE real edit and ONE real picture from text are booked on ComfyQ's machines (the
// owner's yes for real jobs, 2026-12-23: one short job per path, never another person's touched).
//   REH_SIDECAR=<sidecar> node shell/test/on-electron.js docs/spike/runs/owui_image_edit_check.js [base port] [farm /lol/self URL]
//   LOL_IMG_OUT=<folder>: where the pictures that came back are written, to look at.
// Turns: 1, "make the sky orange" with a picture attached; 2 (stand-in only), "now the grass yellow too": the first
// result edited again; 3, "a new picture: a red bicycle", no picture.
const fs = require('fs'); const os = require('os'); const path = require('path'); const http = require('http'); const zlib = require('zlib');
const { spawn } = require('child_process');
const REPO = path.join(__dirname, '..', '..', '..');
const SHELL = path.join(REPO, 'shell'); const BUILD = path.join(SHELL, 'build', 'main');
const root = fs.mkdtempSync(path.join(os.tmpdir(), 'lol-owui-imgcheck-'));
const USER_DATA = path.join(root, 'userData'); fs.mkdirSync(USER_DATA, { recursive: true });
const resolved = require.resolve('electron', { paths: [BUILD] });
require.cache[resolved] = { id: resolved, filename: resolved, loaded: true, exports: { app: { isPackaged: false, getPath: (n) => (n === 'temp' ? os.tmpdir() : USER_DATA), getVersion: () => '0.0.0-check', getAppPath: () => SHELL } } };
const M = require(path.join(BUILD, 'mcp.js')); const I = require(path.join(BUILD, 'comfyqImages.js')); const CB = require(path.join(BUILD, 'configBridge.js'));
const { owuiSignIn } = require(`${SHELL}/test/owui-signin.js`);
const BASE = Number(process.argv[2] || 47130);
const [P_MCP, P_OWUI, P_FARM] = [BASE, BASE + 2, BASE + 3];
const SELF = (process.argv[3] || 'http://127.0.0.1:41997/lol/self').replace(/\/lol\/self$/, '');
const REAL = process.env.LOL_IMG_REAL === '1';
const OUT = process.env.LOL_IMG_OUT || null;
const SIDECAR = path.resolve(process.env.REH_SIDECAR);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const t0 = Date.now(); const log = (m) => console.log(`[${((Date.now() - t0) / 1000).toFixed(1)}s] ${m}`);

function crc(buf) { let c; const t = []; for (let n = 0; n < 256; n++) { c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; } c = 0xffffffff; for (const b of buf) c = t[(c ^ b) & 0xff] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; }
function png(w, h, px) {
    const rows = [];
    for (let y = 0; y < h; y++) { const r = Buffer.alloc(1 + 3 * w); for (let x = 0; x < w; x++) Buffer.from(px(x, y)).copy(r, 1 + 3 * x); rows.push(r); }
    const chunk = (t, d) => { const b = Buffer.alloc(12 + d.length); b.writeUInt32BE(d.length, 0); b.write(t, 4, 'ascii'); d.copy(b, 8); b.writeUInt32BE(crc(Buffer.concat([Buffer.from(t), d])), 8 + d.length); return b; };
    const ihdr = Buffer.alloc(13); ihdr.writeUInt32BE(w, 0); ihdr.writeUInt32BE(h, 4); ihdr[8] = 8; ihdr[9] = 2;
    return Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]), chunk('IHDR', ihdr), chunk('IDAT', zlib.deflateSync(Buffer.concat(rows))), chunk('IEND', Buffer.alloc(0))]);
}
// A landscape: blue sky, a yellow sun, green grass (512x384 for a real model; small for the stand-in).
const DESCRIBE = process.env.LOL_IMG_DESCRIBE === '1';   // a first turn, Image off: does the model see the picture?
const [PW, PH] = REAL || DESCRIBE ? [512, 384] : [96, 64];
const LAND = png(PW, PH, (x, y) => ((x - PW * 0.75) ** 2 + (y - PH * 0.25) ** 2 < (PH * 0.09) ** 2 ? [250, 220, 60] : y < PH * 0.56 ? [80, 150, 230] : [60, 170, 70]));
const ORANGE = png(96, 64, (x, y) => (y < 36 ? [240, 140, 40] : [60, 170, 70]));
const kindOf = (b) => (b.slice(1, 4).toString() === 'PNG' ? 'png' : b[0] === 0xff && b[1] === 0xd8 ? 'jpeg' : b.slice(8, 12).toString() === 'WEBP' ? 'webp' : null);
const relayLog = [];

(async () => {
    let owui = null; let srv = null; let farm = null; let result = 'FAILED';
    try {
        const self = await (await fetch(`${SELF}/lol/self`)).json();
        const MODEL_URL = `http://127.0.0.1:${self.proxyPort}/v1`;
        log(`the farm: ${self.version}, ${self.backend && self.backend.model}, clients ${self.usage && self.usage.clients}; ComfyQ ${JSON.stringify(self.comfyq)}, its switch ${JSON.stringify(self.plugins && self.plugins.comfyq && self.plugins.comfyq.enabled)}`);
        if (REAL && self.requiresKey) throw new Error('the live farm has a password: this check sends none');
        if (!REAL) {
            // A stand-in farm relay: Flux edit and Krea, as AN-A6000 offers them; every booking recorded, nothing booked.
            let polls = 0;
            farm = http.createServer((req, res) => {
                const u = new URL(req.url, 'http://x'); const parts = [];
                const j = (s, o) => { res.writeHead(s, { 'content-type': 'application/json' }); res.end(JSON.stringify(o)); };
                req.on('data', (d) => parts.push(d)); req.on('end', () => {
                    const body = Buffer.concat(parts);
                    relayLog.push({ path: u.pathname, q: Object.fromEntries(u.searchParams), type: req.headers['content-type'] || null, bytes: body.length, sameAsAttached: body.equals(LAND), sameAsFirstResult: body.equals(ORANGE), json: /json/.test(req.headers['content-type'] || '') ? JSON.parse(body.toString() || 'null') : null });
                    if (u.pathname === '/lol/comfyq') return j(200, { machines: [{ key: '10.10.17.79:3000', name: 'AN-A6000', models: [{ id: 'image_flux3_klein_edit', kind: 'image-edit', title: 'FLUX.3 Klein edit', seconds: 20 }, { id: 'image_krea2_t2i', kind: 't2i', title: 'Krea 2 Turbo', seconds: 12 }] }] });
                    if (u.pathname === '/lol/comfyq/guide') return j(200, u.searchParams.get('model') === 'image_krea2_t2i'
                        ? { title: 'Krea 2 Turbo', inputs: [{ key: 'prompt_6', type: 'textarea', required: true }, { key: 'seed_3', type: 'number', required: true, default: 7 }] }
                        : { title: 'FLUX.3 Klein edit', inputs: [{ key: 'prompt_6', type: 'textarea', required: true }, { key: 'loadimage_image_9', type: 'image', required: true }, { key: 'seed_3', type: 'number', required: true, default: 7 }] });
                    if (u.pathname === '/lol/comfyq/upload') return j(200, { ok: true, file: `lol-upload-${relayLog.filter((x) => x.path === '/lol/comfyq/upload').length}.png` });
                    if (u.pathname === '/lol/comfyq/book') { polls = 0; return j(200, { ok: true, job: `job-${relayLog.filter((x) => x.path === '/lol/comfyq/book').length}` }); }
                    if (u.pathname === '/lol/comfyq/job') return j(200, ++polls < 2 ? { status: 'processing' } : { status: 'completed', outputs: [{ kind: 'image', file: 'out/result.png' }] });
                    if (u.pathname === '/lol/comfyq/output') { res.writeHead(200, { 'content-type': 'image/png' }); return res.end(ORANGE); }
                    if (u.pathname === '/lol/comfyq/cancel') return j(200, { ok: true });
                    j(404, { error: 'not here' });
                });
            });
            await new Promise((r) => farm.listen(P_FARM, '127.0.0.1', r));
        }
        const token = 'check-token-' + Math.random().toString(16).slice(2);
        const images = I.makeComfyqImages({ farm: () => ({ self: REAL ? SELF : `http://127.0.0.1:${P_FARM}`, key: null }) });
        srv = await M.startMcpServer({ token, version: '0', tools: () => M.TOOLS, call: async () => ({ text: 'The Computer is not open in this check.', isError: true }), images }, P_MCP);
        if (!srv) throw new Error(`port ${P_MCP} taken`);
        CB.setComputerMcp({ url: `http://127.0.0.1:${P_MCP}/mcp`, token, imagesUrl: `http://127.0.0.1:${P_MCP}${I.IMAGES_PATH}` });
        const env = { ...process.env, ...CB.buildSidecarEnv({ endpoint: MODEL_URL, dataDir: path.join(root, 'data'), comfyq: true }) };
        delete env.ELECTRON_RUN_AS_NODE;
        log(`our env: ${Object.keys(env).filter((k) => /^(ENABLE_IMAGE|IMAGE_|IMAGES_)/.test(k)).map((k) => `${k}=${/KEY/.test(k) ? '<key>' : env[k]}`).join(' ')}`);
        owui = spawn(path.join(SIDECAR, 'python', 'python.exe'), [path.join(SIDECAR, 'launcher.py'), 'serve', '--host', '127.0.0.1', '--port', String(P_OWUI)], { cwd: USER_DATA, env, windowsHide: true, stdio: ['ignore', 'pipe', 'pipe'] });
        const out = fs.createWriteStream(path.join(root, 'owui.log')); owui.stdout.pipe(out); owui.stderr.pipe(out);
        const url = `http://127.0.0.1:${P_OWUI}`;
        const end = Date.now() + 240000;
        while (Date.now() < end) { try { if ((await fetch(`${url}/health`)).status === 200) break; } catch { /* not yet */ } await sleep(1000); }
        const tok = await owuiSignIn(url);
        const H = { authorization: `Bearer ${tok}`, 'content-type': 'application/json' };
        const cfg = await (await fetch(`${url}/api/config`, { headers: H })).json();
        log(`Open WebUI ${cfg.version}; image generation ${cfg.features && cfg.features.enable_image_generation}`);
        const mid = (((await (await fetch(`${url}/api/models`, { headers: H })).json()).data || [])[0] || {}).id;
        const form = new FormData(); form.append('file', new Blob([LAND], { type: 'image/png' }), 'landscape.png');
        const up = await (await fetch(`${url}/api/v1/files/?process=false`, { method: 'POST', headers: { authorization: `Bearer ${tok}` }, body: form })).json();
        const file = { type: 'image', id: up.id, url: `/api/v1/files/${up.id}/content`, name: 'landscape.png', content_type: 'image/png' };
        log(`attached: landscape.png, ${LAND.length} bytes, ${PW}x${PH}; model "${mid}"${REAL ? '; REAL ComfyQ jobs' : '; a stand-in ComfyQ'}`);
        const history = {}; let parent = null; let chatId = null; const saved = {}; const got = {};
        const turn = async (n, text, files) => {
            const um = `u${n}`, am = `a${n}`;
            history[um] = { id: um, role: 'user', content: text, parentId: parent, childrenIds: [am], ...(files ? { files } : {}) };
            history[am] = { id: am, role: 'assistant', content: '', parentId: um, childrenIds: [], model: mid };
            if (parent) history[parent].childrenIds = [um];
            const chat = { title: 'Edit a picture', models: [mid], history: { currentId: am, messages: history }, messages: Object.values(history) };
            if (!chatId) chatId = (await (await fetch(`${url}/api/v1/chats/new`, { method: 'POST', headers: H, body: JSON.stringify({ chat }) })).json()).id;
            else await fetch(`${url}/api/v1/chats/${chatId}`, { method: 'POST', headers: H, body: JSON.stringify({ chat }) });
            // The messages as the page sends them: a picture as a part of its message (as owui_comfyq_check.js sends one) and as its file.
            const msgs = [];
            for (let id = history.u0 ? 'u0' : 'u1'; id; ) { const m = history[id]; if (!m || id === am) break; msgs.push({ role: m.role, content: m.role === 'user' && m.files ? [{ type: 'text', text: m.content }, ...m.files.map((x) => ({ type: 'image_url', image_url: { url: x.url } }))] : m.content, ...(m.files ? { files: m.files } : {}), ...(m.output ? { output: m.output } : {}) }); id = (m.childrenIds || [])[0]; }
            const sent = Date.now();
            const r = await fetch(`${url}/api/chat/completions`, { method: 'POST', headers: H, body: JSON.stringify({ model: mid, stream: true, chat_id: chatId, id: am, parent_id: um, session_id: 'check-session', messages: msgs, features: { image_generation: n !== 0 }, params: { function_calling: 'native' } }) });
            await r.text();
            let m = null; const until = Date.now() + 420000;
            while (Date.now() < until) { const c = await (await fetch(`${url}/api/v1/chats/${chatId}`, { headers: H })).json(); m = c && c.chat && c.chat.history && c.chat.history.messages && c.chat.history.messages[am]; if (m && m.done === true) break; await sleep(2000); }
            m = m || {};
            const pics = (m.files || []).filter((f) => f.type === 'image' && /^\/api\/v1\/files\/[^/]+\/content$/.test(String(f.url || '')));
            got[n] = [];
            for (const f of pics) { const b = Buffer.from(await (await fetch(`${url}${f.url}`, { headers: { authorization: `Bearer ${tok}` } })).arrayBuffer()); got[n].push(b); if (OUT) { fs.mkdirSync(OUT, { recursive: true }); fs.writeFileSync(path.join(OUT, `turn${n}.${kindOf(b) || 'bin'}`), b); } }
            const calls = JSON.stringify(m.output || []).match(/"name":"generate_image"/g) || [];
            log(`turn ${n} after ${((Date.now() - sent) / 1000).toFixed(0)} s: ${calls.length} generate_image call(s); pictures on the answer: ${got[n].map((b) => `${kindOf(b)} ${b.length} B`).join(', ') || 'none'}; answer: ${JSON.stringify(String(m.content || '').replace(/<details[\s\S]*?<\/details>/g, '').trim().slice(0, 300))}`);
            Object.assign(history[am], { content: m.content || '', ...(m.output ? { output: m.output } : {}), ...(m.files ? { files: m.files } : {}) });
            saved[n] = m; parent = am;
        };
        if (OUT) { fs.mkdirSync(OUT, { recursive: true }); fs.writeFileSync(path.join(OUT, 'attached.png'), LAND); }
        if (DESCRIBE) { await turn(0, 'What is in this picture? One sentence.', [file]); log(`DESCRIBE: ${JSON.stringify(String(saved[0].content || '').replace(/<details[\s\S]*?<\/details>/g, '').trim().slice(0, 400))}`); }
        await turn(1, 'Make the sky in this picture orange, like a sunset. Keep everything else.', DESCRIBE ? null : [file]);
        if (!REAL) await turn(2, 'Now make the grass yellow too, keeping the orange sky.');
        if (process.env.LOL_IMG_EDIT_ONLY !== '1') await turn(3, 'Make a new picture: a red bicycle on a white background.');
        const okPic = (n) => (got[n] || []).length > 0 && (got[n] || []).every((b) => kindOf(b) && !b.equals(LAND));
        let ok;
        if (REAL) {
            ok = okPic(1) && (process.env.LOL_IMG_EDIT_ONLY === '1' || okPic(3));
            log(`real ComfyQ: an edited picture came back on turn 1: ${okPic(1)}; a new picture on turn 3: ${okPic(3)}${OUT ? ` (written to ${OUT})` : ''}`);
        } else {
            const ups = relayLog.filter((x) => x.path === '/lol/comfyq/upload'); const books = relayLog.filter((x) => x.path === '/lol/comfyq/book');
            log(`at the stand-in relay: ${relayLog.map((x) => x.path.replace('/lol/comfyq', '') || '/').join(' ')}`);
            const t1 = ups[0] && ups[0].sameAsAttached && books[0] && books[0].json.model === 'image_flux3_klein_edit' && books[0].json.params.loadimage_image_9 === 'lol-upload-1.png' && (got[1] || [])[0] && got[1][0].equals(ORANGE);
            const t2 = ups[1] && ups[1].sameAsFirstResult && books[1] && books[1].json.params.loadimage_image_9 === 'lol-upload-2.png';
            const t3 = books[2] && books[2].json.model === 'image_krea2_t2i' && ups.length === 2 && okPic(3);
            log(`turn 1: the attached picture, byte for byte, uploaded to ComfyQ and booked on FLUX.3 Klein edit in its picture input; its result back in the chat: ${!!t1}`);
            log(`turn 2: the first result uploaded and booked again: ${!!t2}`);
            log(`turn 3: a picture from text booked on Krea 2 Turbo, nothing uploaded, its result back: ${!!t3}`);
            ok = t1 && t2 && t3;
        }
        result = ok ? 'PASSED' : 'FAILED';
    } catch (e) { log(`error: ${e.stack || e.message}`); }
    finally {
        if (owui) { try { require('child_process').execFileSync('taskkill', ['/PID', String(owui.pid), '/T', '/F'], { stdio: 'ignore' }); } catch { /* gone */ } }
        if (srv) srv.close(); if (farm) farm.close();
        CB.setComputerMcp(null);
        await sleep(2000);
        try { fs.rmSync(root, { recursive: true, force: true }); } catch (e) { log(`left ${root}: ${e.message}`); }
        log(result);
        process.exit(result === 'PASSED' ? 0 : 1);
    }
})();
