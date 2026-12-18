# Tool updates, 2026-12-18 (night n° 38, the Qwen4 watch)

Read 02:02–02:03 with `gh api` (never `gh search prs`). What changed since the daily check of 2026-12-17 13:03
([TOOL_UPDATES_2026-12-17](TOOL_UPDATES_2026-12-17.md)).

- **vLLM:** still no release with Qwen4. The newest release is v0.35.0 and the newest tag `v0.36.0rc0`.
  - #71879 (Qwen4's native tokenizer, no remote code: what n° 37's trial needs) is still open, last updated
    2026-12-13.
  - Merged since 12:00 UTC: 79, among the 200 closed pulls most recently updated. Eight name Qwen4 or SM12x:
    - #75342, a Qwen4Exp fix (the QSA ring not read from the null block);
    - #75205, the Rust frontend listing developer-message tools in Qwen4's prompt;
    - #72782, ModelOpt PRQ on B12X (SM12x);
    - #75287, CPU-Qwen4Exp tests;
    - #74241, DeepGEMM's workspace sizing;
    - #74738, Humming's linear arguments;
    - two others that only mention them.
    None is in rc0.
- **Ollama:** `v0.40.24-rc0` (pre-release, 2026-12-17 22:05 UTC); the newest release is still v0.40.23.
- **llama.cpp:** b13435.
- **Basalt:** no release after v0.8.0 but the three `v0.8.0-test.vmm*` pre-releases.

**Rechecked 04:27** (`gh api`): unchanged. vLLM v0.35.0 the newest release, #71879 open (updated 12-13); Basalt
v0.8.0-test.vmm3 the newest pre-release, its PR #1622 (`--private`) open (updated 12-17); llama.cpp b13435.
