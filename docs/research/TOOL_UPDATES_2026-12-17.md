# Tool updates, 2026-12-17 (night n° 37, the Qwen4 watch)

Read 02:01–02:03 with `gh api` (never `gh search prs`). What changed since [TOOL_UPDATES_2026-12-16](TOOL_UPDATES_2026-12-16.md).

- **vLLM:**
  - No v0.36.0: the newest release is still v0.35.0, the newest tag `v0.36.0rc0`.
  - That tag is a plain ref to commit `86057816a993ee69884bd171e6dc5def9497b5ac`: the commit whose wheels the trial
    root installs tonight (the owner, 2026-12-16 13:13).
  - Its `registry.py` maps `Qwen4MoeForConditionalGeneration` to `Qwen4ExpForConditionalGeneration` (and
    `Qwen4ExpForCausalLM`): runbook step 1 holds for rc0.
  - No pull with Qwen4, SM120 or SM12 in its title merged since 2026-12-16 12:00 UTC, among the 100 closed pulls most
    recently updated.
- **Basalt:** three test pre-releases on 2026-12-16, `v0.8.0-test.vmm1` (*"host-VMM grants"*), `vmm2` and `vmm3`
  (*"Windows host pin budget"*). Not read further; the farm stays on v0.8.0.
- **Ollama:** the newest is still the pre-release v0.40.23 (2026-12-14); the newest release v0.40.22.
- **llama.cpp:** v1.2.0 (2026-12-16), as recorded yesterday.
- **Not checked tonight:** Unsloth's guides and vLLM's `recipes/models/` (the daily check at about 13:03 reads them).

## The daily open-weights check, 2026-12-17 13:03–13:04

Read with `gh api`, PyPI's JSON and the Hub's API (never `gh search prs`).
- **vLLM:** still no release with Qwen4. The newest release is v0.35.0 and the newest tag `v0.36.0rc0` (`releases`,
  `tags?per_page=6`); PyPI's newest is 0.35.0 (`pypi.org/pypi/vllm/json`).
- **Merged on vLLM's `main` since 01:00 UTC:** 61 (300 closed pulls read, `sort=updated`, filtered on `merged_at`).
  - Seven name Qwen4 or SM120 in title or body:
    - #74463 and #73077: Qwen4's recipe for AMD MI355X (prefill CUDA graphs, probabilistic MTP drafts). The recipe
      file's last commit is `0e10d767`, 03:13 UTC, the latter.
    - #60317: Triton unified attention for head_dim 512 and sliding-window decode, names SM120.
    - #74099: no CUDA start when importing Qwen3.5 models, names SM120.
    - #57294: a CPU backend for the Qwen4Exp architecture (Flash-Next).
    - #74834: humming-kernels 0.1.21.post1.
    - #73587: INTELLECT-4's chat rendering (its parser is Qwen4's).
  - **#71879** (Qwen4's native tokenizer, the night's blocker) is still open, last updated 2026-12-13.
- **Ollama:** **v0.40.23 is now a release** (pre-release at 02:00; `releases?per_page=3`); the Farm app pins
  v0.40.21. `ollama.com/library/qwen4/tags`: 8 tags (`35b-a3b`, `-bf16`, `-gguf-bf16`, `-mlx-bf16`, `-nvfp4`,
  `-dflash2-nvfp4`, a `q4_` one, `latest`).
- **SGLang:** v1.0.0 (2026-12-04) is still the newest; PR #55182 is closed, not merged.
- **llama.cpp:** b13414 (2026-12-17 11:39 UTC).
- **Basalt:** no release after v0.8.0 but the three `v0.8.0-test.vmm*` pre-releases (12-16); its README's model table
  is the same 10 models as v0.8.0's docs.
- **Unsloth's guides** (`unsloth.ai/docs/models`): 40, the same as the 2026-12-16 baseline (two links are other
  spellings of `gpt-oss` and `qwen4`).
- **Qwen4 checkpoints** (`/api/models?author=<a>&search=Qwen4`) from Qwen, nvidia, RadixArk, RedHatAI and unsloth:
  none new (newest nvidia's NVFP4, 2026-12-14, downloaded last night).
