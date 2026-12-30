# Tool updates, 2026-12-30 (night n° 50)

## The Qwen4 watch, 02:42 to 02:56 local (01:42 to 01:56 UTC)

Compared with [yesterday's daily check](TOOL_UPDATES_2026-12-29.md) (12:03 UTC). Sources: `gh api` on each repository's
releases, branches, pulls and commits; Docker Hub's tag API; nodejs.org's `index.json`; Hugging Face's API; Unsloth's
and Ollama's pages.

### New: Unsloth replaced its Qwen4 files on 28 December ("Dynamic v3.5"), and our watch had missed it

- **What:** eleven uploads to [unsloth/Qwen4-35B-A3B-GGUF](https://huggingface.co/unsloth/Qwen4-35B-A3B-GGUF) between 14:15
  and 14:21 UTC on 12-28. The files keep their names. UD-Q5_K_S, UD-Q5_K_M and UD-Q6_K_XL are not redone yet.
- **What its author says**
  ([the page](https://unsloth.ai/docs/basics/dynamic-3.0-ggufs/unsloth-dynamic-3.5-ggufs)), not measured by us: 10 to
  20 % less thinking than other makers' files of the same model, at a higher score; on Terminal Bench 2.1 with no time
  limit, UD-Q4_K_XL 80.5 % against 83.5 % for the FP8 original.
- **For us:** nothing the farm serves today uses these files. The panel's Qwen4 on Ollama is Ollama's own
  `qwen4:35b-a3b` (37 GB, unchanged for two weeks); Basalt and vLLM have their own formats. It matters for a small farm
  on llama.cpp and for the *LlmOnLan at home* idea (Strata, the owner, 12-29): UD-Q4_K_XL is 36.6 GB, the size we
  serve on Ollama. Less thinking is the point to measure: Qwen4 *thinks past 24,576 tokens before one big write* was
  night n° 34's one weakness. A measurement for a night with the GPU free, and a 37 GB download: to ask for first.
- **Why it was missed:** the watch lists a maker's uploads by the date a repository was **created**, and these are new
  files in an old one. The daily check now has to read `lastModified` too, and the commits of the Qwen4 repositories.
- **A remark on that page worth a check of our own:** when a client removes the model's earlier thinking from the
  conversation, Qwen4 begins to skip its thinking (42 % of the turns against 16 %), and after twenty turns without, 94 %
  of the time. Whether LOL Vibe's coding agent sends the earlier thinking back to the farm was **not checked**.

### vLLM: still no release with Qwen4 (newest v0.36.0, 12-25)

- No release, no `releases/v0.36.1` or `v0.37.0` branch. The built-in tokenizer (#71879, merged 12-29 08:33 UTC) is in no
  image either: Docker Hub's newest nightly is still `e48a6315` (12-29 07:12 UTC), built before it.
- **Merged since 12:00 UTC yesterday:** 44 pulls (three pages of `pulls?state=closed&sort=updated`, kept by `merged_at`).
  One touches the layers Qwen4 is made of, #77955 (Mamba2 and Gated DeltaNet share their decode planning): a refactoring, its
  author says, with kernels and settings unchanged, throughput −0.20 to +0.27 %, tested on a data-centre card. By their titles, none is
  about Qwen4 by name or a consumer Blackwell card. #75362 (*a retryable error for requests cut off at
  the shutdown deadline*) is the one a farm's restart would show, once released.
- `recipes/models/`: one commit (#78712), none of Qwen4's.

### Elsewhere

- **Basalt:** v0.12.0 (12-28) is still the newest; its `main` moves (refactoring, 01:11 UTC today).
- **Ollama** v0.40.26 (12-24), **SGLang** v1.0.1 (12-22): unchanged. **llama.cpp** b13810 (12-29 23:46 UTC; our pin b13368).
- **Unsloth's model guides:** 81 paths, as yesterday.
- **The watched organisations** (by `lastModified`): nothing new from nvidia, RadixArk, Qwen, mistralai or deepseek-ai.
- **Nemotron 4:** no weights.

## The tools we pin

| Tool | Our pin | Newest | For us |
|---|---|---|---|
| Open WebUI | 0.14.3 | 0.14.3 (2026-12-18) | Current. |
| The coding agent's Node (24) | 24.24.0 | 24.24.0 (2026-12-07, security) | Current. |
| Electron (45) | 45.7.0 | **45.8.3** (2026-12-30 00:05 UTC) | On top of 45.8.0's security Node (12-29's note): `protocol.registerSource()` no longer follows links out of the folder it serves, one Windows mouse fix, Chromium backports. The bump, with its release check, goes with the next release. |
| LiteLLM | 1.108.19 (LTS) | LTS **1.108.36** (2026-12-30 01:20 UTC); newest 1.116.0 (12-29) | The LTS notes were not read tonight. |
| python-build-standalone | 20261201 | 20261215 | As 12-25. |
| Ollama | v0.40.21 | v0.40.26 (2026-12-24) | As 12-25. |
| llama.cpp | b13368 | b13810 | As 12-25. |
| Basalt | v0.10.0 | v0.12.0 (2026-12-28) | An A-B-A on the PRO 6000 with the owner's word (12-29's note). |

## The daily open-weights check, 2026-12-30 13:03 local (12:03 UTC)

Read 13:03–13:05 local, compared with this night's watch (01:56 UTC). Sources: `gh api` on each repository's releases, tags,
branches, milestones, pulls, commits, contents and `compare`; PyPI's JSON; Docker Hub's tag API; wheels.vllm.ai; Hugging
Face's API; the Ollama and Unsloth pages, fetched into the session's scratch folder.

### vLLM: still no release with Qwen4 (newest v0.36.0); today's nightly is the first build that should chat without `--trust-remote-code`

- **No release, rc or tag since v0.36.0** (12-25; `releases?per_page=3`, `tags?per_page=6`); PyPI's newest is 0.36.0; no
  `releases/v0.36.1` or `v0.37.0` branch; the one open milestone (*v0.36.0 cherry picks*) is empty. v0.36.0's registry
  names `Qwen4MoeForConditionalGeneration` (line 655), but it has no built-in tokenizer: it refuses a chat without
  the flag (12-25's note).
- **The nightly `17d1fbeb`** (Docker Hub, 2026-12-30 07:14 UTC) is 105 commits after #71879's merge `6874bfb4` and 0
  behind (`compare`). At that commit `vllm/config/model.py:886-887` sets `tokenizer_mode = "qwen4"` for Qwen4's
  architecture, and `vllm/tokenizers/registry.py:63` maps it to `Qwen4Tokenizer`. **Read in the code, not run.**
- **A pip wheel of the same commit exists** (`https://wheels.vllm.ai/17d1fbeb2cf4119e04ab42efcc29406341dee1e8/vllm/`:
  `vllm-0.36.0rc1.dev1139+g17d1fbeb2`, x86_64 and aarch64), so no Docker is needed.
- **For us: the trial that n° 37 stopped can run.** It waited for #71879 (DECISIONS, the defaults on
  `--trust-remote-code`), and the owner allowed a nightly wheel in a trial root *for measurement only* (DECISIONS,
  2026-12-16 13:13). The farm people use still waits for a release. **It needs the farm closed:** about 43 GB of the
  card are free beside it (`nvidia-smi`, during this check), and our two copies of Qwen4 take 57 GB (FP8) and 44 GB (nvidia's NVFP4)
  on disk (`du`).
- **Merged since 01:40 UTC:** 56 pulls (three pages of `pulls?state=closed&sort=updated`, reaching back to 12-28 16:35 UTC,
  kept by `merged_at`). None is about Qwen4 alone. Those that touch it, or our card:
  - **#78500**: pictures no longer need a second full-length buffer; Qwen4's NVIDIA model file is among those changed. Its
    author measures about 180 MiB less at the peak, for 8,192 tokens.
  - **#72566**: draft models of the DFlash family (DFlash2 included, the kind made for Qwen4) could crash vLLM at startup, seen on AMD
    cards. To remember if a trial uses a draft model.
  - **#77417** (SM120, our card's family): expert balancing for MXFP4 and NVFP4, which takes several GPUs. Not for one card.
  - #76604 (its author: no NVIDIA command fails today because of it) and #72147 (Intel) name Qwen4 and change nothing here.
- **Qwen4's recipe:** last commit still `1264f003` (12-24). `recipes/models/` got one commit since the night: #73233, HY4 Flash
  on AMD.

### Elsewhere: nothing new that matters

- **Ollama:** v0.40.26 (12-24) is still the newest; `ollama.com/library/qwen4/tags` shows the same tags, none newer than two weeks.
- **SGLang:** v1.0.1 (12-22). #55182 closed, unmerged (last update 12-17).
- **llama.cpp:** b13815 (10:31 UTC; our pin b13368).
- **Basalt:** v0.12.0 (12-28) is still the newest; its README's last commit is still `c281e5ad` (12-27), so the model table has
  not moved. `main` works on Mistral 5 and DeepSeek 4.1 today.
- **Unsloth's model guides:** the same 81 paths (diffed with 12-29's list). Its Qwen4 GGUF repository: only its README changed
  after the v3.5 files (12-29 06:20 UTC).
- **Qwen4 checkpoints** (`/api/models?author=<a>&search=Qwen4`, by `lastModified`): Qwen 2, nvidia 2, RadixArk 2, RedHatAI 6.
  None new, none changed since 12-26.
- **The watched organisations' newest changes** (by `lastModified`: nvidia, RadixArk, unsloth, Qwen, mistralai, deepseek-ai):
  nothing after 12-29 08:11 UTC. **Nemotron 4:** no weights from nvidia in that list.
