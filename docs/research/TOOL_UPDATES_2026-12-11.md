# The Qwen4 watch, 2026-12-11 (session n° 32, by day: the night's missed session)

Read 09:19–09:26 from the projects' own pages (`gh api` on the releases, tags and pull requests; the Hugging Face Hub's
model API). Nothing installed. The other pins were read yesterday ([TOOL_UPDATES_2026-12-10](TOOL_UPDATES_2026-12-10.md))
and moved since only where said.

## The Qwen4 watch

- **vLLM: still no release that serves Qwen4.** Newest release and tag **v0.35.0** (2026-12-08); no 0.35.1, no
  0.36.0rc tag. PR #71659 *[Model] Add Qwen4 MoE* merged 2026-12-04 17:23 UTC, so the first release after v0.35.0
  should carry it. Open Qwen4 pull requests updated since 2026-12-09, among them: #73422 *Add opt-in SM120 NVFP4 QSA
  decode kernel for Qwen4Exp* (SM120 is the PRO 6000's family; *Qwen4Exp* is the experimental model, not the 35B-A3B
  MoE: not read further), #72364 DFlash/DSpark speculative decoding for Qwen4Exp, #72606 a fused NVFP4 MoE backend,
  #73349 and #73109 tool-call parser fixes, #72837 and #72437 frontend. None is in a release.
- **SGLang:** newest release still **v1.0.0** (2026-12-04), without Qwen4 MoE; PR #55182 *Qwen4 day-0 support* **open**.
- **Ollama serves Qwen4, since v0.40.21** (corrected 11:45 at the owner's word; the 09:26 line said only "runs Qwen4
  GGUFs" and the session's message then said Ollama had none, which was wrong). `https://ollama.com/library/qwen4`,
  read 11:43: *"Qwen 4 is Alibaba's newest open model"*, 995.4K downloads, updated a week ago, text and image input, a
  1M-token context; 7 tags: `latest` = `35b-a3b` (36–37 GB), `35b-a3b-q4_K_M` (37 GB), `35b-a3b-bf16`,
  `-gguf-bf16`, `-mlx-bf16` (114 GB each), `35b-a3b-nvfp4` (MLX, Apple only, 36 GB). **The Farm app pins v0.40.21**
  (`runtimeManager.ts` `RUNTIME_PINS`), so a farm on the Ollama engine can pull and serve `qwen4:35b-a3b` today;
  measured on this card on 2026-12-04 (RESULTS ▸ *Qwen4-35B-A3B on Ollama v0.40.21*: 99 tok/s for one person, 60 each
  for two, the agent's tasks 15/15). Newest Ollama: v0.40.22, still a pre-release (2026-12-05).
- **llama.cpp:** newest build **b13171** (2026-12-11 06:49 UTC); the farm pins **b12774**, from before Qwen4's support
  (first in b12969).
- **The Hub:** no new checkpoint from the publishers we follow since 2026-12-08: `Qwen/Qwen4-35B-A3B` and `-FP8`,
  `RadixArk/Qwen4-35B-A3B-NVFP4` and `-Dflash2`, `ggml-org/Qwen4-35B-A3B-GGUF`, `unsloth/Qwen4-35B-A3B-FP8` (created
  2026-12-08), `-GGUF`, `-MLX-4bit`. The newest Qwen4 uploads are community fine-tunes (uncensored, abliterated,
  role-play): not for a school.

**So:** Qwen4 runs today on a farm's Ollama engine (two seats, about half Qwen3.6's speed on vLLM, measured
2026-12-04); what waits is **vLLM**, the PRO 6000's engine for a class (plans ▸ 1. Now: Qwen4 on the farm's vLLM). The
session's objective falls to its second branch, [LOLVIBE_SKILLS_PLAN](../plans/LOLVIBE_SKILLS_PLAN.md)
step 2 (`threejs`), as n° 31's *By day* section says.

## The daily vLLM check, 2026-12-11 13:03

The first run of the daily check (the owner, 12:20: "be sure to check for vllm support everyday"; DECISIONS).
- **vLLM:** newest release and tag still **v0.35.0** (2026-12-08); tags after it: none (`v0.35.0rc0`–`rc2`,
  `v0.34.1rc0` before it). No release since 09:26, so no registry to read. Merged since 2026-12-11 00:00 UTC with Qwen4
  in the search: #73459 *Qwen4Exp: enable the NVFP4 KV cache on SM80/SM86* (02:53 UTC; the experimental model, Ampere
  cards, not the PRO 6000's SM120) and #73571 (a Rust frontend tokenizer mode, not Qwen4's). PR #71659 (Qwen4 MoE) was
  merged 2026-12-04: the first release after v0.35.0 should carry it.
- **Ollama:** `https://ollama.com/library/qwen4/tags` read 13:03 (curl into the scratch folder): the same 7 tags as at
  11:43 (`latest`, `35b-a3b`, `35b-a3b-q4_K_M`, `35b-a3b-bf16`, `-gguf-bf16`, `-mlx-bf16`, `35b-a3b-nvfp4`), about 1M
  downloads, updated a week ago.
- **SGLang:** newest release still v1.0.0 (2026-12-04); PR #55182 (Qwen4 day-0) still open.
