# Tool updates, 2026-12-14

## The daily vLLM check, 2026-12-14 08:34

The owner asked at 08:33 ("check for qwen4 vllm support online for the latest news"). The checks of 2026-12-12 and
2026-12-13 did not run: the session's cron prompts fired, but Claude Code could not authenticate until this morning
(the owner, 08:32: "failed to authenticate is resolved"); the computer did not restart (System log: no 1074/6005/6006
after 2026-12-10 22:14).

- **vLLM releases:** the newest release and tag are still **v0.35.0** (2026-12-08). There is no rc after it, and the
  only release branch is still `releases/v0.35.0` (`gh api repos/vllm-project/vllm/releases`, `/tags`,
  `/git/matching-refs/heads/releases`).
- **vLLM `main` serves it, no release does:** on `main`, `registry.py` maps `Qwen4MoeForConditionalGeneration` to
  `vllm.models.qwen4_exp`. At `v0.35.0` it does not, which leaves only the `Qwen4Exp*` classes. Today's
  **`vllm/vllm-openai:nightly`** image (Docker Hub, built 2026-12-14 07:08 UTC from `main` `44d15cc`) carries it: the
  registry at `44d15cc` names it. The `vllm/vllm-openai:qwen4` image is unchanged since 2026-12-04 02:03 UTC.
  - Not tried: no Docker in this WSL, and a nightly wheel waits for the owner's yes (plans ▸ 1. Now; DECISIONS
    2026-12-05).
- **Merged since the last check (2026-12-11 13:03), with Qwen4 in the search:**
  - **#73784** *[Recipe] Qwen4-35B-A3B: note the NVFP4 draft lm_head for RTX PRO 6000* (2026-12-14 07:23 UTC). It
    changes the recipe's text only, not its commands. Its numbers were measured by its author on an RTX PRO 6000
    Blackwell **Server** Edition with `Qwen/Qwen4-35B-A3B-FP8` (the checkpoint we downloaded on 2026-12-06), on vLLM
    `main` built from source (plus two local commits), with MTP at 3 draft tokens and 512 output tokens:

    | People at once | Output tokens/s, the recipe's default (BF16 draft head) | With `draft_lm_head_quantization` NVFP4 |
    |---|---|---|
    | 1 | 233.2 | 268.1 |
    | 4 | 528.9 | 575.3 |
    | 32 | 1,651.6 | 1,706.6 |
    | 64 | 2,417.9 | 2,494.5 |

    GSM8K was unchanged (96.5–97.25 %). For scale, Qwen3.6 on our farm's vLLM gives 187 tok/s to one person (RESULTS,
    2026-11-12). The two cards differ (ours is the workstation card), and the author's build is not a release.
  - Other merges: #73519 (a W8A8 recipe for Hygon BW1100), #72527 and #73121 (Qwen4Exp on ROCm and LoRA), #73459 (noted
    on 2026-12-11), and fixes that match only in their text.
- **Open, and they matter to our card (SM120):**
  - #73825 *Auto-disable DeepGEMM for Qwen4 block-FP8 MoE on SM120*;
  - #72976 *Skip padding rows in SM12x block-FP8 MoE activation quant*;
  - #71879 *Qwen4: native Python tokenizer, no trust-remote-code*;
  - Qwen4 tool-call parser fixes: #73109, #71944, #73730.

  A release that serves Qwen4 on our card may want the first two.
- **Ollama:** `https://ollama.com/library/qwen4/tags` read 08:34 (curl into the scratch folder):
  - One new tag, **`qwen4:35b-a3b-dflash2-nvfp4`**: **MLX** (Apple), 37 GB, 2 days old, so not for NVIDIA.
  - The other tags are as on 2026-12-11.
  - About 1.3M downloads (1M on 2026-12-11).
  - The newest release is still v0.40.22 (2026-12-05); the Farm app pins v0.40.21.
- **SGLang:** the newest release is still v1.0.0 (2026-12-04). PR #55182 (Qwen4 day-0) is still open.
- **The Hub** (`/api/models?author=<a>&search=Qwen4`):
  - No new official checkpoint since 2026-12-08: Qwen's BF16 and FP8, RadixArk's NVFP4 and DFlash2, unsloth's FP8, GGUF
    and MLX.
  - None from nvidia.
  - The newest uploads are community fine-tunes and GGUFs.

## The pinned tools, 2026-12-14 09:10

Read with `gh api repos/<repo>/releases`, and for Node with `nodejs.org/dist/index.json`.

| Tool | Our pin | Newest | For us |
|---|---|---|---|
| Ollama (Farm app) | v0.40.21 | **v0.40.22**, a release (the note of 2026-12-11 called it a pre-release) | Its notes are mostly MLX (Apple): conversation paging, DeepSeek V4.1 Flash. For NVIDIA: `ollama run` offers Qwen4's thinking levels, EmbeddingGemma 2 image embeddings, a malformed registry answer no longer crashes a pull. **No bump proposed.** |
| Open WebUI | 0.14.0 | 0.14.0 | Nothing new. |
| Electron | 45.7.0 | 45.7.0 (46.0.0-beta.3) | Nothing new on 45. |
| The coding agent's Node | 24.24.0 | 24.24.0 | Nothing new. |
| LiteLLM | 1.108.19 (LTS) | **1.108.31** (LTS), 1.113.4 | Twelve LTS patches, 20 to 31; none of their notes mentions security, a CVE or a vulnerability. Fixes, mostly for providers we do not use. A bump waits for a reason. |
| llama.cpp | b12774 | b13171 (2026-12-11), no build since | As on 2026-12-11. |
| python-build-standalone | 20261201 | 20261211 | The same CPython 3.12.16; the release notes say "TBD". Nothing for us. |

## The daily vLLM check, 2026-12-14 13:03

The cron's check (c8237430), the second today: the owner's question brought the first forward to 08:34.

- **vLLM releases:** still **v0.35.0** (2026-12-08). It is the newest release and the newest tag, with no rc after it
  (`gh api repos/vllm-project/vllm/releases?per_page=3`, `/tags?per_page=5`). The registry at a tag was not read again:
  there is no new tag.
- **Merged since 08:34, with Qwen4 in the search:** only **#73781** *[Rust Frontend] Write `tool_reference` as schema
  lines where the model has no native form* (10:31 UTC).
  - For Qwen4 and six other models, a tool reference used to be refused with a 400; now it is written as schema lines.
  - Every file it changes is under `rust/src/chat/`, vLLM's Rust frontend, not the Python OpenAI server the farm runs.
- **Still open:** #73825 and #72976 (SM120 block-FP8 MoE), #71879 (tokenizer), and #73109, #71944, #73730 (Qwen4 tool
  calls). Read with `gh api repos/vllm-project/vllm/pulls/<n>`.
- **Ollama:** `https://ollama.com/library/qwen4/tags` was read at 13:03 with curl into the scratch folder.
  - The same tags as at 08:34, each named once: `35b-a3b`, `-bf16`, `-dflash2-nvfp4` (MLX), `-gguf-bf16`, `-mlx-bf16`,
    `-nvfp4`, `-q4_K_M`, `latest`.
  - About 1.3M downloads.
  - The newest release is still v0.40.22 (2026-12-05).
- **SGLang:** still v1.0.0 (2026-12-04); PR #55182 is still open.
