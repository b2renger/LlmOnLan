# BASALT_ENGINE_PLAN: Basalt as a farm engine, for NVIDIA Blackwell only

**Status:** approved by the owner, 2026-12-16 (the chat, 13:56–14:00: *"Lets try to run basalt as an alternative new
engine now and its tests, before tonight (it should be mentionned in plain text in the farm that it runs only on
blackwell)"*; *"Today, stop the farm"*, *"In farm-v0.0.64"*). Written 14:30 by session n° 35.
**Phase 1 built and measured the same day** (`ce2818c` to `7e22966`; RESULTS ▸ *Basalt on the RTX PRO 6000*): in the
test build 0.0.63+n35.3 (T14), released in farm-v0.0.64.

The study: [BASALT_2026-12-16](../research/BASALT_2026-12-16.md). Privacy: [privacy.md](../context/privacy.md) ▸ *The
farm's Basalt engine*.

## What it is

[Basalt](https://github.com/jesdga95/basalt), a local OpenAI-compatible server, measured fast on the RTX PRO 6000
(BASALT_2026-12-16).
- **It runs only on NVIDIA Blackwell GPUs:** compute capability 12.0 (RTX 50 series, RTX PRO Blackwell) or 12.1 (DGX
  Spark).
- **Windows x64 first;** the Sparks (Linux arm64) are a second step.

## Phase 1 (today): Basalt in the `external` engine slot, started and stopped by the farm

The farm already routes, gates, reports and switches to an `external` engine. Basalt takes that slot, and the farm
runs its process, as it runs llama-server. **No fifth engine name:** a fifth name would touch about 40 places (the
explorer's map, 2026-12-16).

1. **Config:** `external.basalt`, null by default (an operator-run external server is unchanged). When set:
   - `{ root, pack, port, maxRunning, kv, vision, cudaBin }`:
     - `root`: the unpacked release, its `.venv` made by `uv sync`;
     - `pack`: a `.basalt` file;
     - `port`: default 8781;
     - `kv`: default `int8`;
     - `cudaBin`: the folder with `cublas64_13.dll`; null = found from `CUDA_PATH`, then the Ollama runtime's `cuda_v13`.
   - `baseUrl` is the loopback address on `port`.
   - `apiKey` is made at each start, in memory, and handed to Basalt through a file in the farm's runtime folder,
     never on its command line.
   - `contextLength` becomes `--max-context`, `parallel` becomes `--max-running` (the gate's seats: never Basalt's
     default of 1), and `vision` becomes `--vision dynamic`.
2. **Its command,** always: `basalt serve <pack> --host 127.0.0.1 --port P --api-key-file F --totals-file none
   --max-running N --max-context C --kv K`.
   - Never `debug`, never `conversation-cache-dir` (privacy.md's conditions).
   - PATH gets `cudaBin`.
   - A pure `basaltArgs(config)` builds it, and a test holds every condition.
3. **Lifecycle,** as llama.cpp's:
   - **Start:** spawn at boot and at a switch to `external`, then wait for `/health` with `"loaded": true`. A 62 GB pack
     takes minutes.
   - **Stop:** kill the tree at a switch away and at `lol down`.
   - **The runtime file** records its pid (`basaltPid`), so a stale one is cleared at the next start.
   - **A crash** marks the engine down, as an external server that stops answering does today.
4. **Blackwell only, in plain words:**
   - `detectHardware` also reads `compute_cap`.
   - A start on another GPU is refused, saying *"Basalt runs only on NVIDIA Blackwell GPUs (RTX 50 series, RTX PRO
     Blackwell, DGX Spark); this computer's GPU is <name> (compute capability <x>)."*
   - The panel's engine section says *"Basalt: runs only on NVIDIA Blackwell GPUs"* with the GPU it found.
5. **Its speed and load:**
   - A pure `basaltSample` in `perf.js` reads its Prometheus `/metrics` (asked with `Accept: text/plain`):
     - `basalt_requests_running` → busy;
     - `basalt_requests_waiting` → waiting;
     - `basalt_request_slots` → slots;
     - `basalt_generation_tokens_total` and `basalt_decode_seconds_total` → tok/s while generating.
   - The Performance card and LOL Vibe's strip read it as they read a vLLM's.
6. **Tests:** the argv and env (every privacy condition), `basaltSample` on a real metrics text, the Blackwell
   refusal, and the panel's sentence. Then the real thing once on this computer: Basalt's own `--mock-engine` behind a
   scratch farm (no GPU), then the 8-bit Qwen4 pack.
7. **Docs:** farm.md, farm/README.md, status.md (*not released yet*), and the panel's words.

## The advisor's points, kept (14:30)

- **The measurement does not wait for phase 1:** Basalt is started by hand behind a scratch farm's `external` block, as
  the mock was. The code follows the measurement.
- **Readiness:**
  - `/models` may answer while a 62 GB pack loads: the farm reads `/health`'s `loaded` field;
  - boot does not fall back to Ollama while it loads;
  - the gate answers `lol_engine_starting` meanwhile, as for vLLM.
- **The contract `external` = operator-run stays true when `external.basalt` is null:**
  - a test that such a server is still never stopped;
  - the stale-pid kill goes through `ownRuntime` with Basalt's root (review 2026-12-08 H1).
- **The key file:**
  - in the farm's runtime folder, deleted at stop;
  - `.gitignore`d and kept out of farm-app's `extraResources`;
  - also in LiteLLM's generated config: *on disk, loopback only*.
  - `totals-file none` is asserted whether flags or a config file are used.
- **Basalt's model id:** `--alias` where the command line takes it, else read from `/v1/models` before LiteLLM's
  route is written.
- **`fetchMetrics`** sends `Accept: text/plain`: Basalt's `/metrics` is JSON by default.
- **How the operator turns it on** (phase 1): the farm's config gets `external.basalt` once, and the panel's External
  **Serve** switches to it. The release and the pack move from a session's scratch folder into the farm's model
  storage before T14.

## The measurement (today, the Farm app stopped about 2 hours, the owner's yes)

Basalt's 8-bit Qwen4 pack on the whole card, behind a scratch farm:
- the gate's 28 items, thinking off and on;
- people at once: 30 addresses, then conversations of 8k at 30 and 64 people, and near-full ones;
- the coding agent's five tasks with LOL Vibe's eight skills;
- French, and long text.

The same benches as vLLM 0.33.0's class sweep and night n° 34's Qwen4 on Ollama: a RESULTS section, *Basalt on the
RTX PRO 6000*.

## Phase 2 (a later plan, the owner's word)

- **The operator does everything from the app:** the release downloaded and its minisign signature checked, the packs
  downloaded and checked, all from the panel.
- **Presets and the capacity page** with Basalt's measured seats.
- **The Sparks.**
- `--private` once a Basalt release has it.

## T14

farm-v0.0.64's test build is remade with phase 1, and T14 gains a Basalt step.
