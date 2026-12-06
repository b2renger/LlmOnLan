# The pinned tools and the Qwen4 watch, 2026-12-06 (night n° 28)

The day since [TOOL_UPDATES_2026-12-05](TOOL_UPDATES_2026-12-05.md), read at 02:01–02:27 from the release pages and the
repositories themselves (`gh api …/releases`, `…/tags`, `gh pr view`, the Hub's API, PyPI's JSON, nodejs.org's
`dist/index.json`).

## Qwen4 (the owner's watch, 2026-12-04)

- **vLLM: still no release that serves it.** The newest release is still **v0.34.0** (2026-11-16); the newest tag is
  **v0.35.0rc1**, which lacks Qwen4 (TOOL_UPDATES_2026-12-05). `main` is 330 commits past v0.35.0rc1.
- **The quantized MTP head fix is on `main`:** #71965 was closed as a duplicate of **#71999** *[Bugfix][Qwen4Exp] Pass
  quant_config to the MTP lm_head*, **merged 2026-12-05 02:46 UTC**. Yesterday's note asked whether a quantized
  checkpoint with its MTP head would need it in the same release; it is on `main` with #71659, so the release that
  brings Qwen4 should bring both. #71847 (the NVFP4 recipe for an RTX 5090, SM120) is still open.
- **SGLang:** v1.0.0 is still the newest; PR #55182 (*Qwen4 day-0 support*) still open.
- **Ollama v0.40.22-rc0** (2026-12-05 16:41 UTC, a pre-release): *renderers: advertise only Qwen4's reasoning effort
  levels* (#20178), and three changes that do not touch the farm (Inkling 2 on Metal, MLX caches, EmbeddingGemma 2
  images). The pin stays v0.40.21; a release, not a candidate, is what a bump would read.
- **llama.cpp** b13023 (2026-12-05 22:51 UTC). The pin stays b12774 (b12973 was tried and kept out, 2026-12-05).
- **The Hub:** from the publishers the farm would serve, the same checkpoints as on 12-03 and 12-05: `Qwen/Qwen4-35B-A3B`
  and its `-FP8` (unchanged since 2026-12-04 04:11, revision `4d35041`), `RadixArk/Qwen4-35B-A3B-NVFP4` and `-Dflash2`,
  `unsloth/Qwen4-35B-A3B-GGUF`; nothing from nvidia or RedHatAI. The community quants keep coming (dozens a night: GGUF,
  MLX, "uncensored" and merged variants); none is a candidate.
- **The FP8 checkpoint, downloaded tonight** (the owner, 2026-12-05: "4 yes"): `Qwen/Qwen4-35B-A3B-FP8`, 56 files,
  60.2 GB, into `~/lol-models-scratch/qwen4-35b-a3b-fp8` in WSL (never production's `~/lol-vllm`), through
  `docs/spike/runs/download_verify.sh`, each file then checked against the Hub's sha256. Started 02:03; paused 03:02
  (the school's link fell to 58 KB/s from GitHub, and gemma4:26b's pull needed it), resumed 03:05; **done 03:59, 35
  large files checked, 0 problems** (57 GiB).
  **Its repository ships Python files** (`processing_qwen4.py`, `tokenization_qwen4.py`, `encoding_qwen4.py`,
  `qwen4_detector.py`): vLLM runs those only with `--trust-remote-code`, and #71879 (a native tokenizer) is the change
  that would make it unnecessary. The trial serves without that flag first, and says so if it cannot.

## The other pinned tools

| Tool | Pinned | Newest | For us |
|---|---|---|---|
| Electron | 45.6.1 | 45.6.1 | Current. |
| Ollama | v0.40.21 | v0.40.21; v0.40.22-rc0 | Current (above). |
| LiteLLM | 1.108.19 (the dev checkout too since tonight, 02:17) | LTS **1.108.26** (2026-12-05 21:02 UTC); 1.112.2 | The LTS line moved again (1.108.25 yesterday). Not read: a bump waits for a reason. |
| vLLM | 0.33.0 (production) | 0.34.0; 0.35.0rc1 | Unchanged. |
| Open WebUI | 0.13.3 | 0.13.5 | Unchanged (0.13.5 does not start on Windows; DECISIONS 2026-11-27). |
| llama.cpp | b12774 | b13023 | Unchanged (above). |
| Node (the coding agent's own) | 24.23.0 | 24.23.0 | Current. |
| dsh (the coding agent) | 0.1.7-rc.2 | `latest` 0.2.2-rc.5 (unchanged); `alpha` **0.2.3-alpha.4** (2026-12-05 14:21 UTC) | [DSH_02_PLAN](../plans/DSH_02_PLAN.md) waits for 0.2.2's release; an alpha changes nothing. |
| python-build-standalone | 20261201 | not read (GitHub answered 502) | — |
