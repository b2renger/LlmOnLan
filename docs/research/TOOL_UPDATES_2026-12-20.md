# Tool updates, 2026-12-20 (the coding lab's run, session n° 40)

The Qwen4 watch and the open-weights watch (the `lol-session` skill), checked 07:47–07:50 local (06:47–06:50 UTC)
against [yesterday's daily check](TOOL_UPDATES_2026-12-19.md) (12:05 UTC) and its 19:50 addition. Sources: `gh api` on
each repository's releases, tags and closed pulls (kept by `merged_at`, never `gh search prs`), Hugging Face's API,
`ollama.com/library`, Unsloth's models page (its `.md`).

## What changed for us

- **Ollama's library has Muse Glimmer 1.5**, and **Ollama v0.40.25 is released** (it was `rc0` yesterday; notes
  unchanged: *"Add muse-glimmer-1.5"* #20680, Mistral 5 in the MLX runner only, llama.cpp b13494).
  `ollama.com/library/muse-glimmer-1.5` (22.9K downloads, *vision*, *tools*, *thinking*, Apache 2.0): six tags, `latest`
  = `30b` (19 GB, 1M context, text and image), `30b-q4_K` (19 GB), `30b-gguf-bf16` (65 GB), and two marked MLX
  (`30b-nvfp4` 19 GB, `30b-mlx-bf16` 65 GB). **This is the first road to Glimmer on the engine a farm runs by
  default.** The Farm app pins Ollama v0.40.21, so it needs a pin bump. Not checked: which Ollama version the page
  asks for, whether `latest` loads on Windows with CUDA, its speed. `ollama.com/library/nemochonk` and `mistral5`: 404
  still.
- **vLLM's `main` has a recipe for Muse Glimmer 1.5 that names our two machines** (#75897, merged 2026-12-19 23:16
  UTC; #75925, 2026-12-20 04:51 UTC: *"Add RTX 5090 / RTX Pro 6000 and default DGX Spark to NVFP4"*):
  `recipes/models/meta-models/Muse-Glimmer-1.5-30B.yaml`, DGX Spark *verified* (`--gpu-memory-utilization 0.7`), RTX
  PRO 6000 *supported*, the NVFP4 checkpoint the default on both, its DFlash 2 drafter with `--max-num-seqs 64`, the
  parsers `muse_glimmer`. **Not in a release, and not on `main` either:** `min_vllm_version: "0.36.0"`,
  `nightly_required: true`, `pip: false`, *"Serve from the Muse Glimmer 1.5 image until a vLLM release carries the
  model"* (`vllm/vllm-openai:muse-glimmer-15`); the model's own pull, #75696, is open. Its guide repeats Meta's advice:
  temperature 1.0, top-p 0.95, top-k 64 (what the lab used), and *"`high` or `xhigh` reasoning effort for coding and
  agentic work"*.
- **vLLM: Mistral 5 Nano on the DGX Spark and RTX Blackwell** (#75682, 2026-12-19 14:15 UTC, a follow-up of #75326):
  the stock CUDA 13.2 wheel, no code change; the recipe marks the Spark *verified* (`--gpu-memory-utilization 0.65
  --max-model-len 262144`) and the RTX PRO 6000 *supported* with **`--max-num-seqs 32`**, *"which that testing needed
  to fit a 1M-token KV cache in 96 GB"*: the seat count the lab found right for Nano on Basalt too. Its warning for
  both: the cu132 wheel's MoE kernels are PTX that an R580 driver cannot compile. On `main`, in no release.
- **vLLM: still no release with Qwen4.** v0.35.0 the newest release, `v0.36.0rc1` the newest tag, as yesterday. 15
  merges since yesterday's check (the 300 closed pulls most recently updated, the oldest updated 12-17); none names
  Qwen4 or SM120 beside the three above and #75904 (a Mistral tool-call fix). #71879 (Qwen4's tokenizer without remote
  code) still open, last updated 2026-12-13. Remote code stays refused (DECISIONS 2026-12-07).
- **Basalt:** no release after v0.10.0 (2026-12-19 16:37 UTC); `main` is 149 commits ahead of it, this morning's on
  Muse Glimmer (*"a system message after the first stays a system turn"*, *"thinking_temperature applies to the
  thinking the model opens itself"*), Mistral 5 and the server's memory accounting. Its README: no model added since
  Glimmer 1.5.
- **llama.cpp:** newest build b13527 (06:37 UTC); the lab used b13507. **SGLang:** v1.0.0 still; #55182 closed without
  a merge, unchanged.
- **Unsloth:** no repository newer than `Muse-Glimmer-1.5-30B-GGUF` (created 12-18; `/api/models?author=unsloth`
  by creation date). Its models page lists guides the 12-16 baseline had missed (Mistral Large 4, MiniMax-M3.1-Flash,
  Nemotron 3.5 Bolt and Super VL, Muse Spark Open, EmbeddingGemma 2, Inkling): their repositories date from October
  and November, so they are old guides, not new models.
- **The Hub:** no new Qwen4 checkpoint from Qwen, nvidia or RadixArk; Meta's eight Glimmer 1.5 repositories last
  touched 12-18/19; Basalt's packs unchanged (`jesdga/Muse-Glimmer-1.5-Basalt` 12-19).

## What it means for the plans

- **CODING_LAB_PLAN step 7 (a farm entry for the model that earns it) has a second road for Glimmer:** Ollama, the
  farm's default engine, once its pin moves to v0.40.25 and one measurement says how it serves a class there (the lab
  measured Glimmer on llama.cpp b13507: 84 tokens a second for one person, 16 people under way; Ollama carries
  b13494). Basalt stays the fast road (224 for one, 48 under way) and the one that needs the farm's setup to know a
  second pack. A question for the owner with the report, not work started.
- **vLLM is not a road for Glimmer or Nano yet:** both wait for v0.36.0, as Qwen4 does.

## The other tools we pin (07:51–07:52)

Read from each project's releases (`gh api …/releases/tags/<tag>`, the notes' own words), compared with 2026-12-16's
table. Nothing was run.

| Tool | Our pin | Newest | For us |
|---|---|---|---|
| Open WebUI | 0.14.0 | **0.14.3** (0.14.1 on 12-17, 0.14.2 and 0.14.3 on 12-18) | **Three security releases, and a change that touches our contract** (below). |
| Electron (45) | 45.7.0 | **45.8.2** (12-18; 45.8.0 on 12-16, 45.8.1 on 12-17) | Chromium 156.0.8078.149 → .157 → .159, *"Backported fixes from upstream ANGLE, Chromium, Dawn, PDFium, Skia and V8"*, and Node.js 24.24.0 (we test on 24.23.0, Electron 45.7.0's). No line on webviews, the single-instance lock or the updater. Worth the next client release. |
| The coding agent's Node (24) | 24.24.0 | 24.24.0 | Nothing new. |
| LiteLLM | 1.108.19 (LTS) | **1.108.33** (12-18; 1.108.32 on 12-16); 1.114.2 outside the LTS line | 1.108.32 fixes four access-control faults of LiteLLM's own admin and keys (not what a farm exposes: the gate is in front) and `/v1/messages` *"returning 400 for OpenAI models that do not reason"*. 1.108.33, *Action required*: *"Send a `Content-Type` that matches the request body, mislabeled requests can now get 401 or 403"*. The farm's gate forwards clients' requests to LiteLLM, so a bump needs the farm's suite and one real chat and one `/v1/messages` call through a scratch farm. |
| python-build-standalone | 20261201 | 20261215 | As on 12-16: no bump. |
| llama.cpp | b13368 | b13527 | The lab ran Nano and Glimmer on b13507 by hand (Mistral 5 needs b13467 or later, Glimmer 1.5's vision b13507). A farm entry for either on llama.cpp needs the pin past those. |
| Ollama | v0.40.21 | v0.40.25 | Muse Glimmer 1.5 (above). |

**Open WebUI 0.14.1 to 0.14.3.** Each one's notes: *"This release contains **security fixes**. We **strongly recommend
updating** all deployments **as soon as possible** … These fixes are **not listed in this changelog**; we will publish
the security advisories for them immediately following CVE assignment."* 0.14.1 and 0.14.2 each carry *"database schema
changes"* (the client copies the database before a new version's first start, `keepDbBeforeEngine`). And 0.14.2:

> *"If you were signed in through a browser, sign in again after upgrading. Open WebUI now keeps browser tokens in
> HTTP-only cookies and renews short-lived access tokens without interrupting an open chat."*
> *"Browser sign-ins no longer return a token in the response, and admins can no longer copy a JWT from Settings >
> Profile. Browser clients should use cookies and send changes from the same origin as Open WebUI."*

**Our client reads that token.** `shell/renderer/app.js` reads `window.localStorage.token` in the Open WebUI webview in
five places (lines 583, 617, 648, 728, 763): it waits for it before it shows the webview, checks it with
`GET /api/v1/auths/`, and sends it with the three user-settings writes the contract lists
([owui-contract](../context/owui-contract.md), the *Webview* row). If 0.14.2 no longer puts a token in `localStorage`,
the client would wait and then show Open WebUI unchecked, and the date line, the web-search undo and the Blender
selection would not be written. **Not checked:** what 0.14.2 leaves in `localStorage` (the notes do not say); nothing
was run on 0.14.x. By the prime directive a bump that needs a change in our shell is a separation defect to redesign,
so this is a question for the owner before any bump: [plans](../plans/README.md) ▸ 4.
