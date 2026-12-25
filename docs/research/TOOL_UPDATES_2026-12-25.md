# Tool updates, 2026-12-25 (night n° 46)

The Qwen4 watch and Nemotron 4 (the `lol-session` skill), read 02:13–02:15 local (01:13–01:15 UTC), against
[yesterday's daily check](TOOL_UPDATES_2026-12-24.md) (12:03–12:06 UTC). Sources: `gh api` on each repository's
releases, tags and merged pulls (`pulls?state=closed&sort=updated`, two pages back to 12-23 19:58 UTC, kept by
`merged_at`), PyPI's JSON, Docker Hub's tag API, Hugging Face's API, and the pages named.

## What changed for us: a vLLM tag `v0.36.0`, not a release; Ollama v0.40.26 released

- **vLLM tag `v0.36.0`** (commit `770a0d5e`, 2026-12-24 22:26 UTC, *[CI/Build] Mirror release images to the Hugging
  Face container registry*). It is **not a release yet**:
  - no GitHub release for it (`releases/tags/v0.36.0`: 404); the newest release is still v0.35.0;
  - PyPI's newest is 0.35.0, with no 0.36 entry;
  - Docker Hub has no `vllm/vllm-openai:v0.36.0` (404). `:qwen4` is still the image of 12-04 and `:latest` that of
    12-09.

  Its `registry.py` maps `Qwen4MoeForConditionalGeneration` (line 655), as rc1 and rc2 did. **#71879**, Qwen4's own
  tokenizer, is still open and not merged, with no new event since 12-23 04:03 UTC. So this release, when it comes,
  still serves Qwen4 only with `--trust-remote-code` (night n° 37 on rc0), and DECISIONS says to wait for #71879 or the
  owner. Not the next session's objective.
- **vLLM merged since 12:03 UTC yesterday:** 37 pulls.
  - Three name Qwen4, none in how it runs here: #77466 and #77370 are the Rust frontend's renderers (Qwen4 among the
    models listed), and #77340 is Mistral 5's nightly CI, whose body points to #72170 for a Qwen4 entry.
  - One names SM 120: #77329, a KV-offload fix for sliding-window chunks, tested on an RTX 5090. Not a Qwen4 path:
    we run no KV offload.
  - #72244 (*verify RTX 5090*, Qwen4's recipe) is still open, last updated 12-24 09:19 UTC. The recipe's last commit
    is still `1264f003` (12-24 08:46 UTC).
- **Ollama v0.40.26** is now a release (`prerelease: false`), dated 2026-12-24 04:43 UTC like yesterday's rc1, with
  the same notes:
  - Muse Glimmer's tool calling rewritten, blank tool-call arguments accepted, a native agent runtime in
    `ollama run -x`. None names Qwen4.
  - The Farm app pins **v0.40.21** (`farm-app/src/main/runtimeManager.ts`, the owner's yes of 2026-12-04). A bump is
    the owner's, after a trial as for v0.40.21.
  - `ollama.com/library/qwen4/tags`: the same eight tags.
- **llama.cpp b13708** (2026-12-25 00:45 UTC; yesterday b13683; our pin b13368). SGLang v1.0.1 and Basalt v0.11.0, as
  yesterday. Basalt's README has not changed since `ba9aa580` (12-24 10:04 UTC): 14,656 bytes.
- **Unsloth's model guides:** the same 83 `/docs/models/` links as yesterday's copy, diffed.
- **Qwen4 checkpoints on the Hub** (`/api/models?author=<a>&search=Qwen4`): Qwen 2, nvidia 2, RadixArk 2, RedHatAI 3,
  unsloth 5, as yesterday. None was created after 12-17.
- **The watched organisations' newest uploads** (nvidia, RadixArk, unsloth, Qwen, mistralai, deepseek-ai, by creation
  date): the same as yesterday. RadixArk's newest are GLM-5.4-INT8 (12-23) and Hy4.1-flash-NVFP4 (12-22), both in
  yesterday's notes.
- **Nemotron 4:** no weights. nvidia's newest uploads are Dory 2.0 (blind).

## The tools we pin (03:31–03:33 local)

Read from each project's releases (`gh api …/releases`, `nodejs.org/dist/index.json`), against
[2026-12-23's table](TOOL_UPDATES_2026-12-23.md):

| Tool | Our pin | Newest | For us |
|---|---|---|---|
| Open WebUI | 0.14.3 | 0.14.3 (2026-12-18) | Current. |
| The coding agent's Node (24) | 24.24.0 | 24.24.0 (2026-12-07, security) | Current. |
| Electron (45) | 45.7.0 | 45.8.2 (2026-12-18) | As 12-20 and 12-23: Chromium and V8 fixes, worth a client release after v0.2.32 (a bump with its release check). |
| LiteLLM | 1.108.19 (LTS) | LTS: **1.108.35** (2026-12-23), after 1.108.34 the same day; off the LTS line, 1.115.1 (2026-12-25) | Nothing for us: SSO sign-ins, guardrails on `/v1/messages`, Postgres and PgBouncer deployments, Gemini's cost map, and an image edit under a guardrail. The farm uses none of these. |
| python-build-standalone | 20261201 | 20261215 | As 12-16 and 12-20: no bump. |
| Ollama | v0.40.21 | **v0.40.26** (released, above) | Nothing for Qwen4 in its notes; a trial before any bump, as for v0.40.21. |
| llama.cpp | b13368 | b13708 | As 12-20. |

## Not checked

The daily check at 13:03 reads the engines again.
