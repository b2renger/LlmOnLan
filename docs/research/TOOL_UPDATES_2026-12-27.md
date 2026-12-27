# Tool updates, 2026-12-27 (night n° 47)

## The Qwen4 watch, 2026-12-27 02:10 local (01:10 UTC)

Read 02:08–02:10 local, compared with [yesterday's daily check](TOOL_UPDATES_2026-12-26.md) (12:03–12:05 UTC).
Sources: `gh api` on each repository's releases, tags, pulls and commits; PyPI's JSON; Hugging Face's API; and the
pages named. The tools we pin were last read on [2026-12-25](TOOL_UPDATES_2026-12-25.md) and are not read again tonight.

### vLLM: still no release with Qwen4 (newest v0.36.0)

- **No release or tag since v0.36.0** (2026-12-25): `releases`, `tags?per_page=3`. PyPI's newest is 0.36.0.
- **#71879**, Qwen4's own tokenizer, is still **open** and `mergeable_state: blocked`, last updated 12-23 23:03 UTC.
  So DECISIONS (default 2026-12-07, item 3) still stops a trial.
- **Merged since 12:03 UTC yesterday:** 15 pulls (two pages of `pulls?state=closed&sort=updated`, kept by `merged_at`).
  None changes how Qwen4 runs here:
  - #77535 names Qwen4-35B-A3B only as its benchmark model, a reinforcement-learning output copy on Ascend.
  - #77771 names SM120 only in a deprecation warning from its test log.
  - #58013 splits FlashAttention 2's mixed prefill and decode batches, with an independent SM120 numerics check in its
    thread.
  - #75274 is ROCm only.
- **Qwen4's recipe:** its last commit is still `1264f003` (12-24 08:46 UTC).

### Elsewhere: nothing new

- **Ollama:** v0.40.26 (12-24) is still the newest. `ollama.com/library/qwen4/tags` shows the same eight tags.
- **SGLang:** v1.0.1 (12-22).
- **llama.cpp:** **b13725** (2026-12-27 00:00 UTC; b13721 yesterday; our pin b13368).
- **Basalt:** v0.11.0 (12-23) is still the newest release. The README has two commits since yesterday: `fc20031c`
  points DeepSeek-V4.1-Flash at its 1214 pack, and `b8e02c1d` adds ERNIE-5.5-Flash's STQ packs. No new model in its
  table (diffed against `ee6d25b9`).
- **Unsloth's model guides:** the same 80 links as yesterday's copy (diffed).
- **Qwen4 checkpoints** (`/api/models?author=<a>&search=Qwen4`): Qwen 2, nvidia 2, RadixArk 2, RedHatAI 6 (the three
  MoNE20 of 12-25, in yesterday's notes), unsloth 5. None newer.
- **The watched organisations' newest uploads** (nvidia, RadixArk, unsloth, Qwen, mistralai, deepseek-ai, tencent, by
  `createdAt`): the same as yesterday.
- **Nemotron 4:** no weights.

## The daily open-weights check, 2026-12-27 13:05 local (12:05 UTC)

Read 13:03–13:04 local, compared with [tonight's watch](#the-qwen4-watch-2026-12-27-0210-local-0110-utc) (01:10 UTC).
Sources: `gh api` on each repository's releases, tags and pulls; PyPI's JSON; Hugging Face's API; the pages named.

### vLLM: still no release with Qwen4 (newest v0.36.0)

- **No release or tag since v0.36.0** (12-25): `releases?per_page=3`, `tags?per_page=6` (v0.36.0, its rc0–rc2,
  v0.35.0, v0.35.0rc2). PyPI's newest is 0.36.0. No new tag, so the registry and Docker Hub were not read again.
- **#71879** (Qwen4's own tokenizer): still **open**, `mergeable_state: blocked`, last updated 12-23 23:03 UTC.
- **Merged since 01:10 UTC:** 4 pulls (two pages of `pulls?state=closed&sort=updated`, the second reaching back to
  12-24 20:27 UTC, kept by `merged_at`). None changes how Qwen4 runs here, and none names SM120:
  - #78175 (packs auxiliary outputs for reinforcement learning) names `Qwen/Qwen4-35B-A3B-FP8` only as its end-to-end
    test model.
  - #75239 (MoRIIO, a prefill on one GPU writing into an 8-GPU decode) declares Qwen4-Exp's `QSARawKeyCache` as one
    shard; it is about multi-GPU serving, not Qwen4-35B-A3B on one card.
  - #78146 (a test's isolation) and #77526 (KV offload after preemption) name neither.
- **Qwen4's recipe:** its last commit is still `1264f003` (12-24 08:46 UTC).

### Elsewhere: nothing new

- **Ollama:** v0.40.26 (12-24) is still the newest. `ollama.com/library/qwen4/tags` shows the same eight tags.
- **SGLang:** v1.0.1 (12-22); #55182 closed without a merge, as before.
- **llama.cpp:** **b13729** (2026-12-27 06:10 UTC; b13725 tonight; our pin b13368).
- **Basalt:** v0.11.0 (12-23) is still the newest release. No README commit since 01:00 UTC (`main` is at `52948855`,
  12-27 11:31 UTC).
- **Unsloth's model guides:** `unsloth.ai/docs/models` answers 307 to the Qwen4 guide (so did tonight's copy); the page served is
  byte-identical to tonight's copy (sha256 `57b5a3dd…`), so its list of 80 guides is unchanged. The one extra path a
  looser filter finds, `/docs/models/qwen4.md`, is that guide's own Markdown link.
- **Qwen4 checkpoints** (`/api/models?author=<a>&search=Qwen4`): Qwen 2, nvidia 2, RadixArk 2, RedHatAI 6, unsloth 5.
  None new.
- **The watched organisations' newest uploads** (nvidia, RadixArk, unsloth, Qwen, mistralai, deepseek-ai, tencent, by
  `createdAt`): each organisation's newest is from 12-23 or before, as tonight.
- **Nemotron 4:** no weights (a Hub search for `Nemotron-4` returns only Nemotron-Labs and Nemotron 3.5 uploads).
