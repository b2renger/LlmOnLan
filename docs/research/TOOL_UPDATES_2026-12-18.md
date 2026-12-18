# Tool updates, 2026-12-18 (night n° 38, the Qwen4 watch)

Read 02:02–02:03 with `gh api` (never `gh search prs`). What changed since the daily check of 2026-12-17 13:03
([TOOL_UPDATES_2026-12-17](TOOL_UPDATES_2026-12-17.md)).

- **vLLM:** still no release with Qwen4. The newest release is v0.35.0 and the newest tag `v0.36.0rc0`.
  - #71879 (Qwen4's native tokenizer, no remote code: what n° 37's trial needs) is still open, last updated
    2026-12-13.
  - Merged since 12:00 UTC: 79, among the 200 closed pulls most recently updated. Eight name Qwen4 or SM12x:
    - #75342, a Qwen4Exp fix (the QSA ring not read from the null block);
    - #75205, the Rust frontend listing developer-message tools in Qwen4's prompt;
    - #72782, ModelOpt PRQ on B12X (SM12x);
    - #75287, CPU-Qwen4Exp tests;
    - #74241, DeepGEMM's workspace sizing;
    - #74738, Humming's linear arguments;
    - two others that only mention them.
    None is in rc0.
- **Ollama:** `v0.40.24-rc0` (pre-release, 2026-12-17 22:05 UTC); the newest release is still v0.40.23.
- **llama.cpp:** b13435.
- **Basalt:** no release after v0.8.0 but the three `v0.8.0-test.vmm*` pre-releases.

**Rechecked 04:27** (`gh api`): unchanged. vLLM v0.35.0 the newest release, #71879 open (updated 12-13); Basalt
v0.8.0-test.vmm3 the newest pre-release, its PR #1622 (`--private`) open (updated 12-17); llama.cpp b13435.

## The daily open-weights check, 2026-12-18 13:04

- **vLLM: still no release with Qwen4.** Releases (`gh api …/releases?per_page=3`): v0.35.0 the newest; tags
  (`…/tags?per_page=6`): `v0.36.0rc0` the newest, as at night. #71879 (Qwen4's tokenizer, no remote code) open, last
  updated 2026-12-13.
- **Merged since the night check (01:00 UTC):** 43, among the 300 closed pulls most recently updated (`…/pulls?
  state=closed&sort=updated`, three pages, kept by `merged_at`). Naming Qwen4 or SM12x: #74647 (*[Model Loader] Skip
  target-only checkpoint shards for Qwen4Exp MTP*), #70126 (ROCm: Qwen4Exp's QSA FP8 launch table for MI350P); three
  more only in their bodies (#73453 SwiGLU FP8 partial batches, #74273, #74522). Qwen4's recipe
  (`recipes/models/Qwen/Qwen4-35B-A3B.yaml`): last commit `0e10d767`, 2026-12-17 03:13 UTC (ROCm MI355X), unchanged.
- **Ollama:** **v0.40.24** is now a release (published 2026-12-17 22:05 UTC; the night saw its rc): MolmoWeb2, more
  reliable tool calls through the OpenAI-compatible API, a fix for loading Qwen4 with a draft model on Apple silicon
  (#20592), Qwen no longer erroring on a malformed tool call when no tools were asked (release notes). The farm pins
  its own Ollama: a bump is a question. `ollama.com/library/qwen4/tags`: the same eight tags.
- **SGLang:** v1.0.0 still the newest release; PR #55182 (Qwen4 day-0) **closed without a merge** (2026-12-17 05:56
  UTC, `gh api …/pulls/55182`).
- **llama.cpp:** b13435 still the newest build (19:03 UTC 12-17, no build for 18 h); Mistral 5's support (#35028,
  #35052) is on `master` only (MISTRAL5_PLAN builds it on spark-2cb5).
- **Basalt:** no release after v0.8.0-test.vmm3 (12-16); its README's ten models all noted on 12-16; PR #3023 (Mistral 5
  Nano, by its author) open, updated 10:13 UTC.
- **Unsloth's guides** (`unsloth.ai/docs/models`): no guide not named in earlier notes; no Mistral 5 guide yet.
- **Qwen4 checkpoints** (`/api/models?author=…&search=Qwen4`): Qwen 2, nvidia 1, RadixArk 2, RedHatAI 2, all noted before.
- **New elsewhere:** Mistral 5 Nano and Flash (12-16/17), read at noon: [MISTRAL5_2026-12-18](MISTRAL5_2026-12-18.md),
  and [MISTRAL5_PLAN](../plans/MISTRAL5_PLAN.md) started.

