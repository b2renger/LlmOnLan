// LlmOnLan shell — Electron main process entry.
//
// Boots the window with ComfyQ-styled chrome, supervises the bundled Open WebUI
// sidecar (pointed at the farm via config-bridge), and loads it in a <webview>.
// Discovery (M3) and full Preferences (M4) layer onto this skeleton.

import { app, BrowserWindow, ipcMain, screen, shell, nativeTheme, dialog, session, powerMonitor, protocol, Session, safeStorage, webContents, WebContents, net } from 'electron';
import * as path from 'path';
import * as fs from 'fs';
import * as os from 'os';
import { randomUUID, randomBytes } from 'crypto';
import { pathToFileURL } from 'url';
import { loadSettings, updateSettings } from './store';
import { defaultDataDir, bundledOwuiVersion, sidecarRoot } from './paths';
import { SidecarSupervisor } from './sidecar';
import { McpoSupervisor } from './mcpoSupervisor';
import { bringForward, httpGet, probeBlender, probeMcp, sameOrigin } from './util';
import { Discovery } from './discovery';
import { moveDataDir, dirHasData, NOT_EMPTY } from './dataMigration';
import { clientDataDir, prepareClientData, isInside, CLIENT_DIR_NAME, ClientDataNotice } from './clientData';
import { initAutoUpdate, checkForAppUpdate, quitAndInstallUpdate, setUpdateNotifier, setAutoInstall } from './updater';
import { OWUI_ENABLED } from './clientMode';
import { fetchText } from './io';
import { searchAndRead } from './webSearch';
import { checkPictures, createStudio, p5Files, resolveRuntime, Studio } from './studio';
import { checkPage } from './pageCheck';
import { createProgramRunner, RUN_SCHEME, type RunRequest } from './runProgram';
import { captureSelf } from './capture';
import { send as sendOutput, arm as armOutputs, isArmed as outputsArmed, panic as panicOutputs, SendRequest } from './outputs';
import { configureSerial, registerSerialIpc, grantRequest } from './serial';
import { pageGraphs } from './pageGraphs';
import { startMcpServer, pageCaller, publishedTools, TOOLS as MCP_TOOLS, MCP_PORT, MCP_PATH, COMFYQ_MCP_PATH } from './mcp';
import { createHome, withHome, armingText } from './homeAssistant';
import { createSenses } from './senses';
import { withComfyq } from './comfyqPrompts';
import { makeComfyq } from './comfyqTools';
import { makeComfyqOwn, type Direct } from './comfyqOwn';
import { createHandWork, installHandWork } from './handWork';
import { installExport } from './exportApp';
import { createChatDoor } from './chatDoor';
import { createDocuments, installDocuments } from './documents';
import { validateId } from './projectsPath';
import { createShotJobs, installShotJobs } from './shotJobs';
import { blenderShots } from './blenderShots';
import { KINDS, createOwnBlend, installOwnBlend } from './ownBlend';
import { createTables, installTables } from './tables';
import { comfyqShots } from './comfyqShots';
import { makeAppsDoor, APPS, APPS_PATH, findApp, type AppsDoor } from './appsDoor';
import { makeFileWindow } from './fileWindow';
import { fitPicture } from './pictureFit';
import { makeComfyqImages, imagesWaitMs, IMAGES_PATH } from './comfyqImages';
import { setComputerMcp, setBlenderTools, setTwinmotionTools, twinmotionUrl, setUnrealTools, unrealUrl } from './configBridge';
import { installPageWindow, frameAllowed, answerEndGuest } from './pageWindow';
import { installDocsWindow } from './docsWindow';
import {
    ensureSidecar, applyPendingSidecar, isSidecarInstalled,
    checkOwuiUpdate, downloadOwuiUpdate, repairWanted, updateStaged, SidecarProgress, newestWith, installFrom,
} from './sidecarManager';
import { ShellSettings, DiscoveredFarm, ScanRange, McpoState } from './types';
import {
    farmEndpoint, chooseActive as pickActive, farmContext, connectPlan, FarmContext,
    applyPluginKeys, PluginKeyEntry, keepPending, passwordVerdict, storedFarmKey,
} from './farmSelect';

app.setName('LlmOnLan');

// Default the UI to English. OWUI's frontend picks its language from the webview's
// navigator.language (the OS locale), so we set Chromium's locale to en-US — that
// makes English the default the i18n detector sees. It's still only a DEFAULT: a
// user who picks another language in OWUI's settings overrides it (that choice is
// cached in localStorage, which beats navigator). Must be set before app 'ready'.
// So navigator.language says en-US in every window of ours: a page that needs the computer's own language reads
// `lol.language`, which the main window is given (createWindow).
app.commandLine.appendSwitch('lang', 'en-US');

// The address of the closed window a program of the coding agent runs in (runProgram.ts). Before app 'ready', and one call
// for all the app's own schemes (a second one replaces the first).
protocol.registerSchemesAsPrivileged([RUN_SCHEME]);

// Single-instance: a second launch focuses the existing window.
const gotSingleInstanceLock = app.requestSingleInstanceLock();
if (!gotSingleInstanceLock) {
    app.quit();
}

let win: BrowserWindow | null = null;
// The IDE's coding agent (studio.ts): made on first use; a window reload or a quit ends its turn and its runtime.
let studioApi: Studio | null = null;
// A project's page runs a graph of the Computer (COMPUTER_BACKEND_PLAN step 3): the page in the window asks the person.
const pageRuns = pageGraphs((msg) => { if (win && !win.isDestroyed()) win.webContents.send('lol:computer:page', msg); else throw new Error('no window'); });
/** The Computer's MCP server when this session holds its port — the coding agent's "Use the Computer". */
let computerConn: { url: string; token: string; comfyqUrl?: string; appsUrl?: string; imagesUrl?: string } | null = null;
// Tokens sealed by the OS with safeStorage's async API (Electron 45 deprecates the sync one, 46 removes it). On Windows
// each reads what the other wrote, both ways, Electron 42 ↔ 45 in one data folder (2026-11-26, DEVLOG): a token kept
// before still reads, and one kept now still reads after a way back to 42. Only after app 'ready'.
// ponytail: `shouldReEncrypt` is not acted on (false on Windows); if a rotated key ever sets it, write the token again here.
const seal = async (s: string): Promise<string | null> =>
    (await safeStorage.isAsyncEncryptionAvailable()) ? (await safeStorage.encryptStringAsync(s)).toString('base64') : null;
const unseal = async (b64: string): Promise<string> => (await safeStorage.decryptStringAsync(Buffer.from(b64, 'base64'))).result;
// Home Assistant (homeAssistant.ts): the link a person made in Preferences, its token sealed in
// <userData>/home-assistant.json (none is kept where the OS cannot encrypt). Read once, after 'ready'.
const homeFile = () => path.join(app.getPath('userData'), 'home-assistant.json');
const home = createHome({
    store: {
        load: async () => {
            try {
                const j = JSON.parse(fs.readFileSync(homeFile(), 'utf8'));
                if (typeof j.url !== 'string' || typeof j.token !== 'string') return null;
                return { url: j.url, token: await unseal(j.token) };
            } catch { return null; }
        },
        // false when it could not: no OS encryption, an unwritable settings folder, a file that cannot be deleted.
        save: async (l) => {
            try {
                if (!l) { fs.rmSync(homeFile(), { force: true }); return true; }
                const token = await seal(l.token);
                if (!token) return false;
                fs.writeFileSync(homeFile(), JSON.stringify({ url: l.url, token }));
                return true;
            } catch { return false; }
        },
    },
});
const pushHome = () => { if (win && !win.isDestroyed()) win.webContents.send('lol:home:state', home.status()); };
const sidecar = new SidecarSupervisor();
// The creative apps of this computer behind one tool (appsDoor.ts, APPS_DOOR_PLAN). Its links are signed with the install's token.
let appsDoor: AppsDoor | null = null;
let blenderMaker: ReturnType<typeof blenderShots> | null = null; // Blender for a film's shots; stopped when its switch goes off, and with the app
let comfyqDirect: Direct | null = null; // ComfyQ for a film's shots (comfyqShots.ts); null through the farm's relay
const mcpo = new McpoSupervisor(); // local Blender assistant-tools server (opt-in)
let discovery: Discovery | null = null;

// The farm endpoint OWUI is currently pointed at, and which farm it is.
let currentEndpoint: string | null = null;
let currentModel: string | null = null; // the active farm's default model (→ OWUI DEFAULT_MODELS)
let currentSearxng: string | null = null; // the active farm's SearXNG (→ OWUI web search)
let currentTts: { url: string; voice: string; model: string } | null = null; // active farm's Kokoro (→ OWUI TTS)
let currentExtract: { url: string; key: string } | null = null; // active farm's lol-extract (→ OWUI OCR loader)
let currentEmbed: { url: string; key: string; contract: string } | null = null; // active farm's document search (→ OWUI embedding engine)
let currentStt: { url: string; key: string; model: string } | null = null; // active farm's speech to text (→ OWUI AUDIO_STT_*)
let currentCtxPerSlot: number | null = null; // active farm's per-slot context (→ whole-doc vs top-k RAG)
let currentComfyq = false; // the active farm's ComfyQ plugin is on (→ Open WebUI's image engines, OWUI_IMAGE_EDIT_PLAN)
let currentKey: string | null = null; // the password OWUI was launched with for the active farm (null = open farm)
let activeFarmId: string | null = null;
let booted = false; // true once the initial sidecar start has been kicked off

// ---- LOL Studio (S0) ---- (the Computer's debug log, COMPUTER_PLAN addendum KG; mirrored in chat-harness/main.cjs)
// ONE recorder for the app, created on first use. Its folder is fixed HERE: the renderer never
// names a path. createWindow() reports a crashed or hung renderer into the open recording, because
// the renderer cannot do that for itself, and registerIpc() wires the lol:debugLog:* channels.
const { createDebugLog } = require('./debugLog') as typeof import('./debugLog');
let computerLog: ReturnType<typeof createDebugLog> | null = null;
function debugLog(): ReturnType<typeof createDebugLog> {
    if (!computerLog) {
        computerLog = createDebugLog({
            dir: path.join(app.getPath('userData'), 'logs', 'computer'),
            facts: () => ({
                app: app.getVersion(), electron: process.versions.electron, chrome: process.versions.chrome,
                node: process.versions.node, platform: process.platform, arch: process.arch, os: os.release(),
                cpus: os.cpus().length, ramGB: Math.round(os.totalmem() / 2 ** 30),
            }),
            capture: async () => {
                if (!win || win.isDestroyed()) return null;
                const img = await win.webContents.capturePage();
                return img.isEmpty() ? null : img.toPNG();
            },
            shellApi: {
                showItemInFolder: (target: string) => shell.showItemInFolder(target),
                openPath: (target: string) => shell.openPath(target),
            },
        });
    }
    return computerLog;
}
// `before-quit`, not `will-quit`: the shell's own before-quit handler ends in app.exit(0), which
// never emits will-quit. A beat of delay lets the page's last lines (sent from its pagehide as the
// window closes) land first; the handler below waits for the sidecar for longer than that.
app.on('before-quit', () => {
    const log = computerLog;
    if (log) setTimeout(() => log.close('quit'), 250);
});
// ---- /LOL Studio ----

// Single place that records which farm is active, so discovery's fast poll always
// follows it (see ACTIVE_POLL_MS). Assigning activeFarmId directly is how the two
// drifted apart before.
function setActiveFarm(id: string | null): void {
    activeFarmId = id;
    discovery?.setActiveFarm(id);
}

// --- endpoint + data-dir resolution -----------------------------------------
// The initial endpoint to boot OWUI with, BEFORE discovery refines it: an env
// pin, then last-known-good. Otherwise null → wait briefly for discovery to find
// a farm (see boot()), so we boot OWUI pointed at the reachable LAN address and
// the active-farm match is exact (no 127.0.0.1-vs-LAN-IP churn).
function resolveEndpoint(): string | null {
    const s = loadSettings();
    return process.env.LOL_ENDPOINT || s.lastEndpoint || null;
}
// The farm Open WebUI chats with is always a farm discovery polls (discovery.ts setInUse): without it, a farm reached
// only through the remembered endpoint (another subnet) chatted while the pill said "No server" and the farm counted 0
// clients (the owner's Mac, 2026-12-17).
function pollInUse(): void {
    let host: string | null = null;
    try { host = currentEndpoint ? new URL(currentEndpoint).hostname || null : null; } catch { /* not a URL: nothing to poll */ }
    discovery?.setInUse(host);
}
function resolveDataDir(): string {
    return loadSettings().dataDir || defaultDataDir();
}

// --- the client's own data, in DATA_DIR ---------------------------------------
// Owner rule 2026-09-27: ALL data lives in the data folder — LOL Vibe's history and the
// Computer's graphs and media too, not only OWUI's. Those are the main window's Chromium
// storage (IndexedDB `lol-chat` + localStorage), so the window runs on a session rooted in
// <DATA_DIR>/lol-client instead of the default session under userData (clientData.ts).
// The OWUI <webview> keeps its own `persist:owui` partition under userData: that is a global
// partition whatever the embedder's session, and it holds only OWUI's token and caches.
//
// The file work runs HERE, at module load: before app 'ready', before any session exists, so
// Chromium holds none of these files yet — (1) a Preferences move saved by the last run,
// (2) a DATA_DIR that cannot be written falls back to <userData>/lol-client, (3) a history
// such a fallback kept is brought back, (4) the one-time import of a v0.1.x profile.
// A second instance (no lock) touches nothing.
let clientDir: string | null = null;          // where the main window's session lives; null = the default session
let clientSession: Session | null = null;     // created on first use, after 'ready'
let clientNotices: ClientDataNotice[] = [];   // told to the user once the window asks (get-data-notices)

// A few lines a launch in <userData>/logs/<file>.log; past 1 MB the file starts over (the old one kept as .1).
function logLine(file: string, lines: string[]): void {
    try {
        const dir = path.join(app.getPath('userData'), 'logs');
        fs.mkdirSync(dir, { recursive: true });
        const f = path.join(dir, `${file}.log`);
        try { if (fs.statSync(f).size > 1 << 20) fs.renameSync(f, `${f}.1`); } catch { /* no file yet */ }
        const at = new Date().toISOString();
        fs.appendFileSync(f, lines.map((l) => `${at} ${l}\n`).join(''));
    } catch { /* the log is a convenience */ }
}
function clientDataLog(lines: string[]): void {
    if (!lines.length) return;
    for (const l of lines) console.log('[client-data]', l);
    logLine('client-data', lines);
}

function prepareClientDataAtBoot(): void {
    const sleepSync = (ms: number) => { try { Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, ms); } catch { /* no wait */ } };
    try {
        const s = loadSettings();
        const plan = prepareClientData({
            userDataDir: app.getPath('userData'),
            dataDir: resolveDataDir(),
            settings: {
                pendingClientMove: s.pendingClientMove ?? null,
                legacyClientDataImported: !!s.legacyClientDataImported,
                legacyClientDataStamp: s.legacyClientDataStamp ?? null,
            },
            save: (patch) => { updateSettings(patch); },
            // The last run may still be letting go of its files for a moment after a relaunch.
            attempts: 6,
            sleep: sleepSync,
        });
        clientDir = plan.dir;
        clientNotices = plan.notices;
        clientDataLog(plan.log.concat(`session: ${plan.dir ?? 'default (userData)'}`));
    } catch (e) {
        // Never lose data silently: the default session still holds whatever it held.
        clientDir = null;
        clientNotices = [{ level: 'warn', text: `LlmOnLan could not open its data folder (${(e as Error).message}). This session uses the app's own folder.` }];
        clientDataLog([`prepare failed: ${(e as Error).message}; using the default session`]);
    }
}
if (gotSingleInstanceLock) prepareClientDataAtBoot();

// The main window's session (after 'ready'). `cache: false`: the window loads file:// only and
// talks to the farm with streaming requests, so an HTTP cache in the data folder buys nothing.
function mainWindowSession(): Session | undefined {
    if (!clientDir) return undefined;
    if (!clientSession) {
        try {
            clientSession = session.fromPath(clientDir, { cache: false });
        } catch (e) {
            clientDataLog([`session.fromPath(${clientDir}) failed: ${(e as Error).message}; using the default session`]);
            clientNotices.push({ level: 'warn', text: `LOL Vibe could not open ${clientDir} (${(e as Error).message}). This session uses the app's own folder.` });
            clientDir = null;
            return undefined;
        }
    }
    return clientSession;
}

// Restart the app after a data-folder change: the next boot moves the client session (see
// above). The user confirmed the change in Preferences, so the "Quit LlmOnLan?" prompt is
// skipped the way "Restart & install" skips it. A beat of delay lets the renderer show it.
function relaunchForDataDir(): void {
    quitConfirmed = true;
    setTimeout(() => { app.relaunch(); app.quit(); }, 900);
}

// Stable per-install id for the farm presence heartbeat — generated once, persisted.
function getClientId(): string {
    const s = loadSettings();
    if (s.clientId) return s.clientId;
    const id = randomUUID();
    updateSettings({ clientId: id });
    return id;
}

// Presence heartbeat → the ACTIVE farm's admin panel ("who's connected, how idle").
// Every 10 s, fire-and-forget POST to the farm's open /lol/client-ping with a stable
// id, hostname, platform, app version and the machine's input-idle seconds
// (powerMonitor — "is a human at this machine", not just "is the app open"). Farms
// without httpPort (pre-admin builds) are skipped; an old farm that has httpPort but
// no route just 404s harmlessly. Must never throw or block anything.
function startClientHeartbeat(): void {
    const timer = setInterval(() => {
        try {
            const farm = discovery?.getFarms().find((f) => f.id === activeFarmId) ?? null;
            if (!farm || !farm.httpPort || farm._stale) return;
            const ctl = new AbortController();
            const t = setTimeout(() => ctl.abort(), 3000);
            fetch(`http://${farm._host}:${farm.httpPort}/lol/client-ping`, {
                method: 'POST',
                headers: { 'content-type': 'application/json' },
                body: JSON.stringify({
                    id: getClientId(),
                    name: os.hostname(),
                    platform: process.platform,
                    version: app.getVersion(),
                    idleSec: powerMonitor.getSystemIdleTime(),
                }),
                signal: ctl.signal,
            }).catch(() => {}).finally(() => clearTimeout(t));
        } catch { /* presence is best-effort — never let it break the app */ }
    }, 10000);
    timer.unref();
}

// Auto-apply the active farm's CLIENT-side plugin recommendations (e.g. Blender). A
// recommendation is a positive hint: we only ever turn a client plugin ON, and never
// override an explicit per-machine choice (blenderMcpUserSet), and never auto-disable —
// the user may rely on it. The farm can't run a per-client plugin, only recommend it.
function applyFarmRecommendations(farm: DiscoveredFarm | null): void {
    const recs = Array.isArray(farm?.recommendedClientPlugins) ? farm!.recommendedClientPlugins! : [];
    const s = loadSettings();
    if (recs.includes('blender') && !s.blenderMcpUserSet && !mcpo.isEnabled()) {
        updateSettings({ blenderMcp: true });
        mcpo.setEnabled(true);
    }
}

// The stored password for a keyed farm (null when open, or none entered yet).
function farmKey(f: { id: string; requiresKey?: boolean; _host?: string } | null): string | null {
    if (!f || !f.requiresKey) return null;
    const s = loadSettings();
    const { key, bind } = storedFarmKey(s.farmKeys, s.farmKeyHosts, f);
    if (bind) updateSettings({ farmKeyHosts: { ...(s.farmKeyHosts || {}), [f.id]: f._host as string } });
    return key;
}

// A farm whose password was typed at another address: its card says why it asks again.
function farmKeyMoved(f: { id: string; requiresKey?: boolean; _host?: string }): boolean {
    const s = loadSettings();
    return !!f.requiresKey && storedFarmKey(s.farmKeys, s.farmKeyHosts, f).moved;
}

// Does this client trust the farm (farmSelect pickLeastLoaded)? The id alone is public, so the address must match.
function farmKnown(f: DiscoveredFarm): boolean {
    return loadSettings().knownFarms?.[f.id] === f._host;
}
function trustFarm(f: DiscoveredFarm): void {
    updateSettings({ knownFarms: { ...(loadSettings().knownFarms || {}), [f.id]: f._host } });
}

// A farm we cannot AUTHENTICATE to is not a candidate for auto-connect —
// pointing OWUI at it would just loop 401s. It stays in the list with a lock;
// entering its password there makes it eligible.
function farmUsable(f: DiscoveredFarm): boolean {
    return !(f as { requiresKey?: boolean }).requiresKey || !!farmKey(f as { id: string; requiresKey?: boolean });
}

// Async check that a stored farm password still works; wrong → forget it, so
// selection skips the farm and its card re-prompts. Rate-limited per farm so
// the beacon cadence cannot turn this into a request storm. A farm restarting its
// proxy (502-504, passwordVerdict) keeps the password: it said nothing about it.
const keyCheckAt = new Map<string, number>();
function verifyStoredFarmKey(f: DiscoveredFarm, key: string): void {
    const last = keyCheckAt.get(f.id) || 0;
    if (Date.now() - last < 60000) return;
    keyCheckAt.set(f.id, Date.now());
    const ctrl = new AbortController();
    const t = setTimeout(() => ctrl.abort(), 5000);
    fetch(`${farmEndpoint(f)}/models`, { headers: { authorization: `Bearer ${key}` }, signal: ctrl.signal })
        .then((res) => {
            if (passwordVerdict(res.status) !== 'refused') return;
            const s = loadSettings();
            const next = { ...(s.farmKeys || {}) };
            const hosts = { ...(s.farmKeyHosts || {}) };
            delete next[f.id];
            delete hosts[f.id];
            updateSettings({ farmKeys: next, farmKeyHosts: hosts, lastFarmKey: s.lastFarmKey === key ? null : s.lastFarmKey });
            if (discovery) onFarms({ farms: discovery.getFarms() });
        })
        .catch(() => { /* unreachable ≠ wrong password — keep the key */ })
        .finally(() => clearTimeout(t));
}

// Plugin keys are tied to the farm password: the rules are farmSelect.ts applyPluginKeys; this holds
// the cache and does the fetch.
const pluginKeyCache = new Map<string, PluginKeyEntry>();
const pluginKeyPending = new Set<string>();

function withPluginKeys<T extends DiscoveredFarm>(f: T, key: string | null): T {
    const { farm, fetchSig } = applyPluginKeys(f, key, pluginKeyCache.get(f.id), Date.now());
    if (fetchSig && key) fetchPluginKeys(f, key, fetchSig);
    return farm;
}

function fetchPluginKeys(f: DiscoveredFarm, key: string, sig: string): void {
    if (pluginKeyPending.has(f.id)) return;
    pluginKeyPending.add(f.id);
    const ctrl = new AbortController();
    const t = setTimeout(() => ctrl.abort(), 4000);
    fetch(`http://${f._host}:${f.httpPort || 41997}/lol/plugin-keys`, { headers: { authorization: `Bearer ${key}` }, signal: ctrl.signal })
        .then(async (res) => {
            const keys = res.ok ? await res.json() as Record<string, string | null> : {};
            pluginKeyCache.set(f.id, { sig, keys: keys && typeof keys === 'object' ? keys : {}, retryAt: Date.now() + 60_000 });
            if (res.ok && discovery) onFarms({ farms: discovery.getFarms() });
        })
        .catch(() => { pluginKeyCache.set(f.id, { sig, keys: {}, retryAt: Date.now() + 60_000 }); })
        .finally(() => { clearTimeout(t); pluginKeyPending.delete(f.id); });
}

// Pick the farm OWUI should use (farmSelect.ts holds the rules): the user's pin, else
// the current farm while it is healthy, else last session's, else the least busy.
function chooseActive(farms: DiscoveredFarm[]): DiscoveredFarm | null {
    return pickActive(farms, {
        selectedFarmId: loadSettings().selectedFarmId,
        activeFarmId,
        currentEndpoint,
        usable: farmUsable,
        known: farmKnown,
        now: Date.now(),
    });
}

// What OWUI is running with right now, in farmContext()'s shape (null before any farm).
function currentContext(): FarmContext | null {
    if (currentEndpoint == null) return null;
    return {
        endpoint: currentEndpoint, key: currentKey, model: currentModel, searxng: currentSearxng,
        tts: currentTts, extract: currentExtract, embed: currentEmbed, stt: currentStt, ctxPerSlot: currentCtxPerSlot, comfyq: currentComfyq,
    };
}

// Point OWUI at `chosen` — the ONE path for both discovery's auto-connect and the user's
// pin. The whole context (password included) is compared and persisted together: the pin
// path used to save only lastEndpoint and to leave the password out of the change check,
// so a pinned keyed farm cold-booted with the previous farm's password (docs review SA-4).
function connectTo(chosen: DiscoveredFarm): void {
    setActiveFarm(chosen.id);
    // The first farm this client ever uses is the one it trusts; after that only a person's click or password adds one,
    // so a failover to a stranger never makes it known.
    if (!Object.keys(loadSettings().knownFarms || {}).length) trustFarm(chosen);
    const key = farmKey(chosen as { id: string; requiresKey?: boolean });
    const next = keepPending(farmContext(withPluginKeys(chosen, key), key), chosen, { extract: currentExtract, embed: currentEmbed, stt: currentStt });
    // Persist the whole farm context, not just the endpoint — it seeds the next
    // cold launch so the first sidecar boot is already correctly configured and
    // the first beacon doesn't force a restart (see ShellSettings.lastFarmModel).
    // Saved even when OWUI already runs it, as after a boot that found the farm (connectPlan).
    const plan = connectPlan(next, currentContext(), loadSettings());
    if (plan.save) updateSettings(plan.save);
    if (!plan.repoint) return;
    currentEndpoint = next.endpoint;
    pollInUse();
    currentKey = next.key;
    currentModel = next.model;
    currentSearxng = next.searxng;
    currentTts = next.tts;
    currentExtract = next.extract;
    currentEmbed = next.embed;
    currentStt = next.stt;
    currentCtxPerSlot = next.ctxPerSlot;
    currentComfyq = next.comfyq;
    // A keyed farm connects with its stored password (farmKey); an open farm sends none. The
    // default model + SearXNG + TTS + OCR ride along so OWUI auto-selects the model
    // and gets web search + neural voice + document OCR, all with zero clicks.
    // No-OWUI build: record the endpoint only — repoint would (re)start the OWUI
    // sidecar, which this build must never run even where one is installed.
    if (OWUI_ENABLED) sidecar.repoint(next.endpoint, next.key, next.model, next.searxng, next.tts, next.extract, next.ctxPerSlot, next.embed, next.stt, next.comfyq);
    else sidecar.pointTo(next.endpoint);
}

// Discovery update → forward to the renderer + auto-connect to the active farm.
function onFarms(payload: { farms: DiscoveredFarm[] } & Record<string, unknown>): void {
    // Decorate for the renderer: which keyed farms already have a stored password
    // (the card shows a lock + input for the others), and the key itself so LOL
    // Chat can authenticate its direct fetches. Same-user process boundary — the
    // password was typed in this very app. `selectedFarmId` marks the pinned card and
    // lights the "Automatic" row when nothing is pinned.
    const decorated = {
        ...payload,
        farms: payload.farms.map((f) => {
            const k = farmKey(f as { id: string; requiresKey?: boolean });
            return { ...withPluginKeys(f, k), _hasKey: !!k, _key: k, _keyMoved: farmKeyMoved(f as { id: string; requiresKey?: boolean; _host?: string }) };
        }),
        selectedFarmId: loadSettings().selectedFarmId,
    };
    if (win && !win.isDestroyed()) win.webContents.send('farms', decorated);
    if (!booted || process.env.LOL_ENDPOINT) return; // pinned endpoint: discovery is informational only
    const chosen = chooseActive(payload.farms);
    if (!chosen) return;
    // Rotation detection must not hide inside the context-CHANGED check: the operator
    // rotating the password changes nothing in that comparison, and the stored key
    // silently 401-loops. Verify on every beacon — verifyStoredFarmKey rate-limits
    // itself to one probe per farm per minute. A wrong key is dropped, the farm falls
    // out of auto-connect and its card grows the password prompt again.
    {
        const k = farmKey(chosen as { id: string; requiresKey?: boolean });
        if (k) verifyStoredFarmKey(chosen as DiscoveredFarm, k);
    }
    // Honor the farm's client-plugin recommendations (Blender) — independent of the
    // context change-check, since recommendations can change on a stable endpoint.
    applyFarmRecommendations(chosen);
    connectTo(chosen);
}

// The Blender tools in Open WebUI's env (TOOL_SERVER_CONNECTIONS, BLENDER_TOOLS_ENV_PLAN): what mcpo plans now, and
// Open WebUI restarted when that changed (the switch, or a port mcpo had to change); a no-op otherwise.
function syncBlenderTools(): void {
    setBlenderTools(mcpo.plannedConnection());
    if (OWUI_ENABLED) void sidecar.reloadToolServers();
}

// Twinmotion's and the Unreal Editor's own MCP servers (TWINMOTION_MCP_PLAN, UNREAL_MCP_PLAN, the owner 2026-12-23): in
// Open WebUI's env while their switches are on; Open WebUI restarts when that changes (a switch, a port), as for Blender;
// a no-op otherwise.
function setAppTools(): void {
    const s = loadSettings();
    setTwinmotionTools(s.twinmotionMcp ? { url: twinmotionUrl(s.twinmotionPort) } : null);
    setUnrealTools(s.unrealMcp ? { url: unrealUrl(s.unrealPort) } : null);
}
function syncAppTools(): void {
    setAppTools();
    if (OWUI_ENABLED) void sidecar.reloadToolServers();
}

// Local Blender assistant-tools server (mcpo) state → forward to the renderer, which selects the tool server for new
// chats in the person's settings (app.js seedBlenderToolServer, the user-settings API it already writes); the server
// itself reaches Open WebUI by env (syncBlenderTools).
function onMcpoState(s: McpoState): void {
    syncBlenderTools();
    if (win && !win.isDestroyed()) win.webContents.send('blender-state', { ...s, enabled: mcpo.isEnabled() });
}

// Wait up to ms for discovery to surface a healthy farm; return its endpoint.
function waitForFirstFarm(ms: number): Promise<string | null> {
    return new Promise((resolve) => {
        const t0 = Date.now();
        const tick = () => {
            const f = discovery ? chooseActive(discovery.getFarms()) : null;
            if (f) { setActiveFarm(f.id); return resolve(farmEndpoint(f)); }
            if (Date.now() - t0 > ms) return resolve(null);
            setTimeout(tick, 300);
        };
        tick();
    });
}

// --- theme ------------------------------------------------------------------
function applyTheme(theme: ShellSettings['theme']): void {
    nativeTheme.themeSource = theme === 'system' ? 'system' : theme;
}

// --- renderer push ----------------------------------------------------------
// Each Open WebUI state, with the seconds since launch, in logs/boot.log: how long a boot took and whether
// a farm restarted it (a slow load reported in the field was not measurable without it, 2026-10-07).
let lastBootLine = '';
function pushSidecarState(): void {
    const s = sidecar.getState();
    const l = `${(process.uptime()).toFixed(1)}s ${s.status}${s.endpoint ? ` farm=${s.endpoint}` : ''}${s.message ? ` (${s.message})` : ''}`;
    if (l.slice(l.indexOf(' ')) !== lastBootLine) { lastBootLine = l.slice(l.indexOf(' ')); logLine('boot', [l]); }
    if (win && !win.isDestroyed()) win.webContents.send('sidecar-state', s);
}

// First-run / update download progress for the OWUI sidecar.
function pushSidecarInstall(p: SidecarProgress): void {
    if (win && !win.isDestroyed()) win.webContents.send('sidecar-install', p);
}

/** The sandbox runner, the one subframe an app window may load (EXACT file, compared by util.ts sameFileUrl). */
const runnerUrl = (): string => pathToFileURL(path.join(app.getAppPath(), 'renderer', 'chat', 'sandbox', 'runner.html')).href;

/** The page's own window (VIBE_PAGE_PLAN step 2), routed by pageWindow.ts. */
let pageWindows: ReturnType<typeof installPageWindow> | null = null;
/** The Docs tab in a window of its own, routed by docsWindow.ts. */
let docsWindows: ReturnType<typeof installDocsWindow> | null = null;

/**
 * A page from LOL Vibe in a window of its own: built as the main window is (the same preload in every frame, so the
 * sandbox's frames lose WebRTC and only our page gets the door; the same session, so the same permission rules; WebRTC
 * off; no menu), with the same frame rule (only its page, and the runner below it) and links to the system browser.
 */
const buildPageWindow = (): BrowserWindow => buildOwnWindow('page-window.html', { width: 1100, height: 760, minWidth: 480, title: 'Page — LlmOnLan' });
/** The Docs: narrow and in front, at the right of the screen, so that a tutorial is read beside the app. */
function buildDocsWindow(): BrowserWindow {
    const at = win && !win.isDestroyed() ? screen.getDisplayMatching(win.getBounds()).workArea : screen.getPrimaryDisplay().workArea;
    const width = Math.min(480, at.width);
    const height = Math.min(820, at.height - 40);
    return buildOwnWindow('docs/window.html', { width, height, minWidth: 340, title: 'Docs — LlmOnLan', x: at.x + at.width - width - 16, y: at.y + 20, alwaysOnTop: true });
}

function buildOwnWindow(file: string, options: Electron.BrowserWindowConstructorOptions): BrowserWindow {
    const clientSes = mainWindowSession();
    const pageFile = path.join(app.getAppPath(), 'renderer', ...file.split('/'));
    const pageUrl = pathToFileURL(pageFile).href;
    const w = new BrowserWindow({
        ...options,
        minHeight: 360,
        backgroundColor: '#09090b',
        icon: path.join(app.getAppPath(), 'assets', 'icon.png'),
        show: true,
        webPreferences: {
            preload: path.join(__dirname, '..', 'preload', 'index.js'),
            contextIsolation: true,
            nodeIntegration: false,
            nodeIntegrationInSubFrames: true,
            ...(clientSes ? { session: clientSes } : {}),
        },
    });
    w.webContents.setWebRTCIPHandlingPolicy('disable_non_proxied_udp');
    w.removeMenu();
    w.webContents.on('will-frame-navigate', (e) => {
        if (!frameAllowed(String(e.url || ''), e.isMainFrame, pageUrl, runnerUrl())) e.preventDefault();
    });
    w.webContents.setWindowOpenHandler(({ url }) => {
        if (/^https?:\/\//i.test(url)) shell.openExternal(url);
        return { action: 'deny' };
    });
    w.loadFile(pageFile);
    return w;
}

function createWindow(): void {
    const clientSes = mainWindowSession();
    // USB serial for the Computer (P3a-2): the window's own session, never the OWUI webview's.
    configureSerial(clientSes || session.defaultSession);
    // Its Save window is headed by the address otherwise, which is the whole file for a picture a page made (a data: URL).
    (clientSes || session.defaultSession).on('will-download', (_e, item) => item.setSaveDialogOptions({ title: 'Save', defaultPath: path.join(app.getPath('downloads'), item.getFilename()) }));
    // The Computer's microphone and camera (Sound ● Record, Image ▸ Take a picture — owner, 2026-09-28): granted to
    // the app's own page only (file://); the sandbox guest or anything else asking is refused. Every other request
    // keeps what Electron does without a handler (granted). The OWUI webview has its own partition and handler.
    (clientSes || session.defaultSession).setPermissionRequestHandler((_wc, permission, callback, details) => {
        callback(grantRequest(permission, String((details as { requestingUrl?: string })?.requestingUrl || '')));
    });
    win = new BrowserWindow({
        width: 1280,
        height: 860,
        minWidth: 900,
        minHeight: 600,
        backgroundColor: '#09090b',
        title: 'LlmOnLan',
        icon: path.join(app.getAppPath(), 'assets', 'icon.png'),
        show: true,
        webPreferences: {
            preload: path.join(__dirname, '..', 'preload', 'index.js'),
            contextIsolation: true,
            nodeIntegration: false,
            webviewTag: true, // the main area embeds OWUI in a <webview>
            // Runs the preload in every frame of this window, before that frame's scripts: it gives the `lol` door to the
            // main frame alone, and takes WebRTC out of the others (src/preload/index.ts). NOT Node in a frame.
            nodeIntegrationInSubFrames: true,
            additionalArguments: [`--lol-language=${app.getPreferredSystemLanguages()[0] || ''}`],
            // LOL Vibe + the Computer keep their data in this session: <DATA_DIR>/lol-client.
            ...(clientSes ? { session: clientSes } : {}),
        },
    });
    // The backstop to the preload: no UDP for WebRTC anywhere in this window. Nothing here uses WebRTC.
    win.webContents.setWebRTCIPHandlingPolicy('disable_non_proxied_udp');
    win.removeMenu();
    win.loadFile(path.join(app.getAppPath(), 'renderer', 'index.html'));
    win.webContents.on('did-finish-load', () => { pushSidecarState(); void home.ready().then(pushHome); });
    // Ecosystem plan v2 §3.5: nothing stays armed across a (re)load — outputs start as a dry run, and so do home commands.
    // Disarm on a real reload of the window only: `did-start-loading` also fires for every iframe
    // (the sandbox, a Live guest), which disarmed a graph mid-run while the bar still said LIVE
    // (release critic R1). A crashed renderer disarms too.
    win.webContents.on('did-start-navigation', (d: { isMainFrame?: boolean; isSameDocument?: boolean }) => {
        if (d && d.isMainFrame && !d.isSameDocument) { armOutputs(false); home.arm(null); void studioApi?.dispose(); }
    });
    win.webContents.on('render-process-gone', () => { armOutputs(false); home.arm(null); void studioApi?.dispose(); });

    // ---- LOL Studio (S0) ---- (navigation veto; mirrored in shell/test/chat-harness/main.cjs)
    // The sandbox runner (S2) is a SUBFRAME: it may load itself once and must never navigate
    // again, whatever the guest code tries. The app's own main-frame navigation is unaffected.
    //
    // EXACT MATCH, not a substring test (S0 review, finding 3). A regex over the whole URL also
    // matched .../LOL Studio Projects/<id>/sandbox/runner.html — a two-segment .html path the
    // projects API happily writes — so a project could host its own "runner" and the veto would
    // wave it through. Only the app's own file is allowed, compared after query/hash are stripped, and on Windows without
    // regard to case (util.ts sameFileUrl: a lowercase c:\ app path refused the runner, review 2026-11-15).
    // The window itself stays on the app's own page: anywhere else would run with the preload bridge, and with it the
    // stored farm passwords (review 2026-11-05, TRUST-7). The rule is pageWindow.ts `frameAllowed`, the page window's too;
    // here a subframe may also be the IDE's Preview: a project this app serves on 127.0.0.1 (studio.ts), by exact origin.
    const INDEX_URL = pathToFileURL(path.join(app.getAppPath(), 'renderer', 'index.html')).href;
    win.webContents.on('will-frame-navigate', (e) => {
        const serves = (u: string) => !!(studioApi && studioApi.serves(u));
        if (!frameAllowed(String(e.url || ''), e.isMainFrame, INDEX_URL, runnerUrl(), serves)) e.preventDefault();
    });
    // The page's own window (VIBE_PAGE_PLAN) belongs to this one: it goes when this one goes.
    win.on('closed', () => { pageWindows?.close(); docsWindows?.close(); });
    // ---- /LOL Studio ----

    // ---- LOL Studio (S0) ---- (the Computer's debug log: what the renderer cannot write itself)
    // note() writes only while a recording is open, and synchronously: the renderer may be gone.
    win.webContents.on('render-process-gone', (_e, d) => {
        if (computerLog) computerLog.note({ k: 'main.renderer-gone', reason: d.reason, exitCode: d.exitCode });
    });
    win.webContents.on('preload-error', (_e, _p, error) => {
        if (computerLog) computerLog.note({ k: 'main.preload-error', message: String(error && error.message) });
    });
    win.on('unresponsive', () => { if (computerLog) computerLog.note({ k: 'main.unresponsive' }); });
    win.on('responsive', () => { if (computerLog) computerLog.note({ k: 'main.responsive' }); });
    // ---- /LOL Studio ----

    configureWebviewPermissions();
    // Closing the window closes EVERYTHING (owner decision 2026-09-04): no
    // hide-to-tray, no background sidecar, no lingering farm presence. A client
    // that keeps heartbeating after "close" still looks connected on the farm
    // and holds a seat other people could use — incompatible with how the farm
    // shares slots. The close falls through to window-all-closed → app.quit()
    // → before-quit, which stops the sidecar/mcpo gracefully (data flushed)
    // before the process exits. (This replaces the keep-warm/tray behavior that
    // shipped v0.1.x–v0.1.43; reopening now pays the ~10-20 s OWUI boot again.)
    //
    // And ASK first (owner ask 2026-09-10). Quitting is now genuinely
    // destructive of time — the next launch pays the OWUI boot again — so the X
    // deserves the same confirmation any other irreversible button would get.
    // The prompt is skipped for quits the user already confirmed elsewhere
    // (the updater's "Restart & install", the OWUI-update relaunch).
    win.on('close', (e) => {
        if (quitting || quitConfirmed || !win) return;
        e.preventDefault();
        const { response } = dialog.showMessageBoxSync
            ? { response: dialog.showMessageBoxSync(win, {
                type: 'question',
                buttons: ['Quit', 'Cancel'],
                defaultId: 0,
                cancelId: 1,
                title: 'Quit LlmOnLan',
                message: 'Quit LlmOnLan?',
                detail: 'This stops the chat engine; your seat on the server frees once it has been idle a while. '
                    + 'Your chats and documents stay on this machine. Opening the app again takes a few seconds while the engine restarts.',
                noLink: true,
            }) }
            : { response: 0 };
        if (response !== 0) return;      // Cancel — stay open, nothing stopped
        quitConfirmed = true;
        app.quit();                      // → before-quit does the cleanup
    });

    // A link the window's own page opens in a new window (LOL Vibe's, the Computer's) goes to the
    // system browser, never a new Electron window. Open WebUI's are the webview's: keepOwuiLinks below.
    win.webContents.setWindowOpenHandler(({ url }) => {
        if (/^https?:\/\//i.test(url)) shell.openExternal(url);
        return { action: 'deny' };
    });
}

// A link Open WebUI opens in a new window (a citation, a web search's source, a link in a reply) comes
// from the <webview>, a webContents of its own that the window's handler above never sees. Without a
// handler of its own, Electron (the tag has `allowpopups`) opened it in a new app window on Open WebUI's
// partition. Now any other site goes to the system browser. Open WebUI's own pages (a file it shows,
// /api/v1/files/<id>/content) still open in an app window: it is the one place they are signed in, and
// the system browser gets a 401 there. So does Open WebUI's community site: its "Share to Open WebUI
// Community" opens openwebui.com/<kind>/create and posts the item into that window once it says "loaded"
// (0.11.4's frontend), which a system-browser tab cannot receive. Neither gets the microphone, camera or
// clipboard (configureWebviewPermissions: the sidecar's own origin only). The Farm app does the same for its
// panel (farm-app/src/main/index.ts).
const OWUI_COMMUNITY = 'https://openwebui.com';
function keepOwuiLinks(wc: WebContents): void {
    wc.setWindowOpenHandler(({ url }) => {
        if (sameOrigin(url, sidecar.getState().url) || sameOrigin(url, OWUI_COMMUNITY)) return { action: 'allow' };
        if (/^https?:\/\//i.test(url)) shell.openExternal(url);
        return { action: 'deny' };
    });
    wc.on('did-create-window', (child) => keepOwuiLinks(child.webContents));
}
app.on('web-contents-created', (_e, wc) => {
    if (wc.getType() !== 'webview') return;
    keepOwuiLinks(wc);
    // The webview stays on Open WebUI: a window it opened (the community site) keeps window.opener and could otherwise
    // send it to a look-alike page inside LlmOnLan's window. Any other address goes to the system browser (SEC-2).
    wc.on('will-navigate', (e) => {
        if (sameOrigin(e.url, sidecar.getState().url)) return;
        e.preventDefault();
        if (/^https?:\/\//i.test(e.url)) shell.openExternal(e.url);
    });
});

// Grant the embedded OWUI <webview> the permissions it needs. Electron DENIES these
// by default for a partition, which is why (a) voice mode silently did nothing —
// the MICROPHONE (getUserMedia) was blocked — and (b) OWUI's "copy" buttons didn't
// reach the system clipboard: `navigator.clipboard.writeText` requests the
// `clipboard-sanitized-write` permission, which our handler was refusing. The
// webview runs on the `persist:owui` partition over loopback (127.0.0.1 = a secure
// context), so these APIs are otherwise available; we scope the grant to that
// partition, to this explicit allow-list, and to the sidecar's own origin: a page
// from anywhere else on that partition (a site a link opened) asks in vain.
const OWUI_ALLOWED_PERMS = new Set([
    'media', 'audioCapture', 'videoCapture',      // voice / camera
    'clipboard-read', 'clipboard-sanitized-write', // OWUI copy buttons → system clipboard
]);
function configureWebviewPermissions(): void {
    const ses = session.fromPartition('persist:owui');
    const fromOwui = (url: string | undefined) => sameOrigin(url, sidecar.getState().url);
    ses.setPermissionRequestHandler((_wc, permission, callback, details) => {
        callback(OWUI_ALLOWED_PERMS.has(permission) && fromOwui(details?.requestingUrl));
    });
    // Some Chromium code paths consult the synchronous check handler instead of
    // firing a request; keep the two in lockstep so the mic isn't half-granted.
    ses.setPermissionCheckHandler((_wc, permission, requestingOrigin) => OWUI_ALLOWED_PERMS.has(permission) && fromOwui(requestingOrigin));
}

// --- IPC --------------------------------------------------------------------
function registerIpc(): void {
    // VIBE_PAGE_PLAN step 2: LOL Vibe's page in a window of its own (its messages checked and routed in pageWindow.ts).
    pageWindows = installPageWindow({ ipc: ipcMain, mainWindow: () => win, createWindow: buildPageWindow });
    docsWindows = installDocsWindow({ ipc: ipcMain, mainWindow: () => win, createWindow: buildDocsWindow, workArea: (of) => screen.getDisplayMatching(of).workArea });
    ipcMain.handle('get-sidecar-state', () => sidecar.getState());
    ipcMain.handle('get-settings', () => loadSettings());
    // D-C7: a click on LOL Vibe's notification brings the window that raised it forward; from the page, window.focus()
    // leaves a minimized window in the taskbar (harness p2-notify-forward). Only the asking window, nothing else.
    ipcMain.handle('window-forward', (e) => {
        const ok = bringForward(BrowserWindow.fromWebContents(e.sender));
        if (ok && process.platform === 'darwin') app.focus({ steal: true });
        return ok;
    });
    // A sandbox guest that stopped answering: its process ends with it (pageWindow.ts endGuest). The page waits for the answer:
    // the frame must still be in the page when its process is looked up.
    ipcMain.on('window-end-guest', (e, name) => answerEndGuest(e, name, runnerUrl));

    ipcMain.handle('set-theme', (_e, theme: ShellSettings['theme']) => {
        const s = updateSettings({ theme });
        applyTheme(s.theme);
        return s;
    });

    ipcMain.handle('open-external', (_e, url: string) => {
        if (typeof url === 'string' && /^https?:\/\//i.test(url)) return shell.openExternal(url);
        return false;
    });

    // ---- LOL Studio (S0) ---- (the scratch-projects API, studio plan 3.8; reviewed separately)
    // The projects root is computed HERE, in main, from the shell's own data folder: the renderer
    // never sends an absolute path and only ever learns the string back from root()/path(), for
    // display and "Copy path". The API is re-created when the user moves the data folder, so the
    // projects follow it without a relaunch.
    //
    // Every handler checks arity and argument TYPES before the call, so a compromised renderer
    // still cannot hand write() a number. What is deliberately NOT here: any absolute path as an
    // input, directory creation/removal as such, openExternal, vscode://, child_process, watching.
    const { createProjectsApi } = require('./projects') as typeof import('./projects');
    type ProjectsApi = ReturnType<typeof createProjectsApi>;
    let projectsApi: ProjectsApi | null = null;
    let projectsRoot = '';
    function projects(): ProjectsApi {
        const rootDir = path.join(resolveDataDir(), 'LOL Studio Projects');
        if (!projectsApi || projectsRoot !== rootDir) {
            projectsRoot = rootDir;
            projectsApi = createProjectsApi({
                rootDir,
                shellApi: {
                    showItemInFolder: (target: string) => shell.showItemInFolder(target),
                    openPath: (target: string) => shell.openPath(target),
                },
                ofTable: (id, rel) => tables.made(id, rel),
            });
        }
        return projectsApi;
    }
    const badArgs = Promise.resolve({ ok: false, code: 'E_PATH', message: 'bad arguments' });
    const isStr = (v: unknown): v is string => typeof v === 'string';
    const isObj = (v: unknown): v is Record<string, unknown> => !!v && typeof v === 'object';

    ipcMain.handle('lol:projects:root', () => projects().root());
    // The tables a person gave to their films (tables.ts), beside the projects: those of a film that is gone go now, and each time the films are listed.
    const tables = createTables({ dataDir: resolveDataDir, projectsRoot: () => path.join(resolveDataDir(), 'LOL Studio Projects'), charts: () => require(path.join(app.getAppPath(), 'assets', 'agent-page', 'lol-chart.mjs')) }); tables.sweep();
    installTables(tables, (channel, fn) => { ipcMain.handle(channel, (_e, ...args: unknown[]) => fn(...args)); });
    ipcMain.handle('lol:projects:list', () => { tables.sweep(); documents.sweep(); return projects().list(); });
    ipcMain.handle('lol:projects:create', (_e, input: unknown) => (
        isObj(input) && isStr(input.name) && isStr(input.kind)
            ? projects().create(input as never) : badArgs));
    ipcMain.handle('lol:projects:meta', (_e, id: unknown) => (isStr(id) ? projects().meta(id) : badArgs));
    ipcMain.handle('lol:projects:update', (_e, id: unknown, patch: unknown) => (
        isStr(id) && isObj(patch) ? projects().update(id, patch as never) : badArgs));
    ipcMain.handle('lol:projects:forget', (_e, id: unknown) => (isStr(id) ? projects().forget(id) : badArgs));
    ipcMain.handle('lol:projects:listFiles', (_e, id: unknown) => (isStr(id) ? projects().listFiles(id) : badArgs));
    ipcMain.handle('lol:projects:read', (_e, id: unknown, rel: unknown) => (
        isStr(id) && isStr(rel) ? projects().read(id, rel) : badArgs));
    ipcMain.handle('lol:projects:readBinary', (_e, id: unknown, rel: unknown) => (
        isStr(id) && isStr(rel) ? projects().readBinary(id, rel) : badArgs));
    ipcMain.handle('lol:projects:write', (_e, id: unknown, rel: unknown, text: unknown, o: unknown) => {
        if (!isStr(id) || !isStr(rel) || !isStr(text)) return badArgs;
        const ifMtime = isObj(o) && typeof o.ifMtime === 'number' ? o.ifMtime : undefined;
        return projects().write(id, rel, text, ifMtime === undefined ? undefined : { ifMtime });
    });
    ipcMain.handle('lol:projects:writeBinary', (_e, id: unknown, rel: unknown, base64: unknown) => (
        isStr(id) && isStr(rel) && isStr(base64) ? projects().writeBinary(id, rel, base64) : badArgs));
    ipcMain.handle('lol:projects:remove', (_e, id: unknown, rel: unknown) => (
        isStr(id) && isStr(rel) ? projects().remove(id, rel) : badArgs));
    ipcMain.handle('lol:projects:reveal', (_e, id: unknown) => (isStr(id) ? projects().reveal(id) : badArgs));
    ipcMain.handle('lol:projects:open', (_e, id: unknown) => (isStr(id) ? projects().open(id) : badArgs));
    ipcMain.handle('lol:projects:path', (_e, id: unknown) => (isStr(id) ? projects().path(id) : badArgs));
    // A film's shots changed by hand in EffectCraft or AniCraft (handWork.ts).
    const hand = createHandWork({
        folder: async (id) => { const r = await projects().path(id); return r.ok ? r.path : null; },
        memory: path.join(app.getPath('userData'), 'hand-work.json'),
        emit: (m) => { if (win && !win.isDestroyed()) win.webContents.send('lol:hand:event', m); }, tables,
    });
    installHandWork(hand, (channel, fn) => { ipcMain.handle(channel, (_e, ...args: unknown[]) => fn(...args)); });
    // A film's shot made by ComfyQ (shotJobs.ts, comfyqShots.ts): the same ComfyQ as the chat's, once its door is open (below).
    const comfyqMaker = comfyqShots(() => comfyqDirect);
    // And one drawn by Blender from the agent's scene.py (blenderShots.ts), only while Preferences ▸ Blender is on.
    const blender = blenderMaker = blenderShots({ on: () => mcpo.isEnabled(), find: () => findApp(APPS.find((a) => a.id === 'blender')!), kit: path.join(app.getAppPath(), 'assets', 'blender-shot') });
    installShotJobs(createShotJobs({
        folder: async (id) => { const r = await projects().path(id); return r.ok ? r.path : null; },
        memory: path.join(app.getPath('userData'), 'shot-jobs.json'),
        makers: { comfyq: comfyqMaker, blender }, tables: { ...tables, of: async (id) => tables.of(id) },
        emit: (m) => { if (win && !win.isDestroyed()) win.webContents.send('lol:shots:event', m); },
    }), comfyqMaker.cards, comfyqMaker.guide, blender.state, (channel, fn) => { ipcMain.handle(channel, (_e, ...args: unknown[]) => fn(...args)); });
    // A film's own copy of a Blender file or a 3D model of the person's, picked in this window and nowhere else (ownBlend.ts).
    installOwnBlend(createOwnBlend({
        folder: async (id) => { const r = await projects().path(id); return r.ok ? r.path : null; },
        memory: path.join(app.getPath('userData'), 'film-blends.json'), bring: blender.bring,
        pick: async () => {
            if (!win || win.isDestroyed()) return null; const title = 'Choose the 3D file this shot starts from';      // a Mac shows no title, but the message
            const r = await dialog.showOpenDialog(win, { title, message: title, properties: ['openFile'], filters: [{ name: '3D files', extensions: KINDS }] }); return r.canceled ? null : r.filePaths[0] || null;
        },
    }), (channel, fn) => { ipcMain.handle(channel, (_e, ...args: unknown[]) => fn(...args)); });
    // A folder of the person's documents, for a project that is no film (documents.ts): chosen in this window and nowhere else.
    const theProjects = () => path.join(resolveDataDir(), 'LOL Studio Projects');
    // LOL Chat's notes and workspace, for those who switch them on there: asked in Open WebUI's own page, where the person is signed in, and in no other (chatDoor.ts).
    const chat = createChatDoor({ page: (js) => {
        const at = sidecar.getState().url; const wc = webContents.getAllWebContents().find((w) => w.getType() === 'webview' && !w.isDestroyed() && sameOrigin(w.getURL(), at));
        return wc ? wc.executeJavaScript(js) : Promise.reject(new Error('Open WebUI is not on the screen'));
    } });
    const documents = createDocuments({
        chat,
        dataDir: resolveDataDir, home: app.getPath('home'), own: () => [app.getPath('userData'), theProjects()], reader: () => currentExtract,
        there: () => { try { return fs.readdirSync(theProjects()); } catch { return null; } }, graphs: () => !!clientDir && isInside(resolveDataDir(), clientDir),
        pick: async () => {
            if (!win || win.isDestroyed()) return null; const title = 'Choose the folder of documents';      // a Mac shows no title, but the message
            const r = await dialog.showOpenDialog(win, { title, message: title, buttonLabel: 'Choose this folder', properties: ['openDirectory'] }); return r.canceled ? null : r.filePaths[0] || null;
        },
    });
    installDocuments(documents, {
        not: (id) => (!validateId(id).ok || !fs.existsSync(path.join(theProjects(), id)) ? 'That project is not on this computer.' : tables.film(id) ? 'A film of LOL Motion has no folder of documents.' : ''),
        forgot: (id) => studio().forgetDocuments(id), open: (dir) => { void shell.openPath(dir); },
    }, (channel, fn) => { ipcMain.handle(channel, (_e, ...args: unknown[]) => fn(...args)); });
    // The IDE's coding agent (studio.ts, docs/plans/IDE_PLAN.md): a prompt runs in ONE project folder on the farm's model;
    // its records come back on 'lol:studio:event'. The farm, the password and the paths are main's, never the page's.
    function studio(): Studio {
        if (!studioApi) {
            studioApi = createStudio({
                dataDir: resolveDataDir,
                projectsRoot: () => path.join(resolveDataDir(), 'LOL Studio Projects'),
                farm: () => (currentEndpoint ? { endpoint: currentEndpoint, key: currentKey, ctxPerSlot: currentCtxPerSlot, model: currentModel } : null),
                runtime: () => resolveRuntime(process.env, app.getPath('userData')),
                emit: (m) => { if (win && !win.isDestroyed()) win.webContents.send('lol:studio:event', m); },
                seedSkills: path.join(app.getAppPath(), 'assets', 'skills'),
                computer: () => computerConn,
                pageLibs: path.join(app.getAppPath(), 'assets', 'agent-page'),
                tables, documents,
                pageAsks: pageRuns.handle,
                threeLib: path.join(app.getAppPath(), 'assets', 'three-r187'),
                scultaLib: path.join(app.getAppPath(), 'assets', 'sculta-0.6.0'),
                p5Lib: p5Files(path.join(app.getAppPath(), 'renderer', 'chat')),
                // VIBE_PAGE_ERRORS_PLAN: the page runs once, hidden, reaching nothing outside the project; its errors go
                // under the reply, and only the person's click sends them to the agent.
                checkPage: (url, signal) => checkPage(url, { electron: { BrowserWindow, session }, signal }),
                // VIBE_RUN_PLAN: a program of the agent, in a closed window, when a person let it run its code.
                runProgram: (q, signal) => runProgram(q, signal),
                // Git tokens per host, sealed by the OS (`seal`, above) in <userData>/git-tokens.json; none is kept
                // where the OS cannot encrypt. Read only here, for a push or a pull.
                tokens: {
                    safe: () => safeStorage.isAsyncEncryptionAvailable(),
                    get: async (host) => {
                        try {
                            const all = JSON.parse(fs.readFileSync(gitTokensFile(), 'utf8'));
                            return typeof all[host] === 'string' ? await unseal(all[host]) : null;
                        } catch { return null; }
                    },
                    set: async (host, token) => {
                        const sealed = token ? await seal(token) : null;
                        if (token && !sealed) return false;
                        let all: Record<string, string> = {};
                        try { all = JSON.parse(fs.readFileSync(gitTokensFile(), 'utf8')) || {}; } catch { /* first token */ }
                        if (sealed) all[host] = sealed; else delete all[host];
                        fs.writeFileSync(`${gitTokensFile()}.tmp`, JSON.stringify(all), { flush: true }); fs.renameSync(`${gitTokensFile()}.tmp`, gitTokensFile());   // half a file would lose every token
                        return true;
                    },
                },
            });
        }
        return studioApi;
    }
    // "Export as an app…" (exportApp.ts): a folder that runs without LlmOnLan; the person chooses where, in the system's window.
    installExport({
        projectsRoot: () => path.join(resolveDataDir(), 'LOL Studio Projects'), appPath: app.getAppPath(),
        name: async (id) => { const r = await projects().meta(id); return r.ok ? r.project.name : null; },
        pick: async () => {
            if (!win || win.isDestroyed()) return null; const title = 'Choose where to put the app';      // a Mac shows no title, but the message
            const r = await dialog.showOpenDialog(win, { title, message: title, buttonLabel: 'Put it here', properties: ['openDirectory', 'createDirectory'] }); return r.canceled ? null : r.filePaths[0] || null;
        },
        reveal: (dir) => { void shell.openPath(dir); },
    }, (channel, fn) => { ipcMain.handle(channel, (_e, ...args: unknown[]) => fn(...args)); });
    let programs: ReturnType<typeof createProgramRunner> | null = null;
    const runProgram = (q: RunRequest, signal: AbortSignal) => {
        programs ||= createProgramRunner({ electron: { app, BrowserWindow, session }, nodeLike: fs.readFileSync(path.join(app.getAppPath(), 'assets', 'agent-run', 'node-like.js'), 'utf8') });
        return programs.run(q, signal);
    };
    const gitTokensFile = () => path.join(app.getPath('userData'), 'git-tokens.json');
    const badStudio = Promise.resolve({ ok: false, code: 'E_ARGS', message: 'bad arguments' });
    // What a message, or "Compact now", says of the agent it needs: read once, or the two would name two agents.
    const needsOf = (o: Record<string, unknown>) => ({ projectId: String(o.projectId), model: String(o.model), maxTokens: typeof o.maxTokens === 'number' ? o.maxTokens : undefined, goal: o.goal === true, computer: o.computer === true, run: o.run === true, commands: o.commands === true, vision: o.vision === true });
    ipcMain.handle('lol:studio:prompt', (_e, o: unknown) => {
        if (!isObj(o) || !isStr(o.projectId) || !isStr(o.threadId) || !isStr(o.model) || !isStr(o.text)) return badStudio;
        if (o.text.length > 100000) return Promise.resolve({ ok: false, code: 'E_ARGS', message: 'This message is too long for the coding agent (100,000 characters at most): put the long part in a file of the project and point to it.' });
        if (o.model.length > 200 || o.threadId.length > 200) return badStudio;
        if (o.recap !== undefined && (!isStr(o.recap) || o.recap.length > 20000)) return badStudio;
        if (o.maxTokens !== undefined && typeof o.maxTokens !== 'number') return badStudio;
        if (o.turnId !== undefined && (!isStr(o.turnId) || o.turnId.length > 64)) return badStudio;
        if (o.goal !== undefined && typeof o.goal !== 'boolean') return badStudio;
        if (o.computer !== undefined && typeof o.computer !== 'boolean') return badStudio;
        if (o.vision !== undefined && typeof o.vision !== 'boolean') return badStudio;
        if (o.run !== undefined && typeof o.run !== 'boolean') return badStudio;
        if (o.commands !== undefined && typeof o.commands !== 'boolean') return badStudio;
        // DROP_TO_MESSAGE_PLAN: at most 4 pictures, PNG/JPEG/WebP/GIF in base64 (studio.ts checkPictures).
        const images = checkPictures(o.images);
        if (!images) return badStudio;
        return studio().prompt({ ...needsOf(o), threadId: o.threadId, text: o.text, recap: o.recap as string | undefined, turnId: o.turnId as string | undefined, plan: o.plan === true, images });
    });
    // VIBE_ANNOTATE: the Preview with a person's marks, pictured by main; a renderer pictures only itself (capture.ts).
    ipcMain.handle('lol:studio:capture', (e, rect: unknown) => {
        const owner = BrowserWindow.fromWebContents(e.sender);
        const [width, height] = owner && !owner.isDestroyed() ? owner.getContentSize() : [0, 0];
        return captureSelf(e.sender, rect, { width, height });
    });
    // "Tell it": a sentence for the turn that runs, said while the agent works (SPEAK_WHILE_IT_WORKS_PLAN).
    ipcMain.handle('lol:studio:tell', (_e, o: unknown) => {
        if (!isObj(o) || !isStr(o.turnId) || !isStr(o.id) || !isStr(o.text) || o.text.length > 100000) return badStudio;
        return studio().tell({ turnId: o.turnId, id: o.id, text: o.text });
    });
    ipcMain.handle('lol:studio:stop', () => studio().stop());
    // "Compact now" (VIBE_CONTEXT_PLAN): the agent sums up what it holds of one chat; and the person's Stop of that alone.
    ipcMain.handle('lol:studio:compact', (_e, o: unknown) => {
        if (!isObj(o) || !isStr(o.projectId) || !isStr(o.threadId) || !isStr(o.model) || o.threadId.length > 200) return badStudio;
        return studio().compact({ threadId: o.threadId, ...needsOf(o) });
    });
    ipcMain.handle('lol:studio:compact-stop', () => studio().compactStop());
    // "Let the agent run commands" (AGENT_COMMANDS_PLAN step 2): the person's answer to the one on the screen, by its number; can one run here; the list.
    ipcMain.handle('lol:studio:answer', (_e, o: unknown) => (isObj(o) && isStr(o.turnId) && isStr(o.id) && isStr(o.say) ? studio().answer({ turnId: o.turnId, id: o.id, say: o.say }) : badStudio));
    ipcMain.handle('lol:studio:can-command', (_e, id: unknown) => (isStr(id) ? studio().canCommand(id) : badStudio));
    ipcMain.handle('lol:studio:commands', () => studio().commands());
    ipcMain.handle('lol:studio:commands-off', (_e, id: unknown) => (isStr(id) ? studio().commandsOff(id) : badStudio));
    // SKILL_SWITCH_PLAN: the skills, a switch by name (never a path: studio.ts moveSkill checks it), the folder opened.
    ipcMain.handle('lol:studio:skills', () => studio().skills());
    ipcMain.handle('lol:studio:skill-switch', (_e, name: unknown, on: unknown) => (isStr(name) && typeof on === 'boolean' ? studio().switchSkill(name, on) : badStudio));
    ipcMain.handle('lol:studio:skills-open', async () => {
        const dir = path.join(resolveDataDir(), 'skills');
        fs.mkdirSync(dir, { recursive: true });
        const problem = await shell.openPath(dir);
        return problem ? { ok: false, code: 'E_SKILL', message: problem } : { ok: true };
    });
    ipcMain.handle('lol:studio:status', () => studio().status());
    ipcMain.handle('lol:studio:serve', (_e, id: unknown) => (isStr(id) ? studio().serve(id) : badStudio));
    // Share a project on the LAN: a person's toggle, off by default, forgotten at restart (owner, 2026-09-28).
    ipcMain.handle('lol:studio:share', (_e, id: unknown, on: unknown) => (isStr(id) ? studio().share(id, on === true) : badStudio));
    // The project's history (projectGit.ts): the log, one commit's changes, a person's Save, going back.
    ipcMain.handle('lol:studio:history', (_e, id: unknown) => (isStr(id) ? studio().history(id) : badStudio));
    ipcMain.handle('lol:studio:changes', (_e, id: unknown, oid: unknown) => (isStr(id) && isStr(oid) ? studio().changes(id, oid) : badStudio));
    ipcMain.handle('lol:studio:commit', (_e, id: unknown, msg: unknown) => (isStr(id) && isStr(msg) ? studio().commit(id, msg) : badStudio));
    ipcMain.handle('lol:studio:restore', (_e, id: unknown, oid: unknown) => (isStr(id) && isStr(oid) ? studio().restore(id, oid) : badStudio));
    // The remote (a person-typed https address), its token (write-only from the page), push and pull.
    ipcMain.handle('lol:studio:remote', (_e, id: unknown, url: unknown) => (isStr(id) && (url === undefined || isStr(url)) ? studio().remote(id, url as string | undefined) : badStudio));
    ipcMain.handle('lol:studio:token', (_e, id: unknown, token: unknown) => (isStr(id) && (token === null || isStr(token)) ? studio().token(id, token as string | null) : badStudio));
    ipcMain.handle('lol:studio:push', (_e, id: unknown) => (isStr(id) ? studio().push(id) : badStudio));
    ipcMain.handle('lol:studio:pull', (_e, id: unknown) => (isStr(id) ? studio().pull(id) : badStudio));
    // Install the agent: this version's dsh-runtime-<platform>-<arch>.tar.gz from GitHub (another release's as a
    // fallback, newestWith) into <userData>/dsh-runtime, where resolveRuntime finds it — the sidecar's own download + unpack.
    // A person's click, never automatic; progress rides the studio event channel.
    let installing: Promise<unknown> | null = null;
    ipcMain.handle('lol:studio:install', () => {
        if (installing) return installing;
        const name = `dsh-runtime-${process.platform}-${process.arch}.tar.gz`;
        const say = (p: SidecarProgress) => { if (win && !win.isDestroyed()) win.webContents.send('lol:studio:event', { turnId: '', install: p }); };
        installing = (async () => {
            try {
                say({ phase: 'check' });
                const url = await newestWith(app.getVersion(), name);
                if (!url) return { ok: false, code: 'E_RUNTIME', message: `The coding agent for this computer is not on GitHub (${name}). A new version may be on its way there: try again in an hour.` };
                await studioApi?.dispose();
                await installFrom(url, path.join(app.getPath('userData'), 'dsh-runtime'), say, { precompile: false, label: 'the coding agent' });
                say({ phase: 'done' });
                return { ok: true };
            } catch (e) {
                say({ phase: 'error', message: (e as Error).message });
                return { ok: false, code: 'E_RUNTIME', message: `The coding agent could not be installed: ${(e as Error).message}` };
            } finally { installing = null; }
        })();
        return installing;
    });
    // ---- /LOL Studio ----

    // ---- LOL Studio (S0) ---- (the Computer's debug log, COMPUTER_PLAN addendum KG)
    // Text in, nothing out: no channel reads a file back, and none takes a path. Types are checked
    // here as well as in debugLog.ts, so a garbled call never reaches the fs.
    const badLog = Promise.resolve({ ok: false, code: 'E_ARGS', message: 'bad arguments' });
    ipcMain.handle('lol:debugLog:start', (_e, header: unknown) => (isStr(header) ? debugLog().start(header) : badLog));
    ipcMain.handle('lol:debugLog:append', (_e, text: unknown) => (isStr(text) ? debugLog().append(text) : badLog));
    ipcMain.handle('lol:debugLog:stop', (_e, footer: unknown) => (
        footer === undefined || isStr(footer) ? debugLog().stop(footer) : badLog));
    ipcMain.handle('lol:debugLog:mark', () => debugLog().mark());
    ipcMain.handle('lol:debugLog:reveal', () => debugLog().reveal());
    ipcMain.handle('lol:debugLog:status', () => debugLog().status());
    // ---- /LOL Studio ----

    // ---- LOL Studio (S0) ---- (the Computer's Fetch box: one capped GET, io.ts; ecosystem plan v2 §4.2)
    ipcMain.handle('lol:io:fetch', (_e, url: unknown, opts: unknown) => {
        if (!isStr(url) || url.length > 2048) return Promise.resolve({ ok: false, code: 'E_URL', message: 'bad arguments' });
        // An allowed-hosts list (the Agent's, Open data's): at most 32 short names, else refused whole.
        const hosts = isObj(opts) && Array.isArray((opts as any).hosts) ? (opts as any).hosts : null;
        if (hosts && (hosts.length > 32 || !hosts.every((h: unknown) => isStr(h) && h.length <= 255))) return Promise.resolve({ ok: false, code: 'E_URL', message: 'bad arguments' });
        return fetchText(url, hosts ? { hosts: hosts.map((h: string) => h.toLowerCase()) } : {});
    });
    // The Computer's outputs to the world: ONE choke point (outputs.ts; ecosystem plan v2 §3.5). Disarmed
    // by default and on every window (re)load — see createWindow — so a dry run is the default.
    ipcMain.handle('lol:io:send', (_e, req: unknown) => (
        isObj(req) ? sendOutput(req as unknown as SendRequest) : Promise.resolve({ ok: false, code: 'E_TARGET', message: 'bad arguments' })));
    ipcMain.handle('lol:io:arm', (_e, on: unknown) => armOutputs(on === true));
    ipcMain.handle('lol:io:armed', () => outputsArmed());
    ipcMain.handle('lol:io:panic', () => panicOutputs());
    // The Watch box's engines and models (senses.ts): by name, from our own release, their sums checked. Electron's fetch: a
    // school's proxy is the system's.
    const senses = createSenses({ dir: path.join(app.getPath('userData'), 'senses'), fetch: (u, init) => net.fetch(u, init) });
    ipcMain.handle('lol:senses:missing', (_e, names: unknown) => senses.missing(names));
    ipcMain.handle('lol:senses:read', (e, name: unknown) => senses.read(name, (got) => { if (!e.sender.isDestroyed()) e.sender.send('lol:senses:progress', name, got); }));
    // ---- /LOL Studio ----

    // Home Assistant (homeAssistant.ts): the page links, checks and asks to allow commands; the token never comes back
    // to it, and allowing is a NATIVE dialog here, which no page script and no model can click.
    ipcMain.handle('lol:home:status', async () => { await home.ready(); return home.status(); });
    ipcMain.handle('lol:home:check', async () => ({ ...(await home.check()), ...home.status() }));
    ipcMain.handle('lol:home:link', async (_e, url: unknown, token: unknown) => {
        if (typeof url !== 'string' || typeof token !== 'string' || url.length > 2048 || token.length > 8192) return { ok: false, message: 'bad arguments' };
        const r = await home.setLink(url, token);
        pushHome();
        return r;
    });
    ipcMain.handle('lol:home:disarm', () => { home.arm(null); pushHome(); return home.status(); });
    // The Computer's Home boxes (2026-10-09): reading the devices a person picked is free; a command is checked by the same
    // rules as a model's, and is a dry run unless the Computer's outputs are armed — read HERE, never taken from the page.
    ipcMain.handle('lol:home:read', (_e, ids: unknown, hours: unknown) => home.read(ids, hours));
    ipcMain.handle('lol:home:entities', () => home.entities());
    ipcMain.handle('lol:home:actions', (_e, id: unknown) => home.actionsOf(id));
    ipcMain.handle('lol:home:command', async (_e, req: unknown) => {
        if (!req || typeof req !== 'object') return { code: 'error', text: 'bad arguments', isError: true };
        const r = req as Record<string, unknown>;
        return home.command({ entity_id: r.entity_id, action: r.action, data: r.data }, { outputsArmed: outputsArmed() });
    });
    ipcMain.handle('lol:home:arm', async () => {
        const list = await home.armable();
        if (!list.ok) return { ok: false, message: list.message };
        if (!list.devices.length) return { ok: false, message: 'This home has no device a model could switch.' };
        const opts = {
            type: 'warning' as const,
            buttons: ['Allow commands', 'Cancel'], defaultId: 1, cancelId: 1, noLink: true,
            title: 'Allow home commands',
            message: `Let assistants switch these ${list.devices.length} devices of ${list.home}?`,
            detail: `Home Assistant at ${list.url}. Until LlmOnLan closes, a model in Open WebUI or the IDE's agent may switch exactly these devices, and so may a Home command box on the Computer while you have armed its outputs:\n\n${armingText(list.devices)}\n\nA switch, a button, a helper, a number, a select, a scene or a script does whatever your home made it do. Never by a model, even now: unlocking or opening a lock, disarming an alarm, sounding a siren, opening a valve, a door, a gate or a garage. At most one command a second per device.`,
        };
        const r = win && !win.isDestroyed() ? await dialog.showMessageBox(win, opts) : await dialog.showMessageBox(opts);
        if (r.response !== 0) return { ok: false, cancelled: true };
        if (home.arm(list.devices, list.generation) < 0) return { ok: false, message: 'The link changed while you were deciding: allow commands again.' };
        pushHome();
        return { ok: true, armed: list.devices.length };
    });

    // Manual reload of the embedded OWUI (e.g. after a repoint).
    ipcMain.handle('reload-webview', () => { pushSidecarState(); return true; });

    // Retry a failed/stopped sidecar (the connection screen's Retry button).
    const restartSidecar = async () => {
        // Preserve the farm password across a manual Retry — start() without
        // apiKey nulls it and a keyed farm then 401-loops (the change-check in
        // onFarms compares globals that did not change, so nothing self-heals).
        const activeF = discovery?.getFarms().find((f) => f.id === activeFarmId) ?? null;
        const retryKey = activeF ? farmKey(activeF as { id: string; requiresKey?: boolean }) : loadSettings().lastFarmKey;
        // Open WebUI still starting (the panel showed an error, or a second click): let it finish. A kill inside its
        // first start's migrations breaks its database for good (plans/OWUI_START_PLAN.md).
        if (sidecar.isBooting()) return sidecar.getState();
        await sidecar.stop({ keepState: true });
        await sidecar.start({ endpoint: currentEndpoint, dataDir: resolveDataDir(), apiKey: retryKey, defaultModel: currentModel, searxngUrl: currentSearxng, tts: currentTts, extract: currentExtract, embed: currentEmbed, stt: currentStt, contextPerSlot: currentCtxPerSlot, comfyq: currentComfyq });
        return sidecar.getState();
    };
    ipcMain.handle('restart-sidecar', restartSidecar);
    // The repair button on "keeps exiting" with a half-built database (plans/OWUI_REPAIR_PLAN.md): its files, then Retry.
    ipcMain.handle('repair-owui-db', async () => {
        let done: string | null;
        try { done = sidecar.repairDb(); } catch (e) { return { ok: false, message: `Could not repair: ${(e as Error).message}` }; }
        if (!done) return { ok: false, message: 'Open WebUI is running or starting: nothing to repair.' };
        void restartSidecar();
        return { ok: true, message: done };
    });

    // --- local Blender assistant-tools server (mcpo) ---
    // Toggling this installs (first time) + runs a local mcpo that exposes the
    // Blender MCP server to OWUI. Non-blocking: the install/start progress streams
    // to the renderer over 'blender-state'. Open WebUI restarts once with the server in its env (syncBlenderTools).
    ipcMain.handle('get-blender-state', () => ({ ...mcpo.getState(), enabled: mcpo.isEnabled(), blenderPort: mcpo.getBlenderPort() }));
    // Null until mcpo is ready: the renderer selects the tool server for new chats then.
    ipcMain.handle('get-blender-connection', () => mcpo.getConnection());
    ipcMain.handle('set-blender-enabled', async (_e, on: boolean) => {
        const v = !!on;
        // Mark it a user choice so a farm's Blender recommendation won't override it.
        updateSettings({ blenderMcp: v, blenderMcpUserSet: true });
        if (v) await mcpo.reservePort();   // its address is in Open WebUI's env before mcpo starts
        void mcpo.setEnabled(v); if (!v) blenderMaker?.end();
        syncBlenderTools();
        return { ...mcpo.getState(), enabled: v };
    });
    // Change the Blender add-on socket port (must match the number the add-on shows).
    // Persists + restarts mcpo so Lab's server reconnects on the new BLENDER_MCP_PORT.
    ipcMain.handle('set-blender-port', (_e, port: number) => {
        const p = Math.max(1, Math.min(65535, Math.floor(Number(port)) || 9876));
        updateSettings({ blenderPort: p });
        mcpo.setBlenderPort(p);
        return p;
    });
    // Twinmotion (TWINMOTION_MCP_PLAN): the switch and the port put its server in Open WebUI's env; Test connection asks
    // what answers there (an MCP initialize: Twinmotion's name and version, or why not).
    ipcMain.handle('set-twinmotion-enabled', (_e, on: boolean) => {
        updateSettings({ twinmotionMcp: !!on });
        syncAppTools();
        return !!on;
    });
    ipcMain.handle('set-twinmotion-port', (_e, port: number) => {
        const p = Math.max(1, Math.min(65535, Math.floor(Number(port)) || 8100));
        updateSettings({ twinmotionPort: p });
        syncAppTools();
        return p;
    });
    ipcMain.handle('test-twinmotion-connection', async () => ({ url: twinmotionUrl(loadSettings().twinmotionPort), ...(await probeMcp(twinmotionUrl(loadSettings().twinmotionPort))) }));
    // The Unreal Editor (UNREAL_MCP_PLAN): the same three, on its own setting.
    ipcMain.handle('set-unreal-enabled', (_e, on: boolean) => {
        updateSettings({ unrealMcp: !!on });
        syncAppTools();
        return !!on;
    });
    ipcMain.handle('set-unreal-port', (_e, port: number) => {
        const p = Math.max(1, Math.min(65535, Math.floor(Number(port)) || 8000));
        updateSettings({ unrealPort: p });
        syncAppTools();
        return p;
    });
    ipcMain.handle('test-unreal-connection', async () => ({ url: unrealUrl(loadSettings().unrealPort), ...(await probeMcp(unrealUrl(loadSettings().unrealPort))) }));
    // Test the two hops: (1) the local mcpo proxy serves its OpenAPI spec (tools),
    // The creative apps behind one tool (APPS_DOOR_PLAN): no switch here restarts Open WebUI; its next message asks again.
    ipcMain.handle('set-app-on', async (_e, id: unknown, on: unknown) => {
        const was = loadSettings().appsOn.filter((x) => x !== id);
        if (!appsDoor || !appsDoor.list().some((a) => a.id === id)) return false;
        updateSettings({ appsOn: on === true ? [...was, String(id)] : was });
        if (on !== true) await appsDoor.stop(String(id));
        return on === true;
    });
    ipcMain.handle('set-suggest-apps', (_e, on: unknown) => updateSettings({ suggestApps: on === true }).suggestApps);
    ipcMain.handle('test-app', async (_e, id: unknown) => (appsDoor ? appsDoor.test(String(id)) : { ok: false, why: 'the tool server of this app is not running' }));
    ipcMain.handle('open-apps-folder', async () => { const dir = path.join(resolveDataDir(), 'apps'); fs.mkdirSync(dir, { recursive: true }); return shell.openPath(dir); });
    // Whether new chats have the tool selected; the renderer writes it in the person's settings (app.js selectAppsDoor).
    ipcMain.handle('get-apps-selected', () => !!(computerConn && computerConn.appsUrl && appsDoor && appsDoor.select()));
    // (2) WHAT answers on the Blender port: Blender Lab's MCP extension, the community add-on
    // LlmOnLan no longer speaks to, something else, or nothing (BLENDER_LAB_MCP_PLAN step 3;
    // a port-only check said ✓ for the wrong add-on in A31).
    ipcMain.handle('test-blender-connection', async () => {
        const port = mcpo.getBlenderPort();
        const conn = mcpo.getConnection();
        let mcpoUp = false, toolCount = 0;
        if (conn) {
            try {
                const r = await httpGet(`${conn.url}/openapi.json`, 2500);
                mcpoUp = r.status === 200;
                if (mcpoUp) { try { toolCount = Object.keys(JSON.parse(r.body).paths || {}).length; } catch { /* not JSON */ } }
            } catch { /* mcpoUp stays false */ }
        }
        const blender = await probeBlender('127.0.0.1', port, 2000);
        return { mcpoUp, blender, blenderReachable: blender === 'lab', port, toolCount, enabled: mcpo.isEnabled() };
    });

    // --- discovery (M3) ---
    ipcMain.handle('get-farms', () => ({
        farms: (discovery?.getFarms() ?? []).map((f) => {
            const k = farmKey(f as { id: string; requiresKey?: boolean });
            return { ...withPluginKeys(f, k), _hasKey: !!k, _key: k, _keyMoved: farmKeyMoved(f as { id: string; requiresKey?: boolean; _host?: string }) };
        }),
        manualPeers: discovery?.getManualPeers() ?? [],
        autoScan: discovery?.getAutoScan() ?? true,
        scanRange: discovery?.getScanRange() ?? null,
        selfIps: [],
    }));
    ipcMain.handle('add-manual-peer', (_e, host: string) => {
        const peers = discovery?.addManualPeer(host) ?? [];
        updateSettings({ manualPeers: peers });
        return peers;
    });
    ipcMain.handle('remove-manual-peer', (_e, host: string) => {
        const peers = discovery?.removeManualPeer(host) ?? [];
        updateSettings({ manualPeers: peers });
        return peers;
    });
    ipcMain.handle('set-auto-scan', (_e, on: boolean) => {
        const v = discovery?.setAutoScan(on) ?? on;
        updateSettings({ autoScan: v });
        return v;
    });
    ipcMain.handle('set-scan-range', (_e, r: ScanRange) => {
        const v = discovery?.setScanRange(r) ?? null;
        updateSettings({ scanRange: v });
        return v;
    });
    ipcMain.handle('rescan', () => { discovery?.rescan(); return true; });

    // Enter a keyed farm's password: VERIFY it against the real endpoint first
    // (a stored-but-wrong password would 401-loop OWUI), store it per farm, then
    // make the farm immediately eligible — selected if the user asked for it.
    ipcMain.handle('set-farm-key', async (_e, payload: { farmId: string; key: string }) => {
        const f = (discovery?.getFarms() ?? []).find((x) => x.id === payload?.farmId);
        if (!f) return { ok: false, error: 'Farm not found — is it still on the network?' };
        const key = String(payload.key || '').trim();
        if (!key) return { ok: false, error: 'Enter the password.' };
        try {
            const ctrl = new AbortController();
            const t = setTimeout(() => ctrl.abort(), 5000);
            const res = await fetch(`${farmEndpoint(f)}/models`, {
                headers: { authorization: `Bearer ${key}` }, signal: ctrl.signal,
            });
            clearTimeout(t);
            // 2xx = accepted; 502-504 = the farm is restarting its proxy and cannot say;
            // anything else = not accepted (farmSelect.ts passwordVerdict).
            const verdict = passwordVerdict(res.status);
            if (verdict === 'unknown') return { ok: false, error: 'The farm is restarting: try the password again in a few seconds.' };
            if (verdict === 'refused') return { ok: false, error: 'That password was not accepted.' };
        } catch {
            return { ok: false, error: 'Could not reach the farm to check the password.' };
        }
        const s = loadSettings();
        updateSettings({ farmKeys: { ...(s.farmKeys || {}), [f.id]: key }, farmKeyHosts: { ...(s.farmKeyHosts || {}), [f.id]: f._host } });
        trustFarm(f);
        // Re-run selection so the newly-usable farm connects without another click.
        if (discovery) onFarms({ farms: discovery.getFarms() });
        return { ok: true };
    });

    // --- preferences (M4) ---
    ipcMain.handle('get-prefs', () => {
        const s = loadSettings();
        return {
            dataDir: resolveDataDir(),
            dataDirDefault: defaultDataDir(),
            dataDirIsDefault: !s.dataDir,
            // Where LOL Vibe + the Computer actually live this session. It differs from
            // <dataDir>/lol-client only when the data folder could not be used at boot.
            clientDataDir: clientDir,
            clientDataInDataDir: !!clientDir && path.resolve(clientDir) === path.resolve(clientDataDir(resolveDataDir())),
            theme: s.theme,
            launchAtLogin: s.launchAtLogin,
            autoUpdate: s.autoUpdate,
            shellVersion: app.getVersion(),
            owuiVersion: bundledOwuiVersion(),
            sidecarInstalled: isSidecarInstalled(),
            scanRange: discovery?.getScanRange() ?? null,
            manualPeers: discovery?.getManualPeers() ?? [],
            autoScan: discovery?.getAutoScan() ?? true,
            endpoint: currentEndpoint,
            blenderMcp: s.blenderMcp,
            blenderPort: s.blenderPort,
            blenderState: mcpo.getState(),
            twinmotionMcp: s.twinmotionMcp,
            twinmotionPort: s.twinmotionPort,
            unrealMcp: s.unrealMcp,
            unrealPort: s.unrealPort,
            apps: appsDoor ? appsDoor.list() : [],
            suggestApps: s.suggestApps,
        };
    });

    // Pick a new data folder. Returns { path, hasData } or { canceled: true }.
    ipcMain.handle('choose-data-dir', async () => {
        if (!win) return { canceled: true };
        const res = await dialog.showOpenDialog(win, {
            title: 'Choose a folder for your LlmOnLan data',
            properties: ['openDirectory', 'createDirectory'],
            defaultPath: resolveDataDir(),
        });
        if (res.canceled || !res.filePaths[0]) return { canceled: true };
        const chosen = res.filePaths[0];
        return { canceled: false, path: chosen, hasData: dirHasData(chosen), oldHasData: dirHasData(resolveDataDir()) };
    });

    // Apply a data-folder change. mode: 'move' (copy old→new) | 'fresh' (start empty).
    // Either way the app RESTARTS to finish: the client session (<DATA_DIR>/lol-client, LOL Vibe
    // + the Computer) is held open by Chromium while the app runs, so 'move' copies OWUI's data
    // now, leaves lol-client where it is, and saves `pendingClientMove` — the next boot moves it
    // before the window opens (prepareClientDataAtBoot). 'fresh' just switches: the old data stays
    // where it was, as OWUI's always has.
    ipcMain.handle('set-data-dir', async (_e, payload: { path: string; mode: 'move' | 'fresh' }) => {
        const oldDir = resolveDataDir();
        const newDir = payload && typeof payload.path === 'string' ? payload.path : '';
        if (!newDir || path.resolve(newDir) === path.resolve(oldDir)) return { ok: false, error: 'Same folder.' };
        if (!path.isAbsolute(newDir)) return { ok: false, error: 'Pick a full folder path.' };
        // A data folder inside the client's own session folder would nest one Chromium profile in another.
        for (const held of [clientDataDir(oldDir), clientDir].filter((d): d is string => !!d)) {
            if (isInside(held, newDir)) return { ok: false, error: `Pick a folder outside ${held}.` };
        }
        const mode = payload.mode === 'move' ? 'move' : 'fresh';
        // Moving into a folder that holds anything would write over it (dataMigration.ts NOT_EMPTY): said
        // before Open WebUI stops, so a refusal costs nothing.
        if (mode === 'move' && dirHasData(newDir)) return { ok: false, error: NOT_EMPTY };
        await sidecar.stop({ keepState: true });
        let result: { ok: boolean; error?: string } = { ok: true };
        if (mode === 'move') {
            // The coding agent and its Preview and LAN servers work in `LOL Studio Projects`, which the move
            // copies and then deletes: a file written in between would be lost, and on Windows the agent's
            // working folder would keep the old one from going. They end here, as at a reload.
            await studioApi?.dispose();
            await appsDoor?.stop();
            result = moveDataDir(oldDir, newDir, { exclude: [CLIENT_DIR_NAME] });
        }
        if (!result.ok) {
            // Nothing moved: OWUI comes back on the old folder, exactly as before.
            // Re-thread the farm's model + SearXNG + TTS + OCR so a failed change doesn't drop
            // web search / the default model / voice / OCR (they'd reset to null otherwise). apiKey
            // rides along or a keyed farm 401-loops — sidecar.start NULLS any field not passed.
            const f = discovery?.getFarms().find((x) => x.id === activeFarmId) ?? null;
            const key = f ? farmKey(f as { id: string; requiresKey?: boolean }) : loadSettings().lastFarmKey;
            if (OWUI_ENABLED) {
                await sidecar.start({ endpoint: currentEndpoint, dataDir: oldDir, apiKey: key, defaultModel: currentModel, searxngUrl: currentSearxng, tts: currentTts, extract: currentExtract, embed: currentEmbed, stt: currentStt, contextPerSlot: currentCtxPerSlot, comfyq: currentComfyq });
            }
            return result;
        }
        // 'move' hands the client session over to the next boot. With no clientDir (this session
        // runs on the default session because the v0.1.x import failed) there is nothing to hand
        // over: that import simply runs again, into the new folder. 'fresh' drops any older
        // pending move, so the data it names stays where it is.
        const pendingClientMove = mode === 'move' && clientDir
            ? { from: clientDir, to: clientDataDir(newDir) }
            : null;
        updateSettings({ dataDir: newDir, pendingClientMove });
        clientDataLog([`data folder ${oldDir} -> ${newDir} (${mode}); ${pendingClientMove ? `client move pending ${pendingClientMove.from} -> ${pendingClientMove.to}` : 'no client move'}; relaunching`]);
        relaunchForDataDir();
        return { ok: true, error: result.error, restarting: true, dataDir: newDir };
    });

    // What happened to the client's data at boot (a move landed, a fallback, an import) — told
    // to the user once, as toasts. Pull, not push: the window may not be listening yet at boot.
    ipcMain.handle('get-data-notices', () => {
        const out = clientNotices;
        clientNotices = [];
        return out;
    });

    ipcMain.handle('set-launch-at-login', (_e, on: boolean) => {
        const v = !!on;
        updateSettings({ launchAtLogin: v });
        // A login start opens the window normally. (--hidden/openAsHidden died
        // with keep-warm: a hidden window with no tray would be unreachable.)
        try { app.setLoginItemSettings({ openAtLogin: v }); } catch { /* unsupported platform */ }
        return v;
    });

    ipcMain.handle('set-auto-update', (_e, on: boolean) => {
        const v = updateSettings({ autoUpdate: !!on }).autoUpdate;
        setAutoInstall(v);           // off: a downloaded update waits for "Restart & install"
        if (v) initAutoUpdate(true); // start checking now if just enabled
        return v;
    });

    // --- sidecar install + updates (small installer / download-on-first-run) ---
    // Retry the first-run sidecar download (the install-error overlay's button),
    // then resume the boot that was aborted (resolve endpoint + start OWUI).
    ipcMain.handle('install-sidecar', async () => {
        const res = await ensureSidecar(pushSidecarInstall);
        if (!res.ok) return res;
        let initial = resolveEndpoint();
        if (!initial) initial = await waitForFirstFarm(4500);
        currentEndpoint = initial;
        pollInUse();
        const activeNow = discovery?.getFarms().find((f) => f.id === activeFarmId) ?? null;
        const seedKey = activeNow ? farmKey(activeNow as { id: string; requiresKey?: boolean }) : null;
        const seed = activeNow ? keepPending(farmContext(withPluginKeys(activeNow, seedKey), seedKey), activeNow, { extract: loadSettings().lastFarmExtract, embed: loadSettings().lastFarmEmbed, stt: loadSettings().lastFarmStt }) : null;
        currentModel = seed ? seed.model : null;
        currentSearxng = seed ? seed.searxng : null;
        currentTts = seed ? seed.tts : null;
        currentExtract = seed ? seed.extract : null;
        currentEmbed = seed ? seed.embed : null;
        currentStt = seed ? seed.stt : null;
        currentCtxPerSlot = seed ? seed.ctxPerSlot : null;
        currentComfyq = seed ? seed.comfyq : false;
        // Same key logic as the cold boot — a keyed farm must come back
        // authenticated after the first-run download too.
        currentKey = seed ? seed.key : loadSettings().lastFarmKey;
        booted = true;
        sidecar.start({
            endpoint: initial, dataDir: resolveDataDir(),
            apiKey: currentKey,
            defaultModel: currentModel, searxngUrl: currentSearxng, tts: currentTts, extract: currentExtract, embed: currentEmbed, stt: currentStt, contextPerSlot: currentCtxPerSlot, comfyq: currentComfyq,
        });
        return res;
    });
    // App self-update (electron-updater). check → status; install → quitAndInstall.
    ipcMain.handle('check-app-update', () => checkForAppUpdate());
    // macOS Squirrel closes the windows before quitting; with close-means-quit
    // there is no close interception left to swallow them (the old keep-warm
    // handler once deadlocked "Restart and reinstall" — live mac report 2026-09-02).
    ipcMain.handle('install-app-update', () => { quitConfirmed = true; quitAndInstallUpdate(); return true; });
    // OWUI (sidecar) update — independent of the app binary. check → versions;
    // download → stage to userData/sidecar.pending (applied on next launch).
    ipcMain.handle('check-owui-update', () => checkOwuiUpdate());
    ipcMain.handle('download-owui-update', () =>
        downloadOwuiUpdate((p) => { if (win && !win.isDestroyed()) win.webContents.send('owui-update-progress', p); }));
    // Relaunch the app (applies a staged OWUI update via applyPendingSidecar at boot).
    ipcMain.handle('relaunch-app', () => { quitConfirmed = true; app.relaunch(); app.quit(); return true; });

    // User pins a specific farm (a card click) → persist + repoint immediately; null
    // unpins ("Automatic — least busy"): the current farm stays while it is healthy
    // (sticky, no needless OWUI restart) and least-busy selection applies again on the
    // next boot or failover. Before this, a pin could never be removed (docs review SA-5).
    ipcMain.handle('select-farm', (_e, farmId: string | null) => {
        updateSettings({ selectedFarmId: typeof farmId === 'string' && farmId ? farmId : null });
        const clicked = discovery?.getFarms().find((f) => f.id === farmId);
        if (clicked) trustFarm(clicked);   // a person chose it: it is one of this client's farms now
        const chosen = chooseActive(discovery?.getFarms() ?? []);
        if (chosen) connectTo(chosen);
        discovery?.notify(); // the popover re-marks the pinned card / the Automatic row now
        return chosen?.id ?? null;
    });
}

// --- dev smoke test ---------------------------------------------------------
// LOL_SMOKE_SHOT=<png> + (optional) LOL_SMOKE_WAIT=<ms>: once the sidecar is
// ready (webview has had time to load OWUI), capture the whole window to the PNG
// and quit. A repeatable visual smoke test for CI / manual verification.
function maybeSmokeShot(): void {
    const out = process.env.LOL_SMOKE_SHOT;
    if (!out) return;
    const waitMs = Number(process.env.LOL_SMOKE_WAIT || 9000);
    let shot = false;
    sidecar.on('state', (s) => {
        if (shot || s.status !== 'ready') return;
        shot = true;
        setTimeout(async () => {
            try {
                if (win && !win.isDestroyed()) {
                    // Optionally click an element by id (e.g. open the connection
                    // popover or the Preferences modal) before capturing — for
                    // verifying specific UI in a smoke run.
                    const clickId = process.env.LOL_SMOKE_CLICK || (process.env.LOL_SMOKE_POPOVER ? 'status' : '');
                    if (clickId) {
                        await win.webContents.executeJavaScript(`document.getElementById(${JSON.stringify(clickId)})?.click()`).catch(() => {});
                        await new Promise((r) => setTimeout(r, 700));
                    }
                    // Optionally resize before capturing — verifies the <webview>
                    // re-layouts (the guest viewport must track the element on resize).
                    const resize = process.env.LOL_SMOKE_RESIZE; // "WxH"
                    if (resize && /^\d+x\d+$/.test(resize)) {
                        const [w, h] = resize.split('x').map(Number);
                        win.setContentSize(w, h);
                        await new Promise((r) => setTimeout(r, 1800));
                    }
                    const img = await win.capturePage();
                    fs.writeFileSync(out, img.toPNG());
                    console.log(`[smoke] captured window → ${out}`);
                }
            } catch (e) {
                console.error('[smoke] capture failed:', (e as Error).message);
            } finally {
                app.quit();
            }
        }, waitMs);
    });
    // Also bail out (with whatever we have) if it never goes ready.
    const hardCap = Number(process.env.LOL_SMOKE_TIMEOUT || 200000);
    setTimeout(() => { if (!shot) { console.error('[smoke] sidecar never ready; quitting'); app.quit(); } }, hardCap);
}

// --- lifecycle --------------------------------------------------------------
app.on('second-instance', () => {
    // Second launch: surface the existing window instead of a second process.
    bringForward(win);
});

app.whenReady().then(async () => {
    if (!gotSingleInstanceLock) return; // quitting: the running instance owns the data folder
    void home.ready(); // the kept Home Assistant link, read now so linked() (the MCP tool list) knows it
    const settings = loadSettings();
    applyTheme(settings.theme);
    registerIpc();
    registerSerialIpc();
    // The Computer as an MCP server (owner, 2026-09-27): OWUI (and LOL Vibe's apps) build and run graphs.
    // Loopback only, a per-install token; set before the first sidecar spawn so OWUI boots knowing it.
    {
        const token: string = loadSettings().mcpToken || randomBytes(24).toString('hex');
        if (loadSettings().mcpToken !== token) updateSettings({ mcpToken: token });
        const caller = pageCaller((msg) => { if (win && !win.isDestroyed()) win.webContents.send('lol:mcp:call', msg); else throw new Error('no window'); });
        ipcMain.handle('lol:mcp:answer', (_e, id: unknown, out: unknown) => caller.answered(String(id), out as { text: string; isError?: boolean }));
        // The graphs a person published in the Computer (COMPUTER_BACKEND_PLAN step 2) join the list; the page runs them.
        let published: ReturnType<typeof publishedTools> = [];
        ipcMain.on('lol:computer:page-line', (_e, id: unknown, line: unknown) => pageRuns.said(id, line));
        ipcMain.on('lol:mcp:published', (_e, list: unknown) => { published = publishedTools(list); });
        // OWUI learns the address (and the bearer) only once THIS process holds the port (critic N6): a
        // loopback listen settles in milliseconds, long before the first sidecar spawn.
        // Home Assistant's tools join the list while a home is linked, and are answered HERE, in main — they need no
        // Computer on screen. So are ComfyQ's two prompt-writing tools (comfyqPrompts.ts: bundled data, no network), and
        // Open WebUI's web search (webSearch.ts), against the active farm's SearXNG.
        // ComfyQ in Open WebUI (COMFYQ_PLAN step 4): its own server on this listener, through the ACTIVE farm's relay; a
        // video it fetches is kept in the data folder (comfyq-results), the rest goes to Open WebUI as the tool's result.
        const activeSelf = () => {
            const f = discovery?.getFarms().find((x) => x.id === activeFarmId) ?? null;
            if (!f || !f.httpPort || f._stale) return null;
            const h = f._host.includes(':') ? `[${f._host}]` : f._host;
            return { self: `http://${h}:${f.httpPort}`, key: farmKey(f) };
        };
        const kept = { farm: activeSelf, resultsDir: () => path.join(resolveDataDir(), 'comfyq-results'), secret: token, base: `http://127.0.0.1:${MCP_PORT}` };
        // Since COMFYQ_HANDOVER_PLAN (the owner, 2026-12-29) the tool's calls go to ComfyQ's own server on a machine of
        // the network. "comfyqThroughFarm": true in shell-settings.json puts the farm's relay back, for one release.
        // A file of the person's for a tool of the chat: the system's file window, one for the apps and ComfyQ. `message`: a Mac shows no title.
        const askFile = makeFileWindow<{ text: string; isError?: boolean }>(async ({ title, opens, many }) => {
            if (!win || win.isDestroyed()) return [];
            bringForward(win);
            const r = await dialog.showOpenDialog(win, { title, message: title, properties: many ? ['openFile', 'multiSelections'] : ['openFile'],
                ...(opens.length ? { filters: [{ name: 'Files it opens', extensions: opens }, { name: 'All files', extensions: ['*'] }] } : {}) });
            return r.canceled ? [] : r.filePaths;
        });
        const own = loadSettings().comfyqThroughFarm ? null : makeComfyqOwn({ ...kept, askFile, fit: async (bytes, ext, box) => (win && !win.isDestroyed() ? fitPicture(win.webContents, bytes, ext, box) : null), kept: () => loadSettings().comfyqMachine, keep: (a) => { updateSettings({ comfyqMachine: a }); } });
        comfyqDirect = own ? own.direct : null;
        const comfyq = { ...makeComfyq(kept), ...(own ? { open: own.open } : {}) };
        // The creative apps (APPS_DOOR_PLAN). For an app with a tool of its own, "on" is: that tool is offered to Open WebUI.
        const appOn = (id: string): boolean => {
            const s = loadSettings();
            if (id === 'blender') return mcpo.isEnabled();
            if (id === 'twinmotion') return s.twinmotionMcp;
            if (id === 'unreal') return s.unrealMcp;
            if (id === 'comfyq') return currentComfyq;
            return id === 'lol-graphs' || s.appsOn.includes(id);
        };
        appsDoor = makeAppsDoor({
            root: () => path.join(resolveDataDir(), 'apps'), on: appOn, suggest: () => loadSettings().suggestApps,
            askFile,
            secret: token, base: `http://127.0.0.1:${MCP_PORT}`,
        });
        const srv = await startMcpServer({
            token, version: app.getVersion(), ...withComfyq(withHome(home, () => [...MCP_TOOLS, ...published], caller.call)),
            webSearch: (query, count) => searchAndRead(query, count, { searxngUrl: currentSearxng }),
            comfyq,
            apps: appsDoor,
            // Open WebUI's own Image switch (OWUI_IMAGE_EDIT_PLAN): its picture making and editing, through the same farm.
            images: makeComfyqImages({ farm: activeSelf, waitMs: () => imagesWaitMs(bundledOwuiVersion()) }),
        });
        if (srv) {
            computerConn = { url: `http://127.0.0.1:${MCP_PORT}${MCP_PATH}`, token, comfyqUrl: `http://127.0.0.1:${MCP_PORT}${COMFYQ_MCP_PATH}`, appsUrl: `http://127.0.0.1:${MCP_PORT}${APPS_PATH}`, imagesUrl: `http://127.0.0.1:${MCP_PORT}${IMAGES_PATH}` };
            setComputerMcp(computerConn);
            console.log(`[mcp] the Computer's MCP server on http://127.0.0.1:${MCP_PORT}${MCP_PATH}`);
        } else console.warn(`[mcp] port ${MCP_PORT} is taken: the Computer's MCP server (and web search v2) is off this session`);
    }
    createWindow();

    // Migration from the keep-warm era: installs that enabled launch-at-login
    // before v0.1.44 registered the login item with `--hidden`/openAsHidden —
    // with no tray, a hidden login start would be an unreachable window.
    // Re-register plainly so a login start opens visible.
    if (settings.launchAtLogin) {
        try { app.setLoginItemSettings({ openAtLogin: true }); } catch { /* unsupported platform */ }
    }

    sidecar.on('state', pushSidecarState);
    mcpo.on('state', onMcpoState);
    maybeSmokeShot();

    // Apply a staged OWUI update (downloaded last run) BEFORE anything uses the
    // sidecar — the old OWUI is stopped now, so its files aren't locked (Windows).
    // No sidecar in this build — nothing staged, nothing to apply.
    if (OWUI_ENABLED) applyPendingSidecar();

    setUpdateNotifier((version) => { if (win && !win.isDestroyed()) win.webContents.send('app-update-downloaded', { version }); });
    initAutoUpdate(settings.autoUpdate); // no-op in dev / when disabled

    // Start LAN discovery (beacon listener + sweep + manual peers).
    discovery = new Discovery({ manualPeers: settings.manualPeers, autoScan: settings.autoScan, scanRange: settings.scanRange });
    discovery.on('farms', onFarms);
    discovery.start();
    startClientHeartbeat(); // presence pings to the active farm's admin panel

    // First run of a packaged build: the OWUI sidecar isn't bundled — download it
    // (with progress to the renderer) before starting it. Dev / already-installed
    // returns immediately.
    // Skipped entirely when OWUI is not part of this build: no several-hundred-MB
    // sidecar download on first run, which is most of the client's install weight.
    if (OWUI_ENABLED && app.isPackaged && !isSidecarInstalled()) {
        const res = await ensureSidecar(pushSidecarInstall);
        if (!res.ok) return; // install-error overlay stays up; "Retry" re-runs install-sidecar
    }
    // A repaired chat engine installs itself (owner 2026-11-09): a minute after the start, a rebuilt bundle of the same Open
    // WebUI is downloaded and applies at the next start; a laptop that never opens About kept a broken one for good.
    if (OWUI_ENABLED && app.isPackaged) {
        setTimeout(() => {
            void checkOwuiUpdate().then((r) => (repairWanted(r, updateStaged())
                ? downloadOwuiUpdate((p) => { if (win && !win.isDestroyed()) win.webContents.send('owui-update-progress', p); })
                : null)).catch(() => null);
        }, 60_000);
    }

    // Decide the initial endpoint. If none known, give discovery a short grace
    // period to find a farm so we boot OWUI pointed at it the first time (no
    // restart). Then `onFarms` keeps it repointed as the LAN changes.
    let initial = resolveEndpoint();
    if (!initial) initial = await waitForFirstFarm(4500);
    currentEndpoint = initial;
    pollInUse();
    // If discovery already identified the active farm, boot OWUI with its default
    // model + SearXNG pre-wired. Otherwise fall back to the PERSISTED context from
    // the last session (saved alongside lastEndpoint): booting with nulls here
    // guaranteed the first beacon differed from current*, which forced a repoint —
    // i.e. a full second OWUI boot on nearly every cold launch. With the persisted
    // context, an unchanged farm confirms what we booted with and OWUI starts ONCE;
    // a genuinely changed farm still repoints exactly as before.
    const activeNow = discovery?.getFarms().find((f) => f.id === activeFarmId) ?? null;
    const seedKey = activeNow ? farmKey(activeNow as { id: string; requiresKey?: boolean }) : null;
    const seed = activeNow ? keepPending(farmContext(withPluginKeys(activeNow, seedKey), seedKey), activeNow, { extract: settings.lastFarmExtract, embed: settings.lastFarmEmbed, stt: settings.lastFarmStt }) : null;
    currentModel = seed ? seed.model : settings.lastFarmModel;
    currentSearxng = seed ? seed.searxng : settings.lastFarmSearxng;
    currentTts = seed ? seed.tts : settings.lastFarmTts;
    currentExtract = seed ? seed.extract : settings.lastFarmExtract;
    currentEmbed = seed ? seed.embed : settings.lastFarmEmbed;
    currentStt = seed ? seed.stt : settings.lastFarmStt;
    currentCtxPerSlot = seed ? seed.ctxPerSlot : settings.lastFarmCtxPerSlot;
    currentComfyq = seed ? seed.comfyq : !!settings.lastFarmComfyq;
    // The cold-boot seed rides with lastEndpoint: a keyed farm boots
    // authenticated instead of 401-looping until the first beacon.
    currentKey = seed ? seed.key : settings.lastFarmKey;
    booted = true;
    // Blender assistant tools are OPT-IN (off by default since v0.1.24): enabling it
    // in Settings — or a farm recommendation — brings mcpo up in the background
    // (first launch installs it, ~1 min). Here, before Open WebUI's first start: its env carries mcpo's address and
    // key (chosen now, mcpo answering later), so a launch with them on does not restart Open WebUI once mcpo is up.
    // One-time migration: installs that carry the old on-by-default WITHOUT an explicit user choice
    // (blenderMcpUserSet=false) adopt the new default; an explicit choice is kept.
    let blenderOn = settings.blenderMcp;
    if (blenderOn && !settings.blenderMcpUserSet) {
        updateSettings({ blenderMcp: false });
        blenderOn = false;
    }
    mcpo.setBlenderPort(settings.blenderPort);
    if (blenderOn) { await mcpo.reservePort(); void mcpo.setEnabled(true); }
    setBlenderTools(mcpo.plannedConnection());
    setAppTools();   // Twinmotion's and Unreal's addresses in the env before Open WebUI first starts
    // LOL Vibe talks straight to the farm's OpenAI endpoint, so there is no local
    // process to supervise — discovery alone is enough to be usable.
    if (OWUI_ENABLED) {
        sidecar.start({
            endpoint: initial, dataDir: resolveDataDir(),
            apiKey: currentKey,
            defaultModel: currentModel, searxngUrl: currentSearxng, tts: currentTts, extract: currentExtract, embed: currentEmbed, stt: currentStt, contextPerSlot: currentCtxPerSlot, comfyq: currentComfyq,
        });
    } else {
        sidecar.pointTo(initial);
    }

    app.on('activate', () => {
        if (BrowserWindow.getAllWindows().length === 0) createWindow();
        else bringForward(win);
    });
});

let quitting = false;
// Set once the user has said yes (or a flow that already asked is quitting), so
// the close handler does not ask a second time on the way out.
let quitConfirmed = false;
// The chat window saves what a quit would lose (the LOL Vibe reply on its way, archive A5: a reply quit in its first
// second kept nothing, its text reaching the store only at a 1 s checkpoint). The preload answers "done" at once when
// the page has nothing to save; a page that never answers costs at most QUIT_SAVE_MS of the quit's 4 s.
const QUIT_SAVE_MS = 1500;
function saveWindowBeforeQuit(): Promise<void> {
    const w = win;
    if (!w || w.isDestroyed()) return Promise.resolve();
    const t0 = Date.now();
    return new Promise<void>((resolve) => {
        const done = (how: string): void => {
            clearTimeout(timer); ipcMain.removeListener('app-quitting-done', onDone);
            console.log(`[quit] the window ${how} (${Date.now() - t0} ms)`);
            resolve();
        };
        const onDone = (e: Electron.IpcMainEvent): void => { if (!w.isDestroyed() && e.sender === w.webContents) done('saved'); };
        const timer = setTimeout(() => done('did not answer'), QUIT_SAVE_MS);
        ipcMain.on('app-quitting-done', onDone);
        try { w.webContents.send('app-quitting'); console.log('[quit] asked the window to save'); } catch { done('was gone'); }
    });
}
app.on('before-quit', async (e) => {
    if (quitting) return;
    quitting = true;
    e.preventDefault();
    discovery?.stop(); blenderMaker?.end();
    // A guaranteed exit. This used to be a bare `await` on the cleanup, which is
    // fine until it is not: killTree resolves from a taskkill callback, and
    // anything that wedges there (an unkillable python child, a stuck driver
    // call) left the process ALIVE with no window — indistinguishable, from the
    // outside, from the app refusing to quit. Try to stop cleanly, but exit
    // either way: a lingering background process is the exact thing the owner
    // asked to be rid of (2026-09-10).
    // Lights a graph turned on go dark when the app quits (release critic: Panic on the way out).
    // The page window first, while the main window can still write its last typing (VIBE_PAGE_PLAN, review L6); then the
    // main window saves the reply on its way (A5).
    const windows = (async () => { if (pageWindows) await pageWindows.closeAndFlush(); await saveWindowBeforeQuit(); })();
    const cleanup = Promise.allSettled([windows, sidecar.stop(), mcpo.stop(), panicOutputs(), appsDoor ? appsDoor.stop() : Promise.resolve(), studioApi ? studioApi.dispose() : Promise.resolve()]);
    const deadline = new Promise((r) => setTimeout(r, 4000));
    await Promise.race([cleanup, deadline]);
    app.exit(0);
});

app.on('window-all-closed', () => {
    // ALL platforms, macOS included (a deliberate break from the mac convention,
    // owner decision 2026-09-04): a windowless app still running the sidecar
    // keeps heartbeating the farm and looks like a connected user holding a
    // seat. Close = everything stops (before-quit above does the cleanup).
    app.quit();
});
