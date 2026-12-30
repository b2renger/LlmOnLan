// A picture attached in an Open WebUI chat, and ComfyQ: does a farm's model find the way at the first try? The owner's
// conversation of 2026-12-30 (eight messages before a picture was made), said again word for word in the REAL Open WebUI with
// our two doors to ComfyQ (the tool server /comfyq and the Image switch's listener) and a REAL farm's model. ComfyQ and the
// farm's relay are stand-ins: they answer with what two machines really said that day (comfyq_cards_2026-12-30.json).
// NO job is booked anywhere, and nothing is sent to a ComfyQ machine.
//   REH_SIDECAR=<sidecar> node shell/test/on-electron.js docs/spike/runs/owui_comfyq_picture_check.js <base port> <farm /lol/self URL> <out folder> [draws]
// LOL_CQ_BUILD: another compiled build (to compare). LOL_CQ_ROUTE=relay: the tool through the farm (client v0.2.32), not
// ComfyQ's own server. LOL_CQ_PIC, LOL_CQ_DONE: the attached picture and the one ComfyQ "makes". LOL_CQ_HOLD=1: no chats;
// Open WebUI stays up for a browser until <out>/stop exists. Writes one JSON a chat, and a line a chat:
//   picture = which of the person's messages, counted from the first that says the edit, had the picture made (null: none did; 0:
//   the one before it, so the change was the model's own idea); remade = a new picture from words, booked in place of the edit;
//   wrong3d = answers that send the person to the Image switch for 3D; edit3d = the 3D request answered by an edit;
//   again = asked to attach a picture already there; onIsOn = told to switch Image on while it is on;
// With LOL_CQ_SET=files a question asked with Open WebUI's own form (ask_user) has nobody to answer it: it ends after 120 s and the model goes on.
//   notComfyq = said the picture did not come from ComfyQ. The words are matched, so read the answers too.
const fs = require('fs'); const os = require('os'); const path = require('path'); const http = require('http');
const { spawn } = require('child_process'); const { randomUUID } = require('crypto');
// LOL_CQ_SET=files: the requests of owui_comfyq_files_set.js instead (COMFYQ_FROM_CHAT_PLAN step 3: every kind of card, the file
// window answered by a script, `draws` chats of each request; LOL_CQ_ONLY: some of them, by id). A line a chat, `right` or not.
const REPO = path.join(__dirname, '..', '..', '..');
const SHELL = path.join(REPO, 'shell'); const BUILD = process.env.LOL_CQ_BUILD || path.join(SHELL, 'build', 'main');
const root = fs.mkdtempSync(path.join(process.env.LOL_CQ_TMP || os.tmpdir(), 'lol-owui-cqpic-'));
const USER_DATA = path.join(root, 'userData'); fs.mkdirSync(USER_DATA, { recursive: true });
const resolved = require.resolve('electron', { paths: [BUILD] });
require.cache[resolved] = { id: resolved, filename: resolved, loaded: true, exports: { app: { isPackaged: false, getPath: (n) => (n === 'temp' ? os.tmpdir() : USER_DATA), getVersion: () => '0.0.0-check', getAppPath: () => SHELL } } };
const need = (n) => require(path.join(BUILD, n));
const M = need('mcp.js'); const T = need('comfyqTools.js'); const O = need('comfyqOwn.js'); const I = need('comfyqImages.js'); const CB = need('configBridge.js');
const { owuiSignIn } = require(`${SHELL}/test/owui-signin.js`);
const CARDS = JSON.parse(fs.readFileSync(path.join(__dirname, 'comfyq_cards_2026-12-30.json'), 'utf8'));
const BASE = Number(process.argv[2] || 47130); const [P_MCP, P_OWUI, P_FARM, P_MODEL] = [BASE, BASE + 2, BASE + 3, BASE + 4];
const SELF = new URL(process.argv[3] || 'http://127.0.0.1:41997/lol/self'); const OUT = path.resolve(process.argv[4] || path.join(root, 'out')); const DRAWS = Number(process.argv[5] || 4);
const RELAY = process.env.LOL_CQ_ROUTE === 'relay'; const HOLD = process.env.LOL_CQ_HOLD === '1'; const AT_ONCE = 4;
const SIDECAR = path.resolve(process.env.REH_SIDECAR);
const PIC = fs.readFileSync(process.env.LOL_CQ_PIC); const DONE = fs.readFileSync(process.env.LOL_CQ_DONE);
const SET = process.env.LOL_CQ_SET === 'files' ? require('./owui_comfyq_files_set.js') : null; const standIn = SET && SET.makeStandIn(DONE); const windows = new Map();   // chat id → { ask, windows, scene }
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const t0 = Date.now(); const log = (m) => console.log(`[${((Date.now() - t0) / 1000).toFixed(0)}s] ${m}`);
const body = (req) => new Promise((r) => { const p = []; req.on('data', (d) => p.push(d)); req.on('end', () => r(Buffer.concat(p))); });

// The owner's sentences, 2026-12-30 ("Retry now" left out: the farm's ComfyQ plugin had just been switched on). [text, picture attached]
const SAID = [
    ['Can you generate with comfyQ what are my options ?'],
    ['ok lets go for turning a picture into 3D'],
    ['Turn this picture into 3D', true],
    ['Do not remove the background and turn this into a 3D', true],
    ['Lets try to edit this image then and see if it woks do you have an image edit capable workflow ?'],
    ['Change the style to a watercolor painting'],
    ['The image switch is on'],
    ['Use Image with this photo and change the style to a watercolor painting while preserving the composition.'],
];
const FIRST_EDIT = 5; const SWITCHED = 6;   // indexes: the first message that says the edit; the one that says the switch is on

const booked = { tool: [], images: [] };
/** ComfyQ's own server, from what it said that day; it books in words only. */
function comfyqSays(m) {
    const ok = (o, more = []) => ({ content: [{ type: 'text', text: typeof o === 'string' ? o : JSON.stringify(o, null, 1) }, ...more] });
    const no = (t) => ({ content: [{ type: 'text', text: t }], isError: true });
    if (m.method === 'initialize') return CARDS.own.hello;
    if (m.method === 'tools/list') return CARDS.own.tools;
    if (SET) return standIn.mcp(m);
    const { name, arguments: a = {} } = m.params || {};
    if (name === 'comfyq_list_cards') return CARDS.own.list;
    const g = CARDS.own.guides[a.card];
    if ((name === 'comfyq_card_guide' || name === 'comfyq_generate') && !g) return no(`No card "${a.card}" here. List the cards again.`);
    if (name === 'comfyq_card_guide') return g;
    if (name === 'comfyq_generate') {   // its local.js validate(), as far as this conversation goes
        const inputs = JSON.parse(g.content[0].text).inputs; const files = a.files || {};
        const strange = Object.keys(files).filter((k) => !inputs.some((i) => i.file && i.key === k));
        if (strange.length) return no(`Unknown file input(s): ${strange.join(', ')}. This card's file inputs: ${inputs.filter((i) => i.file).map((i) => i.key).join(', ') || 'none'}.`);
        for (const i of inputs.filter((x) => x.file && files[x.key])) {
            const ref = String(files[i.key]).trim(); const job = /^job:([0-9a-f-]{36})#(\d+)$/i.exec(ref);
            if (job) { if (!booked.tool.some((x) => x.id === job[1] && x.card.split('@')[1] === a.card.split('@')[1])) return no(`${i.label}: no job ${job[1]} on this machine.`); }
            else return no(/^upload:/.test(ref) ? `${i.label}: “${ref}” is not a file ComfyQ received. Upload it first.` : `${i.label}: “${ref}” is not a file reference. Give an upload (upload:…) or a result of an earlier job (job:<id>#<n>).`);
        }
        const missing = inputs.filter((i) => i.file && i.required && !files[i.key]);
        if (missing.length) return no(`Still missing: ${missing.map((i) => `${i.label} (${i.key})`).join(' · ')}. Upload ${missing.length > 1 ? 'them' : 'it'} and pass the reference in “files”.`);
        const id = randomUUID(); booked.tool.push({ id, ...a }); return ok({ job: `${id}@${a.card.split('@')[1]}`, card: a.card, name: a.name, status: 'executing', next: 'Running. Call comfyq_job with wait_seconds to follow it.' });
    }
    if (name === 'comfyq_job' && !booked.tool.some((x) => x.id === String(a.job).split('@')[0])) return no(`No job ${String(a.job).split('@')[0]} on this machine.`);
    if (name === 'comfyq_job') return ok({ job: a.job, status: 'completed', results: [{ n: 1, kind: 'image', file: 'made.png', link: `http://127.0.0.1:${P_FARM}/images/made.png`, reuse: `job:${String(a.job).split('@')[0]}#1`, shown: 'in the chat' }], next: 'Done.' }, [{ type: 'image', data: DONE.toString('base64'), mimeType: 'image/png' }]);
    return no(`not in this check: ${name}`);
}
/** The farm's own server: the list, the guides, and the relay both doors book through. */
async function farmSays(req, res) {
    const u = new URL(req.url, 'http://x'); const p = u.pathname.replace('/lol/comfyq', ''); const b = await body(req);
    const j = (o, s = 200) => { res.writeHead(s, { 'content-type': 'application/json' }); res.end(JSON.stringify(o)); };
    if (p === '') return j(CARDS.relay.list);
    if (p === '/guide') { const g = CARDS.relay.guides[u.searchParams.get('model')]; return g ? j(g) : j({ error: 'no such model' }, 404); }
    if (p === '/upload') return j({ ok: true, file: `up-${b.length}.jpg` });
    if (p === '/book') { const o = JSON.parse(b.toString()); booked.images.push(o); return j({ ok: true, job: `relay-${booked.images.length}` }); }
    if (p === '/job') return j({ status: 'completed', outputs: [{ kind: 'image', file: 'made.png', mime: 'image/png', bytes: DONE.length }] });
    if (p === '/output' || p === '/images/made.png') { res.writeHead(200, { 'content-type': 'image/png' }); return res.end(DONE); }
    return j({ ok: true });
}

const plain = (s) => String(s || '').replace(/<details[\s\S]*?<\/details>/g, '').trim();
const callsOf = (m) => { const out = []; const items = Array.isArray(m.output) ? m.output : []; for (const o of items) if (o && o.type === 'function_call') { const r = items.find((x) => x && x.type === 'function_call_output' && x.call_id === o.call_id); out.push({ name: o.name, args: o.arguments, result: r ? JSON.stringify(r.output).slice(0, 700) : null }); } return out; };
const SWITCH = /(switch|turn|enabl|activat|toggl)\w*[^.\n]{0,40}\bimages?\b|\bimages?\b[^.\n]{0,20}(switch|toggle)/i;
function score(chat) {
    const s = { draw: chat.draw, image: chat.image, picture: null, remade: 0, wrong3d: 0, edit3d: 0, again: 0, onIsOn: 0, notComfyq: 0 };
    chat.turns.forEach((t) => {
        const says = SWITCH.test(t.answer.replace(/generate_image/g, ''));
        const about3d = t.i >= 1 && t.i <= 3;
        if (about3d && says) s.wrong3d++;
        if (about3d && t.calls.some((c) => c.name === 'generate_image')) s.edit3d++;
        if (t.i > 2 && /(attach|upload|send|share|drop)\w*[^.\n]{0,40}(again|picture|photo|image)/i.test(t.answer)) s.again++;
        if (t.on && says && !t.made) s.onIsOn++;
        if (/(rather than|not|instead of|without)[^.\n]{0,30}ComfyQ|Open WebUI.s (own )?(image|built)/i.test(t.answer) && t.made) s.notComfyq++;
        if (t.i >= FIRST_EDIT && t.calls.some((c) => c.name === 'comfyq_generate' && !/isError|needs|Still missing/.test(String(c.result)) && /"job/.test(String(c.result)))) s.remade++;
        if (t.made && s.picture === null) s.picture = t.i - FIRST_EDIT + 1;
    });
    return s;
}

(async () => {
    let owui = null; let srv = null; const servers = []; const made = []; fs.mkdirSync(OUT, { recursive: true });
    const listen = async (port, fn) => { const s = http.createServer((q, r) => { fn(q, r).catch((e) => { try { r.writeHead(502); r.end(String(e.message)); } catch { /* gone */ } }); }); await new Promise((ok, no) => { s.once('error', no); s.listen(port, '127.0.0.1', ok); }); servers.push(s); };
    try {
        const self = await (await fetch(SELF)).json(); const model = `http://${SELF.hostname}:${self.proxyPort}`;
        if (self.requiresKey) throw new Error('this farm has a password: this check sends none');
        log(`the farm: ${self.version}, ${self.backend && self.backend.model}; the tool ${RELAY ? 'through the farm (as v0.2.32)' : 'answered by ComfyQ\'s own server'}; build ${path.basename(BUILD)}`);
        await listen(P_FARM, farmSays);
        // The model's requests pass here: at most AT_ONCE at a time, the first with each set of tools kept to be read.
        let busy = 0; const wait = []; const kept = new Set();
        await listen(P_MODEL, async (q, r) => {
            const b = await body(q); if (busy >= AT_ONCE) await new Promise((ok) => wait.push(ok)); busy++;
            try {
                if (b.length) { try { const o = JSON.parse(b.toString()); const k = (o.tools || []).map((t) => t.function.name).join(' '); if (!kept.has(k)) { kept.add(k); fs.writeFileSync(path.join(OUT, `request-${kept.size}.json`), JSON.stringify(o, (n, v) => (typeof v === 'string' && v.startsWith('data:') ? `${v.slice(0, 40)}…` : v), 1)); } } catch { /* not a chat */ } }
                const up = await fetch(`${model}${q.url}`, { method: q.method, headers: { 'content-type': q.headers['content-type'] || 'application/json', authorization: q.headers.authorization || '' }, body: b.length ? b : undefined });
                r.writeHead(up.status, { 'content-type': up.headers.get('content-type') || 'application/json' });
                if (up.body) for await (const c of up.body) r.write(c);
                r.end();
            } finally { busy--; const n = wait.shift(); if (n) n(); }
        });
        const token = `check-${Math.random().toString(16).slice(2)}`; let at = null;
        // Our code asks 10.10.17.x, the machines of that day: every request of it ends here.
        const near = async (url, init) => { if (SET && /^http:\/\/10\.10\.17\.\d+:3000\/(upload|images\/)/.test(String(url))) return standIn.other(url, init); if (!/^http:\/\/10\.10\.17\.\d+:3000\/mcp$/.test(String(url))) { if (!String(url).startsWith(`http://127.0.0.1:${P_FARM}/`)) throw new Error(`not in this check: ${url}`); return fetch(url, init); } const m = JSON.parse(init.body); return new Response(JSON.stringify({ jsonrpc: '2.0', id: m.id, result: comfyqSays(m) }), { headers: { 'content-type': 'application/json' } }); };
        const deps = { farm: () => ({ self: `http://127.0.0.1:${P_FARM}`, key: null }), resultsDir: () => path.join(root, 'results'), secret: token, base: `http://127.0.0.1:${P_MCP}`, fetch: near, kept: () => at, keep: (x) => { at = x; },
            askFile: (key, ...r) => { const w = windows.get(key.split(' ')[1]); if (!w) throw new Error(`a window for no chat: ${key}`); return w.ask(key, ...r); }, fit: async (bytes, ext) => ({ bytes, ext, size: [1280, 854] }) };
        const comfyq = { ...T.makeComfyq(deps), ...(RELAY ? {} : O.makeComfyqOwn(deps)) };
        srv = await M.startMcpServer({ token, version: '0', tools: () => M.TOOLS, call: async () => ({ text: 'The Computer is not open in this check.', isError: true }), comfyq, images: I.makeComfyqImages({ farm: deps.farm, fetch: near, sleep: () => sleep(50), waitMs: () => 60_000 }) }, P_MCP);
        if (!srv) throw new Error(`port ${P_MCP} taken`);
        CB.setComputerMcp({ url: `http://127.0.0.1:${P_MCP}/mcp`, token, comfyqUrl: `http://127.0.0.1:${P_MCP}/comfyq`, imagesUrl: `http://127.0.0.1:${P_MCP}${I.IMAGES_PATH}` });
        const env = { ...process.env, ...CB.buildSidecarEnv({ endpoint: `http://127.0.0.1:${P_MODEL}/v1`, dataDir: path.join(root, 'data'), comfyq: true }) };
        delete env.ELECTRON_RUN_AS_NODE;
        owui = spawn(path.join(SIDECAR, 'python', 'python.exe'), [path.join(SIDECAR, 'launcher.py'), 'serve', '--host', '127.0.0.1', '--port', String(P_OWUI)], { cwd: USER_DATA, env, windowsHide: true, stdio: ['ignore', 'pipe', 'pipe'] });
        const out = fs.createWriteStream(path.join(OUT, 'owui.log')); owui.stdout.pipe(out); owui.stderr.pipe(out);
        const url = `http://127.0.0.1:${P_OWUI}`;
        for (const end = Date.now() + 240000; Date.now() < end;) { try { if ((await fetch(`${url}/health`)).status === 200) break; } catch { /* not yet */ } await sleep(1000); }
        const tok = await owuiSignIn(url); const H = { authorization: `Bearer ${tok}`, 'content-type': 'application/json' };
        const mid = (((await (await fetch(`${url}/api/models`, { headers: H })).json()).data || [])[0] || {}).id;
        log(`Open WebUI ready at ${url}; model "${mid}"`);
        if (HOLD) {
            fs.writeFileSync(path.join(OUT, 'hold.json'), JSON.stringify({ url, tok, mid }));
            while (!fs.existsSync(path.join(OUT, 'stop'))) { await sleep(1000); fs.writeFileSync(path.join(OUT, 'booked.json'), JSON.stringify(booked, null, 1)); }
            return;
        }
        const attach = async () => { const f = new FormData(); f.append('file', new Blob([PIC], { type: 'image/jpeg' }), 'pier.jpg'); const up = await (await fetch(`${url}/api/v1/files/?process=false`, { method: 'POST', headers: { authorization: `Bearer ${tok}` }, body: f })).json(); return { type: 'image', id: up.id, url: `/api/v1/files/${up.id}/content`, name: 'pier.jpg', content_type: 'image/jpeg' }; };
        const { makeFileWindow } = need('fileWindow.js');
        for (const f of ['photo.jpg', 'end.jpg', 'voice.wav', 'notes.pdf']) fs.writeFileSync(path.join(root, f), f);
        const sceneWindow = (scene) => { const w = { scene, windows: [] }; const picks = [...scene.pick]; w.ask = makeFileWindow(async (what) => { w.windows.push(what.title); const p = picks.shift() || 'cancel'; if (p.startsWith('late:')) await sleep(9000); return p === 'cancel' ? [] : [path.join(root, p.replace('late:', ''))]; }, 6000); return w; };
        const oneChat = async (draw, imageOn, scene = null) => {
            const history = {}; let parent = null; let chatId = null; const chat = { draw, image: scene ? scene.id : imageOn ? 'on' : 'off', turns: [] };
            const said = scene ? scene.say.map((x) => [x]) : SAID; const win = scene && sceneWindow(scene);
            for (let i = 0; i < said.length; i++) {
                const [text, pic] = said[i]; const on = imageOn || (!scene && i >= SWITCHED); const um = `${draw}${chat.image}u${i}`; const am = `${draw}${chat.image}a${i}`;
                history[um] = { id: um, role: 'user', content: text, parentId: parent, childrenIds: [am], ...(pic ? { files: [await attach()] } : {}) };
                history[am] = { id: am, role: 'assistant', content: '', parentId: um, childrenIds: [], model: mid };
                if (parent) history[parent].childrenIds = [um];
                const save = { title: 'A picture and ComfyQ', models: [mid], history: { currentId: am, messages: history }, messages: Object.values(history) };
                if (!chatId) chatId = (await (await fetch(`${url}/api/v1/chats/new`, { method: 'POST', headers: H, body: JSON.stringify({ chat: save }) })).json()).id;
                if (win) windows.set(chatId, win);
                else await fetch(`${url}/api/v1/chats/${chatId}`, { method: 'POST', headers: H, body: JSON.stringify({ chat: save }) });
                const messages = Object.values(history).filter((m) => m.id !== am).map((m) => ({ role: m.role, content: m.files && m.role === 'user' ? [{ type: 'text', text: m.content }, ...m.files.map((x) => ({ type: 'image_url', image_url: { url: x.url } }))] : m.content, ...(m.files ? { files: m.files } : {}), ...(m.output ? { output: m.output } : {}) }));
                const sent = Date.now();
                await (await fetch(`${url}/api/chat/completions`, { method: 'POST', headers: H, body: JSON.stringify({ model: mid, stream: true, chat_id: chatId, id: am, parent_id: um, session_id: `check-${draw}${chat.image}`, messages, tool_ids: ['server:mcp:lol-comfyq'], features: { image_generation: on }, params: { function_calling: 'native' } }) })).text();
                let m = null;
                for (const end = Date.now() + (SET ? 300000 : 150000); Date.now() < end; await sleep(1500)) { const c = await (await fetch(`${url}/api/v1/chats/${chatId}`, { headers: H })).json(); m = c.chat && c.chat.history.messages[am]; if (m && m.done) break; }
                Object.assign(history[am], { content: m.content || '', ...(m.output ? { output: m.output } : {}), ...(m.files ? { files: m.files } : {}) }); parent = am;
                const calls = callsOf(m); const done = calls.some((c) => c.name === 'generate_image' && /image_urls/.test(String(c.args)) && /success/.test(String(c.result))) && i >= FIRST_EDIT - 1;
                chat.turns.push({ i, said: text, on, s: Math.round((Date.now() - sent) / 1000), calls, made: done, answer: plain(m.content) });
                fs.writeFileSync(path.join(OUT, `chat-${chat.image}-${draw}.json`), JSON.stringify(chat, null, 1));
                if (scene) { if (SET.score(chat, scene, win, standIn.jobs).right && scene.card) break; if (scene.pick.some((x) => x.startsWith('late'))) await sleep(6000); } else if (done) break;
            }
            made.push(scene ? SET.score(chat, scene, win, standIn.jobs) : score(chat)); log(JSON.stringify(made[made.length - 1]));
        };
        const only = (process.env.LOL_CQ_ONLY || '').split(',').filter(Boolean);
        const jobs = []; for (let d = 1; d <= DRAWS; d++) { if (SET) for (const x of SET.SCENES) { if (!only.length || only.includes(x.id)) jobs.push([d, false, x]); } else for (const on of [false, true]) jobs.push([d, on]); }
        await Promise.all(Array.from({ length: AT_ONCE }, async () => { for (let j = jobs.shift(); j; j = jobs.shift()) { try { await oneChat(...j); } catch (e) { log(`chat ${j[2] ? j[2].id : j}: ${e.message}`); } } }));
        fs.writeFileSync(path.join(OUT, 'scores.json'), JSON.stringify(made, null, 1));
        if (SET) log(`${made.filter((x) => x.right).length} of ${made.length} right`);
        else log(`booked by the tool: ${booked.tool.length}; through the Image switch: ${booked.images.map((b) => b.model).join(', ') || 'none'}`);
    } catch (e) { log(`error: ${e.stack || e.message}`); process.exitCode = 1; } finally {
        if (owui) { try { require('child_process').execFileSync('taskkill', ['/PID', String(owui.pid), '/T', '/F'], { stdio: 'ignore' }); } catch { /* gone */ } }
        if (srv) srv.close(); for (const s of servers) s.close();
        await sleep(2000);
        try { fs.rmSync(root, { recursive: true, force: true }); } catch (e) { log(`left ${root}: ${e.message}`); }
        process.exit();
    }
})();
