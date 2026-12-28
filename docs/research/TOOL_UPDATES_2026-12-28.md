# Tool updates, 2026-12-28 (night n° 48)

## The Qwen4 watch, 2026-12-28 02:36 local (01:36 UTC)

Read 02:33–02:36 local, compared with [yesterday's daily check](TOOL_UPDATES_2026-12-27.md) (12:04 UTC).
Sources: `gh api` on each repository's releases, tags, pulls, commits and contents; PyPI's JSON; Hugging Face's API;
the pages named. The tools we pin were last read on [2026-12-25](TOOL_UPDATES_2026-12-25.md).

### vLLM: still no release with Qwen4 (newest v0.36.0)

- **No release or tag since v0.36.0** (12-25): `releases`, `tags?per_page=3`. PyPI's newest is 0.36.0.
- **#71879** (Qwen4's own tokenizer, which would end `--trust-remote-code`): still **open**.
  - **What changed:** at 19:01 UTC yesterday its author asked two maintainers for a review, writing that it *"has
    been mergeable with no review response since Dec 4 (rebased Dec 23, head `74902f0739`) and is blocking
    Qwen4-35B without `--trust-remote-code`"*. No new commit (head `74902f07`) and no review.
  - **A correction:** `mergeable: true` and `mergeable_state: blocked`, with 32 reviewers requested and 0 review
    comments. So it waits for an approving review, not for a conflict to be resolved. Night n° 47's summary
    (*"#71879 has had a merge conflict since 12-23"*) was wrong: the conflict of 12-23 ended with that day's
    rebase, as [12-24's note](TOOL_UPDATES_2026-12-24.md) had already found.
- **Merged since 12:04 UTC yesterday:** 10 pulls (two pages of `pulls?state=closed&sort=updated`, the second
  reaching back to 12-25 03:47 UTC, kept by `merged_at`). Two name Qwen4 or SM120, and neither changes how Qwen4 would
  run here:
  - **#78176** (auxiliary-output writes for reinforcement learning) names Qwen4 only as its test model, like #78175
    yesterday.
  - **#71013** (*Fall back to native FlashInfer decode for an fp8_e5m2 KV cache*, 2 files) was measured on an RTX
    5060 Ti (SM120). It is for an **e5m2** cache. Our vLLM recipes pass `--kv-cache-dtype fp8` (`farm/src/config.js`
    `QWEN36_ARGS`), which FlashInfer's backend at v0.36.0 takes as e4m3 (`vllm/v1/attention/backends/flashinfer.py`:
    `if kv_cache_dtype in ("fp8", "fp8_e4m3"): return torch.float8_e4m3fn`). So it does not touch them.
- **Qwen4's recipe:** its last commit is still `1264f003` (12-24 08:46 UTC).

### Elsewhere: nothing new for us

- **Ollama:** v0.40.26 (12-24) is still the newest release.
- **SGLang:** v1.0.1 (12-22).
- **llama.cpp:** **b13736** (2026-12-28 01:34 UTC; b13729 yesterday; our pin b13368).
- **Basalt:** v0.11.0 (12-23) is still the newest release. On `main` (head `4e57c772`, 12-27 23:57 UTC), the README
  was refreshed in `c281e5ad` (#4890, 12-27 14:41 UTC, with the install and platform docs).
  - **Qwen3.6-35B-A3B is now *"deprecated, opt-in"*:** a build includes it only with `-DBASALT_MODELS=qwen35moe`.
  - The table's 14 rows are otherwise the same models.
  - **For us:** the farm's Basalt library (`farm/src/capacity/basalt.json` `models`) is Qwen4-35B-A3B, Muse Glimmer
    1.5 and Mistral 5 Nano, with no Qwen3.6. A later Basalt pin loses nothing we serve.
- **Unsloth's model guides:** the page (`unsloth.ai/docs/models`, which answers with the Qwen4 guide) has new bytes
  since yesterday, but its list of guides is the same 80 (diffed).
- **Qwen4 checkpoints** (`/api/models?author=<a>&search=Qwen4`): Qwen 2, nvidia 2, RadixArk 2, RedHatAI 6, unsloth 5.
  None new.
- **The watched organisations' newest uploads** (nvidia, RadixArk, unsloth, Qwen, mistralai, deepseek-ai, tencent, by
  `createdAt`): each organisation's newest is from 12-23 or before.
- **Nemotron 4:** no weights (nvidia's uploads since 12-01 that a `Nemotron-4` search returns are Nemotron-Labs
  Dory2.0-4B).

## The tools we pin, 02:45 local

Read from each project's own releases (`gh api …/releases`, nodejs.org's `dist/index.json`, PyPI), against
[2026-12-25's table](TOOL_UPDATES_2026-12-25.md). **Nothing moved since then:**

| Tool | Our pin | Newest | For us |
|---|---|---|---|
| Open WebUI | 0.14.3 | 0.14.3 (2026-12-18) | Current. |
| The coding agent's Node (24) | 24.24.0 | 24.24.0 (2026-12-07, security) | Current. |
| Electron (45) | 45.7.0 | 45.8.2 (2026-12-18) | As 12-25: a bump with its release check after v0.2.32. |
| LiteLLM | 1.108.19 (LTS) | LTS 1.108.35 (2026-12-23); PyPI's newest 1.115.1 | As 12-25: nothing for us. |
| python-build-standalone | 20261201 | 20261215 | As 12-25: no bump. |
| Ollama | v0.40.21 | v0.40.26 (2026-12-24) | As 12-25: a trial before any bump. |
| llama.cpp | b13368 | b13736 (above) | As 12-25. |

## The daily open-weights check, 2026-12-28 13:04 local (12:04 UTC)

Read 13:03–13:04 local, compared with [the night's watch above](#the-qwen4-watch-2026-12-28-0236-local-0136-utc)
(01:36 UTC). Sources: `gh api` on each repository's releases, tags, pulls, commits and contents; PyPI's JSON; Hugging
Face's API; the pages named, fetched into the session's scratch folder.

### vLLM: still no release with Qwen4 (newest v0.36.0)

- **No release, rc or tag since v0.36.0** (`releases?per_page=3`, `tags?per_page=6`). PyPI's newest is 0.36.0.
- **#71879** (Qwen4's own tokenizer, which would end `--trust-remote-code`): still open, `mergeable: true`,
  `mergeable_state: blocked`, head `74902f07`. Still 1 review and no new comment since 01:30 UTC; last updated
  12-27 19:01 UTC.
- **Merged since 01:30 UTC:** 38 pulls (two pages of `pulls?state=closed&sort=updated`, the second reaching back to
  12-25 12:08 UTC, kept by `merged_at`). One names Qwen4, and it does not change how Qwen4 would run here:
  - **#76797** (*Resolve chat response roles based on renderer-specific continuation behavior*) gives
    `vllm/renderers/qwen4.py` a 6-line `continues_chat_message` that returns `False` (Qwen4's native encoder always
    closes a message). The renderer's *"The qwen4 tokenizer mode requires native chat encoding"* check is still there
    on `main` (`qwen4.py:99`), so the checkpoint's own tokenizer, and with it remote code, is still needed.
  - **SM120:** none. #73905 was checked on an RTX 5090 but changes pipeline-parallel stages of three other models
    (InternLM2, Qwen2-RM, Qwen3-ASR aligner). #77766 is a tuned FP8 MoE config for H20 (Hopper).
- **Qwen4's recipe:** its last commit is still `1264f003` (12-24 08:46 UTC).

### Elsewhere: nothing new for us

- **Ollama:** v0.40.26 (12-24) is still the newest release. `ollama.com/library/qwen4/tags` shows the same eight tags.
- **SGLang:** v1.0.1 (12-22) is still the newest. #55182 was closed unmerged on 12-17, as noted then.
- **llama.cpp:** **b13747** (2026-12-28 09:49 UTC; b13736 at 01:34 UTC; our pin b13368).
- **Basalt:** v0.11.0 (12-23) is still the newest release. The README's last commit is still `c281e5ad` (12-27), so
  the model table is unchanged. `main` moved 62 commits (head `30161e44`, 11:47 UTC). They are fixes to serving,
  Qwen4Exp, Mistral 5, Muse Glimmer and others, plus two community Qwen4 rows (an RTX 5060 Laptop on Windows, an RTX
  5080). None is a release we could pin.
- **Unsloth's model guides:** the page (`unsloth.ai/docs/models`, which answers with the Qwen4 guide) lists the same
  80 guides as 12-27. Read with any `/docs/models/…` path. A narrower `href="/docs/models/…"` pattern found only 21,
  and that was the pattern's fault, not a change on the page. The 81st path is `/docs/models/qwen4.md`, that page's own
  Markdown copy.
- **Qwen4 checkpoints** (`/api/models?author=<a>&search=Qwen4`): Qwen 2, nvidia 2, RadixArk 2, RedHatAI 6, unsloth 5.
  None new.
- **The watched organisations' newest uploads** (nvidia, RadixArk, unsloth, Qwen, mistralai, deepseek-ai, tencent, by
  `createdAt`): each organisation's newest is from 12-23 or before, as at 01:36 UTC.
- **Nemotron 4:** no weights. nvidia's newest uploads are still Nemotron-Labs Dory2.0-4B (12-20 and 12-22).
