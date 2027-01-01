// lol.config.json — the single declarative source of truth for the farm.
//
// Everything the CLI does (which Ollama hosts to use, which models to serve, the
// generated LiteLLM routing, the discovery beacon) is derived from this file.
// Model choice lives HERE (or via `lol models add`) — never hand-edited routing.

const fs = require('fs');
const path = require('path');
const { z } = require('zod');
const { LIBRARY: STRATA_MODELS, modelOf } = require('./strata');

const CONFIG_FILENAME = 'lol.config.json';
// The engines' own default name for the model they serve (llama.cpp, an external server, vLLM). A name an operator gives
// replaces it; the seat gate names only this one with the model behind it (MODEL_NAMES_PLAN, the owner 2026-12-14).
const DEFAULT_ALIAS = 'assistant';

// ---- schema ----------------------------------------------------------------
// Kept permissive where the CLAUDE.md spec is silent, strict where a wrong value
// would silently break the farm (ports, host URLs).

const ModelSchema = z.object({
    id: z.string().min(1),              // ollama tag clients request, e.g. "gemma4:12b"
    default: z.boolean().optional(),    // marks the catalog default (informational)
    // Upstream tag to pull and derive `id` from, e.g. a Hugging Face GGUF:
    //   "hf.co/unsloth/Qwen3.8-27B-GGUF:UD-IQ2_XXS"
    // When set, `lol up` pulls THIS and then creates `id` from it with `params`
    // applied. Omit for a plain library model, where `id` is pulled directly.
    source: z.string().optional(),
    // Ollama Modelfile PARAMETERs baked into the derived model. Only meaningful
    // with `source`. This is how an HF-pulled quant gets the launch parameters an
    // Ollama library model ships with — above all `draft_num_predict`, which turns
    // on Qwen3.8's built-in MTP head and is worth ~1.8x throughput. A bare hf.co
    // pull has none of them, which is a silent halving of speed.
    params: z.record(z.union([z.string(), z.number(), z.boolean()])).optional(),
    // HTTPS URL of a separate DRAFT (speculative-decoding) module to attach.
    //
    // Needed because Unsloth strips the built-in MTP head from every quant under
    // UD-Q2_K_XL to save ~500 MB, and ships it as a standalone file instead. Without
    // it a small quant silently gets NO speculative decoding: `draft_num_predict`
    // is accepted and ignored, because there are no `nextn` tensors to drive.
    //
    // Downloaded to farm/.models/ (an ollama `hf.co/...` pull cannot address a file
    // inside a repo SUBFOLDER, which is where the module lives), then wired in via the
    // Modelfile `DRAFT` instruction. LOCAL HOSTS ONLY: Ollama's REST /api/create
    // silently drops a `draft` field — verified on 0.32.15, it returns success and no
    // DRAFT line appears — and the DRAFT instruction resolves its argument as a file
    // path on the machine running ollama. So this is applied via the CLI.
    draft: z.string().url().optional(),
    // Force image support on/off. Omit to auto-infer from the tag (gemma4, llava,
    // *-vl, *-vision, …). Drives `supports_vision` in the generated LiteLLM config
    // so the proxy passes images through instead of dropping them.
    vision: z.boolean().optional(),
    // Per-model stable alias — the id clients see for THIS model (a role name like
    // "coder"). Chats bind to the alias, so the underlying model can be swapped
    // without breaking them. The global `modelAlias` covers the default model.
    alias: z.string().optional(),
}).strict();

const BeaconSchema = z.object({
    enabled: z.boolean().default(true),
    group: z.string().default('239.255.43.10'),   // distinct from ComfyQ's 239.255.42.99
    port: z.number().int().positive().default(41998),
    intervalSec: z.number().positive().default(5),
    // Unicast HTTP self-endpoint (GET /lol/self) for subnet sweeps / manual-add on
    // LANs that block broadcast+multicast. Mirrors ComfyQ's /federation/self.
    httpPort: z.number().int().positive().default(41997),
}).strict();

const ProxySchema = z.object({
    port: z.number().int().positive().default(4000),
    host: z.string().default('0.0.0.0'),           // bind on all ifaces so LAN clients reach it
    // Optional shared secret. If set, clients (and OWUI) must send it as the API key.
    // null/absent => open proxy for a trusted LAN (simplest for a workshop).
    masterKey: z.string().nullable().optional(),
    // Seat gate (owner ask 2026-09-04): the public `port` becomes the farm's own
    // Node listener and LiteLLM binds loopback-only behind it, so the farm can
    // ENFORCE who generates. An IP that hasn't generated for seatIdleSec frees
    // its seat; when every seat (= the engine's "people served at once") is
    // held, a new generation gets a clear 429 instead of silently queueing
    // behind idlers. Reading old chats / notes never touches the proxy, so an
    // evicted idler only loses starting NEW generations while the farm is full.
    seatGate: z.boolean().default(true),
    seatIdleSec: z.number().int().min(60).default(900),          // 15 min of no generation → seat frees
    internalPort: z.number().int().positive().nullable().default(null), // LiteLLM's loopback port behind the gate (default: port + 1)
    // The most a reply may write (thinking included). Open WebUI's chats and LOL Vibe's name no limit; the
    // Computer, agent pages and the coding agent name their own (16,384 at most). A model sometimes falls into
    // a loop ("Let's go. (Self-Correction): I'll do it.") and never ends the reply: replaying Open WebUI's
    // follow-ups on vLLM + Qwen3.6 on 2026-10-05, 1.6 % of replies did, each until the 64k window was full
    // (~290 s of a seat, then an empty answer), and Ollama stops only at 10 times its window. The longest real
    // reply measured that day was 9,747 tokens in Open WebUI and 15,515 for a Computer ask with thinking on;
    // 32,768 is twice that, and Qwen's own recommended output length. Applied per engine: litellm.js on Ollama
    // and llama.cpp, as a DEFAULT for a request that names no limit (a request's own wins, above it too);
    // on the vLLM the farm runs, as vLLM's --override-generation-config max_new_tokens (vllm.js planFor), a
    // CEILING for every request (vLLM 0.30 sends the smallest of what the window leaves, the request's own and
    // it), so changing it restarts vLLM. An external server keeps its own setting (farm/vllm/serve.sh run by an
    // operator hard-codes 32,768; a server started otherwise gets no limit from the farm). null = no limit.
    maxReplyTokens: z.number().int().min(1024).nullable().default(32768),
}).strict();

const OllamaSchema = z.object({
    hosts: z.array(z.string().url()).min(1).default(['http://127.0.0.1:11434']),
    numParallel: z.number().int().positive().default(2),    // OLLAMA_NUM_PARALLEL
    maxLoadedModels: z.number().int().positive().default(1),// OLLAMA_MAX_LOADED_MODELS
    flashAttention: z.boolean().default(true),              // OLLAMA_FLASH_ATTENTION
    // OLLAMA_KV_CACHE_TYPE — quantized KV cache. q8_0 (the default here) halves the
    // cache vs Ollama's own f16 with no perceptible quality cost, so every model
    // holds roughly TWICE the context in the same VRAM (the auto-context probe then
    // MEASURES the bigger window instead of trusting this claim). Needs flash
    // attention (default on); ignored when flashAttention is false. Only applies to
    // an Ollama this CLI starts — an already-running daemon keeps its own setting.
    kvCacheType: z.enum(['f16', 'q8_0', 'q4_0']).default('q8_0'),
    // OLLAMA_KEEP_ALIVE — how long a model stays in VRAM after its last request.
    // Ollama's own default (5m) means the first student after a pause eats a full
    // model reload (~30–60s on a 35B). '-1' = keep loaded forever — the right call
    // for a dedicated GPU box. Only applies to an Ollama that `lol` starts.
    keepAlive: z.string().default('-1'),
    // OLLAMA_CONTEXT_LENGTH — the default context window (num_ctx) for served
    // models. Ollama's own default (4096 tokens) silently TRUNCATES longer
    // prompts — with the client's whole-document mode a 6-page PDF already
    // overflows it, which looks like "the model ignored half my document"
    // (rig-verified).
    //
    // 16384 (LOWERED from 65536, 2026-08-21). The previous default was measured on
    // a 96 GB RTX PRO 6000 and does not survive on the 12 GB cards this farm
    // actually runs on. MEASURED on an RTX 4070 Ti (12 GB) serving
    // Qwen3.8-27B UD-IQ2_XXS, whole KV preallocated at load:
    //     ctx  8192 ->  9.18 GB peak, 100% GPU, 51.8 tok/s
    //     ctx 16384 ->  9.68 GB peak, 100% GPU, 51.5 tok/s   <-- this default
    //     ctx 32768 -> 10.70 GB peak, 100% GPU, 51.4 tok/s   (zero margin)
    //     ctx 65536 -> SPILLED to CPU, ~10 tok/s             (5x slower)
    // The usable ceiling on a 12 GB card is ~10.7 GB, so 32768 fits with NO room
    // for the desktop — one browser window tips it into offload. 16384 keeps ~1 GB
    // of margin at identical throughput, because context is nearly free in speed
    // terms and costs only VRAM.
    //
    // 'auto' (the DEFAULT since farm-v0.0.24) measures it per box instead: the farm
    // loads the default model at 16k and 32k, takes the per-token slope from
    // /api/ps, aims at min(the model's own max, VRAM less max(1 GB, 8 %)) and
    // verifies with one more load (one halving, then 16k). If even 16k spills it
    // tries 8192, then 4096. With no VRAM figure it aims at the model's max and
    // lets the verify-load decide. The verdict is CACHED per (model, VRAM,
    // parallel, KV type, and whether document search, speech to text on the GPU
    // and the SVG tracer run beside it) — measuring beats modeling here because per-arch KV
    // math is unreliable (Gemma's sliding-window layers make the naive estimate
    // several times too high). A number pins it exactly as before.
    //
    // It is farm-GLOBAL but VRAM is per-host, so a mixed fleet is probed on the
    // box running `lol up` — num_ctx rides the generated LiteLLM routing, which
    // applies on EVERY host regardless of who started it, and is what actually
    // decides whether a client request spills.
    contextLength: z.union([z.literal('auto'), z.number().int().positive()]).default('auto'),
}).strict();

// A file or folder on this computer: an absolute path, as this computer writes one (no NUL, no line break).
const AbsPath = z.string().max(1024).refine((p) => path.isAbsolute(p) && !/[\0\r\n]/.test(p), 'an absolute path on this computer');
// A .gguf the farm downloads (its link) or one already on this computer (its absolute path).
const GgufRef = z.union([z.string().url(), AbsPath]);

// Model storage (owner, 2026-10-12): ONE folder for the whole farm. `dir` = "Keep everything here": what the farm
// downloads goes into it (storage.js: gguf/ for llama.cpp, document search and drafts; speech-to-text/; ollama/ for an
// Ollama the farm starts; vllm/ on Linux), and the panel's Move here moves what is in the old places. null = the farm's
// own folders (farm/.models, farm/.stt/models, Ollama's own place), so nothing changes for a farm that never sets it.
// `ollama` = Ollama's models when they live somewhere else than <dir>/ollama: an Ollama model folder found by "Use the
// models in this folder", used where it is. Both are set by the panel only.
const StorageSchema = z.object({
    dir: AbsPath.nullable().default(null),
    ollama: AbsPath.nullable().default(null),
}).strict();

// llama.cpp (`llama-server`) as an ALTERNATIVE backend to Ollama, opt-in per farm.
//
// The reason it exists is speculative decoding on a 12 GB card. Measured on the
// fleet's hardware, no Ollama configuration gets both MTP and a resident model:
//   UD-IQ2_XXS            ~9.9 GB, fits — but its MTP head is STRIPPED by Unsloth
//   UD-IQ2_XXS + module  ~11.0 GB, spills
//   UD-Q2_K_XL (Ollama)   ~11   GB, spills — KV quantization does not engage
//   UD-Q2_K_XL (llama.cpp, q4_0 KV, MTP)  ~10.6 GB, FITS — 154.8 tok/s, 0.13s TTFT
//
// When enabled, `lol up` runs llama-server INSTEAD of routing that model through
// Ollama, and LiteLLM fronts it as an OpenAI deployment — so the client is
// unchanged and cannot tell which backend answered.
const LlamacppSchema = z.object({
    // OFF by default (owner decision 2026-08-27): the default farm serves Ollama's default model (`models`, Gemma 4
    // 26B since 2026-11-10; gemma4:12b at its native 262144 context until then, for the 12 GB cards) — Gemma's
    // sliding-window attention keeps a long context cheap, and it is vision-native (one model serves chat AND the
    // OCR plugin). llama.cpp remains one panel click away — still the speed pick for models without cheap KV.
    enabled: z.boolean().default(false),
    host: z.string().default('127.0.0.1'),   // LiteLLM is the only thing that talks to it
    port: z.number().int().positive().default(8081),
    // The served name clients request. Matches `modelAlias` so swapping backends does
    // not break chats bound to the alias.
    alias: z.string().default(DEFAULT_ALIAS),
    // https URL of the .gguf to serve. MUST be a quant that still carries its MTP head
    // (UD-Q2_K_XL and above) if `mtp` is on — llama-server refuses to start otherwise,
    // with "model doesn't contain MTP layers".
    //
    // UD-IQ2_S (7.8 GB): the owner's pick (2026-08-25) after A/B-ing against Unsloth
    // Studio running this exact quant. On the graded quality suite it scored 91% —
    // statistically tied with UD-Q2_K_XL — and at 7.8 GB it sits fully resident on a
    // 12 GB card with real headroom (~9 GB with q4_0 KV @16k), where Q2_K_XL's
    // ~10.6 GB left none for the desktop. The trade: Unsloth strips the MTP head
    // below UD-Q2_K_XL, so `mtp` MUST stay false with this quant (see below).
    // Or the absolute path of a .gguf already on this computer (a library entry by `path`, "Use the models in this
    // folder", owner 2026-10-12): served in place, never copied.
    model: GgufRef.nullable().default(
        'https://huggingface.co/unsloth/Qwen3.8-27B-GGUF/resolve/main/Qwen3.8-27B-UD-IQ2_S.gguf'
    ),
    // Vision projector. Qwen3.8 is multimodal; without this it is text-only.
    mmproj: GgufRef.nullable().default(
        'https://huggingface.co/unsloth/Qwen3.8-27B-GGUF/resolve/main/mmproj-F16.gguf'
    ),
    // The MODEL LIBRARY the operator picks from in the admin panel: every entry is a
    // .gguf the farm knows how to fetch and serve. `model` above is which one is
    // ACTIVE; switching = point `model` (and `mmproj`) at another entry's urls.
    // Adding a model is adding an entry — any HuggingFace .gguf resolve/ URL works,
    // which is why this is a plain list and not a closed enum.
    //
    // The three defaults are the quants this project has actually MEASURED on the
    // fleet's 12 GB cards (see the `model` comment above and llamacpp.js's header);
    // `mtp` marks the ones that still carry their NextN head, because turning
    // llamacpp.mtp on against a stripped quant makes llama-server refuse to boot.
    library: z.array(z.object({
        id: z.string(),                              // stable key (also the radio value in the panel)
        label: z.string(),                           // what the operator reads
        url: z.string().url().nullable().default(null),      // where it downloads from, or
        path: AbsPath.nullable().default(null),      // a .gguf already on this computer, used where it is (one of the two)
        mmproj: GgufRef.nullable().default(null),    // vision projector, if the model is multimodal (a link or a path)
        sizeGb: z.number().nullable().default(null),         // download + resident size, for the VRAM hint
        mtp: z.boolean().default(false),             // quant still has its MTP head → llamacpp.mtp may be on
        note: z.string().default(''),
    }).strict().refine((e) => !!(e.url || e.path), 'a model needs a link (url) or a file (path)')).default([
        {
            id: 'qwen3.8-27b-ud-iq2_s',
            label: 'Qwen3.8 27B · UD-IQ2_S',
            url: 'https://huggingface.co/unsloth/Qwen3.8-27B-GGUF/resolve/main/Qwen3.8-27B-UD-IQ2_S.gguf',
            mmproj: 'https://huggingface.co/unsloth/Qwen3.8-27B-GGUF/resolve/main/mmproj-F16.gguf',
            sizeGb: 7.8, mtp: false,
            note: 'Default. Best speed/quality on a 12 GB card, with headroom to spare.',
        },
        {
            // BONSAI_DEFAULT_PLAN step 1 (approved 2026-11-26): offered, not the default until a 12 GB card is tested
            // with its draft on (step 3, the 4070). Measured 2026-11-26 on the PRO 6000 (b12377, RESULTS): the
            // quality check 28 ×3 against UD-IQ2_S's 24/23; one person 183 tok/s with the draft, 120 without, 110 for
            // UD-IQ2_S; the coding agent a tie. Its draft head costs ~0.4 GB + 0.32 GB a slot + 0.08 GB per 16k (perf.js DRAFT_*).
            id: 'ternary-bonsai-2.5-27b-q2_0',
            label: 'Ternary Bonsai 2.5 27B · Q2_0',
            url: 'https://huggingface.co/prism-ml/Ternary-Bonsai-2.5-27B-GGUF/resolve/main/Ternary-Bonsai-2.5-27B-Q2_0-mtp.gguf',
            mmproj: 'https://huggingface.co/prism-ml/Ternary-Bonsai-2.5-27B-GGUF/resolve/main/Ternary-Bonsai-2.5-27B-mmproj-Q8_0.gguf',
            sizeGb: 7.9, mtp: true,
            note: 'Better answers than the default at the same size (measured on the PRO 6000), and the fastest for one person with its draft head (MTP). Not yet tried on a 12 GB card.',
        },
        {
            id: 'qwen3.8-27b-ud-iq2_xxs',
            label: 'Qwen3.8 27B · UD-IQ2_XXS',
            url: 'https://huggingface.co/unsloth/Qwen3.8-27B-GGUF/resolve/main/Qwen3.8-27B-UD-IQ2_XXS.gguf',
            mmproj: 'https://huggingface.co/unsloth/Qwen3.8-27B-GGUF/resolve/main/mmproj-F16.gguf',
            sizeGb: 6.9, mtp: false,
            note: 'Smallest. Leaves the most VRAM for extra slots or a second model.',
        },
        {
            id: 'qwen3.8-27b-ud-q2_k_xl',
            label: 'Qwen3.8 27B · UD-Q2_K_XL',
            url: 'https://huggingface.co/unsloth/Qwen3.8-27B-GGUF/resolve/main/Qwen3.8-27B-UD-Q2_K_XL.gguf',
            mmproj: 'https://huggingface.co/unsloth/Qwen3.8-27B-GGUF/resolve/main/mmproj-F16.gguf',
            sizeGb: 10.6, mtp: true,
            note: 'Highest quality of the three Qwen3.8 27B quants made for a 12 GB card (UD-IQ2_XXS, UD-IQ2_S and this one), and the only one of them that keeps its MTP head, but it fills a 12 GB card.',
        },
        {
            // MEASURED on this fleet 2026-09-07 (RTX PRO 6000 Blackwell, b10670,
            // -fa 1 -ngl 99, size-matched against Qwen3.8-27B-UD-Q4_K_S 14.29 GiB):
            //   prefill pp2048  5978 vs 4122 t/s  (+45%)
            //   prefill pp8192  5823 vs 3988 t/s  (+46%)
            //   generate tg128  83.4 vs 82.9 t/s  (+0.6%, i.e. unchanged)
            // That profile is the whole point: NVFP4 buys PROMPT PROCESSING, which
            // is what a long code chat pays on every cache miss — not tok/s.
            // Blackwell ONLY for the win (sm_120/sm_121: RTX 50-series, RTX PRO
            // 6000, DGX Spark). It LOADS on Ada/Ampere but with no native path,
            // so those cards get the file size and none of the speed.
            // 4-bit weights and 27B params: this needs a 16 GB+ card, unlike the
            // three 12 GB-class quants above.
            id: 'qwen3.8-27b-nvfp4-mtp',
            label: 'Qwen3.8 27B · NVFP4 + MTP (Blackwell)',
            url: 'https://huggingface.co/esatapedico/Qwen3.8-27B-NVFP4-MTP-GGUF/resolve/main/Qwen3.8-27B-NVFP4-MTP-LOW.gguf',
            mmproj: 'https://huggingface.co/esatapedico/Qwen3.8-27B-NVFP4-MTP-GGUF/resolve/main/mmproj-BF16.gguf',
            sizeGb: 14.5, mtp: true,
            note: 'Blackwell cards only (50-series, RTX PRO 6000, DGX Spark): ~45% faster prompt processing, same generation speed. Carries an MTP head too. Needs a 16 GB+ card; on older cards it runs with none of the speed-up.',
        },
    ]),
    // 'auto' (the default): serve the LARGEST context this box can hold —
    // min(the model's native max, what fits VRAM), both read from the .gguf and
    // the detected GPU at start. Thinking models and whole-document RAG want all
    // the context they can get, and a fixed number is wrong on every card at
    // once: 16384 wastes a 96 GB box, 65536 cripples a 12 GB one. A number pins
    // it explicitly (still clamped if it cannot fit).
    contextLength: z.union([z.literal('auto'), z.number().int().positive()]).default('auto'),
    // 'auto' budgets against the VRAM FREE when llama.cpp is sized, not the card's
    // total — another app on the GPU (ComfyUI kept ~45 GB of the PRO 6000) is not
    // room to fill. This keeps GB back on top of that, for a co-tenant that is not
    // running at that moment but will be (multi-user plan 0.7).
    gpuReserveGb: z.number().min(0).default(0),
    ngl: z.number().int().default(999),          // offload everything; partial = the cliff
    parallel: z.number().int().positive().default(1),
    flashAttention: z.boolean().default(true),   // required for KV quantization
    // q4_0 KV keeps the cache small (and is what an MTP-capable quant needs to fit
    // in 12 GB). 'f16' disables it.
    kvCacheType: z.enum(['q4_0', 'q8_0', 'f16']).default('q4_0'),
    // --cache-ram — host-RAM prompt cache (MiB): evicted slot KV is snapshotted to
    // system RAM and restored when that chat returns, instead of re-processing the
    // whole history. 'auto' = a quarter of system RAM (floor 8 GiB, cap 32 GiB);
    // a number pins it; 0 disables; -1 = unlimited.
    cacheRam: z.union([z.literal('auto'), z.number().int().min(-1)]).default('auto'),
    // --kv-unified — ONE shared KV pool across all slots instead of a hard
    // ctx/parallel split: a person alone on the box gets the FULL window, people
    // arriving share the pool dynamically. Verified live (2026-09-03, b10670,
    // --ctx-size 32768 --parallel 2): n_ctx_slot = 32768 (not 16384), an
    // 18,780-token prompt served fine, and --cache-reuse still hit (84% of a
    // repeated prompt came from cache). false = the old even split.
    kvUnified: z.boolean().default(true),
    // OFF by default: the default UD-IQ2_S quant has its MTP head STRIPPED (Unsloth
    // strips everything under UD-Q2_K_XL), and llama-server exits with "model
    // doesn't contain MTP layers" when asked for draft-mtp on such a quant. Opt-in
    // only alongside a UD-Q2_K_XL-or-above `model`.
    mtp: z.boolean().default(false),             // --spec-type draft-mtp
    draftNMax: z.number().int().positive().default(2),
    // Point at an existing llama.cpp install instead of the bootstrapped one. Required
    // on platforms with no prebuilt asset (win-x64 and linux-arm64 have prebuilts;
    // everything else falls back to the Ollama engine unless binDir is set).
    binDir: z.string().nullable().default(null),
    extraArgs: z.array(z.string()).default([]),
}).strict();
// A built-in in a saved library shows this version's note (review 2026-12-04: a list saved by an Add or a Remove kept
// "Highest quality of the three, and the only one that can use MTP" after the list grew to five). A list saved before
// a built-in joined (Bonsai, night n° 18) still lacks it: that needs a list of removed built-ins (plans ▸ 4).
const LLAMACPP_BUILTINS = LlamacppSchema.parse({}).library;
const LlamacppWithNotes = LlamacppSchema.transform((v) => ({
    ...v,
    library: v.library.map((e) => {
        const b = LLAMACPP_BUILTINS.find((x) => x.id === e.id && x.url === e.url);
        return b ? { ...e, note: b.note } : e;
    }),
}));

// A THIRD engine the farm routes to but does NOT run: any OpenAI-compatible
// server the operator started themselves — vLLM, SGLang, TensorRT-LLM, an
// llama-server on another port. Added 2026-09-07 for two asks that turned out to
// be the same feature: DeepSeek v4 Flash on a DGX Spark (vLLM + a GB10 kernel
// stack we can never bundle) and NVFP4 W4A4 weights (vLLM/SGLang-only, ~2.5x on
// the Blackwell boxes). Both expose /v1 — which is exactly the deployment shape
// the llama.cpp branch of litellm.js already emits.
//
// The farm's job here is everything AROUND the model: discovery, the seat gate,
// the shared password, OWUI wiring, web search, the panel. It never installs,
// spawns, restarts or supervises the server — a dead backend makes the farm
// unhealthy and clients fail over, exactly like a dead llama-server. That
// division is deliberate: these stacks are Docker/venv installs with their own
// lifecycles, and pretending to own them is how a farm ends up half-managing
// something it cannot fix.
// The one exception, BASALT_ENGINE_PLAN (approved by the owner 2026-12-16): with `basalt` set, the server in this slot is
// Basalt, which the farm starts, waits for and stops itself (src/basalt.js), as it does llama-server; it runs only on
// NVIDIA Blackwell GPUs. With `basalt` null (the default), all of the above holds unchanged.
const BasaltSchema = z.object({
    // An unpacked Basalt release (bin/basalt.exe, and its .venv made by `uv sync`) and the .basalt pack it serves.
    root: z.string().min(1),
    pack: z.string().min(1),
    port: z.number().int().positive().max(65535).default(8781),   // on 127.0.0.1 only
    kv: z.enum(['fp16', 'int8', 'nvfp4']).nullable().default('int8'),   // Basalt's recommended int8; null: Basalt's own (Mistral 5 Nano)
    // Where a Qwen4 pack's n-gram table is read from: RAM (as Basalt's published figures) or the SSD as needed (`direct`,
    // Basalt's own default, for a computer short of RAM).
    pleIo: z.enum(['ram', 'direct']).nullable().default('ram'),   // null: a pack with no n-gram table (not passed)
    // The folder with CUDA 13's cublas64_13.dll (Windows); null: CUDA_PATH's.
    cudaBin: z.string().nullable().default(null),
}).strict();
// The second one the farm runs itself (STRATA_ENGINE_PLAN, approved by the owner 2026-12-30): Strata (src/strata.js), for
// a few people. Written by the panel's Set up Strata.
const StrataSchema = z.object({
    // The farm's Strata folder: its programs, the model, what it prepares and writes. The farm empties and deletes folders
    // in it (strata.js emptyTmp, removeFiles): never a drive's own `tmp` or `data`.
    root: z.string().min(1).refine((p) => { const r = path.resolve(p); return path.parse(r).root !== r; }, { message: 'Strata needs a folder of its own, not a whole drive.' }),
    port: z.number().int().positive().max(65535).default(8782),   // on 127.0.0.1 only
    model: z.enum(STRATA_MODELS.map((m) => m.id)).default(STRATA_MODELS[0].id),   // the one it serves, of those set up in `root`; the panel's Serve changes it
}).strict();

const ExternalSchema = z.object({
    // Exclusive like llama.cpp: while this serves, NO local Ollama deployment is
    // routed or advertised (one engine at a time — owner decision 2026-08-26).
    enabled: z.boolean().default(false),
    // The id clients see and auto-select. Independent of whatever the backend
    // calls its model, so switching backends never breaks an existing OWUI chat.
    alias: z.string().default(DEFAULT_ALIAS),
    // The backend's OpenAI base, INCLUDING /v1 (e.g. http://127.0.0.1:8000/v1).
    baseUrl: z.string().url().default('http://127.0.0.1:8000/v1'),
    // The model id to request FROM the backend. null = send our alias through
    // unchanged (right when the backend was started with --served-model-name).
    model: z.string().nullable().default(null),
    // Sent as the bearer to the backend. Most local servers are keyless.
    apiKey: z.string().nullable().default(null),
    // What the operator started the server with. The farm cannot read these back
    // (there is no portable endpoint for either), so they are DECLARATIONS used to
    // advertise capacity + context to clients — the client's RAG gate keys on
    // contextLength, and the seat gate sizes itself on parallel. Wrong values here
    // mis-size both, which is why the panel labels them as declared, not measured.
    contextLength: z.number().int().positive().default(32768),
    parallel: z.number().int().positive().default(4),   // vLLM handles real concurrency
    // Does it accept images? No probe exists, so declare it.
    vision: z.boolean().default(false),
    // presence_penalty for every request that names none (a request's own wins). For Qwen3.6, 1.5: its model
    // card's setting "to reduce endless repetitions". Without it, Open WebUI's follow-ups replayed on vLLM looped
    // until the window was full 8 times in 500; with it, 0 in 633 (2026-10-05; README "Replies that never end"
    // has the quality check). vLLM cannot default it (its generation config takes only temperature, top_k,
    // top_p, min_p, repetition_penalty and max_new_tokens) and Open WebUI sends no sampling at all, so the
    // farm's LiteLLM adds it. null = none.
    presencePenalty: z.number().min(-2).max(2).nullable().default(null),
    // Shown in the panel + client cards instead of a .gguf filename.
    label: z.string().nullable().default(null),
    // Basalt, run by the farm in this slot (above); null = an operator-run server.
    basalt: BasaltSchema.nullable().default(null),
    // Strata, run by the farm in this slot (above). Never with Basalt: one place, one server.
    strata: StrataSchema.nullable().default(null),
    // Strata only: how many GB of the card stay free for other programs on this computer (the panel's Leave room for other programs).
    leaveGb: z.number().int().min(0).default(0),
}).strict()
    .refine((x) => !(x.basalt && x.strata), { message: 'Basalt and Strata share one place: keep one of the two.' })
    .refine((x) => !x.strata || x.parallel <= modelOf(x.strata).maxSeats, { path: ['parallel'], message: 'Strata answers 8 requests at once at most, and 4 with Mistral 5 Nano.' });

// vLLM, run BY THE FARM (owner, 2026-10-07; docs/archive/plans/VLLM_MANAGED_PLAN.md): the fourth engine, for many people at
// once on a big NVIDIA GPU, on Linux or inside WSL2 on Windows. The farm installs it (farm/vllm/install.sh),
// starts it (serve.sh with the farm's own argv, vllm.js planFor), supervises it and stops it (stop.sh); the
// operator only ever sees the panel. Everything here is set by the panel; nobody edits the file.
// Units are GiB (2^30) throughout, as nvidia-smi and vLLM report them.
const VllmModelSchema = z.object({
    id: z.string().regex(/^[a-z0-9][a-z0-9._-]{0,63}$/),   // the key; vLLM's --served-model-name
    label: z.string(),
    repo: z.string().regex(/^[A-Za-z0-9][\w.-]*\/[\w.-]+$/).nullable().default(null),   // null = a folder already on disk
    folder: z.string().regex(/^[\w.-]+$/).nullable().default(null),   // under <root>/hf; null = the repo's name
    // Or a model folder anywhere in vLLM's Linux, used where it is ("Use the models in this folder", 2026-10-12): an
    // absolute Linux path (a Windows drive is /mnt/<letter>/…). The farm never downloads into it nor deletes it.
    path: z.string().regex(/^(\/[^/\0\r\n"'\\$`]+)+$/).refine((p) => !/(^|\/)\.\.?(\/|$)/.test(p), 'no . or .. in the path').nullable().default(null),
    // A model published as ONE GGUF file that takes its config and tokenizer from another repo (Flint's NVFP4,
    // 2026-11-02): vLLM loads <folder>/<gguf>, and only the small files of `configRepo` (its json and its chat
    // template, never its weights) are downloaded, into <folder>/config (--hf-config-path, --tokenizer).
    gguf: z.string().regex(/^[\w.-]+\.gguf$/).nullable().default(null),
    configRepo: z.string().regex(/^[A-Za-z0-9][\w.-]*\/[\w.-]+$/).nullable().default(null),
    // Its config repo's chat template, with the answer opening a think block (install.sh writes the copy,
    // chat_template_open_think.jinja; vllm.js passes it): Flint thinks only when it chooses to, and vLLM's glm47 parser
    // reads an answer with no think block as thinking (an empty reply).
    openThink: z.boolean().default(false),
    minVllm: z.string().regex(/^\d+\.\d+\.\d+$/).nullable().default(null),   // the oldest vLLM that loads it
    sizeGb: z.number().nullable().default(null),       // the download
    weightsGib: z.number().nullable().default(null),   // vLLM's "Model loading took X GiB"; null = its size on disk
    vision: z.boolean().nullable().default(null),      // null = what the checkpoint says (vision_config)
    audio: z.boolean().default(false),                 // hears sound in a chat message (and Qwen3-Omni transcribes)
    alwaysThinks: z.boolean().default(false),          // its template has no thinking switch: the farm's route drops it (litellm.js)
    presencePenalty: z.number().min(-2).max(2).nullable().default(null),   // see external.presencePenalty
    args: z.array(z.string()).default([]),             // this model's `vllm serve` flags (parsers, KV precision)
    catalog: z.string().nullable().default(null),      // its id in src/capacity/catalog.json (memory per person)
    measured: z.string().nullable().default(null),     // its model in src/capacity/measured.json (people at once)
    note: z.string().default(''),
}).strict();

// The library: the three checkpoints the spike measured (docs/spike/RESULTS.md, "Exact install and launch
// commands"), with the flags it ran them with.
// The weights read ahead into memory by threads beside the loader (FARM_START_PLAN step 4, measured 2026-11-24 on
// Qwen3.6, vLLM 0.33.0: 31 → 15 s from a cold disk, the same 12 s warm; in every vLLM the farm ever installed, 0.30.0
// and 0.33.0). ponytail: on the safetensors built-ins under 25 GB only; Qwen3-Omni (70 GB, near a smaller box's memory)
// keeps the default until measured.
const PREFETCH = ['--safetensors-load-strategy', 'prefetch'];
const QWEN36_ARGS = ['--kv-cache-dtype', 'fp8', '--enable-prefix-caching', '--mamba-cache-mode', 'align',
    '--reasoning-parser', 'qwen3', '--enable-auto-tool-choice', '--tool-call-parser', 'qwen3_xml', ...PREFETCH];
// Qwen3.8 drafts 3 tokens ahead with the checkpoint's own MTP layer (VLLM_DRAFT_PLAN, owner 2026-11-18): twice the speed
// alone and for 30 people at once, the same answers, a fifth to a third fewer people in the pool (vllm.js facts()).
// Probabilistic drafts: HyperQwen's issue #73 measured greedy, vLLM's default, as the wrong one for sampled answers.
// Its recurrent state in 16 bits, not 32 (QWEN38_FP16_STATE_PLAN, owner 2026-11-19/20; measured 2026-11-20 on the PRO
// 6000, 50 GiB, 32k): vLLM counts 31.95 conversations instead of 24.69, 30 people ~28k deep pass (2.5 s, 50.9 tok/s)
// where they failed, people at once 24 → ≥ 32, the long-text check unchanged (20/20 at ~28k). Not Qwen3.6: with
// drafting it failed 30 people ~50k deep twice (2026-11-19).
const QWEN38_ARGS = ['--kv-cache-dtype', 'fp8_e4m3', '--enable-prefix-caching', '--mamba-cache-mode', 'align',
    '--mamba-ssm-cache-dtype', 'float16',
    '--reasoning-parser', 'qwen3', '--enable-auto-tool-choice', '--tool-call-parser', 'qwen3_coder',
    '--speculative-config', '{"method":"mtp","num_speculative_tokens":3,"draft_sample_method":"probabilistic"}', ...PREFETCH];
// Gemma 4 (vLLM's own recipe, docs.vllm.ai Google/Gemma4): its thinking and tool-call parsers. The checkpoint's
// chat template handles tools, so no --chat-template (the recipe's is an older copy of the same).
const GEMMA4_ARGS = ['--kv-cache-dtype', 'fp8', '--enable-prefix-caching',
    '--reasoning-parser', 'gemma4', '--enable-auto-tool-choice', '--tool-call-parser', 'gemma4', ...PREFETCH];
// Qwen3-Omni: vLLM serves its thinker (text out; the talker that speaks is not served). Qwen publishes it only in
// BF16 (70 GB), so vLLM quantizes the weights to FP8 as it loads them. Its tools are Hermes-style <tool_call> tags.
// Sampling: Qwen's own vLLM example (temperature 0.6, top_p 0.95, top_k 20); the checkpoint sets none for the thinker.
const OMNI_ARGS = ['--quantization', 'fp8', '--kv-cache-dtype', 'fp8', '--enable-prefix-caching',
    '--enable-auto-tool-choice', '--tool-call-parser', 'hermes',
    '--override-generation-config', '{"temperature":0.6,"top_p":0.95,"top_k":20}'];
// What a chat message may carry, for the two that hear sound: 4 pictures, 1 sound, no video (vLLM's recipe; it keeps
// room for the largest message it allows, and no LlmOnLan surface sends video).
const MM_LIMIT = ['--limit-mm-per-prompt', '{"image":4,"audio":1,"video":0}'];
// Every model of the list sees pictures (the owner, 2026-12-18: "We should definitely have vision whatever the model",
// then "1, yes remove the blind models"): Nemotron 3.5 Lightning and Flint left it that day (DECISIONS), and a list a
// farm saved drops any entry marked `vision: false` (VllmSchema's transform). Their measurements stay in the capacity
// catalog and RESULTS.
const VLLM_LIBRARY = [
    {
        id: 'qwen3.6-35b-a3b', label: 'Qwen3.6 35B-A3B · NVFP4', repo: 'nvidia/Qwen3.6-35B-A3B-NVFP4',
        sizeGb: 23.4, weightsGib: 20.37, vision: true, presencePenalty: 1.5, args: QWEN36_ARGS,
        catalog: 'qwen3.6-35b-a3b', measured: 'qwen36',
        note: 'Default. Sees images. Measured: 24 people at 128k and 48 at 64k on an RTX PRO 6000, 8 at 64k on a DGX Spark.',
    },
    {
        id: 'qwen3.8-27b-nvfp4', label: 'Qwen3.8 27B · NVFP4', repo: 'nvidia/Qwen3.8-27B-NVFP4',
        sizeGb: 21.9, weightsGib: 20.7, vision: true, presencePenalty: null, args: QWEN38_ARGS,
        catalog: 'qwen3.8-27b', measured: 'qwen38',
        note: 'Drafts ahead and keeps its state in 16 bits: about 155 tok/s alone and 124 each for 30 people on an RTX PRO 6000; with everyone deep in a conversation, 32 people at 32k, 21 at 64k and 11 at 128k passed. Too slow on a DGX Spark.',
    },
    {
        id: 'gemma-4-12b', label: 'Gemma 4 12B · NVFP4', repo: 'unsloth/gemma-4-12b-it-NVFP4',
        sizeGb: 9.3, weightsGib: 9.25, vision: true, audio: true, presencePenalty: null, args: [...GEMMA4_ARGS, ...MM_LIMIT],
        catalog: 'gemma-4-12b', measured: 'gemma4',
        note: 'Google’s Gemma 4 12B, the model that reads scanned pages on Ollama while vLLM serves. Sees images and hears sound in a message. Measured: 16 people at 32k, 8 at 64k on an RTX PRO 6000.',
    },
    {
        id: 'qwen3-omni-30b-a3b', label: 'Qwen3-Omni 30B-A3B · FP8', repo: 'Qwen/Qwen3-Omni-30B-A3B-Instruct',
        sizeGb: 70.5, weightsGib: 30.91, vision: true, audio: true, presencePenalty: null, args: [...OMNI_ARGS, ...MM_LIMIT],
        catalog: 'qwen3-omni-30b-a3b', measured: 'omni',
        note: 'Sees images, hears sound in a message and writes down speech; answers in text only. Measured: 20 people at 32k, 10 at 64k on an RTX PRO 6000 (its memory is the limit). A 70 GB download.',
    },
    // Owner 2026-11-09: the coding agent's model, in Flint's place (docs/spike/RESULTS.md "Model trials", 2026-11-06). NVIDIA's own
    // NVFP4, the Gemma 4 flags; no audio tower, unlike the 12B.
    {
        id: 'gemma-4-26b', label: 'Gemma 4 26B-A4B · NVFP4', repo: 'nvidia/Gemma-4-26B-A4B-NVFP4',
        sizeGb: 18.8, weightsGib: 18.13, vision: true, presencePenalty: null, args: [...GEMMA4_ARGS, ...MM_LIMIT],
        catalog: 'gemma-4-26b-a4b', measured: 'gemma426',
        note: 'Google’s Gemma 4 26B, for the coding agent: 12 of 15 of LOL Vibe’s agent tasks. Sees images. Measured: 40 people at 32k, 20 at 64k on an RTX PRO 6000 (its memory is the limit).',
    },
];

const VllmSchema = z.object({
    // Serves when true, unless an external server does (litellm.js engineOf: external > vllm > llama.cpp > Ollama).
    enabled: z.boolean().default(false),
    // Where vLLM lives, a Linux path ("~" allowed, no ".."): its venv, the weights (hf/), logs/ and run/. null = the
    // first install found (~/lol-vllm, then ~/lol-spike), else ~/lol-vllm; the absolute path is written here
    // after an install or a take-over.
    root: z.string().regex(/^(~|(\/[\w.-]+)+|~(\/[\w.-]+)+)$/).refine((p) => !/(^|\/)\.\.?(\/|$)/.test(p), 'no . or .. in the path')
        .nullable().default(null),
    distro: z.string().regex(/^[\w.-]+$/).nullable().default(null),   // Windows: the WSL distribution; null = WSL's default
    port: z.number().int().positive().max(65535).default(8100),       // serve.sh's relay on 127.0.0.1 (LOL_VLLM_PORT)
    alias: z.string().default(DEFAULT_ALIAS),         // the name people see
    model: z.string().default('qwen3.6-35b-a3b'),     // a library id
    // Per person: --max-model-len. 128k (owner 2026-11-19, long chats and documents in Open WebUI; CONTEXT_128K_PLAN): a
    // farm whose file does not name it follows this default; a farm whose file does keeps its number until Balanced
    // (presets.js, which takes this default) is applied.
    contextLength: z.number().int().min(4096).default(131072),
    parallel: z.union([z.literal('auto'), z.number().int().min(1).max(512)]).default('auto'),     // people at once (seats)
    // vLLM's own cap on requests at once (--max-num-seqs); auto = min(512, max(32, the power of 2 at or above 2 x seats)).
    maxNumSeqs: z.union([z.literal('auto'), z.number().int().min(1).max(1024)]).default('auto'),
    // GPU memory for conversations (--kv-cache-memory-bytes = GiB x 2^30); auto = what is free at the start, less
    // the model, ocrReserveGib and a margin (vllm.js poolGib). Never --gpu-memory-utilization to size it: a fraction of
    // the TOTAL memory, and its start-up profiler aborts when Ollama loads beside it (unified memory gets one as a
    // start gate only: vllm.js UNIFIED_UTIL).
    kvCacheGib: z.union([z.literal('auto'), z.number().min(1)]).default('auto'),
    ocrReserveGib: z.number().min(0).default(9),      // kept for document reading (Ollama) when OCR is on
    marginPct: z.number().min(0).max(30).default(8),  // of the GPU's memory, kept free
    // serve.sh's memory guard (LOL_VLLM_MIN_FREE_GB): stop vLLM below this many GB of system memory. auto = 8 where
    // the GPU shares the system memory (DGX Spark: an out-of-memory there latches its clock), else off. 0 = off.
    minFreeGb: z.union([z.literal('auto'), z.number().int().min(0)]).default('auto'),
    version: z.string().default('0.33.0'),            // the vLLM install.sh installs, measured in docs/spike/RESULTS.md (0.33.0: 2026-11-02)
    extraArgs: z.array(z.string()).default([]),       // appended last; a take-over keeps unknown running flags here
    library: z.array(VllmModelSchema).default(VLLM_LIBRARY),
    // The built-in models the operator removed from the list. A list saved by an Add, a Remove or a take-over keeps
    // the built-ins it had then; a model added to VLLM_LIBRARY in a later version joins it, unless its id is here.
    removed: z.array(z.string()).default([]),
}).strict().transform((v) => ({
    ...v,
    // A built-in in a saved list runs with this version's flags (its id and repo are the built-in's: nothing else sets
    // them, a take-over included): its measured seats were measured with them (2026-11-21: Qwen3.8's 32 at 32k need
    // its drafting and 16-bit state; a list saved before night n° 10 had neither, and 32 failed there). Its note is this
    // version's too: the panel says it, and nothing but a release writes it (review 2026-12-04: three notes had gone stale).
    // A model marked blind leaves a saved list too (the owner, 2026-12-18: every model sees pictures); a built-in takes the
    // built-in's vision first (all see), so only a retired one or one an old version saved blind goes. A farm whose `model`
    // was one gets planFor's "not in the vLLM list: pick one there", never a silent switch.
    library: (() => {
        const kept = v.library.map((e) => {
            const b = VLLM_LIBRARY.find((x) => x.id === e.id && x.repo === e.repo);
            return b ? { ...e, args: [...b.args], note: b.note, vision: b.vision } : e;
        }).filter((e) => e.vision !== false);
        return [...kept, ...VLLM_LIBRARY.filter((e) => !v.removed.includes(e.id) && !kept.some((x) => x.id === e.id)).map((e) => VllmModelSchema.parse(e))];
    })(),
}));

const WebsearchSchema = z.object({
    // One shared SearXNG metasearch instance on this box; clients discover it via
    // the beacon (snapshot.searxngUrl) and OWUI uses it for per-message web search.
    // `lol up` installs it on first run (source tarball + its own venv under
    // .searxng/). ON BY DEFAULT — a fresh farm gets web search automatically (set
    // enabled:false to opt out). The install is small; failure is non-fatal.
    enabled: z.boolean().default(true),
    port: z.number().int().positive().default(8888),
}).strict();

const TtsSchema = z.object({
    // One shared Kokoro-82M neural TTS on this box; clients discover it via the
    // beacon (snapshot.ttsUrl) and OWUI uses it for read-aloud / voice output.
    // `lol up` installs it on first run (own venv + GPU-agnostic torch under
    // .kokoro/). Heavy install (multi-GB torch) — off by default.
    enabled: z.boolean().default(false),
    port: z.number().int().positive().default(8880),   // Kokoro-FastAPI default
    voice: z.string().default('af_heart'),             // OWUI AUDIO_TTS_VOICE
    model: z.string().default('kokoro'),               // OWUI AUDIO_TTS_MODEL
}).strict();

// Classify (docs/archive/plans/ECOSYSTEM_PLAN.md v2 §3.2): the Laya decision model for the Computer's Classify box,
// CPU-first. OFF by default: it costs ~0.9 GB of torch + ~0.8 GB of weights and shares the CPU with
// everything else on the box — measure `lol bench` with it busy before turning it on for a class.
const ClassifySchema = z.object({
    enabled: z.boolean().default(false),
    port: z.number().int().positive().default(8891),
    threads: z.number().int().min(1).max(64).default(4),     // torch CPU threads (the cap)
    maxItems: z.number().int().min(1).max(1000).default(200), // items per call
}).strict();

// Speech to text (docs/archive/plans/ECOSYSTEM_PLAN.md v2 §3.3; src/stt.js): faster-whisper for the Computer's Sound box in
// Listen mode and for Open WebUI's microphone and Call mode on the laptops. OFF by default. 'auto' = the NVIDIA GPU
// with Whisper large-v3-turbo when this computer has one, else the CPU with "small" (owner, 2026-10-09).
const SttSchema = z.object({
    enabled: z.boolean().default(false),
    port: z.number().int().positive().default(8892),
    device: z.enum(['auto', 'cuda', 'cpu']).default('auto'),
    model: z.string().default('auto'),                     // 'auto', or a faster-whisper size: tiny|base|small|medium|large-v3-turbo|…
    threads: z.number().int().min(1).max(64).default(4),
    maxMb: z.number().int().min(1).max(100).default(25),   // the Sound box's own cap
}).strict();

// The SVG tracer (docs/plans/SVG_TRACE_PLAN.md; src/svg.js): Unlimited-SVG on its own vLLM instance in WSL, for the
// Computer's Trace box. OFF by default; ~10 GB of GPU memory while on.
const SvgSchema = z.object({
    enabled: z.boolean().default(false),
    port: z.number().int().positive().max(65535).default(8895),       // the gate, where the plugins bind (plugin key)
    vllmPort: z.number().int().positive().max(65535).default(8101),   // its vLLM's relay, on 127.0.0.1 only
}).strict();

// Document search (owner, 2026-10-08; src/embed.js): the laptops' Open WebUI sends document text here to be turned
// into vectors (EmbeddingGemma 2 on llama-server) and keeps the vectors; the farm keeps nothing. 'auto' (the default)
// = on when this computer has an NVIDIA GPU and can run it (it holds ~1.2 GB of the GPU), else off.
const EmbedSchema = z.object({
    enabled: z.union([z.literal('auto'), z.boolean()]).default('auto'),
    port: z.number().int().positive().max(65535).default(8894),
}).strict();

// The message bus (docs/archive/plans/ECOSYSTEM_PLAN.md §8d, P3b; src/bus.js): an MQTT broker, a WebSocket hub and an
// OSC relay on one topic space, so boards and Computers on the LAN meet at the farm. Node only, nothing to
// install. OFF by default: it opens three more ports on the LAN (keyed by the farm password when one is set).
const BusSchema = z.object({
    enabled: z.boolean().default(false),
    mqttPort: z.number().int().positive().max(65535).default(1883),
    wsPort: z.number().int().positive().max(65535).default(8893),
    oscPort: z.number().int().positive().max(65535).default(9001),   // UDP
}).strict();

// ComfyQ's machines on the network (docs/plans/COMFYQ_PLAN.md step 1; src/comfyq.js): the farm listens to their own
// announcements (UDP 41999, ComfyQ's port) and lists them. OFF by default: one more port listened on. `hosts`: addresses
// added by hand ("host" or "host:port"), for a machine whose announcements do not reach this farm (another subnet).
const ComfyqSchema = z.object({
    enabled: z.boolean().default(false),
    hosts: z.array(z.string().regex(/^[a-z0-9](?:[a-z0-9.-]{0,251}[a-z0-9])?(?::\d{1,5})?$/i)).max(32).default([]),
}).strict();

const OcrSchema = z.object({
    // One shared "lol-extract" document-extraction service on this box; clients
    // discover it via the beacon (snapshot.extract) and OWUI uses it as its
    // CONTENT_EXTRACTION_ENGINE=external loader — so every uploaded image / scanned
    // PDF is OCR'd (RAG-searchable AND transcribable) with zero client setup. `lol
    // up` installs it on first run (own venv under .extract/, torch-free). ON by
    // default (owner call 2026-07-05 after rig testing — document upload is a core
    // workshop flow); it reroutes ALL of OWUI's document ingestion through the
    // farm, so set enabled:false to opt a box out.
    enabled: z.boolean().default(true),
    port: z.number().int().positive().default(8890),
    // Vision model Ollama-OCR drives (a real Ollama tag, e.g. gemma4:12b). Omit to
    // auto-use the farm's served default vision model (see resolveOcrModel in up.js).
    model: z.string().optional(),
    // Ollama-OCR output format for the vision path.
    format: z.enum(['markdown', 'text', 'json', 'structured', 'key_value', 'table']).default('markdown'),
    // PDF handling: auto = text layer when present, else vision-OCR the page image;
    // vision = always OCR every page; text = never OCR (embedded text only).
    pdfEngine: z.enum(['auto', 'vision', 'text']).default('auto'),
    // Ollama-OCR's cv2 binarization. Off by default — a raw image usually reads
    // better on a vision LLM than a harshly thresholded one.
    preprocess: z.boolean().default(false),
    // Route non-image docs through Docling for richer office/table fidelity. Heavy
    // install (torch + models, multi-GB), so off by default — the light extractors
    // (PyMuPDF/python-docx) cover pdf/docx/text without it.
    docling: z.boolean().default(false),
}).strict();

const AdminSchema = z.object({
    // Shared secret for the live control API (start/stop models, toggle plugins) that
    // the farm-served admin page at http://<box>:<httpPort>/lol/admin uses. null → `lol
    // up` generates an ephemeral token each run and prints it (paste it into the page).
    // Read-only GET /lol/self + the admin page HTML (GET /lol/admin) stay open; every other
    // /lol/admin/* route (state, the vLLM log, every control) requires `Authorization: Bearer
    // <token>` (selfServer.js authOk).
    token: z.string().nullable().default(null),
}).strict();

// The preset the farm was last set up with from the panel (owner, 2026-10-27; src/presets.js): its id and what it
// applied (engine, model, context, people at once, GPU memory, each plugin), so the panel can say when a setting was
// changed by hand since. null = none applied: the panel marks Balanced when the settings are its picks. Written by the
// panel only. A farm before this key (farm-v0.0.49 and older) refuses a file that has it.
const Setting = z.union([z.literal('auto'), z.number()]).nullable();
const PresetSchema = z.object({
    id: z.enum(['balanced', 'rag', 'vibe', 'computer']),
    applied: z.object({
        engine: z.string(), model: z.string().nullable(), context: Setting, people: Setting, memory: Setting,
        plugins: z.record(z.boolean()),
    }).strict().nullable().default(null),
}).strict();

// The start chosen under Get started (STARTING_PRESETS_PLAN, 2026-12-31; src/starts.js), remembered beside `preset`, which
// is the use. Written by the panel only; a farm before this key refuses a file that has it.
const StartSchema = z.object({ id: z.enum(['general', 'code', 'fast']), engine: z.enum(['basalt', 'strata', 'ollama']) }).strict();

const LiteLLMSchema = z.object({
    // How to invoke LiteLLM. Default assumes `litellm` is on PATH; operators who
    // installed it into a venv point this at that venv's litellm[.exe].
    command: z.string().default('litellm'),
    extraArgs: z.array(z.string()).default([]),
    // model prefix: ollama_chat (chat-templated, recommended) | ollama (raw)
    provider: z.enum(['ollama_chat', 'ollama']).default('ollama_chat'),
}).strict();

const ConfigSchema = z.object({
    name: z.string().default('LlmOnLan Farm'),
    beacon: BeaconSchema.default({}),
    proxy: ProxySchema.default({}),
    // What this farm SERVES. Everything here becomes a LiteLLM deployment and is
    // advertised to clients, so a client CAN select it — and on a single-GPU box
    // selecting a second model evicts the first. That makes this list a farm-admin
    // decision and never a client one: whatever is listed here, any client can cause
    // to load. Keep it to ONE model unless the box genuinely has VRAM for more.
    //
    // The admin panel mutates this at runtime (startModel/stopModel regenerate the
    // routing and warm/evict), which is the supported way to change what runs. For
    // models kept ready but deliberately NOT served, see `preinstall` below.
    //
    // The default (owner 2026-11-10: "documents, describe an image, code a little; GPUs of 24 GB and above"; the
    // presets' Balanced): Gemma 4 26B-A4B, Ollama's Q4_K_M. Measured on Ollama 0.33.0 (the Farm app's pin then) behind a
    // farm, 2026-11-10 (docs/spike/RESULTS.md "Ollama's default"): 28/28 on the spike's check with thinking on AND off
    // (Gemma 4 12B, the default until then: 22 and 26), a picture read right, answers out of a 39k-token document sent
    // whole; GPU memory with its two seats 20.6 GiB at 32k each, 22.0 at 64k, 24.8 at 128k (its long-range layers
    // share one cache), so a 24 GB card holds two people at about 48k each with the farm's 8 % margin.
    models: z.array(ModelSchema).min(1).default([
        { id: 'gemma4:26b', default: true },
    ]),

    // Models to DOWNLOAD but NOT serve. `lol install` and `lol up` pull and derive
    // these exactly like served ones, so they sit on disk ready to start — but they
    // get no LiteLLM deployment and are absent from the discovery snapshot, so no
    // client can see or select one, and therefore no client can trigger a model swap
    // on the farm. Starting one is the farm admin's call, from the admin panel (which
    // lists everything installed on the host); startModel picks the full definition up
    // from here, so alias/vision/params survive rather than degrading to a bare id.
    //
    // The default entry: Gemma 4 12B, which reads scanned pages while the farm's vLLM serves (up.js OCR_BESIDE, in
    // the 9 GB vllm.ocrReserveGib keeps for it), so a farm that later turns vLLM on still reads documents. It
    // replaced (2026-11-10) a Qwen3.8-27B UD-IQ2_XXS staged for the 12 GB cards, which are no longer a target.
    preinstall: z.array(ModelSchema).default([
        { id: 'gemma4:12b' },
    ]),
    ollama: OllamaSchema.default({}),
    llamacpp: LlamacppWithNotes.default({}),
    // Route to an OpenAI-compatible server we do NOT run (SGLang, TensorRT-LLM, another machine). Outranks
    // every engine when enabled — see ExternalSchema.
    external: ExternalSchema.default({}),
    vllm: VllmSchema.default({}),
    litellm: LiteLLMSchema.default({}),
    websearch: WebsearchSchema.default({}),
    tts: TtsSchema.default({}),
    classify: ClassifySchema.default({}),
    stt: SttSchema.default({}),
    svg: SvgSchema.default({}),
    bus: BusSchema.default({}),
    comfyq: ComfyqSchema.default({}),
    ocr: OcrSchema.default({}),
    embed: EmbedSchema.default({}),
    storage: StorageSchema.default({}),
    admin: AdminSchema.default({}),
    // Coordinator mode: aggregate LAN peer farms into one balanced endpoint that
    // clients prefer. Also settable per-run via `lol up --coordinator`.
    coordinator: z.boolean().default(false),
    // Stable model alias: expose ONE fixed model id to clients regardless of which
    // Ollama model is served behind it. Switching the served model (via the picker)
    // then never breaks an existing OWUI chat, which is pinned to the model id.
    // null/empty = off (clients see the real model names). Settable per-run via
    // `lol up --alias <name>`. The alias is backed by the DEFAULT picked model.
    modelAlias: z.string().nullable().default(null),
    // Client-side plugins (e.g. "blender") the farm RECOMMENDS to connected clients —
    // the farm can't run a per-client plugin, only advertise it; each client auto-applies
    // what it can. Set live via the admin panel (control.recommendClientPlugin).
    recommendedClientPlugins: z.array(z.string()).default([]),
    preset: PresetSchema.nullable().default(null),
    start: StartSchema.nullable().default(null),
}).strict();

// ---- defaults --------------------------------------------------------------

function defaultConfig() {
    // Parse {} through the schema so every default is materialized exactly once.
    return ConfigSchema.parse({});
}

// ---- io --------------------------------------------------------------------

// Search order for the config: an explicit path, then $CWD, then the farm dir.
function resolveConfigPath(explicit) {
    if (explicit) return path.resolve(explicit);
    const cwd = path.join(process.cwd(), CONFIG_FILENAME);
    if (fs.existsSync(cwd)) return cwd;
    const farmDir = path.join(__dirname, '..', CONFIG_FILENAME);
    if (fs.existsSync(farmDir)) return farmDir;
    return cwd; // canonical location for `lol init` to create
}

function configExists(explicit) {
    return fs.existsSync(resolveConfigPath(explicit));
}

// Load + validate. Throws a friendly Error if missing or invalid.
function loadConfig(explicit) {
    const p = resolveConfigPath(explicit);
    if (!fs.existsSync(p)) {
        const err = new Error(`No ${CONFIG_FILENAME} found (looked at ${p}). Run \`lol init\` to scaffold one.`);
        err.code = 'NO_CONFIG';
        throw err;
    }
    let raw;
    try {
        raw = JSON.parse(fs.readFileSync(p, 'utf8'));
    } catch (e) {
        const err = new Error(`${CONFIG_FILENAME} is not valid JSON: ${e.message}`);
        err.code = 'BAD_JSON';
        throw err;
    }
    const parsed = ConfigSchema.safeParse(raw);
    if (!parsed.success) {
        const issues = parsed.error.issues.map(i => `  • ${i.path.join('.') || '(root)'}: ${i.message}`).join('\n');
        const err = new Error(`${CONFIG_FILENAME} failed validation:\n${issues}`);
        err.code = 'BAD_CONFIG';
        throw err;
    }
    // Where the farm's model files are (storage.dir): every command that loads the config uses the same folders.
    require('./storage').useStorage(parsed.data);
    return { config: parsed.data, path: p };
}

function writeConfig(p, config) {
    fs.writeFileSync(p, JSON.stringify(config, null, 2) + '\n', 'utf8');
}

module.exports = {
    CONFIG_FILENAME,
    DEFAULT_ALIAS,
    VLLM_LIBRARY,   // vllm.js gives a model the operator adds the flags of its measured family
    ConfigSchema,
    defaultConfig,
    resolveConfigPath,
    configExists,
    loadConfig,
    writeConfig,
};
