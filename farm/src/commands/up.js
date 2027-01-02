// `lol up` (alias `lol serve`) — bring the farm online from lol.config.json.
//
// Steps: ensure each Ollama host is reachable → pull configured models →
// generate the LiteLLM config.yaml → start + health-wait the proxy → (M3) start
// the discovery beacon → supervise in the foreground until Ctrl-C.
//
// Runs in the foreground and writes .lol-runtime.json so `lol status` / `lol down`
// work from another shell.

const os = require('os');
const crypto = require('crypto');
const { spawn } = require('child_process');
const log = require('../log');
const ollama = require('../ollama');
const llamacpp = require('../llamacpp');
const vllmMod = require('../vllm');
const basaltMod = require('../basalt');
const basaltSetupMod = require('../basaltSetup');
const strataMod = require('../strata');
const { resolvePython } = require('../python');
const proxyApi = require('../proxy');
const { loadConfig, ConfigSchema, VLLM_LIBRARY } = require('../config');
const {
    writeLitellmConfig, buildLitellmConfig, servedEntries, ollamaServes, defaultModelEntry,
    carryNameAcross, applyNamePlan, engineFallback, engineOf, noThinkSampling, formsInWords, noteCapabilities, modelSupportsVision,
} = require('../litellm');
const { buildSnapshot, backendInfo, ggufName, externalLabel, gateNames } = require('../snapshot');
const { patchSection, patchConfigFile, readRawConfig, takeOverFile, undoTakeOverFile } = require('../configFile');
const { detectHardware, gpuLiveStats, gpuFreeGb, untilSteady } = require('../systemInfo');
const perfMod = require('../perf');
const ggufMod = require('../gguf');
const fsMod = require('fs');
const pathMod = require('path');
const { DiscoveryBeacon } = require('../beacon');
const { PeerListener } = require('../peerListener');
const { selectModels } = require('../modelPicker');
const { makeServices, pluginsSummary } = require('../plugins/registry');
const embedMod = require('../embed');
const sttMod = require('../stt');
const svgMod = require('../svg');
const storageMod = require('../storage');
const presetsMod = require('../presets');
const startsMod = require('../starts');
const { sendKey: sendBusKey } = require('../bus');
const comfyqMod = require('../comfyq');
const { summaryOf: comfyqSummary } = comfyqMod;
const { farmId, pluginKey } = require('../identity');
const { startSelfServer } = require('../selfServer');
const { holdPort, answers: portAnswers, bannerHosts } = require('../net');
const { createSeats, createGateStats, createReplyMeter, startSeatGate } = require('../seats');
const {
    RUNTIME_FILE, readRuntime, writeRuntime, clearRuntime, isAlive, killTree, spawnLitellm, ownRuntime, endRecorded, isOllamaProcess,
} = require('../proc');

const LOCAL_RX = /^(127\.0\.0\.1|localhost|::1|0\.0\.0\.0)$/i;
// Admin-input validation for the model-library routes.
const URL_RX = /^https?:\/\/\S+$/i;
const GGUF_URL_RX = /\.gguf(\?|$)/i;
const GGUF_EXT_RX = /\.gguf$/i;
const NAME_BAD_RX = /[^\w .\-+:]/;   // the advertised model name goes into a URL path and a picker

// A setting the farm could not write down: said in plain words (D10: no file or key name reaches the operator), with
// the reason in the farm's log. null when it was saved.
function notSaved(r) {
    if (!r || r.ok) return null;
    log.warn(`A setting could not be saved: ${r.error}`);
    return ' (not saved on this computer, so it goes back at the next farm restart)';
}

function isLocalHost(baseUrl) {
    try { return LOCAL_RX.test(new URL(baseUrl).hostname); } catch { return false; }
}
// The port of a server on this computer, or null for one elsewhere.
function loopbackPort(baseUrl) {
    if (!isLocalHost(baseUrl)) return null;
    const u = new URL(baseUrl);
    return Number(u.port) || (u.protocol === 'https:' ? 443 : 80);
}

// The vision model the OCR service drives: an explicit config.ocr.model wins; else
// the served DEFAULT model if it's vision-capable; else any served vision model;
// else the default (so it at least runs — a text-only model just OCRs poorly). This
// is the real Ollama tag (`underlying`), since Ollama-OCR hits raw Ollama, not the
// alias-fronted proxy.
// While the farm's vLLM serves, Ollama only reads documents, beside it and in the memory
// kept for it (vllm.ocrReserveGib, 9 GB): gemma4:12b (vision, ~8 GB; config.js `preinstall` downloads it) when it
// is installed on a local host (`installed`, the local /api/tags names), rather than a standby default
// that may not fit (production's was qwen3.8, 17.7 GB on disk; docs/archive/plans/VLLM_MANAGED_PLAN.md
// §1.4). Beside vLLM, where that reserve exists; and beside llama.cpp while the Ollama default is still the one the
// farm ships (2026-11-10: gemma4:26b, 19 GB, chosen by nobody to fit beside llama-server, where gemma4:12b was 8). A
// llama.cpp farm whose operator chose its own standby default keeps it, and an external server's farm keeps its choice.
// Beside Strata too (STRATA_ENGINE_PLAN): it holds 33 to 42 GB of the computer's memory, so not a second big model there.
const OCR_BESIDE = 'gemma4:12b';
const SHIPPED_OLLAMA = ConfigSchema.parse({}).models[0].id;
function resolveOcrModel(config, installed = []) {
    if (config.ocr.model) return config.ocr.model;
    const engine = engineOf(config);
    const def = defaultModelEntry(config);
    const shippedBesideLlama = engine === 'llamacpp' && def && String(def.id).replace(/:latest$/, '') === SHIPPED_OLLAMA;
    if ((engine === 'vllm' || shippedBesideLlama || (engine === 'external' && config.external.strata)) && installed.some((n) => n === OCR_BESIDE)) return OCR_BESIDE;
    const entries = servedEntries(config);
    const pick = entries.find((e) => e.isDefault && e.vision)
        || entries.find((e) => e.vision)
        || entries.find((e) => e.isDefault)
        || entries[0];
    return pick ? pick.underlying : (config.models[0] && config.models[0].id);
}

// A fallback (engineFallback) may give the Ollama default the failed engine's name
// for this run, in memory only — say so, since the file will not show it.
function logFallbackNames(plan) {
    if (!plan) return;
    if (plan.llamacppAlias) log.info(`llama.cpp serves as "${plan.llamacppAlias}" for this run — the name chats are bound to (not saved).`);
    if (plan.modelAlias) log.info(`The Ollama default serves as "${plan.modelAlias}" for this run — the name chats are bound to (not saved).`);
}

// Spawn a local `ollama serve` with the configured concurrency env. Returns the
// child pid, or null if it couldn't be started. Only used when a LOCAL host is
// down — we never touch a remote box or an already-running local Ollama.
function spawnLocalOllama(config, baseUrl) {
    const env = {
        OLLAMA_NUM_PARALLEL: String(config.ollama.numParallel),
        OLLAMA_MAX_LOADED_MODELS: String(config.ollama.maxLoadedModels),
        OLLAMA_FLASH_ATTENTION: config.ollama.flashAttention ? '1' : '0',
        // Quantized KV (q8_0 default): every model holds ~twice the context in the
        // same VRAM, and the auto-context probe then MEASURES that bigger window.
        // Needs flash attention — never set it without.
        ...(config.ollama.flashAttention && config.ollama.kvCacheType && config.ollama.kvCacheType !== 'f16'
            ? { OLLAMA_KV_CACHE_TYPE: config.ollama.kvCacheType } : {}),
        // Keep-warm policy depends on WHICH engine serves. Ollama engine: the
        // configured keepAlive ('-1' = forever — right for a dedicated box). But when
        // llama.cpp or an external server is the engine, the only Ollama user is the
        // OCR plugin, and a vision model pinned forever ('-1') next to the engine that
        // serves chat is how a 12 GB card ends up paging every token. 5 minutes: hot
        // across a document batch, gone before it starves chat.
        OLLAMA_KEEP_ALIVE: ollamaServes(config) ? config.ollama.keepAlive : '5m',
        // Context window big enough for whole-document chat — see config.contextLength.
        // 'auto' resolves AFTER Ollama is up (resolveOllamaContext probes the real
        // load), so the env seed is the proven floor; the resolved value rides
        // num_ctx on every routed request, which is what governs served context.
        OLLAMA_CONTEXT_LENGTH: String(typeof config.ollama.contextLength === 'number' ? config.ollama.contextLength : 16384),
        // Local only (CLAUDE.md): Ollama's cloud features, remote models and web search through ollama.com, are on by
        // default (0.33 and 0.40 alike, envconfig OLLAMA_NO_CLOUD). Off for every Ollama the farm starts.
        OLLAMA_NO_CLOUD: '1',
        // Where its models are: the farm's model folder (storage.js), else Ollama's own place.
        ...storageMod.ollamaEnv(config.storage),
    };
    // The farm's model folder is missing (a drive unplugged): an Ollama started on it would create it and pull its models
    // into whatever disk answers to that name now. Not started; said.
    const missing = env.OLLAMA_MODELS ? storageMod.missingFor(env.OLLAMA_MODELS) : null;
    if (missing) { log.err(`Ollama is not started: ${missing}`); return null; }
    try {
        const u = new URL(baseUrl);
        env.OLLAMA_HOST = `${u.hostname}:${u.port || 11434}`;
        const child = spawn('ollama', ['serve'], {
            shell: process.platform === 'win32',
            windowsHide: true,
            detached: process.platform !== 'win32',
            env: { ...process.env, ...env },
            stdio: ['ignore', 'pipe', 'pipe'],
        });
        child.stdout.on('data', log.childPrefix('ollama'));
        child.stderr.on('data', log.childPrefix('ollama'));
        child.on('error', () => {});
        return child.pid || null;
    } catch {
        return null;
    }
}

const sleepMs = (ms) => new Promise((r) => setTimeout(r, ms));
// Bytes as the panel says them: GB with one decimal, two below 1 GB.
const GB = (b) => { const g = (b || 0) / 1e9; return g >= 1 ? Math.round(g * 10) / 10 : Math.round(g * 100) / 100; };

// The bearer an external server may want (most local servers are keyless).
const externalHeaders = (ex) => (ex.apiKey ? { authorization: `Bearer ${ex.apiKey}` } : {});

// Is the operator-run OpenAI-compatible backend answering? (vllm.answers: GET {baseUrl}/models,
// 401/403 count as there.) Short timeout: this runs on the health tick.
function externalAlive(ex, timeoutMs = 4000) {
    // Basalt run by the farm (BASALT_ENGINE_PLAN): up only once its model is loaded (its /models answers during the load).
    if (ex.basalt) return basaltMod.basaltHealth(ex.basalt, timeoutMs).then((h) => h === 'ready');
    if (ex.strata) return strataMod.healthy(ex.strata, timeoutMs);
    return vllmMod.answers(ex.baseUrl, timeoutMs, externalHeaders(ex));
}

// Measured performance: the engine's /metrics, scraped on each health tick, read
// as TRUE tok/s while generating (delta tokens / delta of the engine's own
// generating-seconds — wall clock would average in idle time and read misleadingly
// low). `last` keeps the most recent ACTIVE window sticky, so the panel can answer
// "how fast was it just now" even between requests; `history` feeds a sparkline.
// llama.cpp is read while its child runs. An external server is read while it
// answers, and only when its /metrics is a vLLM's — anything else keeps perf null
// as before (no card, capacity.busy/queued null). The vLLM the farm runs is read while it
// is ready (`vllmReady`). `health` is liveHealth. Ollama has no /metrics: its perf comes from the seat gate
// (OLLAMA_LOAD_SIGNALS_PLAN, `ollama` = { seats: () => the seats, meter: the gate's reply meter }).
function makePerfSampler(config, health, llamacppUp, vllmReady = () => false, ollama = null) {
    let prev = null;
    const history = [];
    let last = { genTokSec: null, promptTokSec: null, cacheHitRatio: null, throughputTokSec: null, draftAcceptRatio: null, ts: null };
    async function sample() {
        const ex = config.external;
        const engine = engineOf(config);
        let cur;
        if (engine === 'llamacpp' && llamacppUp()) {
            const m = await llamacpp.fetchMetrics(config.llamacpp.port);
            if (!m) return health.perf; // one failed scrape must not blank the panel
            cur = perfMod.metricsSample(m, Date.now());
        } else if ((engine === 'external' && health.engineUp) || (engine === 'vllm' && vllmReady())) {
            const m = engine === 'vllm'
                ? await llamacpp.fetchMetrics(perfMod.metricsUrlFor(vllmMod.baseUrl(config)), 3000)
                : await llamacpp.fetchMetrics(perfMod.metricsUrlFor(ex.baseUrl), 3000,
                    // Basalt answers Prometheus text only when asked; its /metrics is JSON otherwise (BASALT_ENGINE_PLAN).
                    // Strata too, under vLLM's own names (its serve/prometheus.py).
                    ex.basalt || ex.strata ? { ...externalHeaders(ex), accept: 'text/plain' } : externalHeaders(ex));
            if (!m) return health.perf;
            cur = engine === 'external' && ex.basalt ? perfMod.basaltSample(m, Date.now()) : perfMod.vllmSample(m, Date.now());
            if (!cur) { prev = null; return null; }   // it answers, but it is not a vLLM (or not Basalt)
        } else if (engine === 'ollama' && ollama && ollama.meter) {
            prev = null;
            const s = ollama.seats();
            return perfMod.ollamaSample({
                inFlight: s ? s.view().map((x) => x.inFlight) : [],
                slots: backendInfo(config, health).slots,
                lastGenTokSec: ollama.meter.lastGenTokSec(),
                lastActiveTs: ollama.meter.lastActiveTs(),
            });
        } else { prev = null; return null; }
        const rates = perfMod.sampleRates(prev, cur);
        prev = cur;
        if (rates && !rates.reset && rates.genTokSec != null) {
            last = {
                genTokSec: rates.genTokSec,
                promptTokSec: rates.promptTokSec,
                // Sticky like the speeds: the ratio of the LAST active window is
                // what answers "did that turn hit the cache" between requests.
                cacheHitRatio: rates.cacheHitRatio ?? last.cacheHitRatio,
                throughputTokSec: rates.throughputTokSec ?? null,
                draftAcceptRatio: rates.draftAcceptRatio ?? last.draftAcceptRatio,
                ts: cur.ts,
            };
        }
        history.push({ t: cur.ts, gen: (rates && !rates.reset && rates.genTokSec) || 0 });
        if (history.length > 40) history.shift();
        const out = {
            engine: cur.vllm ? 'vllm' : cur.basalt ? 'basalt' : 'llama.cpp',
            genTokSec: (rates && !rates.reset) ? rates.genTokSec : null,   // this window
            lastGenTokSec: last.genTokSec,                                 // sticky
            lastPromptTokSec: last.promptTokSec,
            lastCacheHitRatio: last.cacheHitRatio,                         // 0..1, null = no data yet
            lastActiveTs: last.ts,
            busySlots: cur.busy,
            totalSlots: backendInfo(config, health).slots,
            queued: cur.queued,
            kvUsed: cur.kvUsed,   // null on llama.cpp b10670+ (upstream dropped the metric)
        };
        // vLLM's (and Basalt's) own numbers; llama.cpp's perf (and so its card) keeps exactly its old shape.
        if (cur.vllm || cur.basalt) {
            Object.assign(out, {
                lastThroughputTokSec: last.throughputTokSec,   // everyone together
                lastDraftAcceptRatio: last.draftAcceptRatio,   // null without a drafter
                kvPoolTokens: cur.poolTokens,                  // null when vLLM does not say
            });
        }
        return out;
    }
    return { sample, history };
}

// Download-rate meter for long fetches. A percentage alone cannot answer the
// question an operator actually has after two minutes of staring at a bar —
// "is this moving, and how long more?" — so every byte-producing job feeds one
// of these and the panel renders speed + ETA from it.
// Smoothed over a short window (EWMA over ~5 s of samples) because raw
// instantaneous rates from a chunked HTTP stream swing wildly and a number that
// flickers between 3 and 400 MB/s reads as broken, not informative.
function makeRateMeter(smoothing = 0.25, stallMs = 5000) {
    let lastAt = 0;
    let lastBytes = 0;
    let bps = null;
    let movedAt = 0;
    return {
        sample(bytes) {
            const now = Date.now();
            if (!lastAt) { lastAt = now; lastBytes = bytes; movedAt = now; return { bytesPerSec: null }; }
            const dt = (now - lastAt) / 1000;
            if (dt < 1) return { bytesPerSec: bps };   // sample at most once a second
            const db = bytes - lastBytes;
            lastAt = now; lastBytes = bytes;
            // A restart (new host, layer re-count) can make bytes go backwards;
            // don't emit a negative rate, just wait for the next sample.
            if (db < 0) return { bytesPerSec: bps };
            // Bytes that stand still are not a speed falling to zero: Hugging Face's Xet writes a file late, in one go,
            // and smoothing those zeros in made the countdown read "about 15341071h left" (J22, 2026-11-30). After
            // stallMs without a byte there is no rate until bytes move again; the panel shows "running for" meanwhile.
            if (db > 0) movedAt = now;
            else if (now - movedAt >= stallMs) { bps = null; return { bytesPerSec: null }; }
            const inst = db / dt;
            bps = (bps == null) ? inst : (bps * (1 - smoothing) + inst * smoothing);
            return { bytesPerSec: bps };
        },
    };
}

// The farm's two slots for long work (docs/archive/plans/VLLM_MANAGED_PLAN.md §3.5).
// - The JOB slot: what changes what the farm serves (a switch, a restart, an Apply, an Ollama pull). Strictly
//   one at a time, and its body runs in `serialize`, the one chain every quick admin change takes too: two
//   proxy restarts interleaving tear the farm down. It rides the snapshot as `busy`, so clients say "switching…".
// - The DOWNLOAD slot: installing vLLM and downloading its models (minutes to most of an hour). One at a time
//   too, but OUTSIDE serialize and outside busy(): a crash of vLLM during a 23 GB download is handled at once,
//   and an engine switch is never refused because of one. Never in the snapshot's `busy`.
// Either can carry a `cancel` (the panel's Stop): the job is marked cancelled and the cancel runs in the
// background; the body reads ctl.cancelled() and returns.
function makeJobs({ kick = () => {}, logger = log } = {}) {
    let mutating = Promise.resolve();
    const serialize = (fn) => { const p = mutating.then(fn, fn); mutating = p.catch(() => {}); return p; };
    let job = null; let dl = null; let seq = 0;
    const view = (j) => j && {
        id: j.id, kind: j.kind, label: j.label, message: j.message,
        percent: j.percent, done: j.done, ok: j.ok, error: j.error,
        startedAt: j.startedAt, finishedAt: j.finishedAt || null,
        // Structured progress, so the panel renders numbers instead of parsing a
        // sentence: bytes done / total, live speed, seconds remaining. null on
        // jobs that move no bytes (a proxy bounce, an engine switch).
        bytes: j.bytes ?? null, total: j.total ?? null,
        bytesPerSec: j.bytesPerSec ?? null, etaSec: j.etaSec ?? null,
        cancellable: !!(j.cancel && !j.done && !j.cancelled), cancelled: !!j.cancelled,
        about: j.about || null,   // a download's library entry (the panel's row says downloading)
        note: j.note || null,     // a line the panel shows under a running job's bar (FARM_START_PLAN step 2)
        plugin: j.plugin || null, // the plugin a 'plugin' job turns on: the panel's button for it reads Installing… (PLUGIN_PROGRESS)
    };
    // A body that returned is not busy, even in the few microtasks before `done` is set: a restart queued from
    // inside serialize (onVllmDown) must not be refused by the job it follows.
    const busy = () => !!(job && !job.done && !job.settled);
    const busyErr = () => ({ ok: false, error: `The farm is busy: ${job.label}. Wait for it to finish.`, job: view(job) });
    function open(kind, label, cancel) {
        const j = {
            id: `${Date.now().toString(36)}-${++seq}`, kind, label,
            message: 'starting …', percent: null, done: false, ok: null, error: null,
            startedAt: Date.now(), finishedAt: null,
            bytes: null, total: null, bytesPerSec: null, etaSec: null, cancel, cancelled: false, settled: false,
        };
        // `detail` (optional) carries { bytes, total } for jobs that download.
        // Kept a separate argument so the dozens of existing progress('x', pct)
        // calls stay valid — a job that moves no bytes simply never passes it.
        // Speed and ETA are derived HERE, from one meter per job, so every
        // download path (Ollama pull, llama.cpp weights, shards, vLLM's models)
        // reports them identically and none of them has to know about rates.
        const meter = makeRateMeter();
        j.progress = (message, percent, detail = null) => {
            if (j.done) return;
            j.message = String(message == null ? '' : message).slice(0, 200);
            j.percent = (typeof percent === 'number' && Number.isFinite(percent))
                ? Math.max(0, Math.min(100, Math.round(percent))) : null;
            if (detail && detail.bytes != null) {
                j.bytes = detail.bytes;
                j.total = detail.total ?? null;
                const moreToCome = j.total == null || j.total > j.bytes;
                // Once the bytes are all in, a speed and a countdown are noise at
                // best and a lie at worst — the remaining phases (verifying,
                // saving, restarting the proxy) move no bytes, and a decaying
                // "15 MB/s · a few seconds left" made a finished download look
                // stuck. Keep the totals, drop the motion numbers.
                j.bytesPerSec = moreToCome ? meter.sample(detail.bytes).bytesPerSec : null;
                j.etaSec = (j.bytesPerSec && moreToCome)
                    ? Math.round((j.total - j.bytes) / j.bytesPerSec) : null;
            } else {
                // A phase that reports no bytes at all (a proxy bounce, a model
                // load): whatever rate we last measured belongs to the previous
                // phase, so stop showing it rather than let it go stale.
                j.bytesPerSec = null;
                j.etaSec = null;
            }
        };
        return j;
    }
    function settle(j, label, p) {
        return p.then((res) => {
            j.ok = !(res && res.ok === false);
            j.error = (res && res.error) || null;
            j.message = (res && res.message) || (j.ok ? 'Done.' : (j.error || 'Failed.'));
            if (j.ok) logger.ok(`${label}: ${j.message}`); else logger.err(`${label}: ${j.error || j.message}`);
        }).catch((e) => {
            j.ok = false;
            j.error = String((e && e.message) || e);
            j.message = 'Failed.';
            logger.err(`${label}: ${j.error}`);
        }).finally(() => {
            j.done = true;
            j.finishedAt = Date.now();
            kick();
        });
    }
    const ctl = (j) => ({ cancelled: () => j.cancelled, job: j });
    function runJob(kind, label, fn, { cancel = null, note = null, plugin = null } = {}) {
        if (busy()) return busyErr();
        const j = open(kind, label, cancel);
        j.note = note;
        j.plugin = plugin;
        job = j;
        // Tell the fleet NOW, not at the next 10 s health tick: clients switch to
        // "the server is switching models…" before the proxy bounce can surface as
        // a raw connection error in someone's chat.
        kick();
        logger.step(`${label} …`);
        // The job body runs INSIDE the same serialize chain as the quick ops
        // (start/stop/plugin/default): two admin tabs used to be able to run
        // startModel's restartProxy concurrently with a backend switch's — the
        // interleaved kill/spawn could tear the whole farm down.
        settle(j, label, Promise.resolve().then(() => serialize(async () => {
            try { return await fn(j.progress, ctl(j)); } finally { j.settled = true; }
        })));
        return { ok: true, started: true, job: view(j) };
    }
    // `onSettled` runs once the download is over (done): what records it (the runtime file) records its end too.
    // `canCancel()` → a sentence while Stop cannot be honoured (the move's switch), else null.
    function runDownload(kind, label, fn, { cancel = null, about = null, onSettled = null, canCancel = null } = {}) {
        if (dl && !dl.done) return { ok: false, error: `A download is already running: ${dl.label}.`, download: view(dl) };
        const j = open(kind, label, cancel);
        j.about = about;
        j.canCancel = canCancel;
        dl = j;
        logger.step(`${label} …`);
        settle(j, label, Promise.resolve().then(() => fn(j.progress, ctl(j)))).then(() => onSettled && onSettled()).catch(() => {});
        return { ok: true, started: true, download: view(j) };
    }
    // The panel's Stop, for the job slot ('job') or the download slot ('download').
    function cancel(slot) {
        const j = slot === 'download' ? dl : job;
        if (!j || j.done) return { ok: false, error: 'Nothing is running there.' };
        if (!j.cancel) return { ok: false, error: `${j.label} cannot be stopped halfway.` };
        if (j.cancelled) return { ok: true, already: true };
        const no = j.canCancel ? j.canCancel() : null;
        if (no) return { ok: false, error: no };
        j.cancelled = true;
        j.message = 'stopping …';
        Promise.resolve().then(j.cancel).catch((e) => logger.warn(`Stopping ${j.label}: ${(e && e.message) || e}`));
        kick();
        return { ok: true };
    }
    return {
        serialize, runJob, runDownload, cancel, busy, busyErr,
        jobView: () => view(job), downloadView: () => view(dl),
        downloading: () => (dl && !dl.done ? dl : null),
    };
}

// PLUGIN_PROGRESS_PLAN (the owner, 2026-11-27): turning a plugin on or off from the panel. One that is not installed
// yet (its venv, its weights) turns on as a 'plugin' job: the request answers at once, the bar the vLLM downloads use
// shows each step and the bytes, and the job ends with the plugin's own sentence, or with the step that failed. An
// installed one, and turning one off, stay a quick serialized op. `set(on, progress)` is up.js's setPlugin. No Stop: a
// pip stopped halfway leaves a venv the next install must clean (a later plan).
function pluginToggle(jobs, svc, on, config, set) {
    if (jobs.busy()) return jobs.busyErr();
    if (!(on && svc && !svc.pid && !svc.installed(config))) return jobs.serialize(() => set(!!on, null));
    return jobs.runJob('plugin', `Turning on ${svc.label}`, async (progress) => {
        let last = '';
        const told = (message, percent, detail) => { last = message; progress(message, percent, detail); };
        const r = await set(true, told);
        if (r && r.ok) return { ok: true, message: r.message || `${svc.label} is on.` };
        if (r && r.reason) return { ok: false, error: r.error };   // the plugin's own sentence (startFailure)
        const step = String(last).replace(/\s*…\s*$/, '');
        // A whole sentence is the plugin's own reason (the SVG tracer's "it needs vLLM, …"), said as one, not as a step
        // (review 2026-12-03: the panel read "…section first.: SVG tracer did not come up — see the farm log.").
        if (/[.!?]$/.test(step)) return { ok: false, error: `${svc.label} did not come up: ${step}` };
        return { ok: false, error: `${step ? `${step}: ` : ''}${svc.label} did not come up — see the farm log.` };
    }, { plugin: svc.id });
}

// A plugin that did not come up: whether its switch stays on, and what the panel says. Its own sentence when its start
// gave one (`svc.lastStart`, registry.js), else the farm log. The one start that keeps the switch on is the SVG tracer's
// "too little room": a farm restart makes the room, but sizes the chat memory with the tracer's share only while its
// switch is on (2026-12-03, the owner's A36 run: the switch went off, so no restart could help).
function startFailure(svc) {
    const ls = svc.lastStart || null;
    const why = ls && typeof ls.message === 'string' && /[.!?]$/.test(ls.message.trim()) ? ls.message.trim() : '';
    const keep = !!(ls && ls.keepOn);
    if (!why) return { keep, reason: null, error: `${svc.label} did not come up — see the farm log.` };
    return { keep, reason: why, error: keep ? `${why} Its switch stays on for that restart.` : why };
}

// Ollama /api/pull status -> something worth showing a person. Its raw statuses
// are 'pulling manifest', 'pulling <12-hex-digest>', 'verifying sha256 digest',
// 'writing manifest', 'success' — the digest one is both the most common and the
// least meaningful, so it never reaches the UI.
function pullPhase(status) {
    const s = String(status || '').toLowerCase();
    if (!s) return 'downloading';
    if (/^pulling manifest/.test(s)) return 'reading the model index';
    if (/^pulling/.test(s)) return 'downloading';
    if (/verifying/.test(s)) return 'checking the download is intact';
    if (/writing manifest/.test(s)) return 'saving';
    if (/^success/.test(s)) return 'finishing up';
    if (/using existing|already exists/.test(s)) return 'already on disk';
    return s.slice(0, 60);
}

// The workshop setting (owner 2026-10-04, multi-user plan 1.2): how long an idle seat
// stays held, proxy.seatIdleSec — short for a class, back to 15 min after. Seconds here
// and in the file; the panel speaks minutes. The gate reads it through a thunk
// (seats.js), so applying it restarts nothing. null = absent or unchanged,
// { error } = refused, else { sec, label, apply() → a not-saved warning or null }.
function seatIdleChange(config, configPath, value) {
    if (value == null) return null;
    const sec = Number(value);
    if (!Number.isInteger(sec) || sec < 60 || sec > 3600) return { error: 'An idle seat must free after 1 to 60 minutes (60–3600 s).' };
    if (sec === (config.proxy.seatIdleSec || 900)) return null;
    return {
        sec,
        label: `idle seats free after ${+(sec / 60).toFixed(1)} min`,
        apply() {
            config.proxy.seatIdleSec = sec;
            const r = patchSection(configPath, 'proxy', { seatIdleSec: sec });
            return notSaved(r);
        },
    };
}

// llama.cpp's 'auto' context: the largest that fits (computeFit's maxContext), never under 4096.
// maxContext 0 means not even 4096 fits the free VRAM, so the floor, not 16384; only no verdict
// at all (no model file, no VRAM reading) falls back to 16384.
function autoLlamacppContext(fit) {
    return Math.max(4096, fit && fit.maxContext != null ? fit.maxContext : 16384);
}

async function ensureOllama(config) {
    const hosts = config.ollama.hosts.map(ollama.normalizeHost);
    const reachable = [];
    const spawnedPids = [];
    const spawnedHosts = new Set();   // exactly which local hosts THIS run started

    for (const host of hosts) {
        let v = await ollama.version(host);
        if (!v && isLocalHost(host)) {
            log.step(`Ollama not up on ${host} — starting it locally …`);
            const pid = spawnLocalOllama(config, host);
            if (pid) {
                spawnedPids.push(pid);
                spawnedHosts.add(host);
                // Wait up to ~15s for it to answer.
                for (let i = 0; i < 20 && !v; i++) {
                    await new Promise((r) => setTimeout(r, 750));
                    v = await ollama.version(host);
                }
            }
        }
        if (v) { reachable.push(host); log.ok(`Ollama ${log.paint.bold(v)} @ ${host}`); }
        else { log.warn(`Ollama unreachable @ ${host} — clients won't be routed there.`); }
    }

    if (!reachable.length) {
        // The farm's model folder missing is the reason, when it is: said as such (the farm starts no Ollama on it).
        log.err(storageMod.missingText() ? `${storageMod.missingText()} The farm cannot start without Ollama.` : 'No reachable Ollama host. Start Ollama (https://ollama.com) and check ollama.hosts.');
        return null;
    }

    // Concurrency env only takes effect when Ollama STARTS. If a host was already
    // up, we can't change it — surface the recommended values instead of lying.
    // Per-host: spawning ONE local Ollama must not mute the advice for the OTHER
    // hosts that were already running with whatever env they were started with.
    const alreadyUp = reachable.filter((h) => !spawnedHosts.has(h));
    if (alreadyUp.length) {
        // WARN, not info: until 2026-09-07 this was a note nobody acted on, while
        // the farm went on advertising the configured numbers as if they applied.
        // On the dev box that meant "2 slots, q8_0 KV" advertised against a daemon
        // running n_slots=1 and f16 — and the seat gate then sized itself on the 2.
        // The snapshot now reports slotsVerified:false for exactly this case.
        log.warn(
            `Ollama was ALREADY RUNNING on ${alreadyUp.join(', ')} — this farm did not start it, so its ` +
            `concurrency/KV settings below are NOT applied (capacity + seats are unverified). ` +
            `Set these on the Ollama service and restart it to make them real:`
        );
        log.plain(
            `     OLLAMA_NUM_PARALLEL=${config.ollama.numParallel} ` +
            `OLLAMA_MAX_LOADED_MODELS=${config.ollama.maxLoadedModels} ` +
            `OLLAMA_FLASH_ATTENTION=${config.ollama.flashAttention ? 1 : 0} ` +
            (config.ollama.flashAttention && config.ollama.kvCacheType && config.ollama.kvCacheType !== 'f16'
                ? `OLLAMA_KV_CACHE_TYPE=${config.ollama.kvCacheType} ` : '') +
            `OLLAMA_KEEP_ALIVE=${config.ollama.keepAlive} ` +
            `OLLAMA_CONTEXT_LENGTH=${typeof config.ollama.contextLength === 'number' ? config.ollama.contextLength : 16384}`
        );
    }
    // numParallel: what the daemon runs until the farm restarts (its env applies only
    // at start) — a live slot change writes the config, not this.
    return { reachable, spawnedPids, spawnedHosts: [...spawnedHosts], unmanagedHosts: alreadyUp, numParallel: config.ollama.numParallel };
}

async function pullMissing(config, reachable) {
    for (const host of reachable) {
        const present = await ollama.listModels(host);
        // Served models AND preinstalled ones: `preinstall` must be on disk so the
        // admin can start it from the panel without a download, but it is NOT served
        // (no LiteLLM deployment, absent from the snapshot) so no client can select it.
        for (const m of config.models.concat(config.preinstall || [])) {
            const label = (() => { try { return new URL(host).host; } catch { return host; } })();
            // What actually has to be downloaded: the upstream `source` when the
            // model is derived, otherwise the id itself.
            const upstream = m.source || m.id;
            if (!ollama.hasModel(present, upstream)) {
                log.step(`${label}: pulling ${log.paint.bold(upstream)} (first run can be slow) …`);
                try {
                    let last = ''; let lastAt = 0;
                    await ollama.pullModel(host, upstream, (o) => {
                        // pullModel emits the PARSED object now, so format it here — and
                        // throttle: with byte counts the text changes on every chunk.
                        const s = ollama.pullProgressText(o);
                        const now = Date.now();
                        if (s !== last && now - lastAt >= 400) {
                            last = s; lastAt = now;
                            process.stdout.write(`\r${log.paint.grey(`[${label}]`)} ${s}            `);
                        }
                    });
                    process.stdout.write('\n');
                    log.ok(`${label}: ${upstream} ready.`);
                } catch (e) {
                    process.stdout.write('\n');
                    log.warn(`${label}: could not pull ${upstream} — ${e.message}`);
                    continue;
                }
            }

            // Derived models are (re)created on EVERY `lol up`, even when they already
            // exist, so num_ctx tracks config.ollama.contextLength instead of going
            // stale after the operator changes it. Creating from an already-present
            // source is a manifest write — cheap, no re-download.
            if (m.source) {
                const params = ollama.deriveParams(config, m);
                const shown = Object.entries(params).map(([k, v]) => `${k}=${v}`).join(' ');

                // A separate draft/MTP module needs the CLI and a local file path, so it
                // is only attachable on a local host (see ollama.createModelWithDraft).
                let draftFile = null;
                if (m.draft && isLocalHost(host)) {
                    try {
                        const got = await ollama.downloadDraft(m.draft, (pct) => {
                            process.stdout.write(`\r${log.paint.grey(`[${label}]`)} draft module ${pct}%   `);
                        });
                        if (!got.cached) process.stdout.write('\n');
                        draftFile = got.path;
                        log.ok(`${label}: draft module ${got.cached ? 'cached' : 'downloaded'} ${log.paint.grey(got.path)}`);
                    } catch (e) {
                        process.stdout.write('\n');
                        log.warn(`${label}: draft module download failed — ${e.message}. Continuing without speculative decoding.`);
                    }
                } else if (m.draft) {
                    log.warn(`${label}: remote host — a draft module cannot be attached (Ollama's REST create drops it). Serving without speculative decoding.`);
                }

                try {
                    if (draftFile) {
                        await ollama.createModelWithDraft(m.id, m.source, draftFile, params);
                        log.ok(`${label}: ${log.paint.bold(m.id)} derived from ${m.source} ${log.paint.grey(`(+draft, ${shown})`)}`);
                    } else {
                        await ollama.createModel(host, m.id, m.source, params);
                        log.ok(`${label}: ${log.paint.bold(m.id)} derived from ${m.source} ${log.paint.grey(`(${shown})`)}`);
                    }
                } catch (e) {
                    log.warn(`${label}: could not derive ${m.id} from ${m.source} — ${e.message}`);
                    log.warn(`${label}: ${log.paint.bold('MTP/context parameters are NOT applied')} — expect roughly half the expected throughput.`);
                }
            }
        }
    }
}

// Coordinator mode: listen briefly for peer farms on the LAN (beacons + a unicast
// sweep) and return them as LiteLLM peer deployments. Static at boot — the fleet's
// membership is captured once here; a box added later is picked up by restarting
// the coordinator. Self is excluded by farm id.
async function discoverPeers(config) {
    const listener = new PeerListener({
        group: config.beacon.group,
        port: config.beacon.port,
        httpPort: config.beacon.httpPort,
        selfId: farmId(),
    }).start();
    log.step('Coordinator: discovering peer farms on the LAN …');
    const windowMs = Math.max(6000, config.beacon.intervalSec * 2000 + 1500);
    await Promise.all([
        new Promise((r) => setTimeout(r, windowMs)),
        listener.sweep().catch(() => {}),      // for broadcast-blocked LANs
    ]);
    const skippedKeyed = listener.getPeers().filter((p) => p.snap.requiresKey);
    if (skippedKeyed.length) {
        // The router would send every request with a placeholder key and the peer
        // would reject each one — a permanently failing deployment that just adds
        // retry latency. Until a fleet key exists, a passworded farm stays its own
        // island and the coordinator says so instead of shipping a broken pool.
        log.warn(`Coordinator: skipping password-protected peer(s): ${skippedKeyed.map((p) => p.snap.name || p.host).join(', ')}.`);
    }
    const peers = listener.getPeers()
        .filter((p) => p.snap.healthy !== false && !p.snap.coordinator && !p.snap.requiresKey)
        .map((p) => ({
            openaiBaseUrl: p.snap.openaiBaseUrl,
            models: p.snap.models,
            name: p.snap.name,
            host: p.host,
        }));
    listener.stop();
    return peers;
}

// --alias <name> / --alias=name overrides the stable model alias for this run;
// --no-alias disables it. undefined = not specified (keep config.modelAlias).
function parseAliasFlag(args) {
    for (let i = 0; i < args.length; i++) {
        const a = args[i];
        if (a === '--no-alias') return null;
        if (a === '--alias') { const v = args[i + 1]; if (v && !v.startsWith('-')) return v.trim(); }
        else if (a.startsWith('--alias=')) return a.slice('--alias='.length).trim();
    }
    return undefined;
}

async function run(args) {
    let config, configPath;
    try { ({ config, path: configPath } = loadConfig()); }
    catch (e) { log.err(e.message); return 1; }
    const coordinator = (args || []).includes('--coordinator') || config.coordinator === true;
    const aliasArg = parseAliasFlag(args || []);
    if (aliasArg !== undefined) config.modelAlias = aliasArg;
    // Web search: config is the default, per-run flags override.
    if ((args || []).includes('--websearch')) config.websearch.enabled = true;
    if ((args || []).includes('--no-websearch')) config.websearch.enabled = false;
    if ((args || []).includes('--tts')) config.tts.enabled = true;
    if ((args || []).includes('--no-tts')) config.tts.enabled = false;
    if ((args || []).includes('--ocr')) config.ocr.enabled = true;
    if ((args || []).includes('--no-ocr')) config.ocr.enabled = false;
    // Admin control token (start/stop models, toggle plugins from the /lol/admin page).
    // Ephemeral per run when unset — printed in the banner so the operator can paste it.
    if (!config.admin.token) config.admin.token = crypto.randomBytes(24).toString('hex');
    const adminToken = config.admin.token;

    // Refuse to double-start. Only programs this farm started count: a recorded number may be another program's by now
    // (a restart or a logout skips `lol down`; proc.js ownRuntime), and that one is neither a farm running nor killed.
    const recorded = readRuntime();
    const { rt: existing, strangers, unsure } = await ownRuntime(recorded, { dirs: [config.llamacpp && config.llamacpp.binDir, config.external.basalt && config.external.basalt.root] });
    const whose = unsure ? 'could not be told from another program (the process list did not answer)' : 'is another program now';
    for (const pid of strangers) log.warn(`Process ${pid} was recorded by the last farm run but ${whose}: left alone.`);
    // When nothing could be told, a live LiteLLM number may be the farm's: refused, as before the rule.
    if ((existing && isAlive(existing.litellmPid)) || (unsure && recorded && isAlive(recorded.litellmPid))) {
        log.err(`Farm already running (LiteLLM pid ${recorded.litellmPid}, ${recorded.endpoint}). Run \`lol down\` first.`);
        return 1;
    }
    // One that still loads its model, or still stops, has no LiteLLM: ending its engine as a dead run's would break both.
    if (existing && existing.up) {
        log.err(`This farm is already starting or stopping (process ${existing.up}). Wait a little, or run \`lol down\` first.`);
        return 1;
    }
    if (existing) {
        // Stale run (its LiteLLM is gone). Reap any of ITS children that outlived it, its engine first of all: a crash or
        // hard-kill of the previous `lol up` can orphan them still holding their ports and the graphics card, which THIS
        // run's need.
        await endRecorded(existing);
        clearRuntime();
    }

    // The panel's port, held before anything below can call WSL (a stale vLLM's check, vLLM's probe), so a WSL VM
    // this boot starts reserves its block of ports around it (net.holdPort, WSL_PORTS_PLAN); the panel takes it below.
    const panelHold = await holdPort(config.beacon.httpPort, config.proxy.host);
    if (!panelHold.ok && process.platform === 'win32' && !(await portAnswers(config.beacon.httpPort, config.proxy.host))) {
        log.warn(`Port ${config.beacon.httpPort} (the admin panel and unicast discovery) cannot be opened, and no program answers on it: WSL holds a block of ports while it runs (mirrored networking). Quit the programs that use WSL, or restart the computer, then start the farm again.`);
    }

    // The job and download slots (makeJobs). They exist from the start; the beacon's kick is wired once it does.
    const kickBox = { fn: () => {} };
    const jobs = makeJobs({ kick: () => kickBox.fn() });
    // Here, not where the snapshot learns of them (`jobBox.view`, below): a vLLM start may run before the farm is public
    // (FARM_START step 1, `vllmEarly`).
    const { runJob, runDownload, busy, busyErr, jobView, downloadView } = jobs;
    const { serialize } = jobs;

    log.info(`Bringing up ${log.paint.bold(config.name)} …`);
    // The farm's model folder is missing: said now, and nothing downloads into it or starts from it (storage.js).
    if (storageMod.missingText()) log.err(storageMod.missingText());

    // 0b. Detect hardware FIRST — the llama.cpp VRAM budget needs it before spawn
    //     (it used to be detected only when the snapshot was built, long after).
    const hw = await detectHardware();
    // Document search's 'auto': on with an NVIDIA GPU this farm can run it on (in memory, for this run).
    if (config.embed.enabled === 'auto') {
        embedMod.resolveEnabled(config, hw);
        log.info(`Document search: ${config.embed.enabled ? 'on' : 'off'} ${log.paint.grey(`(automatic: ${config.embed.enabled ? 'an NVIDIA GPU' : embedMod.available(config).message || 'no NVIDIA GPU'})`)}`);
    }
    // Speech to text's 'auto': the GPU (Whisper large-v3-turbo) with an NVIDIA GPU, else the CPU ("small"); in memory.
    sttMod.resolveStt(config, hw);

    // 0c. Can this platform run the llama.cpp engine at all? No prebuilt asset and
    //     no binDir means the answer is no (linux-arm64 — the DGX Spark — today), and
    //     the farm must FALL BACK to the Ollama engine instead of exiting: this exact
    //     hard-exit is what made the DGX box "not launch at all". In-memory only —
    //     the operator's config keeps llamacpp.enabled, so a later build (or a binDir)
    //     re-enables it without anyone re-editing anything.
    // 0c-bis. External engine (vLLM/SGLang/… — see ExternalSchema). We do not run
    //     it, so the only question at boot is whether it ANSWERS. If it does it
    //     takes the box (exclusive, so llama.cpp stands down); if it does not, fall
    //     back exactly like a failed llama.cpp boot rather than refusing to start —
    //     a farm that dies because an operator-run backend is down serves nobody.
    let externalBootError = null;
    // Basalt and Strata (external.basalt, external.strata) are started by the farm itself further down, beside
    // llama.cpp's start: not probed here.
    if (config.external.enabled && !config.external.basalt && !config.external.strata) {
        const ok = await externalAlive(config.external);
        if (ok) {
            log.ok(`External engine: ${log.paint.bold(config.external.alias)} via ${log.paint.cyan(config.external.baseUrl)} ${log.paint.grey('(operator-run — this farm routes to it, never restarts it)')}`);
            // A vLLM says what it really allocated: warn now when the declared seats
            // cannot all hold their window (the panel repeats it on the Performance card).
            const v = perfMod.vllmSample(await llamacpp.fetchMetrics(perfMod.metricsUrlFor(config.external.baseUrl), 3000, externalHeaders(config.external)), Date.now());
            if (v) {
                log.ok(`It is a vLLM — its /metrics feed the live load and the Performance card${v.poolTokens ? ` (context memory: ${v.poolTokens.toLocaleString('en-US')} tokens)` : ''}.`);
                const short = perfMod.poolShortfall(config.external.parallel, config.external.contextLength, v.poolTokens);
                if (short) log.warn(short);
            }
            if (config.llamacpp.enabled) {
                log.info('llama.cpp stands down — one engine at a time.');
                config.llamacpp.enabled = false;
            }
        } else {
            externalBootError = `External engine at ${config.external.baseUrl} is not answering — serving with the built-in engine instead. Start it and re-run \`lol up\` (or restart the farm) to use it.`;
            log.warn(externalBootError);
            logFallbackNames(engineFallback(config, 'external'));
        }
    }

    // 0c-ter. vLLM run by the farm (docs/archive/plans/VLLM_MANAGED_PLAN.md). The farm's boot never waits for vLLM (D5): the
    //     proxy, gate, panel and beacon come up in seconds and a start runs as the job "Starting vLLM", during
    //     which the farm stays healthy and says busy (clients keep it), and the gate answers "starting".
    //     a) The orphan rule: a vLLM this farm started (its marker) that still runs from its root while another
    //        engine is chosen was left by a crash in the middle of a switch: stop it, or two engines share a GPU.
    //        One without the marker is someone else's and is left alone.
    //     b) vLLM is the engine: check this computer once (cached; never per panel poll), then keep a server
    //        that already runs with these settings (a farm crash, a Farm app restart: D4, adopted at once), wait
    //        for one that is starting, or queue the start. What blocks it (not installed, no model, WSL) serves
    //        with Ollama for this run, with the reason on the panel.
    // One engine at a time, in memory too: a file with vLLM and llama.cpp both on (llama.cpp served before an
    // operator's vLLM, which a take-over then made the farm's) serves vLLM, and llama.cpp stands down for this run
    // instead of starting beside it (in memory only, as an external server's stand-down above).
    if (engineOf(config) === 'vllm' && config.llamacpp.enabled) {
        log.info('llama.cpp stands down — one engine at a time.');
        config.llamacpp.enabled = false;
    }
    const vllmSup = vllmMod.supported();
    // What Windows itself sees (its own nvidia-smi, read at boot): the check says "too small" or "no NVIDIA GPU" before
    // anything about WSL (vllm.problemsFrom). Read again at each check while nvidia-smi has not answered (checkVllm).
    const hostGpu = vllmMod.hostGpuOf(hw);
    let vllmProbe = null;          // the last check (vllm.probe), refreshed after a start, a stop, a download
    let vllmTarget = null;         // {platform, distro, root, port} where it lives (vllm.targetOf)
    let vllmBootError = null;
    let vllmBootErrorRan = false;  // that reason came from vLLM running (a start, a crash): its log says more
    let vllmBootJob = null;        // 'start' | 'restart' | 'wait', run once the farm is public
    // FARM_START step 1: a start or a restart goes as soon as the GPU holds what it will at boot (Ollama, Document
    // search and speech to text up), before LiteLLM, the other plugins and the panel: ~14 s sooner (2026-11-23's boot
    // queued it at 44.5 s; that point is 30.5 s). Its job holds every outcome until the farm is public (`bootPublic`),
    // where the fallback, the proxy and the supervision exist; a boot that gives up stops it (`stopServices`).
    let vllmEarly = false;
    let bootAborted = false;
    let releaseBoot = () => {};
    const bootPublic = new Promise((r) => { releaseBoot = r; });
    let stopping = false;          // the farm stops (shutdown, below); here because a start that began early reads it
    let vllmChild = null;          // the serve.sh the farm spawned (wsl.exe on Windows), null when adopted or stopped
    let takeOverOffer = null;      // "Let the farm run vLLM" (§9): what the panel offers (vllm.takeOverPlan), or null
    let takeOverDone = null;       // what the take-over replaced: the panel's Undo, until a setting changes or a restart
    // phase: starting (planned) | ready | down (not answering, being checked) | restarting (after an unplanned
    // stop) | stopping | stopped (the operator's Stop, a cancelled start) | guard | failed (fell back to Ollama).
    const vllmState = {
        phase: null, text: null, percent: null, adopted: false, startedAt: null, poolTokens: null, peopleFit: null,
        weightsGib: null, lastRestartAt: null, launchSettings: null, misses: 0, guardLine: null,
    };
    const staleVllm = existing && existing.vllm;
    if (vllmSup.ok && engineOf(config) !== 'vllm' && (config.vllm.root || (staleVllm && staleVllm.root))) {
        const t = {
            platform: process.platform, port: config.vllm.port,
            root: config.vllm.root || staleVllm.root, distro: config.vllm.distro || (staleVllm && staleVllm.distro) || null,
        };
        const s = await vllmMod.status(t);
        if (vllmMod.isOrphan(engineOf(config), s.st)) {
            log.step(`Stopping a vLLM left running from ${s.st.root} …`);
            const r = await vllmMod.stop({ ...t, root: s.st.root }, { alive: () => vllmMod.answers(`http://127.0.0.1:${t.port}/v1`, 2000) });
            if (r.ok) log.ok(`Stopped a vLLM left running from ${s.st.root}: this farm serves with ${engineOf(config) === 'llamacpp' ? 'llama.cpp' : engineOf(config) === 'external' ? 'an external server' : 'Ollama'} now.`);
            else log.warn(`A vLLM left running from ${s.st.root} did not stop: ${r.error}`);
        }
    }
    if (engineOf(config) === 'vllm') {
        let why = null;
        if (!vllmSup.ok) why = vllmMod.UNSUPPORTED;
        else {
            log.step('vLLM: checking this computer …');
            vllmProbe = await vllmMod.probe(config, { hostGpu });
            vllmTarget = vllmMod.targetOf(config, vllmProbe);
            const st = vllmProbe.st;
            // A download left running by a farm that crashed: this run tracks none, so stop it (Download goes on
            // from the files it finished).
            if (st && st.installing && vllmTarget) {
                log.step('Stopping a vLLM download left running by the last farm (Download continues it) …');
                await vllmMod.stopInstall(vllmTarget);
                st.installing = null;
            }
            const pr = vllmMod.problemsFrom(vllmProbe, config);
            const mem = st ? vllmMod.memOf(st) : { unified: false };
            const running = st && st.running;
            const adopt = running ? vllmMod.adoptable(config, running, { unified: mem.unified, gpuName: st.gpu && st.gpu.name, root: vllmTarget.root, vllmVersion: vllmMod.installedVersion(st, vllmTarget.root) }) : null;
            // No answer at all (WSL still starting at log on): the start is queued, and checks again once the farm is up.
            const noAnswer = vllmMod.unanswered(vllmProbe) && !pr.gpuTooSmall;   // a GPU too small is an answer
            const d = vllmMod.bootDecision({ supported: vllmSup, problems: pr.problems, running, adopt, noAnswer });
            if (d.action === 'unavailable') {
                why = d.reason;
                // The farm's own vLLM (its marker) that runs with other settings leaves the GPU before Ollama loads.
                // One that does not stop keeps the farm on vLLM, stopped, saying why: never two engines on one GPU.
                if (running && st.managed && vllmTarget) {
                    log.step(`Stopping the vLLM running from ${vllmTarget.root}: it cannot serve as it is …`);
                    const r = await vllmMod.stop(vllmTarget, { alive: () => vllmMod.answers(vllmMod.baseUrl(config), 2000) });
                    if (!r.ok) {
                        log.err(r.error);
                        setVllmPhase('stopped', vllmStuckText(why, r.error));
                        why = null;
                    }
                }
            } else if (d.action === 'adopt') {
                adoptVllm(adopt.resolved);
                log.ok(`vLLM is already running from ${vllmTarget.root} with these settings: kept running (${vllmMod.peopleAtOnce(config.vllm.parallelResolved)}).`);
            } else {
                if (running && !adopt.ok) log.info(`vLLM runs from ${vllmTarget.root} with other settings (${adopt.diff.join(', ')}): it restarts with this farm's.`);
                if (noAnswer) log.info('vLLM: this computer did not answer the check yet (WSL may still be starting): the start checks again once the farm is up.');
                vllmBootJob = d.action;
                setVllmPhase('starting', d.action === 'wait' ? 'starting vLLM' : null);
            }
        }
        if (why) {
            vllmBootError = why;
            log.warn(`vLLM: ${why} Serving with Ollama for now.`);
            logFallbackNames(engineFallback(config, 'vllm'));
        }
    }

    let llamacppBootError = null;
    if (engineOf(config) === 'llamacpp' && !config.llamacpp.binDir && !llamacpp.installed() && !llamacpp.supported()) {
        // Plain words on the panel (D10); the developer's way out (a llama.cpp built by hand, its folder in the
        // config) is in farm/README.md.
        llamacppBootError = 'Not available on this computer: there is no ready-made llama.cpp for it. The farm serves with Ollama.';
        log.warn(`${llamacppBootError} (${process.platform}/${process.arch})`);
        logFallbackNames(engineFallback(config, 'llamacpp'));
    }

    // 1. Ollama
    const oll = await ensureOllama(config);
    if (!oll) return 1;
    // The models on this box's own Ollama: which one reads documents beside another engine (resolveOcrModel).
    // Read again after a pull or a removal.
    let ocrInstalled = [];
    const readOcrInstalled = async () => {
        const names = [];
        for (const h of oll.reachable.filter(isLocalHost)) names.push(...await ollama.listModels(h));
        ocrInstalled = names;
    };
    await readOcrInstalled();

    // 1b. Choose which installed model(s) to serve (interactive picker, or
    //     --model / --no-pick / non-TTY → the configured catalog). Drives THIS run.
    // The interactive picker chooses what OLLAMA serves. With the llama.cpp engine
    // on, the catalog is standby inventory (nothing in it is routed), so prompting
    // "which models to serve" would promise something the run will not do.
    if (ollamaServes(config)) {
        config.models = await selectModels(config, oll.reachable, args || []);
    }

    // 2. Models — pull any chosen model a host is missing (no-op for picked ones).
    await pullMissing(config, oll.reachable);

    // The farm's plugins (registry.js). Most start at 4b below; Document search, which holds GPU memory, starts here
    // when it is on disk: BEFORE llama.cpp measures the free memory and Ollama's context probe loads the model, so
    // both size themselves around it (owner, 2026-10-08). A first download starts it late instead, once the farm is
    // public. While it runs, vLLM's Automatic memory finds it already taken (embedReserveGib).
    const services = makeServices();
    const svcById = Object.fromEntries(services.map((s) => [s.id, s]));
    const pluginRuntime = { log, pluginKey, resolveOcrModel: (c) => resolveOcrModel(c, ocrInstalled), isLocalHost, reachable: oll.reachable, fillsCard: (c) => strataMod.fillsCard(c, hw), readsOffCard: (c) => strataMod.readsOffCard(c, hw) };
    for (const svc of services) {
        if (!svc.enabled(config) || !svc.isEarly(config)) continue;
        const res = await svc.start(config, pluginRuntime);
        if (res && res.level && res.message) log[res.level](res.message);
    }
    // What vLLM's Automatic memory keeps for Document search: its share while it is on but not running yet (a toggle
    // from the panel, a start that is still downloading), nothing once its memory is taken.
    const embedReserveGib = () => (svcById.embed.enabled(config) && !svcById.embed.up && !strataMod.fillsCard(config, hw) ? embedMod.RESERVE_GIB : 0);
    // The same for speech to text on the GPU (stt.js reserveGib).
    const sttReserveGib = () => (!svcById.stt.up ? sttMod.reserveGib(config) : 0);
    // And the SVG tracer's vLLM (svg.js reserveGib): it starts once the farm is public, into the room left here.
    const svgReserveGib = () => (!svcById.svg.up ? svgMod.reserveGib(config) : 0);
    const pluginReserves = () => ({ embedReserveGib: embedReserveGib(), sttReserveGib: sttReserveGib(), svgReserveGib: svgReserveGib() });
    // Plugins started before the farm is public go down with a boot that gives up.
    // And a vLLM the boot started early (FARM_START step 1): stopped, its job let go (it returns, nothing else).
    // Strata (startStrata, below): here, for a boot that fails after it started.
    const strataState = { starting: false, up: false, bootError: null, replacing: false };   // bootError: why the farm that starts serves with another engine. replacing: a download that brings Strata itself up to date
    const stopServices = async () => {
        if (child) await killTree(child.pid);
        for (const svc of services) { if (svc.pid) await killTree(svc.pid); }
        await stopEngines();
        if (vllmEarly) { bootAborted = true; jobs.cancel('job'); await stopVllmProcess(); releaseBoot(); }
        dropRecord();
    };
    // Every engine the farm runs, but vLLM, which may outlive it (D4). The one place for all the ways a farm ends: a start
    // that gives up, Ctrl-C or SIGTERM, LiteLLM's death. Left running, an engine keeps the graphics card, and the next
    // farm cannot load its own (2026-12-31: on Linux nothing else ends a program whose parent is gone).
    const stopEngines = async () => {
        if (llamacppChild || basaltChild || strataState.up || strataState.starting) log.step('Stopping the engine (this frees its memory) …');
        await stopLlamacpp();
        await stopBasalt();
        if (strataState.up || strataState.starting) await stopStrata();
    };

    let child = null;   // LiteLLM. A `let` so the admin control API can bounce it in place (restartProxy)
    let llamacppChild = null;
    // The record (.lol-runtime.json), with this process in it (`up`). Never written back once `lol down` (another shell, the
    // Farm app's Quit) removed it, or another farm wrote its own: that is how this farm learns it was asked to stop
    // (downAsked, onProxyExit, restartProxy). A proxy bounce in the middle of a `lol down` used to write it again, and the
    // farm then lived on and restarted the vLLM `lol down` stopped.
    let wroteRecord = false;
    const recordMine = () => (readRuntime() || {}).up === process.pid;
    const saveRecord = (state) => {
        if (wroteRecord && !recordMine()) return;
        wroteRecord = true;
        writeRuntime({ up: process.pid, ...state });
    };
    // Last, once all it names has ended: a farm killed while its engine still ends leaves it for the next one.
    const dropRecord = () => { if (recordMine()) clearRuntime(); };
    // While the farm still starts: its engine, from the moment it runs, for a model loads for minutes, then LiteLLM. So `lol
    // down` finds them, and the next start does if this one is killed. Step 6 puts the whole of it here.
    let recordRuntime = () => saveRecord({ litellmPid: child && child.pid, llamacppPid: llamacppChild && llamacppChild.pid, basaltPid: basaltChild && basaltChild.pid, strata: config.external.enabled ? config.external.strata : null, startedAt: Date.now() });
    // Asked to stop while it still starts. Step 7 puts the whole of it here, once there is more to stop.
    let shutdown = async (sig) => {
        if (stopping) return;
        stopping = true;
        log.step(`Stopping (${sig}) …`);
        try { await stopServices(); } finally { process.exit(0); }
    };
    const ENDING = { ok: false, message: 'The farm is stopping.' };   // no engine starts once it is
    // Crash supervision is LATE-BOUND: the exit handler can fire during boot
    // (llama-server dies in its first second — the mtp-on-stripped-quant case),
    // before serialize/liveHealth exist. Until fn is assigned (end of the control
    // block), an unexpected exit is handled by the boot path itself: waitForLlamacpp
    // sees exited=true and fails fast into the normal rollback/fallback.
    const engineDownBox = { fn: null, markUp: null };
    // The .gguf actually loaded (set by startLlamacpp) — fs.statSync on it is the
    // honest weights size the VRAM budget wants.
    let lastModelPath = null;

    // VRAM free for llama.cpp, measured each time it is sized (startLlamacpp) — null
    // until then, or when nvidia-smi cannot say (unified memory): the whole card.
    let vramFreeGb = null;
    async function measureVramFreeGb() {
        // startLlamacpp only runs with no llama-server of ours alive, but one stopped a
        // moment ago may still be handing its memory back: read until it stops rising.
        const free = await untilSteady(gpuFreeGb);
        if (free == null) return null;
        // The farm's OWN Ollama models are not co-tenants: the pressure eviction frees
        // them for llama.cpp (a switch from Ollama leaves its default loaded for good).
        let ollamaGb = 0;
        for (const h of (oll.reachable || []).filter(isLocalHost)) {
            for (const m of await ollama.psModels(h)) ollamaGb += (m.sizeVram || 0) / 1024 ** 3;
        }
        return Math.round((free + ollamaGb) * 10) / 10;
    }

    // VRAM budget for the CURRENT llama.cpp shape (or a would-be context size).
    // null when it cannot be computed — no GPU detected, or weights not on disk yet.
    // On unified-memory boxes (DGX Spark) detectHardware reports the RAM pool, so
    // the budget is generous there rather than wrongly restrictive.
    // GGUF metadata (native context max + KV geometry), cached per file — a parse
    // is ~1 ms but computeFit runs on every adminState poll.
    let metaCache = { path: null, meta: null };
    function modelMeta(mp) {
        if (metaCache.path !== mp) metaCache = { path: mp, meta: ggufMod.readGgufMeta(mp) };
        return metaCache.meta;
    }

    function computeFit(atContext) {
        try {
            const mp = (lastModelPath && fsMod.existsSync(lastModelPath))
                ? lastModelPath
                : (config.llamacpp.model ? llamacpp.fileFor(llamacpp.normalizeModelUrl(config.llamacpp.model)) : null);
            if (!mp || !fsMod.existsSync(mp)) return null;
            const meta = modelMeta(mp);
            // Split models: shard 1 (what llama-server is pointed at) can be a few
            // MB of metadata — the budget needs the sum of ALL shards on disk.
            const weightsGb = llamacpp.weightsBytesFor(mp) / 1e9;
            let mmprojGb = 0;
            if (config.llamacpp.mmproj) {
                const pp = llamacpp.fileFor(config.llamacpp.mmproj);
                mmprojGb = (pp && fsMod.existsSync(pp)) ? fsMod.statSync(pp).size / 1e9 : 0.8;
            }
            const cfgCtx = config.llamacpp.contextLength;
            const at = atContext
                ?? config.llamacpp.contextResolved
                ?? (typeof cfgCtx === 'number' ? cfgCtx : 16384);
            const nativeMax = (meta && meta.contextLength) || null;
            const budget = perfMod.fitBudget({
                vramGb: hw && hw.vramGb, weightsGb, mmprojGb,
                freeGb: vramFreeGb, reserveGb: config.llamacpp.gpuReserveGb,
                kvCacheType: config.llamacpp.kvCacheType,
                contextLength: at,
                // The model's own KV geometry when the header carries it — exact,
                // where the table is one measured family.
                kvRate: ggufMod.kvGbPer16k(meta, config.llamacpp.kvCacheType),
                mtp: !!config.llamacpp.mtp,   // the draft head's own memory (perf.js DRAFT_*, 2026-11-27)
                slots: config.llamacpp.parallel,
            });
            // "Max that fits" is also capped by what the model was TRAINED at —
            // llama-server will run past n_ctx_train, silently degrading.
            const maxContext = budget.maxContext != null && nativeMax
                ? Math.min(budget.maxContext, nativeMax)
                : (budget.maxContext ?? nativeMax);
            return {
                ...budget,
                maxContext,
                nativeMax,
                // What llama.cpp may use of the GPU (free at its last start, less the
                // reserve) — what every "this GPU has N GB" message must compare with.
                vramGb: budget.usableGb ?? ((hw && hw.vramGb) || null),
                weightsGb: Math.round(weightsGb * 10) / 10,
                kvCacheType: config.llamacpp.kvCacheType,
            };
        } catch { return null; }
    }

    // ---- Ollama-engine context auto-sizing --------------------------------
    // The numeric context the Ollama engine serves RIGHT NOW (resolved 'auto', or
    // the pinned number). Falls back to 16384 — the measured-safe default — until
    // 'auto' has resolved, and during a crash-fallback, where probing would delay
    // recovery (the next full boot probes properly).
    function ollamaCtxNum() {
        return config.ollama.contextResolved
            ?? (typeof config.ollama.contextLength === 'number' ? config.ollama.contextLength : 16384);
    }

    function dropOllamaCtxCache() {
        try { fsMod.unlinkSync(pathMod.join(ollama.modelsDir(), 'ollama-ctx.json')); } catch { /* absent */ }
    }

    // Native context max of the DEFAULT Ollama model — the panel's context
    // dropdown adapts to it (a 1M-native model must OFFER 1M; a 32k model must
    // not offer 262k). showModel is a network call and adminState polls every
    // 1-5 s, so this memoizes per model id and refreshes in the background: the
    // poll that changes the default gets null, the next one gets the answer.
    const ollamaNative = { id: null, max: null, inflight: false };
    function ollamaNativeMax() {
        const def = (config.models.find((m) => m.default) || config.models[0] || {}).id || null;
        if (!def) return null;
        if (ollamaNative.id === def) return ollamaNative.max;
        if (!ollamaNative.inflight) {
            ollamaNative.inflight = true;
            const host = (oll.reachable || []).filter(isLocalHost)[0] || (oll.reachable || [])[0] || null;
            (host ? ollama.showModel(host, def) : Promise.resolve(null))
                .then((meta) => { ollamaNative.id = def; ollamaNative.max = (meta && meta.contextLength) || null; })
                .catch(() => { ollamaNative.id = def; ollamaNative.max = null; })
                .finally(() => { ollamaNative.inflight = false; });
        }
        return ollamaNative.id === def ? ollamaNative.max : null;
    }

    // Resolve config.ollama.contextLength === 'auto' to the LARGEST num_ctx that
    // keeps the default model fully in VRAM on this box. llama.cpp gets this from
    // GGUF math (computeFit); here that math is unreliable — sliding-window
    // architectures (Gemma) make the naive KV estimate several times too high — so
    // the farm MEASURES instead: load the model at 16k and 32k, read /api/ps, aim
    // along the slope and verify with one more load (size_vram < size = layers
    // landed in system RAM, the "few tok/s" AN-VR-01 failure); walk 8192, then 4096,
    // when 16k spills. The verdict is cached per (model, VRAM, the daemon's
    // parallel, KV type, document search / speech to text on the GPU) next to the
    // weights, so the probe cost — a few model loads — is paid once per box, not
    // per boot. The probe doubles as the warm-up: it leaves the model loaded at the
    // size that will serve.
    async function resolveOllamaContext(progress = () => {}) {
        const cl = config.ollama.contextLength;
        if (typeof cl === 'number') { config.ollama.contextResolved = cl; return cl; }
        const def = (config.models.find((m) => m.default) || config.models[0] || {}).id;
        const host = (oll.reachable || []).filter(isLocalHost)[0] || (oll.reachable || [])[0] || null;
        if (!def || !host) { config.ollama.contextResolved = 16384; return 16384; }
        const vram = (hw && hw.vramGb) || null;
        const cacheFile = pathMod.join(ollama.modelsDir(), 'ollama-ctx.json');
        // kvCacheType is part of the key: q8_0 halves the per-token cost, so a
        // verdict probed under one cache type must never be served under another.
        // The parallel count is the one the daemon RUNS (oll.numParallel): after a
        // live slot change the probe still loads on the old daemon, and filing that
        // verdict under the new count let the restart reuse a window measured for
        // fewer people (KV spilling to RAM). The restart sizes the new count on a
        // daemon that runs it.
        // Document search running beside it holds ~1.2 GB of the GPU: a verdict measured without it would not fit with it.
        // Speech to text on the GPU too (~1.5 GB with large-v3-turbo).
        const cacheKey = `${def}|${vram ?? '?'}|${oll.numParallel}|${config.ollama.kvCacheType || 'f16'}${svcById.embed.up ? '|embed' : ''}${svcById.stt.up && svcById.stt.ctx.device === 'cuda' ? '|stt' : ''}${svcById.svg.up ? '|svg' : ''}`;
        let cache = {};
        try { cache = JSON.parse(fsMod.readFileSync(cacheFile, 'utf8')) || {}; } catch { /* first probe */ }
        if (typeof cache[cacheKey] === 'number') {
            config.ollama.contextResolved = cache[cacheKey];
            log.ok(`Context: auto → ${log.paint.bold(String(cache[cacheKey]))} tokens ${log.paint.grey(`(cached probe: ${def} on this box)`)}`);
            return cache[cacheKey];
        }
        const meta = await ollama.showModel(host, def);
        const native = (meta && meta.contextLength) || null;
        ollamaNative.id = def; ollamaNative.max = native;   // seed the panel's dropdown memo
        // Load the model at a given num_ctx and report Ollama's REAL memory verdict.
        let loaded = false;   // a model that never loaded says nothing about the window: that answer is not kept
        const psSizeAt = async (ctx) => {
            const warmed = await ollama.warmModel(host, def, config.ollama.keepAlive, ctx, 300000);
            if (!warmed) return null;
            loaded = true;
            const ps = await ollama.psModels(host);
            const bare = def.split(':')[0];
            const entry = ps.find((m) => m.name === def || m.name === `${def}:latest` || m.name.split(':')[0] === bare);
            return entry && entry.size > 0 ? entry : null;
        };
        const fits = (p) => p != null && p.sizeVram >= p.size;
        const step = (n) => Math.floor(n / 4096) * 4096;
        // Two-point measurement: the model's REAL memory at 16k and 32k gives the
        // per-token KV slope (sliding-window layers are saturated well before 16k,
        // so the tail is linear), and the largest window inside the VRAM budget
        // follows. A verify-load at the target catches anything the line missed —
        // Ollama's own placement is always the referee, never the arithmetic.
        // Ceiling = the MODEL'S OWN max (the old hard 262144 quietly halved every
        // long-context model — live case: a 1M-native model); ~8% VRAM headroom
        // for the desktop. The budget line + verify-load still referee.
        const cap = Math.max(16384, native || 262144);
        const budget = vram != null ? (vram - Math.max(1, vram * 0.08)) * 1e9 : null;
        let resolved = 16384;
        progress('measuring the model at 16k', null);
        const p1 = await psSizeAt(16384);
        if (!fits(p1)) {
            // Even the shipped floor spills here (big model, small card) — walk down.
            for (const c of [8192, 4096]) {
                progress(`measuring the model at ${c}`, null);
                if (fits(await psSizeAt(c))) { resolved = c; break; }
                resolved = 4096;
            }
        } else if (cap > 16384) {
            let target = null;
            if (budget != null) {
                progress('measuring the model at 32k', null);
                const p2 = await psSizeAt(32768);
                if (fits(p2)) {
                    const rate = Math.max(0, (p2.size - p1.size) / 16384);   // bytes per token
                    const base = p1.size - rate * 16384;
                    target = rate > 0 ? step((budget - base) / rate) : cap;
                    target = Math.max(16384, Math.min(cap, target));
                    if (target === 32768) { target = null; resolved = 32768; }
                } else {
                    target = null;                                          // 32k spills → keep 16k
                }
            } else {
                target = cap;   // unified/unknown memory: aim at the cap, let the verify decide
            }
            if (target != null && target > 16384) {
                progress(`verifying a ${target}-token window`, null);
                if (fits(await psSizeAt(target))) resolved = target;
                else {
                    // The line missed — one conservative halving, then the floor.
                    const half = Math.max(16384, step(target / 2));
                    if (half > 16384) {
                        progress(`verifying a ${half}-token window`, null);
                        if (fits(await psSizeAt(half))) resolved = half;
                    }
                }
            }
        }
        config.ollama.contextResolved = resolved;
        cache[cacheKey] = resolved;
        if (loaded) { try { fsMod.writeFileSync(cacheFile, JSON.stringify(cache, null, 2)); } catch { /* best-effort cache */ } }
        const why = [
            native ? `model max ${native}` : 'model max unknown',
            vram ? `probed on ${vram} GB` : 'probed',
        ].join(', ');
        log.ok(`Context: auto → ${log.paint.bold(String(resolved))} tokens ${log.paint.grey(`(${why})`)}`);
        // If the fitting candidate wasn't the last thing loaded, re-warm at the
        // size that will actually serve (fire-and-forget).
        ollama.warmModel(host, def, config.ollama.keepAlive, resolved).catch(() => {});
        return resolved;
    }

    // Bring llama-server up for the CURRENT in-memory config: binaries, then weights,
    // then spawn + health-wait. Factored out of the boot path because every live change
    // that touches the model has to redo exactly this — switching backend, swapping the
    // .gguf, changing the slot count, renaming the advertised model — and llama-server
    // has no reload: its model, alias, context and slots are all argv.
    // Returns { ok, message } rather than exiting, so a live caller can roll back.
    async function startLlamacpp(onProgress = () => {}) {
        if (llamacppChild) return { ok: true, already: true };
        const binDir = config.llamacpp.binDir;
        // Fetching binaries or weights REJECTS on a bad URL / dead network rather than
        // returning — and this function's whole job is to hand callers a failure they
        // can roll back from. An escaping exception skipped the rollback in
        // setLlamacppModel and left the farm with no backend at all.
        let mdl;
        try {
            if (!binDir) {
                onProgress('llama.cpp binaries', null);
                const got = await llamacpp.ensureLlamacpp(onProgress);
                if (!got.ok) return { ok: false, message: got.message };
                if (!got.cached) log.ok(`llama.cpp ${llamacpp.PINNED_BUILD} installed.`);
            } else if (!llamacpp.installed(binDir)) {
                return { ok: false, message: `No llama-server in ${binDir}.` };
            }
            onProgress('model weights', null);
            mdl = await llamacpp.ensureModel(config, onProgress);
        } catch (e) {
            return { ok: false, message: `Could not fetch llama.cpp or its weights: ${(e && e.message) || e}` };
        }
        if (!mdl.ok) return { ok: false, message: mdl.message };
        lastModelPath = mdl.modelPath;

        // Resolve the context window BEFORE spawn — llama-server takes it as argv
        // and does not refuse a shape that overflows VRAM (Windows overcommits into
        // system RAM and the box "works" at a few tok/s; live case: 256k saved from
        // the panel onto a 12 GB card, 11.6/12 GB used at idle).
        //
        //   'auto' (the default) → the LARGEST context this box can hold:
        //     min(model native max, what fits the VRAM free right now), read from the
        //     real files and nvidia-smi — another app's share of the GPU is not ours.
        //   a number → honored, clamped (and the clamp persisted) if it cannot fit.
        // Ollama's models leave the GPU first: a switch from Ollama leaves its default loaded for good (§1.4).
        await evictOllama(onProgress);
        vramFreeGb = await measureVramFreeGb();
        const fit = computeFit(16384);   // maxContext is independent of the request
        if (config.llamacpp.contextLength === 'auto') {
            const target = autoLlamacppContext(fit);
            config.llamacpp.contextResolved = target;
            const why = [
                fit && fit.nativeMax ? `model max ${fit.nativeMax}` : 'model max unknown',
                fit && fit.vramGb ? `budget for ${fit.vramGb} GB${hw && hw.vramGb > fit.vramGb ? ` of the GPU's ${hw.vramGb} (the rest in use or reserved)` : ''}` : null,
            ].filter(Boolean).join(', ');
            log.ok(`Context: auto → ${log.paint.bold(String(target))} tokens ${log.paint.grey(`(${why})`)}`);
        } else {
            const target = config.llamacpp.contextLength;
            // A pinned number that overflows VRAM is HONORED, loudly (owner call
            // 2026-08-28: the admin may deliberately trade speed for window — the
            // boot used to clamp+persist, which silently undid that choice).
            if (fit && fit.maxContext != null && fit.maxContext >= 4096 && target > fit.maxContext) {
                log.warn(`Context ${target} needs ~${computeFit(target).needGb} GB — this GPU has ${fit.vramGb} GB free for it. ` +
                    `Honoring it (explicitly configured), but part of the model will live in system RAM: expect a few tokens/second. ` +
                    `${fit.maxContext} is the largest that fits; "auto" picks it for you.`);
            }
            config.llamacpp.contextResolved = target;
        }
        if (stopping) return ENDING;
        const child = llamacpp.spawnLlamacpp(config, mdl.modelPath, mdl.mmprojPath, binDir);
        // Keep the child's recent lines so a startup death can QUOTE the real error
        // (explainEngineFailure) instead of guessing at the cause.
        const lastLines = [];
        const tapLines = () => {
            const fwd = log.childPrefix('llama.cpp');
            return (d) => {
                fwd(d);
                for (const l of String(d).split(/\r?\n/)) {
                    if (!l.trim()) continue;
                    lastLines.push(l);
                    if (lastLines.length > 80) lastLines.shift();
                }
            };
        };
        child.stdout.on('data', tapLines());
        child.stderr.on('data', tapLines());
        llamacppChild = child;
        recordRuntime();
        // Crash supervision. The identity guard makes intentional stops silent:
        // stopLlamacpp nulls llamacppChild BEFORE killing, so by the time exit
        // fires the child is no longer "current". Anything else is a mid-run death
        // (OOM, driver reset) that used to leave LiteLLM routing every chat into a
        // dead :8081 while the beacon kept saying healthy.
        let exited = false;
        child.once('exit', (code) => {
            exited = true;
            if (llamacppChild !== child) return;   // superseded or stopped on purpose
            llamacppChild = null;
            if (engineDownBox.fn) engineDownBox.fn(code);
        });
        onProgress('loading onto the GPU', null);
        log.step(`llama.cpp serving ${log.paint.bold(config.llamacpp.alias)} on :${config.llamacpp.port} — loading …`);
        if (!(await llamacpp.waitForLlamacpp(config.llamacpp.port, 300000, () => exited))) {
            await stopLlamacpp();
            return { ok: false, message: llamacpp.explainEngineFailure(lastLines) };
        }
        log.ok(`llama.cpp backend healthy on :${config.llamacpp.port} ${log.paint.grey(`(${config.llamacpp.kvCacheType} KV, MTP ${config.llamacpp.mtp ? 'on' : 'off'})`)}`);
        // liveHealth does not exist yet during BOOT (TDZ — this exact line crashed
        // the farm live); the box thunk is armed once it does. The liveHealth
        // literal itself seeds engineUp for the boot case.
        if (engineDownBox.markUp) engineDownBox.markUp();
        return { ok: true, modelPath: mdl.modelPath, cached: mdl.cached };
    }

    // A mid-run llama-server death: try ONE restart (transient driver hiccup);
    // if that fails or it dies again within 5 minutes, fall back to the Ollama
    // engine so the farm keeps serving — and in BOTH windows tell the fleet
    // immediately: engineUp flips snapshot.healthy so clients fail over instead
    // of erroring into a dead port. Deliberately not a job (no operator asked).
    let lastEngineRestart = 0;
    function onEngineDown(code) {
        if (stopping) return;
        log.err(`llama-server exited unexpectedly (code ${code}).`);
        liveHealth.engineUp = false;
        if (beacon) beacon.kick();
        const recent = Date.now() - lastEngineRestart < 5 * 60 * 1000;
        lastEngineRestart = Date.now();
        serialize(async () => {
            if (stopping || llamacppChild) return;     // already handled/replaced
            if (!recent) {
                log.step('Restarting llama-server …');
                const r = await startLlamacpp(() => {});
                if (r.ok) {
                    liveHealth.engineUp = true;
                    if (beacon) beacon.kick();
                    log.ok('llama-server recovered.');
                    return;
                }
                llamacppBootError = r.message;
            } else {
                llamacppBootError = 'llama-server crashed twice in 5 minutes.';
            }
            log.warn(`${llamacppBootError} Falling back to the OLLAMA engine.`);
            logFallbackNames(engineFallback(config, 'llamacpp'));
            await stopLlamacpp();
            liveHealth.engineUp = null;                // no engine to be down now
            await restartProxy();
            if (beacon) beacon.kick();
        });
    }

    // Stop llama-server and WAIT for its port to actually free. The wait is the point:
    // killTree returns as soon as the signal is delivered, but llama-server holds
    // :8081 while it unmaps ~8 GB of weights, so an immediate respawn (which is what
    // every live model change does) would bind-fail and leave the farm with no backend.
    async function stopLlamacpp() {
        if (!llamacppChild) return;
        const pid = llamacppChild.pid;
        llamacppChild = null;
        if (pid) { try { await killTree(pid); } catch { /* already gone */ } }
        for (let i = 0; i < 60; i++) {
            if (!(await llamacpp.llamacppAlive(config.llamacpp.port, 1000))) return;
            await new Promise((r) => setTimeout(r, 250));
        }
        log.warn(`llama.cpp still answering on :${config.llamacpp.port} after 15s — the next start may fail to bind.`);
    }

    // Basalt (BASALT_ENGINE_PLAN, the owner 2026-12-16), run by the farm in the external slot: started and stopped here,
    // its API key in a file only it reads (never on its command line), the store it keeps behind the farm on loopback
    // (privacy.md). basaltState.starting makes the gate answer "starting" while its pack loads (minutes for 62 GB).
    let basaltChild = null;
    // `root`: the release folder the running Basalt was started from (an Update Basalt changes the config's at once).
    // `leaving`: it was asked to stop and still holds the card (up to 20 s on Linux).
    const basaltState = { starting: false, leaving: false, root: null };
    // The farm itself is stopping or starting its engine in the external slot: no fault, and a chat is told to come back in a few minutes.
    const engineChanging = () => (config.external.basalt && (basaltState.starting || basaltState.leaving)) || (config.external.strata && (strataState.starting || strataState.leaving));
    const BASALT_KEY_FILE = pathMod.join(pathMod.dirname(RUNTIME_FILE), '.basalt.key');
    async function startBasalt(progress = () => {}) {
        const ex = config.external;
        const b = ex.basalt;
        if (!basaltMod.isBlackwell(hw.computeCap)) return { ok: false, message: basaltMod.blackwellNote(hw.gpu, hw.computeCap) };
        if (!fsMod.existsSync(basaltMod.basaltBin(b.root))) return { ok: false, message: `Basalt is not installed at ${b.root} (no bin/basalt there).` };
        if (!fsMod.existsSync(b.pack)) return { ok: false, message: `Basalt's model pack ${b.pack} is not there.` };
        await stopBasalt();
        if (stopping) return ENDING;
        progress('starting Basalt', null);
        basaltState.starting = true;
        const key = basaltMod.writeKeyFile(BASALT_KEY_FILE);
        // The GPU the farm's own plugins need beside it, as vLLM's Automatic memory keeps it (vllm.js gpuFit): document
        // reading's model whenever OCR is on (it loads on demand), the plugins not running yet, and 1 GB of margin.
        // On a shared-memory GPU (the DGX Spark) the reserve is also the system's room (BASALT_SPARK_PLAN).
        const reserveGib = (config.ocr && config.ocr.enabled ? config.vllm.ocrReserveGib : 0)
            + embedReserveGib() + sttReserveGib() + svgReserveGib() + 1 + (hw.unified ? basaltMod.UNIFIED_SYSTEM_GIB : 0);
        const child = basaltMod.spawnBasalt(ex, BASALT_KEY_FILE, { reserveMib: reserveGib * 1024 });
        const tail = [];
        const tap = (d) => { for (const l of String(d).split(/\r?\n/)) { if (l.trim()) { tail.push(l.trim()); if (tail.length > 80) tail.shift(); } } };
        child.stdout.on('data', tap);
        child.stderr.on('data', tap);
        let exited = false;
        let served = false;   // it became ready: an exit after that is Basalt stopping by itself
        child.on('error', () => { exited = true; });
        child.on('exit', (code) => {
            exited = true;
            if (basaltChild !== child) return;
            basaltChild = null;
            basaltMod.removeKeyFile(BASALT_KEY_FILE);
            log.err(`Basalt exited (code ${code}).`);
            if (served) onBasaltDown(code);
        });
        basaltChild = child;
        basaltState.root = b.root;
        recordRuntime();
        ex.baseUrl = basaltMod.baseUrlOf(b);
        ex.apiKey = key;
        progress('Basalt is loading its model', null);
        const ready = await basaltMod.waitForBasalt(b, 15 * 60 * 1000, () => exited);
        basaltState.starting = false;
        if (!ready) {
            const why = tail.slice(-4).join(' · ');
            await stopBasalt();
            return { ok: false, message: `Basalt did not become ready${why ? `: ${why}` : ''}.` };
        }
        served = true;
        log.ok(`Basalt serves ${pathMod.basename(b.pack)} on 127.0.0.1:${b.port}. ${basaltMod.blackwellNote(hw.gpu, hw.computeCap)}`);
        return { ok: true };
    }
    // Basalt stopped by itself while it served (the owner's yes of 2026-12-21, review question 2: "as for vLLM"): the
    // farm starts it again, once; a second stop within 5 minutes leaves it down, and the farm says so (Serve with Basalt
    // in the panel starts it). A `lol down` from another shell is not a crash (downAsked, as for vLLM). In serialize, so
    // a job running meanwhile (a switch, an Apply) goes first and decides. Its restart key is new: the proxy learns it.
    let basaltLastRestart = 0;
    function onBasaltDown(code) {
        if (stopping || engineOf(config) !== 'external' || !config.external.basalt) return;
        if (downAsked()) return;
        if (Date.now() - basaltLastRestart < 5 * 60 * 1000) {
            log.err('Basalt stopped by itself twice in 5 minutes: it is not started again. Start, in the panel\'s Basalt section, starts it; the farm log above says why it stopped.');
            return;
        }
        log.warn(`Basalt stopped by itself (code ${code}): the farm starts it again.`);
        basaltLastRestart = Date.now();
        serialize(async () => {
            if (stopping || basaltChild || engineOf(config) !== 'external' || !config.external.basalt) return;   // handled meanwhile
            const r = await startBasalt();
            if (!r.ok) { log.err(`Basalt did not start again: ${r.message}`); return; }
            if (!(await restartProxy())) log.err('Basalt started again, but the proxy did not come back.');
            else log.ok('Basalt serves again.');
            if (beacon) beacon.kick();
        }).catch((e) => log.err(`Basalt's restart failed: ${(e && e.message) || e}`));
    }
    async function stopBasalt() {
        const child = basaltChild;
        basaltChild = null;
        basaltState.starting = false;
        basaltState.leaving = !!child;
        try {
            if (child && child.pid) { try { await killTree(child.pid); } catch { /* already gone */ } }
            basaltMod.removeKeyFile(BASALT_KEY_FILE);
            if (!child || !config.external.basalt) return;
            for (let i = 0; i < 60; i++) {
                if (!(await basaltMod.basaltHealth(config.external.basalt, 1000))) return;
                await new Promise((r) => setTimeout(r, 250));
            }
        } finally { basaltState.leaving = false; }
        log.warn(`Basalt still answering on :${config.external.basalt.port} after 15 s — the next start may fail to bind.`);
    }

    // Strata (STRATA_ENGINE_PLAN, approved by the owner 2026-12-30), run by the farm in the external slot like Basalt, for
    // a few people. Its own command starts and stops it, and what it starts outlives that command: so there is no
    // child to watch, and the health tick is what sees it stop. `strataState.starting` makes the gate answer "starting".
    const strataShare = () => (config.ocr && config.ocr.enabled && hw.vramGb >= 24 ? config.vllm.ocrReserveGib : 0) + embedReserveGib() + sttReserveGib() + svgReserveGib();
    const UPDATING = 'Strata itself is being brought up to date by the download that runs: a few minutes, not the whole download. Then serve it.';
    async function startStrata(progress = () => {}) {
        const ex = config.external; const m = strataMod.modelOf(ex.strata);
        const why = strataMod.whyNot(hw, process.platform, process.arch, m);
        if (why) return { ok: false, message: why };
        if (strataState.replacing) return { ok: false, message: UPDATING };
        if (stopping) return ENDING;
        progress('starting Strata (its first start prepares the model: a few minutes)', null);
        Object.assign(strataState, { up: false, starting: true, bootError: null });
        recordRuntime();
        // Document search leaves a card that Strata fills first, and comes back to one with room for it (Leave room for other programs, asked or not any more). At a boot
        // it is in its place already (config says Strata). ponytail: when another engine takes over, it comes back at the farm's next start only.
        const off = strataMod.fillsCard(config, hw);
        if (svcById.embed.up && off !== !!svcById.embed.ctx.onCpu) {
            progress(off ? 'moving document search from the card to the processor' : 'moving document search back to the card', null);
            await svcById.embed.stop();
            await bringUp(svcById.embed);
        }
        // The plugins' share of the card, as for Basalt. Document reading's 9 GB only on a card that has them to give: on a
        // smaller one its model runs in ordinary memory, slowly, and Strata keeps the card.
        // ponytail: with no room asked, a plugin that already runs is not counted, as before 2027-01-01: on the owner's 16 GB card it held 15.1 at most so. When a room is
        // asked every plugin that is on is: what its engine leaves is counted from the whole card.
        const plugins = ex.leaveGb ? strataMod.pluginsGib(config, hw) : strataShare();
        const r = await strataMod.start(ex, { ...strataMod.cardPlan(ex, hw.vramGb, plugins), cards: hw.cards, onLine: (l) => progress(`Strata: ${l}`, null) });
        strataState.starting = false;
        if (!r.ok) return r;
        strataState.up = true;
        ex.baseUrl = strataMod.baseUrlOf(ex.strata);
        ex.apiKey = null;
        ex.model = r.model;
        log.ok(`Strata serves ${m.name} on 127.0.0.1:${ex.strata.port}, ${ex.parallel} at once. ${strataMod.FOR_WHOM}`);
        return { ok: true };
    }
    async function stopStrata() {
        strataState.up = false;
        Object.assign(strataState, { starting: false, leaving: true });
        const r = await strataMod.stop(config.external.strata).finally(() => { strataState.leaving = false; });
        if (!r.ok) log.err(r.error);
        return r;
    }
    // Strata stopped by itself while it served: started again once, as Basalt (onBasaltDown says the rule).
    let strataLastRestart = 0;
    function onStrataDown() {
        if (stopping || !strataState.up || engineOf(config) !== 'external' || !config.external.strata) return;
        strataState.up = false;
        if (downAsked()) return;
        serialize(async () => {
            if (stopping || strataState.up || engineOf(config) !== 'external' || !config.external.strata) return;   // handled meanwhile
            if (await strataMod.healthy(config.external.strata, 10000)) { strataState.up = true; return; }   // only slow to answer
            if (Date.now() - strataLastRestart < 5 * 60 * 1000) {
                log.err('Strata stopped by itself twice in 5 minutes: it is not started again. Start, in the panel\'s Strata section, starts it.');
                await stopStrata();   // what is left of it, a server that hangs included, and its folder of pictures
                return;
            }
            strataLastRestart = Date.now();
            log.warn('Strata stopped by itself: the farm starts it again.');
            const r = await startStrata();
            if (!r.ok) log.err(`Strata did not start again: ${r.message}`);
            else setEngineUp(true);
        }).catch((e) => log.err(`Strata's restart failed: ${(e && e.message) || e}`));
    }
    // What a setup of Basalt or of Strata leaves: its block in the external slot, saved switched off, unless another
    // engine took the place while it downloaded. → {ok, warn} | {ok: false, error}.
    function saveSetup(block) {
        if (config.external.basalt || config.external.strata) return { ok: false, error: 'Another engine took this place meanwhile: this run changed nothing.' };
        Object.assign(config.external, block);
        const warn = persist('external', block);
        if (beacon) beacon.kick();
        return { ok: true, warn: warn || '' };
    }
    const strataDir = () => strataMod.setupDir(config.storage && config.storage.dir, storageMod.FARM_DIR);
    // Inside a download: a model got ready in Strata's folder. And the first one (Strata's own button, a start of Get started), saved with it.
    // One that replaces a part of Strata (an older one): it is not started meanwhile, and says why (UPDATING).
    async function getStrataModel(root, model, progress) {
        const serving = () => (strataState.up || strataState.starting) && strataMod.modelOf(config.external.strata);
        strataState.replacing = !serving() && strataMod.behind(root);
        try {
            return await strataMod.setup({ hw, root, keepFree: storageMod.KEEP_FREE, model }, {
                download: ollama.downloadGguf, extract: llamacpp.extract, sha256File: storageMod.sha256File,
                freeBytes: storageMod.freeBytes, ensurePack: basaltSetupMod.ensurePack, serving, say: (t, pct) => progress(t, pct),
                ready: () => { strataState.replacing = false; },   // a model's files take an hour or two: Strata may serve another one meanwhile
            });
        } finally { strataState.replacing = false; }
    }
    const setupStrataIn = async (progress, model) => saveSetup(await getStrataModel(strataDir(), model, progress));
    const strataModel = (body) => strataMod.LIBRARY.find((m) => m.id === (body || {}).id);
    function setupStrata(body) {
        const m = strataModel(body);
        if (!m) return { ok: false, error: 'Pick a model of the list.' };
        const why = strataMod.whyNot(hw, process.platform, process.arch, m);
        if (why) return { ok: false, error: why };
        if (config.external.strata) return { ok: false, error: 'Strata is already set up on this farm.' };
        if (config.external.basalt) return { ok: false, error: 'This farm has Basalt, which uses the same place.' };
        if (config.external.enabled) return { ok: false, error: 'This farm serves a server a developer set up, and Strata would take its place: switch to another engine first.' };
        return runDownload('strata', `Setting up Strata with ${m.name}`, async (progress) => {
            const r = await setupStrataIn(progress, m);
            return r.ok ? { ok: true, message: `Strata is set up with ${m.name}${r.warn}: press Serve with Strata to start it.` } : r;
        });
    }
    // Strata's three models (the owner, 2027-01-01: "in strata we should be also able to serve mistral nano and muse glimmer"), as Basalt's: one downloads beside the one that
    // serves, Serve switches to it, and Remove gives back the room of one that does not serve.
    // The one it serves is there, unless an update was cut short: its row offers the download again.
    const strataHas = (m) => { const { root } = config.external.strata; return m === strataMod.modelOf(config.external.strata) ? !strataMod.halfWay(root, m) : strataMod.installed(root, m); };
    const strataGb = (root, m) => Math.max(1, Math.round(strataMod.missingBytes(root, m) / 1e9));   // an engine alone is under one
    // The panel's list: each model, what it takes and asks for, and where it stands here (`root`: Strata's folder, or where its setup would put it).
    const strataModelsView = (root) => strataMod.LIBRARY.map((m) => ({
        id: m.id, name: m.name, maker: m.maker, licence: m.licence, terms: m.terms, about: m.about, takes: m.takes,
        needs: `a graphics card of ${strataMod.NEEDS.vramGb} GB or more, and ${m.sold} GB of memory`, why: strataMod.whyNot(hw, process.platform, process.arch, m), seats: strataMod.maxSeatsFor(hw, m),
        gb: strataGb(root, m), diskGb: Math.ceil((strataMod.missingBytes(root, m) + m.disk) / 1e9),
        current: !!config.external.strata && m === strataMod.modelOf(config.external.strata), onDisk: !!config.external.strata && strataHas(m),
    }));
    // The settings `m` starts with, in this farm's Strata.
    const strataBlock = (m) => {
        const { contextLength, parallel, vision, presencePenalty, label, strata } = strataMod.blockFor(hw, config.external.strata.root, m, config.external.strata.port);
        return { contextLength, parallel, vision, presencePenalty, label, strata };
    };
    // Settings, or another model: written (memory and file), then Strata started again with them if it serves; ones that do not start are put back, file too, and started again. Inside a job.
    async function applyStrata(patch, progress, { later, said }) {
        const ex = config.external;
        const before = Object.fromEntries(Object.keys(patch).map((k) => [k, ex[k]]));
        const save = (x) => { Object.assign(ex, x); return persist('external', x); };
        const serving = engineOf(config) === 'external';
        // The model before leaves the card and the memory first: the two together are more than a small computer holds.
        if (serving && patch.strata) { progress('stopping Strata', null); const s = await stopStrata(); if (!s.ok) return s; }
        const warn = save(patch);
        if (!serving) { if (beacon) beacon.kick(); return { ok: true, message: `${later}${warn || ''}.` }; }
        const r = await startStrata(progress);
        if (!r.ok) {
            save(before);
            progress('putting the previous settings back', null);
            const back = await startStrata(progress);
            setEngineUp(back.ok);
            return { ok: false, error: `${r.message} The previous settings are back${back.ok ? ' and Strata serves with them' : ', and Strata did not start with them either: see the farm log'}.` };
        }
        setEngineUp(true);
        const proxy = await restartProxy();
        await refreshOcrModel();
        if (beacon) beacon.kick();
        return proxy ? { ok: true, message: `${said}${warn || ''}.` } : { ok: false, error: `${said}, but the proxy did not come back: see the farm log.` };
    }
    // {id, action: 'download' | 'serve' | 'remove'}
    function strataModelAction(body) {
        const ex = config.external; const { action } = body || {}; const m = strataModel(body);
        if (!ex.strata) return { ok: false, error: 'Strata is not set up on this farm.' };
        if (!m) return { ok: false, error: 'Pick a model of the list.' };
        const { root } = ex.strata; const current = m === strataMod.modelOf(ex.strata);
        if (action === 'remove') {
            if (current) return { ok: false, error: `${m.name} is the model Strata serves: serve another one first, or press Remove Strata.` };
            const busy = strataGetting(); if (busy) return busy;
            return runJob('engine', `Removing ${m.name}`, async (progress) => {
                progress(`deleting its files in ${root}`, null);
                try { strataMod.removeModel(root, m); } catch (e) { return { ok: false, error: `A file of ${m.name} could not be deleted (${e.message}). Press Remove again in a minute.` }; }
                return { ok: true, message: `${m.name} is removed from this computer.` };
            });
        }
        const why = strataMod.whyNot(hw, process.platform, process.arch, m);
        if (why) return { ok: false, error: why };
        if (action === 'download') {
            if (strataHas(m)) return { ok: true, already: true, message: `${m.name} is already on this computer: press Serve.` };
            // A switch under way may be about to start Strata, or to put it back: what it needs is not replaced under it.
            if (busy() && strataMod.behind(root)) return busyErr();
            return runDownload('strata', `Downloading ${m.name} (${strataGb(root, m)} GB)`, async (progress) => {
                await getStrataModel(root, m, progress);
                return { ok: true, message: `${m.name} is downloaded and checked: press Serve to switch to it.` };
            });
        }
        if (action !== 'serve') return { ok: false, error: 'Unknown action.' };
        if (strataState.replacing) return { ok: false, error: UPDATING };
        if (current) return strataAction({ action: 'start' });
        if (!strataHas(m)) return { ok: false, error: `Download ${m.name} first.` };
        return runJob('engine', `Switching Strata to ${m.name}`, (progress) => applyStrata(strataBlock(m), progress, { later: `Strata serves ${m.name} when you press Serve with Strata`, said: `Strata serves ${m.name}` }));
    }
    // A model of Strata's coming down: nothing of its folder is deleted meanwhile.
    function strataGetting() {
        const d = jobs.downloading();
        return d && (d.kind === 'strata' || d.kind === 'start') ? { ok: false, error: 'A model is downloading: wait until it is done.' } : null;
    }
    // Strata, this farm's engine but stopped, started again. Inside a job.
    async function strataAgain(progress) {
        const r = await startStrata(progress);
        if (r.ok) setEngineUp(true);
        return r.ok ? { ok: true, message: 'Strata serves again.' } : { ok: false, error: r.message };
    }
    // The panel's Strata section: {action: 'start'} after it stopped twice, {action: 'settings', contextLength, parallel, vision, leaveGb},
    // {action: 'remove'}. Settings restart it once when it serves; ones that do not start are put back.
    function strataAction(body) {
        const ex = config.external; const b = body && typeof body === 'object' ? body : {};
        if (!ex.strata) return { ok: false, error: 'Strata is not set up on this farm.' };
        const serving = engineOf(config) === 'external';
        if (b.action === 'start') {
            if (!serving) return { ok: false, error: 'Strata is not this farm\'s engine now: Serve with Strata switches to it.' };
            if (strataState.up || strataState.starting) return { ok: true, already: true, message: 'Strata already serves.' };
            if (strataState.replacing) return { ok: false, error: UPDATING };
            return runJob('engine', 'Starting Strata', strataAgain);
        }
        if (b.action === 'settings') {
            const p = strataMod.settingsPatch(b, ex, hw, strataMod.mostLeft(config, hw));
            if (p.error) return { ok: false, error: p.error };
            if (p.same) return { ok: true, already: true, message: 'Strata already has these settings.' };
            const want = p.patch;
            if (serving && strataState.replacing) return { ok: false, error: UPDATING };
            return runJob('engine', 'Applying Strata\'s settings', (progress) => applyStrata(want, progress, {
                later: 'Saved: Strata starts with them when it serves',
                said: `Strata restarted: ${strataMod.sizeText(want.contextLength)} tokens each, ${want.parallel} at once, pictures ${want.vision ? 'on' : 'off'}${(want.leaveGb ?? ex.leaveGb) ? `, ${want.leaveGb ?? ex.leaveGb} GB left for other programs` : ''}`,
            }));
        }
        if (b.action === 'remove') {
            if (serving) return { ok: false, error: 'Strata is serving: switch to another engine first.' };
            const busy = strataGetting(); if (busy) return busy;
            return runJob('engine', 'Removing Strata', async (progress) => {
                const { root } = ex.strata;
                progress('stopping Strata', null);
                const s = await stopStrata();
                if (!s.ok) return { ok: false, error: `${s.error} Nothing was deleted.` };
                const late = strataGetting(); if (late) return late;   // a download asked while it stopped: nothing below waits, so none comes after
                progress(`deleting its files in ${root}`, null);
                // The place in the settings first: a file that cannot be deleted must not leave an engine half there.
                const r = patchConfigFile(configPath, (raw) => {
                    const { strata, contextLength, parallel, vision, leaveGb, presencePenalty, model, label, ...rest } = raw.external || {};
                    if (rest.baseUrl) raw.external = rest; else delete raw.external;   // a developer's own server, named there before
                    return raw;
                });
                const warn = notSaved(r);
                Object.assign(ex, ConfigSchema.parse({ external: (readRawConfig(configPath) || {}).external || {} }).external, { enabled: false, basalt: null, strata: null });
                if (beacon) beacon.kick();
                let stays;
                try { stays = strataMod.removeFiles(root); } catch (e) { return { ok: false, error: `Strata is removed from this farm, but a file of ${root} could not be deleted (${e.message}): delete that folder yourself.` }; }
                return { ok: true, message: `Strata is removed${warn || ''}.${stays || ' Its files are deleted.'}` };
            });
        }
        return { ok: false, error: 'Unknown action.' };
    }

    // BASALT_SPARK_PLAN (approved by the owner 2026-12-17): Basalt set up from the panel, in the download slot (a pack
    // takes about 95 minutes at the school's ~6 MB/s, and the farm keeps serving meanwhile): the release, its Python side
    // and a pack, each checked, then the external block saved switched off. Serve with Basalt then runs it. Never over a
    // block already there, nor over an external server a developer set up.
    function setupBasalt() {
        if (!basaltMod.isBlackwell(hw.computeCap)) return { ok: false, error: basaltMod.blackwellNote(hw.gpu, hw.computeCap) };
        if (config.external.basalt) return { ok: false, error: 'Basalt is already set up on this farm.' };
        if (config.external.strata) return { ok: false, error: 'This farm has Strata, which uses the same place: remove Strata first.' };
        if (config.external.enabled) return { ok: false, error: 'This farm serves a server a developer set up, and Basalt would take its place: switch to another engine first.' };
        if (!basaltSetupMod.assetFor()) return { ok: false, error: `Basalt has no build for this computer (${process.platform} ${process.arch}).` };
        return runDownload('basalt', 'Setting up Basalt', async (progress) => {
            const r = await setupBasaltIn(progress);
            return r.ok ? { ok: true, message: `Basalt is set up (${pathMod.basename(config.external.basalt.pack)})${r.warn}: press Serve with Basalt to start it.` } : r;
        });
    }
    // Inside a download: Basalt's own button (Qwen4), and a start (its own `model`).
    const setupBasaltIn = async (progress, model) => saveSetup(await basaltSetupMod.setup(
        { hw, storageDir: config.storage && config.storage.dir, farmDir: storageMod.FARM_DIR, model }, basaltDeps(progress)));

    // Basalt's models and settings from the panel (BASALT_SETTINGS_PLAN, approved 2026-12-21; the owner the same day:
    // "In basalt we need to be able to have button to switch models"). The library is capacity/basalt.json's `models`:
    // a model's pack downloads beside the one Basalt serves (the download slot: the farm keeps serving), Serve switches
    // to it with that model's own settings for this GPU, Update Basalt brings the release its newer models need, and
    // Apply changes the window, the seats and pictures. Serve and Apply restart Basalt once (its pack loads: a minute
    // or two), the gate answering "starting" meanwhile; settings that do not start are put back and started again.
    const basaltModelsDir = () => pathMod.dirname(config.external.basalt.pack);
    const basaltDeps = (progress) => ({
        download: ollama.downloadGguf, extract: llamacpp.extract, sha256File: storageMod.sha256File,
        freeBytes: storageMod.freeBytes, resolvePython, basalt: basaltMod, say: (t, pct) => progress(t, pct),
    });
    const sizeIs = (p, bytes) => { try { return fsMod.statSync(p).size === bytes; } catch { return false; } };
    function basaltModelById(id) {
        return basaltSetupMod.LIBRARY.find((m) => m.id === id && !m.hidden) || null;
    }
    // The panel's list: the library's models for this GPU, what each needs, and the one Basalt serves.
    function basaltLibraryView() {
        const b = config.external.basalt;
        if (!b) return null;
        const kind = basaltSetupMod.kindOf(hw);
        const cur = basaltSetupMod.modelOfPack(b.pack);
        return basaltSetupMod.LIBRARY.filter((m) => !m.hidden).map((m) => {
            const pack = basaltSetupMod.modelPack(m, hw);
            return {
                id: m.id, name: m.name, maker: m.maker, licence: m.licence, pack: pack.label, gb: Math.round(pack.bytes / 1e9),
                onDisk: sizeIs(pathMod.join(basaltModelsDir(), pack.file), pack.bytes),
                current: !!(cur && cur.id === m.id), runs: basaltSetupMod.runsModel(b.root, m), minVersion: m.minVersion,
                seats: m.engine.seats[kind], window: m.engine.window,
                headline: m.recommend.headline, people: m.recommend.people[kind] || null, goodFor: m.recommend.goodFor, watch: m.recommend.watch,
            };
        });
    }
    // Stop Basalt if it serves, write the settings (memory and file), start it again with them and tell the proxy its
    // new key; settings that do not start are put back (file too) and started again. Inside a job.
    async function applyBasalt(patch, progress, said) {
        const keys = Object.keys(patch);
        const before = { ...config.external, basalt: { ...config.external.basalt } };
        const save = (from) => persist('external', Object.fromEntries(keys.map((k) => [k, k === 'basalt' ? { ...from.basalt } : from[k]])));
        const serving = engineOf(config) === 'external' && !!config.external.basalt;
        if (serving) { progress('stopping Basalt', null); await stopBasalt(); }
        Object.assign(config.external, patch, patch.basalt ? { basalt: { ...before.basalt, ...patch.basalt } } : {});
        const warn = save(config.external);
        if (!serving) { if (beacon) beacon.kick(); return { ok: true, message: `Saved${warn || ''}: Basalt starts with them when it serves (Serve with Basalt).` }; }
        const r = await startBasalt(progress);
        if (r.ok) {
            progress('the proxy learns Basalt\'s new key', null);
            const p = await restartProxy();
            if (beacon) beacon.kick();
            return p ? { ok: true, message: `${said}${warn || ''}.` } : { ok: false, error: `${said}, but the proxy did not come back: see the farm log.` };
        }
        Object.assign(config.external, before);
        save(before);
        progress('putting the previous settings back', null);
        const back = await startBasalt(progress);
        await restartProxy();
        if (beacon) beacon.kick();
        return { ok: false, error: `${r.message} The previous settings are back${back.ok ? ' and Basalt serves with them' : ', and Basalt did not start with them either: see the farm log'}.` };
    }
    function basaltDownloadModel(id) {
        const b = config.external.basalt;
        if (!b) return { ok: false, error: 'Basalt is not set up on this farm.' };
        const m = basaltModelById(id);
        if (!m) return { ok: false, error: 'Pick a model of the list.' };
        const pack = basaltSetupMod.modelPack(m, hw);
        if (sizeIs(pathMod.join(basaltModelsDir(), pack.file), pack.bytes)) return { ok: true, already: true, message: `${m.name} is already on this computer: press Serve.` };
        return runDownload('basalt', `Downloading ${m.name} (${Math.round(pack.bytes / 1e9)} GB)`, async (progress) => {
            await basaltSetupMod.ensurePack(pack, basaltModelsDir(), basaltDeps(progress));
            return { ok: true, message: `${m.name} is downloaded and checked: press Serve to switch to it.` };
        });
    }
    function basaltServeModel(id) {
        const b = config.external.basalt;
        if (!b) return { ok: false, error: 'Basalt is not set up on this farm.' };
        const m = basaltModelById(id);
        if (!m) return { ok: false, error: 'Pick a model of the list.' };
        if (!basaltSetupMod.runsModel(b.root, m)) return { ok: false, error: `${m.name} needs Basalt ${m.minVersion} or later: press Update Basalt first.` };
        const pack = basaltSetupMod.modelPack(m, hw);
        const packPath = pathMod.join(basaltModelsDir(), pack.file);
        // The model it serves, with Basalt down (it stopped by itself twice): Start, with the settings it has.
        const cur = basaltSetupMod.modelOfPack(b.pack);
        if (cur && cur.id === m.id) {
            if (basaltChild || basaltState.starting) return { ok: true, already: true, message: `Basalt already serves ${m.name}.` };
            if (engineOf(config) !== 'external') return { ok: false, error: 'Basalt is not this farm\'s engine now: Serve with Basalt switches to it.' };
            return runJob('engine', `Starting Basalt (${m.name})`, (progress) => basaltAgain(m, progress));
        }
        if (!sizeIs(packPath, pack.bytes)) return { ok: false, error: `Download ${m.name} first.` };
        return runJob('engine', `Switching Basalt to ${m.name}`, (progress) => applyBasalt(basaltBlock(m), progress, `Basalt serves ${m.name}`));
    }
    // The settings that serve `m` with this farm's Basalt, or with the release at `root` (a start whose model is newer).
    function basaltBlock(m, root = config.external.basalt.root) {
        const { port, cudaBin } = config.external.basalt;
        const block = basaltSetupMod.modelBlock(m, hw, root, pathMod.join(basaltModelsDir(), basaltSetupMod.modelPack(m, hw).file), port);
        block.basalt.cudaBin = cudaBin;
        return block;
    }
    // Basalt, this farm's engine but stopped, started again with the settings it has. Inside a job.
    async function basaltAgain(m, progress) {
        const r = await startBasalt(progress);
        if (!r.ok) return { ok: false, error: r.message };
        if (!(await restartProxy())) return { ok: false, error: 'Basalt started, but the proxy did not come back: see the farm log.' };
        if (beacon) beacon.kick();
        return { ok: true, message: `Basalt serves ${m.name} again.` };
    }
    function basaltUpdate() {
        const b = config.external.basalt;
        if (!b) return { ok: false, error: 'Basalt is not set up on this farm.' };
        const want = basaltSetupMod.versionOf(basaltSetupMod.VERSION);
        if (basaltSetupMod.versionOf(b.root) === want) return { ok: true, already: true, message: `This farm already has Basalt ${want}.` };
        if (!basaltSetupMod.assetFor()) return { ok: false, error: `Basalt has no build for this computer (${process.platform} ${process.arch}).` };
        return runDownload('basalt', `Updating Basalt to ${basaltSetupMod.VERSION}`, async (progress) => {
            const root = await basaltSetupMod.ensureRelease({ dir: pathMod.dirname(b.root) }, basaltDeps(progress));
            config.external.basalt = { ...config.external.basalt, root };
            const warn = persist('external', { basalt: { ...config.external.basalt } });
            return { ok: true, message: `Basalt ${want} is ready${warn || ''}. It is used from Basalt's next start: Serve on another model, a change Applied to its settings, or the farm's next start (close the Farm app and open it). The old folder is kept.` };
        });
    }
    function basaltSettings(body) {
        const b = config.external.basalt;
        if (!b) return { ok: false, error: 'Basalt is not set up on this farm.' };
        const r = basaltSetupMod.settingsPatch(body, config.external, basaltSetupMod.modelOfPack(b.pack));
        if (r.error) return { ok: false, error: r.error };
        if (r.same) return { ok: true, already: true, message: 'Nothing to change.' };
        const { contextLength: ctx, parallel: seats, vision } = r.patch;
        return runJob('engine', 'Applying Basalt\'s settings', (progress) => applyBasalt(r.patch, progress,
            `Basalt restarted: ${Math.round(ctx / 1024)}k tokens each, ${seats} at once, pictures ${vision ? 'on' : 'off'}`));
    }

    // Before vLLM or llama.cpp starts, every model loaded on a local Ollama leaves the GPU (a switch from Ollama
    // leaves its default loaded with keep_alive -1), then the free memory is read until it stops rising
    // (measureVramFreeGb). Document reading reloads its model on demand, in the memory kept for it.
    async function evictOllama(progress = () => {}) {
        let n = 0;
        for (const h of (oll.reachable || []).filter(isLocalHost)) {
            for (const m of await ollama.psModels(h)) { if (await ollama.evictModel(h, m.name)) n++; }
        }
        if (!n) return;
        progress('freeing the GPU memory Ollama used', null);
        await measureVramFreeGb();
    }

    // ---- vLLM, run by the farm: the lifecycle (docs/archive/plans/VLLM_MANAGED_PLAN.md §1.5, §5) --------------------------
    // vllm.js runs the scripts and decides; this is the glue. Health by phase (§1.5): a PLANNED start (boot, Start,
    // switch, Apply) keeps the farm healthy and says busy, and the gate answers "starting" (clients keep their farm
    // instead of scattering to slower ones); only an unplanned death, the operator's Stop and the memory guard
    // make the farm unhealthy, so clients fail over.
    let liveReady = false;   // liveHealth exists (it is built once the proxy is up)
    const vllmAlive = (ms = 3000) => vllmMod.answers(vllmMod.baseUrl(config), ms);
    const vllmReady = () => engineOf(config) === 'vllm' && vllmState.phase === 'ready';
    function setVllmPhase(phase, text = null, percent = null) {
        vllmState.phase = phase; vllmState.text = text; vllmState.percent = percent; vllmState.misses = 0;
    }
    function setEngineUp(v) {
        if (liveReady) liveHealth.engineUp = v;
        kickBox.fn();
    }
    async function checkVllm() {
        if (!hostGpu.name) Object.assign(hostGpu, vllmMod.hostGpuOf(await detectHardware()));   // nvidia-smi slow at boot
        vllmProbe = await vllmMod.probe(config, { hostGpu });
        const t = vllmMod.targetOf(config, vllmProbe);
        if (t) vllmTarget = t;
        // The farm's folder is the source of truth (owner, 2026-10-12): with one chosen, the model folders in vLLM's hf/
        // are its list (a folder dropped in joins it, one deleted leaves it).
        if (config.storage.dir && !storageMod.missingText() && vllmProbe && vllmProbe.st) {
            const s = vllmMod.syncFolderEntries(config.vllm.library || [], vllmProbe.st, { keepId: config.vllm.model });
            if (s.changed) { config.vllm.library = s.library; persist('vllm', { library: s.library }); }
        }
        return vllmProbe;
    }
    // Keep a server that runs with these settings (D9): what it was launched with becomes this run's numbers.
    function adoptVllm(resolved) {
        const v = config.vllm;
        v.parallelResolved = resolved.seats; v.maxNumSeqsResolved = resolved.maxNumSeqs; v.kvResolvedGib = resolved.kvGib;
        vllmState.launchSettings = { ...vllmMod.settingsOf(config, vllmTarget.root), kvGib: resolved.kvGib, maxNumSeqs: resolved.maxNumSeqs, seats: resolved.seats };
        vllmState.adopted = true; vllmState.startedAt = Date.now();
        setVllmPhase('ready');
    }
    function enterGuard(line, message = null) {
        vllmState.guardLine = line || null;
        const msg = message || vllmMod.explainFailure(3, line || '');
        setVllmPhase('guard', msg);
        setEngineUp(false);
        log.err(msg);
    }
    // The serve.sh the farm spawned: its end while vLLM is ready is a crash (a start reads it itself, in waitReady).
    function watchVllmChild(child) {
        child.once('exit', (code) => {
            if (vllmChild !== child) return;   // stopped on purpose (stopVllmProcess nulls it first), or replaced
            vllmChild = null;
            if (vllmState.phase !== 'ready') return;
            if (code === 3) return enterGuard(null);
            onVllmDown('it shut down by itself', `status ${code}`);
        });
    }
    // Stop vLLM (vllm.stop: stop.sh, until nothing runs and the port is quiet). `portWait: false` when what answers
    // on the port is known to be another program's (it held the port before vLLM could): only this root counts.
    // → {ok, error}.
    async function stopVllmProcess({ portWait = true } = {}) {
        if (!vllmTarget) return { ok: true, error: null };
        const child = vllmChild;
        vllmChild = null;   // identity guard first: this exit is not a crash
        const r = await vllmMod.stop(vllmTarget, { alive: portWait ? () => vllmAlive(2000) : null });
        if (!r.ok && child && child.exitCode === null && child.signalCode === null) vllmChild = child;   // still ours
        return r;
    }

    // Start vLLM with the current settings (§5.2), each step refusing with its reason before anything is stopped
    // where it can. `waitOnly`: a start found in progress at boot, waited for without spawning. → {ok, message,
    // code, cancelled}.
    async function startVllm(progress = () => {}, { isCancelled = () => false, phase = 'starting', waitOnly = false, gate = null } = {}) {
        // Never while the farm stops (a `lol down` met in the middle of an Apply): a vLLM spawned now would outlive it.
        const quitting = () => (stopping ? { ok: false, message: 'The farm is stopping.' } : null);
        if (quitting()) return quitting();
        const dl = jobs.downloading();
        if (dl && dl.kind === 'install') return { ok: false, message: 'vLLM is being installed: wait for it, or stop it.' };
        const say = (text, pct = null) => { setVllmPhase(phase, text, pct); progress(text, pct); };
        vllmState.adopted = false; vllmState.poolTokens = null; vllmState.peopleFit = null; vllmState.weightsGib = null;
        let plan = null; let child = null; let fromByte = 0;
        // Ollama's loaded models leave the GPU first, for a start found in progress too (a farm that crashed while
        // vLLM started, a take-over of one still starting): a fallback before it left Ollama's default loaded for good.
        await evictOllama(say);
        if (!waitOnly) {
            say('checking this computer');
            await checkVllm();
            if (vllmProbe.st && vllmProbe.st.running) {
                const st = vllmProbe.st;
                const a = vllmMod.adoptable(config, st.running, { unified: vllmMod.memOf(st).unified, gpuName: st.gpu && st.gpu.name, root: vllmTarget.root, vllmVersion: vllmMod.installedVersion(st, vllmTarget.root) });
                // Already running with these settings, ready and answering (a check that missed it at boot): kept.
                if (vllmMod.keepRunning({ running: st.running, adopt: a, answers: await vllmAlive(3000) })) {
                    adoptVllm(a.resolved);
                    vllmBootError = null;
                    if (liveReady) liveHealth.engineFallbackReason = null;
                    setEngineUp(true);
                    log.ok(`vLLM is already running from ${vllmTarget.root} with these settings: kept running (${vllmMod.peopleAtOnce(config.vllm.parallelResolved)}).`);
                    return { ok: true };
                }
                say('stopping the vLLM that runs now, to start it again');
                const s = await stopVllmProcess();
                if (!s.ok) return { ok: false, message: s.error };
                await checkVllm();
            }
            // Automatic memory is sized against what is free now: a vLLM stopped a moment ago (an Apply, a restart, a
            // Start after Stop) can still be handing its memory back, under WSL most. Read until it stops rising.
            if (config.vllm.kvCacheGib === 'auto' && vllmProbe.st) {
                let first = true;
                await untilSteady(async () => {
                    if (!first) await checkVllm();
                    first = false;
                    const m = vllmProbe.st && vllmMod.memOf(vllmProbe.st);
                    return m ? (m.unified ? m.memAvailableGib : m.freeGib) : null;
                }, { gapMs: 1500 });
            }
            const pr = vllmMod.problemsFrom({ ...vllmProbe, installKind: dl ? dl.kind : null }, config);
            if (pr.problems.length || !vllmTarget) return { ok: false, message: pr.problems[0] || 'This computer did not answer the check.' };
            if (isCancelled()) return { ok: false, cancelled: true };
            plan = vllmMod.planFor(config, vllmProbe.st, vllmMod.memOf(vllmProbe.st), pluginReserves());
            if (!plan.ok) return { ok: false, message: plan.reason };
            // Nothing of this root runs now (stopped just above), so whatever answers on the port is another program's:
            // serve.sh's relay could not listen, and the start must not take that server's answers for its own.
            if (await vllmAlive(2000)) {
                return { ok: false, portIsOthers: true, message: vllmMod.explainFailure(1, ['relay could not listen'], { root: vllmTarget.root, port: config.vllm.port }) };
            }
            if (!config.vllm.root) { config.vllm.root = plan.root; persist('vllm', { root: plan.root }); }   // used once: remembered
            if (quitting()) return quitting();
            log.step(`vLLM: starting ${plan.entry.label} from ${plan.root} — ${vllmMod.peopleAtOnce(plan.seats)}, ${plan.kvGib} GB for conversations …`);
            say('starting vLLM');
            ({ child, fromByte } = await vllmMod.start(vllmTarget, plan));
            vllmChild = child;
            watchVllmChild(child);
        } else {
            say('starting vLLM');
            fromByte = Math.max(0, (await vllmMod.readLog(vllmTarget, { fromByte: 0, maxBytes: 1 })).size - 256 * 1024);
        }
        const r = await vllmMod.waitReady(vllmTarget, {
            child, fromByte, isCancelled,
            alive: () => vllmAlive(3000),
            isDead: async () => { const s = await vllmMod.status(vllmTarget); return !!(s.st && !s.st.running); },
            isReady: async () => { const s = await vllmMod.status(vllmTarget); return !!(s.st && s.st.running && s.st.running.ready); },
            onPhase: (p) => {
                if (p.poolTokens != null) vllmState.poolTokens = p.poolTokens;
                if (p.peopleFit != null) vllmState.peopleFit = p.peopleFit;
                if (p.weightsGib != null) vllmState.weightsGib = p.weightsGib;
                if (p.key && p.key !== 'exited' && p.key !== 'ready') say(p.text, p.percent);
            },
            onLine: log.childPrefix('vllm'),
        });
        if (gate) await gate;   // a start that began before the farm was public: what follows needs the farm whole
        if (!r.ok) {
            if (r.cancelled || isCancelled()) {   // a Stop whose stop ended the child before waitReady looked again
                // A stop in the first second can come before serve.sh wrote its group: stop until the child is gone.
                for (let i = 0; i < 4 && child && child.exitCode === null && child.signalCode === null; i++) {
                    await stopVllmProcess();
                    await sleepMs(2000);
                }
                return { ok: false, cancelled: true };
            }
            for (const l of r.lines.filter((x) => /\bERROR\b|Error\b|Traceback|\[guard\]/.test(x)).slice(-6)) log.childPrefix('vllm')(l);
            // serve.sh's relay could not listen: another program held the port, and still answers there.
            const portIsOthers = r.lines.some((l) => /relay could not listen/.test(l));
            if (r.code !== 3) await stopVllmProcess({ portWait: !portIsOthers });   // nothing half-alive keeps the GPU (the guard stopped it already)
            const after = (await checkVllm()).st;
            const otherGpuGb = after && after.gpu && after.gpu.totalGib != null && after.gpu.freeGib != null ? after.gpu.totalGib - after.gpu.freeGib : null;
            return {
                ok: false, code: r.code, portIsOthers, ran: true,
                message: vllmMod.explainFailure(r.code, r.lines, { root: vllmTarget.root, port: config.vllm.port, label: (vllmMod.vllmEntry(config) || {}).label, otherGpuGb }),
            };
        }
        if (waitOnly) {
            const st = (await checkVllm()).st;
            const a = st && st.running ? vllmMod.adoptable(config, st.running, { unified: vllmMod.memOf(st).unified, gpuName: st.gpu && st.gpu.name, root: vllmTarget.root, vllmVersion: vllmMod.installedVersion(st, vllmTarget.root) }) : null;
            if (!a || !a.resolved) return { ok: false, message: 'vLLM was starting, but the farm could not read its settings. Press Start vLLM.' };
            const fit = vllmState.peopleFit;
            adoptVllm(a.resolved);
            vllmState.peopleFit = fit;
        } else {
            const v = config.vllm;
            v.parallelResolved = plan.seats; v.maxNumSeqsResolved = plan.maxNumSeqs; v.kvResolvedGib = plan.kvGib;
            vllmState.launchSettings = { ...plan.settings, kvGib: plan.kvGib, maxNumSeqs: plan.maxNumSeqs, seats: plan.seats };
            if (vllmState.peopleFit == null) vllmState.peopleFit = plan.peopleFit;
            vllmState.startedAt = Date.now();
            setVllmPhase('ready');
        }
        vllmBootError = null;
        if (liveReady) liveHealth.engineFallbackReason = null;
        setEngineUp(true);
        log.ok(`vLLM is ready on :${config.vllm.port} — ${vllmMod.peopleAtOnce(config.vllm.parallelResolved)}${vllmState.peopleFit != null ? `, room for ${vllmState.peopleFit} whole conversations` : ''}.`);
        return { ok: true };
    }

    // vLLM could not serve and did not stop either: what the panel says. Ollama never loads beside it.
    function vllmStuckText(reason, error) {
        const bare = (s) => String(s || '').trim().replace(/[.\s]+$/, '');
        return `${bare(reason)}. The farm could not stop what is left of it (${bare(error)}), so it does not start Ollama beside it: press Start vLLM to try again, or switch to another engine.`;
    }

    // vLLM failed for good this run: Ollama serves (in memory only, under vLLM's name; the file keeps vLLM, so
    // the next farm start tries again), with the reason on the panel.
    // The farm says healthy again only once LiteLLM routes to Ollama: a client told "healthy" earlier would get the
    // gate's 502 while the proxy restarts (found by the lifecycle test).
    // vLLM is stopped FIRST: one that does not stop keeps the farm on vLLM, stopped and saying why, rather than
    // loading Ollama's model beside it (two engines on one GPU). `portIsOthers`: the start found another program
    // on vLLM's port, which keeps answering there and is not vLLM. `ran`: vLLM ran (its log says more about `reason`),
    // as opposed to a start that stopped at its check. → true when Ollama serves now.
    async function fallbackToOllama(reason, { portIsOthers = false, ran = false } = {}) {
        if (stopping) return false;   // the farm stops: nothing loads into Ollama on its way out
        setEngineUp(false);
        const s = await stopVllmProcess({ portWait: !portIsOthers });
        if (!s.ok) {
            const text = vllmStuckText(reason, s.error);
            log.err(`vLLM: ${text}`);
            setVllmPhase('stopped', text);
            writeRuntimeState();
            return false;
        }
        vllmBootError = reason; vllmBootErrorRan = ran;
        log.warn(`vLLM: ${reason} Serving with Ollama for now.`);
        logFallbackNames(engineFallback(config, 'vllm'));
        await resolveOllamaContext();
        await restartProxy();
        await refreshOcrModel();
        setVllmPhase('failed', reason);
        if (liveReady) liveHealth.engineFallbackReason = reason;
        setEngineUp(null);
        writeRuntimeState();
        return true;
    }

    // A start as the job everyone sees ("Starting vLLM"); Stop cancels it. A failure falls back to Ollama, except
    // the memory guard's (never restarted, never a fallback: the operator frees memory and presses Start).
    /** Writes LiteLLM's routing for the config as it is now; true when that changed the file LiteLLM was started with. */
    function routingChanged() {
        const read = () => { try { return fsMod.readFileSync(yamlPath, 'utf8'); } catch { return ''; } };
        const before = read();
        writeLitellmConfig(config, yamlPath, peers);
        return read() !== before;
    }
    function startVllmJob(label, { phase = 'starting', waitOnly = false, gate = null } = {}) {
        if (phase === 'starting') setVllmPhase('starting', 'starting vLLM');
        return runJob('engine', label, async (progress, ctl) => {
            const r = await startVllm(progress, { isCancelled: ctl.cancelled, phase, waitOnly, gate });
            if (gate) await gate;   // FARM_START step 1: the fallback and the proxy exist once the farm is public
            if (bootAborted) return { ok: false, error: 'The farm did not start, so vLLM was stopped.' };
            if (r.ok) {
                // A model or alias chosen while vLLM was stopped was only saved ("Saved, for the next start of vLLM"):
                // LiteLLM still routed to the old name, and every chat got a 404 (2026-11-14, Stop → Use this → Start).
                if (routingChanged()) {
                    progress('reloading routing', null);
                    if (!(await restartProxy())) return { ok: false, error: 'vLLM is ready, but the proxy did not come back.' };
                }
                return { ok: true, message: 'vLLM is ready.' };
            }
            if (r.cancelled) {
                setVllmPhase('stopped');
                setEngineUp(false);
                return { ok: false, error: 'Stopped. vLLM is not running: press Start vLLM.' };
            }
            if (r.code === 3) { enterGuard(null, r.message); return { ok: false, error: r.message }; }
            if (!(await fallbackToOllama(`vLLM could not start: ${r.message}`, { portIsOthers: !!r.portIsOthers, ran: !!r.ran }))) return { ok: false, error: vllmState.text };
            return { ok: false, error: `vLLM could not start: ${r.message} The farm serves with Ollama for now.` };
        // A start can sit minutes on one phase (its GPU kernels, after an install or an update): the panel says that a
        // stuck one ends by itself (src/vllm.js, `waitReady`'s stall rule), so nobody stops one a minute from ready
        // (2026-11-23).
        }, { cancel: () => stopVllmProcess(), note: 'If vLLM writes nothing for 10 minutes, the farm stops it by itself.' });
    }

    // vLLM stopped answering, or its process ended (§5.7): look before acting. A server that is running and ready
    // and whose port answers was only slow; the memory guard's stop is never undone; otherwise ONE restart, and a
    // second stop within 5 minutes falls back to Ollama. In serialize, which downloads never hold. `why` is said to
    // the operator, in plain words (the fallback's reason); `detail` goes to the farm's log only.
    // A `lol down` from another shell (the Farm app's Quit) clears the runtime file, then stops vLLM: that stop is
    // not a crash to restart (a restarted vLLM would outlive the Quit), so the farm stops as it was asked.
    let vllmDownRunning = false;
    const downAsked = () => {
        if (!wroteRecord || recordMine()) return false;
        log.info('The runtime file of this farm is gone (`lol down`, or the Farm app took over): this farm stops too.');
        shutdown('lol down');
        return true;
    };
    function onVllmDown(why, detail = null) {
        if (stopping || vllmDownRunning || engineOf(config) !== 'vllm') return;
        if (downAsked()) return;
        vllmDownRunning = true;
        log.err(`vLLM stopped answering: ${why}${detail ? ` (${detail})` : ''}.`);
        setVllmPhase('down');
        setEngineUp(false);
        serialize(async () => {
            if (stopping || engineOf(config) !== 'vllm' || vllmState.phase !== 'down') return;   // handled meanwhile
            if (downAsked()) return;
            const st = vllmTarget ? (await vllmMod.status(vllmTarget)).st : null;
            const decision = vllmMod.downDecision({
                guard: !!(st && st.guardLine), running: !!(st && st.running), ready: !!(st && st.running && st.running.ready),
                portAnswers: await vllmAlive(15000), lastRestartAt: vllmState.lastRestartAt,
            });
            if (decision === 'none') {
                log.info('vLLM was only slow: it runs and answers, nothing to do.');
                setVllmPhase('ready');
                setEngineUp(true);
            } else if (decision === 'guard') enterGuard(st.guardLine);
            else if (decision === 'fallback') await fallbackToOllama(`vLLM stopped working twice in 5 minutes (the second time, ${why}).`, { ran: true });
            else {
                vllmState.lastRestartAt = Date.now();
                const r = startVllmJob('Restarting vLLM after it stopped unexpectedly', { phase: 'restarting' });
                if (!r.ok) log.warn(`vLLM restarts once the farm is free: ${r.error}`);   // the watch tries again
            }
        }).finally(() => { vllmDownRunning = false; });
    }

    // Every 10 s while vLLM is ready and no job of its own runs: three misses in a row (10 s each, asked again at
    // once after a miss) and onVllmDown looks. A server that stays down while such a job held the farm is looked at
    // again after. Any other job (an Ollama download, a password) does not hide a vLLM that died: the farm says so
    // at once and clients go elsewhere; its restart (in serialize) waits for that job.
    const vllmJobRunning = () => busy() && ['engine', 'backend', 'settings'].includes((jobs.jobView() || {}).kind);
    function watchVllm(delayMs = 10000) {
        const t = setTimeout(async () => {
            if (stopping) return;
            let next = 10000;
            try {
                if (engineOf(config) === 'vllm' && !vllmJobRunning()) {
                    if (vllmState.phase === 'ready') {
                        if (await vllmAlive(10000)) vllmState.misses = 0;
                        else if (vllmState.phase === 'ready' && ++vllmState.misses >= 3) onVllmDown('it stopped answering for 30 seconds');
                        else if (vllmState.phase === 'ready') next = 0;
                    } else if (vllmState.phase === 'down' && !vllmDownRunning) onVllmDown('it still did not answer');
                }
            } catch { /* never throw from a timer */ }
            watchVllm(next);
        }, delayMs);
        if (t.unref) t.unref();
    }

    // Document reading follows the engine (§1.4): a change of its model restarts that plugin.
    async function refreshOcrModel() {
        const svc = svcById.ocr;
        if (!config.ocr.enabled || !svc || !svc.pid || !svc.ctx) return;
        const want = resolveOcrModel(config, ocrInstalled); const { offCard } = svc.desc.makeCtx(config, pluginRuntime);
        if (svc.ctx.model === want && !!svc.ctx.offCard === offCard) return;
        log.step(`Document reading now uses ${want}${offCard ? ', in the computer\'s memory' : ''} …`);
        const was = svc.ctx;
        await bringDown(svc);
        // Ollama keeps a model on the card for some minutes after the last page: out at once, for the room was asked now.
        if (offCard && !was.offCard) await ollama.evictModel(new URL(was.ollamaUrl).origin, was.model);
        await bringUp(svc);
        writeRuntimeState();
    }

    // What the farm's vLLM target is in the runtime file, so `lol down` from another shell stops it and the next
    // `lol up` finds a vLLM left running (the orphan rule): while vLLM is the engine, or a download runs (recorded
    // again once it ends). `serving` says which: only the vLLM this farm serves with is the farm's to stop; a download
    // into a root someone else's vLLM runs from (an external server's, before the take-over) stops the download only.
    const vllmRuntime = () => {
        const serving = engineOf(config) === 'vllm';
        const d = jobs.downloading();   // vLLM's own install or download (never a move of the models)
        return (serving || (d && (d.kind === 'install' || d.kind === 'download'))) && vllmTarget
            ? { platform: vllmTarget.platform, distro: vllmTarget.distro, root: vllmTarget.root, port: vllmTarget.port, serving } : null;
    };

    // 2b. llama.cpp backend (the default). Runs INSTEAD of Ollama for its alias —
    //     LiteLLM skips the Ollama deployments for that model_name — because it is the
    //     only way to get speculative decoding on a 12 GB card (see LlamacppSchema).
    //     The client is unaffected: llama-server is OpenAI-compatible behind LiteLLM.
    process.on('SIGINT', () => shutdown('SIGINT'));
    process.on('SIGTERM', () => shutdown('SIGTERM'));
    if (engineOf(config) === 'llamacpp') {   // the engine that serves, never a flag left on beside another
        const r = await startLlamacpp((what, pct) => {
            if (pct == null) log.step(`llama.cpp: ${what} …`);
            else process.stdout.write(`\r${log.paint.grey('[llama.cpp]')} ${what} ${pct}%   `);
        });
        process.stdout.write('');
        if (!r.ok) {
            // Do NOT exit. A farm that dies because its accelerator failed serves
            // nobody; one that falls back to Ollama serves everyone, slower, and
            // says why (the panel shows this reason at its top, under Serving). In-memory
            // only — the operator's config keeps llamacpp.enabled, so the next boot
            // retries (a transient download failure heals itself).
            llamacppBootError = r.message;
            log.err(`llama.cpp backend: ${r.message}`);
            log.warn('Falling back to the OLLAMA engine for this run.');
            logFallbackNames(engineFallback(config, 'llamacpp'));
            await stopLlamacpp();
        }
    }

    // 2b-bis. Basalt, when it is the engine (external.basalt): started and waited for here, before the routing is written
    //     with its key. Like a failed llama.cpp boot, a Basalt that cannot start serves with Ollama for this run and says why.
    //     Strata (STRATA_ENGINE_PLAN) the same. One a crashed farm left running while another engine is chosen is stopped:
    //     two engines would share the card.
    if (config.external.strata && engineOf(config) !== 'external' && await strataMod.healthy(config.external.strata, 1500)) await stopStrata();
    if (engineOf(config) === 'external' && (config.external.basalt || config.external.strata)) {
        const r = config.external.strata ? await startStrata((what) => log.step(`${what} …`)) : await startBasalt((what) => log.step(`Basalt: ${what} …`));
        if (r.ok) {
            if (config.llamacpp.enabled) { log.info('llama.cpp stands down — one engine at a time.'); config.llamacpp.enabled = false; }
        } else {
            if (config.external.strata) strataState.bootError = r.message;   // its section says it
            externalBootError = `${r.message} Serving with the built-in engine instead.`;
            log.warn(externalBootError);
            logFallbackNames(engineFallback(config, 'external'));
        }
    }
    // A signal, or a `lol down` (it ended the engine and took the record), while the engine started: this start ends here.
    if (stopping || downAsked()) return 0;

    // 2c. Ollama-engine context: with llama.cpp serving, no local Ollama is routed,
    //     so sizing would probe (and load a model) for nothing. When Ollama IS the
    //     engine — configured, unsupported platform, or boot fallback — resolve
    //     'auto' BEFORE the routing is generated so num_ctx carries the real number.
    if (ollamaServes(config)) {
        await resolveOllamaContext((what) => log.step(`Context: ${what} …`));
    }

    // 3. (Coordinator) discover peer farms, then generate the LiteLLM config —
    //    routing is derived from local Ollama hosts + any aggregated peers.
    const peers = coordinator ? await discoverPeers(config) : [];
    if (coordinator) {
        if (peers.length) log.ok(`Coordinator: aggregating ${peers.length} peer farm(s) — ${peers.map((p) => p.name || p.host).join(', ')}`);
        else log.warn('Coordinator: no peer farms found — serving local only. Start the peers first, then re-run to include them.');
    }
    // FARM_START step 1 (`vllmEarly`): vLLM's start from here, beside LiteLLM, the plugins and the panel. Not with speech
    // output on: Kokoro loads on the GPU after this point and nothing reserves it, so that farm starts vLLM where it always
    // did. ponytail: a reserve for Kokoro, as speech to text has, would let it start early too.
    if ((vllmBootJob === 'start' || vllmBootJob === 'restart') && !(config.tts && config.tts.enabled)) {
        vllmEarly = true;
        log.step('vLLM: starting now, beside the farm\'s other services …');
        startVllmJob('Starting vLLM', { gate: bootPublic });
    }
    // Which catalog models take images, as the farm's Ollama says (D-F4; litellm.js `noteCapabilities`): before every
    // routing write that restarts LiteLLM, so a model pulled later is learned too. A model with an explicit `vision` in
    // the file is not asked; one Ollama cannot show (not pulled, or no answer) keeps the name pattern's answer.
    async function learnVision() {
        const host = config.ollama.hosts[0];
        if (!host) return;
        // In parallel, 3 s at most: an Ollama that does not answer costs the boot 3 s, not 3 s a model.
        await Promise.all((config.models || []).filter((m) => m && m.id && typeof m.vision !== 'boolean').map(async (m) => {
            const meta = await ollama.showModel(host, m.id, 3000).catch(() => null);
            if (meta) noteCapabilities(m.id, meta.capabilities);
        }));
    }
    await learnVision();
    const yamlPath = writeLitellmConfig(config, undefined, peers);
    const backends = config.ollama.hosts.length + peers.length;
    // Name the engine that is actually routed: with llama.cpp or an external
    // server serving, the Ollama catalog is standby and contributes no deployment.
    const routedWhat = {
        external: `external ${config.external.baseUrl}`,
        vllm: `vLLM :${config.vllm.port}`,
        llamacpp: `llama.cpp :${config.llamacpp.port}`,
    }[engineOf(config)] || `${config.models.length} model × ${config.ollama.hosts.length} host`;
    log.ok(`Generated LiteLLM routing → ${log.paint.grey(yamlPath)} (${routedWhat}${peers.length ? ` + ${peers.length} peer` : ''})`);
    if (ollamaServes(config)) {
        const def = servedEntries(config).find((e) => e.isDefault);
        if (def && def.servedName !== def.underlying) {
            log.ok(`Model alias: clients see ${log.paint.bold(`"${def.servedName}"`)} → ${log.paint.bold(def.underlying)} (switch the model anytime without breaking chats)`);
        }
    }

    // 4. Start + health-wait the proxy. With the seat gate on (default), the
    // public proxy.port is the farm's OWN listener (src/seats.js) and LiteLLM
    // binds loopback-only one port up — that puts the farm's Node process in
    // the serving path, which is the only place "idle people don't hold seats"
    // can actually be ENFORCED (presence pings can't block anything). Gate off
    // → LiteLLM binds the public port directly, exactly as before.
    const seatGateOn = config.proxy.seatGate !== false;
    const internalPort = seatGateOn ? (config.proxy.internalPort || config.proxy.port + 1) : config.proxy.port;
    const litellmBind = seatGateOn ? { port: internalPort, host: '127.0.0.1' } : {};
    // baseUrl is the farm's OWN LiteLLM check path — always talk to LiteLLM
    // directly, not through the gate (health checks must not consume seats and
    // must see LiteLLM itself, not the gate's 502 while it restarts).
    const baseUrl = `http://127.0.0.1:${internalPort}`;
    log.step(`Starting LiteLLM proxy on ${config.proxy.host}:${config.proxy.port} …${seatGateOn ? log.paint.grey(` (seat gate on — LiteLLM on loopback :${internalPort})`) : ''}`);
    // The gate is also what keeps LiteLLM's pass-through routes (/vllm/…, /azure/…) off the LAN: with an
    // external engine on hosted_vllm/ they reach the server with no seat and no password check of ours.
    if (!seatGateOn && config.external && config.external.enabled) {
        log.warn('proxy.seatGate is false with an external engine: LiteLLM answers the LAN directly, and its pass-through routes (/vllm/…) reach the engine unfiltered. Keep the seat gate on unless this LAN is yours alone.');
    }
    child = spawnLitellm(config, yamlPath, litellmBind);
    recordRuntime();
    let restartingProxy = false;   // true while restartProxy() deliberately bounces LiteLLM
    const wireProxyIo = (c) => {
        c.stdout.on('data', log.childPrefix('litellm'));
        c.stderr.on('data', log.childPrefix('litellm'));
    };
    let spawnFailed = false;
    child.on('error', (e) => {
        spawnFailed = true;
        if (e.code === 'ENOENT') {
            log.err(`LiteLLM not found ('${config.litellm.command}'). Install it (pip install 'litellm[proxy]') or set litellm.command in lol.config.json.`);
        } else {
            log.err(`Failed to start LiteLLM: ${e.message}`);
        }
    });
    wireProxyIo(child);

    const up = await proxyApi.waitForProxy(baseUrl, { timeoutMs: 90000 });
    if (spawnFailed) { await stopServices(); return 1; }
    if (!up) {
        log.err('LiteLLM did not become healthy in time. Check the [litellm] logs above.');
        await stopServices();
        return 1;
    }

    const served = await proxyApi.listProxyModels(baseUrl, config.proxy.masterKey);
    log.ok(`Proxy healthy — ${log.paint.bold('/v1/models')}: ${served.length ? served.join(', ') : '(none yet)'}`);

    // 4b. Farm-side plugins (web search, voice, OCR, the bus, document search, Classify, speech to text) — one shared
    // instance each for the whole LAN, spawned + health-waited here and advertised in the snapshot. All of them run
    // through the plugin registry so boot, live toggling (control.setPlugin), the health
    // timer, and teardown share ONE path. Auxiliary: a failure warns and the farm still
    // comes up without that plugin. (Client-side plugins like Blender aren't here — the
    // farm only recommends them via config.recommendedClientPlugins.)
    for (const svc of services) {
        // The late ones start once the farm is public; the early ones (Document search) already started, before the engine.
        if (!svc.enabled(config) || svc.isLate(config) || svc.isEarly(config)) continue;
        if (stopping) return 0;
        const res = await svc.start(config, pluginRuntime);
        if (res && res.level && res.message) log[res.level](res.message);
    }

    // 5. Discovery — UDP beacon + unicast /lol/self (both share ONE snapshot so
    // they can't drift). liveHealth is refreshed on a timer below. The plugin flags are
    // read from the service instances (bespoke keys kept for snapshot back-compat).
    const liveHealth = {
        proxyUp: true,
        hostsUp: oll.reachable.length,
        hostsTotal: config.ollama.hosts.length,
        loaded: [],
        coordinator,                     // advertise the role so clients prefer us
        deployments: backends,           // local hosts + aggregated peers
        searxngUp: svcById.websearch.up, // advertise searxngUrl so clients get web search
        ttsUp: svcById.tts.up,           // advertise ttsUrl so clients get neural voice
        extractUp: svcById.ocr.up,       // advertise extract{} so clients get document OCR
        extractKey: svcById.ocr.up ? svcById.ocr.ctx.key : null, // bearer OWUI's loader must send
        classifyUp: svcById.classify.up,      // advertise classify{} so the Computer's Classify box works
        classifyKey: svcById.classify.up ? svcById.classify.ctx.key : null,
        sttUp: svcById.stt.up,                // advertise stt{} so the Computer's Sound box can listen
        sttKey: svcById.stt.up ? svcById.stt.ctx.key : null,
        sttModel: svcById.stt.up ? svcById.stt.ctx.model || null : null,
        svgUp: svcById.svg.up,                // advertise svg{} so the Computer's Trace box can trace
        svgKey: svcById.svg.up ? svcById.svg.ctx.key : null,
        busUp: svcById.bus.up,                // advertise bus{} so boards and Computers meet here
        embedUp: svcById.embed.up,            // advertise embed{} so laptops index their documents here
        embedKey: svcById.embed.up ? svcById.embed.ctx.key : null,
        plugins: pluginsSummary(services, config), // generic map for the admin page + clients
        clientsConnected: 0,             // desktop clients heartbeating us (see onClientPing)
        // false when ANY reachable Ollama was already running before this farm
        // started: its concurrency/KV env is then whatever that service was
        // launched with, not our config, so backendInfo must not assert ours.
        ollamaManaged: !(oll.unmanagedHosts || []).length,
        ollamaUnmanagedHosts: oll.unmanagedHosts || [],
        host: hw,                        // static GPU/VRAM/RAM/cores (detected at boot)
        gpu: await gpuLiveStats(),       // live GPU util + VRAM (refreshed below)
        perf: null,                      // measured throughput (health timer: llama.cpp, vLLM, or Ollama through the gate)
        // Boot outcome: llamacppChild exists iff the engine came up (fallback
        // cleared it). null = not the engine (Ollama mode / old farms). For the
        // external engine, `true` here — boot already probed it, and the health
        // tick below keeps it current so a backend that dies flips the farm
        // unhealthy and clients fail over (same contract as llama-server).
        // vLLM: true while it starts too — a PLANNED start keeps the farm healthy (busy says "Starting vLLM").
        // A vLLM the boot could neither use nor stop is 'stopped' (vllmStuckText): unhealthy from the start.
        engineUp: { external: true, vllm: vllmState.phase !== 'stopped', llamacpp: !!llamacppChild }[engineOf(config)] ?? null,
        // Why the configured engine is not the one serving (panel shows it).
        engineFallbackReason: externalBootError || vllmBootError || null,
    };
    liveReady = true;
    if (liveHealth.host) log.ok(`Hardware: ${log.paint.bold(liveHealth.host.gpu)} · ${liveHealth.host.vramGb}GB VRAM · ${liveHealth.host.ramGb}GB RAM · ${liveHealth.host.cpuCores} cores`);

    // 5a. The seat gate — the public listener in front of LiteLLM (see the
    // seatGateOn block above and src/seats.js). Started BEFORE the beacon so
    // the endpoint the farm advertises is never a dead port. Capacity, the idle
    // timeout and the password are thunks: a panel change applies to the gate live.
    let seats = null;
    let seatGateServer = null;
    // What people met at the gate (counts only, this run only) — the panel's Clients card.
    const gateStats = seatGateOn ? createGateStats() : null;
    // A reply's speed on the Ollama engine, which has no /metrics (OLLAMA_LOAD_SIGNALS_PLAN): measured at the gate.
    const replyMeter = seatGateOn ? createReplyMeter({ active: () => engineOf(config) === 'ollama' }) : null;
    if (seatGateOn) {
        seats = createSeats({
            capacity: () => backendInfo(config, liveHealth).slots,
            idleReleaseSec: () => config.proxy.seatIdleSec || 900,
        });
        try {
            seatGateServer = await startSeatGate({
                host: config.proxy.host,
                port: config.proxy.port,
                upstreamPort: internalPort,
                seats,
                idleReleaseSec: () => config.proxy.seatIdleSec || 900,
                password: () => config.proxy.masterKey || null,
                // §3.10: while the farm's vLLM is not ready, a generation gets a 503 that says why. Its code and
                // Retry-After say which case (review 2026-11-05: a stopped vLLM was called starting).
                unavailable: () => {
                    if (engineOf(config) === 'external' && engineChanging()) {
                        return { message: 'This farm\'s model is starting: a few minutes. Try again then.', code: 'lol_engine_starting', retryAfter: 120 };
                    }
                    if (engineOf(config) !== 'vllm' || vllmState.phase === 'ready') return null;
                    return vllmState.phase === 'starting' || vllmState.phase === 'stopping'
                        ? { message: 'This farm\'s model is starting: about 2 minutes. Try again then.', code: 'lol_engine_starting', retryAfter: 120 }
                        : { message: 'This farm\'s model is stopped for now. Try again later.', code: 'lol_engine_stopped', retryAfter: 60 };
                },
                stats: gateStats,
                meter: replyMeter,
                // VIBE_REDESIGN_PLAN A2 and MODEL_NAMES_PLAN: the default `assistant`'s model, read at each list (a model
                // switch shows at once); a name the operator gave stays as given.
                names: () => gateNames(config),
                // Calmer settings for a chat without thinking, on a model they were measured on (seats.js withSampling).
                sampling: () => noThinkSampling(config),
                // A forced JSON form goes in words to a model its engine holds too early (seats.js formToWords).
                inWords: () => formsInWords(config),
            });
        } catch (e) {
            log.err(`Seat gate could not bind ${config.proxy.host}:${config.proxy.port} (${e.code || e.message}). Is another farm running?`);
            await stopServices();
            return 1;
        }
        liveHealth.getSeats = () => seats.view();
        log.ok(`Seat gate on — ${log.paint.bold(String(backendInfo(config, liveHealth).slots))} seat(s), idle release after ${Math.round((config.proxy.seatIdleSec || 900) / 60)} min (proxy.seatIdleSec)`);
    }
    // The in-flight admin job rides the snapshot as `busy` so clients can explain a
    // bouncing proxy ("switching models…") instead of showing a raw error. jobBox is
    // indirection: the job system is defined further down, but the beacon can tick
    // before that code runs — a thunk that answers null until wired is TDZ-safe.
    // buildSnapshot keeps only an active job's kind, label, message and percent.
    const jobBox = { view: null };
    liveHealth.getJob = () => (jobBox.view ? jobBox.view() : null);
    // `callerIp` only from unicast /lol/self (it adds capacity.mine); the beacon calls it bare.
    const getSnapshot = (callerIp) => buildSnapshot(config, liveHealth, callerIp);
    const snapshot = getSnapshot();

    let beacon = null;
    if (config.beacon.enabled) {
        beacon = new DiscoveryBeacon({
            group: config.beacon.group,
            port: config.beacon.port,
            intervalSec: config.beacon.intervalSec,
            getSnapshot,
        }).start();
        log.ok(`Discovery beacon → multicast ${config.beacon.group}:${config.beacon.port} + broadcast, every ${config.beacon.intervalSec}s (id ${snapshot.id.slice(0, 8)})`);
    } else {
        log.info('Discovery beacon disabled (config.beacon.enabled=false).');
    }
    kickBox.fn = () => { if (beacon) beacon.kick(); };
    // The admin control API is populated with the real functions below; selfServer only
    // calls control.* at REQUEST time (after startup completes — there is no `await`
    // between here and the Object.assign), so late assignment is safe. The stub methods
    // are belt-and-suspenders in case a future edit inserts an await into that span.
    const control = {
        getAdminState: async () => ({ error: 'starting' }),
        startModel: async () => ({ ok: false, error: 'farm still starting' }),
        stopModel: async () => ({ ok: false, error: 'farm still starting' }),
        setPlugin: async () => ({ ok: false, error: 'farm still starting' }),
        recommendClientPlugin: () => ({ ok: false, error: 'farm still starting' }),
        setComfyqHosts: () => ({ ok: false, error: 'farm still starting' }),
        setBackend: async () => ({ ok: false, error: 'farm still starting' }),
        setupBasalt: () => ({ ok: false, error: 'farm still starting' }),
        basaltDownloadModel: () => ({ ok: false, error: 'farm still starting' }),
        basaltServeModel: () => ({ ok: false, error: 'farm still starting' }),
        basaltUpdate: () => ({ ok: false, error: 'farm still starting' }),
        basaltSettings: () => ({ ok: false, error: 'farm still starting' }),
        setupStrata: () => ({ ok: false, error: 'farm still starting' }),
        strataAction: () => ({ ok: false, error: 'farm still starting' }),
        strataModelAction: () => ({ ok: false, error: 'farm still starting' }),
        setLlamacppModel: async () => ({ ok: false, error: 'farm still starting' }),
        addLibraryModel: async () => ({ ok: false, error: 'farm still starting' }),
        removeLibraryModel: async () => ({ ok: false, error: 'farm still starting' }),
        setSlots: async () => ({ ok: false, error: 'farm still starting' }),
        setAdvertisedName: async () => ({ ok: false, error: 'farm still starting' }),
        setModelAlias: async () => ({ ok: false, error: 'farm still starting' }),
        setFarmPassword: async () => ({ ok: false, error: 'farm still starting' }),
        pullOllamaModel: async () => ({ ok: false, error: 'farm still starting' }),
        removeOllamaModel: async () => ({ ok: false, error: 'farm still starting' }),
        setContextLength: async () => ({ ok: false, error: 'farm still starting' }),
        setDefaultModel: async () => ({ ok: false, error: 'farm still starting' }),
        vllmCheck: async () => ({ ok: false, error: 'farm still starting' }),
        vllmStart: async () => ({ ok: false, error: 'farm still starting' }),
        vllmStop: async () => ({ ok: false, error: 'farm still starting' }),
        vllmDownload: async () => ({ ok: false, error: 'farm still starting' }),
        vllmInstall: async () => ({ ok: false, error: 'farm still starting' }),
        vllmLibraryAdd: async () => ({ ok: false, error: 'farm still starting' }),
        vllmLibraryRemove: async () => ({ ok: false, error: 'farm still starting' }),
        vllmLog: async () => ({ ok: false, error: 'farm still starting' }),
        cancel: async () => ({ ok: false, error: 'farm still starting' }),
        storageCheck: async () => ({ ok: false, error: 'farm still starting' }),
        storageMove: async () => ({ ok: false, error: 'farm still starting' }),
        storageFinish: async () => ({ ok: false, error: 'farm still starting' }),
        storageForget: async () => ({ ok: false, error: 'farm still starting' }),
        storageScan: async () => ({ ok: false, error: 'farm still starting' }),
        storageUse: async () => ({ ok: false, error: 'farm still starting' }),
        wslMove: async () => ({ ok: false, error: 'farm still starting' }),
        startDryRun: async () => ({ ok: false, error: 'farm still starting' }),
        startApply: async () => ({ ok: false, error: 'farm still starting' }),
        startNow: async () => ({ ok: false, error: 'farm still starting' }),
    };

    // Connected desktop clients — each shell POSTs /lol/client-ping every ~10 s with
    // { id, name, platform, version, idleSec } (open route, trusted LAN — the farm's
    // Node process never sees chat traffic, LiteLLM does, so presence comes from the
    // clients). Entries are TTL-filtered at READ time (no sweeper): a closed client
    // vanishes from the panel within ~30 s. `idleSec` is the client's system-wide
    // input idle (Electron powerMonitor) — "is a human at that machine".
    const clients = new Map();
    const CLIENT_TTL_MS = 30000;
    const freshClients = () => {
        const now = Date.now();
        for (const [id, c] of clients) if (now - c.lastSeen > 10 * CLIENT_TTL_MS) clients.delete(id); // GC the long-gone
        return [...clients.entries()]
            .filter(([, c]) => now - c.lastSeen <= CLIENT_TTL_MS)
            .map(([id, c]) => ({ id, ...c, lastSeenSec: Math.round((now - c.lastSeen) / 1000) }))
            .sort((a, b) => (a.idleSec ?? Infinity) - (b.idleSec ?? Infinity));
    };
    // A text or a number, nothing else (review 2026-12-21 H1): String() throws on an object that cannot be made into
    // text (`{"toString":1}`), and a ping is whatever a device on the LAN sent.
    const strCap = (v, max) => (typeof v === 'string' || typeof v === 'number' ? String(v) : '').slice(0, max).trim();
    function onClientPing(body, ip) {
        if (!body || typeof body !== 'object') return { ok: false };
        const id = strCap(body.id, 64);
        if (!id) return { ok: false };
        if (!clients.has(id) && clients.size >= 200) {
            // Map full (garbage-flood cap). Don't just reject the newcomer — that would
            // let 200 junk ids lock every NEW real client out of presence. Free the
            // non-fresh slots first (they're already invisible in the UI), and if a
            // flood of still-live ids fills it anyway, evict the oldest: an actively-
            // heartbeating real client always wins a slot.
            const now = Date.now();
            for (const [cid, c] of clients) if (now - c.lastSeen > CLIENT_TTL_MS) clients.delete(cid);
            if (clients.size >= 200) {
                let oldest = null;
                for (const [cid, c] of clients) if (!oldest || c.lastSeen < oldest[1]) oldest = [cid, c.lastSeen];
                if (oldest) clients.delete(oldest[0]);
            }
        }
        clients.set(id, {
            name: strCap(body.name, 64) || null,
            platform: strCap(body.platform, 16) || null,
            version: strCap(body.version, 32) || null,
            idleSec: Number.isFinite(body.idleSec) ? Math.max(0, Math.round(body.idleSec)) : null,
            ip: strCap(ip, 64).replace(/^::ffff:/, '') || null,
            lastSeen: Date.now(),
        });
        liveHealth.clientsConnected = freshClients().length;
        return { ok: true };
    }
    // Plugin keys are tied to the farm password: with one set, a client fetches them here with it.
    const getPluginKeys = () => ({
        password: config.proxy.masterKey || null,
        keys: { extract: liveHealth.extractKey || null, classify: liveHealth.classifyKey || null, stt: liveHealth.sttKey || null, embed: liveHealth.embedKey || null, svg: liveHealth.svgKey || null },
    });
    await panelHold.release();   // then the panel listens at once on the port the hold kept (no other step between)
    // COMFYQ_PLAN step 2: what LOL Vibe reads of ComfyQ through the farm, from the machines its plugin listed (null: off).
    // Step 3 (generating): comfyq.js makeGenerate keeps who booked which job (memory only) and answers for that client.
    const comfyqGen = comfyqMod.makeGenerate({
        machines: () => (svcById.comfyq.up ? svcById.comfyq.ctx.machines || [] : []),
        rpc: () => svcById.comfyq.ctx.rpc,
        password: () => config.proxy.masterKey || null,
    });
    const comfyqApi = {
        ...comfyqGen,
        list: () => (svcById.comfyq.up ? comfyqMod.openMachines(svcById.comfyq.ctx.machines || []) : null),
        guide: (machine, model) => comfyqMod.guideFrom(svcById.comfyq.ctx.machines || [], machine, model),
    };
    const selfServer = startSelfServer({ httpPort: config.beacon.httpPort, getSnapshot, host: config.proxy.host, control, adminToken, onClientPing, getPluginKeys, comfyq: comfyqApi });
    log.ok(`Unicast discovery → ${log.paint.grey(`http://<ip>:${config.beacon.httpPort}/lol/self`)}`);
    log.ok(`Admin panel → ${log.paint.grey(`http://<ip>:${config.beacon.httpPort}/lol/admin`)} ${log.paint.grey('(token in the startup banner)')}`);

    // If SearXNG dies after boot, stop advertising it immediately (auxiliary — the
    // farm stays up; clients then cleanly disable web search). The health timer
    // below also re-probes it, catching a hung-but-not-exited instance.
    // Advertise-off: if a running plugin's child later exits, stop advertising it + kick.
    // bringUp/bringDown reuse the same liveHealth wiring so live toggles (control.setPlugin)
    // and boot behave identically.
    const refreshPluginHealth = () => { liveHealth.plugins = pluginsSummary(services, config); };
    const applyPluginHealth = (svc) => {
        liveHealth[svc.healthKey] = svc.up;
        if (svc.id === 'ocr') liveHealth.extractKey = svc.up ? svc.ctx.key : null;
        if (svc.id === 'classify') liveHealth.classifyKey = svc.up ? svc.ctx.key : null;
        if (svc.id === 'stt') { liveHealth.sttKey = svc.up ? svc.ctx.key : null; liveHealth.sttModel = svc.up ? svc.ctx.model || null : null; }
        if (svc.id === 'embed') liveHealth.embedKey = svc.up ? svc.ctx.key : null;
        if (svc.id === 'svg') liveHealth.svgKey = svc.up ? svc.ctx.key : null;
        refreshPluginHealth();
    };
    for (const svc of services) {
        svc.onDown = (s) => {
            log.warn(`${s.label} exited — no longer available to clients.`);
            applyPluginHealth(s);
            if (beacon) beacon.kick();
        };
    }
    // `progress`: the panel's job when a person turned it on (PLUGIN_PROGRESS_PLAN). The start's own sentence is kept
    // on the service (`lastStart`), for that job's end.
    async function bringUp(svc, progress = null) {
        const res = await svc.start(config, pluginRuntime, progress);
        svc.lastStart = res || null;
        if (res && res.level && res.message) log[res.level](res.message);
        applyPluginHealth(svc);
        return svc.up;
    }
    async function bringDown(svc) {
        await svc.stop();
        applyPluginHealth(svc);
    }

    // Classify and speech to text start AFTER the farm is public: a first start installs ~1 GB (torch,
    // Laya's weights, the Whisper model), which used to keep every client waiting at a shut port. They
    // are the Computer's, read at run time, so nothing restarts Open WebUI when they appear. The message
    // bus starts quickly but is the Computer's too, so it comes up with them.
    // `lol down` from another shell must find them: step 6 hands over the runtime writer when it runs.
    void (async () => {
        for (const svc of services) {
            if (!svc.isLate(config) || !svc.enabled(config)) continue;
            try { await bringUp(svc); } catch (e) { log.warn(`${svc.label} did not start: ${e.message}`); }
            recordRuntime();
            if (beacon) beacon.kick();
        }
    })();

    // Keep the advertised health honest: re-probe proxy + hosts periodically and
    // push a fresh beacon. Cheap (a few HTTP HEADs) and unref'd.
    const hosts = config.ollama.hosts.map(ollama.normalizeHost);

    // Measured performance (llama.cpp, or a vLLM: the farm's own or an external one) — see makePerfSampler.
    const perfSampler = makePerfSampler(config, liveHealth, () => !!llamacppChild, vllmReady, replyMeter ? { seats: () => seats, meter: replyMeter } : null);
    // A GPU latched at a low clock (a DGX Spark after a unified-memory OOM) — the panel says so.
    const clockWatch = perfMod.makeClockWatch();

    let healthInFlight = false; // skip a tick if the previous probe round is still running
    const healthTimer = setInterval(async () => {
        if (healthInFlight) return;
        healthInFlight = true;
        try {
            // A probe that meets a PLANNED restart (a switch, an Apply, a model start) is not a dead proxy: recording
            // it made the farm say unhealthy for up to a tick after every bounce, and clients left for another farm
            // (D5; found by the vLLM lifecycle test). restartProxy says up itself once the new LiteLLM answers.
            const bouncing = restartingProxy;
            const answered = await proxyApi.proxyLive(baseUrl);
            if (!bouncing && !restartingProxy) liveHealth.proxyUp = answered;
            const ups = await Promise.all(hosts.map((h) => ollama.version(h)));
            liveHealth.hostsUp = ups.filter(Boolean).length;
            const loadedLists = await Promise.all(hosts.map((h) => ollama.loadedModels(h)));
            liveHealth.loaded = [...new Set(loadedLists.flat())];
            liveHealth.gpu = await gpuLiveStats();
            liveHealth.gpu.stuckMhz = clockWatch(liveHealth.gpu);
            // The external backend is not our child — there is no exit event to
            // catch, so polling is the only way to know it died. Flipping engineUp
            // makes snapshot.healthy false and clients fail over to another farm.
            // Not while the farm puts its own Basalt (or Strata) away or loads its model (a switch from the panel): the switch's job says so,
            // and the gate answers "starting"; a farm marked unhealthy then would send everyone to another farm. Read again after the question: a switch can begin meanwhile.
            const ours = () => config.external.enabled && !engineChanging();
            if (ours()) {
                const alive = await externalAlive(config.external);
                if (ours() && alive !== liveHealth.engineUp) {
                    log[alive ? 'ok' : 'err'](alive
                        ? `External engine at ${config.external.baseUrl} is back.`
                        : `External engine at ${config.external.baseUrl} stopped answering — this farm is now unhealthy so clients fail over.`);
                    liveHealth.engineUp = alive;
                    if (beacon) beacon.kick();
                }
                if (!alive && config.external.strata) onStrataDown();   // no child to watch: this tick is what sees it stop
            }
            // Only advertise a plugin while it's actually answering (and it came up) — so a
            // crashed/hung instance stops being advertised to clients. Guard on `wasUp`, NOT
            // `pid`: a child that died between boot and now has a null pid but must still be
            // re-probed to flip its stale advertisement off (probe() handles the null child).
            for (const svc of services) { if (svc.wasUp) liveHealth[svc.healthKey] = await svc.probe(config); }
            liveHealth.plugins = pluginsSummary(services, config);
            // ComfyQ's machines, as its process last told them (COMFYQ_PLAN step 1): their count for the farm's status.
            liveHealth.comfyq = svcById.comfyq.up ? comfyqSummary(svcById.comfyq.ctx.machines || []) : null;
            // The bus checks the farm password itself: hand it the current one (unchanged = nothing happens;
            // changed = every session made with the old one ends).
            sendBusKey(svcById.bus.child, config.proxy.masterKey);
            liveHealth.clientsConnected = freshClients().length; // decay the count when pings stop
            liveHealth.perf = await perfSampler.sample();
            // While another engine (llama.cpp, or an external server on this box)
            // serves, an Ollama model left in VRAM (OCR with keep-alive) starves it —
            // the live incident was a 12 GB card paging with both resident. Evict only
            // when the GPU is idle and nearly full, so a running extraction or
            // generation is never yanked mid-flight.
            if (perfMod.shouldEvictOllama({
                otherEngineOn: !ollamaServes(config),
                vramUsedGb: liveHealth.gpu && liveHealth.gpu.vramUsedGb,
                vramTotalGb: liveHealth.gpu && liveHealth.gpu.vramTotalGb,
                gpuUtil: liveHealth.gpu && liveHealth.gpu.gpuUtil,
                loadedCount: liveHealth.loaded.length,
            })) {
                log.warn(`GPU nearly full — freeing ${liveHealth.loaded.join(', ')} from VRAM (document reading reloads it on demand).`);
                for (const h of hosts.filter(isLocalHost)) {
                    for (const m of liveHealth.loaded) ollama.evictModel(h, m).catch(() => {});
                }
            }
            if (beacon) beacon.kick();
        } catch { /* probes are already failure-tolerant; never throw from the timer */ }
        finally { healthInFlight = false; }
    }, Math.max(10, config.beacon.intervalSec * 2) * 1000);
    if (healthTimer.unref) healthTimer.unref();

    // 6. Record runtime so status/down work from another shell. Wrapped so a live
    //    proxy restart (control.restartProxy) can refresh the recorded litellmPid —
    //    otherwise `lol down` from another shell would kill the stale (old) pid and
    //    leave the bounced LiteLLM running.
    const startedAt = Date.now();
    const writeRuntimeState = () => saveRecord({
        litellmPid: child.pid,
        searxngPid: svcById.websearch.pid,
        kokoroPid: svcById.tts.pid,
        extractPid: svcById.ocr.pid,
        classifyPid: svcById.classify.pid,
        sttPid: svcById.stt.pid,
        svgPid: svcById.svg.pid,
        busPid: svcById.bus.pid,
        embedPid: svcById.embed.pid,
        ollamaPids: oll.spawnedPids,
        llamacppPid: llamacppChild ? llamacppChild.pid : null,
        basaltPid: basaltChild ? basaltChild.pid : null,
        // Not a pid either: Strata's own command stops it (strata.js stop).
        strata: engineOf(config) === 'external' ? config.external.strata : null,
        // Not a pid: vLLM outlives a crashed farm on purpose (D4). Where it lives, so `lol down` stops it.
        vllm: vllmRuntime(),
        proxyPort: config.proxy.port,
        endpoint: snapshot.endpoint,
        openaiBaseUrl: snapshot.openaiBaseUrl,
        configPath,
        farmId: snapshot.id,
        startedAt,
        host: os.hostname(),
    });
    if (stopping || downAsked()) return 0;   // as above: the farm was stopped while it started
    writeRuntimeState();
    recordRuntime = writeRuntimeState;   // a late plugin (Classify, speech to text, the bus) records itself when up

    log.plain('');
    log.ok(`${log.paint.bold(config.name)} is up${coordinator ? ' (coordinator)' : ''}.`);
    const shownHosts = bannerHosts(config.proxy.host, snapshot.ips);   // a private farm answers on 127.0.0.1 only
    log.plain(`     OpenAI endpoint : ${log.paint.cyan(`http://${shownHosts[0]}:${config.proxy.port}/v1`)}`);
    if (coordinator) log.plain(`     Coordinator     : balancing ${log.paint.bold(String(backends))} backend(s) — ${config.ollama.hosts.length} local host + ${peers.length} peer farm(s)`);
    log.plain(`     Reachable at    : ${shownHosts.map((ip) => `http://${ip}:${config.proxy.port}/v1`).join('  ')}`);
    log.plain(`     Admin panel     : ${log.paint.cyan(`http://${shownHosts[0]}:${config.beacon.httpPort}/lol/admin`)}   token ${log.paint.bold(adminToken)}`);
    log.plain(`     Stop with       : Ctrl-C   (or \`lol down\` from another shell)`);
    log.plain('');

    // 7. Supervise in the foreground (`stopping` is declared with vLLM's boot state, above).
    shutdown = async (sig) => {
        if (stopping) return;
        stopping = true;
        log.plain('');
        log.step(`Stopping (${sig}) …`);
        clearInterval(healthTimer);
        if (beacon) beacon.stop();
        try { selfServer.close(); } catch { /* already closed */ }
        try { if (seatGateServer) seatGateServer.close(); } catch { /* already closed */ }
        await killTree(child.pid);
        for (const svc of services) { if (svc.pid) await killTree(svc.pid); }
        await stopEngines();
        // The Ollama this run started: no exit listener drops its number, so one that died hours ago may name another
        // program by now (review n° 30, H1's rule): killed only while its command line still says `ollama … serve`.
        for (const pid of oll.spawnedPids) if (await isOllamaProcess(pid)) await killTree(pid);
        // vLLM is stopped on purpose here (Ctrl-C, SIGTERM): only a crash leaves it for the next farm to adopt.
        const vllmDl = () => { const d = jobs.downloading(); return !!(d && (d.kind === 'install' || d.kind === 'download')); };
        if (vllmTarget && (engineOf(config) === 'vllm' || vllmDl())) {
            if (engineOf(config) === 'vllm') {
                log.step('Stopping vLLM (this frees its GPU memory) …');
                const r = await stopVllmProcess();
                if (!r.ok) log.err(r.error);
            }
            if (vllmDl()) await vllmMod.stopInstall(vllmTarget);
        }
        dropRecord();
        log.ok('Farm stopped.');
        process.exit(0);
    };

    // The proxy-exit handler is NAMED so a deliberate restart (restartProxy, below)
    // can bounce LiteLLM without this treating it as a crash and tearing the farm down.
    // Guards: `restartingProxy` (we're deliberately bouncing) and identity (`c !== child`,
    // a superseded old child) both suppress the teardown.
    const onProxyExit = async (c, code) => {
        if (restartingProxy || c !== child || stopping) return;
        stopping = true;
        // Tear down everything we own BEFORE exiting (and AWAIT the Ollama kills so
        // process.exit doesn't orphan a local Ollama this CLI started).
        clearInterval(healthTimer);
        if (beacon) beacon.stop();
        try { selfServer.close(); } catch { /* already closed */ }
        try { if (seatGateServer) seatGateServer.close(); } catch { /* already closed */ }
        // If the runtime file is already gone, `lol down` (another shell) cleared
        // it before killing us — an intentional stop, so exit quietly.
        const intentional = !recordMine();
        if (intentional) { log.plain(''); log.ok('Farm stopped (via `lol down`).'); }
        else { log.err(`LiteLLM exited unexpectedly (code ${code}). Shutting down the farm.`); }
        for (const svc of services) { if (svc.pid) await killTree(svc.pid); }
        await stopEngines();
        for (const pid of oll.spawnedPids) if (await isOllamaProcess(pid)) await killTree(pid);   // as above (H1's rule)
        dropRecord();
        process.exit(intentional ? 0 : (code || 1));
    };
    // Bind the exit handler capturing the SPECIFIC child instance (`c`), so onProxyExit's
    // identity guard (`c !== child`) can actually tell a superseded old child from the
    // current one — a bare `onProxyExit(child, …)` would read the `let` at call time and
    // always see the current child, defeating the guard.
    const bindProxyExit = (c) => c.on('exit', (code) => onProxyExit(c, code));
    bindProxyExit(child);

    // --- live admin control (start/stop models) ---------------------------------
    // Regenerate the LiteLLM routing for the current in-memory config.models and bounce
    // the proxy child in place. LiteLLM here is config-only (no DB), so its /model/new
    // admin route is unavailable — a restart is the reliable way to change the served
    // set. Brief blip: in-flight requests drop during the few seconds it takes to come
    // back. Guarded by restartingProxy so onProxyExit doesn't tear the farm down.
    // Returns true ONLY when the new proxy actually became healthy.
    async function restartProxy() {
        if (stopping) return false;
        restartingProxy = true;
        try {
            await learnVision();
            writeLitellmConfig(config, yamlPath, peers);
            await killTree(child.pid);
            if (stopping) return false;                    // a signal landed during the kill → don't spawn an orphan
            const nc = spawnLitellm(config, yamlPath, litellmBind);
            let ncExited = false;
            nc.on('error', () => { /* a failed spawn surfaces via waitForProxy below */ });
            // Records a startup death AND (once healthy + current) supervises like the
            // initial child. Suppressed while restartingProxy / superseded (identity).
            nc.on('exit', (code) => { ncExited = true; onProxyExit(nc, code); });
            wireProxyIo(nc);
            child = nc;
            writeRuntimeState();                           // record the new pid immediately so `lol down` targets it
            const ok = await proxyApi.waitForProxy(baseUrl, { timeoutMs: 90000 });
            if (stopping) return false;
            if (!ok || ncExited) {                         // the new proxy never came up — don't leave a zombie
                log.err('Proxy restart failed — the new LiteLLM did not become healthy.');
                await killTree(nc.pid);
                // `lol down` from another shell during the restart: it cleared the runtime file and killed this
                // LiteLLM, and onProxyExit stayed quiet (a restart). Stop as it asked, instead of living on with no
                // proxy and holding the farm's ports (found by the vLLM lifecycle test).
                if (!recordMine()) { restartingProxy = false; shutdown('lol down'); }
                return false;
            }
            // `lol down` ran during the bounce and killed the LiteLLM it had read (the old one): the new one is not
            // recorded anywhere (writeRuntimeState does not write the file back), so stop as it asked.
            if (!recordMine()) { restartingProxy = false; shutdown('lol down'); return false; }
            if (liveReady) liveHealth.proxyUp = true;   // it answers now: no stale "down" from a probe before the bounce
            return true;
        } finally {
            restartingProxy = false;
        }
    }

    // Apply an in-memory config.models change + bounce the proxy; on failure ROLL BACK to
    // the previous set and restore the last-known-good proxy (a failed model change must
    // never leave the farm without a working proxy).
    //
    // Callers persist the result (persistModels) once it sticks. This used to be
    // deliberately ephemeral, matching the boot picker — right while the panel was a
    // live-tweak console, wrong now that it is where an operator MANAGES the farm: a
    // model you added should still be there after a reboot.
    async function applyModels(next) {
        const before = config.models;
        config.models = next;
        if (await restartProxy()) return true;
        config.models = before;                            // revert
        await restartProxy();                              // it was healthy before → restore it
        return false;
    }
    const norm = (s) => String(s || '').replace(/:latest$/, '');   // gemma4 ≡ gemma4:latest
    const servedIdList = () => config.models.map((m) => m.id);

    // Standby catalog edit: while llama.cpp or an external server serves, nothing in
    // config.models is routed (litellm.js), so a change there needs no proxy restart —
    // bouncing LiteLLM would only drop everyone's in-flight chats for nothing — and
    // nothing may be warmed into the GPU the serving engine is using. Persist and say
    // when it applies.
    function standbyModels(next) {
        config.models = next;
        const warn = persistModels();
        if (beacon) beacon.kick();
        return warn;
    }
    const standbyNote = () => ` It is offered to clients when Ollama is the engine (${backendInfo(config, liveHealth).engine} is serving now).`;

    async function startModel(id) {
        id = String(id || '').trim();
        if (!id) return { ok: false, error: 'No model id.' };
        if (config.models.some((m) => norm(m.id) === norm(id))) return { ok: true, already: true, servedModels: servedIdList() };
        const present = (await Promise.all(oll.reachable.map((h) => ollama.listModels(h)))).flat();
        if (!ollama.hasModel(present, id)) return { ok: false, error: `"${id}" isn't installed on any reachable host — pull it first.` };
        // Prefer the full definition from `preinstall` over a bare { id }: it carries
        // the stable alias (so chats bind to "reasoning", not the quant-specific id),
        // the explicit vision flag, and the params. Starting a preinstalled model from
        // the panel should serve it exactly as configured, not a degraded version.
        const known = (config.preinstall || []).find((m) => norm(m.id) === norm(id));
        const entry = known ? { ...known } : { id };
        if (!ollamaServes(config)) {
            const warn = standbyModels(config.models.concat([entry]));
            return { ok: true, standby: true, message: `${id} added to the catalog.${standbyNote()}${warn || ''}`, servedModels: servedIdList(), warning: warn || null };
        }
        if (!(await applyModels(config.models.concat([entry])))) {
            return { ok: false, error: 'The proxy did not come back — reverted to the previous model set.', servedModels: servedIdList() };
        }
        for (const h of oll.reachable.filter(isLocalHost)) ollama.warmModel(h, id, config.ollama.keepAlive, ollamaCtxNum()).catch(() => {});
        const warn = persistModels();
        if (beacon) beacon.kick();
        return { ok: true, servedModels: servedIdList(), warning: warn || null };
    }
    async function stopModel(id) {
        id = String(id || '').trim();
        const idx = config.models.findIndex((m) => norm(m.id) === norm(id));
        if (idx < 0) return { ok: true, already: true, servedModels: servedIdList() };
        if (config.models.length <= 1) return { ok: false, error: 'Cannot stop the last served model.' };
        const removed = config.models[idx];
        const next = config.models.slice();
        next.splice(idx, 1);
        // Promote a new default without mutating the shared entry object (rollback safety).
        if (removed.default && !next.some((m) => m.default)) next[0] = { ...next[0], default: true };
        if (!ollamaServes(config)) {
            // Standby: not routed, so no proxy bounce. Evicting is still right —
            // it only frees VRAM for the engine that IS serving.
            const warn = standbyModels(next);
            for (const h of oll.reachable.filter(isLocalHost)) ollama.evictModel(h, removed.id).catch(() => {});
            return { ok: true, standby: true, servedModels: servedIdList(), warning: warn || null };
        }
        if (!(await applyModels(next))) {
            return { ok: false, error: 'The proxy did not come back — reverted to the previous model set.', servedModels: servedIdList() };
        }
        for (const h of oll.reachable.filter(isLocalHost)) ollama.evictModel(h, removed.id).catch(() => {});
        const warn = persistModels();
        if (beacon) beacon.kick();
        return { ok: true, servedModels: servedIdList(), warning: warn || null };
    }

    // A richer view than the discovery snapshot: installed models per host (with sizes),
    // which are served, which are loaded in VRAM, + host/plugin health. Drives the page.
    async function getAdminState() {
        const perHost = await Promise.all(hosts.map(async (h) => ({
            installed: await ollama.listModelsDetailed(h),
            ps: await ollama.psModels(h),   // loaded, with the GPU memory each holds
        })));
        const installed = new Map();
        for (const ph of perHost) for (const m of ph.installed) if (!installed.has(m.name)) installed.set(m.name, m);
        const loaded = [...new Set(perHost.flatMap((ph) => ph.ps.map((m) => m.name)))];
        // Document reading beside vLLM (§1.4, §7.6): does its model fit the memory kept for it?
        const ocrModel = config.ocr.enabled ? resolveOcrModel(config, ocrInstalled) : null;
        const ocrSize = ocrModel && engineOf(config) === 'vllm' ? vllmMod.ocrFit({
            sizeBytes: ([...installed.values()].find((m) => norm(m.name) === norm(ocrModel)) || {}).size,
            vramBytes: (perHost.flatMap((ph) => ph.ps).find((m) => norm(m.name) === norm(ocrModel)) || {}).sizeVram,
            reserveGib: config.vllm.ocrReserveGib,
        }) : null;
        // Match on the normalized id (gemma4 ≡ gemma4:latest) so an untagged config
        // entry still flags the fully-tagged Ollama name as served/default — same
        // tolerance startModel/stopModel use, so the page shows the right Start/Stop.
        const servedIds = new Set(config.models.map((m) => norm(m.id)));
        const defaultId = norm((config.models.find((m) => m.default) || config.models[0] || {}).id || null);
        // What each served model is ADVERTISED as (per-model alias > global alias
        // for the default > the checkpoint id) — the panel shows it and offers a
        // per-model Rename (setModelAlias).
        const servedAsBy = new Map(servedEntries(config).map((e) => [norm(e.underlying), e.servedName]));
        return {
            name: config.name,
            models: [...installed.values()].map((m) => ({
                id: m.name, size: m.size, family: m.family, paramSize: m.paramSize,
                served: servedIds.has(norm(m.name)), loaded: loaded.includes(m.name), isDefault: norm(m.name) === defaultId,
                servedAs: servedAsBy.get(norm(m.name)) || null,
            })),
            servedNames: servedEntries(config).map((e) => e.servedName),
            modelAlias: (config.modelAlias || '').trim() || null,
            contextLength: config.ollama.contextLength,
            // WHICH ENGINE IS LIVE, and everything the panel needs to change it. The
            // panel used to show an Ollama-only view — installed tags, served flags,
            // a context selector — on a farm whose default model is served by
            // llama.cpp and appears in none of those lists.
            backend: backendInfo(config, liveHealth),
            llamacpp: {
                enabled: !!config.llamacpp.enabled,
                running: !!llamacppChild,
                alias: config.llamacpp.alias,
                model: config.llamacpp.model,
                mmproj: config.llamacpp.mmproj,
                // `downloaded`: the panel's list says it, so an operator can prepare a switch from Ollama or vLLM.
                library: (config.llamacpp.library || []).map((e) => ({ ...e, downloaded: llamacpp.onDisk(e.url || e.path) })),
                contextLength: config.llamacpp.contextLength,        // number, or 'auto'
                contextResolved: config.llamacpp.contextResolved ?? null, // what actually serves
                parallel: config.llamacpp.parallel,
                kvCacheType: config.llamacpp.kvCacheType,
                mtp: !!config.llamacpp.mtp,
                port: config.llamacpp.port,
            },
            ollama: {
                hosts: config.ollama.hosts,
                numParallel: config.ollama.numParallel,
                contextLength: config.ollama.contextLength,        // number, or 'auto'
                contextResolved: config.ollama.contextResolved ?? null, // what actually serves
                // The default model's own context max (lazily probed) — the panel's
                // dropdown adapts its options to it. null until the probe answers.
                nativeMax: ollamaNativeMax(),
            },
            // Slots is advisory in the snapshot; SEATS are the enforced side (the
            // gate in front of LiteLLM — null when proxy.seatGate is off).
            capacity: {
                slots: backendInfo(config, liveHealth).slots,
                clients: freshClients().length,
                seats: seats ? seats.view() : null,
                seatIdleSec: seats ? (config.proxy.seatIdleSec || 900) : null,
                // Let in, turned away, wrong password, stopped, the fullest moment and the
                // wait for the first word: last hour + since start, counts only (seats.js).
                metrics: gateStats ? gateStats.view() : null,
                // false = the slot count (and therefore the seat count) is what the
                // config asked for, not what the engine does — an Ollama daemon we
                // did not start ignores our env. The panel explains + shows the fix.
                slotsVerified: backendInfo(config, liveHealth).slotsVerified !== false,
                unmanagedHosts: liveHealth.ollamaUnmanagedHosts || [],
                ollamaEnvAdvice: (liveHealth.ollamaUnmanagedHosts || []).length ? [
                    `OLLAMA_NUM_PARALLEL=${config.ollama.numParallel}`,
                    `OLLAMA_MAX_LOADED_MODELS=${config.ollama.maxLoadedModels}`,
                    `OLLAMA_FLASH_ATTENTION=${config.ollama.flashAttention ? 1 : 0}`,
                    ...(config.ollama.flashAttention && config.ollama.kvCacheType && config.ollama.kvCacheType !== 'f16'
                        ? [`OLLAMA_KV_CACHE_TYPE=${config.ollama.kvCacheType}`] : []),
                ].join(' ') : null,
            },
            // The VRAM budget for the current shape — the panel flags context
            // options that cannot fit instead of offering 256k on a 12 GB card.
            fit: config.llamacpp.enabled ? computeFit() : null,
            // Measured throughput + a short history for the panel's sparkline.
            perf: liveHealth.perf,
            perfHistory: perfSampler.history,
            // The declared seats x window vs a vLLM's real KV pool (null when they fit,
            // or when the server does not say) — the Performance card's warning.
            poolWarning: ['external', 'vllm'].includes(engineOf(config)) && liveHealth.perf
                ? perfMod.poolShortfall(backendInfo(config, liveHealth).slots, backendInfo(config, liveHealth).contextLength, liveHealth.perf.kvPoolTokens, engineOf(config))
                : null,
            // Which Ollama model document reading drives (shown as a badge, and why
            // Delete refuses it) — null when OCR is off.
            ocrModel,
            ocrFits: ocrSize ? ocrSize.fits : null, ocrGb: ocrSize ? ocrSize.gb : null,
            // The vLLM the farm runs (§3.5): its phase and what the last check found. The check itself runs only
            // on request (vllm/check), never per poll.
            vllm: vllmAdminState(),
            // Where the farm keeps its models (the Model storage card).
            storage: storageAdminState(),
            // The Presets card (presets.js): the four, picked for this box, and the one to mark.
            presets: presetView([...installed.keys()]),
            // Get started (starts.js): the three starting presets, and what each takes here.
            starts: startView([...installed.keys()]),
            externalConfigured: externalConfigured(),
            download: downloadView(),
            // Whether the llama.cpp engine is even possible here, and why it fell
            // back at boot if it did. The panel disables the engine button on these.
            llamacppAvailable: llamacpp.installed(config.llamacpp.binDir) || llamacpp.supported(),
            llamacppBootError,
            // Basalt in the external slot (BASALT_ENGINE_PLAN): the panel says, in plain words, that it runs only on
            // NVIDIA Blackwell, and whether this computer's GPU is one. Never its key.
            basalt: config.external.basalt ? {
                pack: pathMod.basename(config.external.basalt.pack),
                port: config.external.basalt.port,
                starting: basaltState.starting,
                blackwell: basaltMod.isBlackwell(hw.computeCap),
                only: basaltMod.BLACKWELL_ONLY,
                gpu: basaltMod.gpuLine(hw.gpu, hw.computeCap),
                // What it serves with (the config): pictures, each person's window, people at once; the window's ceiling
                // for this model; the library (BASALT_SETTINGS_PLAN, the model switch) and its release.
                vision: !!config.external.vision,
                contextLength: config.external.contextLength,
                parallel: config.external.parallel,
                maxWindow: (basaltSetupMod.modelOfPack(config.external.basalt.pack) || { engine: { maxWindow: 1048576 } }).engine.maxWindow,
                visionAvailable: !!(basaltSetupMod.modelOfPack(config.external.basalt.pack) || { engine: { vision: true } }).engine.vision,
                models: basaltLibraryView(),
                // Whether Basalt runs now (its process, or loading): a farm on Basalt with it down shows Start.
                running: !!basaltChild || basaltState.starting,
                release: { version: basaltSetupMod.versionOf(config.external.basalt.root), latest: basaltSetupMod.versionOf(basaltSetupMod.VERSION),
                    // what serves now: an Update Basalt leaves the running one until Basalt starts again (2026-12-23, spark-59f9)
                    running: basaltChild && basaltState.root ? basaltSetupMod.versionOf(basaltState.root) : null },
            } : null,
            // Strata (STRATA_ENGINE_PLAN): set up here, what it serves with; or what setting it up takes, and whether this
            // computer can (`why`: the sentence that says why not). Null where it could never run (not Windows, no NVIDIA
            // card) or where another server has its place.
            strata: config.external.strata ? {
                port: config.external.strata.port, dir: config.external.strata.root, forWhom: strataMod.FOR_WHOM,
                older: strataMod.outdated(config.external.strata.root),   // set up by an older farm: it goes on serving as it is
                starting: strataState.starting, running: strataState.up || strataState.starting, bootError: strataState.bootError, updating: strataState.replacing ? UPDATING : null,
                why: strataMod.whyNot(hw, process.platform, process.arch, strataMod.modelOf(config.external.strata)), models: strataModelsView(config.external.strata.root),
                contextLength: config.external.contextLength, parallel: config.external.parallel, maxSeats: strataMod.maxSeatsFor(hw, strataMod.modelOf(config.external.strata)), vision: !!config.external.vision,
                // What a full context takes was measured with Qwen4 only.
                windows: strataMod.WINDOWS, room: strataMod.modelOf(config.external.strata) === strataMod.QWEN4 ? { ...strataMod.ROOM, vramGb: hw.vramGb, ramGb: hw.ramGb } : null,
                // Leave room for other programs: asked, the most, and what each size costs.
                leave: strataMod.leaveView(config, hw, strataShare()),
            } : null,
            strataSetup: (!config.external.basalt && !config.external.strata && !config.external.enabled
                && process.platform === 'win32' && hw.gpu && !/^unknown gpu$/i.test(hw.gpu)) ? {
                // Said for all of them when none can run here: the one that asks for the least says why.
                forWhom: strataMod.FOR_WHOM, gpu: hw.gpu, vramGb: hw.vramGb, ramGb: hw.ramGb, models: strataModelsView(strataDir()),
                why: strataMod.LIBRARY.map((m) => strataMod.whyNot(hw, process.platform, process.arch, m)).reduce((a, b) => a && b),
                dir: strataDir(), seats: strataMod.seatsFor(hw), fewer: strataMod.LIBRARY.filter((m) => m.places < strataMod.seatsFor(hw)).map((m) => `${m.places} with ${m.name}`).join(', '), contextLength: strataMod.WINDOW,
            } : null,
            // BASALT_SPARK_PLAN: on a Blackwell farm with no Basalt yet (and no developer's external server), what Set up
            // Basalt would download and where; null otherwise, so the panel says nothing of Basalt there.
            basaltSetup: (!config.external.basalt && !config.external.strata && !config.external.enabled && basaltMod.isBlackwell(hw.computeCap) && basaltSetupMod.assetFor()) ? {
                version: basaltSetupMod.VERSION,
                only: basaltMod.BLACKWELL_ONLY,
                gpu: basaltMod.gpuLine(hw.gpu, hw.computeCap),
                pack: basaltSetupMod.packFor(hw).label,
                packGb: Math.round(basaltSetupMod.packFor(hw).bytes / 1e9),
                releaseMb: Math.round(basaltSetupMod.assetFor().bytes / 1e6),
                dir: basaltSetupMod.setupDir(config.storage && config.storage.dir, storageMod.FARM_DIR),
                seats: basaltSetupMod.blockFor(hw, '', '').parallel,
            } : null,
            // Whether a shared password gates the proxy (the panel shows set/clear).
            requiresKey: !!config.proxy.masterKey,
            // The one long operation that can be in flight (model download, backend
            // switch, reload). The panel polls this endpoint anyway, so progress
            // rides along rather than needing a socket.
            job: jobView(),
            plugins: pluginsSummary(services, config),
            // ComfyQ's machines heard on the network (null while its plugin is off or down): the panel lists them.
            comfyq: svcById.comfyq.up ? { machines: svcById.comfyq.ctx.machines || [] } : null,
            // The addresses added by hand (COMFYQ_PLAN step 1), from the config: shown while the plugin starts too.
            comfyqHosts: config.comfyq.hosts || [],
            recommendedClientPlugins: config.recommendedClientPlugins || [],
            clients: freshClients(),   // desktop clients heartbeating us (most-active first)
            health: {
                hostsUp: liveHealth.hostsUp, hostsTotal: config.ollama.hosts.length,
                gpu: liveHealth.gpu || null, host: liveHealth.host || null, proxyUp: liveHealth.proxyUp !== false,
            },
        };
    }

    // Make a served model the DEFAULT: drives the snapshot's models[].default, which
    // every client feeds to OWUI as DEFAULT_MODELS (auto-selected model) — so this is
    // "pick what the fleet chats with by default". The proxy only needs a bounce in
    // global-alias mode (the alias binds to the default's underlying model); otherwise
    // the generated routing is unchanged and only the beacon needs a kick.
    async function setDefaultModel(id) {
        id = String(id || '').trim();
        const target = config.models.find((m) => norm(m.id) === norm(id));
        if (!target) return { ok: false, error: `"${id}" isn't a served model — start it first.`, servedModels: servedIdList() };
        if (target.default) return { ok: true, already: true, defaultModel: target.id };
        const next = config.models.map((m) => ({ ...m, default: norm(m.id) === norm(id) }));
        if (!ollamaServes(config)) {
            // Standby: no routing change, no warm-up, and no context probe (that is
            // 2–4 full model loads) next to the engine that is serving.
            const warn = standbyModels(next);
            return { ok: true, standby: true, message: `${target.id} is the Ollama default.${standbyNote()}${warn || ''}`, defaultModel: target.id, servedModels: servedIdList(), warning: warn || null };
        }
        if ((config.modelAlias || '').trim()) {
            // Alias mode: the alias re-binds to the new default → routing changes.
            if (!(await applyModels(next))) {
                return { ok: false, error: 'The proxy did not come back — kept the previous default.', servedModels: servedIdList() };
            }
        } else {
            config.models = next;
        }
        for (const h of oll.reachable.filter(isLocalHost)) ollama.warmModel(h, target.id, config.ollama.keepAlive, ollamaCtxNum()).catch(() => {});
        const warn = persistModels();
        if (beacon) beacon.kick();
        // A PINNED window belongs to the model it was pinned FOR. Live case
        // (2026-09-02, found by testing, on BOTH boxes): 1048576 pinned while a
        // 1M-native model was the default, then the default switched to a
        // 262144-native model — every request kept riding the stale 1M num_ctx,
        // 4× past what the new model was trained on, silently degrading answers.
        // On a switch, clamp a pin that exceeds the NEW default's native max, and
        // say so; a pin below native is a legitimate choice and is kept.
        if (ollamaServes(config) && typeof config.ollama.contextLength === 'number' && !busy()) {
            const pinned = config.ollama.contextLength;
            return runJob('context', `Checking ${target.id}'s context limit`, async (progress) => {
                const h2 = (oll.reachable || []).filter(isLocalHost)[0] || (oll.reachable || [])[0] || null;
                const meta = h2 ? await ollama.showModel(h2, target.id).catch(() => null) : null;
                const native = (meta && meta.contextLength) || null;
                ollamaNative.id = target.id; ollamaNative.max = native;   // keep the panel's dropdown honest immediately
                if (!(native && pinned > native)) {
                    return { ok: true, message: `${target.id} is the default.`, defaultModel: target.id, servedModels: servedIdList(), warning: warn || null };
                }
                config.ollama.contextLength = native;
                config.ollama.contextResolved = native;
                persist('ollama', { contextLength: native });
                progress('reloading routing', null);
                if (!(await restartProxy())) {
                    return { ok: false, error: 'The proxy did not come back after adjusting the context — restart the farm.', defaultModel: target.id };
                }
                if (beacon) beacon.kick();
                return {
                    ok: true,
                    message: `${target.id} is the default — context lowered ${pinned} → ${native}: the old pin belonged to the previous model and exceeds what this one was trained on.`,
                    defaultModel: target.id, servedModels: servedIdList(), warning: warn || null,
                };
            });
        }
        // A new default under AUTO context must be RE-PROBED now, not at the next
        // boot: the cached verdict is keyed per model, so until then every request
        // rides the PREVIOUS model's num_ctx — a quarter window for a long-context
        // model (live case: nemotron 1M behind gemma's 262144), or a spill for a
        // heavier one. The probe warms the new model as a side effect.
        if (ollamaServes(config) && config.ollama.contextLength === 'auto' && !busy()) {
            return runJob('context', `Sizing the context window for ${target.id}`, async (progress) => {
                config.ollama.contextResolved = null;
                await resolveOllamaContext(progress);
                if (!(await restartProxy())) {
                    return { ok: false, error: 'The proxy did not come back after re-sizing the context — restart the farm.', defaultModel: target.id };
                }
                if (beacon) beacon.kick();
                return {
                    ok: true,
                    message: `${target.id} is the default — context sized to ${config.ollama.contextResolved} tokens on this box.`,
                    defaultModel: target.id, servedModels: servedIdList(), warning: warn || null,
                };
            });
        }
        return { ok: true, defaultModel: target.id, servedModels: servedIdList(), warning: warn || null };
    }

    // Change the context window — how much of a conversation or document the model reads
    // at once. This USED to write only ollama.contextLength, which meant that on a farm
    // running the llama.cpp backend (the default) the control did nothing at all to the
    // model everyone was actually chatting with. It now applies to whichever engine is
    // serving, and persists.
    //
    // The two engines take it differently, and the difference is visible to users:
    //   • llama.cpp — --ctx-size is argv, so this reloads the model. With kvUnified
    //     (the default) the `parallel` slots share ONE pool: a person alone gets the
    //     whole window, contextLength / slots is the floor under full contention;
    //     kvUnified:false restores the hard split (each user gets contextLength / slots).
    //   • Ollama — num_ctx rides the generated routing, so a proxy bounce is enough and
    //     every request keeps the full window.
    function setContextLength(tokens) {
        // An external server's window is whatever it was launched with; the farm only
        // DECLARES it (external.contextLength). Changing Ollama's here would do nothing
        // for chat and, under 'auto', load models into the GPU vLLM is using.
        if (config.external.enabled) return externalRefusal();
        if (engineOf(config) === 'vllm') return applyFarmSettings({ context: tokens });
        // 'auto' = the largest context this box can hold for the current model,
        // recomputed at every model load — the right choice on every card at once,
        // and the default. A number pins it.
        if (tokens === 'auto') {
            if (busy()) return busyErr();
            if (config.llamacpp.enabled) {
                if (config.llamacpp.contextLength === 'auto') return { ok: true, already: true, contextLength: 'auto' };
                return runJob('context', 'Setting the context window to automatic', async (progress) => {
                    const warn = persistLlamacpp({ contextLength: 'auto' });
                    const r = await reloadLlamacpp(progress);
                    if (!r.ok) {
                        persistLlamacpp({ contextLength: config.llamacpp.contextResolved || 16384 });
                        await reloadLlamacpp(() => {});
                        return { ok: false, error: `${r.error} Kept the previous size.` };
                    }
                    return { ok: true, message: `Context is automatic — currently ${config.llamacpp.contextResolved} tokens on this GPU.${warn || ''}` };
                });
            }
            // Ollama engine: persist 'auto', drop the cached probe verdict so the
            // sizing is re-measured (the operator is asking for a fresh answer),
            // then bounce the proxy so num_ctx carries the resolved number.
            if (config.ollama.contextLength === 'auto') return { ok: true, already: true, contextLength: 'auto' };
            const beforeCl = config.ollama.contextLength;
            const beforeResolved = config.ollama.contextResolved ?? null;
            return runJob('context', 'Setting the context window to automatic', async (progress) => {
                config.ollama.contextLength = 'auto';
                config.ollama.contextResolved = null;
                const warn = persist('ollama', { contextLength: 'auto' });
                dropOllamaCtxCache();
                await resolveOllamaContext(progress);
                if (!(await restartProxy())) {
                    config.ollama.contextLength = beforeCl;
                    config.ollama.contextResolved = beforeResolved ?? (typeof beforeCl === 'number' ? beforeCl : null);
                    persist('ollama', { contextLength: beforeCl });
                    await restartProxy();
                    return { ok: false, error: 'The proxy did not come back — kept the previous context size.' };
                }
                if (beacon) beacon.kick();
                return { ok: true, message: `Context is automatic — currently ${config.ollama.contextResolved} tokens on this box.${warn || ''}` };
            });
        }
        const want = Math.round(Number(tokens));
        // Upper bound = the serving model's own native max when known (what the
        // dropdown offers); else a generous typo-catcher. The old hard 262144
        // refused every long-context model — live case: a 1M-native model whose
        // panel could never apply what the model supports.
        const nativeCap = config.llamacpp.enabled
            ? (((computeFit() || {}).nativeMax) || null)
            : ollamaNativeMax();
        const hardCap = nativeCap || 4194304;
        if (!Number.isFinite(want) || want < 2048 || want > hardCap) {
            return {
                ok: false,
                error: `Context must be between 2048 and ${hardCap} tokens${nativeCap ? " (this model's maximum)" : ''}.`,
                contextLength: config.ollama.contextLength,
            };
        }
        if (busy()) return busyErr();

        if (config.llamacpp.enabled) {
            if (want === config.llamacpp.contextLength) return { ok: true, already: true, contextLength: want };
            // A size the GPU cannot hold is ADVISORY, not blocked (owner call
            // 2026-08-28): llama-server won't refuse it — Windows overcommits into
            // system RAM and the farm "works" at a few tok/s (the AN-VR-01
            // incident) — so the panel warns + confirms, and the applied result
            // says exactly what was traded. The admin's explicit choice is honored.
            const fitAt = computeFit(want);
            const overWarn = (fitAt && fitAt.fits === false && fitAt.maxContext != null)
                ? ` ⚠ ${want} tokens needs ~${fitAt.needGb} GB — this GPU has ${fitAt.vramGb} GB free for it, so part of the model now lives in system RAM. Expect a few tokens/second${fitAt.maxContext >= 4096 ? `; ${fitAt.maxContext} is the largest that fits` : ''}.`
                : '';
            const before = config.llamacpp.contextLength;
            const perSlot = Math.floor(want / Math.max(1, config.llamacpp.parallel));
            return runJob('context', `Setting the context window to ${want} tokens`, async (progress) => {
                const warn = persistLlamacpp({ contextLength: want });
                // Keep a PINNED Ollama size in step so a later backend switch does
                // not silently drop back to the old window. An 'auto' Ollama stays
                // auto — the switch re-probes for its own engine, which beats
                // inheriting llama.cpp's number (different KV economics).
                const ollamaPinned = typeof config.ollama.contextLength === 'number';
                if (ollamaPinned) {
                    config.ollama.contextLength = want;
                    config.ollama.contextResolved = want;
                    persist('ollama', { contextLength: want });
                }
                const r = await reloadLlamacpp(progress);
                if (!r.ok) {
                    persistLlamacpp({ contextLength: before });
                    if (ollamaPinned) {
                        config.ollama.contextLength = before;
                        config.ollama.contextResolved = before;
                        persist('ollama', { contextLength: before });
                    }
                    await reloadLlamacpp(() => {});
                    return { ok: false, error: `${r.error} Kept ${before} tokens. A too-large window is the usual cause — it must fit in VRAM alongside the weights.` };
                }
                const par = config.llamacpp.parallel;
                const each = par > 1
                    ? (config.llamacpp.kvUnified !== false
                        ? `, one pool shared by ${par} slots (${perSlot} guaranteed each)`
                        : ` (${perSlot} per slot across ${par} slots)`)
                    : '';
                return { ok: true, message: `Context window is ${want} tokens${each}.${overWarn}${warn || ''}` };
            });
        }

        if (want === config.ollama.contextLength) return { ok: true, already: true, contextLength: want };
        const before = config.ollama.contextLength;
        const beforeResolved = config.ollama.contextResolved ?? null;
        config.ollama.contextLength = want;
        config.ollama.contextResolved = want;
        const warn = persist('ollama', { contextLength: want });
        return runJob('context', `Setting the context window to ${want} tokens`, async () => {
            if (!(await restartProxy())) {
                config.ollama.contextLength = before;          // revert
                config.ollama.contextResolved = beforeResolved ?? (typeof before === 'number' ? before : null);
                persist('ollama', { contextLength: before });
                await restartProxy();                          // it was healthy before → restore it
                return { ok: false, error: 'The proxy did not come back — kept the previous context size.' };
            }
            // Ollama reloads a model on the first request at a new num_ctx, so re-warm the
            // default at the new size to hide that latency from whoever asks next.
            const def = (config.models.find((m) => m.default) || config.models[0] || {}).id;
            if (def) for (const h of oll.reachable.filter(isLocalHost)) ollama.warmModel(h, def, config.ollama.keepAlive, want).catch(() => {});
            if (beacon) beacon.kick();
            return { ok: true, message: `Context window is ${want} tokens.${warn || ''}` };
        });
    }

    // Toggle a FARM plugin (web search, voice, OCR, the bus, document search, Classify, speech to text) live: spawn or kill its service child,
    // reflect into liveHealth, kick the beacon so clients pick up the change. Kept for the next
    // start (owner, 2026-10-27: by a preset or by hand, like every other setting), written once
    // the change took: a plugin that did not come up stays off in the file too.
    async function setPlugin(id, on, progress = null) {
        const svc = svcById[id];
        if (!svc) return { ok: false, error: `Unknown plugin "${id}".` };
        on = !!on;
        config[svc.configKey].enabled = on;
        if (on) {
            if (svc.pid) {
                const warn = persist(svc.configKey, { enabled: true });
                return { ok: true, already: true, enabled: true, healthy: svc.up, warning: warn || null };
            }
            await bringUp(svc, progress);
            if (!svc.up) {
                // Came up unhealthy (e.g. SearXNG's JSON API off / Kokoro synth failed) but the
                // child may still be ALIVE — tear it down so we don't leak an unmanaged process,
                // then roll back the intent, unless the start asked for a restart (startFailure).
                const f = startFailure(svc);
                config[svc.configKey].enabled = f.keep;
                await bringDown(svc);
                const warn = f.keep ? persist(svc.configKey, { enabled: true }) : null;
                writeRuntimeState();
                if (f.keep && beacon) beacon.kick();
                return { ok: false, error: f.error, reason: f.reason, kept: f.keep, warning: warn || null };
            }
        } else {
            await bringDown(svc);
        }
        const warn = persist(svc.configKey, { enabled: on });
        writeRuntimeState();       // service pids changed → keep `lol down` accurate
        if (beacon) beacon.kick();
        const message = on && svc.lastStart && svc.lastStart.message ? svc.lastStart.message : null;
        return { ok: true, enabled: on, healthy: svc.up, warning: warn || null, message };
    }
    // The panel's addresses for ComfyQ machines whose announcements do not reach this farm (COMFYQ_PLAN step 1): kept in
    // the file, and handed to the running listener over its channel, which asks them at once. Not a restart: that would
    // empty its list, and a booking under way would hear "ComfyQ is off".
    function setComfyqHosts(raw) {
        const r = comfyqMod.hostsFrom(raw);
        if (r.error) return { ok: false, error: r.error };
        config.comfyq.hosts = r.hosts;
        const warn = persist('comfyq', { hosts: r.hosts });
        const child = svcById.comfyq.ctx && svcById.comfyq.ctx.child;
        try { if (child && child.connected) child.send({ hosts: r.hosts }); } catch { /* stopping: its next start reads the config */ }
        return { ok: true, hosts: r.hosts, warning: warn || null };
    }
    // Recommend (or un-recommend) a CLIENT-side plugin (e.g. "blender") to the fleet — the
    // farm can't run it, only advertise the intent; clients auto-apply what they can.
    function recommendClientPlugin(id, on) {
        id = String(id || '').trim();
        if (!id) return { ok: false, error: 'No plugin id.' };
        const set = new Set(config.recommendedClientPlugins || []);
        if (on) set.add(id); else set.delete(id);
        config.recommendedClientPlugins = [...set];
        if (beacon) beacon.kick();
        return { ok: true, recommendedClientPlugins: config.recommendedClientPlugins };
    }

    // --- persistence -------------------------------------------------------------
    // The panel's model start/stop stayed EPHEMERAL for a reason: "serve this for the
    // next hour" should not rewrite the operator's file. But the settings below are the
    // opposite kind — which engine runs, which weights it loads, what users see it
    // called, how many people it serves — set once and expected to survive a reboot.
    // Those round-trip through lol.config.json, applied in memory FIRST so a read-only
    // config directory degrades to "works now, forgets later" instead of failing.
    function persist(section, patch) {
        const r = patchSection(configPath, section, section === 'external' ? strataMod.onFile(patch) : patch);
        return notSaved(r);
    }
    function persistLlamacpp(patch) {
        Object.assign(config.llamacpp, patch);
        return persist('llamacpp', patch);
    }
    // config.models is what `lol up`'s picker rewrites at boot, so persisting it makes
    // panel changes survive a restart the same way an edited file would.
    // ponytail: after a terminal pick (the picker or --model, never the Farm app's --no-pick) this writes the PICKED
    // list whole: the models not picked leave the file, and the picked ones lose source, params and draft (review
    // 2026-11-05). Upgrade path: remember the run's catalog came from a pick, and apply each change to the file's own
    // `models` entry by id instead.
    function persistModels() {
        const r = patchConfigFile(configPath, (raw) => { raw.models = config.models; return raw; });
        return notSaved(r);
    }

    // --- long jobs ---------------------------------------------------------------
    // Fetching a model is minutes of work; an admin HTTP request is seconds. So every
    // route that downloads weights STARTS a job and returns at once, and the panel —
    // already polling /lol/admin/state every 5 s — renders the progress. The job slot
    // and the download slot are makeJobs' (module level, tested on their own).
    jobBox.view = jobView;   // from here on, the snapshot can report `busy`
    // A control's job, or, with `inJob` (the progress of a job already running: a preset's Apply), its body run inside
    // that job and awaited: one job and one restart chain, never a job inside a job.
    const jobOr = (inJob, kind, label, fn) => (inJob ? fn(inJob, { cancelled: () => false }) : runJob(kind, label, fn));

    // --- backend control ---------------------------------------------------------
    // Reload llama-server for whatever the in-memory config now says, then regenerate
    // the routing. Every llama.cpp setting is argv, so "changing a setting" IS a restart
    // of the process — there is no lighter path.
    async function reloadLlamacpp(progress) {
        progress('stopping the current model', null);
        await stopLlamacpp();
        const r = await startLlamacpp(progress);
        if (!r.ok) return { ok: false, error: r.message };
        progress('reloading routing', null);
        if (!(await restartProxy())) return { ok: false, error: 'The model loaded but the proxy did not come back.' };
        if (beacon) beacon.kick();
        return { ok: true };
    }

    // Switch which engine answers the model clients auto-select (§5.5): Ollama (the catalog, a few people), llama.cpp
    // (one model, fastest on a small card), vLLM (one model, many people on a big NVIDIA GPU), or an external server
    // (only while the file names one: a developer set it up). One engine at a time: the current one stops FIRST, and
    // a stop that fails changes nothing (two engines on one GPU is the failure this prevents). The flags are written
    // so exactly one is true; the name moves with the switch (carryNameAcross). A target that does not come up puts
    // the flags, the names and the previous engine back.
    const ENGINE_NAMES = { ollama: 'Ollama', llamacpp: 'llama.cpp', vllm: 'vLLM', external: 'the external server' };
    // Basalt, when the farm runs it in the external slot (BASALT_ENGINE_PLAN): named in the switch's messages.
    Object.defineProperty(ENGINE_NAMES, 'external', { get: () => (config.external.basalt ? 'Basalt' : config.external.strata ? 'Strata' : 'the external server'), enumerable: true });
    // The External button: while the file holds an external server a developer wrote, except one on the port of the
    // vLLM this farm runs (switching to it would stop that vLLM and find nothing there).
    function externalConfigured() {
        const raw = readRawConfig(configPath);
        if (!(raw && raw.external && typeof raw.external === 'object')) return false;
        return !(engineOf(config) === 'vllm' && loopbackPort(config.external.baseUrl) === config.vllm.port);
    }
    // Why vLLM cannot be switched to or started now (checked up front, before anything stops), or null.
    async function vllmRefusal() {
        if (!vllmSup.ok) return vllmMod.UNSUPPORTED;
        const d = jobs.downloading();
        if (d && d.kind === 'install') return 'vLLM is being installed: wait for it, or stop it.';
        if (!vllmProbe || !vllmProbe.st) await checkVllm();
        const pr = vllmMod.problemsFrom({ ...vllmProbe, installKind: d ? d.kind : null }, config);
        if (pr.problems.length) return pr.problems[0];
        // An explicit memory for conversations can be checked against one person's window now; Automatic is
        // worked out at the start, once the current engine has left the GPU.
        if (config.vllm.kvCacheGib !== 'auto') {
            const plan = vllmMod.planFor(config, vllmProbe.st, vllmMod.memOf(vllmProbe.st), pluginReserves());
            if (!plan.ok) return plan.reason;
        }
        return null;
    }
    function snapshotEngineState() {
        const defEntry = defaultModelEntry(config);
        const mem = {
            flags: Object.fromEntries(['external', 'vllm', 'llamacpp'].map((s) => [s, !!config[s].enabled])),
            alias: Object.fromEntries(['external', 'vllm', 'llamacpp'].map((s) => [s, config[s].alias])),
            modelAlias: config.modelAlias ?? null,
            defAlias: defEntry ? defEntry.alias : undefined,
        };
        // The FILE goes back to exactly what it held, so a fallback's in-memory names are never written by a rollback.
        const raw = readRawConfig(configPath);
        const disk = raw && JSON.parse(JSON.stringify({
            sections: Object.fromEntries(['external', 'vllm', 'llamacpp'].map((s) => [s, s in raw ? { v: raw[s] } : null])),
            modelAlias: 'modelAlias' in raw ? { v: raw.modelAlias } : null,
            models: 'models' in raw ? { v: raw.models } : null,
        }));
        return () => {
            for (const s of ['external', 'vllm', 'llamacpp']) { config[s].enabled = mem.flags[s]; config[s].alias = mem.alias[s]; }
            config.modelAlias = mem.modelAlias;
            if (defEntry) { if (mem.defAlias) defEntry.alias = mem.defAlias; else delete defEntry.alias; }
            if (!disk) return;
            patchConfigFile(configPath, (r) => {
                for (const [s, v] of Object.entries(disk.sections)) { if (v) r[s] = v.v; else delete r[s]; }
                if (disk.modelAlias) r.modelAlias = disk.modelAlias.v; else delete r.modelAlias;
                if (disk.models) r.models = disk.models.v; else delete r.models;
                return r;
            });
        };
    }
    function setEngineFlags(want) {
        for (const s of ['external', 'vllm', 'llamacpp']) config[s].enabled = s === want;
        const r = patchConfigFile(configPath, (raw) => {
            raw.llamacpp = { ...(raw.llamacpp || {}), enabled: want === 'llamacpp' };
            if (raw.vllm || want === 'vllm') raw.vllm = { ...(raw.vllm || {}), enabled: want === 'vllm' };
            if (raw.external) raw.external = { ...raw.external, enabled: want === 'external' };
            return raw;
        });
        return notSaved(r);
    }
    async function stopEngine(e, progress) {
        if (e === 'llamacpp') { progress('stopping llama.cpp', null); await stopLlamacpp(); return { ok: true }; }
        if (e === 'ollama') { await evictOllama(progress); return { ok: true }; }
        if (e === 'vllm') {
            progress('stopping vLLM', null);
            const was = vllmState.phase;
            setVllmPhase('stopping');
            const r = await stopVllmProcess();
            setVllmPhase(r.ok ? 'stopped' : was);
            return r;
        }
        if (e === 'external' && config.external.basalt) { progress('stopping Basalt', null); await stopBasalt(); return { ok: true }; }
        if (e === 'external' && config.external.strata) { progress('stopping Strata', null); return stopStrata(); }
        return { ok: true };   // an operator-run external server is not ours to stop
    }
    async function startEngine(e, progress) {
        if (e === 'vllm') return startVllm(progress);
        if (e === 'llamacpp') return startLlamacpp(progress);
        if (e === 'external' && config.external.basalt) return startBasalt(progress);
        if (e === 'external' && config.external.strata) return startStrata(progress);
        if (e === 'external') {
            return (await externalAlive(config.external)) ? { ok: true }
                : { ok: false, message: `The external server at ${config.external.baseUrl} does not answer.` };
        }
        progress('sizing the context window', null);
        await resolveOllamaContext(progress);
        return { ok: true };
    }
    // `inJob` = the progress of a job already running (a preset's Apply): the switch runs inside it, awaited, instead of
    // starting a job of its own.
    async function setBackend(engine, inJob = null) {
        const want = String(engine || '').toLowerCase().replace('llama.cpp', 'llamacpp');
        if (!['ollama', 'llamacpp', 'vllm', ...(externalConfigured() ? ['external'] : [])].includes(want)) {
            return { ok: false, error: 'Pick Ollama, llama.cpp or vLLM.' };
        }
        const from = engineOf(config);
        if (from === want) return { ok: true, already: true, engine: want };
        if (want === 'external' && config.external.strata && strataState.replacing) return { ok: false, error: UPDATING };   // before the one that serves is stopped
        if (!inJob && busy()) return busyErr();
        // The external server is a vLLM on this computer the farm can run as it is (§9): switching to vLLM then means
        // keeping it, with nothing restarted, not stopping it to start the same thing again.
        if (want === 'vllm' && from === 'external' && takeOverOffer) {
            return inJob ? { ok: false, error: 'Press Let the farm run vLLM in the vLLM section first.' } : serialize(() => vllmTakeOverRun());
        }
        if (want === 'llamacpp' && !(llamacpp.installed(config.llamacpp.binDir) || llamacpp.supported())) {
            return { ok: false, error: 'Not available on this computer: there is no ready-made llama.cpp for it.' };
        }
        if (want === 'vllm') { const why = await vllmRefusal(); if (why) return { ok: false, error: why }; }
        if (!inJob && busy()) return busyErr();   // the check above can take a while
        return jobOr(inJob, 'backend', `Switching to ${ENGINE_NAMES[want]}`, async (progress) => {
            const restore = snapshotEngineState();
            const stopped = await stopEngine(from, progress);
            if (!stopped.ok) return { ok: false, error: `${stopped.error} Nothing changed: ${ENGINE_NAMES[from]} keeps serving.` };
            const warn = setEngineFlags(want);
            const plan = carryNameAcross(config, from, want);
            applyNamePlan(config, plan);
            persistNamePlan(plan);
            if (want === 'vllm') setVllmPhase('starting', 'starting vLLM');
            let r = await startEngine(want, progress);
            if (r.ok) {
                progress('reloading routing', null);
                if (!(await restartProxy())) r = { ok: false, message: 'The proxy did not come back.' };
            }
            if (r.ok) {
                if (want !== 'vllm') setVllmPhase(null);
                setEngineUp(want === 'ollama' ? null : true);
                if (liveReady) liveHealth.engineFallbackReason = null;
                vllmBootError = null;   // the panel's "vLLM could not start" belongs to the engine that served before
                await refreshOcrModel();
                writeRuntimeState();
                return { ok: true, message: `${ENGINE_NAMES[want]} is now serving.${warn || ''}` };
            }
            // Undo: nothing half-started keeps the GPU, then the flags, the names and the previous engine come back.
            progress('undoing the switch', null);
            if (want !== from) await stopEngine(want, () => {});
            restore();
            const back = await startEngine(from, () => {});
            if (from !== 'vllm') setVllmPhase(null);
            await restartProxy();
            await refreshOcrModel();
            writeRuntimeState();
            kickBox.fn();
            return { ok: false, error: `${r.message} The switch was undone${back.ok ? '' : `, but ${ENGINE_NAMES[from]} did not come back either: ${back.message}`}.` };
        });
    }

    // ---- vLLM's own controls (the panel's vLLM card, §7.2) ----------------------------------------------------
    // What an install or a download leaves free on the disk it fills (on Windows, WSL's disk grows on drive C: and
    // never shrinks: a full C: stops Windows itself).
    const DISK_KEEP_GB = 10;
    function hostFitOf() {
        const f = hostGpu.name && hostGpu.gb ? vllmMod.gpuFit(config, hostGpu.gb) : null;
        return f && { gb: hostGpu.gb, fits: f.fits, needGb: Math.ceil(f.needGib) };
    }
    function vllmAdminState() {
        const v = config.vllm; const e = vllmMod.vllmEntry(config);
        const st = vllmProbe && vllmProbe.st;
        const dl = jobs.downloading();
        // The farm's own install or download is on the download bar, so the checklist does not list it as one "started
        // earlier"; a switch or a start still refuses during an install (vllmRefusal, startVllm).
        const pr = vllmProbe ? vllmMod.problemsFrom({ ...vllmProbe, installKind: dl ? 'download' : null }, config) : null;
        const inst = st && vllmTarget ? st.installs.find((i) => i.root === vllmTarget.root) : null;
        const onDisk = (x) => vllmMod.diskOf(st, x);
        const gb = (n) => Math.round(n * 10) / 10;
        // What the panel's rows and trade line work with (§7.1): the card, the model's memory per person and its
        // window, what Automatic memory gives (what vLLM runs with, else worked out from the last check; null when
        // vLLM runs with a set amount, which leaves no free memory to measure), and the Automatic people at once.
        const mem = st && st.gpu ? vllmMod.memOf(st) : null;
        const f = vllmMod.facts(e);
        const disk = e && onDisk(e);
        let autoKvGib = null;
        if (v.kvCacheGib === 'auto' && vllmState.phase === 'ready') autoKvGib = v.kvResolvedGib ?? null;
        else if (mem && e && !st.running) {
            const p = vllmMod.planFor({ ...config, vllm: { ...v, kvCacheGib: 'auto' } }, st, mem, pluginReserves());
            autoKvGib = p.ok ? p.kvGib : null;
        }
        const pool = vllmState.phase === 'ready' && v.kvResolvedGib != null ? v.kvResolvedGib : (v.kvCacheGib === 'auto' ? autoKvGib : v.kvCacheGib);
        const auto = e ? vllmMod.seatsAuto(e, st && st.gpu ? st.gpu.name : null, v.contextLength, vllmMod.peopleFit(pool, v.contextLength, f)) : null;
        return {
            enabled: !!v.enabled, supported: vllmSup.ok,
            probe: vllmProbe ? { at: vllmProbe.at, oks: pr.oks, problems: pr.problems, warnings: pr.warnings, gpuTooSmall: pr.gpuTooSmall } : null,
            // What nvidia-smi showed at boot, before any check: the vLLM button says at once that no model of the list
            // fits this GPU (an RTX 4070 or 4080), or that no NVIDIA GPU was found, instead of offering to set it up.
            hostFit: hostFitOf(),
            noNvidia: !hostGpu.name,
            installed: !!inst, version: inst ? inst.version : null, pinned: v.version,
            root: vllmTarget ? vllmTarget.root : v.root, distro: vllmTarget ? vllmTarget.distro : v.distro, port: v.port,
            hostDrive: vllmProbe ? vllmProbe.hostDrive : null,   // Windows: the drive that holds WSL's disk
            alias: v.alias, model: v.model,
            library: (v.library || []).map((x) => {
                const m = onDisk(x);
                return { ...x, downloaded: !!(m && !m.partial), partial: !!(m && m.partial), gbOnDisk: m ? gb(m.gb) : null, active: x.id === v.model, generic: vllmMod.isGeneric(x) };
            }),
            foundFolders: st ? st.models.filter((m) => m.folder && !(v.library || []).some((x) => !x.path && vllmMod.folderOf(x) === m.folder)).map((m) => ({ folder: m.folder, gb: gb(m.gb) })) : [],
            contextLength: v.contextLength, parallel: v.parallel, parallelResolved: v.parallelResolved ?? null,
            maxNumSeqs: v.maxNumSeqs, maxNumSeqsResolved: v.maxNumSeqsResolved ?? null,
            kvCacheGib: v.kvCacheGib, kvResolvedGib: v.kvResolvedGib ?? null,
            phase: vllmState.phase, phaseText: vllmState.text, percent: vllmState.percent, adopted: vllmState.adopted,
            bootError: vllmBootError, bootErrorRan: vllmBootErrorRan, poolTokens: vllmState.poolTokens, peopleFit: vllmState.peopleFit, guardLine: vllmState.guardLine,
            running: vllmState.phase === 'ready' || !!vllmChild,
            measured: e && st && st.gpu ? vllmMod.measuredFor(e, st.gpu.name) : null,
            launchSettings: vllmState.launchSettings,
            facts: { kvBytesPerToken: f.kvBytesPerToken, stateBytes: f.stateBytes, nativeCtx: f.nativeCtx || (disk && disk.native) || null },
            autoKvGib, seatsAuto: auto,
            cardGib: mem ? gb(mem.totalGib) : null, unified: mem ? !!mem.unified : null,
            ocrReserveGib: config.ocr.enabled ? v.ocrReserveGib : 0,
            embedReserveGib: embedReserveGib(),
            sttReserveGib: sttReserveGib(),
            svgReserveGib: svgReserveGib(),
            minFreeGb: v.minFreeGb === 'auto' ? (mem && mem.unified ? 8 : null) : (v.minFreeGb || null),
            // Install is offered once the check sees a GPU this vLLM can use, big enough for a model of the list, and
            // the tools a start needs; Update when another version is there.
            installable: !!(st && st.gpu && st.curl && st.cc && ['x86_64', 'aarch64'].includes(st.arch) && pr && !pr.gpuTooSmall),
            venvLink: !!(inst && inst.link),
            installing: !!(st && st.installing),
            // "Let the farm run vLLM" (§9): the offer, then what was done, with Undo while it is possible.
            takeOver: takeOverOffer ? { root: takeOverOffer.root, running: takeOverOffer.running, distro: takeOverOffer.distro, platform: process.platform } : null,
            takenOver: takeOverDone ? { root: takeOverDone.offer.root, platform: process.platform, undo: takeOverUndoable() } : null,
            // Windows: WSL's Linux disk, where vLLM and its models live (the card's Move, storage section below).
            wslDisk: wslDiskInfo ? { distro: wslDiskInfo.distro, folder: wslDiskInfo.folder, gb: wslDiskInfo.bytes == null ? null : Math.round(wslDiskInfo.bytes / 1e8) / 10, drive: wslDiskInfo.drive } : null,
            wslMoving,
            storageDir: config.storage.dir || null,   // the WSL disk move offers <dir>\wsl\<distro> (one folder for everything)
        };
    }
    // Check this computer again (the panel's Check again, and the first open of the vLLM card), and whether a vLLM
    // the farm routes to as an external server can be taken over.
    async function vllmCheck() {
        if (wslMoving) return { ok: false, error: 'WSL\'s Linux disk is moving: the check waits until it is done.' };
        await checkVllm();
        wslDiskInfo = await vllmMod.wslDisk(wslDistroNow()).catch(() => null);
        await detectTakeOver();
        return { ok: true, vllm: vllmAdminState() };
    }

    // ---- "Let the farm run vLLM" (§9): a vLLM on this computer that the farm routes to as an external server ----
    // The farm offers it and a person clicks it (the owner's question (a)): looked for once the farm is public (it
    // can boot WSL's distribution, so it never holds the boot up) and on Check again.
    // The configured engine is an external server on this computer: its port, else null. Read from the file: a farm
    // whose external server did not answer at its start serves another engine in memory.
    function localExternalPort() {
        const raw = readRawConfig(configPath);
        if (!(raw && raw.external && raw.external.enabled === true)) return null;
        return loopbackPort(config.external.baseUrl);
    }
    async function detectTakeOver() {
        const port = vllmSup.ok && !takeOverDone ? localExternalPort() : null;
        if (!port) { takeOverOffer = null; return null; }
        const pr = await vllmMod.takeOverProbe(config, port, { hostGpu });
        const plan = vllmMod.takeOverPlan(config, pr.st, port, { answering: await externalAlive(config.external, 3000) });
        takeOverOffer = plan && { ...plan, probe: pr };
        if (plan) log.info(`A vLLM on this computer, from ${plan.root}: the panel offers to let the farm run it.`);
        // A check that could not run says why (it was silent on the PRO 6000, 2026-10-08: status.sh was missing).
        else if (!pr.st && pr.stError) log.warn(`Could not look for a vLLM the farm could run: ${pr.stError}`);
        return takeOverOffer;
    }
    // The routing LiteLLM runs with, its keys aside: a take-over that leaves it the same restarts nothing.
    const routingOf = () => JSON.stringify(buildLitellmConfig(config, peers), (k, v) => (k === 'api_key' ? undefined : v));
    const takeOverTail = () => (process.platform === 'win32'
        ? ' If this computer started vLLM at log on before, that now only opens the Farm app.'
        : ' If a service started it at boot before (lol-vllm), that service starts nothing now: to remove it, run  sudo systemctl disable lol-vllm .');
    // §9.3: the file first (a copy, then the vllm block in and the external block out), then serve.sh's marker (the
    // old launchers do nothing from now on), then in memory. A server that serves as the external engine now is kept
    // as it runs: same process, and LiteLLM is not restarted when its routing stays the same. Otherwise (it did not
    // answer when the farm started, or it is still starting) the farm switches to it as a boot does.
    async function vllmTakeOverRun() {
        if (takeOverDone) return { ok: true, already: true };
        const offer = await detectTakeOver();   // what runs now, not what ran when the panel was drawn
        if (!offer) return { ok: false, error: 'There is no vLLM on this computer that the farm can run as it is now. Press Check again.' };
        const before = { external: { ...config.external }, vllm: config.vllm, target: vllmTarget, probe: vllmProbe };
        const routeBefore = routingOf();
        const from = engineOf(config);
        const f = takeOverFile(configPath, offer.block);
        if (!f.ok) return { ok: false, error: `The farm could not save its settings (${f.error}), so nothing changed.` };
        const t = { platform: process.platform, distro: offer.distro, root: offer.root, port: offer.port };
        const m = await vllmMod.setMarker(t, true);
        if (!m.ok) { undoTakeOverFile(configPath); return { ok: false, error: `${m.error} Nothing changed.` }; }
        config.vllm = ConfigSchema.shape.vllm.parse(readRawConfig(configPath).vllm);
        config.external.enabled = false;
        const llamacppWasOn = config.llamacpp.enabled;
        config.llamacpp.enabled = false;   // one engine on, as the file now says (takeOverFile)
        vllmTarget = t; vllmProbe = offer.probe; vllmBootError = null; takeOverOffer = null;
        if (liveReady) liveHealth.engineFallbackReason = null;
        if (offer.running && offer.ready && from === 'external') {
            adoptVllm(offer.resolved);
            const same = routingOf() === routeBefore;
            if (same) writeLitellmConfig(config, yamlPath, peers);   // the file only: LiteLLM already routes this way
            else await restartProxy();
            setEngineUp(true);
            writeRuntimeState();
            takeOverDone = { offer, before, wrote: fsMod.readFileSync(configPath, 'utf8') };
            log.ok(`The farm runs the vLLM from ${offer.root} now: kept running${same ? ', nothing restarted' : ''}.`);
            return { ok: true, message: `The farm now runs vLLM. ${same ? 'Nothing was restarted.' : 'vLLM kept running.'}${takeOverTail()}` };
        }
        if (from === 'llamacpp' || llamacppWasOn) await stopLlamacpp();   // the stand-in engine leaves the GPU (Ollama's models: startVllm)
        setVllmPhase('starting', 'starting vLLM');
        if (routingOf() !== routeBefore) await restartProxy(); else writeLitellmConfig(config, yamlPath, peers);
        await refreshOcrModel();
        writeRuntimeState();
        takeOverDone = { offer, before: null, wrote: null };
        log.ok(`The farm runs the vLLM from ${offer.root} now, and starts it.`);
        return startVllmJob('Starting vLLM', { waitOnly: offer.running });
    }
    // Undo (§9.4), while vLLM still runs as it was taken over and nothing was saved since: the copy of the file back,
    // the marker away, the external server routed again; vLLM keeps running.
    function takeOverUndoable() {
        const d = takeOverDone;
        if (!d || !d.before || vllmState.phase !== 'ready' || !vllmState.adopted) return false;
        try { return fsMod.readFileSync(configPath, 'utf8') === d.wrote; } catch { return false; }
    }
    async function vllmUndoTakeOver() {
        if (!takeOverUndoable()) return { ok: false, error: 'Undo is possible only until a setting changes or the farm restarts.' };
        const d = takeOverDone; const t = vllmTarget;
        const m = await vllmMod.setMarker(t, false);
        if (!m.ok) return { ok: false, error: `${m.error} Nothing changed.` };
        const f = undoTakeOverFile(configPath);
        if (!f.ok) { await vllmMod.setMarker(t, true); return { ok: false, error: `The farm could not put its settings back (${f.error}), so nothing changed.` }; }
        const routeNow = routingOf();
        config.external = d.before.external; config.vllm = d.before.vllm; vllmTarget = d.before.target; vllmProbe = d.before.probe;
        vllmState.adopted = false; vllmState.launchSettings = null; setVllmPhase(null);
        if (routingOf() === routeNow) writeLitellmConfig(config, yamlPath, peers); else await restartProxy();
        writeRuntimeState();
        kickBox.fn();
        takeOverDone = null; takeOverOffer = d.offer;   // offered again
        log.ok(`Take-over undone: the farm routes to the vLLM from ${t.root} without running it.`);
        return { ok: true, message: 'Back as before: the farm routes to vLLM without running it.' };
    }
    function vllmStart() {
        if (engineOf(config) !== 'vllm') return { ok: false, error: 'vLLM is not this farm\'s engine: switch to it first.' };
        if (vllmState.phase === 'ready') return { ok: true, already: true };
        if (busy()) return busyErr();
        const d = jobs.downloading();
        if (d && d.kind === 'install') return { ok: false, error: 'vLLM is being installed: wait for it, or stop it.' };
        return startVllmJob('Starting vLLM');
    }
    // The operator's Stop: nobody can chat until Start or a switch, so the farm says it is unhealthy and clients
    // fail over. Not kept across a farm restart (the owner's question (b): the next start starts vLLM).
    function vllmStop() {
        if (engineOf(config) !== 'vllm') return { ok: false, error: 'vLLM is not this farm\'s engine.' };
        if (busy()) return busyErr();
        return runJob('engine', 'Stopping vLLM', async (progress) => {
            const r = await stopEngine('vllm', progress);
            if (!r.ok) return { ok: false, error: r.error };
            setEngineUp(false);
            writeRuntimeState();
            return { ok: true, message: 'vLLM is stopped, so nobody can chat. Press Start vLLM, or switch to another engine.' };
        });
    }
    // Download a model of the vLLM list, in the download slot (D7): it runs while vLLM serves another model, and
    // a stopped download keeps the files it finished.
    function vllmDownload(id) {
        if (wslMoving) return { ok: false, error: 'WSL\'s Linux disk is moving: wait for it to finish.' };
        const e = (config.vllm.library || []).find((x) => x.id === id);
        if (!e) return { ok: false, error: 'That model is not in the vLLM list.' };
        if (!e.repo) return { ok: false, error: `${e.label} is a folder on this computer: there is nothing to download.` };
        if (!vllmSup.ok) return { ok: false, error: vllmMod.UNSUPPORTED };
        let target = null;
        return runDownload('download', `Downloading ${e.label}`, async (progress, ctl) => {
            progress('checking this computer', null);
            await checkVllm();   // what is on disk now: the space, the part already downloaded
            target = vllmTarget;
            if (!target || !vllmProbe.st) return { ok: false, error: 'This computer did not answer the check. Press Check again.' };
            // The download uses the `hf` of vLLM's own environment.
            if (!vllmProbe.st.installs.some((i) => i.root === target.root)) return { ok: false, error: 'vLLM is not installed on this computer yet: press Install vLLM first.' };
            const disk = vllmMod.diskCheck(vllmProbe, e, { keepGb: DISK_KEEP_GB, button: 'Download', distro: target.distro });
            if (disk.problem) return { ok: false, error: disk.problem };
            writeRuntimeState();
            const r = await vllmMod.install(target, { steps: 'model', repo: e.repo, folder: vllmMod.folderOf(e), configRepo: e.configRepo, openThink: e.openThink, version: config.vllm.version, sizeGb: e.sizeGb },
                (p) => {
                    if (p.bytes != null) progress(vllmMod.installStepText('model', { label: e.label, bytes: p.bytes, total: p.total }), p.total ? (p.bytes / p.total) * 100 : null, { bytes: p.bytes, total: p.total });
                    else progress(vllmMod.installStepText(p.step, { label: e.label, version: config.vllm.version }), null);
                });
            await checkVllm().catch(() => null);
            if (ctl.cancelled()) return { ok: false, error: 'Stopped. Press Download again to go on: the files it finished are kept.' };
            if (!r.ok) return { ok: false, error: vllmMod.downloadFailure(r, e.repo) };
            return { ok: true, message: `${e.label} is downloaded.` };
        }, { cancel: () => (target ? vllmMod.stopInstall(target) : null), about: e.id, onSettled: writeRuntimeState });
    }
    // Install vLLM, or update it to the version this farm was tested with (§4.3), in the download slot: install.sh
    // makes its Python environment and installs vLLM (about 8 GB), then downloads the chosen model. The farm keeps
    // serving meanwhile, and a stopped install keeps what it finished. Refused while vLLM runs from that folder:
    // its files are in use.
    function vllmInstall() {
        if (!vllmSup.ok) return { ok: false, error: vllmMod.UNSUPPORTED };
        if (wslMoving) return { ok: false, error: 'WSL\'s Linux disk is moving: wait for it to finish.' };
        // The farm's own phase decides first; the probe's `running` is read again only after the fresh check below
        // (the last Check's probe still said "running" after Stop vLLM, so Update was refused until Check, 2026-11-14).
        const ownRunning = () => engineOf(config) === 'vllm' && !['stopped', 'guard', 'failed', null].includes(vllmState.phase);
        const runningHere = () => ownRunning() || !!(vllmProbe && vllmProbe.st && vllmProbe.st.running);
        const update = !!(vllmProbe && vllmProbe.st && vllmTarget && vllmProbe.st.installs.some((i) => i.root === vllmTarget.root));
        const button = update ? 'Update vLLM' : 'Install vLLM';
        if (ownRunning()) return { ok: false, error: `vLLM is running from this folder, so it cannot be ${update ? 'updated' : 'installed'} now: press Stop vLLM first.` };
        const e = vllmMod.vllmEntry(config);
        let target = null;
        return runDownload('install', update ? 'Updating vLLM' : 'Installing vLLM', async (progress, ctl) => {
            progress('checking this computer', null);
            await checkVllm();
            target = vllmTarget;
            if (!target || !vllmProbe.st) return { ok: false, error: 'This computer did not answer the check. Press Check again.' };
            if (runningHere()) return { ok: false, error: `vLLM is running from ${target.root}: press Stop vLLM first, then ${button} again.` };
            const disk = vllmMod.diskCheck(vllmProbe, e && e.repo ? e : null, { venv: true, keepGb: DISK_KEEP_GB, button, distro: target.distro });
            if (disk.problem) return { ok: false, error: disk.problem };
            writeRuntimeState();
            const label = e ? e.label : 'the model';
            const r = await vllmMod.install(target, {
                steps: e && e.repo ? 'venv,model' : 'venv', repo: e && e.repo, folder: e && vllmMod.folderOf(e), configRepo: e && e.configRepo, openThink: !!(e && e.openThink), version: config.vllm.version, sizeGb: e && e.sizeGb,
            }, (p) => {
                if (p.bytes != null) progress(vllmMod.installStepText('model', { label, bytes: p.bytes, total: p.total }), p.total ? (p.bytes / p.total) * 100 : null, { bytes: p.bytes, total: p.total });
                else progress(vllmMod.installStepText(p.step, { label, version: config.vllm.version }), null);
            });
            await checkVllm().catch(() => null);
            if (ctl.cancelled()) return { ok: false, error: `Stopped. Press ${button} again to go on: what it finished is kept.` };
            if (!r.ok) {
                return { ok: false, error: r.kind ? vllmMod.downloadFailure(r, e && e.repo, button)
                    : `${update ? 'Updating' : 'Installing'} vLLM stopped: ${String(r.error || 'no answer').slice(0, 200)}. Press ${button} again to try once more.` };
            }
            if (!config.vllm.root) { config.vllm.root = target.root; persist('vllm', { root: target.root }); }   // remembered once used
            return { ok: true, message: `vLLM ${config.vllm.version} is installed${e && e.repo ? `, with ${e.label}` : ''}.` };
        }, { cancel: () => (target ? vllmMod.stopInstall(target) : null), onSettled: writeRuntimeState });
    }
    // Stop on the download bar: the farm's own download or install; else one started earlier that the check found
    // still running (the checklist's "Stop it").
    async function cancelDownload() {
        if (jobs.downloading()) return jobs.cancel('download');
        if (!(vllmTarget && vllmProbe && vllmProbe.st && vllmProbe.st.installing)) return { ok: false, error: 'Nothing is running there.' };
        await vllmMod.stopInstall(vllmTarget);
        await checkVllm().catch(() => null);
        return { ok: true, message: 'Stopped. Press Download again to go on: the files it finished are kept.' };
    }
    // Add a model to the vLLM list (§4.4): a Hugging Face name or link, or a folder already on this computer. It only
    // remembers it: Download, then Use this.
    function vllmLibraryAdd(body = {}) {
        const st = vllmProbe && vllmProbe.st;
        const r = vllmMod.newLibraryEntry(body, config.vllm.library || [], st ? st.models : []);
        if (r.error) return { ok: false, error: r.error };
        config.vllm.library = [...(config.vllm.library || []), r.entry];
        // A built-in model added back is no longer one the operator removed.
        config.vllm.removed = (config.vllm.removed || []).filter((id) => id !== r.entry.id);
        const warn = persist('vllm', { library: config.vllm.library, removed: config.vllm.removed });
        return { ok: true, id: r.entry.id, message: `${r.entry.label} is in the list.${r.entry.repo ? ' Press Download, then Use this.' : ''}${warn || ''}` };
    }
    // Remove one from the list, and with `deleteFiles` its folder too. Never the chosen model, the one running, or
    // one being downloaded.
    async function vllmLibraryRemove(body = {}) {
        const lib = config.vllm.library || [];
        const e = lib.find((x) => x.id === body.id);
        if (!e) return { ok: true, already: true };
        const runningModel = vllmState.launchSettings && vllmState.phase === 'ready' ? vllmState.launchSettings.modelId : null;
        if (e.id === config.vllm.model || e.id === runningModel) return { ok: false, error: `${e.label} is the model vLLM serves: pick another one with Use this first.` };
        const d = jobs.downloading();
        if (d && d.about === e.id) return { ok: false, error: `${e.label} is being downloaded: stop the download first.` };
        let deleted = '';
        // A folder used where it is (by path) is the operator's: only its line goes, never its files.
        if (body.deleteFiles && !e.path) {
            if (wslMoving) return { ok: false, error: 'WSL\'s Linux disk is moving: delete its files once it is done.' };
            if (!vllmTarget) await checkVllm();
            if (!vllmTarget) return { ok: false, error: 'This computer did not answer the check. Press Check again.' };
            const r = await vllmMod.removeFolder(vllmTarget, vllmMod.folderOf(e));
            if (!r.ok) return { ok: false, error: r.error };
            deleted = ' Its files are deleted.';
        }
        config.vllm.library = lib.filter((x) => x !== e);
        // A built-in model stays out at the next start, when the list is completed with the built-ins it lacks.
        if (VLLM_LIBRARY.some((x) => x.id === e.id) && !(config.vllm.removed || []).includes(e.id)) config.vllm.removed = [...(config.vllm.removed || []), e.id];
        const warn = persist('vllm', { library: config.vllm.library, removed: config.vllm.removed || [] });
        if (body.deleteFiles) await checkVllm().catch(() => null);
        return { ok: true, message: `${e.label} is out of the list.${deleted}${warn || ''}` };
    }
    // vLLM's own log, its last lines (the panel's Show the log).
    async function vllmLog(lines = 200) {
        const n = Math.max(10, Math.min(1000, Math.round(Number(lines)) || 200));
        if (wslMoving) return { ok: true, lines: ['WSL\'s Linux disk is moving: vLLM\'s log is inside it, readable once the move is done.'] };
        if (!vllmTarget && vllmSup.ok) await checkVllm().catch(() => null);
        if (!vllmTarget) return { ok: true, lines: [] };
        const r = await vllmMod.readLog(vllmTarget, { lastLines: n });
        return { ok: true, lines: r.text ? r.text.split('\n') : [] };
    }
    // "Use this" while another engine serves: the model a switch to vLLM will serve. It must be downloaded.
    function chooseVllmModel(id) {
        const e = (config.vllm.library || []).find((x) => x.id === id);
        if (!e) return { ok: false, error: 'That model is not in the vLLM list.' };
        if (e.id === config.vllm.model) return { ok: true, already: true, message: `${e.label} is already the one vLLM serves.` };
        const st = vllmProbe && vllmProbe.st;
        const m = vllmMod.diskOf(st, e);
        if (!m || m.partial) return { ok: false, error: e.path ? `${e.label} is not in ${e.path} any more.` : `${e.label} is not downloaded yet: press Download next to it.` };
        config.vllm.model = e.id;
        const warn = persist('vllm', { model: e.id });
        return { ok: true, message: `vLLM will serve ${e.label} when you switch to it.${warn || ''}` };
    }

    // Persist a name plan from carryNameAcross (litellm.js — the pure half, where the
    // rule and its tests live). Only an operator's engine SWITCH persists names; a
    // fallback applies its plan in memory only (engineFallback).
    function persistNamePlan(plan) {
        if ('vllmAlias' in plan) persist('vllm', { alias: plan.vllmAlias });
        if ('externalAlias' in plan) persist('external', { alias: plan.externalAlias });
        if ('llamacppAlias' in plan) persist('llamacpp', { alias: plan.llamacppAlias });
        if ('modelAlias' in plan) patchConfigFile(configPath, (raw) => { raw.modelAlias = plan.modelAlias; return raw; });
        if ('defaultAlias' in plan) persistModels();
    }

    // A llama.cpp rename also renames the standby Ollama default when that default
    // carries its OWN alias (carried there by an earlier switch): a switch back — or a
    // crash fallback, which keeps an operator's own Ollama name — would otherwise serve
    // the stale one. Returns an undo for the rename's rollback path.
    function syncStandbyDefaultName(name) {
        const def = defaultModelEntry(config);
        const prev = def && (def.alias || '').trim();
        if (!def || !prev || prev === name) return () => {};
        if (config.models.some((m) => m !== def && ((m.alias || '').trim() || m.id) === name)) return () => {};
        def.alias = name;
        persistModels();
        return () => { def.alias = prev; persistModels(); };
    }

    // The refusal every engine knob gives while a server the farm does not run serves: its model, window and
    // concurrency are its own (§7.7, in plain words: no config key reaches the operator, D10).
    function externalRefusal() {
        return { ok: false, error: `This farm routes to a server it does not run, so its model, context and people at once are that server's own. To change them here, switch to Ollama, llama.cpp or vLLM.` };
    }

    // Swap the .gguf llama-server loads: either a library entry (`id`) or any .gguf URL
    // (`url`), which is what makes "add a model" a real operation and not a config edit.
    // Rolls the config back and reloads the previous weights if the new ones don't come
    // up — a mistyped URL must not leave the farm with no backend.
    // While another engine serves, it CHOOSES the model a switch to llama.cpp will serve (owner, 2026-10-09): the
    // download runs now as the job, and the engine that serves keeps serving.
    function setLlamacppModel(sel) {
        if (busy()) return busyErr();
        const lib = config.llamacpp.library || [];
        let url = null; let mmproj = null; let mtpOk = null; let label = null;
        if (sel && sel.id) {
            const e = lib.find((x) => x.id === sel.id);
            if (!e) return { ok: false, error: `Unknown model "${sel.id}".` };
            url = e.url || e.path; mmproj = e.mmproj || null; mtpOk = e.mtp; label = e.label;
        } else if (sel && sel.url) {
            url = String(sel.url).trim();
            if (!URL_RX.test(url)) return { ok: false, error: 'That does not look like a URL.' };
            mmproj = sel.mmproj ? String(sel.mmproj).trim() : null;
            const clash = llamacpp.nameClash(config, [llamacpp.normalizeModelUrl(url), mmproj]);
            if (clash) return { ok: false, error: clash };
            label = url.split('/').pop();
        } else {
            return { ok: false, error: 'Choose a model, or give a .gguf URL.' };
        }
        const serving = engineOf(config) === 'llamacpp';
        if (url === config.llamacpp.model && (serving || llamacpp.onDisk(url))) return { ok: true, already: true, model: url };

        const before = { model: config.llamacpp.model, mmproj: config.llamacpp.mmproj, mtp: config.llamacpp.mtp };
        // Guard the one failure this project keeps hitting: MTP on a quant whose head
        // Unsloth stripped makes llama-server refuse to boot. If the library says the new
        // weights have no MTP head, turn MTP off WITH the swap rather than letting the
        // farm fail to come back.
        const patch = { model: url, mmproj };
        let mtpNote = '';
        if (config.llamacpp.mtp && mtpOk === false) {
            patch.mtp = false;
            mtpNote = ' Speculative decoding (MTP) was turned off — this quant has no MTP head.';
        }
        if (!serving) {
            return runJob('model', `${llamacpp.isUrl(url) ? 'Downloading' : 'Choosing'} ${label}`, async (progress) => {
                let got;
                try { got = await llamacpp.ensureModel({ ...config, llamacpp: { ...config.llamacpp, ...patch } }, progress); }
                catch (err) { got = { ok: false, message: `Could not download it: ${(err && err.message) || err}` }; }
                if (!got.ok) return { ok: false, error: `${got.message} Nothing changed.` };
                const warn = persistLlamacpp(patch);
                return { ok: true, message: `llama.cpp will serve ${label} when you switch to it. ${ENGINE_NAMES[engineOf(config)].replace(/^the e/, 'The e')} keeps serving until then.${mtpNote}${warn || ''}` };
            });
        }
        return runJob('model', `Loading ${label}`, async (progress) => {
            const warn = persistLlamacpp(patch);
            let r;
            // Belt and braces on top of startLlamacpp's own guard: whatever goes wrong
            // between here and a healthy llama-server, the operator must end up back on
            // the weights that were working. A farm bricked by a typo is unrecoverable
            // from the panel — the panel is served BY the farm.
            try { r = await reloadLlamacpp(progress); }
            catch (e) { r = { ok: false, error: String((e && e.message) || e) }; }
            if (!r.ok) {
                progress('rolling back to the previous model', null);
                persistLlamacpp(before);
                try { await reloadLlamacpp(() => {}); }
                catch (e) { return { ok: false, error: `${r.error} Rolling back ALSO failed (${(e && e.message) || e}) — restart the farm.` }; }
                return { ok: false, error: `${r.error} Rolled back to the previous model.` };
            }
            // The swap succeeded — but "loaded" is not "fits": an oversized model
            // pages instead of failing. Say so while the operator is still looking.
            const f = computeFit();
            const tight = (f && f.fits === false)
                ? ` ⚠ This shape needs ~${f.needGb} GB of the ${f.vramGb} GB free on the GPU — expect it to run slowly.`
                : '';
            return { ok: true, message: `Now serving ${label}.${mtpNote}${tight}${warn || ''}` };
        });
    }

    // The model LIBRARY is just a list, so adding a model is adding an entry — any
    // HuggingFace .gguf resolve/ URL works. Kept separate from activating one so an
    // operator can stage several and switch between them without re-typing URLs.
    function addLibraryModel(entry) {
        const url = String((entry && entry.url) || '').trim();
        // A .gguf already on this computer (its whole path, typed or found by "Use the models in this folder"): used where it is.
        if (pathMod.isAbsolute(url) && !URL_RX.test(url)) return addLibraryPath(url, { label: entry && entry.label, mmproj: entry && entry.mmproj });
        if (!URL_RX.test(url)) return { ok: false, error: 'Give the https URL of a .gguf file, or the whole path of one on this computer.' };
        if (!GGUF_URL_RX.test(url)) return { ok: false, error: 'That URL does not end in .gguf — llama.cpp cannot load it.' };
        const lib = (config.llamacpp.library || []).slice();
        if (lib.some((e) => e.url === url)) return { ok: false, error: 'That model is already in the library.' };
        const clash = llamacpp.nameClash(config, [llamacpp.normalizeModelUrl(url), entry && entry.mmproj ? String(entry.mmproj).trim() : null]);
        if (clash) return { ok: false, error: clash };
        const base = decodeURIComponent(url.split('/').pop().split('?')[0]).replace(GGUF_EXT_RX, '');
        const slug = base.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 60)
            || `model-${lib.length + 1}`;
        const item = {
            id: lib.some((e) => e.id === slug) ? `${slug}-${lib.length + 1}` : slug,
            label: String((entry && entry.label) || base).slice(0, 80),
            url,
            mmproj: (entry && entry.mmproj) ? String(entry.mmproj).trim() : null,
            sizeGb: Number.isFinite(entry && entry.sizeGb) ? entry.sizeGb : null,
            // Unknown quants are assumed MTP-less: assuming the safe value makes a later
            // "turn MTP on" a deliberate act rather than a farm that silently won't boot.
            mtp: !!(entry && entry.mtp),
            note: String((entry && entry.note) || '').slice(0, 200),
        };
        lib.push(item);
        config.llamacpp.library = lib;
        const warn = persist('llamacpp', { library: lib });
        return { ok: true, model: item, library: lib, warning: warn || null };
    }

    // An entry by path: a .gguf on this computer, checked there (every part of a split one), served where it is. The
    // vision projector next to it comes with it (`mmproj`, a path found by the scan), when there is one.
    function addLibraryPath(p, { label = null, mmproj = null } = {}) {
        const file = pathMod.resolve(String(p).trim());
        if (!GGUF_EXT_RX.test(file)) return { ok: false, error: 'That file is not a .gguf: llama.cpp cannot load it.' };
        const first = llamacpp.normalizeModelUrl(file);
        if (!llamacpp.onDisk(first)) return { ok: false, error: `${first} is not on this computer${llamacpp.shardUrls(first) ? ' (or a part of it is missing)' : ''}.` };
        const lib = (config.llamacpp.library || []).slice();
        if (lib.some((e) => e.path && storageMod.norm(e.path) === storageMod.norm(first))) return { ok: false, error: 'That model is already in the library.' };
        const proj = mmproj && pathMod.isAbsolute(String(mmproj)) && fsMod.existsSync(String(mmproj)) ? pathMod.resolve(String(mmproj)) : null;
        const base = ggufName(first);   // the file's name, without .gguf nor a split model's part number
        const slug = base.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 60) || `model-${lib.length + 1}`;
        let id = slug; let n = 2;
        while (lib.some((e) => e.id === id)) id = `${slug}-${n++}`;
        const item = {
            id, label: String(label || base).slice(0, 80), url: null, path: first, mmproj: proj,
            sizeGb: Math.round((llamacpp.weightsBytesFor(first) / 1e9) * 10) / 10, mtp: false,
            note: `On this computer: ${pathMod.dirname(first)}`.slice(0, 200),
        };
        lib.push(item);
        config.llamacpp.library = lib;
        const warn = persist('llamacpp', { library: lib });
        return { ok: true, model: item, library: lib, warning: warn || null };
    }

    function removeLibraryModel(id) {
        const lib = (config.llamacpp.library || []).slice();
        const idx = lib.findIndex((e) => e.id === id);
        if (idx < 0) return { ok: true, already: true, library: lib };
        if ((lib[idx].url || lib[idx].path) === config.llamacpp.model) {
            return { ok: false, error: 'That model is the one being served — switch to another first.', library: lib };
        }
        lib.splice(idx, 1);
        config.llamacpp.library = lib;
        const warn = persist('llamacpp', { library: lib });
        return { ok: true, library: lib, warning: warn || null };
    }

    // How many people this box serves AT ONCE. On llama.cpp this is --parallel; the
    // slots share one --ctx-size pool under kvUnified (the default — contextLength /
    // slots is then the guaranteed floor), or split it hard with kvUnified:false
    // (verified: 16384 / 2 -> n_ctx_slot 8192), and the caller is told which. On Ollama it is
    // OLLAMA_NUM_PARALLEL, which only applies to an Ollama this CLI starts — so there it
    // needs a farm restart, not a proxy bounce, and we say so instead of pretending.
    function setSlots(count) {
        if (engineOf(config) === 'vllm') return applyFarmSettings({ slots: count });   // its own bounds (1–512) and rules
        const want = Math.round(Number(count));
        if (!Number.isFinite(want) || want < 1 || want > 16) return { ok: false, error: 'Slots must be between 1 and 16.' };
        // An external server's concurrency is its own (external.parallel only
        // DECLARES it). Writing ollama.numParallel here reported success for a change
        // that did nothing while the seats kept using external.parallel.
        if (config.external.enabled) return externalRefusal();
        if (busy()) return busyErr();
        if (!config.llamacpp.enabled) {
            config.ollama.numParallel = want;
            const warn = persist('ollama', { numParallel: want });
            if (beacon) beacon.kick();
            return {
                ok: true, slots: want, needsFarmRestart: true,
                message: `Ollama will serve ${want} at a time after the farm restarts.${warn || ''}`,
            };
        }
        if (want === config.llamacpp.parallel) return { ok: true, already: true, slots: want };
        const before = config.llamacpp.parallel;
        // contextLength may be 'auto' — the resolved number is what users get.
        const ctxNum = config.llamacpp.contextResolved
            ?? (typeof config.llamacpp.contextLength === 'number' ? config.llamacpp.contextLength : 16384);
        const perSlot = Math.floor(ctxNum / want);
        return runJob('slots', `Serving ${want} at a time`, async (progress) => {
            const warn = persistLlamacpp({ parallel: want });
            const r = await reloadLlamacpp(progress);
            if (!r.ok) {
                persistLlamacpp({ parallel: before });
                await reloadLlamacpp(() => {});
                return { ok: false, error: `${r.error} Kept ${before} slot(s).` };
            }
            return {
                ok: true,
                message: config.llamacpp.kvUnified !== false
                    ? `${want} slot(s) sharing one ${ctxNum}-token context pool (${perSlot} guaranteed each).${warn || ''}`
                    : `${want} slot(s), ${perSlot} tokens of context each.${warn || ''}`,
            };
        });
    }

    // The model NAME users read. Over an OpenAI connection the id from /v1/models IS what
    // a picker displays, so this is the served alias, not a cosmetic label — which is
    // also why renaming asks existing chats to re-select the model.
    function setAdvertisedName(name) {
        // The external engine's name is external.alias in the config file.
        if (config.external.enabled) return externalRefusal();
        if (engineOf(config) === 'vllm') return applyFarmSettings({ name });
        if (busy()) return busyErr();
        const clean = String(name == null ? '' : name).replace(/[\r\n\t]/g, ' ').trim().slice(0, 48);
        if (!clean) return { ok: false, error: 'Give the model a name.' };
        if (NAME_BAD_RX.test(clean)) return { ok: false, error: 'Use letters, numbers, spaces and . - + : only.' };
        if (!config.llamacpp.enabled) {
            // Ollama side: the global alias re-binds the routing; no model reload needed.
            if (clean === (config.modelAlias || '')) return { ok: true, already: true, name: clean };
            const before = config.modelAlias;
            // The file's own value (memory may hold a fallback's name — never write it).
            const rawBefore = readRawConfig(configPath) || {};
            const diskAlias = 'modelAlias' in rawBefore ? { v: rawBefore.modelAlias } : null;
            // A per-model alias on the DEFAULT model outranks modelAlias in the
            // routing (servedEntries), so left in place it would silently swallow
            // this rename. The most recent action wins: clear it.
            const defEntry = defaultModelEntry(config);
            const defAliasBefore = defEntry && (defEntry.alias || '').trim() || null;
            if (defEntry && defAliasBefore) delete defEntry.alias;
            config.modelAlias = clean;
            const saved = patchConfigFile(configPath, (raw) => { raw.modelAlias = clean; return raw; });
            if (defAliasBefore) persistModels();
            return runJob('name', `Renaming the model to "${clean}"`, async () => {
                if (!(await restartProxy())) {
                    config.modelAlias = before;
                    if (defEntry && defAliasBefore) { defEntry.alias = defAliasBefore; persistModels(); }
                    // Revert the FILE too — memory and disk disagreeing until the next
                    // reboot is how names silently change overnight.
                    patchConfigFile(configPath, (raw) => {
                        if (diskAlias) raw.modelAlias = diskAlias.v; else delete raw.modelAlias;
                        return raw;
                    });
                    await restartProxy();
                    return { ok: false, error: 'The proxy did not come back — kept the previous name.' };
                }
                if (beacon) beacon.kick();
                return { ok: true, message: `Users now see "${clean}".${notSaved(saved) || ''}` };
            });
        }
        if (clean === config.llamacpp.alias) return { ok: true, already: true, name: clean };
        const before = config.llamacpp.alias;
        return runJob('name', `Renaming the model to "${clean}"`, async (progress) => {
            const warn = persistLlamacpp({ alias: clean });
            const unsync = syncStandbyDefaultName(clean);
            const r = await reloadLlamacpp(progress);
            if (!r.ok) {
                persistLlamacpp({ alias: before });
                unsync();
                await reloadLlamacpp(() => {});
                return { ok: false, error: `${r.error} Kept the previous name.` };
            }
            return { ok: true, message: `Users now see "${clean}". Existing chats will ask to re-select the model.${warn || ''}` };
        });
    }

    // Per-model advertised name (Ollama catalog). Every downloaded model defaults
    // to its checkpoint id; the admin can override each one (owner call 2026-08-28).
    // A per-model alias WINS over the global modelAlias in the routing
    // (servedEntries), so renaming the default model here also renames what
    // clients auto-select. Empty clears the override — back to the checkpoint name.
    function setModelAlias(id, alias) {
        if (busy()) return busyErr();
        const entry = config.models.find((m) => norm(m.id) === norm(id));
        if (!entry) return { ok: false, error: `"${id}" is not in the served catalog — Offer it first.` };
        const isDefault = entry === defaultModelEntry(config);
        // While llama.cpp serves, the Ollama DEFAULT's name is not its own: a switch
        // back gives it llama.cpp's name (carryNameAcross) so bound chats keep working.
        // A standby rename here would be silently overwritten — say where it lives.
        const serving = engineOf(config);
        if ((serving === 'llamacpp' || serving === 'vllm') && isDefault) {
            const eng = serving === 'vllm' ? 'vLLM' : 'llama.cpp';
            return { ok: false, error: `${entry.id} is the Ollama default — on a switch back to Ollama it takes the name ${eng} serves ("${config[serving].alias}"). Rename it under Backend ▸ Name users see.` };
        }
        const clean = String(alias == null ? '' : alias).replace(/[\r\n\t]/g, ' ').trim().slice(0, 48) || null;
        if (clean && NAME_BAD_RX.test(clean)) return { ok: false, error: 'Use letters, numbers, spaces and . - + : only.' };
        if (clean) {
            // The name IS the id clients request — a duplicate silently merges two
            // models into one route (the alias-hygiene rule, enforced here). The
            // serving engine's name is reserved for the default: it is what the
            // default carries back on a switch or a fallback.
            const taken = config.models.some((m) => m !== entry && ((m.alias || '').trim() || m.id) === clean)
                || (config.llamacpp.enabled && clean === config.llamacpp.alias)
                || (engineOf(config) === 'vllm' && clean === config.vllm.alias)
                || (config.external.enabled && !isDefault && clean === config.external.alias)
                || (!isDefault && clean === (config.modelAlias || '').trim());
            if (taken) return { ok: false, error: `"${clean}" is already another model's name.` };
        }
        if (((entry.alias || '').trim() || null) === clean) return { ok: true, already: true };
        const before = (entry.alias || '').trim() || null;
        const apply = (v) => { if (v) entry.alias = v; else delete entry.alias; };
        // Standby catalog (llama.cpp or an external server serving): nothing here is
        // routed, so persist without bouncing the proxy — the name applies when
        // Ollama is the engine again.
        if (!ollamaServes(config)) {
            apply(clean);
            const warn = persistModels();
            if (beacon) beacon.kick();
            return { ok: true, message: `"${entry.id}" will be offered as "${clean || entry.id}" when Ollama serves.${warn || ''}` };
        }
        return runJob('name', clean ? `Renaming ${entry.id} to "${clean}"` : `Renaming ${entry.id} back to its checkpoint name`, async () => {
            apply(clean);
            const warn = persistModels();
            if (!(await restartProxy())) {
                apply(before);
                persistModels();
                await restartProxy();
                return { ok: false, error: 'The proxy did not come back — kept the previous name.' };
            }
            if (beacon) beacon.kick();
            return { ok: true, message: `Users now see "${clean || entry.id}".${entry.default ? ' Existing chats will ask to re-select the model.' : ''}${warn || ''}`, servedModels: servedIdList() };
        });
    }

    // Shared farm password (ComfyQ-style): one string everyone on the LAN types
    // once. It becomes LiteLLM's master_key, which gates every /v1 route — chat,
    // models, everything — while /health/liveliness stays open (the farm's own
    // health checks and discovery must keep working). Clients learn from the
    // beacon's requiresKey that a password is needed and prompt for it.
    // Empty/null clears it. Persisted; a proxy bounce applies it.
    function setFarmPassword(password) {
        if (busy()) return busyErr();
        const clean = String(password == null ? '' : password).trim().slice(0, 128) || null;
        if ((config.proxy.masterKey || null) === clean) return { ok: true, already: true, requiresKey: !!clean };
        const before = config.proxy.masterKey || null;
        return runJob('security', clean ? 'Setting the farm password' : 'Removing the farm password', async () => {
            config.proxy.masterKey = clean;
            const warn = persist('proxy', { masterKey: clean ?? undefined });
            if (!(await restartProxy())) {
                config.proxy.masterKey = before;
                persist('proxy', { masterKey: before ?? undefined });
                await restartProxy();
                return { ok: false, error: 'The proxy did not come back — kept the previous setting.' };
            }
            if (beacon) beacon.kick();
            sendBusKey(svcById.bus.child, config.proxy.masterKey);   // the bus hears a new password now, not at the next tick (critic N1)
            return { ok: true, message: clean
                ? `Password set. Clients now ask for it before connecting.${warn || ''}`
                : `Password removed — the farm is open to the LAN again.${warn || ''}` };
        });
    }

    // ONE Apply for the settings block (owner ask 2026-08-31): name + slots +
    // password + context used to be four buttons, each with its own restart — four
    // model reloads to change four things. This applies whatever subset the panel
    // sends in ONE job with ONE restart chain. Field semantics match the individual
    // controls exactly (which stay, for API compatibility and the password-clear
    // flow). `password` here only SETS — clearing keeps its own confirmed control.
    // `seatIdleSec` (the seat hold) is the one field that never needs a restart.
    function applyFarmSettings(body = {}, inJob = null) {
        if (!inJob && busy()) return busyErr();
        if (engineOf(config) === 'vllm') return applyVllmSettings(body, inJob);
        if (body.model != null) return chooseVllmModel(body.model);   // the vLLM list's Use this, while another engine serves
        // Under an external server only the password applies (it gates the farm's own
        // proxy); name, slots and context are that server's, declared in the file.
        if (config.external.enabled
            && ((body.name != null && String(body.name).trim() !== '') || body.slots != null || body.context != null)) {
            return externalRefusal();
        }
        const lcMode = !!config.llamacpp.enabled;
        // Validate everything BEFORE touching anything; normalize no-ops to null.
        let name = null;
        if (body.name != null && String(body.name).trim() !== '') {
            name = String(body.name).replace(/[\r\n\t]/g, ' ').trim().slice(0, 48);
            if (NAME_BAD_RX.test(name)) return { ok: false, error: 'Name: use letters, numbers, spaces and . - + : only.' };
            if (name === (lcMode ? config.llamacpp.alias : (config.modelAlias || ''))) name = null;
        }
        let slots = null;
        if (body.slots != null) {
            slots = Math.round(Number(body.slots));
            if (!Number.isFinite(slots) || slots < 1 || slots > 16) return { ok: false, error: 'Slots must be between 1 and 16.' };
            if (slots === (lcMode ? config.llamacpp.parallel : config.ollama.numParallel)) slots = null;
        }
        let password;   // undefined = untouched
        if (typeof body.password === 'string' && body.password.trim() !== '') {
            password = body.password.trim().slice(0, 128);
            if ((config.proxy.masterKey || null) === password) password = undefined;
        }
        let context = null;   // 'auto' | number | null
        if (body.context != null) {
            const curCl = lcMode ? config.llamacpp.contextLength : config.ollama.contextLength;
            if (body.context === 'auto') {
                context = curCl === 'auto' ? null : 'auto';
            } else {
                const want = Math.round(Number(body.context));
                const nativeCap = lcMode ? (((computeFit() || {}).nativeMax) || null) : ollamaNativeMax();
                const hardCap = nativeCap || 4194304;
                if (!Number.isFinite(want) || want < 2048 || want > hardCap) {
                    return { ok: false, error: `Context must be between 2048 and ${hardCap} tokens${nativeCap ? " (this model's maximum)" : ''}.` };
                }
                context = want === curCl ? null : want;
            }
        }
        // The seat hold is the gate's, not the engine's — it applies under any engine.
        const idle = seatIdleChange(config, configPath, body.seatIdleSec);
        if (idle && idle.error) return { ok: false, error: idle.error };
        if (name == null && slots == null && password === undefined && context == null) {
            if (!idle) return { ok: true, already: true, message: 'Nothing changed.' };
            // Alone it restarts nothing: the gate reads it live, and so does the snapshot.
            const warn = idle.apply();
            if (beacon) beacon.kick();
            return { ok: true, message: `Applied at once, no restart: ${idle.label}.${warn || ''}` };
        }
        // With other changes it lands only once their restart succeeded, so a rollback
        // ("nothing changed") stays true.
        return jobOr(inJob, 'settings', 'Applying the farm settings', async (progress) => {
            const applied = [];
            if (lcMode) {
                const beforeLc = { alias: config.llamacpp.alias, parallel: config.llamacpp.parallel, contextLength: config.llamacpp.contextLength };
                const beforePw = config.proxy.masterKey || null;
                const patch = {};
                if (name != null) { patch.alias = name; applied.push(`name "${name}"`); }
                if (slots != null) { patch.parallel = slots; applied.push(`${slots} slot(s)`); }
                if (context != null) { patch.contextLength = context; applied.push(context === 'auto' ? 'context automatic' : `context ${context}`); }
                if (password !== undefined) { config.proxy.masterKey = password; persist('proxy', { masterKey: password }); applied.push('password set'); }
                if (Object.keys(patch).length) persistLlamacpp(patch);
                const unsync = name != null ? syncStandbyDefaultName(name) : () => {};
                let ok, err;
                if (Object.keys(patch).length) {
                    const r = await reloadLlamacpp(progress);   // reload covers alias/slots/ctx AND bounces the proxy (password rides along)
                    ok = r.ok; err = r.error;
                } else {
                    ok = await restartProxy(); err = 'The proxy did not come back.';
                }
                if (!ok) {
                    persistLlamacpp(beforeLc);
                    unsync();
                    config.proxy.masterKey = beforePw;
                    persist('proxy', { masterKey: beforePw ?? undefined });
                    if (Object.keys(patch).length) await reloadLlamacpp(() => {}); else await restartProxy();
                    return { ok: false, error: `${err} Reverted — nothing changed.` };
                }
                if (idle) { idle.apply(); applied.push(idle.label); }
                if (beacon) beacon.kick();
                sendBusKey(svcById.bus.child, config.proxy.masterKey);   // the bus hears a new password now, not at the next tick (critic N1)
                return { ok: true, message: `Applied in one restart: ${applied.join(' · ')}.` };
            }
            // Ollama engine: everything lands in the routing → ONE proxy bounce.
            const before = {
                modelAlias: config.modelAlias, numParallel: config.ollama.numParallel,
                cl: config.ollama.contextLength, res: config.ollama.contextResolved ?? null,
                pw: config.proxy.masterKey || null,
            };
            // What the FILE held, so a rollback restores the file exactly — memory can
            // carry a fallback's name (engineFallback) that must never be written.
            const rawBefore = readRawConfig(configPath) || {};
            const diskAlias = 'modelAlias' in rawBefore ? { v: rawBefore.modelAlias } : null;
            const defEntry = defaultModelEntry(config);
            const defAliasBefore = (defEntry && (defEntry.alias || '').trim()) || null;
            let needsFarmRestart = false;
            if (name != null) {
                // A per-model alias on the default outranks modelAlias — latest rename wins.
                if (defEntry && defAliasBefore) { delete defEntry.alias; persistModels(); }
                config.modelAlias = name;
                patchConfigFile(configPath, (raw) => { raw.modelAlias = name; return raw; });
                applied.push(`name "${name}"`);
            }
            if (slots != null) {
                config.ollama.numParallel = slots;
                persist('ollama', { numParallel: slots });
                needsFarmRestart = true;
                applied.push(`${slots} at once (after a farm restart)`);
            }
            if (password !== undefined) { config.proxy.masterKey = password; persist('proxy', { masterKey: password }); applied.push('password set'); }
            if (context != null) {
                if (context === 'auto') {
                    config.ollama.contextLength = 'auto';
                    config.ollama.contextResolved = null;
                    persist('ollama', { contextLength: 'auto' });
                    dropOllamaCtxCache();
                    await resolveOllamaContext(progress);
                    applied.push(`context automatic (now ${config.ollama.contextResolved})`);
                } else {
                    config.ollama.contextLength = context;
                    config.ollama.contextResolved = context;
                    persist('ollama', { contextLength: context });
                    applied.push(`context ${context}`);
                }
            }
            progress('reloading routing', null);
            if (!(await restartProxy())) {
                // Revert only what this Apply changed: writing untouched values back
                // would freeze today's defaults into the operator's file.
                if (name != null) {
                    config.modelAlias = before.modelAlias;
                    if (defEntry && defAliasBefore) { defEntry.alias = defAliasBefore; persistModels(); }
                    patchConfigFile(configPath, (raw) => {
                        if (diskAlias) raw.modelAlias = diskAlias.v; else delete raw.modelAlias;
                        return raw;
                    });
                }
                if (slots != null) {
                    config.ollama.numParallel = before.numParallel;
                    persist('ollama', { numParallel: before.numParallel });
                }
                if (password !== undefined) {
                    config.proxy.masterKey = before.pw;
                    persist('proxy', { masterKey: before.pw ?? undefined });
                }
                if (context != null) {
                    config.ollama.contextLength = before.cl;
                    config.ollama.contextResolved = before.res;
                    persist('ollama', { contextLength: before.cl });
                }
                await restartProxy();
                return { ok: false, error: 'The proxy did not come back — reverted everything.' };
            }
            if (idle) { idle.apply(); applied.push(idle.label); }
            if (beacon) beacon.kick();
            sendBusKey(svcById.bus.child, config.proxy.masterKey);   // the bus hears a new password now, not at the next tick (critic N1)
            return { ok: true, needsFarmRestart, message: `Applied in one restart: ${applied.join(' · ')}.` };
        });
    }

    // Apply on vLLM (§5.6): name, people at once, context per person, GPU memory for conversations, model, password,
    // the idle seat. vllm.js applyChange decides (D9: what vLLM runs with, against the effective new launch): a new
    // model, context, memory or vLLM request cap restarts vLLM (about 2 minutes), while people at once inside the
    // cap, the name and the password apply in seconds. `dryRun` answers {restart, changes} and changes nothing (the
    // panel confirms a restart first). A restart that fails goes back to the previous settings; if those fail too,
    // Ollama serves.
    // `body.forceRestart` (a preset's Apply): restart a running vLLM even when its settings alone would not, so Automatic
    // memory is worked out again after the plugins that keep GPU memory beside it (document reading, speech to text)
    // were turned on or off.
    function applyVllmSettings(body = {}, inJob = null) {
        const v = config.vllm;
        const st = vllmProbe && vllmProbe.st;
        let name = null;
        if (body.name != null && String(body.name).trim() !== '') {
            name = String(body.name).replace(/[\r\n\t]/g, ' ').trim().slice(0, 48);
            if (NAME_BAD_RX.test(name)) return { ok: false, error: 'Name: use letters, numbers, spaces and . - + : only.' };
        }
        const L = vllmState.launchSettings;
        const running = vllmState.phase === 'ready' && !!L;
        const c = vllmMod.applyChange(config, { ...body, name }, { st, launch: running ? L : null, root: vllmTarget && vllmTarget.root });
        if (c.error) return { ok: false, error: c.error };
        const { patch } = c;
        const forced = body.forceRestart === true && running && !c.restart;
        const restart = c.restart || forced;
        const seatsEff = c.seats;
        const changes = c.changes.slice();
        if (forced) changes.push('GPU memory for conversations worked out again');
        let password;   // undefined = untouched
        if (typeof body.password === 'string' && body.password.trim() !== '') {
            password = body.password.trim().slice(0, 128);
            if ((config.proxy.masterKey || null) === password) password = undefined;
        }
        const idle = seatIdleChange(config, configPath, body.seatIdleSec);
        if (idle && idle.error) return { ok: false, error: idle.error };
        if (password !== undefined) changes.push('password set');
        if (!changes.length) {
            if (body.dryRun) return { ok: true, dryRun: true, restart: false, changes: idle ? [idle.label] : [] };
            if (!idle) return { ok: true, already: true, message: 'Nothing changed.' };
            const warn = idle.apply();
            kickBox.fn();
            return { ok: true, message: `Applied at once, no restart: ${idle.label}.${warn || ''}` };
        }
        if (body.dryRun) return { ok: true, dryRun: true, restart, changes: changes.concat(idle ? [idle.label] : []) };
        return jobOr(inJob, 'settings', 'Applying the farm settings', async (progress) => {
            const before = Object.fromEntries(Object.keys(patch).map((k) => [k, v[k]]));
            const rawV = (readRawConfig(configPath) || {}).vllm || {};
            const beforePw = config.proxy.masterKey || null;
            const warn = persist('vllm', patch);
            Object.assign(v, patch);
            if (password !== undefined) { config.proxy.masterKey = password; persist('proxy', { masterKey: password }); }
            const revert = () => {   // memory, and the file exactly as it was
                Object.assign(v, before);
                persist('vllm', Object.fromEntries(Object.keys(patch).map((k) => [k, k in rawV ? rawV[k] : undefined])));
                if (password !== undefined) { config.proxy.masterKey = beforePw; persist('proxy', { masterKey: beforePw ?? undefined }); }
            };
            const done = (msg) => {
                if (idle) { idle.apply(); changes.push(idle.label); }
                kickBox.fn();
                sendBusKey(svcById.bus.child, config.proxy.masterKey);
                return { ok: true, message: `${msg}: ${changes.join(' · ')}.${warn || ''}` };
            };
            if (!restart) {
                if (running && 'parallel' in patch) v.parallelResolved = seatsEff;   // the gate's seats, live
                if ('alias' in patch || password !== undefined) {
                    progress('reloading routing', null);
                    if (!(await restartProxy())) { revert(); await restartProxy(); return { ok: false, error: 'The proxy did not come back. Reverted: nothing changed.' }; }
                }
                return done(running ? 'Applied without restarting vLLM' : 'Saved, for the next start of vLLM');
            }
            progress('stopping vLLM', null);
            setVllmPhase('stopping');
            const stopped = await stopVllmProcess();
            if (!stopped.ok) { revert(); setVllmPhase('ready'); return { ok: false, error: `${stopped.error} Nothing changed.` }; }
            let r = await startVllm(progress);
            if (r.ok) {
                progress('reloading routing', null);
                if (!(await restartProxy())) r = { ok: false, message: 'The proxy did not come back.' };
            }
            if (r.ok) return done('Applied in one restart of vLLM');
            progress('going back to the previous settings', null);
            revert();
            const back = await startVllm(progress);
            if (!back.ok) {
                if (!(await fallbackToOllama(`${r.message} The previous settings did not come back either: ${back.message}`, { portIsOthers: !!back.portIsOthers, ran: !!(r.ran || back.ran) }))) return { ok: false, error: vllmState.text };
                return { ok: false, error: `${r.message} The previous settings did not come back either (${back.message}): the farm serves with Ollama for now.` };
            }
            await restartProxy();
            return { ok: false, error: `${r.message} Back to the previous settings.` };
        });
    }

    // --- Ollama catalog management -----------------------------------------------
    // Download a model onto every LOCAL host. Remote hosts are deliberately untouched:
    // this CLI does not own them, and quietly filling someone else's disk is worse than
    // making the operator run it there too.
    function pullOllamaModel(id) {
        const want = String(id || '').trim();
        if (!want) return { ok: false, error: 'Give a model id, e.g. gemma4:12b.' };
        if (busy()) return busyErr();
        const targets = oll.reachable.filter(isLocalHost);
        if (!targets.length) return { ok: false, error: 'No local Ollama host to pull onto.' };
        return runJob('pull', `Downloading ${want}`, async (progress) => {
            const got = await pullOnto(targets, want, progress);
            if (!got.ok) return got;
            // gemma4:12b downloaded while another engine serves becomes the model that reads documents (§1.4).
            await readOcrInstalled();
            await refreshOcrModel();
            // Serve it too — an "add a model" that leaves the model invisible to clients
            // is not what anyone means by adding a model. This restarts the proxy, so
            // say so: it is the several-second tail an operator otherwise reads as a
            // hang right after the bar hits 100%.
            // Standby (llama.cpp or an external server serving): the catalog is not
            // routed, so the routing would come out identical — a proxy restart would
            // only drop everyone's in-flight chats (502 while LiteLLM comes back), and a
            // keep_alive -1 warm-up would pin the model next to the serving engine.
            if (!ollamaServes(config)) {
                progress('adding it to the catalog', null);
                const known = config.models.some((m) => norm(m.id) === norm(want));
                const warnS = known ? null : standbyModels(config.models.concat([{ id: want }]));
                return { ok: true, standby: true, message: `${want} downloaded to this box.${standbyNote()}${warnS || ''}` };
            }
            progress('adding it to the served models', null);
            if (!config.models.some((m) => norm(m.id) === norm(want))) {
                if (!(await applyModels(config.models.concat([{ id: want }])))) {
                    return { ok: false, error: `Downloaded ${want}, but the proxy did not come back — it is not being served.` };
                }
            }
            const warn = persistModels();
            for (const h of targets) ollama.warmModel(h, want, config.ollama.keepAlive, ollamaCtxNum()).catch(() => {});
            if (beacon) beacon.kick();
            return { ok: true, message: `${want} downloaded and served.${warn || ''}` };
        });
    }
    // The download alone, onto each of these hosts: Ollama's own Download, and a start (Get started), whose farm keeps
    // serving. Inside a job.
    async function pullOnto(targets, want, progress) {
        for (let hi = 0; hi < targets.length; hi++) {
            const h = targets[hi];
            let failed = null;
            // /api/pull reports progress PER LAYER (one blob per digest), and
            // passing that straight through is what made this feel broken: the
            // bar restarted from zero at every layer and the byte figure was
            // that layer's, so a 30 GB pull looked like it kept starting over
            // (owner report 2026-09-10). Aggregate instead — sum every digest
            // seen so far — the same shape the split-GGUF path already uses.
            // Ollama only reveals a layer when it starts, so the denominator can
            // grow; the weights blob dominates, so in practice it settles after
            // the first one. The rate meter is what answers "is it moving?".
            const layers = new Map();   // digest -> { total, completed }
            const hostPrefix = targets.length > 1 ? `box ${hi + 1}/${targets.length}: ` : '';
            await ollama.pullModel(h, want, (line) => {
                if (!line || typeof line !== 'object') return;
                if (line.error) failed = line.error;
                if (line.digest && line.total > 0) {
                    layers.set(line.digest, { total: line.total, completed: Math.max(0, line.completed || 0) });
                }
                let done = 0; let total = 0;
                for (const l of layers.values()) { done += l.completed; total += l.total; }
                const pct = total > 0 ? (done / total) * 100 : null;
                // Never echo a raw digest ("pulling 8934d96d3f08" means nothing to
                // the person waiting) — name the phase and let the numbers carry
                // the detail.
                progress(`${hostPrefix}${pullPhase(line.status)}`, pct,
                    total > 0 ? { bytes: done, total } : null);
            }).catch((e) => { failed = String((e && e.message) || e); });
            if (failed) {
                // Ollama's registry refuses split GGUF repos outright — point the
                // operator at the path that CAN serve them instead of dead-ending.
                const hint = /sharded/i.test(failed)
                    ? ' This repo is a SPLIT .gguf, which Ollama cannot pull. Open the llama.cpp section and use Add a model with the file\'s download URL — the farm fetches all parts.'
                    : '';
                return { ok: false, error: `Could not pull "${want}": ${failed}${hint}` };
            }
        }
        return { ok: true };
    }

    // Delete a model's weights from every local host, un-serving it first so no client is
    // routed at a model that is being removed underneath it.
    function removeOllamaModel(id) {
        const want = String(id || '').trim();
        if (!want) return { ok: false, error: 'No model id.' };
        if (busy()) return busyErr();
        const isServed = config.models.some((m) => norm(m.id) === norm(want));
        if (isServed && config.models.length <= 1) {
            return { ok: false, error: 'This is the only model in the catalog — add another before removing it.' };
        }
        if (config.ocr.enabled && norm(resolveOcrModel(config, ocrInstalled)) === norm(want)) {
            return { ok: false, error: 'Document reading uses this model: turn document reading off first, or download another model that sees images.' };
        }
        const targets = oll.reachable.filter(isLocalHost);
        return runJob('remove', `Removing ${want}`, async (progress) => {
            if (isServed) {
                progress('un-serving', null);
                const r = await stopModel(want);
                if (!r.ok) return { ok: false, error: r.error };
            }
            progress('deleting the weights', null);
            const failures = [];
            for (const h of targets) {
                const r = await ollama.deleteModel(h, want);
                if (!r.ok) failures.push(`${h}: ${r.error}`);
            }
            await readOcrInstalled();
            const warn = persistModels();
            if (beacon) beacon.kick();
            if (failures.length) return { ok: false, error: `Un-served, but the files could not be deleted — ${failures.join('; ')}` };
            return { ok: true, message: `${want} removed.${warn || ''}` };
        });
    }

    // --- Model storage (makeStorage, below): one folder for the farm's models, Move here, Finish, Forget, Look, Use. ---
    let wslMoving = false;
    let wslDiskInfo = null;   // the distribution's disk (vllm.wslDisk), read at each check of the vLLM card
    let wslKeptDisk = null;   // the last move found WSL keeping the disk with nothing else running: the next asks to stop all of WSL
    function wslDistroNow() { return (vllmTarget && vllmTarget.distro) || config.vllm.distro || (vllmProbe && vllmProbe.distro) || null; }
    const storageOps = makeStorage({
        config, configPath, jobs, oll, svcById, bringUp, bringDown, setEngineUp, writeRuntimeState, readOcrInstalled, ollamaCtxNum,
        stopLlamacpp, startLlamacpp, vllmState, vllmSup, stopEngine, startVllm, fallbackToOllama, addLibraryPath, persist,
        kick: () => kickBox.fn(),
        llamacppChild: () => llamacppChild, lastModelPath: () => lastModelPath, vllmTarget: () => vllmTarget,
        wslMoving: () => wslMoving, wslDistro: wslDistroNow,
        // An install or a download writing into vLLM's folder (the farm's own, or one the check found running).
        vllmInstalling: () => { const d = jobs.downloading(); return !!(d && (d.kind === 'install' || d.kind === 'download')) || !!(vllmProbe && vllmProbe.st && vllmProbe.st.installing); },
        onLlamacppStartFailed: async (r) => {
            llamacppBootError = r.message;
            log.warn(`${r.message} Falling back to the OLLAMA engine.`);
            logFallbackNames(engineFallback(config, 'llamacpp'));
            if (liveReady) liveHealth.engineUp = null;
            await restartProxy();
        },
    });
    const { storageAdminState, storageCheck, storageMove, storageFinish, storageForget, storageScan, storageUse, storageMoveIn } = storageOps;

    // --- Presets (makePresets, below; src/presets.js) ---------------------------------------------------------------
    // The config FILE as the schema reads it: what an operator set, never a fallback's in-memory engine.
    function fileConfig() {
        const raw = readRawConfig(configPath);
        const r = raw ? ConfigSchema.safeParse(raw) : null;
        return r && r.success ? r.data : null;
    }
    // A model as the panel names it: vLLM's list label, llama.cpp's library label or the .gguf's name, else its id.
    function modelLabelOf(model) {
        if (model == null) return '—';
        const v = (config.vllm.library || []).find((e) => e.id === model);
        if (v) return v.label;
        const l = (config.llamacpp.library || []).find((e) => (e.url || e.path) === model);
        if (l) return l.label;
        return GGUF_EXT_RX.test(String(model).split('?')[0]) ? ggufName(model) : String(model);
    }
    // presets.js's `box`: this GPU, what vLLM's last check found (never a check here: the panel's poll calls it), the
    // llama.cpp model, Ollama's default, whether it is downloaded (`ollamaNames`: null = unknown) and whether it reads
    // pictures (what Ollama said at the last routing write, else its name: litellm.js), and which plugins a first start
    // would install.
    function presetBox(ollamaNames = null) {
        const st = vllmProbe && vllmProbe.st;
        const inst = !!(st && vllmTarget && st.installs.some((i) => i.root === vllmTarget.root));
        const tooSmall = !!(vllmProbe && vllmMod.problemsFrom(vllmProbe, config).gpuTooSmall);
        const lcModel = config.llamacpp.model;
        const lcEntry = (config.llamacpp.library || []).find((e) => (e.url || e.path) === lcModel);
        const def = defaultModelEntry(config);
        return {
            host: { gpu: hw.gpu, vramGb: hw.vramGb, ramGb: hw.ramGb, unified: hw.unified },
            vllm: {
                supported: vllmSup.ok && !!hostGpu.name, checked: !!st, installed: inst && !tooSmall, current: config.vllm.model,
                library: (config.vllm.library || []).map((e) => {
                    const m = st ? vllmMod.diskOf(st, e) : null;
                    return { id: e.id, label: e.label, catalog: e.catalog, repo: e.repo, sizeGb: e.sizeGb, downloaded: !!(m && !m.partial) };
                }),
            },
            llamacpp: {
                available: !!lcModel && (llamacpp.installed(config.llamacpp.binDir) || llamacpp.supported()),
                model: lcModel, id: lcEntry ? lcEntry.id : null, label: lcEntry ? lcEntry.label : ggufName(lcModel),
                sizeGb: lcEntry ? lcEntry.sizeGb : null, downloaded: !!lcModel && llamacpp.onDisk(lcModel),
            },
            ollama: { model: def ? def.id : null, installed: ollamaNames && def ? ollamaNames.some((n) => norm(n) === norm(def.id)) : null, names: ollamaNames,
                vision: def ? modelSupportsVision(def) : null },
            plugins: Object.fromEntries(presetsMod.PLUGINS.map((k) => [k, { installed: svcById[k].installed(config) }])),
            // A farm that runs Basalt and serves it now (CAPACITY_BASALT_PLAN step 1): a preset keeps the engine and its
            // settings, and switches the plugins. Its model by its pack's name ("… · Basalt" is the engine's, said apart).
            basalt: (() => {
                // One that serves with Strata too (`engine`): the same rule, its own words.
                const x = (fileConfig() || config).external;
                if (!x.enabled || !(x.basalt || x.strata) || engineOf(config) !== 'external') return null;
                return { engine: x.strata ? 'Strata' : 'Basalt', alias: x.alias, label: externalLabel(x).replace(/ · (Basalt|Strata)$/, ''), context: x.contextLength, people: x.parallel };
            })(),
        };
    }
    function presetNow() {
        const f = fileConfig() || config;
        return { cur: presetsMod.settingsOf(f), ollamaPeople: f.ollama.numParallel, stored: f.preset || null };
    }
    // The Presets card, on every poll: the picks for this box and the preset to mark (getAdminState). A card that cannot
    // be worked out is left out (logged once), never the whole panel.
    let presetViewError = null;
    function presetView(ollamaNames) {
        try { return presetViewOf(ollamaNames); } catch (e) {
            if (presetViewError !== e.message) { presetViewError = e.message; log.warn(`The Presets card could not be worked out: ${e.message}`); }
            return null;
        }
    }
    function presetViewOf(ollamaNames) {
        const box = presetBox(ollamaNames);
        const picks = presetsMod.picksFor(box);
        const { cur, stored } = presetNow();
        return {
            status: presetsMod.statusOf(stored, cur, picks, modelLabelOf),
            gpu: hw.gpu,
            // A GPU the capacity page knows, with vLLM possible here but never checked: a Review checks it first.
            // Not on a Basalt farm: its presets keep the engine (vLLM is never picked there).
            vllmUnchecked: !box.basalt && box.vllm.supported && !box.vllm.checked && !!presetsMod.boxOf(box.host),
            presets: picks.map((p) => ({
                id: p.id, label: p.label, what: p.what, engine: p.engineLabel || p.engine, model: p.modelLabel,
                context: p.shown ? p.shown.context : p.context, people: p.shown ? p.shown.people : p.people,
                estimate: p.estimate, needs: p.needs.map((n) => n.text),
            })),
        };
    }
    async function ollamaNamesNow() {
        const lists = await Promise.all(hosts.map((h) => ollama.listModelsDetailed(h).catch(() => null)));
        return lists.every(Array.isArray) ? lists.flat().map((m) => m.name) : null;
    }
    // Another engine's settings, written before the switch so it starts with them (one start): vLLM's checked by its
    // own Apply's rules (applyChange), with the last check of this computer. → {ok, undo} | {ok: false, error}.
    function prepareEngine(pick) {
        const raw = readRawConfig(configPath) || {};
        const stage = (section, want) => {
            const patch = Object.fromEntries(Object.entries(want).filter(([k, val]) => config[section][k] !== val));
            const keys = Object.keys(patch);
            const before = Object.fromEntries(keys.map((k) => [k, config[section][k]]));
            const rawS = raw[section] || {};
            const resolved = section === 'ollama' ? config.ollama.contextResolved : null;
            Object.assign(config[section], patch);
            // An Ollama context: measured again by the switch when Automatic, else the number.
            if (section === 'ollama' && 'contextLength' in patch) config.ollama.contextResolved = patch.contextLength === 'auto' ? null : patch.contextLength;
            if (keys.length) persist(section, patch);
            return {
                ok: true,
                undo: () => {
                    Object.assign(config[section], before);
                    if (section === 'ollama' && 'contextLength' in patch) config.ollama.contextResolved = resolved;
                    if (keys.length) persist(section, Object.fromEntries(keys.map((k) => [k, k in rawS ? rawS[k] : undefined])));
                },
            };
        };
        if (pick.engine === 'vllm') {
            const c = vllmMod.applyChange(config, { model: pick.model, context: pick.context, slots: pick.people, kvCacheGib: pick.memory },
                { st: vllmProbe && vllmProbe.st, launch: null, root: vllmTarget && vllmTarget.root });
            if (c.error) return { ok: false, error: c.error };
            return stage('vllm', c.patch);
        }
        if (pick.engine === 'llamacpp') return stage('llamacpp', { contextLength: pick.context, parallel: pick.people });
        // Ollama: its default model too (Balanced brings a farm to the measured one), written before the switch starts it.
        const models = config.models;
        const def = defaultModelEntry(config);
        const moved = pick.model && (!def || norm(def.id) !== norm(pick.model)) ? withDefault(models, pick.model) : null;
        if (moved) standbyModels(moved);
        const s = stage('ollama', { contextLength: pick.context, numParallel: pick.people });
        return { ...s, undo: () => { s.undo(); if (moved) standbyModels(models); } };
    }
    // The catalog with `id` the default IN PLACE OF the old one (2026-11-10, measured on a test farm: kept beside it,
    // anyone picking the old model in a class unloads the new one for everyone, Ollama holding one model at a time).
    // A name a person gave the old default (Rename) passes to the new one, so chats bound to it keep working.
    const withDefault = (models, id) => {
        const old = models.find((m) => m.default && norm(m.id) !== norm(id));
        const known = (config.preinstall || []).find((m) => norm(m.id) === norm(id));
        const kept = models.filter((m) => m !== old);
        const list = kept.some((m) => norm(m.id) === norm(id)) ? kept : kept.concat([known ? { ...known } : { id }]);
        return list.map((m) => {
            const isNew = norm(m.id) === norm(id);
            return { ...m, default: isNew, ...(isNew && old && old.alias && !m.alias ? { alias: old.alias } : {}) };
        });
    };
    // Balanced on a farm Ollama serves already: the catalog swapped, the context (Automatic) measured for the new model and
    // the routing written once, inside the preset's job (setDefaultModel measures only outside a job). On a failure the
    // catalog goes back as it was.
    async function setOllamaModel(id, progress) {
        const def = defaultModelEntry(config);
        if (def && norm(def.id) === norm(id)) return { ok: true, already: true };
        const present = (await Promise.all(oll.reachable.map((h) => ollama.listModels(h)))).flat();
        if (!ollama.hasModel(present, id)) return { ok: false, error: `${id} is not downloaded: download it in the Ollama section first.` };
        progress(`making ${id} the default`, null);
        const before = config.models;
        const resolved = config.ollama.contextResolved;
        config.models = withDefault(before, id);
        if (ollamaServes(config)) {
            if (config.ollama.contextLength === 'auto') { config.ollama.contextResolved = null; await resolveOllamaContext(progress); }
            progress('reloading routing', null);
            if (!(await restartProxy())) {
                config.models = before; config.ollama.contextResolved = resolved;
                await restartProxy();
                return { ok: false, error: 'The proxy did not come back — the previous model is kept.' };
            }
        }
        const warn = persistModels();
        if (beacon) beacon.kick();
        return { ok: true, said: `${id} is the default${warn || ''}` };
    }
    const presetOps = makePresets({
        config, jobs,
        gather: async () => {
            // vLLM may serve this GPU (one the capacity page knows): check this computer once, as opening its section does.
            if (vllmSup.ok && hostGpu.name && !vllmProbe && !wslMoving && presetsMod.boxOf({ gpu: hw.gpu, vramGb: hw.vramGb })) await checkVllm().catch(() => null);
            return presetBox(await ollamaNamesNow());
        },
        now: presetNow, label: modelLabelOf, engineNow: () => engineOf(config),
        refusal: (pick) => {
            // A server the farm does not run: refused. Basalt, which it runs: the pick keeps the engine (presets.js).
            if (presetsMod.refusedOnExternal(pick, engineOf(config), (fileConfig() || config).external.enabled)) return externalRefusal().error;
            if (pick.engine === 'vllm') {
                if (wslMoving) return 'WSL\'s Linux disk is moving: wait for it to finish.';
                const d = jobs.downloading();
                if (d && d.kind === 'install') return 'vLLM is being installed: wait for it, or stop it.';
            }
            return null;
        },
        setBackend, applyFarmSettings, setPlugin, prepareEngine, setOllamaModel,
        vllmDryRun: (body) => applyVllmSettings({ ...body, dryRun: true }),
        writeFlags: (engine) => setEngineFlags(engine),
        record: (rec) => {
            config.preset = rec;
            return notSaved(patchConfigFile(configPath, (raw) => { raw.preset = rec; return raw; }));
        },
    });

    // --- Get started (makeStarts, src/starts.js): the farm's own setups, downloads and switches, given to the three starts ---
    const localOllamas = () => (oll.reachable || []).filter(isLocalHost);
    let startNames = [];       // the models this computer's Ollama has, as last listed
    let startRelease = null;   // a newer Basalt brought for a start, beside the one that serves: used from its switch on
    const startPack = (m) => {
        const pack = basaltSetupMod.modelPack(m, hw);
        const dir = config.external.basalt ? basaltModelsDir() : pathMod.join(basaltSetupMod.setupDir(config.storage && config.storage.dir, storageMod.FARM_DIR), 'models');
        return { pack, dir, there: sizeIs(pathMod.join(dir, pack.file), pack.bytes) };
    };
    // What a start still has to download with this engine, and whether it can switch at once.
    function startFiles(engine, m) {
        if (engine === 'ollama') {
            const { id, gb } = startsMod.ON_OLLAMA;
            const done = startNames.some((n) => norm(n) === norm(id));
            return { dir: storageMod.ollamaModelsFor(config.storage) || storageMod.ollamaDefaultStore(), bytes: done ? 0 : gb * 1e9, disk: done ? 0 : gb * 1e9, done, setUp: false };
        }
        if (engine === 'strata') {
            const s = config.external.strata; const q = strataModel(m); const done = !!s && strataHas(q);
            const dir = s ? s.root : strataDir();
            const bytes = done ? 0 : strataMod.missingBytes(dir, q);
            return { dir, bytes, disk: done ? 0 : bytes + q.disk, done, setUp: !s, update: !!s && strataMod.outdated(dir) };
        }
        const b = config.external.basalt;
        const { pack, dir, there } = startPack(m);
        const asset = basaltSetupMod.assetFor();
        const newer = b ? !basaltSetupMod.runsModel(b.root, m) && !startRelease : !fsMod.existsSync(pathMod.join(pathMod.dirname(dir), basaltSetupMod.folderOf(asset)));
        const left = there ? 0 : pack.bytes;
        return { dir: pathMod.dirname(dir), bytes: left + (newer ? asset.bytes : 0), disk: left + (newer ? asset.bytes * 3 + 0.6e9 : 0), done: !!b && there && !newer, setUp: !b };
    }
    // Qwen4 on Ollama, seen to load before the farm says so: Ollama takes any name, and answers only when asked. One that
    // does not load: the model, or the engine, that served before comes back.
    async function serveOnOllama(id, progress) {
        const from = engineOf(config);
        const { models } = config; const resolved = config.ollama.contextResolved;
        let undo;
        if (from === 'ollama') {
            const r = await setOllamaModel(id, progress);
            if (!r.ok) return r;
            undo = async () => { config.models = models; config.ollama.contextResolved = resolved; persistModels(); return { ok: await restartProxy() }; };
        } else {
            const prep = prepareEngine({ engine: 'ollama', model: id, context: config.ollama.contextLength, people: config.ollama.numParallel });
            const r = await setBackend('ollama', progress);
            if (r.ok === false) { prep.undo(); return r; }
            undo = async () => { const b = await setBackend(from, progress); prep.undo(); return b; };
        }
        progress(`loading ${id}`, null);
        const up = await Promise.all(localOllamas().map((h) => ollama.warmModel(h, id, config.ollama.keepAlive, ollamaCtxNum(), 600000)));
        if (up.length && up.every(Boolean)) { await refreshOcrModel(); return { ok: true }; }
        progress('going back to what served before', null);
        const back = await undo();
        return { ok: false, error: `Ollama could not load it (its own log says why). ${back.ok === false ? `What served before did not come back either: ${back.error || 'see the farm log'}` : 'What served before is back.'}` };
    }
    async function serveOnBasalt(m, progress) {
        const ex = config.external;
        const cur = basaltSetupMod.modelOfPack(ex.basalt.pack);
        const same = !!cur && cur.id === m.id;
        const block = same ? null : basaltBlock(m, basaltSetupMod.runsModel(ex.basalt.root, m) ? ex.basalt.root : startRelease);
        if (engineOf(config) === 'external') return same ? basaltAgain(m, progress) : applyBasalt(block, progress, `Basalt serves ${m.name}`);
        if (same) return setBackend('external', progress);
        // Another engine serves: the settings first, saved only, so the switch starts Basalt with them; a switch that
        // fails puts the engine back itself, and the settings go back here.
        const before = Object.fromEntries(Object.keys(block).map((k) => [k, ex[k]]));
        await applyBasalt(block, progress, null);
        const r = await setBackend('external', progress);
        if (r.ok === false) { Object.assign(ex, before); persist('external', before); }
        return r;
    }
    // As serveOnBasalt: Strata may have served another of its models last.
    async function serveOnStrata(m, progress) {
        const ex = config.external; const q = strataModel(m); const serving = engineOf(config) === 'external';
        if (strataMod.modelOf(ex.strata) === q) return serving ? strataAgain(progress) : setBackend('external', progress);
        const block = strataBlock(q); const before = Object.fromEntries(Object.keys(block).map((k) => [k, ex[k]]));
        const r = await applyStrata(block, progress, { later: 'Saved', said: `Strata serves ${q.name}` });
        if (serving || !r.ok) return r;
        const on = await setBackend('external', progress);
        if (on.ok === false) { Object.assign(ex, before); persist('external', before); }
        return on;
    }
    // What of the card is not for Strata's model: the room asked, and the plugins that are on, as if Strata served.
    const strataTaken = () => {
        const external = { ...config.external, enabled: true, strata: config.external.strata || {} };
        return { leaveGb: Math.min(external.leaveGb || 0, strataMod.mostLeft(config, hw)), plugins: strataMod.pluginsGib({ ...config, external }, hw) };
    };
    const startHw = () => ({ platform: process.platform, arch: process.arch, ...hw });
    const startOps = startsMod.makeStarts({
        jobs, free: storageMod.freeBytes, keepFree: storageMod.KEEP_FREE, files: startFiles,
        hw: startHw, taken: strataTaken,
        here: () => {
            // Or that it can get: one place for the two engines, so a model sent to Basalt here would ask to delete Strata first.
            if (config.external.strata) return { engine: 'strata', has: startsMod.STARTS.filter((s) => strataHas(strataModel(s.model)) || !startsMod.strataWhy(s, startHw(), strataTaken())).map((s) => s.model.id) };
            return config.external.basalt ? { engine: 'basalt', has: startsMod.STARTS.filter((s) => startPack(s.model).there).map((s) => s.model.id) } : null;
        },
        // What the plugins that are on take of the card, running or not (startBasalt counts those not running yet).
        reserveGib: () => (config.ocr.enabled ? config.vllm.ocrReserveGib : 0) + (svcById.embed.enabled(config) ? embedMod.RESERVE_GIB : 0)
            + sttMod.reserveGib(config) + svgMod.reserveGib(config) + 1 + (hw.unified ? basaltMod.UNIFIED_SYSTEM_GIB : 0),
        ollamaPeople: () => config.ollama.numParallel,
        // Who would be cut off: the clients that say they are there, and the places held at the gate (another program).
        people: () => Math.max(freshClients().length, seats ? seats.view().length : 0),
        serving: () => {
            const engine = engineOf(config); const ex = config.external;
            if (engine === 'external' && ex.basalt) {
                const m = basaltSetupMod.modelOfPack(ex.basalt.pack);
                return { engine: 'basalt', model: m && m.id, up: !!basaltChild || basaltState.starting, text: m ? startsMod.nameOf(m) : externalLabel(ex) };
            }
            if (engine === 'external' && ex.strata) { const m = strataMod.modelOf(ex.strata); return { engine: 'strata', model: m.id, up: strataState.up || strataState.starting, text: m.name }; }
            const id = presetsMod.settingsOf(config).model;
            const fast = engine === 'ollama' && !!id && norm(id) === norm(startsMod.ON_OLLAMA.id);
            return { engine, model: fast ? startsMod.FAST.id : id, up: true, text: fast ? startsMod.nameOf(startsMod.FAST) : modelLabelOf(id) };
        },
        blocked: (engine, m) => {
            const ex = config.external;
            if (!ex.basalt && !ex.strata && (fileConfig() || config).external.enabled) return 'This farm answers with a server it did not start. Press Serve with Ollama first, in Ollama\'s section: this works then.';
            if (engine === 'ollama') return localOllamas().length ? null : 'It runs with Ollama here, and no Ollama answers on this computer.';
            if (engine === 'basalt' && ex.strata) return 'It runs with Basalt here, and this farm has Strata, which uses the same place. Switch to another engine, then press Remove Strata in Strata\'s section.';
            if (engine === 'strata' && ex.basalt) return 'It runs with Strata on this card, and this farm has Basalt, which uses the same place: a farm has one of the two.';
            // strata.js setup refuses it too, once asked: a program that serves is not replaced.
            if (engine === 'strata' && ex.strata && (strataState.up || strataState.starting) && strataMod.outdated(ex.strata.root) && !strataHas(strataModel(m))) {
                return 'This farm serves with an older Strata, and this model needs the newer one. Press Serve with Ollama first, in Ollama\'s section, then come back here: Strata is brought up to date with the model.';
            }
            return null;
        },
        // Strata's settings are one set: another model brings its own, and the room left for other programs stays.
        also: (engine, m) => {
            const ex = config.external; const q = strataModel(m);
            if (engine !== 'strata' || !ex.strata) return [];
            const said = (x) => `${strataMod.sizeText(x.contextLength)} tokens each, ${x.parallel} at once, pictures ${x.vision ? 'on' : 'off'}`;
            const block = q === strataMod.modelOf(ex.strata) ? ex : strataBlock(q);
            return [
                ...(said(block) === said(ex) ? [] : [`Strata's settings become the ones this model starts with: ${said(block)}. They were: ${said(ex)}. You can change them afterwards in Strata's section.`]),
                ...(ex.leaveGb ? [`Strata goes on leaving ${ex.leaveGb} GB of the card to other programs.`] : []),
            ];
        },
        refresh: async () => { startNames = (await Promise.all(localOllamas().map((h) => ollama.listModels(h)))).flat(); },
        prepare: async (engine, m, progress) => {
            if (engine === 'strata' && !config.external.strata) return setupStrataIn(progress, strataModel(m));
            if (engine === 'strata') {
                const { root } = config.external.strata;
                if (busy() && strataMod.behind(root)) return busyErr();   // as its own Download: a switch may be about to start Strata
                await getStrataModel(root, strataModel(m), progress);
                return { ok: true };
            }
            if (engine === 'ollama') return pullOnto(localOllamas(), startsMod.ON_OLLAMA.id, progress);
            const b = config.external.basalt;
            if (!b) return setupBasaltIn(progress, m);
            if (!basaltSetupMod.runsModel(b.root, m)) startRelease = await basaltSetupMod.ensureRelease({ dir: pathMod.dirname(b.root) }, basaltDeps(progress));
            const { pack, dir } = startPack(m);
            await basaltSetupMod.ensurePack(pack, dir, basaltDeps(progress));
            return { ok: true };
        },
        serve: async (engine, m, progress) => {
            if (engine === 'ollama') return serveOnOllama(startsMod.ON_OLLAMA.id, progress);
            if (engine === 'basalt') return serveOnBasalt(m, progress);
            return serveOnStrata(m, progress);
        },
        stored: () => config.start,
        // Which start was chosen, beside the preset By use: whose own record of the engine follows, so it does not call
        // a start "changed by hand".
        record: (rec) => {
            config.start = rec;
            const { cur, stored } = presetNow();
            if (stored && stored.applied) config.preset = { ...stored, applied: { ...cur, plugins: stored.applied.plugins } };
            return notSaved(patchConfigFile(configPath, (raw) => { raw.start = rec; if (stored && stored.applied) raw.preset = config.preset; return raw; }));
        },
    });
    let startViewError = null;
    function startView(ollamaNames) {
        startNames = ollamaNames;
        try { return startOps.view(); } catch (e) {
            if (startViewError !== e.message) { startViewError = e.message; log.warn(`Get started could not be worked out: ${e.message}`); }
            return null;
        }
    }

    // ---- WSL's Linux disk (Windows; the vLLM card) -----------------------------------------------------------------------
    async function wslMove(body = {}) {
        if (process.platform !== 'win32') return { ok: false, error: 'Only on Windows: on Linux, vLLM\'s models move with Move here.' };
        const dest = String(body.folder || '').trim();
        const distro = wslDistroNow();
        if (!distro) return { ok: false, error: 'Press Check again on the vLLM card first: the farm does not know which WSL Linux holds vLLM yet.' };
        const disk = await vllmMod.wslDisk(distro);
        if (!disk) return { ok: false, error: `WSL has no Linux called ${distro}.` };
        const c = storageMod.checkDir(dest, { stores: [{ id: 'wsl', from: disk.folder, to: dest }] });
        if (!c.ok) return { ok: false, error: c.error.replace('Some models are', `${distro}'s disk is`) };
        const net = await storageMod.networkFolder(dest);
        if (net) return { ok: false, error: net };
        if (storageMod.norm(dest) === storageMod.norm(disk.folder)) return { ok: true, already: true, message: `${distro}'s disk is already in ${dest}.` };
        if (fsMod.existsSync(pathMod.win32.join(dest, pathMod.win32.basename(disk.file)))) return { ok: false, error: `${dest} already holds a Linux disk: choose an empty folder.` };
        const sameDrive = disk.drive && disk.drive === (/^([A-Za-z]):/.exec(dest) || [])[1].toUpperCase();
        const free = await storageMod.freeBytes(dest);
        const kind = await storageMod.diskKind(dest);
        // Which Linux run, from `wsl -l --running -q` (names only: the same in every language).
        const running = await vllmMod.wslRunning();
        if (!running) return { ok: false, error: 'WSL did not say which Linux run. Press Move… again in a minute.' };
        // Another Linux running keeps WSL's machine (and so this disk) busy: then all of WSL stops for the move, which the
        // panel asks about by name; so does a move that found WSL keeping the disk with nothing else running.
        const others = running.filter((n) => n !== distro);
        const stopAll = !!(others.length || (wslKeptDisk && wslKeptDisk === distro));
        const summary = { distro, from: disk.folder, gb: disk.bytes == null ? null : GB(disk.bytes), freeGb: free == null ? null : GB(free), sameDrive: !!sameDrive, kind, slow: storageMod.slowDiskText(kind), running, others, stopAll };
        // Without the disk's size there is no space check: refused rather than filling the drive halfway.
        if (!sameDrive && (disk.bytes == null || free == null)) return { ...summary, ok: false, error: `The farm cannot read the size of ${distro}'s disk or the free space in ${dest}, so it cannot check that it fits there: nothing was moved.` };
        if (!sameDrive && disk.bytes + storageMod.KEEP_FREE > free) {
            return { ...summary, ok: false, error: `Not enough free space in ${dest}: ${distro}'s disk is ${GB(disk.bytes)} GB and ${GB(free)} GB are free there (the farm leaves ${GB(storageMod.KEEP_FREE)} GB free beside it).` };
        }
        if (body.dryRun) return { ...summary, ok: true, dryRun: true };
        // The move does what the person answered: the same Linux (and, to stop all of WSL, the same others) as the question.
        if (body.distro !== distro) return { ok: false, error: `The question was about ${body.distro || 'another Linux'}, and vLLM's Linux is ${distro} now: press Move… again.` };
        if (busy()) return busyErr();
        const dl = jobs.downloading();
        if (dl) return { ok: false, error: `${dl.label} is running, and it may write into WSL: wait for it, or stop it.` };
        return runJob('wsl', `Moving ${distro}'s Linux disk to ${dest}`, async (progress) => {
            wslMoving = true;
            const t0 = Date.now();
            const wasVllm = engineOf(config) === 'vllm' && !['stopped', 'guard', 'failed', null].includes(vllmState.phase);
            try {
                if (wasVllm) {
                    const r = await stopEngine('vllm', progress);
                    if (!r.ok) return { ok: false, error: `${r.error} Nothing moved.` };
                    setEngineUp(false);
                }
                if (engineOf(config) === 'vllm') setVllmPhase('stopped', `${distro}'s Linux disk is moving: vLLM starts again once it is done.`);
                progress(`stopping ${distro}`, null);
                // stopAll only when the person answered the question that names every Linux it stops (the dry run's).
                const r = await vllmMod.moveWsl(distro, dest, {
                    disk, stopAll: body.stopAll === true, others: Array.isArray(body.others) ? body.others.map(String) : [],
                    onProgress: (bytes, total) => progress(`moving ${distro}'s disk`, total ? (bytes / total) * 100 : null, { bytes, total: total || null }),
                });
                wslDiskInfo = await vllmMod.wslDisk(distro);
                if (engineOf(config) === 'vllm' && !wasVllm) setVllmPhase('stopped');
                const at = wslDiskInfo && storageMod.norm(wslDiskInfo.folder) === storageMod.norm(dest);
                let tail = '';
                if (wasVllm) {
                    progress('starting vLLM again', null);
                    const s = await startVllm(progress);
                    if (!s.ok) { await fallbackToOllama(`vLLM could not start after the move: ${s.message}`, { ran: !!s.ran }); tail = ' vLLM did not start again: the farm serves with Ollama for now.'; }
                    else tail = ' vLLM runs again.';
                }
                await checkVllm().catch(() => null);
                writeRuntimeState();
                const min = Math.max(1, Math.round((Date.now() - t0) / 60000));
                if (r.inUse) wslKeptDisk = distro;
                if (!r.ok) return { ok: false, error: `${r.error}${at ? '' : ` ${distro}'s disk is still in ${disk.folder}.`}${r.inUse ? ' Press Move… again: all of WSL then stops for the move.' : ''}${tail}` };
                wslKeptDisk = null;
                if (!at) return { ok: false, error: `WSL said it moved, but its disk is not in ${dest}.${tail}` };
                return { ok: true, message: `${distro}'s Linux disk is in ${dest} now (${min} min).${r.shutdown ? ' All of WSL was stopped for it: start again what you use in it.' : ''}${tail}` };
            } finally { wslMoving = false; }
        });
    }

    // Serialize mutations (jobs.serialize): the admin page's client-side `busy` flag doesn't
    // bind a second browser tab, another device sharing the token, or a curl script, and two
    // overlapping restarts share `restartingProxy` — one's finally clears it while the other is
    // still mid-restart, which could unmask onProxyExit and tear the farm down. A single
    // in-flight chain makes start/stop/plugin-toggle atomic regardless of how many callers hit.
    Object.assign(control, {
        getAdminState,                                     // read-only — no lock needed
        // Quick ops: refuse while a JOB runs (its model reload owns the farm),
        // then take the same serialize chain the job bodies run in. One lock,
        // one rule, no interleaved proxy restarts.
        startModel: (id) => busy() ? busyErr() : serialize(() => startModel(id)),
        stopModel: (id) => busy() ? busyErr() : serialize(() => stopModel(id)),
        setDefaultModel: (id) => busy() ? busyErr() : serialize(() => setDefaultModel(id)),
        setContextLength: (n) => setContextLength(n),   // guards busy() itself (auto + numeric paths)
        // PLUGIN_PROGRESS_PLAN: a plugin that is not installed turns on as a panel job (its steps and bytes on the bar);
        // decided HERE, outside serialize, which runJob takes itself.
        setPlugin: (id, on) => pluginToggle(jobs, svcById[id], on, config, (yes, progress) => setPlugin(id, yes, progress)),
        recommendClientPlugin,                             // trivial array mutation + kick
        setComfyqHosts,                                    // the config and a message to ComfyQ's listener: quick
        // (engine supervision arms here — see engineDownBox)
        // Structural changes: these persist to lol.config.json and (except the two
        // library edits) run as a JOB, because they reload a model. They guard on
        // `busy` themselves, so they are registered unserialized — queueing a model
        // swap behind a download would hide it from the operator for minutes.
        setBackend,
        setupBasalt,
        basaltDownloadModel,
        basaltServeModel,
        basaltUpdate,
        basaltSettings,
        setupStrata,
        strataAction, strataModelAction,
        setLlamacppModel,
        addLibraryModel: (e) => busy() ? busyErr() : serialize(() => addLibraryModel(e)),
        removeLibraryModel: (id) => busy() ? busyErr() : serialize(() => removeLibraryModel(id)),
        setSlots,
        setAdvertisedName,
        setModelAlias,
        setFarmPassword,
        applyFarmSettings,
        pullOllamaModel,
        removeOllamaModel,
        // vLLM (docs/archive/plans/VLLM_MANAGED_PLAN.md): the check runs on request only; start and stop are jobs; a download
        // is in its own slot; Stop on either slot cancels (job/cancel).
        vllmCheck,
        vllmStart,
        vllmStop,
        vllmDownload,
        vllmInstall,
        vllmLibraryAdd: (b) => busy() ? busyErr() : serialize(() => vllmLibraryAdd(b)),
        vllmLibraryRemove: (b) => busy() ? busyErr() : serialize(() => vllmLibraryRemove(b)),
        vllmLog,
        // "Let the farm run vLLM" and its Undo (§9): a few seconds each, or a start job when nothing runs.
        vllmTakeOver: () => (busy() ? busyErr() : serialize(() => vllmTakeOverRun())),
        vllmUndoTakeOver: () => (busy() ? busyErr() : serialize(() => vllmUndoTakeOver())),
        cancel: (slot) => (slot === 'download' ? cancelDownload() : jobs.cancel('job')),
        // Model storage (storage.js): the card's check, Move here (and its dry run), Finish, Forget; "Use the models in
        // this folder" (look, then add); WSL's Linux disk on the vLLM card.
        storageCheck,
        storageMove,
        storageFinish,
        storageForget: () => storageForget(),
        storageScan,
        storageUse: (b) => (busy() ? busyErr() : storageUse(b)),
        storageMoveIn,
        wslMove,
        // Presets (makePresets): the dry run (a check of this computer at most, nothing changed) and Apply, one job.
        presetDryRun: (id) => presetOps.dryRun(id),
        presetApply: (id) => presetOps.apply(id),
        // Get started (makeStarts): the dry run, Apply (a download when something is missing, then the switch), Switch now.
        startDryRun: (id) => startOps.dryRun(id),
        startApply: (id) => startOps.apply(id),
        startNow: (id) => startOps.switchNow(id),
    });
    engineDownBox.fn = onEngineDown;   // serialize + liveHealth exist now — arm supervision
    // vLLM: watched from now on, and the start the boot queued runs as the job everyone sees (D5).
    watchVllm();
    if (vllmEarly) releaseBoot();   // the start already runs (FARM_START step 1): its outcome is handled from now
    else if (vllmBootJob) startVllmJob('Starting vLLM', { waitOnly: vllmBootJob === 'wait' });
    // A vLLM on this computer that the farm routes to as an external server: the panel offers to run it (§9).
    void detectTakeOver().catch((e) => log.warn(`Looking for a vLLM the farm could run: ${e.message}`));
    // If llama-server died DURING the boot window (between its health-OK and
    // this line — proxy/plugin startup can take a minute), the exit handler
    // found fn null and only cleared llamacppChild. Handle it now instead of
    // advertising unhealthy forever with no restart and no reason.
    if (engineOf(config) === 'llamacpp' && !llamacppChild) onEngineDown(-1);
    engineDownBox.markUp = () => { liveHealth.engineUp = true; if (beacon) beacon.kick(); };

    // Keep the event loop alive.
    return new Promise(() => {});
}

// --- Presets (owner, 2026-10-27; src/presets.js) ---------------------------------------------------------------------
// One click before a session: Balanced, Documents, LOL Vibe or Computer, picked for this box by presets.js. Apply goes
// through the farm's own controls in ONE job, never a second implementation of any of them: the plugins it turns off
// first (what they free counts for the engine), the engine and its settings (a switch that starts the engine with them,
// or the one Apply with its restart rules), the plugins it turns on, then the preset is recorded. A model to download
// first is offered by the dry run, not waited for. `run` makes it with the farm's controls (ctx); the tests with stubs.
// ctx: config, jobs, gather() → presets.js's box, now() → {cur (the file's settings), ollamaPeople}, label(model),
// engineNow(), refusal(pick) → a sentence or null, setBackend(engine, inJob), applyFarmSettings(body, inJob),
// vllmDryRun(body), setPlugin(id, on), prepareEngine(pick) → {ok, undo} | {ok: false, error}, writeFlags(engine),
// record({id, applied}) → a not-saved warning or null.
function makePresets(ctx) {
    const P = require('../presets');
    const { config, jobs } = ctx;
    const L = P.PLUGIN_LABEL;

    // The dry run's whole answer: the picks with their reasons, what changes, what restarts and for how long, and what
    // must be downloaded first.
    async function plan(id) {
        const box = await ctx.gather();
        const pick = P.pickFor(id, box);
        if (!pick) return { error: 'Pick Balanced, Documents, LOL Vibe or Computer.' };
        const { cur, ollamaPeople } = ctx.now();
        const changes = P.changesFor(cur, pick, { label: ctx.label, plugins: box.plugins, ollamaPeople });
        // Document reading and speech to text on the GPU keep memory beside vLLM: turning either on or off changes what
        // its Automatic memory should be, so a running vLLM restarts to work it out again.
        const sttGpu = !!(config.stt && config.stt.device === 'cuda');
        const reserves = cur.plugins.ocr !== pick.plugins.ocr || (sttGpu && cur.plugins.stt !== pick.plugins.stt);
        const now = ctx.engineNow();
        let restart = 'Nothing restarts.';
        let refusal = ctx.refusal(pick);
        if (now !== pick.engine) restart = `${P.ENGINE[now]} stops and ${P.ENGINE[pick.engine]} starts: ${P.RESTART[pick.engine]}.`;
        else if (pick.engine === 'vllm' && pick.needs.length) {
            // Its own dry run refuses a model not downloaded yet; a new model or context restarts it whatever the rest.
            if (changes.some((c) => c.field === 'model' || c.field === 'context')) restart = `vLLM restarts once: ${P.RESTART.vllm}.`;
        } else if (pick.engine === 'vllm') {
            const d = ctx.vllmDryRun({ model: pick.model, context: pick.context, slots: pick.people, kvCacheGib: pick.memory, forceRestart: reserves });
            if (d && d.ok === false) refusal = refusal || d.error;
            else if (d && d.restart) restart = `vLLM restarts once: ${P.RESTART.vllm}.`;
            else if (changes.some((c) => ['model', 'context', 'people', 'memory'].includes(c.field))) restart = 'vLLM keeps running: applies in a few seconds.';
        } else if (pick.engine === 'llamacpp' && changes.some((c) => c.field === 'context' || c.field === 'people')) restart = `llama.cpp loads its model again: ${P.RESTART.llamacpp}.`;
        else if (pick.engine === 'ollama' && changes.some((c) => c.field === 'context' || c.field === 'model')) restart = `${P.RESTART.ollama}.`;
        return { box, pick, cur, changes, reserves, restart, refusal };
    }

    async function dryRun(id) {
        const p = await plan(id);
        if (p.error) return { ok: false, error: p.error };
        return {
            ok: true, dryRun: true, id: p.pick.id, label: p.pick.label, what: p.pick.what, reasons: p.pick.reasons,
            changes: p.changes.map((c) => c.text), restart: p.changes.length ? p.restart : 'Nothing to change: the farm is already set up this way.',
            needs: p.pick.needs, refusal: p.refusal || null, estimate: p.pick.estimate,
        };
    }

    // The engine and its settings. Another engine: its settings are written first, so the switch starts it with them
    // (one start); a switch that fails puts them back. The same engine: the one Apply, with its own restart rules.
    async function engineStep(p, progress) {
        const { pick, cur, reserves } = p;
        if (pick.engine === 'external') return { ok: true, said: null };   // a Basalt farm: the engine and its settings stay
        if (ctx.engineNow() !== pick.engine) {
            const prep = ctx.prepareEngine(pick);
            if (!prep.ok) return prep;
            const r = await ctx.setBackend(pick.engine, progress);
            if (!r || r.ok === false) { prep.undo(); return { ok: false, error: (r && r.error) || 'The switch did not finish.' }; }
            return { ok: true, said: `${P.ENGINE[pick.engine]} serves` };
        }
        if (cur.engine !== pick.engine) ctx.writeFlags(pick.engine);   // a run that fell back: the file named another engine
        let modelSaid = null;
        if (pick.engine === 'ollama' && pick.model && pick.model !== cur.model) {
            const m = await ctx.setOllamaModel(pick.model, progress);
            if (!m || m.ok === false) return { ok: false, error: (m && m.error) || `${pick.model} did not become the default.` };
            modelSaid = m.said || null;
        }
        const body = pick.engine === 'vllm'
            ? { model: pick.model, context: pick.context, slots: pick.people, kvCacheGib: pick.memory, forceRestart: reserves }
            : { context: pick.context, slots: pick.people };
        const r = await ctx.applyFarmSettings(body, progress);
        if (r && r.ok === false) return { ok: false, error: r.error || 'The settings did not apply.' };
        const said = [modelSaid, r && !r.already && r.message ? String(r.message).replace(/\.$/, '') : null].filter(Boolean);
        return { ok: true, said: said.length ? said.join(' · ') : null };
    }

    async function apply(id) {
        if (jobs.busy()) return jobs.busyErr();
        const p = await plan(id);
        if (p.error) return { ok: false, error: p.error };
        if (p.refusal) return { ok: false, error: p.refusal };
        if (p.pick.needs.length) return { ok: false, error: `First: ${p.pick.needs.map((n) => n.text).join(' ')}`, needs: p.pick.needs };
        if (jobs.busy()) return jobs.busyErr();   // the check of this computer can take a while
        const { pick, cur } = p;
        return jobs.runJob('preset', `Applying the ${pick.label} preset`, async (progress) => {
            const said = []; const failed = [];
            for (const k of P.PLUGINS) {
                if (!cur.plugins[k] || pick.plugins[k]) continue;
                progress(`turning ${L[k]} off`, null);
                const r = await ctx.setPlugin(k, false);
                if (r && r.ok) said.push(`${L[k]} off`); else failed.push(`${L[k]} did not stop`);
            }
            // The plugins to turn on count as on while the engine sizes its memory (vllm.js poolGib's reserves): they
            // start once it serves, as at a farm start.
            const turnOn = P.PLUGINS.filter((k) => pick.plugins[k] && !cur.plugins[k]);
            for (const k of turnOn) config[k].enabled = true;
            const e = await engineStep(p, progress);
            if (!e.ok) {
                for (const k of turnOn) config[k].enabled = false;
                return { ok: false, error: `${e.error}${said.length ? ` Already done: ${said.join(', ')}.` : ''}` };
            }
            if (e.said) said.push(e.said);
            for (const k of turnOn) {
                progress(`starting ${L[k]}${p.box.plugins[k] && p.box.plugins[k].installed === false ? ' (a first start installs it)' : ''}`, null);
                const r = await ctx.setPlugin(k, true);
                if (r && r.ok) said.push(`${L[k]} on`); else failed.push(`${L[k]} did not start (see the farm log)`);
            }
            const warn = ctx.record({ id: pick.id, applied: P.pickSettings(pick) });
            return {
                ok: true,
                message: `The ${pick.label} preset is applied${said.length ? `: ${said.join(' · ')}` : ''}.${failed.length ? ` Not done: ${failed.join(' · ')}.` : ''}${warn || ''}`,
            };
        });
    }

    return { plan, dryRun, apply };
}

// --- Model storage (owner, 2026-10-12: "I need to be able to move or place the model at a specific place on disk";
// storage.js) -----------------------------------------------------------------------------------------------------
// ONE folder for the whole farm. Move here copies what is in the old places (llama.cpp's .gguf files, document
// search's model, the drafts, speech to text's models, Ollama's models, and on Linux vLLM's weights) in the download
// slot while the farm keeps serving; then, in serialize, what holds the files stops, what changed meanwhile is copied,
// every copy is checked, the folder is saved, and they start again from it; only then are the old copies deleted, each
// store only once what uses it runs from the new folder (Ollama: once it is seen reading it). Use the models in this
// folder adds what a folder already holds, where it is. On Windows, WSL's Linux disk moves from the vLLM card.
// `run` makes it with the farm's live state and its controls (ctx); the tests make it with scratch folders and stubs.
function makeStorage(ctx) {
    const {
        config, configPath, jobs, oll, svcById, bringUp, bringDown, setEngineUp, writeRuntimeState, readOcrInstalled, ollamaCtxNum,
        stopLlamacpp, startLlamacpp, onLlamacppStartFailed, vllmState, vllmSup, stopEngine, startVllm, fallbackToOllama,
        addLibraryPath, persist, kick,
    } = ctx;
    const { serialize, busy } = jobs;
    const ollama = ctx.ollama || require('../ollama');
    const log = ctx.log || require('../log');
    const killTree = ctx.killTree || require('../proc').killTree;
    const isOllamaPid = ctx.isOllamaPid || ((pid) => require('../proc').isOllamaProcess(pid));
    const ollamaApp = ctx.ollamaApp || require('../ollamaApp');
    const sleep = ctx.sleep || sleepMs;
    const spawnOllama = ctx.spawnOllama || ((h) => spawnLocalOllama(config, h));
    // Where an Ollama reads by default, and what the Ollama app's log says (the tests point both at scratch folders).
    const ollamaDefaultStore = ctx.ollamaDefaultStore || (() => storageMod.ollamaDefaultStore());
    const ollamaStoreFromLog = ctx.ollamaStoreFromLog || (() => storageMod.ollamaStoreFromLog());
    // vLLM's weights (Linux) and whether an install or a download writes into them now (the tests give scratch ones).
    const vllmHf = ctx.vllmHf || vllmHfNow;
    const vllmInstalling = ctx.vllmInstalling || (() => false);
    const storageCache = { at: 0, data: null, busy: false };
    let switching = false;   // the switch itself: Stop is refused while it runs (it cannot be undone halfway)
    // Two folders are the same only when both are set: an empty setting is never "the folder the farm runs from" (norm('')
    // is the working folder).
    const sameDir = (a, b) => !!(a && b) && storageMod.norm(a) === storageMod.norm(b);
    const there = (p) => fsMod.promises.access(p).then(() => true, () => false);
    const moving = () => { const dl = jobs.downloading(); return !!(dl && dl.kind === 'move'); };
    const localOllamaHost = () => (oll.reachable || []).filter(isLocalHost)[0] || null;
    // Who runs the Ollama on this computer: the farm (it started it), another program (the Ollama app, a service), or
    // nobody (null: only Ollamas on other computers, or none answered at the start).
    function ollamaRunBy() {
        const h = localOllamaHost();
        if (!h) return null;
        return (oll.spawnedHosts || []).includes(h) ? 'farm' : 'other';
    }
    // The folder an Ollama the farm starts reads (its OLLAMA_MODELS), for these settings.
    const ollamaLaunchDir = (s) => storageMod.ollamaModelsFor(s) || ollamaDefaultStore();
    // /api/tags: the model names, or null when Ollama does not answer (storage.ollamaReads tells "none" from "no answer").
    async function tagsOf(host) {
        try {
            const r = await ollama.request('GET', host, '/api/tags', { timeoutMs: 8000 });
            return r.status === 200 && r.json && Array.isArray(r.json.models) ? r.json.models.map((m) => m.name).filter(Boolean) : null;
        } catch { return null; }
    }
    // The folder the Ollama on this computer reads its models from: of what the farm set, what its own log says, its
    // OLLAMA_MODELS and its default place, the first that holds every model it lists. → {by, host, dir | null, guess,
    // names, empty, noAnswer} (empty: it lists nothing and its folder holds nothing yet; noAnswer: /api/tags did not
    // answer, so nothing is guessed).
    async function ollamaStoreNow() {
        const by = ollamaRunBy();
        if (!by) return null;
        const host = localOllamaHost();
        const listed = await tagsOf(host);
        const names = listed || [];
        const cands = [...new Set([
            by === 'farm' ? storageMod.ollamaModelsFor(config.storage) : null,
            by === 'other' ? await ollamaStoreFromLog() : null,
            ollamaDefaultStore(),
        ].filter(Boolean))];
        let dir = null;
        if (listed) {
            for (const d of cands) {
                if (!(await storageMod.isOllamaStoreAsync(d))) continue;
                let all = true;
                for (const n of names) if (!(await storageMod.storeHasModelAsync(d, n))) { all = false; break; }
                if (all) { dir = d; break; }
            }
        }
        return { by, host, dir, guess: cands[0], names, empty: !!listed && !dir && !names.length, noAnswer: !listed };
    }
    // Linux: vLLM's weights (<root>/hf, a link to the farm's folder once moved), and where they go for `dir`. Windows:
    // they are in WSL's disk.
    function vllmHfNow(dir = null) {
        if (process.platform !== 'linux') return null;
        const root0 = config.vllm.root || (ctx.vllmTarget() && ctx.vllmTarget().root);
        if (!root0) return null;
        const root = root0.replace(/^~(?=\/|$)/, os.homedir());
        const hf = pathMod.posix.join(root, 'hf');
        let real;
        try { real = fsMod.realpathSync(hf); } catch { return null; }
        const vr = dir ? storageMod.vllmRootFor({ dir }) : null;
        return { root, hf, real, to: vr ? pathMod.posix.join(vr, 'hf') : null };
    }
    // The model folders in vLLM's hf/ that are the farm's (its list's downloads): only those move.
    const vllmFolders = () => (config.vllm.library || []).filter((e) => !e.path).map((e) => vllmMod.folderOf(e)).filter(Boolean);
    const bytesIn = async (dir, only = null) => { try { return (await storageMod.listFiles(dir, { only })).reduce((a, f) => a + (f.size || 0), 0); } catch { return null; } };
    // document search's model is pinned by its sha256 (embed.js): its copy is checked by it.
    const pinnedSums = () => ({ [pathMod.basename(ollama.ggufPathFor(embedMod.MODEL.url))]: embedMod.MODEL.sha256 });
    const digestFor = (id) => (rel) => storageMod.digestOf(id, rel, pinnedSums());
    const isManifest = (rel) => /^manifests(-v2)?$/.test(rel.split(/[\\/]/)[0]);
    // Classify's model in the machine's shared Hugging Face cache (only Laya's own repo there is the farm's).
    const layaShared = () => pathMod.join(storageMod.hfHubDir(), storageMod.LAYA_REPO);

    // The folder is the source of truth (owner, 2026-10-12): with a folder chosen, a .gguf a person drops into its gguf/
    // is in the llama.cpp list without an Add, and an entry by path in it whose file is gone leaves the list (never the
    // model served). Models by link, and those elsewhere added with Look, are left alone.
    async function syncFolderModels() {
        if (!config.storage.dir || storageMod.missingText()) return false;
        const gdir = storageMod.dirsFor(config.storage).gguf;
        if (!(await there(gdir))) return false;
        const found = (await storageMod.scanFolder(gdir, { maxDepth: 0 })).gguf.filter((g) => g.complete);
        const fileOf = (e) => (e.path ? e.path : e.url ? llamacpp.fileFor(llamacpp.normalizeModelUrl(e.url)) : null);
        let changed = false;
        for (const g of found) {
            if ((config.llamacpp.library || []).some((e) => sameDir(fileOf(e), g.path))) continue;
            const r = addLibraryPath(g.path, { mmproj: g.mmproj });
            if (r.ok) changed = true;
        }
        const lib = config.llamacpp.library || [];
        const kept = lib.filter((e) => !(e.path && storageMod.inside(e.path, gdir) && !llamacpp.onDisk(e.path) && e.path !== config.llamacpp.model));
        if (kept.length !== lib.length) { config.llamacpp.library = kept; persist('llamacpp', { library: kept }); changed = true; }
        return changed;
    }

    // What the Model storage card shows: each store, where it is and its size, the folder's drive (a hard disk or a USB
    // drive is said), a folder gone missing, a move left unfinished. Measured in the background at most once a minute,
    // never per poll, and off the event loop (a sleeping USB disk must not hold the seat gate).
    async function computeStorage() {
        await storageMod.recheckMissing();
        const dirs = storageMod.dirsFor(config.storage);
        const ol = await ollamaStoreNow();
        const hf = vllmHf();
        const stores = [
            { id: 'gguf', label: storageMod.LABEL.gguf, dir: dirs.gguf, bytes: await bytesIn(dirs.gguf) },
            { id: 'stt', label: storageMod.LABEL.stt, dir: dirs.stt, bytes: await bytesIn(dirs.stt) },
        ];
        const cdir = dirs.classify || layaShared();
        if (await there(cdir)) stores.push({ id: 'classify', label: storageMod.LABEL.classify, dir: cdir, bytes: await bytesIn(cdir) });
        if (await there(dirs.kokoro)) stores.push({ id: 'kokoro', label: storageMod.LABEL.kokoro, dir: dirs.kokoro, bytes: await bytesIn(dirs.kokoro) });
        if (ol) stores.push({ id: 'ollama', label: storageMod.LABEL.ollama, dir: ol.dir, guess: ol.guess, by: ol.by, bytes: ol.dir ? await bytesIn(ol.dir, storageMod.OLLAMA_PARTS) : null, models: ol.names.length, lent: sameDir(ol.dir, config.storage.ollama) });
        if (hf) stores.push({ id: 'vllm', label: storageMod.LABEL.vllm, dir: hf.real, bytes: await bytesIn(hf.real, vllmFolders()) });
        const dir = config.storage.dir;
        const kind = dir ? await storageMod.diskKind(dir) : null;
        await syncFolderModels().catch((e) => log.warn(`Model storage: ${e.message}`));
        return { at: Date.now(), stores, kind, slow: storageMod.slowDiskText(kind), freeBytes: dir ? await storageMod.freeBytes(dir) : null };
    }
    function refreshStorage(force = false) {
        if (storageCache.busy || (!force && Date.now() - storageCache.at < 60000)) return storageCache.pending || Promise.resolve();
        storageCache.busy = true;
        storageCache.pending = computeStorage()
            .then((d) => { storageCache.data = d; storageCache.at = Date.now(); })
            .catch((e) => log.warn(`Model storage: ${e.message}`))
            .finally(() => { storageCache.busy = false; });
        return storageCache.pending;
    }
    function storageAdminState() {
        refreshStorage();
        const j = storageMod.readJournal(configPath);
        return {
            ...(storageCache.data || { stores: null, kind: null, slow: null, freeBytes: null }),
            dir: config.storage.dir || null, ollamaFolder: config.storage.ollama || null, platform: process.platform,
            ollamaBy: ollamaRunBy(), missing: storageMod.missingText(),
            // A move that did not finish: Move here goes on (copying), or Finish deletes the old copies (switched: the
            // journal says so, written right after the farm saved the new folder).
            move: j ? {
                to: j.to, startedAt: j.startedAt, switched: !!j.switched,
                left: (j.stores || []).filter((s) => !s.done).map((s) => ({ id: s.id, label: storageMod.LABEL[s.id], from: s.from, to: s.to, by: s.by || null, appSet: !!s.appSet })),
                ollamaStep: (j.stores || []).some((s) => s.id === 'ollama' && s.by === 'other' && !s.done),
            } : null,
            moving: moving(),
        };
    }
    async function storageCheck() {
        await refreshStorage(true);
        return { ok: true, storage: storageAdminState() };
    }

    // What a move to `dir` concerns: each store whose folder changes and that holds something; from a move cut short,
    // the stores it planned, as planned (who runs Ollama is never read again: Finish checks it is the same). Only the
    // store's own files move: an Ollama folder's blobs/ and manifests/, vLLM's model folders of the list, Laya's repo in a
    // shared Hugging Face cache; what else is there is named and left where it is. A folder lent with "Use this folder"
    // moves only on `moveLent` (the panel's own button). → {stores: [{id, from, to, by?, root?, only?, aside?}], notes,
    // resumed, switched, startedAt, keepOllama (what a farm-started Ollama keeps reading when its models do not move)}
    // or {error}.
    async function planMove(dir, { moveLent = false } = {}) {
        const j = storageMod.readJournal(configPath);
        if (j && sameDir(j.to, dir)) {
            return { stores: j.stores.filter((s) => !s.done), notes: [], resumed: true, switched: !!j.switched, startedAt: j.startedAt, keepOllama: j.keepOllama || null };
        }
        const to = storageMod.dirsFor({ dir });
        const cur = storageMod.dirsFor(config.storage);
        const stores = []; const notes = [];
        for (const id of ['gguf', 'stt', 'kokoro']) {
            if (!sameDir(cur[id], to[id]) && (await there(cur[id]))) stores.push({ id, from: cur[id], to: to[id] });
        }
        if (cur.classify) {
            if (!sameDir(cur.classify, to.classify) && (await there(cur.classify))) stores.push({ id: 'classify', from: cur.classify, to: to.classify });
        } else if (await there(layaShared())) {
            stores.push({ id: 'classify', from: layaShared(), to: pathMod.join(to.classify, storageMod.LAYA_REPO) });
        }
        const ol = await ollamaStoreNow();
        if (ol && ol.noAnswer) return { error: 'Ollama did not answer, so the farm cannot tell which folder its models are in. Nothing was changed: try again in a minute.' };
        const olTo = pathMod.join(dir, storageMod.SUB.ollama);
        const lent = config.storage.ollama;
        if (ol && ol.dir && sameDir(ol.dir, lent) && !moveLent) {
            notes.push(`Ollama's models stay in ${lent}, the folder chosen with Use this folder (the Ollama card offers to move them in).`);
        } else if (ol && ol.dir && !sameDir(ol.dir, olTo)) {
            stores.push({ id: 'ollama', from: ol.dir, to: olTo, by: ol.by, only: storageMod.OLLAMA_PARTS });
            const others = await storageMod.othersIn(ol.dir, storageMod.OLLAMA_PARTS);
            if (others.length) notes.push(`Left where it is in ${ol.dir} (not Ollama's): ${others.join(', ')}.`);
        } else if (ol && !ol.dir && !ol.empty) {
            notes.push(`Ollama's models stay where they are: the farm could not find the folder Ollama reads them from${ol.guess ? ` (not ${ol.guess})` : ''}.`);
        }
        // Strata's 45 GB are not one of the stores (STRATA_ENGINE_PLAN): its folder is in the config, and it runs from there.
        if (config.external.strata) notes.push(`Strata stays in ${config.external.strata.root}, and goes on working from there: do not delete that folder. To have it in the new one, remove Strata and set it up again after the move.`);
        // Ollama's models do not move (not found, lent, or no Ollama of this computer answered): an Ollama the farm starts
        // keeps reading the folder it reads now, at the switch and at every start after (storage.ollama).
        let keepOllama = null;
        if (!stores.some((s) => s.id === 'ollama')) {
            const now = lent || ollamaLaunchDir(config.storage);
            if (!sameDir(now, olTo) && (await storageMod.modelsInStore(now)).length) keepOllama = now;
        }
        const hf = vllmHf(dir);
        if (hf) {
            const mine = vllmFolders();
            if (!hf.to) notes.push('vLLM\'s models stay where they are: vLLM needs a folder whose names hold only letters, digits, dots, dashes and underscores.');
            else if (!sameDir(hf.real, hf.to)) {
                if (vllmInstalling()) return { error: 'vLLM is being installed, or a model downloaded into its folder: wait for it (or stop it), then press Move here.' };
                let isLink = false;
                try { isLink = fsMod.lstatSync(hf.hf).isSymbolicLink(); } catch { /* checked by vllmHf */ }
                const others = await storageMod.othersIn(hf.real, mine);
                if (!isLink && others.length) {
                    notes.push(`vLLM's models stay in ${hf.hf}: it also holds ${others.join(', ')}, which are not models of the vLLM list. Move those out of it, then press Move here again.`);
                } else {
                    const present = [];
                    for (const f of mine) if (await there(pathMod.join(hf.real, f))) present.push(f);
                    stores.push({ id: 'vllm', from: hf.real, to: hf.to, root: hf.root, only: present, aside: !isLink });
                    if (others.length) notes.push(`Left where it is in ${hf.real} (not models of the vLLM list): ${others.join(', ')}.`);
                }
            }
        }
        return { stores, notes, resumed: false, switched: false, startedAt: null, keepOllama };
    }
    // What a person must do in Ollama when the farm cannot set it (Ollama a service, or an app it cannot change): steps.
    function ollamaStepText(s) {
        const app = process.platform === 'linux'
            ? `Ollama runs as a service on this computer: give it OLLAMA_MODELS=${s.to} (sudo systemctl edit ollama, then sudo systemctl restart ollama), and let its user read and write that folder (Ollama writes there when it downloads or deletes a model).`
            : `In the Ollama app (its icon by the clock, then Settings), set Model location to ${s.to}. Ollama starts again by itself.`;
        return `${app} Then press Finish here: the farm checks that Ollama reads the new folder, and only then deletes the old copy in ${s.from}.`;
    }

    // Move here (and its dry run, which changes nothing: what moves, how much, the free space, the drive's kind).
    async function storageMove(body = {}) {
        const typed = String(body.dir || '').trim();
        const j = storageMod.readJournal(configPath);
        if (j && typed && !sameDir(typed, j.to)) {
            return { ok: false, error: `A move to ${j.to} did not finish: press Move here to finish it (or Forget it) before choosing another folder.` };
        }
        if (moving()) return { ok: false, error: 'The models are moving already: the bar at the top says how far.' };
        const dir = j ? j.to : typed;
        const net = typed || dir ? await storageMod.networkFolder(dir) : null;
        if (net) return { ok: false, error: net };
        const plan = await planMove(dir, { moveLent: body.moveLent === true });
        if (plan.error) return { ok: false, error: plan.error };
        const check = storageMod.checkDir(dir, { stores: plan.stores });
        if (!check.ok) return { ok: false, error: check.error };
        let need = 0; const sizes = {};
        for (const s of plan.stores) {
            const files = await storageMod.listFiles(s.from, { only: s.only }).catch(() => []);
            sizes[s.id] = files.reduce((a, f) => a + (f.size || 0), 0);
            need += await storageMod.bytesToCopy(s.from, s.to, files);
        }
        const free = await storageMod.freeBytes(dir);
        const kind = await storageMod.diskKind(dir);
        const olOther = plan.stores.find((s) => s.id === 'ollama' && s.by === 'other');
        const app = olOther ? await ollamaApp.detect().catch(() => null) : null;
        const summary = {
            dir, stores: plan.stores.map((s) => ({ id: s.id, label: storageMod.LABEL[s.id], from: s.from, to: s.to, by: s.by || null, gb: GB(sizes[s.id]) })),
            needGb: GB(need), freeGb: free == null ? null : GB(free), kind, slow: storageMod.slowDiskText(kind), notes: plan.notes, resumed: plan.resumed,
            ollamaStep: !!olOther, ollamaApp: !!(app && app.ok),
        };
        if (free != null && need + storageMod.KEEP_FREE > free) {
            return { ...summary, ok: false, error: `Not enough free space in ${dir}: the models need ${GB(need)} GB more and ${GB(free)} GB are free (the farm leaves ${GB(storageMod.KEEP_FREE)} GB free beside them). Free some space, or choose another drive.` };
        }
        if (body.dryRun) return { ...summary, ok: true, dryRun: true };
        if (ctx.wslMoving()) return { ok: false, error: 'WSL\'s Linux disk is moving: wait for it to finish.' };
        try { fsMod.mkdirSync(dir, { recursive: true }); } catch (e) { return { ok: false, error: `The farm cannot create ${dir} (${e.code || e.message}). Choose another folder.` }; }
        const r = jobs.runDownload('move', `Moving the models to ${dir}`, (progress, ctl) => moveRun(dir, plan, progress, ctl), {
            cancel: () => {}, canCancel: () => (switching ? 'The switch is running and cannot be stopped halfway: it takes about a minute.' : null), onSettled: () => refreshStorage(true),
        });
        return r.ok ? r : { ok: false, error: `${r.error} Wait for it to finish, then press Move here.` };
    }

    const STOPPED = 'Stopped. Nothing was switched: the farm runs from the old folders. Press Move here again to go on (what was copied is kept).';
    async function moveRun(dir, plan, progress, ctl) {
        const journal = { to: dir, startedAt: plan.startedAt || Date.now(), switched: !!plan.switched, keepOllama: plan.keepOllama || null, stores: plan.stores };
        for (const s of plan.stores) if (!s.written) s.written = {};
        const save = () => storageMod.writeJournal(configPath, journal);
        save();
        const files = {}; const hashed = {}; const damaged = {};
        let total = 0; let done = 0;
        for (const s of plan.stores) {
            files[s.id] = await storageMod.listFiles(s.from, { only: s.only });
            hashed[s.id] = new Set(); damaged[s.id] = new Set();
            total += await storageMod.bytesToCopy(s.from, s.to, files[s.id]);
        }
        const tell = (what) => progress(what, total ? (done / total) * 100 : null, total ? { bytes: done, total } : null);
        // A move cut short after the switch (the journal says so): the farm runs from the new folder already, and copying
        // again could put an older file over a newer one there. Only the old copies are left to delete (Finish).
        if (!journal.switched) {
            try {
                for (const s of plan.stores) {
                    const label = storageMod.LABEL[s.id].replace(/^\w/, (c) => c.toLowerCase());
                    const r = await storageMod.copyStore(s.from, s.to, files[s.id], {
                        onBytes: (n) => { done += n; tell(`copying ${label}`); }, isCancelled: ctl.cancelled, digestFor: digestFor(s.id),
                        written: s.written, onCopied: (rel, sha) => { s.written[rel] = sha; save(); },
                    });
                    for (const x of r.hashed) hashed[s.id].add(x);
                    for (const x of r.damaged) damaged[s.id].add(x);
                }
            } catch (e) {
                if (e.code === 'STOPPED') return { ok: false, error: STOPPED };
                return { ok: false, error: `${e.message} The farm runs from the old folders; nothing was deleted.` };
            }
            if (ctl.cancelled()) return { ok: false, error: STOPPED };
        }
        return serialize(() => switchRun(dir, plan, files, hashed, tell, journal, damaged, ctl));
    }

    // In the farm's config, what pointed into a folder that moves points to the same place in the new one: llama.cpp's
    // model and projector, the entries by path of the llama.cpp list and (Linux) of the vLLM list. → {llamacpp, vllm}:
    // the changed sections (the raw patch), or null.
    function movedPaths(stores) {
        const to = (p) => {
            if (!p || /^https?:/i.test(p)) return null;
            for (const s of stores) if (s.id !== 'ollama' && storageMod.inside(p, s.from)) return pathMod.join(s.to, pathMod.relative(s.from, p));
            return null;
        };
        const lc = {}; const lib = (config.llamacpp.library || []).map((e) => {
            const p = to(e.path); const m = to(e.mmproj);
            return p || m ? { ...e, ...(p ? { path: p } : {}), ...(m ? { mmproj: m } : {}) } : e;
        });
        if (lib.some((e, i) => e !== config.llamacpp.library[i])) lc.library = lib;
        if (to(config.llamacpp.model)) lc.model = to(config.llamacpp.model);
        if (to(config.llamacpp.mmproj)) lc.mmproj = to(config.llamacpp.mmproj);
        const vl = {}; const vlib = (config.vllm.library || []).map((e) => {
            const p = e.path && process.platform === 'linux' ? stores.filter((s) => s.id === 'vllm' && storageMod.inside(e.path, s.from)).map((s) => pathMod.posix.join(s.to, pathMod.posix.relative(s.from, e.path)))[0] : null;
            return p ? { ...e, path: p } : e;
        });
        if (vlib.some((e, i) => e !== config.vllm.library[i])) vl.library = vlib;
        return { llamacpp: Object.keys(lc).length ? lc : null, vllm: Object.keys(vl).length ? vl : null };
    }

    // The switch (in serialize): stop what holds the files, copy what changed meanwhile, check every copy, save the folder
    // (and its marker, and what pointed into the old folders), start again from it; point the Ollama app at the new folder;
    // then delete each old copy whose user runs from the new one. `damaged`: per store, the files whose checksum already
    // differs: never copied, left where they are, listed.
    async function switchRun(dir, plan, files, hashed, tell, journal, damaged = {}, ctl = { cancelled: () => false }) {
        if (ctl.cancelled()) return { ok: false, error: STOPPED };
        for (const s of plan.stores) { if (!damaged[s.id]) damaged[s.id] = new Set(); if (!hashed[s.id]) hashed[s.id] = new Set(); if (!s.written) s.written = {}; }
        const store = (id) => plan.stores.find((s) => s.id === id && !s.done);
        const save = () => storageMod.writeJournal(configPath, journal);
        const notes = [...plan.notes];
        const stopped = [];
        const vllmRuns = () => engineOf(config) === 'vllm' && ['ready', 'down'].includes(vllmState.phase);
        const switchedHere = !journal.switched;
        if (!journal.switched) {
            const ol = store('ollama');
            const byNow = ollamaRunBy();
            if (ol && ol.by !== byNow) {
                return { ok: false, error: `Ollama is not run by the same program as when this move began, so nothing was switched or deleted: press Forget it, then Move here again.` };
            }
            switching = true;
            try {
                const prev = { ...config.storage };
                const next = { dir, ollama: plan.keepOllama || null };
                // An Ollama the farm runs restarts on its new folder only when its models moved there (or it had none).
                const ollamaEnvChanges = byNow === 'farm' && !sameDir(ollamaLaunchDir(next), ollamaLaunchDir(prev));
                tell('stopping what uses these files');
                // llama.cpp only when it loads from a folder that moves (a model used where it is, by path, keeps serving).
                const lcFiles = [ctx.lastModelPath(), config.llamacpp.mmproj && llamacpp.fileFor(config.llamacpp.mmproj)].filter(Boolean);
                if (ctx.llamacppChild() && plan.stores.some((s) => lcFiles.some((f) => storageMod.inside(f, s.from)))) { await stopLlamacpp(); stopped.push('llamacpp'); setEngineUp(false); }
                for (const [id, svc] of [['gguf', 'embed'], ['stt', 'stt'], ['classify', 'classify'], ['kokoro', 'tts']]) {
                    if (store(id) && svcById[svc] && svcById[svc].pid) { await bringDown(svcById[svc]); stopped.push(svc); }
                }
                if ((ol && ol.by === 'farm') || ollamaEnvChanges) {
                    if (ollamaServes(config)) setEngineUp(false);   // clients go elsewhere for the few seconds it is down
                    await stopFarmOllama(); stopped.push('ollama');
                }
                if (store('vllm') && vllmRuns()) {
                    const r = await stopEngine('vllm', () => {});
                    if (!r.ok) { await startAgain(stopped); return { ok: false, error: `${r.error} Nothing was switched: the farm runs from the old folders.` }; }
                    stopped.push('vllm'); setEngineUp(false);
                }
                // What changed while the farm kept serving (a download, a pull; the Ollama app pointed at the new folder too
                // early, which deletes there what no manifest names yet): copied now, then every copy checked. An Ollama
                // another program runs keeps running: its copy is checked again at Finish too.
                tell('copying what changed meanwhile');
                const problems = [];
                try {
                    for (const s of plan.stores) {
                        files[s.id] = await storageMod.listFiles(s.from, { only: s.only });
                        const r = await storageMod.copyStore(s.from, s.to, files[s.id], { digestFor: digestFor(s.id), written: s.written, onCopied: (rel, sha) => { s.written[rel] = sha; save(); } });
                        for (const x of r.hashed) hashed[s.id].add(x);
                        for (const x of r.damaged) damaged[s.id].add(x);
                    }
                    tell('checking the copies');
                    for (const s of plan.stores) {
                        const v = await storageMod.verifyStore(s.from, s.to, files[s.id].filter((f) => !damaged[s.id].has(f.rel)), { digestFor: digestFor(s.id), hashed: hashed[s.id] });
                        problems.push(...v.problems);
                    }
                } catch (e) { problems.push(e.message); }
                if (problems.length) {
                    await startAgain(stopped);
                    return { ok: false, error: `The copies are not all right, so nothing was switched: the farm runs from the old folders and nothing was deleted. ${problems.slice(0, 3).join(' ')}${problems.length > 3 ? ` (and ${problems.length - 3} more)` : ''}` };
                }
                // The folder's marker, then the config (the folder, what pointed into the old folders), both on the disk
                // before anything is deleted.
                const moved = movedPaths(plan.stores);
                let saved;
                try { storageMod.writeMarker(dir); } catch (e) { saved = { ok: false, error: e.code || e.message }; }
                if (!saved) {
                    saved = patchConfigFile(configPath, (raw) => {
                        const s = { ...(raw.storage || {}), dir };
                        if (next.ollama) s.ollama = next.ollama; else delete s.ollama;
                        raw.storage = s;
                        if (moved.llamacpp) raw.llamacpp = { ...(raw.llamacpp || {}), ...moved.llamacpp };
                        if (moved.vllm) raw.vllm = { ...(raw.vllm || {}), ...moved.vllm };
                        return raw;
                    });
                }
                if (!saved.ok) {
                    await startAgain(stopped);
                    return { ok: false, error: `The farm could not save the new folder (${saved.error}), so nothing was switched: it runs from the old folders and nothing was deleted.` };
                }
                config.storage = next;
                if (moved.llamacpp) Object.assign(config.llamacpp, moved.llamacpp);
                if (moved.vllm) Object.assign(config.vllm, moved.vllm);
                storageMod.useStorage(config);
                journal.switched = true;
                save();
                log.ok(`The farm's models are in ${dir} now.`);
            } finally { switching = false; }
        }
        // vLLM's weights (Linux): <root>/hf leads to the new folder, only to a checked copy (checked above, or again now
        // when the switch was made by a run that was cut).
        const v = store('vllm');
        let vOk = !!v;
        if (v && !switchedHere && !storageMod.hfLinked(v.root, v.to)) {
            const chk = await storageMod.verifyStore(v.from, v.to, await storageMod.listFiles(v.from, { only: v.only }));
            if (!chk.ok) { vOk = false; notes.push(`vLLM's models: its copy is not all right, so ${pathMod.join(v.root, 'hf')} was not changed. ${chk.problems.slice(0, 3).join(' ')}`); }
        }
        if (vOk) {
            const r = await linkVllm(v, stopped, vllmRuns);
            if (!r.ok) notes.push(`vLLM's models: ${r.error}`);
            if (r.leftover) notes.push(`${r.leftover} is left from an earlier move: the farm did not delete it (look in it, and delete it if you do not want it).`);
            save();
        }
        tell('starting again from the new folder');
        const failed = await startAgain(stopped);
        // The Ollama app: pointed at the new folder now that its copy is checked (it is restarted for it).
        const olS = store('ollama');
        if (olS && olS.by === 'other' && !olS.appSet) { await pointOllamaApp(olS, save, tell, notes); }
        if (ctl.cancelled()) {
            save();
            return { ok: true, message: `The farm's models are in ${dir}. Stopped before the old copies were deleted: they are kept, press Finish to delete them.` };
        }
        // The old copies: deleted store by store, once what uses it runs from the new folder.
        tell('deleting the old copies');
        let freed = 0; const kept = [];
        for (const s of plan.stores) {
            if (s.done) continue;
            const users = { gguf: ['llamacpp', 'embed'], stt: ['stt'], classify: ['classify'], kokoro: ['tts'], ollama: ['ollama'], vllm: ['vllm'] }[s.id] || [];
            if (users.some((u) => failed.includes(u))) { notes.push(`${storageMod.LABEL[s.id]}: the old copy in ${s.from} is kept until what uses them starts from the new folder (press Finish then).`); continue; }
            const r = await finishStore(s, { hashed: hashed[s.id], damaged: damaged[s.id] });
            freed += r.freed || 0;
            if (r.note) notes.push(r.note);
            if (r.kept) kept.push(r.kept);
            if (r.done) s.done = true;
            save();
        }
        const left = plan.stores.filter((s) => !s.done);
        if (left.length) save(); else storageMod.clearJournal(configPath);
        refreshStorage(true);
        writeRuntimeState();
        kick();
        const moved = plan.stores.map((s) => storageMod.LABEL[s.id]).join(', ');
        const bad = plan.stores.flatMap((s) => [...damaged[s.id]].map((rel) => pathMod.join(s.from, rel)));
        if (bad.length) notes.push(`Not copied because they are damaged already (their checksum differs), and left where they are: ${bad.join(', ')}. The farm downloads document search's model again when it needs it; an Ollama model with a damaged file needs downloading again.`);
        return {
            ok: true,
            message: `The farm's models are in ${dir}${moved ? ` (${moved})` : ''}.${freed ? ` ${GB(freed)} GB freed in the old folders.` : ''}`
                + `${kept.length ? ` ${kept.join(' ')}` : ''}${notes.length ? ` ${notes.join(' ')}` : ''}`,
        };
    }
    // vLLM's link (Linux): only to a checked copy, and never renaming <root>/hf under a running vLLM: it is stopped first
    // (and started again by the caller's startAgain, or here). A hf.lolmove-old this move did not make is a leftover of an
    // earlier one: said, never taken for the old copy. → {ok, error, leftover}.
    async function linkVllm(s, stopped = null, vllmRuns = () => false) {
        if (storageMod.hfLinked(s.root, s.to)) return vllmLink(s);
        let stoppedHere = false;
        if (vllmRuns() && !(stopped && stopped.includes('vllm'))) {
            const r = await stopEngine('vllm', () => {});
            if (!r.ok) return { ok: false, error: `${r.error} Its link was not changed.` };
            setEngineUp(false);
            if (stopped) stopped.push('vllm'); else stoppedHere = true;
        }
        const r = vllmLink(s);
        if (stoppedHere) await startAgain(['vllm']);
        return r;
    }
    function vllmLink(s) {
        const hf = pathMod.join(s.root, 'hf');
        const old = `${hf}.lolmove-old`;
        const r = storageMod.linkHf(s.root, s.to);
        if (!r.ok || !r.oldDir) return r;
        // This move set <root>/hf aside (a real folder, `aside` in the plan): its old copy is there from now on.
        if (s.aside && !sameDir(s.from, old)) { s.from = old; return r; }
        if (sameDir(s.from, old)) return r;
        return { ...r, leftover: old };
    }
    // The Ollama app reads the new folder: the farm sets its Model location (the old value kept in the journal first,
    // and put back on a failure); when it cannot, the person's step is said. → true when the app was pointed there.
    async function pointOllamaApp(s, save, tell, notes) {
        const det = await ollamaApp.detect().catch((e) => ({ ok: false, why: e.message }));
        if (!det.ok) return false;   // the person's step is said by finishStore (it checks the folder first)
        tell('pointing the Ollama app at the new folder (it restarts)');
        if (s.appBefore == null) { s.appBefore = det.before; save(); }
        const host = localOllamaHost();
        const upAgain = async () => { for (let i = 0; i < 60; i++) { if (host && (await ollama.version(host, 1000))) return true; await sleep(1000); } return false; };
        const r = await ollamaApp.setModels(s.to, det, { upAgain });
        if (!r.ok) { notes.push(r.error); return false; }
        // It came back: is it reading the new folder? (An app that cannot reach a folder falls back to its default.)
        const reads = host ? await storageMod.ollamaReads(host, s.to, tagsOf) : null;
        if (reads !== true) {
            const again = await ollamaApp.detect().catch(() => null);
            if (again && again.ok) await ollamaApp.setModels(s.appBefore, again, { upAgain });
            notes.push(`The Ollama app did not read ${s.to} after its Model location was set, so it was put back as it was (${s.appBefore || 'its default'}); nothing was deleted.`);
            return false;
        }
        s.appSet = true; save();
        log.ok(`The Ollama app reads its models from ${s.to} now.`);
        return true;
    }
    // Delete one store's old copy, when what uses it reads the new folder and its copy checks out: → {done, freed, kept
    // (words), note}. Nothing is deleted on any doubt. For Ollama: the same program as at the start (the Ollama app's
    // own log, where it is readable, naming the new folder), seen reading the new folder, what is missing there copied
    // again (a blob its startup pruned, a model pulled into the old folder since), every blob checked by its sha256
    // (`hashed`: those checked moments ago by the same run), and an old manifest only when its copy is the same bytes
    // and every blob it names is there and checked.
    async function finishStore(s, opts = {}) {
        try { return await finishStoreNow(s, opts); }
        catch (e) { return { done: false, note: `${storageMod.LABEL[s.id]}: ${e.message} Nothing was deleted.` }; }
    }
    async function finishStoreNow(s, { hashed = null, damaged = new Set() } = {}) {
        const label = storageMod.LABEL[s.id];
        const rf = storageMod.realOf(s.from); const rt = storageMod.realOf(s.to);
        if (storageMod.inside(rf, rt) || storageMod.inside(rt, rf)) return { done: false, note: `${label}: ${s.from} and ${s.to} are one folder (or one holds the other) now, so nothing was deleted.` };
        const only = s.only || (s.id === 'ollama' ? storageMod.OLLAMA_PARTS : null);
        let keep = new Set();
        let files = await storageMod.listFiles(s.from, { only });
        const h = hashed || new Set();
        if (s.id === 'ollama') {
            const by = ollamaRunBy();
            if (by !== s.by) {
                return { done: false, note: s.by === 'other'
                    ? `Ollama's old copy in ${s.from} is kept: the Ollama answering now is ${by === 'farm' ? 'the farm\'s own, not the Ollama app' : 'not the one this move was for'}, so the farm cannot tell whether the app reads the new folder. Open the Ollama app, start the farm again, then press Finish.`
                    : `Ollama's old copy in ${s.from} is kept: the Ollama answering now is not the farm's own, so the farm cannot tell whether it reads the new folder. Press Finish once the farm runs its Ollama again.` };
            }
            if (s.by === 'other') {
                const logged = await ollamaStoreFromLog();
                if (logged && !sameDir(logged, s.to)) return { done: false, note: `One step left for Ollama's models (copied to ${s.to}; the Ollama app's log says it reads ${logged}): ${ollamaStepText(s)}` };
            }
            const host = localOllamaHost();
            const readsNew = host ? await storageMod.ollamaReads(host, s.to, tagsOf) : null;
            if (readsNew !== true) {
                return { done: false, note: s.by === 'other' ? `One step left for Ollama's models (copied to ${s.to}): ${ollamaStepText(s)}`
                    : `Ollama's old copy in ${s.from} is kept: the farm could not see Ollama read the new folder. Press Finish to try again.` };
            }
            const r0 = await storageMod.copyStore(s.from, s.to, files, { digestFor: digestFor('ollama'), written: s.written || {}, onlyMissing: true });
            for (const x of r0.damaged) damaged.add(x);
            const v = await storageMod.verifyStore(s.from, s.to, files.filter((f) => !damaged.has(f.rel) && !isManifest(f.rel)), { digestFor: digestFor('ollama'), hashed: h });
            if (!v.ok) return { done: false, note: `Ollama's old copy in ${s.from} is kept, nothing deleted: its copy is not all right. ${v.problems.slice(0, 3).join(' ')}` };
            keep = await storageMod.ollamaKeep(s.from, s.to, files, h);
        } else {
            if (s.id === 'vllm' && !storageMod.hfLinked(s.root, s.to)) return { done: false, note: `vLLM's old copy in ${s.from} is kept: ${pathMod.join(s.root, 'hf')} does not lead to the new folder yet. Press Finish to make it.` };
            const own = storageMod.dirsFor(config.storage)[s.id];
            const usesTo = s.id === 'vllm' || !!(own && storageMod.inside(s.to, own));
            if (!usesTo) return { done: false, note: `${label}: the farm does not use ${s.to} yet.` };
            // What has a copy is checked (a file without one is simply kept); what was deleted from the folder since is not
            // brought back (the folder is the source of truth).
            const withCopy = [];
            for (const f of files) if (!damaged.has(f.rel) && (await there(pathMod.join(s.to, f.rel)))) withCopy.push(f);
            const v = await storageMod.verifyStore(s.from, s.to, withCopy, { digestFor: digestFor(s.id), hashed: h });
            if (!v.ok) return { done: false, note: `${label}: the old copy in ${s.from} is kept, nothing deleted: its copy is not all right. ${v.problems.slice(0, 3).join(' ')}` };
        }
        const before = (await bytesIn(s.from, only)) || 0;
        const r = await storageMod.deleteMoved(s.from, s.to, { only, keep });
        if (r.refused) return { done: false, note: `${label}: ${r.refused}` };
        const after = (await bytesIn(s.from, only)) || 0;
        const words = [];
        const n = (k, x) => `${k} file${k === 1 ? '' : 's'} in ${x}`;
        if (r.kept > 0) words.push(`Kept because their copy differs${s.id === 'ollama' ? ' (or a model they belong to is not whole in the new folder)' : ''}: ${n(r.kept, s.from)}.`);
        if (r.notCopied - damaged.size > 0) words.push(`Kept because they were not copied: ${n(r.notCopied - damaged.size, s.from)}.`);
        if (r.sharedLeftBytes > 0) words.push(`${GB(r.sharedLeftBytes)} GB stay in Hugging Face's shared cache, where other models may use them: the farm deleted only its links to them.`);
        const note = r.busy ? `${n(r.busy, s.from)} could not be deleted (in use): press Finish later to delete them.` : null;
        return { done: !r.busy, freed: Math.max(0, before - after - r.sharedLeftBytes), kept: words.join(' ') || null, note };
    }
    async function stopFarmOllama() {
        for (const pid of oll.spawnedPids) {
            // The number the farm recorded may be another program's by now (its Ollama died, the number was given again).
            if (!(await isOllamaPid(pid))) { log.warn(`The Ollama the farm started (process ${pid}) is gone, and that number belongs to another program now: left alone.`); continue; }
            try { await killTree(pid); } catch { /* gone */ }
        }
        oll.spawnedPids = [];
        for (const h of oll.spawnedHosts || []) {
            for (let i = 0; i < 60 && (await ollama.version(h, 1000)); i++) await sleep(250);
        }
    }
    async function startFarmOllama() {
        for (const h of oll.spawnedHosts || []) {
            const pid = spawnOllama(h);
            if (pid) oll.spawnedPids.push(pid);
            let v = null;
            for (let i = 0; i < 40 && !v; i++) { await sleep(750); v = await ollama.version(h); }
            if (!v) return false;
        }
        await readOcrInstalled();
        // Its default model, loaded again at the size it serves (the restart unloaded it).
        if (ollamaServes(config)) {
            const def = (config.models.find((m) => m.default) || config.models[0] || {}).id;
            if (def) for (const h of oll.spawnedHosts || []) ollama.warmModel(h, def, config.ollama.keepAlive, ollamaCtxNum()).catch(() => {});
        }
        return true;
    }
    // Start again what the switch stopped, from wherever the folders are now. → the ones that did not come back.
    async function startAgain(stopped) {
        const failed = [];
        if (stopped.includes('ollama')) {
            if (await startFarmOllama()) { if (ollamaServes(config)) setEngineUp(null); }
            else { failed.push('ollama'); log.err('Ollama did not start again.'); }
        }
        for (const svc of ['embed', 'stt', 'classify', 'tts']) if (stopped.includes(svc) && svcById[svc] && !(await bringUp(svcById[svc]))) failed.push(svc);
        if (stopped.includes('llamacpp')) {
            const r = await startLlamacpp(() => {});
            if (r.ok) setEngineUp(true);
            else {
                failed.push('llamacpp');
                await onLlamacppStartFailed(r);
            }
        }
        if (stopped.includes('vllm')) {
            const r = await startVllm(() => {});
            if (!r.ok) { failed.push('vllm'); await fallbackToOllama(`vLLM could not start: ${r.message}`, { ran: !!r.ran }); }
        }
        writeRuntimeState();
        kick();
        return failed;
    }

    // Finish: what a switched move left (vLLM's link, the Ollama app's folder, the old copies), each checked first.
    function storageFinish() {
        const j = storageMod.readJournal(configPath);
        if (!j) return { ok: true, already: true, message: 'Nothing is left to finish.' };
        if (!j.switched) return storageMove({ dir: j.to });   // the copy did not finish
        if (moving()) return { ok: false, error: 'The models are moving: the bar at the top says how far.' };
        const r = jobs.runDownload('move', 'Finishing the move of the models', async (progress, ctl) => {
            const tell = (what) => progress(what, null);
            const save = () => storageMod.writeJournal(configPath, j);
            let freed = 0; const notes = []; const kept = [];
            // vLLM's link, when a cut (or a failure) left it unmade: only to a checked copy, vLLM stopped for it.
            const v = j.stores.find((s) => s.id === 'vllm' && !s.done);
            if (v && !storageMod.hfLinked(v.root, v.to)) {
                tell('checking vLLM\'s copy');
                const chk = await storageMod.verifyStore(v.from, v.to, await storageMod.listFiles(v.from, { only: v.only }));
                if (!chk.ok) notes.push(`vLLM's models: its copy is not all right, so ${pathMod.join(v.root, 'hf')} was not changed. ${chk.problems.slice(0, 3).join(' ')}`);
                else {
                    const lr = await serialize(() => linkVllm(v, null, () => engineOf(config) === 'vllm' && ['ready', 'down'].includes(vllmState.phase)));
                    if (!lr.ok) notes.push(`vLLM's models: ${lr.error}`);
                    if (lr.leftover) notes.push(`${lr.leftover} is left from an earlier move: the farm did not delete it.`);
                    save();
                }
            }
            for (const s of j.stores) {
                if (s.done) continue;
                if (ctl.cancelled()) { notes.push('Stopped: what is left stays for the next Finish.'); break; }
                // The Ollama app not reading the new folder yet: the farm points it there (it restarts), then checks.
                if (s.id === 'ollama' && s.by === 'other' && !s.appSet && ollamaRunBy() === 'other') {
                    const host = localOllamaHost();
                    if (host && (await storageMod.ollamaReads(host, s.to, tagsOf)) === false) await pointOllamaApp(s, save, tell, notes);
                }
                tell(`checking and deleting the old copy of ${storageMod.LABEL[s.id].replace(/^\w/, (c) => c.toLowerCase())}`);
                const f = await finishStore(s);
                freed += f.freed || 0;
                if (f.note) notes.push(f.note);
                if (f.kept) kept.push(f.kept);
                if (f.done) s.done = true;
                save();
            }
            if (j.stores.some((s) => !s.done)) save(); else storageMod.clearJournal(configPath);
            if (notes.length && !freed) return { ok: false, error: notes.join(' ') };
            return { ok: true, message: `${freed ? `${GB(freed)} GB freed in the old folders.` : 'Done.'}${kept.length ? ` ${kept.join(' ')}` : ''}${notes.length ? ` ${notes.join(' ')}` : ''}` };
        }, { cancel: () => {}, onSettled: () => refreshStorage(true) });
        return r.ok ? r : { ok: false, error: `${r.error} Wait for it to finish, then press Finish.` };
    }
    // Forget a move left unfinished, deleting nothing. Before the switch: the farm keeps its models where they were, and
    // what was copied stays in the new folder. After it (an Ollama another program runs that was never pointed at the
    // new folder): that Ollama keeps reading its old folder, and its copy stays in the new one.
    function storageForget() {
        const j = storageMod.readJournal(configPath);
        if (!j) return { ok: true, already: true };
        if (moving()) return { ok: false, error: 'The move is running: press Stop on its bar first.' };
        storageMod.clearJournal(configPath);
        refreshStorage(true);
        if (!j.switched) {
            return { ok: true, message: `Forgotten. The farm keeps its models where they were; what was copied stays in ${j.to} (delete it there if you do not want it).` };
        }
        const left = (j.stores || []).filter((s) => !s.done);
        return { ok: true, message: `Forgotten. Nothing was deleted: ${left.map((s) => `${storageMod.LABEL[s.id]} stay in ${s.from}, and their copy in ${s.to}`).join('; ') || 'nothing was left'}.` };
    }

    // "Use the models in this folder": what a folder holds (.gguf files for llama.cpp, Hugging Face model folders for vLLM,
    // an Ollama model folder). On Windows a Linux path (/home/…) is read in vLLM's WSL through \\wsl.localhost. What is
    // the farm's own folder is not offered (it is in the lists already); a folder on another computer is refused.
    function hostPathOf(p) {   // a path as this computer reads it (a Linux path on Windows → its WSL share)
        if (process.platform !== 'win32' || !String(p).startsWith('/')) return p;
        const m = /^\/mnt\/([a-z])(\/.*)?$/i.exec(p);
        if (m) return `${m[1].toUpperCase()}:\\${(m[2] || '').split('/').filter(Boolean).join('\\')}`;
        const d = ctx.wslDistro();
        return d ? pathMod.win32.join(`\\\\wsl.localhost\\${d}`, ...p.split('/').filter(Boolean)) : null;
    }
    function linuxPathOf(hostPath, typed) {   // a folder found by a scan, as vLLM (in WSL on Windows) sees it
        if (process.platform !== 'win32') return hostPath;
        if (typed && typed.startsWith('/')) {
            const share = hostPathOf(typed);
            const rel = pathMod.win32.relative(share, hostPath);
            return [typed.replace(/\/+$/, ''), ...rel.split('\\').filter(Boolean)].join('/');
        }
        return storageMod.wslPathOf(hostPath);
    }
    const ownGguf = (p) => storageMod.inside(p, storageMod.dirsFor(config.storage).gguf);
    async function storageScan(body = {}) {
        const typed = String(body.dir || '').trim();
        if (!typed) return { ok: false, error: 'Type a folder, or press Browse.' };
        const linuxTyped = typed.startsWith('/') && process.platform === 'win32';
        if (linuxTyped && ctx.wslMoving()) return { ok: false, error: 'WSL\'s Linux disk is moving: look in it once it is done.' };
        const dir = hostPathOf(typed);
        if (!dir) return { ok: false, error: 'To look in a folder of WSL\'s Linux, press vLLM first (it checks WSL), then Look again.' };
        if (!linuxTyped) { const net = await storageMod.networkFolder(dir); if (net) return { ok: false, error: net }; }
        if (!pathMod.isAbsolute(dir) && !/^\\\\/.test(dir)) return { ok: false, error: 'Give the whole folder, starting with its drive (or with / for a folder of WSL\'s Linux).' };
        let st = null;
        try { st = await fsMod.promises.stat(dir); } catch { /* checked below */ }
        if (!st || !st.isDirectory()) return { ok: false, error: `${typed} is not a folder on this computer.` };
        const f = await storageMod.scanFolder(dir);
        const lc = config.llamacpp.library || []; const vl = config.vllm.library || [];
        const inLc = (p) => lc.some((e) => e.path && storageMod.norm(e.path) === storageMod.norm(p));
        const into = !!config.storage.dir && !storageMod.missingText();   // a folder chosen: what is elsewhere can move in
        const gguf = linuxTyped ? [] : f.gguf.filter((g) => !ownGguf(g.path)).map((g) => ({ path: g.path, label: g.label, gb: GB(g.bytes), parts: g.parts, complete: g.complete, mmproj: g.mmproj, added: inLc(g.path), canMoveIn: into && g.complete }));
        const vllm = vllmSup.ok ? f.hf.map((h) => {
            const p = linuxPathOf(h.path, linuxTyped ? typed : null);
            return { path: p, shown: h.path, label: h.label, gb: GB(h.bytes), vision: h.vision, slow: process.platform === 'win32' && /^\/mnt\/[a-z]\//.test(p || ''), added: vl.some((e) => e.path === p), usable: !!p };
        }) : [];
        const olNow = (storageCache.data && (storageCache.data.stores || []).find((x) => x.id === 'ollama')) || null;
        const ollamaFound = linuxTyped ? [] : f.ollama.filter((o) => !(config.storage.dir && sameDir(o.path, pathMod.join(config.storage.dir, storageMod.SUB.ollama))))
            .map((o) => ({ path: o.path, models: o.models, gb: GB(o.bytes), inUse: sameDir(config.storage.ollama, o.path) || !!(olNow && sameDir(olNow.dir, o.path)) }));
        return { ok: true, dir: typed, found: { gguf, vllm, ollama: ollamaFound }, truncated: f.truncated, ollamaBy: ollamaRunBy(), into: into ? config.storage.dir : null };
    }
    // Add what the person picked from a scan, each checked again here (never taken on the page's word). Not while the
    // models move, and never a file on another computer.
    async function storageUse(body = {}) {
        if (moving()) return { ok: false, error: 'The models are moving: add these once the move is done.' };
        const added = []; const errors = [];
        for (const g of Array.isArray(body.gguf) ? body.gguf.slice(0, 50) : []) {
            const p = String((g && g.path) || g || '');
            if (!pathMod.isAbsolute(p)) { errors.push(`${p}: not a file of this computer.`); continue; }
            const net = await storageMod.networkFolder(p);
            if (net) { errors.push(`${p}: ${net}`); continue; }
            if (ownGguf(p)) { errors.push(`${p} is in the farm's own folder: it is in the list already.`); continue; }
            // Its vision projector: the one the scan finds next to it (one mmproj*.gguf in its folder).
            const near = (await storageMod.scanFolder(pathMod.dirname(p), { maxDepth: 0 })).gguf.find((x) => storageMod.norm(x.path) === storageMod.norm(llamacpp.normalizeModelUrl(p)));
            const r = addLibraryPath(p, { mmproj: near ? near.mmproj : null });
            if (r.ok) added.push(r.model.label); else errors.push(r.error);
        }
        for (const v of Array.isArray(body.vllm) ? body.vllm.slice(0, 50) : []) {
            const p = String((v && v.path) || v || '');
            const hostDir = hostPathOf(p);
            const near = hostDir ? (await storageMod.scanFolder(hostDir, { maxDepth: 0 })).hf[0] : null;
            if (!near) { errors.push(`${p}: no model there (a config.json and .safetensors files).`); continue; }
            const slow = process.platform === 'win32' && /^\/mnt\/[a-z]\//.test(p);
            const r = vllmMod.newLibraryEntry({ path: p, found: near, note: slow ? `On drive ${p[5].toUpperCase()}: of Windows: it loads slower through WSL than from WSL's own disk.` : `On this computer: ${p}` }, config.vllm.library || []);
            if (r.error) { errors.push(r.error); continue; }
            config.vllm.library = [...(config.vllm.library || []), r.entry];
            const warn = persist('vllm', { library: config.vllm.library });
            if (warn) errors.push(warn.trim());
            added.push(r.entry.label);
        }
        let ollamaMsg = '';
        if (body.ollama) {
            const p = pathMod.resolve(String(body.ollama));
            const net = await storageMod.networkFolder(p);
            if (net) errors.push(net);
            else if (!storageMod.isOllamaStore(p)) errors.push(`${p} is not an Ollama model folder (it has no manifests and blobs).`);
            else {
                const r = await useOllamaFolder(p);
                if (r.ok) ollamaMsg = r.message; else errors.push(r.error);
            }
        }
        if (added.length) refreshStorage(true);
        if (!added.length && !ollamaMsg) return { ok: false, error: errors.join(' ') || 'Nothing was picked.' };
        return { ok: true, message: `${added.length ? `Added: ${added.join(', ')}. Press Use this to serve one.` : ''}${ollamaMsg ? ` ${ollamaMsg}` : ''}${errors.length ? ` Not added: ${errors.join(' ')}` : ''}`.trim() };
    }
    // "Move into the farm's folder" (owner, 2026-10-12: the folder is the source of truth; a model found elsewhere is
    // offered to move in): .gguf files (every part, and the projector next to it) are copied into the folder's gguf/,
    // checked, the list's entry (if any) points at the copy, and only then are the originals deleted. In the download
    // slot, while the farm keeps serving; a model llama.cpp serves from there is moved after a switch, never under it.
    async function storageMoveIn(body = {}) {
        if (!config.storage.dir || storageMod.missingText()) return { ok: false, error: storageMod.missingText() || 'Choose the farm\'s folder first (Keep everything here, Move here).' };
        if (moving()) return { ok: false, error: 'The models are moving already: wait for the bar to finish.' };
        const picked = (Array.isArray(body.gguf) ? body.gguf : []).map((g) => String((g && g.path) || g || '')).filter(Boolean).slice(0, 20);
        if (!picked.length) return { ok: false, error: 'Nothing was picked.' };
        const gdir = storageMod.dirsFor(config.storage).gguf;
        const items = [];
        for (const p of picked) {
            if (!pathMod.isAbsolute(p) || ownGguf(p)) return { ok: false, error: `${p}: not a model to move in.` };
            const net = await storageMod.networkFolder(p);
            if (net) return { ok: false, error: `${p}: ${net}` };
            const first = llamacpp.normalizeModelUrl(p);
            if (!llamacpp.onDisk(first)) return { ok: false, error: `${first} is not on this computer (or a part of it is missing).` };
            if (sameDir(llamacpp.fileFor(config.llamacpp.model || ''), first) && ctx.llamacppChild()) return { ok: false, error: `${pathMod.basename(first)} is the model llama.cpp serves: switch to another one first, then move it in.` };
            const near = (await storageMod.scanFolder(pathMod.dirname(first), { maxDepth: 0 })).gguf.find((x) => sameDir(x.path, first));
            const names = [...(llamacpp.shardUrls(first) || [first]), ...(near && near.mmproj ? [near.mmproj] : [])].map((x) => pathMod.basename(x));
            items.push({ from: pathMod.dirname(first), first, names, mmproj: near ? near.mmproj : null });
        }
        return jobs.runDownload('move', `Moving ${items.length} model${items.length === 1 ? '' : 's'} into ${gdir}`, async (progress, ctl) => {
            const done = [];
            const kept = [];   // an original another program holds open: its copy serves, the original stays (said below)
            for (const it of items) {
                const files = (await storageMod.listFiles(it.from)).filter((f) => it.names.includes(f.rel));
                try {
                    await storageMod.copyStore(it.from, gdir, files, { isCancelled: ctl.cancelled, onBytes: () => progress(`copying ${pathMod.basename(it.first)}`, null) });
                } catch (e) { return { ok: false, error: `${e.code === 'STOPPED' ? 'Stopped.' : e.message} Nothing was deleted.` }; }
                const v = await storageMod.verifyStore(it.from, gdir, files);
                if (!v.ok) return { ok: false, error: `The copy is not all right, so nothing was deleted. ${v.problems.slice(0, 2).join(' ')}` };
                // The list follows: an entry by path to the original now points at the copy.
                const to = (p) => (p && sameDir(pathMod.dirname(llamacpp.normalizeModelUrl(p)), it.from) && it.names.includes(pathMod.basename(p)) ? pathMod.join(gdir, pathMod.basename(p)) : null);
                const lib = (config.llamacpp.library || []).map((e) => (to(e.path) || to(e.mmproj) ? { ...e, ...(to(e.path) ? { path: to(e.path) } : {}), ...(to(e.mmproj) ? { mmproj: to(e.mmproj) } : {}) } : e));
                config.llamacpp.library = lib;
                const patch = { library: lib };
                if (to(config.llamacpp.model)) { config.llamacpp.model = to(config.llamacpp.model); patch.model = config.llamacpp.model; }
                if (to(config.llamacpp.mmproj)) { config.llamacpp.mmproj = to(config.llamacpp.mmproj); patch.mmproj = config.llamacpp.mmproj; }
                const saved = patchSection(configPath, 'llamacpp', patch);
                if (!saved.ok) return { ok: false, error: `The farm could not save the list (${saved.error}), so the originals were not deleted.` };
                for (const f of files) {
                    try { await fsMod.promises.unlink(pathMod.join(it.from, f.rel)); } catch { kept.push(pathMod.join(it.from, f.rel)); }
                }
                done.push(pathMod.basename(it.first));
            }
            await syncFolderModels().catch(() => {});
            return { ok: true, message: `Moved into ${gdir}: ${done.join(', ')}. They are in the llama.cpp list.`
                + (kept.length ? ` Still in use, so not deleted (delete them once nothing uses them): ${kept.join(', ')}.` : '') };
        }, { cancel: () => {}, onSettled: () => refreshStorage(true) });
    }
    // An Ollama model folder used where it is: kept for an Ollama the farm starts (restarted with it now, and never
    // pruned there); for one another program runs, the person points it there (nothing is moved or deleted).
    async function useOllamaFolder(p) {
        const saved = patchSection(configPath, 'storage', { ollama: p });
        if (!saved.ok) return { ok: false, error: `The farm could not save it (${saved.error}).` };
        config.storage = { ...config.storage, ollama: p };
        storageMod.useStorage(config);
        const by = ollamaRunBy();
        if (by === 'farm') {
            if (busy()) return { ok: true, message: `Ollama reads ${p} from its next start.` };
            await serialize(async () => { await stopFarmOllama(); await startFarmOllama(); });
            writeRuntimeState();
            return { ok: true, message: `Ollama now reads its models from ${p}. The models of its old folder are not deleted.` };
        }
        if (by === 'other') return { ok: true, message: `Saved. Ollama is run by another program here: ${ollamaStepText({ to: p, from: 'its old folder' }).replace(/ Then press Finish.*$/, '')}` };
        return { ok: true, message: `Saved: an Ollama the farm starts reads ${p}.` };
    }

    return {
        storageAdminState, storageCheck, storageMove, storageFinish, storageForget, storageScan, storageUse, storageMoveIn,
        refreshStorage, planMove, moveRun, switchRun, finishStore, ollamaStoreNow, ollamaRunBy, syncFolderModels,
    };
}

// makeRateMeter/pullPhase/makePerfSampler/seatIdleChange/autoLlamacppContext are exported for
// the tests: each encodes judgements that are easy to break silently (a negative rate after a
// restart, a raw digest leaking into the UI, a non-vLLM read as one, a seat hold out
// of range, a "nothing fits" read as "unknown") and none is reachable through `run`.
module.exports = { run, resolveOcrModel, makeRateMeter, makeJobs, pluginToggle, startFailure, makeStorage, makePresets, pullPhase, makePerfSampler, seatIdleChange, autoLlamacppContext };
