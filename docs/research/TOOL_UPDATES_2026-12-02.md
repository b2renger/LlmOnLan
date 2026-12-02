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
| **dsh** (LOL Vibe's coding agent, `shell/dsh/package.json`) | 0.1.7-rc.2 | `latest` **0.2.2-rc.5** (2026-11-18); `alpha` 0.2.3-alpha.3 (2026-11-28) | **Not a pin edit** (below). Not read by a note since the pin. |

## dsh 0.1.7-rc.2 → 0.2.2-rc.5 (read by the `docs` explorer and the session, finished before 04:02)

- **Checked by the session in the npm registry:** `@deepseek-ai/dsh-hooks-claude-code`, the plugin LOL Vibe's file
  fence rides on (`studio.ts` profile patch), is a dependency of dsh 0.1.7-rc.2 and only a **dev-dependency** of
  0.2.2-rc.5 (its repository path is now `packages/experimental/`): a plain bump would not install it. `engines` goes
  from none to Node `>=24.9.0` (the runtime's bundled Node is 24.14.0, `build-runtime.mjs:21`; 0.2.3-alpha wants
  `^24.22.3 || >=26.13.1`). The Windows sandbox reaches dsh the same way in both versions
  (`dsh-sandbox-local` → `dsh-sandbox-windows-acl`), so the explorer's "sandbox package gone" did not hold.
- **From the release notes** (https://github.com/deepseek-ai/deepseek-harness/releases, read through a summary that
  translated the Chinese; not verbatim): 0.2.2-rc.1 adds an `apply_patch` tool off by default, raises the minimum Node
  to 24.9, moves `tools.mode`/`DSH_TOOLS_MODE` to a config overlay, and says plugin and SDK integrations change;
  0.2.2-rc.2, Windows' extra-directory grants for file tools only; 0.2.3-alpha.3 makes file editing `apply_patch` and
  adds experimental plugins, one of them voice input by **DeepSeek's cloud transcription** (not loaded by LOL Vibe's
  plugin list; outside the local-only rule if ever enabled). The repository's README: a developer preview with
  "COMPATIBILITY-BREAKING CHANGES".
- **Not verified for 0.2.x:** `--profile sdk` and the SDK protocol, the `DSH_*` variables LOL Vibe sets, the profile
  patch's model fields (`contextWindow`, `input` for pictures), the plugin ids LOL Vibe turns off, the eight tools.
- **For us:** worth a test only as a plan that changes `studio.ts` (the hooks plugin installed beside dsh, the tool
  list, the patch), run in scratch with the coding agent's five tasks and the fence's tests. No line in the plans yet:
  a question for the owner.

Sources: `https://pypi.org/pypi/{vllm,open-webui,litellm,mcpo}/json`; `gh release view v1.108.22 -R BerriAI/litellm`;
`gh api repos/ggml-org/llama.cpp/compare/b12870...b12910` (commit titles only); the GitHub releases of ollama/ollama,
ggml-org/llama.cpp and electron/electron; mcpo 0.0.21 and 0.0.22's wheels from PyPI, unpacked and compared.
Not read: python-build-standalone (current at n° 23); llama.cpp's PR bodies.
