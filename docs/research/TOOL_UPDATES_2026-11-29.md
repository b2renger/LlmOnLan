# The pinned tools, 2026-11-29 (night n° 20)

Read for the queued Farm app build that carries the two approved bumps: LiteLLM 1.106.9 → 1.108.19 and llama.cpp
b12377 → b12774 (summary n° 18). Read by the `docs` explorer from the projects' GitHub release, commit and advisory
pages (its quotes are a fetch tool's summaries, not verbatim text). Where it said "not read", it is listed below.

## LiteLLM
- **The LTS line moved on:** 1.108.20 (2026-11-27) and **1.108.21 (2026-11-28)** are labelled LTS; 1.108.19 is no longer
  the newest. 1.108.20: a non-string `tool_call_id` now a 400 (broken since 1.108.19, #54736), cancelled `/v1/responses`
  streams' billing, `GET /audit`'s 500. 1.108.21: failed requests no longer logged as zero-cost rows (#54608). Nothing in
  either touches the farm's chat path beyond 1.108.19's own streaming changes (#54466: mid-stream upstream aborts no
  longer end as a clean `stop`; #54623: `finish_reason: null` before the last chunk).
  <https://github.com/BerriAI/litellm/releases/tag/v1.108.20>, <https://github.com/BerriAI/litellm/releases/tag/v1.108.21>,
  <https://github.com/BerriAI/litellm/releases/tag/1.108.19>
- **The non-LTS line:** v1.111.1 is "Latest" (2026-11-29, one billing-log fix). v1.111.0 has `ollama_chat` streamed tool
  calls each with its own index (#49183) and `hosted_vllm` omitting an empty tools list (#50812); nothing on vision,
  `image_url` or `drop_params`. <https://github.com/BerriAI/litellm/releases/tag/v1.111.0>
- **Advisories:** 1.106.9 (the pin) is affected by GHSA-2364-6whj-g7vx (`GET /global/activity/cache_hits`) and
  GHSA-fjxr-j47c-4x2x (`/spend/tags`), both moderate, both fixed in 1.108.0. **Neither route reaches LiteLLM through the
  farm's seat gate:** both answer 404 there (`farm/test/run.js:1913`, in the 305 that pass), as night n° 17 checked
  for the advisories after the pin. <https://github.com/BerriAI/litellm/security/advisories>
- **For the bump's build:** target the LTS line's newest at that moment (1.108.21 today) rather than 1.108.19, with the
  same checks n° 18 gave 1.108.19 (the cancel test, the lifecycle suite). **Given tonight in scratch** (DEVLOG
  2026-11-29 03:52): the cancel test PASS with fake engines (32 checks) and with the real llama.cpp (six paths), and the lifecycle
  suite 184/184. The owner approved "1.108.19"; a later patch
  of the same LTS line is the session's to propose in that build's summary.

## llama.cpp
- **b12774 → b12843:** 69 commits. No title on `llama-server`'s slots, `--parallel`, cancel, streaming, `--mmproj` or
  draft heads. Four CUDA kernel fixes: ADD_ID launch beyond 65,535 tokens (#33162), the tile FA kernel's choice for
  DKQ 576 (#33045), **an NVFP4 MMQ over-read in the stream-k fixup (#33136)**, a CUDA 13 dp4a hint (#33064). The farm's
  llama.cpp serves GGUF models (UD-IQ2_S, Bonsai), not NVFP4, so #33136 is likely not on its path.
  <https://github.com/ggml-org/llama.cpp/commits/b12843>, <https://github.com/ggml-org/llama.cpp/releases/tag/b12843>
- **Advisories:** none in November on page 1 (the latest, GHSA-j8rj-fmpv-wcxw, is the RPC backend's, 2026-03).
- **For the bump's build:** b12774 as approved; nothing found that makes b12843 necessary.

## Not read
LiteLLM v1.109.0, v1.109.1, v1.110.0, the 1.111.0 release candidates, advisory pages 2–3; llama.cpp's per-release notes
between b12774 and b12842 (only commit titles), PR bodies, advisory page 2.
