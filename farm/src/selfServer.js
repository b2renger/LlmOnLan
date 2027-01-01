// Unicast discovery fallback + the farm ADMIN control API, on one built-in http
// server (no framework). Routes:
//   GET  /lol/self               → the discovery snapshot JSON (open; CORS *), with
//                                  capacity.mine = whether the caller's IP holds a seat
//   POST /lol/client-ping        → desktop-client presence heartbeat (open)
//   GET  /lol/admin              → the static admin page (open — it's just HTML/JS)
//   GET  /lol/capacity[/<file>]  → the capacity explorer: its page, scripts and data (open, read-only)
//   GET  /lol/admin/state        → richer admin view (token)   → control.getAdminState()
//   POST /lol/admin/apply        → name/slots/password/context in ONE restart, + the
//                                  seat hold (seatIdleSec), live with no restart (token)
//   POST /lol/admin/model/start  → serve + warm a model (token) → control.startModel(id)
//   POST /lol/admin/model/stop   → unserve + evict a model (token) → control.stopModel(id)
//   POST /lol/admin/model/default → make a served model the fleet default (token)
//   POST /lol/admin/model/alias  → per-model advertised name (token)
//   POST /lol/admin/context      → the context window, {tokens} (token)
//   POST /lol/admin/backend      → switch inference engine (token)
//   POST /lol/admin/basalt-setup → set Basalt up on a Blackwell farm: a download job (token)
//   POST /lol/admin/basalt-model → a model of Basalt's library: {id, action: download (a download job) | serve (a job)} (token)
//   POST /lol/admin/basalt-update → Basalt's release the farm pins, beside the old one: a download job (token)
//   POST /lol/admin/basalt-settings → each person's window, people at once, pictures: one restart of Basalt (token)
//   POST /lol/admin/strata-setup → {id} set Strata up with a model, for a few people: a download job (token)
//   POST /lol/admin/strata-model → {id, action: download | serve | remove}: a download or a job (token)
//   POST /lol/admin/strata → {action: start | settings (contextLength, parallel, vision, leaveGb) | remove}: a job (token)
//   POST /lol/admin/name         → the model name users see (token)
//   POST /lol/admin/security     → set/clear the shared farm password (token)
//   POST /lol/admin/slots        → how many people served at once (token)
//   POST /lol/admin/llamacpp/model          → load another .gguf (token)
//   POST /lol/admin/llamacpp/library/add    → add a .gguf to the library (token)
//   POST /lol/admin/llamacpp/library/remove → drop one from the library (token)
//   POST /lol/admin/ollama/pull   → download an Ollama model (token)
//   POST /lol/admin/ollama/remove → delete an Ollama model (token)
//   POST /lol/admin/vllm/check|start|stop → the vLLM the farm runs (token)
//   POST /lol/admin/vllm/install  → install or update vLLM, in the download slot (token)
//   POST /lol/admin/vllm/download → download a model of its list, {id} (token)
//   POST /lol/admin/vllm/library/add    → add a model to its list, {repo} or {folder}, {label?} (token)
//   POST /lol/admin/vllm/library/remove → drop one, {id, deleteFiles?} (token)
//   GET  /lol/admin/vllm/log?lines=200  → vLLM's own log, its last lines (token)
//   POST /lol/admin/vllm/take-over[/undo] → let the farm run the vLLM it routes to as an external server, or undo it (token)
//   POST /lol/admin/job/cancel    → stop the job or the download, {slot} (token)
//   POST /lol/admin/storage/check → where the farm keeps its models, measured now (token)
//   POST /lol/admin/storage/move  → Move here: {dir, dryRun?} — copy, check, switch, then delete the old copies (token)
//   POST /lol/admin/storage/finish|forget → a move left unfinished: delete the old copies, or forget it (token)
//   POST /lol/admin/storage/scan  → what a folder already holds, {dir} (token)
//   POST /lol/admin/storage/use   → use some of it where it is, {gguf: [{path}], vllm: [{path}], ollama: path} (token)
//   POST /lol/admin/storage/move-in → move .gguf models found elsewhere into the farm's folder, {gguf: [{path}]} (token)
//   POST /lol/admin/vllm/wsl-move → Windows: move WSL's Linux disk, {folder, dryRun?} (token)
//   POST /lol/admin/preset        → a preset (presets.js): {id, dryRun?} — what it would change, or Apply it as one job (token)
//   POST /lol/admin/start         → Get started (starts.js): {id, dryRun?} — what it takes, or Apply (a download, then the switch); {id, now: true} — Switch now (token)
//   (vLLM's model, context, memory and people at once go through /lol/admin/apply, with dryRun.)
//   POST /lol/admin/plugin/<id>/enable|disable → turn a farm plugin on or off, kept for the next start (token)
//   POST /lol/admin/plugin/recommend → recommend a client plugin, {id,on} (token)
//
// `GET /lol/self` is the unicast discovery path (mirrors ComfyQ's /federation/self):
// on managed Wi-Fi, client isolation drops broadcast+multicast so the UDP beacon
// never arrives even though unicast HTTP works — the shell's subnet sweep probes it.
// The admin routes MUTATE the live farm, so every one except the open page requires
// `Authorization: Bearer <adminToken>` (the token `lol up` prints). The whole server
// binds `config.proxy.host` (0.0.0.0 by default — 127.0.0.1 on a private farm), so on
// the LAN the token is what gates control.

const http = require('http');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const ADMIN_PAGE = path.join(__dirname, 'admin', 'index.html');
let _pageCache = null;
function adminPage() {
    if (_pageCache == null) {
        try { _pageCache = fs.readFileSync(ADMIN_PAGE, 'utf8'); }
        catch { _pageCache = '<!doctype html><meta charset="utf-8"><title>lol admin</title><p>Admin page missing.</p>'; }
    }
    return _pageCache;
}

// The capacity explorer (src/capacity/): which hardware and model serve how many people. Open like /lol/self,
// since it holds no secret and changes nothing; the page reads /lol/self for this box's GPU and makes no request
// off the farm. A fixed list, read once and served from memory.
const CAPACITY = {
    '/lol/capacity': ['index.html', 'text/html; charset=utf-8'],
    '/lol/capacity/estimator.js': ['estimator.js', 'text/javascript; charset=utf-8'],
    '/lol/capacity/scenarios.js': ['scenarios.js', 'text/javascript; charset=utf-8'],
    '/lol/capacity/catalog.json': ['catalog.json', 'application/json'],
    '/lol/capacity/measured.json': ['measured.json', 'application/json'],
    '/lol/capacity/basalt.json': ['basalt.json', 'application/json'],
};
const _capacityCache = {};
function capacityFile(file) {
    if (!(file in _capacityCache)) {
        try { _capacityCache[file] = fs.readFileSync(path.join(__dirname, 'capacity', file)); }
        catch { _capacityCache[file] = null; }
    }
    return _capacityCache[file];
}

// Constant-time bearer check against the admin token.
function authOk(req, adminToken) {
    if (!adminToken) return false;
    const h = req.headers['authorization'] || '';
    const m = /^Bearer\s+(.+)$/i.exec(h);
    if (!m) return false;
    const a = Buffer.from(m[1]);
    const b = Buffer.from(adminToken);
    return a.length === b.length && crypto.timingSafeEqual(a, b);
}

function readJson(req, limit = 1 << 20) {
    return new Promise((resolve) => {
        let buf = '';
        req.on('data', (c) => { buf += c; if (buf.length > limit) { buf = ''; req.destroy(); resolve(null); } });
        req.on('end', () => { try { resolve(buf ? JSON.parse(buf) : {}); } catch { resolve(null); } });
        req.on('error', () => resolve(null));
    });
}

// A request's body as bytes, or null past `limit`: the rest is read and dropped, so the client gets its answer (a body
// past twice the limit is cut).
function readBytes(req, limit) {
    return new Promise((resolve) => {
        const parts = []; let size = 0; let done = false;
        const finish = (v) => { if (!done) { done = true; resolve(v); } };
        req.on('data', (c) => {
            size += c.length;
            if (size > 2 * limit) { req.destroy(); finish(null); } else if (size <= limit) parts.push(c);
        });
        req.on('end', () => finish(size > limit ? null : Buffer.concat(parts)));
        req.on('error', () => finish(null));
    });
}
// The farm password, as the seat gate checks it (seats.js keyOk): Bearer or x-api-key, hashed, constant time. None set: open.
function passOk(req, password) {
    if (!password) return true;
    const m = /^Bearer\s+(.+)$/i.exec(req.headers.authorization || '');
    const given = m ? m[1].trim() : String(req.headers['x-api-key'] || '');
    const h = (s) => crypto.createHash('sha256').update(String(s)).digest();
    return crypto.timingSafeEqual(h(given), h(password));
}
// One result file of ComfyQ's, streamed to the client that booked it (300 MB at most; nothing kept).
function relayResult(t, res, cors, answer) {
    return new Promise((resolve) => {
        const up = http.get({ host: t.host, port: t.port, path: t.path, timeout: 60000 }, (r) => {
            if (r.statusCode !== 200) { r.resume(); answer(502, { error: 'ComfyQ did not give the result.' }); return resolve(); }
            // The type is the result's kind, never what the machine says (this is the admin panel's origin: no HTML from
            // another machine is ever served here), never sniffed, and as an attachment.
            const ct = String(r.headers['content-type'] || '').split(';')[0].trim().toLowerCase();
            const kind = t.kind === 'image' || t.kind === 'video' || t.kind === 'audio' ? t.kind : null;
            const type = kind && /^[a-z]+\/[\w.+-]+$/.test(ct) && ct.startsWith(`${kind}/`) ? ct : 'application/octet-stream';
            res.writeHead(200, { ...cors, 'content-type': type, 'x-content-type-options': 'nosniff', 'content-disposition': 'attachment', 'cache-control': 'no-store' });
            let size = 0;
            r.on('data', (c) => { size += c.length; if (size > 300 * 1024 * 1024) { up.destroy(); res.destroy(); } else res.write(c); });
            r.on('end', () => { res.end(); resolve(); });
            r.on('error', () => { res.destroy(); resolve(); });
        });
        up.on('timeout', () => up.destroy());
        up.on('error', () => { try { if (!res.headersSent) answer(502, { error: 'ComfyQ did not give the result.' }); else res.destroy(); } catch { /* gone */ } resolve(); });
    });
}

function sendJson(res, status, obj) {
    res.writeHead(status, { 'content-type': 'application/json', 'cache-control': 'no-store' });
    res.end(JSON.stringify(obj));
}

// A wrong token or password costs time, so a student on the LAN cannot guess one quickly. ponytail: a fixed delay per
// request, not a per-address lockout; guesses sent in parallel each wait their own 400 ms. A lockout is the upgrade if a
// weak operator-set token ever matters (the default is 24 random bytes).
const GUESS_DELAY_MS = 400;
async function refuse(res) {
    await new Promise((r) => setTimeout(r, GUESS_DELAY_MS));
    return sendJson(res, 401, { error: 'unauthorized' });
}

function startSelfServer({ httpPort, getSnapshot, host = '0.0.0.0', control = null, adminToken = null, onClientPing = null, getPluginKeys = null, comfyq = null }) {
    let uploading = 0;   // ComfyQ pictures being read or sent now: two at a time (each up to 30 MB in memory)
    const handle = async (req, res) => {
        const pathOnly = (req.url || '').split('?')[0].replace(/\/+$/, '') || '/';
        const method = req.method || 'GET';

        // Discovery snapshot (open, cross-origin fetchable).
        if (method === 'GET' && (pathOnly === '/lol/self')) {
            let body;
            // The caller's address: the snapshot says whether THIS caller holds a seat.
            try { body = JSON.stringify(getSnapshot((req.socket && req.socket.remoteAddress) || '')); }
            catch { res.writeHead(500); return res.end('{"error":"snapshot"}'); }
            res.writeHead(200, { 'content-type': 'application/json', 'access-control-allow-origin': '*', 'cache-control': 'no-store' });
            return res.end(body);
        }

        // ComfyQ's models on this network, and one model's guide (COMFYQ_PLAN step 2, for LOL Vibe's Generate): open and
        // read-only like /lol/self (ComfyQ serves the same lists openly), cross-origin fetchable. Only machines the farm
        // listed are asked (comfyq.js guideFrom). Every failure answers here: nothing is thrown out of this handler.
        if (method === 'GET' && (pathOnly === '/lol/comfyq' || pathOnly === '/lol/comfyq/guide')) {
            const answer = (status, obj) => { res.writeHead(status, { 'content-type': 'application/json', 'access-control-allow-origin': '*', 'cache-control': 'no-store' }); res.end(JSON.stringify(obj)); };
            try {
                const machines = comfyq ? comfyq.list() : null;
                if (!machines) return answer(404, { error: 'ComfyQ is off on this farm.' });
                if (pathOnly === '/lol/comfyq') return answer(200, { machines });
                const q = new URLSearchParams((req.url || '').split('?')[1] || '');
                const r = await comfyq.guide(q.get('machine') || '', q.get('model') || '');
                return answer(r && !r.error ? 200 : 404, r || { error: 'no answer' });
            } catch { try { return answer(500, { error: 'internal error' }); } catch { return undefined; } }
        }

        // COMFYQ_PLAN step 3 (generating, from LOL Vibe): a picture up, a booking, a job's state, a cancel, a result. Behind
        // the farm password when one is set; a job's state, its cancel and its results for the address that booked it
        // only (up.js). Cross-origin for LOL Vibe, its preflight answered. Every failure answers here; nothing of a prompt
        // or a picture is logged.
        if (pathOnly.startsWith('/lol/comfyq/') && ['upload', 'book', 'job', 'cancel', 'output'].includes(pathOnly.slice(12))) {
            const cors = { 'access-control-allow-origin': '*', 'access-control-allow-headers': 'authorization, content-type', 'access-control-allow-methods': 'GET, POST' };
            const answer = (status, obj) => { res.writeHead(status, { ...cors, 'content-type': 'application/json', 'cache-control': 'no-store' }); res.end(JSON.stringify(obj)); };
            try {
                if (method === 'OPTIONS') { res.writeHead(204, { ...cors, 'access-control-max-age': '600' }); return res.end(); }
                if (!comfyq || !comfyq.list()) return answer(404, { error: 'ComfyQ is off on this farm.' });
                if (!passOk(req, comfyq.password && comfyq.password())) return answer(401, { error: 'This farm needs its password.' });
                const ip = String((req.socket && req.socket.remoteAddress) || '').replace(/^::ffff:/, '');
                const q = new URLSearchParams((req.url || '').split('?')[1] || '');
                const what = pathOnly.slice(12);
                if (what === 'upload' && method === 'POST') {
                    if (uploading >= 2) return answer(429, { ok: false, error: 'Two pictures are being sent to ComfyQ already: try again in a moment.' });
                    uploading++;
                    let r;
                    try {
                        const bytes = await readBytes(req, 30 * 1024 * 1024);
                        if (!bytes) return answer(413, { ok: false, error: 'A picture of 30 MB at most.' });
                        const mime = String(req.headers['content-type'] || '').split(';')[0].trim().toLowerCase();
                        r = await comfyq.upload(q.get('machine') || '', mime, bytes);
                    } finally { uploading--; }
                    return answer(r && r.ok ? 200 : 400, r || { ok: false, error: 'no answer' });
                }
                if (what === 'book' && method === 'POST') {
                    const b = await readJson(req, 65536);
                    if (!b || typeof b !== 'object' || Array.isArray(b)) return answer(400, { ok: false, error: 'bad json' });
                    const r = await comfyq.book(ip, {
                        machine: typeof b.machine === 'string' ? b.machine : '', model: typeof b.model === 'string' ? b.model : '',
                        prompt: typeof b.prompt === 'string' ? b.prompt : '', params: b.params && typeof b.params === 'object' && !Array.isArray(b.params) ? b.params : {},
                    });
                    return answer(r && r.ok ? 200 : 400, r || { ok: false, error: 'no answer' });
                }
                if (what === 'job' && method === 'GET') {
                    const r = await comfyq.job(ip, q.get('machine') || '', q.get('job') || '');
                    return answer(r && !r.error ? 200 : 404, r || { error: 'no answer' });
                }
                if (what === 'cancel' && method === 'POST') {
                    const b = await readJson(req, 4096);
                    const r = await comfyq.cancel(ip, b && typeof b.machine === 'string' ? b.machine : '', b && typeof b.job === 'string' ? b.job : '');
                    return answer(r && r.ok ? 200 : 400, r || { ok: false, error: 'no answer' });
                }
                if (what === 'output' && method === 'GET') {
                    const t = comfyq.output(ip, q.get('machine') || '', q.get('job') || '', q.get('file') || '');
                    if (!t) return answer(404, { error: 'No such result of yours.' });
                    return await relayResult(t, res, cors, answer);
                }
                return answer(405, { error: 'not this method' });
            } catch { try { if (!res.headersSent) return answer(500, { error: 'internal error' }); res.destroy(); } catch { /* the socket is gone */ } return undefined; }
        }

        // Desktop-client presence heartbeat (open, like /lol/self — trusted LAN; the
        // handler caps/sanitizes every field and bounds the map). The shell POSTs
        // { id, name, platform, version, idleSec } every ~10 s; feeds the admin
        // panel's Clients card + the snapshot's usage.clients count.
        if (method === 'POST' && pathOnly === '/lol/client-ping') {
            if (!onClientPing) return sendJson(res, 404, { error: 'not supported' });
            // JSON only (review 2026-11-19 L4): a page elsewhere can post text/plain without a preflight, and fake ids
            // made a farm look full to the laptops choosing one (load = clients / slots). The client sends JSON.
            if (!/^application\/json\b/i.test(String(req.headers['content-type'] || ''))) return sendJson(res, 415, { error: 'JSON only' });
            const body = await readJson(req, 4096);
            if (!body) return sendJson(res, 400, { error: 'bad json' });
            return sendJson(res, 200, onClientPing(body, (req.socket && req.socket.remoteAddress) || ''));
        }

        // The Python plugins' keys, for a client that knows the farm password (owner, 2026-09-27: plugin
        // keys are tied to the farm password). On a farm WITH a password the snapshot no longer carries
        // them in clear; on an open farm they stay in /lol/self and this answers 404.
        if (method === 'GET' && pathOnly === '/lol/plugin-keys') {
            if (!getPluginKeys) return sendJson(res, 404, { error: 'not supported' });
            const { password, keys } = getPluginKeys();
            if (!password) return sendJson(res, 404, { error: 'this farm has no password: the keys are in /lol/self' });
            if (!authOk(req, password)) return refuse(res);
            return sendJson(res, 200, keys);
        }

        // The capacity explorer (open, read-only, like the admin page's HTML).
        if (method === 'GET' && CAPACITY[pathOnly]) {
            const [file, type] = CAPACITY[pathOnly];
            const body = capacityFile(file);
            if (!body) { res.writeHead(404, { 'content-type': 'text/plain' }); return res.end('capacity explorer missing'); }
            res.writeHead(200, { 'content-type': type, 'cache-control': 'no-store' });
            return res.end(body);
        }

        // Admin page (open — it prompts for the token client-side).
        if (method === 'GET' && pathOnly === '/lol/admin') {
            if (!control) { res.writeHead(404); return res.end('admin disabled'); }
            res.writeHead(200, { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store' });
            return res.end(adminPage());
        }

        // Everything below is admin control — token required.
        if (pathOnly.startsWith('/lol/admin/')) {
            if (!control) return sendJson(res, 404, { error: 'admin disabled' });
            if (!authOk(req, adminToken)) return refuse(res);
            try {
                if (method === 'GET' && pathOnly === '/lol/admin/state') {
                    return sendJson(res, 200, await control.getAdminState());
                }
                if (method === 'GET' && pathOnly === '/lol/admin/vllm/log') {
                    const lines = new URL(req.url || '', 'http://x').searchParams.get('lines');
                    return sendJson(res, 200, await control.vllmLog(lines));
                }
                if (method === 'POST' && pathOnly === '/lol/admin/model/start') {
                    const body = await readJson(req);
                    if (!body) return sendJson(res, 400, { error: 'bad json' });
                    return sendJson(res, 200, await control.startModel(body.id));
                }
                if (method === 'POST' && pathOnly === '/lol/admin/model/stop') {
                    const body = await readJson(req);
                    if (!body) return sendJson(res, 400, { error: 'bad json' });
                    return sendJson(res, 200, await control.stopModel(body.id));
                }
                // Make a served model the fleet default (drives clients' DEFAULT_MODELS).
                if (method === 'POST' && pathOnly === '/lol/admin/model/default') {
                    const body = await readJson(req);
                    if (!body) return sendJson(res, 400, { error: 'bad json' });
                    return sendJson(res, 200, await control.setDefaultModel(body.id));
                }
                // Change the model context window (num_ctx) live: POST {tokens}.
                if (method === 'POST' && pathOnly === '/lol/admin/context') {
                    const body = await readJson(req);
                    if (!body) return sendJson(res, 400, { error: 'bad json' });
                    return sendJson(res, 200, await control.setContextLength(body.tokens));
                }
                // --- backend + model management -------------------------------
                // These change what the farm SERVES, not just what it serves right
                // now: each persists into lol.config.json. The ones that reload a
                // model return immediately with a job id — the panel polls
                // /lol/admin/state for progress rather than holding a request open
                // across a multi-gigabyte download.
                const POSTS = {
                    '/lol/admin/backend': (b) => control.setBackend(b.engine),
                    '/lol/admin/basalt-setup': () => control.setupBasalt(),
                    // Basalt's models and settings (BASALT_SETTINGS_PLAN): {id, action: 'download'|'serve'}; the release; {contextLength, parallel, vision}.
                    '/lol/admin/basalt-model': (b) => (b.action === 'download' ? control.basaltDownloadModel(b.id) : control.basaltServeModel(b.id)),
                    '/lol/admin/basalt-update': () => control.basaltUpdate(),
                    '/lol/admin/basalt-settings': (b) => control.basaltSettings(b),
                    '/lol/admin/strata-setup': (b) => control.setupStrata(b),
                    '/lol/admin/strata-model': (b) => control.strataModelAction(b),
                    '/lol/admin/strata': (b) => control.strataAction(b),
                    '/lol/admin/name': (b) => control.setAdvertisedName(b.name),
                    '/lol/admin/model/alias': (b) => control.setModelAlias(b.id, b.alias),
                    '/lol/admin/security': (b) => control.setFarmPassword(b.password),
                    '/lol/admin/slots': (b) => control.setSlots(b.slots),
                    // ComfyQ machines added by their address (COMFYQ_PLAN step 1): {hosts: [...]}, the whole list.
                    '/lol/admin/comfyq/hosts': (b) => control.setComfyqHosts(b.hosts),
                    '/lol/admin/llamacpp/model': (b) => control.setLlamacppModel(b),
                    '/lol/admin/llamacpp/library/add': (b) => control.addLibraryModel(b),
                    '/lol/admin/llamacpp/library/remove': (b) => control.removeLibraryModel(b.id),
                    // One Apply for the settings block: {name?, slots?, password?, context?} in one restart.
                    '/lol/admin/apply': (b) => control.applyFarmSettings(b),
                    '/lol/admin/ollama/pull': (b) => control.pullOllamaModel(b.id),
                    '/lol/admin/ollama/remove': (b) => control.removeOllamaModel(b.id),
                    // The vLLM the farm runs: check this computer, start, stop, install it, and its model list.
                    '/lol/admin/vllm/check': () => control.vllmCheck(),
                    '/lol/admin/vllm/start': () => control.vllmStart(),
                    '/lol/admin/vllm/stop': () => control.vllmStop(),
                    '/lol/admin/vllm/install': () => control.vllmInstall(),
                    '/lol/admin/vllm/download': (b) => control.vllmDownload(b.id),
                    '/lol/admin/vllm/library/add': (b) => control.vllmLibraryAdd(b),
                    '/lol/admin/vllm/library/remove': (b) => control.vllmLibraryRemove(b),
                    // "Let the farm run vLLM" (a vLLM it routed to as an external server) and its Undo.
                    '/lol/admin/vllm/take-over': () => control.vllmTakeOver(),
                    '/lol/admin/vllm/take-over/undo': () => control.vllmUndoTakeOver(),
                    // Stop what runs in a slot: {slot: 'job' | 'download'}.
                    '/lol/admin/job/cancel': (b) => control.cancel(b.slot),
                    // Where the farm keeps its models (storage.js): the card, Move here, a move left unfinished, and
                    // "Use the models in this folder".
                    '/lol/admin/storage/check': () => control.storageCheck(),
                    '/lol/admin/storage/move': (b) => control.storageMove(b),
                    '/lol/admin/storage/finish': () => control.storageFinish(),
                    '/lol/admin/storage/forget': () => control.storageForget(),
                    '/lol/admin/storage/scan': (b) => control.storageScan(b),
                    '/lol/admin/storage/use': (b) => control.storageUse(b),
                    '/lol/admin/storage/move-in': (b) => control.storageMoveIn(b),
                    '/lol/admin/vllm/wsl-move': (b) => control.wslMove(b),
                    // A preset: its dry run (what changes, what restarts, what to download first), or Apply.
                    '/lol/admin/preset': (b) => (b.dryRun ? control.presetDryRun(b.id) : control.presetApply(b.id)),
                    '/lol/admin/start': (b) => (b.dryRun ? control.startDryRun(b.id) : b.now ? control.startNow(b.id) : control.startApply(b.id)),
                };
                if (method === 'POST' && POSTS[pathOnly]) {
                    const body = await readJson(req);
                    if (!body) return sendJson(res, 400, { error: 'bad json' });
                    return sendJson(res, 200, await POSTS[pathOnly](body));
                }
                // Toggle a farm plugin: POST /lol/admin/plugin/<id>/enable|disable
                const pm = /^\/lol\/admin\/plugin\/([^/]+)\/(enable|disable)$/.exec(pathOnly);
                if (method === 'POST' && pm) {
                    return sendJson(res, 200, await control.setPlugin(decodeURIComponent(pm[1]), pm[2] === 'enable'));
                }
                // Recommend a client-side plugin to the fleet: POST /lol/admin/plugin/recommend {id,on}
                if (method === 'POST' && pathOnly === '/lol/admin/plugin/recommend') {
                    const body = await readJson(req);
                    if (!body) return sendJson(res, 400, { error: 'bad json' });
                    return sendJson(res, 200, await control.recommendClientPlugin(body.id, !!body.on));
                }
            } catch (e) {
                return sendJson(res, 500, { error: String((e && e.message) || e) });
            }
            return sendJson(res, 404, { error: 'not found' });
        }

        res.writeHead(404, { 'content-type': 'text/plain' });
        res.end('not found');
    };
    // No request ends the farm (review 2026-12-21 H1). The handler is async and `lol up` has no net under it: what it
    // threw became an unhandled rejection, and that ends a Node process. One ping did it, from any device on the LAN,
    // with no password (its id an object that cannot be made into text). The caller gets a 500; the farm goes on.
    const server = http.createServer((req, res) => {
        handle(req, res).catch((e) => {
            console.warn(`[self] a request failed inside the farm: ${String((e && e.message) || e).slice(0, 200)}`);
            try { if (res.headersSent) res.destroy(); else sendJson(res, 500, { error: 'internal error' }); } catch { /* the socket is gone */ }
        });
    });

    server.on('error', (e) => {
        console.warn(`[self] HTTP server error on :${httpPort} — ${e.message} (unicast discovery + admin disabled)`);
    });
    server.listen(httpPort, host);
    return server;
}

module.exports = { startSelfServer };
