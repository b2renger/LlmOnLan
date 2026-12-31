// installer — the first-run setup orchestrator. Turns a clean box into a ready farm
// in five phases, emitting a checklist + progress + log to the wizard:
//
//   1 runtime  download portable CPython + Ollama              (runtimeManager)
//   2 farm     copy the bundled farm code → userData/farm (writable) + write config
//   3 model    pull the model chosen on the first screen, with a real % bar and the time left (app-owned Ollama)
//   4 deps     `lol install` → LiteLLM / SearXNG / OCR venvs, document search on an NVIDIA GPU (reuses that Ollama)
//   5 launch   handed back to index.ts (start the FarmSupervisor, health-wait)
//
// Which model: the first screen looks at the computer (scanSetup) and shows the one that suits it, its size and a
// download time (measureDownload); the person presses Install, or chooses another (docs/plans/FIRST_SETUP_PLAN.md).
//
// Why model BEFORE deps: `lol install` also pulls the configured model, but if it's
// already present install just skips it — so pulling first gives the biggest download
// its own clean progress bar and avoids a double pull. The app owns the Ollama used
// for the pull and STOPS it before launch, so `lol up` starts Ollama itself with the
// right concurrency + context-length env (a reused bare Ollama would default to a
// 4096 context that truncates documents — see farm config.js).

import * as fs from 'fs';
import * as path from 'path';
import * as http from 'http';
import * as os from 'os';
import { spawn, ChildProcess } from 'child_process';
import { randomBytes } from 'crypto';
import {
    farmRoot, farmConfigFile, lolEntry, bundledFarmSource,
    bundledPython, bundledOllamaBin, pythonDir, ollamaDir, runtimeInstalled,
} from './paths';
import { loadSettings, updateSettings } from './store';
import { ensureRuntime, updateBundledPython, updateBundledOllama, ollamaUpdateDue } from './runtimeManager';
import { killTree, findFreePort } from './util';
import { appendFarmLog } from './farmLog';
import { copyTree } from './copyTree';
import { SetupChoice, SetupPhase, SetupPhaseId, SetupProgress, SetupScan, DownloadProgress } from './types';

// The farm's Ollama: the first address of lol.config.json `ollama.hosts` (the farm's own default when it names none), so
// the setup pulls into the Ollama that `lol up` will use, never into another one.
export function ollamaBase(configText?: string | null): string {
    try {
        const h = JSON.parse(configText ?? fs.readFileSync(farmConfigFile(), 'utf8')).ollama?.hosts?.[0];
        if (h) return new URL(h).origin;
    } catch { /* no config yet, or not one we can read */ }
    return 'http://127.0.0.1:11434';
}

// What a dev checkout's ../farm may carry at its top (its venvs and models, its runtime state, the Model storage move
// journal) — never copied into the app's writable farm: it is rebuilt on THIS box by `lol install`, or is this box's
// own. Any name starting with lol.config.json is refused too (farmCopyKeeps): the config and its backups
// (lol.config.json.before-managed-vllm) hold the farm password and the admin token. Keep it in step with the ../farm
// filter in electron-builder.yml (the installer's copy): test/supervisor.test.js checks both against one list.
const FARM_COPY_SKIP = new Set(['.venv', '.searxng', '.extract', '.kokoro', '.classify', '.stt', '.svg', '.models', '.llamacpp', '.basalt', '.strata', '.git', '.lol-runtime.json', '.lol-id', '.lol-secret', '.lol-storage-move.json', '.replaced']);

type Emit = (p: SetupProgress) => void;

const phaseLabels = (model: SetupChoice): Record<SetupPhaseId, string> => ({
    runtime: 'Runtime — Python & Ollama',
    farm: 'Farm code',
    model: `AI model — ${model.name}`,
    deps: `Services — proxy, search, OCR, document search${model.reader ? ` + ${model.reader.name}, which reads scanned pages (${gbText(model.reader.gb)})` : ''}`,
    launch: 'Launch the farm',
});
const PHASE_ORDER: SetupPhaseId[] = ['runtime', 'farm', 'model', 'deps', 'launch'];

// A tiny phase-list state machine so every emit carries the full checklist.
class Phases {
    private list: SetupPhase[];
    current: SetupPhaseId = 'runtime';   // the phase in flight (for error attribution)
    constructor(private emit: Emit, model: SetupChoice) {
        const labels = phaseLabels(model);
        this.list = PHASE_ORDER.map((id) => ({ id, label: labels[id], status: 'pending' as const }));
    }
    private find(id: SetupPhaseId): SetupPhase { return this.list.find((p) => p.id === id)!; }
    private push(extra: Partial<SetupProgress> = {}): void { this.emit({ phases: this.list.map((p) => ({ ...p })), ...extra }); }
    log(line: string): void { this.push({ log: line }); }
    start(id: SetupPhaseId): void { this.current = id; this.find(id).status = 'active'; this.find(id).detail = undefined; this.find(id).percent = undefined; this.push(); }
    detail(id: SetupPhaseId, detail: string, percent?: number): void { const p = this.find(id); p.detail = detail; p.percent = percent; this.push(); }
    done(id: SetupPhaseId): void { const p = this.find(id); p.status = 'done'; p.detail = undefined; p.percent = undefined; this.push(); }
    error(id: SetupPhaseId, message: string): void { this.find(id).status = 'error'; this.push({ error: message }); }
    installed(): void { this.push({ installed: true }); }
}

// --- persistent admin token -------------------------------------------------

// Pinned once + persisted. Written into lol.config.json so `lol up` uses it (not an
// ephemeral per-run token) and the app can seed it into the admin webview so the
// panel unlocks with no prompt.
function ensureAdminToken(): string {
    const s = loadSettings();
    if (s.adminToken) return s.adminToken;
    const tok = randomBytes(24).toString('hex');
    updateSettings({ adminToken: tok });
    return tok;
}

// --- farm copy + config -----------------------------------------------------

// What a refresh never copies: the on-box runtime/state (a dev checkout's), the config and its backups,
// node_modules/.bin (CLI symlinks the farm never uses — it require()s the packages; re-copying them over an existing
// tree threw "ENOENT stat .../node_modules/.bin/js-yaml" and blocked every refresh once), __pycache__ and the generated
// proxy config.
export function farmCopyKeeps(rel: string): boolean {
    const top = rel.split(path.sep)[0];
    if (FARM_COPY_SKIP.has(top) || top.startsWith('lol.config.json')) return false;
    if (/(^|[\\/])(\.bin|__pycache__)([\\/]|$)/.test(rel)) return false;
    return rel.replace(/\\/g, '/') !== 'litellm/config.generated.yaml';
}

function copyFarm(): void {
    const src = bundledFarmSource();
    if (!fs.existsSync(src)) throw new Error(`Bundled farm code not found at ${src}`);
    const failed = copyTree(src, farmRoot(), farmCopyKeeps);
    if (failed.length) throw new Error(`${failed.length} farm file(s) could not be updated: ${failed.slice(0, 6).join(', ')}${failed.length > 6 ? ', …' : ''}`);
}

// `share` picks the network posture: private (false) binds the proxy, discovery AND
// the plugins (web search, OCR, voice — they follow proxy.host) to 127.0.0.1 and turns
// the beacon OFF (no other machine can reach/use the farm); shared (true) binds
// 0.0.0.0 + advertises via the beacon. Everything else is left to
// the farm's zod defaults (SearXNG/OCR on, TTS off, ports, the llamacpp backend).
// contextLength seeds ollama.contextLength on first run; after that the farm panel owns it. A wizard run again (its
// runtime missing) keeps what the file already says: the panel's settings, and above all `storage` (where the models
// are: dropping it would point the farm at its emptied old folders). `model`: the one chosen on the first screen. The
// file's own default chosen again changes nothing; another one takes its place, and `preinstall` (what `lol install`
// downloads besides) follows it: nothing more on a computer whose model also reads the scanned pages.
export function farmConfigFor(existingText: string | null, adminToken: string, share: boolean, contextLength: number | 'auto', model: Pick<SetupChoice, 'id' | 'reader'>): Record<string, unknown> {
    let old: Record<string, any> = {};
    try { old = existingText ? JSON.parse(existingText) || {} : {}; } catch { old = {}; }
    const own = defaultModelOf(old);
    const chosen = own === model.id ? {} : {
        models: [{ id: model.id, default: true }, ...(old.models || []).filter((m: any) => m.id !== own && m.id !== model.id)],
        preinstall: model.reader ? undefined : [],   // undefined: not written, the farm's own default (its reader)
    };
    return {
        name: `${os.hostname()} Farm`,
        ollama: { contextLength },
        ...old,
        ...chosen,
        admin: { ...(old.admin || {}), token: adminToken },
        beacon: { ...(old.beacon || {}), enabled: share },
        proxy: { ...(old.proxy || {}), host: share ? '0.0.0.0' : '127.0.0.1' },
    };
}
function defaultModelOf(cfg: Record<string, any>): string | null {
    const models: any[] = Array.isArray(cfg.models) ? cfg.models : [];
    return (models.find((m) => m.default) || models[0] || {}).id || null;
}
function readFarmConfig(): string | null {
    try { return fs.readFileSync(farmConfigFile(), 'utf8'); } catch { return null; /* first run */ }
}
function writeFarmConfig(adminToken: string, share: boolean, contextLength: number | 'auto', model: SetupChoice): void {
    fs.writeFileSync(farmConfigFile(), JSON.stringify(farmConfigFor(readFarmConfig(), adminToken, share, contextLength, model), null, 2) + '\n', 'utf8');
}

// The model name and context window used to be written here too. They moved into the
// farm itself (farm/src/commands/up.js control API), which is the only place that
// knows WHICH ENGINE is serving — llama-server takes its context and alias as argv and
// splits the context across slots; Ollama takes num_ctx per request. Writing the file
// from out here could only ever guess, and guessed wrong on the default backend.
// Setup runs ONCE, but the bundled farm code changes with every app update — so re-copy
// it over userData/farm when the app version differs from what we last copied. copyFarm's
// skip-list preserves the built venvs (.venv/.searxng/.extract), lol.config.json, and the
// runtime state, so this refreshes ONLY the code (src/bin/node_modules). Without this, a
// farm-side fix shipped in an app update would never reach an already-installed farm.
export async function refreshFarmCodeIfUpdated(appVersion: string, onWork?: (message: string) => void): Promise<void> {
    if (!fs.existsSync(lolEntry())) return; // not installed yet — setup will copy it
    if (loadSettings().farmCodeVersion === appVersion) return;
    // The window says what the wait is (index.ts: the supervisor's announce, which takes one message), only when there is
    // one; the Ollama download, when one is due, is the longest part.
    const ollamaDue = await ollamaUpdateDue();
    if (onWork) onWork(ollamaDue
        ? `Updating the farm after the app update (LiteLLM, Python, and Ollama ${ollamaDue}, a download of up to 1.7 GB): a few minutes…`
        : 'Updating the farm after the app update (LiteLLM, Python): a minute or two…');
    try {
        copyFarm();
        // The bundled Python's security fixes (RUNTIME_UPDATE_PLAN): a newer build of the same CPython, swapped in while
        // the farm is stopped, before pip below runs on it. A failed one leaves farmCodeVersion as it was (tried again).
        const py = await updateBundledPython(farmVenvPythons());
        if (!py.ok) throw new Error(py.message);
        if (py.message) appendFarmLog(`[farm] ${py.message}
`);
        // farm-side pip fixes (the LiteLLM and fastapi pins) reach an installed venv here. A failed one leaves
        // farmCodeVersion as it was, so the next start tries again (the farm starts on the LiteLLM it has).
        const err = await repairLitellmVenv();
        if (err) throw new Error(err);
        // The pinned Ollama (OLLAMA_UPDATE_PLAN): an installed farm keeps the first one it downloaded otherwise. Checked on
        // the farm's own models folder before it stays; a failed one leaves the old one and is tried at the next start.
        const ol = await updateBundledOllama(ollamaModelsEnv());
        if (!ol.ok) throw new Error(ol.message);
        if (ol.message) appendFarmLog(`[farm] ${ol.message}\n`);
        updateSettings({ farmCodeVersion: appVersion });
        console.log(`[farm] refreshed farm code to app v${appVersion}`);
    } catch (e) {
        // The console of a packaged app goes nowhere: farm.log is what the operator (and Settings ▸ logs) can read.
        const msg = `The farm's code could not all be updated to v${appVersion}: ${(e as Error).message}. The farm starts`
            + ' with the files it has, and the update is tried again at the next start of the Farm app (quitting it stops'
            + ' the vLLM the farm runs, which frees a file it holds).';
        console.warn('[farm]', msg);
        appendFarmLog(`${msg}\n`);
    }
}

// Every venv in the farm's folder (`.venv`, `.searxng/venv`, …: a `pyvenv.cfg` one or two levels down), as its python:
// each must still run once the bundled Python is swapped (updateBundledPython).
export function farmVenvPythons(root = farmRoot()): string[] {
    const isWin = process.platform === 'win32';
    const out: string[] = [];
    const walk = (dir: string, depth: number): void => {
        let entries: fs.Dirent[];
        try { entries = fs.readdirSync(dir, { withFileTypes: true }); } catch { return; }
        for (const e of entries) {
            if (!e.isDirectory() || e.name === 'node_modules') continue;
            const d = path.join(dir, e.name);
            if (fs.existsSync(path.join(d, 'pyvenv.cfg'))) out.push(path.join(d, isWin ? 'Scripts' : 'bin', isWin ? 'python.exe' : 'python'));
            else if (depth > 0) walk(d, depth - 1);
        }
    };
    walk(root, 1);
    return out;
}

// The farm's LiteLLM venv is built ONCE at setup and never touched by a code refresh, so a
// dependency fix wouldn't otherwise reach an already-installed farm. Enforce both pins here on
// an app update: LiteLLM itself (2026-11-14: 1.97.0 → 1.106.9, out of the advisories
// GHSA-7hp6-4w63-5g45 and GHSA-2rwg-2wh4-7c4f) and the fastapi bound. Keep both in lockstep
// with farm/src/commands/install.js LITELLM_PIN and FASTAPI_PIN, where the rationale is
// (litellm 1.97.0's proxy needs fastapi's `get_flat_dependant`, removed in 0.140.7; 1.106.9
// works on either side of it). pip answers in seconds when both are satisfied. Asynchronous: a
// LiteLLM download on a school network takes a minute or two, and execFileSync froze the window.
const LITELLM_PIN = 'litellm[proxy]==1.108.19';   // 2026-12-01 (owner 2026-11-27): farm/src/commands/install.js says why
const FASTAPI_PIN = 'fastapi>=0.136.3,<0.140.7';

function repairLitellmVenv(): Promise<string | null> {
    const isWin = process.platform === 'win32';
    const venvPy = path.join(farmRoot(), '.venv', isWin ? 'Scripts' : 'bin', isWin ? 'python.exe' : 'python');
    if (!fs.existsSync(venvPy)) return Promise.resolve(null); // no venv yet — fresh setup builds it with the pins
    return new Promise((resolve) => {
        let out = '';
        const child = spawn(venvPy, ['-m', 'pip', 'install', '--disable-pip-version-check', '--retries', '1', '--timeout', '10', LITELLM_PIN, FASTAPI_PIN],
            { windowsHide: true, stdio: ['ignore', 'pipe', 'pipe'], timeout: 600000 });
        const keep = (d: Buffer) => { out = (out + d.toString()).slice(-2000); };
        child.stdout?.on('data', keep);
        child.stderr?.on('data', keep);
        child.on('error', (e) => resolve(`LiteLLM's update could not start (${e.message})`));
        child.on('exit', (code) => {
            if (code === 0) { console.log(`[farm] the LiteLLM venv is on ${LITELLM_PIN} and ${FASTAPI_PIN}`); return resolve(null); }
            appendFarmLog(`[farm] pip install ${LITELLM_PIN} ended with code ${code}:\n${out}\n`);
            resolve(`LiteLLM could not be updated to ${LITELLM_PIN.split('==')[1]} (offline?)`);
        });
    });
}

// Route the farm's plugins off taken ports before launch. SearXNG (default 8888 —
// JupyterLab's port, commonly occupied on a DGX) and the OCR service (8890) both fail
// hard with "address already in use" if their port is taken, which disables the plugin.
// We check each and, if occupied, patch lol.config.json to a free port; the client
// adapts automatically because the port is advertised in the beacon snapshot. Called
// before every farm start. No-op when the defaults are free (the common case).
export async function ensurePluginPorts(): Promise<void> {
    if (!fs.existsSync(farmConfigFile())) return;
    let cfg: any;
    try { cfg = JSON.parse(fs.readFileSync(farmConfigFile(), 'utf8')); } catch { return; }
    let changed = false;
    for (const [key, def] of [['websearch', 8888], ['ocr', 8890]] as [string, number][]) {
        const wanted = (cfg[key] && cfg[key].port) || def;
        const free = await findFreePort(wanted);
        if (free !== wanted) {
            cfg[key] = { ...(cfg[key] || {}), port: free };
            changed = true;
            console.log(`[ports] ${key}: ${wanted} is in use — using ${free} instead`);
        }
    }
    if (changed) fs.writeFileSync(farmConfigFile(), JSON.stringify(cfg, null, 2) + '\n', 'utf8');
}

// Live toggle: patch ONLY the share-relevant fields in an existing lol.config.json,
// preserving everything else. No-op if the config doesn't exist yet (first-run
// writeFarmConfig handles that). Takes effect on the next `lol up` (the bind address
// + beacon are read at boot), so the caller restarts the farm.
export function setShareMode(share: boolean): void {
    if (!fs.existsSync(farmConfigFile())) return;
    let cfg: any;
    try { cfg = JSON.parse(fs.readFileSync(farmConfigFile(), 'utf8')); } catch { return; }
    cfg.beacon = { ...(cfg.beacon || {}), enabled: share };
    cfg.proxy = { ...(cfg.proxy || {}), host: share ? '0.0.0.0' : '127.0.0.1' };
    fs.writeFileSync(farmConfigFile(), JSON.stringify(cfg, null, 2) + '\n', 'utf8');
}

// --- app-owned Ollama for the model pull ------------------------------------

function childEnv(): NodeJS.ProcessEnv {
    const sep = path.delimiter;
    return {
        ...process.env,
        LOL_PYTHON: bundledPython(),
        PATH: `${pythonDir()}${sep}${ollamaDir()}${sep}${process.env.PATH || ''}`,
    };
}

function ollamaVersion(timeoutMs = 3000): Promise<string | null> {
    return new Promise((resolve) => {
        const req = http.get(`${ollamaBase()}/api/version`, { timeout: timeoutMs }, (res) => {
            let body = '';
            res.on('data', (d) => { body += d; });
            res.on('end', () => {
                if (res.statusCode !== 200) return resolve(null);
                try { resolve(String(JSON.parse(body).version || 'unknown')); } catch { resolve('unknown'); }
            });
        });
        req.on('timeout', () => req.destroy());
        req.on('error', () => resolve(null));
    });
}

// Where Ollama keeps its models: the folder chosen in the panel's Model storage (lol.config.json `storage`), with the
// rule of farm/src/storage.js ollamaEnv: `storage.ollama` (never pruned: a folder the farm did not make), else
// <storage.dir>/ollama, else Ollama's own place. A storage.dir without its marker (.lol-storage) is a folder gone
// missing (a drive unplugged): Ollama is not started on it (it would recreate it and download into whatever disk answers
// to that name now).
export function ollamaModelsEnv(configText?: string): Record<string, string> {
    let s: { dir?: string; ollama?: string } = {};
    try { s = JSON.parse(configText ?? fs.readFileSync(farmConfigFile(), 'utf8')).storage || {}; } catch { return {}; }
    if (s.dir && !fs.existsSync(path.join(s.dir, '.lol-storage'))) {
        throw new Error(`The model folder ${s.dir} is missing (is its drive plugged in?). The farm downloads nothing into it and starts nothing from it until it is back; then start the farm again.`);
    }
    if (s.ollama) return { OLLAMA_MODELS: s.ollama, OLLAMA_NOPRUNE: '1' };
    return s.dir ? { OLLAMA_MODELS: path.join(s.dir, 'ollama') } : {};
}

async function startOllama(): Promise<ChildProcess | null> {
    if (await ollamaVersion()) return null; // one's already up (reuse it, don't own it)
    const child = spawn(bundledOllamaBin(), ['serve'], {
        // OLLAMA_NO_CLOUD: local only, as farm/src/commands/up.js spawnLocalOllama (Ollama's cloud is on by default).
        env: { ...childEnv(), ...ollamaModelsEnv(), OLLAMA_HOST: new URL(ollamaBase()).host, OLLAMA_NO_CLOUD: '1' },
        detached: process.platform !== 'win32',
        windowsHide: true,
        stdio: 'ignore',
    });
    child.on('error', () => { /* surfaced by the version wait below */ });
    for (let i = 0; i < 40; i++) {
        await new Promise((r) => setTimeout(r, 750));
        if (await ollamaVersion()) return child;
    }
    throw new Error('Ollama did not become reachable after starting it.');
}

// Pull a model with a REAL percent bar and the time left (Ollama's /api/pull NDJSON carries completed/total bytes for
// each file of the model; the farm's ollama.js only forwards the status text, so we read the stream ourselves here).
// `gb`: the whole model, so that the bar runs once over it and not once for each file (null: over the files seen so far).
function pullModel(id: string, gb: number | null, onPct: (pct: number | undefined, status: string) => void): Promise<void> {
    const files = new Map<string, { done: number; total: number }>();
    let t0 = 0; let done0 = 0;
    const progress = (o: any): { pct: number; status: string } => {
        files.set(o.digest || o.status, { done: o.completed || 0, total: o.total });
        let done = 0; let seen = 0;
        for (const f of files.values()) { done += f.done; seen += f.total; }
        // The clock starts at the first bytes counted: a pull taken up again says at once what it already has.
        if (!t0) { t0 = Date.now(); done0 = done; }
        const total = Math.max(seen, (gb || 0) * 1e9);
        const secs = (Date.now() - t0) / 1000;
        const rate = secs >= 5 ? (done - done0) / secs : 0;
        return { pct: Math.min(100, Math.round(done / total * 100)),
            status: `${(done / 1e9).toFixed(1)} of ${(total / 1e9).toFixed(1)} GB${rate > 0 && done < total ? `, ${minutesText((total - done) / rate)} left` : ''}` };
    };
    return new Promise((resolve, reject) => {
        const data = Buffer.from(JSON.stringify({ model: id, stream: true }));
        const req = http.request(`${ollamaBase()}/api/pull`, {
            method: 'POST',
            headers: { 'content-type': 'application/json', 'content-length': data.length },
            timeout: 60 * 60 * 1000,
        }, (res) => {
            let buf = '';
            let failed: string | null = null;
            res.on('data', (chunk) => {
                buf += chunk;
                let nl: number;
                while ((nl = buf.indexOf('\n')) >= 0) {
                    const line = buf.slice(0, nl).trim();
                    buf = buf.slice(nl + 1);
                    if (!line) continue;
                    try {
                        const o = JSON.parse(line);
                        if (o.error) { failed = o.error; continue; }
                        const p = o.total ? progress(o) : null;
                        onPct(p?.pct, p ? p.status : String(o.status || ''));
                    } catch { /* ignore partial */ }
                }
            });
            res.on('end', () => {
                if (failed) return reject(new Error(failed));
                if (res.statusCode !== 200) return reject(new Error(`pull HTTP ${res.statusCode}`));
                resolve();
            });
        });
        req.on('timeout', () => req.destroy(new Error('pull timeout')));
        req.on('error', reject);
        req.write(data);
        req.end();
    });
}

// --- `lol install` (venvs + plugins) ----------------------------------------

function runLolInstall(onLine: (line: string) => void): Promise<void> {
    return new Promise((resolve, reject) => {
        const child = spawn(process.execPath, [lolEntry(), 'install'], {
            cwd: farmRoot(),
            env: { ...childEnv(), ELECTRON_RUN_AS_NODE: '1', PYTHONUTF8: '1', PYTHONIOENCODING: 'utf-8' },
            windowsHide: true,
            stdio: ['ignore', 'pipe', 'pipe'],
        });
        const feed = (d: Buffer) => { for (const l of d.toString().split(/\r?\n/)) if (l.trim()) onLine(l.trim()); };
        child.stdout?.on('data', feed);
        child.stderr?.on('data', feed);
        child.on('error', reject);
        child.on('exit', (code) => code === 0 ? resolve() : reject(new Error(`lol install exited with code ${code}`)));
    });
}

// --- the first screen: what suits this computer ------------------------------

// The farm this app ships, read before it is copied: its scan of the computer, its table of models, its disk functions.
const farmModule = (name: string): any => require(path.join(bundledFarmSource(), 'src', `${name}.js`));

// What the farm's programs take besides the models, in GB: to download, and on the disk while they unpack. Read on
// 2026-12-30: Ollama 1.7 zipped and 2.3 unpacked (0.2 on a Mac), Python, LiteLLM, web search and document reading 1.2 on
// the disk; with an NVIDIA card, document search's llama.cpp and model 1.4 more. Nothing once they are there.
function programsGb(nvidia: boolean): { down: number; disk: number } {
    if (runtimeInstalled()) return { down: 0, disk: 0 };
    const mac = process.platform === 'darwin';
    return { down: (mac ? 0.7 : 2.2) + (nvidia ? 1.2 : 0), disk: (mac ? 2 : 5.5) + (nvidia ? 1.5 : 0) };
}

const gbText = (gb: number | null): string => gb == null ? '' : `${gb < 10 ? Number(gb.toFixed(1)) : Math.round(gb)} GB`;
export function minutesText(secs: number): string {
    const m = Math.max(1, Math.round(secs / 60));
    if (m < 60) return `about ${m} minute${m === 1 ? '' : 's'}`;
    const tens = Math.round(m / 10) * 10; const h = Math.floor(tens / 60);
    return `about ${h} hour${h === 1 ? '' : 's'}${tens % 60 ? ` ${tens % 60} minutes` : ''}`;
}

// The disk a folder is (or will be) on.
function diskOf(dir: string): number | null {
    for (let at = path.resolve(dir); ; at = path.dirname(at)) {
        try { return fs.statSync(at).dev; } catch { if (path.dirname(at) === at) return null; }
    }
}

// The computer in one line, and the models to choose from: the one that suits it first (firstModel.js), or the smallest
// where the panel's Get started offers a stronger one next, with Basalt or Strata (starts.js), or, for a setup
// run again on a farm that has its config, that farm's own model, whose settings stay. Nothing leaves the computer.
export async function scanSetup(): Promise<SetupScan> {
    const first = farmModule('firstModel');
    const storage = farmModule('storage');
    const hw = { ...(await farmModule('systemInfo').detectHardware()), platform: process.platform, arch: process.arch };
    const small: boolean = farmModule('starts').anyStart(hw);
    let choices: Omit<SetupChoice, 'size' | 'downloadGb' | 'download' | 'short'>[] = first.firstChoices(hw, { small }).choices;

    const text = readFarmConfig();
    let cfg: Record<string, any> = {};
    try { cfg = JSON.parse(text || '{}') || {}; } catch { /* not a config: written anew */ }
    // The model of a setup that did not finish is not the farm's choice yet: the table's pick stays first.
    const unfinished = loadSettings().setupModel;
    const own = defaultModelOf(cfg);
    const kept = own !== null && own !== unfinished;
    if (kept) {
        const known = (id: string) => first.MODELS.find((m: any) => m.id === id) || { id, name: id, gb: null };
        const reader = (cfg.preinstall || [first.READER]).map((m: any) => m.id).find((id: string) => id !== own);
        choices = [{ ...known(own), reader: reader ? known(reader) : null, line: 'The model this farm already has. Its settings stay as they are.' },
            ...choices.filter((c) => c.id !== own)];
    }

    // The disk. The models go to Ollama's folder, the programs to the app's: one disk or two.
    const store = ollamaModelsEnv(text || '{}').OLLAMA_MODELS || storage.ollamaDefaultStore();
    const free = async (dir: string): Promise<number | null> => { const b = await storage.freeBytes(dir); return b == null ? null : b / 1e9; };
    const [freeStore, freeApp] = [await free(store), await free(farmRoot())];
    const programs = programsGb(hw.vramGb > 0);
    const oneDisk = diskOf(store) === diskOf(farmRoot());
    const keep = storage.KEEP_FREE / 1e9;
    const there = (id: string): boolean => storage.storeHasModel(store, id);
    const lacks = (need: number, has: number | null, dir: string): string | null => (need === 0 || has == null || need + keep <= has ? null
        : `Not enough room on the disk (${process.platform === 'win32' ? path.parse(path.resolve(dir)).root : dir}): installing takes ${gbText(need)} there, ${gbText(has)} are free, and the farm leaves ${gbText(keep)} free. Free some space, or choose a smaller model.`);
    const full = choices.map((c): SetupChoice => {
        const model = there(c.id) ? 0 : c.gb || 0;
        const reader = c.reader && !there(c.reader.id) ? c.reader.gb || 0 : 0;
        const downloadGb = model + reader + programs.down;
        const parts = [model && `${gbText(model)} for the model`, reader && `${gbText(reader)} for a second one that reads scanned pages (${c.reader!.name})`,
            programs.down && `${gbText(programs.down)} for the farm's programs`].filter(Boolean);
        return {
            ...c, downloadGb, size: gbText(c.gb),
            download: !parts.length ? (there(c.id) ? 'It is already on this computer: nothing more to download.' : 'The size of its download is not known.')
                : `${gbText(downloadGb)} to download${parts.length > 1 ? ` in all: ${parts.slice(0, -1).join(', ')} and ${parts[parts.length - 1]}` : ''}.`,
            // Taken up again, a setup finds a part of its files already on the disk: its room was checked the first time.
            short: c.id === unfinished ? null
                : oneDisk ? lacks(model + reader + programs.disk, freeStore, store) : lacks(model + reader, freeStore, store) || lacks(programs.disk, freeApp, farmRoot()),
        };
    });
    return {
        computer: first.computerText(hw, { cpu: (os.cpus()[0] || {}).model, freeGb: freeStore }),
        choices: full, kept, small, chosen: choices.some((c) => c.id === unfinished) ? unfinished! : choices[0].id,
    };
}

// Bytes a second from where the models come from, measured on the first seconds of one of the model's own files (at
// most 3 s and 64 MB, thrown away). null: no answer (offline, or a name Ollama's registry does not hold).
export async function measureDownload(id: string, registry = 'https://registry.ollama.ai'): Promise<number | null> {
    const m = /^([\w.-]+(?:\/[\w.-]+)?):([\w.-]+)$/.exec(id);
    if (!m) return null;
    const repo = `${registry}/v2/${m[1].includes('/') ? m[1] : `library/${m[1]}`}`;
    const stop = new AbortController();
    const patience = setTimeout(() => stop.abort(), 15000);
    try {
        const manifest: any = await (await fetch(`${repo}/manifests/${m[2]}`, { signal: stop.signal })).json();
        const file = [...manifest.layers].sort((a: any, b: any) => b.size - a.size)[0];
        const res = await fetch(`${repo}/blobs/${file.digest}`, { headers: { range: 'bytes=0-67108863' }, signal: stop.signal });
        if (!res.ok || !res.body) return null;
        let t0 = 0; let bytes = 0;
        for await (const chunk of res.body as any) {
            if (!t0) { t0 = Date.now(); continue; }   // from the first bytes on: the wait before them is not the speed
            bytes += chunk.length;
            if (Date.now() - t0 >= 3000) break;
        }
        const secs = (Date.now() - t0) / 1000;
        return bytes > 0 && secs > 0 ? bytes / secs : null;
    } catch { return null; } finally { clearTimeout(patience); stop.abort(); }
}

// --- orchestrate ------------------------------------------------------------

// Run all five phases. `doLaunch` starts the FarmSupervisor + resolves once it's
// healthy (throws otherwise) — passed in so index.ts owns the supervisor while the
// wizard still drives the checklist's launch phase. Returns the pinned admin token
// on success. Idempotent + resumable: every phase skips work already done, so a Retry
// after a failure only redoes what's missing. `modelId`: the model chosen on the first screen, one of the scan's.
export async function runSetup(emit: Emit, doLaunch: (onDetail?: (msg: string) => void) => Promise<void>, modelId?: string): Promise<{ ok: boolean; adminToken?: string; error?: string }> {
    let model: SetupChoice;
    try {
        const scan = await scanSetup();
        const found = scan.choices.find((c) => c.id === (modelId || scan.chosen));
        if (!found) throw new Error(`${modelId} is not one of the models this setup offers.`);
        if (found.short) throw new Error(found.short);   // before anything is downloaded
        model = found;
    } catch (e) {
        emit({ phases: [], error: (e as Error).message });
        return { ok: false, error: (e as Error).message };
    }
    updateSettings({ setupModel: model.id });
    const ph = new Phases(emit, model);
    const adminToken = ensureAdminToken();
    let ownedOllama: ChildProcess | null = null;

    try {
        // 1. Runtime.
        ph.start('runtime');
        const rt = await ensureRuntime((p: DownloadProgress) => {
            if (p.phase === 'download') {
                const mb = p.totalMB ? ` ${p.receivedMB}/${p.totalMB} MB` : '';
                ph.detail('runtime', `Downloading ${p.what}…${mb}`, p.percent);
            } else if (p.phase === 'extract') {
                ph.detail('runtime', `Unpacking ${p.what}…`);
            } else if (p.phase === 'check') {
                ph.detail('runtime', p.message || 'Locating…');
            }
            if (p.message) ph.log(`[runtime] ${p.message}`);
        });
        if (!rt.ok) { ph.error('runtime', rt.error || 'Runtime download failed.'); return { ok: false, error: rt.error }; }
        ph.done('runtime');

        // 2. Farm code + config.
        ph.start('farm');
        ph.log('[farm] copying farm code to a writable location…');
        copyFarm();
        const s0 = loadSettings();
        writeFarmConfig(adminToken, s0.shareWithNetwork, s0.contextLength, model); // private by default
        if (!fs.existsSync(lolEntry())) throw new Error('farm copy did not produce bin/lol.js');
        ph.done('farm');

        // 3. Model — start an app-owned Ollama, pull the chosen model with a bar.
        ph.start('model');
        ph.log('[model] starting Ollama…');
        ownedOllama = await startOllama();
        let lastStatus = '';
        await pullModel(model.id, model.gb, (pct, status) => {
            ph.detail('model', status || `Downloading ${model.name}…`, pct);
            if (pct === undefined && status && status !== lastStatus) { lastStatus = status; ph.log(`[model] ${status}`); }
        }).catch(async (e: Error) => {
            // An Ollama this app did not start answered (Ollama's own app, most often): it may be too old for the model.
            const v = ownedOllama ? null : await ollamaVersion();
            throw v ? new Error(`${e.message} (The Ollama already running on this computer, version ${v}, was asked. If it is too old for ${model.name}, quit it and press Retry.)`) : e;
        });
        ph.done('model');

        // 4. Deps — `lol install` builds the LiteLLM/SearXNG/OCR venvs (it reuses the
        //    Ollama above and finds the default model present, so it doesn't re-pull).
        ph.start('deps');
        await runLolInstall((line) => { ph.detail('deps', line); ph.log(`[deps] ${line}`); });
        ph.done('deps');

        // 5. Launch — hand off to the FarmSupervisor (owned by index.ts). Release the
        //    app-owned Ollama FIRST (in finally we'd race the launch) so `lol up` owns
        //    Ollama with the right env; do it here explicitly before doLaunch.
        if (ownedOllama) { await killTree(ownedOllama.pid); ownedOllama = null; }
        ph.start('launch');
        ph.log('[launch] starting the farm…');
        // The launch can legitimately download gigabytes (a deferred llama.cpp
        // weights fetch lands exactly here) — a blind spinner read as a hang.
        // The caller relays the supervisor's narration into this phase's detail.
        await doLaunch((msg) => ph.detail('launch', msg));
        ph.done('launch');
        ph.installed();

        return { ok: true, adminToken };
    } catch (e: any) {
        ph.error(ph.current, e.message || String(e)); // attribute to the phase that was in flight
        return { ok: false, error: e.message || String(e) };
    } finally {
        // Release the Ollama we started so `lol up` owns it with the right env
        // (concurrency, keep-alive, its context). Leave a pre-existing one alone.
        if (ownedOllama) await killTree(ownedOllama.pid);
    }
}
