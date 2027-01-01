'use strict';
// Electron main process for the CHAT-ONLY harness (plan §2.2). It is deliberately NOT the shell's
// main process: no sidecar, no discovery, no store, no single-instance lock, no tray — just a
// window on chat-harness/page.html with the same webPreferences the shell uses, so LOL Chat runs
// under production-shaped constraints (contextIsolation, sandbox, CSP) while the driver talks CDP.
//
//   electron main.cjs --user-data-dir=<tmp> --remote-debugging-port=9333 [--show] [--query=<qs>]
//
// Never run this against the owner's real userData: the driver always passes a fresh mkdtemp.

const { app, BrowserWindow, ipcMain, protocol, session, shell } = require('electron');
// Electron answers an error of the main process with a native dialog: over somebody's work, and no test can close it.
process.on('uncaughtException', (e) => { console.error(`main process error: ${(e && e.stack) || e}`); });
// The Computer's microphone and camera (2026-09-28): Chromium's own fake devices — a tone for the microphone, a
// test pattern for the camera — and no permission prompt, so ● Record and Take a picture run for real (k23).
app.commandLine.appendSwitch('use-fake-device-for-media-stream');
// The address the LAN share answers to here (wireStudio) leads to this computer, so a page can be opened by it as another computer opens it: at http://<an address>, which is no secure context.
app.commandLine.appendSwitch('host-resolver-rules', 'MAP 192.0.2.10 127.0.0.1');
app.commandLine.appendSwitch('use-fake-ui-for-media-stream');
// Converse (docs/archive/plans/COMPUTER_VOICE_PLAN.md §11): the fake microphone plays a WAV instead of its tone — run.js writes a
// speech-like loop (chat-harness/mic-fixture.js) and names it here. Chromium loops the file.
if (process.env.LOL_HARNESS_MIC_WAV) app.commandLine.appendSwitch('use-file-for-fake-audio-capture', process.env.LOL_HARNESS_MIC_WAV);
// On a Mac the audio service's sandbox refuses that file ("Failed to read … as input to the fake device"), the microphone
// is silent and a Converse waits for ever: there, and only there, that one service runs without its sandbox.
if (process.platform === 'darwin') app.commandLine.appendSwitch('disable-features', 'AudioServiceSandbox');
// Watch (COMPUTER_SENSES_PLAN): the fake camera plays a film instead of its test pattern (chat-harness/camera-fixture.js).
if (process.env.LOL_HARNESS_CAMERA) app.commandLine.appendSwitch('use-file-for-fake-video-capture', process.env.LOL_HARNESS_CAMERA);
// Nothing a scenario plays reaches the box's speakers (a Converse answer is seconds of sound): the page still
// decodes, plays and measures it, nobody near the machine hears it.
if (process.env.LOL_HARNESS_MUTE === '1') app.commandLine.appendSwitch('mute-audio');
// A run that must leave the graphics card alone (a farm is serving on it): everything on the processor, a film's WebGL2 too.
if (process.env.LOL_HARNESS_NO_GPU === '1') { app.disableHardwareAcceleration(); app.commandLine.appendSwitch('disable-gpu'); app.commandLine.appendSwitch('enable-unsafe-swiftshader'); }
const path = require('path');
const fs = require('fs');
const { pathToFileURL } = require('url');

const argOf = (name, dflt = null) => {
    const hit = process.argv.find((a) => a.startsWith(`--${name}=`));
    return hit ? hit.slice(name.length + 3) : dflt;
};
const SHOW = process.argv.includes('--show');
const QUERY = argOf('query', '');
const USER_DATA = argOf('user-data-dir', null);

app.setName('LolChatHarness');
if (USER_DATA) app.setPath('userData', USER_DATA);

const tmpDir = () => app.getPath('userData');

// The closed window a program of the coding agent runs in: the client's own (build/main/runProgram.js), its address
// registered before 'ready' as index.ts does. Absent from an older build: the agent has no such tool.
const RUN_BUILD = path.join(__dirname, '..', '..', 'build', 'main', 'runProgram.js');
const NODE_LIKE = path.join(__dirname, '..', '..', 'assets', 'agent-run', 'node-like.js');
const runBuild = fs.existsSync(RUN_BUILD) ? require(RUN_BUILD) : null;
if (runBuild) protocol.registerSchemesAsPrivileged([runBuild.RUN_SCHEME]);
const downloadsDir = () => path.join(tmpDir(), 'downloads');

// ---- the client session in DATA_DIR (mirrors shell/src/main/index.ts prepareClientDataAtBoot) ----
// Owner rule 2026-09-27: LOL Chat's history and the Computer's graphs live in the data folder. The
// shell runs its main window on session.fromPath(<DATA_DIR>/lol-client) and does the file work
// (a pending move, the writability fallback, the v0.1.x import) BEFORE app 'ready'; the harness
// does the same, with the REAL prepareClientData from the compiled main output, so every scenario
// runs on that session. The fake DATA_DIR is <userData>/owui-data, the shell's default layout, so
// <userData>/IndexedDB is where a regression to the default session would show (h1-data-dir).
// Without the build, the same folder is computed here and nothing is migrated (a fresh profile has
// nothing to migrate anyway).
const CLIENTDATA_BUILD = path.join(__dirname, '..', '..', 'build', 'main', 'clientData.js');
const HARNESS_DATA_DIR = path.join(tmpDir(), 'owui-data');
let clientDir = path.join(HARNESS_DATA_DIR, 'lol-client');
const clientFacts = { dataDir: HARNESS_DATA_DIR, clientDir, userData: tmpDir(), built: false, notices: [], log: [] };
try {
    if (fs.existsSync(CLIENTDATA_BUILD)) {
        const { prepareClientData } = require(CLIENTDATA_BUILD);
        const settingsFile = path.join(tmpDir(), 'harness-client-settings.json');
        let settings = { pendingClientMove: null, legacyClientDataImported: false, legacyClientDataStamp: null };
        try { settings = { ...settings, ...JSON.parse(fs.readFileSync(settingsFile, 'utf8')) }; } catch { /* first run */ }
        const plan = prepareClientData({
            userDataDir: tmpDir(),
            dataDir: HARNESS_DATA_DIR,
            settings,
            save: (patch) => { settings = { ...settings, ...patch }; fs.writeFileSync(settingsFile, JSON.stringify(settings, null, 2)); },
        });
        clientDir = plan.dir;
        Object.assign(clientFacts, { clientDir, built: true, notices: plan.notices, log: plan.log });
    }
} catch (e) {
    console.error('[harness-main] clientData build present but unusable:', e && e.message);
    clientFacts.error = String(e && e.message);
}

/** @type {{url: string, action: 'external' | 'dropped', ts: number}[]} */
const windowOpens = [];
/** Calls the projects API made into `shell` (showItemInFolder / openPath). Nothing is opened. */
const shellCalls = [];
/** @type {any[]} */
const downloads = [];

function writeJson(file, value) {
    try {
        fs.mkdirSync(path.dirname(file), { recursive: true });
        fs.writeFileSync(file, JSON.stringify(value, null, 2));
    } catch (e) {
        console.error('[harness-main] cannot write', file, e && e.message);
    }
}

// ---- LOL Studio (S0) ---- (the projects API under test; mirrors shell/src/main/index.ts)
// The REAL createProjectsApi from the compiled main output, rooted at <userData>/projects and
// handed a fake `shell` that only records. When build/main/projects.js is absent the handlers are
// never registered and window.lol.projects is undefined in the page — an un-upgraded client.
const PROJECTS_BUILD = path.join(__dirname, '..', '..', 'build', 'main', 'projects.js');
const PROJECTS_OPS = [
    'root', 'list', 'create', 'meta', 'update', 'forget', 'listFiles', 'read', 'readBinary',
    'write', 'writeBinary', 'remove', 'reveal', 'open', 'path',
];

/** @type {null | (() => void)} the tables of films that are gone (build/main/tables.js) */
let sweepTables = null;
/** Main's own store of the films' tables, one for the page, the films' server and the cards (build/main/tables.js). @type {any} */
let theTables = null; const filmTables = () => (theTables = theTables || require(path.join(__dirname, '..', '..', 'build', 'main', 'tables.js')).createTables({ dataDir: () => tmpDir(), projectsRoot: () => path.join(tmpDir(), 'projects'), charts: () => require(path.join(__dirname, '..', '..', 'assets', 'agent-page', 'lol-chart.mjs')) }));
function wireProjects() {
    let factory = null;
    try {
        if (fs.existsSync(PROJECTS_BUILD)) factory = require(PROJECTS_BUILD).createProjectsApi;
    } catch (e) {
        console.error('[harness-main] projects build present but unloadable:', e && e.message);
    }
    if (typeof factory !== 'function') return false;
    const rootDir = path.join(tmpDir(), 'projects');
    const record = (call, p) => {
        shellCalls.push({ call, path: String(p), ts: Date.now() });
        writeJson(path.join(tmpDir(), 'shell-calls.json'), shellCalls);
    };
    const api = factory({
        rootDir, ofTable: (id, rel) => filmTables().made(id, rel),
        shellApi: {
            showItemInFolder: (p) => record('showItemInFolder', p),
            openPath: async (p) => { record('openPath', p); return ''; },
        },
    });
    for (const op of PROJECTS_OPS) {
        ipcMain.handle(`lol:projects:${op}`, async (_e, ...args) => {
            if (typeof api[op] !== 'function') return { ok: false, code: 'E_IO', message: `no such op ${op}` };
            if (op === 'list' && sweepTables) sweepTables();
            return api[op](...args);
        });
    }
    console.log(`[harness-main] projects API wired at ${rootDir}`);
    return true;
}
// ---- /LOL Studio ----

// ---- LOL Studio (S0) ---- (the Computer's debug log, addendum KG; mirrors shell/src/main/index.ts)
// The REAL createDebugLog from the compiled main output, writing under <userData>/logs/computer
// exactly as the shell does, with the SAME recording fake `shell` as the projects API. Absent build
// => no handlers, no `window.lol.debugLog`, and the Record switch must be hidden (k7-recorder).
const DEBUGLOG_BUILD = path.join(__dirname, '..', '..', 'build', 'main', 'debugLog.js');
/** @type {import('electron').BrowserWindow | null} */
let harnessWin = null;

// Ecosystem plan v2 §4.2: the Fetch box's ONE main-side GET, the REAL io.js with loopback allowed —
// the ONLY difference from the shell, because the harness's fixture servers live on 127.0.0.1.
const IO_BUILD = path.join(__dirname, '..', '..', 'build', 'main', 'io.js');
/** h.io.map(): a fixed public address (data.gouv.fr for the Open data box) answered by a scenario's loopback
 * fixture instead — <userData>/io-map.json is {"https://www.data.gouv.fr/": "http://127.0.0.1:P/site/"}. No
 * file: every address goes where it says. @param {string} url */
function mapped(url) {
    let map = {};
    try { map = JSON.parse(fs.readFileSync(path.join(tmpDir(), 'io-map.json'), 'utf8')) || {}; } catch { return url; }
    for (const [from, to] of Object.entries(map)) if (url.startsWith(from)) return to + url.slice(from.length);
    return url;
}
/** The same map for an allowed-hosts list: a mapped host becomes its fixture's `host:port`. @param {string[]} hosts */
function mappedHosts(hosts) {
    let map = {};
    try { map = JSON.parse(fs.readFileSync(path.join(tmpDir(), 'io-map.json'), 'utf8')) || {}; } catch { return hosts; }
    return hosts.map((h) => {
        for (const [from, to] of Object.entries(map)) {
            try { if (new URL(from).host === h) return new URL(String(to)).host; } catch { /* not a URL: skip */ }
        }
        return h;
    });
}
function wireIo() {
    let fetchText = null;
    try { if (fs.existsSync(IO_BUILD)) fetchText = require(IO_BUILD).fetchText; } catch (e) { console.error('[harness-main] io build unloadable:', e && e.message); }
    if (typeof fetchText !== 'function') return false;
    ipcMain.handle('lol:io:fetch', (_e, url, opts) => (typeof url === 'string' && url.length <= 2048
        ? fetchText(mapped(url), { allowLoopback: true, ...(opts && Array.isArray(opts.hosts) ? { hosts: mappedHosts(opts.hosts) } : {}) })
        : { ok: false, code: 'E_URL', message: 'bad arguments' }));
    // The outputs choke point, the REAL outputs.js (it allows this machine anyway: OSC to 127.0.0.1).
    const OUT_BUILD = path.join(__dirname, '..', '..', 'build', 'main', 'outputs.js');
    if (fs.existsSync(OUT_BUILD)) {
        const out = require(OUT_BUILD);
        ipcMain.handle('lol:io:send', (_e, req) => (req && typeof req === 'object' ? out.send(req) : { ok: false, code: 'E_TARGET', message: 'bad arguments' }));
        ipcMain.handle('lol:io:arm', (_e, on) => out.arm(on === true));
        ipcMain.handle('lol:io:armed', () => out.isArmed());
        ipcMain.handle('lol:io:panic', () => out.panic());
    }
    return true;
}

// The Watch box's files (COMPUTER_SENSES_PLAN), the REAL senses.js in this run's own folder. It never asks our release:
// a scenario names its file server and its files' sums in <userData>/senses.json {base, files}. Without that file every
// name is unknown.
function wireSenses() {
    const SENSES_BUILD = path.join(__dirname, '..', '..', 'build', 'main', 'senses.js');
    if (!fs.existsSync(SENSES_BUILD)) return false;
    const { createSenses } = require(SENSES_BUILD);
    let seen = '';
    let api = null;
    const now = () => {
        let text = '{"base":"http://127.0.0.1:9/","files":{}}';
        try { text = fs.readFileSync(path.join(tmpDir(), 'senses.json'), 'utf8'); } catch { /* no scenario asked */ }
        if (text !== seen) { seen = text; api = createSenses({ dir: path.join(tmpDir(), 'senses'), fetch, ...JSON.parse(text) }); }
        return api;
    };
    ipcMain.handle('lol:senses:missing', (_e, names) => now().missing(names));
    ipcMain.handle('lol:senses:read', (e, name) => now().read(name, (got) => e.sender.send('lol:senses:progress', name, got)));
    return true;
}

// docs/HOME_ASSISTANT.md (2026-10-09): the Computer's Home boxes, over the REAL homeAssistant.js and outputs.js. A
// scenario links a home by writing <userData>/home-link.json {url, token} (re-read whenever it changes: a relink, as in
// Preferences), and stands in for the person's click on main's native "Allow home commands" dialog with
// <userData>/home-allow.json {"allow": true}. The rest mirrors shell/src/main/index.ts.
function wireHome() {
    const HOME_BUILD = path.join(__dirname, '..', '..', 'build', 'main', 'homeAssistant.js');
    const OUT_BUILD = path.join(__dirname, '..', '..', 'build', 'main', 'outputs.js');
    if (!fs.existsSync(HOME_BUILD) || !fs.existsSync(OUT_BUILD)) return false;
    const out = require(OUT_BUILD);
    const home = require(HOME_BUILD).createHome({ store: { load: () => null, save: () => true } });
    const read = (name) => { try { return fs.readFileSync(path.join(tmpDir(), name), 'utf8'); } catch { return ''; } };
    let linkSeen = '';
    let allowSeen = '';
    const sync = async () => {
        const link = read('home-link.json');
        if (link !== linkSeen) {
            linkSeen = link;
            allowSeen = '';
            const j = link ? JSON.parse(link) : null;
            await home.setLink(j ? j.url : '', j ? j.token : '');
        }
        const allow = read('home-allow.json');
        if (allow !== allowSeen) {
            allowSeen = allow;
            if (allow && JSON.parse(allow).allow) {
                const l = await home.armable();
                if (l.ok) home.arm(l.devices, l.generation);
            } else home.arm(null);
        }
    };
    ipcMain.handle('lol:home:read', async (_e, ids, hours) => { await sync(); return home.read(ids, hours); });
    ipcMain.handle('lol:home:entities', async () => { await sync(); return home.entities(); });
    ipcMain.handle('lol:home:actions', async (_e, id) => { await sync(); return home.actionsOf(id); });
    ipcMain.handle('lol:home:command', async (_e, req) => {
        await sync();
        if (!req || typeof req !== 'object') return { code: 'error', text: 'bad arguments', isError: true };
        return home.command({ entity_id: req.entity_id, action: req.action, data: req.data }, { outputsArmed: out.isArmed() });
    });
    return true;
}

function wireDebugLog() {
    let factory = null;
    try {
        if (fs.existsSync(DEBUGLOG_BUILD)) factory = require(DEBUGLOG_BUILD).createDebugLog;
    } catch (e) {
        console.error('[harness-main] debugLog build present but unloadable:', e && e.message);
    }
    if (typeof factory !== 'function') return false;
    const dir = path.join(tmpDir(), 'logs', 'computer');
    const record = (call, p) => {
        shellCalls.push({ call, path: String(p), ts: Date.now() });
        writeJson(path.join(tmpDir(), 'shell-calls.json'), shellCalls);
    };
    const log = factory({
        dir,
        facts: () => ({ app: 'harness', electron: process.versions.electron, platform: process.platform }),
        capture: async () => {
            if (!harnessWin || harnessWin.isDestroyed()) return null;
            const img = await harnessWin.webContents.capturePage();
            return img.isEmpty() ? null : img.toPNG();
        },
        shellApi: {
            showItemInFolder: (p) => record('showItemInFolder', p),
            openPath: async (p) => { record('openPath', p); return ''; },
        },
    });
    ipcMain.handle('lol:debugLog:start', (_e, header) => (typeof header === 'string' ? log.start(header) : { ok: false, code: 'E_ARGS' }));
    ipcMain.handle('lol:debugLog:append', (_e, text) => (typeof text === 'string' ? log.append(text) : { ok: false, code: 'E_ARGS' }));
    ipcMain.handle('lol:debugLog:stop', (_e, footer) => log.stop(footer));
    ipcMain.handle('lol:debugLog:mark', () => log.mark());
    ipcMain.handle('lol:debugLog:reveal', () => log.reveal());
    ipcMain.handle('lol:debugLog:status', () => log.status());
    app.on('will-quit', () => log.close('quit'));
    console.log(`[harness-main] debug log wired at ${dir}`);
    return true;
}
// ---- /LOL Studio ----

// The IDE's coding agent (docs/plans/IDE_PLAN.md): the REAL createStudio from the compiled main output, over the
// harness's projects root, with test/mock-dsh.mjs as the runtime (on the harness runner's own Node) — never a real
// dsh or a real farm. The endpoint only lands in the patch file: the mock never calls it.
// A film's shots changed by hand (LOL_MOTION_PLAN step 4): the REAL build/main/handWork.js, over stand-ins for EffectCraft's and
// AniCraft's command lines, which write what the real ones do (test/fixtures/hand was made by them) and open no window.
function wireHand() {
    const { createHandWork, installHandWork } = require(path.join(__dirname, '..', '..', 'build', 'main', 'handWork.js')); const { EventEmitter } = require('events');
    const made = path.join(__dirname, '..', 'fixtures', 'hand'); const after = (args, name) => args[args.indexOf(name) + 1];
    const run = async (_cli, args) => {
        if (args.includes('--save-as')) fs.writeFileSync(after(args, '--save-as'), JSON.stringify({ items: { 1: { id: 1, kind: { type: 'Footage', path: JSON.parse(args[2]).paths[0] } }, 2: { id: 2, kind: { type: 'Comp' } } } }));
        else if (args[0] === 'render') fs.copyFileSync(path.join(made, 'effect.mp4'), after(args, '--out'));
        else if (args[0] === 'webp') fs.copyFileSync(path.join(made, 'over.webp'), after(args, '--out'));
        else if (args[0] === 'new') fs.writeFileSync(after(args, '--out'), 'new');
        else if (args[0] === 'run') fs.writeFileSync(after(args, '--save'), `drawing on ${JSON.parse(fs.readFileSync(args[2], 'utf8')).filter((s) => s.cmd === 'file.import').length} pictures`);
        else if (args[0] === 'info') return JSON.stringify({ layers: [] });
        return '{}';
    };
    const hand = createHandWork({ folder: async (id) => path.join(tmpDir(), 'projects', path.basename(id)), memory: path.join(tmpDir(), 'hand-work.json'), everyMs: 200, find: () => 'stand-in', run, tables: filmTables(), show: () => { const p = new EventEmitter(); setImmediate(() => p.emit('spawn')); return p; },
        emit: (m) => { if (harnessWin && !harnessWin.isDestroyed()) harnessWin.webContents.send('lol:hand:event', m); } });
    installHandWork(hand, (channel, fn) => { ipcMain.handle(channel, (_e, ...args) => fn(...args)); });
    app.on('will-quit', () => { hand.stop(); });
}
// A film's shot made by ComfyQ (LOL_MOTION_PLAN step 6): the REAL build/main shotJobs.js, comfyqShots.js and comfyqOwn.js, over a stand-in
// ComfyQ on loopback whose jobs are where the scenario puts them (harness:comfyq). No machine of the network is ever asked.
async function wireShots() {
    const built = (name) => require(path.join(__dirname, '..', '..', 'build', 'main', name)); const http = require('http');
    const q = await require(path.join(__dirname, '..', 'comfyq-standin.cjs')).standIn({ picture: fs.readFileSync(path.join(__dirname, '..', 'docs-pictures', 'files', 'plage.png')), film: fs.readFileSync(path.join(__dirname, '..', 'fixtures', 'hand', 'effect.mp4')) });
    const farm = http.createServer((_q, res) => { res.setHeader('content-type', 'application/json'); res.end(JSON.stringify({ machines: q.hosts.map((key) => ({ key })) })); }); await new Promise((r) => farm.listen(0, '127.0.0.1', r));
    let kept = null; const own = built('comfyqOwn.js').makeComfyqOwn({ farm: () => ({ self: `http://127.0.0.1:${farm.address().port}`, key: null }), resultsDir: () => tmpDir(), secret: 'harness', base: 'http://127.0.0.1:9', kept: () => kept, keep: (a) => { kept = a; }, askFile: async () => ({ text: '' }), fit: async (bytes, ext) => ({ bytes, ext, size: [1280, 720] }),
        fetch: (url, init) => { if (new URL(String(url)).hostname !== '127.0.0.1') throw new Error(`the harness asks no other computer: ${url}`); return fetch(url, init); } });
    // And Blender (step 7): the REAL blenderShots.js, over a stand-in of the program that reads what it was given and says Blender's lines. A program
    // that says "# fault …" is stopped by its check, one that says "# error …" cannot run (the first of the two); `hold` keeps it at work.
    // `file`: what the person picks in the system's window (none here), for a shot that starts from it; `weighs`: what it would weigh with its pictures.
    const bl = { on: false, here: true, hold: false, runs: [], ended: 0, file: null, weighs: 0, brought: [] };
    const bring = (dir, line) => {
        const job = JSON.parse(fs.readFileSync(path.join(dir, 'job.json'), 'utf8')); bl.brought.push(job); let dead = false;
        const over = (async () => {
            while (bl.hold && !dead) await new Promise((r) => setTimeout(r, 30)); if (dead) { bl.ended += 1; return null; }
            if (job.most && bl.weighs > job.most) { line(`SHOT ${JSON.stringify({ heavy: bl.weighs })}`); return 4; }
            fs.writeFileSync(path.join(dir, 'out.blend'), `a copy of ${fs.readFileSync(job.theirs, 'utf8')}`);
            line(`SHOT ${JSON.stringify({ missing: ['wood.png'], programs: ['rig_ui.py'], drivers: 2, things: [{ id: 'chair', name: 'Chair', size: [0.5, 0.5, 1], parts: [{ id: 'leg-1', name: 'Leg.1', size: [0.1, 0.1, 0.5] }] }], cameras: [{ id: 'close', name: 'Close', on: true }], groups: [], lamps: 1, sky: false })}`); return 0;
        })();
        return { over, kill: () => { dead = true; } };
    };
    const run = (_exe, args, line) => {
        const dir = args[args.length - 1]; if (args.some((a) => a.endsWith('bring.py'))) return bring(dir, line);
        const scene = fs.readFileSync(path.join(dir, 'scene.py'), 'utf8'); const job = JSON.parse(fs.readFileSync(path.join(dir, 'job.json'), 'utf8')); bl.runs.push({ scene, job, args: args.slice(0, -3) }); let dead = false;
        const over = (async () => {
            const [, kind, why] = /# (fault|error) (.*)/.exec(scene) || []; if (kind === 'error') { line(`SHOT ${JSON.stringify({ error: why })}`); return 4; }
            const faults = why ? [why] : []; line(`SHOT ${JSON.stringify({ faults, frames: 50 })}`); if (faults.length && job.strict) return 4;
            for (let i = 1; i <= 50 && !dead; i += 1) { line(`00:01.000  render           | Video append frame ${i}`); await new Promise((r) => setTimeout(r, 6)); while (bl.hold && i === 20 && !dead) await new Promise((r) => setTimeout(r, 30)); }
            if (dead) { bl.ended += 1; return null; } fs.copyFileSync(path.join(__dirname, '..', 'fixtures', 'hand', 'effect.mp4'), path.join(dir, 'out.mp4')); return 0;
        })();
        return { over, kill: () => { dead = true; } };
    };
    const blender = built('blenderShots.js').blenderShots({ on: () => bl.on, find: () => (bl.here ? 'stand-in' : null), kit: path.join(__dirname, '..', '..', 'assets', 'blender-shot'), run });
    const maker = built('comfyqShots.js').comfyqShots(() => own.direct); const { createShotJobs, installShotJobs } = built('shotJobs.js');
    const jobs = createShotJobs({ folder: async (id) => path.join(tmpDir(), 'projects', path.basename(id)), memory: path.join(tmpDir(), 'shot-jobs.json'), makers: { comfyq: maker, blender }, tables: { ...filmTables(), of: async (id) => filmTables().of(id) }, everyMs: 200, emit: (m) => { if (harnessWin && !harnessWin.isDestroyed()) harnessWin.webContents.send('lol:shots:event', m); } });
    installShotJobs(jobs, maker.cards, maker.guide, blender.state, (channel, fn) => { ipcMain.handle(channel, (_e, ...args) => fn(...args)); });
    const { createOwnBlend, installOwnBlend } = built('ownBlend.js');
    installOwnBlend(createOwnBlend({ folder: async (id) => path.join(tmpDir(), 'projects', path.basename(id)), memory: path.join(tmpDir(), 'film-blends.json'), bring: blender.bring, pick: async () => bl.file }), (channel, fn) => { ipcMain.handle(channel, (_e, ...args) => fn(...args)); });
    ipcMain.handle('harness:blender-shots', (_e, now) => { Object.assign(bl, now || {}); return bl; });
    ipcMain.handle('harness:comfyq', (_e, now) => { if (now && (now.ready !== undefined || now.lost)) Object.assign(q, now); else if (now !== undefined) q.now = now; return q.calls; });
    app.on('will-quit', () => { jobs.end(); blender.end(); q.close(); farm.close(); });
}
const STUDIO_BUILD = path.join(__dirname, '..', '..', 'build', 'main', 'studio.js');
/** @type {any} */
let studio = null;
function wireStudio() {
    let factory = null;
    try { if (fs.existsSync(STUDIO_BUILD)) factory = require(STUDIO_BUILD).createStudio; } catch (e) { console.error('[harness-main] studio build unloadable:', e && e.message); }
    if (typeof factory !== 'function' || !process.env.LOL_HARNESS_NODE) return false;
    // A page of a project runs a graph of the Computer (COMPUTER_BACKEND_PLAN step 3): the real build/main/pageGraphs.js.
    const pageRuns = require(path.join(__dirname, '..', '..', 'build', 'main', 'pageGraphs.js')).pageGraphs((m) => harnessWin.webContents.send('lol:computer:page', m));
    ipcMain.on('lol:computer:page-line', (_e, id, line) => pageRuns.said(id, line));
    let noAgent = '';      // a computer without the coding agent: 'there' (its install works) or 'fails' (it does not)
    ipcMain.handle('harness:no-agent', (_e, how) => { noAgent = String(how || ''); return true; });
    const programs = runBuild && runBuild.createProgramRunner({ electron: require('electron'), nodeLike: fs.readFileSync(NODE_LIKE, 'utf8') });
    // The safety review's attempts against that window, for k54 (run-walls.cjs).
    ipcMain.handle('harness:run-walls', () => require('./run-walls.cjs')({ electron: require('electron'), work: path.join(tmpDir(), 'run-walls'), nodeLike: fs.readFileSync(NODE_LIKE, 'utf8') }));
    // The same program in that window and in the real Node the harness runs on, for k54 to compare.
    ipcMain.handle('harness:run-both', async (_e, q) => {
        const dir = fs.mkdtempSync(path.join(tmpDir(), 'run-both-'));
        for (const [f, text] of Object.entries(q.files)) { fs.mkdirSync(path.dirname(path.join(dir, f)), { recursive: true }); fs.writeFileSync(path.join(dir, f), text); }
        const n = require('child_process').spawnSync(String(process.env.LOL_HARNESS_NODE), q.argv, { cwd: dir, encoding: 'utf8', timeout: 20000, env: { ...process.env, NO_COLOR: '1' } });
        return { node: { code: n.status, out: n.stdout, err: n.stderr }, ours: await programs.run({ files: q.files, others: [], argv: q.argv }) };
    });
    // "Let the agent run commands": the client's own wall (build/main/agentCommand.js), which on Windows comes with the agent's runtime. Where it is not (GitHub,
    // whose Windows is an administrator; a Mac, until it was tried there), nothing is run and the scenario sees the question alone.
    const command = require(path.join(__dirname, '..', '..', 'build', 'main', 'agentCommand.js'));
    const dshDir = process.env.LOL_DSH_DIR || path.join(__dirname, '..', '..', 'dsh', 'build', 'dsh-runtime');
    const agentRt = { node: path.join(dshDir, 'node', 'node.exe'), bin: path.join(dshDir, 'node_modules', '@deepseek-ai', 'dsh', 'lib', 'bin.js') };
    const realWall = process.platform === 'win32' && !process.env.CI && fs.existsSync(agentRt.node) && fs.existsSync(agentRt.bin);
    let noWall = '';
    ipcMain.handle('harness:command-wall', (_e, why) => { noWall = String(why || ''); return realWall; });
    const wall = {
        down: async (_rt, dir, beside) => noWall || (realWall ? command.wallDown(agentRt, dir, beside) : null),
        run: (_rt, dir, words, o) => (realWall ? command.runCommand(agentRt, dir, words, o) : Promise.resolve({ ended: 'done', code: 0, out: 'nothing was run here\n', ms: 10 })),
    };
    const tables = filmTables();
    require(path.join(__dirname, '..', '..', 'build', 'main', 'tables.js')).installTables(tables, (channel, fn) => { ipcMain.handle(channel, (_e, ...args) => fn(...args)); });
    // "Export as an app…": the real export; the system's folder window is a stand-in that answers <tmp>/exported (k69).
    require(path.join(__dirname, '..', '..', 'build', 'main', 'exportApp.js')).installExport({
        projectsRoot: () => path.join(tmpDir(), 'projects'), appPath: path.join(__dirname, '..', '..'), name: async (id) => { try { return JSON.parse(fs.readFileSync(path.join(tmpDir(), 'projects', id, 'project.json'), 'utf8')).name; } catch { return null; } },
        pick: async () => { const d = path.join(tmpDir(), 'exported'); fs.mkdirSync(d, { recursive: true }); return d; }, reveal: (dir) => shellCalls.push({ op: 'reveal', path: dir }),
    }, (channel, fn) => { ipcMain.handle(channel, (_e, ...args) => fn(...args)); });
    // "Documents…": the real folder of documents; the system's window is a stand-in that answers <tmp>/home/Cours 2026, and the farm's reader one that gives each file the text beside it (k72).
    const docsMod = require(path.join(__dirname, '..', '..', 'build', 'main', 'documents.js'));
    // LOL Chat's notes and workspace (k74): the real door, on a stand-in for Open WebUI that is as <tmp>/owui-notes.json says; what it is asked goes to <tmp>/owui-notes.jsonl. Another `version` there: LlmOnLan started again.
    const notesMod = require('./mock-owui-notes.cjs'); /** @type {any} */ let notesDoor = null; let notesVersion = null;
    const notes = notesMod.owui({ wrote: (q) => fs.appendFileSync(path.join(tmpDir(), 'owui-notes.jsonl'), `${JSON.stringify(q.m)}\n`) });
    const chatDoor = () => {
        let s = {}; try { s = JSON.parse(fs.readFileSync(path.join(tmpDir(), 'owui-notes.json'), 'utf8')); } catch { /* as it is at first */ }
        notes.o.gone = s.gone; notes.o.tools = s.renamed ? notesMod.TOOLS().map((t) => (t.name === 'manage_note' ? { ...t, name: 'note' } : t)) : null;
        if (!notesDoor || s.version !== notesVersion) { notesVersion = s.version; notesDoor = require(path.join(__dirname, '..', '..', 'build', 'main', 'chatDoor.js')).createChatDoor({ page: notes.page, ms: 3000 }); }
        return notesDoor;
    };
    const documents = docsMod.createDocuments({
        chat: new Proxy({}, { get: (_t, k) => chatDoor()[k] }),
        dataDir: () => path.join(tmpDir(), 'data'), home: path.join(tmpDir(), 'home'), own: () => [path.join(tmpDir(), 'projects')], reader: () => ({ url: 'http://farm.test', key: 'k' }), there: () => null,
        pick: async () => path.join(tmpDir(), 'home', 'Cours 2026'),
        fetch: async (_u, o) => { await new Promise((r) => setTimeout(r, 700)); return { ok: true, status: 200, json: async () => [{ page_content: Buffer.from(o.body).toString('utf8'), metadata: { page: 1 } }] }; },
    });
    docsMod.installDocuments(documents, { not: (id) => (tables.film(id) ? 'A film of LOL Motion has no folder of documents.' : ''), forgot: (id) => studio.forgetDocuments(id), open: (dir) => shellCalls.push({ op: 'reveal', path: dir }) }, (channel, fn) => { ipcMain.handle(channel, (_e, ...args) => fn(...args)); });
    sweepTables = () => tables.sweep();      // as src/main/index.ts, each time the films are listed
    const make = () => factory({
        wall,
        tables, documents,
        dataDir: () => tmpDir(),
        projectsRoot: () => path.join(tmpDir(), 'projects'),
        farm: () => ({ endpoint: 'http://127.0.0.1:9/v1', key: null, ctxPerSlot: 32768 }),
        runtime: () => (noAgent ? null : { node: String(process.env.LOL_HARNESS_NODE), bin: path.join(__dirname, '..', 'mock-dsh.mjs') }),
        computer: () => ({ url: 'http://127.0.0.1:9/mcp', token: 'harness' }),   // "Use the Computer" can be switched on; the mock calls no tool, a scenario does (k49)
        emit: (m) => { if (harnessWin && !harnessWin.isDestroyed()) harnessWin.webContents.send('lol:studio:event', m); },
        seedSkills: path.join(__dirname, '..', '..', 'assets', 'skills'),
        // three.js r187, copied into a project when its Preview first asks under vendor/three/ (LOLVIBE_SKILLS_PLAN step 2).
        threeLib: path.join(__dirname, '..', '..', 'assets', 'three-r187'),
        scultaLib: path.join(__dirname, '..', '..', 'assets', 'sculta-0.6.0'),
        p5Lib: require(STUDIO_BUILD).p5Files(path.join(__dirname, '..', '..', 'renderer', 'chat')),
        pageLibs: path.join(__dirname, '..', '..', 'assets', 'agent-page'),
        pageAsks: pageRuns.handle,
        // The share listens on loopback in the harness (no firewall prompt) and answers to a TEST-NET name.
        lan: { host: '127.0.0.1', addresses: () => ['192.0.2.10'] },
        // Tokens in memory for the harness (the shell encrypts them with safeStorage).
        tokens: (() => { const m = new Map(); return { safe: () => true, get: (h) => m.get(h) || null, set: (h, t) => { if (t) m.set(h, t); else m.delete(h); return true; } }; })(),
        // VIBE_PAGE_ERRORS_PLAN: the client's own page check (build/main/pageCheck.js, not a copy), with this Electron.
        checkPage: (url, signal) => require(path.join(__dirname, '..', '..', 'build', 'main', 'pageCheck.js')).checkPage(url, { electron: require('electron'), signal }),
        ...(programs ? { runProgram: (q, signal) => programs.run(q, signal) } : {}),
    });
    studio = make();
    // LlmOnLan quit and started again, as far as the studio sees it: the old one disposed (as on will-quit), a new one
    // on the same data folder. The scenario reloads the page after it (k24-preview-keeps-its-page-data).
    ipcMain.handle('harness:studio-restart', async () => { await studio.dispose(); studio = make(); return true; });
    ipcMain.handle('lol:studio:prompt', (_e, o) => (o && typeof o === 'object' ? studio.prompt(o) : { ok: false, code: 'E_ARGS', message: 'bad arguments' }));
    // The client's own capture (build/main/capture.js), not a copy: VIBE_ANNOTATE's picture of the Preview.
    const { captureSelf } = require(path.join(__dirname, '..', '..', 'build', 'main', 'capture.js'));
    ipcMain.handle('lol:studio:capture', (e, rect) => {
        const { BrowserWindow } = require('electron');
        const owner = BrowserWindow.fromWebContents(e.sender);
        const [width, height] = owner && !owner.isDestroyed() ? owner.getContentSize() : [0, 0];
        return captureSelf(e.sender, rect, { width, height });
    });
    ipcMain.handle('lol:studio:tell', (_e, o) => (o && typeof o === 'object' ? studio.tell(o) : { ok: false, code: 'E_ARGS', message: 'bad arguments' }));
    ipcMain.handle('lol:studio:stop', () => studio.stop());
    ipcMain.handle('lol:studio:compact', (_e, o) => studio.compact(o));
    ipcMain.handle('lol:studio:compact-stop', () => studio.compactStop());
    ipcMain.handle('lol:studio:answer', (_e, o) => studio.answer({ turnId: String(o.turnId), id: String(o.id), say: String(o.say) }));
    ipcMain.handle('lol:studio:can-command', (_e, id) => studio.canCommand(String(id)));
    ipcMain.handle('lol:studio:commands', () => studio.commands());
    ipcMain.handle('lol:studio:commands-off', (_e, id) => studio.commandsOff(String(id)));
    ipcMain.handle('lol:studio:skills', () => studio.skills());
    ipcMain.handle('lol:studio:skill-switch', (_e, name, on) => (typeof name === 'string' && typeof on === 'boolean' ? studio.switchSkill(name, on) : { ok: false, code: 'E_ARGS', message: 'bad arguments' }));
    ipcMain.handle('lol:studio:skills-open', () => ({ ok: true }));   // the harness opens no folder on screen
    ipcMain.handle('lol:studio:status', () => studio.status());
    ipcMain.handle('lol:studio:serve', (_e, id) => (typeof id === 'string' ? studio.serve(id) : { ok: false, code: 'E_ARGS', message: 'bad arguments' }));
    ipcMain.handle('lol:studio:install', async (e) => {
        if (noAgent !== 'there') return { ok: false, code: 'E_RUNTIME', message: 'the harness downloads nothing' };
        for (const p of [{ phase: 'check' }, { phase: 'download', percent: 40 }, { phase: 'extract' }]) { e.sender.send('lol:studio:event', { turnId: '', install: p }); await new Promise((r) => setTimeout(r, 400)); }
        noAgent = ''; return { ok: true };
    });
    ipcMain.handle('lol:studio:share', (_e, id, on) => (typeof id === 'string' ? studio.share(id, on === true) : { ok: false, code: 'E_ARGS', message: 'bad arguments' }));
    ipcMain.handle('lol:studio:history', (_e, id) => studio.history(String(id)));
    ipcMain.handle('lol:studio:changes', (_e, id, oid) => studio.changes(String(id), String(oid)));
    ipcMain.handle('lol:studio:commit', (_e, id, msg) => studio.commit(String(id), String(msg)));
    ipcMain.handle('lol:studio:restore', (_e, id, oid) => studio.restore(String(id), String(oid)));
    ipcMain.handle('lol:studio:remote', (_e, id, url) => studio.remote(String(id), url === undefined ? undefined : String(url)));
    ipcMain.handle('lol:studio:token', (_e, id, token) => studio.token(String(id), token === null ? null : String(token)));
    ipcMain.handle('lol:studio:push', (_e, id) => studio.push(String(id)));
    ipcMain.handle('lol:studio:pull', (_e, id) => studio.pull(String(id)));
    app.on('will-quit', () => { void studio.dispose(); });
    wireHand();
    void wireShots();
    console.log('[harness-main] studio wired (mock dsh)');
    return true;
}

// D-C7: the notification's click brings the window forward through the REAL bringForward (build/main/util.js), as
// shell/src/main/index.ts's 'window-forward' does. Absent from an older build: the page falls back to window.focus().
const UTIL_BUILD = path.join(__dirname, '..', '..', 'build', 'main', 'util.js');
function wireWindow() {
    let forward = null;
    try {
        if (fs.existsSync(UTIL_BUILD)) forward = require(UTIL_BUILD).bringForward;
    } catch (e) {
        console.error('[harness-main] util build present but unloadable:', e && e.message);
    }
    if (typeof forward !== 'function') return false;
    ipcMain.handle('lol:window:forward', (e) => forward(BrowserWindow.fromWebContents(e.sender)));
    return true;
}

function createWindow(hasProjects, hasDebugLog, hasIo, hasStudio, hasHome, hasWindow, hasSenses) {
    // The same session the shell gives its main window (see the client-session block above).
    const chatSession = clientDir ? session.fromPath(clientDir, { cache: false }) : session.defaultSession;
    clientFacts.sessionPath = chatSession.getStoragePath();
    writeJson(path.join(tmpDir(), 'client-data.json'), clientFacts);
    const win = new BrowserWindow({
        show: false,
        width: 1264, height: 821, useContentSize: true,   // the page's size, whatever frame Windows draws (thicker on a 125% screen)
        enableLargerThanScreen: true,                     // a Mac cuts a window to its screen otherwise: 1024×768 on GitHub's (2026-12-30)
        webPreferences: {
            contextIsolation: true,
            nodeIntegration: false,
            backgroundThrottling: false,
            preload: path.join(__dirname, 'preload.cjs'),
            nodeIntegrationInSubFrames: true,   // as the app's window: the preload strips WebRTC from every other frame
            session: chatSession,
            additionalArguments: [`--lol-language=${process.env.LOL_HARNESS_LANGUAGE || 'en-US'}`, hasProjects && '--lol-projects=1', hasDebugLog && '--lol-debuglog=1', hasIo && '--lol-io=1', hasStudio && '--lol-studio=1', hasHome && '--lol-home=1', hasWindow && '--lol-window=1', hasSenses && '--lol-senses=1'].filter(Boolean),
        },
    });
    // As the app's window (src/main/index.ts): no WebRTC route out of this page or any frame in it.
    win.webContents.setWebRTCIPHandlingPolicy('disable_non_proxied_udp');
    harnessWin = win;

    // ---- LOL Studio (S0) ---- (navigation veto; mirrored in shell/src/main/index.ts)
    // A SUBFRAME (the sandbox runner, S2) may load itself once and never navigate again; the
    // app's own main-frame navigation is unaffected and stays the business of will-navigate above.
    // EXACT MATCH against the app's own runner, never a substring of the URL (S0 review, finding
    // 3): a project folder may itself contain sandbox/runner.html, and the loose regex let that
    // through. Mirrors the rule in shell/src/main/index.ts exactly, so the harness can SEE it.
    // On Windows without regard to case, as util.ts sameFileUrl: a harness started from a folder typed `c:\…` made
    // RUNNER_URL file:///c:/… against Chromium's file:///C:/…, and every sandbox "could not start" (review 2026-11-15).
    const RUNNER_URL = pathToFileURL(path.join(__dirname, '..', '..', 'renderer', 'chat', 'sandbox', 'runner.html')).href;
    // A guest that stopped answering has its process ended, by the app's own handler (src/main/index.ts, the same words).
    const { answerEndGuest } = require(path.join(__dirname, '..', '..', 'build', 'main', 'pageWindow.js'));
    const runnerUrl = () => RUNNER_URL;
    ipcMain.on('window-end-guest', (e, name) => answerEndGuest(e, name, runnerUrl));
    const bareUrl = (u) => u.split('#')[0].split('?')[0];
    const fold = (u) => (process.platform === 'win32' ? bareUrl(u).toLowerCase() : bareUrl(u));
    win.webContents.on('will-frame-navigate', (e) => {
        if (e.isMainFrame) return;
        const u = String(e.url || '');
        if (fold(u) === fold(RUNNER_URL)) return;
        if (studio && studio.serves(u)) return;   // the IDE's Preview (mirrors shell/src/main/index.ts)
        e.preventDefault();
        windowOpens.push({ url: u, action: 'dropped', ts: Date.now(), frameNavigate: true });
        writeJson(path.join(tmpDir(), 'window-opens.json'), windowOpens);
    });
    // ---- /LOL Studio ----

    // The same split as shell/src/main/index.ts: http(s) would go to the system browser, everything
    // else is dropped on the floor. The harness only RECORDS it — it never opens anything.
    win.webContents.setWindowOpenHandler(({ url }) => {
        const external = /^https?:\/\//i.test(String(url));
        windowOpens.push({ url: String(url), action: external ? 'external' : 'dropped', ts: Date.now() });
        writeJson(path.join(tmpDir(), 'window-opens.json'), windowOpens);
        return { action: 'deny' };
    });

    // A navigation attempt inside the harness window is always a bug in the code under test (a raw
    // <a href> without target=_blank, a form post, a dropped file). Record and block it.
    win.webContents.on('will-navigate', (e, url) => {
        const u = String(url);
        if (u === 'about:blank') return;                                        // h.fresh()
        if (u.startsWith('file://') && u.includes('chat-harness')) return;       // the driver's own reloads
        e.preventDefault();
        windowOpens.push({ url: String(url), action: 'dropped', ts: Date.now(), navigate: true });
        writeJson(path.join(tmpDir(), 'window-opens.json'), windowOpens);
    });

    chatSession.on('will-download', (event, item) => {
        const file = path.join(downloadsDir(), item.getFilename());
        fs.mkdirSync(downloadsDir(), { recursive: true });
        item.setSavePath(file);
        item.once('done', (_e, state) => {
            downloads.push({
                name: item.getFilename(),
                path: file,
                mime: item.getMimeType(),
                bytes: item.getReceivedBytes(),
                url: item.getURL().slice(0, 120),
                state,
                ts: Date.now(),
            });
            writeJson(path.join(tmpDir(), 'downloads.json'), downloads);
        });
    });

    ipcMain.handle('harness:blender', () => {
        try {
            return JSON.parse(fs.readFileSync(path.join(tmpDir(), 'blender.json'), 'utf8'));
        } catch {
            return null;
        }
    });
    ipcMain.handle('harness:windowOpens', () => windowOpens);

    const file = path.join(__dirname, 'page.html');
    win.loadFile(file, QUERY ? { search: QUERY.startsWith('?') ? QUERY : `?${QUERY}` } : undefined);
    if (SHOW) win.showInactive();
    return win;
}

// LOL Vibe's page in a window of its own, for k12-sandbox-a-loop-and-the-page-in-its-own-window: the app's own page and the app's
// own preload in a second window, built as src/main/index.ts buildOwnWindow does, but never shown (the app's route to it,
// installPageWindow, brings it to the front of whoever is working here). `open` a page target, or `eval` a line in it.
let pageWin = null;
ipcMain.handle('get-settings', () => ({ theme: 'dark' }));
ipcMain.handle('harness:page-window', async (_e, op, arg) => {
    if (op === 'eval') return pageWin.webContents.executeJavaScript(String(arg));
    const preload = path.join(__dirname, '..', '..', 'build', 'preload', 'index.js');
    pageWin = new BrowserWindow({
        show: false, width: 1100, height: 760,
        webPreferences: { preload, contextIsolation: true, nodeIntegration: false, nodeIntegrationInSubFrames: true, backgroundThrottling: false, session: harnessWin.webContents.session },
    });
    harnessWin.once('closed', () => { if (!pageWin.isDestroyed()) pageWin.destroy(); });
    ipcMain.once('page-window-ready', (e) => e.sender.send('page-window', { type: 'load', target: arg }));
    await pageWin.loadFile(path.join(__dirname, '..', '..', 'renderer', 'page-window.html'));
    return pageWin.webContents.getOSProcessId();
});

// A page as another computer has it (k67): a hidden window that knows nothing of the client.
let otherWin = null;
ipcMain.handle('harness:other-computer', async (_e, op, arg) => {
    if (op === 'eval') return otherWin.webContents.executeJavaScript(String(arg));
    if (otherWin && !otherWin.isDestroyed()) otherWin.destroy(); if (op === 'close') return true;
    otherWin = new BrowserWindow({ show: false, width: 1100, height: 760, webPreferences: { contextIsolation: true, nodeIntegration: false, backgroundThrottling: false, partition: `other-${Date.now()}` } });
    harnessWin.once('closed', () => { if (!otherWin.isDestroyed()) otherWin.destroy(); });
    await otherWin.loadURL(String(arg)); return true;
});

// The window itself, for p2-notify-forward (D-C7): its state, and a minimize or hide a person would do.
ipcMain.handle('harness:window', (_e, op) => {
    const w = harnessWin;
    if (!w || w.isDestroyed()) return null;
    if (op === 'minimize') w.minimize();
    else if (op === 'hide') w.hide();
    return { visible: w.isVisible(), minimized: w.isMinimized(), focused: w.isFocused() };
});

ipcMain.handle('harness:memory', () => Math.round(app.getAppMetrics().reduce((sum, p) => sum + (p.memory.privateBytes || p.memory.workingSetSize), 0) / 1000));

app.whenReady().then(() => {
    writeJson(path.join(tmpDir(), 'window-opens.json'), windowOpens);
    writeJson(path.join(tmpDir(), 'downloads.json'), downloads);
    writeJson(path.join(tmpDir(), 'shell-calls.json'), shellCalls);
    createWindow(wireProjects(), wireDebugLog(), wireIo(), wireStudio(), wireHome(), wireWindow(), wireSenses());
});

// Nothing here should ever reach the system browser.
app.on('web-contents-created', (_e, contents) => {
    contents.setWindowOpenHandler(({ url }) => {
        windowOpens.push({ url: String(url), action: /^https?:\/\//i.test(String(url)) ? 'external' : 'dropped', ts: Date.now() });
        writeJson(path.join(tmpDir(), 'window-opens.json'), windowOpens);
        return { action: 'deny' };
    });
});

app.on('window-all-closed', () => app.quit());
void shell;
