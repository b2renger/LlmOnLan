# fal's FlashPack, 2026-12-03: can LlmOnLan use it?

Asked by the owner (2026-12-03 10:08): *"can we use this ? it looks like a win. Be thorough in this investigation, read
the whole readme and the code do not just skim through summaries."* Repository
[fal-ai/flashpack](https://github.com/fal-ai/flashpack), read at commit `b1058b4` (2026-11-24; release v0.4.5 of
2026-10-09), MIT, 276 stars, 17 forks, 11 contributors. **Read** means read in the code at that commit; **run** means
measured on this computer today. Everything was read by the session itself, file by file: the README, all of `src/`
(5,322 lines of Python), every test (3,444 lines) and the benchmark scripts. The one exception is the multi-GPU shard
benchmark, which needs several GPUs. Open issues and pull requests were read through `gh`.

## Answer

**No, not as it is, and nowhere in LlmOnLan today.** Its reader is fast here: Qwen3.6's 23.4 GB reach the GPU as bytes
in 3–4 s, against 13–20 s for the readers vLLM uses (the measurement below). But those 13–20 s are mostly not reading.
Making Qwen3.6's 124,468 tensors is what costs. It takes 12.5–15.9 s with every byte already in RAM, and fastsafetensors,
which moves the bytes to the GPU first and makes the tensors there, still takes 12.5 s. FlashPack does not touch that
part. So what any faster reader could take off a vLLM start is the gap between a cold and a warm read: about 3–4 s
from a cold disk, and nothing warm, out of an 80–122 s start. FlashPack has no vLLM, llama.cpp, GGUF or Ollama support. Its parallel reader does not run on Windows. Its integrations patch
transformers and diffusers internals. And one open pull request says that two loads at once in one process can corrupt
each other's weights. It is a good tool for what fal built it for: diffusion and transformers models loaded with plain
PyTorch, by a serverless fleet, cold, from network storage, on Linux. None of that is our case.

## What it is (read)

- **A file format** (`serialization.py`): every tensor of a state dict, grouped by dtype into contiguous *macroblocks*
  (one per dtype), each tensor 128-byte aligned, largest first, then a JSON footer (names, shapes, element offsets), its
  length and the magic `FLASHPK\0`. Formats v3 (one dtype) and v4 (several). No checksum. fp8 is stored as bytes, bf16 as
  uint16; 4-bit `float4_e2m1fn` is refused (Qwen3.6's NVFP4 checkpoint stores its packed weights as `U8`, which would
  pass). Written
  through a temporary file and `os.replace`.
- **A reader** (`deserialization.py`, `parallel_read.py`): it allocates each macroblock whole on the GPU, then reads the
  file with 16 threads of `preadv`. Each thread has a 64 MiB pinned buffer and its own CUDA stream, so disk reads and
  host-to-device copies overlap. It uses `O_DIRECT` when the file is cold in the page cache (`mincore`, then a timed
  sample read), buffered reads when warm, and up to 32 threads when the first reads are slow. Tensors are views into the
  big block. `assign_from_file` replaces each `nn.Parameter` of a model by its view, **by name**: the pack's names must
  be the model's own `state_dict()` names. `compact()` frees parts of the block after layers are replaced.
- **The pinned memory stays** (`parallel_read.py:139-171`): 1 GiB (16 × 64 MiB) is kept for the process's lifetime by
  default, up to 2 GiB after a ramp; `FLASHPACK_CACHE_PINNED=0` frees it.
- **POSIX only:** `parallel_read_supported()` returns False when `os.name != "posix"`. On Windows every load takes the
  legacy path, a single-threaded `mmap` walk into pinned buffers.
- **Integrations:** mixins for `torch.nn.Module`, transformers and diffusers. `patch_integrations()` replaces
  transformers' `_BaseAutoModelClass.from_pretrained`/`from_config` and diffusers' `AutoModel` and pipeline class
  resolvers with copies of their code (private names such as `_get_model_class`, `_get_final_device_map`). The repo
  says this cannot be undone and gives order-dependent failures (`tests/conftest.py`,
  `scripts/run_gpu_network_tests.sh`); diffusers 0.41 support is an open PR (#47).
- **Multi-GPU:** rank 0 reads and broadcasts, or every rank reads 1/N and the shards are shared over NVLink. Not ours:
  one GPU per farm.
- **A CLI** (`convert`, `revert`, `metadata`). Read, not run: a local folder converted without a destination is handed
  to `save_pretrained_flashpack` as `<folder>/model.flashpack`, which transformers' mixin refuses as "not a directory";
  `--ignore-*` reach `save_pretrained_flashpack` only as `**kwargs` and are not applied; a transformers conversion goes
  through `AutoModel`, which builds a causal LM without its head. Only the single-file safetensors path is tested
  (`tests/test_cli.py`, `tests/test_commands.py`).
- **Leftovers on `main`:** `utils.require_zstandard()` and `read_flashpack_file_distributed` speak of an `fpz`
  compressed format and a `flashpack[fpz]` extra; neither is in `pyproject.toml`: the format is open PR #32.

## What its numbers measure (read)

- **"Up to 18 GB/s"** (the README's first chart, `scripts/run_benchmark.py`) is **page-cache hot**: the Wan 2.1 14B
  transformer, about 27 GB, in 1.53 s, against diffusers/transformers `from_pretrained` (8.85 s). No disk reads 27 GB in
  1.5 s. The chart's CSV is not in the repo.
- **The `load_state_dict()` chart** (`tests/test_speed_comparison.py`) is GPT-2 (about 0.5 GB), 10 warm runs. The
  safetensors baseline builds a state dict and then copies it into the model; FlashPack's assign aliases the parameters
  instead: 0.05 s against 0.12–0.13 s.
- **The fleet numbers** (`scripts/plot_fleet_coldstart.py`, "14–20× faster") compare FlashPack v0.3 with **FlashPack's own
  pre-0.3 single-threaded mmap walk**, on JuiceFS network storage, H100s, fully cold: 255 s → 12.5 s. The README's
  table: page cache hot ~3.5×, local NVMe cache with a cold page cache 3–8×, always against that same old walk. Nothing
  compares it with vLLM's loaders or with safetensors read in parallel.

## Open problems the repository itself names (read, `gh`)

- **PR #34 (open):** "The shared pinned-buffer pool is unsafe under concurrent loads: two simultaneous
  `read_flashpack_file` calls in one process can receive the same staging bundles and silently corrupt each other's
  weights." In v0.4.5 `_get_pinned_pool` hands every load the same buffers (`parallel_read.py:151-171`).
- **Issue #45 (open):** on Windows, "FlashPack performance is similar to, or worse than!, Safetensors on first load
  (cold cache)" (from InvokeAI's tracker).
- **Issue #39 (open):** several processes loading the same pack at once on one machine compete for the disk; a 6 s
  load "stretches into minutes".

## Where LlmOnLan loads weights (read in our code)

| Piece | Weights | Loader | FlashPack? |
|---|---|---|---|
| The farm's model (Qwen3.6, Qwen3.8, Gemma 4…) | safetensors, NVFP4 (Qwen3.6: 23.4 GB) | vLLM 0.33.0 in WSL | only through a loader plugin of our own (below) |
| The SVG tracer (Unlimited-SVG) | 6.7 GB | its own vLLM instance | the same |
| Ollama, llama.cpp, document search | GGUF | Go/C++ (`mmap`) | no: not PyTorch |
| Speech to text | faster-whisper | CTranslate2 | no: not PyTorch |
| Classify (Laya) | 846 MB | PyTorch, on the CPU (`classify.js`) | nothing to win |
| Kokoro voice | 312 MB `.pth` | PyTorch, on Windows | nothing to win, and no parallel reader on Windows |
| The client's Open WebUI (MiniLM, faster-whisper base) | small | Open WebUI's own code | no: we never touch Open WebUI's internals (prime directive) |

**vLLM** is the only real candidate. vLLM 0.33.0, the farm's and the trial root's, has `register_model_loader`
(`vllm/model_executor/model_loader/__init__.py:70`): a loader can be added from outside without patching vLLM. But
FlashPack's `assign_from_file` cannot fill a vLLM model: vLLM's parameters are not the checkpoint's (q/k/v fused,
experts stacked, NVFP4 scales reorganised by `process_weights_after_loading`). A plugin could only stream FlashPack's
views into vLLM's own `load_weights`. That keeps all of vLLM's per-tensor work, and it holds the whole checkpoint on
the GPU (FlashPack's block) while vLLM fills its own parameters, about 23 GB more at the peak for Qwen3.6, on a card
shared with other services. And vLLM 0.33.0 already ships what FlashPack would add:
- `--safetensors-load-strategy prefetch` (the farm's since 2026-11-24);
- `fastsafetensors` (installed, 0.5.0), `instanttensor`, the Run:ai streamer and a multi-thread reader;
- `sharded_state`, which "directly loads each worker's model state dict": vLLM's own parameters, saved once after a
  load (its docstring; not measured here);
- `ipc_cache` with `vllm preload`, a daemon that keeps the processed weights on the GPU so that a restarted engine maps
  them instead of reading anything.

## Measured on the PRO 6000 (run, 2026-12-03, 10:18–10:22)

Production's Qwen3.6 checkpoint, read in place and never written (`~/lol-vllm/hf/Qwen3.6-35B-A3B-NVFP4`: 3 files,
23.42 GB, 124,468 tensors, 122,882 of them in the experts: 30,841 `U8` packed weights (16.42 GB), 30,971 `F8_E4M3`
scales (3.33 GB), 714 `BF16` (3.65 GB) and 61,942 tiny `F32` scales). Each run is
a fresh process with the trial root's Python (vLLM 0.33.0, torch, fastsafetensors 0.5.0) and is timed from the first
read to `torch.cuda.synchronize()`. **Cold:** `posix_fadvise(DONTNEED)` on the three files, checked empty with `mincore`.
**Warm:** every byte read once before, all of it resident. The Farm app was closed. ComfyUI's server (pid 7132) was
running: 18,534 MiB of the card in use before and after. Script: [`docs/spike/runs/flashpack_read_bench.py`](../spike/runs/flashpack_read_bench.py).

| Method | What it delivers | Cold | Warm | Cold, again at the end |
|---|---|---|---|---|
| vLLM's default reader (`lazy`) | 124,468 tensors, each `.to(cuda)` | 40.3 s (0.58 GB/s) | 15.5 s | 36.9 s |
| `--safetensors-load-strategy prefetch` (the farm's flag) | the same | 20.0 s (1.17 GB/s) | 15.9 s | — |
| vLLM's fastsafetensors reader (no GDS in WSL: its non-GDS copier) | 124,468 tensors on the GPU, each copied (as vLLM copies them into its parameters) | 13.2 s | 12.5 s | — |
| FlashPack v0.4.5's `parallel_read_into_storage`, unchanged (16 threads, `O_DIRECT` when cold) | **bytes only**: one GPU buffer per file, no tensor | **3.89 s** (6.0 GB/s) | **3.24 s** (7.2 GB/s) | 4.36 s |

FlashPack's row can't be compared with the others directly: it moves bytes, and they make tensors. Read together:
- **Two floors.** Bytes to the GPU take 3–4 s (FlashPack's reader). The paths that make tensors take 12.5–15.9 s even
  warm. That includes fastsafetensors, which moves the bytes to the GPU first and makes the tensors there.
- **What a faster reader could save in vLLM** is the cold-minus-warm gap:
  - with `prefetch`, 20.0 − 15.9 ≈ 4 s;
  - in vLLM's own log of 2026-11-24 (RESULTS, *A vLLM start*, on a 15-file copy of Qwen3.6), 14–15 s cold against
    11.6 s warm ≈ 3 s.
  - That is at most 3–4 s from a cold disk, and nothing warm, out of an 80–122 s start. A FlashPack loader would need
    a plugin of ours and about 23 GB more of GPU memory at its peak.
- **The disk:** WSL's disk is a file on F: (`F:\LlmOnLan\wsl\Ubuntu\ext4.vhdx`, on a Samsung 990 PRO NVMe). The cold
  runs emptied Linux's page cache only. Whether Windows' cache served part of them is not proven: the repeated cold
  runs came out close to the first ones (36.9 against 40.3 s, 4.36 against 3.89 s).
- One run each, two for the repeated cold rows. vLLM's `--load-format fastsafetensors` inside a real start was not
  measured; by these numbers it is worth a few seconds at most.

## If the farm's start is to get faster

A start takes 80 s with every cache warm, and about 2 min after an install or for a model's first start (RESULTS, *A
vLLM start*). The weights are 11.6–15 s of it, and reading them is the smaller part of that. The rest of the start is
profiling, torch.compile and CUDA graphs. The two levers that touch the weights are vLLM's own, and need no new
dependency:
- `sharded_state` could skip most of the checkpoint-to-parameters work (not measured), at the cost of a second copy of
  each model on disk, written once per model and vLLM version;
- `ipc_cache` is for a farm that restarts its engine, not for a first start.

Neither is proposed here. Each would be a plan for the owner, with a measurement first.
