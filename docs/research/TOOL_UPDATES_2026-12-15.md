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
