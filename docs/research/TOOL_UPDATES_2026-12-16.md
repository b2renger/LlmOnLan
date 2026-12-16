# Tool updates, 2026-12-16

## The Qwen4 watch, session n° 35 (08:55–08:58)

The night session did not run: its cron prompt fired at 02:00, but the internet was down (the owner, 08:55: "Internet
was down, start the session now, begin by checking vllm and qwen4"). This check opens the day session.

- **vLLM releases: unchanged since 2026-12-15 13:03.**
  - The newest release is still **v0.35.0** (2026-12-08); the newest tag is still **`v0.36.0rc0`** (2026-12-15
    07:03 UTC). Sources: `gh api repos/vllm-project/vllm/releases?per_page=3` and `/tags?per_page=6`.
  - The branch `releases/v0.36.0` still ends at rc0's commit `8605781`.
  - PyPI's newest is 0.35.0 (`pypi.org/pypi/vllm/json`, no 0.36); Docker Hub has no `vllm-openai:v0.36.0rc0` (404).
- **A blind spot in the daily checks, found and closed today:** `gh search prs --merged … qwen4` returned nothing for
  `qwen4`, for `Qwen4Exp` and for `Qwen4 in:body`, yet #74707 has *Qwen4Exp* in its title.
  - The check now reads the pull requests themselves: `gh api repos/vllm-project/vllm/pulls?state=closed&sort=updated`,
    600 of them (updated since 2026-12-12 01:40 UTC), filtered on `merged_at` and on "qwen 4" in the title or body.
  - So the line *"Merged since 02:00 with Qwen4 in the search: none"* of 2026-12-15 13:03 was wrong: #72647 had merged
    at 11:37 UTC. It is corrected there.
- **Merged on vLLM's `main` since 2026-12-15 11:00 UTC with Qwen4 in the title** (none is in rc0, cut at 07:03):
  - #72647 *[Qwen4Exp] cleanup qwen_sparse_attention layer type* (12-15 11:37 UTC).
  - **#74492** *[Bugfix][Qwen4Exp] Fit the QSA indexer prefill tile to shared memory* (12-15 14:14 UTC).
    - What it fixes: the indexer's prefill kernel failed at launch (`OutOfResources`) on GPUs with 99 KiB of shared
      memory a block, a list that names SM120 and the RTX PRO 6000. It failed at engine start or at the first
      prefill.
    - Why it is not ours: the PR says shapes with 4 bf16 indexer heads (90 KiB) already fit. Qwen4-35B-A3B has
      `indexer_n_heads` 4 and `indexer_head_dim` 128 (nvidia's `config.json`, read today). So our model's shape
      should start without it; the trial will show.
  - **#74467** *[Qwen4] Allow the NVFP4 KV cache for any Qwen4Exp architecture name* (12-15 15:06 UTC).
    - Before it, `--kv-cache-dtype nvfp4` was accepted only under the name `Qwen4MoeForConditionalGeneration`.
    - That is the name every Qwen4-35B-A3B checkpoint declares, so it changes nothing for us.
  - #74707 *[HiSparse][Qwen4Exp] Support HiSparse with the NVFP4 QSA KV cache* (12-15 21:47 UTC).
    - It also changed vLLM's Qwen4 recipe: an opt-in HiSparse toggle, for 1M-token windows on the H200 and B200 only.
  - #74416 *[Perf][Qwen4Exp] Enable Blackwell FP8 QSA sparse attention and tune Split-K on SM121* (12-16 06:51 UTC).
    - SM121 is the DGX Spark; the PR names a separate 188-SM table for SM120.
    - **For the Sparks:** they serve Qwen3.6 today; a Qwen4 farm there would want this.
  - Still open: #73825 and #72976 (SM120 block-FP8 MoE), #71879 (the native tokenizer).
- **A checkpoint not noted before: `nvidia/Qwen4-35B-A3B-NVFP4`** (created 2026-12-14 20:00 UTC; Apache-2.0, not gated;
  revision `8e5a3e90`; its card and `config.json` read today).
  - **The same publisher as production's model:** the farm serves `nvidia/Qwen3.6-35B-A3B-NVFP4`
    (`farm/src/config.js` `VLLM_LIBRARY`).
  - **The smallest of the three Qwen4 builds for vLLM:** 46.9 GB, against RedHat's NVFP4 at 65.1 GB and Qwen's FP8 at
    60.8 GB.
    - The routed experts are NVFP4 (W4A4).
    - The 20.5B-parameter n-gram table is FP8 E4M3.
    - The rest is BF16.
  - **Its card:**
    - It needs *"a vLLM build with Qwen4 and ModelOpt mixed-precision support"*.
    - It names Blackwell and Linux.
    - It was evaluated on four GB300s with no MTP; its scores match BF16 (GPQA Diamond 86.70 against 86.53,
      Terminal-Bench 2.1 85.67 against 83.71).
  - **Not checked:**
    - vLLM's recipe does not name this checkpoint (its variants are Qwen's FP8, RedHat's NVFP4 and Hygon's W8A8).
    - Whether its MTP head survived the quantization: its file list was read, its tensors were not.
  - Earlier Hub checks searched `?search=Qwen4` (community uploads crowd the first page) and the authors RadixArk and
    RedHatAI; today's searches each publisher the farm serves (Qwen, nvidia, RadixArk, RedHatAI).
- **Ollama:**
  - Its pre-release is now **v0.40.23-rc2**: the same release object as rc0, retagged, its commit dated 2026-12-16
    06:11 UTC (a Windows CI change).
  - Its `published_at` still reads 12-14 20:48.
  - The Farm app pins v0.40.21.
  - `ollama.com/library/qwen4/tags`: the same eight tags as on 2026-12-14.
- **llama.cpp:** b13361 (2026-12-16 06:00 UTC); not read further. The farm's llama.cpp is not the Qwen4 path tonight.
- **SGLang:** still v1.0.0 (2026-12-04); #55182 is still open.

## The other tools we pin (session n° 35, 09:29)

Read from each project's releases (`gh api …/releases`, `nodejs.org/dist/index.json`); compared with 2026-12-14's table.

| Tool | Our pin | Newest | For us |
|---|---|---|---|
| Open WebUI | 0.14.0 | 0.14.0 | Nothing new. |
| Electron (45) | 45.7.0 | 45.7.0 | Nothing new on 45. |
| The coding agent's Node (24) | 24.24.0 | 24.24.0 (2026-12-07, a security release) | Nothing new. |
| LiteLLM | 1.108.19 (LTS) | 1.108.31 (LTS, 2026-12-13); 1.113.5 and 1.112.7 (2026-12-15) | No LTS patch since 2026-12-14's check. |
| python-build-standalone | 20261201 | **20261215** | The same CPython 3.12.16. Its changes are for macOS, plus Linux's `sys.exec_prefix` when libpython is embedded or `python` is a link. Nothing for the Farm app on Windows; no bump. |
| llama.cpp | b12774 | b13361 (2026-12-16 06:00 UTC) | Not read; Qwen4 on llama.cpp is not the farm's path today. |
