# The pinned tools, 2026-12-02 (night n° 24)

Read at 02:20 from GitHub's releases and PyPI (`gh`, `curl`), after
[TOOL_UPDATES_2026-12-01](TOOL_UPDATES_2026-12-01.md). Tonight's bump: mcpo **0.0.21** (approved 2026-12-01; DEVLOG
2026-12-02). Nothing new changes a plan.

| Tool | Pinned | Newest | For us |
|---|---|---|---|
| mcpo | 0.0.21 (tonight, unreleased; 0.0.20 released) | **0.0.22** (2026-11-29) | Its one change (`utils/main.py`, the two wheels compared): the tools' JSON-schema limits (`minimum`, `maximum`, `exclusiveMinimum`, `exclusiveMaximum`, `multipleOf`, …) go into the request models, so mcpo checks a call's arguments. Lab's tools do not need it; 0.0.21 is what was approved and run. |
| LiteLLM | 1.108.19 (farm-v0.0.57) | LTS **1.108.22** (2026-12-02 00:12); 1.112.0 (2026-12-01) | 1.108.22's 15 PRs ([notes](https://github.com/BerriAI/litellm/releases/tag/v1.108.22)): OpenAI, Bedrock, Gemini, ElevenLabs, the Responses API, MCP OAuth, cost tracking, the SDK's `fallbacks=`. The farm uses none (`farm/src/litellm.js`: `drop_params`, no fallbacks). Nothing to take. |
| llama.cpp | b12774 | b12910 (2026-12-02) | b12871–b12910, titles: `server : unblock server_response readers on termination` (#33404, shutdown, not a cancel); `server: add "repetition_penalty" as alias for "repeat_penalty"` (#33439); the built-in shell tool's jobs (#33367, #33391, not used by the farm); CUDA kernels; Jinja fixes. #33280 (n° 23's note: the vector comparison before the next bump) still stands. |
| vLLM | 0.33.0 (the farm's install) | 0.34.0 on PyPI (2026-11-16) | No 0.34.1, so Inkling still waits (plans ▸ Next 20). |
| Open WebUI | 0.13.3 | 0.13.5 (2026-11-25) | Unchanged since n° 23. |
| Ollama | v0.40.16 | v0.40.19 (2026-11-26); v0.40.20-rc0 (2026-11-28) | Unchanged since n° 21. |
| Electron | 45.5.0 | 45.5.0 on the 45 line; 46.0.0-alpha.15 (2026-11-30) | Nothing to take. |

Sources: `https://pypi.org/pypi/{vllm,open-webui,litellm,mcpo}/json`; `gh release view v1.108.22 -R BerriAI/litellm`;
`gh api repos/ggml-org/llama.cpp/compare/b12870...b12910` (commit titles only); the GitHub releases of ollama/ollama,
ggml-org/llama.cpp and electron/electron; mcpo 0.0.21 and 0.0.22's wheels from PyPI, unpacked and compared.
Not read: python-build-standalone (current at n° 23); llama.cpp's PR bodies.
