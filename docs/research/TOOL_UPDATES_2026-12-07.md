# The pinned tools and the Qwen4 watch, 2026-12-07 (night n° 29)

The day since [TOOL_UPDATES_2026-12-06](TOOL_UPDATES_2026-12-06.md), read at 02:01–02:05 from the release pages and the
repositories themselves (`gh release list`, `gh api …/tags`, `…/compare`, `…/contents`, `gh pr view`, the Hub's API,
PyPI's JSON, npm's dist-tags, nodejs.org's `dist/index.json`).

## Qwen4 (the owner's watch, 2026-12-04)

- **vLLM: still no release that serves it.** PyPI's newest is **0.34.0**; no 0.35 is on PyPI. The newest tag is
  **v0.35.0rc2** (2026-12-06 19:43 UTC), and it does not serve Qwen4:
  - rc2 is rc1 plus 8 cherry-picks (ROCm, elastic EP, ModernBert, CI); none is Qwen4's.
  - Compared with #71659's merge commit (`937ab38`), rc2 has *diverged* (20 ahead, 267 behind): the merge is not in it.
  - Its `registry.py` has `Qwen4ExpForCausalLM`, `Qwen4ExpForConditionalGeneration` and `Qwen4ExpMTP`, but **not
    `Qwen4MoeForConditionalGeneration`**, the architecture `Qwen/Qwen4-35B-A3B-FP8`'s config names; `main` has it.
  So the 0.35.0 line ships without Qwen4 unless a later candidate cherry-picks it; the owner's line is a *release*,
  so no candidate wheel and no architecture override is tried.
- **SGLang:** v1.0.0 still the newest; PR #55182 (*Qwen4 day-0 support*) still open.
- **Ollama:** v0.40.21 the newest release; v0.40.22-rc0 unchanged since 12-05.
- **llama.cpp:** b13041 (2026-12-07 00:10 UTC). The pin stays b12774.
- **The Hub:** `Qwen/Qwen4-35B-A3B-FP8` unchanged (revision `4d35041`, 2026-12-04 04:11), the copy downloaded on 12-06
  is current. Nothing from nvidia or RedHatAI. The newest uploads are community ones (uncensored and merged variants,
  GGUF, MLX, NVFP4 by small publishers, one tuned for the DGX Spark); none is a candidate.

## The other pinned tools

| Tool | Pinned | Newest | For us |
|---|---|---|---|
| Electron | 45.6.1 | 45.6.1 | Current. |
| Ollama | v0.40.21 | v0.40.21; v0.40.22-rc0 | Current. |
| LiteLLM | 1.108.19 | LTS 1.108.26; 1.112.2 | Unchanged since 12-06. |
| vLLM | 0.33.0 (production) | 0.34.0; 0.35.0rc2 | Unchanged (above). |
| Open WebUI | 0.13.3 | 0.13.5 | Unchanged (0.13.5 does not start on Windows; DECISIONS 2026-11-27). |
| llama.cpp | b12774 | b13041 | Unchanged. |
| python-build-standalone | 20261201 | 20261201 | Current (read tonight; GitHub answered 502 on 12-06). |
| Node (the coding agent's own) | 24.23.0 | 24.23.0 | Current. |
| dsh (the coding agent) | 0.1.7-rc.2 | `latest` 0.2.2-rc.5; `alpha` 0.2.3-alpha.4 | Unchanged; [DSH_02_PLAN](../plans/DSH_02_PLAN.md) waits for 0.2.2's release. |
