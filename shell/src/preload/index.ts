// Preload — the only bridge between the sandboxed renderer and the main process.
// Exposes a small, explicit `lol` API; no Node access leaks into the renderer.

import { contextBridge, ipcRenderer } from 'electron';

// Every frame of the window runs this file (nodeIntegrationInSubFrames in main's createWindow), and before any script of
// that frame. So the door goes ONLY to a frame Electron calls the main one, and any other answer gives no door. Every
// other frame, a sandbox guest and any frame it makes, loses WebRTC here: Chromium's CSP does not govern it, a STUN or
// TURN server's name is a way out for what a guest read, and an <iframe srcdoc> is a fresh realm no deletion in the
// guest's own page reaches (measured, harness c3-sandbox-webrtc, review EGRESS-02). One exception, measured (review
// 2026-12-16 L2): an about:blank iframe a page's script makes inside a same-origin frame (the Preview's) keeps
// RTCPeerConnection. Where it matters it is stopped anyway: the sandbox runner's CSP (`default-src 'none'`) refuses its
// connections; the Preview has the web open by design.
const STRIP_WEBRTC = (): void => {
    for (const name of Object.getOwnPropertyNames(window)) {
        if (/^(webkit)?RTC/.test(name)) delete (window as unknown as Record<string, unknown>)[name];
    }
};
if (process.isMainFrame !== true) contextBridge.executeInMainWorld({ func: STRIP_WEBRTC });
// Electron has no prompt(): it throws, and the button that called it seems dead. The app's page is told, and the Preview says it (project-panel.mjs).
// Heard as an error, and not by a prompt() of ours: Electron puts its own in the frame after this file (seen on 45.7.0).
const TELL_PROMPT = (): void => {
    for (const kind of ['error', 'unhandledrejection']) {
        window.addEventListener(kind, (e) => {
            const why = (e as ErrorEvent).error || (e as PromiseRejectionEvent).reason;
            if (why && why.message === 'prompt() is not supported.') window.top?.postMessage({ lol: 'prompt' }, '*');
        });
    }
};
if (process.isMainFrame !== true) contextBridge.executeInMainWorld({ func: TELL_PROMPT });
const expose = (name: string, api: Record<string, unknown>): void => {
    if (process.isMainFrame === true) contextBridge.exposeInMainWorld(name, api);
};

// Quitting (main's before-quit, archive A5): main asks the window to save what it would lose, and waits for "done" (a
// limit in main). The answer comes from here, at once when the page set no hook, so a quit never waits for nothing.
// Every hook is kept and run: the window's page holds two apps (chat/main.mjs and computer/main.mjs), each installing
// the same projects bridge, and with one hook the Computer's, set last, replaced the chat's (night n° 31).
const quitHooks = new Set<() => unknown>();
if (process.isMainFrame === true) {
    ipcRenderer.on('app-quitting', async () => {
        await Promise.allSettled([...quitHooks].map(async (hook) => hook()));
        ipcRenderer.send('app-quitting-done');
    });
}

expose('lol', {
    // The computer's own language (`fr-FR`): navigator.language is always English here (main, `lang`).
    language: (process.argv.find((a) => a.startsWith('--lol-language=')) || '').slice('--lol-language='.length),
    // Sidecar (Open WebUI) lifecycle state — push + pull.
    onSidecarState: (cb: (s: unknown) => void) =>
        ipcRenderer.on('sidecar-state', (_e, s) => cb(s)),
    getSidecarState: () => ipcRenderer.invoke('get-sidecar-state'),

    // VIBE_PAGE_PLAN step 2: a page from LOL Vibe in a window of its own (main: src/main/pageWindow.ts). The main
    // window opens it and hears its edits; the page window says it is ready and sends them. One event channel each way.
    pageWindowOpen: (target: unknown) => ipcRenderer.invoke('page-window-open', target),
    pageWindowReady: () => ipcRenderer.send('page-window-ready'),
    pageWindowEdits: (data: unknown) => ipcRenderer.send('page-window-edits', data),
    onPageWindow: (cb: (ev: unknown) => void) => ipcRenderer.on('page-window', (_e, ev) => cb(ev)),

    // The Docs tab in its own window (main: docsWindow.ts): one verb each way.
    docsWindow: (what: unknown) => ipcRenderer.invoke('docs-window', what),
    onDocsWindow: (cb: (ev: unknown) => void) => ipcRenderer.on('docs-window', (_e, ev) => cb(ev)),

    // D-C7: the window that asks comes forward (LOL Vibe's notification click, through chat/projects/bridge.mjs windowDoor).
    // endGuest: this page's own sandbox frame of that name stopped answering, so main ends its process (host.mjs).
    appWindow: { forward: () => ipcRenderer.invoke('window-forward'), endGuest: (name: string) => ipcRenderer.sendSync('window-end-guest', name) },

    // Shell settings.
    getSettings: () => ipcRenderer.invoke('get-settings'),
    setTheme: (theme: 'dark' | 'light' | 'system') => ipcRenderer.invoke('set-theme', theme),

    // LAN farm discovery (M3).
    onFarms: (cb: (data: unknown) => void) => ipcRenderer.on('farms', (_e, data) => cb(data)),
    getFarms: () => ipcRenderer.invoke('get-farms'),
    selectFarm: (id: string | null) => ipcRenderer.invoke('select-farm', id),
    setFarmKey: (farmId: string, key: string) => ipcRenderer.invoke('set-farm-key', { farmId, key }),
    addManualPeer: (host: string) => ipcRenderer.invoke('add-manual-peer', host),
    removeManualPeer: (host: string) => ipcRenderer.invoke('remove-manual-peer', host),
    setAutoScan: (on: boolean) => ipcRenderer.invoke('set-auto-scan', on),
    setScanRange: (r: unknown) => ipcRenderer.invoke('set-scan-range', r),
    rescan: () => ipcRenderer.invoke('rescan'),

    // Local Blender assistant-tools server (mcpo).
    getBlenderState: () => ipcRenderer.invoke('get-blender-state'),
    getBlenderConnection: () => ipcRenderer.invoke('get-blender-connection'),
    setBlenderEnabled: (on: boolean) => ipcRenderer.invoke('set-blender-enabled', on),
    setBlenderPort: (port: number) => ipcRenderer.invoke('set-blender-port', port),
    testBlenderConnection: () => ipcRenderer.invoke('test-blender-connection'),
    // Twinmotion's own MCP server as a tool in Open WebUI (TWINMOTION_MCP_PLAN).
    setTwinmotionEnabled: (on: boolean) => ipcRenderer.invoke('set-twinmotion-enabled', on),
    setTwinmotionPort: (port: number) => ipcRenderer.invoke('set-twinmotion-port', port),
    testTwinmotionConnection: () => ipcRenderer.invoke('test-twinmotion-connection'),
    // The Unreal Editor's own MCP server as a tool in Open WebUI (UNREAL_MCP_PLAN).
    setUnrealEnabled: (on: boolean) => ipcRenderer.invoke('set-unreal-enabled', on),
    setUnrealPort: (port: number) => ipcRenderer.invoke('set-unreal-port', port),
    testUnrealConnection: () => ipcRenderer.invoke('test-unreal-connection'),
    // The creative apps behind one tool (APPS_DOOR_PLAN).
    setAppOn: (id: string, on: boolean) => ipcRenderer.invoke('set-app-on', id, on),
    setSuggestApps: (on: boolean) => ipcRenderer.invoke('set-suggest-apps', on),
    testApp: (id: string) => ipcRenderer.invoke('test-app', id),
    openAppsFolder: () => ipcRenderer.invoke('open-apps-folder'),
    getAppsSelected: () => ipcRenderer.invoke('get-apps-selected'),
    onBlenderState: (cb: (s: unknown) => void) => ipcRenderer.on('blender-state', (_e, s) => cb(s)),

    // Preferences (M4).
    getPrefs: () => ipcRenderer.invoke('get-prefs'),
    chooseDataDir: () => ipcRenderer.invoke('choose-data-dir'),
    setDataDir: (payload: { path: string; mode: 'move' | 'fresh' }) => ipcRenderer.invoke('set-data-dir', payload),
    // What boot did with LOL Vibe's data (a move landed, a fallback, an import) — once.
    getDataNotices: () => ipcRenderer.invoke('get-data-notices'),
    setLaunchAtLogin: (on: boolean) => ipcRenderer.invoke('set-launch-at-login', on),
    setAutoUpdate: (on: boolean) => ipcRenderer.invoke('set-auto-update', on),

    // Sidecar download (first run) + updates.
    onSidecarInstall: (cb: (p: unknown) => void) => ipcRenderer.on('sidecar-install', (_e, p) => cb(p)),
    installSidecar: () => ipcRenderer.invoke('install-sidecar'),
    // App self-update (electron-updater).
    checkAppUpdate: () => ipcRenderer.invoke('check-app-update'),
    installAppUpdate: () => ipcRenderer.invoke('install-app-update'),
    onAppUpdateDownloaded: (cb: (i: unknown) => void) => ipcRenderer.on('app-update-downloaded', (_e, i) => cb(i)),
    // OWUI (chat engine) update — independent of the app binary.
    checkOwuiUpdate: () => ipcRenderer.invoke('check-owui-update'),
    downloadOwuiUpdate: () => ipcRenderer.invoke('download-owui-update'),
    onOwuiUpdateProgress: (cb: (p: unknown) => void) => ipcRenderer.on('owui-update-progress', (_e, p) => cb(p)),

    // Misc.
    openExternal: (url: string) => ipcRenderer.invoke('open-external', url),
    reloadWebview: () => ipcRenderer.invoke('reload-webview'),
    restartSidecar: () => ipcRenderer.invoke('restart-sidecar'),
    repairOwuiDb: () => ipcRenderer.invoke('repair-owui-db'),
    relaunch: () => ipcRenderer.invoke('relaunch-app'),
    // What the page saves when the app quits (the LOL Vibe reply on its way): every hook given runs.
    onAppQuitting: (fn: () => unknown) => { if (typeof fn === 'function') quitHooks.add(fn); },
    projects: {
        // The scratch-projects API (studio plan §3.8): ONE additive property, every method a thin
        // ipcRenderer.invoke that resolves to {ok:true,...} or {ok:false,code,message} — nothing
        // throws across the bridge. No event channels and no on* subscriptions: the renderer polls
        // on its own actions, and there is no watcher. The renderer never sends an absolute path;
        // `id` always comes from create()/list(), `rel` is always relative and re-validated in main.
        root: () => ipcRenderer.invoke('lol:projects:root'),
        list: () => ipcRenderer.invoke('lol:projects:list'),
        create: (input: unknown) => ipcRenderer.invoke('lol:projects:create', input),
        meta: (id: string) => ipcRenderer.invoke('lol:projects:meta', id),
        update: (id: string, patch: unknown) => ipcRenderer.invoke('lol:projects:update', id, patch),
        forget: (id: string) => ipcRenderer.invoke('lol:projects:forget', id),
        listFiles: (id: string) => ipcRenderer.invoke('lol:projects:listFiles', id),
        read: (id: string, rel: string) => ipcRenderer.invoke('lol:projects:read', id, rel),
        readBinary: (id: string, rel: string) => ipcRenderer.invoke('lol:projects:readBinary', id, rel),
        write: (id: string, rel: string, text: string, o?: unknown) =>
            ipcRenderer.invoke('lol:projects:write', id, rel, text, o),
        writeBinary: (id: string, rel: string, base64: string) =>
            ipcRenderer.invoke('lol:projects:writeBinary', id, rel, base64),
        remove: (id: string, rel: string) => ipcRenderer.invoke('lol:projects:remove', id, rel),
        reveal: (id: string) => ipcRenderer.invoke('lol:projects:reveal', id),
        open: (id: string) => ipcRenderer.invoke('lol:projects:open', id),
        path: (id: string) => ipcRenderer.invoke('lol:projects:path', id),
    },
    debugLog: {
        // The Computer's debug log (COMPUTER_PLAN addendum KG): ONE additive property, the same
        // rules as `projects` — thin invokes, {ok:...} answers, no events, and no path in or out
        // except the one main chose. The renderer appends text; it never reads a file back.
        start: (header: string) => ipcRenderer.invoke('lol:debugLog:start', header),
        append: (text: string) => ipcRenderer.invoke('lol:debugLog:append', text),
        stop: (footer?: string) => ipcRenderer.invoke('lol:debugLog:stop', footer),
        mark: () => ipcRenderer.invoke('lol:debugLog:mark'),
        reveal: () => ipcRenderer.invoke('lol:debugLog:reveal'),
        status: () => ipcRenderer.invoke('lol:debugLog:status'),
    },
    io: {
        // The Computer's Fetch box (ecosystem plan v2 §4.2): one capped GET, checked in main (io.ts).
        get: (url: string, opts?: { hosts?: string[] }) => ipcRenderer.invoke('lol:io:fetch', url, opts),
        // Outputs to the world (plan v2 §3.5): the ONE choke point is in main (outputs.ts).
        send: (req: unknown) => ipcRenderer.invoke('lol:io:send', req),
        arm: (on: boolean) => ipcRenderer.invoke('lol:io:arm', on),
        armed: () => ipcRenderer.invoke('lol:io:armed'),
        panic: () => ipcRenderer.invoke('lol:io:panic'),
    },
    // What a Watch box needs to see (src/main/senses.ts): how many bytes are still to download, and one file by name.
    senses: {
        missing: (names: string[]) => ipcRenderer.invoke('lol:senses:missing', names),
        read: (name: string) => ipcRenderer.invoke('lol:senses:read', name),
        onProgress: (fn: (name: string, got: number) => void) => { ipcRenderer.on('lol:senses:progress', (_e, name, got) => fn(name, got)); },
    },
    // The Computer's MCP server (src/main/mcp.ts): main carries a tool call here, the page answers it.
    mcp: {
        onCall: (fn: (msg: unknown) => void) => { ipcRenderer.on('lol:mcp:call', (_e, msg) => fn(msg)); },
        answer: (id: string, out: unknown) => ipcRenderer.invoke('lol:mcp:answer', id, out),
        published: (list: unknown) => ipcRenderer.send('lol:mcp:published', list),
        // A project's page asks for a graph (src/main/pageGraphs.ts): {id, project, graph, inputs, camera} | {id, gone}.
        onPage: (fn: (msg: unknown) => void) => { ipcRenderer.on('lol:computer:page', (_e, msg) => fn(msg)); },
        pageLine: (id: string, line: unknown) => ipcRenderer.send('lol:computer:page-line', id, line),
    },
    // Home Assistant (src/main/homeAssistant.ts): link, check, allow commands (main asks in a native dialog). The token
    // goes in and never comes back.
    home: {
        status: () => ipcRenderer.invoke('lol:home:status'),
        check: () => ipcRenderer.invoke('lol:home:check'),
        link: (url: string, token: string) => ipcRenderer.invoke('lol:home:link', url, token),
        arm: () => ipcRenderer.invoke('lol:home:arm'),
        disarm: () => ipcRenderer.invoke('lol:home:disarm'),
        // The Computer's Home boxes: read the devices a person picked; list them and their actions for Choose…; one
        // command (main decides whether it is a dry run).
        read: (ids: string[], hours: number) => ipcRenderer.invoke('lol:home:read', ids, hours),
        entities: () => ipcRenderer.invoke('lol:home:entities'),
        actions: (id: string) => ipcRenderer.invoke('lol:home:actions', id),
        command: (req: unknown) => ipcRenderer.invoke('lol:home:command', req),
        onState: (fn: (s: unknown) => void) => { ipcRenderer.on('lol:home:state', (_e, s) => fn(s)); },
    },
    // USB serial (P3a-2): main forwards the plugged-in boards when the page asks for one; the page
    // answers with the person's pick ('' = cancelled). The bytes go through the page's own Web Serial.
    serial: {
        onChoose: (fn: (list: unknown) => void) => { ipcRenderer.on('lol:serial:choose', (_e, list) => fn(list)); },
        chosen: (portId: string) => ipcRenderer.invoke('lol:serial:chosen', portId),
    },
    // A film's shots changed by hand in EffectCraft or AniCraft (src/main/handWork.ts): a project and a shot by their ids,
    // never a path; the bytes are the ones the film's own page drew.
    hand: {
        apps: () => ipcRenderer.invoke('lol:hand:apps'),
        watch: (projectId: string) => ipcRenderer.invoke('lol:hand:watch', projectId),
        base: (projectId: string, shotId: string, film: ArrayBuffer) => ipcRenderer.invoke('lol:hand:base', projectId, shotId, film),
        open: (projectId: string, shotId: string, app: string, film: unknown, pictures: ArrayBuffer[]) => ipcRenderer.invoke('lol:hand:open', projectId, shotId, app, film, pictures),
        onEvent: (fn: (msg: unknown) => void) => { ipcRenderer.on('lol:hand:event', (_e, msg) => fn(msg)); },
    },
    // A film's shot made by ComfyQ (src/main/shotJobs.ts): a project and a shot by their ids, a sentence, and the name of the picture
    // a clip starts on. main chooses the card, books it as LlmOnLan and follows the job.
    shots: {
        cards: () => ipcRenderer.invoke('lol:shots:cards'),
        // A ready-made card of ComfyQ: its guide by the card's id, and the tables this film was given (their names only: main reads a table when a card is booked).
        guide: (card: string) => ipcRenderer.invoke('lol:shots:guide', card),
        tables: (projectId: string) => ipcRenderer.invoke('lol:shots:tables', projectId),
        blender: () => ipcRenderer.invoke('lol:shots:blender'),
        of: (projectId: string) => ipcRenderer.invoke('lol:shots:of', projectId),
        make: (projectId: string, shotId: string, maker: string, ask: unknown) => ipcRenderer.invoke('lol:shots:make', projectId, shotId, maker, ask),
        stop: (projectId: string, shotId: string) => ipcRenderer.invoke('lol:shots:stop', projectId, shotId),
        took: (projectId: string, shotId: string) => ipcRenderer.invoke('lol:shots:took', projectId, shotId),
        // A film's own copies of the person's Blender files (src/main/ownBlend.ts): the file is picked in main's window, and its address stays there.
        scenes: (projectId: string) => ipcRenderer.invoke('lol:shots:scenes', projectId),
        scene: (projectId: string, yes: boolean) => ipcRenderer.invoke('lol:shots:scene', projectId, yes),
        sceneStop: (projectId: string) => ipcRenderer.invoke('lol:shots:sceneStop', projectId),
        onEvent: (fn: (msg: unknown) => void) => { ipcRenderer.on('lol:shots:event', (_e, msg) => fn(msg)); },
    },
    // The tables a person gave to a film (src/main/tables.ts): the rows go in, and never out.
    tables: {
        of: (projectId: string) => ipcRenderer.invoke('lol:tables:of', projectId),
        add: (projectId: string, id: string, table: unknown) => ipcRenderer.invoke('lol:tables:add', projectId, id, table),
        remove: (projectId: string, id: string) => ipcRenderer.invoke('lol:tables:remove', projectId, id),
        // Is there, in this project, a picture or a clip that was made of a table?
        seen: (projectId: string) => ipcRenderer.invoke('lol:tables:seen', projectId),
    },
    // The IDE's coding agent (src/main/studio.ts): a prompt names a project id, a thread and a model — never a path
    // or a URL; the farm and the password stay in main. A turn's records arrive on onEvent.
    studio: {
        prompt: (o: unknown) => ipcRenderer.invoke('lol:studio:prompt', o),
        tell: (o: unknown) => ipcRenderer.invoke('lol:studio:tell', o),
        stop: () => ipcRenderer.invoke('lol:studio:stop'),
        compact: (o: unknown) => ipcRenderer.invoke('lol:studio:compact', o),
        compactStop: () => ipcRenderer.invoke('lol:studio:compact-stop'),
        // "Let the agent run commands" (agentCommand.ts): the answer to one question by its number, whether this computer can, the list, off.
        answer: (o: unknown) => ipcRenderer.invoke('lol:studio:answer', o),
        canCommand: (projectId: string) => ipcRenderer.invoke('lol:studio:can-command', projectId),
        commands: () => ipcRenderer.invoke('lol:studio:commands'),
        commandsOff: (projectId: string) => ipcRenderer.invoke('lol:studio:commands-off', projectId),
        status: () => ipcRenderer.invoke('lol:studio:status'),
        serve: (projectId: string) => ipcRenderer.invoke('lol:studio:serve', projectId),
        share: (projectId: string, on: boolean) => ipcRenderer.invoke('lol:studio:share', projectId, on),
        skills: () => ipcRenderer.invoke('lol:studio:skills'),
        switchSkill: (name: string, on: boolean) => ipcRenderer.invoke('lol:studio:skill-switch', name, on),
        openSkills: () => ipcRenderer.invoke('lol:studio:skills-open'),
        capture: (rect: { x: number; y: number; width: number; height: number }) => ipcRenderer.invoke('lol:studio:capture', rect),
        history: (projectId: string) => ipcRenderer.invoke('lol:studio:history', projectId),
        changes: (projectId: string, oid: string) => ipcRenderer.invoke('lol:studio:changes', projectId, oid),
        commit: (projectId: string, message: string) => ipcRenderer.invoke('lol:studio:commit', projectId, message),
        restore: (projectId: string, oid: string) => ipcRenderer.invoke('lol:studio:restore', projectId, oid),
        remote: (projectId: string, url?: string) => ipcRenderer.invoke('lol:studio:remote', projectId, url),
        token: (projectId: string, token: string | null) => ipcRenderer.invoke('lol:studio:token', projectId, token),
        push: (projectId: string) => ipcRenderer.invoke('lol:studio:push', projectId),
        pull: (projectId: string) => ipcRenderer.invoke('lol:studio:pull', projectId),
        exportPlan: (projectId: string) => ipcRenderer.invoke('lol:studio:export-plan', projectId),
        exportApp: (projectId: string, o: unknown) => ipcRenderer.invoke('lol:studio:export', projectId, o),
        /** The folder of documents of a project, or of an Agent box (src/main/documents.ts): state, choose, accept, stop, again, forget, open; of a box, refresh and ask; and boxes. It names whose it is, and never a place. */
        documents: (what: string, id: string, ...args: unknown[]) => (/^[a-z]+$/.test(what) ? ipcRenderer.invoke(`lol:documents:${what}`, id, ...args) : Promise.resolve({ ok: false, message: 'bad arguments' })),
        install: () => ipcRenderer.invoke('lol:studio:install'),
        onEvent: (fn: (msg: unknown) => void) => { ipcRenderer.on('lol:studio:event', (_e, msg) => fn(msg)); },
    },
});
