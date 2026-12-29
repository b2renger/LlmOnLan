# Tool updates, 2026-12-29 (night n° 49)

## The Qwen4 watch, 2026-12-29 02:09 local (01:09 UTC)

Read 02:09–02:11 local, compared with [yesterday's daily check](TOOL_UPDATES_2026-12-28.md) (12:04 UTC). Sources:
`gh api` on each repository's releases, tags, pulls, commits and contents; PyPI's JSON; nodejs.org's `dist/index.json`;
Hugging Face's API; the pages named, fetched into the session's scratch folder.

### vLLM: still no release with Qwen4 (newest v0.36.0); the tokenizer that ends `--trust-remote-code` was rewritten by a vLLM code owner

- **No release, rc or tag since v0.36.0** (`releases?per_page=3`, `tags?per_page=6`). PyPI's newest is 0.36.0.
- **Qwen4's own tokenizer, the fix that ends `--trust-remote-code`, moved yesterday evening:**
  - **#78546** (*[Tokenizer] Add built-in Qwen4 tokenizer without trust_remote_code*), opened 12-28 18:56 UTC by
    **Isotr0py**, a code owner in vLLM's own `.github/CODEOWNERS` (of `/vllm/multimodal/media`). It is *"a materially
    revised implementation"* of #71879, crediting its author. 7 files, +1,685/−3: `vllm/tokenizers/qwen4.py` (a
    `tiktoken`-backed `Qwen4Tokenizer`), `vllm/tokenizers/qwen4_encoding.py` (Qwen4's chat encoder),
    `"qwen4"` in the tokenizer registry and in `tokenizer_mode`. From its description: the tokenizer and the picture
    processor load *"under `tokenizer_mode="qwen4"` with `trust_remote_code=False`"*, matching the checkpoint's own
    tokenizer, with 39 tests passing. Open, `mergeable: true`, `mergeable_state: blocked`; #71879's author approved it
    (19:07 UTC).
  - **#71879** was closed by its author (*"Superseded by #78546"*, 19:08 UTC), then reopened at 23:03 UTC with
    #78546's commit as its head (`8b300a46`, authored by Isotr0py), *"identical to #78546"*, so either can land. Open,
    `mergeable: true`, `blocked`.
  - **Still waiting for:** the code owners of `/vllm/tokenizers` (`.github/CODEOWNERS:111`: DarkLight1337 and njhill)
    have not reviewed either. Not a release: once merged, it ships in the first vLLM release cut after it.
- **Merged since 12:00 UTC yesterday:** 32 pulls (two pages of `pulls?state=closed&sort=updated`, the second reaching
  back to 12-26 03:29 UTC, kept by `merged_at`). Five name Qwen4 or a consumer Blackwell card, and none changes how
  Qwen4 would run here:
  - **#77286** (the renderer's multimodal processor reused) lists Qwen4-35B-A3B among the models whose prompt ids stay
    identical: a refactor.
  - **#76605** (a MoE base class) prepares `qwen4_mega_moe` (#72606, open): a backend for Qwen3.8-Flash-Next NVFP4 on
    SM100/SM103 with data and expert parallelism, not one card.
  - **#73905**, **#73874** and **#78135** were checked on an RTX 5090 but fix other models' pipeline stages, an
    attention type cast, and a Mamba kernel tuned on GB300.
- **Qwen4's recipe:** its last commit is still `1264f003` (12-24 08:46 UTC). `recipes/models/` got five commits since
  (Kimi K3/K3.1, Mistral 5 Flash, PaddleOCR-VL), none Qwen's.

### Basalt v0.12.0 (2026-12-28 23:50 UTC): Qwen4 about 7% faster for one request, on the author's RTX 5090

The farm pins **v0.10.0** (`farm/src/basaltSetup.js:13` `VERSION`). v0.11.0 was set aside on 12-23: on the PRO 6000,
32 new texts at once waited about 0.3 s longer for their first word than on v0.10.0, across the 5 s line of the class
rule (RESULTS 2026-12-23).
- **From its release notes, the author's numbers, not ours** (one RTX 5090 at 400 W, NVFP4, INT8 KV, one request at a
  time): Qwen4's conversation decode 670 → 714 tok/s, structured JSON 1,454 → 1,561, a 64K prompt 31,087 → 31,745.
  *"A prompt is read beside the running replies"* (a running reply stopped about 27 ms instead of 215 per part of a
  prompt), which is what a class sees when one person sends a long text. A Mistral 5 Nano crash on long prompts is
  fixed; LoRA adapters and control vectors served beside the base model; Tencent's Hy4.1-flash runs.
- **What its *Upgrading* section changes for the farm**, read against `basaltSetup.js` and `up.js`:
  - the removed flags (`--control-vector`, `--cvec-*`) are not among the farm's;
  - Qwen3.6-35B-A3B is out of the default build; it is not in the farm's Basalt library (12-28's note);
  - *"`/metrics` answers 503 while the server starts"*: the farm scrapes Basalt's `/metrics` on each health tick
    (`up.js:209`). What it does with a 503 was **not checked**: a pin bump checks it;
  - greedy replies can differ in wording from 0.11.0;
  - no pack has to be converted again.
- **Assets:** `linux-arm64`, `linux-x64`, `windows-arm64` and `windows-x64` archives, with a minisign-signed `release.json`.
  The signature was not checked tonight; a pin bump checks it as `ensureRelease` does.
- **For us:** worth the same A-B-A as v0.11.0 on the PRO 6000, with the editors closed and 0 clients, by day with the
  owner's word (it means switching the live farm's engine). A night session does not switch it.

### Elsewhere

- **Ollama:** v0.40.26 (12-24) is still the newest release. `ollama.com/library/qwen4/tags` shows the same eight tags.
- **SGLang:** v1.0.1 (12-22) is still the newest.
- **llama.cpp:** **b13792** (2026-12-29 00:07 UTC; b13747 yesterday; our pin b13368).
- **Unsloth's model guides:** the same 80 guides as 12-27 and 12-28 (any `/docs/models/…` path, diffed; the 81st is
  the Qwen4 page's own `.md`).
- **Qwen4 checkpoints** (`/api/models?author=<a>&search=Qwen4`): Qwen 2, nvidia 2, RadixArk 2, RedHatAI 6, unsloth 5.
  None new.
- **The watched organisations' newest uploads** (by `createdAt`): nvidia's `NVIDIA-Nemotron-Labs-Dory2.0-4B-NVFP4-GGUF`
  (12-28 18:57 UTC), one more format of Dory 2.0 4B, which is **blind**
  ([12-23's note](TOOL_UPDATES_2026-12-23.md)). The others (RadixArk, unsloth, Qwen, mistralai, deepseek-ai, tencent)
  are from 12-23 or before.
- **Nemotron 4:** no weights.

**Read again at 04:56 local (03:56 UTC):** no vLLM release or tag since v0.36.0; #78546 and #71879 unchanged (open,
`blocked`, head `8b300a46`, no review and no comment since 01:00 UTC); Basalt still v0.12.0; llama.cpp still b13792.

## The tools we pin, 02:11 local

Against [2026-12-28's table](TOOL_UPDATES_2026-12-28.md): nothing moved but llama.cpp (b13792, above) and Basalt
(v0.12.0, above).

| Tool | Our pin | Newest | For us |
|---|---|---|---|
| Open WebUI | 0.14.3 | 0.14.3 (2026-12-18) | Current. |
| The coding agent's Node (24) | 24.24.0 | 24.24.0 (2026-12-07, security) | Current. |
| Electron (45) | 45.7.0 | 45.8.2 (2026-12-18) | **Read tonight in its release notes:** 45.8.0 moved its Node to 24.24.0, the security release of 12-07, and backports Chromium, V8, PDFium, Skia, ANGLE and Dawn fixes; 45.8.1 and 45.8.2 move Chromium on (156.0.8078.149 to .159). Our 45.7.0 runs Node 24.23.0, and that is the Node the Farm app runs the farm on: the farm is one Node security release behind. The bump, with its release check, is worth doing right after v0.2.32 and farm-v0.0.71. |
| LiteLLM | 1.108.19 (LTS) | LTS 1.108.35 (2026-12-23); PyPI's newest 1.115.1 | As 12-25. |
| python-build-standalone | 20261201 | 20261215 | As 12-25. |
| Ollama | v0.40.21 | v0.40.26 (2026-12-24) | As 12-25. |
| llama.cpp | b13368 | b13792 | As 12-25. |
| Basalt | v0.10.0 | **v0.12.0** (2026-12-28) | An A-B-A on the PRO 6000 with the owner's word (above). |
