// installer — the first-run setup orchestrator. Turns a clean box into a ready farm
// in five phases, emitting a checklist + progress + log to the wizard:
//
//   1 runtime  download portable CPython + Ollama              (runtimeManager)
//   2 farm     copy the bundled farm code → userData/farm (writable) + write config
//   3 model    pull gemma4:26b (~19 GB) with a real % bar      (app-owned Ollama)
//   4 deps     `lol install` → LiteLLM / SearXNG / OCR venvs, document search on an NVIDIA GPU (reuses that Ollama)
//   5 launch   handed back to index.ts (start the FarmSupervisor, health-wait)
//
// Why model BEFORE deps: `lol install` also pulls the configured model, but if it's
// already present install just skips it — so pulling first gives the 19 GB download
// its own clean progress bar and avoids a double pull. The app owns the Ollama used
// for the pull and STOPS it before launch, so `lol up` starts Ollama itself with the
// right concurrency + context-length env (a reused bare Ollama would default to a
// 4096 context that truncates documents — see farm config.js).

import * as fs from 'fs';
import * as path from 'path';
import * as http from 'http';
import { spawn, ChildProcess } from 'child_process';
import { randomBytes } from 'crypto';
import {
    farmRoot, farmConfigFile, lolEntry, bundledFarmSource,
    bundledPython, bundledOllamaBin, pythonDir, ollamaDir,
} from './paths';
import { loadSettings, updateSettings } from './store';
import { ensureRuntime, updateBundledPython, updateBundledOllama, ollamaUpdateDue } from './runtimeManager';
import { killTree, findFreePort } from './util';
import { appendFarmLog } from './farmLog';
import { copyTree } from './copyTree';
import { SetupPhase, SetupPhaseId, SetupProgress, DownloadProgress } from './types';

// The farm's default model (farm/src/config.js `models`, owner 2026-11-10: GPUs of 24 GB and above). `lol install`
// then pulls `preinstall` (gemma4:12b, which reads scanned pages beside vLLM).
const MODEL_ID = 'gemma4:26b';
const OLLAMA_HOST = '127.0.0.1';
const OLLAMA_PORT = 11434;
const OLLAMA_BASE = `http://${OLLAMA_HOST}:${OLLAMA_PORT}`;

// What a dev checkout's ../farm may carry at its top (its venvs and models, its runtime state, the Model storage move
// journal) — never copied into the app's writable farm: it is rebuilt on THIS box by `lol install`, or is this box's
// own. Any name starting with lol.config.json is refused too (farmCopyKeeps): the config and its backups
// (lol.config.json.before-managed-vllm) hold the farm password and the admin token. Keep it in step with the ../farm
// filter in electron-builder.yml (the installer's copy): test/supervisor.test.js checks both against one list.
const FARM_COPY_SKIP = new Set(['.venv', '.searxng', '.extract', '.kokoro', '.classify', '.stt', '.svg', '.models', '.llamacpp', '.basalt', '.git', '.lol-runtime.json', '.lol-id', '.lol-secret', '.lol-storage-move.json', '.replaced']);

type Emit = (p: SetupProgress) => void;

const PHASE_LABELS: Record<SetupPhaseId, string> = {
    runtime: 'Runtime — Python & Ollama',
    farm: 'Farm code',
    model: `AI model — ${MODEL_ID}`,
    deps: 'Services — proxy, search, OCR, document search + staged model (gemma4:12b, ~8 GB)',
    launch: 'Launch the farm',
};
const PHASE_ORDER: SetupPhaseId[] = ['runtime', 'farm', 'model', 'deps', 'launch'];

// A tiny phase-list state machine so every emit carries the full checklist.
class Phases {
    private list: SetupPhase[];
    current: SetupPhaseId = 'runtime';   // the phase in flight (for error attribution)
    constructor(private emit: Emit) {
        this.list = PHASE_ORDER.map((id) => ({ id, label: PHASE_LABELS[id], status: 'pending' as const }));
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
// are: dropping it would point the farm at its emptied old folders).
export function farmConfigFor(existingText: string | null, adminToken: string, share: boolean, contextLength: number | 'auto'): Record<string, unknown> {
    let old: Record<string, any> = {};
    try { old = existingText ? JSON.parse(existingText) || {} : {}; } catch { old = {}; }
    return {
        name: `${require('os').hostname()} Farm`,
        models: [{ id: MODEL_ID, default: true }],
        ollama: { contextLength },
        ...old,
        admin: { ...(old.admin || {}), token: adminToken },
        beacon: { ...(old.beacon || {}), enabled: share },
        proxy: { ...(old.proxy || {}), host: share ? '0.0.0.0' : '127.0.0.1' },
    };
}
function writeFarmConfig(adminToken: string, share: boolean, contextLength: number | 'auto'): void {
    let existing: string | null = null;
    try { existing = fs.readFileSync(farmConfigFile(), 'utf8'); } catch { /* first run */ }
    fs.writeFileSync(farmConfigFile(), JSON.stringify(farmConfigFor(existing, adminToken, share, contextLength), null, 2) + '\n', 'utf8');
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

function ollamaVersion(timeoutMs = 3000): Promise<boolean> {
    return new Promise((resolve) => {
        const req = http.get(`${OLLAMA_BASE}/api/version`, { timeout: timeoutMs }, (res) => {
            res.resume();
            resolve((res.statusCode || 0) === 200);
        });
        req.on('timeout', () => req.destroy());
        req.on('error', () => resolve(false));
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
        env: { ...childEnv(), ...ollamaModelsEnv(), OLLAMA_HOST: `${OLLAMA_HOST}:${OLLAMA_PORT}`, OLLAMA_NO_CLOUD: '1' },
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

// Pull a model with a REAL percent bar (Ollama's /api/pull NDJSON carries
// completed/total bytes; the farm's ollama.js only forwards the status text, so we
// read the stream ourselves here).
function pullModel(id: string, onPct: (pct: number | undefined, status: string) => void): Promise<void> {
    return new Promise((resolve, reject) => {
        const data = Buffer.from(JSON.stringify({ model: id, stream: true }));
        const req = http.request(`${OLLAMA_BASE}/api/pull`, {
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
                        const pct = o.total ? Math.round((o.completed || 0) / o.total * 100) : undefined;
                        onPct(pct, String(o.status || ''));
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

// --- orchestrate ------------------------------------------------------------

// Run all five phases. `doLaunch` starts the FarmSupervisor + resolves once it's
// healthy (throws otherwise) — passed in so index.ts owns the supervisor while the
// wizard still drives the checklist's launch phase. Returns the pinned admin token
// on success. Idempotent + resumable: every phase skips work already done, so a Retry
// after a failure only redoes what's missing.
export async function runSetup(emit: Emit, doLaunch: (onDetail?: (msg: string) => void) => Promise<void>): Promise<{ ok: boolean; adminToken?: string; error?: string }> {
    const ph = new Phases(emit);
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
        writeFarmConfig(adminToken, s0.shareWithNetwork, s0.contextLength); // private by default
        if (!fs.existsSync(lolEntry())) throw new Error('farm copy did not produce bin/lol.js');
        ph.done('farm');

        // 3. Model — start an app-owned Ollama, pull the default model with a bar.
        ph.start('model');
        ph.log('[model] starting Ollama…');
        ownedOllama = await startOllama();
        let lastStatus = '';
        await pullModel(MODEL_ID, (pct, status) => {
            ph.detail('model', status || `Pulling ${MODEL_ID}…`, pct);
            if (status && status !== lastStatus) { lastStatus = status; ph.log(`[model] ${status}`); }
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
        // (concurrency, keep-alive, 16k context). Leave a pre-existing one alone.
        if (ownedOllama) await killTree(ownedOllama.pid);
    }
}
