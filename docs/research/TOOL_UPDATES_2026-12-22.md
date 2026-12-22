# Tool updates, 2026-12-22 (night n° 43)

The Qwen4 watch and Nemotron 4 (the `lol-session` skill), looked at 02:16–02:30 local (01:16–01:30 UTC) against
[yesterday's daily check](TOOL_UPDATES_2026-12-21.md) (13:55 UTC). Sources: `gh api` on each repository's releases,
tags and merged pulls, PyPI's JSON, Hugging Face's API and files. The full daily check is the 13:03 job's.

## What changed for us

**No release changed.** vLLM v0.35.0 (tags `v0.36.0rc1`, `rc0`; PyPI 0.35.0), Ollama v0.40.25, SGLang v1.0.0,
Basalt v0.10.0, Open WebUI v0.14.3 (our pin since 2026-12-21): as yesterday. llama.cpp b13589 (our pin b13368).
**vLLM #71879** (Qwen4's own tokenizer, the one that would end `--trust-remote-code`): open, untouched since
2026-12-13. Recipe `recipes/models/Qwen/Qwen4-35B-A3B.yaml`: last commit `0e10d767` (2026-12-17), unchanged.

- **vLLM, merged since 13:55 UTC yesterday:** 35 pulls (two pages of `pulls?state=closed&sort=updated`, kept by
  `merged_at`). One names Qwen4: **#74770**, *"[HiSparse][Qwen4Exp] Give QSA kernels the standard paged inputs under
  HiSparse"*: Qwen4**Exp**, not the Qwen4-35B-A3B we serve. None names SM12x, Blackwell, Glimmer, Mistral or Nemotron.
- **The watched organisations' uploads since 13:55 UTC:** unsloth, RadixArk, Qwen, mistralai, deepseek-ai: none.
  nvidia: one, below.
- **Nemotron 4: no weights.** nvidia's uploads sorted by creation, searched for `Nemotron-4`, `Nemotron4` and
  `Nemotron 4`: the newest are Nemotron 3.5's (2026-11) and the 2024 family (`Nemotron-4-340B-*`, created
  2024-06-13; `Nemotron-4-Mini-Hindi-4B-*`, 2024-10-22).

## New to our notes: NVIDIA's own Qwen4 for our two GPUs, and its server, HyperFlare

- **`nvidia/Qwen4-35B-A3B-FP4-Local`** (created 2026-12-16; its README changed 2026-12-20 and 2026-12-21 21:02 UTC,
  the weights not since 2026-12-16). Yesterday's count of nvidia's Qwen4 checkpoints (*"nvidia 1"*, the
  `-NVFP4` one) did not include it; whether it was private before was not checked. From its card and files:
  - **It takes pictures:** `pipeline_tag` `image-text-to-text`, *"Input Type(s): Text, Image"*, a vision tower in the
    weights, `preprocessor_config.json`, `processor_config.json` and `video_preprocessor_config.json` in its files.
  - *"optimized for local inference on NVIDIA Blackwell systems such as NVIDIA DGX Spark and NVIDIA RTX PRO 6000
    Blackwell"*; tested on DGX/RTX Spark, RTX PRO 6000 Blackwell, RTX 5090/5080/5070. **34.3 GB on disk** (31.95 GiB,
    nine shards), against 113.7 GB in BF16 and the 35 GB of the MXFP8 pack production serves through Basalt.
  - Quantized with quantization-aware distillation (QAD) from the BF16 model: NVFP4 for the routed experts (and the
    MTP head's), MXFP8 for attention, the shared experts and `lm_head`, BF16 for routers and norms. Apache 2.0.
  - **Engines:** vLLM (NVIDIA's recipes, `NVIDIA/local-ai-inference-recipes`; the RTX PRO 6000 one serves the FP8
    checkpoint from the `vllm/vllm-openai:qwen4` image we already track, status *experimental*) and **HyperFlare**,
    with prepared cores on the branches `gb202` (RTX PRO 6000, RTX 5090/5080/5070) and `gb10` (the Spark).
  - **NVIDIA's vLLM recipe for the RTX PRO 6000 passes `--trust-remote-code` too** (its `serve.command`, read whole):
    the `vllm/vllm-openai:qwen4` image (`backend_version: 0.1.dev26393+gf247de72b`), `Qwen/Qwen4-35B-A3B-FP8`,
    `--max-num-seqs 16`, MTP with two draft tokens, `--tool-call-parser qwen4 --reasoning-parser qwen4`. So no
    publisher serves Qwen4 on vLLM without running the checkpoint's own code yet: the blocker of night n° 37 (vLLM
    #71879) stands.
- **[NVIDIA HyperFlare](https://github.com/NVIDIA/hyperflare-inference)** (created 2026-10-20, Apache 2.0, v0.7.8
  released 2026-12-21, about 1,050 stars): *"a local inference server for NVIDIA SM103/SM120/SM121 GPUs, built for long
  conversations, coding agents, and repeated tool use"*; *"a research prototype"*; *"not, and will never be, a
  replacement for production inference engines like vLLM"*. What matters to a farm, from its own docs:
  - a Python build step (*Ignition*: PyTorch, Transformers, FlashInfer) turns a checkpoint into a *core*; a Rust
    server (*Helios*, `flare`) serves it without Python. Prebuilt binaries for Linux x64 and arm64 and **Windows x64
    and arm64: native, "no Python, CUDA toolkit, WSL, or Wine dependency"** (the driver's `nvcuda.dll`);
  - an OpenAI API (`/v1/chat/completions`, `/v1/completions`, `/v1/responses`) and an Anthropic one
    (`/v1/messages`), and image and video generation routes;
  - **people served at once are fixed when the core is built** (*"valid batch capacities (`1..=request_slots`)"*;
    its Windows example builds Qwen3.8-27B with `--max-concurrency 4`): a class's 30 is a build-time choice to measure,
    not a setting;
  - model recipes (`local-inference-lab/hyperflare-recipes`): DeepSeek 4 and 4.1, Gemma 4, GLM 5.3, Kimi 3 and 3.1,
    MiniMax M3, **Mistral 5**, **Muse Glimmer**, Nemotron H, Qwen3.8, Step 5 and others; no `qwen4` folder there (the
    Qwen4 cores are in the checkpoint's own branches).
- **What it means here (not measured, not built):** the same shape as Basalt (Blackwell only, single-box, fast, few
  models), from NVIDIA, with a native Windows server (Basalt and vLLM run in WSL on this computer). Its many-people
  mode comes first ([DECISIONS](../sessions/DECISIONS.md), 2026-11-19: *"a tool with modes is evaluated in its many-people mode first"*): how many request
  slots a core for the RTX PRO 6000 holds, and what one person and 30 get. **A question for the owner**, not a queue
  item yet: a trial would download 34 GB and run beside the live farm.

## Not checked

- **How many people NVIDIA's prepared Qwen4 core serves at once on an RTX PRO 6000.** Its `gb202` branch holds four
  deployments (`gb202-tp1`, `-tp1-pool`, `-tp2`, `-tp2-pool`) and about 30 GB of weights (an *engram* table of
  10.2 GB, tiered MoE segments of 4.0 GB each); the first 64 KB of a deployment's `graphs.safetensors` (an HTTP range
  read, not a download) hold only `{"format":"flare-payload"}`: the capacities are inside Flare's own binary payload.
  HyperFlare's docs give no figure for many people at once (`performance-work.md`, `windows.md`). Only a run would say.
- The FP4-Local card's earlier text (only its newest README was read); the cores' sizes on the `gb202` and `gb10`
  branches; HyperFlare's licence for the prepared cores (the code is Apache 2.0; the checkpoint is Apache 2.0).
- Unsloth's model guides, Ollama's `qwen4` tags, Basalt's README: the 13:03 job.

## The daily open-weights check, 2026-12-22 13:03–13:05 local (12:03–12:05 UTC)

The cron's own check, against tonight's (01:16 UTC, above) for the merges.

- **vLLM: still no release with Qwen4.** v0.35.0 the newest release (`gh api …/releases?per_page=3`); the newest tag
  `v0.36.0rc1`, as since 12-19 (`…/tags?per_page=6`); PyPI's newest 0.35.0 (`pypi.org/pypi/vllm/json`). **#71879**
  (Qwen4's own tokenizer): open, untouched since 2026-12-13. Recipe `recipes/models/Qwen/Qwen4-35B-A3B.yaml`: last
  commit `0e10d767` (2026-12-17), unchanged; the only recipe commit since 01:16 UTC is GLM-5.3's on Hygon (#76688)
  (`…/commits?path=`).
- **Merged since 01:16 UTC:** 49 pulls (three pages of `pulls?state=closed&sort=updated`, kept by `merged_at`). Two
  name Qwen4, neither changes how it is served: **#72293** (the benchmark client now sends `--chat-template-kwargs` to
  the server; its test ran Qwen4-35B-A3B NVFP4 with a DFlash2 drafter) and **#76128** (partial weight reloads for RL
  training). **SM12x: #75615** turns on a faster router GEMM on SM12x (RTX PRO 6000, RTX 5090, DGX Spark) for MoE
  models with FP32 router weights (its body names GLM, ERNIE, MiniMax, Step; not Qwen4). **#75718** fixes Mistral 5's
  MTP draft layer (it fed the shortcut MoE the wrong residual; #75717): in vLLM only, where we have not run Mistral 5.
- **SGLang v1.0.1** (published 05:08 UTC today; `gh api repos/sgl-project/sglang/releases`): the **first SGLang
  release that lists Qwen4-35B-A3B** among its new models, with a cookbook page
  (`docs.sglang.io/cookbook/autoregressive/Qwen/Qwen4-35B-A3B`) that has recipes for the **RTX PRO 6000** (BF16/FP8;
  NVFP4 with DFlash2, all experts on the card at `--mem-fraction-static 0.85`) and the **DGX Spark** (GB10). Its
  tokenizer, reasoning and tool-call parsers are used **with `--trust-remote-code`** (cookbook §3.1, §3.2: *"The
  checkpoint ships a native Qwen4Tokenizer, loaded with --trust-remote-code, and it is the recommended path"*). On PyPI
  (`sglang` 1.0.1) and Docker Hub (`lmsysorg/sglang:v1.0.1`, amd64 17.7 GB and arm64 18.0 GB; the tag's
  `last_updated` reads 2026-12-19). Among its notes: #55888 (Qwen4 NVFP4's weight load 61 → 2.0 ms a tensor on an RTX
  PRO 6000), #56457 (the Qwen4 reasoning parser keeps `</think>`). **For us:** the farm has no SGLang engine, the owner
  chose to wait for vLLM's support and no Docker in WSL ([DECISIONS](../sessions/DECISIONS.md), 2026-12-04), and the
  `--trust-remote-code` default stops a trial that needs the flag (2026-12-07, item 3): no queue item. #55182: closed
  without a merge, as before.
- **Ollama:** v0.40.25 the newest (`…/releases`); `ollama.com/library/qwen4/tags` lists the same eight tags.
  **llama.cpp:** b13604 (11:45 UTC; our pin b13368). **Basalt:** v0.10.0 the newest (`…/releases`); its README
  14,472 bytes, the size of yesterday's (`…/readme`; not diffed).
- **Unsloth's model guides:** the same list as yesterday's copy (`unsloth.ai/docs/models`, the `/docs/models/` links
  diffed with the 12-21 copy): no new guide.
- **Qwen4 checkpoints on the Hub** (`/api/models?author=<a>&search=Qwen4`): Qwen 2, nvidia 2 (`-NVFP4` and
  `-FP4-Local`, the latter written up tonight), RadixArk 2, RedHatAI 3 (yesterday's line said 2: the third,
  `speculator.dflash2`, was created 2026-12-12: not a new upload; why yesterday's count missed it was not checked), unsloth 5; none created after
  2026-12-17. **The organisations' uploads by creation date since 01:16 UTC** (nvidia, RadixArk, unsloth, Qwen,
  mistralai, deepseek-ai): none. **Nemotron 4: no weights** (nvidia's models searched for `Nemotron-4`, newest first:
  Nemotron 3.5's of 2026-11).
