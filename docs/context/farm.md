# The farm: the `lol` CLI, its engines, panel, presets, storage and plugins

> Moved verbatim from CLAUDE.md on 2026-11-12 (the split into context modules). It describes `main` unless a line
> names a release or says *not released yet*. Keep it true: a change to the code it describes changes this file in the same commit.

- **`farm/`** — the `lol` CLI (verified end-to-end: `lol up` → real `/v1/chat/completions`; status/down;
  beacon + `/lol/self`). **Four engines behind one LiteLLM endpoint, exactly one serving at a time**
  (owner decisions 2026-08-26/27, 09-07, 10-07), resolved by `engineOf` (`litellm.js`: external > vllm > llama.cpp >
  Ollama); the panel switches between Ollama, llama.cpp, vLLM and, on a Blackwell farm, Basalt, or, for a few people on
  Windows with an NVIDIA card, Strata (since farm-v0.0.73):
  - **Ollama — the default.** Serves the `models` catalog, default **`gemma4:26b`** since 2026-11-10 (farm-v0.0.53;
    owner: "documents, describe an image, code a little; GPUs of 24 GB and above"): Gemma 4 26B-A4B Q4_K_M, vision-native
    and also the OCR model, measured on Ollama 0.33.0 at 28/28 on the spike's check with thinking on and off, 14/15 with
    the coding agent, two people at about 48k each on a 24 GB card (20.6 GiB at 32k each, 22.0 at 64k, 24.8 at 128k);
    `gemma4:12b` until then, for 12 GB cards (22/28 with thinking on). `preinstall` holds `gemma4:12b`, never served: it
    reads scanned pages beside vLLM (`OCR_BESIDE`). **The Farm app's first setup picks by the computer** (2026-12-30, not
    released yet; [FIRST_SETUP_PLAN](../plans/FIRST_SETUP_PLAN.md)): `src/firstModel.js` holds the one table (`qwen4:35b-a3b` from
    48 GB of graphics memory, `gemma4:26b` from 24, `gemma4:12b` from 12, else `gemma4:e4b`; two thirds of a Mac's
    or a Spark's shared memory; an AMD or Intel card counts as none) and the screen's sentences; `installer.ts` `scanSetup`
    adds the disk, the download and the farm's own model on a wizard run again, `measureDownload` the time (at most 3 s and
    64 MB of a model file from Ollama's registry, thrown away), `runSetup` refuses a disk too small before any download and
    writes the chosen model, with `preinstall: []` beside the 12B and the E4B, which read the pages themselves. **Where Basalt or Strata can run a start**
    (*Get started*, below; `starts.js` `anyStart`), the first choice is `gemma4:e4b` whatever the card, and the screen says the panel offers a
    stronger model next; the other models stay under *Choose another model* (2026-12-31). The CLI's
    default is unchanged. `ollama.contextLength:
    'auto'` (**with today's Ollama it takes the model's maximum for Gemma 4, whatever the card**: `/api/ps` does not count the weights of a model that comes with a draft model; the others tried, Qwen4, Qwen3 and Gemma 3, are counted. Found on 2027-01-02, not corrected yet, branch `auto-context`; a size set by hand is right) MEASURES the largest `num_ctx` that stays fully in VRAM: loads the default at 16k and 32k, takes
    the per-token slope from `/api/ps`, aims at min(model native max, VRAM − max(1 GB, 8%)) and verifies with one more
    load (one halving then 16k if that spills; 8k/4k if even 16k spills). A 32k that spills keeps 16k; an aim of exactly
    32k needs no third load; with the VRAM unknown it skips 32k and verifies the native max (`up.js` `resolveOllamaContext`). The verdict caches per (model, VRAM,
    numParallel, kvCacheType, and whether document search, speech to text on the GPU and the SVG tracer run beside it). Per-arch KV math is deliberately NOT used (Gemma's sliding window makes it
    wildly over-estimate). It is applied as per-deployment `num_ctx` in the generated routing (+ the
    `OLLAMA_CONTEXT_LENGTH` seed). `kvCacheType` q8_0 and `numParallel` 2 only apply to an Ollama the farm
    starts; otherwise the panel flags capacity as unverified. Routed `keep_alive` MUST be a number — the
    string `'-1'` is refused by Ollama (`time: missing unit in duration`), hence `keepAliveValue()`.
    A model takes images (LiteLLM's `supports_vision`, which LOL Vibe and the Computer read: they refuse to send a
    picture to a model flagged blind; LiteLLM 1.106.9 itself passes the picture either way, measured 2026-11-26; the pin is 1.108.19 since 2026-12-01, not re-measured) when its entry says
    `vision`, else when the farm's Ollama says so (`/api/show` `capabilities`, learned before each routing write that
    starts LiteLLM: `up.js` `learnVision`, since 2026-11-26, D-F4), else by its name (`litellm.js` `VISION_MODEL_RX`).
  - **llama.cpp — opt-in (`llamacpp.enabled`), the speed pick.** `llama-server` build **b13368** (official
    ggml-org, v1.2.0, Windows zips on CUDA 13.5; since 2026-12-18, night n° 38, released in farm-v0.0.67 the same day: it serves Qwen4's
    GGUF, which b12774 refuses; b12774 from 2026-12-01 (farm-v0.0.57), b12377 from 2026-11-14, b11836 from 2026-10-23: ≥ b11454 for EmbeddingGemma 2, ≥ b11769 for the
    non-streaming cancel fix, ≥ b11803 for Flint, not served by default; it refuses `--mlock`,
    `--mmap`, `--direct-io`, `--tensor-read-lazy` in `extraArgs`) serves ONE
    `.gguf` (`llamacpp.model`, default Unsloth Qwen3.8-27B-UD-IQ2_S) as `llamacpp.alias` (`assistant`).
    `contextLength: 'auto'` = min(native max, VRAM budget), both read from the real files (`gguf.js`).
    With `llamacpp.mtp` on, the budget counts the draft head's own memory, about 0.4 GB + 0.32 GB a slot + 0.08 GB per 16k (`perf.js`
    `DRAFT_*`, measured on Ternary Bonsai 2.5 27B 2026-11-27; BONSAI_DEFAULT_PLAN step 3). Bonsai is in the library,
    not the default (it waits on a 12 GB card's test).
    `kvUnified` (default true) = one KV pool shared by the `parallel` slots: a person alone gets the whole
    window, and `backend.contextPerSlot` advertises the ctx ÷ slots floor (`kvUnified:false` = the hard
    split, `--ctx-size 16384 --parallel 2` → 8192 each). `mtp` defaults false (Unsloth strips the MTP head
    below UD-Q2_K_XL and llama-server then refuses to start). Prebuilts: win-x64 (ggml-org, CUDA) and
    linux-arm64/DGX Spark (our `build-llamacpp-arm64.yml` → the `llamacpp-<build>` prerelease, fetched by
    `assetsFor()`; it runs on a push to `main` that changes `farm/src/llamacpp.js` or the workflow, as a pin bump does, so at a bump run it first on the `night` branch,
    `gh workflow run build-llamacpp-arm64.yml --ref night`, with the owner's yes for that run (it publishes a
    prerelease): b12774's first build failed at release time, on a header ggml-cuda now includes, `nvml.h`, 2026-12-01;
    b13368's ran 2026-12-18 on the owner's yes, green in 12 min, the prerelease `llamacpp-b13368`); anywhere else set `llamacpp.binDir`. If it cannot start (no prebuilt, a failed download
    or load) `lol up` **falls back to Ollama for that run with the reason on the panel** instead of exiting;
    a crash mid-run gets one restart, a second within 5 min falls back too. While llama.cpp serves, NO local
    Ollama deployment is routed or advertised — the catalog is standby inventory (and the OCR vision model,
    which talks raw Ollama).
  - **vLLM — opt-in from the panel (`vllm.enabled`), run BY THE FARM** (owner 2026-10-07, replacing the 2026-09-07
    rule "the farm never installs/starts/restarts an external server" and the 2026-10-06 recipe-plus-autostart;
    [docs/archive/plans/VLLM_MANAGED_PLAN.md](../../docs/archive/plans/VLLM_MANAGED_PLAN.md)). For many people on a big NVIDIA GPU (48 at 64k on the
    PRO 6000): Windows x64 inside WSL2, Linux x64/arm64. **Context per person: 128k by default** (owner 2026-11-19,
    long chats and documents in Open WebUI; [CONTEXT_128K_PLAN](../plans/CONTEXT_128K_PLAN.md), 2026-11-21): a farm whose
    file does not name `vllm.contextLength` (the panel's engine switch writes only `enabled`) follows it when it
    updates; a farm whose file names it (the PRO 6000's 65536) keeps it until Balanced is applied. Automatic seats at
    128k: **24** on the PRO 6000 (vLLM 0.33.0, everyone 120k deep at once, a 50 GiB pool; `docs/spike/explorer/measured-extra.json`,
    which `build_page.js` merges into the generated table by id), 4 on a DGX Spark (vLLM 0.30.0's label, not measured again). `src/vllm.js` (shaped like `llamacpp.js`; pure planning +
    the process half) drives the scripts in `farm/vllm/` (`serve.sh` with the farm's whole argv in
    `LOL_VLLM_ARGS_B64`, `stop.sh`, `install.sh`, the read-only `status.sh`; on Windows through `wsl.exe` with a
    timeout on every call; `serve.sh` gives every root but production's `~/lol-vllm` its own FlashInfer kernel folder,
    `FLASHINFER_WORKSPACE_BASE=<root>`: a trial root sharing production's made its next start rebuild them, ~3 min,
    2026-11-23). The panel installs it (the **download slot**: outside the job slot and `serialize`,
    never `busy`, resumable), installs **vLLM 0.33.0** (`vllm.version`; branch `vllm-033`, 2026-11-02: the five models
    below checked on it, Qwen3.6 48 people at 64k every turn against 0.30.0's 32 the same day; an install of another
    version is offered **Update vLLM**, never run by itself, which builds the new version in `.venv-next` and swaps it in
    only once its check passed, so a stopped or failed update leaves the old one serving; it is refused while the
    farm's own vLLM runs, or while a fresh check finds a vLLM running from that folder (the last check's "running" is
    not trusted, 2026-11-14); Update at the same version
    reinstalls into `.venv` itself, a repair). A flag a newer vLLM refuses leaves the command by the installed version
    (`vllm.js` `withoutDropped`: `--mamba-cache-mode` from 0.35.0, which rc0 refuses; night n° 38), in the launch and in
    the adoption check alike, so the built-in entries start on 0.33.0 and after an Update. **What a request may name,
    on vLLM (review 2026-12-21 M5; `vllm.js` `NO_WEB_MEDIA`):** the farm starts every vLLM with
    `--allowed-media-domains lol-no-web-media.invalid`, a name no address has, so a picture, a sound or a video
    reaches the model only inside the request, as Open WebUI and LOL Vibe send them. A request that names a web
    address is refused (a 400, *"The URL must be from one of the allowed domains"*), and a `file:` address is
    refused as before (no `--allowed-local-media-path`). Without the flag vLLM fetched the address itself, from the
    farm's computer, for any laptop the gate let in, and the model answered about what it found (measured on a
    scratch farm, vLLM 0.33.0, with a listener of the session's own; the refusal and a picture inside the request
    still answering, measured the same night). The flag comes before a model's own arguments and the config's
    `vllm.extraArgs`: the domains an `--allowed-media-domains` given there names are allowed (not run). A vLLM
    that already runs without the flag (started by hand, or by a farm from before it) is adopted as it runs; the
    farm's next start of it adds the flag. Basalt has the like since farm-v0.0.65 (`--image-remote-only`, below);
    an Ollama farm did not fetch (LiteLLM 1.108.19 with a stand-in Ollama); llama.cpp b13368 refuses this computer, a
    private address and a `file:` address by itself (*"host is not a public address"*; measured alone, 2026-12-21),
    and **fetches a public one** (measured 2026-12-22, night n° 43: a request through a scratch farm's gate naming a
    picture on GitHub made the farm's llama-server download it, *"downloading image from 'https://…'"*, 52,609
    bytes; 10 MB and 10 s at most, redirects followed by hand with each hop's address checked again, so no way into
    a private address); b13368 has no switch that refuses web pictures (`--media-path`, `--media-allow-private-urls`
    only). **The seat gate refuses such a request before any engine since 2026-12-23** (below, *Seat gate*), for
    every engine; since farm-v0.0.69. Each install and Update also puts in **FlashInfer's precompiled kernels**
    for a compute-capability 12.x card (`install.sh` step `gpu-kernels`, FARM_START step 3, 2026-11-25): the shim
    `flashinfer-jit-cache` and the provider `flashinfer-jit-cache-sm120f`, `--no-deps`, at FlashInfer's own version and
    CUDA label, from FlashInfer's **GitHub release** only (186 MiB, 17 s); a failed download is a line in the log and vLLM
    builds its kernels at the first start as before; another card gets nothing (only sm120f was measured, on the PRO
    6000; FlashInfer says it covers a Spark's 12.1 too, not measured there). A farm
    installed before gets them at its next Update vLLM. It keeps a list of five models (Download / Use this / Remove, and *Add a model* by its Hugging Face name; a Use this while
    vLLM is stopped is saved for the next start, and Start vLLM reloads LiteLLM's routing when it changed, 2026-11-14),
    **every one seeing pictures** (the owner, 2026-12-18: *"remove the blind models"*; Nemotron 3.5 Lightning and Flint
    left that day, a saved list drops any entry marked `vision: false` in `VllmSchema`'s transform, and a farm whose model
    was one gets planFor's *"not in the vLLM list: pick one there"*; `newLibraryEntry` refuses a folder or path the check found blind, and the take-over never marks an entry blind; the capacity page's `unmet` refuses a blind model
    for every use, so no preset or card recommends one):
    the spike's NVFP4 models (Qwen3.6, Qwen3.8) and, since 2026-10-09 (branch `vllm-models`), two that hear sound in a
    chat message (`audio`, the snapshot's `backend.audio`; vLLM's sound extras, `vllm[audio]` in `install.sh`, an
    older install offered Update vLLM): **Gemma 4 12B** (`unsloth/gemma-4-12b-it-NVFP4`, 9.25 GiB, vLLM's
    `gemma4` parsers; 16 people at 32k / 8 at 64k on the PRO 6000, every turn) and **Qwen3-Omni 30B-A3B**
    (`Qwen/Qwen3-Omni-30B-A3B-Instruct`, the thinker only, BF16 made FP8 at load, 30.9 GiB; 20 / 10 people, its memory
    the limit; `install.sh` writes its processor-only template as `chat_template.jinja` for tool calls, and the route
    drops `chat_template_kwargs` for a vLLM model with no thinking parser; vLLM's `/v1/audio/transcriptions` answers
    for it, unrouted); and from 2026-11-02 (branch `vllm-033`) to 2026-12-18 (out with the blind models; what it needed
    stays for a model an operator adds, its tests on a fixture) **Flint 40B-A2.5B** (`RecursiveSI/flint-nvfp4-gguf`: one
    GGUF, `gguf`, whose config and tokenizer come from `configRepo` `RecursiveSI/flint`, only its small files, in
    `<folder>/config`; `minVllm` 0.33.0, refused by the checklist and Use this on an older vLLM; the `glm47` parsers; a bf16
    context only, so 40 people at 32k / 20 at 64k on the PRO 6000, its memory the limit (catalog `flint`, `kv_bf16_only`:
    the measured 50,869 B a token, so Automatic seats 19 at a whole 64k on a 60 GiB pool, fewer on a smaller one); `openThink`: `install.sh` writes
    a copy of its template whose answer opens a think block, else vLLM's `glm47` parser read a direct answer as thinking;
    `alwaysThinks`: the route drops `chat_template_kwargs`, which leaked its `<think>` into titles); and since 2026-11-09 (owner)
    **Gemma 4 26B-A4B** (`nvidia/Gemma-4-26B-A4B-NVFP4`, 18.1 GiB, the Gemma 4 flags, pictures, no audio tower; 40 people at
    32k / 20 at 64k on the PRO 6000, its memory the limit: vLLM pages its sliding-window layers per token, 37,464 B measured
    against the config's 10,240; 12/15 on LOL Vibe's agent tasks, docs/spike/RESULTS.md *Model trials*). Since 2026-11-19
    (night n° 10, [VLLM_DRAFT_PLAN](../plans/VLLM_DRAFT_PLAN.md)) **Qwen3.8 drafts ahead** with its own MTP layer
    (`--speculative-config` method `mtp`, 3 tokens, probabilistic: about twice the speed alone and for 30 people, the same
    quality gate); `vllm.js` `facts()` reads the flag and charges what drafting costs (× (L + 1) / L a token, + 3 state
    pages a draft token, `DRAFT_RUNTIME_GIB` 5.5 beside the weights), a Qwen3.8 folder an operator adds gets no drafting
    (`withoutDraft`), and the snapshot's `backend.mtp` says so; not tested on a Spark. Since 2026-11-21 (night n° 12,
    [QWEN38_FP16_STATE_PLAN](../plans/QWEN38_FP16_STATE_PLAN.md)) it also keeps its **recurrent state in 16 bits**
    (`--mamba-ssm-cache-dtype float16`; vLLM counted 31.95 conversations of 32k on 50 GiB instead of 24.69, 30 people
    ~28k deep pass where they failed, the long-text check unchanged): `facts()` halves the state charge when the flag
    says `float16` or `bfloat16`, and Qwen3.8's 32k label is ≥ 32 (vLLM 0.33.0, `measured-extra.json`), so Automatic
    seats 32 at 32k. Qwen3.6 keeps 32 bits (with the flag and drafting it failed 30 people ~50k deep). Qwen3.8 holds Automatic's
    seats deeper too, in a chat's shape (appended turns): 21 people ~50k deep at 64k and 11 ~100k deep at 128k passed
    (2026-11-24, review n° 15); the 2026-11-20 failure of 20 at 64k was the bench's question replaced each turn, which
    empties its prefix cache (as a Regenerate would). A list saved before
    a version added models gets them at the next start, except the ids in `vllm.removed` (a Remove of a built-in), and
    its built-ins run with this version's flags (`config.js`, 2026-11-21: their measured seats were measured with them)
    and show this version's note (review 2026-12-04: three notes had gone stale; llama.cpp's saved library too, a
    built-in matched by id and link, `LlamacppWithNotes`, though a built-in added after its save never joins it);
    the safetensors built-ins under 25 GB read their weights with `--safetensors-load-strategy prefetch` (FARM_START step 4:
    Qwen3.6's 31 s → 15 s from a cold disk; not Qwen3-Omni, 70 GB, nor Flint's GGUF), a flag `flagMap` leaves out of
    every comparison, so a vLLM started without it is kept, not restarted;
    a Qwen3.8 the operator adds gets neither drafting nor the 16-bit state (`familyArgs`);
    and sets people at once, context per person and GPU memory for conversations
    (Automatic: measured seats capped by what the pool holds; the pool from free memory less the model, ~4 GB,
    9 GB for OCR, document search's 1.5 GB, speech to text's 2 GB on the GPU and the SVG tracer's 10 GB while each is on
    but not running yet (up.js `pluginReserves`) and an 8 % margin, never sized by `--gpu-memory-utilization`;
    on unified memory `--gpu-memory-utilization 0.01` beside it only so vLLM's start gate passes, `UNIFIED_UTIL`, DEVLOG 2026-12-01, farm-v0.0.58) under the one Apply, which dry-runs and
    confirms only a restart. The boot never waits for it, and starts it **before** LiteLLM, the other plugins and the
    panel (FARM_START step 1, 2026-11-25: `up.js` `vllmEarly`, once Ollama, document search and speech to text are up,
    so the GPU holds what it will; on 2026-11-23's boot that is 30.5 s from the launch instead of 44.5 s): the job's
    every outcome waits for the farm to be public (`bootPublic`: the fallback, the proxy and the supervision exist
    then), a boot that gives up stops it (`stopServices`), and a farm with speech output on (Kokoro, on the GPU, not
    reserved) starts it where it always did, once the farm is public. A PLANNED start keeps the farm healthy + `busy`
    "Starting vLLM" and the gate answers 503 `lol_engine_starting` (503 `lol_engine_stopped` while it is stopped:
    2026-11-05, farm-v0.0.52); an unplanned death, Stop and the memory guard
    make it unhealthy. Three missed answers → look; one restart; a second stop in 5 min → Ollama with the reason.
    Stopped on purpose only (`lol down`, Ctrl-C, the Farm app's Quit/Stop, Stop, a switch, a restarting Apply);
    a crash of `lol up` or the Farm app leaves it running and the next `lol up` ADOPTS it when its SETTINGS match
    (D9: Automatic accepts the running value). `<root>/run/managed-by-farm` (serve.sh's marker) makes the old
    launchers no-ops; the orphan rule stops a marked vLLM at boot when another engine is chosen. **Take-over**
    (2026-10-07): a farm whose `external` server is a vLLM on this computer from `farm/vllm` is OFFERED "Let the
    farm run vLLM" (a person clicks; never automatic): `vllm.takeOverPlan` builds the vllm block from what runs
    (other flags in `extraArgs`), `configFile.takeOverFile` copies `lol.config.json.before-managed-vllm` then
    swaps the blocks, the marker is written, the server is adopted and LiteLLM NOT restarted (routing equal apart
    from api_key); Undo until a setting changes or a restart. A farm-v0.0.42 refuses a file with a `vllm` block
    (strict zod). The review fixes (2026-10-08): `lol down` stops only the farm's own vLLM (the one it serves
    with, or one carrying its marker), never an operator's in a folder it downloaded into; the scripts own a pid
    file only when its leader runs from their root (WSL reuses pids after a reboot); a start refuses a port another
    program answers on and counts only once `serve.sh` logged it ready; Ollama never loads beside a vLLM whose stop
    failed (the farm stays on vLLM, stopped); the check needs a C compiler (`build-essential`); Install/Download
    check the disk and leave 10 GB free; the take-over writes llama.cpp off. The leftovers (2026-10-08): a GPU no
    model of the list fits (`vllm.gpuFit`, document reading's 9 GB included: an RTX 4070/4080/4090; without it,
    Gemma 4 12B fits a 24 GB card, and a 16 GB one with document search off too, since 2026-10-09) is said on the
    vLLM section's line before any check, on Windows before anything about WSL, and offered nothing; WSL with no answer at
    boot queues the start (which keeps a server running with these settings, `keepRunning`) instead of Ollama all
    day; Automatic memory waits until freed memory stops rising (`systemInfo.untilSteady`); the runtime file `lol
    down` removed is never written back and a vLLM stopping after it is not restarted; an install's time limit stops
    its whole process group (on Linux `hf` kept downloading). A DGX Spark checklist: HUMAN_TESTS L2 and M2. Tests:
    `farm/test/vllm-lifecycle.js` (`LOL_VLLM_FAKE=1`, `test/fake-vllm` inside WSL, 27 steps; 184 checks passed on 2026-12-01).
  - **external — config file only, for servers the farm cannot run** (SGLang/TensorRT-LLM/another machine/a vLLM
    run by hand; 2026-09-07). The farm never installs/starts/stops it. Its panel section shows only while the file
    holds an `external` block (a developer wrote it; Basalt's and Strata's sections: below); switching away from it works from the panel. Health = `GET
    {baseUrl}/models`: unreachable at boot → fallback; dies later → the farm goes unhealthy and clients fail over.
    `contextLength`/`parallel` are operator DECLARATIONS (no portable endpoint reports them); they size the
    client RAG gate and the seats. Both vLLM routes go through `serverRoute` as LiteLLM `hosted_vllm/`
    (2026-10-05), not `openai/`: the OpenAI SDK's per-chunk work held one LiteLLM core full from ~50 streams.
  - **Basalt — in the external slot, run by the farm, NVIDIA Blackwell only** (since farm-v0.0.64; BASALT_ENGINE_PLAN
    phase 1, the owner 2026-12-16).
    - `external.basalt` `{root, pack, port 8781, kv int8, pleIo ram, cudaBin}`; null keeps an operator-run server
      as above. With it, the farm starts `basalt serve` itself (`src/basalt.js` `basaltArgs`), waits for `/health`
      `loaded` (`--health-loading 503`; the gate answers *starting* meanwhile), and stops it at a switch and at
      `lol down` (`basaltPid`, through `ownRuntime` with its root).
    - **However the farm ends, its engine ends** (2026-12-31; llama.cpp and Strata too). `up.js` `stopEngines` is the one
      place, for Ctrl-C, SIGTERM, LiteLLM's death and a start that gives up. `.lol-runtime.json` names the engine from the
      moment it runs, not only once the farm serves (`recordRuntime`): `lol down` while a model loads ends the engine and
      that start. The record holds `lol up` itself too (`up`): a second `lol up` meanwhile is refused, and a farm whose record
      is gone or another's stops (`recordMine`). It is dropped last (`dropRecord`). A farm that was killed could end
      nothing: the next `lol up`, or the Farm app when it opens (`reapStaleFarm`), ends what the record names (`proc.js`
      `endRecorded`: every `…Pid` in it, so a new service needs no list). On Windows Basalt ends with `lol up` by itself;
      on Linux (a Spark) nothing else ends it, and it kept the card. There `killTree` waits until an engine is gone
      (Basalt takes up to 20 s to leave the card), 30 s at most, then SIGKILL. The test starts a real `lol up` on
      stand-ins (`farm/test/fake-farm.js`).
    - Always: `127.0.0.1`, a key from a file (`farm/.basalt.key`, made at each start, removed at stop, never on the
      command line), `--totals-file none`, `--max-running` = `external.parallel`, kept to 1–64 (`basalt.js`; Basalt's own default is 1), never
      `--debug` or a conversation-cache folder (privacy.md).
    - Always `--image-remote-only` (since farm-v0.0.65, 2026-12-17): LiteLLM forwards every laptop's request from this
      computer, and Basalt lets this computer's requests name any file or web address as a picture or a document;
      farm-v0.0.64 let a `/v1/responses` `file_url` read a file of the farm's disk. Pictures and documents now come
      inline only (`data:`), as Open WebUI and LOL Vibe send them.
    - `external.vision` adds `--vision dynamic` (the encoder borrows cache room only while it reads a picture) and
      LiteLLM's `supports_vision`; off, Basalt refuses a picture (*"started without image input"*).
    - **Context:** Qwen4's own is 1,048,576 tokens, and Basalt's `--max-context` reaches it. The seats share one
      elastic pool, each able to reach the whole window: on the PRO 6000 at 524,288 Basalt granted all 48 and a
      7,646,208-token ceiling (its `/metrics`), the experts moving to RAM past what the free VRAM holds. A 492k-token
      prompt answered its hidden fact with the first token at 21.4 s (2026-12-16, n° 36).
    - **Models, settings, update and restart from the panel** (*since farm-v0.0.68*, 2026-12-22; BASALT_SETTINGS_PLAN and
      the model switch, the owner 2026-12-21): `capacity/basalt.json` `models` is the library (each pack pinned by
      Hub revision and sha256; `engine`: seats per kind of GPU, window, presence penalty, KV format, n-gram table;
      `recommend`: the panel's words; `hidden`: none since 2026-12-21, Glimmer shown with Meta's under-18 line in its `watch`). `basaltSetup.js` `modelBlock`, `modelPack`, `runsModel`,
      `settingsPatch`, `ensureRelease`, `ensurePack` (a file is read twice before it is called wrong and deleted); `up.js` `basaltServeModel` (also Start, for the model it serves
      when Basalt is down), `basaltDownloadModel`, `basaltUpdate`, `basaltSettings`, `applyBasalt` (stop, write, start,
      the proxy's new key; put back on failure; from the stop to the end of the load the gate answers *starting* and the farm stays
      healthy, `engineChanging`, Strata's too: since farm-v0.0.76, before that only from the start of the load), `onBasaltDown` (one restart in 5 minutes, never after `lol down`).
      Routes `/lol/admin/basalt-model`, `basalt-update`, `basalt-settings`. Basalt pinned at **v0.10.0** (min driver
      580). The panel offers *Update Basalt* only when the farm's Basalt is older than the pin, compared as numbers
      (`admin/index.html`, *since farm-v0.0.71*: up to farm-v0.0.70 a newer Basalt, spark-59f9's hand-installed
      v0.11.0, was offered v0.10.0); `--kv` and `--ple-io` passed only when the model has them (both nullable in the config).
    - **Set up from the panel** (since farm-v0.0.66, BASALT_SPARK_PLAN, the owner's yes 2026-12-17; `src/basaltSetup.js`):
      on a Blackwell farm with no Basalt and no developer's external server, **Set up Basalt** is a download job.
      - Basalt's pinned release for this computer (`linux-arm64` on a DGX Spark, `windows-x64`, `linux-x64`):
        v0.10.0 since farm-v0.0.68 (`basaltSetup.js` `VERSION`; v0.8.0 in farm-v0.0.66 and v0.0.67), its
        sha256 pinned from Basalt's minisign-signed `release.json` (the signature checked in the test, where Node has
        BLAKE2b; the Farm app's Electron Node has none).
      - Its Python side: a `.venv` from the farm's own Python 3.12 and pip, with `pyproject.toml`'s nine pins (Basalt's
        README uses `uv sync` for the same pins).
      - A Qwen4 pack at a pinned Hub revision, checked whole: 4-bit on a shared-memory GPU or a card under 80 GB,
        8-bit on 80 GB and more.
      - `basalt doctor`, whose lines are the job's error on a failure.
      - Then the `external` block, switched off: 524,288, vision, `presencePenalty` 1.5; 48 seats on 80 GB, 16
        otherwise (a DGX Spark measured at 16 through its own farm on 2026-12-21, *since farm-v0.0.68*; farm-v0.0.67
        writes 8).
      - Files: `<storage>/basalt` (else `farm/.basalt`, which a Farm app update keeps and the installer leaves out).
      - Measured on this PC (scratch storage, the 8-bit pack hardlinked): the whole job in about a minute, `doctor`
        passed, and the made `.venv` ran Basalt's mock server.
    - **Shared memory (the Spark):** the reserve adds `UNIFIED_SYSTEM_GIB` (8) for the system, and the n-gram table is
      read from disk (`pleIo` `direct`). On Linux, cuBLAS 13's folder goes on `LD_LIBRARY_PATH` when found in
      CUDA_PATH's or `/usr/local/cuda`'s `lib64`.
    - **Blackwell only:** refused on another GPU in one sentence (`detectHardware` reads `compute_cap`). The panel's
      section is called **Basalt** and says *"Basalt runs only on NVIDIA Blackwell GPUs (RTX 50 series, RTX PRO
      Blackwell, DGX Spark)"*, with this computer's GPU.
    - Load and speed come from its Prometheus `/metrics` (asked `Accept: text/plain`: `basaltSample`). A person's
      speed is the generated tokens over `basalt_decode_seconds_total` (each stream's own time, summed); never over the
      `time_per_output_token` histogram, which takes one value a reply (it read 14,362 tok/s on a Spark's panel up to
      farm-v0.0.67; fixed 2026-12-20, released in farm-v0.0.68). Basalt counts a prompt token taken from its prefix
      cache inside `basalt_prompt_tokens_total` too, so the tokens read are that minus `basalt_prefix_cache_hit_tokens_total`
      (2026-12-23, *since farm-v0.0.70*: before, a full cache hit showed 50 % and the reading speed 326,410 tok/s; a new 17k-token
      prompt reads at about 26,000 tok/s on the PRO 6000). The model is called after its pack (*Qwen4-35B-A3B-MXFP8 · Basalt*) unless `label` names it.
    - **Measured 2026-12-16** (RESULTS ▸ *Basalt on the RTX PRO 6000*): Qwen4 MXFP8, one person 435 tok/s, 48 people
      at 64k on 8k conversations, the agent 43/45. It needs `presencePenalty: 1.5` (Qwen's non-thinking setting):
      without it, the bench's conversations looped and LiteLLM cut them.
    - **Calmer settings without thinking** (since farm-v0.0.73): the seat gate (`seats.js` `withSampling`) adds
      temperature 0.7, top_p 0.8 and a presence penalty of 1 to a chat request that says `enable_thinking: false` and names
      no sampling. Only for Qwen4 on Basalt, and Ollama's own `qwen4:35b-a3b` (216 texts a side, half of them
      through a whole farm: 10.9 refused words in 1,000 before, 6.3 after; RESULTS ▸ *Qwen4's French*). By the name asked for,
      so another model of the same Ollama keeps its settings (`litellm.js` `noThinkSampling`, the values in `capacity/basalt.json` `noThink`). LiteLLM's
      `ollama_chat` drops `presence_penalty`: that route carries `allowed_openai_params`. Not for Gemma 4 (measured: few slips
      either way), nor a request that thinks, which keeps the model's own temperature and, on Basalt, the 1.5.
    - **A forced JSON form goes to Muse Glimmer in words** (since farm-v0.0.75). Held by `response_format`, Basalt before v0.11.0 holds
      Glimmer's reply from its first token: no thought, and valid JSON filled at random (RESULTS 2027-01-01; its makers' own test of the same fault:
      [#3537](https://github.com/jesdga95/basalt/pull/3537), 0 of 12 before, 12 of 12 after). The gate takes the form off and writes the schema in the system
      message (`seats.js` `formToWords`), for every program that asks. Which model and up to which Basalt: `formsInWords` in `capacity/basalt.json`, so it
      switches itself off when the pin moves to v0.11.0 or later. Chat completions only. Qwen4 and Mistral 5 Nano need nothing (72 of 72 both ways; RESULTS 2027-01-02). Nor does Strata, where the gate leaves the form as it is: its server writes the form in words itself, and Glimmer had 69 of 72. Nano asked not to think misses 11 of 72 there, asked either way.
  - **Strata — in the external slot too, run by the farm, for A FEW PEOPLE who share its speed, never a class** (STRATA_ENGINE_PLAN, the
    owner 2026-12-30, *a few* since 2026-12-31; since farm-v0.0.73; run behind the farm on a big card used as a small one, 2026-12-31; also tested with `test/fake-strata.js`).
    - `external.strata` `{root, port 8782, model}`, exclusive with `external.basalt` (`config.js` refuses both, a whole drive as
      `root`, and `parallel` over what the model takes: 8, Nano 4). `engineOf` says `external`, so routing, the seat gate (`capacity` = `external.parallel`), the
      snapshot (*Qwen4 35B-A3B · Strata*) and the switch are that engine's; `ENGINE_NAMES` and the panel say *Strata*.
    - **Three models, one served at a time** (the owner, 2027-01-01: *"in strata we should be also able to serve mistral nano and muse glimmer"*): `strata.js` `LIBRARY`, under Basalt's ids, names and licences
      (`capacity/basalt.json`): Qwen4 35B, Mistral 5 Nano, Muse Glimmer 1.5 30B. Each has its files and **an engine of its own**, its folder (`models/` for Qwen4, `models/<id>` for the others) and its mark (`engine-ok`, `engine-ok-<id>`).
      A block with no `model` is Qwen4's, and Qwen4's command is the one it had, with two `--set` more (the disk, `prefill=auto`). The file names no model for Qwen4, and no room of 0 (`onFile`): farm-v0.0.74 refuses a name it doesn't know. The two others were run on 2027-01-02 (RESULTS), on the big card held to 24, 16, 12 and 8 GB: Nano and Glimmer are slower than Qwen4, and Glimmer too slow on 8 GB. The panel gives the figures and refuses nothing. Get started's General and Code do not use them.
      `strataModelAction` (`/lol/admin/strata-model` `{id, action}`): `download` beside the model that serves, `serve` (the one before is stopped first, for two do not fit in a small computer's memory; one that
      does not start puts it back), `remove` (never the chosen one, nor during a download). A model's own limits: Nano 4 people at most, 64 GB of memory for it and Qwen4, 32 for Glimmer (our guess, on the careful side).
      **All three are told what to leave by `--vram-reserve-mib`;** Glimmer's engine has it from 0.1.101 (Strata 0.2.49) on, so its room needs that pin. Told its part of the card by `GLIMMER_VRAM_GIB`, as it was until 2027-01-02, it took 16.3 GB of a card held to 12:
      a second copy of a part of the model, up to 4.4 GB, goes wherever the real card has space. Its reader of pictures stays on the card once it has read one, 3.6 GB its engine doesn't count: `readerMib`.
    - `src/strata.js`: the pins (Strata 0.2.49: its launcher and an engine a model for CUDA 13, all 0.1.101, each model's files, each with
      bytes and sha256: no "latest"), `whyNot` (Windows x64, NVIDIA from RTX, 8 GB, the model's memory, driver 580.65),
      `setup` (a download job; the engine through Strata's own `components install-file`, which checks the maker's signature),
      `launchArgs`, `strataEnv`, `start`, `stop`, `removeFiles`. A new version is new pins; a farm that has Strata keeps its own until
      it is removed and set up again, or until another model is added: the two new engines want this launcher, so `setup` replaces an older one (`outdated`, by `app/VERSION`) and the engines that
      came with it, and refuses while Strata serves. **That download and Strata keep out of each other's way:** `strataState.replacing` is on while one replaces a part of it (`behind`), until its engines are in place (`ready`) and not for the hours of a model's files; and then *Serve with Strata*, *Start* and another model are refused before the engine that serves is stopped; a download that would replace it is refused while a switch runs;
      `setup` asks `serving()` again just before it replaces anything, and puts the old program aside in one move (`app.old`, waited for up to 15 s: Strata's own programs hold their files for a moment after a stop) before it deletes it. The new one is waited for the same way, and if it never comes free the one before goes back. Done on a real folder of farm-v0.0.74, 2027-01-02 (RESULTS). *Remove Strata* asks again, once Strata is stopped, whether a download has begun. An update cut short (this launcher, the engine of before: `halfWay`) gives the chosen model its *Download* back.
    - **Nano refuses a question with a penalty** (400, `nemochonk_kind.refuse`): `LIBRARY` `drops` names the three, and LiteLLM leaves them out (`additional_drop_params`). Open WebUI sends one only when a person sets it in a chat's controls; no client of ours does.
    - **No conversation on the disk** (since farm-v0.0.75). From 0.2.47 on, Strata gives its engine a folder (`conversation-spill`) for the conversations its
      memory no longer holds. `launchArgs` adds `--set session-min-free-mib=` a petabyte (`NO_DISK_MIB`), which no disk has free, so the engine writes none and says so; its own switch for
      this was dropped by `--set` until 0.2.48, and with 0.2.49 it makes the engine say nothing. `start` reads what the engine has just added to its log (`diskTier`, `newLog`) and **stops it unless it says `no SSD tier`**. Proved on
      the real one, 2027-01-01 (RESULTS), with Qwen4; how to move the pin: STRATA_ENGINE_PLAN ▸ *Moving its pin*. **The two other engines have each their own way to the disk, and their own switch:** Nano's puts a long conversation of one person in a
      file when the card and the memory are short, unless `NCX_KV_SSD_SPILL=0` (`strataEnv`); Glimmer's `--set kv-spill-dir=0`. `diskTier(log, model)` reads each one's own words (`LIBRARY` `disks`), and silence is a no. Nano's says nothing of its disk when it uses none: its `READY` line is taken for it, which it always writes, so its switch is what forbids it, and its own *SSD spill ON* what stops it. Proved on the real ones, 2027-01-02 (RESULTS). `launchArgs` also says `--set prefill=auto`: without it Strata, from 0.2.48 on, reads in small pieces for two chats or more, and eight people wait three times longer. `emptyTmp` also deletes the `app/strata-stall-<pid>.dmp` a stuck engine writes: it may hold pieces of a chat.
    - **Its seal** (`strataEnv`): no variable of ours reaches it (`STRATA*`, `PYTHON*`, `HF*` dropped), its updater is off,
      every proxy variable points at a closed port, so its downloads and its update check cannot leave, `--access local`.
      `LOCALAPPDATA`, `APPDATA`, `STRATA_HOME` and `TEMP` are in the farm's folder: it writes nothing in the person's profile.
      `TEMP`, where it puts a picture while it reads it and keeps what the model made of the last 64 (`.sve` files, about 10 MB
      each, by its own code; not seen on a real one), is emptied at each start and stop; it is
      `ProgramData\LlmOnLan-strata-tmp` when the folder's path has a space (the Farm app's own has; Strata's issue 480).
    - **No child to watch:** `launch` starts a server that outlives it, `launch --stop` stops it. So the health tick sees it
      die (`onStrataDown`: one restart in 5 minutes, as Basalt), `.lol-runtime.json` records `strata` (its folder, not a
      pid) and `lol down` stops it by that command, or by the config when the file is gone. A farm killed leaves it, as vLLM;
      the next boot replaces it, or stops it when another engine serves.
    - up.js: `setupStrata`, `startStrata` (`cardPlan`: what Strata leaves free is 1,280 MiB, 160 more a place after the second, the plugins' share, and 1,600 where
      its reader of pictures is on the card, from 23 GB; under that the processor reads them, and for Glimmer, whose reader takes 3.7 GB, also where the plugins leave it under 18: `readerFrom`; OCR's 9 GB only from 24 GB), `maxSeatsFor` (4 people under 12 GB), `fillsCard` (Strata on a card under 10 GB: it takes 6.5 GB at the least, so document search runs on the processor, told by `CUDA_VISIBLE_DEVICES=-1`, until the farm's next start on another engine), `strataAction` (`start`, `settings` {contextLength, parallel, vision} through `strata.js` `settingsPatch`, put back when they do not start, `remove`).
      **The context is the operator's on every engine: the panel warns and never refuses a size for its memory** (the owner, 2026-12-31). Strata's (since farm-v0.0.74): `WINDOWS`, 8k to the model's 1,048,576, any other size
      written in the file kept; `ROOM` holds what a full one takes (14 MiB of the card and 16.6 of ordinary memory for 1,024 tokens, measured), and the panel's `strataRoom` turns it into the lines under the menu.
      Strata reserves **one** whole context on the card at its start (its engine's *solo* session), the other places' as they grow, and takes them from the model's own share: it stays inside the card and slows down.
      **Started for one person, it is another machine:** what does not fit goes to ordinary memory (its log: *auto KV-spill*, *KV streaming*), and a text of 128,000 tokens is read in 13 s on 8 GB, against 88 with two places. The panel says so on a card under 12 GB.
      **On a real 16 GB card** (RTX 4080 SUPER, one person, 512k, 2027-01-01): about 120 tokens a second, 135,000 tokens read in 26 s, 14.3 GB held; slower than what the PRO 6000 held to 12 GB gives (RESULTS, *A real 16 GB card*).
      **Leave room for other programs** (`external.leaveGb`, 0 by default, since farm-v0.0.75; the owner, 2027-01-01: *"Yes definitely we want this asap"*): with N GB asked, Strata, document search and the reader of pictures work as on a card N GB smaller (`cardPlan`, `fillsCard`). The three models are told by
      `--vram-reserve-mib`. The most (`mostLeft`) is the card less 8 GB (`NEEDS`) and the other plugins' share; more in the file is cut to it, never refused at a start. `leaveView` gives the panel each size's cost, reckoned, not measured.
      With a room asked, every plugin that is on is counted, running or not (`pluginsGib`), because Strata's engines count from the whole card. With none, a plugin that already runs is not counted, as before. Document search changes place at Strata's next start, both ways. Ollama's model for scanned pages would
      fill the room: under 24 GB it gets `num_gpu: 0` (`readsOffCard`, `OCR_OFF_CARD`), and the reader restarts when that changes (`refreshOcrModel`), the model Ollama still held on the card let go at once. With no room asked, `leaveView` row 0 counts document reading's 9 GB from 24 GB, as the start does.
      Routes `/lol/admin/strata-setup`, `/lol/admin/strata`. A start that fails at boot: Ollama serves, and the section says why.
    - **Remove** deletes only the names the setup and Strata make (`MADE`), only where the setup's mark `engine-ok` is, and
      follows no link. **Move here** (Model storage) leaves it where it is; the review says so (`planMove`'s notes).
    - The window is 32,768, the only one tried. No `presencePenalty`, no calmer settings: as served its French had the
      fewest slips of the three settings tried (RESULTS, 24 texts each).
  - A name the operator GAVE the served model (per-model Rename, `modelAlias`, `llamacpp.alias`, `vllm.alias`,
    `external.alias`) survives an engine switch and a fallback (`carryNameAcross(config, from, to)` over the four
    engines, `engineFallback`), so bound chats keep working. An
    unnamed default is served under its raw id on Ollama (`gemma4:26b`) and as `llamacpp.alias` on llama.cpp,
    so chats bound to it re-pick after a switch; non-default catalog models are never served under llama.cpp.
  - **Seat gate** (2026-09-04, `proxy.seatGate` default true): the public `proxy.port` is the farm's own
    streaming listener (`seats.js`) with LiteLLM on `127.0.0.1:proxy.internalPort` (default port+1). An IP's
    completions claim/refresh a seat (capacity = the serving engine's slots); a seat idle `proxy.seatIdleSec`
    (900 s) frees; a generation on a full farm gets an explicit 429 `lol_seats_full` instead of queueing
    behind idlers. The gate checks the farm password BEFORE a seat (401; on the model list too since 2026-12-05, where LiteLLM's own
    answer was a bare 500 or "No connected db."; the liveness check and preflights stay open), gates every generation route, forwards
    only the routes clients use, and its own 401/429/502 carry CORS headers (agent pages read them); Retry-After =
    the soonest a seat can free. *Since farm-v0.0.75* a program made with the AI SDK (Cline), known by its `User-Agent` `ai-sdk-openai-compatible/`, also gets
    `retry-after-ms`, 59,000 at most, on the full farm's 429 and the 503 of a model that starts (`comeBack`): it obeys a wait only under a minute and gave
    up after 15 s; nobody else gets it ([FULL_FARM_WAIT_PLAN](../plans/FULL_FARM_WAIT_PLAN.md)). **A generation's body is read whole before its seat** (review 2026-12-21 M5, every
    engine: the owner's yes of 2026-12-22; `seats.js` `remoteMedia`, `bodyRefusal`; since farm-v0.0.69): a picture, a
    sound, a video or a file named by an address and not sent inside the request (anything but a `data:` URL in
    `image_url`, `video_url`, `audio_url`, `file_url`, `file_uri`/`fileUri`, an Anthropic `{ type: 'url' }` source, a
    `file_id` that is an address; and, since farm-v0.0.73, a picture's source that names a `path`, which Strata's server would
    open on this computer) gets a 400 `lol_remote_media` and never reaches an engine or a seat; a body it
    cannot parse (Python's `NaN`), nested over 100 levels, coded (`Content-Encoding`, 415) or over 128 MB (413) does
    not go on either. A body read whole goes on with its length; the reply still streams. Its test:
    `test/run.js` *"named by an address never reaches an engine"*. **What the gate reads at once is capped across
    requests** (`MAX_BUFFERED`, 1 GiB, `startSeatGate`'s `maxBuffered`): a declared length is counted whole when its read
    starts, a chunked body as it comes; one that would pass the ceiling gets a 503 `lol_busy_reading` with
    `Retry-After: 5` and is not read; the bytes are given back once the body is sent on, or however the request ends
    (`test/run.js` *"what it reads at once is capped"*). Before, LiteLLM's process held the bodies; now the farm's does.
    **And one computer cannot fill it alone** (review 2026-12-24 M4, *since farm-v0.0.71*: eight idle uploads
    declaring 128 MB each refused every other chat for Node's 300 s): one address may hold `MAX_PER_ADDRESS` (256 MB)
    at once, past it a 503 `lol_busy_reading` that says *this computer*; a body that stops arriving for `READ_IDLE_MS`
    (10 s) is dropped with a 408 `lol_body_stalled` and its reservation given back (`test/run.js` *"one computer cannot
    fill the reading ceiling alone"*).
    *Since farm-v0.0.63* (VIBE_REDESIGN_PLAN A2, the owner's 2026-12-09): on `GET /v1/models` and `GET /models` it adds
    a `name` to each served model, the model behind the alias ("Qwen3.6 35B-A3B · NVFP4", `snapshot.js`
    `servedModels`, the same list `/lol/self` gives), asking LiteLLM uncompressed so it can read the list. Open WebUI
    0.13.3 shows `name` in its own picker (`routers/openai.py:750`), and so does 0.14.0 (`routers/openai.py:801`, read
    2026-12-14 in the released engine); the id stays the alias. `seats.js` `nameModels`,
    farm test *the model list names each model*. From farm-v0.0.64 to 0.0.67 (MODEL_NAMES_PLAN) only the default
    `assistant` got a `name`, so a typed one showed as typed (spark-59f9 showed Qwen4 as *nemotron*, 2026-12-18). **Since
    farm-v0.0.68 (2026-12-19, the owner's *"for the names I just want the real names of the models and checkpoint
    versions"*), every id gets the model behind it and its checkpoint** (`snapshot.js` `gateNames`: any id whose model
    differs from it; an Ollama model served under its own tag needs none); the id stays what the operator set, the
    name chats are bound to. The client's farm card shows the same. Farm test *seat gate names every id with its real
    model*, seven configs.
  - `proxy.masterKey` = the shared **farm password** (LiteLLM `master_key`; panel-settable; clients prompt
    once, verify, remember per farm). Discovery, `/health/liveliness` and the admin token stay separate. With no
    password, the generated config sets `dangerously_permit_weak_or_unset_master_key` (LiteLLM refuses to start keyless
    otherwise since 1.106, pinned 2026-11-14; the pin is 1.108.19 since 2026-12-01, farm-v0.0.57, `install.js`
    `LITELLM_PIN`; ours listens on loopback behind the gate). An installed farm is
    brought to the LiteLLM pin by `lol install` and by the Farm app on an update (before the farm starts, the window
    showing it as a start; pip `--retries 1 --timeout 10`, so offline it gives up in 5–20 s and the farm starts on the
    LiteLLM it has, trying again at the next launch; farm-v0.0.54).
  - **Admin panel** at `http://<box>:41997/lol/admin` (bearer = `admin.token`, or a per-run token printed by
    `lol up`; the Farm app pins one; a wrong token waits 400 ms before its 401, as a wrong password does on
    `/lol/plugin-keys`). **Its layout** (owner 2026-10-12, branch `panel-engines`): **Get started** on top (since farm-v0.0.73, below), then the presets, headed **By use** (2026-10-27, below), the Serving card (what
    serves, people at once, connected; the engine's warnings), then **one collapsible section per engine** in a fixed
    order — Ollama, llama.cpp, vLLM, and **Basalt** on a Blackwell farm (set up or not), else **External** only while configured; **Strata** (since farm-v0.0.73)
    between llama.cpp and vLLM on Windows with an NVIDIA card, unless Basalt or a developer's server has the slot — each holding everything about its engine;
    its line (a `<summary>`) says the state without opening it (serving / standby / starting / stopped / not installed /
    cannot run on this computer, `SUMMARY` in `admin/index.html`) and one fact. The serving one opens by itself, and
    again when the engine changes; the others keep the person's choice (`localStorage` `lolEngineOpen`, kept through
    the 5 s rebuild, which also gives the keyboard focus back). Every section but the serving one ends with **Serve
    with <engine>** (`engineClick`: the same question and `/lol/admin/backend` as the old engine buttons; vLLM's off
    until it is set up, replaced by the take-over offer when there is one); opening a section never switches; opening
    vLLM's checks this computer once per page. Then **Access** (the name chats use, Free an idle seat after, the farm
    password, the ONE Apply changes), Model storage, Plugins, Clients, This box. In the sections: Ollama's catalog
    (download/offer/stop/delete/Make default/Rename); the `.gguf` library (add by URL — split files too — / Use this,
    with rollback; while another engine serves, Use this chooses and downloads what Serve with llama.cpp will serve,
    owner 2026-10-09); vLLM's checklist, Install, the model list, Start/Stop, the log, WSL's disk and the take-over
    offer; each engine's part of Model storage; and, in the serving one only (Apply writes to the engine that serves),
    *People and context* and Performance (llama.cpp, a vLLM, Basalt, and, since farm-v0.0.64 (OLLAMA_LOAD_SIGNALS_PLAN,
    2026-12-14), Ollama: Ollama has no `/metrics`, so the seat gate measures it. `perf.js` `ollamaSample` gives busy and
    waiting from the gate's requests in flight against the slots; `seats.js` `createReplyMeter` gives the speed. That
    meter is a tap beside the reply's pipe that counts the stream's text events, or reads its `usage`, keeps no text,
    and gives the median of the last three replies, none under 20 events; a tool call's arguments count as text, since
    Ollama sends them in one event when the call is written: timed on the text alone, a coding agent's reply read
    1,776 tok/s for 91, fixed 2026-12-15, in farm-v0.0.64). The name chats use (llama.cpp, vLLM) or per-model
    **Rename** (Ollama); people served at once, the context window (Automatic on Ollama and llama.cpp; on vLLM the
    context is a number, and people at once and GPU memory for conversations are Automatic) and the farm
    password under ONE **Apply changes** (one restart; on vLLM a dry run first, and vLLM restarts only for a new
    model, context, memory, reply cap or extra flags, or people at once that move the request cap, `--max-num-seqs`
    (48 → 80 does, through 128 → 256; inside the cap not): `vllm.js` `restart`), and **Free an idle seat after** (`proxy.seatIdleSec`,
    1–60 min, the workshop setting — alone it applies live, no restart); Ollama download/offer/stop/delete/Make default;
    the plugin switches and the Blender fleet recommendation; and the clients with their seats. Long operations run as one
    job whose progress the panel polls.
    - **A plugin's first install is such a job** (PLUGIN_PROGRESS_PLAN, 2026-11-28, in farm-v0.0.56):
      - **When:** turning on a plugin that is not installed (its venv, and for Classify Laya's weights:
        `classify.ready()`; for Document search llama.cpp's build and its model, `embed.ready()`, since review
        2026-11-29 L5, farm-v0.0.57). `up.js` `pluginToggle` decides outside `serialize`, which `runJob` takes itself.
        The message bus installs nothing, so it never needs a job.
      - **What the bar shows:** each step the install takes (`FarmService.start` passes the job's `progress` into the
        plugin's ensure), and pip's bytes per file (`plugins/progress.js` `pipInstall`, pip's `--progress-bar raw`).
        An install that lists pip itself (each plugin's first, `-U pip`) runs quiet: it runs on the venv's own pip,
        which may predate `raw` (pip 24.1; Ubuntu 24.04's 24.0 exits 2 on it).
      - **Weights downloaded at the first start** (Laya 846 MB, Whisper *small* 486 MB or *large-v3-turbo* 1.62 GB) show
        as their folder's growth, capped at 99 % until the service answers.
        - Hugging Face's Xet can write a file late, in one go: the bytes stand still for minutes, then jump.
        - After 5 s with no new byte, the job's meter (`up.js` `makeRateMeter`) reports no speed and no time left, and
          the bar shows *running for …* until bytes move again (2026-11-30). It used to decay towards 0 and read
          *about 15341071h left*.
      - **The panel:** the plugin's button reads *Installing…*. The job ends with the plugin's own sentence, or with
        the step that failed, or (a plugin that says why: the SVG tracer) *"<plugin> did not come up: <its reason>"*
        (`up.js` `pluginToggle`, review 2026-12-03 L9). A toast says so on the page that started it. A start that
        failed with a reason of its own gives that reason on the quick path too (`startFailure`, 2026-12-03, the
        owner's A36 run), and every failed start turns the switch off again, but one. When the SVG tracer finds too little
        room (its gate's `code: 'room'`), the switch **stays on**, because a farm restart sizes the chat memory with
        the tracer's share only while it is on. The panel adds *"Its switch stays on for that restart."*. The tracer's
        download says *still receiving* when its bytes stand still between two looks: Xet writes the file late and in
        bursts, and the owner read a bare 0% as a hang.
      - **Unchanged:** an installed plugin, turning one off, and the boot (`-q`, the farm log). It has no Stop.
      - **Before a press,** three rows say what to know (`PLUGIN_NOTES`, `admin/index.html`): Document search (what laptops
        send, its 1.2 GB, what turning it off stops) and, since 2026-12-04 (review), the SVG tracer (a picture from the
        Trace box, nothing kept, a Windows farm with vLLM in WSL needed, its 6.7 GB download and 10 GB, the switch kept on
        when the GPU lacks room) and ComfyQ (it listens on UDP 41999, and what LOL Vibe's Generate sends through the farm). Every row shows on every platform (`registry.js` `pluginsSummary`).

    Beside the job, vLLM's install and model downloads run in a second slot, the download slot, with their own bar and Stop. A bar that
    finished well leaves the top 5 minutes after its end; a failed one stays until the next job (`shownBar`, 2026-11-23). A running
    bar with no bytes to count (a vLLM start, an install's libraries) shows how long it has run, as every download does, and its job's `note` (a vLLM start: *If vLLM writes nothing for 10 minutes, the farm stops it
    by itself*, `waitReady`'s stall rule); the kernel phase says *seconds; several minutes the first time with a model, or after vLLM is
    installed or updated* (FARM_START_PLAN step 2, 2026-11-23; 2026-11-24: Qwen3.8's first build took 7 min 34 s, so no
    number, and each model builds kernels of its own, so *Use this* says *longer the first time with a model*). A Stop of vLLM is not kept: the
    next farm start starts vLLM again. Everything persists to
    `lol.config.json` (`configFile.js` raw patch — never the schema-parsed config) **except** the Blender
    recommendation (the plugin switches persist since 2026-10-27, `<plugin>.enabled`, written once the plugin came up or
    stopped); Ollama's slot count applies after a farm restart. The header's
    **Plan capacity ↗** opens `/lol/capacity` (2026-10-07, `farm/src/capacity/`, open like `/lol/self`, offline;
    *since farm-v0.0.68*, CAPACITY_BASALT_PLAN: Basalt's measured rows, `capacity/basalt.json`, are shown
    apart, above the cards and on each card for this farm's GPU, never as an estimate, and a preset applies on a
    Basalt farm by switching the plugins only):
    the capacity explorer with this farm's box and model marked, and usage scenarios (documents for 5, vibe-coding
    for 10, a class of 30, …) whose picks come from the spike's measurements and the calibrated estimator
    (`scenarios.js`; the GeForce cards count as one-person boxes; the model served now comes first when it covers; a card
    that prefers people counts a lead under 10 % as a tie the better model wins, `morePeople`, 2026-10-27; the class card
    prefers people, owner 2026-11-09; the coding card counts LOL Vibe's own agent runs as evidence, `CODING`).
  - **Get started** (STARTING_PRESETS_PLAN step 1, approved by the owner 2026-12-31; since farm-v0.0.73; pressed on a real card, the PRO 6000, on 2026-12-31):
    three models, each for a use, and the computer chooses the engine. **General** = Mistral 5 Nano, **Code** = Muse Glimmer 1.5 30B,
    **Fast** = Qwen4 35B-A3B (`capacity/basalt.json`: `start` marks each, `memory` says what a pack needs with its source, `terms` its licence's limit).
    - **The choice** is `src/starts.js` `startOf`, pure and tested for each kind of computer: the engine already set up when it has the model (Strata: or can get it, since a model sent to Basalt there would ask to delete Strata first),
      else Basalt (a Blackwell card, the pack fits beside what the plugins keep, enough ordinary memory), else Strata, else Ollama from 48 GB (Fast
      only: nobody measured the two others there). **The three run with Strata since farm-v0.0.75** (the owner, 2026-12-31: *"For a few users on any card: strata"*, and 2027-01-01): `strataWhy` is Strata's own `whyNot` (Windows, an NVIDIA card of 8 GB, the memory and the driver) and, for
      Glimmer, 12 GB of the card for the model (`tooSlow`: a short question took 37 s on 8), counting the room asked and the plugins (`taken`: `strataTaken` in `up.js`). Strata's own section refuses nothing for its speed. Code alone with Strata, a computer of 32 GB, does not count for the Farm app's first screen (`anyStart`): it keeps its first model. *Does not fit* is said only where nothing of the model can stay
      in the computer's memory (Glimmer); Nano on a card under 59 GB says *not tried on a card this size*. Never another model under that name.
    - **People** (`peopleOf`): `basalt.json`'s rows for this very card, else *not measured on this card*. With Strata, *a few people*, and the speed for one from `strata.js` `LIBRARY` `speeds`, by the size the big card was held to (`measuredAt`: the largest this card reaches, 2 GB of plugins let pass), Fast's beside it. A big card that is not a Blackwell
      sends a class to *By use* (`classHint`).
    - **Apply** (`makeStarts`, wired in `up.js`) uses the panel's own setups, downloads and switches: what is missing in the download slot (kind
      `start`), the farm serving, then the switch as a job. By itself only when nobody is connected (the clients on the beacon and the seats held, a
      seat for 15 minutes after its last request); else **Ready**, and **Switch now**. A ready start is forgotten at a farm restart; its files are not.
    - **A model that does not start**: the engine's own way back (`basaltAgain`, `strataAgain`, `serveOnOllama`'s undo) restores the settings
      and the model of before, and the job says why. On Ollama the model is loaded once before the switch counts. A farm on an older Basalt gets the pinned
      release with the model, and goes back to its own if that one fails. An older Strata that serves cannot be replaced: the start is grey and says what to press (`blocked`); from another engine it is brought up to date in the same press.
    - **What else a start changes with Strata** is in its review (`also`): the settings, which are the model's own (`strataBlock`), from what to what, and the room left for other programs, which stays. Glimmer starts for two people on every card (`places`).
    - **Scanned pages** are still read by Ollama's default beside Basalt or Strata: the E4B on a farm that began with it (`resolveOcrModel`), nothing
      more to download.
    - `start: {id, engine}` in the config, beside `preset`, and `POST /lol/admin/start` (`dryRun`, `now`).
    - Checks: `npm test` (`starts:`, `Get started`), and a real `lol up` with stand-ins: the three pressed with Strata (`docs/spike/runs/closed-farm/strata-models.mjs`), and a Basalt, a Strata and an Ollama for a PRO 6000, a Spark, an RTX 5090, an
      RTX 4070, a big Mac, a small one, and a farm on Basalt v0.8.0.
  - **Presets**, headed *By use* in the panel since 2026-12-31 (owner 2026-10-27, `src/presets.js` + `up.js` `makePresets`; branches `presets`
    and `presets-users`, released in farm-v0.0.50): one per session — **Balanced** (the default, the farm as it ships:
    vLLM's shipped model and context (the card's best vLLM pick when that one is not in the list or does not fit) where
    vLLM is set up on a GPU the capacity page knows, else the model the farm ships for Ollama (`gemma4:26b`, made the
    default IN PLACE OF the old one and downloaded first when missing, its context measured inside the job; 2026-11-10,
    farm-v0.0.53: until then Ollama's default, whatever it was; since farm-v0.0.73, a farm whose default is
    the one `firstModel.js`'s table gives its card keeps it, and under 24 GB the 12B or the E4B too), so a farm serving llama.cpp switches to Ollama; the
    shipped plugins), **Documents** (`rag`: the MOST PEOPLE at 64k among models good enough for documents — `GATE_FLOOR`, 25/28
    or more on every run of the spike's check — document reading on), **LOL Vibe** (`vibe`: the most people at 64k among
    models PROVEN WITH THE IDE'S CODING AGENT — `AGENT_PROVEN`: Qwen3.6, 11/15 on the five tasks, and since 2026-11-09
    (owner, in Flint's place; Flint left vLLM's list on 2026-12-18) Gemma 4 26B, 12/15 on the farm's vLLM 0.33.0 and 14/15 on Ollama
    0.33.0 (2026-11-10: ollama#19191, which broke Flint's reads there, did not touch it), and since 2026-12-15 (*since
    farm-v0.0.65*; QWEN4_RECIPES_PLAN) Qwen4 35B-A3B, 43/45 with the eight skills on Ollama 0.40.21 (Qwen3.6 33/45 on that bench),
    which no vLLM release serves yet; it counts wherever the served model matches the catalog's Qwen4 (Ollama's
    `qwen4:35b-a3b`, or a checkpoint's name on another engine), measured on Ollama and on Basalt. Proof is for **the model and
    nothing else** (PROVEN_NAMES_PLAN, night n° 38): every word the catalog match leaves in the served name must name a
    quantization, a format, a size, the instruct build or a drafter (`presets.js` `PLAIN_WORD`), so `…-Uncensored-…`
    or `…-abliterated` is not proven, while the capacity estimate still sizes it as its base; the most-people rule still picks Qwen3.6 on every card the
    capacity page knows (48 against Gemma's 20 on the PRO 6000) — document reading off, except on a Basalt farm, where it stays on), **Computer** (the most
    people at 32k among models that see pictures and do tools well; web search, document reading, voice, Classify, speech to text and the message bus on; no preset switches the SVG tracer, ComfyQ or document search). Picked for THIS box by `scenarios.js`
    `recommend()` (the capacity page's cards, the spike's measurements, the estimator; never copied), only among what it
    can run: vLLM's list where vLLM is set up on a GPU the capacity page knows for a group (people at once and memory
    Automatic: on the PRO 6000 Qwen3.6 for all four — 128k / 64k / 64k / 32k (Balanced takes vLLM's default context and
    says it serves 24 at 128k, not the class card's 30; Documents stays at 64k, where until 2026-12-18 Nemotron's 64
    against Qwen3.6's 63 was a tie the better model won; since then no blind model is a candidate at all; on a Spark
    Qwen3.6 for all four), else
    Ollama's default (Automatic context, 2 at once) and, for LOL Vibe, a proven model if llama.cpp or Ollama has one, else
    llama.cpp's model (said). Its reasons say Ollama's model reads pictures only when the capacity catalog or the farm
    says so (`box.ollama.vision`: what Ollama answered, else the name, `litellm.js` `modelSupportsVision`); when it does
    not, Documents and Computer add a reason saying to make one that does the default (advice, not a block; review
    2026-12-04: qwen3:0.6b was said to read them). **Document search is never switched.** Review =
    a dry run (reasons, every change, what restarts and how long, what to download first, offered, never waited for);
    Apply = ONE job through the existing controls (`setBackend`/`applyFarmSettings`/`applyVllmSettings` take an `inJob`
    progress and run inside it): plugins off, the engine with its settings (another engine's written first so the switch
    starts it with them, put back if it fails; on vLLM a running one restarts when document reading or speech to text flips,
    `forceRestart`, so Automatic memory follows), plugins on, then `preset: {id, applied}`. A setting changed by hand
    afterwards marks the card *changed* and says what (`statusOf`, against the config FILE). A farm-v0.0.49 refuses a file
    with `preset` (strict zod).
  - **Model storage** (owner 2026-10-12, `src/storage.js` + `up.js` `makeStorage`, the panel's Model storage card; branch
    `model-storage`): ONE folder for the farm's models, `storage.dir` (null = today's places: `farm/.models`,
    `farm/.stt/models`, Ollama's own, the shared Hugging Face cache, Kokoro's source tree), and the folder is the source
    of truth. Everything goes into `<dir>/gguf` (llama.cpp, document search, drafts), `speech-to-text/`, `classify/`
    (Laya, its own HF cache), `kokoro/` (the voice's .pth), `ollama/` (the `OLLAMA_MODELS` of an Ollama the farm starts:
    `lol up`, `lol install`, the Farm app's wizard), on Linux `vllm/` (`<root>/hf` a link to `<dir>/vllm/hf`), and the
    vLLM section offers `<dir>\wsl\<distro>` for WSL's disk. Basalt set up from the panel goes into `<dir>/basalt` (Move
    here does not move it). A `.gguf` dropped into `gguf/` joins the llama.cpp list and one
    deleted leaves it; a folder in vLLM's `hf/` that its list does not name is shown with **Add to the list**. `<dir>/.lol-storage` (written at the switch) proves the folder is
    there: without it the farm says the folder is missing and downloads or starts nothing from it. **Move here** (download
    slot) copies only each store's own files (Ollama's `blobs/`, `manifests/` and `manifests-v2/`, vLLM's list folders, Laya's repo; the
    rest named and left) through `.lolmove-part` + fsync + rename, the sha256 in the journal; a file it did not write
    counts only when its bytes match; then in one serialize step stops what holds the files, copies what changed, checks
    (sizes, small files byte for byte, sums), writes the marker and the config (paths by entry follow) flushed, marks the
    journal `switched`, restarts (a farm Ollama on `ollama/` only when its models moved, else `storage.ollama` keeps its
    folder), and only then deletes each old copy, checked again (nothing when the folders are one through a link; an
    Ollama manifest only with its whole, checked copy; a file in use waits for Finish). Cut short →
    `.lol-storage-move.json`; Move here goes on; Finish (vLLM's link, checked) / Forget. **The Ollama desktop app**: after
    the copy is checked the farm sets its Model location itself (`src/ollamaApp.js`: the `models` column of its SQLite
    settings, the app quit as its tray does and reopened hidden, the old value kept and put back on any failure), and
    deletes the old copy only once the app (never the farm's own Ollama) is seen reading the new folder; Linux (a service)
    or an app it cannot change: the panel says what to set, after the move. **Use the models in this folder**: a scan;
    `.gguf` → llama.cpp entries by `path`, HF folders → vLLM entries by `path`, an Ollama folder → `storage.ollama`
    (`OLLAMA_NOPRUNE=1`); **Move into the farm's folder** for `.gguf` and a lent Ollama folder. Windows: the vLLM section's
    **WSL's Linux disk** row runs `wsl --manage <d> --move` (checked first; vLLM stopped first; `wsl --shutdown` only after
    a second question naming every running Linux, from `wsl -l --running -q`). A hard disk or USB drive is said; network
    folders refused. Two independent reviews of the data-loss paths (2026-10-12) fixed: DEVLOG.
  - **The document reader** (`farm/src/pysvc/server.py`; `check_extract.py`, in the farm's tests; since the farm after
    farm-v0.0.74). Word: in the order of the page, with its text boxes, the fields of a form, insertions under review, and
    each note at its first call; a table is lines of `a | b`, its cells and rows that are form fields too, and a table inside
    a cell as the lines of that cell; the table of contents Word makes is left out. PowerPoint:
    `# Slide 3: its title`, groups of shapes and SmartArt read, the slide's number and the date not. Excel: under clear
    column names, a Markdown table in parts of 900 characters (Open WebUI cuts at 1,024; longer parts when the names
    alone pass 450), the names again on each part; else lines; empty columns are left out. HTML: headings marked. PDF (`_pdf_text`): a table drawn with lines is rows in the same way, its cells made
    of the page's own lines so that nothing is lost, and, under names of columns, an empty cell is a dash (`–`: between two bars a model
    counts the empty cells wrong, 21 answers of 190 against 4; the rest of a wide cell stays empty); one line of the page over several cells is cut where they meet, if its
    words stand clearly apart there. These stay text: a frame around a text, a table mostly empty, one where a sentence runs
    over two cells, two lists side by side, and a cell with several numbers (rows that no line shows). A raised number keeps
    its height (`3 h 30¹`, which was read `3 h 301`), and in every format a word cut at a line's end by a soft hyphen is whole
    again: what a layout program writes, seen in six PDFs of InDesign and QuarkXPress. Not seen as a table: one without
    drawn lines or coloured cells; its text is read in its order. Not searched for tables, its text kept: a page that is a
    drawing (a map, a façade, graph paper: more than 2,000 strokes or 3,000 crossings, counted first, because the search
    took 11 s for 10,000 houses while every other PDF waited), a page both turned and cropped, and the pages of a document
    after its first 60 s of reading (`STROKES` and the constants beside it, with their figures). A broken part of an Office file
    (a SmartArt, the notes) costs that part, and the log names the kind of fault, never its words. A PDF's headers, feet and headings are left as they are: tried, they made the
    search of a small farm worse. In all: a no-break space is a space, or Open WebUI's cutter drops it and glues the
    two words. Not read: a slide's speaker's notes, Word's page headers and footers, charts, pictures inside an Office
    file. Measured on 46 questions in French
    ([RESULTS](../spike/RESULTS.md#a-schools-documents-in-french-2027-01-01-1746-to-1938) and the section after it; the bench:
    [doc-bench](../spike/runs/doc-bench/README.md)); marking Word's headings and tables did not pass and is not in.
  - **Plugins** (`plugins/registry.js`): web search (SearXNG, ON; its caches in memory through
    `pysvc/searxng_hook/sitecustomize.py` and its temp folder `farm/.searxng/tmp`, so no search reaches the disk,
    since Farm app farm-v0.0.61, 2026-12-07; a `sxng_cache_*` file there at its start means the hook did not load, and
    web search stays off with a line saying so, 2026-12-10), document OCR (`farm/src/pysvc` +
    `extract.js`, ON — hybrid text/vision PDF extraction; what it keeps of an Office file: *The document reader*, above), Kokoro TTS (OFF), and since 2026-09-27 **Classify**
    (Laya on the CPU, `classify.js` + `pysvc/classify_server.py`, OFF; since 2026-11-27, while the farm's own vLLM
    serves Qwen3.6 or Qwen3.8, its decision endpoint `/v1/systemone` answers instead, on loopback and not through the
    seat gate, 8 items at a time, thinking off, the reply's `model` naming it; any other model, or a vLLM that does not
    answer, and Laya answers: [CLASSIFY_VLLM_PLAN](../plans/CLASSIFY_VLLM_PLAN.md)) and **speech to text** (faster-whisper,
    `stt.js` + `pysvc/stt_server.py`, OFF; since 2026-10-09 `device: 'auto'` = Whisper large-v3-turbo on the NVIDIA
    GPU, int8_float16, 1.7 GB of the GPU at its peak, cuBLAS as a pip wheel in its venv, else `small` on the CPU, and a GPU that does not
    load falls back to the CPU by itself; 2 GB kept out of vLLM's Automatic memory while it is on but not running
    yet; advertised as `stt {url, key, model}`, read by the Computer's Sound box AND by Open WebUI's microphone and
    Call mode on the laptops — the farm decides which server and model transcribe; it accepts the chunked uploads
    Open WebUI sends), and the **message bus** (`bus.js`, Node stdlib, OFF: an MQTT
    3.1.1 broker :1883, a WebSocket hub :8893 and an OSC relay :9001 sharing one topic space, tied to the farm
    password — MQTT user `lol`, `?key=`, `/lol/listen <filter> <pw>`; never logs a payload), **ComfyQ's machines**
    (`comfyq.js`, Node stdlib, OFF, *since farm-v0.0.68*: COMFYQ_PLAN steps 1–3; its own process listens to
    ComfyQ's announcements on UDP 41999 and asks the addresses added by hand, `comfyq.hosts`, `GET /federation/self`
    every 30 s; the panel's ComfyQ row lists the machines and has the field for those addresses
    (`POST /lol/admin/comfyq/hosts`, the whole list, checked by `hostsFrom`, kept in the file and handed to the running
    process over its channel, which asks a new one at once); a status is read strictly and listed at its sender's
    address; `/lol/self` carries `comfyq {machines, models}`; LOL Vibe's Generate reads and books through the farm's
    `/lol/comfyq*` routes, what it sends in [privacy](privacy.md); one job waits or runs per computer, and the refusal
    says to wait for it or cancel it where it was started (review 2026-12-24 L10, *since farm-v0.0.71*); a waiting job's
    poll asks its machine's recent job list at most once every 2 s, shared by the polls that come together
    (`comfyq.js` `LIST_MS`, L14, *since farm-v0.0.71*)), and since 2026-10-08
    **document search** (`embed.js`: llama-server `--embeddings` with ONE pinned EmbeddingGemma 2 GGUF — ggml-org's
    BF16 conversion of google/embeddinggemma-2, pinned by revision and sha256 — 768 numbers, contract
    `embeddinggemma-2/768/v1`; port 8894, 8 slots of 2048 tokens, ~1.2 GB of GPU memory; its key in `LLAMA_API_KEY`,
    never in the argv; `--no-slots`, `--cache-ram 0`, no prompt log, LLAMA_* variables dropped; it reuses the llama.cpp
    engine's build — llama.cpp >= b11454 — or `llamacpp.binDir`, so **a llama.cpp pin bump reaches every GPU farm,
    vLLM ones too**: the first boot after it downloads the build (b13368: 230 MB on Windows; the CUDA runtime zip keeps its name and its
    bytes, and is reused), Document search starts once the
    farm is public, and every laptop restarts its Open WebUI once when it comes up; b12377 → b12774 gives the same
    vectors, cosine >= 0.99998, 2026-12-01, and b12774 → b13368 too, worst cosine 1.0000000, 2026-12-18; `enabled: 'auto'` = on with an NVIDIA GPU it can run
    on; started BEFORE the engine sizes its memory when it is on disk, else once the farm is public; vLLM's Automatic
    memory keeps 1.5 GB for it while it is on but not running; Ollama's context verdict is keyed on it; outside the
    seat gate, no seat), and since farm-v0.0.59 (2026-12-04) the **SVG tracer** (`svg.js`, OFF, [SVG_TRACE_PLAN](../plans/SVG_TRACE_PLAN.md):
    Baidu's Unlimited-SVG, pinned by revision and sha256, 6.7 GB in `<vLLM root>/plugins/svg/` — never `hf/`, which the
    engine lists as its models — on a second vLLM, an **instance** of `serve.sh` (`LOL_VLLM_INSTANCE=svg`: its own
    `run/svg.*`, `logs/svg.log` and FlashInfer workspace; `status.sh` leaves it out of `running=` and `found=`, and
    `stop.sh` stops an instance only by its own files and leader), with no `--trust-remote-code` and
    `vllm/svg_hook/sitecustomize.py` setting the picture to 2048 x 2048; the plugin's child is a Node **gate** (`svg.js`
    forked as `bus.js` is) on port 8895 with the plugin key: it checks the GPU's free memory first (its ~10 GB, document
    reading's share and the farm's safety margin, `vllm.marginPct`, owner 2026-12-02; or a sentence that says a farm
    restart makes room), starts and warms its vLLM (relay
    8101, loopback), and answers `POST /trace?kind=drawing|photo` in NDJSON, two at once, 8 waiting, then 429; a drawing
    at temperature 0, a photo at 0.5, a reply that repeats itself stopped as a loop; its log holds counts and seconds;
    started once the farm is public, 10 GB kept out of vLLM's Automatic memory while it is on but not running; a stop,
    a failed start and `lol down` stop its vLLM by `stop.sh`, since a killed gate and wsl.exe's end leave Linux processes
    running; Windows with WSL on x86-64 only). They bind to `proxy.host`; the Python ones share one
    shape (own venv, a Bearer key that stays the same across runs — an HMAC of `farm/.lol-secret` and the farm
    password — one job at a time (Classify and speech to text keep up to 4 waiting, one per laptop, then answer 429 +
    Retry-After: `MAX_WAITING`, `per_client` in `classify_server.py` and `stt_server.py`; OCR's vision pages wait their
    turn, and a PDF stops at the next page once its client has gone: 499, `server.py` `process`; OCR reads at most 200 pages of
    a PDF, then a last page says the rest was not read, and refuses an upload over 100 MB with 413: `OCR_MAX_PAGES`,
    `OCR_MAX_MB`, the owner's numbers of 2026-11-13, farm-v0.0.54), no body ever logged). **Plugin keys are
    tied to the farm password** (2026-09-27): on an open farm the key rides the snapshot; with a password
    it is `null` there and a client holding the password fetches it from `GET /lol/plugin-keys`
    (`selfServer.js`; the client side is `farmSelect.ts` `applyPluginKeys` + `index.ts`).
  - **The panel's port is held from `lol up`'s start** (`net.js` `holdPort`, released just before `startSelfServer`;
    [WSL_PORTS_PLAN](../plans/WSL_PORTS_PLAN.md), built 2026-11-27): on Windows, WSL in mirrored networking reserves
    4,096 ports while its VM runs, chosen at the VM's boot among the ports not in use then (40525–44620, 37795–41890,
    36430–40525 seen on the PRO 6000), and the farm's first WSL call can be that boot. A port it cannot hold while
    nothing answers there gets one line naming WSL and the cure. The beacon binds no fixed port (it sends *to* 41998
    from an ephemeral one); only a coordinator's peer listener binds UDP 41998, at boot, not held.
  - Also: beacon group **`239.255.43.10:41998`** (+ httpPort `41997`), distinct from ComfyQ; coordinator mode;
    `lol fleet`/`lol bench`; `modelAlias` + the interactive picker in `lol up`; `lol install` (Ollama, the
    LiteLLM venv, `models` + `preinstall` — `gemma4:12b` for reading documents beside vLLM; a Qwen3.8-27B staged for
    12 GB cards until 2026-11-10 — the SearXNG/OCR venvs, document
    search when it is on — by default, with an NVIDIA GPU — (the llama.cpp build + EmbeddingGemma 2), and the llama.cpp
    engine's weights only when enabled). The farm's advertised `version` is the Farm app's
    (`LOL_FARM_VERSION`), falling back to `farm/package.json`.
- **health (M6)** — the farm advertises `host` (GPU/VRAM/RAM/cores) + `usage` (live GPU util/VRAM +
  connected clients) in the snapshot; `lol status`, the admin panel and the shell's farm cards show it.


## Backend: the `lol` farm CLI & config

Node CLI, npm‑style (mirrors ComfyQ's config‑driven Node server). Single source of truth is a
declarative config; the CLI orchestrates everything from it.

`lol.config.json` (example — every key has a default, and the file holds only what differs: the Farm app writes its
changes, and `lol init` / `lol install` scaffold the name only; until 2026-11-05 (farm-v0.0.52) they wrote every
default, which froze them, an old `vllm.version` among them):
```jsonc
{
  "name": "Studio Farm",                 // friendly name shown in the client
  "beacon": { "enabled": true, "group": "239.255.43.10", "port": 41998, "intervalSec": 5, "httpPort": 41997 },
  "proxy":  { "port": 4000, "host": "0.0.0.0",   // port = the seat gate; LiteLLM on 127.0.0.1:port+1 (seatGate false: LiteLLM on port)
              "masterKey": null,                 // the shared farm password (null = open LAN)
              "seatGate": true, "seatIdleSec": 900 },
  "models": [ { "id": "gemma4:26b", "default": true } ],   // Ollama catalog = the DEFAULT engine's serving set
  "modelAlias": null,                            // optional stable name for the default Ollama model
  "preinstall": [ { "id": "gemma4:12b" } ],      // downloaded, never served: reads scanned pages beside vLLM
  "ollama": { "hosts": ["http://127.0.0.1:11434"], "numParallel": 2, "maxLoadedModels": 1,
              "flashAttention": true, "kvCacheType": "q8_0", "keepAlive": "-1",
              "contextLength": "auto" },         // probed per box; a number pins it
  "llamacpp": { "enabled": false,                // OPT-IN: ONE .gguf served as `alias`
                "alias": "assistant",
                "model": "https://huggingface.co/unsloth/Qwen3.8-27B-GGUF/resolve/main/Qwen3.8-27B-UD-IQ2_S.gguf",
                "contextLength": "auto",         // min(native max, VRAM budget); a number pins it (over-size warns)
                "parallel": 1, "kvUnified": true,// one KV pool shared by the slots; false = hard split
                "kvCacheType": "q4_0", "mtp": false, "cacheRam": "auto" },   // mtp needs UD-Q2_K_XL+
  "vllm": { "enabled": false, "root": null,      // OPT-IN from the panel: vLLM run by the farm (in WSL2 on Windows)
            "port": 8100, "alias": "assistant", "model": "qwen3.6-35b-a3b",   // a list id (five built in: config.js VLLM_LIBRARY)
            "contextLength": 131072, "parallel": "auto", "kvCacheGib": "auto" },   // 128k each by default (2026-11-21)
  "external": { "enabled": false, "alias": "assistant", "baseUrl": "http://127.0.0.1:8000/v1",
                "contextLength": 32768, "parallel": 4 },   // a server the farm does not run; DECLARED values
  "websearch": { "enabled": true }, "ocr": { "enabled": true }, "tts": { "enabled": false },
  "embed": { "enabled": "auto", "port": 8894 },  // document search: 'auto' = on with an NVIDIA GPU
  "storage": { "dir": null, "ollama": null },   // one folder for the farm's models (the panel's Model storage)
  "preset": null,                                // the panel's preset, { id, applied } (Presets)
  "start": null,                                 // the panel's start, { id, engine } (Get started)
  "admin": { "token": null }                     // null = a fresh token per `lol up`, printed in the banner
}
```
Full reference, and the name-uniqueness rule (a per-model name may not duplicate another served name):
[farm/README.md](../../farm/README.md#config--lolconfigjson).

CLI commands:

| Command | Does |
|---|---|
| `lol init` | Scaffold a `lol.config.json` (the name only; every other key keeps its default). |
| `lol up` / `serve` | Probe an external engine; ensure Ollama (start a local one if down); pick the Ollama models (prompt / `--model` / `--no-pick`); pull what's missing; start llama-server if enabled (fall back to Ollama on failure); check vLLM if it is the engine (keep a matching one, else queue its start); size the Ollama context; start vLLM as the job "Starting vLLM" (with speech output on: once the farm is public); generate `litellm/config.generated.yaml`; start LiteLLM on loopback + the seat gate on `proxy.port`; start the plugins; start the beacon, `/lol/self` and the admin panel; print the admin token. Foreground. |
| `lol models ls` / `add <id>` / `rm <id>` / `pull` | Manage the Ollama catalog in `models` (then `lol up --no-pick`). |
| `lol status` | Health of each Ollama host + the proxy + which models are loaded. |
| `lol down` / `stop` | Stop the proxy, `llama-server`, the farm's Basalt (and its key file), every plugin (SearXNG, TTS, OCR, Classify, speech to text, the message bus, document search, the SVG tracer and its vLLM; ComfyQ's listener ends with `lol up`) and the beacon (and any Ollama it started), and the vLLM the farm runs (from the runtime file, else the config; never an operator's vLLM the farm only downloaded a model for). A recorded process number is stopped only while its command line says it is this farm's program and it was running when the record was written (`savedAt`, 2026-12-31) (`proc.js` `ownRuntime`; `lol up`'s clean-up of a dead run and the Farm app's `reapStaleFarm`, which calls the same code, too): Windows runs no quit handler at a restart or a logout, the runtime file outlives them, and its numbers go to other programs, which are named in the log and left alone (review n° 30, 2026-12-08; since Farm app farm-v0.0.62). |
| `lol install` / `setup` | One-time, idempotent bootstrap: Ollama, the LiteLLM venv, every `models` + `preinstall` entry, the SearXNG + OCR venvs, document search when it is on (the llama.cpp build + EmbeddingGemma 2, ~0.6 GB), and (only when `llamacpp.enabled`) the llama.cpp build + weights. Never vLLM: the panel's vLLM section installs it. |
| `lol fleet` / `lol bench` | Every farm on the LAN; load-test N concurrent chats before a workshop. |

Notes:
- The CLI **generates** `litellm/config.generated.yaml` (routing least-busy, `num_retries` 3,
  `allowed_fails` 1, cooldown 60 s — none when no model has a second deployment to fail over to). On Ollama
  each host becomes a deployment of the same `model_name`
  (e.g. `gemma4:26b`), so LiteLLM load‑balances + fails over; with llama.cpp, vLLM or an external server serving, one
  OpenAI‑compatible deployment (+ coordinator peers) replaces the Ollama catalog. LOL never hand‑edits routing; it's
  derived from `lol.config.json`.
- Model choice = the admin panel (live), or edit `models` (or `lol models add`) + `lol up`. Clients see the
  catalog via the endpoint's `/v1/models`; OWUI's and LOL Vibe's pickers handle per‑chat selection.
- Prereqs (documented in `farm/README.md`): Ollama installed per box; LiteLLM available (pip/binary) —
  `lol install` bootstraps both. The CLI spawns/supervises them; it doesn't reimplement them.
- The beacon is adapted from ComfyQ's `server/federation/beacon.js` (see Discovery).
