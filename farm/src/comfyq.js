// ComfyQ's machines on the network (COMFYQ_PLAN step 1; the owner, 2026-12-21: "start working on discovering comfyQ
// machines on the network"). ComfyQ (github.com/b2renger/ComfyQ) is a queue in front of ComfyUI. Each of its servers
// announces itself every 5 s by UDP (its server/federation/beacon.js: the group 239.255.42.99, port 41999, and as a
// broadcast) and answers the same status at GET /federation/self on its port 3000.
//
// The farm LISTENS there, and asks an address the operator added by hand (announcements do not cross subnets; a direct
// request does). It never sends on that port, sends nothing about a person, and keeps the machines in memory only.
//
// What comes in is not trusted: any device on the network can send a datagram. A status is read with size limits and
// a strict shape (a text is a text, a number a number: nothing is converted), and a bad one is dropped. A machine is
// listed at the address its datagram CAME FROM, never at one it claims. Checked by test/run.js ("comfyq").
// Before anything of a person's goes to a listed machine (a picture, a booking), the farm asks that address's own
// GET /federation/self over TCP and goes on only when a ComfyQ open for bookings answers there (confirm(), below): a
// datagram's sender address can be forged, a TCP answer cannot.

const { fork } = require('child_process');
const dgram = require('dgram');
const http = require('http');
const os = require('os');

const GROUP = '239.255.42.99';
const PORT = 41999;
const API_PORT = 3000;
const STALE_MS = 30000;      // as ComfyQ's own Discovery app: stale after 30 s, dropped after 120 s
const DROP_MS = 120000;
const MAX_BYTES = 65536;     // one status (the largest heard on 2026-12-21: 6.6 kB)
const MAX_MACHINES = 64;
const MAX_MODELS = 32;
const PROBE_MS = 30000;
const ASK_MS = 1500;
const MAX_HOSTS = 32;        // addresses added by hand (config.js ComfyqSchema's max)

const text = (v, max) => (typeof v === 'string' ? v.slice(0, max).trim() : '');

/**
 * PURE: one ComfyQ status (a datagram, or the body of /federation/self) → a machine, or null when it is not one.
 * `address` is where it came from.
 */
function readStatus(raw, address) {
    if (typeof raw !== 'string' && !Buffer.isBuffer(raw)) return null;
    if (raw.length > MAX_BYTES || typeof address !== 'string' || !address) return null;
    let d;
    try { d = JSON.parse(Buffer.isBuffer(raw) ? raw.toString('utf8') : raw); } catch { return null; }
    if (!d || typeof d !== 'object' || Array.isArray(d) || typeof d.v !== 'number') return null;
    const id = text(d.id, 64);
    if (!/^[\w.:-]+$/.test(id)) return null;
    const mode = d.mode === 'student' || d.mode === 'admin' ? d.mode : null;
    if (!mode) return null;
    const port = Number.isInteger(d.apiPort) && d.apiPort > 0 && d.apiPort < 65536 ? d.apiPort : API_PORT;
    const models = [];
    for (const w of Array.isArray(d.servedWorkflows) ? d.servedWorkflows.slice(0, MAX_MODELS) : []) {
        if (!w || typeof w !== 'object') continue;
        const wid = text(w.id, 128);
        if (!/^[\w.-]+$/.test(wid)) continue;
        models.push({
            id: wid,
            title: text(w.title, 200) || text(w.name, 200) || wid,
            summary: text(w.summary, 600),
            kind: text(w.category, 40),
            busy: w.busy === true,
            seconds: Number.isFinite(w.estimatedDurationSec) && w.estimatedDurationSec > 0 ? Math.round(w.estimatedDurationSec) : null,
        });
    }
    return { id, name: text(d.name, 64) || text(d.hostname, 64) || address, address, port, mode, locked: d.accessLocked === true, models };
}

/**
 * The machines heard, in memory. One entry for an address and port, whatever id a status claims, and never more than
 * MAX_MACHINES: a flood of statuses cannot grow it.
 */
function makeTable() {
    const seen = new Map();
    const prune = (now) => { for (const [k, v] of seen) if (now - v.at > DROP_MS) seen.delete(k); };
    return {
        heard(machine, now = Date.now()) {
            prune(now);
            const k = `${machine.address}:${machine.port}`;
            if (!seen.has(k) && seen.size >= MAX_MACHINES) return false;
            seen.set(k, { machine, at: now });
            return true;
        },
        // `open`: it takes bookings (ComfyQ's student mode, no password). `stale`: not heard for 30 s.
        list(now = Date.now()) {
            prune(now);
            return [...seen.values()]
                .map(({ machine, at }) => ({ ...machine, open: machine.mode === 'student' && !machine.locked, stale: now - at > STALE_MS }))
                .sort((a, b) => a.name.localeCompare(b.name) || a.address.localeCompare(b.address));
        },
    };
}

/** PURE: what the farm's own status says of ComfyQ: the machines open for bookings now, and the models they serve. */
function summaryOf(list) {
    const open = list.filter((m) => m.open && !m.stale);
    return { machines: open.length, models: new Set(open.flatMap((m) => m.models.map((w) => w.id))).size };
}

/** PURE: "host" or "host:port" as an operator types it → {host, port}, or null. */
function hostOf(entry) {
    const m = /^([a-z0-9](?:[a-z0-9.-]{0,251}[a-z0-9])?)(?::(\d{1,5}))?$/i.exec(typeof entry === 'string' ? entry.trim() : '');
    if (!m) return null;
    const port = m[2] ? Number(m[2]) : API_PORT;
    return port > 0 && port < 65536 ? { host: m[1], port } : null;
}

/**
 * PURE: the panel's list of added addresses → {hosts} as the config file keeps them ("host", or "host:port" when the
 * port is not ComfyQ's 3000; trimmed, once each, at most 32: every one passes config.js's schema and is asked), or
 * {error} naming the first that is not an address.
 */
function hostsFrom(raw) {
    if (!Array.isArray(raw)) return { error: 'Send a list of addresses.' };
    const hosts = [];
    for (const e of raw) {
        const at = hostOf(e);
        if (!at) {
            const said = typeof e === 'string' && e.trim() ? `"${e.trim().slice(0, 60)}"` : 'That';
            return { error: `${said} is not an address: give the machine's IP address or name, with :port when its port is not ${API_PORT} (no http://).` };
        }
        const h = at.port === API_PORT ? at.host : `${at.host}:${at.port}`;
        if (!hosts.some((x) => x.toLowerCase() === h.toLowerCase())) hosts.push(h);
    }
    if (hosts.length > MAX_HOSTS) return { error: `At most ${MAX_HOSTS} addresses.` };
    return { hosts };
}

/** GET /federation/self of one address → a machine listed at that address and port, or null. Never rejects. */
function ask(entry, { timeoutMs = ASK_MS } = {}) {
    const at = hostOf(entry);
    if (!at) return Promise.resolve(null);
    return new Promise((resolve) => {
        const req = http.get({ host: at.host, port: at.port, path: '/federation/self', timeout: timeoutMs }, (res) => {
            if (res.statusCode !== 200) { res.resume(); return resolve(null); }
            const parts = []; let size = 0;
            res.on('data', (c) => { size += c.length; if (size > MAX_BYTES) { req.destroy(); resolve(null); } else parts.push(c); });
            res.on('end', () => { const m = readStatus(Buffer.concat(parts), at.host); resolve(m ? { ...m, port: at.port } : null); });
            res.on('error', () => resolve(null));
        });
        req.on('timeout', () => { req.destroy(); resolve(null); });
        req.on('error', () => resolve(null));
    });
}

const ipv4 = () => Object.values(os.networkInterfaces()).flat().filter((i) => i && i.family === 'IPv4' && !i.internal).map((i) => i.address);

/**
 * Listen to ComfyQ's announcements and ask the hand-added addresses, until stop(). A listener that cannot open (the
 * port held by a program that does not share it) is said once; the hand-added addresses are still asked.
 */
function start({ hosts = [], port = PORT, group = GROUP, probeMs = PROBE_MS, log = () => {} } = {}) {
    const table = makeTable();
    const sock = dgram.createSocket({ type: 'udp4', reuseAddr: true });
    let closed = false;
    const close = () => { if (!closed) { closed = true; try { sock.close(); } catch { /* already closed */ } } };
    sock.on('error', (e) => { log(`[comfyq] not listening for ComfyQ's announcements: ${String((e && e.message) || e).slice(0, 200)}`); close(); });
    sock.on('message', (msg, from) => {
        try { const m = readStatus(msg, from && from.address); if (m) table.heard(m); } catch { /* no datagram ends the farm */ }
    });
    sock.bind(port, () => {
        for (const a of ipv4()) { try { sock.addMembership(group, a); } catch { /* an interface that cannot join */ } }
    });
    let asked = hosts.slice(0, MAX_HOSTS);
    const probe = () => Promise.all(asked.map((h) => ask(h).then((m) => { if (m && !closed) table.heard(m); })));
    probe();
    const timer = setInterval(probe, probeMs);
    if (timer.unref) timer.unref();
    // The panel's addresses, changed while it runs: asked at once (resolves once each has answered or not), then with the rest.
    const setHosts = (list) => { asked = list.slice(0, MAX_HOSTS); return probe(); };
    return { list: (now) => table.list(now), setHosts, stop() { clearInterval(timer); close(); } };
}

// ---- COMFYQ_PLAN step 2: what LOL Vibe reads of ComfyQ through the farm (the farm relays; the owner's default) ----

/** PURE: the machines a person may use now (open for bookings, heard in the last 30 s), as LOL Vibe lists them. */
function openMachines(list) {
    return (Array.isArray(list) ? list : []).filter((m) => m && m.open && !m.stale).map((m) => ({
        key: `${m.address}:${m.port}`, name: m.name,
        models: (m.models || []).map((w) => ({ id: w.id, title: w.title, summary: w.summary, kind: w.kind, seconds: w.seconds, busy: !!w.busy })),
    }));
}

const INPUT_TYPES = new Set(['text', 'textarea', 'number', 'select', 'checkbox', 'image', 'video', 'audio', 'mask', 'lora', 'model3d', 'camera']);
const scalar = (v) => (typeof v === 'string' ? v.slice(0, 300) : typeof v === 'number' && Number.isFinite(v) ? v : typeof v === 'boolean' ? v : null);
/**
 * PURE: one model's guide from ComfyQ's GET /workflows/<id> and GET /workflows/<id>/parameters (parsed JSON), read
 * strictly: texts cut, a link kept only when it is https, the inputs in ComfyQ's order (its `order`), each with whether
 * it is required. Nothing is converted from another type; anything unexpected is left out.
 */
function readGuide(wf, params) {
    const sum = wf && typeof wf === 'object' && wf.summary && typeof wf.summary === 'object' ? wf.summary : {};
    const guides = [];
    for (const g of Array.isArray(sum.promptGuides) ? sum.promptGuides.slice(0, 8) : []) {
        if (!g || typeof g !== 'object') continue;
        const url = text(g.url, 300);
        guides.push({ label: text(g.label, 120), url: /^https:\/\/[^\s()<>]+$/.test(url) ? url : null, tip: text(g.tip, 500) });
    }
    const inputs = [];
    const list = params && typeof params === 'object' && Array.isArray(params.parameters) ? params.parameters.slice(0, 40) : [];
    for (const p of list) {
        if (!p || typeof p !== 'object' || p.enabled === false) continue;
        const key = text(p.key, 80);
        const type = typeof p.type === 'string' && INPUT_TYPES.has(p.type) ? p.type : null;
        if (!/^[\w.-]+$/.test(key) || !type) continue;
        inputs.push({
            key, type, label: text(p.label, 200) || key, required: p.required === true,
            order: Number.isFinite(p.order) ? p.order : 999, default: scalar(p.default),
            options: Array.isArray(p.options) ? p.options.slice(0, 20).map((o) => scalar(o)).filter((o) => o != null) : null,
        });
    }
    inputs.sort((a, b) => a.order - b.order);
    return {
        title: text(sum.title, 200) || text(sum.name, 200), summary: text(sum.summary, 600), description: text(sum.description, 1500),
        kind: text(sum.category, 40), seconds: Number.isFinite(sum.estimatedDurationSec) && sum.estimatedDurationSec > 0 ? Math.round(sum.estimatedDurationSec) : null,
        guides, inputs: inputs.map(({ order, ...x }) => x),
    };
}

/** GET a JSON body of a listed machine: 4 s and 256 KiB at most. → parsed, or null. Never rejects. */
function getJson(host, port, path, { timeoutMs = 4000, maxBytes = 262144 } = {}) {
    return new Promise((resolve) => {
        const req = http.get({ host, port, path, timeout: timeoutMs }, (res) => {
            if (res.statusCode !== 200) { res.resume(); return resolve(null); }
            const parts = []; let size = 0;
            res.on('data', (c) => { size += c.length; if (size > maxBytes) { req.destroy(); resolve(null); } else parts.push(c); });
            res.on('end', () => { try { resolve(JSON.parse(Buffer.concat(parts).toString('utf8'))); } catch { resolve(null); } });
            res.on('error', () => resolve(null));
        });
        req.on('timeout', () => { req.destroy(); resolve(null); });
        req.on('error', () => resolve(null));
    });
}

/**
 * One model's guide, from a machine of `list` (the farm's own, never an address a caller names) that serves that model
 * now. → {machine, model, ...readGuide} | {error}. Never rejects.
 */
async function guideFrom(list, machineKey, modelId) {
    const m = (Array.isArray(list) ? list : []).find((x) => x && x.open && !x.stale && `${x.address}:${x.port}` === machineKey);
    if (!m) return { error: 'That ComfyQ machine is not open for bookings now.' };
    if (typeof modelId !== 'string' || !(m.models || []).some((w) => w.id === modelId)) return { error: 'That machine does not serve this model now.' };
    const id = encodeURIComponent(modelId);
    const [wf, params] = await Promise.all([getJson(m.address, m.port, `/workflows/${id}`), getJson(m.address, m.port, `/workflows/${id}/parameters`)]);
    if (!wf) return { error: `${m.name} did not answer for this model.` };
    return { machine: m.name, model: modelId, ...readGuide(wf, params) };
}

// ---- COMFYQ_PLAN step 3: a booking, a job's state, a cancel. In the plugin's own process: what ComfyQ answers about
// its queue carries every person's name and the start of their prompt, and none of it leaves this process. Only our
// own job's state goes to the farm: its status, progress, outputs, how many jobs are ahead of it and when it starts.

const USER = 'LlmOnLan';   // the one name on every LlmOnLan job (the owner's default, 2026-12-21)
const OUTPUT_KINDS = new Set(['image', 'video', 'audio', 'model3d', 'splat', 'json', 'binary', 'text']);

/** One HTTP exchange with a listed machine: `{status, text}`, or null on any failure. Never rejects. */
function exchange(host, port, method, path, body = null, { timeoutMs = 10000, maxBytes = 1048576, headers = {} } = {}) {
    return new Promise((resolve) => {
        const req = http.request({ host, port, method, path, timeout: timeoutMs,
            headers: { ...headers, ...(body != null ? { 'content-length': Buffer.byteLength(body) } : {}) } }, (res) => {
            const parts = []; let size = 0;
            res.on('data', (c) => { size += c.length; if (size > maxBytes) { req.destroy(); resolve(null); } else parts.push(c); });
            res.on('end', () => resolve({ status: res.statusCode, text: Buffer.concat(parts).toString('utf8') }));
            res.on('error', () => resolve(null));
        });
        req.on('timeout', () => { req.destroy(); resolve(null); });
        req.on('error', () => resolve(null));
        req.end(body != null ? body : undefined);
    });
}

/**
 * PURE: the packets of one Engine.IO v4 polling body (separated by \x1e): `{type, data}` with Socket.IO's own type for
 * a message ('4' + its packet). Only what we read: '0' open, '2' ping, '40' connected, '42' an event, '43' an ack, '44' a
 * connect error. Anything else is kept as `{type: 'other'}`.
 */
function packetsOf(body) {
    const out = [];
    for (const p of String(body || '').split('\x1e')) {
        if (!p) continue;
        if (p[0] === '0') out.push({ type: 'open', data: p.slice(1) });
        else if (p === '2') out.push({ type: 'ping' });
        else if (p.startsWith('40')) out.push({ type: 'connected', data: p.slice(2) });
        else if (p.startsWith('44')) out.push({ type: 'refused', data: p.slice(2) });
        else if (p.startsWith('43')) { const m = /^43(\d+)(.*)$/s.exec(p); out.push({ type: 'ack', id: m ? Number(m[1]) : null, data: m ? m[2] : '' }); }
        else if (p.startsWith('42')) out.push({ type: 'event' });   // another person's data, in ComfyQ's broadcasts: not read
        else out.push({ type: 'other' });
    }
    return out;
}

/**
 * Talk to a ComfyQ machine's Socket.IO over its polling transport, by hand (no dependency: the owner's default): open,
 * connect, send `packets` (already encoded), and, with `ackId`, wait for that ack and return its first argument. Pings
 * are answered. Broadcast events (every person's queue) are skipped unread. → {ok: true, ack} | {ok: false, error}.
 */
async function socketTalk(host, port, packets, { ackId = null, waitMs = 20000, accessToken = null } = {}) {
    const base = '/socket.io/?EIO=4&transport=polling';
    const open = await exchange(host, port, 'GET', `${base}&t=${Date.now().toString(36)}`, null, { timeoutMs: 8000 });
    const first = open && open.status === 200 ? packetsOf(open.text).find((x) => x.type === 'open') : null;
    let sid = null;
    try { sid = first ? JSON.parse(first.data).sid : null; } catch { sid = null; }
    if (typeof sid !== 'string' || !/^[\w-]{1,64}$/.test(sid)) return { ok: false, error: 'ComfyQ\'s machine did not open a session.' };
    const q = `${base}&sid=${encodeURIComponent(sid)}`;
    const post = (body) => exchange(host, port, 'POST', q, body, { timeoutMs: 8000, headers: { 'content-type': 'text/plain;charset=UTF-8' } });
    const poll = () => exchange(host, port, 'GET', `${q}&t=${Date.now().toString(36)}`, null, { timeoutMs: 30000, maxBytes: 8388608 });
    const close = () => post('41\x1e1').catch(() => null);
    try {
        if (!(await post(accessToken ? `40${JSON.stringify({ accessToken })}` : '40'))) return { ok: false, error: 'ComfyQ\'s machine did not take the session.' };
        const deadline = Date.now() + waitMs;
        let connected = false; let sent = false;
        while (Date.now() < deadline) {
            if (connected && !sent) {
                if (!(await post(packets.join('\x1e')))) return { ok: false, error: 'ComfyQ\'s machine did not take the request.' };
                sent = true;
                if (ackId == null) return { ok: true, ack: null };
            }
            const r = await poll();
            if (!r || r.status !== 200) return { ok: false, error: 'ComfyQ\'s machine closed the session.' };
            for (const pk of packetsOf(r.text)) {
                if (pk.type === 'ping') await post('3');
                else if (pk.type === 'connected') connected = true;
                else if (pk.type === 'refused') return { ok: false, error: 'ComfyQ\'s machine refused the session (a password?).' };
                else if (pk.type === 'ack' && pk.id === ackId) {
                    let args = null; try { args = JSON.parse(pk.data); } catch { args = null; }
                    return { ok: true, ack: Array.isArray(args) ? args[0] : null };
                }
            }
        }
        return { ok: false, error: 'ComfyQ\'s machine did not answer in time.' };
    } finally { await close(); }
}

/** PURE: what a booking sends: no time slot (the next free one after the jobs already waiting: no priority). */
function bookPayload(model, prompt, params) {
    const p = {};
    for (const [k, v] of Object.entries(params && typeof params === 'object' ? params : {})) {
        if (/^[\w.-]{1,80}$/.test(k) && (typeof v === 'string' ? v.length <= 4000 : typeof v === 'number' ? Number.isFinite(v) : typeof v === 'boolean')) p[k] = v;
    }
    return { prompt: typeof prompt === 'string' ? prompt.slice(0, 4000) : '', params: p, user_id: USER, workflow_id: model };
}

/** Book a job on a listed machine serving `model`. → {ok: true, job} | {ok: false, error}. */
async function book(m, model, prompt, params) {
    const r = await socketTalk(m.address, m.port, [`420${JSON.stringify(['book_job', bookPayload(model, prompt, params)])}`], { ackId: 0 });
    if (!r.ok) return r;
    const a = r.ack && typeof r.ack === 'object' ? r.ack : {};
    if (a.ok === true && typeof a.jobId === 'string' && /^[\w-]{1,80}$/.test(a.jobId)) return { ok: true, job: a.jobId };
    return { ok: false, error: text(a.error, 300) || 'ComfyQ refused the booking.' };
}

/** Cancel one of our jobs (ComfyQ checks the name it was booked under: ours). → {ok}. */
async function cancel(m, jobId) {
    if (typeof jobId !== 'string' || !/^[\w-]{1,80}$/.test(jobId)) return { ok: false, error: 'No such job.' };
    const r = await socketTalk(m.address, m.port, [`42${JSON.stringify(['register_user', USER])}`, `42${JSON.stringify(['cancel_job', jobId])}`]);
    return r.ok ? { ok: true } : r;
}

/**
 * PURE: our job's state from ComfyQ's GET /jobs/<id> and, while it waits or runs, GET /jobs (every recent job): its status,
 * progress, outputs (kind, mime, file, size), when it starts, and how many jobs of the same model are ahead of it. Nothing
 * of another job leaves this function but that count.
 */
function jobView(one, all, jobId) {
    const j = one && typeof one === 'object' && one.job && typeof one.job === 'object' ? one.job : null;
    if (!j || j.id !== jobId) return { error: 'ComfyQ does not know this job (any more).' };
    const status = ['scheduled', 'processing', 'completed', 'failed', 'cancelled'].includes(j.status) ? j.status : 'unknown';
    const pr = j.progress && typeof j.progress === 'object' ? j.progress : null;
    const done = pr ? (Number.isFinite(pr.stepsDone) ? pr.stepsDone : Number.isFinite(pr.value) ? pr.value : null) : null;
    const total = pr ? (Number.isFinite(pr.stepsTotal) ? pr.stepsTotal : Number.isFinite(pr.max) ? pr.max : null) : null;
    const outputs = [];
    for (const o of Array.isArray(j.outputs) ? j.outputs.slice(0, 16) : []) {
        if (!o || typeof o !== 'object') continue;
        const file = text(o.filename, 300);
        if (!/^[\w][\w .\/-]*$/.test(file) || file.includes('..')) continue;
        outputs.push({ kind: OUTPUT_KINDS.has(o.kind) ? o.kind : 'binary', mime: /^[\w.+-]+\/[\w.+-]+$/.test(text(o.mime, 80)) ? text(o.mime, 80) : 'application/octet-stream',
            file, bytes: Number.isFinite(o.sizeBytes) ? o.sizeBytes : null });
    }
    let ahead = null;
    const slot = Number.isFinite(j.time_slot) ? j.time_slot : null;
    if ((status === 'scheduled' || status === 'processing') && all && Array.isArray(all.jobs)) {
        ahead = all.jobs.filter((x) => x && x.id !== jobId && x.workflow_id === j.workflow_id && (x.status === 'scheduled' || x.status === 'processing')
            && (x.status === 'processing' || (Number.isFinite(x.time_slot) && slot != null && x.time_slot < slot))).length;
    }
    return { status, phase: text(j.phase, 40), progress: done != null && total ? { done, total } : null, startsAt: slot, ahead,
        outputs: status === 'completed' ? outputs : [], error: status === 'failed' ? text(j.error_reason, 300) || 'ComfyQ says it failed.' : null };
}

// A machine's recent job list, kept LIST_MS and shared by the polls that come together (review 2026-12-24 L14: each poll
// of a waiting job fetched the whole list, up to 500 jobs, to count the ones ahead; 30 people following jobs asked one
// machine for it ten times a second). A failed fetch is not kept. ponytail: one list per machine for 2 s, so the count
// of jobs ahead may be 2 s old; the job's own state is always asked fresh.
const LIST_MS = 2000;
const lists = new Map();
function recentJobs(m) {
    const key = `${m.address}:${m.port}`;
    const hit = lists.get(key);
    if (hit && Date.now() - hit.at < LIST_MS) return hit.p;
    const p = getJson(m.address, m.port, `/jobs?since=${Date.now() - 12 * 3600e3}&limit=500`, { maxBytes: 8388608 });
    lists.set(key, { at: Date.now(), p });
    if (lists.size > 64) lists.delete(lists.keys().next().value);
    p.then((v) => { const h = lists.get(key); if (v == null && h && h.p === p) lists.delete(key); });
    return p;
}

/** Our job's state, asked of a listed machine. */
async function jobState(m, jobId) {
    if (typeof jobId !== 'string' || !/^[\w-]{1,80}$/.test(jobId)) return { error: 'No such job.' };
    const one = await getJson(m.address, m.port, `/jobs/${encodeURIComponent(jobId)}`, { maxBytes: 1048576 });
    const j = one && one.job;
    const waiting = j && (j.status === 'scheduled' || j.status === 'processing');
    const all = waiting ? await recentJobs(m) : null;
    return jobView(one, all, jobId);
}

/** A real ComfyQ answers at this machine's address, open for bookings (and serving `model`, when named). → its fresh status or null. */
async function confirm(m, model = null) {
    const live = await ask(`${m.address}:${m.port}`, { timeoutMs: 2000 });
    if (!live || live.mode !== 'student' || live.locked) return null;
    if (model != null && !live.models.some((w) => w.id === model)) return null;
    return live;
}

/**
 * The plugin process's answers to the farm (op: book | job | cancel), for a machine of ITS list only, open now.
 * → the answer, never a throw.
 */
async function handleRpc(table, msg) {
    try {
        const key = typeof msg.machine === 'string' ? msg.machine : '';
        const m = table.list().find((x) => x.open && !x.stale && `${x.address}:${x.port}` === key);
        if (!m) return { ok: false, error: 'That ComfyQ machine is not open for bookings now.' };
        if (msg.op === 'book') {
            if (typeof msg.model !== 'string' || !(m.models || []).some((w) => w.id === msg.model)) return { ok: false, error: 'That machine does not serve this model now.' };
            if (!(await confirm(m, msg.model))) return { ok: false, error: `${m.name} did not confirm that it takes this booking now.` };
            return await book(m, msg.model, msg.prompt, msg.params);
        }
        if (msg.op === 'job') return await jobState(m, msg.job);
        if (msg.op === 'cancel') return await cancel(m, msg.job);
        return { ok: false, error: 'unknown op' };
    } catch (e) { return { ok: false, error: `ComfyQ: ${String((e && e.message) || e).slice(0, 200)}` }; }
}

// What LOL Vibe sends to a model's picture input: the formats ComfyQ takes and its own cap for a picture (30 MB).
const UPLOAD_TYPES = { 'image/png': 'png', 'image/jpeg': 'jpg', 'image/webp': 'webp' };
const UPLOAD_MAX = 30 * 1024 * 1024;
/**
 * One picture to a listed machine's POST /upload (multipart, its `file` field), under a name of ours: the person's file
 * name is never sent. → {ok: true, file} (ComfyQ's name for it, which a model's picture input takes) | {ok: false, error}.
 */
async function upload(m, mime, bytes) {
    const ext = UPLOAD_TYPES[mime];
    if (!ext) return { ok: false, error: 'ComfyQ takes PNG, JPEG or WebP pictures from LOL Vibe.' };
    if (!Buffer.isBuffer(bytes) || !bytes.length || bytes.length > UPLOAD_MAX) return { ok: false, error: 'A picture of 30 MB at most.' };
    if (!(await confirm(m))) return { ok: false, error: `${m.name} did not confirm that it takes bookings now.` };
    const b = `----llmonlan${Date.now().toString(36)}${Math.random().toString(36).slice(2)}`;
    const body = Buffer.concat([
        Buffer.from(`--${b}\r\nContent-Disposition: form-data; name="file"; filename="llmonlan.${ext}"\r\nContent-Type: ${mime}\r\n\r\n`),
        bytes, Buffer.from(`\r\n--${b}--\r\n`),
    ]);
    const r = await new Promise((resolve) => {
        const req = http.request({ host: m.address, port: m.port, method: 'POST', path: '/upload', timeout: 60000,
            headers: { 'content-type': `multipart/form-data; boundary=${b}`, 'content-length': body.length } }, (res) => {
            const parts = []; let size = 0;
            res.on('data', (c) => { size += c.length; if (size <= 65536) parts.push(c); });
            res.on('end', () => resolve({ status: res.statusCode, text: Buffer.concat(parts).toString('utf8') }));
            res.on('error', () => resolve(null));
        });
        req.on('timeout', () => { req.destroy(); resolve(null); });
        req.on('error', () => resolve(null));
        req.end(body);
    });
    if (!r) return { ok: false, error: `${m.name} did not take the picture.` };
    let j = null; try { j = JSON.parse(r.text); } catch { j = null; }
    const file = j && typeof j.filename === 'string' ? j.filename : '';
    if (r.status !== 200 || !/^[\w][\w.-]{0,250}$/.test(file)) return { ok: false, error: `${m.name} refused the picture${j && typeof j.error === 'string' ? `: ${text(j.error, 200)}` : ''}.` };
    return { ok: true, file };
}

/** PURE: the path of one of our job's result files on its machine (each part of its name escaped). */
const outputPath = (file) => `/download/${String(file).split('/').map(encodeURIComponent).join('/')}`;

/**
 * The farm's routes for generating (selfServer.js), over the plugin's process (`rpc`) and the machines it listed
 * (`machines()`): who booked which job is kept by the address it came from, so a job's state, its cancel and its results
 * go to that client only. Memory only, the 500 newest; nothing of a prompt or a picture is kept.
 */
function makeGenerate({ machines, rpc, password = () => null }) {
    const jobs = new Map();
    const open = (key) => (machines() || []).find((m) => m && m.open && !m.stale && `${m.address}:${m.port}` === key) || null;
    const own = (ip, machine, id) => { const j = typeof id === 'string' ? jobs.get(id) : null; return j && j.ip === ip && j.machine === machine ? j : null; };
    // One job waiting or running per address (the owner: no priority over ComfyQ's other jobs; one script must not fill
    // its queue under LlmOnLan's name). A job counts until its state says it ended, or for an hour at most.
    const busy = (ip) => [...jobs.values()].some((j) => j.ip === ip && !j.ended && Date.now() - j.at < 3600e3);
    return {
        password,
        upload: async (machine, mime, bytes) => { const m = open(machine); return m ? upload(m, mime, bytes) : { ok: false, error: 'That ComfyQ machine is not open for bookings now.' }; },
        book: async (ip, b) => {
            // Said for every client (review 2026-12-24 L10: "write cancel" is LOL Vibe's word; Open WebUI has none to write).
            if (busy(ip)) return { ok: false, error: 'You have a job waiting or running on ComfyQ from this computer: wait for it to end, or cancel it where you started it.' };
            const r = await rpc().call({ op: 'book', machine: b.machine, model: b.model, prompt: b.prompt, params: b.params });
            if (r && r.ok && typeof r.job === 'string') {
                jobs.set(r.job, { machine: b.machine, ip, files: new Map(), at: Date.now(), ended: false });
                while (jobs.size > 500) jobs.delete(jobs.keys().next().value);
            }
            return r;
        },
        job: async (ip, machine, id) => {
            const j = own(ip, machine, id);
            if (!j) return { error: 'No such job of yours on this farm.' };
            const r = await rpc().call({ op: 'job', machine, job: id });
            if (r && Array.isArray(r.outputs)) for (const o of r.outputs) j.files.set(o.file, o.kind);
            if (r && ['completed', 'failed', 'cancelled', 'unknown'].includes(r.status)) j.ended = true;
            return r;
        },
        cancel: async (ip, machine, id) => {
            const j = own(ip, machine, id);
            if (!j) return { ok: false, error: 'No such job of yours on this farm.' };
            const r = await rpc().call({ op: 'cancel', machine, job: id });
            if (r && r.ok) j.ended = true;
            return r;
        },
        // A result file of one of this client's jobs, as the job's state listed it: where to fetch it, or null.
        output: (ip, machine, id, file) => {
            const j = own(ip, machine, id); const m = open(machine);
            return j && m && typeof file === 'string' && j.files.has(file) ? { host: m.address, port: m.port, path: outputPath(file), kind: j.files.get(file) } : null;
        },
    };
}

/** The farm's side: ask the plugin's process and wait for its answer (`timeoutMs`). Never rejects. */
function makeRpc(childOf) {
    let n = 0; const waiting = new Map();
    return {
        // The process exited: every question still waiting gets its answer now, not at its timeout.
        closeAll() {
            for (const [id, w] of waiting) { clearTimeout(w.t); w.resolve({ ok: false, error: 'ComfyQ is off on this farm.' }); waiting.delete(id); }
        },
        onMessage(m) {
            if (!m || typeof m !== 'object' || !Number.isInteger(m.rpc) || !waiting.has(m.rpc)) return;
            const w = waiting.get(m.rpc); waiting.delete(m.rpc); clearTimeout(w.t); w.resolve(m.result || { ok: false, error: 'no answer' });
        },
        call(msg, timeoutMs = 45000) {
            const child = childOf();
            if (!child || !child.connected) return Promise.resolve({ ok: false, error: 'ComfyQ is off on this farm.' });
            return new Promise((resolve) => {
                const id = ++n;
                const t = setTimeout(() => { waiting.delete(id); resolve({ ok: false, error: 'ComfyQ did not answer in time.' }); }, timeoutMs);
                waiting.set(id, { resolve, t });
                try { child.send({ ...msg, rpc: id }); } catch { clearTimeout(t); waiting.delete(id); resolve({ ok: false, error: 'ComfyQ is off on this farm.' }); }
            });
        },
    };
}

// Its own process, as the message bus (bus.js spawnBus): a flood or a parser fault there never reaches the seat gate.
// It tells the farm what it hears over the IPC channel, every 5 s.
function spawnComfyq(config, forkFn = fork) {
    return forkFn(__filename, [], {
        execArgv: [],
        windowsHide: true,
        detached: process.platform !== 'win32',
        env: { ...process.env, LOL_COMFYQ_HOSTS: JSON.stringify((config.comfyq && config.comfyq.hosts) || []) },
        stdio: ['ignore', 'pipe', 'pipe', 'ipc'],
    });
}

/** PURE: the farm's side of that channel: the child's message → its list (capped), or null when it is not one. */
function listFrom(message) {
    if (!message || typeof message !== 'object' || !Array.isArray(message.machines)) return null;
    return message.machines.slice(0, MAX_MACHINES)
        .filter((m) => m && typeof m === 'object' && typeof m.name === 'string' && typeof m.address === 'string' && Array.isArray(m.models));
}

if (require.main === module) {
    let hosts = [];
    try {
        const h = JSON.parse(process.env.LOL_COMFYQ_HOSTS || '[]');
        if (Array.isArray(h)) hosts = h.filter((x) => typeof x === 'string').slice(0, MAX_HOSTS);
    } catch { /* none */ }
    const q = start({ hosts, log: (m) => console.error(m) });
    const tell = () => { try { if (process.connected) process.send({ machines: q.list() }); } catch { /* the farm is going away */ } };
    process.on('message', (m) => {
        if (!m || typeof m !== 'object') return;
        // The panel's addresses changed (up.js setComfyqHosts): asked now, and the farm told what answered.
        if (Array.isArray(m.hosts)) {
            const r = hostsFrom(m.hosts);
            if (r.hosts) { console.log(`asking ${r.hosts.length} added address${r.hosts.length === 1 ? '' : 'es'}`); q.setHosts(r.hosts).then(tell); }
            return;
        }
        // The farm's questions (step 3): answered from this process, our own job only.
        if (!Number.isInteger(m.rpc)) return;
        handleRpc({ list: () => q.list() }, m).then((result) => { try { if (process.connected) process.send({ rpc: m.rpc, result }); } catch { /* the farm is going away */ } });
    });
    console.log(`listening for ComfyQ's announcements on udp ${PORT}${hosts.length ? `; asking ${hosts.length} added address${hosts.length > 1 ? 'es' : ''}` : ''}`);
    tell();
    setInterval(tell, 5000);
    process.on('disconnect', () => process.exit(0));   // the farm's process is gone
}

module.exports = {
    GROUP, PORT, API_PORT, STALE_MS, DROP_MS, MAX_BYTES, MAX_MACHINES, MAX_MODELS, MAX_HOSTS,
    readStatus, makeTable, summaryOf, hostOf, hostsFrom, ask, start, spawnComfyq, listFrom, openMachines, readGuide, guideFrom,
    USER, packetsOf, socketTalk, bookPayload, book, cancel, jobView, jobState, handleRpc, makeRpc, upload, outputPath, UPLOAD_TYPES, UPLOAD_MAX, makeGenerate, confirm,
};
