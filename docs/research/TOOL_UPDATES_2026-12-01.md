# The pinned tools, 2026-12-01 (night n° 23)

Read at 03:45 from GitHub's releases and PyPI (`gh`, `curl`), after
[TOOL_UPDATES_2026-11-30](TOOL_UPDATES_2026-11-30.md). Tonight's bumps: llama.cpp **b12774** and LiteLLM **1.108.19**
(both approved; DEVLOG 2026-12-01). Nothing new changes a plan; one llama.cpp change matters for the bump after this one.

| Tool | Pinned (tonight, unreleased) | Newest | For us |
|---|---|---|---|
| Open WebUI | 0.13.3 | 0.13.5 (2026-11-25) | No 0.13.6. Upstream `main`'s `utils/machines/managed.py:48` still `mkdtemp(prefix='open-webui-', dir='/tmp')` (last changed 2026-11-24): 0.13.5's Windows blocker stands. |
| vLLM | 0.33.0 (the farm's install) | 0.34.0 on PyPI (2026-11-16) | No 0.34.1, so Inkling still waits (plans ▸ Next 20). |
| LiteLLM | 1.108.19 | 1.111.1, 1.112.0rc2 (2026-11-29); LTS 1.108.21 (2026-11-28) | Nothing new on the LTS line since n° 21. A release candidate is not taken. |
| llama.cpp | b12774 | b12870 (2026-11-30, the numbered builds are pre-releases) | b12855–b12870: no change to `llama-server`'s slots, cancel or streaming. **`bert : support Sentence Transformers dense output projections` (#33280)**: EmbeddingGemma is a Sentence Transformers model, so the bump after b12774 must run Document search's vector comparison again (both builds side by side, the farm's flags; `docs/spike/runs/embed_compare.mjs`, DEVLOG 2026-12-01), since a laptop's index keeps the old vectors. Also two Jinja fixes (`replace` with `count=0`, negative string indexing). |
| Ollama | v0.40.16 | v0.40.19 (2026-11-26); v0.40.20-rc0 (2026-11-28) | Unchanged since n° 21. |
| Electron | 45.5.0 | 45.5.0 on the 45 line (2026-11-24); 46 alphas | Nothing to take. |
| python-build-standalone | 20261124 | 20261124 | Current. |

Sources: `gh release list` for open-webui/open-webui, ollama/ollama, ggml-org/llama.cpp, electron/electron,
astral-sh/python-build-standalone; `gh api repos/ggml-org/llama.cpp/compare/b12854...b12870` (commit titles only);
`https://pypi.org/pypi/{vllm,litellm}/json`; `gh api repos/open-webui/open-webui/contents/backend/open_webui/utils/machines/managed.py?ref=main`.
Not read: llama.cpp's PR bodies (#33280's effect on EmbeddingGemma is to be measured, not read).
