'use strict';
// The harness preload exposes EXACTLY the shape the shell's preload gives LOL Chat and nothing
// else: window.lol.getBlenderConnection() → {url, apiKey} | null (h0-no-real-lol asserts the key
// list). The value comes from <userData>/blender.json, which h.blender.set() writes.
const { contextBridge, ipcRenderer } = require('electron');

// S0 kickoff: the additive `projects` property, in the SAME shape as shell/src/preload/index.ts
// (studio plan 3.8.5) — thin ipcRenderer.invoke wrappers, no event channels, no watcher. It is
// present only when main.cjs wired the real API (build/main/projects.js exists); its ABSENCE is
// exactly what an un-upgraded client looks like, which app.projects must degrade to (memory).
const HAS_PROJECTS = process.argv.includes('--lol-projects=1');
const OPS = [
    'root', 'list', 'create', 'meta', 'update', 'forget', 'listFiles', 'read', 'readBinary',
    'write', 'writeBinary', 'remove', 'reveal', 'open', 'path',
];
const projects = {};
for (const op of OPS) projects[op] = (...args) => ipcRenderer.invoke(`lol:projects:${op}`, ...args);

// K7 (addendum KG): the additive `debugLog` property, the SAME shape as shell/src/preload/index.ts,
// present only when main.cjs wired the real writer (build/main/debugLog.js exists).
const HAS_DEBUGLOG = process.argv.includes('--lol-debuglog=1');
const debugLog = {};
for (const op of ['start', 'append', 'stop', 'mark', 'reveal', 'status']) debugLog[op] = (...args) => ipcRenderer.invoke(`lol:debugLog:${op}`, ...args);

// The computer's language, by an argument as in the app; English unless LOL_HARNESS_LANGUAGE says another.
const api = { getBlenderConnection: () => ipcRenderer.invoke('harness:blender'), language: (process.argv.find((a) => a.startsWith('--lol-language=')) || '').slice('--lol-language='.length) };
if (HAS_PROJECTS) api.projects = projects;
if (HAS_DEBUGLOG) api.debugLog = debugLog;
// Ecosystem plan v2 §4.2: the additive `io` property (the Fetch box), present only when main.cjs wired
// the real io.js (build/main/io.js exists).
if (process.argv.includes('--lol-io=1')) api.io = {
    get: (url, opts) => ipcRenderer.invoke('lol:io:fetch', url, opts),
    send: (req) => ipcRenderer.invoke('lol:io:send', req),
    arm: (on) => ipcRenderer.invoke('lol:io:arm', on),
    armed: () => ipcRenderer.invoke('lol:io:armed'),
    panic: () => ipcRenderer.invoke('lol:io:panic'),
};
// The Watch box's files, the SAME shape as shell/src/preload/index.ts, present only when main.cjs wired senses.js.
if (process.argv.includes('--lol-senses=1')) api.senses = {
    missing: (names) => ipcRenderer.invoke('lol:senses:missing', names),
    read: (name) => ipcRenderer.invoke('lol:senses:read', name),
    onProgress: (fn) => { ipcRenderer.on('lol:senses:progress', (_e, name, got) => fn(name, got)); },
};
// The Computer's Home boxes (docs/HOME_ASSISTANT.md): the four methods of shell/src/preload/index.ts's `home` the
// Computer uses (Preferences' link/check/arm/disarm/onState are the shell's own page, not under test here).
if (process.argv.includes('--lol-home=1')) api.home = {
    read: (ids, hours) => ipcRenderer.invoke('lol:home:read', ids, hours),
    entities: () => ipcRenderer.invoke('lol:home:entities'),
    actions: (id) => ipcRenderer.invoke('lol:home:actions', id),
    command: (req) => ipcRenderer.invoke('lol:home:command', req),
};
// The boards that main finds when the page asks for one (src/main/serial.ts): two stand-ins, when a scenario says so (k75).
api.serial = {
    onChoose: (fn) => { window.addEventListener('harness-serial', () => fn([{ portId: '1', name: 'Arduino Uno' }, { portId: '2', name: 'Pico' }])); },
    chosen: async () => true,
};
// The IDE's coding agent (docs/plans/IDE_PLAN.md), the SAME shape as shell/src/preload/index.ts, present only when
// main.cjs wired the real runner over the mock dsh (build/main/studio.js exists).
if (process.argv.includes('--lol-studio=1')) api.studio = {
    prompt: (o) => ipcRenderer.invoke('lol:studio:prompt', o),
    tell: (o) => ipcRenderer.invoke('lol:studio:tell', o),
    stop: () => ipcRenderer.invoke('lol:studio:stop'),
    compact: (threadId) => ipcRenderer.invoke('lol:studio:compact', threadId),
    compactStop: () => ipcRenderer.invoke('lol:studio:compact-stop'),
    answer: (o) => ipcRenderer.invoke('lol:studio:answer', o),
    canCommand: (projectId) => ipcRenderer.invoke('lol:studio:can-command', projectId),
    commands: () => ipcRenderer.invoke('lol:studio:commands'),
    commandsOff: (projectId) => ipcRenderer.invoke('lol:studio:commands-off', projectId),
    status: () => ipcRenderer.invoke('lol:studio:status'),
    serve: (projectId) => ipcRenderer.invoke('lol:studio:serve', projectId),
    share: (projectId, on) => ipcRenderer.invoke('lol:studio:share', projectId, on),
    skills: () => ipcRenderer.invoke('lol:studio:skills'),
    switchSkill: (name, on) => ipcRenderer.invoke('lol:studio:skill-switch', name, on),
    openSkills: () => ipcRenderer.invoke('lol:studio:skills-open'),
    capture: (rect) => ipcRenderer.invoke('lol:studio:capture', rect),
    history: (projectId) => ipcRenderer.invoke('lol:studio:history', projectId),
    changes: (projectId, oid) => ipcRenderer.invoke('lol:studio:changes', projectId, oid),
    commit: (projectId, message) => ipcRenderer.invoke('lol:studio:commit', projectId, message),
    restore: (projectId, oid) => ipcRenderer.invoke('lol:studio:restore', projectId, oid),
    remote: (projectId, url) => ipcRenderer.invoke('lol:studio:remote', projectId, url),
    token: (projectId, token) => ipcRenderer.invoke('lol:studio:token', projectId, token),
    push: (projectId) => ipcRenderer.invoke('lol:studio:push', projectId),
    pull: (projectId) => ipcRenderer.invoke('lol:studio:pull', projectId),
    exportPlan: (projectId) => ipcRenderer.invoke('lol:studio:export-plan', projectId),
    exportApp: (projectId, o) => ipcRenderer.invoke('lol:studio:export', projectId, o),
    documents: (what, id, ...args) => ipcRenderer.invoke(`lol:documents:${what}`, id, ...args),
    install: () => ipcRenderer.invoke('lol:studio:install'),
    onEvent: (fn) => { ipcRenderer.on('lol:studio:event', (_e, msg) => fn(msg)); },
};
if (process.argv.includes('--lol-studio=1')) api.hand = {
    apps: () => ipcRenderer.invoke('lol:hand:apps'),
    watch: (projectId) => ipcRenderer.invoke('lol:hand:watch', projectId),
    base: (projectId, shotId, film) => ipcRenderer.invoke('lol:hand:base', projectId, shotId, film),
    open: (projectId, shotId, app, film, pictures) => ipcRenderer.invoke('lol:hand:open', projectId, shotId, app, film, pictures),
    onEvent: (fn) => { ipcRenderer.on('lol:hand:event', (_e, msg) => fn(msg)); },
};
if (process.argv.includes('--lol-studio=1')) api.tables = {
    of: (projectId) => ipcRenderer.invoke('lol:tables:of', projectId),
    add: (projectId, id, table) => ipcRenderer.invoke('lol:tables:add', projectId, id, table),
    remove: (projectId, id) => ipcRenderer.invoke('lol:tables:remove', projectId, id),
    seen: (projectId) => ipcRenderer.invoke('lol:tables:seen', projectId),
};
if (process.argv.includes('--lol-studio=1')) api.shots = {
    cards: () => ipcRenderer.invoke('lol:shots:cards'),
    guide: (card) => ipcRenderer.invoke('lol:shots:guide', card),
    tables: (projectId) => ipcRenderer.invoke('lol:shots:tables', projectId),
    blender: () => ipcRenderer.invoke('lol:shots:blender'),
    of: (projectId) => ipcRenderer.invoke('lol:shots:of', projectId),
    make: (projectId, shotId, maker, ask) => ipcRenderer.invoke('lol:shots:make', projectId, shotId, maker, ask),
    stop: (projectId, shotId) => ipcRenderer.invoke('lol:shots:stop', projectId, shotId),
    took: (projectId, shotId) => ipcRenderer.invoke('lol:shots:took', projectId, shotId),
    scenes: (projectId) => ipcRenderer.invoke('lol:shots:scenes', projectId),
    scene: (projectId, yes) => ipcRenderer.invoke('lol:shots:scene', projectId, yes),
    sceneStop: (projectId) => ipcRenderer.invoke('lol:shots:sceneStop', projectId),
    onEvent: (fn) => { ipcRenderer.on('lol:shots:event', (_e, msg) => fn(msg)); },
};
// The Computer's MCP door, the SAME shape as shell/src/preload/index.ts. No MCP server runs here (a scenario calls a tool
// through LolComputer.debug.mcp), so onCall never fires; onPage and pageLine carry a project's page (main.cjs's pageRuns).
if (process.argv.includes('--lol-studio=1')) api.mcp = {
    onCall: (fn) => { ipcRenderer.on('lol:mcp:call', (_e, msg) => fn(msg)); },
    answer: (id, out) => ipcRenderer.invoke('lol:mcp:answer', id, out),
    published: (list) => ipcRenderer.send('lol:mcp:published', list),
    onPage: (fn) => { ipcRenderer.on('lol:computer:page', (_e, msg) => fn(msg)); },
    pageLine: (id, line) => ipcRenderer.send('lol:computer:page-line', id, line),
};
// D-C7: the additive `appWindow` property (the notification's click brings the window forward), the SAME shape as
// shell/src/preload/index.ts, present only when main.cjs wired the real bringForward (build/main/util.js has it).
if (process.argv.includes('--lol-window=1')) api.appWindow = { forward: () => ipcRenderer.invoke('lol:window:forward'), endGuest: (name) => ipcRenderer.sendSync('window-end-guest', name) };
// As shell/src/preload/index.ts: every frame runs this file, the door goes to the main frame alone, and any other frame loses WebRTC and tells of a prompt().
if (process.isMainFrame === true) {
    contextBridge.exposeInMainWorld('lol', api);
    // The harness's own door, apart from window.lol (whose keys h0 holds to the shell's): a studio restart in place.
    contextBridge.exposeInMainWorld('lolHarness', {
        restartStudio: () => ipcRenderer.invoke('harness:studio-restart'),
        comfyq: (now) => ipcRenderer.invoke('harness:comfyq', now),
        blenderShots: (now) => ipcRenderer.invoke('harness:blender-shots', now),
        noAgent: (how) => ipcRenderer.invoke('harness:no-agent', how),
        runWalls: () => ipcRenderer.invoke('harness:run-walls'),
        commandWall: (why) => ipcRenderer.invoke('harness:command-wall', why),
        runBoth: (q) => ipcRenderer.invoke('harness:run-both', q),
        // LOL Vibe's page in its own window (k12-sandbox-a-loop-and-the-page-in-its-own-window).
        pageWindow: (op, arg) => ipcRenderer.invoke('harness:page-window', op, arg),
        otherComputer: (op, arg) => ipcRenderer.invoke('harness:other-computer', op, arg),
        // The window itself, for p2-notify-forward (D-C7): read its state, minimize it, hide it again after.
        windowState: () => ipcRenderer.invoke('harness:window', 'state'),
        windowMinimize: () => ipcRenderer.invoke('harness:window', 'minimize'),
        windowHide: () => ipcRenderer.invoke('harness:window', 'hide'),
        // What all of the client's processes hold, in MB (k56: the closed page, where the models live, is not in the page's own count).
        memory: () => ipcRenderer.invoke('harness:memory'),
    });
} else {
    contextBridge.executeInMainWorld({
        func: () => {
            for (const name of Object.getOwnPropertyNames(window)) if (/^(webkit)?RTC/.test(name)) delete window[name];
            for (const kind of ['error', 'unhandledrejection']) window.addEventListener(kind, (e) => { const why = e.error || e.reason; if (why && why.message === 'prompt() is not supported.') window.top.postMessage({ lol: 'prompt' }, '*'); });
        },
    });
}
