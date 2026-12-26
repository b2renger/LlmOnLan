# Tool updates, 2026-12-26

## The daily open-weights check, 2026-12-26 13:05 local (12:05 UTC)

Read 13:03–13:05 local, compared with [yesterday's check](TOOL_UPDATES_2026-12-25.md) (12:03–12:06 UTC). Sources:
`gh api` on each repository's releases, tags, pulls and commits; PyPI's JSON; Docker Hub's tag API; Hugging Face's API
and raw files; and the pages named.

### vLLM: still no release with Qwen4 (newest v0.36.0)

- **No release or tag since yesterday's v0.36.0** (`releases?per_page=3`, `tags?per_page=6`):
  - PyPI's newest is still 0.36.0;
  - Docker Hub has no `v0.36.1` (404), and `:qwen4` is still the 12-04 image.
- **#71879**, Qwen4's own tokenizer built into vLLM, is still **open**. GitHub reports it as `mergeable_state: blocked`.
  Its last event is still mergify's conflict notice of 12-23 03:01 UTC. So v0.36.0 still needs `--trust-remote-code` for
  Qwen4's chats (yesterday's reading of its code). DECISIONS (default 2026-12-07, item 3) still stops that trial.
- **Merged since 12:03 UTC yesterday:** 15 pulls (three pages of `pulls?state=closed&sort=updated`, kept by
  `merged_at`). None is about how Qwen4 runs:
  - #77814 adds a GLM-5.3-Flash recipe. Its body names Qwen4's recipe only as a sibling with Hygon entries.
  - #75854 is a Qwen3-VL video-position fix, tested on an RTX PRO 5000. We send no video.
- **Qwen4's recipe and the RTX 5090 entry:**
  - The last commit on `recipes/models/Qwen/Qwen4-35B-A3B.yaml` is still `1264f003` (12-24 08:46 UTC).
  - **#72244** (*verify RTX 5090*) was closed **without a merge** by its author at 2026-12-26 04:27 UTC. That was an
    hour after the author asked a maintainer for a final look (03:31 UTC). No open pull names it again.
- **On `main` only:** `vllm/renderers/qwen4.py` has one commit since #71659: #75523 (12-18), *Separate RawChatParams
  from ChatParams*. It is not in v0.36.0, whose last commit on that file is #71659.

### New elsewhere

- **RedHatAI: three Qwen4-35B-A3B "MoNE20" checkpoints.** They were created 2026-12-25 03:54–05:51 UTC, and yesterday's
  search at 12:03 UTC still counted 3, so they were probably made public later.
  - **The repos and their sizes:** `RedHatAI/Qwen4-35B-A3B-MoNE20` (100.9 GB), `-FP8-MoNE20` (53.8 GB) and
    `-NVFP4-MoNE20` (41.0 GB), summed from `/api/models/<id>?blobs=true`.
  - **They take pictures.** Each `config.json` has a `vision_config` (256 experts, 8 per token, as the original). Each
    repo has a processor config, and the cards say *"Input: Text, image, and video"*.
  - **What MoNE20 is:** LLM-Compressor's `MoNePruningModifier(sparsity=0.20)`. It replaces 20% of the experts with
    cheap "novice" approximations (the card; llm-compressor #3745).
  - **The NVFP4 card's scores against the original:** GPQA Diamond 86.9 vs 85.9 (101%), SWE-bench Verified 74.2 vs
    75.0 (99%), MMLU-Pro 78.8 vs 85.6 (92%). The card warns that knowledge suffers because it was calibrated on reasoning
    and SWE-bench traces.
  - **Serving it:** the card asks for vLLM #77731 (open, a MoNE kernel fusion) "for best performance". Its `vllm serve`
    command has `--language-model-only` (pictures off) and no `--trust-remote-code`.
  - **The tokenizer is the same remote one:** its `tokenizer_config.json` names `tokenization_qwen4.Qwen4Tokenizer`
    through `auto_map`. So the vLLM wait above applies to it as well.
  - **Not checked:** whether vLLM v0.36.0 chats with it without the flag.
  - For us, it is a smaller Qwen4 that takes pictures, once vLLM serves Qwen4 our way. It is not a queue item before
    that.
- **Basalt runs Tencent's Hy4.1-flash, on `main` only.**
  - **Not in a release.** Support landed in #4492 (2026-12-25 17:47 UTC), 694 commits after v0.11.0, Basalt's newest
    release (12-23). The README names it since `9c1559b8` (12-25 20:49 UTC). It has been 15,528 bytes since `ee6d25b9`
    (12-26 05:25 UTC, was 14,656).
  - **It takes pictures:** `tencent/Hy4.1-flash`'s config has a `vision_config` (512 experts, 16 per token, 42 layers),
    and Basalt keeps its SigLIP2 vision tower. Basalt's page (`docs/models/hy41-flash.md`) says *"the projector output
    has not been compared with BF16"*.
  - **Its packs on one 96 GB card** (the same page):
    - NVFP4: about 85.4 GiB loaded. It *"held every expert at an 8K context"* on an RTX PRO 6000, and *"longer contexts
      take GPU memory from the experts"*.
    - Community STQ-Trellis packs: 60.9–78.2 GiB loaded at 3.0–4.0 bpw.
    - Decoding speed at long context: *"has not been measured"*.
    - `jesdga/Hy4.1-flash-Basalt` holds 158.8 GB of files.
  - For a class of 30 on one card, 8K of context is far too little. It needs Basalt's next release, and a measurement
    of the STQ packs' room for people, before it is anything for us. 12-24's note (*"no engine we run names it"*) no
    longer holds for Basalt's `main`.
- **Ollama:** v0.40.26 (12-24) is still the newest release. `ollama.com/library/qwen4/tags` shows the same eight tags.
- **SGLang:** v1.0.1 (12-22). #55182 is closed without a merge, as before.
- **llama.cpp:** **b13721** (2026-12-26 09:58 UTC; b13710 yesterday; our pin b13368).
- **Unsloth's model guides** (`unsloth.ai/docs/models`): the same 80 links as yesterday's copy (diffed). No new guide.
- **Qwen4 checkpoints on the Hub** (`/api/models?author=<a>&search=Qwen4`):
  - Qwen 2, nvidia 2, RadixArk 2, unsloth 5: as before.
  - RedHatAI 6: the three MoNE20 checkpoints above.
- **The watched organisations' newest uploads** (by `createdAt`), with tencent added for Hy4.1:
  - nvidia, RadixArk, unsloth, Qwen, mistralai and deepseek-ai: the same as yesterday.
  - tencent: Hy4.1-flash and its INT4 (12-22), already in 12-24's note.
  - **Nemotron 4:** no weights.
