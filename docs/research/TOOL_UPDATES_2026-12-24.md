# Tool updates, 2026-12-24 (night n° 45)

The Qwen4 watch and Nemotron 4 (the `lol-session` skill), looked at 02:18–02:21 local (01:18–01:21 UTC) against
[yesterday's daily check](TOOL_UPDATES_2026-12-23.md) (13:07 local, 12:07 UTC). Sources: `gh api` on each repository's
releases, tags and merged pulls (`pulls?state=closed&sort=updated`, three pages, kept by `merged_at`), and Hugging Face's
API (`models?author=<org>&sort=createdAt&direction=-1`). The full daily check is the 12:33 job's.

## What changed for us: nothing we serve

- **No engine release we serve changed.** vLLM v0.35.0 (tags `v0.36.0rc1`, `rc0`); SGLang v1.0.1; Ollama v0.40.25;
  Basalt v0.11.0 (the farm keeps v0.10.0: v0.11.0 failed the class rule on the PRO 6000, RESULTS 2026-12-23); Open
  WebUI 0.14.3 (our pin). llama.cpp **b13678** (yesterday b13638; our pin b13368): 40 commits, CUDA fixes and a MoE
  shared-expert overlap (#35512), none naming Qwen4 or SM12x.
- **vLLM #71879** (Qwen4's own tokenizer, the one that would end `--trust-remote-code`): **moved after ten quiet days**:
  three commits by its author at 04:01 UTC on 12-23 (a compact golden fixture, the remedy named when `tiktoken.model`
  is missing, Xgrammar routed through the tokenizer's vocabulary), after mergify's 03:01 UTC note of merge conflicts;
  still open, `mergeable_state: blocked`, not merged. vLLM still serves no Qwen4 chat without `--trust-remote-code`
  (DECISIONS: wait for it, or the owner).
- **vLLM merged since 12:07 UTC yesterday:** 33 pulls. Four name Blackwell or its number formats, none Qwen4:
  #77221 *[Recipes] Add GLM-5.4 (MXFP8) for Blackwell…* (a recipe; GLM-5.4 is far over one card), #73431 *FlashInfer's
  low-latency MXFP8 GEMM for M ≤ 8*, #70465 *[Perf][Inkling2] native MXFP8 for SM12x expert GEMMs* (its files are
  Inkling2's own, `vllm/models/inkling2/nvidia/ops/moe_sm120.py`: not a path Qwen4 takes), #77215 (ROCm).
- **The watched organisations' newest uploads:** nvidia, unsloth, Qwen, mistralai, deepseek-ai: none since yesterday's
  check. RadixArk's newest is `GLM-5.4-INT8` (12-23 11:00 UTC), already in yesterday's notes.
- **Nemotron 4: no weights.** nvidia's newest are Dory 2.0 (blind) and Cascade 3 (blind).

## Not checked

The tools we pin beyond the engines above (LiteLLM, Electron, python-build-standalone, Node 24): yesterday's table
stands, read at 03:20 local; the 12:33 job reads them again today.
