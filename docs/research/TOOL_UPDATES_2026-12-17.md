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
