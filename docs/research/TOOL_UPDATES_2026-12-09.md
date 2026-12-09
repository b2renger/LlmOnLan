# The Qwen4 watch, 2026-12-09 (by day, the owner's question)

The owner: *"Did you check vllm for qwen4? I found this: https://github.com/filliptm/qwen4-35b-a3b-fast-inference"*.
Read by the `docs` explorer (WebFetch summaries; the vLLM registry read raw); the session checked nothing by running it.

## vLLM

- **No release after v0.35.0** (PyPI: 0.35.0 on 2026-12-08, no rc listed; GitHub releases: v0.35.0 "Latest").
  [PyPI](https://pypi.org/project/vllm/#history), [releases](https://github.com/vllm-project/vllm/releases).
- **v0.35.0 still does not serve Qwen4-35B-A3B:** its `registry.py` (raw, at the tag) has `Qwen4ExpForCausalLM`,
  `Qwen4ExpForConditionalGeneration` and `Qwen4ExpMTP`, not `Qwen4MoeForConditionalGeneration`, the architecture of
  `Qwen/Qwen4-35B-A3B-FP8` ([registry.py@v0.35.0](https://raw.githubusercontent.com/vllm-project/vllm/v0.35.0/vllm/model_executor/models/registry.py)).
  Same as 2026-12-08: the support (#71659) is on `main` and in the `vllm/vllm-openai:qwen4*` images only. The owner's
  line is a vLLM release, no Docker (DECISIONS 2026-12-04): still waiting.

## filliptm/qwen4-35b-a3b-fast-inference

[The repository](https://github.com/filliptm/qwen4-35b-a3b-fast-inference): Apache-2.0, 12 commits, 8 stars, no
release. A launcher, autotuner, cross-engine benchmark and web chat for Qwen4-35B-A3B on SGLang, vLLM and llama.cpp.
- **Its machine is ours:** "live-verified on 96 GB NVIDIA Blackwell (`RTX PRO 6000 Blackwell Max-Q`, SM120, Windows +
  Docker Desktop WSL2)".
- **Its numbers (self-reported):** single-stream decode 91.9 tok/s (SGLang FP8, the baseline) → 334.7 tok/s (W4A4
  `fi_cutlass` + DFlash2 drafts, d=8); 8 at once: 412 → 1,129–1,204 tok/s in all; at a 512K context; prefill
  21,381 tok/s on vLLM NVFP4; warm first token 994 → 99 ms.
- **What it is not, for us:** tuned for one person or eight at once, not a class (the farm serves 48 at 64k); it runs
  through Docker images and a launcher that downloads weights; its vLLM path is not a release (the build is not named).
  Its requirements and scripts were not read.
- **What it tells us:** SGLang and DFlash2 drafts already run Qwen4 on SM120, and NVFP4 / W4A4 kernels work there.
  When a vLLM release serves Qwen4, its RTX PRO 6000 settings (NVFP4, MTP or DFlash2 drafts, `flashinfer_cutlass`) are
  the first to try in a trial root, and its quality gate (17 checks, a 32K needle) is worth reading beside ours.

## Others (search results and third-party pages, not the projects' own release pages)

- **SGLang:** day-0 support from a source build (the LMSYS cookbook points to the PR), no release found.
- **Ollama:** community model pages say 0.40.21 or newer (the version the farm already pins); no Ollama announcement
  found.
- **llama.cpp:** PR #33626 *model: qwen4* merged 2026-12-03 (a news report; which `bNNNNN` build carries it not read).
- **Hugging Face:** `Qwen/Qwen4-35B-A3B-FP8` (Apache-2.0, MTP one layer); no official NVFP4 weights found; unsloth
  publishes GGUFs.

**Not checked:** the vLLM compare against #71659, the SGLang, Ollama and llama.cpp release pages themselves.
