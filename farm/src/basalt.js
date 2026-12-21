'use strict';
// BASALT_ENGINE_PLAN phase 1 (approved by the owner 2026-12-16): Basalt (github.com/jesdga95/basalt, MIT), a local
// OpenAI-compatible server that runs ONLY on NVIDIA Blackwell GPUs (compute capability 12.0: RTX 50 series, RTX PRO
// Blackwell; 12.1: DGX Spark). The farm runs it in the `external` engine slot, so routing, the seat gate, the snapshot
// and the panel's switch are the external engine's; this file builds its command and starts, waits for and stops it.
//
// Privacy (docs/context/privacy.md, the owner's yes 2026-12-16): Basalt keeps its last 100 requests in memory. Behind the
// farm that store is reachable only on 127.0.0.1 with a key only the farm holds; nothing of a request goes to disk:
// `--totals-file none`, never `--debug`, never a conversation-cache folder. `basaltArgs` builds every start's command,
// and its test holds each of these.

const fs = require('fs');
const path = require('path');
const http = require('http');
const crypto = require('crypto');
const { spawn } = require('child_process');

const IS_WIN = process.platform === 'win32';

/** Compute capability of a Blackwell GPU Basalt runs on: 12.0 (sm_120) or 12.1 (sm_121, the GB10 of a DGX Spark). */
const isBlackwell = (cap) => /^12\.[01]$/.test(String(cap == null ? '' : cap).trim());

const BLACKWELL_ONLY = 'Basalt runs only on NVIDIA Blackwell GPUs (RTX 50 series, RTX PRO Blackwell, DGX Spark).';

/** What this computer's GPU is, for Basalt: one sentence (the panel's line under the engine). */
function gpuLine(gpuName, cap) {
    if (!gpuName || /^unknown gpu$/i.test(String(gpuName))) return 'No NVIDIA GPU was found on this computer.';
    const gpu = `${gpuName}${cap ? ` (compute capability ${cap})` : ''}`;
    return isBlackwell(cap) ? `This computer's ${gpu} is one.` : `This computer's GPU is ${gpu}: Basalt cannot run here.`;
}

/** The sentence a start on another GPU gets. */
const blackwellNote = (gpuName, cap) => `${BLACKWELL_ONLY} ${gpuLine(gpuName, cap)}`;

/** The executable in an unpacked Basalt release. */
const basaltBin = (root) => path.join(root, 'bin', IS_WIN ? 'basalt.exe' : 'basalt');

/** The loopback address LiteLLM calls (Basalt listens on 127.0.0.1 only). */
const baseUrlOf = (b) => `http://127.0.0.1:${b.port}/v1`;

/**
 * PURE: `basalt serve`'s arguments for the external engine `ex` (its `basalt` block set). `keyFile` holds the API key
 * (never on the command line, which every process on the computer can read).
 * `reserveMib`: GPU memory Basalt leaves free for the farm's own plugins on the same card (document reading's model,
 * document search, speech to text): its conversation memory grows into free VRAM otherwise.
 * @param {any} ex config.external @param {string} keyFile @param {{reserveMib?: number}} [opts] @returns {string[]}
 */
function basaltArgs(ex, keyFile, { reserveMib = 0 } = {}) {
    const b = ex.basalt;
    const a = [
        'serve', b.pack,
        '--alias', ex.model || ex.alias,
        '--host', '127.0.0.1',
        '--port', String(b.port),
        '--api-key-file', keyFile,
        '--totals-file', 'none',
        '--health-loading', '503',
        // The gate's seats: Basalt's own default is ONE request at a time.
        '--max-running', String(Math.min(64, Math.max(1, ex.parallel))),
        '--max-context', String(ex.contextLength),
        // The model's own (capacity/basalt.json `engine`): null leaves Basalt's default, and a pack with no n-gram
        // table gets no --ple-io.
        ...(b.kv ? ['--kv', b.kv] : []),
        ...(b.pleIo ? ['--ple-io', b.pleIo] : []),
        // Every request reaches Basalt through LiteLLM on this computer, so Basalt takes each one for this computer's
        // own and lets it name any file or web address as an image or a document (its docs/configuration/image-sources.md:
        // "LiteLLM and similar ... makes them look local. Set --image-remote-only there"). Without it, a laptop's
        // /v1/responses with `file_url` set to a path had the model quote that file (2026-12-16, farm-v0.0.64).
        // With it, a request carries its pictures and documents inline (data: URLs), as Open WebUI and LOL Vibe send them.
        '--image-remote-only',
    ];
    if (ex.vision) a.push('--vision', 'dynamic');
    if (reserveMib > 0) a.push('--vram-reserve-mib', String(Math.round(reserveMib)));
    return a;
}

/**
 * The folder holding CUDA 13's cuBLAS, which Basalt's releases load at run time and do not carry (its docs/platforms.md):
 * the config's `cudaBin`, else on Windows CUDA_PATH's bin\x64 or bin (`cublas64_13.dll`), on Linux CUDA_PATH's lib64 or
 * the usual toolkit folders (`libcublas.so.13`); else null: the loader's own path, and Basalt's `doctor` names what is
 * missing.
 */
function cudaBinOf(b, env = process.env, exists = fs.existsSync, platform = process.platform) {
    if (b.cudaBin) return b.cudaBin;
    const root = env.CUDA_PATH || env.CUDA_PATH_V13_0 || null;
    if (platform === 'win32') {
        for (const d of root ? [path.join(root, 'bin', 'x64'), path.join(root, 'bin')] : []) if (exists(path.join(d, 'cublas64_13.dll'))) return d;
        return null;
    }
    const dirs = [root && path.posix.join(root, 'lib64'), '/usr/local/cuda/lib64', '/usr/local/cuda-13/lib64', '/usr/local/cuda-13.0/lib64'];
    for (const d of dirs) if (d && exists(path.posix.join(d, 'libcublas.so.13'))) return d;
    return null;
}

/** PURE: the environment Basalt starts with: ours, CUDA's cuBLAS folder first on PATH (Windows) or LD_LIBRARY_PATH (Linux). */
function basaltEnv(b, env = process.env, exists = fs.existsSync, platform = process.platform) {
    const out = { ...env };
    const cuda = cudaBinOf(b, env, exists, platform);
    if (cuda) {
        const name = platform === 'win32' ? 'PATH' : 'LD_LIBRARY_PATH';
        const key = Object.keys(out).find((k) => k.toUpperCase() === name) || name;
        out[key] = out[key] ? `${cuda}${platform === 'win32' ? ';' : ':'}${out[key]}` : cuda;
    }
    return out;
}

/**
 * On a shared-memory GPU (the DGX Spark: nvidia-smi reports no memory of its own) Basalt's reserve is the room left for
 * everything else on the computer, and Basalt sets none there (its docs/arm64.md: "set it to what the OS and anything else
 * on the machine need"). The farm adds this much for the system, LiteLLM and the farm itself, beside its plugins' share.
 */
const UNIFIED_SYSTEM_GIB = 8;

/** A fresh key, written to `file` (owner-only where the OS has modes). Returns the key. */
function writeKeyFile(file) {
    const key = crypto.randomBytes(24).toString('hex');
    fs.mkdirSync(path.dirname(file), { recursive: true });
    fs.writeFileSync(file, `${key}\n`, { mode: 0o600 });
    return key;
}

function removeKeyFile(file) {
    try { fs.rmSync(file, { force: true }); } catch { /* gone */ }
}

/** Start `basalt serve` (detached from our stdio, its output piped). */
function spawnBasalt(ex, keyFile, opts = {}) {
    const child = spawn(basaltBin(ex.basalt.root), basaltArgs(ex, keyFile, opts), {
        cwd: ex.basalt.root,
        stdio: ['ignore', 'pipe', 'pipe'],
        windowsHide: true,
        env: basaltEnv(ex.basalt),
    });
    child.unref?.();
    return child;
}

function getJson(url, timeoutMs, headers = {}) {
    return new Promise((resolve) => {
        const req = http.get(url, { timeout: timeoutMs, headers }, (res) => {
            let b = '';
            res.on('data', (c) => { b += c; });
            res.on('end', () => { let j = null; try { j = JSON.parse(b); } catch { /* not JSON */ } resolve({ status: res.statusCode, json: j }); });
            res.on('close', () => resolve(null));
            res.on('error', () => resolve(null));
        });
        req.on('timeout', () => req.destroy());
        req.on('error', () => resolve(null));
    });
}

/**
 * Basalt's own readiness: `/health` answers 503 while the model loads (`--health-loading 503`), then 200 with
 * `"loaded": true`. A `/models` probe answers during the load already, so it cannot say "ready". → 'ready' | 'loading' | null.
 */
async function basaltHealth(b, timeoutMs = 3000) {
    const r = await getJson(`http://127.0.0.1:${b.port}/health`, timeoutMs);
    if (!r) return null;
    if (r.status === 200 && r.json && r.json.loaded === true) return 'ready';
    if (r.status === 503 || (r.json && r.json.loading)) return 'loading';
    return null;
}

/** Wait for 'ready'; `isDead` short-circuits (an exit in the first seconds). A 62 GB pack takes minutes to load. */
async function waitForBasalt(b, timeoutMs = 900000, isDead = () => false) {
    const deadline = Date.now() + timeoutMs;
    while (Date.now() < deadline) {
        if (isDead()) return false;
        if ((await basaltHealth(b)) === 'ready') return true;
        await new Promise((r) => setTimeout(r, 2000));
    }
    return false;
}

module.exports = {
    BLACKWELL_ONLY, isBlackwell, gpuLine, blackwellNote, basaltBin, baseUrlOf, basaltArgs, cudaBinOf, basaltEnv, UNIFIED_SYSTEM_GIB,
    writeKeyFile, removeKeyFile, spawnBasalt, basaltHealth, waitForBasalt,
};
