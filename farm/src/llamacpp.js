// llama.cpp (`llama-server`) as an ALTERNATIVE inference backend to Ollama.
//
// Why it exists: on a 12 GB card you cannot get speculative decoding out of Ollama
// for Qwen3.8. Measured on the fleet's hardware —
//   • UD-IQ2_XXS  fits (~9.9 GB) but Unsloth STRIPS its MTP head, so
//     `draft_num_predict` is inert and there is no speculative decoding at all.
//   • UD-IQ2_XXS + the separate 1.3 GB MTP module needs ~11.0 GB -> spills.
//   • UD-Q2_K_XL keeps its MTP head but needs ~11 GB under Ollama -> spills,
//     because Ollama's KV-cache quantization does not engage for this model.
// llama-server closes that gap: it exposes explicit KV quantization, so
// UD-Q2_K_XL + built-in MTP + q4_0 KV lands at ~10.6 GB and MEASURED 154.8 tok/s
// with a 0.13 s TTFT (vs 122.4 tok/s / 0.28 s for the Ollama IQ2_XXS config).
//
// It is a per-farm OPT-IN (llamacpp.enabled). Nothing about the client changes:
// llama-server is OpenAI-compatible, so LiteLLM fronts it exactly like a peer farm
// and the shell cannot tell the difference.
//
// Shape mirrors kokoro.js / searxng.js: ensure -> spawn -> waitFor -> alive.

const fs = require('fs');
const path = require('path');
const http = require('http');
const https = require('https');
const os = require('os');
const { spawn } = require('child_process');
const { downloadGguf, ggufPathFor } = require('./ollama');

// Pinned llama.cpp build: an official ggml-org release (2026-10-23), the newest with its
// win-x64 CUDA zip when pinned. The farm needs >= b11454, the first build that knows
// EmbeddingGemma 2 ('gemma-embedding2', PR #30054): b10670 refused it with "unknown model
// architecture". b11769 brought the non-streaming cancel fix (#29707: a call abandoned while
// someone else streams now stops within ~1 s), and b11803 Recursive's Flint (PR #30928; its
// chat template needs the hexadecimal escapes of b11798). Checked against b11512 before
// bumping (DEVLOG 2026-10-23): every flag argsFor() and embed.js pass is still there with the
// same parsing and defaults, and the /metrics names perf.js reads, /health and the log lines
// explainEngineFailure() quotes are the same. Removed upstream (b11512), so a
// llamacpp.extraArgs carrying one stops llama-server (its "invalid argument" line is quoted
// on the panel): --mlock, --mmap/--no-mmap and --direct-io (now --load-mode),
// --tensor-read-lazy (now --lazy-mode). ggml-org's Windows CUDA 13 zips are 13.4 since
// 2026-09-15. A bump here must ride with LLAMACPP_BUILD in
// .github/workflows/build-llamacpp-arm64.yml (the Spark tarball).
// b12774 (v1.1.0, 2026-11-26) since 2026-12-01 (owner 2026-11-26/27; TOOL_UPDATES_2026-11-26 and -27): two
// llama-server faults one request can reach (#32551, #31478). Checked the same way that night (DEVLOG 2026-12-01):
// the 23 flags argsFor() and embed.js pass are in its --help, `draft-mtp` still a --spec-type; the 7 /metrics names
// perf.js reads (kv_cache_usage_ratio was already gone); the MTP line explainEngineFailure() quotes; Document search's
// vectors the same as b12377's (cosine >= 0.99998, the same rankings), so a laptop's index stays valid. The next bump runs
// docs/spike/runs/embed_compare.mjs and llamacpp_engine_check.mjs again (llama.cpp #33280 touches Sentence Transformers models). A farm that
// updates downloads it once: Document search then starts late, after the farm is public.
// b13368 (v1.2.0, 2026-12-16) since 2026-12-18 (night n° 38; plans *1. Now* item 8, the owner 2026-12-16: "we should
// update llamacpp then"): it serves Qwen4 (ggml-org/llama.cpp#33626; b12774 refuses its GGUF, "unknown pre-tokenizer
// type: 'qwen4'"). Checked the same way (DEVLOG 2026-12-18): the 23 flags and `draft-mtp` in its --help; the default
// Qwen3.8 27B ready, /metrics and the MTP line as before; Document search's vectors the same as b12774's (worst cosine
// 1.0000000, the same rankings); litellm-cancel.js PASS on all 8 paths; Ollama's Qwen4 GGUF chats and calls a tool.
const PINNED_BUILD = 'b13368';
const CUDA_TAG = 'cuda-13.5';   // sm_120/Blackwell needs CUDA >= 12.8; 13.5 covers 40-series too (b13368 ships 12.4 and 13.5 only)

const ROOT = path.join(__dirname, '..', '.llamacpp');
const BIN_DIR = path.join(ROOT, 'bin');
const BUILD_FILE = path.join(ROOT, '.installed-build');
const IS_WIN = process.platform === 'win32';

function serverBin() {
    return path.join(BIN_DIR, IS_WIN ? 'llama-server.exe' : 'llama-server');
}

// Which release assets this platform needs, and from WHERE. Windows/x64 comes from
// ggml-org's own releases. linux-arm64 — the DGX Spark (GB10, sm_121) — comes from OUR CI,
// which builds the official source at the same tag (.github/workflows/build-llamacpp-arm64.yml,
// GitHub's arm64 runners + the CUDA 13.0 sbsa toolchain) and publishes it on this repo's
// releases under the `llamacpp-<build>` tag: the Spark installs out of the box, no
// compiler, no Docker. (ggml-org has also published an Ubuntu arm64 CUDA 13.4 build
// since 2026-09-14; it has never been tried on a Spark.) Anything else: the operator
// installs llama.cpp themselves and points `llamacpp.binDir` at it — a supported path,
// and `lol up` falls back to the Ollama engine rather than failing when they have not.
const GGML_BASE = `https://github.com/ggml-org/llama.cpp/releases/download/${PINNED_BUILD}`;
const OUR_BASE = `https://github.com/b2renger/LlmOnLan/releases/download/llamacpp-${PINNED_BUILD}`;
function assetsFor(platform = process.platform, arch = process.arch) {
    if (platform === 'win32' && arch === 'x64') {
        return {
            base: GGML_BASE,
            files: [
                `llama-${PINNED_BUILD}-bin-win-${CUDA_TAG}-x64.zip`,
                `cudart-llama-bin-win-${CUDA_TAG}-x64.zip`,   // CUDA runtime DLLs
            ],
        };
    }
    if (platform === 'linux' && arch === 'arm64') {
        return {
            base: OUR_BASE,
            // Self-contained: llama-server + the CUDA runtime .so it links, RPATH
            // $ORIGIN — no toolkit assumed on the box. tar.gz because `unzip` is
            // not guaranteed on a fresh DGX OS; tar always is.
            files: [`llama-${PINNED_BUILD}-bin-linux-cuda-arm64.tar.gz`],
        };
    }
    return null;
}

// Whether this platform can get llama-server WITHOUT operator work: a prebuilt
// asset exists to download. When false (and no binDir), `lol up` must fall back
// to the Ollama engine instead of dying — a farm that refuses to start because an
// optional accelerator is unavailable is what took the DGX Spark fleet box down.
function supported() {
    return assetsFor() !== null;
}

function installedBuild() {
    try { return fs.readFileSync(BUILD_FILE, 'utf8').trim(); } catch { return null; }
}

function installed(binDirOverride) {
    const bin = binDirOverride ? path.join(binDirOverride, IS_WIN ? 'llama-server.exe' : 'llama-server') : serverBin();
    return fs.existsSync(bin);
}

// Extract an archive using whatever the platform ships — no archive dependency,
// matching the rest of the farm's zero-extra-deps posture. tar.gz is the linux
// format (tar is always present; unzip is not); zip is the Windows one.
// Spawned and awaited, never synchronous: document search's first start and a switch to llama.cpp unpack
// ~600 MB inside `lol up`, beside the seat gate, the beacon and the panel (review 2026-11-05, as FSV-1).
function run(file, args) {
    return new Promise((resolve, reject) => {
        const child = spawn(file, args, { stdio: 'ignore', windowsHide: true });
        child.on('error', reject);
        child.on('exit', (code) => (code === 0 ? resolve() : reject(new Error(`${file} exited with ${code}`))));
    });
}
async function extract(archivePath, destDir) {
    fs.mkdirSync(destDir, { recursive: true });
    if (/\.tar\.gz$/i.test(archivePath)) return run('tar', ['xzf', archivePath, '-C', destDir]);
    if (IS_WIN) {
        return run('powershell', [
            '-NoProfile', '-NonInteractive', '-Command',
            `Expand-Archive -LiteralPath '${archivePath}' -DestinationPath '${destDir}' -Force`,
        ]);
    }
    return run('unzip', ['-oq', archivePath, '-d', destDir]);
}

// Download + extract the pinned llama.cpp build. Idempotent: a matching
// .installed-build marker short-circuits it.
async function ensureLlamacpp(onProgress = () => {}) {
    if (installed() && installedBuild() === PINNED_BUILD) {
        return { ok: true, cached: true, binDir: BIN_DIR };
    }
    const assets = assetsFor();
    if (!assets) {
        return {
            ok: false,
            // Plain words: this reaches the panel (D10). README "llama.cpp" says how a developer points the farm at
            // a llama.cpp built by hand.
            message: 'Not available on this computer: there is no ready-made llama.cpp for it.',
        };
    }
    fs.mkdirSync(ROOT, { recursive: true });

    for (const asset of assets.files) {
        onProgress(`fetching ${asset}`, 0);
        // Every asset extracts into the SAME bin dir: on Windows the cudart zip
        // carries the CUDA DLLs llama-server.exe loads from alongside itself; the
        // linux tarball is already self-contained.
        const got = await downloadGguf(`${assets.base}/${asset}`, (pct) => onProgress(asset, pct));
        await extract(got.path, BIN_DIR);
    }
    // tar -C preserves modes, but belt-and-braces on the one bit that matters.
    if (!IS_WIN) { try { fs.chmodSync(serverBin(), 0o755); } catch { /* missing → caught below */ } }
    if (!installed()) {
        return { ok: false, message: `Extracted ${assets.files.join(' + ')} but ${serverBin()} is missing.` };
    }
    fs.writeFileSync(BUILD_FILE, PINNED_BUILD, 'utf8');
    return { ok: true, cached: false, binDir: BIN_DIR };
}

// Build the llama-server argv from config. This is where the measured recipe lives.
function argsFor(config, modelPath, mmprojPath) {
    const c = config.llamacpp;
    const args = [
        '--model', modelPath,
        '--alias', c.alias || 'assistant',
        '--host', c.host,
        '--port', String(c.port),
        // contextResolved is set by `lol up` before spawn ('auto' → the computed
        // max, numbers → clamped-if-needed); the raw config value may be 'auto'.
        '--ctx-size', String(c.contextResolved ?? c.contextLength),
        '--n-gpu-layers', String(c.ngl),
        '--parallel', String(c.parallel),
        '--jinja',        // use the GGUF's embedded chat template
        '--no-webui',     // LiteLLM fronts it; nothing should hit it directly
        '--metrics',      // Prometheus /metrics — the farm's performance monitor reads it
    ];
    // Flash attention: required for KV-cache quantization, and worth a large TTFT
    // improvement on its own (0.55s -> 0.22s measured on a 4070 Ti).
    if (c.flashAttention) args.push('-fa', '1');
    // Quantized KV is what makes an MTP-capable quant FIT on 12 GB. Without it
    // UD-Q2_K_XL needs ~11 GB and spills.
    if (c.kvCacheType && c.kvCacheType !== 'f16') {
        args.push('--cache-type-k', c.kvCacheType, '--cache-type-v', c.kvCacheType);
    }
    // Built-in NextN/MTP head. Only works on quants that still HAVE it — everything
    // at or above UD-Q2_K_XL. On a stripped quant llama-server exits with
    // "model doesn't contain MTP layers" rather than silently running slow, which is
    // the better failure and why we do not paper over it.
    if (c.mtp) args.push('--spec-type', 'draft-mtp', '--spec-draft-n-max', String(c.draftNMax));
    // KV-chunk reuse across turns. Off by llama-server default, which means a slot
    // only reuses its cache on an EXACT prefix match — and OWUI chats interleaved
    // across users lose that constantly, so every follow-up reprocessed the whole
    // history (a 100k-token code chat = tens of seconds of prompt work per turn).
    // With it, llama-server splices matching KV chunks (min 256 tokens) and only
    // the new tail is processed; similarity-based slot routing (on by default)
    // sends a returning chat back to the slot that still holds its cache.
    // Speculative decoding paths conflict with cache shifting — skip when MTP is on.
    if (!c.mtp) args.push('--cache-reuse', '256');
    // Host-RAM prompt cache: when another chat takes a slot, the evicted KV is
    // snapshotted to system RAM and restored when the first chat returns —
    // without it the return pays full re-processing (tens of seconds at 100k
    // tokens). llama-server's own default is 8 GiB ≈ three big code chats; a farm
    // serves more people than that, so 'auto' sizes it to a quarter of the box's
    // RAM (floor 8 GiB, cap 32 GiB).
    const cram = (c.cacheRam === 'auto' || c.cacheRam == null)
        ? Math.min(32768, Math.max(8192, Math.floor(os.totalmem() / 1048576 / 4)))
        : c.cacheRam;
    args.push('--cache-ram', String(cram));
    // ONE shared KV pool across slots (default) instead of the hard ctx/parallel
    // split — a solo user gets the FULL window; concurrent users share. Verified
    // live 2026-09-03: n_ctx_slot = full ctx, an over-split-size prompt served,
    // cache-reuse still hit underneath it.
    if (c.kvUnified !== false) args.push('--kv-unified');
    // Route a returning chat to the slot that still holds ITS cache. The upstream
    // default (0.1) is nearly indiscriminate — a chat could land on a slot with a
    // barely-matching cache and reprocess everything our cache work tried to save.
    args.push('--slot-prompt-similarity', '0.4');
    if (mmprojPath) args.push('--mmproj', mmprojPath);
    if (Array.isArray(c.extraArgs)) args.push(...c.extraArgs);
    return args;
}

// Fetch the model (and optional vision projector) named in the config, caching to
// farm/.models/. Returns absolute paths.
// Sharded GGUF: big models ship split as `name-00001-of-0000N.gguf`. llama-server
// loads shard 1 and finds the siblings in the same directory by itself — no merge
// step — so "ensure the model" for a split URL means: normalize ANY pasted shard
// URL to the full set, download every shard, and hand back shard 1's path.
// (Ollama's registry refuses sharded HF repos outright, which is why the library
// is the path that can actually serve these.)
const SHARD_RX = /-(\d{5})-of-(\d{5})\.gguf$/i;

// A .gguf is named by its download link, or (an entry by path, "Use the models in this folder", 2026-10-12) by its
// absolute path on this computer: then it is used where it is and never downloaded.
const isUrl = (ref) => /^https?:\/\//i.test(String(ref || ''));
// The file on this computer for a link (its place in the farm's model folder) or a path (itself).
const fileFor = (ref) => (isUrl(ref) ? ggufPathFor(ref) : ref);

// All sibling URLs (1..N) for a sharded .gguf URL (or path: the parts sit next to each other), or null for a single file.
function shardUrls(url) {
    const m = String(url || '').match(SHARD_RX);
    if (!m) return null;
    const count = parseInt(m[2], 10);
    if (!count || count > 99) return null;
    return Array.from({ length: count }, (_, i) =>
        String(url).replace(SHARD_RX, `-${String(i + 1).padStart(5, '0')}-of-${m[2]}.gguf`));
}

// Is this .gguf already downloaded (every part of a split one)? The panel's list says so before a switch, and Use
// this then only chooses it.
function onDisk(url) {
    return (shardUrls(url) || [url]).every((u) => { try { return fs.statSync(fileFor(u)).size > 0; } catch { return false; } });
}

// A downloaded .gguf is kept under its file name only (ollama.ggufPathFor): a new link whose file name is already the
// file of ANOTHER link in the list (the model or projector of an entry, or of what llama.cpp serves) would share that
// file, and llama-server would load the other one's weights or projector (review 2026-11-05). → a sentence, or null.
// ponytail: refused, not solved; keying the cache by link (owner--repo--file) is the upgrade, and it touches Model
// storage's "the folder is the list".
function nameClash(config, urls) {
    const mine = new Set(urls.filter(isUrl));
    const lc = config.llamacpp || {};
    const others = [lc.model, lc.mmproj, ...(lc.library || []).flatMap((e) => [e.url, e.mmproj])].filter((u) => isUrl(u) && !mine.has(u));
    for (const u of mine) {
        const f = fileFor(u);
        if (others.some((o) => fileFor(o) === f)) {
            return `Another model in the list uses a file named ${path.basename(f)}: llama.cpp would load that one. Download this file under another name and add it by its path.`;
        }
    }
    return null;
}

// Shard 1's URL for any pasted part; single-file URLs pass through.
function normalizeModelUrl(url) {
    const parts = shardUrls(url);
    return parts ? parts[0] : url;
}

// The TRUE weights size on disk: a split model's shard 1 can be a few MB of
// metadata while the real tensors sit in its siblings — statting only the path
// llama-server is pointed at would wreck the VRAM budget.
function weightsBytesFor(modelPath) {
    let total = 0;
    try { total = fs.statSync(modelPath).size; } catch { return 0; }
    const base = path.basename(modelPath);
    const m = base.match(SHARD_RX);
    if (!m) return total;
    const count = parseInt(m[2], 10);
    for (let i = 1; i <= count; i++) {
        const sib = path.join(path.dirname(modelPath), base.replace(SHARD_RX, `-${String(i).padStart(5, '0')}-of-${m[2]}.gguf`));
        if (sib === modelPath) continue;
        try { total += fs.statSync(sib).size; } catch { /* missing shard — the load will say so */ }
    }
    return total;
}

// Total bytes a URL serves (HEAD, following redirects), or 0 when the host won't
// say — used to price a multi-shard download BEFORE it starts, so progress can
// read as ONE download ("part 2/3 — 31.2 / 72.5 GB", overall percent) instead of
// a bar that silently restarts at 0% for every shard.
function headSize(url, redirectsLeft = 5, timeoutMs = 10000) {
    return new Promise((resolve) => {
        if (redirectsLeft < 0) return resolve(0);
        const req = https.request(url, { method: 'HEAD', timeout: timeoutMs }, (res) => {
            res.resume();
            if (res.statusCode >= 300 && res.statusCode < 400 && res.headers.location) {
                return resolve(headSize(new URL(res.headers.location, url).toString(), redirectsLeft - 1, timeoutMs));
            }
            resolve(res.statusCode === 200 ? (Number(res.headers['content-length']) || 0) : 0);
        });
        req.on('timeout', () => req.destroy());   // destroy fires 'error' → resolve(0)
        req.on('error', () => resolve(0));
        req.end();
    });
}

const gb = (bytes) => (bytes / 1e9).toFixed(1);

async function ensureModel(config, onProgress = () => {}) {
    const c = config.llamacpp;
    if (!c.model) return { ok: false, message: 'No model is chosen for llama.cpp: add one to its list, then press Use this.' };
    // A file already on this computer: used where it is, every part of a split one there.
    if (!isUrl(c.model)) {
        const first = normalizeModelUrl(c.model);
        if (!onDisk(first)) return { ok: false, message: `${first} is not there any more (or a part of it is missing): add it again, or pick another model.` };
        let mmproj = null;
        if (c.mmproj && !isUrl(c.mmproj)) mmproj = fs.existsSync(c.mmproj) ? c.mmproj : null;
        else if (c.mmproj) mmproj = (await downloadGguf(c.mmproj, (pct) => onProgress('mmproj', pct))).path;
        return { ok: true, modelPath: first, mmprojPath: mmproj, cached: true };
    }
    const parts = shardUrls(c.model);
    let model;
    if (parts) {
        // Preflight the shard sizes only when something actually needs fetching —
        // on a closed LAN the HEADs would otherwise stall every cached boot for
        // their full timeout.
        const anyMissing = parts.some((u) => {
            try { return !(fs.statSync(ggufPathFor(u)).size > 0); } catch { return true; }
        });
        const sizes = anyMissing ? await Promise.all(parts.map((u) => headSize(u))) : [];
        const totalAll = sizes.length && sizes.every((n) => n > 0) ? sizes.reduce((a, b) => a + b, 0) : 0;
        let doneBytes = 0;   // completed shards, so the count never jumps backwards
        let first = null;
        let allCached = true;
        for (let i = 0; i < parts.length; i++) {
            const partLabel = `model part ${i + 1}/${parts.length}`;
            const got = await downloadGguf(parts[i], (pct, seen = 0) => {
                if (totalAll) {
                    const overall = doneBytes + seen;
                    // Third arg = the same byte counts as structured data: the job's
                    // rate meter turns them into speed + time remaining, which is
                    // what a 30 GB fetch actually needs to look alive.
                    onProgress(`${partLabel} — ${gb(overall)} / ${gb(totalAll)} GB`,
                        Math.min(99, Math.floor((overall / totalAll) * 100)),
                        { bytes: overall, total: totalAll });
                } else {
                    onProgress(seen ? `${partLabel} — ${gb(seen)} GB` : partLabel, pct,
                        seen ? { bytes: seen, total: null } : null);
                }
            });
            try { doneBytes += fs.statSync(got.path).size; } catch { doneBytes += sizes[i] || 0; }
            if (i === 0) first = got;
            if (!got.cached) allCached = false;
        }
        model = { path: first.path, cached: allCached };
    } else {
        model = await downloadGguf(c.model, (pct, seen = 0, total = 0) =>
            onProgress(total ? `model — ${gb(seen)} / ${gb(total)} GB` : 'model', pct,
                seen ? { bytes: seen, total: total || null } : null));
    }
    let mmproj = null;
    if (c.mmproj) mmproj = isUrl(c.mmproj) ? (await downloadGguf(c.mmproj, (pct) => onProgress('mmproj', pct))).path : (fs.existsSync(c.mmproj) ? c.mmproj : null);
    return { ok: true, modelPath: model.path, mmprojPath: mmproj, cached: model.cached };
}

function spawnLlamacpp(config, modelPath, mmprojPath, binDirOverride) {
    const bin = binDirOverride
        ? path.join(binDirOverride, IS_WIN ? 'llama-server.exe' : 'llama-server')
        : serverBin();
    const child = spawn(bin, argsFor(config, modelPath, mmprojPath), {
        stdio: ['ignore', 'pipe', 'pipe'],
        windowsHide: true,
        env: { ...process.env },
    });
    child.unref?.();
    return child;
}

function get(url, timeoutMs = 4000, headers = {}) {
    return new Promise((resolve) => {
        const req = (String(url).startsWith('https:') ? https : http).get(url, { timeout: timeoutMs, headers }, (res) => {
            let b = '';
            res.on('data', (c) => { b += c; });
            res.on('end', () => resolve({ status: res.statusCode, body: b }));
            // A body that stalls is cut by the timeout and never ends: settle anyway, or
            // the health tick awaiting this would wait forever (no-op after 'end').
            res.on('close', () => resolve(null));
            res.on('error', () => resolve(null));
        });
        req.on('timeout', () => req.destroy());
        req.on('error', () => resolve(null));
    });
}

async function llamacppAlive(port, timeoutMs = 4000) {
    const r = await get(`http://127.0.0.1:${port}/health`, timeoutMs);
    return !!(r && r.status === 200 && /"ok"/.test(r.body));
}

// Loading a 9 GB model onto a GPU takes a while; poll rather than guess.
// `isDead` (optional) short-circuits the wait: a llama-server that EXITED in its
// first second (mtp on a stripped quant, bad argv) used to still burn the full
// 5-minute timeout before the caller could roll back — in the Farm app that read
// as a hang.
async function waitForLlamacpp(port, timeoutMs = 300000, isDead = () => false) {
    const deadline = Date.now() + timeoutMs;
    while (Date.now() < deadline) {
        if (isDead()) return false;
        if (await llamacppAlive(port, 3000)) return true;
        await new Promise((r) => setTimeout(r, 2000));
    }
    return false;
}

// Scrape llama-server's /metrics (enabled via --metrics in argsFor) by port, or any
// /metrics URL (an external vLLM's, with its bearer). Returns the parsed
// { name: value } map, or null when the server is down/not serving them.
async function fetchMetrics(target, timeoutMs = 3000, headers = {}) {
    const url = typeof target === 'number' ? `http://127.0.0.1:${target}/metrics` : target;
    const r = await get(url, timeoutMs, headers);
    if (!r || r.status !== 200) return null;
    return require('./perf').parsePrometheus(r.body);
}

// The OpenAI base URL LiteLLM should point at.
function baseUrl(config) {
    const host = config.llamacpp.host === '0.0.0.0' ? '127.0.0.1' : config.llamacpp.host;
    return `http://${host}:${config.llamacpp.port}/v1`;
}

// Turn llama-server's dying breath into an actionable message. The generic
// "did not become healthy" used to GUESS — it blamed MTP for everything. Live
// case (2026-08-28): a too-new model ('qwen4exp' on a pin that predates it)
// reported to the operator as an MTP problem, on a config where MTP was off.
// Quote the real error; keep the known causes as targeted explanations.
function explainEngineFailure(lines) {
    // llama.cpp tags error lines with a bare `E` level marker ("0.00.291.396 E
    // llama_model_load: …") — some of them ("out of memory") carry no keyword.
    const errs = (lines || []).filter((l) => /(^|\s)E\s/.test(l) || /error|failed|doesn't contain|unknown/i.test(l));
    // A model newer than the build fails on its architecture, or before that on its tokenizer (Qwen4's GGUF on b12774:
    // "unknown pre-tokenizer type: 'qwen4'", night n° 38, whose last lines are only "failed to load model '<path>'").
    const arch = errs.map((l) => String(l).match(/unknown (model architecture|pre-tokenizer type): '([^']+)'/)).find(Boolean);
    if (arch) {
        return `This model's ${arch[1] === 'model architecture' ? 'architecture' : 'tokenizer'} ('${arch[2]}') is newer than the farm's llama.cpp build (${PINNED_BUILD}) — `
            + 'it needs a farm update with a newer pin. Until then, pick a different model.';
    }
    if (errs.some((l) => /doesn't contain MTP layers/i.test(l))) {
        return 'This quant has no MTP head (Unsloth strips it below UD-Q2_K_XL) — turn MTP off or use an MTP-capable quant.';
    }
    const tail = errs.slice(-2).map((l) => String(l).trim()).join(' · ');
    return tail
        ? `llama.cpp did not become healthy — its last error: ${tail}`
        : 'llama.cpp did not become healthy and printed no error line — see the farm log.';
}

module.exports = {
    extract,   // exported for the extraction smoke test — the zipPath regression shipped because nothing exercised this
    PINNED_BUILD, ROOT, BIN_DIR, assetsFor,
    ensureLlamacpp, ensureModel, spawnLlamacpp, waitForLlamacpp, llamacppAlive, fetchMetrics, supported,
    argsFor, baseUrl, installed, installedBuild, serverBin,
    shardUrls, normalizeModelUrl, weightsBytesFor, onDisk, isUrl, fileFor, nameClash,
    explainEngineFailure,
};
