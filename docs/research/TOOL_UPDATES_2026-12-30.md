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
