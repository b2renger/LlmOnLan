# The pinned tools, 2026-11-30 (night n° 21)

Read at 02:20 from GitHub's release and compare pages and PyPI (`gh`, `curl`), after
[TOOL_UPDATES_2026-11-29](TOOL_UPDATES_2026-11-29.md). Nothing new tonight changes a plan.

| Tool | Pinned | Newest | For us |
|---|---|---|---|
| Open WebUI | 0.13.3 | 0.13.5 (2026-11-25), unchanged since n° 18 | Still the release that does not start on Windows ([OWUI_0135_2026-11-27](OWUI_0135_2026-11-27.md)); no 0.13.6. |
| vLLM | 0.33.0 (the farm installs it, `farm.md`; the live farm read 2026-11-27 on it) | 0.34.0 on PyPI | No 0.34.1, so Inkling still waits (plans ▸ Next 20). |
| LiteLLM | 1.106.9 | 1.111.1 (non-LTS); LTS 1.108.21 | As last night: the approved bump is 1.108.19 (the default taken 2026-11-30, DECISIONS). |
| llama.cpp | b12377 | b12854 (2026-11-30) | 11 commits since b12843. None touches `llama-server`'s slots, cancel or streaming; `server: pass in --json-schema to chat parsing` (#31862) is a flag the farm does not pass. The approved bump stays b12774. <https://github.com/ggml-org/llama.cpp/compare/b12843...b12854> |
| Ollama | v0.40.16 | v0.40.19 (read 2026-11-28); v0.40.20-rc0 (2026-11-28) | The candidate's only change is a newer bundled `llama-server` (#19953). A release candidate is not taken. |

Not read: llama.cpp's PR bodies; Ollama's diff behind #19953.
