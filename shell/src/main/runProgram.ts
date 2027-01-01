// "Let the agent run its code" (docs/plans/VIBE_RUN_PLAN.md step 2, approved by the owner 2026-12-30): one program the
// coding agent wrote, run in a web worker of a closed, hidden window. No disk (the project's files are handed over as a
// list), no network, no other program, a few seconds. The walls are those of the safety review and nothing less
// (docs/research/RUN_SAFETY_2026-12-30.md): each of its attempts is a test that fails if the wall falls (the harness
// scenario k54-run-its-code). Electron comes in as a parameter (type imports only), as in pageCheck.ts.
import * as fs from 'node:fs';
import * as path from 'node:path';
import type { App, BrowserWindow as ElectronBrowserWindow, Session, WebContents } from 'electron';
import { BROUGHT } from './projectsPath';

/** To hand to protocol.registerSchemesAsPrivileged before the app is ready: the closed window's own address. */
export const RUN_SCHEME = { scheme: 'lolrun', privileges: { standard: true, secure: true, supportFetchAPI: true } };
const HOME = 'lolrun://program/';

export const RUN_MS = 10_000;
/** The most a program's window may hold. It holds about 110 MB before the program starts. */
export const RUN_MEMORY_MB = 600;
/** What it may print, for each of its two outputs; the rest is dropped where it is written. */
export const RUN_WORDS = 64 * 1024;
const FILE_MAX = 1024 * 1024;
const FILES_MAX = 8 * 1024 * 1024;
const FILES_COUNT = 2000;

export interface RunRequest {
    /** The project's text files by their path in it, with forward slashes. */
    files: Record<string, string>;
    /** Files that are there and were not handed over (pictures, sounds, too big). */
    others: string[];
    /** What would follow `node`: `['tools/count.js', 'a']`, `['-e', code]`, `['--test']`. */
    argv: string[];
}
export interface RunResult {
    /** done: it ended by itself. time, memory: it was ended. stopped: the person's Stop. broke: its window did not work. */
    ended: 'done' | 'time' | 'memory' | 'stopped' | 'broke';
    code: number;
    out: string;
    err: string;
    /** The files it wrote, and those of the project it deleted, in its own copy: neither is kept. */
    wrote: string[];
    gone: string[];
    tests: { pass: number; fail: number };
}
export interface RunElectron {
    app: Pick<App, 'getAppMetrics'>;
    BrowserWindow: typeof ElectronBrowserWindow;
    session: { fromPartition(partition: string, options?: { cache: boolean }): Session };
}
export interface RunOptions {
    electron: RunElectron;
    /** assets/agent-run/node-like.js: the small part of Node a program finds there. */
    nodeLike: string;
    ms?: number;
    memoryMb?: number;
}

/** The project's files for a program: read here, handed over as text. A link or a junction is never followed, whoever
 *  made it, so nothing outside the folder is read. */
export function projectFiles(dir: string): { files: Record<string, string>; others: string[] } {
    const files: Record<string, string> = Object.create(null);
    const others: string[] = [];
    let total = 0; let count = 0;
    const walk = (at: string, depth: number) => {
        let entries: fs.Dirent[] = [];
        try { entries = fs.readdirSync(path.join(dir, at), { withFileTypes: true }); } catch { return; }
        for (const e of entries) {
            if (count >= FILES_COUNT) return;
            const rel = at ? `${at}/${e.name}` : e.name;
            if (e.isSymbolicLink()) continue;
            if (e.isDirectory()) { if (e.name !== '.git' && !BROUGHT.includes(e.name) && depth < 8) walk(rel, depth + 1); continue; }
            if (!e.isFile()) continue;
            count += 1;
            let text: string | null = null;
            try {
                const { size } = fs.lstatSync(path.join(dir, rel));
                if (size <= FILE_MAX && total + size <= FILES_MAX) {
                    const buf = fs.readFileSync(path.join(dir, rel));
                    const t = buf.toString('utf8');
                    if (Buffer.from(t, 'utf8').equals(buf)) { text = t; total += size; }
                }
            } catch { /* gone meanwhile, or not ours to read */ }
            if (text === null) others.push(rel); else files[rel] = text;
        }
    };
    walk('', 0);
    return { files, others };
}

/** PURE: what the agent asked to run (the tool `run`, studio.ts RUN_JS) → what follows `node`, or the sentence that says
 *  what is wrong. dsh checks no argument of a tool of ours, so all of it is checked here. `rel`: a path as the project
 *  sees it (studio.ts relPath). */
export function runArgv(a: unknown, rel: (p: string) => string): string[] | { why: string } {
    const o = (a && typeof a === 'object' ? a : {}) as Record<string, unknown>;
    const file = typeof o.file === 'string' ? o.file.trim() : '';
    const code = typeof o.code === 'string' ? o.code : '';
    const args = Array.isArray(o.args) ? o.args.slice(0, 50).map((x) => String(x).slice(0, 2000)) : [];
    if (code.length > 100_000) return { why: 'That code is too long to try as a few lines: write it to a file, then run the file.' };
    if (code.trim()) return ['-e', code];
    let at = '';
    if (file) {
        at = path.posix.normalize(rel(file).replace(/\\/g, '/'));
        if (path.isAbsolute(at) || /^[a-z]:/i.test(at) || at.startsWith('..')) return { why: `Only a file of this project can be run (${file} is outside).` };
        if (!/\.[cm]?js$/i.test(at)) return { why: `${file} is not a program that can be run here: only JavaScript is (.js, .mjs, .cjs). A page is seen in the Preview, by the person.` };
    }
    if (o.tests === true) return ['--test', ...(at ? [at] : [])];
    if (at) return [at, ...args];
    return { why: 'Nothing to run: give `tests: true`, a `file` of the project, or some `code`.' };
}

const WORDS_HEAD = 1500; const WORDS_TAIL = 2500;
/** PURE: what the agent is told of a run: whether it went well, and what was printed, a few thousand characters of it. */
export function runWords(r: RunResult, o: { ms?: number; memoryMb?: number } = {}): { ok: boolean; text: string } {
    const cut = (s: string) => (s.length <= WORDS_HEAD + WORDS_TAIL ? s : `${s.slice(0, WORDS_HEAD)}\n… (${s.length - WORDS_HEAD - WORDS_TAIL} characters left out) …\n${s.slice(-WORDS_TAIL)}`);
    const said = cut([r.out.trimEnd(), r.err.trimEnd()].filter(Boolean).join('\n'));
    const files = (r.wrote.length ? `\n(It wrote ${r.wrote.join(', ')}. A run keeps no file: make with write what the project needs.)` : '')
        + (r.gone.length ? `\n(It deleted ${r.gone.join(', ')} in its own copy only: the project still has it, and a run cannot delete it. If it is there for nothing, say so to the person.)` : '');
    const printed = said ? `\n${said}` : '\n(It printed nothing.)';
    if (r.ended === 'done') return r.code === 0 ? { ok: true, text: (said || '(It ended well and printed nothing.)') + files } : { ok: false, text: `The program ended with code ${r.code}.${printed}${files}` };
    if (r.ended === 'time') return { ok: false, text: `The program was stopped after ${Math.round((o.ms ?? RUN_MS) / 1000)} seconds: a loop that does not end, or something it waits for that never comes. What it had printed:${printed}` };
    if (r.ended === 'memory') return { ok: false, text: `The program was stopped: it took more than ${o.memoryMb ?? RUN_MEMORY_MB} MB of memory.` };
    if (r.ended === 'stopped') return { ok: false, text: 'The run was stopped.' };
    return { ok: false, text: `The program could not be run.${said ? printed : ''}` };
}

/** Nothing else than the empty page: no address, no frame, no plugin; code only from the page's own blobs. */
const POLICY = "default-src 'none'; script-src 'unsafe-eval' blob:; worker-src blob:; style-src 'unsafe-inline'; form-action 'none'; base-uri 'none'";
/** WebRTC and WebTransport go round onBeforeRequest, and print() opens the system's dialog from the main process. */
const TAKE_AWAY = 'window.print = function () {}; for (const n of Object.getOwnPropertyNames(window)) { if (/^(webkit)?RTC|^WebTransport/.test(n)) delete window[n]; }';
/** Taken from the worker before a word of the program is read. (A worker it starts has them again: there the policy, the
 *  cancelled requests and the empty storage hold.) */
const WORKER_TAKE_AWAY = "for (const k of ['WebTransport', 'BroadcastChannel', 'indexedDB', 'caches']) { try { delete globalThis[k]; } catch {} }";
// One in-memory partition (no "persist:"), emptied before each run: nothing of the person's, nothing of the run before.
const PARTITION = 'lol-run';
const closedSessions = new WeakSet<Session>();

function closeSession(ses: Session): void {
    if (closedSessions.has(ses)) return;
    closedSessions.add(ses);
    ses.protocol.handle('lolrun', () => new Response('<!doctype html><meta charset="utf-8"><body></body>', {
        headers: { 'content-type': 'text/html', 'content-security-policy': POLICY, 'x-dns-prefetch-control': 'off' },
    }));
    ses.webRequest.onBeforeRequest((d, cb) => cb({ cancel: !(d.url === HOME || d.url === 'about:blank' || d.url.startsWith(`blob:${HOME}`)) }));
    ses.setPermissionRequestHandler((_wc, _perm, cb) => cb(false));
    ses.setPermissionCheckHandler(() => false);
    ses.setDevicePermissionHandler(() => false);
    ses.on('will-download', (e) => e.preventDefault());
}

const OPEN_MS = 20_000;
const within = <T>(p: Promise<T>, ms: number): Promise<T> => {
    let t: NodeJS.Timeout;
    return Promise.race([p, new Promise<T>((_r, no) => { t = setTimeout(() => no(new Error('no answer')), ms); })]).finally(() => clearTimeout(t));
};

/** The page's side: starts the worker, keeps what it says (never more than `most`), and answers once, in JSON. */
const PAGE = `(source, ms, most) => new Promise((answer) => {
    const said = { out: '', err: '' }; let over = false;
    const end = (r) => { if (over) return; over = true; clearTimeout(t); try { w.terminate(); } catch {} answer(JSON.stringify({ ...r, ...said })); };
    const w = new Worker(URL.createObjectURL(new Blob([source], { type: 'text/javascript' })));
    const t = setTimeout(() => end({ ended: 'time' }), ms);
    w.onmessage = ({ data }) => {
        if (over || !data || typeof data !== 'object') return;
        for (const k of ['out', 'err']) if (typeof data[k] === 'string') said[k] = (said[k] + data[k]).slice(0, most);
        if (typeof data.end === 'string') end({ ended: 'done', end: data.end.slice(0, 200000) });
    };
    w.onerror = (e) => { e.preventDefault(); said.err = (said.err + String(e.message)).slice(0, most); end({ ended: 'broke' }); };
})`;

/** PURE: what the window answered, taken for what it is, words from a program nobody checked: each value's type and
 *  size is made here. */
export function readAnswer(raw: unknown): RunResult {
    const obj = (v: unknown): Record<string, unknown> => { try { const o = typeof v === 'string' && v.length < 4_000_000 ? JSON.parse(v) : null; return o && typeof o === 'object' ? o : {}; } catch { return {}; } };
    const a = obj(raw); const e = obj(a.end);
    const words = (v: unknown) => (typeof v === 'string' ? v.slice(0, RUN_WORDS) : '');
    const names = (v: unknown) => (Array.isArray(v) ? v.filter((x) => typeof x === 'string').slice(0, 20).map((x) => (x as string).slice(0, 200)) : []);
    const count = (v: unknown) => (Number.isInteger(v) && (v as number) >= 0 ? Math.min(v as number, 1e6) : 0);
    const ended = a.ended === 'done' || a.ended === 'time' ? a.ended : 'broke';
    return {
        ended, out: words(a.out), err: words(a.err),
        code: ended === 'done' && Number.isInteger(e.code) ? Math.max(0, Math.min(255, e.code as number)) : 1,
        wrote: names(e.wrote), gone: names(e.gone),
        tests: { pass: count(e.pass), fail: count(e.fail) },
    };
}

/** Runs programs one at a time, each in a window of its own that is destroyed with it. */
export function createProgramRunner(o: RunOptions): { run(q: RunRequest, signal?: AbortSignal): Promise<RunResult> } {
    const ms = o.ms ?? RUN_MS; const memoryMb = o.memoryMb ?? RUN_MEMORY_MB;
    const none = (ended: RunResult['ended'], err = ''): RunResult => ({ ended, code: 1, out: '', err, wrote: [], gone: [], tests: { pass: 0, fail: 0 } });
    let last: Promise<unknown> = Promise.resolve();

    async function runOne(q: RunRequest, signal?: AbortSignal): Promise<RunResult> {
        if (signal?.aborted) return none('stopped');
        const ses = o.electron.session.fromPartition(PARTITION, { cache: false });
        closeSession(ses);
        // A proxy where nobody answers, for this computer's own addresses too: the wall behind the cancelled requests.
        await ses.setProxy({ mode: 'fixed_servers', proxyRules: 'http://127.0.0.1:9', proxyBypassRules: '<-loopback>' });
        await ses.clearStorageData(); await ses.clearCache();
        const win = new o.electron.BrowserWindow({
            show: false, width: 640, height: 400,
            webPreferences: { session: ses, sandbox: true, contextIsolation: true, nodeIntegration: false, backgroundThrottling: false, disableDialogs: true },
        });
        const wc: WebContents = win.webContents;
        let finish: (r: RunResult) => void = () => {};
        const ended = new Promise<RunResult>((r) => { finish = r; });
        const onAbort = () => finish(none('stopped'));
        signal?.addEventListener('abort', onAbort);
        wc.on('render-process-gone', () => finish(none('broke')));
        // Chromium gives a page no limit of memory below the computer's own: measured from here, and ended over the limit.
        // ponytail: a look each 100 ms; a program can go past it between two looks, for that long.
        const watch = setInterval(() => {
            let pid = 0; try { pid = wc.getOSProcessId(); } catch { return; }
            const m = pid ? o.electron.app.getAppMetrics().find((x) => x.pid === pid) : undefined;
            if (m && Math.max(m.memory.workingSetSize, m.memory.privateBytes ?? 0) / 1024 > memoryMb) finish(none('memory'));
        }, 100);
        let cap: NodeJS.Timeout | undefined;
        // Each step that opens the window: long for a slow computer (3 to 5 s were too short on a busy Mac, 2026-12-31), and a Stop ends it at once.
        const step = <T>(p: Promise<T>): Promise<T> => within(Promise.race([p, ended.then((r): never => { throw new Error(r.ended); })]), OPEN_MS);
        try {
            // The window has no renderer before its first load: about:blank first, then what each document loses.
            await step(wc.loadURL('about:blank'));
            wc.debugger.attach('1.3');
            await step(wc.debugger.sendCommand('Page.enable'));
            await step(wc.debugger.sendCommand('Page.addScriptToEvaluateOnNewDocument', { source: TAKE_AWAY }));
            wc.setWebRTCIPHandlingPolicy('disable_non_proxied_udp');
            wc.setAudioMuted(true);
            wc.setWindowOpenHandler(() => ({ action: 'deny' }));
            wc.on('will-navigate', (e) => e.preventDefault());
            wc.on('will-frame-navigate', (e) => e.preventDefault());
            await step(wc.loadURL(HOME));
            const program = `${WORKER_TAKE_AWAY}\n${o.nodeLike}\nnodeLike(${JSON.stringify({ ...q, most: RUN_WORDS })});`;
            // The page's own clock ends a program; this one ends a page that does not answer.
            cap = setTimeout(() => finish(none('time')), ms + 3000);
            wc.executeJavaScript(`(${PAGE})(${JSON.stringify(program)}, ${ms}, ${RUN_WORDS})`, true)
                .then((r) => finish(readAnswer(r)), (e) => finish(none('broke', String((e as Error)?.message || e))));
            return await ended;
        } catch (e) {
            return none(signal?.aborted ? 'stopped' : 'broke', String((e as Error)?.message || e));
        } finally {
            clearInterval(watch); clearTimeout(cap);
            signal?.removeEventListener('abort', onAbort);
            // destroy() alone may leave a worker in a loop behind: its process is ended first.
            try { wc.forcefullyCrashRenderer(); } catch { /* already gone */ }
            try { win.destroy(); } catch { /* already gone */ }
        }
    }

    return {
        run(q, signal) {
            const next = last.then(() => runOne(q, signal)).catch((e) => none('broke', String((e as Error)?.message || e)));
            last = next;
            return next;
        },
    };
}
