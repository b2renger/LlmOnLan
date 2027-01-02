// VIBE_PAGE_ERRORS_PLAN (approved by the owner 2026-12-08): after a LOL Vibe reply that changed files, the project's
// page runs once in a small hidden window that reaches nothing outside the project, and what goes wrong is collected.
// The person sees it under the reply and decides whether to send it to the coding agent ("Try to fix the errors"):
// nothing goes back to the agent by itself. The bench's "draws" check runs this same code (docs/spike/ide), so what is
// measured is what ships. Electron comes in as a parameter (type imports only), as capture.ts and pageWindow.ts do.
import { PAGE_GRAPHS_PATH } from './pageGraphs';
import type { BrowserWindow as ElectronBrowserWindow, Session, WebContents } from 'electron';

/** What one run of a page found. `outside` set means the page was not checked (it loads code from the internet). */
export interface PageCheck {
    /** Each error on one line: "<file>:<line>: <message>", or the message alone. */
    errors: string[];
    /** The host a page loads code from (a script, a module, a frame): without it the page would throw errors it does
     *  not have, so it is not checked. */
    outside: string | null;
    /** A data request outside the project (the farm, a socket, the web) was cancelled: that part did not run. */
    reached: boolean;
    /** Where those requests went (host:port), the first three: the note names them. */
    reachedHosts: string[];
    /** The page did not answer in time (a loop at load, or one that holds its renderer). */
    stalled: boolean;
    /** The computer's graphics program had stopped, and the browser refused 3D to every page for a while: the page was not checked. */
    no3d?: boolean;
    /** A 2D canvas was given a value that is not a number (watchDrawings): it then draws nothing, or stays where it was, and the browser says
     *  nothing. `at`: "sketch.js:24", '' when no file of the project could be named. `moved`: a translate, a rotate or a scale. */
    lost?: { at: string; moved: boolean };
}

/**
 * Put in the page before its own scripts, in the check's window only, never in the page a person sees (VIBE_P5_PLAN step 2): each call of a 2D
 * canvas that draws or moves is looked at, then made as it was asked. `window.__lolLost()` gives the first one that was given a value which is
 * not a number, and its stack: only when that canvas was still given one in the last second it drew, or drew at once and no more. (A page whose first
 * picture alone has no time yet, or no size, is a page that works.) A drawing may also wait for the mouse: after 2.5 s, and only when there is such a
 * value, the mouse is said to have moved over that canvas, once. Sent as its own text: it uses nothing from outside itself.
 */
export function watchDrawings(): void {
    // Which of its arguments must be numbers: from, to. An argument left out is the browser's own error, seen in the console.
    const NUMBERS: Record<string, [number, number]> = {
        arc: [0, 5], arcTo: [0, 5], ellipse: [0, 7], rect: [0, 4], roundRect: [0, 4], fillRect: [0, 4], strokeRect: [0, 4], moveTo: [0, 2], lineTo: [0, 2],
        quadraticCurveTo: [0, 4], bezierCurveTo: [0, 6], fillText: [1, 3], strokeText: [1, 3], drawImage: [1, 9], translate: [0, 2], rotate: [0, 1], scale: [0, 2], transform: [0, 6],
    };
    const MOVES = ['translate', 'rotate', 'scale', 'transform'];
    const drew = new WeakMap<object, number>(); const bad: { what: object; name: string; stack: string; tick: number }[] = [];
    const now = () => bad.find((x) => (drew.get(x.what) as number) - x.tick <= 4);
    let tick = 0; setInterval(() => {
        tick += 1; const b = tick === 10 && now(); if (!b) return;
        const canvas = (b.what as CanvasRenderingContext2D).canvas; const over = canvas && canvas.isConnected ? canvas : document; const where = { bubbles: true, clientX: innerWidth / 2, clientY: innerHeight / 2 };
        over.dispatchEvent(new PointerEvent('pointermove', where)); over.dispatchEvent(new MouseEvent('mousemove', where));
    }, 250);
    for (const C of [CanvasRenderingContext2D, OffscreenCanvasRenderingContext2D, Path2D]) {
        const proto = C.prototype as unknown as Record<string, (...a: unknown[]) => unknown>;
        for (const [name, [from, to]] of Object.entries(NUMBERS)) {
            const real = proto[name]; if (typeof real !== 'function') continue;
            proto[name] = function (this: object, ...a: unknown[]) {
                const what = C === Path2D ? C : this; drew.set(what, tick);
                for (let i = from; i < to && i < a.length; i += 1) {
                    const v = a[i]; if (typeof v === 'number' ? v === v : !Number.isNaN(Number(v))) continue;
                    const had = bad.find((b) => b.what === what && b.name === name); if (had) { had.tick = tick; break; }
                    if (bad.length > 99) break;
                    const deep = Error.stackTraceLimit; Error.stackTraceLimit = 50; bad.push({ what, name, stack: String(new Error().stack), tick }); Error.stackTraceLimit = deep;
                    break;
                }
                return real.apply(this, a);
            };
        }
    }
    Object.defineProperty(window, '__lolLost', { value: () => { const b = now(); return b ? { stack: b.stack, moved: MOVES.includes(b.name) } : null; } });
}

/** PURE: the line of the project's own code in a stack: not a library's (vendor/, lib/, *.min.js, p5.js, and LlmOnLan's own lol-*.mjs), unless there is nothing else. */
export function lineOf(stack: string, origin: string): string {
    const at = [...stack.matchAll(/(https?:\/\/[^\s()]+):(\d+):\d+/g)].map((m) => sourceOf(m[1], origin, Number(m[2]))).filter(Boolean);
    return at.find((l) => !/^(vendor|libs?|libraries)\/|\.min\.m?js:|(^|\/)p5(\.\w+)*\.js:|^lol-[\w-]+\.mjs:/.test(l)) || at[0] || '';
}

export interface PageCheckElectron {
    BrowserWindow: typeof ElectronBrowserWindow;
    session: { fromPartition(partition: string, options?: { cache: boolean }): Session };
}

export interface PageCheckOptions {
    electron: PageCheckElectron;
    signal?: AbortSignal;
    /** How long the page runs after it loaded (ms). */
    settleMs?: number;
    /** The most a page may take to load (ms): one that never finishes is ended here. */
    capMs?: number;
    /** The most each step before the page may take (ms). */
    stepMs?: number;
}

const SETTLE_MS = 4000;
const CAP_MS = 10000;
/** How long a page that ran may take to answer: a heavy 3D page on a small computer takes its time, a loop never answers. */
const ANSWER_MS = 3000;
/** How long a film (lol-motion.mjs) may take to look at itself. It says its faults shot by shot: 1 to 3 s for the agent's films on a fast computer, 6 to 15
 *  on one four times slower, where the check had stopped listening after 4 and the last shots' faults were never said (2027-01-02). */
const FILM_MS = 30000;
const FILM_LOOKED = 'Promise.resolve(window.lolFilm.checked).then(() => 0, () => 0).then(() => new Promise((r) => setTimeout(r, 0)))';   // its last fault is said from a timer
const MAX_TEXT = 2000;
// One in-memory partition (no "persist:"), cleared before each run: no cookie or storage of the person's, and no new
// session per run kept alive in memory.
const PARTITION = 'lol-pagecheck';
/** What a cancelled data request leaves in the console. Dropped when the check cancelled one (they are the check's). */
const NETWORK_NOISE = /violates the (document's|worker's|following) Content Security Policy|Failed to fetch|NetworkError|ERR_BLOCKED_BY_CLIENT|ERR_FAILED|WebSocket connection to .* failed|Load failed/i;
const guarded = new WeakSet<Session>();
/** WebTransport goes round onBeforeRequest as WebRTC does, from a worker too (RUN_SAFETY 2026-12-30: a page sent packets out
 *  through it): this policy closes it in every worker, and a page has its name taken away besides (below). A page's own data
 *  request is then refused by the policy before the cancelling sees it: the refusal is read instead. ("http:" in a policy
 *  lets https through too, so nothing less than 'self' does it.) */
export const INSIDE = "connect-src 'self' data: blob:";
/** PURE: the host our policy refused, from the console's line about it; null for any other line (a page's own policy too). */
export function refusedHost(line: string): string | null {
    if (!line.includes(INSIDE)) return null;
    const at = /'((?:https?|wss?):[^']+)'/.exec(line);
    try { return at ? new URL(at[1]).host : ''; } catch { return ''; }
}

/** Where a console line came from, as a path in the project ("sketch.js:12"), or '' for the page itself. */
export function sourceOf(sourceId: string, origin: string, line: number): string {
    let rel = '';
    try {
        const u = new URL(sourceId);
        if (u.origin === origin) rel = decodeURIComponent(u.pathname).replace(/^\/+/, '') || 'index.html';
    } catch { /* not a URL: no file named */ }
    return rel ? `${rel}${line > 0 ? `:${line}` : ''}` : '';
}

/**
 * PURE: the result from what a run saw. Console errors are kept in order, the same line once; "Failed to load
 * resource" lines are left to the 404 list (they repeat it); the network errors a cancelled request causes are the
 * check's own, dropped when one was cancelled. A value that is not a number is not said then either: it may be the data that did not come.
 */
export function summarise(seen: { consoleErrors: string[]; notFound: string[]; failures: string[]; outsideCode: string | null; reached: boolean; reachedHosts?: string[]; stalled: boolean; lost?: PageCheck['lost'] }): PageCheck {
    const reachedHosts = (seen.reachedHosts || []).slice(0, 3);
    if (seen.outsideCode) return { errors: [], outside: seen.outsideCode, reached: seen.reached, reachedHosts, stalled: false };
    // Chromium's own words (webgl_rendering_context_base.cc), logged by three.js. What the page throws after them comes of it: no error of the page's.
    if (seen.consoleErrors.some((c) => /caused context loss and was blocked/i.test(c))) return { errors: [], outside: null, reached: seen.reached, reachedHosts, stalled: false, no3d: true };
    const out: string[] = [];
    const add = (s: string) => { const line = s.replace(/\s+/g, ' ').trim(); if (line && !out.includes(line)) out.push(line); };
    for (const c of seen.consoleErrors) {
        if (/Failed to load resource/i.test(c)) continue;
        if (seen.reached && NETWORK_NOISE.test(c)) continue;
        // A message of several lines (a shader's compile log: "ERROR: 0:13: …" then "  at: <the line>") is one error per
        // line, each continuation ("at: …") kept with the line before it.
        const lines: string[] = [];
        for (const l of c.split(/\r?\n/)) {
            if (/^\s*at:/.test(l) && lines.length) lines[lines.length - 1] += ` — ${l.trim()}`;
            else if (l.trim()) lines.push(l);
        }
        lines.forEach(add);
    }
    for (const n of seen.notFound) add(`${n}: not found (404)`);
    for (const f of seen.failures) add(f);
    let total = 0;
    const capped = out.filter((l) => (total += l.length) <= MAX_TEXT);
    return { errors: capped, outside: null, reached: seen.reached, reachedHosts, stalled: seen.stalled, ...(seen.lost && !seen.reached ? { lost: seen.lost } : {}) };
}

/**
 * Run the page at `url` (a project's loopback Preview address) once, hidden, and say what went wrong. Resolves null
 * when the run was cancelled (a new turn, the app closing) or could not start.
 */
export async function checkPage(url: string, o: PageCheckOptions): Promise<PageCheck | null> {
    let origin: string;
    try { origin = new URL(url).origin; } catch { return null; }
    if (o.signal?.aborted) return null;
    const ses = o.electron.session.fromPartition(PARTITION, { cache: false });
    const within = <T>(p: Promise<T>, ms: number): Promise<T> => Promise.race([p, new Promise<T>((_r, no) => setTimeout(() => no(new Error('no answer')), ms))]);
    const step = o.stepMs ?? CAP_MS;
    try { await within(ses.clearStorageData(), step); await within(ses.clearCache(), step); } catch { /* a fresh partition has nothing to clear; each project has an origin of its own besides */ }

    const consoleErrors: string[] = [];
    const notFound: string[] = [];
    const failures: string[] = [];
    let outsideCode: string | null = null;
    let reached = false;
    const reachedHosts: string[] = [];
    let stalled = false;
    let lost: PageCheck['lost'];

    // What the run must never start on its own: every request whose origin (scheme, host AND port) is not the
    // project's is cancelled. The farm on this machine (127.0.0.1:4000) is another origin than the Preview's port.
    ses.webRequest.onBeforeRequest((d, cb) => {
        let u: URL | null = null;
        try { u = new URL(d.url); } catch { /* cancelled below */ }
        // Nor a graph of the Computer, which the page asks at the project's own address (pageGraphs.ts): it would ask the
        // person, or take their place on the farm, for a page nobody sees.
        if (u && u.origin === origin && u.pathname === PAGE_GRAPHS_PATH) { reached = true; if (!reachedHosts.includes('the Computer')) reachedHosts.push('the Computer'); cb({ cancel: true }); return; }
        if (u && (u.origin === origin || u.protocol === 'data:' || u.protocol === 'blob:' || u.protocol === 'devtools:' || u.href === 'about:blank')) { cb({}); return; }
        const code = d.resourceType === 'script' || d.resourceType === 'subFrame' || d.resourceType === 'object';
        if (code && !outsideCode) outsideCode = (u && u.host) || d.url.slice(0, 80);
        // A web font or a stylesheet is only the look: no code waits for it, so cancelling it hides no error and is
        // not worth a note (2026-12-09: a Google font alone gave every page "that part was not run").
        const look = d.resourceType === 'stylesheet' || d.resourceType === 'font';
        if (!code && !look) {
            reached = true;
            const host = (u && u.host) || d.url.slice(0, 80);
            if (!reachedHosts.includes(host)) reachedHosts.push(host);
        }
        cb({ cancel: true });
    });
    ses.webRequest.onHeadersReceived((d, cb) => cb({ responseHeaders: { ...d.responseHeaders, 'Content-Security-Policy': [
        ...Object.entries(d.responseHeaders || {}).filter(([k]) => k.toLowerCase() === 'content-security-policy').flatMap(([, v]) => v), INSIDE] } }));
    ses.webRequest.onCompleted((d) => {
        if (d.statusCode !== 404) return;
        try {
            const u = new URL(d.url);
            // A film's table that is not on this computer (a film from somebody else): the film says it to the person, and the agent has nothing to correct.
            if (u.origin === origin && u.pathname !== '/favicon.ico' && !u.pathname.startsWith('/lol-table/')) notFound.push(decodeURIComponent(u.pathname).replace(/^\/+/, ''));
        } catch { /* not a page request */ }
    });
    ses.setPermissionRequestHandler((_wc, _perm, cb) => cb(false));
    ses.setPermissionCheckHandler(() => false);
    ses.setDevicePermissionHandler(() => false);
    if (!guarded.has(ses)) {
        // Session events add up (unlike the handlers above, which replace): once per session.
        guarded.add(ses);
        ses.on('select-serial-port', (e, _ports, _wc, cb) => { e.preventDefault(); cb(''); });
        ses.on('select-hid-device', (e, _details, cb) => { e.preventDefault(); cb(); });
        ses.on('select-usb-device', (e, _details, cb) => { e.preventDefault(); cb(); });
        ses.on('will-download', (e, item) => { e.preventDefault(); try { item.cancel(); } catch { /* already gone */ } });
    }

    // Small: a full-screen raymarcher must not stall the GPU the visible app shares on a school laptop.
    const win = new o.electron.BrowserWindow({
        show: false, width: 640, height: 400,
        // disableDialogs: a page's alert(), confirm(), prompt() would show on the person's screen from a hidden window
        // (and a blocking alert would read as a loop); they return at once instead.
        // offscreen: in a window that is never shown, a page that draws gets two or three frames a second, so a game or a sketch
        // was checked on its first instants only; drawn in memory, it gets its sixty (2026-12-31; k32's late error).
        webPreferences: { session: ses, sandbox: true, contextIsolation: true, nodeIntegration: false, backgroundThrottling: false, disableDialogs: true, offscreen: true },
    });
    const wc: WebContents = win.webContents;
    // A page's print() opens the system's print dialog from the MAIN process and holds it: the run never ended
    // (checked 2026-12-08, a page calling print() at load). Every document the check opens gets a print() that does
    // nothing, before any of its own scripts (Chromium's Page.addScriptToEvaluateOnNewDocument). Without that, no check.
    // The window has no renderer before its first load, and a command sent then never answers: about:blank first, and
    // every step of this setup bounded, so the check can never hold the app. By CAP_MS: with 3 s, a busy computer never looked at 40 pages of 659, and said nothing (2027-01-02).
    // WebRTC goes round onBeforeRequest: a STUN packet or a TURN connection is not a request it sees (review 2026-12-16:
    // a page here sent both). This window has no preload, so the same script takes RTCPeerConnection and its kin away in
    // every frame, a fresh iframe's too, as the preload does for every frame but the app's own (STRIP_WEBRTC); and the
    // main window's policy keeps UDP off besides. A page that uses WebRTC is then told so, as in its Preview.
    const NO_PRINT_NO_RTC = 'window.print = function () {}; for (const n of Object.getOwnPropertyNames(window)) { if (/^(webkit)?RTC|^WebTransport/.test(n)) delete window[n]; }';
    try {
        await within(wc.loadURL('about:blank'), step);
        wc.debugger.attach('1.3');
        await within(wc.debugger.sendCommand('Page.enable'), step);
        await within(wc.debugger.sendCommand('Page.addScriptToEvaluateOnNewDocument', { source: NO_PRINT_NO_RTC }), step);
        // In a script of its own: a fault in it never takes the one above away.
        await within(wc.debugger.sendCommand('Page.addScriptToEvaluateOnNewDocument', { source: `(${watchDrawings})();` }), step);
    } catch (e) {
        console.warn('[pagecheck] its window did not open, so the page was not looked at:', (e as Error).message);
        try { win.destroy(); } catch { /* already gone */ }
        return null;
    }
    wc.setWebRTCIPHandlingPolicy('disable_non_proxied_udp');
    wc.setAudioMuted(true);
    wc.setWindowOpenHandler(() => ({ action: 'deny' }));
    wc.on('will-navigate', (e) => e.preventDefault());
    wc.on('select-bluetooth-device', (e, _devices, cb) => { e.preventDefault(); cb(''); });

    let done = false;
    wc.on('console-message', (e) => {
        if (done || e.level !== 'error') return;
        const refused = refusedHost(e.message);
        if (refused !== null) { reached = true; if (refused && !reachedHosts.includes(refused)) reachedHosts.push(refused); return; }
        // A shader's compile log names its own lines ("ERROR: 0:13:"); where the page printed it says nothing.
        const where = /^ERROR: \d+:\d+:/.test(e.message) ? '' : sourceOf(e.sourceId || '', origin, e.lineNumber || 0);
        consoleErrors.push(where ? `${where}: ${e.message}` : e.message);
    });
    wc.on('did-fail-load', (_e, code, desc, failedUrl, isMain) => {
        if (done || !isMain || code === -3) return;   // -3: aborted (our own stop)
        failures.push(`the page did not load (${desc || code}): ${failedUrl}`);
    });
    wc.on('render-process-gone', (_e, d) => { if (!done) failures.push(`the page's process ended (${d.reason})`); });

    const result = await new Promise<PageCheck | null>((resolve) => {
        let settle: NodeJS.Timeout | null = null;
        const end = (cancelled: boolean) => {
            if (done) return;
            done = true;
            if (settle) clearTimeout(settle);
            clearTimeout(cap);
            o.signal?.removeEventListener('abort', onAbort);
            // A renderer stuck in a loop may not go with destroy() alone: end it first.
            if (stalled) { try { wc.forcefullyCrashRenderer(); } catch { /* already gone */ } }
            try { win.destroy(); } catch { /* already gone */ }
            resolve(cancelled ? null : summarise({ consoleErrors, notFound, failures, outsideCode, reached, reachedHosts, stalled, lost }));
        };
        const onAbort = () => end(true);
        o.signal?.addEventListener('abort', onAbort);
        // Never finished loading by the cap: a loop at load, most often. A page that did load is judged by its answer, not by this clock.
        const cap = setTimeout(() => { stalled = true; end(false); }, o.capMs ?? CAP_MS);
        wc.once('did-finish-load', () => {
            clearTimeout(cap);
            settle = setTimeout(async () => {
                // Still answering? A loop after the load holds the renderer: one tiny script that never returns says so. It brings back what a canvas said nothing of.
                const answer = (code: string, ms: number): Promise<any> => Promise.race([       // undefined: no answer in time
                    wc.executeJavaScript(code, true).then((v) => v ?? null, () => null),
                    new Promise<undefined>((r) => setTimeout(() => r(undefined), ms)),
                ]);
                const film = await answer('!!window.lolFilm', ANSWER_MS);
                if (film) await answer(FILM_LOOKED, FILM_MS);
                const l = film === undefined ? undefined : await answer('__lolLost()', ANSWER_MS);
                if (l) lost = { at: lineOf(String(l.stack), origin), moved: !!l.moved };
                if (l === undefined) stalled = true;
                end(false);
            }, o.settleMs ?? SETTLE_MS);
        });
        wc.loadURL(url).catch(() => { /* did-fail-load says why */ });
    });
    return result;
}
