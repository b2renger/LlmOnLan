# The pinned tools and the Qwen4 watch, 2026-12-08 (night n° 30, a review)

The day since [TOOL_UPDATES_2026-12-07](TOOL_UPDATES_2026-12-07.md), read at 02:05–02:12 from the release pages and the
repositories themselves (`gh release list`, `gh api …/compare`, the raw files at a tag, the Hub's API, PyPI's JSON,
npm's dist-tags, nodejs.org's `dist/index.json`), and by the `docs` explorer (its claims below were read again here
where they decide something).

## Qwen4 (the owner's watch, 2026-12-04)

- **vLLM v0.35.0 is tagged (2026-12-07 07:29 UTC), and it does not serve Qwen4.** Its `registry.py`, read raw at the
  tag: `Qwen4ExpForCausalLM`, `Qwen4ExpForConditionalGeneration`, `Qwen4ExpMTP`, **no
  `Qwen4MoeForConditionalGeneration`** (the architecture `Qwen/Qwen4-35B-A3B-FP8`'s config names); `main` maps it
  (`registry.py:651`). v0.35.0 against #71659's merge commit `937ab38`: *diverged*, 267 ahead and 23 behind (the merge
  is not in it). PyPI's newest is still **0.34.0**, and `gh release list` still lists v0.34.0 as the newest release:
  0.35.0 is a tag, not yet a published release.
- **vLLM PR #72087** (*NVFP4 KV cache for QSA on SM11x–12x*, a Triton split-K kernel) merged 2026-12-06; #72026 (the
  same for SM120) closed in its favour. Whether v0.35.0 holds it: not checked.
- **Docker Hub:** `vllm/vllm-openai` now has `qwen4`, `qwen4-x86_64-cu132` and `qwen4-arm64-cu132` tags (dates not
  shown). The owner's line is a vLLM *release*, and no Docker (DECISIONS 2026-12-04): not tried.
- **SGLang:** v1.0.0 still the newest; PR #55182 still open.
- **Ollama:** v0.40.21 the newest release; v0.40.22-rc0 unchanged.
- **llama.cpp:** b13056 (2026-12-07 21:54 UTC). The pin stays b12774.
- **The Hub:** `Qwen/Qwen4-35B-A3B` and `-FP8`, and RadixArk's NVFP4 and DFlash2, were modified on 2026-12-07 (what
  changed: not read; the FP8 copy downloaded on 12-06 may be one revision behind). Nothing from nvidia or RedHatAI;
  many community uploads (GGUF, MLX, merges, one DFlash2 and one NVFP4 build for the DGX Spark by small publishers);
  none is a candidate. No other Qwen4 size in the first 50 results.

## The other pinned tools

| Tool | Pinned | Newest | For us |
|---|---|---|---|
| Open WebUI | 0.13.3 | **0.14.0** (2026-12-07 23:23 UTC) | **New. It may start on Windows:** 0.13.5's break, `utils/machines/managed.py:48` `tempfile.mkdtemp(dir='/tmp')`, now reads `dir='/tmp' if Path('/tmp').is_dir() else None` (read raw at both tags). The approved bump goes to the first release that starts on Windows (DECISIONS 2026-11-27): a building session's, with the brief's re-read list (INTEGRATION_BRIEF, the 0.13.5 note) and 0.13.5's chat-history migration, which converts existing chats. Not tried tonight (a review builds nothing). |
| Electron | 45.6.1 | 45.6.1; v46.0.0-beta.1 | Current. |
| Ollama | v0.40.21 | v0.40.21; v0.40.22-rc0 | Current. |
| LiteLLM | 1.108.19 | LTS **1.108.27**; 1.112.3 | One more LTS patch (1.108.26 on 12-06). |
| vLLM | 0.33.0 (production) | 0.34.0; tag v0.35.0 | Above. |
| llama.cpp | b12774 | b13056 | Unchanged for us. |
| python-build-standalone | 20261201 | 20261201 | Current. |
| Node (the coding agent's own) | 24.23.0 | 24.23.0 | Current. |
| dsh (the coding agent) | 0.1.7-rc.2 | `latest` 0.2.2-rc.5; `alpha` 0.2.3-alpha.4 | Unchanged. |
