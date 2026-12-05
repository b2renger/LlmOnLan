# The pinned tools and the Qwen4 watch, 2026-12-05 (night n° 27)

The day since [TOOL_UPDATES_2026-12-04](TOOL_UPDATES_2026-12-04.md), read at 02:01–02:20 from the release pages and
the repositories themselves (`gh release list/view`, `gh pr view`, `gh api …/contents?ref=`, the Hub's API, PyPI's
JSON, `npm view`, nodejs.org's `dist/index.json`).

## Qwen4 (the owner's watch, 2026-12-04)

- **vLLM: merged, in no release.** PR #71659 *[Model] Add Qwen4 MoE* was **merged on 2026-12-04 at 17:23 UTC**
  (commit `937ab38`). It is not in **v0.35.0rc1** (tagged 17:25 UTC on the branch `releases/v0.35.0`, whose
  `vllm/model_executor/models/registry.py` names no `Qwen4Moe`; on `main` it does), and the milestone *v0.35.0 cherry
  picks* has 0 open items. So v0.35.0 is likely to ship without Qwen4, and the first release with it is likely
  **v0.36.0**: about two weeks at vLLM's pace (v0.33.0 on 11-02, v0.34.0 on 11-16). The default taken tonight stands:
  no nightly build, Qwen4 on the farm's vLLM waits for a release (DECISIONS, 2026-12-05).
- **vLLM's follow-ups, all open:** #71965 *Pass quant_config to the MTP lm_head* (a quantized checkpoint with its MTP
  head, as the farm serves Qwen3.6 in NVFP4 with MTP, may need it in the same release); #71847 *Qwen4-35B-A3B NVFP4 on
  a single RTX 5090* (a recipe for SM120, the PRO 6000's family); #71879 (a native tokenizer, no
  `trust-remote-code`); #71944 (CRLF in tool-call arguments).
- **SGLang v1.0.0** (2026-12-04 22:25 UTC) does not serve it either: its `qwen4_exp.py` registers
  `Qwen4ExpForConditionalGeneration`, and Qwen4's checkpoint declares `Qwen4MoeForConditionalGeneration`
  (`config.json`, model type `qwen4_moe`). PR #55182 (*Qwen4 day-0 support*) is still open. SGLang is not an engine
  the farm runs.
- **Ollama** v0.40.21 (serves it since 2026-12-04; the farm's pin since farm-v0.0.59); no newer release.
  **llama.cpp** b13002 (2026-12-04 23:36 UTC).
- **The Hub:** from the publishers the farm would serve, the same checkpoints as on day 1: `Qwen/Qwen4-35B-A3B` and
  its `-FP8`, `RadixArk/Qwen4-35B-A3B-NVFP4` and `-Dflash2`, `unsloth/Qwen4-35B-A3B-GGUF`; nothing from nvidia or
  RedHatAI yet. Dozens of community quants since (MLX, GGUF, AutoRound, an NVFP4 by `kenwaylabs`): none is a candidate.
- **Read again at 05:38: no new vLLM release** (the newest is still v0.34.0). Missed at 02:00: **vLLM's own recipe**,
  `recipes/models/Qwen/Qwen4-35B-A3B.yaml` on `main` (#71737, 2026-12-04 02:14 UTC; the Spark added by #71760, 16:10
  UTC). What it says for the farm's boxes:
  - **`rtx_pro_6000: supported`** and **`dgx_spark_gb10: verified`**;
  - the checkpoint for both is **`Qwen/Qwen4-35B-A3B-FP8`**: 39.7 GB of model and a 20.5 GB N-gram table that stays
    in host memory (its `vram_minimum_gb` counts the GPU-resident weights × 1.2); BF16 is 72.7 GB plus 41 GB;
  - the KV cache in NVFP4 or FP8; *NVFP4 K/V cache is not supported on SM121* (the Spark), so FP8 there;
  - MTP with 3 draft tokens, the `qwen4` tool and reasoning parsers, `--trust-remote-code`, a 1M-token context;
  - install: **the Docker image `vllm/vllm-openai:qwen4` only (`pip: false`)**. The farm runs no Docker (DECISIONS),
    so a pip release is still the gate.
  
  So the download question (the summary's question 4) has its answer from vLLM: Qwen's FP8, about 60 GB with the
  N-gram table, for the PRO 6000 and the Sparks alike.

## The pinned tools

| Tool | Pinned | Newest | For us |
|---|---|---|---|
| Electron | 45.6.1 (both apps, released 2026-12-04) | 45.6.1 | Current. |
| Ollama | v0.40.21 | v0.40.21 | Current. |
| LiteLLM | 1.108.19 | LTS **1.108.25** (2026-12-04 22:08 UTC); 1.112.2; 1.113.0-rc.2 | The LTS line moved again (1.108.24 yesterday); not read tonight: a bump waits for a reason. |
| vLLM | 0.33.0 (production) | 0.34.0; **0.35.0rc1** | 0.35.0 not out. When it is, it gets Qwen3.6's trial (plans ▸ *1. Now*), without Qwen4. |
| Open WebUI | 0.13.3 | 0.13.5 | Unchanged (0.13.5 does not start on Windows; DECISIONS 2026-11-27). |
| llama.cpp | b12774 | b13002 | **b12973 tried tonight (approved): no bump.** Document search's vectors bit-identical and the cancel test passes, but Qwen3.8 UD-IQ2_S scored 23–25/28 on 4 runs against b12774's 26–27 (RESULTS ▸ *llama.cpp b12973 against the pin b12774*). |
| python-build-standalone | 20261201 | 20261201 | Current. |
| Node (the coding agent's own) | 24.23.0 | 24.23.0 | Current. |
| mcpo | 0.0.21 | 0.0.22 | Unchanged since its note. |
| dsh | 0.1.7-rc.2 | `latest` 0.2.2-rc.5, `alpha` 0.2.3-alpha.3 | Unchanged; the plan for 0.2.x is approved (plans ▸ *2. Next*). |
