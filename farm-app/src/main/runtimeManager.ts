// runtimeManager — download the on-box runtime the farm needs but the small
// installer deliberately doesn't bundle: a relocatable standalone CPython (for
// LiteLLM/SearXNG/OCR venvs) and the Ollama binary. Both land under
// userData/farm-runtime/ on first run, with byte-level progress to the wizard.
//
//   • ensureRuntime()  — download + extract Python and Ollama if missing (idempotent)
//   • runtimeReady()   — are both present?
//
// Sources are upstream release archives (no self-hosted asset): astral-sh/
// python-build-standalone for CPython (same triples as sidecar/build-sidecar.mjs)
// and ollama/ollama for Ollama. Asset names are matched by regex in the PINNED release
// (RUNTIME_PINS below), the latest one only if the pin is gone. After extraction the ACTUAL
// binary path is located and recorded in farm-runtime/runtime.json (paths.ts reads
// it) — the per-platform archive layouts differ, so we trust what we find.

import * as fs from 'fs';
import * as path from 'path';
import * as https from 'https';
import * as http from 'http';
import * as net from 'net';
import { execFile, spawn } from 'child_process';
import { promisify } from 'util';
import { runtimeRoot, bundledPython, bundledOllamaBin, runtimeInstalled, readRuntimeManifest } from './paths';
import { DownloadProgress } from './types';

const execFileP = promisify(execFile);

const UA = 'LlmOnLan-Farm-app';
const PY_PREFIX = process.env.LOL_PY_VERSION || '3.12'; // farm venvs want 3.11/3.12

// node platform-arch → python-build-standalone "install_only" asset triple.
const PY_TRIPLES: Record<string, string> = {
    'win32-x64': 'x86_64-pc-windows-msvc-install_only',
    'darwin-arm64': 'aarch64-apple-darwin-install_only',
    'darwin-x64': 'x86_64-apple-darwin-install_only',
    'linux-x64': 'x86_64-unknown-linux-gnu-install_only',
    'linux-arm64': 'aarch64-unknown-linux-gnu-install_only',
};

// node platform-arch → the Ollama release asset that carries a runnable binary.
// Verified against the pinned release (RUNTIME_PINS). The Linux archives are zstd
// (.tar.zst). For the DGX Spark we use the plain arm64 archive (it bundles the CUDA
// runners for GB10-class GPUs); the *-jetpack5/6 variants are for older Jetson CUDA.
const OLLAMA_FILES: Record<string, string> = {
    'win32-x64': 'ollama-windows-amd64.zip',
    'darwin-arm64': 'ollama-darwin.tgz',
    'darwin-x64': 'ollama-darwin.tgz',
    'linux-x64': 'ollama-linux-amd64.tar.zst',
    'linux-arm64': 'ollama-linux-arm64.tar.zst',
};
// The one 3.12 on the pinned python-build-standalone release (RUNTIME_PINS), so its file has a name we know.
const PY_PINNED = '3.12.16';
const exactly = (name: string): RegExp => new RegExp(`^${name.replace(/[.+]/g, '\\$&')}$`);

function key(): string { return `${process.platform}-${process.arch}`; }

// --- HTTP (redirect-following) ----------------------------------------------

function httpGet(url: string, redirects = 0): Promise<{ status: number; body: string }> {
    return new Promise((resolve, reject) => {
        if (redirects > 6) return reject(new Error('too many redirects'));
        const req = https.get(url, { headers: { 'user-agent': UA, accept: 'application/vnd.github+json' }, timeout: 30000 }, (res) => {
            const loc = res.headers.location;
            if (res.statusCode && res.statusCode >= 300 && res.statusCode < 400 && loc) {
                res.resume();
                return httpGet(loc, redirects + 1).then(resolve, reject);
            }
            let buf = '';
            res.on('data', (c) => { buf += c; });
            res.on('end', () => resolve({ status: res.statusCode || 0, body: buf }));
        });
        req.on('timeout', () => req.destroy(new Error(`no answer for 30 s from ${new URL(url).host}`)));
        req.on('error', reject);
    });
}

// Runtime pins — fleet installs must be REPRODUCIBLE. 'Latest' meant an upstream
// release day could break every new farm install at once (and did make installs
// unpredictable across the fleet). ensureRuntime fetches a piece only when it is missing; after
// an app update an installed farm's pieces follow the pins: the Ollama is swapped for the
// pinned release when it is older (updateBundledOllama, OLLAMA_UPDATE_PLAN, 2026-12-04: the
// PRO 6000's was still 0.33.0), and the Python for a newer pbs build of the same CPython
// (updateBundledPython, below: its security fixes, RUNTIME_UPDATE_PLAN).
// If a pinned release disappears (repos do prune), we fall back to latest with a
// loud log rather than dead-ending the installer.
const RUNTIME_PINS: Record<string, string> = {
    // v0.40.21 (the owner's yes, 2026-12-04 14:10): Gemma 4's tool calls repaired (v0.40.20) and Qwen4-35B-A3B; the trial
    // on gemma4:26b against v0.40.16 and 0.33.0 in RESULTS ▸ *The Ollama trial*.
    'ollama/ollama': 'v0.40.21',
    // 20261201 (the owner's yes, 2026-12-03): OpenSSL 3.5.9 → 3.5.10, a security patch release (its worst CVE Low), and
    // libffi 3.8.2 (TOOL_UPDATES_2026-12-03), still CPython 3.12.16 (its assets read 2026-12-03). 20261124 brought expat
    // 2.11.0's three security fixes on Linux and macOS (TOOL_UPDATES_2026-11-25); on Windows CPython builds its own expat
    // (2.9.0 in 20261110 and 20261124 alike, measured 2026-11-26).
    'astral-sh/python-build-standalone': '20261201',
};

async function ghLatestAssets(repo: string): Promise<{ tag: string; assets: { name: string; url: string }[] }> {
    const pin = RUNTIME_PINS[repo];
    if (pin) {
        const r = await httpGet(`https://api.github.com/repos/${repo}/releases/tags/${pin}`);
        if (r.status === 200) {
            const rel = JSON.parse(r.body);
            return { tag: rel.tag_name || pin, assets: (rel.assets || []).map((a: any) => ({ name: a.name, url: a.browser_download_url })) };
        }
        console.warn(`[runtime] pinned ${repo}@${pin} not found (HTTP ${r.status}) — falling back to latest`);
    }
    const { status, body } = await httpGet(`https://api.github.com/repos/${repo}/releases/latest`);
    if (status !== 200) throw new Error(`GitHub API ${status} for ${repo} latest release`);
    const rel = JSON.parse(body);
    return {
        tag: rel.tag_name || 'latest',
        assets: (rel.assets || []).map((a: any) => ({ name: a.name, url: a.browser_download_url })),
    };
}

// Stream a (large) file to disk, following redirects, reporting bytes.
// A STALLED socket (Wi-Fi drop that never RSTs) used to freeze the wizard forever
// with no cancel; 60 s without a byte now fails the download so the phase can retry.
function downloadTo(url: string, dest: string, onBytes?: (recv: number, total: number) => void, redirects = 0): Promise<void> {
    return new Promise((resolve, reject) => {
        if (redirects > 6) return reject(new Error('too many redirects'));
        // `timeout` also covers the wait BEFORE the first byte (a server that accepts and never answers), which the
        // stall timer below cannot: it arms only once a response has come.
        const req = https.get(url, { headers: { 'user-agent': UA }, timeout: 60000 }, (res) => {
            const loc = res.headers.location;
            if (res.statusCode && res.statusCode >= 300 && res.statusCode < 400 && loc) {
                res.resume();
                return downloadTo(loc, dest, onBytes, redirects + 1).then(resolve, reject);
            }
            if (res.statusCode !== 200) { res.resume(); return reject(new Error(`HTTP ${res.statusCode} downloading ${path.basename(dest)}`)); }
            const total = Number(res.headers['content-length'] || 0);
            let recv = 0;
            const out = fs.createWriteStream(dest);
            // 60 s without a single byte = a stalled socket, not a slow one.
            let stall: NodeJS.Timeout | null = null;
            const rearm = () => {
                if (stall) clearTimeout(stall);
                stall = setTimeout(() => {
                    req.destroy(new Error(`download stalled (no data for 60 s) for ${path.basename(dest)} — check the connection and retry`));
                }, 60000);
            };
            rearm();
            res.on('data', (c) => { recv += c.length; rearm(); if (onBytes) onBytes(recv, total); });
            res.on('error', (e) => { if (stall) clearTimeout(stall); reject(e); });
            out.on('error', (e) => { if (stall) clearTimeout(stall); reject(e); });
            out.on('finish', () => { if (stall) clearTimeout(stall); out.close(() => resolve()); });
            res.pipe(out);
        });
        req.on('timeout', () => req.destroy(new Error(`no answer for 60 s while downloading ${path.basename(dest)} — check the connection and retry`)));
        req.on('error', reject);
    });
}

// --- extraction -------------------------------------------------------------

// Extract an archive into `destDir` with the system `tar` (bsdtar on Win10+/macOS,
// GNU tar on Linux). Uses RELATIVE paths from the archive's own dir so a Windows
// drive-colon (C:\…) never reaches tar (which would read it as a remote host:path).
// Compression flags follow the filename: .zip → bsdtar auto-detect; .tgz/.tar.gz →
// gzip; .tar.zst → zstd (GNU tar --zstd; the DGX/Ubuntu tar supports it).
//
// FLATTENS a single wrapping dir: the pbs Python tarball unpacks a top-level python/
// dir, so we promote its contents to destDir (→ destDir/bin, destDir/lib …) instead of
// destDir/python/. Ollama archives have several top-level entries (ollama[.exe] + lib/,
// or bin/ + lib/) so they're moved as-is. Extracts to a staging dir first, then renames.
async function extractArchive(archive: string, destDir: string): Promise<void> {
    const workDir = path.dirname(archive);
    const relArc = path.basename(archive);
    const lower = relArc.toLowerCase();
    let flags: string[];
    if (lower.endsWith('.zip')) flags = ['-xf'];
    else if (lower.endsWith('.tar.zst') || lower.endsWith('.tzst')) flags = ['--zstd', '-xf'];
    else if (lower.endsWith('.tgz') || lower.endsWith('.tar.gz')) flags = ['-xzf'];
    else flags = ['-xf'];

    const stage = destDir + '.stage';
    fs.rmSync(stage, { recursive: true, force: true });
    fs.mkdirSync(stage, { recursive: true });
    // Windows needs RELATIVE paths (GNU tar reads `C:\…` as a remote host:path); POSIX
    // uses ABSOLUTE. A relative traversal is unsafe on macOS when the two paths straddle a
    // symlinked prefix (/var → /private/var): tar resolves its cwd to the real path while
    // path.relative() is lexical, so the `..` count comes out short. (Bit the client shell's
    // sidecar download — see shell/src/main/sidecarManager.ts.)
    if (process.platform === 'win32') {
        const relStage = path.relative(workDir, stage).replace(/\\/g, '/') || '.';
        await execFileP('tar', [...flags, relArc, '-C', relStage], { cwd: workDir });
    } else {
        await execFileP('tar', [...flags, archive, '-C', stage]);
    }

    // If the archive was a single wrapping dir, promote it; else use the staging dir.
    const entries = fs.readdirSync(stage, { withFileTypes: true });
    const root = (entries.length === 1 && entries[0].isDirectory()) ? path.join(stage, entries[0].name) : stage;
    fs.rmSync(destDir, { recursive: true, force: true });
    fs.renameSync(root, destDir);
    fs.rmSync(stage, { recursive: true, force: true }); // no-op if root WAS the stage (already renamed)
}

// Bounded recursive search for a binary by basename (depth ~3), returning its abs
// path or null. Used to record the real interpreter/Ollama path post-extract.
function findBinary(dir: string, names: string[], depth = 3): string | null {
    let entries: fs.Dirent[];
    try { entries = fs.readdirSync(dir, { withFileTypes: true }); } catch { return null; }
    for (const e of entries) {
        const full = path.join(dir, e.name);
        if (e.isFile() && names.includes(e.name)) return full;
    }
    if (depth <= 0) return null;
    for (const e of entries) {
        if (e.isDirectory()) {
            const found = findBinary(path.join(dir, e.name), names, depth - 1);
            if (found) return found;
        }
    }
    return null;
}

// Record the resolved runtime binary paths so paths.ts prefers them over the
// computed default layout.
function writeManifest(patch: { python?: string; ollama?: string; pbs?: string }): void {
    const file = path.join(runtimeRoot(), 'runtime.json');
    let cur: any = {};
    try { cur = JSON.parse(fs.readFileSync(file, 'utf8')); } catch { /* none yet */ }
    fs.writeFileSync(file, JSON.stringify({ ...cur, ...patch }, null, 2), 'utf8');
}

// --- download one piece -----------------------------------------------------

// `pinnedFile`, the file's name on the pinned release, is fetched by its plain download link, which is not the GitHub API:
// the API allows 60 requests an hour to everything behind one public address, a school's whole network (2026-11-10, a 403).
// The API (`assetRx` on the pinned release, else the latest) only when that link fails or there is no name.
async function fetchAndExtract(repo: string, pinnedFile: string | undefined, assetRx: RegExp, what: string, destDir: string, onProgress?: (p: DownloadProgress) => void): Promise<string> {
    onProgress?.({ phase: 'check', what, message: `Locating ${what}…` });
    fs.mkdirSync(runtimeRoot(), { recursive: true });
    const fetch = async (name: string, url: string): Promise<string> => {
        const tmp = path.join(runtimeRoot(), `.dl-${what}-${name}`);
        onProgress?.({ phase: 'download', what, percent: 0, message: `Downloading ${what}…` });
        await downloadTo(url, tmp, (recv, total) => {
            onProgress?.({
                phase: 'download', what,
                receivedMB: Math.round(recv / 1e6), totalMB: Math.round(total / 1e6),
                percent: total ? Math.round((recv / total) * 100) : undefined,
            });
        });
        return tmp;
    };
    let tmp: string;
    try {
        if (!pinnedFile) throw new Error('no pinned file name');
        tmp = await fetch(pinnedFile, `https://github.com/${repo}/releases/download/${RUNTIME_PINS[repo]}/${pinnedFile}`);
    } catch (e: any) {
        if (pinnedFile) console.warn(`[runtime] ${pinnedFile}: ${e?.message || e} — asking the GitHub API`);
        const { tag, assets } = await ghLatestAssets(repo);
        const asset = assets.find((a) => assetRx.test(a.name));
        if (!asset) throw new Error(`No ${what} asset matching ${assetRx} in ${repo} ${tag}`);
        tmp = await fetch(asset.name, asset.url);
    }

    onProgress?.({ phase: 'extract', what, message: `Unpacking ${what}…` });
    // extractArchive replaces destDir atomically (fresh staging → rename), so a
    // re-run can't merge two layouts.
    await extractArchive(tmp, destDir);
    fs.rmSync(tmp, { force: true });
    return destDir;
}

// --- public API -------------------------------------------------------------

export function runtimeReady(): boolean { return runtimeInstalled(); }

// Ensure Python + Ollama are present under farm-runtime/. Idempotent + resumable:
// each piece is skipped if already there, so a retry after a mid-download failure
// only fetches what's missing.
export async function ensureRuntime(onProgress?: (p: DownloadProgress) => void): Promise<{ ok: boolean; error?: string }> {
    const k = key();
    const pyTriple = PY_TRIPLES[k];
    const ollamaFile = OLLAMA_FILES[k];
    if (!pyTriple || !ollamaFile) return { ok: false, error: `Unsupported platform ${k}` };

    try {
        // 1. Portable CPython (pbs). The install_only tarball unpacks a top-level
        //    python/ dir with the standard layout, so the default path is reliable;
        //    we still record it for symmetry.
        if (!fs.existsSync(bundledPython())) {
            const pyRx = new RegExp(`^cpython-${PY_PREFIX.replace('.', '\\.')}\\.\\d+\\+.*-${pyTriple}\\.tar\\.gz$`);
            const pbs = 'astral-sh/python-build-standalone';
            const pyFile = PY_PREFIX === '3.12' ? `cpython-${PY_PINNED}+${RUNTIME_PINS[pbs]}-${pyTriple}.tar.gz` : undefined;
            await fetchAndExtract(pbs, pyFile, pyRx, 'python', path.join(runtimeRoot(), 'python'), onProgress);
            const pyBin = findBinary(path.join(runtimeRoot(), 'python'), process.platform === 'win32' ? ['python.exe'] : ['python3', 'python'], 2);
            if (!pyBin) throw new Error('extracted Python interpreter not found');
            if (process.platform !== 'win32') { try { fs.chmodSync(pyBin, 0o755); } catch { /* best-effort */ } }
            writeManifest({ python: pyBin, pbs: RUNTIME_PINS[pbs] });
        }

        // 2. Ollama.
        if (!fs.existsSync(bundledOllamaBin())) {
            await fetchAndExtract('ollama/ollama', ollamaFile, exactly(ollamaFile), 'ollama', path.join(runtimeRoot(), 'ollama'), onProgress);
            const olBin = findBinary(path.join(runtimeRoot(), 'ollama'), process.platform === 'win32' ? ['ollama.exe'] : ['ollama'], 3);
            if (!olBin) throw new Error('extracted Ollama binary not found');
            if (process.platform !== 'win32') { try { fs.chmodSync(olBin, 0o755); } catch { /* best-effort */ } }
            writeManifest({ ollama: olBin });
        }

        onProgress?.({ phase: 'done', message: 'Runtime ready.' });
        return { ok: true };
    } catch (e: any) {
        onProgress?.({ phase: 'error', message: e.message });
        return { ok: false, error: e.message };
    }
}

// --- the bundled Python's security fixes on an installed farm (RUNTIME_UPDATE_PLAN, owner 2026-11-25) -----------------

const PBS = 'astral-sh/python-build-standalone';

/** Swap the bundled Python for the pinned release's build? Only a build of the SAME CPython: the farm's venvs take their
 * standard library and native modules (pyexpat) from it, and another CPython would need them rebuilt. A runtime with no
 * `pbs` record was installed before the record existed, so from an older pin. Pins are release dates (YYYYMMDD). */
export function pythonSwap(recorded: string | undefined, pin: string, installed: string | null, pinned: string): 'current' | 'swap' | 'other-cpython' {
    if (recorded && recorded >= pin) return 'current';
    return installed === pinned ? 'swap' : 'other-cpython';
}

/** The interpreter's CPython version ("3.12.16"), once it has imported pyexpat (the module the update is for), or null. */
async function cpythonOf(py: string): Promise<string | null> {
    try {
        const r = await execFileP(py, ['-c', 'import sys, pyexpat; print("%d.%d.%d" % sys.version_info[:3])'], { windowsHide: true, timeout: 60000 });
        return r.stdout.trim();
    } catch { return null; }
}

/** A venv's python (`<venv>/Scripts/python.exe`, `<venv>/bin/python`) built on the interpreter in `baseDir`: its
 * pyvenv.cfg's `home`. A venv made with another Python is none of the swap's business, and must not stop it. */
export const builtOn = (baseDir: string) => (venvPython: string): boolean => {
    try {
        const cfg = fs.readFileSync(path.join(path.dirname(path.dirname(venvPython)), 'pyvenv.cfg'), 'utf8');
        const home = /^home\s*=\s*(.+)$/m.exec(cfg)?.[1].trim();
        const same = (a: string, b: string) => process.platform === 'win32' ? a.toLowerCase() === b.toLowerCase() : a === b;
        return !!home && same(path.resolve(home), path.resolve(baseDir));
    } catch { return false; }
};

async function expatOf(py: string): Promise<string> {
    try { return (await execFileP(py, ['-c', 'import pyexpat; print(pyexpat.EXPAT_VERSION.split("_")[-1])'], { windowsHide: true, timeout: 60000 })).stdout.trim(); }
    catch { return '?'; }
}

/** After an app update, with the farm stopped (installer.ts refreshFarmCodeIfUpdated): the pinned release's Python is
 * unpacked beside the old one, checked, and renamed into its place; then every farm venv must run on it, or the old one
 * goes back. `ok: false` = try again at the next start; `message` = a line for farm.log. */
export async function updateBundledPython(venvPythons: string[]): Promise<{ ok: boolean; message?: string }> {
    const py = bundledPython();
    const root = runtimeRoot();
    const cur = path.join(root, 'python'), next = path.join(root, 'python.next'), prev = path.join(root, 'python.prev');
    const rel = path.relative(cur, py);                    // python.exe, or bin/python3
    if (!fs.existsSync(py) || rel.startsWith('..') || path.isAbsolute(rel)) return { ok: true };   // none, or not ours
    const pin = RUNTIME_PINS[PBS];
    const installed = await cpythonOf(py);
    const d = pythonSwap(readRuntimeManifest().pbs, pin, installed, PY_PINNED);
    if (d === 'current') return { ok: true };
    if (d === 'other-cpython') {
        return { ok: true, message: `The bundled Python is CPython ${installed || '(it did not answer)'}, not ${PY_PINNED}: python-build-standalone ${pin}'s security fixes are not applied to it (its venvs would need rebuilding).` };
    }
    fs.rmSync(next, { recursive: true, force: true });
    fs.rmSync(prev, { recursive: true, force: true });
    try {
        const file = `cpython-${PY_PINNED}+${pin}-${PY_TRIPLES[key()]}.tar.gz`;
        await fetchAndExtract(PBS, file, exactly(file), 'python', next);
        if (await cpythonOf(path.join(next, rel)) !== PY_PINNED) throw new Error(`the new build did not run as CPython ${PY_PINNED}`);
        fs.renameSync(cur, prev);
        fs.renameSync(next, cur);
        const broken: string[] = [];
        for (const v of venvPythons.filter(builtOn(path.dirname(py)))) if (await cpythonOf(v) !== PY_PINNED) broken.push(v);
        if (broken.length) {
            fs.renameSync(cur, next);
            fs.renameSync(prev, cur);
            throw new Error(`a venv did not run on it: ${broken.join(', ')}`);
        }
        fs.rmSync(prev, { recursive: true, force: true });
        writeManifest({ pbs: pin });
        // Linux and macOS take their expat from pbs (20261124: 2.11.0); Windows' CPython builds its own (2.9.0 in both
        // pins, measured 2026-11-26), so there only a newer CPython changes it.
        return { ok: true, message: `The bundled Python is now python-build-standalone ${pin} (CPython ${PY_PINNED}, expat ${await expatOf(py)}).` };
    } catch (e: any) {
        if (!fs.existsSync(cur) && fs.existsSync(prev)) fs.renameSync(prev, cur);
        fs.rmSync(next, { recursive: true, force: true });
        return { ok: false, message: `The bundled Python could not be updated to python-build-standalone ${pin} (${e?.message || e}); the farm keeps the one it has.` };
    }
}

// --- the pinned Ollama on an installed farm (OLLAMA_UPDATE_PLAN, owner 2026-12-04) ------------------------------------

const OLLAMA_REPO = 'ollama/ollama';

/** "0.40.21" from `ollama --version`: with no server to ask it prints "Warning: client version is 0.40.21", with one
 * "ollama version is …" (the server's) and, when they differ, the client line. The client line wins: the binary is what
 * is asked about. null if neither. */
export function parseOllamaVersion(out: string): string | null {
    const m = /client version is\s+v?(\d+(?:\.\d+)+)/i.exec(out) || /ollama version is\s+v?(\d+(?:\.\d+)+)/i.exec(out);
    return m ? m[1] : null;
}

/** Dotted versions compared as numbers ("0.40.21" against "v0.33.0"): below 0, 0, above 0. */
export function cmpVersion(a: string, b: string): number {
    const pa = a.replace(/^v/, '').split('.').map(Number), pb = b.replace(/^v/, '').split('.').map(Number);
    for (let i = 0; i < Math.max(pa.length, pb.length); i++) { const d = (pa[i] || 0) - (pb[i] || 0); if (d) return d; }
    return 0;
}

/** Swap the bundled Ollama for the pinned release? Never back to an older one; one that does not say its version is. */
export function ollamaSwap(installed: string | null, pin: string): 'current' | 'swap' {
    return installed && cmpVersion(installed, pin) >= 0 ? 'current' : 'swap';
}

/** The binary's own version, asked with OLLAMA_HOST on port 1, where nothing listens: a running Ollama (the desktop
 * app's, the farm's) never answers in its place. `--version` exits 0 and prints on stdout (0.33.0, 2026-12-04). */
async function ollamaVersionOf(bin: string): Promise<string | null> {
    try {
        const r = await execFileP(bin, ['--version'], { windowsHide: true, timeout: 30000, env: { ...process.env, OLLAMA_HOST: '127.0.0.1:1' } });
        return parseOllamaVersion(`${r.stdout}\n${r.stderr}`);
    } catch (e: any) { return parseOllamaVersion(`${e?.stdout || ''}\n${e?.stderr || ''}`); }
}

const getJson = (url: string): Promise<any> => new Promise((resolve) => {
    const req = http.get(url, { timeout: 5000 }, (res) => {
        let body = '';
        res.on('data', (c) => { body += c; });
        res.on('end', () => { try { resolve(res.statusCode === 200 ? JSON.parse(body) : null); } catch { resolve(null); } });
    });
    req.on('error', () => resolve(null));
    req.on('timeout', () => { req.destroy(); resolve(null); });
});

const freePort = (): Promise<number> => new Promise((resolve, reject) => {
    const s = net.createServer();
    s.once('error', reject);
    s.listen(0, '127.0.0.1', () => { const p = (s.address() as net.AddressInfo).port; s.close(() => resolve(p)); });
});

/** `ollama serve` from `bin` for a moment, on a free loopback port, over the farm's models folder (`env`, as
 * installer.ts ollamaModelsEnv gives it; never pruned here): its version and the models it lists, or nulls. It
 * loads no model. Stopped, and waited for, before returning: Windows keeps a running .exe's folder from being renamed. */
async function ollamaServes(bin: string, env: Record<string, string>): Promise<{ version: string | null; models: string[] | null }> {
    const port = await freePort();
    const child = spawn(bin, ['serve'], {
        env: { ...process.env, ...env, OLLAMA_HOST: `127.0.0.1:${port}`, OLLAMA_NOPRUNE: '1', OLLAMA_NO_CLOUD: '1' },
        windowsHide: true, stdio: 'ignore',
    });
    const exited = new Promise<void>((r) => { child.once('exit', () => r()); child.once('error', () => r()); });
    try {
        for (let i = 0; i < 60; i++) {
            await new Promise((r) => setTimeout(r, 500));
            const v = await getJson(`http://127.0.0.1:${port}/api/version`);
            if (v?.version) {
                const t = await getJson(`http://127.0.0.1:${port}/api/tags`);
                return { version: v.version, models: Array.isArray(t?.models) ? t.models.map((m: any) => String(m.name)) : null };
            }
        }
        return { version: null, models: null };
    } finally {
        child.kill();
        await Promise.race([exited, new Promise((r) => setTimeout(r, 10000))]);
    }
}

/** The `manifests-v2` entries of a models folder that hide their model from Ollama 0.40+ although the model's
 * `manifests/` entry is whole (the PRO 6000's store, 2026-12-04: qwen3.8-27b-iq2xxs, made on the farm; v0.40.21 reads the
 * v2 entry first, finds its config blob gone, and skips the model). An entry is one when: it is a plain manifest (a
 * config and layers, as `ollama create` writes), a blob it names is missing, its twin in `manifests/` names blobs that
 * are all there at their sizes, and every blob it names is missing or named by the twin too, so that moving it leaves no
 * blob for Ollama's prune to delete. ponytail: a manifest list (what a download writes) is never judged: it names
 * builds for other runners that are not downloaded (mlx), so a missing one is normal. The twin is looked for at the same
 * path, and `ollama.com/…` in v2 as `registry.ollama.ai/…` in v1 (both seen, 2026-12-04); a naming not seen finds no
 * twin, and its entry stays. Paths relative to `manifests-v2`, with `/`. */
export function staleV2Entries(store: string): string[] {
    const v2 = path.join(store, 'manifests-v2');
    if (!fs.existsSync(v2)) return [];
    const blob = (d: unknown) => (typeof d === 'string' && /^sha256:[0-9a-f]{64}$/.test(d) ? path.join(store, 'blobs', d.replace(':', '-')) : null);
    const exists = (p: any) => { const b = blob(p?.digest); return !!b && fs.existsSync(b); };
    const whole = (p: any) => { const b = blob(p?.digest); try { return !!b && (typeof p.size !== 'number' || fs.statSync(b).size === p.size); } catch { return false; } };
    const parts = (f: string): any[] | null => {
        try { const m = JSON.parse(fs.readFileSync(f, 'utf8')); return m?.config && Array.isArray(m.layers) ? [m.config, ...m.layers] : null; } catch { return null; }
    };
    const out: string[] = [];
    for (const rel of fs.readdirSync(v2, { recursive: true }) as string[]) {
        const f = path.join(v2, rel);
        if (!fs.statSync(f).isFile()) continue;
        const own = parts(f);
        if (!own || own.every(whole)) continue;                     // a list, unreadable, or whole: left as it is
        const r = rel.split(path.sep).join('/');
        const [host, ...rest] = r.split('/');
        const twin = [r, ...(host === 'ollama.com' ? [['registry.ollama.ai', ...rest].join('/')] : [])]
            .map((t) => parts(path.join(store, 'manifests', ...t.split('/')))).find(Boolean);
        if (!twin || !twin.every(whole)) continue;
        const named = new Set(twin.map((p) => p.digest));
        if (own.every((p) => !exists(p) || named.has(p.digest))) out.push(r);
    }
    return out;
}

/** staleV2Entries' entries moved to `<store>-aside/manifests-v2/…`, beside the store on its own disk (a rename), never
 * deleted; a name already there gets the time after it. */
export function moveAsideStaleV2(store: string): { moved: string[]; to: string } {
    const to = store.replace(/[\\/]+$/, '') + '-aside';
    const moved: string[] = [];
    for (const r of staleV2Entries(store)) {
        let dst = path.join(to, 'manifests-v2', ...r.split('/'));
        if (fs.existsSync(dst)) dst += `.${Date.now()}`;
        fs.mkdirSync(path.dirname(dst), { recursive: true });
        fs.renameSync(path.join(store, 'manifests-v2', ...r.split('/')), dst);
        moved.push(r);
    }
    return { moved, to };
}

/** The pinned Ollama's version when the bundled one is older (a swap is due), else null: the window says the download
 * before it starts (index.ts announces once). */
export async function ollamaUpdateDue(): Promise<string | null> {
    const bin = bundledOllamaBin();
    const rel = path.relative(path.join(runtimeRoot(), 'ollama'), bin);
    if (!fs.existsSync(bin) || rel.startsWith('..') || path.isAbsolute(rel) || !OLLAMA_FILES[key()]) return null;
    const pin = RUNTIME_PINS[OLLAMA_REPO];
    return ollamaSwap(await ollamaVersionOf(bin), pin) === 'swap' ? pin.replace(/^v/, '') : null;
}

/** After an app update, with the farm stopped (installer.ts refreshFarmCodeIfUpdated): an installed farm keeps the first
 * Ollama it downloaded (ensureRuntime fetches only a missing one), so the pinned release is unpacked beside it, checked,
 * and renamed into its place; then it must serve the farm's models folder and list at least the models the old one
 * listed, or the old one goes back. `ok: false` = try again at the next start; `message` = a line for farm.log. */
export async function updateBundledOllama(modelsEnv: Record<string, string>): Promise<{ ok: boolean; message?: string }> {
    const bin = bundledOllamaBin();
    const root = runtimeRoot();
    const cur = path.join(root, 'ollama'), next = path.join(root, 'ollama.next'), prev = path.join(root, 'ollama.prev');
    const rel = path.relative(cur, bin);
    const file = OLLAMA_FILES[key()];
    if (!fs.existsSync(bin) || rel.startsWith('..') || path.isAbsolute(rel) || !file) return { ok: true };   // none, or not ours
    const pin = RUNTIME_PINS[OLLAMA_REPO], want = pin.replace(/^v/, '');
    const installed = await ollamaVersionOf(bin);
    if (ollamaSwap(installed, pin) === 'current') {
        // What a swap whose own rename back failed may have left beside it (2 GB each).
        for (const d of [next, prev]) fs.rmSync(d, { recursive: true, force: true });
        return { ok: true };
    }
    const was = installed || 'a version it did not say';
    const nextBin = () => findBinary(next, process.platform === 'win32' ? ['ollama.exe'] : ['ollama'], 3);
    // The pinned build a try before unpacked and checked in vain is kept in ollama.next: the failure is tried again at
    // every start, and a 1.7 GB download each time would hold the farm's start for minutes.
    const keptNext = async () => { const b = fs.existsSync(next) ? nextBin() : null; return b && (await ollamaVersionOf(b)) === want ? b : null; };
    // A broken `manifests-v2` entry is moved aside in the farm's own models folder only (storage.dir's; the owner's yes,
    // 2026-12-04 16:57). ollamaModelsEnv gives NOPRUNE exactly to a folder the farm did not make, and nothing for
    // Ollama's own (the desktop app's too): there the check below names the model the new one would lose, as before.
    const own = modelsEnv.OLLAMA_MODELS && !modelsEnv.OLLAMA_NOPRUNE ? modelsEnv.OLLAMA_MODELS : null;
    let aside = '';
    fs.rmSync(prev, { recursive: true, force: true });
    try {
        let nb = await keptNext();
        if (!nb) {
            fs.rmSync(next, { recursive: true, force: true });
            await fetchAndExtract(OLLAMA_REPO, file, exactly(file), 'ollama', next);
            nb = nextBin();
        }
        if (!nb) throw new Error('the archive holds no Ollama binary');
        if (process.platform !== 'win32') { try { fs.chmodSync(nb, 0o755); } catch { /* best-effort */ } }
        const nv = await ollamaVersionOf(nb);
        if (nv !== want) throw new Error(`the new binary says ${nv || 'nothing'}, not ${want}`);
        if (own) {
            const a = moveAsideStaleV2(own);
            if (a.moved.length) aside = ` Moved aside into ${a.to}, as Ollama ${want} would read them and skip their model (a blob they name is missing; each model's manifests/ entry is whole): ${a.moved.map((r) => `manifests-v2/${r}`).join(', ')}.`;
        }
        const before = await ollamaServes(bin, modelsEnv);              // what the farm's folder lists today
        fs.renameSync(cur, prev);
        fs.renameSync(next, cur);
        const newBin = path.join(cur, path.relative(next, nb));
        const after = await ollamaServes(newBin, modelsEnv);
        // Every model the old one listed, by name: a model the new one cannot read would be lost to the farm (2026-12-04,
        // the PRO 6000's store: a `manifests-v2` entry whose config blob is gone hides qwen3.8-27b-iq2xxs from v0.40.21).
        const lost = after.models === null ? null : (before.models || []).filter((n) => !after.models!.includes(n));
        if (after.version !== want || lost === null || lost.length) {
            fs.renameSync(cur, next);
            fs.renameSync(prev, cur);
            throw new Error(after.version !== want || lost === null
                ? `it did not serve the farm's models folder (version ${after.version || 'none'})`
                : `it does not list ${lost.join(', ')}, which the old one did`);
        }
        fs.rmSync(prev, { recursive: true, force: true });
        writeManifest({ ollama: newBin });
        return { ok: true, message: `The farm's Ollama is now ${want} (it was ${was}); it lists the ${after.models!.length} model(s) of the farm's folder.${aside}` };
    } catch (e: any) {
        if (!fs.existsSync(cur) && fs.existsSync(prev)) fs.renameSync(prev, cur);
        if (!(await keptNext())) fs.rmSync(next, { recursive: true, force: true });
        // What a failed download or unpack leaves (fetchAndExtract): the archive and the staging folder.
        fs.rmSync(next + '.stage', { recursive: true, force: true });
        for (const f of fs.readdirSync(root)) if (f.startsWith('.dl-ollama-')) fs.rmSync(path.join(root, f), { force: true });
        // Said from what is in place now, not assumed: a rename back that failed leaves the new one there.
        const now = (await ollamaVersionOf(bin)) || 'a version it did not say';
        return { ok: false, message: `The farm's Ollama could not be updated to ${want} (${e?.message || e}); the farm runs ${now}.${aside}` };
    }
}
