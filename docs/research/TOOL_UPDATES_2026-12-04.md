# The pinned tools, 2026-12-04 (night n° 26)

The day since [TOOL_UPDATES_2026-12-03](TOOL_UPDATES_2026-12-03.md), read at 02:34–02:35 from the release pages
(`gh release list/view`, `gh pr view`, PyPI's JSON, `npm view`, nodejs.org's `dist/index.json`).

| Tool | Pinned | Newest | For us |
|---|---|---|---|
| **Electron** | 45.6.0 (client and Farm app, on `main` since 2026-12-03, not released) | **45.6.1** (2026-12-03 10:02 UTC) | Two lines of notes: *"Backported fixes from upstream ANGLE, Chromium, Dawn, dxc, leveldb, Skia and V8"* (#56151) and Chromium 156.0.8078.114 → **156.0.8078.129** (#56144). A security patch on our line, nothing else; Node stays 24.23.0. Worth taking before the release that carries 45.6.0, after the suites and `safe-storage.js` as 45.6.0 had (the owner's yes first: question). |
| **Ollama** | v0.40.16 (`farm-app/src/main/runtimeManager.ts` `RUNTIME_PINS`) | **v0.40.20**, a release since 2026-12-03 20:59 UTC (the rc of 2026-11-28 in yesterday's table) | Two fixes reach the farms that serve Gemma 4 on Ollama: a Gemma 4 tool call with a missing `}` is repaired (#20049), and one that still fails to parse returns an error naming the tool instead of a silent empty turn (#20046). Both were found with a coding agent (Codex) on `gemma4:e2b`; LOL Vibe's agent on an Ollama farm serving gemma4:26b is the same path (not reproduced here). Its larger image budget for Gemma 4 (#20054) is in the MLX runner, Apple only. Medgemma 2 and Molmo 3 (Molmo on Apple only) are new models. A bump would be tried on a scratch Ollama with gemma4:26b and the agent's tasks (`docs/spike/ide/run.js`), which needs about 19 GB of the card free beside the live farm and document reading's 9 GB: not tonight (20 GB free). Plans ▸ 4. |
| LiteLLM | 1.108.19 | LTS **1.108.24** (2026-12-03 20:29 UTC); 1.112.1; 1.113.0-rc.1 | 1.108.24: Anthropic `reasoning_effort`, Bedrock tool schemas, the Responses API, ElevenLabs and Zoom transcription, budgets, the admin UI's redirects. Nothing of ours: the farm routes Ollama, llama.cpp and vLLM. Nothing to take. |
| vLLM | 0.33.0 | 0.34.0 (PyPI, GitHub) | Still no 0.34.1: Inkling waits. |
| Inkling 2 Mini | — | — | Still waiting on every engine we run: vLLM 0.34.1 not out; llama.cpp's #32695 open (#32187 closed unmerged); Ollama's support (#19799) is its MLX runner, Apple only. |
| Open WebUI | 0.13.3 | 0.13.5 (2026-11-25) | Unchanged. |
| python-build-standalone | 20261201 (on `main`) | 20261201 | Unchanged. |
| Node (the coding agent's own) | 24.23.0 (on `main`) | 24.23.0 (2026-11-30) | Current. Node 26.14.0 (2026-11-30) is the LTS line, ABI 147: not ours (DECISIONS 2026-12-03 11:08). |
| mcpo | 0.0.21 | 0.0.22 (2026-11-29) | Unchanged since its note. |
| llama.cpp | b12774 | b12973 (2026-12-03 23:47 UTC) | Daily builds. #33280 (Sentence Transformers dense projections, named before the next bump) merged 2026-11-30. |
| dsh | 0.1.7-rc.2 | `latest` 0.2.2-rc.5, `alpha` 0.2.3-alpha.3 | Unchanged. |

**For the plans:** Ollama v0.40.20 (plans ▸ 4, a trial of the agent's tasks on gemma4:26b first) and Electron 45.6.1
(a question tonight: it rides the release that carries 45.6.0).

**Later the same day (by day):** Ollama **v0.40.21** came out (2026-12-04 03:20 UTC: Qwen4-35B-A3B,
[QWEN4_2026-12-04](QWEN4_2026-12-04.md)). The trial ran on it, 11:58–13:35 (RESULTS ▸ *The Ollama trial*): on
gemma4:26b the agent 45/45 against v0.40.16's 44/45, whose one miss was the silent empty turn after a Gemma 4
tool-call parse failure; the gate, speed and memory within the noise. The PRO 6000's Farm app serves Ollama 0.33.0:
a pin bump reaches new installs only ([OLLAMA_UPDATE_PLAN](../plans/OLLAMA_UPDATE_PLAN.md)).
