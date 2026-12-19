# Tool updates, 2026-12-19 (night n° 39)

The Qwen4 watch and the open-weights watch (the `lol-session` skill), checked 02:06–02:08 local (01:06–01:08 UTC), against
[yesterday's daily check](TOOL_UPDATES_2026-12-18.md) (12:04 UTC). Sources: `gh api` on each repository's releases,
tags and closed pulls (kept by `merged_at`, never `gh search prs`), Hugging Face's API, Unsloth's models page.

## What changed for us

- **Basalt v0.9.0 runs Mistral 5 Nano** (released 2026-12-18 17:29 UTC, assets for linux-x64, linux-arm64, windows-x64
  and windows-arm64, ~97–102 MB each). Its notes: text, images and tools, reasoning effort low/high/max, the release's
  MTP drafter (`--spec 4` the default), **64 slots** and a second card; on one RTX 5090 one request at a time **204
  tok/s without drafting, 283 with** (prose 268, structured output 447); a prompt read at ~11,600–12,000 tok/s; quality
  against Mistral's vLLM fork KLD 0.00601, top-1 97.32 %. From the community: *"the embedded vision encoder recognized by
  the server (#3049)"*, the mismatch night n° 38's day patched by hand on spark-2cb5 (DEVLOG 2026-12-18 18:25). PR #3023
  itself was **closed without a merge** (17:05 UTC): the work reached `main` another way. Also in v0.9.0 for Qwen4:
  layer splits that share a stage's session, `--conversation-idle-seconds`, a long prompt read giving way to short
  requests, the server refusing hostile input earlier, a French web console.
- **Its pack is described, not uploaded:** `jesdga/Mistral-5-Nano-Preview-Basalt` (README updated 00:56 UTC) gives the
  file's SHA-256 `a4112e8130f4ac34979a4e3b41ef93327786e5cb85a8ccc64d8a25a653fcc200`, built from Mistral's revision
  `9cd610c3…`, *"Needs Basalt 0.9.0 or later"*, *"up to 64 requests at once"*; the repository holds only the README and
  `.gitattributes`. The pack built on spark-2cb5 with the PR's converter (55.147 GiB) is not yet compared with it.
- **llama.cpp releases now serve Mistral 5 Nano:** **b13467** (2026-12-18 18:56 UTC) is the first build that contains
  both merges (#35028 `80ca635e`, #35052 `3ea58b12`: `compare` *ahead*, behind 0); newest b13489 (01:04 UTC). Windows
  CUDA builds are published. So MISTRAL5_PLAN step 4 (the PRO 6000 at night) has an engine with nothing to compile.
- **vLLM merged Mistral 5:** #75326 *[Model] Add Mistral 5 NemoChonk (Nano and Flash)* (17:29 UTC), on `main`, in no
  release yet. Also #72364 (*DSpark/DFlash speculative decoding for Qwen4Exp*, 19:14 UTC) and #73048 (ROCm). 27 merges
  since yesterday's check. **No release with Qwen4:** v0.35.0 the newest release; tags `v0.36.0rc1` (new, 14 commits
  after rc0, one `[Bugfix][Qwen4Exp] Don't read the QSA ring from the null block`, #75342). #71879 (Qwen4's tokenizer
  without remote code) still open, last updated 2026-12-13. Remote code stays refused (DECISIONS 2026-12-07).
- **Ollama:** v0.40.24 still the newest (12-17). **SGLang:** v1.0.0 still the newest.
- **Unsloth's guides:** Qwen4's only; no Mistral 5 guide yet.
- **The Hub:** Mistral 5 Nano and Flash quantizations by the dozen since yesterday (GGUF, EXL3 from turboderp, MLX), none
  from nvidia or Unsloth; Qwen4 fine-tunes and abliterations, no new checkpoint from Qwen, nvidia or RadixArk.

## What it means for the plans

- **MISTRAL5_PLAN step 3 is due** (its own words: *"When it lands in a release … its pack on a Spark where Basalt is set
  up, the same measurement"*): Basalt v0.9.0 on spark-2cb5, the pack (ours, or the author's once uploaded), the gate's
  28, the agent's 5 × 9, the speed for 1/2/4/8 people now that it takes several.
- **Step 4 (the PRO 6000 at night)** has two engines now: Basalt v0.9.0 windows-x64 (the farm's own engine family) and
  llama.cpp b13467+ (a Windows CUDA zip). Either needs the ~59 GB model on this PC (~85 min on its 100 Mbps link) and
  the card to itself (the night rule).
- **The farm and Basalt v0.9.0:** the farm's Basalt setup downloads a pinned release; whether v0.9.0 still refuses
  `--ple-io` and `--max-running` for Mistral 5 (the PR did: DEVLOG 2026-12-18 17:39) is to check before any farm change.

## The daily open-weights check, 2026-12-19 13:05

Against the night's check (01:06 UTC). Read 12:03–12:05 UTC.

- **vLLM: still no release with Qwen4.** Releases (`gh api …/releases?per_page=3`): v0.35.0 the newest; tags
  (`…/tags?per_page=6`): `v0.36.0rc1` the newest, as at night.
- **Merged since the night check:** 19, among the 300 closed pulls most recently updated (`…/pulls?state=closed&
  sort=updated`, three pages, the oldest updated 12-17, kept by `merged_at`). Naming Qwen4: only #74504 (*Support
  Cloudflare/clef-2 on /v1/systemone*, a schema head on a Qwen4 backbone; nothing for serving Qwen4 chat). None touches
  SM120: the pulls that name Blackwell were tested on GB200/B200 (SM100) or, for #73801 (Nemotron Colembed), an RTX 5090.
  Also #75716 *Rename Mistral Large 5 to Mistral 5*. Qwen4's recipe (`recipes/models/Qwen/Qwen4-35B-A3B.yaml`): last
  commit `0e10d767`, 2026-12-17 03:13 UTC, unchanged. A new recipe, `recipes/models/PrimeIntellect/INTELLECT-4.yaml`
  (#75484; the model noted 12-17: 284B, 13B active, `min_vllm_version: "0.37.0"`, datacenter cards only): not for us.
- **Ollama:** **v0.40.25-rc0** (pre-release, 09:09 UTC; release notes): NemoChonk (Mistral 5) in the **MLX runner**
  (Apple only, #20649), Meta's Muse Glimmer 1.5 (#20680, MLX runner and its parser), llama.cpp bumped to b13494 (past
  b13467, the first build with Mistral 5). Whether its GGUF path serves Mistral 5: not checked. `ollama.com/library/`
  `nemochonk`, `mistral5`, `mistral-5`: 404; its search for "nemochonk" lists no model. `ollama.com/library/qwen4/tags`:
  the same eight tags.
- **SGLang:** v1.0.0 still the newest release; PR #55182 closed without a merge (2026-12-17), unchanged.
- **llama.cpp:** newest build **b13507** (12:03 UTC).
- **Basalt:** no release after v0.9.0 (12-18 17:29 UTC). Its README: three commits since the night (11:35–11:38 UTC), all
  about Windows: the prebuilt archives need the Visual C++ v14 runtime (else `basalt.exe doctor` exits silently with
  `0xC0000135`), and the cuBLAS 13 DLLs from NVIDIA's `libcublas` redist zip; no model added to its table.
- **The author's Nano pack is uploaded:** the Hub repository was renamed to `jesdga/Mistral-5-Nano-Basalt` (the old name
  redirects); `Mistral-5-Nano-Preview-MXFP4.basalt`, **59,214,119,810 bytes**, sha256 `a4112e81…c200` (Hub API,
  `?blobs=true`). Ours, converted on spark-2cb5, has the **same byte count** and another hash (`f7c3ce6b…4523`).
- **Unsloth: a new guide, [Mistral 5 NemoChonk](https://unsloth.ai/docs/models/mistral-5-nemochonk)** (the `.md` of the
  page). Mistral 5 Nano Preview, 95.2B parameters, 6.7B active; text and images, tools, 1M context; reasoning effort
  low/high (default)/max. GGUFs `unsloth/NemoChonk-Nano-95B-A7B-Preview-GGUF` (created 12-18 11:27 UTC): UD-IQ2_XXS
  26.8 GB, UD-Q2_K_XL 38.3, UD-IQ3_XXS 41.4, UD-Q3_K_XL 49.9, **UD-Q4_K_XL 53.4 GB** (keeps Mistral's MXFP4 experts,
  the rest Q8_0; top-1 98.28 %, KLD 0.0016 against the lossless UD-Q8_K_XL, 58.0 GB); `mmproj` BF16/F16 (~3.4 GB) for
  pictures; an **MTP drafter** GGUF (Q8_0 3.53 GB, BF16 5.11 GB). Their number: 172 tok/s on one RTX 5090 through
  their desktop app. The guide runs it with the latest llama.cpp release. So the llama.cpp road (MISTRAL5_PLAN step 4's
  other engine) has a ready GGUF: no conversion of our own.
- **Qwen4 checkpoints** (`/api/models?author=…&search=Qwen4`): Qwen 2, nvidia 1, RadixArk 2, RedHatAI 2, all noted
  before.

## Found by day, 2026-12-19 19:50: Basalt v0.10.0, Muse Glimmer 1.5, DeepSeek's pack

Read for the coding lab ([CODING_LAB_PLAN](../plans/CODING_LAB_PLAN.md)), after the 13:05 check.

- **Basalt v0.10.0** (released 16:37 UTC; `gh api repos/jesdga95/basalt/releases`, its notes): **Muse Glimmer 1.5 30B
  runs** (text, images, video, Meta's DFlash 2 drafter on by default with `--spec 16`, up to 64 requests at once, a
  17.98 GiB pack built from Meta's NVFP4 release: `jesdga/Muse-Glimmer-1.5-Basalt`, sha256 `81e22de2…385e`, *"Needs
  Basalt 0.10.0 or later"*); its own figures on one RTX 5090: 91 tok/s without the drafter, 292 in conversation with
  it. **Mistral 5 Nano**: faster attention and drafting, long prompts on a full card, `--gpu-mode peer` up to six
  cards. `/v1/models` names each model's effort tiers (`xhigh` at the top for Glimmer and Qwen4). Assets for
  linux-x64, linux-arm64, windows-x64, windows-arm64 with digests. The farm pins v0.8.0; a bump is a question.
- **Muse Glimmer 1.5** (Meta, `meta-models/Muse-Glimmer-1.5-30B`, Apache-2.0 with a `USAGE_POLICY.md`: *"Muse Glimmer
  is not intended for individuals under the age of 18"*): 29.6B dense, a 1.8B vision encoder, 1M context, efforts low
  to xhigh (default xhigh). Meta's own table puts it above Qwen4-35B-A3B on agentic coding (Terminal-Bench 4.1 34.9
  against 21.2, DeepSWE 74.1 against 63.0): claims, measured here in the lab's runs. Unsloth's guide and GGUFs
  (`unsloth/Muse-Glimmer-1.5-30B-GGUF`: `UD-Q4_K_XL` 15.7 GB from Meta's INT4 QAT checkpoint, an NVFP4 GGUF, `mmproj`,
  a DFlash 2 drafter GGUF); llama.cpp b13507 runs it with its vision. Ollama v0.40.25-rc0 has it in the MLX runner only.
- **DeepSeek-V4.1-Flash on Basalt**: `jesdga/DeepSeek-V4.1-Flash-1214-Basalt`, MIT like the model
  (`deepseek-ai/DeepSeek-V4.1-Flash-1214`, 510 GB); the `UD-IQ1_M` pack is one file of 259,957,052,610 bytes, sha256
  `2417c22e…b4c3`, with the DSpark drafter and vision. Basalt's page: 62–65 tok/s for one person on two cards with
  121 GiB of RAM; 2.8 tok/s when 173 GiB of experts stay on the SSD.
- **Two Sparks** (`docs.nvidia.com/dgx/dgx-spark/spark-clustering.html`, `hardware.html`, read 19:57): two QSFP ports,
  *"Ethernet configuration only"*, *"capped at 200 Gb/s"*, two or three units by direct cable, four with a switch; no
  NVLink between units on any page; one Spark's memory 273 GB/s; *"405B for dual-Spark configuration"* on the hardware
  page, 400B on the product page. No engine is named for a model split over two Sparks. Basalt's docs and code have
  no multi-machine mode (its `split` and `peer` modes are cards in one computer).
