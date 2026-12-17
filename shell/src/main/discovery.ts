// LAN farm discovery — the client half of M3. Adapted from ComfyQ's
// desktop/main.js. Finds farms three ways and merges them into one map:
//   1. UDP beacons (multicast + broadcast) — zero-config on friendly LANs.
//   2. Subnet sweep — unicast GET http://<ip>:<httpPort>/lol/self across a range
//      (this is what finds farms on managed/school Wi-Fi that blocks broadcast).
//   3. Manually added hosts (a farm on another subnet).
// Emits 'farms' (the list, for the connection UX); index.ts chooses the active
// farm from it.

import { EventEmitter } from 'events';
import * as dgram from 'dgram';
import * as http from 'http';
import * as os from 'os';
import { FarmSnapshot, DiscoveredFarm, ScanRange } from './types';

const GROUP = process.env.LOL_FED_GROUP || '239.255.43.10';
const PORT = Number(process.env.LOL_FED_PORT || 41998);
const DEFAULT_HTTP_PORT = Number(process.env.LOL_FED_HTTP_PORT || 41997);

const POLL_MS = 5_000;          // refresh known farms (manual + discovered)
// The ACTIVE farm gets polled harder than the rest (owner ask 2026-09-10: the
// state and slot occupancy need a better refresh). It is the only farm whose
// numbers gate what the user can do right now — since the seat gate, "are there
// free seats" decides whether their next message is answered or refused — and
// /lol/self is a few hundred bytes, so 2 s of it is nothing next to the value of
// not deciding on 5-second-old capacity.
const ACTIVE_POLL_MS = 2_000;
const SCAN_MS = 60_000;         // full sweep cadence
const SCAN_CONCURRENCY = 48;
const SCAN_TIMEOUT_MS = 1500;
const MAX_SCAN_HOSTS = 4096;
const DISCOVERED_TTL = 90_000;  // stop polling an auto-found host unseen this long

// A beacon or a /lol/self answer can come from anything on the network, so its shape is checked once, here. A name
// that was not a string used to throw in getFarms, on the beacon's and the prune timer's paths: the whole app.
const isPort = (p: unknown) => Number.isInteger(p) && (p as number) > 0 && (p as number) < 65536;
const isShort = (s: unknown) => typeof s === 'string' && s.length > 0 && s.length <= 200;
export function validSnapshot(s: unknown): s is FarmSnapshot {
    const f = s as { v?: unknown; id?: unknown; name?: unknown; proxyPort?: unknown; httpPort?: unknown; models?: unknown } | null;
    if (!f || typeof f !== 'object' || f.v == null) return false;
    if (f.id != null && !isShort(f.id)) return false;
    if (!isShort(f.name) || !isPort(f.proxyPort) || (f.httpPort != null && !isPort(f.httpPort))) return false;
    return f.models == null || (Array.isArray(f.models) && f.models.every((m) => m && typeof (m as { id?: unknown }).id === 'string'));
}

// A farm's plugins run on the farm itself (they bind to its proxy.host), so an address it advertises keeps its scheme,
// port and path and takes the host we reached the farm at. Nothing a snapshot says can then send a document, a
// recording, a search or a plugin key to another machine: the host the chat already goes to is the only one. An
// address that does not parse is dropped, and the plugin reads as off.
export function onHost(url: unknown, host: string): string | undefined {
    if (typeof url !== 'string' || !url) return undefined;
    try {
        const u = new URL(url);
        const h = host.includes(':') ? `[${host}]` : host;
        if (u.hostname === h) return url;
        const rest = u.pathname === '/' && !url.endsWith('/') ? '' : u.pathname;
        return `${u.protocol}//${h}${u.port ? `:${u.port}` : ''}${rest}${u.search}`;
    } catch { return undefined; }
}
export function pinAddresses(snap: FarmSnapshot, host: string): FarmSnapshot {
    const out = { ...snap } as unknown as Record<string, any>;
    for (const k of ['searxngUrl', 'ttsUrl']) if (out[k]) out[k] = onHost(out[k], host);
    for (const k of ['extract', 'classify', 'stt', 'embed', 'svg']) if (out[k] && out[k].url) out[k] = { ...out[k], url: onHost(out[k].url, host) };
    if (out.bus && typeof out.bus === 'object') {
        out.bus = { ...out.bus };
        for (const k of ['ws', 'mqtt', 'osc']) if (out.bus[k]) out.bus[k] = onHost(out.bus[k], host);
    }
    return out as unknown as FarmSnapshot;
}
// 12 s ≈ two missed active polls (or two missed 5 s beacons), so a farm that
// dies is flagged in the UI within seconds instead of looking healthy for half
// a minute. Was 30 s, which outlasted most people's patience with a dead box.
const STALE_MS = 12_000;
const DROP_MS = 120_000;

// lastSeen: the farm answered at all (any host, any path). hostSeen: it answered AT `host` — the
// address farmEndpoint() builds OWUI's URL from, which must not change while it still works.
interface PeerRec { snap: FarmSnapshot; host: string; lastSeen: number; hostSeen: number; source: 'beacon' | 'scan' | 'added'; }

export class Discovery extends EventEmitter {
    private socket: dgram.Socket | null = null;
    private peers = new Map<string, PeerRec>();        // id → record
    private discovered = new Map<string, number>();    // host → lastResponseTs
    private manualSeen = new Map<string, string>();    // manual host → the farm id it reached
    private manualPeers: string[] = [];
    // The farm Open WebUI is pointed at (index.ts: the remembered endpoint at a start, then each repoint): polled like a
    // manual entry, never saved. A farm the beacons and the sweep cannot reach (another subnet: the owner's Mac on
    // 10.10.16.x, the PRO 6000 on 10.10.17.x, 2026-12-17) was chatted with while the pill said "No server", and no presence
    // ping reached it (the farm counted 0 clients). ponytail: polled at the default /lol/self port; a farm on another
    // httpPort still needs a manual entry. Upgrade path: keep the farm's httpPort with lastEndpoint.
    private inUse: string | null = null;
    private autoScan = true;
    private scanRange: ScanRange | null = null;
    private scanning = false;
    private stopped = false;
    private activeId: string | null = null;   // the farm the fast poll targets
    private timers: NodeJS.Timeout[] = [];
    private reconnectTimer: NodeJS.Timeout | null = null;

    constructor(opts: { manualPeers?: string[]; autoScan?: boolean; scanRange?: ScanRange | null } = {}) {
        super();
        this.manualPeers = opts.manualPeers || [];
        this.autoScan = opts.autoScan !== false;
        this.scanRange = opts.scanRange || this.defaultRange();
    }

    // ---- lifecycle ----
    start(): void {
        this.stopped = false;
        this.startSocket();
        this.pollKnown();
        this.timers.push(setInterval(() => this.pollKnown(), POLL_MS));
        this.timers.push(setInterval(() => this.pollActive(), ACTIVE_POLL_MS));
        this.timers.push(setTimeout(() => this.sweep(), 800));
        this.timers.push(setInterval(() => this.sweep(), SCAN_MS));
        this.timers.push(setInterval(() => this.prune(), 5000));
    }
    stop(): void {
        this.stopped = true; // in-flight sweep/pollKnown/socket-reconnect bail out
        for (const t of this.timers) clearInterval(t as NodeJS.Timeout); // (clears setTimeout handles too)
        this.timers = [];
        if (this.reconnectTimer) { clearTimeout(this.reconnectTimer); this.reconnectTimer = null; }
        if (this.socket) { try { this.socket.close(); } catch { /* ignore */ } this.socket = null; }
    }

    // ---- public controls (wired to IPC) ----
    getManualPeers(): string[] { return this.manualPeers.slice(); }
    getScanRange(): ScanRange | null { return this.scanRange; }
    getAutoScan(): boolean { return this.autoScan; }

    addManualPeer(entry: string): string[] {
        const h = String(entry || '').trim();
        if (h && !this.manualPeers.includes(h)) { this.manualPeers.push(h); this.pollKnown(); }
        this.emitState();
        return this.getManualPeers();
    }
    removeManualPeer(entry: string): string[] {
        this.manualPeers = this.manualPeers.filter((p) => p !== entry);
        this.emitState();
        return this.getManualPeers();
    }
    setAutoScan(on: boolean): boolean {
        this.autoScan = !!on;
        if (this.autoScan) this.sweep();
        this.emitState();
        return this.autoScan;
    }
    setScanRange(r: ScanRange): ScanRange | null {
        if (r && typeof r.base === 'string' && Array.isArray(r.third) && Array.isArray(r.fourth)) {
            const clamp = (n: number) => Math.max(0, Math.min(255, Math.round(Number(n) || 0)));
            this.scanRange = { base: r.base.trim().replace(/\.+$/, ''), third: [clamp(r.third[0]), clamp(r.third[1])], fourth: [clamp(r.fourth[0]), clamp(r.fourth[1])] };
            if (this.autoScan) this.sweep();
        }
        this.emitState();
        return this.scanRange;
    }
    rescan(): void { this.sweep(); }
    /** The farm Open WebUI chats with, as "host" or "host:port" (null: none); polled from now on, never saved. */
    setInUse(entry: string | null): void {
        const e = entry ? String(entry).trim() || null : null;
        if (e === this.inUse) return;
        this.inUse = e;
        if (e && !this.stopped) this.pollKnown();
    }
    // Re-send the current list now (after something outside discovery changed how it reads, e.g.
    // the pinned farm), instead of waiting for the next sighting.
    notify(): void { this.emitState(); }

    // ---- the merged farm list ----
    getFarms(): DiscoveredFarm[] {
        const now = Date.now();
        const out: DiscoveredFarm[] = [];
        for (const [, rec] of this.peers) {
            const age = now - rec.lastSeen;
            out.push({ ...pinAddresses(rec.snap, rec.host), _source: rec.source, _host: rec.host, _lastSeen: rec.lastSeen, _stale: age > STALE_MS });
        }
        // Healthy + non-stale first, then by name.
        out.sort((a, b) => (Number(b.healthy && !b._stale) - Number(a.healthy && !a._stale)) || String(a.name).localeCompare(String(b.name)));
        return out;
    }

    // ---- internals ----
    private localIPv4s(): { address: string; netmask: string }[] {
        const out: { address: string; netmask: string }[] = [];
        for (const list of Object.values(os.networkInterfaces())) {
            for (const i of list || []) if (i.family === 'IPv4' && !i.internal) out.push({ address: i.address, netmask: i.netmask });
        }
        return out;
    }
    private defaultRange(): ScanRange {
        const me = this.localIPv4s()[0];
        if (!me) return { base: '192.168.1', third: [1, 1], fourth: [1, 254] };
        const o = me.address.split('.').map(Number);
        const m = me.netmask.split('.').map(Number);
        const net = o.map((x, i) => x & m[i]);
        const bc = o.map((x, i) => (x & m[i]) | (~m[i] & 255));
        return { base: `${o[0]}.${o[1]}`, third: [net[2], bc[2]], fourth: [Math.max(1, net[3]), Math.min(254, bc[3] || 254)] };
    }
    private parseHost(entry: string): { host: string; port: number } {
        const [host, port] = String(entry).split(':');
        return { host: host.trim(), port: Number(port) || DEFAULT_HTTP_PORT };
    }
    private scanCandidates(): string[] {
        const r = this.scanRange || this.defaultRange();
        const mine = new Set(this.localIPv4s().map((i) => i.address));
        const [t0, t1] = r.third, [f0, f1] = r.fourth;
        const out: string[] = [];
        for (let t = Math.min(t0, t1); t <= Math.max(t0, t1); t++) {
            for (let f = Math.min(f0, f1); f <= Math.max(f0, f1); f++) {
                const ip = `${r.base}.${t}.${f}`;
                if (!mine.has(ip)) out.push(ip);
                if (out.length >= MAX_SCAN_HOSTS) return out;
            }
        }
        return out;
    }

    private fetchSelf(host: string, port: number, timeoutMs: number): Promise<FarmSnapshot | null> {
        return new Promise((resolve) => {
            const req = http.get({ host, port, path: '/lol/self', timeout: timeoutMs }, (res) => {
                if (res.statusCode !== 200) { res.resume(); return resolve(null); }
                let b = '';
                res.on('data', (c) => { b += c; if (b.length > 1_000_000) req.destroy(); });
                res.on('end', () => {
                    try {
                        const s = JSON.parse(b);
                        // A unicast answer always says whether THIS client holds a seat (merge() keeps it over a beacon).
                        if (s && s.capacity && typeof s.capacity === 'object') s.capacity.mine = s.capacity.mine === true;
                        resolve(validSnapshot(s) ? s : null);
                    } catch { resolve(null); }
                });
            });
            req.on('timeout', () => req.destroy());
            req.on('error', () => resolve(null));
        });
    }

    // The host the farm itself advertises (its `endpoint` is built farm-side from
    // its primary LAN address), or null when absent/unparsable.
    private endpointHost(snap: FarmSnapshot): string | null {
        try {
            const u = new URL((snap as { endpoint?: string }).endpoint || '');
            return u.hostname || null;
        } catch { return null; }
    }

    // Which host a beacon is filed under. A beacon fans out on every interface, and on a machine
    // running both client and farm the loopback copies arrive stamped with whatever interface each
    // send used: on the DGX Spark that included Docker's bridge (172.22.0.1), so the farm's host
    // flapped against the real LAN IP every tick and each flap restarted Open WebUI (live
    // 2026-09-03). So a packet from THIS computer is filed under the host it advertises. A packet
    // that crossed the network is filed under the address it came from: one that claimed any host
    // it liked could send this client's chats anywhere, past the LAN included.
    private beaconHost(snap: FarmSnapshot, from: string): string {
        const local = from.startsWith('127.') || this.localIPv4s().some((i) => i.address === from);
        return (local && this.endpointHost(snap)) || from;
    }

    // One sighting of a farm. The same farm is routinely seen under TWO names: the beacon files it
    // under the host it advertises, a manual entry or the sweep under the name the user typed or
    // the address that answered (a hostname like studio.local, a secondary IP). Overwriting the
    // host on every sighting made `_host` alternate every few seconds, every alternation changed
    // the OpenAI URL index.ts hands OWUI, and each change restarted the engine — "Reconnecting…"
    // for ever (docs review SA-3; the Docker-bridge fix below was the same failure). So a record
    // KEEPS its host while that host is still answering, and adopts a new one only once the old
    // one has been quiet for STALE_MS. Another host's sighting only says the farm is alive: its
    // snapshot is not taken, because an id is public (every beacon carries it) and anything repeating
    // one could otherwise mark the farm in use unhealthy or restart Open WebUI at will.
    private merge(snap: FarmSnapshot, host: string, source: PeerRec['source']): void {
        const id = snap.id || `${host}:${snap.proxyPort || ''}`;
        const now = Date.now();
        // Remember which farm a manual entry reaches even when the record keeps another host (a
        // beacon saw it first): prune() must keep a farm the user added, stale or not.
        if (source === 'added') this.manualSeen.set(host, id);
        const prev = this.peers.get(id);
        // `capacity.mine` (multi-user 1.6): the beacon cannot know who asks, so between two 2 s active polls a beacon
        // would erase it every 5 s — and the Computer's background lane would flicker. A beacon keeps the last unicast word.
        const mine = prev && prev.snap.capacity ? prev.snap.capacity.mine : undefined;
        if (snap.capacity && snap.capacity.mine === undefined && typeof mine === 'boolean') snap = { ...snap, capacity: { ...snap.capacity, mine } };
        if (prev && prev.host !== host && now - prev.hostSeen <= STALE_MS) {
            this.peers.set(id, { ...prev, lastSeen: now });
            return;
        }
        this.peers.set(id, { snap, host, lastSeen: now, hostSeen: now, source });
    }

    // Which farm the client is actually using. Set by the main process whenever the
    // active farm changes; null disables the fast poll.
    setActiveFarm(id: string | null): void {
        this.activeId = id;
    }

    // Re-read just the active farm, often. Deliberately separate from pollKnown:
    // sweeping every known farm at 2 s would multiply LAN chatter for farms whose
    // numbers nobody is looking at.
    private async pollActive(): Promise<void> {
        if (this.stopped || !this.activeId) return;
        const rec = this.peers.get(this.activeId);
        if (!rec) return;
        const { host, port } = this.parseHost(`${rec.host}:${rec.snap.httpPort || DEFAULT_HTTP_PORT}`);
        if (!host) return;
        const snap = await this.fetchSelf(host, port, SCAN_TIMEOUT_MS);
        if (!snap || this.stopped) return;                  // staleness is handled by prune()
        this.merge(snap, host, rec.source);
        this.emitState();
    }

    private async pollKnown(): Promise<void> {
        if (this.stopped) return;
        const manualHosts = new Set(this.manualPeers.map((e) => this.parseHost(e).host));
        const targets = new Set<string>([...this.manualPeers, ...this.discovered.keys(), ...(this.inUse ? [this.inUse] : [])]);
        await Promise.all([...targets].map(async (entry) => {
            const { host, port } = this.parseHost(entry);
            if (!host) return;
            const snap = await this.fetchSelf(host, port, SCAN_TIMEOUT_MS);
            if (snap && !this.stopped) {
                if (this.discovered.has(host)) this.discovered.set(host, Date.now());
                this.merge(snap, host, manualHosts.has(host) ? 'added' : 'scan');
                this.emitState();
            }
        }));
    }

    private async sweep(): Promise<void> {
        if (this.scanning || !this.autoScan || this.stopped) return;
        const all = this.scanCandidates();
        if (!all.length) return;
        this.scanning = true; this.emitState();
        const manualHosts = new Set(this.manualPeers.map((e) => this.parseHost(e).host));
        let idx = 0;
        const worker = async () => {
            while (idx < all.length && !this.stopped) {
                const host = all[idx++];
                const snap = await this.fetchSelf(host, DEFAULT_HTTP_PORT, SCAN_TIMEOUT_MS);
                if (snap && !this.stopped) { this.discovered.set(host, Date.now()); this.merge(snap, host, manualHosts.has(host) ? 'added' : 'scan'); this.emitState(); }
            }
        };
        await Promise.all(Array.from({ length: Math.min(SCAN_CONCURRENCY, all.length) }, worker));
        this.scanning = false; this.emitState();
    }

    private startSocket(): void {
        if (this.stopped) return;
        const socket = dgram.createSocket({ type: 'udp4', reuseAddr: true });
        socket.on('error', () => {
            try { socket.close(); } catch { /* ignore */ }
            if (!this.stopped) this.reconnectTimer = setTimeout(() => this.startSocket(), 3000);
        });
        socket.on('message', (msg, rinfo) => {
            if (this.stopped) return;
            let snap: FarmSnapshot;
            try { snap = JSON.parse(msg.toString()); } catch { return; }
            if (!validSnapshot(snap)) return;
            this.merge(snap, this.beaconHost(snap, rinfo.address), 'beacon');
            this.emitState();
        });
        socket.bind(PORT, () => {
            try { socket.addMembership(GROUP); } catch { /* default join may fail */ }
            for (const i of this.localIPv4s()) { try { socket.addMembership(GROUP, i.address); } catch { /* joined */ } }
            console.log(`[discovery] listening ${GROUP}:${PORT} (+ broadcast)`);
        });
        this.socket = socket;
    }

    private prune(): void {
        const now = Date.now();
        for (const [host, ts] of this.discovered) if (now - ts > DISCOVERED_TTL) this.discovered.delete(host);
        const manualIds = new Set<string>();
        for (const e of this.manualPeers) {
            const seen = this.manualSeen.get(this.parseHost(e).host);
            if (seen) manualIds.add(seen);
        }
        for (const [id, rec] of this.peers) {
            if (rec.source === 'added' || manualIds.has(id)) continue;   // keep manually-added even when stale
            if (now - rec.lastSeen > DROP_MS) this.peers.delete(id);
        }
        this.emitState();
    }

    private emitState(): void {
        this.emit('farms', {
            farms: this.getFarms(),
            manualPeers: this.getManualPeers(),
            autoScan: this.autoScan,
            scanRange: this.scanRange,
            scanning: this.scanning,
            selfIps: this.localIPv4s().map((i) => i.address),
        });
    }
}
