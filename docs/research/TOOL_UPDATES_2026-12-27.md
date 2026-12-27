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
