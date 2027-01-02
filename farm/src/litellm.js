// Generate the LiteLLM proxy config.yaml from lol.config.json.
//
// The whole point: each Ollama host becomes a *deployment* of the same
// `model_name`. LiteLLM's router then load-balances across deployments that
// share a model_name and fails over when one is down — so a client asking for
// `gemma4:12b` is transparently spread across every box, and a dead box drops
// out via the cooldown. LOL never hand-edits routing; it's derived here.
//
// Refs: docs.litellm.ai (Ollama provider, routing/load-balancing, proxy config).

const fs = require('fs');
const path = require('path');
const yaml = require('js-yaml');
const { vllmEntry, baseUrl: vllmBaseUrl } = require('./vllm');
const basalt = require('./basaltSetup');

// Model families that accept IMAGE input (Ollama multimodal). We flag these with
// `model_info.supports_vision` below. Why it matters: LOL Vibe and the Computer read it from `/model_group/info` and
// REFUSE to send a picture to a model the farm says is blind (shell `app/ask.mjs` *ask.noVision*,
// `graph/parts/instruction.mjs` *errNoVision*). It was written for LiteLLM stripping the image_url of such a request
// under `drop_params`; LiteLLM 1.106.9 on `ollama_chat/` passes the picture either way (measured 2026-11-26: gemma3:4b
// flagged false still named a scene's objects through the gate).
// Note gemma4 (all sizes) is natively multimodal, as are llava/*-vl/*-vision/etc.
// Note qwen3.8 (all sizes) is natively multimodal — text/image/video — but its tag
// contains no "vl"/"vision" marker, so it needs an explicit pattern here or images
// get silently stripped. That also covers derived local names like
// "qwen3.8-27b-iq2xxs" and HF tags like "hf.co/unsloth/Qwen3.8-27B-GGUF:UD-IQ2_XXS".
const VISION_MODEL_RX = /(gemma-?4|llava|bakllava|vision|qwen[\w.]*-?vl|qwen-?3\.?8|[-_]vl(?:[:@\-]|$)|minicpm-?v|moondream|pixtral|internvl|cogvlm|smolvlm)/i;

// What Ollama says each model takes (its /api/show `capabilities`), learned by `lol up` before it writes the routing
// (plans ▸ Later, D-F4): the name pattern above misses families (gemma3, Mistral Small 3.x …) and is wrong for a GGUF
// imported without its vision projector. Kept here, never in the config, so a save never turns it into a setting.
const visionFromOllama = new Map();
function noteCapabilities(id, capabilities) {
    if (Array.isArray(capabilities)) visionFromOllama.set(id, capabilities.includes('vision'));
}

// Does this model take images? An explicit `vision: true|false` in the config wins; then what Ollama says; otherwise
// infer from the tag, so a model Ollama does not know yet (not pulled) still gets the old answer.
function modelSupportsVision(model) {
    if (typeof model.vision === 'boolean') return model.vision;
    if (visionFromOllama.has(model.id)) return visionFromOllama.get(model.id);
    return VISION_MODEL_RX.test(model.id);
}

// The client-facing served model(s): each is { servedName, underlying, vision,
// isDefault }. EVERY model in the run's catalog is served; the name clients see:
//   • the model's own `alias` when set (multi-role: assistant / coder / …),
//   • else, for the DEFAULT model, the global `modelAlias` when set,
//   • else the raw Ollama id.
// Aliases decouple the id an OWUI chat binds to from the Ollama tag behind it, so
// swapping the underlying model (via the picker) never breaks a chat. Shared by
// the LiteLLM generator AND the snapshot so routing and advertising can't drift.
// Ollama's per-request keep_alive is Go's api.Duration: a JSON NUMBER is seconds
// (negative = keep forever), a JSON STRING must carry a unit ("5m"). The config
// keeps it a string because OLLAMA_KEEP_ALIVE (env) takes the same spelling — but
// emitting a bare numeric string ("-1") into the routing made Ollama reject EVERY
// completion with `time: missing unit in duration "-1"`. Coerce numeric spellings
// to numbers; pass real durations ("5m", "2h") through.
function keepAliveValue(v) {
    return /^-?\d+(\.\d+)?$/.test(String(v).trim()) ? Number(v) : v;
}

function servedEntries(config) {
    const globalAlias = (config.modelAlias || '').trim();
    const hasDefault = config.models.some((m) => m.default);
    return config.models.map((m, i) => {
        const isDefault = !!m.default || (!hasDefault && i === 0);
        const ownAlias = (m.alias || '').trim();
        const servedName = ownAlias || (isDefault && globalAlias ? globalAlias : m.id);
        return { servedName, underlying: m.id, vision: modelSupportsVision(m), isDefault };
    });
}

// Which engine answers chat. One engine at a time (owner decision 2026-08-26), chosen by the engines' own
// `enabled` flags with this precedence: an external server (one the farm does not run) > vLLM (run by the farm)
// > llama.cpp > Ollama. The panel's switch writes exactly one of them true; the precedence only settles a file
// written by hand. Every "which engine serves" check goes through here (ponytail: no top-level `engine` key —
// the upgrade path is one key with a one-time migration).
function engineOf(config) {
    if (config.external && config.external.enabled) return 'external';
    if (config.vllm && config.vllm.enabled) return 'vllm';
    if (config.llamacpp && config.llamacpp.enabled) return 'llamacpp';
    return 'ollama';
}

// Is the OLLAMA engine the one answering chat? While another engine serves, the Ollama catalog is STANDBY
// inventory — not routed, not advertised — and nothing may warm, probe or re-route it as if it were serving.
// Testing only `llamacpp.enabled` (as the code once did) treated an external engine as "Ollama serves" and let
// the panel load models next to vLLM.
function ollamaServes(config) {
    return engineOf(config) === 'ollama';
}

// What the seat gate adds to a chat that asks for no thinking and names no sampling (seats.js `withSampling`), by the
// name clients ask for: { assistant: { temperature, … } }, or null. Only where it was measured, 108 French texts a side
// (RESULTS 2026-12-30 and 31): Qwen4 on Basalt, and Ollama's own Qwen4, with the same values. Gemma 4 has few slips
// either way, and Strata's Qwen4 had the fewest as served.
const CALM_ON_OLLAMA = /^qwen4:35b-a3b(-|$)/i;
function noThinkSampling(config) {
    const engine = engineOf(config);
    if (engine === 'external') {
        const s = basalt.noThinkSampling(config.external);
        return s ? { [config.external.alias]: s } : null;
    }
    if (engine !== 'ollama') return null;
    const calm = basalt.LIBRARY.find((m) => m.id === 'qwen4-35b-a3b').engine.noThink;
    const names = servedEntries(config).filter((e) => CALM_ON_OLLAMA.test(e.underlying)).map((e) => [e.servedName, calm]);
    return names.length ? Object.fromEntries(names) : null;
}

// The served name whose forced JSON forms the seat gate says in words (seats.js `formToWords`), or null.
const formsInWords = (config) => (engineOf(config) === 'external' && basalt.formsInWords(config.external) ? config.external.alias : null);

// The catalog entry clients auto-select on the Ollama engine (same rule as
// servedEntries: the flagged default, else the first).
function defaultModelEntry(config) {
    const models = config.models || [];
    return models.find((m) => m.default) || models[0] || null;
}

// Would giving the default model `name` collide with ANOTHER served model's name?
// A duplicate model_name silently merges two models into one route.
function nameTakenByOther(config, name) {
    const def = defaultModelEntry(config);
    return (config.models || []).some((m) => m !== def && ((m.alias || '').trim() || m.id) === name);
}

// A NAME PLAN is how the advertised name moves between engines, as data: keys present
// are set, absent keys are left alone.
//   { llamacppAlias } / { vllmAlias } / { externalAlias } → that engine's `alias`
//   { modelAlias }     → config.modelAlias (null clears it)
//   { defaultAlias }   → the default catalog entry's own `alias` (null removes it)
// Plans are computed by the pure functions below and applied by applyNamePlan (memory)
// and, for a real engine switch only, persisted by the caller (up.js).

// The name an engine serves the model clients auto-select under; on Ollama it is "raw" when it is the
// checkpoint id itself (nobody named it).
function servedNameOf(config, engine) {
    if (engine === 'ollama') {
        const def = servedEntries(config).find((e) => e.isDefault);
        return def ? { name: def.servedName, raw: def.servedName === def.underlying } : { name: '', raw: true };
    }
    return { name: ((config[engine] || {}).alias || '').trim(), raw: false };
}

// Carry the advertised name across an engine SWITCH from `from` to `to` ('ollama', 'llamacpp', 'vllm',
// 'external'). The name IS the model id clients bind to, so a switch that renames the model makes every open
// chat ask to re-pick.
//   → a named engine (llama.cpp, vLLM, external): the current name becomes its alias. A raw Ollama checkpoint id
//     is not carried — another model served under "gemma4:12b" would be a lie. Leaving Ollama clears modelAlias,
//     so the serving engine's alias is the ONE source of truth (a stale copy would win a later fallback).
//   → Ollama: the name goes onto the default entry's own alias when it has one (per-model naming is how the
//     panel names Ollama models), else into modelAlias; skipped when another catalog model already has it.
function carryNameAcross(config, from, to) {
    const plan = {};
    if (from === to) return plan;
    const { name, raw } = servedNameOf(config, from);
    if (to !== 'ollama') {
        if (name && !raw && name !== servedNameOf(config, to).name) plan[`${to}Alias`] = name;
        if (from === 'ollama' && (config.modelAlias || '').trim()) plan.modelAlias = null;
        return plan;
    }
    const def = defaultModelEntry(config);
    if (!name || !def || nameTakenByOther(config, name)) return plan;
    const own = (def.alias || '').trim();
    if (own) { if (own !== name) plan.defaultAlias = name; }
    else if ((config.modelAlias || '').trim() !== name) plan.modelAlias = name;
    return plan;
}

// The name the Ollama engine serves when it takes over by FALLBACK (the configured
// engine could not start, or died). Chats are bound to the failed engine's alias, and
// a fallback that serves raw checkpoint ids breaks every one of them for the whole
// run. Unlike a switch, the operator's own Ollama naming wins: only a default nobody
// named gets the engine's alias.
function fallbackNamePlan(config, engineAlias) {
    const name = (engineAlias || '').trim();
    const def = defaultModelEntry(config);
    if (!name || !def) return {};
    if ((def.alias || '').trim() || (config.modelAlias || '').trim()) return {};
    if (nameTakenByOther(config, name)) return {};
    return { modelAlias: name };
}

// Apply a name plan to the in-memory config. Returns the config.
function applyNamePlan(config, plan) {
    if (!plan) return config;
    for (const e of ['llamacpp', 'vllm', 'external']) if (`${e}Alias` in plan) config[e].alias = plan[`${e}Alias`];
    if ('modelAlias' in plan) config.modelAlias = plan.modelAlias;
    if ('defaultAlias' in plan) {
        const def = defaultModelEntry(config);
        if (def) { if (plan.defaultAlias) def.alias = plan.defaultAlias; else delete def.alias; }
    }
    return config;
}

// A configured engine is off for THIS RUN (boot probe failed, no prebuilt, start
// failure, crashed twice). IN MEMORY ONLY: the operator's file keeps the engine
// enabled so the next boot retries, and the fallback's names are never written.
//   'external' → the engine that stands in (vLLM when enabled, else llama.cpp when
//                enabled, else Ollama) serves under the external alias.
//   'vllm'     → Ollama serves (never llama.cpp), under vllm.alias unless the default is named.
//   'llamacpp' → Ollama serves, under llamacpp.alias unless the default is named.
// Returns the plan it applied (for the log line).
function engineFallback(config, engine) {
    let plan;
    if (engine === 'external') {
        const alias = (config.external.alias || '').trim();
        config.external.enabled = false;
        const next = engineOf(config);
        plan = next === 'ollama'
            ? fallbackNamePlan(config, alias)
            : (alias && alias !== config[next].alias ? { [`${next}Alias`]: alias } : {});
    } else if (engine === 'vllm') {
        config.vllm.enabled = false;
        config.llamacpp.enabled = false;
        plan = fallbackNamePlan(config, config.vllm.alias);
    } else {
        config.llamacpp.enabled = false;
        plan = fallbackNamePlan(config, config.llamacpp.alias);
    }
    applyNamePlan(config, plan);
    return plan;
}

// The route to an OpenAI-compatible server (an external one, or the vLLM the farm runs): one `hosted_vllm/`
// deployment, plus the coordinator peers that serve the same name. No reply cap here: such a server enforces
// its own (see buildLitellmConfig).
function serverRoute(name, servedModel, apiBase, apiKey, { presencePenalty = null, vision = false, dropTemplateKwargs = false, drops = [] } = {}, peers = []) {
    const out = [{
        model_name: name,
        litellm_params: {
            // `model` is what the SERVER is asked for; model_name is what clients request.
            model: `hosted_vllm/${servedModel}`,
            api_base: apiBase,
            api_key: apiKey,   // keyless servers ignore it
            // A default like replyCap: the request's own presence_penalty wins (config.js says why).
            ...(presencePenalty != null ? { presence_penalty: presencePenalty } : {}),
            // A model that does not think gets no thinking switch: the client's enable_thinking false made Qwen3-Omni's
            // template append an empty think block its Instruct model never saw, and it answered "<|im_start|>user"
            // (measured 2026-10-09: 4 of 11 tool items, and every Computer list or title). A model whose template has no
            // thinking switch (Flint) loses it too: vLLM's glm47 parser takes enable_thinking false as "do not read its
            // thinking apart", and Flint thinks anyway, so its <think> block landed in the answer (6 titles of 6,
            // 2026-11-02).
            // `drops`: what this server refuses a question for (Strata's Nano: a penalty a person set in Open WebUI would be a 400).
            ...(dropTemplateKwargs || drops.length ? { additional_drop_params: [...(dropTemplateKwargs ? ['chat_template_kwargs'] : []), ...drops] } : {}),
        },
        // Flagging a text-only model as vision makes OWUI offer an image upload that then fails.
        ...(vision ? { model_info: { supports_vision: true } } : {}),
    }];
    // Peers still aggregate: exclusivity is about this box's engines, not the fleet (same rule as the
    // llama.cpp branch — see the note there).
    for (const peer of peers) {
        if (!peer || !peer.openaiBaseUrl) continue;
        const peerModels = new Set((peer.models || []).map((m) => (typeof m === 'string' ? m : m.id)));
        if (peerModels.size && !peerModels.has(name)) continue;
        out.push({
            model_name: name,
            litellm_params: { model: `openai/${name}`, api_base: peer.openaiBaseUrl, api_key: peer.key || 'sk-lol-coordinator' },
            ...(vision ? { model_info: { supports_vision: true } } : {}),
        });
    }
    return out;
}

// Build the config.yaml object (model_list × hosts + router/proxy settings).
//
// `peers` (coordinator mode) is a list of OTHER farms discovered on the LAN:
// { openaiBaseUrl, models:[ids], key? }. Each becomes an `openai/<model>`
// deployment of the same model_name, so the router shuffle-balances across peer
// proxies (each of which balances across its own Ollama) — one endpoint, whole
// fleet, same failover. Empty in the normal single-box case.
function buildLitellmConfig(config, peers = []) {
    // True when some served name has 2+ deployments (several Ollama hosts, coordinator peers):
    // only then can LiteLLM route around a failing one, so only then is a cooldown useful.
    const hasFailover = (list) => {
        const n = new Map();
        for (const m of list) n.set(m.model_name, (n.get(m.model_name) || 0) + 1);
        return [...n.values()].some((c) => c > 1);
    };
    const provider = config.litellm.provider; // 'ollama_chat' | 'ollama'
    const model_list = [];
    // A request that names no max_tokens gets proxy.maxReplyTokens (config.js says why and how it was measured).
    // LiteLLM's router builds each call as { ...the deployment's litellm_params, ...the request } (router.py
    // _acompletion, 1.97.0), so a request's own max_tokens wins, above the cap too: on these routes a default,
    // never a ceiling (test/litellm-cancel.js checks it on every routing shape, with 77 and with 40000). Local
    // engines only:
    //   • Ollama does not end a reply at its window: its runner shifts the window and goes on (0.34 runs it with
    //     --context-shift; 2026-10-05: 1,000 tokens on a 512 window, still going 150 s later with no limit) until
    //     10 times the window (0.33/0.34 llm/llama_server.go, openEndedGenerationContextMultiplier): over a
    //     million tokens on a 128k window. ollama_chat/ sends it as num_predict.
    //   • llama-server ends it at the slot's window (b10670), and "auto" makes that window large. A request's
    //     max_completion_tokens rides beside the route's max_tokens, and llama-server obeys it either way
    //     (b10670, 2026-10-06: max_tokens 12 + max_completion_tokens 40 wrote 40, 40 + 12 wrote 12).
    //   • NOT an external server, nor the vLLM the farm runs: vLLM refuses a request whose prompt plus max_tokens
    //     passes its window (a 33k-token document on a 64k window would get a 400), so vLLM gets max_new_tokens
    //     in its launch (vllm.js planFor; farm/vllm/serve.sh's 32768 when an operator runs it), a CEILING, not a
    //     default. vLLM 0.30.0 still refused a request whose prompt plus its own max_tokens passed the window (a 400,
    //     the live farm 2026-11-14 night); from 0.32 max_tokens is an upper bound, not reserved from the window
    //     (vLLM #57035), and 0.33.0 answered 60,024 prompt tokens + max_tokens 8192 on a 65,536 window (2026-11-14
    //     by day). The client clamps its own requests either way (bind.mjs clampMaxTokens). Nor coordinator
    //     peers: each farm sets its own.
    const replyCap = config.proxy.maxReplyTokens ? { max_tokens: config.proxy.maxReplyTokens } : {};

    // llama.cpp backend: one OpenAI-compatible deployment, exactly the shape already
    // used for peer farms. The engines are EXCLUSIVE: while llama.cpp serves, NO
    // local Ollama deployment is emitted at all (owner decision, 2026-08-26 — one
    // engine at a time). It is also what a small GPU needs: a client picking an
    // Ollama model while llama-server holds ~9 GB of a 12 GB card overcommits VRAM
    // and everything crawls. The catalog stays in the config as STANDBY inventory —
    // served the moment the engine is switched — and the OCR plugin still drives its
    // vision model over raw Ollama (that path never went through this routing).
    // External engine (vLLM/SGLang/… — a server the operator runs, not us). Same
    // deployment shape as llama.cpp below; it just points off-box-or-off-port
    // instead of at a child we spawned. Exclusive for the same reason: two engines
    // sharing one GPU overcommit VRAM and everything crawls.
    //
    // `hosted_vllm/`, not `openai/`: the provider sets LiteLLM's cost per streamed token, and
    // an external engine is the one that streams to 50-140 people at once through ONE LiteLLM
    // process (--num_workers loses connections on Windows: 12-21 of 100 streams never got an
    // answer; Granian refuses workers there). `openai/` rebuilds every chunk as OpenAI SDK
    // objects and makes and drops an async generator per chunk; `hosted_vllm/` is LiteLLM's
    // own HTTP client and SSE parser. Not quite the same request: it strips `strict` and
    // `additionalProperties: false` from tool schemas (a tool parameter literally named `strict`
    // disappears), and forwards `reasoning_effort` and `stream_options`, which `openai/` dropped
    // (vLLM refuses `stream_options` on a non-streaming call). No first-party client sends any
    // of those. Measured 2026-10-05 on the
    // PRO 6000 (vLLM 0.30, Qwen3.6, 200-token replies, through the seat gate): 100 people at
    // once got their reply in 4.1-4.2 s instead of 4.6-5.3 s (vLLM alone 3.4-3.5 s), 140 in
    // 4.9 s instead of 5.2-6.6 s (alone 4.0-4.2 s). Clients get the same reasoning, images,
    // tool calls, usage and thinking-off results, and Stop still stops vLLM. llama.cpp keeps
    // `openai/` (it serves a handful at once). Coordinator peers keep it too, unmeasured: once a
    // coordinator fronts a second big box (plan Phase 3.0), its external branch's peers should
    // move to `hosted_vllm/` as well. ponytail: one LiteLLM process
    // still caps the farm at ~5,000 streamed tokens/s on that CPU (a second one on its own port
    // bought 0.2 s more at 140); upgrade path (not built): the seat gate streams a lone vLLM deployment
    // straight to vLLM (farm/README.md, "LiteLLM's cost per streamed token").
    const engine = engineOf(config);
    const ex = config.external || {};
    if (engine === 'external') {
        // A null model passes the alias through (a server started with --served-model-name <alias> answers to
        // it). No projector to inspect and no portable capability endpoint: the operator declares vision.
        model_list.push(...serverRoute(ex.alias, ex.model || ex.alias, ex.baseUrl, ex.apiKey || 'sk-lol-external',
            { presencePenalty: ex.presencePenalty, vision: ex.vision, drops: ex.strata ? require('./strata').modelOf(ex.strata).drops : undefined }, peers));
    }
    // The vLLM the farm runs: the same route, to serve.sh's relay. vLLM serves the model under its library id
    // (--served-model-name), which never changes, so a rename only changes model_name: one proxy bounce, and vLLM
    // keeps running. Its reply limit is part of its own launch (vllm.js planFor).
    if (engine === 'vllm') {
        const v = config.vllm; const e = vllmEntry(config) || {};
        model_list.push(...serverRoute(v.alias, v.model, vllmBaseUrl(config), 'sk-lol-vllm',
            { presencePenalty: e.presencePenalty, vision: e.vision ?? !!v.visionResolved, dropTemplateKwargs: !(e.args || []).includes('--reasoning-parser') || !!e.alwaysThinks }, peers));
    }

    const lc = config.llamacpp || {};
    if (engine === 'llamacpp') {
        const host = lc.host === '0.0.0.0' ? '127.0.0.1' : lc.host;
        const entry = {
            model_name: lc.alias,
            litellm_params: {
                model: `openai/${lc.alias}`,
                api_base: `http://${host}:${lc.port}/v1`,
                api_key: 'sk-lol-llamacpp',   // llama-server is keyless; LiteLLM wants a value
                ...replyCap,
            },
        };
        // Vision only when the model actually HAS a projector — a text-only .gguf
        // flagged as vision makes OWUI offer image upload that then fails.
        if (lc.mmproj) entry.model_info = { supports_vision: true };
        model_list.push(entry);
        // Coordinator peers STILL aggregate in llama.cpp mode — exclusivity is about
        // this box's two local engines, not the fleet. The fleet shares one alias, so
        // peers serving it become extra deployments of the same model_name and the
        // router balances across boxes. (Without this, a llama.cpp coordinator
        // aggregated nobody: the peer loop below lives inside the Ollama loop that
        // exclusivity skips — found by the exclusivity test, fixed here.)
        for (const peer of peers) {
            if (!peer || !peer.openaiBaseUrl) continue;
            const peerModels = new Set((peer.models || []).map((m) => (typeof m === 'string' ? m : m.id)));
            if (peerModels.size && !peerModels.has(lc.alias)) continue;
            model_list.push({
                model_name: lc.alias,
                litellm_params: {
                    model: `openai/${lc.alias}`,
                    api_base: peer.openaiBaseUrl,
                    api_key: peer.key || 'sk-lol-coordinator',
                },
                model_info: { supports_vision: true },
            });
        }
    }

    for (const { servedName, underlying, vision } of servedEntries(config)) {
        // One engine at a time — see the note above. Either non-Ollama engine
        // suppresses the whole local catalog (it stays standby inventory).
        if (!ollamaServes(config)) continue;
        // Local Ollama deployments. In alias mode `servedName` is the fixed alias and
        // `underlying` is the real Ollama tag it routes to; otherwise they're equal.
        for (const host of config.ollama.hosts) {
            const entry = {
                model_name: servedName,                    // what clients request (stable in alias mode)
                litellm_params: {
                    // ollama_chat = use Ollama's chat endpoint w/ proper templating.
                    model: `${provider}/${underlying}`,
                    api_base: host,
                    // Per-request context window (→ Ollama options.num_ctx; verified to
                    // survive drop_params in the pinned LiteLLM). This is what makes
                    // config.ollama.contextLength apply on EVERY host — the
                    // OLLAMA_CONTEXT_LENGTH env only reaches Ollamas this CLI starts —
                    // and what lets the admin panel change it live (proxy bounce).
                    // Without it, Ollama's 4096 default silently truncates long
                    // prompts (whole-document chat = "the model ignored half my PDF").
                    // 'auto' is resolved to contextResolved before this runs (up.js
                    // resolveOllamaContext); the floor covers a config regenerated
                    // before resolution (never ship the string into the routing).
                    num_ctx: config.ollama.contextResolved
                        ?? (typeof config.ollama.contextLength === 'number' ? config.ollama.contextLength : 16384),
                    // Keep-warm rides EVERY request (Ollama honors per-request
                    // keep_alive over its server default). Without this, any user
                    // request reset the model's expiry to the server default — after
                    // a llama.cpp→Ollama fallback that default is 5m, and every user
                    // after a pause ate a 30-60 s model reload.
                    keep_alive: keepAliveValue(config.ollama.keepAlive),
                    // LiteLLM's ollama_chat drops presence_penalty, which Ollama reads: let it through where the seat
                    // gate adds it (noThinkSampling above).
                    ...(CALM_ON_OLLAMA.test(underlying) ? { allowed_openai_params: ['presence_penalty'] } : {}),
                    ...replyCap,
                },
            };
            // Tell LiteLLM this deployment accepts images so drop_params doesn't
            // strip them (see VISION_MODEL_RX above). Advertised on /v1/models too,
            // which lets OWUI light up the image UI for the model.
            if (vision) entry.model_info = { supports_vision: true };
            model_list.push(entry);
        }
        // Peer-farm deployments (coordinator mode): each peer's LiteLLM is an
        // OpenAI-compatible endpoint. Only add peers that serve this served name
        // (in alias mode the fleet shares the alias).
        for (const peer of peers) {
            if (!peer || !peer.openaiBaseUrl) continue;
            const peerModels = new Set((peer.models || []).map((m) => (typeof m === 'string' ? m : m.id)));
            if (peerModels.size && !peerModels.has(servedName)) continue;
            const entry = {
                model_name: servedName,
                litellm_params: {
                    model: `openai/${servedName}`,         // talk to the peer's OpenAI API
                    api_base: peer.openaiBaseUrl,          // http://<peer>:<port>/v1
                    api_key: peer.key || 'sk-lol-coordinator', // keyless peers ignore it
                },
            };
            if (vision) entry.model_info = { supports_vision: true };
            model_list.push(entry);
        }
    }

    const doc = {
        model_list,
        router_settings: {
            // least-busy routes each request to the deployment with the fewest
            // IN-FLIGHT calls — for GPU inference, active requests ARE the live
            // load, so a box mid-generation stops receiving new work while an
            // idle box does (the PAIR-style live routing, owner ask 2026-09-04,
            // without leaving LiteLLM where num_ctx/keep_alive/aliasing live).
            // In-memory state — correct for our single proxy instance per farm.
            // Only matters with 2+ deployments (multi ollama.hosts / coordinator
            // peers); with one deployment it degenerates to what shuffle did.
            routing_strategy: 'least-busy',
            // A failed call is retried on OTHER deployments of the same model, so a
            // dead host is transparently routed around. 3 retries × N deployments
            // gives a request a strong chance of landing on a healthy host.
            num_retries: 3,
            // Cool a deployment out of rotation after a SINGLE failure (fast
            // failover when a node dies — minimizes user-visible errors) …
            allowed_fails: 1,
            // … and keep it out for a minute before retrying it.
            cooldown_time: 60,
            // … but only where there is somewhere ELSE to go. Setting allowed_fails
            // puts LiteLLM on its legacy cooldown path, which skips its own
            // "never cool a single-deployment group" rule: one transient error then
            // answered "No deployments available, try again in 60 s" to EVERY person
            // on a one-box farm (seen live on an external vLLM, 2026-10-05). With no
            // group of 2+ deployments (one box: llama.cpp, external, one Ollama host)
            // there is nothing to fail over to, so no cooldown at all.
            ...(hasFailover(model_list) ? {} : { disable_cooldowns: true }),
        },
        litellm_settings: {
            // Silently drop params a model doesn't support instead of erroring —
            // keeps OWUI's extra OpenAI params from breaking Ollama.
            drop_params: true,
            // Don't phone home.
            telemetry: false,
        },
        general_settings: {
            // A person who leaves mid-answer frees the engine's slot: LiteLLM already
            // drops a STREAM when its client goes, but finishes a non-streaming call
            // (an agent page's step, OWUI's title) for nobody unless this is on.
            // Measured by test/litellm-cancel.js (multi-user plan 0.0), real engines
            // 2026-10-04: Ollama stops on every path (16-71 ms). llama.cpp b10670 stops
            // streams (~10 ms) and a lone non-streaming call (~1 s), but NOT a
            // non-streaming call while someone else streams: llama-server only checked
            // the client on a 1 s wait that every other request's result restarted
            // (upstream server-queue.cpp recv_with_timeout) — it ran to its end, up to
            // b11512. ggml-org/llama.cpp#29707 fixed it in b11769: on the pinned b11836
            // all 8 paths stop (2026-10-23), and on b12377 with LiteLLM 1.106.9 (2026-11-14).
            cancel_on_disconnect: true,
        },
    };

    // Auth: only require a key if the operator set one. An unset key => open proxy
    // (trusted LAN). LiteLLM treats master_key as the admin/virtual key clients send.
    if (config.proxy.masterKey) {
        doc.general_settings.master_key = config.proxy.masterKey;
    } else {
        // LiteLLM 1.106 refuses to start with no master key (proxy/auth/master_key_boot_check.py, "weak" = unset, empty
        // or one publicly known key) unless told so. Ours is open by design: it listens on loopback only (proxy.internalPort),
        // behind the seat gate, which is the farm's door. The farm password, when set, is the master key above.
        doc.general_settings.dangerously_permit_weak_or_unset_master_key = true;
    }

    return doc;
}

function toYaml(doc) {
    return yaml.dump(doc, { lineWidth: 120, noRefs: true });
}

// Default on-disk location for the generated config (gitignored).
function generatedConfigPath() {
    return path.join(__dirname, '..', 'litellm', 'config.generated.yaml');
}

// Write the generated config; returns the path written. `peers` (coordinator
// mode) adds peer-farm deployments — see buildLitellmConfig.
function writeLitellmConfig(config, outPath = generatedConfigPath(), peers = []) {
    const header =
        '# GENERATED by `lol` from lol.config.json — do NOT edit by hand.\n' +
        '# Re-run `lol up` to regenerate. Routing is derived, never authored.\n';
    fs.mkdirSync(path.dirname(outPath), { recursive: true });
    fs.writeFileSync(outPath, header + toYaml(buildLitellmConfig(config, peers)), 'utf8');
    return outPath;
}

module.exports = {
    buildLitellmConfig, toYaml, generatedConfigPath, writeLitellmConfig, modelSupportsVision, noteCapabilities, servedEntries,
    engineOf, ollamaServes, noThinkSampling, formsInWords, defaultModelEntry, carryNameAcross, fallbackNamePlan, applyNamePlan, engineFallback, serverRoute,
};
