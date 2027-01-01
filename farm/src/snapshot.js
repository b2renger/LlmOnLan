// The discovery snapshot — the small JSON the farm advertises.
//
// Carried two ways (built ONCE here so they can't drift, mirroring ComfyQ's
// buildSnapshot shared by its beacon + /federation/self):
//   • UDP beacon  (broadcast/multicast, M3)
//   • GET /lol/self  (unicast HTTP fallback for broadcast-blocked LANs, M3)
//
// Shape (v=1): contract/snapshot.schema.json. Its required fields are what a client
// cannot work without; a new field goes there, optional and with who reads it, or
// test/run.js fails (multi-user plan 4.4). Farms are updated by hand, so clients meet old ones.

const { lanAddresses, primaryAddress, serviceHosts } = require('./net');
const { servedEntries, engineOf } = require('./litellm');
const { vllmEntry, flagMap } = require('./vllm');
const { farmId } = require('./identity');
const { normIp } = require('./seats');
const { MODEL: EMBED_MODEL } = require('./embed');
const { identityOf } = require('./presets');

const PKG_VERSION = require('../package.json').version;

// The version this farm advertises (snapshot, `lol --version`, `lol fleet`).
// farm/package.json never moves (it has said 0.1.0 since the first commit), so
// every box looked identical — the gap behind "which build is AN-VR-01 running?".
// The Farm app passes its own release version in LOL_FARM_VERSION; a bare CLI
// checkout falls back to package.json. Read per call so the env is honored even
// when set after this module loads.
function farmVersion() {
    return (process.env.LOL_FARM_VERSION || '').trim() || PKG_VERSION;
}
const GGUF_EXT = new RegExp(String.raw`\.gguf$`, 'i');

// The GGUF's basename, so a client card can show the real weights even though
// every box shares an alias like "assistant". `model` is a link, or the path of a .gguf
// already on this computer (an entry by path); a generic label when unset.
function ggufName(url) {
    if (!url) return 'llama.cpp';
    let base = '';
    if (/^https?:\/\//i.test(String(url))) {
        try { base = decodeURIComponent(new URL(url).pathname.split('/').pop() || ''); } catch { /* the generic label */ }
    } else base = String(url).split(/[\\/]/).pop() || '';   // a path on this computer
    // A split model's basename carries its shard index — not part of the name.
    return base.replace(GGUF_EXT, '').replace(/-\d{5}-of-\d{5}$/, '') || 'llama.cpp';
}

// What the external engine's model is called: the operator's label, else Basalt's pack (BASALT_ENGINE_PLAN: "Qwen4-35B-A3B-MXFP8
// · Basalt", the part before " · " being what LOL Vibe's chip shows), else the backend's model id or the alias.
function externalLabel(ex) {
    if (ex.label) return ex.label;
    if (ex.strata) { const s = require('./strata'); return s.modelOf(ex.strata).label; }
    if (ex.basalt && ex.basalt.pack) return `${String(ex.basalt.pack).split(/[\\/]/).pop().replace(/\.basalt$/i, '')} · Basalt`;
    return ex.model || ex.alias;
}

// The single advertised model when a non-Ollama engine serves, or null on Ollama (same precedence as the
// routing in litellm.js and backendInfo below: engineOf).
function servedEngineModel(config) {
    const engine = engineOf(config);
    if (engine === 'external') { const ex = config.external; return { id: ex.alias, underlying: externalLabel(ex), default: true }; }
    if (engine === 'vllm') { const e = vllmEntry(config); return { id: config.vllm.alias, underlying: e ? e.label : config.vllm.model, default: true }; }
    if (engine === 'llamacpp') return { id: config.llamacpp.alias, underlying: ggufName(config.llamacpp.model), default: true };
    return null;
}

// What clients see on /v1/models, each with the model behind it: the snapshot's `models`, and the names the seat gate
// adds to that list (VIBE_REDESIGN_PLAN A2: Open WebUI's picker shows `name`).
function servedModels(config) {
    const lc = servedEngineModel(config);
    const list = lc ? [lc] : servedEntries(config).map((e) => ({ id: e.servedName, underlying: e.underlying, default: e.isDefault }));
    // Which model each name is (MODEL_LABELS_PLAN): the capacity catalog's id when the name holds one, and whether the
    // name is that model and nothing else (a fine-tune, another size or a name the catalog does not know: false).
    return list.map((m) => {
        const who = identityOf(m.underlying || m.id);
        return { ...m, ...(who.catalog ? { catalog: who.catalog } : {}), plain: who.plain };
    });
}

// PURE: the names the seat gate adds to the model list: every id gets the model behind it and its checkpoint (the owner,
// 2026-12-18: "for the names I just want the real names of the models and checkpoint versions", in place of
// MODEL_NAMES_PLAN's typed name shown as typed). The id stays what the operator set: chats are bound to it; Open WebUI's
// menu shows the name. An Ollama model served under its own id needs none (the id is its tag); an Ollama farm standing in
// for vLLM serves `assistant` (litellm.js engineFallback), named too.
function gateNames(config) {
    return Object.fromEntries(servedModels(config)
        .filter((m) => m.underlying && String(m.underlying) !== m.id)
        .map((m) => [m.id, String(m.underlying)]));
}

// Which engine actually answers the model clients auto-select, and how many people
// it can answer AT ONCE. Both were previously invisible: the snapshot carried a
// model id and nothing about what was behind it, so neither a client nor the admin
// panel could tell a llama.cpp farm from an Ollama one — or say "this box is full".
//
// Slots differ per engine, and the difference is not cosmetic:
//   • llama.cpp — `parallel` slots over one --ctx-size. With kvUnified (the default)
//     they share ONE pool: a person alone gets the whole window, and contextPerSlot
//     (ctx / slots) is the floor under full contention. kvUnified:false splits it
//     hard (verified: --ctx-size 16384 --parallel 2 -> n_ctx_slot 8192).
//   • Ollama — numParallel requests per host, so capacity scales with reachable
//     hosts and each request keeps the full num_ctx.
function backendInfo(config, health = {}) {
    // External engine outranks both built-ins (it is exclusive in the routing too).
    // Everything here is DECLARED by the operator, not measured: we did not start
    // the server and neither vLLM nor SGLang exposes its context/concurrency in a
    // portable way. So slotsVerified is false — same honesty rule as an Ollama
    // daemon we did not start. It stays false when the server is a vLLM whose
    // /metrics we read (2026-10-04): they give its KV pool, so they can show a
    // declaration does NOT fit (the panel warns), never that it does — neither
    // max_num_seqs nor max_model_len is in them, and on a hybrid model blocks x
    // block_size over-counts the pool.
    const engine = engineOf(config);
    const ex = config.external || {};
    // The most one reply may write on this farm, thinking included (proxy.maxReplyTokens: a default on Ollama and
    // llama.cpp, a ceiling on the vLLM the farm runs). LOL Vibe's coding agent asks for that much on a model it has no
    // profile of (owner, 2026-10-27: every model is called "assistant", so it cannot tell a heavy thinker).
    const replyTokens = (config.proxy && config.proxy.maxReplyTokens) ?? null;
    if (engine === 'external') {
        const slots = Math.max(1, ex.parallel || 1);
        return {
            engine: 'external',
            alias: ex.alias,
            model: externalLabel(ex),
            baseUrl: ex.baseUrl,
            contextLength: ex.contextLength ?? null,
            contextAuto: false,
            // These servers manage their own KV pool per request — a client gets the
            // declared window, it is not divided the way llama.cpp splits slots.
            contextPerSlot: ex.contextLength ?? null,
            slots,
            slotsVerified: false,
            mtp: false,
            kvCacheType: null,
        };
    }
    // The vLLM the farm runs: the farm launched it with this exact argv, so these are facts. Each person gets the
    // whole window (vLLM's pool is shared, not split); the seats are the resolved Automatic number once vLLM is
    // planned or adopted (parallelResolved), the operator's number otherwise.
    if (engine === 'vllm') {
        const v = config.vllm; const e = vllmEntry(config);
        return {
            engine: 'vllm',
            alias: v.alias,
            model: e ? e.label : v.model,
            contextLength: v.contextLength,
            contextAuto: false,
            contextPerSlot: v.contextLength,
            slots: Math.max(1, v.parallelResolved ?? (typeof v.parallel === 'number' ? v.parallel : 4)),
            slotsVerified: true,
            mtp: !!(e && /"method"\s*:\s*"mtp"/.test(String(flagMap(e.args || [])['--speculative-config'] || ''))),   // VLLM_DRAFT_PLAN
            kvCacheType: e && /^fp8/.test(String(flagMap(e.args || [])['--kv-cache-dtype'] || '')) ? 'fp8' : 'auto',
            // The model hears sound in a chat message (Gemma 4 12B, Qwen3-Omni): for a client that would send it.
            audio: !!(e && e.audio),
            replyTokens,
        };
    }
    const lc = config.llamacpp || {};
    if (engine === 'llamacpp') {
        const slots = Math.max(1, lc.parallel || 1);
        // 'auto' resolves at model load (lol up sets contextResolved); until then
        // report null rather than the string — arithmetic consumers must never
        // see 'auto'.
        const ctx = lc.contextResolved ?? (typeof lc.contextLength === 'number' ? lc.contextLength : null);
        return {
            engine: 'llama.cpp',
            alias: lc.alias,
            model: ggufName(lc.model),
            contextLength: ctx,
            contextAuto: lc.contextLength === 'auto',
            // With the unified KV pool this is the GUARANTEED floor under full
            // contention — a solo user can use the whole contextLength. Kept as
            // the floor deliberately: the client's RAG gate keys on it, and a
            // promise that evaporates when a second person arrives is not a
            // window a client should plan around.
            contextPerSlot: ctx != null ? Math.floor(ctx / slots) : null,
            kvUnified: lc.kvUnified !== false,
            slots,
            // We spawn llama-server ourselves with this exact argv, so unlike the
            // Ollama branch below these are facts, not hopes.
            slotsVerified: true,
            mtp: !!lc.mtp,
            kvCacheType: lc.kvCacheType || 'f16',
            replyTokens,
        };
    }
    const entries = servedEntries(config);
    const def = entries.find((e) => e.isDefault) || entries[0] || {};
    const hosts = health.hostsUp || config.ollama.hosts.length || 1;
    const slots = Math.max(1, (config.ollama.numParallel || 1) * hosts);
    // 'auto' resolves at engine start (up.js resolveOllamaContext probes the real
    // load); until then the numeric value is unknown — never leak the string.
    const octx = config.ollama.contextResolved
        ?? (typeof config.ollama.contextLength === 'number' ? config.ollama.contextLength : null);
    // Ollama's concurrency + KV env (OLLAMA_NUM_PARALLEL / _KV_CACHE_TYPE /
    // _FLASH_ATTENTION) only takes effect when the DAEMON STARTS. So the farm can
    // only assert these for a daemon it started itself: when Ollama was already
    // running as somebody's service, the config is aspirational and echoing it
    // back as fact is a lie the panel then repeats. Found live 2026-09-07 on the
    // dev box — the farm advertised q8_0 KV and 2 slots while the daemon actually
    // ran f16 with n_slots=1, and the seat gate was sizing itself on that 2.
    // `health.ollamaManaged` undefined (old callers, tests) = assume managed.
    const managed = health.ollamaManaged !== false;
    return {
        engine: 'ollama',
        alias: def.servedName || null,
        model: def.underlying || null,
        contextLength: octx,
        contextAuto: config.ollama.contextLength === 'auto',
        contextPerSlot: octx,   // Ollama does not split its context
        slots,
        // false = `slots` is what the config ASKED for, not what the daemon does.
        // Deliberately still reported (and still used for seats): refusing people
        // on a pessimistic guess is worse than the queueing it would prevent —
        // the panel shows the caveat and the exact env line to make it true.
        slotsVerified: managed,
        mtp: false,
        kvCacheType: managed ? (config.ollama.kvCacheType || 'f16') : null,
        replyTokens,
    };
}

// `health` is { proxyUp, hostsUp, hostsTotal, loaded } as gathered by status/up.
// `callerIp` is set only for a unicast GET /lol/self (it adds capacity.mine); the
// beacon broadcast leaves it out.
function buildSnapshot(config, health = {}, callerIp = null) {
    const ips = lanAddresses();
    const proxyPort = config.proxy.port;
    const primary = primaryAddress();
    const endpoint = `http://${primary}:${proxyPort}`;
    // The plugins bind where config.proxy.host says (net.serviceHosts): on a
    // private (loopback) farm their URLs must say 127.0.0.1, or the same-box
    // client is sent to a LAN address nothing listens on.
    const svcHost = serviceHosts(config.proxy && config.proxy.host).advertise || primary;
    // Plugin keys are tied to the farm password (owner, 2026-09-27): with one set, the keys leave the
    // beacon and a client that knows the password fetches them from /lol/plugin-keys.
    const keyed = !!(config.proxy && config.proxy.masterKey);
    // With the key hidden, a short non-secret id of it (the start of its sha256) tells a client when a
    // plugin restarted with a new key, so it fetches again (release critic R3).
    const plug = (url, key) => (keyed ? { url, key: null, keyId: require('crypto').createHash('sha256').update(String(key)).digest('hex').slice(0, 8) } : { url, key });
    // Advertise what clients actually SEE on /v1/models — the SERVED names (per-
    // model alias / global modelAlias / raw id), derived from the same
    // servedEntries() that generates the LiteLLM routing, so advertising and
    // routing can't drift. Stable alias ids are what let OWUI chats survive
    // underlying-model swaps.
    // `id` is the SERVED name (alias in alias mode); `underlying` is the real Ollama
    // model behind it, so the client can show "what model actually runs on this box"
    // even when every box shares one alias like "assistant".
    //
    // When the llama.cpp backend is enabled it OWNS its alias in the generated
    // LiteLLM routing (buildLitellmConfig), so it must own it here too — above all
    // `default`, which is what OWUI's DEFAULT_MODELS and LOL Chat's picker
    // auto-select. Advertising an Ollama model as default while llama-server holds
    // ~10.6 GB of a 12 GB card sends every client to a second model that cannot fit
    // — VRAM overcommit, WDDM paging, tokens crawl. Ollama models stay selectable,
    // but never default while llamacpp is on.
    // One computation, two readers (`backend` + `capacity`) — backendInfo walks
    // servedEntries() in Ollama mode, which is not free to do twice per beacon tick.
    let _backend = null;
    const backend = () => (_backend || (_backend = backendInfo(config, health)));
    // ONE engine at a time (owner decision, 2026-08-26): while llama.cpp serves,
    // its alias is the ONLY advertised model — the Ollama catalog is standby
    // inventory, not routed and not shown to clients (it used to stay selectable,
    // which read as "both engines are running" and let a picked Ollama model
    // overcommit a 12 GB card already holding llama-server).
    const seatList = typeof health.getSeats === 'function' ? (health.getSeats() || []) : null;
    const job = typeof health.getJob === 'function' ? health.getJob() : null;
    const models = servedModels(config);
    return {
        v: 1,
        id: farmId(),
        name: config.name,
        proxyPort,
        // The admin/control HTTP port (GET /lol/self + the /lol/admin page live here), so a
        // client can open the panel at http://<host>:<httpPort>/lol/admin.
        httpPort: config.beacon.httpPort,
        ips,
        endpoint,                                  // OpenAI root (LiteLLM serves /v1 + bare)
        openaiBaseUrl: `${endpoint}/v1`,           // exactly what OWUI's OPENAI_API_BASE_URL wants
        requiresKey: !!config.proxy.masterKey,
        models,
        // A dead ENGINE is an unhealthy farm: with llama.cpp serving, Ollama hosts
        // being up is irrelevant — clients must fail over when llama-server dies,
        // not keep sending chats into a proxy that routes to a corpse. engineUp is
        // null/absent on Ollama-engine farms and old callers (treated as fine).
        healthy: health.proxyUp !== false
            && (health.hostsUp == null || health.hostsUp > 0)
            && health.engineUp !== false,
        version: farmVersion(),
        // Coordinator mode: this farm aggregates peers into one balanced proxy, so
        // clients should prefer it over the individual box-farms (see the shell's
        // pickLeastLoaded). Absent/false on a normal single-box farm.
        coordinator: !!health.coordinator,
        // Shared SearXNG metasearch on this box (null when off/down). Clients set
        // OWUI's SEARXNG_QUERY_URL from this — web search with zero client setup.
        searxngUrl: (config.websearch?.enabled && health.searxngUp)
            ? `http://${svcHost}:${config.websearch.port}`
            : null,
        // Shared Kokoro TTS on this box (null when off/down). Clients set OWUI's
        // AUDIO_TTS_* from these — neural read-aloud/voice with zero client setup.
        // ttsUrl already includes /v1 (what AUDIO_TTS_OPENAI_API_BASE_URL wants).
        ttsUrl: (config.tts?.enabled && health.ttsUp)
            ? `http://${svcHost}:${config.tts.port}/v1`
            : null,
        ttsVoice: (config.tts?.enabled && health.ttsUp) ? config.tts.voice : null,
        ttsModel: (config.tts?.enabled && health.ttsUp) ? config.tts.model : null,
        // Shared OCR / document-extraction on this box (null when off/down). Clients
        // set OWUI's CONTENT_EXTRACTION_ENGINE=external + EXTERNAL_DOCUMENT_LOADER_URL
        // from `url` and the required key from `key` — scanned-doc + image OCR with
        // zero client setup. `url` is the loader BASE (OWUI appends /process itself).
        extract: (config.ocr?.enabled && health.extractUp && health.extractKey)
            ? plug(`http://${svcHost}:${config.ocr.port}`, health.extractKey)
            : null,
        // The Laya decision service for the Computer's Classify box (null when off/down). `maxItems`: what one call
        // takes (the service refuses more with 413), so a box refuses the same number before sending (review
        // 2026-11-29 L14; a client of farm-v0.0.56 or older assumes 200).
        classify: (config.classify?.enabled && health.classifyUp && health.classifyKey)
            ? { ...plug(`http://${svcHost}:${config.classify.port}`, health.classifyKey), maxItems: config.classify.maxItems }
            : null,
        // Speech to text (null when off/down): POST {url}/v1/audio/transcriptions, the OpenAI contract. The Computer's
        // Sound box, and Open WebUI's microphone and Call mode on the laptops (their AUDIO_STT_* follow these fields, so
        // which server transcribes is the farm's choice). `model` = what it loaded (the CPU one after a GPU fallback).
        stt: (config.stt?.enabled && health.sttUp && health.sttKey)
            ? { ...plug(`http://${svcHost}:${config.stt.port}`, health.sttKey), model: health.sttModel || config.stt.model }
            : null,
        // The SVG tracer (null when off/down): POST {url}/trace?kind=drawing|photo with a picture's bytes → NDJSON
        // (src/svg.js). The Computer's Trace box.
        svg: (config.svg?.enabled && health.svgUp && health.svgKey)
            ? plug(`http://${svcHost}:${config.svg.port}`, health.svgKey)
            : null,
        // Document search (null when off/down): Open WebUI's embedding engine, POST {url}/v1/embeddings. `contract`
        // names the vectors (model, 768 numbers, the prefixes): a laptop uses it only when it knows that contract, and
        // never mixes it with another model's vectors in one data folder (shell configBridge.ts).
        embed: (config.embed?.enabled === true && health.embedUp && health.embedKey)
            ? { ...plug(`http://${svcHost}:${config.embed.port}`, health.embedKey), model: EMBED_MODEL.id, dims: EMBED_MODEL.dims, contract: EMBED_MODEL.contract }
            : null,
        // The message bus (null when off/down): where boards and Computers meet. `auth` = the farm password
        // is required (MQTT user "lol" + the password, WebSocket ?key=<password>, OSC /lol/listen's second
        // argument). The password itself is never here.
        bus: (config.bus?.enabled && health.busUp)
            ? {
                mqtt: `mqtt://${svcHost}:${config.bus.mqttPort}`,
                ws: `ws://${svcHost}:${config.bus.wsPort}`,
                osc: `udp://${svcHost}:${config.bus.oscPort}`,
                auth: keyed,
            }
            : null,
        // ComfyQ (null when off/down; COMFYQ_PLAN step 1): how many of its machines take bookings now and how many
        // models they serve. The machines themselves are not here.
        comfyq: (config.comfyq?.enabled && health.comfyqUp)
            ? { machines: (health.comfyq && health.comfyq.machines) || 0, models: (health.comfyq && health.comfyq.models) || 0 }
            : null,
        // Farm-side plugin state (web search, voice, OCR, the bus, document search, Classify, speech to text): { id: {label, runsOn, enabled,
        // healthy} }. Bespoke fields above (searxngUrl/ttsUrl/extract) stay for back-compat;
        // this is the generic map the admin page + clients read.
        plugins: health.plugins || {},
        // Client-side plugins (e.g. "blender") the farm RECOMMENDS — clients auto-apply what
        // they can run. The farm can't toggle a per-client plugin, only advertise the intent.
        recommendedClientPlugins: Array.isArray(config.recommendedClientPlugins) ? config.recommendedClientPlugins : [],
        // How many balanced deployments back this endpoint (local Ollama hosts +
        // aggregated peers). Informational, for `lol fleet` / client cards.
        deployments: health.deployments ?? null,
        // Per-host / proxy detail, useful for `lol status` and the client cards.
        health: {
            proxyUp: health.proxyUp ?? null,
            hostsUp: health.hostsUp ?? null,
            hostsTotal: health.hostsTotal ?? config.ollama.hosts.length,
            loaded: health.loaded ?? [],
        },
        // Static hardware (detected once at boot): { gpu, vramGb, ramGb, cpuCores }.
        host: health.host || null,
        // Live-ish usage (refreshed by the farm's health timer): GPU + loaded models.
        usage: {
            gpuUtil: health.gpu?.gpuUtil ?? null,
            vramUsedGb: health.gpu?.vramUsedGb ?? null,
            vramTotalGb: health.gpu?.vramTotalGb ?? null,
            loaded: health.loaded ?? [],
            // Desktop clients currently heartbeating this farm (POST /lol/client-ping).
            clients: health.clientsConnected ?? null,
        },
        // Which engine answers, on what weights — so a client card can say
        // "llama.cpp · Qwen3.8-27B-UD-IQ2_S" instead of repeating the alias back at
        // the user, and so the admin panel can show which backend is live.
        backend: backend(),
        // How many people this box serves at once, vs how many are on it right now.
        // `slots` stays advisory for CONNECTED clients — but since the seat gate
        // (2026-09-04) generation itself is enforced: an IP idle past the gate's
        // timeout frees its seat, and a new generation on a full farm gets a clear
        // 429 instead of silently queueing behind idlers. `seatsUsed` is the live
        // enforced count (null = gate off / old farm).
        capacity: {
            slots: backend().slots,
            clients: health.clientsConnected ?? 0,
            seatsUsed: seatList ? seatList.length : null,
            // How long a seat survives without a generation. A client showing
            // "all seats in use" is only useful if it can also say when one frees
            // — otherwise a full farm looks permanently shut.
            seatIdleSec: seatList ? (config.proxy.seatIdleSec || 900) : null,
            // Live load when the engine reports it (llama.cpp's /metrics, or a
            // vLLM's, the farm's own or an external one): requests generating right
            // now, and requests waiting.
            busy: health.perf?.busySlots ?? null,
            queued: health.perf?.queued ?? null,
            // Unicast /lol/self only: does the CALLER's IP hold a seat right now? A
            // client counts its own seat as taken by itself, not by someone else.
            // Per caller, so never in the beacon broadcast.
            ...(callerIp != null ? { mine: !!seatList && seatList.some((s) => s.ip === normIp(callerIp)) } : {}),
        },
        // The one long admin operation in flight (model download / backend switch /
        // reload), or null. Clients read it to say "the server is switching models —
        // a moment" instead of surfacing a raw connection error while the proxy
        // bounces. health.getJob is a thunk so every beacon tick sees live progress.
        // Only the ACTIVE job is busy: a finished one lingers for the panel, but
        // clients must not keep saying "switching" after it is done.
        busy: job && !job.done ? { kind: job.kind, label: job.label, message: job.message, percent: job.percent } : null,
        // Measured performance (llama.cpp, or a vLLM: the farm's own or an external
        // server that is one): true tok/s while generating, sticky last-active rate,
        // prompt speed, KV usage. null on Ollama, on a non-vLLM external server, or
        // before the first sample. The
        // panel renders it; `lol status` and clients may too.
        perf: health.perf || null,
        ts: Date.now(),
    };
}

module.exports = { buildSnapshot, backendInfo, ggufName, externalLabel, servedModels, gateNames, PKG_VERSION, farmVersion };
