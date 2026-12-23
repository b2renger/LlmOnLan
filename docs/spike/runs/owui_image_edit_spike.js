// OWUI_IMAGE_EDIT_PLAN step 0, a spike (2026-12-23, by day): does Open WebUI 0.14.3's own image editing carry a picture
// attached in a chat to an OpenAI-style /images/edits of ours, with the live farm's model choosing to call it? Open WebUI
// in a temporary folder, configured by env only; a stand-in images endpoint here that logs what arrives and answers a
// recoloured picture; the live farm's model through its gate, one person. NO ComfyQ job is booked.
//   REH_SIDECAR=<0.14.3 sidecar> node shell/test/on-electron.js docs/spike/runs/owui_image_edit_spike.js [base port] [farm /lol/self URL]
// First run 2026-12-23 13:28 (0.14.3, the live farm's Qwen4 MXFP8 on Basalt): PASSED, both turns (OWUI_IMAGE_EDIT_PLAN step 0).
const fs = require('fs'); const os = require('os'); const path = require('path'); const http = require('http'); const zlib = require('zlib');
const { spawn } = require('child_process');
const REPO = path.join(__dirname, '..', '..', '..');
const SHELL = path.join(REPO, 'shell'); const BUILD = path.join(SHELL, 'build', 'main');
const root = fs.mkdtempSync(path.join(os.tmpdir(), 'lol-owui-imgedit-'));
const USER_DATA = path.join(root, 'userData'); fs.mkdirSync(USER_DATA, { recursive: true });
const resolved = require.resolve('electron', { paths: [BUILD] });
require.cache[resolved] = { id: resolved, filename: resolved, loaded: true, exports: { app: { isPackaged: false, getPath: (n) => (n === 'temp' ? os.tmpdir() : USER_DATA), getVersion: () => '0.0.0-check', getAppPath: () => SHELL } } };
const CB = require(path.join(BUILD, 'configBridge.js'));
const { owuiSignIn } = require(`${SHELL}/test/owui-signin.js`);
const BASE = Number(process.argv[2] || 41965);
const [P_IMG, P_OWUI] = [BASE, BASE + 2];
const SELF = (process.argv[3] || 'http://127.0.0.1:41997/lol/self').replace(/\/lol\/self$/, '');
const SIDECAR = path.resolve(process.env.REH_SIDECAR);
const KEY = 'spike-key-' + Math.random().toString(16).slice(2);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const t0 = Date.now(); const log = (m) => console.log(`[${((Date.now() - t0) / 1000).toFixed(1)}s] ${m}`);

// A small landscape: blue sky over green grass; the stand-in's answer: the same with an orange sky.
function png(w, h, px) {
    const rows = [];
    for (let y = 0; y < h; y++) { rows.push(Buffer.from([0])); for (let x = 0; x < w; x++) rows.push(Buffer.from(px(x, y))); }
    const chunk = (t, d) => { const b = Buffer.alloc(8 + d.length + 4); b.writeUInt32BE(d.length, 0); b.write(t, 4, 'ascii'); d.copy(b, 8); b.writeUInt32BE(zlib.crc32 ? zlib.crc32(Buffer.concat([Buffer.from(t), d])) : crc(Buffer.concat([Buffer.from(t), d])), 8 + d.length); return b; };
    const ihdr = Buffer.alloc(13); ihdr.writeUInt32BE(w, 0); ihdr.writeUInt32BE(h, 4); ihdr[8] = 8; ihdr[9] = 2;
    return Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]), chunk('IHDR', ihdr), chunk('IDAT', zlib.deflateSync(Buffer.concat(rows))), chunk('IEND', Buffer.alloc(0))]);
}
function crc(buf) { let c, t = []; for (let n = 0; n < 256; n++) { c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; } c = 0xffffffff; for (const b of buf) c = t[(c ^ b) & 0xff] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; }
const LAND = png(96, 64, (x, y) => (y < 36 ? [80, 150, 230] : [60, 170, 70]));
const ORANGE = png(96, 64, (x, y) => (y < 36 ? [240, 140, 40] : [60, 170, 70]));
const arrived = [];

(async () => {
    let owui = null; let img = null; let result = 'FAILED';
    try {
        const self = await (await fetch(`${SELF}/lol/self`)).json();
        const MODEL_URL = `http://127.0.0.1:${self.proxyPort}/v1`;
        log(`the farm: ${self.version}, ${self.backend && self.backend.model}, clients ${self.usage && self.usage.clients}`);
        img = http.createServer((req, res) => {
            const chunks = []; req.on('data', (d) => chunks.push(d)); req.on('end', async () => {
                const body = Buffer.concat(chunks); const j = (s, o) => { res.writeHead(s, { 'content-type': 'application/json' }); res.end(JSON.stringify(o)); };
                const seen = { at: Math.round((Date.now() - t0) / 1000), method: req.method, path: req.url, auth: req.headers.authorization === `Bearer ${KEY}`, type: String(req.headers['content-type'] || '').split(';')[0], bytes: body.length };
                try {
                    if (req.method === 'GET' && /\/models$/.test(req.url)) { arrived.push(seen); return j(200, { object: 'list', data: [{ id: 'comfyq-edit', object: 'model' }, { id: 'comfyq-picture', object: 'model' }] }); }
                    if (req.method === 'POST' && /\/images\/edits/.test(req.url)) {
                        const fd = await new Response(body, { headers: { 'content-type': req.headers['content-type'] } }).formData();
                        seen.fields = {}; seen.images = [];
                        for (const [k, v] of fd.entries()) {
                            if (typeof v === 'string') seen.fields[k] = v.slice(0, 300);
                            else { const b = Buffer.from(await v.arrayBuffer()); seen.images.push({ field: k, name: v.name, type: v.type, bytes: b.length, sameAsAttached: b.equals(LAND), sameAsFirstResult: b.equals(ORANGE), png: b.slice(1, 4).toString() === 'PNG' }); }
                        }
                        arrived.push(seen); log(`EDIT arrived: ${JSON.stringify(seen)}`);
                        return j(200, { created: Math.floor(Date.now() / 1000), data: [{ b64_json: ORANGE.toString('base64') }] });
                    }
                    if (req.method === 'POST' && /\/images\/generations/.test(req.url)) { seen.json = body.toString().slice(0, 400); arrived.push(seen); log(`GENERATION arrived: ${JSON.stringify(seen)}`); return j(200, { created: 0, data: [{ b64_json: ORANGE.toString('base64') }] }); }
                    arrived.push(seen); j(404, { error: 'not here' });
                } catch (e) { seen.error = e.message; arrived.push(seen); j(500, { error: e.message }); }
            });
        });
        await new Promise((r) => img.listen(P_IMG, '127.0.0.1', r));
        const env = {
            ...process.env, ...CB.buildSidecarEnv({ endpoint: MODEL_URL, dataDir: path.join(root, 'data') }),
            ENABLE_IMAGE_EDIT: 'true', IMAGE_EDIT_ENGINE: 'openai', IMAGES_EDIT_OPENAI_API_BASE_URL: `http://127.0.0.1:${P_IMG}/v1`,
            IMAGES_EDIT_OPENAI_API_KEY: KEY, IMAGE_EDIT_MODEL: 'comfyq-edit',
        };
        if (process.env.SPIKE_GEN) Object.assign(env, { ENABLE_IMAGE_GENERATION: 'true', IMAGE_GENERATION_ENGINE: 'openai', IMAGES_OPENAI_API_BASE_URL: `http://127.0.0.1:${P_IMG}/v1`, IMAGES_OPENAI_API_KEY: KEY, IMAGE_GENERATION_MODEL: 'comfyq-picture' });
        delete env.ELECTRON_RUN_AS_NODE;
        log(`env: ENABLE_PERSISTENT_CONFIG=${env.ENABLE_PERSISTENT_CONFIG}, ENABLE_IMAGE_EDIT=${env.ENABLE_IMAGE_EDIT}, generation ${env.ENABLE_IMAGE_GENERATION || 'off'}`);
        owui = spawn(path.join(SIDECAR, 'python', 'python.exe'), [path.join(SIDECAR, 'launcher.py'), 'serve', '--host', '127.0.0.1', '--port', String(P_OWUI)], { cwd: USER_DATA, env, windowsHide: true, stdio: ['ignore', 'pipe', 'pipe'] });
        const out = fs.createWriteStream(path.join(root, 'owui.log')); owui.stdout.pipe(out); owui.stderr.pipe(out);
        const url = `http://127.0.0.1:${P_OWUI}`;
        const end = Date.now() + 240000;
        while (Date.now() < end) { try { if ((await fetch(`${url}/health`)).status === 200) break; } catch { /* not yet */ } await sleep(1000); }
        const tok = await owuiSignIn(url);
        const H = { authorization: `Bearer ${tok}`, 'content-type': 'application/json' };
        const cfg = await (await fetch(`${url}/api/config`, { headers: H })).json();
        log(`Open WebUI ${cfg.version}; features: image_generation ${cfg.features && cfg.features.enable_image_generation}, image_edit ${cfg.features && cfg.features.enable_image_edit}`);
        const models = await (await fetch(`${url}/api/models`, { headers: H })).json();
        const mid = ((models.data || models || [])[0] || {}).id;
        // The attached picture, uploaded as the page uploads it.
        const form = new FormData(); form.append('file', new Blob([LAND], { type: 'image/png' }), 'landscape.png');
        const up = await (await fetch(`${url}/api/v1/files/?process=false`, { method: 'POST', headers: { authorization: `Bearer ${tok}` }, body: form })).json();
        const file = { type: 'image', id: up.id, url: `/api/v1/files/${up.id}/content`, name: 'landscape.png', content_type: 'image/png' };
        log(`uploaded: ${up.id} (${up.meta && up.meta.content_type}, ${up.meta && up.meta.size} bytes); model "${mid}"`);
        const history = {}; let parent = null; let chatId = null; const saved = {};
        const turn = async (n, text, files) => {
            const um = `u${n}`, am = `a${n}`;
            history[um] = { id: um, role: 'user', content: text, parentId: parent, childrenIds: [am], ...(files ? { files } : {}) };
            history[am] = { id: am, role: 'assistant', content: '', parentId: um, childrenIds: [], model: mid };
            if (parent) history[parent].childrenIds = [um];
            const chat = { title: 'Edit a picture', models: [mid], history: { currentId: am, messages: history }, messages: Object.values(history) };
            if (!chatId) chatId = (await (await fetch(`${url}/api/v1/chats/new`, { method: 'POST', headers: H, body: JSON.stringify({ chat }) })).json()).id;
            else await fetch(`${url}/api/v1/chats/${chatId}`, { method: 'POST', headers: H, body: JSON.stringify({ chat }) });
            // The messages as the page sends them: each earlier turn as saved (its files and output), then this one.
            const msgs = [];
            for (let id = 'u1'; id; ) { const m = history[id]; if (!m || id === am) break; msgs.push({ role: m.role, content: m.content, ...(m.files ? { files: m.files } : {}), ...(m.output ? { output: m.output } : {}) }); id = (m.childrenIds || [])[0]; }
            const sent = Date.now();
            const r = await fetch(`${url}/api/chat/completions`, { method: 'POST', headers: H, body: JSON.stringify({ model: mid, stream: true, chat_id: chatId, id: am, parent_id: um, session_id: 'spike-session', messages: msgs, features: { image_generation: true }, params: { function_calling: 'native' } }) });
            await r.text();
            let m = null; const until = Date.now() + 400000;
            while (Date.now() < until) { const c = await (await fetch(`${url}/api/v1/chats/${chatId}`, { headers: H })).json(); m = c && c.chat && c.chat.history && c.chat.history.messages && c.chat.history.messages[am]; if (m && m.done === true) break; await sleep(2000); }
            m = m || {};
            const calls = JSON.stringify(m.output || []).match(/"name":"[^"]+"[^}]{0,400}/g) || [];
            log(`turn ${n} after ${((Date.now() - sent) / 1000).toFixed(0)} s; files on the answer: ${JSON.stringify((m.files || []).map((f) => ({ type: f.type, url: String(f.url || '').slice(0, 60) })))}; tool calls: ${calls.map((c) => c.slice(0, 300)).join(' | ') || 'none'}; answer: ${JSON.stringify(String(m.content || '').replace(/<details[\s\S]*?<\/details>/g, '').trim().slice(0, 500))}`);
            Object.assign(history[am], { content: m.content || '', ...(m.output ? { output: m.output } : {}), ...(m.files ? { files: m.files } : {}) });
            saved[n] = m; parent = am;
        };
        await turn(1, 'Make the sky in this picture orange, like a sunset. Keep everything else.', [file]);
        const edits1 = arrived.filter((a) => /edits/.test(a.path)).length;
        await turn(2, 'Now make the grass yellow too, keeping the orange sky.');
        const edits = arrived.filter((a) => /edits/.test(a.path));
        // SPIKE_GEN=1 (the owner's 14:21: generation through the same switch): both engines on one address and key, which
        // 0.14.3 folds into ONE connection with two models; a third turn with no picture must make one from text.
        let ok3 = true;
        if (process.env.SPIKE_GEN) {
            await turn(3, 'Make a new picture: a red bicycle on a white background.');
            const gens = arrived.filter((a) => /generations/.test(a.path));
            ok3 = gens.length === 1 && /"model":\s*"comfyq-picture"/.test(gens[0].json || '') && gens[0].auth && (saved[3].files || []).length > 0;
            log(`turn 3: a picture from text reached /images/generations with comfyq-picture, and came back on the answer: ${ok3}`);
        }
        log(`arrived at the stand-in, in order: ${arrived.map((a) => `${a.method} ${a.path}`).join(', ')}`);
        const first = edits[0]; const second = edits[edits1] || null;
        const ok1 = !!(first && first.auth && first.images && first.images.some((i) => i.sameAsAttached) && saved[1] && (saved[1].files || []).length);
        const ok2 = !!(second && second.images && second.images.some((i) => i.sameAsFirstResult));
        log(`turn 1: the attached picture reached /images/edits with our key, and a picture came back on the answer: ${ok1}`);
        log(`turn 2: the first result reached /images/edits as the picture to change: ${ok2}${second ? '' : ' (no second edit)'}`);
        result = ok1 && ok3 ? (ok2 ? 'PASSED' : 'PASSED turn 1 only') : 'FAILED';
    } catch (e) { log(`error: ${e.stack || e.message}`); }
    finally {
        if (owui) { try { require('child_process').execFileSync('taskkill', ['/PID', String(owui.pid), '/T', '/F'], { stdio: 'ignore' }); } catch { /* gone */ } }
        if (img) img.close();
        await sleep(2000);
        if (process.env.SPIKE_KEEP) log(`kept ${root}`); else { try { fs.rmSync(root, { recursive: true, force: true }); } catch (e) { log(`left ${root}: ${e.message}`); } }
        log(result);
        process.exit(/^PASSED/.test(result) ? 0 : 1);
    }
})();
