# Tool updates, 2026-12-23 (night n° 44)

The Qwen4 watch, Nemotron 4 and HyperFlare (the `lol-session` skill), looked at 02:06–02:30 local (01:06–01:30 UTC)
against [yesterday's daily check](TOOL_UPDATES_2026-12-22.md) (13:03 local, 12:03 UTC). Sources: `gh api` on each
repository's releases, tags and merged pulls, PyPI's JSON, Hugging Face's API and files, and HyperFlare's own
`flare inspect` on NVIDIA's prepared core (offline, no GPU). The full daily check is the 12:33 job's.

## What changed for us

**No engine release we serve changed.** vLLM v0.35.0 (tags `v0.36.0rc1`, `rc0`; PyPI 0.35.0); SGLang v1.0.1 (as
yesterday); Ollama v0.40.25; Basalt v0.10.0; llama.cpp b13638 (our pin b13368). **vLLM #71879** (Qwen4's own
tokenizer, the one that would end `--trust-remote-code`): open, untouched since 2026-12-13. Recipe
`recipes/models/Qwen/Qwen4-35B-A3B.yaml`: last commit `0e10d767` (2026-12-17), unchanged.

- **vLLM, merged since 12:03 UTC yesterday:** 5 pulls (two pages of `pulls?state=closed&sort=updated`, kept by
  `merged_at`). One names a model we watch: **#73932** *"[Perf][MoE] Group Nemotron Shortcut BF16 routes for both
  GEMMs"* (12:06 UTC), a speed change for a Nemotron MoE. None names Qwen4, SM12x or Blackwell.
- **The watched organisations' newest uploads** (sorted by creation): unsloth, RadixArk, Qwen, mistralai,
  deepseek-ai: none since yesterday's check. **nvidia: `NVIDIA-Nemotron-Labs-Dory2.0-4B-GGUF`** (2026-12-22 16:14 UTC;
  its BF16 and NVFP4 repositories, 2026-12-20): **blind** (`config.json`: `Dory2ForCausalLM`, no vision part; no
  processor file among its files). Not a candidate (the owner, 2026-12-18).
- **Nemotron 4: no weights.** nvidia's newest uploads are Dory 2.0, Cascade 3 (blind) and Qwen4 FP4-Local.
- **HyperFlare v0.7.9** (2026-12-22 16:08 UTC; v0.7.8 was the newest when the owner said yes): *"unlock native
  video_url input with NVDEC for Qwen VL cores"* (#1316), a built-in coding agent *Flare Code* (#1294), a declared
  reasoning-effort vocabulary (#1336), idle sleep for picture-making cores (#1314), and fixes. The Windows x64 zip
  (56,704,839 bytes) was downloaded into the session's scratch folder and checked against the release's digest
  (`sha256:635d8179…`, equal).

## The tools we pin (03:20–03:21 local)

As [2026-12-20's table](TOOL_UPDATES_2026-12-20.md) says, with one release new since:

| Tool | Our pin | Newest | For us |
|---|---|---|---|
| Open WebUI | 0.14.3 | 0.14.3 | Current. |
| The coding agent's Node (24) | 24.24.0 | 24.24.0 (2026-12-07, security) | Current. |
| Electron (45) | 45.7.0 | 45.8.2 (2026-12-18) | As 12-20: Chromium and V8 fixes, worth the next client release (a bump with its release check). |
| LiteLLM | 1.108.19 (LTS) | **1.115.0** (2026-12-22, off the LTS line); the LTS's newest is still 1.108.33 (2026-12-18) | Nothing new on the LTS line since 12-20's note (1.108.33 asks a `Content-Type` that matches the body: the seat gate forwards the client's own). |
| python-build-standalone | 20261201 | 20261215 | As 12-16 and 12-20: no bump. |
| Ollama | v0.40.21 | v0.40.25 | As 12-20. |
| llama.cpp | b13368 | b13638 | As 12-20: a farm entry for Mistral 5 or Glimmer on llama.cpp needs the pin past b13507. |

## NVIDIA's prepared Qwen4 core: how many people at once (read, not run)

The owner's yes of 2026-12-22 (question 4): the core and HyperFlare downloaded on the PRO 6000, its many-people mode
first. `flare inspect <core> --deployment <id> --graphs --unverified` reads a deployment's metadata offline (no
weights, no CUDA). The branch `gb202` of `nvidia/Qwen4-35B-A3B-FP4-Local` holds four deployments; the two for one GPU:

| Deployment | How it runs | People at once | Window | Prefill chunk | Drafting |
|---|---|---|---|---|---|
| `gb202-tp1` | resident (everything on the card) | **32** | 1,048,576 | 4,096 | DFlash2, 7 tokens |
| `gb202-tp1-pool` | experts offloaded to host memory (15 GiB pool) | **4** | 1,048,576 | 4,096 | DFlash2, 7 tokens |

- `gb202-tp1` was built with `ignition export … --max-concurrency 32 --image-concurrency 4 …` (its own
  *Reproduction* line); its graphs are captured for 1, 2, 4, 6, 8, 16 and 32 requests. A load-time
  `--max-concurrency` can only lower what was prepared (`docs/cli-design.md`). So **NVIDIA's core for an RTX PRO 6000
  is built for a class of 32**: the yardstick of 30 is inside it, not a rebuild.
- **But HyperFlare does not stand behind many people at once on Windows** (`docs/windows.md`, v0.7.9): *"Not
  qualified on Windows: … concurrent Qwen3.8-27B generation (requests can emit EOS early and
  `tests/server/test_scheduler.py` does not pass in full)"*. A fair measure of its many-people mode is on Linux: in
  WSL on this computer (as Basalt and vLLM run), or on a Spark with the `gb10` core.
- **Not run tonight:** the live farm served Basalt (Qwen4 MXFP8, about 51 GB of the card, 1 client); a 32-person run
  beside it is a load test while the farm serves (night n° 41's lesson) and would share the card (the class's speed
  halves with two engines on one card, 2026-12-20). Its place: a window with the live farm stopped, in WSL. The
  download (27 files, 35.43 GB, each the Hub's size: the shared weights, `tp1` and both one-GPU deployments) is in
  WSL's own disk, `~/lol-session-hyperflare/core`, with the Linux `flare` v0.7.9 (`sha256:e6cbc172…`, the release's).
- **Its consent, read** (`flare run` with no approval, stdin closed): *"Publisher: NVIDIA Corporation (nvidia) ·
  Identity: Verified via huggingface.co/nvidia · Signature: Valid · Source: https://huggingface.co/nvidia/Qwen4-35B-A3B-FP4-Local ·
  License: apache-2.0"*, signing key `52e4c188fa5bb630f1b78711d416b7ea2ad91fdbc8f6f10abf873682e2e58fa6`; *"Executable GPU
  code can access your process and data"*; unattended use needs `--dangerously-approve-key <that key>
  --dangerously-accept-publisher nvidia`. Nothing approved yet (a scratch trust store).
- **Not run at scale:** at 02:57 Claude Code's auto mode refused to close the Farm app, so the card never came free
  (plans ▸ 4).
- **A one-person smoke test beside the live farm** (04:03–04:07, the card bounded: `--memory-limit 28G`,
  `--max-concurrency 1`, `--kv-cache-limit 65536`, `--pool-vram 12G`, so at least 17 GB stayed free; NVIDIA's key
  approved in a scratch trust store; Basalt answered a chat before, in 244 ms, and after, in 291 ms):
  - **In WSL (Linux `flare` v0.7.9): it cannot load here.** The core verified (3 signatures), the GPU initialised
    (*"GPU 0 · SM120"*), then *"Allocate model memory … FAILED · Error: rank 0: host CUDA address collision at
    0xc0000000000"*, twice: a core keeps the virtual addresses it was prepared with, and WSL's CUDA has that range
    taken. HyperFlare's notes list *"repeatable loading of Linux-prepared cores (intermittent pre-weight address
    collisions)"* among what is not qualified; in WSL here it came both times it was tried.
  - **Natively on Windows: the offloading deployment loads, then its start timed out, with Basalt on the same card**
    (its startup tuning races a deadline, so the shared card may be the cause: not attributed). `gb202-tp1-pool` planned
    *"7.08 GiB loaded · … KV target 65536 tokens"*, *"12.00 GiB VRAM pool · 14.09 GiB RAM pool · 15.00 GiB extents (RAM
    offload)"* (the card at 73.3 GB), waited 120 s on *Start server*, then *"startup tuning failed before CUDA drain:
    startup tuning graph completion deadline expired; terminating the CUDA process"*. It ended by itself; the card came
    back to 52.5 GB.
  - **Not tried: the resident `gb202-tp1`** (the 32-person one): about 33 GiB of weights before its conversations, more
    than may be taken beside the live farm. So its measure needs the card to itself, natively on Windows (WSL cannot load
    it), or a Spark's `gb10` core on native Linux.

## Not checked

- Unsloth's model guides and Ollama's `qwen4` tags (the 12:33 job).
- Whether `flare run` loads this core on this computer at all, and what one person gets: nothing was run.
- HyperFlare's licence for the prepared cores (the code and the checkpoint are Apache 2.0).

## The daily open-weights check, 2026-12-23 13:07 local (12:07 UTC)

Read 13:03 local (12:03 UTC) to the time in the heading. Compared with this morning's look (01:06–01:30 UTC) and with yesterday's daily check (12:03 UTC). Sources: `gh api` on each repository's releases, tags and merged pulls (`pulls?state=closed&sort=updated`, kept by `merged_at`), PyPI's JSON, Hugging Face's API and files, and the pages named.

**What changed for us: Basalt v0.11.0.** No vLLM release serves Qwen4 yet.

- **Basalt v0.11.0** (2026-12-23 04:11 UTC, `…/basalt/releases`). The farm pins v0.10.0 (`farm/src/basaltSetup.js` `VERSION`). From its release notes, the author's numbers, not ours:
  - **Qwen4-35B-A3B**, one RTX 5090 at 400 W, NVFP4, one request at a time: conversation 654 → 669 tok/s, structured JSON 1,384 → 1,456, 16K prompt 33,758 → 34,598.
  - **Other Qwen4 changes:** a short prompt is warmed before the server says ready (mean first token 106 → 46 ms, #3940). Drafting several requests at once with experts off the card no longer changes their text (#3898). There are new flags: `--kv-disk DIR`, `--spec 32` for one slot, and `--gpu-mode tensor` across two cards.
  - **Mistral 5 Nano** on one card: conversation 270 → 377 tok/s. Also: *"longer prompts no longer end the engine on WSL2 with experts in RAM"* (#4080).
  - **Muse Glimmer 1.5** also runs from 8-bit packs.
  - *"No flag is removed. The `.basalt` format stays version 2 … The config stays version 2."*
  - **Not read:** whether its `release.json` is signed with the key the farm checks (`basaltSetup.js` `PUBLIC_KEY`), and its archives' sizes and digests.
  - **Not measured:** what it does for 30 people at once. A bump of the pin is the owner's call. The baseline is spark-59f9's 16 people on v0.10.0 (RESULTS).
- **Basalt's README:** 14,512 bytes, against 14,472 yesterday. The only change since then is commit `6dff40fb` (2026-12-22 22:40 UTC). It adds one clause, *"and warns when FFmpeg is missing for video"*, which is exactly the 40 bytes. The model table is unchanged.
- **vLLM:**
  - **No new release or tag.** Releases: v0.35.0, v0.34.0, v0.33.0rc3. Tags: up to `v0.36.0rc1`. PyPI: 0.35.0. The recipe `recipes/models/Qwen/Qwen4-35B-A3B.yaml` is unchanged (`0e10d767`, 2026-12-17).
  - **#71879** (Qwen4's own tokenizer, which would end the `--trust-remote-code` need) is still open. Its only change today is mergify's *"This pull request has merge conflicts that must be resolved"* (03:01 UTC). Its last commit is still `74902f07` (12-13).
  - **65 pulls merged since 01:06 UTC.** Three of them touch Qwen4:
    - **#75056** (10:29 UTC), *"[Bugfix][GDN] Stop FlashInfer GDN prefill from leaving NaN in the shared null block"*. It was tested on Qwen4-35B-A3B-FP8 with `RadixArk/Qwen4-35B-A3B-Dflash2` at TP2, and draft acceptance now holds at every prompt length.
    - **#75591** (11:46 UTC): tool declarations in the Rust frontend, including Qwen4's renderer.
    - **#76788** (11:45 UTC): multimodal CI. It notes that Qwen4 shares Qwen3-VL's spec.
  - **SM12x:** the "Blackwell" hits are the SM10x datacenter parts (TMEM/tcgen05), not our SM120.
- **SGLang v1.0.1** (2026-12-22 05:08 UTC), as this morning. #55182 is closed without a merge, as before.
- **Ollama v0.40.25** (2026-12-19). `ollama.com/library/qwen4/tags` lists the same eight tags: `latest`, `35b-a3b`, `-q4_K_M`, `-bf16`, `-gguf-bf16`, `-mlx-bf16`, `-nvfp4`, `-dflash2-nvfp4`.
- **llama.cpp b13655** (11:38 UTC; this morning b13638; our pin b13368).
- **Unsloth's model guides** (`unsloth.ai/docs/models`): the same 83 `/docs/models/` links as yesterday's copy, diffed. No new guide.
- **Qwen4 checkpoints on the Hub** (`/api/models?author=<a>&search=Qwen4`): Qwen 2, nvidia 2, RadixArk 2, RedHatAI 3, unsloth 5. None was created after 2026-12-17.
- **The watched organisations' newest uploads** (by creation date):
  - **RadixArk `GLM-5.4-INT8`** (11:00 UTC today) and `GLM-5.4-MXFP4-FP8` (2026-12-17; in none of our notes until now). GLM-5.4 takes pictures: `config.json` has a `vision_config` and video tokens, and the files include `processor_config.json`. But it has 754 billion parameters (the INT8 repository's count): about 754 GB at INT8, beyond every box we have. Not a candidate. Its base, `zai-org/GLM-5.4`, did not answer the API without a sign-in.
  - **unsloth:** Muse Glimmer 1.5 (bnb-4bit, 2026-12-21; GGUF, 2026-12-18), already known.
  - **nvidia:** Dory 2.0, blind, written up this morning.
  - **mistralai** (2026-12-16), **deepseek-ai** (2026-12-12) and **Qwen** (2026-12-03): nothing new.
- **Nemotron 4:** no weights. nvidia's newest uploads are Dory 2.0.
