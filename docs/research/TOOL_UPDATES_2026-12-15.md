# Tool updates, 2026-12-15

## The Qwen4 watch, night n° 34 (02:00–02:14)

- **vLLM:** the newest release and tag are still **v0.35.0** (2026-12-08; `gh api repos/vllm-project/vllm/releases`,
  `/tags`, 02:00). So tonight measures Qwen4 on Ollama (QWEN4_RECIPES_PLAN step 1).
  - **Merged since 2026-12-14 09:30 with Qwen4 in the search:** **#74366** *[Model] Add RedHat NVFP4 Qwen4 recipe*
    (2026-12-14 21:22 UTC). It is a recipe for `RedHatAI/Qwen4-35B-A3B-NVFP4`, tested by its author on a B300, not
    our card. #73950 (MXFP6 MoE experts) and #73781 (the Rust front end) match only in their text.
  - **Still open:** #73825 and #72976 (SM120 block-FP8 MoE), #71879 (the native tokenizer).
- **The Hub** (`/api/models?search=Qwen4`, `/api/models?author=RedHatAI&search=Qwen4`):
  - **`RedHatAI/Qwen4-35B-A3B-NVFP4`** (created 2026-12-04) and **`RedHatAI/Qwen4-35B-A3B-MXFP4xFP8`** (2026-12-10).
    Not noted before: the Hub checks of 2026-12-11 and 2026-12-14 searched other authors. An NVFP4 checkpoint is what
    our card runs Qwen3.6 in. Whether vLLM's SM120 path serves it waits for a release.
  - The newest uploads are community fine-tunes, GGUFs and MLX builds.
- **Ollama:** **v0.40.23-rc0** (a pre-release, 2026-12-14 20:48 UTC).
  - Mostly MLX (Apple): Qwen4's sparse-attention and expert kernels on Metal.
  - For NVIDIA: its llama.cpp moves to b13269, and a failed llama-server stream is now reported.
  - No bump proposed: it is a release candidate, and the Farm app pins v0.40.21 (the version measured tonight).
- **SGLang:** still v1.0.0 (2026-12-04); PR #55182 is still open.

## The daily vLLM check, 2026-12-15 13:03

The cron's check (c8237430).

- **vLLM: a release candidate holds Qwen4; no release yet.**
  - The newest release is still **v0.35.0** (2026-12-08; `gh api repos/vllm-project/vllm/releases?per_page=3`), and
    so is PyPI's newest version (`pypi.org/pypi/vllm/json`: no 0.36 at all).
  - **A new tag, `v0.36.0rc0`**, commit `8605781`, 2026-12-15 07:03 UTC (`/tags?per_page=5`,
    `/git/ref/tags/v0.36.0rc0`), cut from a new branch, `releases/v0.36.0`. It has no GitHub release, so no notes to
    read, and no Docker image (`hub.docker.com/v2/repositories/vllm/vllm-openai/tags/v0.36.0rc0`: 404).
  - **Its `registry.py`, read at the tag, maps `Qwen4MoeForConditionalGeneration`** (the architecture Qwen4-35B-A3B's
    config names) to `vllm.models.qwen4_exp` `Qwen4ExpForConditionalGeneration` (its lines 655–657). v0.35.0's
    registry, read again at its tag, has the three `Qwen4Exp*` entries and not that name, as noted since 2026-12-07.
    So v0.36.0 is the first release that serves Qwen4-35B-A3B, as vLLM's recipe says (`min_vllm_version`).
  - **How soon:** v0.35.0 went rc0 (12-01), rc1 (12-04), rc2 (12-06), release (12-08): 7 days. At that pace v0.36.0
    comes out about 22 December. That is an estimate from one cycle, not vLLM's word.
  - **Qwen4 commits between v0.35.0 and rc0** (the compare API lists 250 of its 1,037 commits; the other 787 were not
    read): **#73784** (Qwen4-35B-A3B: the NVFP4 draft `lm_head` on the RTX PRO 6000, our card), **#74366** (the RedHat
    NVFP4 recipe), #73459 (Qwen4Exp's NVFP4 KV cache on SM80/SM86), #73121 (`lm_head` LoRA on Qwen4Exp), #72527 (the
    ROCm PLE table), #73519 (a W8A8 recipe on Hygon); also #69031 (an NVFP4 KV cache for full attention with FP8 for
    sliding-window layers) and #72901 (the SM120 FlashInfer workspace, for DeepSeek V4).
  - **Merged since 02:00 with Qwen4 in the search:** none (`gh search prs --merged ">=2026-12-15T01:00:00Z" qwen4`).
    **Wrong, corrected 2026-12-16:** `gh search` missed #72647 (*[Qwen4Exp] cleanup qwen_sparse_attention layer type*,
    11:37 UTC). The checks now read `pulls?state=closed` instead ([TOOL_UPDATES_2026-12-16](TOOL_UPDATES_2026-12-16.md)).
    **Still open, so not in rc0:** #73825 and #72976 (SM120 block-FP8 MoE), #71879 (the native tokenizer).
  - **Not a release, so not the next session's objective:** Qwen4 on the farm's vLLM waits for a vLLM *release*
    (DECISIONS, default taken 2026-12-05: no nightly; the owner, 2026-12-04 11:16). An rc0 is not on PyPI or Docker
    Hub, so trying it would mean building vLLM from the tag. Night n° 35 is the review in any case.
- **Ollama:** `ollama.com/library/qwen4/tags` (curl, in this check): the same eight tags as on 2026-12-14 (`latest`,
  `35b-a3b`, `-bf16`, `-dflash2-nvfp4`, `-gguf-bf16`, `-mlx-bf16`, `-nvfp4`, `-q4_K_M`). Releases: v0.40.23-rc0
  (12-14 20:48 UTC) is still the newest, v0.40.22 the newest stable; the Farm app pins v0.40.21.
- **SGLang:** still v1.0.0 (2026-12-04); PR #55182 is still open.
