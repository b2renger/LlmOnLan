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

## The daily open-weights check, 2026-12-24 13:06 local (12:06 UTC)

Read 13:03 local (12:03 UTC) to the time in the heading, against tonight's look (01:18–01:21 UTC) and yesterday's daily check (12:07 UTC). Sources: `gh api` on each repository's releases, tags, timeline and merged pulls (`pulls?state=closed&sort=updated`, three pages back to 12-22 15:36 UTC, kept by `merged_at`), PyPI's JSON, Docker Hub's tag API, Hugging Face's API and files, and the pages named.

**vLLM: still no release with Qwen4 (newest v0.35.0).** New elsewhere, none of it for us to act on: a vLLM tag `v0.36.0rc2`, an Ollama rc, Basalt's `main` making Qwen3.6 opt-in, and RadixArk's Hy4.1-flash (takes pictures, too big).

- **vLLM:**
  - Releases v0.35.0, v0.34.0, v0.33.0rc3, as yesterday. **New tag `v0.36.0rc2`** (commit `a0c6a959`, 09:14 UTC), two commits after rc1 (the last, #77106, is MiniMax-M3's vision tower), neither naming Qwen4 or SM12x. Its `vllm/model_executor/models/registry.py` maps `Qwen4MoeForConditionalGeneration` to `Qwen4ExpForConditionalGeneration` (line 655), as rc1's does (both 73,378 bytes). Not on PyPI (newest 0.35.0, no 0.36 entry), not on Docker Hub (`vllm/vllm-openai:v0.36.0rc2` and `:v0.36.0rc1` answer 404; `:v0.35.0` and `:qwen4` answer 200). A tag is not a release.
  - **The recipe** `recipes/models/Qwen/Qwen4-35B-A3B.yaml` changed: `1264f003` (08:46 UTC), #77136 *add official FP8 on Hygon BW1100 144 GB*, another vendor's card. Its body names the still-open #72244 *verify RTX 5090 (NVFP4 checkpoint, 498K context, tool calling)*, a recipe for our card's SM120 family: open, updated 09:19 UTC.
  - **#71879** (Qwen4's own tokenizer, which would end `--trust-remote-code`): open, not merged, no timeline event since 12-23 04:03 UTC. **A correction:** its timeline shows that the change of 12-23 04:01 UTC was a rebase. Six commits were force-pushed (committer date 12-23, author dates 12-04 to 12-13, head `74902f07`), then mergify removed its conflict label (04:03 UTC). Yesterday's daily check missed it ("its only change today is mergify's note"), and tonight's look read it as three new commits.
  - **Merged since 01:18 UTC:** 48 pulls.
    - Two name Qwen4, and neither changes how it runs. #77136 is the recipe above. #77097 passes embed_tokens prefixes across models; its body says Qwen4Exp's own is the open #72825, which it does not touch.
    - Three name SM120:
      - #74134 *Optimize reshape_and_cache_flash launch config, HND mapping, and FP8 conversion* (04:46 UTC). It measures FP8 KV-cache throughput on SM120. This is the kernel attention layers write their cache with, so it reaches a trial root at the next release. Its files were not read.
      - #73388: MLA's null block, DeepSeek-type attention, not Qwen4's.
      - #77419: EPLB for HY4, validated on SM120.
- **Ollama v0.40.26-rc1** (prerelease, 04:43 UTC; newest release still v0.40.25, 12-19). Its notes: Muse Glimmer's tool calling rewritten, blank tool-call arguments accepted, a native agent runtime in `ollama run -x`; none names Qwen4. `ollama.com/library/qwen4/tags` lists the same eight tags.
- **SGLang v1.0.1** (12-22), as yesterday. #55182 is closed without a merge.
- **llama.cpp b13683** (05:27 UTC; tonight b13678; our pin b13368).
- **Basalt:** no release since v0.11.0 (12-23). Its README changed three times on `main`:
  - `4b730266` (01:47 UTC): wording.
  - **`0be73ee8` (02:07 UTC, #4137): Qwen3.6-35B-A3B is deprecated and opt-in.** The default build skips it, and `-DBASALT_MODELS=qwen35moe` brings it back.
  - `ba9aa580` (10:04 UTC): Qwen4's STQ packs can decode with a peer GPU (`--gpu-mode peer`).

  The README is 14,656 bytes; its list of twelve models is otherwise unchanged. For us, nothing: the farm's Basalt library (`farm/src/capacity/basalt.json`) holds Qwen4, Muse Glimmer 1.5 and Mistral 5 Nano, and no Qwen3.6.
- **Unsloth's model guides** (`unsloth.ai/docs/models`): the same 83 `/docs/models/` links as yesterday's copy, diffed. No new guide.
- **Qwen4 checkpoints on the Hub** (`/api/models?author=<a>&search=Qwen4`): Qwen 2, nvidia 2, RadixArk 2, RedHatAI 3, unsloth 5, as yesterday. None was created after 12-17.
- **The watched organisations' newest uploads** (by creation date):
  - **nvidia** (Dory 2.0, blind), **unsloth** (Muse Glimmer 1.5), **Qwen**, **mistralai** (the NemoChonk previews, 12-16) and **deepseek-ai**: nothing since yesterday's check.
  - **RadixArk `Hy4.1-flash-NVFP4`** (2026-12-22 16:15 UTC). It was missed by yesterday's check and is in none of our notes until now.
    - It is Tencent's `tencent/Hy4.1-flash` (created 12-22 12:27 UTC), 220 billion parameters in BF16.
    - **It takes pictures.** Its `config.json` has a `vision_config` and image and video tokens, the repository has a `processor_config.json`, and the architecture is `HYV4FlashForConditionalGeneration`.
    - The NVFP4 weights are 227 GB on disk. That is more than one machine here holds (the PRO 6000 has 96 GB, a Spark 128 GB), and no engine we run names it (Basalt's README lists Hy4-flash, not 4.1).
    - Not a candidate for now.
- **Nemotron 4:** no weights. nvidia's newest uploads are Dory 2.0.
- **Not checked:** what #74134 changes in the files Qwen4's attention layers use; the `vllm-openai:qwen4` image's digest against last week's; the other pinned tools (LiteLLM, Electron, python-build-standalone, Node 24), which tonight's look left to yesterday's table.
