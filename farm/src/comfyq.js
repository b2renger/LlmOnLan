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
// ponytail: a listed machine is not asked to confirm itself. Before anything of a person's goes there (step 3), the
// farm asks that machine's own /federation/self first.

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
    const probe = () => { for (const h of hosts) ask(h).then((m) => { if (m && !closed) table.heard(m); }); };
    probe();
    const timer = setInterval(probe, probeMs);
    if (timer.unref) timer.unref();
    return { list: (now) => table.list(now), stop() { clearInterval(timer); close(); } };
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
        if (Array.isArray(h)) hosts = h.filter((x) => typeof x === 'string').slice(0, 32);
    } catch { /* none */ }
    const q = start({ hosts, log: (m) => console.error(m) });
    const tell = () => { try { if (process.connected) process.send({ machines: q.list() }); } catch { /* the farm is going away */ } };
    console.log(`listening for ComfyQ's announcements on udp ${PORT}${hosts.length ? `; asking ${hosts.length} added address${hosts.length > 1 ? 'es' : ''}` : ''}`);
    tell();
    setInterval(tell, 5000);
    process.on('disconnect', () => process.exit(0));   // the farm's process is gone
}

module.exports = {
    GROUP, PORT, API_PORT, STALE_MS, DROP_MS, MAX_BYTES, MAX_MACHINES, MAX_MODELS,
    readStatus, makeTable, summaryOf, hostOf, ask, start, spawnComfyq, listFrom, openMachines, readGuide, guideFrom,
};
