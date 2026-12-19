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
