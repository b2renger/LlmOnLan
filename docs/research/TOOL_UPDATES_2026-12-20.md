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
selection would not be written. **Not checked** at the time of this note: what 0.14.2 leaves in `localStorage` (the
notes do not say). **Measured the same day on 0.14.3: the section at the end of this file.** By the prime directive a bump that needs a change in our shell is a separation defect to redesign,
so this is a question for the owner before any bump: [plans](../plans/README.md) ▸ 4.

## The daily check, 12:41–12:43 local (11:41–11:43 UTC): what changed since 06:50 UTC

Done ahead of the 13:03 cron, with the lab's last run ended. The same sources, plus one that was missing: **each
watched organisation's own newest uploads** on the Hub (`api/models?author=<org>&sort=lastModified` for nvidia,
RadixArk, unsloth, Qwen, mistralai, deepseek-ai). A search by a model's name cannot find a model nobody has named
yet, and it had missed the first item below for two days.

- **NVIDIA's Nemotron-Labs Cascade-3-30B-A3B** (`nvidia/Nemotron-Labs-Cascade-3-30B-A3B`, created 2026-12-18 05:31
  UTC, 4,868 downloads): *"an open 30B Mixture-of-Experts (MoE) model with 3B activated parameters that delivers
  best-in-class agentic coding capabilities"*, post-trained from Nemotron 3 Nano's base, under the OpenMDW 1.1
  licence; its card's table gives a context limit of 1,048,576 tokens. **A coder of Glimmer's size, from the maker
  of our cards.** The card's own results table (its makers' numbers, not ours) has a column *Qwen4 35B-A3B* and a
  column *Muse Glimmer-30B* (the card does not say which Glimmer; ours is 1.5): SWE Verified 75.7 (that Glimmer
  76.0), SWE Multilingual 73.1 (66.9), SWE Pro V1 59.4 (51.2), Terminal Bench 2.1 85.3 (Glimmer 51.7, Qwen4 85.7),
  DeepSWE v1.1 55.4 (Qwen4 61.8), NL2Repo 55.6 (Qwen4 51.7). On Terminal Bench 2.1 that table has Qwen4 far above
  its Glimmer column, the opposite of our tiers, where Glimmer 1.5 is the coder: another version perhaps, and our
  tasks are small and near their ceiling ([the report](CODING_LAB_REPORT_2026-12-20.md), point 4).
  **What it needs, by its card:** `vllm>=0.25.1` with **`--trust-remote-code`** and a reasoning parser file fetched
  from the repository (`scripts/nano_v3_reasoning_parser.py`), `--tool-call-parser qwen3_coder`, temperature 1.0 and
  top_p 0.95. Its `pipeline_tag` is `text-generation` and the card has no word on pictures (not checked beyond the
  card). GGUFs exist from community accounts only (the two most downloaded: `Jpluethe/…-GGUF`, `netprojects/…-GGUF`);
  none from Unsloth, bartowski or NVIDIA, no NVFP4 and no Basalt pack seen. **For us:** a candidate for the lab's
  coder seat beside Glimmer, to run on the lab's own tiers once a GGUF from a source we already use exists
  (Cascade 2, on the same base, has a bartowski GGUF; Cascade 3 on llama.cpp was not run here). Not a model a farm lists (the owner's rule of
  2026-12-18: every model a farm lists sees pictures), and on vLLM it runs the repository's code, which stays the
  owner's call. **Not measured, not downloaded.**
- **No release since the morning:** vLLM (v0.35.0; the tag v0.36.0rc1; #71879 open, untouched since 12-13; Glimmer's
  model pull #75696 open), Ollama (v0.40.25), SGLang (v1.0.0), Basalt (v0.10.0), Open WebUI (v0.14.3), Electron
  (45.8.2), LiteLLM (1.108.33 on the LTS line).
- **vLLM's merges since 06:50 UTC** (`pulls?state=closed`, kept by `merged_at`): one that touches the words we
  follow, #75922 *"Fix MoE LoRA on mxfp4 triton and WNA16 triton experts"*: not ours (no LoRA here).
- **llama.cpp b13527 → b13542:** 15 commits, mostly OpenCL and Metal; one on a drafter we use by hand, #35226
  *"check draft devices for DFlash feature buffer access"*. Nothing on Qwen4, Glimmer or Mistral 5.
- **Basalt's `main`:** 192 commits ahead of v0.10.0 (149 this morning), on Mistral 5 and MXFP4 prefill; no release.
- **Unsloth's models page:** byte for byte this morning's copy (19,972 bytes).
- **The Hub, by organisation:** nothing newer than this morning's check from nvidia, RadixArk, Unsloth, Qwen,
  mistralai or deepseek-ai (the newest: Unsloth's Glimmer GGUF, 12-19 23:57 UTC, already noted). The searches by
  name (Qwen4, Glimmer, Mistral 5, DeepSeek V4.1: 400 entries each, reaching back before the morning's check) show
  only community fine-tunes and re-quantizations since then.

## Open WebUI 0.14.3 under the released client, measured (12:56–13:06 local)

**How.** A 0.14.3 sidecar built in the session's scratch folder: a copy of `sidecar/build-sidecar.mjs`, `launcher.py`
and `BUNDLE_REV` beside an `OPENWEBUI_VERSION` that says 0.14.3 (12:56:06–13:00:03; `pip show open-webui`: 0.14.3; the
repository's pin was not touched). Then the client's release check on it (`REH_SIDECAR=<that folder>`, the packed
client 0.2.30+n39.2, a scratch farm on Qwen3.6): once to its end, once with `--keep` to look inside the running
client over its debug port. Every call below was made in the check's own scratch profile.

- **Open WebUI 0.14.3 starts under the client** (ready 11.4 s and 9.7 s after a first start, health 200).
- **The release check fails at its first step inside Open WebUI:** *"its sign-in with no password gave no token in
  20 s"*. `POST /api/v1/auths/signin` with no `Origin` header answers **403**, *"Invalid request origin."* With
  `Origin` set to Open WebUI's own address it answers 200, and the reply holds **no `token`** (its keys: `id`, `name`,
  `role`, `email`, `profile_image_url`, `expires_at`, `permissions`): the token comes as two cookies, `token` and
  `refresh_token`, both `HttpOnly`.
- **In the client's Open WebUI page there is no `localStorage.token`** (the keys there: `theme`, `sidebar`,
  `showTabs`, `locale`), and a script sees no cookie.
- **The client stays on *"Starting your local chat… Finishing sign-in to Open WebUI."*, with Open WebUI hidden.**
  Read every 20 s: still so at 13:05:35, 3 min 40 s after Open WebUI was ready (13:01:55). Not watched longer. The
  code shows the page after four reloads without a token (`MAX_AUTH_RELOADS`, a wait of up to 20 s each); why it had
  not by then was not looked into.
- **The same calls answer from that page with the cookie alone:** `GET /api/v1/auths/` 200,
  `GET /api/v1/users/user/settings` 200, `POST /api/v1/users/user/settings/update` 200; with an `Authorization`
  header that carries no real token, 401. The page is signed in; it is our read of the token that finds nothing.

**What it means.** The security releases cannot be taken by moving the pin. The released client would not show Open
WebUI for minutes at least, and the date line, the web-search undo and the Blender selection would not be written
(each of the five places returns early without a token). A client that sent no token for the check and the three
settings calls would pass this point on 0.14.3, **and on 0.14.0 too** (the same probes on the released 0.14.0
sidecar, 13:13: its sign-in already sets the `HttpOnly` cookie `token` beside the token in the JSON and in
`localStorage`, and the check, the settings read and the settings write answer 200 from the page with the cookie
alone). The release check's own sign-in would need the `Origin` header and the cookie. A bump that needs a change in our shell is, by the prime
directive, a redesign for the owner to approve: the question is in
[the session's summary](../sessions/2026-12-19-n40.md).

Kept for the next measurement: the built sidecar (about 2.8 GB) in `C:\Users\ateliernum\AppData\Local\Temp\claude\bbadc7d622caa5ae\2293c17f-df33-4d3c-b08d-1ee9ddc9f066\scratchpad\ow0143\build\sidecar`.

## The daily open-weights check, 2026-12-20 13:16–13:17 local (12:16–12:17 UTC)

The cron's own check, 35 minutes after the one above; against 06:50 UTC for the merges.

- **vLLM: still no release with Qwen4.** v0.35.0 the newest release (`gh api …/releases?per_page=3`); the newest tag
  `v0.36.0rc1`, as noted on 12-19 (`…/tags?per_page=6`). `Qwen4MoeForConditionalGeneration` is in `registry.py` at
  that tag and on `main` (`…/contents/vllm/model_executor/models/registry.py?ref=`), as since #71659; PyPI's newest
  is 0.35.0 with no 0.36 pre-release (`pypi.org/pypi/vllm/json`); Docker Hub has no `v0.36.0rc1` or `rc0` tag (404)
  and still has `vllm/vllm-openai:qwen4` (200). #71879 (Qwen4's tokenizer without remote code) open, untouched since
  12-13.
- **Merged since 06:50 UTC:** 11 pulls (three pages of `pulls?state=closed&sort=updated`, 300 entries, back to
  12-17; kept by `merged_at`). **None names Qwen4** in its title or body. Two touch words we follow: #75922 (above)
  and **#70823** (12:08 UTC), *"Prefer Humming over Marlin for NVFP4 W4A16 on SM121"*: on the DGX Spark, a
  weight-only NVFP4 model under `--linear-backend auto` takes the Humming kernels; its author's numbers,
  *"Muse-Glimmer-30B-NVFP4 prefill -39 % at 512 tokens and -38 % at 2048, decode +1-3 %"*, and *"SM120 and every
  other device unchanged"*. For us: Glimmer's NVFP4 on a Spark would read prompts faster on vLLM, on `main` only and
  with `humming-kernels` installed; not the PRO 6000. Not run.
- **Qwen4's recipe** (`recipes/models/Qwen/Qwen4-35B-A3B.yaml`): last commit `0e10d767`, 2026-12-17 (#73077, ROCm),
  unchanged (`…/commits?path=`).
- **Ollama:** v0.40.25 the newest (`…/releases`); `ollama.com/library/qwen4/tags` lists the same eight tags as on
  12-16, 12-18 and 12-19 (`latest`, `35b-a3b`, `-q4_K_M`, `-bf16`, `-gguf-bf16`, `-mlx-bf16`, `-nvfp4`,
  `-dflash2-nvfp4`; compared with the three saved copies).
- **SGLang:** v1.0.0 the newest; #55182 closed without a merge, as on 12-18. **llama.cpp:** b13544 (12:10 UTC).
- **Basalt:** v0.10.0 the newest; its README is byte for byte the copy of 12-19 (13,970 bytes), so its model table
  has no new model (`gh api repos/jesdga95/basalt/readme`).
- **Unsloth's model guides:** the page is byte for byte this morning's (19,972 bytes): no new guide.
- **Qwen4 checkpoints on the Hub** (`/api/models?author=<a>&search=Qwen4`): Qwen 2 (the model and its FP8, 12-08),
  nvidia 1 (NVFP4, 12-17), RadixArk 2 (NVFP4 and Dflash2, 12-07), RedHatAI 2 (MXFP4xFP8 and NVFP4, 12-11): nothing
  newer than the last check.

