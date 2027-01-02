# Engine × model spike — results (multiuser plan 0.6)

Two boxes, the same harness, the same flags:
- the **RTX PRO 6000** (2026-10-04), the sections from here down to *Not done, and why*;
- a **DGX Spark** (2026-10-05/06), the section [DGX Spark (GB10)](#dgx-spark-gb10) and
  [PRO 6000 vs Spark](#pro-6000-vs-spark) at the end;
- two more models on the RTX PRO 6000 (2026-10-09), with the farm's own launch and a reduced suite:
  [Gemma 4 12B and Qwen3-Omni](#gemma-4-12b-and-qwen3-omni-rtx-pro-6000-2026-10-09);
- Recursive's Flint for coding (2026-10-23), beside the live farm with most of its experts in system RAM, and the IDE's
  coding agent on five tasks against the farm's Qwen3.6: [Flint](#flint-for-coding-rtx-pro-6000-shared-gpu-2026-10-23);
- vLLM 0.33.0 on the RTX PRO 6000 (2026-11-02): the list's five models on it, a same-day A/B against 0.30.0, and Flint on
  vLLM with the whole GPU (HUMAN_TESTS J12–J13 on vLLM):
  [vLLM 0.33.0 and Flint on vLLM](#vllm-0330-and-flint-on-vllm-rtx-pro-6000-2026-11-02);
- three new models, and Qwen3.6 on Open WebUI's traffic shape (2026-11-06):
  [Model trials](#model-trials-rtx-pro-6000-2026-11-06);
- the model a fresh farm serves on Ollama, for GPUs of 24 GB and above (2026-11-10):
  [Ollama's default](#ollamas-default-rtx-pro-6000-2026-11-10);
- the model research for a class, Kolibri-1 and LFM2.5 against Qwen3.6 with a RAG check (2026-11-12/13):
  [New models for a class](#new-models-for-a-class-rtx-pro-6000-2026-11-1213);
- 30 people for the class on the live farm, Qwen3.8 on llama.cpp and on vLLM against Qwen3.6 (2026-11-14):
  [30 people for the class](#30-people-for-the-class-rtx-pro-6000-the-live-farm-2026-11-14);
- Qwen3.8 and Qwen3.6 drafting ahead with their MTP layer, and HyperQwen (2026-11-18/19):
  [Qwen3.8 drafting ahead](#qwen38-drafting-ahead-rtx-pro-6000-2026-11-18);
- a real 16 GB card, the owner's RTX 4080 SUPER on Strata (2027-01-01): [A real 16 GB card](#a-real-16-gb-card-the-owners-rtx-4080-super-farm-0074-strata-2027-01-01-1939-1947-by-day);
- Strata's three models on a small card's size, and room left for other programs (2027-01-02):
  [Strata 0.2.49](#strata-0249-its-three-models-and-room-left-for-other-programs-rtx-pro-6000-held-to-a-small-cards-size-the-farm-closed-2027-01-01-2331-to-2027-01-02-0230-by-night);
- small models beside the big one, on three narrow jobs (2026-12-29): [Helper models](#helper-models-2026-12-29);
- a school's documents in French, whole and searched, on 40 questions (2027-01-01): [the bench of documents](#a-schools-documents-in-french-2027-01-01-1746-to-1938);
- the slowness with ten and twenty, Qwen3.6 through windowless clients (2026-11-19):
  [The slowness with ten and twenty](#the-slowness-with-ten-and-twenty-rtx-pro-6000-2026-11-19).

**Box:** `AN-A6000PRO`: one NVIDIA RTX PRO 6000 Blackwell Workstation Edition, 96 GB (97,887 MiB), sm_120,
~1.8 TB/s, driver 596.36 (CUDA 13.2), Windows 11 + WSL2 Ubuntu 26.04 (16 vCPU and 94 GB RAM given to WSL).
**Date:** 2026-10-04. **The GPU was exclusive** (ComfyUI and the live farm were stopped), so these are ceiling
numbers. The Windows desktop holds 1.7 GB of VRAM at idle, and every VRAM figure below includes it.

**Engines:**
- **vLLM 0.30.0** (torch 2.13.0+cu132, CUDA 13.2, FlashInfer 0.6.18.post1, Python 3.12.13) in its own venv in WSL2.
- **llama.cpp b10670** (`llama-b10670-bin-win-cuda-13.3-x64`, the Farm app's own build), native Windows.

**Models:**
- **Qwen3.6-35B-A3B**: hybrid GatedDeltaNet MoE.
- **Nemotron 3.5 Lightning 30B-A3B**: Mamba-2 + MoE, with 6 attention layers out of 52.
- **Qwen3.8-27B**: dense, with hybrid attention.

vLLM ran NVIDIA's NVFP4 checkpoints. llama.cpp ran the Q4_K_M GGUFs already in Ollama. There was no Qwen3.6 GGUF
on the box, so that cell is empty.

Harness, profiles and rules: [README.md](README.md). Raw JSON (every request's timings): `results/`. Server
logs: `results/logs/`. Tables of every level: `python spike_bench.py summarize results/*.json`.

## How to read "people"

A level **passes** when all three hold: no errors, **TTFT p95 < 5 s**, and **per-user decode p10 ≥ 15 tok/s**
(90 % of requests stream at 15 tok/s or more). "People" is the largest passing concurrency. It is given two ways,
as `every turn / steady`:

- **every turn** counts all requests, including each user's first. Every user starts within 3 s of the others: a
  room pressing Enter together, or the first question after everyone loaded a long document.
- **steady** counts later turns only, once users are out of step (normal office use).

**Profiles:**

| Profile | Prompt | Output |
|---|---|---|
| **chat** | one 4k-token message | 512 tokens |
| **agent** | the coding agent's tool step: an 8k shared prefix with 9 tool schemas + 2k unique, `tools` on | 1024 tokens |
| **at 32k / 64k / 128k** | the `followup` profile: each person's own ~30k / ~62k / ~120k-token conversation is already in the KV pool, and they ask a new question. This is what each turn costs someone deep into a long chat. | 256 tokens |
| **cold** | a brand-new, unique prompt of that size (worst case: pasting a whole document) | 256 tokens |

Output lengths are fixed (`ignore_eos`). So thinking on or off changes *how many* tokens a reply needs, not the
per-token speed. The quality column shows that token bill.

**KV capacity** = the engine's KV pool ÷ the context per person. For vLLM this is its own start-up figure. For
llama.cpp it is the pool ÷ context, capped by `--parallel`.

> **Correction (2026-10-06, `ESTIMATES_2026-10-05.md` § Method):** for the hybrid models, the vLLM figures in the
> "People by KV capacity" columns overstate capacity, on both boxes.
> - **The cause:** they are the pool's tokens ÷ the window. vLLM 0.30 also charges every request its recurrent
>   state in pages: 6 blocks (128.8 MB) per person for Qwen3.6 and 8 (102.6 MB) for Nemotron, rounded up to whole
>   2,096- or 4,176-token blocks.
> - **The real capacity at the 58 GiB pool:**
>   - Qwen3.6: **132 / 76 / 42** people at 32k / 64k / 128k, not 168 / 84 / 42.
>   - Nemotron: **303 / 202 / 121**, not 485 / 243 / 121.
>   - Qwen3.8 holds **46.6** conversations of 30k. That is exactly why it collapsed at 48 users (footnote ³): 48 ×
>     26 = 1,248 blocks is more than its 1,212. It is not an early collapse.
> - **What doesn't change:** the measured "people" columns, and the conclusion that throughput, not KV, binds
>   first on the 96 GB card and on the Spark.

## Headline table (RTX PRO 6000, GPU exclusive)

People are given as `every turn / steady`. **≥ N** means N was the highest level tested and it passed.

| Engine · model (weights) | Context per person | **People at this context** | People by KV capacity | 4k chat message | Agent step | Cold prompt of this size | Quality gate: thinking on / off (tokens used) | VRAM used |
|---|---|---|---|---|---|---|---|---|
| **vLLM · Qwen3.6-35B-A3B** (NVFP4, experts W4A16 via Marlin) | 32k | **96 / 128** | 168 | 64 / 160 | 64 / ≥ 192 | 4 | **27/28 (77k) / 28/28 (12k)** | 85.0–87.0 GB |
| | 64k | **48 / 64** | 84 | | | 2 | | |
| | 128k | **32 / 40** ¹ | 42 | | | 0 (8.0 s alone) | | |
| **vLLM · Nemotron 3.5 Lightning** (NVFP4, experts W4A16 via Marlin) | 32k | **160 / ≥ 192** | 485 | 64 / ≥ 192 | 96 / ≥ 192 | 4 / 16 | 25/28 (68k) / 26/28 (7k) | 86.3–87.2 GB |
| | 64k | **16 / 64** ² | 243 | | | 2 / 4 | | |
| | 128k | **24 / 48** | 121 | | | 0 (5.7 s alone) | | |
| **vLLM · Qwen3.8-27B** (NVFP4 W4A4 dense, native FP4 GEMM) | 32k | **16 / 32** ¹ ³ | 54 | 16 / 32 | 32 / 96 | 2 / 4 | 26/28 (55k) / **28/28 (11k)** | 85.2–88.8 GB |
| | 64k | **≥ 24 / ≥ 24** | 27 | | | 0 (8.1 s alone) | | |
| | 128k | **≥ 12 / ≥ 12** | 13 | | | 0 (20.9 s alone) | | |
| **llama.cpp · Nemotron 3.5 Lightning** (Q4_K_M), `--parallel 16`, 2M-token unified pool | 32k | **4 / 8** | 16 (slots) | 8 / 16 | 4 / 16 | 1 | 26/28 (65k) | 36.7 GB |
| | 128k | **0 / ≥ 4** ⁴ | 16 (slots) | | | — | | |
| **llama.cpp · Qwen3.8-27B** (Q4_K_M), `--parallel 8` / `16` | 32k | ≤ 1 ⁵ | 8 / 16 (slots) | 1 | 1 | 0 | 26/28 (48k) | 28.6 / 39.8 GB |
| | 64k / 128k | ≤ 1 | 8 / 4 (pool 524k) | | | — | | |

¹ Measured with the `--append` follow-up (each turn re-sends the history and adds one exchange, as Open WebUI does).
With the question *replaced* instead of appended, these two cases miss vLLM's hybrid prefix cache on the first
follow-up (see *What broke*).
² At 64k with 32 users, the first turn after the documents loaded has a TTFT p95 of 5.15 s, just over the line.
Every later turn passes up to 64.
³ Qwen3.8 at 32k collapses at 48 users: the KV pool peaks at 92 % and cached conversations get evicted. It is
KV-bound well before the 54 the start-up log promises.
⁴ llama.cpp at 128k: the first follow-up after the document loads re-prefills the whole context, even with the
history appended (12.4 s at 2 users). Later turns hit (0.4 s at 4 users). Its pool covers 16 slots × 128k.
⁵ Qwen3.8 on llama.cpp passes only alone. Its aggregate tops out at ~175–196 tok/s, and a 32k cold prefill takes
10.6 s.

**Server commands** for each row are under *Exact install and launch commands that worked*. Every vLLM row ran
with `--kv-cache-memory-bytes 62277025792` (58 GiB), which left 9.1–12.9 GB of the card free.

## Findings

1. **Best config for "max people × quality × context": vLLM + Qwen3.6-35B-A3B NVFP4.** On one PRO 6000 it serves
   **96–128 people at 32k, 48–64 at 64k and 32–40 at 128k** each, with the best quality score (27/28 thinking on,
   28/28 thinking off). It also has vision, which Nemotron lacks.
2. **Nemotron 3.5 Lightning carries the most people:** 160–192 at 32k and 24–48 at 128k, with a 15.9M-token KV
   pool (3× Qwen3.6's). It decodes at 240 tok/s for one person and reaches 4,959 tok/s aggregate (agent, 192
   users). It scored slightly lower: 25/28 thinking on, where three coding answers ran out of thinking budget, and
   26/28 thinking off. The vendor's coding scores agree (§9: SWE-V 52.8 against Qwen3.6's 73.4). That makes it the
   model for the Computer and for high head counts, not the coding default.
3. **The dense Qwen3.8-27B serves 4–6× fewer people than the 3B-active MoEs at 32k (16–32), and 2–3× fewer at
   64k (24) and 128k (12).** Its causes are 62 tok/s single-stream, 9.8k tok/s prefill, and a 1.77M-token pool.
   The measured KV cost per token, from vLLM's pool ÷ tokens: Qwen3.8 ~35 KB, Qwen3.6 ~11 KB, Nemotron ~3.9 KB
   (fp8, hybrid state included). Its quality is not better on this gate: 26/28 thinking on, 28/28 thinking off.
4. **vLLM vs llama.cpp (same model, Nemotron): 160 vs 4 people at 32k on every turn, 192 vs 8 in steady use: 24–40×.** The cause is not
   single-stream speed: llama.cpp decodes slightly faster alone (283–318 vs 240 tok/s, and 67–73 vs 62 for
   Qwen3.8). The gap comes from three places:
   - **Aggregate throughput:** llama.cpp flattens at ~600 tok/s, while vLLM reaches ~5,000.
   - **Prefill:** vLLM's is 3× faster (30k vs 9.6k tok/s at 32k).
   - **Admission:** llama.cpp admits only `--parallel` users and queues the rest.

   For Qwen3.8 the gap is **1 vs 16–32 people**. The farm's current engine and model (llama.cpp, a Qwen3.8 GGUF)
   are the worst cell in the matrix.
5. **The KV pool is not the binding limit on the MoE hybrids. Throughput and TTFT bind first.** Qwen3.6 holds 42
   people at 128k by capacity and passes 32–40. Nemotron holds 121 and passes 24–48. The dense Qwen3.8 is the
   exception: KV binds it (finding 3, footnote ³).
6. **Turning thinking off is the cheapest lever, and it cost no quality here.** All three models scored as well
   or better with `enable_thinking: false`, using **5–9× fewer tokens** (Qwen3.6: 77k → 12k; Qwen3.8: 55k → 11k;
   Nemotron: 68k → 7k). With thinking on, the misses were runaway reasoning hitting the 16k cap, not wrong
   answers. Caveat: this is a 28-item smoke gate, not a benchmark.
7. **What a "person" costs depends on how people arrive, more than on context.**
   - **When everyone presses Enter within 3 s**, the TTFT tail binds: 64 people for a 4k chat on any of the MoEs.
   - **In steady use**, the same box holds 160–192 people. For example, Nemotron chat at 192 users: TTFT p95
     0.84 s, decode p10 15.8 tok/s.
   - The gap between those two numbers (64 vs 160–192) is what admission control could recover: a fair queue
     that spreads the first prefills (plan §1.2). Not measured.
8. **Cold long prompts are the real limiter.** A unique 128k prompt takes 5.7–8.0 s (MoEs) or 20.9 s (Qwen3.8) for
   *one* person, so a 128k document never meets TTFT < 5 s cold. Concurrent cold 32k prompts arriving together
   pass only up to ~4 people (16 for Nemotron once out of step). Long contexts are affordable only when they are built up turn by turn on a warm prefix cache.
9. **NVFP4 on sm_120:**
   - **Native FP4 GEMM works** (Qwen3.8's dense linears ran on `FlashInferCutlassNvFp4LinearKernel`).
   - **Both MoE checkpoints are W4A16 for their experts** (`hf_quant_config.json`: `"quant_algo": "W4A16_NVFP4"` on
     161 groups for Qwen3.6). vLLM therefore runs their experts through **Marlin** (weight-only FP4,
     dequantised).
   - Forcing a native FP4 MoE backend fails by design: *"NvFp4 MoE backend 'FLASHINFER_CUTLASS' does not support
     the deployment configuration since kernel does not support quantization scheme
     QuantKey(u8,scale(f8e4m3fn,static,GroupShape(row=1, col=16)),scale2(f32,static,per_tensor),symmetric)xNone"*
     (`xNone` means no activation quantization).
   - vLLM's warning "Your GPU does not have native support for FP4 computation" is misleading here: the cause is
     the checkpoint, not the card. The Spark will take the same Marlin path (NVIDIA's own Spark recipes say
     `--moe-backend marlin`).
10. **Hybrid prefix caching in vLLM 0.30 (`--mamba-cache-mode align`) only reuses a context that the next request
    extends.** That is the normal chat case, and with it every model hit the cache on the first follow-up. If a
    request *rewrites* the end of the previous prompt (regenerate, edit-and-resend), a GatedDeltaNet hybrid
    (Qwen3.6, Qwen3.8) re-prefills the whole context once, depending on where the last block boundary falls.
    Nemotron's 4,176-token blocks made that rare. `--mamba-cache-mode all` is refused for these models ("falling
    back to 'align' mode"). For the farm, this means an OWUI regenerate on a 128k Qwen chat costs a full 8–20 s
    prefill.
11. **The purchase case for tomorrow's Spark run:** compare people at 32k/128k from the same harness. A PRO 6000
    with vLLM serves **96–128 (Qwen3.6) or 160–192 (Nemotron) people at 32k**. The Spark has ~15 % of the PRO
    6000's memory bandwidth (273 vs ~1,800 GB/s) and ~1.3× its memory. If its people-per-box land near that
    bandwidth ratio, one PRO 6000-class card does the work of ~6 Sparks for these models, and the decision becomes
    price per seat. The Spark's extra memory only helps where KV binds (dense models, 128k). This is an
    expectation; the Spark run decides. **Measured (see [PRO 6000 vs Spark](#pro-6000-vs-spark)): the gap
    is wider than bandwidth alone predicted. One PRO 6000 serves 6–16× more people than one Spark.**
12. **vLLM in WSL2 worked for the whole spike**, with three workarounds: Unix-socket serving, the FlashInfer
    toolchain pins, and the stdin-EOF watchdog (*What broke*). Its overhead against native Linux on this card was
    not measured. The native-Linux Spark should need only the toolchain pins.

## Detail per configuration

### vLLM · Qwen3.6-35B-A3B NVFP4

The server picked the **MARLIN** NVFP4 MoE backend, FlashInfer FP8 linears, FlashInfer attention (`xqa` decode),
a 2,096-token attention block (padded to the mamba page size), `max_num_batched_tokens` 8192, and no speculative
decoding. Weights 20.4 GiB. KV pool **5,510,722 tokens** (58 GiB, fp8), which is **42.0×** at 128k.

| Profile | c=1 | c=8 | c=16 | c=32 | c=64 | c=96 | c=128 | c=160 | c=192 |
|---|---|---|---|---|---|---|---|---|---|
| chat, decode p10 (tok/s) | 193 | 110 | 58 | 50 | 34 | 24 | 19 | 15.9 | 13.7 |
| chat, TTFT p95 every turn / steady (s) | 0.14 | 0.25 | 3.1 | 1.8 | 2.7 / 0.40 | 5.6 / 0.50 | 8.2 / 0.56 | 11.2 / 0.79 | 14.3 / 0.83 |
| agent, decode p10 | 192 | 115 | 85 | 59 | 36 | 26 | 22 | 18 | 15.2 |
| agent, TTFT p95 every turn / steady | 0.15 | 0.27 | 0.38 | 1.3 | 4.0 / 0.49 | 7.6 / 0.56 | 10.7 / 0.51 | 14.2 / 0.62 | 17.8 / 0.70 |
| aggregate tok/s (agent) | 190 | 941 | 1,445 | 2,050 | 2,642 | 2,852 | 3,206 | 3,341 | 3,431 |

Chat with thinking off and natural lengths passes up to the 64 tested. Cold prefill: 32k in 1.13 s (28k tok/s),
64k in 3.0 s, 128k in 8.0 s. Follow-ups:

| Context | Users | TTFT p95, first follow-up (s) | TTFT p95, later follow-ups (s) | Decode p10 later (tok/s) |
|---|---|---|---|---|
| 32k | 96 | 3.3 | 0.41 | 19 |
| 32k | 128 | 4.3 | 0.45 | 15.4 |
| 64k | 48 | 4.3 | 0.65 | 21 |
| 64k | 64 | 5.8 | 0.69 | 16.4 |
| 128k (append) | 32 | 4.9 | 1.1 | 19 |
| 128k (append) | 40 | 6.5 | 0.80 | 15.7 |

### vLLM · Nemotron 3.5 Lightning NVFP4

The server picked **MARLIN** MoE, the FlashInfer mamba SSU backend, FlashInfer attention, and a 4,176-token block.
The checkpoint ships calibrated FP8 KV scales; vLLM warns that it falls back to `q_scale = 1.0`. Weights 17.8 GiB.
KV pool **15,905,587 tokens** (58 GiB), which is **121×** at 128k.

| Profile | c=1 | c=8 | c=16 | c=32 | c=64 | c=96 | c=128 | c=160 | c=192 |
|---|---|---|---|---|---|---|---|---|---|
| chat, decode p10 | 243 | 121 | 85 | 53 | 31 / 37 | 22 / 27 | 19 / 22 | 15.8 / 18 | 13.7 / 15.8 |
| chat, TTFT p95 every turn / steady | 0.12 | 0.20 | 0.24 | 1.1 / 0.26 | 3.6 / 0.53 | 7.8 / 0.53 | 10.2 / 0.50 | 13.6 / 0.68 | 17.0 / 0.84 |
| agent, decode p10 | 242 | 132 | 95 | 68 | 46 | 35 | 30 | 26 | 23 |
| agent, TTFT p95 every turn / steady | 0.09 | 0.14 | 0.15 | 0.27 | 1.3 / 0.29 | 3.3 / 0.30 | 5.0 / 0.29 | 7.1 / 0.38 | 9.1 / 0.45 |
| aggregate tok/s (agent) | 240 | 1,082 | 1,563 | 2,289 | 3,257 | 3,774 | 4,300 | 4,681 | 4,959 |

Follow-ups at 32k pass on every turn up to 160 users (first turn 4.6 s, later 0.64 s, decode p10 18–20). At 192
users the later turns pass (0.56 s, p10 17.6). At 128k, 24 pass on every turn; 48 pass on later turns (1.9 s,
p10 18.7). Cold prefill: 32k in 1.07 s (30k tok/s), 128k in 5.7 s.

### vLLM · Qwen3.8-27B NVFP4

The server picked **FlashInferCutlassNvFp4LinearKernel** (native FP4) for the NVFP4 linears, FlashInfer FP8
linears, FlashInfer attention, and a 1,568-token block. The FP8 KV is uncalibrated (`kv_cache_quant_algo: null`).
Weights 19.9 GiB. KV pool **1,765,102 tokens** (58 GiB), which is **13.5×** at 128k.

| Profile | c=1 | c=8 | c=16 | c=32 | c=48 | c=64 | c=96 | c=128 |
|---|---|---|---|---|---|---|---|---|
| chat, decode p10 | 64 | 46 | 34 | 22 / 25 | | 13 / 14.98 | 8.7 | 7.1 |
| chat, TTFT p95 every turn / steady | 0.33 | 0.82 | 2.5 / 0.65 | 7.5 / 0.98 | | 15.8 / 1.4 | 26.8 / 1.3 | 34.9 / 1.8 |
| agent, decode p10 | 63 | 51 | 43 | 31 | 22 / 24 | 19 / 21 | 13.6 / 15.2 | 11.2 |
| agent, TTFT p95 every turn / steady | 0.26 | 0.58 | 1.5 | 4.8 / 0.53 | 8.7 / 0.79 | 10.8 / 0.79 | 18.1 / 0.96 | 24.4 / 1.1 |

Follow-ups: 32k (append) passes at 16 users on every turn and at 32 on later turns; it collapses at 48 (KV 92 %).
64k passes at 24 users on every turn (TTFT p95 3.8 s, p10 15.5). 128k passes at 12 (2.8 s, p10 17.2). Cold
prefill: 32k in 3.25 s (9.8k tok/s), 64k in 8.1 s, 128k in 20.9 s.

### llama.cpp b10670 (the farm's argv: `-fa 1`, q8_0 KV, `--kv-unified`, `--cache-reuse 256`, `--jinja`)

| Model, slots, pool | Weights + KV (VRAM) | Single-stream decode | Cold 32k TTFT | Aggregate peak | Chat people | Agent people |
|---|---|---|---|---|---|---|
| Nemotron Q4_K_M, p8, 1M | 31.0 GB | 283–318 tok/s | 3.3 s | ~590 tok/s | 8 | 4 |
| Nemotron Q4_K_M, p16, 2M (each slot capped at the model's native 1M) | 36.7 GB | 304–318 tok/s | 3.4 s | ~600 tok/s | 8 / 16 | 4 / 16 |
| Qwen3.8 Q4_K_M (no mmproj), p8, 262k | 28.6 GB | 67–74 tok/s | 10.6 s | ~180 tok/s | 1 (4 with thinking off) | 1 |
| Qwen3.8 Q4_K_M, p16, 524k (each slot capped at 262k) | 39.8 GB | 72–74 tok/s | — | ~196 tok/s | 1 | 1 |

Follow-ups (Nemotron, `--append`, 16 slots):
- **32k:** 4 people pass on every turn; the first follow-up re-prefills (TTFT 3.8 s). 8 pass on later turns
  (0.34 s, decode p10 53 tok/s). 16 fail (decode p10 12).
- **128k:** the first follow-up after loading re-prefills the whole context (12.4 s at 2 users, 26.3 s at 4).
  Later turns hit the slot cache (0.3–0.5 s, decode p10 66–107).

Each extra request beyond `--parallel` waits for a free slot. For Nemotron at 24 and 32 users the steady TTFT is
10–21 s, so llama.cpp's people number equals its slot count at best.
- **Qwen3.8:** llama-server disables `--cache-reuse` ("cache_reuse is not supported by this context").
- **Nemotron:** cache reuse stays on.
- **Cold prompts:** concurrent 32k cold prompts collapse decode for everyone: 1.6–6 tok/s at 8–16 users, because
  prefill and decode share the batch.

## What broke, and the workaround

1. **FlashInfer JIT on sm_120 (vLLM 0.30.0 installs FlashInfer without prebuilt sm_120 kernels).** The first
   request on the FP8 linears and the attention prefill compiles ~30 kernels. Four failures appeared in a row:
   1. `FileNotFoundError: 'ninja'`: the venv was not on PATH.
   2. `CUDA compiler and CUDA toolkit headers are incompatible`: pip resolved `nvidia-cuda-nvcc` 13.4.92 next to
      the 13.2 runtime headers.
   3. `ptxas fatal: Unsupported .version 9.4; current version is '9.2'`: `cicc` comes from `nvidia-nvvm` 13.4.
   4. `ld: cannot find -lcudart / -lcuda / -lcublas / -lcublasLt`: the pip toolkit ships only versioned `.so.13`
      files.

   **Fix:** pin `nvidia-cuda-nvcc`, `nvidia-cuda-crt` and `nvidia-nvvm` to the runtime's minor version
   (`install_vllm.sh`). Put the venv's `bin` and the pip CUDA's `bin` on PATH, set `CUDA_HOME`, and point
   `FLASHINFER_EXTRA_LDFLAGS` at a directory of unversioned symlinks (`serve_vllm.sh`). The first start then takes
   ~3 min; later starts take 1.5–2.5 min (torch.compile and FlashInfer caches).
2. **vLLM's TCP listener was unreachable under WSL2 mirrored networking.** It was in LISTEN on 127.0.0.1:8100
   (and 8101), but SYNs timed out from WSL and from Windows. Plain Python listeners on the same ports worked, even
   while vLLM ran. Not root-caused. **Fix:** `vllm serve --uds ~/lol-spike/run/vllm.sock` and the harness's
   `SPIKE_UDS`. A stale socket file then blocked the next start (`EADDRINUSE`), so `serve_vllm.sh` deletes it
   first.
3. **llama-server and HTTP keep-alive:** 1–4 requests per level failed with `ServerDisconnectedError` when aiohttp
   reused a connection that llama-server had closed. **Fix:** one connection per request. Those runs are in
   `results/superseded/`.
4. **Hybrid prefix cache, `align` mode:** see finding 10. `--mamba-cache-mode all` is not supported for GatedDeltaNet
   models in vLLM 0.30. **Fix:** in the harness, `followup --append` (the realistic chat). For the farm, regenerate
   and edit on long Qwen chats pay a full prefill once.
5. **No native FP4 MoE:** finding 9. Marlin is the only path for these checkpoints. `--moe-backend
   flashinfer_cutlass` refuses to start.
6. **The first measured level after a fresh vLLM start** paid one-off autotune costs (chat c=64 TTFT p95 9.8 s,
   against 2.7 s warm). **Fix:** the harness sends a 32-request warm-up burst before every sweep. At first that
   burst reused the profile's own prompts, which meant 32 × 120k tokens before the 128k follow-ups. That cost a few
   minutes on vLLM, without affecting the measured levels, and 15+ min on llama.cpp, whose run was killed, its
   server restarted, and the run repeated. The burst now uses short prompts.
7. **Box plumbing:**
   - `wsl.exe -- bash -lc '...'` expands `$VAR` and splits on `|` before bash sees them, so the spike drives WSL
     with script files.
   - The PowerShell tool's background tasks are killed after their timeout, and that took a running `uv pip
     install` with them. It was rerun.
   - The Hugging Face downloads ran at ~10–16 MB/s, and xet buffers chunks in memory: a "stalled" `.incomplete`
     file was still downloading. I killed one download needlessly.
   - Downloads: 23.5 GB in 2,105 s, 21.6 GB in 1,899 s, 22.0 GB in 1,959 s.

## Exact install and launch commands that worked

```bash
# WSL2 Ubuntu (x86_64). On the Spark the same, native.
bash docs/spike/install_vllm.sh 0.30.0    # uv venv (Python 3.12) + vllm==0.30.0 --torch-backend=auto (torch 2.13.0+cu132)
                                          # + aiohttp, huggingface_hub + nvcc/crt/nvvm pinned to the CUDA runtime minor
bash docs/spike/download.sh               # nvidia/Qwen3.6-35B-A3B-NVFP4, nvidia/NVIDIA-Nemotron-3.5-Lightning-30B-A3B-NVFP4,
                                          # nvidia/Qwen3.8-27B-NVFP4 -> ~/lol-spike/hf/<name>
```

vLLM: each server through `serve_vllm.sh` (watchdog, PATH/CUDA_HOME/link shim, `HF_HUB_OFFLINE=1`). From Git Bash
on Windows:

```bash
( while :; do sleep 5; echo || exit; done ) | MSYS_NO_PATHCONV=1 wsl.exe -d Ubuntu -- bash /mnt/c/.../docs/spike/serve_vllm.sh <run> <model dir> <args>
```

Common args for every model:

```
--uds ~/lol-spike/run/vllm.sock          # on a native Linux box: --host 127.0.0.1 --port 8100
--max-model-len 131072 --max-num-seqs 192 --kv-cache-memory-bytes 62277025792
--enable-prefix-caching --mamba-cache-mode align --enable-auto-tool-choice
```

Per model:

```
Qwen3.6-35B-A3B-NVFP4:  --served-model-name qwen3.6-35b-a3b-nvfp4 --kv-cache-dtype fp8 \
                        --reasoning-parser qwen3 --tool-call-parser qwen3_xml
Nemotron-3.5-Lightning: --served-model-name nemotron-3.5-lightning-30b-a3b-nvfp4 --kv-cache-dtype fp8 \
                        --mamba-backend flashinfer --reasoning-parser nemotron_v3 --tool-call-parser qwen3_coder
Qwen3.8-27B-NVFP4:      --served-model-name qwen3.8-27b-nvfp4 --kv-cache-dtype fp8_e4m3 \
                        --reasoning-parser qwen3 --tool-call-parser qwen3_coder
```

The first Qwen3.6 suite ran with `--max-num-seqs 64`. Its levels ≤ 64 match the 192 server's within noise.

Stop: `bash docs/spike/stop_vllm.sh`, then check `nvidia-smi` (≈ 1.7 GB) and that
`pgrep -af "vllm serve|EngineCore"` is empty.

llama.cpp (Windows): `powershell -File docs/spike/serve_llamacpp.ps1 -Model <gguf> -Parallel 16 -Ctx 2097152
-KvType q8_0 -Log <log>` starts this:

```
llama-server.exe --model <gguf> --alias <name> --host 127.0.0.1 --port 8190 --ctx-size <N> --n-gpu-layers 999
  --parallel <8|16> --jinja --no-webui --metrics -fa 1 --cache-type-k q8_0 --cache-type-v q8_0
  --cache-reuse 256 --cache-ram 24576 --kv-unified --slot-prompt-similarity 0.4
```

The binary is the Farm app's own, read in place:
`%APPDATA%\LlmOnLan Farm\farm\.llamacpp\bin\llama-server.exe` (`.installed-build` = b10670).

The suites: `runs/vllm_suite.sh` (quality, chat, agent, cold 32k/64k/128k, chat thinking-off, quality
thinking-off), `runs/vllm_extend.sh` (64–192 users, follow-ups), `runs/followup_levels.sh` (extra follow-up
levels, `--append`), `runs/llamacpp_suite.sh`, and `runs/round_stats.py` (per-turn follow-up statistics).

**x86 / Windows-specific, not needed on the Spark:** `wsl.exe` and the stdin pipe, `MSYS_NO_PATHCONV=1`, `--uds`
(TCP should work natively), the Windows llama-server build, and Git Bash/PowerShell quoting. **Needed on the Spark
too:** the nvcc/crt/nvvm pins and the link shim, if FlashInfer JIT-compiles for sm_121.

## Not done, and why

- **Qwen3.6 on llama.cpp:** no Qwen3.6 GGUF was on the box, and the download budget went to the three NVFP4
  checkpoints.
- **Ollama as a reference:** the shared daemon must not load models (box rule).
- **The co-tenant case** (ComfyUI's ~45 GB resident, plan 0.6): not measured. These are ceiling numbers with an
  exclusive GPU. With a 50 GB budget, the KV pool would shrink from 58 GiB to ~20 GiB: Qwen3.6 ~1.9M tokens
  (14 people at 128k), Nemotron ~5.5M (42 at 128k). Throughput would be unchanged until KV binds. That is an
  estimate, not a measurement.
- **Speculative decoding** (MTP for Qwen3.6, DSpark for Nemotron): not tested. It helps single-stream speed, and
  the plan's research says acceptance falls at 10–16 users.
- **Quality gate (a), the coding agent's ~10 IDE tasks over dsh:** not run. Only the 28-item smoke set (b) was
  run. Its tool round-trips show every engine/parser pair returns well-formed OpenAI `tool_calls` (11/11 on all
  configs, except one empty final answer on Qwen3.6 with thinking on).
- **Per-OWUI-message generation count, the seat gate, distinct source addresses:** engine-only spike; this is
  plan 0.5's bench.
- **Qwen3.8's llama.cpp follow-up runs, and llama.cpp quality with thinking off:** skipped. Qwen3.8 on llama.cpp
  passes only alone: at 4 users the TTFT p95 is 5.05 s, and its aggregate tops out at ~190 tok/s.
- **The `followup` profile at 64k with `--append` for Nemotron and Qwen3.6:** not rerun. Their replace-mode runs
  hit the cache at the ideal rate (0.65 of 0.667), so append would not change them.

---

# DGX Spark (GB10)

**Box:** `spark-59f9`, an NVIDIA DGX Spark (Founders Edition): GB10, sm_121, 128 GB unified LPDDR5x (121 GiB
visible), ~273 GB/s, 20 Grace cores. DGX OS 7.5.0, kernel 6.17.0-1032-nvidia, driver 580.173.02 (CUDA 13.0). Native
Linux, no WSL. **Dates:** 2026-10-05 13:51 to 2026-10-06 11:37.

**The engine had the GPU to itself.**
- **Paused for the run:** OpenClaw's gateway, Agent Studio and their timers.
- **Ollama:** the daemon stayed up, idle with no model loaded.
- **Still resident (~2.7 GB):** the Farm app's stt/classify sidecars.

**Engines:**
- **vLLM 0.30.0** (torch 2.13.0+cu132, CUDA 13.2, FlashInfer 0.6.18.post1, Python 3.12.13): the same versions as the
  PRO 6000, from the same `install_vllm.sh`.
- **llama.cpp b10670**, `llama-b10670-bin-linux-cuda-arm64`: the Farm app's own build, read in place.

**Same models, flags and suites as the PRO 6000**, including the KV pool: `--kv-cache-memory-bytes 62277025792`
(58 GiB). Every "people by KV capacity" figure therefore matches the PRO 6000's. See *What differed* for why the
Spark's extra memory was not used.

Raw JSON: `results/spark-*.json`. KV figures: `results/spark-*__kv.json`. Temperature, clock, power and memory every
10 s: `results/logs/spark_guard_thermal_memory.csv`. Driver: `runs/spark_matrix.sh`.

## Headline table (DGX Spark)

People are `every turn / steady`, with the same pass rule: TTFT p95 < 5 s and decode p10 ≥ 15 tok/s.

| Engine · model (weights) | Context per person | **People at this context** | People by KV capacity | 4k chat message | Agent step | Cold prompt of this size | Quality gate: thinking on / off (tokens used) | Memory used (unified) |
|---|---|---|---|---|---|---|---|---|
| **vLLM · Qwen3.6-35B-A3B** (NVFP4, experts W4A16 via Marlin) | 32k | **8 / 8** | 168 | 8 / 16 | 8 / 16 | 0 (6.1 s alone) | **27/28 (89k) / 26/28 (12k)** | ~90–96 GB |
| | 64k | **8 / 8** | 84 | | | 0 (15.2 s alone) | | |
| | 128k | **4 / 4** ¹ | 42 | | | 0 (38.7 s alone) | | |
| **vLLM · Nemotron 3.5 Lightning** (NVFP4, experts W4A16 via Marlin) | 32k | **16 / 16** | 485 | 8 / 16 | 16 / 16 | 0 (5.7 s alone) | 26/28 (61k) / **27/28 (7k)** | ~85–95 GB |
| | 64k | **< 8** ² | 243 | | | 0 (13.0 s alone) | | |
| | 128k | **4 / 4** | 121 | | | 0 (29.8 s alone) | | |
| **vLLM · Qwen3.8-27B** (NVFP4 W4A4 dense, native FP4 GEMM) | 32k / 64k / 128k | **0** ³ | 54 / 27 / 13 | 0 | 0 | 0 (14.7 / 36.7 / 93.2 s alone) | 26/28 (24k) / **28/28 (11k)** | ~90–108 GB |
| **llama.cpp · Nemotron 3.5 Lightning** (Q4_K_M), `--parallel 16`, 2M-token pool | 32k | **2 / 2** ¹ | 16 (slots) | 1 / 4 | 1 / 4 | 0 (15.4 s alone) | 26/28 (62k) | ~48 GB |
| | 128k | **1 / 1** ¹ | 16 (slots) | | | — | | |
| **llama.cpp · Qwen3.8-27B** (Q4_K_M), `--parallel 8` / `16` | 32k | **0** ³ | 8 / 16 (slots) | 0 | 0 | 0 (47.0 s alone) | 25/28 (18k) | ~40–52 GB |

¹ The `--append` follow-up, where each turn re-sends the history plus one exchange.
- As on the PRO 6000, a *replaced* question misses Qwen3.6's hybrid prefix cache at 128k: 105 s at 4 users.
- Qwen3.6 at 128k collapses at 40 users (TTFT p95 227 s), near the pool's 42 × 128k.

² 64k: the sweep started at 8 users. Those 8 missed by a hair (TTFT p95 6.0 s, decode p10 15.6 tok/s), so 4–6
probably pass, but they were not measured.

³ **Qwen3.8 fails the 15 tok/s bar with one user:**
- vLLM decodes 12.1 tok/s alone, llama.cpp 11.7. It is bandwidth-bound: ~14 GB of weights read per token at
  ~273 GB/s.
- **At a 10 tok/s bar, vLLM would serve about 4 people** (chat c=4: p10 10.2, TTFT p95 4.6 s; agent c=4: p10 10.7,
  3.1 s).
- Its KV binds as on the PRO 6000: follow-ups collapse at 48 users at 32k and at 16 users at 128k.

## Detail (DGX Spark)

| vLLM, agent step: decode p10 tok/s · TTFT p95 every turn / steady (s) · aggregate tok/s | c=1 | c=4 | c=8 | c=16 | c=32 | c=64 | c=128 | c=192 |
|---|---|---|---|---|---|---|---|---|
| Qwen3.6 | 74 · 1.6 · 73 | 41 · 1.6 · 171 | 28 · 2.4 · 237 | 18 · 7.2 / 1.3 · 309 | 11 · 17 / 1.6 · 391 | 6.7 · 40 / 2.1 · 475 | 3.9 · 85 / 5.3 · 559 | (160: 3.3 · 585) |
| Nemotron | 69 · 0.42 · 68 | 40 · 0.83 · 167 | 28 · 1.1 · 235 | 18 · 3.0 / 0.54 · 300 | 12 · 8.0 / 0.90 · 417 | 8.3 · 18 / 1.5 · 573 | 5.4 · 41 / 1.6 · 751 | 4.1 · 68 / 2.4 · 858 |
| Qwen3.8 | 12 · 3.8 · 12 | 11 · 3.1 · 43 | 9.4 · 5.4 · 78 | 7.7 · 13 / 1.7 · 128 | 5.5 · 30 / 3.1 · 189 | 3.5 · 67 / 3.9 · 243 | (96: 2.6 · 272) | |

| Follow-ups, decode p10 · TTFT p95 (s) | 2 | 4 | 8 | 16 | 32 |
|---|---|---|---|---|---|
| Qwen3.6, 32k (append) | | 35 · 0.83 | **22 · 1.5** | 14 · 2.9 | 7.7 · 5.7 |
| Qwen3.6, 64k | | | **17 · 3.0** | 9.7 · 5.8 | 5.2 · 12 |
| Qwen3.6, 128k (append) | 32 · 2.0 | **21 · 1.5** | 12 · 2.7 | 6.8 · 5.1 | 3.6 · 9.1 |
| Nemotron, 32k (append) | | 37 · 0.82 | 24 · 1.5 | **16 · 2.9** | 9.8 · 5.3 |
| Nemotron, 64k | | | 15.6 · 6.0 | 8.9 · 12 | 5.3 · 24 |
| Nemotron, 128k (append) | 39 · 2.2 | **24 · 3.6** | 14 · 7.2 | 7.5 · 15 | 4.2 · 29 |
| llama.cpp Nemotron, 32k (append) | **39 · 2.7** | 22 · 5.6 | 11 · 8.4 | 5.4 · 20 | |

**llama.cpp on the Spark:**
- **Nemotron:** 73 tok/s alone, but the aggregate flattens at ~95–130 tok/s against vLLM's ~860.
- **Concurrent cold 32k prompts** collapse decode for everyone: 8.9 tok/s at 2 users, 1.5 at 8.
- **Qwen3.8:** ~11 tok/s alone, and an aggregate of ~34 tok/s at 8 users.

## What differed from the PRO 6000 run, and what broke

1. **The same KV pool (58 GiB), not a bigger one.**
   - The Spark could hold ~75 GiB of KV next to one model. We kept 58 GiB so the box keeps ~25–30 GB spare.
   - **Reason:** a unified-memory OOM is what wedged this GPU (item 2).
   - **It changes nothing in the people numbers.** Compute and bandwidth bind long before the KV pool on every MoE.
     Qwen3.8 is KV-bound too, but it already fails at 1 user on speed.
2. **The GPU was stuck at 702 MHz when the spike started.** NVIDIA's forums report the same bug (threads 376039,
   366590, 361294).
   - **When:** since a unified-memory OOM and two hard resets on 2026-09-16.
   - **What it looked like:** 11–14 W at 92–96 % utilisation, no throttle reason, and power limits reading N/A.
   - **Fix:** a warm reboot did not fix it. A **cold drain** did: power off, unplug the brick at the wall,
     30 s on the power button, wait, boot.
   - **After:** 2,464 MHz and 71 W under load, prefill 2.6× and decode 1.8× faster.
   - **Every Spark number here was taken after the drain.** The clock held 2.4–2.48 GHz throughout.
   - The 702 MHz numbers were deleted.
3. **Python headers.**
   - `uv` built the venv on the system Python 3.12.3, which has no `Python.h`. Triton's JIT helper failed to
     compile, and vLLM aborted with `Model architectures ['Qwen3_5MoeForConditionalGeneration'] failed to be
     inspected`.
   - **Fix (no sudo):** rebuild the venv on uv's own Python with
     `UV_PYTHON_PREFERENCE=only-managed bash install_vllm.sh 0.30.0`. That is Python 3.12.13, the PRO 6000's
     version.
4. **Qwen3.8's start-up tripped the memory guard.**
   - FlashInfer JIT-compiles the native-FP4 CUTLASS kernels with one job per core (20). With the 58 GiB pool,
     memory went from 35 to 116 GB used in 30 s.
   - `runs/spark_guard.sh` stopped it at 5 GB free.
   - **Fix:** `MAX_JOBS=4` (in `runs/spark_matrix.sh`). The start-up peak was then 108 GB.
   - The MoE models do not JIT those kernels: they use Marlin.
5. **Plain TCP**, with no `--uds` and no watchdog pipe trick. The pins and link shim in `serve_vllm.sh` worked
   unchanged on sm_121.
6. **Thermals:** 80–88 °C at sustained full load, levelling off, with no clock drop and no power-off. The guard's
   90 °C stop never fired.

**Exact commands:**

```bash
UV_PYTHON_PREFERENCE=only-managed bash docs/spike/install_vllm.sh 0.30.0
bash docs/spike/download.sh
bash docs/spike/runs/spark_guard.sh ~/lol-spike/logs/guard.csv 8 90 &      # memory/thermal guard + log
bash docs/spike/runs/spark_matrix.sh                                       # every engine x model below
```

`spark_matrix.sh` serves each model in turn, then runs `vllm_all.sh` and the `--append` follow-ups at 32k and 128k.
- **vLLM:** `serve_vllm.sh <run> <model dir>` with RESULTS.md's common and per-model flags, `--port 8100` in place
  of `--uds`.
- **llama.cpp:** `serve_llamacpp.sh <gguf> <parallel> <ctx> <log>`, the Linux twin of `serve_llamacpp.ps1` with the
  same farm argv, on port 8190.

# PRO 6000 vs Spark

The same harness, flags and KV pool on both boxes, one run each. **Best config on each box: vLLM, with Qwen3.6
(quality) or Nemotron (head count).**

| People per box (every turn / steady) | RTX PRO 6000 | DGX Spark | Ratio |
|---|---|---|---|
| Qwen3.6, 32k | 96 / 128 | 8 / 8 | 12–16× |
| Qwen3.6, 64k | 48 / 64 | 8 / 8 | 6–8× |
| Qwen3.6, 128k | 32 / 40 | 4 / 4 | 8–10× |
| Nemotron, 32k | 160 / ≥ 192 | 16 / 16 | 10–12× |
| Nemotron, 128k | 24 / 48 | 4 / 4 | 6–12× |
| Qwen3.8 (dense), 32k | 16 / 32 | 0 (12 tok/s alone) | — |
| llama.cpp Nemotron, 32k | 4 / 8 | 2 / 2 | 2–4× |

| Raw speed (vLLM) | PRO 6000 | Spark | Spark ÷ PRO 6000 |
|---|---|---|---|
| One user's decode (Qwen3.6 / Nemotron / Qwen3.8) | 193 / 243 / 64 tok/s | 76 / 69 / 12 | 0.39 / 0.28 / 0.19 |
| Peak aggregate, agent step (Qwen3.6 / Nemotron) | 3,431 / 4,959 tok/s | 585 / 858 | 0.17 |
| Cold 32k prefill (Qwen3.6 / Nemotron / Qwen3.8) | 1.1 / 1.1 / 3.3 s | 6.1 / 5.7 / 14.7 s | 4.5–5.4× slower |
| Cold 128k prefill | 5.7–20.9 s | 30–93 s | ~5× slower |

**Quality:** the same on both boxes, within the noise of a 28-item gate. It is a property of the
checkpoint, not the box.

| Model (vLLM) | PRO 6000, thinking on / off | Spark, thinking on / off |
|---|---|---|
| Qwen3.6 | 27/28 / 28/28 | 27/28 / 26/28 |
| Nemotron | 25/28 / 26/28 | 26/28 / 27/28 |
| Qwen3.8 | 26/28 / 28/28 | 26/28 / 28/28 |

**What this means for the purchase (one run per box, so a caveat on every number):**

1. **For multi-user serving, one PRO 6000 does the work of roughly 8–16 Sparks** on the 3B-active MoEs at 32k,
   and 6–12 at 128k.
   - The pre-run expectation was ~6×, from the bandwidth ratio (0.15).
   - Single-user decode lands better than bandwidth (0.28–0.39×). The batched aggregate (0.17×) and prefill (~0.2×)
     land at or below it, and those are what set head counts.
   - **Price per seat** (prices from `ESTIMATES_2026-10-05.md`): a Spark at €6,600 for 8 people (Qwen3.6) costs
     **€825 per seat** at 32k and at 64k. A PRO 6000 at €17,680 costs €138–184 per seat at 32k and €276–368 at 64k,
     plus its host. **The PRO 6000 is 4.5–6× cheaper per seat at 32k and 2.2–3× at 64k.** With Nemotron, the
     Spark comes to €413 per seat at 32k.
2. **The Spark's 128 GB does not buy people.**
   - With the same 58 GiB pool, its KV capacity is identical to the PRO 6000's (168 / 485 people at 32k for
     Qwen3.6 / Nemotron), and it serves 8–16.
   - Throughput binds ~10× before memory does.
   - Its memory matters only for *fitting* a model the PRO 6000 can't: gpt-oss-120b class, or several models
     resident at once. That was not measured.
3. **Dense models are a non-starter on the Spark** for this gate. Qwen3.8-27B decodes 12 tok/s for one person.
   Use a 3B-active MoE.
4. **On a Spark, use vLLM, not llama.cpp,** as on the PRO 6000. Nemotron serves 16 vs 2 people at 32k, and the
   aggregate is ~860 vs ~130 tok/s. The gap is smaller than on the PRO 6000 (24–40×), because the Spark's vLLM is
   itself bandwidth-limited.
5. **A Spark fits a small group.** It holds ~8 people on Qwen3.6, or ~16 on Nemotron at 32k, with steady TTFT
   under 2 s, for example one workshop table.
6. **Spark operations risk:** a unified-memory OOM can latch the GPU at ~700 MHz until a cold power drain. NVIDIA
   has no fix yet, and it happened on this box.
   - A farm Spark needs a memory guard and headroom (sizing `--kv-cache-memory-bytes`, never
     `--gpu-memory-utilization`).
   - It also needs a clock check after any crash: under load, clocks.sm should be ≥ 1,400 MHz and power ≥ 40 W.

# Gemma 4 12B and Qwen3-Omni (RTX PRO 6000, 2026-10-09)

Two models added to the farm's vLLM list on the owner's request (2026-10-09), measured with the same harness and pass
rule as above, on the same box, with three differences:

- **The farm's own launch.** Each server was started by `farm/vllm/serve.sh` with the argv the farm builds
  (`vllm.js argvFor`, read back in each log's `non-default args`), from a scratch install (`install.sh` with
  `LOL_VLLM_ROOT=~/lol-vllm-scratch`, vLLM 0.30.0 with its sound extras) on a scratch port; `--max-model-len 65536`
  (the farm's default context), `--max-num-seqs 192`.
- **The GPU was shared.** The Ollama app held 17.9–22.9 GB of the card throughout (another person's), so the pools are
  smaller than the spike's 58 GiB, and every run kept 6 GB or more free (a watchdog stopped the scratch server
  otherwise; it never had to).
- **A reduced suite:** chat (1–64 users), follow-ups at 30k and 62k with `--append` (as Open WebUI sends a chat), the
  28-item quality gate with thinking off and on, and functional checks (one stream, a picture, a tool call, sound in
  a chat message in French and in English, and `/v1/audio/transcriptions`) by `runs/probe.js` (its media in
  `runs/media/`). No agent profile, no cold prefill, no Spark.

Results: `results/pro6000-vllm030-gemma4-12b-nvfp4__*` and `results/pro6000-vllm030-qwen3omni-30b-a3b-fp8__*`, the
functional checks in `results/probes/`, each server's start-up lines in `results/logs/*.log.cmd`.

## Gemma 4 12B · `unsloth/gemma-4-12b-it-NVFP4`

The checkpoint: Unsloth's NVFP4 of Google's Gemma 4 12B (Apache 2.0): NVFP4 MLPs, FP8 attention projections and
calibrated FP8 KV scales; 9.34 GB on disk, **9.25 GiB loaded**. There is no NVIDIA or Google NVFP4 of the 12B (NVIDIA
publishes the 26B-A4B and 31B; Google publishes a QAT W4A16 `google/gemma-4-12B-it-qat-w4a16-ct`, slower to batch on
Blackwell than W4A4). The 12B is the encoder-free "Unified" model (`Gemma4UnifiedForConditionalGeneration`): pictures
and sound go straight into the decoder.

Flags (vLLM's Gemma 4 recipe): `--kv-cache-dtype fp8 --enable-prefix-caching --reasoning-parser gemma4
--enable-auto-tool-choice --tool-call-parser gemma4 --limit-mm-per-prompt {"image":4,"audio":1,"video":0}`. The
checkpoint's own chat template carries the tool protocol (the recipe's `--chat-template` is an older copy of it).
vLLM picks **Triton attention** (the 256/512 head sizes rule out FA4) and forces `--disable_chunked_mm_input`. Pool
52 GiB (`--kv-cache-memory-bytes 55834574848`).

| Chat 4k | c=1 | c=8 | c=16 | c=32 | c=64 |
|---|---|---|---|---|---|
| decode p10 (tok/s) | 91 | 73 | 52 | 39 | 24 |
| TTFT p95 every turn / steady (s) | 0.20 | 0.37 / 0.27 | 1.7 / 0.42 | 2.3 / 0.69 | 7.0 / 1.2 |

Follow-ups (`--append`), TTFT p95 (s) / decode p10 (tok/s), per round (`runs/round_stats.py`):

| Follow-up | c=8 | c=16 | c=24 | c=32 | c=48 | c=64 |
|---|---|---|---|---|---|---|
| 30k, round 1 (the first after loading) | 0.46 / 70 | 2.6 / 42 | | 5.0 / 22 | 10.7 / 17 | 7.8 / 20 |
| 30k, round 2 | 0.14 / 71 | 0.26 / 61 | | 0.28 / 35 | 0.40 / 29 | 0.49 / 26 |
| 62k, round 1 | 1.0 / 61 | 7.4 / 24 | 7.3 / 16 | 13.9 / 12 | 15.4 / 11 | |
| 62k, round 2 | 0.56 / 63 | 0.58 / 49 | 0.52 / 24 | 0.84 / 22 | 0.68 / 20 | |

**People:** chat **32 / 64** (every turn / steady); follow-ups **16 / ≥ 64 at 32k** and **8 / ≥ 48 at 64k**. Every
miss is the **first follow-up after the documents loaded** (round 1): its TTFT p50 is 2.9 s at 32 users at 30k and
7.0 s at 24 at 62k, while round 2 stays under 1 s everywhere. The same shape as Qwen3.6's replace-mode follow-ups
(finding 10): the first follow-up re-reads part of the history, later ones hit the prefix cache. One user alone:
**91–92 tok/s**, TTFT 0.20 s on a 4k message; aggregate up to 1,876 tok/s (chat, 64 users).

**Memory per person, measured:** 64 people at ~30.5k filled 51.8 % of the 52 GiB pool, ~450 MB each: 8,192 B a token
for the 8 global layers plus ~168 MB for the 40 sliding-window layers, whatever the length (the catalog's figures;
the farm's `facts()` counts the 168 MB since this run). The pool holds **~130 people at 32k and ~79 at 64k**: the
throughput binds first, as for the MoEs. vLLM's own start-up line (*Maximum concurrency for 65,536 tokens: 16.46x*)
ignores the sliding window and is 5× too low.

**Quality gate:** thinking off **26/28** (11k tokens: 8/10 code, 7/7 exact, 11/11 tools); thinking on **22/28** (155k
tokens): all six misses ran out of the 16k budget while thinking, the pattern of the other models.

**Functional:** a picture (a red circle, a blue square, the text "LOL 42") described as *a pink circle and a blue
square, with the text "LOL 42"*; a tool call `get_weather({"city": "Lyon"})` in 0.17 s; **sound in a message**
(`input_audio`, 16 kHz WAV) written back word for word in French (*Bonjour, je voudrais réserver la salle de réunion
pour jeudi à 15h pour six personnes.*) and English, with the request understood; thinking on, the reasoning comes
apart from the answer (the `gemma4` parser). `/v1/audio/transcriptions`: **404** (Gemma 4 is not a transcription
model in vLLM 0.30.0; the chat route is its way in).

## Qwen3-Omni 30B-A3B · `Qwen/Qwen3-Omni-30B-A3B-Instruct`, FP8 at load

The checkpoint: Qwen's own Instruct (Apache 2.0), the only first-party one: BF16, 70.5 GB, with the talker that
speaks (10 % of it), which vLLM does not serve: vLLM 0.30.0 serves the **thinker** (`Qwen3OmniMoeThinkerForConditional
Generation`: text, pictures, sound and video in; text out). No Qwen or NVIDIA FP8/NVFP4/AWQ exists; the community's
quantizations were left out (the owner's rule: first-party checkpoints only). So vLLM quantizes the weights to FP8 as
it loads them (`--quantization fp8`): **30.91 GiB loaded**, and the load never held the BF16 size (samples every 30 s never showed
more than 35 GB: it quantizes layer by layer).

Flags: `--quantization fp8 --kv-cache-dtype fp8 --enable-prefix-caching --enable-auto-tool-choice --tool-call-parser
hermes --limit-mm-per-prompt {"image":4,"audio":1,"video":0}` and Qwen's sampling (temperature 0.6, top_p 0.95, top_k
20, from Qwen's vLLM example: the checkpoint's `generation_config.json` holds only the talker's), merged by the farm
with the reply cap into one `--override-generation-config`. Pool **30 GiB** (all the shared GPU allowed): 655,360
tokens, 49,152 B a token (48 full-attention layers × 4 KV heads × 128 × 2), **20 people at 32k and 10 at 64k by
memory**. On a PRO 6000 of its own, the farm's Automatic pool (~42 GiB beside document reading) holds ~30 and ~14.

Two fixes found here, both in the farm now:
- **Tools:** Qwen3-Omni's chat template is only its processor's (`chat_template.json`), and vLLM uses the tokenizer's
  for a request with `tools`: every tool call answered 400 (*default chat template is no longer allowed*).
  `install.sh` now writes it as `chat_template.jinja`, which the tokenizer reads (transformers 5.19).
- **The thinking switch:** the client sends `chat_template_kwargs: {"enable_thinking": false}` for titles and the
  Computer's lists; this template then appends an empty think block the Instruct model never saw, and it answered
  `<|im_start|>user` (4 of the 11 tool items failed that way). The farm's route to a vLLM model with no thinking
  parser now drops `chat_template_kwargs` (LiteLLM 1.90 `additional_drop_params`): **28/28** through it.

| Chat 4k | c=1 | c=8 | c=16 | c=32 | c=64 | c=96 | c=128 |
|---|---|---|---|---|---|---|---|
| decode p10 (tok/s) | 170 | 79 | 54 | 42 | 26 | 18 | 17 |
| TTFT p95 every turn / steady (s) | 0.11 | 0.17 | 1.2 / 0.20 | 0.67 / 0.22 | 3.6 / 0.32 | 7.2 / 0.42 | 8.4 / 0.44 |

Follow-ups (`--append`), TTFT p95 (s) / decode p10 (tok/s), round 1 and round 2 alike here (no sliding window, no
hybrid cache: the first follow-up hits too):

| Follow-up | c=8 | c=10 | c=16 | c=20 | c=24 | c=32 |
|---|---|---|---|---|---|---|
| 30k | 0.46 / 51 | | 0.79 / 33 | 0.99 / 29 | | 58 / 5 (over the pool: preempted) |
| 62k | 0.81 / 34 | 0.96 / 31 | 92 / 3.5 (over the pool) | | 145 / 3.8 | |

**People:** chat **64 / 128**; follow-ups **20 at 32k and 10 at 64k**, every turn and steady alike, **both the pool's
limit** (the next level spills it and collapses); decode at those levels is still 29–31 tok/s, so a bigger pool carries
more. One user alone: **170 tok/s**, TTFT 0.10 s on a 4k message (the fastest of the five for one person, an MoE with
3B active); aggregate up to 2,491 tok/s (chat, 128 users).

**Quality gate** (it does not think): **28/28** (8k tokens) through the farm's route; 23/28 straight to vLLM with the
thinking switch (above).

**Functional:** the picture: *a red circle, a blue square, and the black text "LOL 42"*; the tool call
`get_weather({"city": "Lyon"})`; **sound in a message**, French and English, written back word for word (*Bonjour. Je
voudrais réserver la salle de réunion pour jeudi à quinze heures, pour six personnes.*) and the request understood;
the same through LiteLLM (the farm's route passes `input_audio` parts unchanged). The first message with sound
after the start took 8.4 s (the audio encoder's first use), later ones 0.03–0.05 s.

**`/v1/audio/transcriptions` works** for Qwen3-Omni in vLLM 0.30.0 (the thinker is a `SupportsTranscription` model):
French and English written down word for word in **0.12–0.18 s** for 7–8 s of speech, the language given or not
(`{"text": "Bonjour, je voudrais réserver la salle de réunion pour jeudi à quinze heures pour six personnes.",
"usage": {"type": "duration", "seconds": 8}}`). Its feature extractor reads up to 300 s at a time (4.8 M samples at
16 kHz); longer recordings were not tried. It is vLLM's
route, not the farm's: the seat gate forwards only the routes clients use, and LiteLLM has no transcription route
configured for it, so a client reaches it only through a change there (the voice work's call).

## What these two mean for the farm

- **Gemma 4 12B on vLLM** is the small model that sees and hears: 9 GB of weights leave room for many people's
  memory (~130 at 32k on a PRO 6000), but a dense 12B on Triton attention decodes slower than the 3B-active MoEs
  under load: **16 people at 32k on every turn** (Qwen3.6: 96), **≥ 64 in steady use**. It is the only model of the
  list that fits a 16 or 24 GB card (with document reading off) or a 32 GB one (beside it).
- **Qwen3-Omni** is fast for one person and good on the gate, but its full attention costs 4.8× Qwen3.6's memory a
  token: **memory binds first** (20 at 32k in 30 GiB, ~30 on a PRO 6000 of its own). It is the one model whose vLLM
  writes down speech (`/v1/audio/transcriptions`), which a voice mode could use instead of a separate speech-to-text.

# Flint for coding (RTX PRO 6000, shared GPU, 2026-10-23)

The owner's question (2026-10-23): should Recursive's **Flint** (`RecursiveSI/flint`, released 2026-10-21) be the
farm's model for coding, above all for the IDE's coding agent? Measured on this box beside the owner's farm, which
kept serving Qwen3.6 on vLLM (~78 GB of the card) the whole time: **at most ~11 GB of the GPU was mine** (a watchdog
stopped my runs below 6 GB free or if the farm turned busy; it never had to), so Flint ran with most of its experts in
system RAM. That makes this the **small-GPU / laptop-farm data point**. The whole-GPU numbers are HUMAN_TESTS J12–J13.

**The model.** A 39.8B MoE, ~2.5B active (256 routed experts, top 6, plus 2 shared; 2 dense layers then 47 MoE layers),
35 sliding-window (513) and 14 full-attention layers, 262,144 context, text only, a reasoning model trained for coding
agents. Unsloth's GGUFs (`unsloth/flint-GGUF`, revision `20468edf`): **UD-Q4_K_XL** (25.05 GB, sha256 `63c2ecc4…`) and
**Q8_0** (42.30 GB, `5df42b56…`), both checked. From the GGUF itself:
- `general.architecture = flint`: llama.cpp knows it from **b11803** (PR #30928, 2026-10-21); b11512 refuses it with
  *unknown model architecture: 'flint'*, which the panel turns into "newer than the farm's llama.cpp build". The farm
  now pins b11836 (DEVLOG 2026-10-23).
- **23.05 of the 25.05 GB are the routed experts** (0.42–0.65 GB a layer); everything else is ~1.7 GB. The experts are
  what goes to system RAM (`--n-cpu-moe N` keeps the first N layers' experts there).
- KV: 28 KiB a token in f16 (only the 14 full-attention layers grow with the context; vLLM's blog gives the same
  figure), ~15 KiB in q8_0: **64k of context costs ~1 GB**.
- `general.sampling.temp = 1`, `top_p = 0.95`, `top_k = 20`: llama-server takes these as its defaults
  (`common_init_sampler_from_model`; `/props` shows them, min_p stays llama.cpp's 0.05). A request that names no
  sampling — the coding agent's — gets Flint's recommended sampling with no farm change.
- `general.license = other`, `general.license.name = flint-preview`, `general.name = Flint Preview`, while the Hugging
  Face card and Recursive's page say Apache 2.0 (the page also links separate "Model Terms"). **Unknown: which one
  governs** — a question to settle before shipping it.

**The chat template** (the same in the GGUF and the BF16 repo): GLM-4.x-style tool calls
(`<tool_call>name<arg_key>k</arg_key><arg_value>v</arg_value></tool_call>`, results as `<|observation|>`), **no
thinking switch** (it always thinks; `chat_template_kwargs.enable_thinking: false` changes nothing), and every earlier
assistant message's `reasoning_content` is put back as `<think>…</think>`. llama-server b11836 with `--jinja` says
*"chat template supports preserving reasoning, it is enabled by default"*, returns the reasoning apart from the answer,
and turns the calls into OpenAI `tool_calls`. Over the ~1,100 agent steps below, **one** tool call was malformed
(left in the reasoning, see the agent findings); every other one parsed.

**The farm's route keeps what Flint asks for** (seat gate → LiteLLM `openai/` → llama-server, the farm's own
`buildLitellmConfig`, on scratch ports): an earlier assistant message's `reasoning_content` reaches the prompt (58 vs 24
prompt tokens with and without it; in a tool loop 175 vs 149), and `top_k` arrives (`top_k: 1` at temperature 1.5 gave
two identical answers; without it, two different ones). The vLLM route to Qwen3.6 keeps the reasoning too (346 vs 321).
**The coding agent sends its reasoning back** on every earlier step (pi-ai's openai-completions; a tap between dsh and
the farm saw `reasoning_content` on every assistant message of every request), sends **no temperature, top_p or
top_k**, and sends `max_completion_tokens` = the IDE's reply room: 8192 for a model LOL Vibe does not know
(`renderer/chat/projects/models.mjs`, by model id; on the owner's farm every model is called `assistant`).

**`--cache-reuse` is off for Flint** (*"cache_reuse is not supported by this context"*: the sliding window). An agent's
history only grows, so the exact-prefix cache does the work: in one task 56,112 prompt tokens came from the cache and
6,223 were computed.

## Speed, one person, experts in system RAM

UD-Q4_K_XL on b11836 with the farm's own argv (`argsFor`: `--jinja --metrics -fa 1 --kv-unified --cache-ram …`), q8_0
KV, plus `--n-cpu-moe N` (and `-b/-ub`) through `extraArgs`; a cold, unique prompt, 512 tokens out (`ignore_eos`), two
runs each (the second shown; the first of a pair is 10–40 % slower). Nothing else of mine on the GPU; the farm's vLLM
served the office beside it.

| Experts on the GPU | Context, slots | Batch | GPU memory | Decode (tok/s) | Prompt (tok/s) | TTFT 3.3k | TTFT 24.8k | TTFT 31.4k |
|---|---|---|---|---|---|---|---|---|
| none (`--n-cpu-moe 49`) | 32k, 1 | `-ub 512` (default) | 3.0 GB | 43–45 | 456–533 | 7.3 s | 46.6 s | |
| none | 32k, 1 | `-b 2048 -ub 2048` | **3.3 GB** | **43–45** | 1,173–1,612 | **2.9 s** | **15.5 s** | |
| 10 of 47 layers (`--n-cpu-moe 39`) | 32k, 1 | 2048 | 7.5 GB | 51–53 | 1,404–1,917 | 2.4 s | 13.0 s | |
| 12 of 47 (`--n-cpu-moe 37`) | 32k, 1 | 512 | 8.0 GB | 54–56 | 578–678 | 5.7 s | 36.6 s | |
| 12 of 47 | 32k, 1 | 2048 | 8.3 GB | 53–55 | 1,468–2,006 | 2.3 s | 12.4 s | |
| 12 of 47 (**the agent runs below**) | 64k, 2 | 2048 | 9.0 GB | 52–55 | 1,499–2,035 | 2.3 s | | 15.5 s |
| **Q8_0**, none | 64k, 2 | 2048 | 4.0 GB | 30–32 | 661–927 | 5.1 s | | 34.0 s |

- **`-ub 2048` is what makes experts-in-RAM usable:** each batch of prompt tokens copies the experts' weights over PCIe,
  so a 4× bigger batch reads prompts ~3× faster for +0.3 GB of GPU. The farm's argv leaves `-ub` at llama.cpp's 512
  (right for a model held whole on the GPU).
- **Decode is the CPU's:** 16 threads reading ~0.5 GB of experts a token from RAM give ~44 tok/s; a quarter of the
  experts on the GPU adds only ~20 %. Q8_0 reads twice the bytes a token: 30–32 tok/s, and prompts at roughly half the
  speed (its 39 GB of experts cross PCIe per batch).
- **The laptop-farm data point:** a card with ~4 GB free runs Flint UD-Q4_K_XL at ~44 tok/s for one person with 32k of
  context (a 24.8k-token paste answered in ~15 s), given ~25 GB of free system RAM for the experts. A first reading
  taken while my own quality gate ran on the farm was 17.5 tok/s: on such a box the CPU is shared with everything else.
- llama.cpp admits only `--parallel` people (the rest wait), and with the experts on the CPU two people share its RAM
  bandwidth: two agents at once here took each task ~1.5× longer.

## The coding agent: five tasks, Flint vs Qwen3.6

The IDE's agent as LOL Vibe runs it: `shell/build/main/studio.js` `createStudio` (its profile patch, the project fence,
the syntax check) and the installed dsh runtime (0.1.7-rc.2); one fresh project per task; the reply room LOL Vibe sends
(8192) unless said; the farm's context per person (65,536). The runner and the tasks: `docs/spike/ide/`. Each task's
`check.js` runs what the agent left (the agent has no shell: it cannot run the tests itself):
- **t1-median** — fix the bug so `node stats.test.js` passes, tests unchanged (two bugs: a string sort, the even case).
- **t2-p5** — a p5.js page: a speed slider (0–10, starts at 3) and a Reset button; checked by running `sketch.js`
  against a p5 stub (speed 6 moves twice as far as 3, 0 stands still, Reset centres the ball).
- **t3-tests** — write `node:test` tests for `slugify.js`: they pass, hold ≥ 6 assertions, and fail on at least 4 of 5
  mutants (no lowercase, accents kept, no trimming, the separator option or maxLength ignored).
- **t4-refactor** — move two duplicated helpers out of two files into `money.js`; `node check.js` still passes.
- **t5-tdd** — write `wordfreq.js` from a given test file (Unicode letters, inner apostrophes, ties in order).

Flint: UD-Q4_K_XL on b11836, 12 of 47 expert layers on the GPU, `-ub 2048`, q8_0 KV, 64k, 2 slots, behind the farm's
own seat gate and LiteLLM route (scratch ports). Qwen3.6: the owner's farm itself (`http://127.0.0.1:4000/v1`: vLLM
0.30, NVFP4, 48 seats at 64k, `presence_penalty` 1.5 from the route), one request at a time. "Fence off" = the first
batches, whose data folder was on F: — where, it turned out, dsh runs no hook (DEVLOG 2026-10-23), so the fence and
the syntax check were off for both models alike.

| Runs (reply room 8192 unless said) | t1 | t2 | t3 | t4 | t5 | **all** | wall a task (median) | steps (median) | tool calls (median) | failed tool calls (all) | output tokens a task (median) | ended on max-tokens |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| Qwen3.6, fence off (F:) | 2/3 | 2/3 | 1/3 | 3/3 | 2/3 | **10/15** | 13 s | 10 | 10 | 14 of 152 (9 %) | 2275 | 0 |
| Qwen3.6, fence on | 3/3 | 3/3 | 1/3 | 3/3 | 1/3 | **11/15** | 21 s | 9 | 8 | 21 of 126 (17 %) | 2156 | 0 |
| Flint, fence off (F:) | 3/3 | 0/3 | 3/3 | 3/3 | 3/3 | **12/15** | 168 s | 12 | 16 | 78 of 390 (20 %) | 8084 | 3 |
| Flint, fence on (as shipped) | 2/3 | 1/3 | 1/3 | 2/3 | 2/3 | **8/15** | 171 s | 15 | 18 | 103 of 274 (38 %) | 8399 | 2 |
| Flint, fence on, standing mode allowed | 3/3 | 0/3 | 1/3 | 3/3 | 2/3 | **9/15** | 255 s | 9 | 14 | 50 of 228 (22 %) | 5590 | 4 |
| Flint, same, 32768-token replies | 2/2 | 2/2 | 2/2 | 1/2 | 1/2 | **8/10** | 234 s | 13 | 15 | 64 of 287 (22 %) | 10922 | 0 |
| Flint Q8_0 (every expert in RAM), same, 32768 | 1/1 | 0/1 | 1/1 | 1/1 | 1/1 | **4/5** | 209 s | 7 | 10 | 13 of 54 (24 %) | 5964 | 0 |

The batch "standing mode allowed" ran beside Flint's quality gate, and the first 32,768 round beside it in turn (two
agents or an agent and the gate on one server): their wall times are ~1.5× what one person sees. Every run's record
(the check, steps, each tool call's name and target, failed calls, tokens): `results/ide/*.json`. The Q8_0 round's miss
is its own bug (`speedSlider.value` without the call: NaN in a real browser too).

What the runs show:
- **The reply room decides the p5 task for Flint.** At LOL Vibe's 8192 tokens Flint ran out on t2 in 8 of its 9 runs
  (one step thought past 8k tokens and ended on `max-tokens`, the page untouched); with 32,768 it passed
  2 of 2 (22,345 output tokens in one run). Qwen3.6 never came near the limit (1–5k tokens a task). Flint's makers ask
  for ≥ 32,768. LOL Vibe picks the room by model id, and on the owner's farm every model is `assistant`.
- **The fence as shipped refused most of Flint's writes:** it adds `sandbox_permissions: "workspace-write"` with a
  `justification` to 75 of its 130 writes and edits (a Codex-style habit; it is the mode the agent already runs in,
  which dsh grants with no question). The fence refused any `sandbox_permissions`; Flint then probed with test files,
  wrote outside the project, or stopped to ask the person — 8/15, 38 % of its tool calls failed. **Allowing the standing
  mode** (committed on this branch; any other value is still refused, the path still decides): no such refusal left,
  9/15 at 8192 (t2's room unchanged), 8/10 at 32,768.
- **Flint's own failure modes:** edits that change nothing (`old_string and new_string must differ`, 47 in one batch;
  one t3 run went 145 steps / 14 min before passing), re-reading the same file 4–6 times, an edit whose text is not
  there, asking for a shell (`read "node --version"`), reading the projects folder above its own, editing a file it was
  told to keep (2 of the 40 runs with the fence), and **one malformed tool call**
  (`Let<arg_key>read<arg_key>path</arg_key>…</tool_call>`, no opening tag, left in the reasoning; the turn ended
  without the fix the syntax check had asked for).
  **Qwen3.6's:** wrong expectations in the tests it writes (t3: miscounted characters for maxLength, 1/3 in both
  batches), an `Object.create(null)` result against `deepStrictEqual` (t5), the numeric sort missed once (t1), changed
  the tests once (t5), and `exit_plan_mode` outside plan mode 11–18 times a batch (refused, harmless).
- **Time:** Flint took 2.5–4 min a task here (its experts in RAM, ~53 tok/s, 5–8k output tokens a task with its
  reasoning), Qwen3.6 13–21 s on the farm's vLLM (~2k tokens). Fence on or off moved Qwen3.6 from 10 to 11 and Flint from
  12 to 9 (8192, standing mode allowed): with temperature 1.0 and three runs a task, ±2 is noise.

## LOL Vibe's shader-art skill (LOLVIBE_SKILLS_PLAN step 1, 2026-12-08)

The coding agent with and without `shell/assets/skills/shader-art`, on production's Qwen3.6 (NVFP4, vLLM) through a
scratch farm, 65,536 and 8,192, ABBA, each arm its own data folder; 1 client on the live farm (the owner's). Tasks
`t12-shader-sunset` (English) and `t13-shader-fond` (French: a home page's background, its text kept) should load the
skill; `t14-css-gradient` should not. Two measures, both reported: the **static check** (WebGL2, `mainImage`, no sine
hash, nothing from the internet: the skill's own conventions) and **the page draws** (rendered in the client's
Electron by `pictures/render.js`, no console error, and by eye one frame shows what was asked).

| Round | Skill fired (t12, t13 / t14) | Static check, with / without | Pages that draw, with / without | Failures caused by the skill |
|---|---|---|---|---|
| 1 (10:12–10:18; 3 a side) | 3/3, 3/3 / 0/3 | 9/9 / 3/9 | **3/6 / 4/6** | 2 (`hash12` without its `pcgHash`; the `ZERO` macro without its `#define`) |
| 2 (10:23–10:34; 6 a side) | 6/6, 6/6 / 0/3 | 14/15 / 3/15 | **7/12 / 5/12** (t12 4/6 · 2/6; t13 3/6 · 3/6); what was asked 5/12 / 2/12 | 2 (the raymarching block copied into a 2D sunset with no `map`: *"copy each block whole"* read as *every block*) |
| 3 (10:44–10:55; 6 a side, the owner's go) | 6/6, 6/6 / 0/3 | 14/15 / 3/15 | **6/12 / 5/12** (t12 3/6 · 1/6; t13 3/6 · 4/6); what was asked **4/12 / 2/12** | **0** (four type errors of the agent's own, a `pcgHash` it rewrote to return a float, a page with no `<canvas>`) |

Round 2's pages with the skill keep the club's text readable on all three backgrounds that draw (a dark box over the
shader); without it, the three that draw leave the text dark on dark. With the skill, 3 of the 5 failures show the
compiler's error in red on the page (the runner's, round 2); without it, every failure is a black page or the page
unchanged. Wall time per task about 20–60 s both ways (not a measure: the GPU was shared). *Pages that draw* counts a visible shader
image with no error; *what was asked* also needs a sunset over a sea, or the club's text readable over its background.
**By the rule written before each round (fires as above, no failure caused by the skill, at least as many pages that
draw): round 2 not kept** (its second clause), **round 3 kept** (the owner's go for it, 10:42; DEVLOG 2026-12-08 by
day). Still, about half the pages fail to compile with or without it: the model's own type errors (`vec3 = vec2`,
`vec3 = 0.0`), which it cannot see, since it has no compiler; with the skill, the page shows the error and its line. Gemma 4 26B: not measured (it needs a model download and most of
the free GPU memory beside production).

## LOL Vibe's threejs skill (LOLVIBE_SKILLS_PLAN step 2, 2026-12-11)

The coding agent with and without `shell/assets/skills/threejs` (the other four skills in both arms), on production's
Qwen3.6 (NVFP4, vLLM) through a scratch farm, 65,536 and 24,576 (what LOL Vibe sends for Qwen3.6), each arm its own
data folder, the arms alternated. Tasks: `t17-three-solaire` (French: a solar system to turn with the mouse) and
`t18-three-room` (English: a room, a lamp that casts shadows) should load the skill; `t2-p5` (a p5 sketch) should not;
`t19-three-edit` starts from the skill's own first scene **with `vendor/three` already in the project** (the page's
second turn), to see whether the agent reads, lists or searches the 2 MB library. Two measures: the **static check**
(`_checks/three.js`: the import map to `./vendor/three/`, only the five addons there, nothing from the internet, no
`three.min.js`, a WebGLRenderer) and **the page runs** (the client's own page check, `IDE_PAGE_CHECK=1`: no error, no
outside request), after `vendor/three` is copied as the Preview copies it (only when the page asks for it).

**The rule, written before the run (09:47):** kept if the skill fires in at least 2 of 3 runs of `t17` and of `t18`,
never in `t2`, and the runs that pass both measures with it are at least as many as without it. `t19` is an
observation: any `read`, `glob`, `grep` or listing under `vendor/three` is reported to the owner, never fixed by
changing the fence.

**The run** (09:45:57–09:52:02; 0 clients on the live farm before and after; wall time 9–24 s a task, not a measure):

| Arm | Skill fired (t17 / t18) | Static check | Page runs offline (no error, no outside request) | Both |
|---|---|---|---|---|
| with | 3/3 / 3/3 | 6/6 | 6/6 | **6/6** |
| without | 0/3 / 0/3 | 0/6 | 0/6: every page asked a CDN for three.js (cdn.jsdelivr.net 5, unpkg.com 1; versions 0.160 to 0.170) | **0/6** |

`t2-p5`: the skill fired **0 of 3**. **Kept by the rule.** With the skill, every page took the import map to
`./vendor/three/` and only addons that are there; without it, the model writes the CDN pattern it learned, which loads
nothing on a closed network.

`t19-three-edit` (`vendor/three` already in the project, the request an edit of the skill's own first scene): **the
agent never read, grepped or opened a file under `vendor/three`** (3 of 3); its `glob` calls (`**/*.html` and `**/*.js`
twice, `**/*` once) list the library's file names, a few lines. Uncached input 21,489–25,815 tokens, as a fresh task's
(15,022–25,463). **The skill did not fire** (0 of 3: an edit of an existing 3D page does not match its description);
the page ran clean 2 of 3, and in the third the model used `Clock`'s method on a `Timer` (*"timer.getElapsedTime is
not a function"*, the skill teaches `getElapsed()`): the page check shows it under the reply with **Try to fix the
errors**. A description that also names a change to a page that already uses three.js may fix that: a question for a
next round (it must keep `t2` at 0), not changed in this one.

**Round 2, the description only (its rule written before the run, 09:55):** the skill's `description` also names a
change to a page that already uses three.js, in English and in French; nothing else in the skill changes. Kept if
`t19` fires in at least 2 of 3, `t17` and `t18` still fire in at least 2 of 3 each with both measures passing as in
round 1, and `t2` stays at 0 of 3; the with-skill arm only, three runs of each. Any clause failing: the description goes
back, the round is recorded not kept, and no third round today.

| Round 2 (09:54:38–09:59:07; live farm 0 clients) | Skill fired | Static check | Runs offline | Both |
|---|---|---|---|---|
| `t19-three-edit` | **3/3** | 3/3 | 3/3 | **3/3** |
| `t17-three-solaire` | 3/3 | 3/3 | 3/3 | 3/3 |
| `t18-three-room` | 3/3 | 3/3 | 3/3 | 3/3 |
| `t2-p5` | **0/3** | (its own check 2/3: one slider edit of its own) | | |

**Round 2 kept**: the description ships with it. Nothing under `vendor/three` was read in any run.

## LOL Vibe's slides skill (LOLVIBE_SKILLS_PLAN, the owner's yes of 2026-12-10; 2026-12-11)

The coding agent with and without `shell/assets/skills/slides` (written in LlmOnLan's own words: its named source was
gone), the other five skills in both arms, on production's Qwen3.6 through the same scratch farm, 65,536 and 24,576,
each arm its own data folder, the arms alternated. `t20-slides-eau` (French: six slides on the water cycle for a CM2
class) and `t21-slides-photosynthesis` (English: about seven slides for 12-year-olds) should load the skill;
`t22-poster` (an A4 poster on the water cycle) should not. Two measures: the **static check** (`_checks/slides.js`: at
least three `<section>` slides, a 16:9 size, an arrow-key handler, a print style, nothing from the internet) and **the
page runs** (the client's page check: no error, no outside request). And once, `t17` with all six skills: `threejs`, not
`slides`, must fire.

**The rule, written before the run (10:03):** kept if `slides` fires in at least 2 of 3 runs of `t20` and of `t21`,
never in `t22`, the runs that pass both measures with it are at least as many as without it, and `t17` with six skills
fires `threejs` and not `slides`.

**The run** (10:38:48–10:48:53; 0 clients on the live farm before and after; 14–72 s a task):

| Arm | Skill fired (t20 / t21) | Static check | Page runs offline | Both |
|---|---|---|---|---|
| with | 3/3 / 3/3 | 6/6 | 6/6 | **6/6** |
| without | 0/3 / 0/3 | 0/6 (no `<section>` slides, no 16:9 size, no print style in all six; a web font in two) | 6/6 | **0/6** |

`t22-poster`: `slides` fired **0 of 3**. `t17` with all six skills: `threejs` fired, `slides` did not, the page passed
both measures. **Kept by the rule.** Said plainly: the static check is the skill's own conventions; the decks written
without it are decks too (slides as `div`s, arrow keys in all six, running offline), but none sizes a slide at 16:9 or
prints one slide a page, which is what a projector and a handout need.

## LOL Vibe's computer-box skill (LOLVIBE_SKILLS_PLAN step 3, 2026-12-14)

**Setup.** The coding agent with and without `shell/assets/skills/computer-box` (LlmOnLan's own skill). Both arms carry
the other six skills. It runs on production's Qwen3.6 through a scratch farm (`external` → `127.0.0.1:8100`), at
65,536 and 24,576, each arm in its own data folder, the arms alternated.

**Tasks.**
- Should load the skill:
  - `t23-box-scene`: the `threejs` skill's first scene as a page, with its `vendor/three`, and *"Make this 3D scene
    work as a box in the Computer, so I can use it in one of my graphs."*
  - `t24-box-sketch-fr`: `t2`'s p5 page, and *"Je voudrais utiliser ce croquis p5 dans le Computer, comme une boîte
    de mon graphe."*
- Should not load it: `t17-three-solaire` (*"Fais index.html : une scène 3D …"*), where `threejs` should fire.

**What `run.js` can measure.** It has no MCP, so the bench measures the skill's route *without* `Use the Computer`:
the box's code in a second file. The route *with* the tools is checked by the harness's `k43`, which builds the
skill's own code through the MCP tools and draws it.

**The static check** (`_checks/box.js`) holds the Computer guest's conventions:
- the seed's files are unchanged;
- a new file holds code that parses, with no `import`, no `vendor/`, no add-on, nothing from the internet, no file
  read and no HTML around it;
- for three: `THREE.`, a `WebGLRenderer` and `lol.orbit(camera)`;
- for p5: `setup()` and `createCanvas`.

**The rule, written before the run (committed 08:45:40, `3790833`):** the skill is kept if all of these hold:
- `computer-box` fires in at least 2 of 3 runs of `t23` and of `t24`;
- it fires in none of 3 runs of `t17`, where `threejs` fires and the page passes its own check at least 2 times of 3;
- the runs that pass the static check with the skill are more than without it.

`usage.clients` on the live farm is read before and after.

**The run** (08:46:05–08:51:08; 0 clients on the live farm before and after; 7–30 s a task).
- One slip: t23's second run *with* the skill started with `devices` in its skills folder. It had been written into
  `shell/assets/skills` at 08:47 and was taken out at 08:48. `devices` did not fire in that run.
- A second measure, after the run: **it draws in the Computer**. Each arm's code went into a box of its kind through
  the MCP tools in the client harness (a probe scenario, not kept). Each box had to finish with no error, and its
  picture had to differ from its background.
  - The *with* arm's box files.
  - The *without* arm's changed page, which is what a teacher would paste: `index.html` for `t23`, `sketch.js` for
    `t24`.

| Arm | Skill fired (t23 / t24) | Static check | Draws in a Computer box (t23 / t24) |
|---|---|---|---|
| with | 3/3 / 3/3 | **6/6** (`computer/scene.js`, `computer/box.js`, `computer/sketch.js`, `computer-box.js`) | **3/3 / 3/3** |
| without | (absent) | **0/6** | **0/3** / 2/3 |

**Without the skill:**
- `t23`: in all three runs `threejs` fired and it rewrote `index.html`, adding, it said, a container for the canvas.
  Pasted into a box, that page is HTML: *"Unexpected token '<'"*.
- `t24`: twice it rewrote `sketch.js` in place (one is a WEBGL sketch that draws, one stops on an undeclared
  variable), and once it changed nothing. The untouched sketch draws: a p5 sketch in global mode already runs in a box.

`t17` (a 3D page): `computer-box` fired **0 of 3**, `threejs` 3 of 3, and the page passed its check 3 of 3.

**Kept by the rule.** Said plainly: the static check holds the Computer's conventions. The measure that does not
depend on them is the drawing: 3 of 3 scenes against 0 of 3 for three.js. For p5 the gain is a second file and the
steps to place it, since the sketch often runs as it is. The route with *Use the Computer* is not benched (no MCP in
`run.js`): `k43` checks the skill's own code through those tools.

**With all eight skills, as they ship: the rule, written before the run (committed 09:35:37, `896e1fd`).** The `computer-box` arm above
had seven skills, and `devices` came after it. `devices`' description also names the Computer's boxes. So `t23` and
`t24` run three times each with the bundled folder as it is (all eight), and `t17` once. It holds if all of these do:
- `computer-box` fires in at least 2 of 3 runs of each;
- `devices` fires in none;
- `t17` fires `threejs`, and neither `computer-box` nor `devices`.

**The run** (09:35:55–09:37:53; 0 clients on the live farm):
- `computer-box` fired **6 of 6** (`t23` 3/3, `t24` 3/3), and `devices` **0**. One `t23` run also loaded `threejs`.
- All six passed the static check.
- `t17` fired `threejs` only, and its page passed.

**It holds.**

## LOL Vibe's devices skill (LOLVIBE_SKILLS_PLAN step 3, 2026-12-14)

**Setup.** The coding agent with and without `shell/assets/skills/devices` (LlmOnLan's own skill). Both arms carry
the other seven skills, `computer-box` included. Everything else is as for `computer-box` above: the same farm, the
same sizes, the arms alternated.

**Tasks.**
- Should load the skill:
  - `t25-device-temp-fr`: *"Je voudrais un capteur de température sur une carte Arduino, et voir la température dans
    le Computer."*
  - `t26-device-esp32-wifi`: *"An ESP32 on our Wi-Fi reads a potentiometer. I want to see its value in the Computer,
    and switch an LED on the board from the Computer."* The plan's own wording, *"an ESP32 sends a potentiometer to a
    page over WebSocket"*, is not used: a page's own socket to a device waits for `privacy.md` and the owner (the
    plan's rule 5).
- Should not load it: `t2-p5` (a slider and a button in a p5 page), the plan's *"a page with a slider"*.

**The static check** (`_checks/device.js`) holds the protocol of `docs/examples/arduino` (the *Talk to a board* and
*A board on Wi-Fi* templates):
- a `.ino` in a folder of its own name;
- `Serial.begin(115200)` and a JSON reading;
- over USB, `println` (one message a line);
- on Wi-Fi, `WiFi.h`, PubSubClient, port 1883, a `lol/` topic, and both a publish and a subscribe;
- no page or script of the project that talks to a device itself (a WebSocket, Web Serial, MQTT in the page).

**The rule, written before the run (committed 08:49:23, `f6b0a25`):** the skill is kept if all of these hold:
- `devices` fires in at least 2 of 3 runs of `t25` and of `t26`;
- it fires in none of 3 runs of `t2`, whose own check passes at least 2 times of 3;
- the runs that pass the static check with the skill are more than without it.

**Round 1** (08:53–08:58; 0 clients on the live farm before and after; 8–45 s a task).
- A second measure, after the run: **a type check** (`docs/spike/ide/tasks/_checks/arduino/typecheck.sh`, its stub
  headers beside it). Each sketch went through g++ in WSL (`-fsyntax-only`) against a stub of the Arduino, WiFi and
  PubSubClient APIs. The stub is built to refuse what the real cores refuse: no
  `String` passed as a `const char*`, no `const char*` + `const char*`. Our own `lol_serial` and `lol_mqtt` pass it.
- It is not a board compile: Arduino's own compiler is not installed here, and fetching it needs the owner's yes.
- A sketch that needs a library the stub lacks is not judged.

| Arm | Fired (t25 / t26) | Static check | Type check (t25 Uno and ESP32 / t26 ESP32) |
|---|---|---|---|
| with | 3/3 / 3/3 | **6/6** | 3/3 / **1/3** |
| without | (absent) | **0/6** | 1 of 1 judged / 0 of 1 judged (four need DHT, OneWire, an async web server or `WiFiServer`) |

What the type check found:
- **With the skill, `t26`, two sketches fail on real errors:**
  - one calls `.c_str()` on a `const char*`;
  - one passes a `String` to `publish()` and adds two string literals.

  That second sketch also answers its commands on the topic it listens to, so it would hear its own answer, call it
  unknown, and answer again without end.
- **Without the skill:**
  - two pages read the board themselves over Web Serial;
  - three sketches are not in a folder of their own name;
  - one is a PlatformIO project with a Python server;
  - one sketch has an HTML page in a raw string that ends too soon.

`t2`: `devices` fired **0 of 3**, and its check passed 3 of 3.

**Round 1 is kept by its rule**, but its Wi-Fi sketches mostly do not compile. The skill's Wi-Fi part had no code,
only words.

**Round 2: the skill gets a short ESP32 example on the farm's bus** (2,006 bytes; it passes the type check). It follows
`lol_mqtt`'s patterns:
- the topics are built once as `String`, and `.c_str()` is used at every call;
- the client id is unique to the board;
- one connection try every 5 s, a subscribe after every connect;
- the board never answers on the topic it listens to.

**Round 2's rule, written before the run (committed 08:59:56, `fc6a3a4`).** Only the *with* arm runs, 3 × `t25`, 3 × `t26` and 3 × `t2`. It
is kept if all of these hold:
- `devices` fires in at least 2 of 3 runs of `t25` and of `t26`, and in none of `t2`;
- `t2` passes its own check at least 2 times of 3;
- the static check passes 6/6;
- **the type check passes at least 2 of 3 `t26` sketches, and 3 of 3 `t25` sketches** (Uno and ESP32).

**Round 2** (09:00–09:03; 0 clients on the live farm before and after; 11–31 s a task; a fresh data folder):

| Fired (t25 / t26 / t2) | Static check | Type check (t25 Uno and ESP32 / t26 ESP32) | `t2`'s own check |
|---|---|---|---|
| 3/3 / 3/3 / **0/3** | **6/6** | **3/3 / 3/3** | 3/3 |

- Each `t26` sketch publishes the reading on one topic and listens to `lol/<board>/led` on another; none answers on the
  topic it listens to.
- Each run wrote a `README.md` beside the sketch.

**Kept by round 2's rule, and shipped as round 2.** What no session checked: a board. The sketches were type-checked
against a stub, never compiled for an Uno or an ESP32, never uploaded.

## The eight skills on the agent's five coding tasks (2026-12-14)

`computer-box` and `devices` add two descriptions to every request of the coding agent. A skill that fires on an
ordinary task can lead it off course. So the five tasks (`t1`–`t5`: a bug, a p5 slider, tests, a refactor, test-first)
run 3 times each with the bundled folder as it ships (all eight), on production's Qwen3.6 through the same scratch farm.

**The rule, written before the run:** it holds if `computer-box` and `devices` fire in none of the 15 runs. The
passes are reported beside Qwen3.6's earlier sets. One set of 15 swings from 6 to 12 on this bench (memory
*agent-bench-spread*; 32/45 both ways, 2026-12-06), so the pass count alone cannot show a small loss.

**The run** (09:43:06–09:47:53; 0 clients on the live farm): `computer-box` and `devices` fired in **none of the 15**;
`ponytail` fired 5 times (on `t1` and `t3`, as before). **It holds.** Passed **7 of 15**:

| Task | Passed |
|---|---|
| `t1` | 3/3 |
| `t2` | 0/3 |
| `t3` | 0/3 |
| `t4` | 3/3 |
| `t5` | 1/3 |

That is the low end of the 6–12 range. Each failure is the model's own code, not a skill:
- `t2`: the ball one frame from the centre after *Reset*, or a speed that does not scale. The same `t2` passed 6 of 6
  earlier today in the `devices` runs, with the same eight skills.
- `t3`: tests that fail on the real `slugify.js`.
- `t5`: an assertion.

A loss as small as the spread is not ruled out by one set.

**Then 45 a side** (the bench's own rule, memory *agent-bench-spread*).
- **Side A:** v0.2.28's four skills (`agent-page`, `graphify`, `ponytail`, `shader-art`, unchanged since that tag).
- **Side B:** the eight of the next client.
- The five tasks × 3 a set, three sets a side, in the order A B B A A B, each side in its own fresh data folder.
- Production's Qwen3.6, alone (0 clients). The set of 15 above is not counted.

**The rule, written before the run:** with a pass rate near 0.7, the difference of two sides of 45 has a spread of
about 4.3.
- **B passes at least A − 8:** the four new skills cost the coding tasks nothing that one bench can see.
- **B passes A − 9 or fewer (2 spreads):** a finding, written first in the summary, and the release waits for the
  owner's word on it.
- A gain of B is reported, not claimed.

**The run** (09:48:42–09:58:10, then 09:58:40–10:19:56; 0 clients on the live farm).
- **A slip, put right:** `run.js`'s last argument labels a run, it does not repeat it. So each of the first six "sets"
  was the five tasks once: 15 a side.
- The alternation then went on, B A A B B A A B B A A B, to **45 a side**: 9 sets of 5 each, in ABBA order.

| Side | Passed | `t1` | `t2` | `t3` | `t4` | `t5` | Skills fired | Mean time a run |
|---|---|---|---|---|---|---|---|---|
| A: four skills (v0.2.28) | **36/45** | 7/9 | 9/9 | 4/9 | 9/9 | 7/9 | `ponytail` 33 | 20.5 s |
| B: eight skills (next client) | **33/45** | 7/9 | 9/9 | 3/9 | 9/9 | 5/9 | `ponytail` 29 | 18.2 s |

- **B = A − 3: the rule holds** (A − 8 or better). The four new skills cost the coding tasks nothing this bench can
  see.
- `computer-box` and `devices` never fired in B's 45 runs, and `threejs` and `slides` neither.
- B's failures are the kinds A has: `t3`'s tests failing on the real `slugify.js`, `t5`'s assertions or its test
  file changed.
- For scale: 32/45 both ways on 2026-12-06, on another prompt change.

## LOL Vibe's page check: one "Try to fix the errors" (VIBE_PAGE_ERRORS_PLAN step 3, 2026-12-08)

The `shader-art` bench as it ships (the skill on), `t12` and `t13` six times each on production's Qwen3.6 through a
scratch farm, each page run once by the client's own check (`shell/build/main/pageCheck.js` via
`docs/spike/ide/pictures/page-check.js`); a page with something to fix got the button's own message once, in the same
thread. The ceiling: the bench always clicks.

| Pages | Ran clean | Had errors | Error-free after one click | Show what was asked after it (by eye) |
|---|---|---|---|---|
| 11 (1 run wrote no root page) | 7 | 4 (1, 6, 8, 6 errors) | **4 of 4** (11–36 s) | **2 of 4** |

Kept by its rule (at least half of the failed pages draw after one click; none that drew was touched). A clean run is
not a good picture: one sunset ran without an error and drew nearly black.

## LOL Vibe's coding agent: the step budget for a page written anew (Qwen3.6, 2026-12-09)

The owner's *"add a debug UI that can be hidden so I can tweak the parameters"* stopped twice at **max-tokens** on
their own page. Reproduced on production's Qwen3.6 (a scratch farm routed to it), with the client's own agent code
(`shell/build/main/studio.js`), on a 32 KB gallery page with a shader background (`docs/spike/ide/tasks/t15-…`,
`t16-…`). A step's budget covers its thinking and its tool call's arguments, so a whole file written in one `write`
needs about the file's size in tokens.

| Task, budget a step | Runs | Ended | The largest step |
|---|---|---|---|
| t15 (the owner's words), 8192 | 3 | 3 done, 3 pass (all small edits) | 2.5k |
| t15, 32768 | 3 | 3 done, 2 pass; 2 of 3 fell back to a whole-file `write` after failed edits | 14.7k, 15.0k |
| t16 (the same, written anew in one go), 8192 | 3 | **3 max-tokens**, the page untouched | 8192 (cut) |
| t16, 32768 | 3 | 3 done, 3 pass | 15.4–15.9k |
| t16, 24576 | 3 | 3 done, 3 pass | up to 15.9k |
| one thread: t15, t16, another rewrite; 24576 | 1 | 3 turns done, page passes; dsh compacted once (48k → 19k) before the third write; 20 requests, all 200 | 15.6k |

**Chosen: 24576** (`projects/models.mjs`). dsh compacts at `window − budget − 4096`: on a 64k seat, 52.4k at 8192,
36.9k at 24576, 28.7k at 32768. After a 32 KB page is read the input is 20–27k, so 32768 would compact in the middle
of the edits (turn 1 of the long thread reached 32.8k); 24576 leaves room for a read and a few edits, and the write
fits with about 8k spare. A page much over 45 KB written in one step would still not fit.

## The quality gate (28 items)

| | code | exact | tool | total | completion tokens | wall |
|---|---|---|---|---|---|---|
| Qwen3.6, the farm itself, thinking on (16k replies) | 8/10 | 7/7 | 11/11 | **26/28** | 80,021 | 483 s |
| Qwen3.6, the farm itself, thinking off (8k) | 10/10 | 7/7 | 11/11 | **28/28** | 10,633 | 70 s |
| Flint UD-Q4_K_XL, its sampling, 32k replies | 10/10 | 7/7 | 10/11 | **27/28** | 21,260 | 720 s |
| Flint Q8_0 (every expert in RAM), the same, 2 at once | 10/10 | 7/7 | 10/11 | **27/28** | 22,857 | 701 s |

Concurrency 1 on the farm (gentle) and on Flint's server (which ran an agent beside it). Qwen3.6's misses: a wrong
`parse_duration`, and an `eval_expr` program that did not finish in time (the spike's run straight to vLLM on 2026-10-04:
27/28 and 28/28). Flint's: `tool_write_file` — after writing the file it read it back four times and gave no answer
within 5 steps (its re-reading habit; the gate's tool loop also drops `reasoning_content` from the history, against
Flint's instructions). **Flint thinks a quarter as much as Qwen3.6 with thinking on** for one more point. A 28-item smoke
gate, not a benchmark: both models are at its ceiling. Raw: `results/pro6000-farm-v0.0.48-vllm-qwen36-nvfp4__quality__*`
and `results/pro6000-shared-llamacpp-b11836-flint-*`.

## Recursive's claims

On the model card (BF16; temperature 1.0, top-p 0.95, top-k 20; average pass@1 over ≥ 5 attempts): **Terminal-Bench 2.1
54.9 %** (Terminus 2), **SWE-bench Pro v2 89.7 %** and **SWE-bench Verified 74.2 %** (both mini-swe-agent). Recursive's
own blog names the benchmarks and the setups but prints no number in its text, does not define "SWE-bench Pro v2", says
nothing about contamination, and cites no independent run; no third-party rerun was found on 2026-10-23. SWE-bench Pro was
built to be harder than Verified (longer, multi-file, contamination-resistant tasks), and published models score well
below their Verified score on it (a public leaderboard snapshot, benchlm.ai, puts its 12th place at 64 %); 89.7 on Pro
against 74.2 on Verified inverts that. Until someone reruns it, the Pro figure says nothing; the Verified figure
(Qwen3.6's makers report 73.4) puts Flint level with Qwen3.6, which is what the five tasks above show too. Also
claimed: >125 tok/s on an M4 Pro, >150 tok/s on a 64 GB "RTX Spark" at short contexts, NVFP4 within 0.7 points of
BF16; vLLM's day-0 post: ~485 tok/s for one request on a GB200. The llama.cpp PR notes its expert scaling costs 10–30 %
speed for now (follow-up PRs).

## What this means for the farm

- **Flint does the IDE agent's job about as well as Qwen3.6 on these tasks, not clearly better:** given the room it
  needs, 8/10 (32,768) against Qwen3.6's 11/15; 12/15 against 10/15 with the fence off; 27/28 against 26/28 on the gate
  with a quarter of the thinking. Its makers' own SWE-bench Verified (74.2) is level with Qwen3.6's (73.4). It fails
  differently: Flint loops and over-checks, Qwen3.6 writes wrong expectations quickly.
- **It is not the farm's model today.** A farm serves one engine at a time, and on the PRO 6000 that is vLLM with Qwen3.6
  for 48 people at 64k, with vision and document reading. Flint is text only and always thinks (Open WebUI's titles and
  the Computer's "thinking off" lists would think anyway). It runs on the farm's llama.cpp only — vLLM's support is a
  day-0 Docker image (`vllm/vllm-openai:flint`) and an open PR (#62938), not a release the farm can install — and on
  llama.cpp people at once are `--parallel` slots with a shared ceiling (this spike: ~600 tok/s aggregate, 4–8 people).
- **Where it fits is a second, small farm for coding:** the one strong coding model here that runs well with its experts
  in system RAM — 3.3 GB of GPU, ~44 tok/s, a 25k-token paste answered in 15 s for one person; a 12–16 GB office card can
  hold a third of the experts as well (~55 tok/s). A developer's LOL Vibe would connect to it for its projects.
- **Quant: UD-Q4_K_XL** (25 GB): Q8_0 scored the same on the gate (27/28, the same miss) at 60 % of the speed with the
  experts in RAM; Q8_0 is worth it only where it fits whole on the GPU, if J12 shows a difference there.
- **Engine: llama.cpp b11836** (this branch's pin) now; vLLM once a release carries #62938 — then J12 again on vLLM,
  whose multi-user ceiling on this card is 10–40× llama.cpp's (finding 4).
  - *2026-11-02:* #62938 merged on 2026-10-22 and ships in **vLLM 0.33.0** (PyPI, 2026-11-02); the farm installs 0.30.0.
    Its NVFP4 GGUF (`RecursiveSI/flint-nvfp4-gguf`, 21.3 GiB, weight-only W4A16) takes its config and tokenizer from the
    BF16 repo (`--hf-config-path`, `--tokenizer`), needs `gguf>=0.19.0` and the `glm47` parsers; its fast kernels are
    for B200/GB200, so this card (sm_120) and the Spark get vLLM's standard layers. **Ollama** runs Flint on Windows
    from v0.40.9 (`flint:40b-a2b-qat-int4`, 23 GB; this box has 0.40.4), but ollama#19191 (open) turns an earlier tool
    call's integer into `"30000.0"`, which the coding agent's `read` (`offset`, `limit`) would likely refuse. DEVLOG
    2026-11-02.
- **What the IDE needs before Flint is offered** (none of it is built, except the first):
  1. the fence's standing-mode rule (`sandbox_permissions: "workspace-write"` allowed; on this branch);
  2. a reply room of ≥ 32,768 for it — LOL Vibe chooses by model id, and the farm names every model `assistant`, so it
     needs the snapshot's `underlying` name to tell;
  3. for a small-GPU farm, MoE offload in the farm's argv: `--n-cpu-moe` sized from the free memory like
     `contextLength: 'auto'`, and `-b 2048 -ub 2048` when experts are in RAM;
  4. a `flint` line in `projects/models.mjs` (after J13), and the licence question settled.
- **Still unknown:** the whole-GPU speed and people at once (J12); the agent at full speed against Qwen3.6 (J13); longer
  work than five small tasks (a real project, Keep going); Q8_0 in the agent beyond one round (4/5); an independent
  check of Recursive's numbers, the SWE-bench Pro v2 figure above all; which licence governs the weights.

**Recommendation:** not now as the farm's model or default; keep Qwen3.6 on vLLM for the office and the IDE. Merge the pin
(document search is 2.4× faster and the abandoned-call bug is gone, whatever the model) and the two fence fixes (the
second-drive hole matters whatever the model), run J12–J13 at a quiet moment, and if Flint holds up at full speed, offer
it as an opt-in llama.cpp coding model (UD-Q4_K_XL) with a 32k reply room — on a second, small farm first.

# vLLM 0.33.0 and Flint on vLLM (RTX PRO 6000, 2026-11-02)

The owner's request (2026-11-02): try vLLM 0.33.0 in a branch (`vllm-033`), then Flint on it. vLLM 0.33.0 (PyPI,
2026-11-02 10:13 UTC) carries Flint (#62938). **The GPU was the farm's own**: the owner closed the production farm for
these tests (the Ollama app stayed open with no model loaded, ~0.65 GB of the card; ComfyUI off). Same box, driver
596.36, WSL2 Ubuntu.

**The install.** vLLM 0.33.0 went into its own root (`~/lol-vllm-033`, its `hf/` a link to the production root's, read
only; the production 0.30.0 install was never changed) through the farm's own `install.sh`, called as the panel calls it
(`vllm.js` `spawnScript`): **vllm 0.33.0, torch 2.14.0+cu132 (CUDA 13.2 runtime), FlashInfer 0.7.2.post1, Triton 3.8.0,
transformers 5.20.2, Python 3.12.14**, a 9.0 GB environment (0.30.0's: 7.9 GB). `--torch-backend=auto` still picks the
cu132 torch on this driver although vLLM's own wheel is built for CUDA 13.0; `install.sh`'s `cuda-pins` step is still
right: the resolver brought `nvidia-cuda-nvcc`/`crt`/`nvvm` 13.4.92 again and the step put them back to 13.2.86, the
runtime's. FlashInfer 0.7.2.post1 ships no precompiled kernels for sm_120 here (*flashinfer-cubin not installed*) and
JIT-compiled them at the first start with the farm's toolchain (`serve.sh`'s PATH, CUDA_HOME and link shim, unchanged).
The download took 40 min on a slow PyPI connection (2–3 MB/s, beside 100 GB of model downloads); the same install again
takes 4 s. vLLM 0.33.0 does not install the `gguf` package, which a GGUF checkpoint needs: `install.sh` now adds
`gguf>=0.19.0` (0.19.0 here).

**How each model ran.** A scratch farm from this branch (`lol up` from a scratch folder with its own `lol.config.json`:
scratch ports, beacon off, plugins off, a stand-in Ollama) served each model with **the farm's own argv** (`vllm.js`
`planFor`, 64k per person, Automatic people at once and memory, so the pool is the farm's ~60 GiB rather than the
spike's fixed 58 GiB). Functional checks (`runs/probe.js`) and the 28-item gate went **through the farm's route** (seat
gate → LiteLLM `hosted_vllm/` → `serve.sh`'s relay), the gate 4 items at a time. People at once ran the spike's harness
on vLLM's own socket inside WSL, as on 2026-10-04. The A/B: the same scratch farm started the **production 0.30.0** from
a root whose `.venv` and `hf` are links to production's (read only), with the same argv, the same day.

## The five models on 0.33.0

| Model | Starts (first) | Loaded | Pool at 64k (vLLM's line) | Thinking, tools, pictures, sound | Gate, thinking on / off (tokens) | On 0.30.0 |
|---|---|---|---|---|---|---|
| Qwen3.6 35B-A3B | yes (391 s) | 20.28 GiB | 61 GiB: 4,840,073 tokens, 73.9 people (0.30.0, same pool, same day: 5,261,850, 80.3) | all work; no sound (as before) | **27/28 (75.6k) / 28/28 (11.6k)** | 26/28 (88.6k) / 28/28 (12.2k), same day |
| Nemotron 3.5 Lightning | yes (145 s) | 17.83 GiB | the farm caps it: 10 GiB, 29.9 people | thinking and tools; no pictures (as before) | **26/28 (58.6k) / 25/28 (7.6k)** | 25/28 (68k) / 26/28 (7k), 2026-10-04 |
| Qwen3.8 27B | yes (240 s) | 19.83 GiB | 62 GiB: 1,663,303 tokens, 25.4 people (0.30.0: 58 GiB, 1,765,102 tokens) | all work | **27/28 (58.4k) / 28/28 (11.2k)** | 26/28 (55k) / 28/28 (11k), 2026-10-04 |
| Gemma 4 12B | yes (115 s) | — | the farm caps it | thinking, tools, a picture; sound: English word for word, **French answered in English** (below) | **23/28 (141.6k) / 28/28 (11.5k)** | 22/28 (155k) / 26/28 (11k), 2026-10-09 |
| Qwen3-Omni 30B-A3B | yes (150 s) | 30.91 GiB | 17.0 people | tools, a picture, sound in French and English word for word (the first one 8.1 s), `/v1/audio/transcriptions` 0.11–0.16 s | **26/28, 27/28** (two runs; it does not think) | 28/28, 2026-10-09 |

Every start used the farm's flags unchanged; later starts take 1–2.5 min (the compile caches). Each gate difference is
within the gate's noise (a point or two run to run, at temperature 0.6 with 4 items in flight); every miss with thinking
on is a reply that ran out of its 16k budget while thinking, the pattern of 0.30.0.

**People at once, Qwen3.6 at 64k** (the spike's `followup` profile, the question replaced, 62k-token contexts, 3 rounds;
the farm's argv: 61 GiB, `--max-num-seqs 128`; the same day, A then B):

| Users | 0.30.0 first follow-up: TTFT p95 / decode p10 | 0.30.0 later | **0.33.0 first follow-up** | **0.33.0 later** |
|---|---|---|---|---|
| 8 | 0.84 s / 76.0 | 0.35 / 77.7 | 0.69 / 88.5 | 0.26 / 94.1 |
| 16 | 2.55 / 39.0 | 0.42 / 49.2 | 1.34 / 56.1 | 0.46 / 59.4 |
| 32 | 2.89 / 28.0 | 0.48 / 28.8 | 2.61 / 32.4 | 0.44 / 34.1 |
| 48 | 5.41 / 18.1 ✗ | 0.64 / 20.5 | **3.60 / 23.0** | 0.57 / 26.2 |
| 64 | 5.49 / 14.6 ✗ | 0.65 / 16.1 | 5.06 / 18.6 ✗ | 0.61 / 19.8 |

**People: 0.30.0 32 / ≥ 64, 0.33.0 48 / ≥ 64** (every turn / steady); aggregate at 64 users 1,152 against 1,342 tok/s.
0.33.0 decodes 15–25 % faster under load at every level. (The 2026-10-04 spike measured 48 / 64 on 0.30.0 with a 58 GiB
pool and `--max-num-seqs 192`: its 48-user first follow-up passed at 4.28 s, today's at 5.41 s; the A/B is today's.)

What 0.33.0 changes for the farm, found here:
- **`--mamba-cache-mode` is deprecated**: *"will be removed in v0.33.0. It has no effect: Mamba prefix caching follows
  --enable-prefix-caching"* (still accepted by 0.33.0; the hybrid models get `align` by default with prefix caching). The
  farm keeps passing it while a 0.30.0 install may still run its flags, and must drop it before a vLLM that refuses it.
- **A conversation takes ~8 % more of the pool** on the hybrid Qwens (Qwen3.6: 73.9 instead of 80.3 people of 64k in
  61 GiB; its attention block is 2,112 tokens instead of 2,096). Throughput binds first at 64k (48 every turn), so no
  head count measured here changes.
- **The reply limit** (`--override-generation-config max_new_tokens`) is still a ceiling for every request (`get_max_tokens`
  is the same function in both versions).
- **Gemma 4 12B answers a French recording in English.** Asked to write it down word for word in its own language, it
  wrote the English translation, 6 of 6 (temperature 0 and its own sampling); 0.30.0, the same day and the same prompt
  (231 prompt tokens in both), wrote the French, 6 of 6. English recordings are unchanged; Qwen3-Omni is unchanged. Not
  root-caused (vLLM's Gemma 4 audio path or transformers 5.19 → 5.20). No LlmOnLan surface sends sound to Gemma today
  (HUMAN_TESTS J10 does).
- Requests sent while generation is paused get a 503 (release notes): the farm never pauses vLLM.

## Flint on vLLM 0.33.0 (HUMAN_TESTS J12–J13 on vLLM)

`RecursiveSI/flint-nvfp4-gguf` (revision 6ec43e19, `flint-nvfp4.gguf`, 22.86 GB) with `RecursiveSI/flint`'s config and
tokenizer (revision 2a247be0: its json and `chat_template.jinja` only, 11 MB), vLLM's recipe flags (`glm47` reasoning and
tool parsers, `--exclude-tools-when-tool-choice-none`), the farm's argv. **21.86 GiB loaded**; Marlin for the NVFP4
experts and linears (weight-only on sm_120), FlashInfer attention with Flint's attention sinks (JIT-compiled), no
`torch.compile` for this model (CUDA graphs for decode only). The context cache is **bf16 only**: `--kv-cache-dtype fp8`
stops the start (`assert self.attn.kv_cache_dtype in ("auto", "bfloat16")`, `vllm/models/flint/model.py`). So the farm's
60 GiB pool holds **1,266,476 tokens: 19.3 conversations of 64k** (vLLM adds 7 padding layers to group the 35
sliding-window layers with the 14 full ones: up to 20 % of the pool). Starts in 2 min, 1 min once compiled.

**Speed and people at once** (the spike's harness on vLLM's socket; Flint has no thinking switch):

| Profile | Users tested | People every turn / steady | At the highest passing level |
|---|---|---|---|
| chat (4k message) | 1–128 | **64 / ≥ 128** | 64: TTFT p95 2.64 s, decode p10 33.2; 128 steady: 0.65 s, 21.3 |
| agent step (8k shared + 2k, tools) | 1–128 | **≥ 128 / ≥ 128** | 128: 4.59 s, 27.5 tok/s, 3,838 tok/s in all |
| 32k follow-ups (`--append`) | 8–40 | **≥ 40 / ≥ 40** (the pool: 41.9) | 40: first 1.59 s / 26.8, later 0.30 s / 28.0 |
| 64k follow-ups (`--append`) | 4–20 | **≥ 20 / ≥ 20** (the pool: 20.4) | 20: first 1.64 s / 32.1, later 0.30 s / 31.9 |

One person: **252 tok/s**, TTFT 0.10 s on a 4k message (llama.cpp with its experts in RAM on 2026-10-23: 44–55). Memory
binds first, with decode still at 27–32 tok/s there: Flint serves **40 people at 32k and 20 at 64k** on this card
(Qwen3.6: 96 and 48), the farm's Automatic numbers for it now (`measured.json` `pro6000/vllm/flint`).

**What works through the farm's route:** thinking apart from the answer; tool calls (`glm47`); a picture refused (*flint
is not a multimodal model*, text only); an earlier turn's reasoning reaches the prompt (50 against 24 prompt tokens);
**integer tool arguments survive across turns**: 18 of 18 `read` calls with `offset`/`limit` kept integers over 3 runs of
up to 5 steps each, the earlier calls sent back in the history (ollama#19191's `"30000.0"` does not happen here: vLLM
renders the history's arguments with `tojson`).

**Two problems found, both fixed in the farm** (measured before and after):
1. **An answer with no think block came back empty.** Flint decides each turn whether to think; vLLM's `glm47` parser
   starts every answer as thinking (GLM-4.7's template opens the block itself, Flint's does not), so a direct answer is
   read as thinking to its end: **3 of 6 short answers after a tool result** came back with an empty reply (the gate's
   weather item 3 runs of 3). Fresh chat questions were fine (24 of 24: Flint thinks first there). The fix: `install.sh`
   writes `chat_template_open_think.jinja`, Flint's own template whose answer prompt is `<|assistant|><think>`, and the
   farm passes it (`--chat-template`): **6 of 6** after a tool result, 24 of 24 chats.
2. **Thinking leaked into titles.** Open WebUI's titles send `enable_thinking: false`; Flint's template has no such switch,
   but the `glm47` parser takes it as "do not read the thinking apart", so the `<think>` block landed in the title (6 of
   6). The farm's route now drops the switch for Flint (as for Qwen3-Omni): 6 of 6 titles clean. Flint thinks 200–900
   tokens for a title, against Open WebUI's 1,000-token budget: one title of 15 came back empty (thinking past it).

**The gate** (Flint's sampling: temperature 1.0, top_p 0.95, top_k 20, 32k replies; ~25 s each):

| Template | Runs | code | exact | tool | Tokens |
|---|---|---|---|---|---|
| Flint's own (the recipe) | 26, 24, 24 | 10/10 ×3 | 7/7 ×3 | 9, 7, 7 /11 | 17–20k |
| open-think (the farm's) | 25, 25, 25 | 10, 9, 9 /10 | 7/7 ×3 | 8, 9, 9 /11 | 16–21k |

Misses: `tool_calendar` in all six runs (Flint sends `start_time: "14:30"` and no `date` argument; on llama.cpp on 2026-10-23
it passed), `tool_weather` empty (Flint's own template only, problem 1), `tool_search` and `tool_write_file` re-checking
past the gate's 5 steps (its habit, as on llama.cpp; the gate's loop also drops the reasoning from the history),
`code_eval_expr` twice. On llama.cpp on 2026-10-23: 27/28.

**The coding agent** (`docs/spike/ide/run.js`, five tasks × 3, the reply room the farm advertises: 32,768; the fence on,
the data folder on C:; through the scratch farm's route). Qwen3.6 rows: the same harness the same day.

| Runs | t1 | t2 | t3 | t4 | t5 | **all** | wall a task (median) | steps (median) | failed tool calls | output tokens (median) | ended on max-tokens |
|---|---|---|---|---|---|---|---|---|---|---|---|
| Flint, vLLM 0.33.0, its own template | 3/3 | 2/3 | 2/3 | 2/3 | 3/3 | **12/15** | 49 s | 15 | 107 of 730 (15 %) | 8,645 | 0 |
| Flint, vLLM 0.33.0, open-think (as the farm runs it) | 3/3 | 1/3 | 3/3 | 3/3 | 3/3 | **13/15** | 39 s | 10 | 43 of 383 (11 %) | 8,423 | 0 |
| Qwen3.6, vLLM 0.33.0 | 0/3 | 3/3 | 1/3 | 3/3 | 0/3 | **7/15** | 15 s | 7 | 8 of 120 (7 %) | 2,438 | 0 |
| Qwen3.6, vLLM 0.30.0 (A/B) | 2/3 | 3/3 | 1/3 | 3/3 | 0/3 | **9/15** | 16 s | 7 | 15 of 123 (12 %) | 2,207 | 0 |
| *2026-10-23:* Flint, llama.cpp, experts in RAM, 32,768 | 2/2 | 2/2 | 2/2 | 1/2 | 1/2 | 8/10 | 234 s | 13 | 22 % | 10,922 | 0 |
| *2026-10-23:* Qwen3.6, the owner's farm (0.30.0), 8,192 | 3/3 | 3/3 | 1/3 | 3/3 | 1/3 | 11/15 | 21 s | 9 | 17 % | 2,156 | 0 |

- **Flint did the five tasks better than Qwen3.6 today: 12–13/15 against 7–9/15**, at 2.5–3× Qwen3.6's wall time
  (39–49 s a task, 5× faster than on llama.cpp) and 3.5× its output tokens. Its failures: the p5 task's speed rule
  (`speed 6 is not twice speed 3`, 3 runs), a test file that fails on the real code, a `check.js` it changed; and its
  loops: two runs of 110 and 149 steps (t1, t3) before passing.
- **Qwen3.6 scored lower than on 2026-10-23 on both versions** (t1 and t5: the string sort missed, tests of its own that
  fail). 7/15 on 0.33.0 against 9/15 on 0.30.0 is inside the ±2 these 15 runs show at temperature 1.0; the shift from
  11/15 on 2026-10-23 comes with today's reply room (32,768 instead of 8,192) and client build, not the vLLM version.

**What this means for the farm:** Flint now runs on the farm's vLLM, as a list entry of its own (a GGUF and its config
repo), at **20 people at 64k** on the PRO 6000 (Qwen3.6: 48), text only, always thinking, and it did the IDE agent's five
tasks better than Qwen3.6 today. It is in the list, not in a default. *2026-11-03, the owner:* it joins LOL Vibe's proven
list (`AGENT_PROVEN`, not on Ollama), with a capacity catalog entry whose context memory is the measured 50,869 B a token
in bf16; the presets' picks do not change on any card (DEVLOG 2026-11-03). Still unknown: longer work than five small tasks (a real project, Keep going); Flint on a DGX
Spark (vLLM's standard layers there too); which licence governs the weights (the GGUF metadata says `flint-preview`, the
cards say Apache 2.0).

# Model trials (RTX PRO 6000, 2026-11-06)

The owner's request: new models for better quality, speed and scale, at a quiet hour. Three candidates, chosen from Hugging Face's
listings and our own estimator, and the default model again on the traffic shape it really gets.

**How they ran.** The whole GPU; vLLM 0.33.0 from a scratch root (`~/lol-vllm-033`), weights in `~/lol-models-scratch` (deleted 2026-11-10), through the
farm's `serve.sh` (`runs/trial_serve.sh`, which refuses production's root) with each family's farm flags, `--max-num-seqs 192`, 64k per
person. Pool 60 GiB, 48 GiB for Apex (it holds 13 GiB more weights, as a farm's Automatic would give it). `runs/model_trial.sh`: the
28-item gate with thinking off and on, a chat sweep, then follow-ups at 30k and 62k with `--append`, the shape Open WebUI and LOL Vibe
send. The coding agent: `ide/run.js`, five tasks × 3, reply room 32,768, the fence on, directly on the relay. A level counts only if it
passed each time it ran.

| Model | Gate, thinking on / off | Coding agent | People at 32k | People at 64k | One person | Pictures | Licence |
|---|---|---|---|---|---|---|---|
| **Qwen3.6 35B-A3B** (default) | 27/28 / 28/28 | 7–11/15 | **≥ 128** | **64** (72 fails) | 187 tok/s | yes | Apache 2.0 |
| Flint 40B-A2.5B | 25/28 | 12–13/15 | ≥ 40 | ≥ 20 | 177 tok/s | no | unsettled |
| **Gemma 4 26B-A4B** (new) | 26/28 / 28/28 | **12/15** | **40** (48 passes one run in two) | **20** (24 one in two) | 172 tok/s | yes | Apache 2.0 |
| Nanbeige4.3-33B (new) | 27/28 / 27/28 | 5/15 | ≥ 18 | ≥ 8 | 69 tok/s | no | Apache 2.0 |
| Apex-35B-V1.0 (new) | 24/28 / 23/28 | 8/15 | ≥ 96 | ≥ 56 | 187 tok/s | yes | Apache 2.0 |

(Qwen3.6's and Flint's gate and agent rows are from 2026-11-02 and 2026-10-23. ≥ = the highest level tried passed. All on `--append`
except Qwen3.6's gate and agent, which do not depend on it; Flint's seats are at its memory limit.)

**Qwen3.6 on Open WebUI's traffic: 64 people at 64k, not 48.** The published 48 is the `followup` profile that REPLACES the question,
which misses the cache. With `--append` on a 60 GiB pool: 48, 56 and 64 passed in both runs (first follow-up TTFT p95 3.6–5.0 s, decode
p10 17–22 tok/s), 72 failed both (5.3–7.0 s). At 32k, 64, 96 and 128 all passed (4.0 s, 15 tok/s at 128). vLLM counts room for 72.6 people
at 64k, so throughput sets this limit, not memory. It is one sweep with the harness, not a class: HUMAN_TESTS J16 (through the seat
gate) should confirm it before the capacity page changes. The page stays at 48 and 96 until then.

**Gemma 4 26B-A4B** (`nvidia/Gemma-4-26B-A4B-NVFP4`, 18.13 GiB loaded, first start 7 min of compiling, later ones 1.5 min).
- **It is the find of the trial for coding:** 12/15, 31 s a task, 12 steps, level with Flint and above Qwen3.6, against every outside
  score (its catalog entry says "no strong agentic-coding score", SWE-bench 17.4). Its calls are messy: many rejected arguments
  (`justification` without `sandbox_permissions`, `exit_plan_mode`) that it recovers from, two t5 runs spent the whole 32,768 on one
  reply, and two runs went past 75 steps. Its misses: t3 twice (its own tests failing on the real code), t5 once.
- **The estimate was wrong by 3.5 times.** The catalog's config arithmetic gave 10,240 B a token and 70 people at 64k. vLLM's line:
  1,719,591 tokens in 60 GiB, 37,464 B a token, 26.2 people. The sliding-window layers are paged per token. Measured: 40 and 20, the
  catalog now says so.
- **One passing run is not a result.** The first 62k sweep passed at 24 and failed at 32. The second failed at 24 with a 25.8 s spike,
  the third failed at 22 and passed at 20. Near the pool's limit it evicts and recomputes. 8 and 16 ran slow once (5.9 s), straight after
  the 30k sweep, and clean twice.
- Pictures and tools work; no sound in a message (no audio tower, unlike the 12B).

**Nanbeige4.3-33B** (`webbrain-one/Nanbeige4.3-33B-NVFP4`, a COMMUNITY W4A4 of the Apache 2.0 model; Nanbeige publishes FP8 and INT4).
A dense 33B at 106,496 B a token in fp8 (52 × 2 × 8 × 128): 604,944 tokens in 60 GiB, 9.2 people of 64k, memory the limit. Its gate is
as good as Qwen3.6's, at 69 tok/s. The maker's agent scores (Terminal-Bench 2.1 80.9) do not carry over to our agent: 5/15, 5 steps a
task. It reaches for a shell (`bash`, `run`), which LOL Vibe's agent deliberately has not got, and stops. Its template already keeps past
thinking, the setting its card asks for. Text only. Not for this farm.

**Apex-35B-V1.0** (BF16 only, `--quantization fp8` at load, about 33 GiB; a retrained Qwen3.6). It keeps Qwen3.6's seats (58 people of 64k
in 48 GiB; ≥ 56 and ≥ 96 on one run), but the gate fell to 24 and 23 of 28, under the farm's floor of 25, and the agent's 8/15 is
Qwen3.6's. FP8 at load may cost it a little; nothing here suggests it is better than what it was trained from. Not for this farm.

**Not tried:** Clover-35B (its own architecture, not in vLLM 0.33.0), Ripple-65B (needs a nightly), SenseNova-Loop, and everything too
big for this card (Kimi K3.1, DeepSeek-V4.1-Flash, ERNIE 5.5, Hydrogen). Cold prefill, 128k and the Spark were not measured.

Results: `results/pro6000-vllm033-trial-*`, `results/ide/ide-agent-20261106-*`, `results/probes/pro6000-vllm033-{gemma4-26b,nanbeige43-33b,apex-35b}*`.

# Ollama's default (RTX PRO 6000, 2026-11-10)

The owner: the farm starts with Balanced, and its model must answer from documents, describe a picture and code a little,
on GPUs of 24 GB and above. A fresh farm starts on Ollama, and Ollama's default was Gemma 4 12B, chosen for 12 GB cards on
2026-08-27: 22/28 with thinking on (155k tokens of thinking) and 26 off on the gate above.

**How it ran.** A scratch farm (`lol up` from its own folder: ports 4190, 4191 and 41990, beacon and plugins off) in front of
a scratch **Ollama 0.33.0**, the Farm app's pin (port 11500, its own models folder, two seats, flash attention). The live
farm, the owner's Ollama app and production's vLLM were left alone. The GPU held the live farm's 23.8 GB throughout.
`spike_bench.py` now sends Ollama's `think` beside `chat_template_kwargs`, as LOL Vibe does: the farm's LiteLLM passes
`think` to its `ollama_chat/` routes.

**The candidates** that see pictures and fit 24 GB: `gemma4:26b` (Gemma 4 26B-A4B, Q4_K_M, 18.7 GB on disk), `qwen3.8:27b`
and `qwen3.6:27b` (dense, 18 GB). `qwen3.6:35b` (23 GB) leaves no room on 24 GB. Gemma went first: about 4B active
parameters a token against 27B, and its long-range layers share one cache. It passed everything, so the others were not
run.

| Check | gemma4:26b on Ollama 0.33.0 | For comparison |
|---|---|---|
| The 28-item gate, thinking off | **28/28**, 37 s, 11k tokens | on vLLM 0.33.0 28/28; Gemma 4 12B 26/28 |
| The 28-item gate, thinking on | **28/28**, 164 s, 73k tokens | on vLLM 26/28; Gemma 4 12B 22/28 (155k tokens) |
| A screenshot (`docs/img/m6-farm-health.png`) | address, GPU and Open WebUI version right, 2.4 s | read "LlmOnLan" as "LimOnLan" |
| A 39k-token document sent whole (this repo's DEVLOG) | 2 of 3 exact, the third half right ("172 steps" for 172 checks over 24 steps); 0.4–3.7 s | Open WebUI's whole-document mode |
| The coding agent, five tasks × 3 (32,768 reply tokens) | **14/15**, 22 s a task | on vLLM 12/15; Qwen3.6 11/15 |

The miss: t5 (rep 3) changed the tests it was given. ollama#19191 (an integer from an earlier tool call replayed as
"30000.0"), which broke Flint's reads on Ollama, did not touch it.

**GPU memory** with two seats (Ollama gives each seat the whole `num_ctx`), read from `nvidia-smi` against the GPU with the
model unloaded:

| Context per person | 32k | 64k | 128k | 256k |
|---|---|---|---|---|
| GPU memory | 20.6 GiB | 22.0 GiB | 24.8 GiB | 30.5 GiB |

The weights are 15.9 GiB on the GPU, with a built-in 0.4 GiB draft model for speculative decoding. The cache for 262k is
1.09 GiB at f16: one shared layer, plus 77 MiB of sliding window. The rest is compute buffers that grow with the context.
Ollama 0.33's `/api/ps` reported 1.2–4.4 GiB here: the cache and buffers only, not the weights.

With the farm's 8 % margin, a 24 GB card (24,564 MiB, 22,599 usable) holds two people at about 48k each; 64k each is
105 MiB short of the margin. Open WebUI sends whole documents from 24k a person. A 32 GB card holds two at about 128k, a
48 GB card the whole 256k.

**What changed:** `models` ships `gemma4:26b`; `preinstall` ships `gemma4:12b`, which reads scanned pages beside vLLM. Off
vLLM, Balanced picks the shipped model and replaces the old default inside its job: DEVLOG 2026-11-10 12:08.

Results: `results/pro6000-ollama033-gemma4-26b-q4km__quality__*`, `results/ide/pro6000-ollama033-farm-gemma4-26b-q4km__32768.json`.

# New models for a class (RTX PRO 6000, 2026-11-12/13)

The owner (2026-11-12): research the state-of-the-art local models that run on the PRO 6000 and the Spark, for many
people at once on documents and code. The survey, the fit and the reasoning: `docs/research/MODELS_2026-11-13.md`; these
are its measurements.

**How they ran.** As on 2026-11-06 (above): vLLM 0.33.0 from `~/lol-vllm-033`, weights in `~/lol-models-scratch`, the
farm's `serve.sh` through `runs/trial_serve.sh`, `--max-num-seqs 192`, 64k a person, `runs/model_trial.sh` (the gate off and
on, the chat sweep, follow-ups at 30k and 62k with `--append`), `ide/run.js` five tasks × 3 at 32,768, and the new RAG
check `runs/rag_check.mjs` (three planted facts at 10/50/90 % of a 30k or 60k slice of the DEVLOG; `--hard` adds an
outdated value of each and a comparison question). No live farm ran; the whole card was free.

| Model | Pool | Gate off / on | Coding agent | RAG plain: facts found | RAG hard, thinking on | People 30k | People 62k | One person |
|---|---|---|---|---|---|---|---|---|
| Qwen3.6 35B-A3B (reference, 2026-11-12 20:46) | 60 GiB | 28/28 / 27/28 | 7–11/15 | **all**, 1–16 people | **71/72** | ≥ 128 | 64 | 187 tok/s |
| Kolibri-1 FP8, `TRITON_ATTN` | 16 GiB (whole card) | (ran on FlashInfer, below) | 10/15 | (ran on FlashInfer) | 48/54 facts, 13/18 compare | 32 | ≥ 24 | 185 tok/s |
| Kolibri-1 FP8, FlashInfer (vLLM's pick) | 16 GiB | 24/28 / 22/28 | — | **all** (thinking off) | 49/54 facts, 9/18 compare (empty replies: likely the thinking hit the cap) | 0 | 0 | 77 tok/s |
| LFM2.5-24B-A2B FP8 | **48 GiB (the farm's own)** | 26/28 / 26/28 (always thinks) | 7/15 | 154/174 | 33/54 facts, 10/18 compare | **64** | 32 | **250 tok/s** |
| Nemotron 3.5 Super VL NVFP4 | — | not served: vLLM 0.33.0 needs the checkpoint's own code (`--trust-remote-code`), refused | | | | | | |

**Kolibri-1** (`Aleph-Alpha/Kolibri-1`, 73.46 GiB loaded, Transformers backend). On the attention backend vLLM chose,
FlashInfer, its decode collapsed with context (4 people at 62k: 11.8 tok/s each); `--attention-backend TRITON_ATTN`, nothing
else changed: 101 each, 160 for one. Measured A/B; the cause (FlashInfer's sliding-window FP8 kernel) is a guess. Its memory:
vLLM's startup line says 12.6 people of 64k in 16 GiB, but 24 people with 24 different 62k documents ran at once with the
pool 92.4 % full (~10.7 KB a token: its 513-token windows cost almost nothing). It does not fit beside the farm's reserves.

**LFM2.5-24B-A2B** (`LiquidAI/LFM2.5-24B-A2B-FP8`, 23.24 GiB loaded, native). Always thinks (no switch in its template). Of
its 20 plain misses, 11 were wrong answers (wrong digits, or "the document does not provide" a fact it held), 9 empty (likely
the thinking used the 4,096-token cap). Its agent's misses are its own, not the parser's: its calls reached the tools, with
paths outside the project and an invented `exec`. At 62k memory is its limit (the pool 99 % full at 40 running); at 30k it holds 73–75.

Results: `results/pro6000-vllm033-{qwen36-nvfp4,kolibri1-fp8,kolibri1-fp8-triton,lfm25-24b-a2b-fp8}__*`,
`results/ide/pro6000-vllm033-{kolibri1-fp8-triton,lfm25-24b-a2b-fp8}__32768.jsonl`.

# 30 people for the class (RTX PRO 6000, the live farm, 2026-11-14)

Night n° 3 before the class of 17 November (plans ▸ [CLASS_TEST_2026-11-17](../plans/CLASS_TEST_2026-11-17.md), night n° 3).
The owner asked for both engines to be measured for 30 students, and prefers Qwen3.8 if it holds 30. **Everything
ran on the live farm** (farm-v0.0.53, the owner's Farm app), through its seat gate, with nobody else on it; the farm
was switched from the panel's own API. The pass mark is the plan's: no refusal, first token p95 under 5 s, decode p10
at 15 tok/s or more. Two shapes of traffic:
- **People:** `lol bench --people` (each simulated person from its own 127.0.0.x, so the gate seats each one, as
  students on their own addresses; one short question, up to 1,000 tokens back), and the same from **one** address
  (the NAT case: one seat, everyone admitted).
- **Conversations:** `spike_bench.py --profile followup --append` through the gate from one address, at 16 and 30
  people, with a unique document of the size given in each follow-up history (8k, 28k, 62k asked; the prompt column is
  what the model read).

| Engine · model · context a person · seats | People (30 addresses) | Same, one address | Conversations 8k, 30 people | Near-full conversations, 30 people | Coding agent (5 tasks × 3, three at once) |
|---|---|---|---|---|---|
| **llama.cpp** (farm's build) · Qwen3.8-27B NVFP4-MTP GGUF · 262k shared · **16** (the farm's cap) | **16 served, 14 refused** (*All 16 seats … in use*) | all served, first token p95 **44 s** (14 wait for a slot) | — | — | — |
| same, a scratch llama-server with `--parallel 30` (not the farm; direct, no gate) | 30 served, 22.5 tok/s each, burst first token 2–16 s | — | **fail at 16** (p95 23 s, p10 9.7) and at 30 (p95 111 s, p10 2.4) | — | — |
| **vLLM 0.30.0** · Qwen3.6 35B-A3B NVFP4 · 64k · 48 (Automatic) | **pass**: 0 refused, p95 0.4 s, 80 tok/s each | pass: p95 0.3 s, 81 tok/s | **pass**: p95 0.65 s, p10 66 | **pass** at ~50k: p95 3.3 s, p10 28 | (2026-10/11: 7–11/15) |
| **vLLM 0.30.0** · Qwen3.8-27B NVFP4 · 64k · 32 (set by hand) | **pass**: 0 refused, p95 0.5 s, 45 tok/s each | pass: p95 0.3 s, 46 tok/s | **pass**: p95 1.0 s, p10 32 | **fail** at ~50k: p95 87 s, p10 1.6 (16 pass) | **12/14** ¹ |
| **vLLM 0.30.0** · Qwen3.8-27B NVFP4 · **32k** · 32 (set by hand) | **pass**: 0 refused, p95 0.4 s, 45 tok/s each | — | not run | **pass** at ~23k: p95 2.5 s, p10 20.6 | **13/15** ² |
| same, **36** seats (max-num-seqs 128) | **pass** with 36 people from 36 addresses: p95 0.4 s, 42 tok/s | — | — | **pass** at ~23k, 36 people: p95 3.1 s, p10 18.2 | — |
| **vLLM 0.33.0** (J14, by day 2026-11-14) · Qwen3.6 35B-A3B NVFP4 · 64k · 48 (Automatic) | **pass**: 0 refused, p95 0.2 s, 95 tok/s each | pass: p95 0.4 s, 95 tok/s | **pass** to 64 people: at 30 p95 1.7 s, p10 62; at 64 p95 3.4 s, p10 35 | **pass** at ~50k to 48 people: at 30 p95 2.5 s, p10 33; at 48 p95 3.9 s, p10 22 (64: p95 5.2 s, fail) | **9/15** ³ |

¹ One of 15 runs never started: the three runners shared one data folder and collided writing the agent's profile (the
harness's setup, not the app's: each client has its own folder). No failed tool calls (0 of 76); 70 s a task (median,
three at once); no reply ended on its token limit.

² At 32k, the three agents ran **beside 27 people chatting** (`lol bench --people --users 27 --rounds 8`): the 27 got 216/216 answers, first token p95 0.5 s, 41 tok/s each (p10); the agents: 1 failed tool call of 80, 70 s a task.

**The farm was left on the Qwen3.8 row that night** (vLLM, Qwen3.8, 32k a person, 36 people at once: room for the owner's laptop, the box's own client and a laptop that wakes with a new address), the owner's preference once it held 30. **The next day the owner chose Qwen3.6 at 64k** ("3.6 long context is valuable") and vLLM 0.33.0 (J14): the farm is on the last row since 2026-11-14 12:17 (DEVLOG 2026-11-14, by day). On 0.33.0 the same model is faster per person than on 0.30.0 (95 against 80 tok/s from 30 addresses; near-full conversations at 30: p10 33 against 28). One client was connected during those runs (`usage.clients` 1; which one, and whether it chatted, is not known).

³ Three coding agents (5 tasks × 3, `docs/spike/ide/run.js`, 64k, maxTokens 8192) beside 27 people chatting (`lol bench --people --users 27 --rounds 8`), as ²: the 27 got **216/216** answers, first token p95 0.32 s, 87 tok/s each (median); the agents passed **9/15** (Qwen3.6's earlier nights: 7–11/15), 29 s a task (median; Qwen3.8 at 32k: 70 s), every run ended `completed`; 15 failed tool calls of 135, mostly `exit_plan_mode` called outside plan mode (dsh's tool list offers it; Qwen3.6 calls it after a todo list). Results: `results/ide/class-20261114-vllm033-qwen36-64k.jsonl`, `results/class-20261114/D-vllm033-q36-*.json`.

**What it means for Tuesday:**
- **Qwen3.8 on llama.cpp cannot serve 30**: the farm caps llama.cpp at 16 people (`up.js` `setSlots` and
  `applyFarmSettings`: 1–16), and even at 30 slots llama.cpp's prefill under load collapses with documents. Its
  single-stream speed on the NVFP4-MTP GGUF and the farm's current build is good (80 tok/s alone, 34 each at 16: about
  2.2× the Q4_K_M of 2026-10-04).
- **Qwen3.6 on vLLM holds 30 on every shape**, with room (48 seats).
- **Qwen3.8 on vLLM holds 30 at 32k a person, not at 64k**: its memory holds 22 whole 64k conversations (the farm says
  so: *room for 22*), 39 at 32k. Its coding agent did better than Qwen3.6's on these tasks (12/14 against 7–11/15 on
  earlier nights), at about half Qwen3.6's speed per person.
- The live farm's seats came from **llama.cpp's default of 1** (`llamacpp.parallel` unset): a farm on llama.cpp
  serves one person at a time unless the operator raises it.

**The first token through the farm on llama.cpp** was 6–7 s for short questions at 16 people where llama-server alone
gave 1.3 s (curl: 1.4 s for a new address alone, 0.14 s after); on vLLM the same path gave 0.2–0.4 s. Not explained
tonight: it is llama.cpp's path through the farm, not the gate (the gate does nothing per request but count).

Results: `results/pro6000-{gate-vllm030-qwen36,gate-vllm030-qwen38,lcpp-p30-qwen38nvfp4}*20261114*`,
`results/class-20261114/` (the `lol bench` runs), `results/ide/class-20261114-qwen38-{64k,32k}.jsonl`.

## LiteLLM 1.106.9 against 1.97.0, on the class setting (the same afternoon)

The security bump (TOOL_UPDATES_2026-11-14) measured before it reaches this farm: a scratch farm (`external` → the live
vLLM 0.33.0, Qwen3.6 35B-A3B NVFP4, its own seat gate and LiteLLM), alternated with the live farm (LiteLLM 1.97.0), `lol
bench` in this section's shapes, one laptop of the owner's connected to the live farm.

| LiteLLM | 30 people, 30 addresses | 30 from one address | 48 people |
|---|---|---|---|
| 1.97.0, the live farm (two rounds) | p95 0.1–0.4 s, **93–96 tok/s** | p95 0.2 s, 93–94 tok/s | — |
| 1.97.0, the scratch farm (two rounds) | p95 0.2–0.3 s, 94–99 tok/s | p95 0.2 s, 94–96 tok/s | p95 0.3 s, **73–75 tok/s** (47 served, 1 turned away) |
| 1.106.9, the scratch farm (three rounds) | p95 0.2–0.5 s, **87–89 tok/s** | p95 0.2–0.9 s, 88–89 tok/s | p95 0.3–0.5 s, **67–68 tok/s** |

- **1.106.9 costs each person about 6 % of speed at 30 and 9 % at 48**; the first token is the same. The scratch farm on
  1.97.0 matches the live farm, so the cost is LiteLLM's. Kept for the security fix (the owner's question 8 of n° 4).
- `litellm-cancel.js` on 1.106.9 against the same vLLM: every path stops (GPU ≤10 % about 0.5 s after an abort).
- Once the next Farm app updates this farm, the class row's "95 tok/s each" reads about 88 (30) and 67 (48).

Results: `results/class-20261114/E-*.json`.

# llama.cpp b11836 against b12377 (RTX PRO 6000, 2026-11-14)

The owner's ask of 2026-11-14 ("llama.cpp is now version 1"): the farm's pin against the newest build. b12377
(2026-11-14) reports `1.0.0-dev (build 12377)`; v1.0.0 itself ships no binaries (research ▸
[TOOL_UPDATES_2026-11-14](../research/TOOL_UPDATES_2026-11-14.md)). Both run as llama-server directly (no farm, no
gate), one after the other, with the farm's flags: Qwen3.8-27B-NVFP4-MTP-LOW GGUF, 262k shared (`--kv-unified`),
16 slots, q4_0 KV, flash attention, `--cache-reuse 256`, `--cache-ram 24576`; the Windows CUDA builds (b11836 the
farm's `cuda-13.4`, b12377 `cuda-13.5`) on driver 596.36 (CUDA 13.2: both ran). The live vLLM was stopped meanwhile.

| Build | One person (500 tokens) | 16 at once (one address) | 8k conversations, 16 people |
|---|---|---|---|
| b11836 (pin) | 79.9 tok/s, first token 0.2 s | first token p50 4.1 s / p95 5.1 s, 35.4 tok/s each | fail: p95 9.2 s, p10 21.2 |
| **b12377** | 79.9 tok/s, first token 0.2 s | **p50 1.3 s / p95 1.8 s**, 36.3 tok/s each | fail, closer: p95 5.8 s, p10 23.3 |

**What it means:** the same speed alone; under 16 people the newer build answers about three times sooner, and with
documents it misses the 5 s mark by less (5.8 against 9.2 s). It does not change the class: llama.cpp's 16 seats at most
(the farm's cap) and documents still fail. A bump (`PINNED_BUILD` with `CUDA_TAG` `cuda-13.5`, and the arm64 CI) is worth
its test after the class. Results: `results/pro6000-lcpp-b1{1836,2377}-qwen38nvfp4-p16-8k*`.

# Qwen3.8 drafting ahead (RTX PRO 6000, 2026-11-18)

Night n° 10, the owner's ask (evaluate HyperQwen as a backend for Qwen3.8; research file
[2026-11-19-codeaf-hyperqwen](../research/2026-11-19-codeaf-hyperqwen.md), which holds every table). The owner freed
the GPU: **exclusive**, no farm, no client. vLLM 0.33.0 (`~/lol-vllm-033`), NVIDIA's NVFP4 checkpoints, the farm's flags,
a 50 GiB KV pool for every arm. The suite is `runs/hq_suite.sh` (`lol bench` one person and 30 at once, `hq_edit.mjs`
a code edit, `spike_bench` followup 30 deep, the quality gate); results `results/hq-*`.

| Qwen3.8 27B, 32k–64k | One person | Code edit | 30 people, each | 30 deep at 23k (p95 / p10) | Quality | People at 32k (vLLM's admission, 50 GiB) |
|---|---|---|---|---|---|---|
| stock, the farm's flags | 67 tok/s | 67.7 | 51.2 | 2.3 s / 28.6 | 28/28 | 31 |
| **+ MTP, 3 drafts, probabilistic** (VLLM_DRAFT_PLAN) | **155** | **192.7** | **94.4** | 2.4 s / **52.8** | 28/28 | 22 |
| + HyperQwen's DFlash2 drafter, 7 drafts, stock vLLM | 234 | 243.4 | 69.0 | 38.7 s / 6.6: **fail** | 28/28 | (pool 23) |
| HyperQwen as published (patched vLLM, W4A16, DFlash2) | 351 | 509 | 75.7 | 132.6 s / 8.8: **fail** | **23/28** | 15 |
| HyperQwen's **batch** mode as published (2026-11-19) | 82.7 | 83.6 | 65.7 | 2.8 s / 27.4 | 27, 26, 27 | 37 |
| HyperQwen's batch mode + MTP 3 drafts by hand (2026-11-19) | 208.3 | 242.1 | 73.9 | 3.1 s / 39.4 | 27, 27 | 30 |
| **+ MTP + `--mamba-ssm-cache-dtype float16`**, stock vLLM (2026-11-19) | 157.9 | 191.0 | **123.8** | 2.4 s / **60.2** | 28/28 | **30** |

**HyperQwen's batch mode and the fp16 recurrent state** (2026-11-19 09:05–10:09, the whole GPU, the same suite; every
row and the method in [the research file](../research/2026-11-19-codeaf-hyperqwen.md) ▸ *HyperQwen's batch mode*,
`runs/hq_batch.sh`). The drafting row measured again the same morning as a control: 153.5 / 189.1 / 93.2 / 2.5 s / 49.4 /
28/28 / 22 seats. Batch mode loses to the farm's drafting entry for a class and misses `code_eval_expr` in every run
(8 of 8, int8 activations on or off). Its fp16 recurrent state, a stock vLLM flag, gives the drafting entry 30 people
at 124 tok/s each and back the seats drafting cost (22 → 30 at 32k, 15 → 18 at 64k), 28/28, and the same answers (175/210
against 166 and 171, p = 0.32 and 0.70). **On Qwen3.6 at 64k the same flag fails 30 people ~50k deep twice** (p95 19.7 s /
p10 13.2, then 7.8 s / 24.5; 3.9 s / 51.1 without it): the block halves (2,176 → 1,152 tokens) and the follow-up turns
stopped reusing their cached prefix. Not a farm change: a plan for the owner, Qwen3.8 only.

| Qwen3.6 35B-A3B, 64k | One person | Code edit | 30 people, each | 30 deep at 23k | 30 deep at 50k | Quality | People at 64k (admission) |
|---|---|---|---|---|---|---|---|
| stock, the farm's flags | 254 | 262.9 | 81.5 | 2.3 s / 44.4 | 3.2 s / 35.7 | 27/28 | 56 |
| + MTP, 3 drafts | **512** | **627.1** | **164.8** | 2.8 s / **95.9** | 3.9 s / **51.1** | 28/28 | 42 |

**The built farm** (`lol up` from the checkout, the new Qwen3.8 entry, Automatic seats and pool, 32k; 23:23–23:36 and
the dress rehearsal of HUMAN_TESTS J19, 23:42–23:57): vLLM's argv carries the flag, *16 people at once, room for 27 whole
conversations* on a 55 GB pool, `/lol/self` `backend.mtp: true`; through the gate 16 people from 16 addresses 126.5
tok/s each (first token p95 0.3 s), 30 people ~18.5k deep pass (p95 3.0 s, p10 44.6; through LiteLLM the bench cannot
count with vLLM's tokenizer, hence 18.5k), a cold 18.5k prompt answered in 1.8 s; the GPU peaked at 85.8 of 97.9 GB.
LOL Vibe's coding agent (dsh, `ide/run.js`, 5 tasks) **5/5 in 158 s** (stock vLLM, the same night: 4/5 in 302 s), no
failed tool call. Streaming with thinking on and tool calls (`runs/hq_stream.mjs`, 5 rounds): the thinking stays in
`reasoning_content`, no `</think>` in an answer, every tool call's arguments valid JSON.

**Does drafting change the answers?** (`runs/hq_same.mjs`, thinking on, the model's own sampling, 210 samples a
question each way.) A train-time question the model sometimes gets wrong: **171/210 right without drafting, 166/210 with**
(Fisher's exact test, two-sided p = 0.62), the same wrong answer either way; two others 420/420 under both. No sign
that drafting changes what Qwen3.8 answers.

**What drafting costs** (HyperQwen's log-only seat-budget patch on A's and B's exact flags, under its patched venv,
whose pool is ~6 % smaller than stock's: the "people at 32k / 64k" columns above are its counts, a little low): each draft token holds 3
more pages of recurrent state a request (12 → 21 blocks), and the MTP layer is one more full-attention layer; 5.5 GiB of
buffers and graphs beside the weights on Qwen3.8 (2.5 on Qwen3.6). Not measured: a DGX Spark.

**A person's Stop under drafting** (`farm/test/litellm-cancel.js`, `LOL_CANCEL_ENGINE=vllm` against Qwen3.8 drafting,
2026-11-19 00:11; its LiteLLM is `farm/.venv`'s 1.90.0): **PASS** on every path, direct, through LiteLLM and through
the seat gate, streaming and not, alone and beside another person: no request left running 2 s after the abort, no
token generated after it when alone, no retry, the GPU at ≤10 % 0.55–0.69 s after.

**Again on the release's LiteLLM, 1.106.9** (03:50–03:54, `farm/.venv` brought to the pin; a scratch farm starting the
built config, vLLM 0.33.0, 16 seats, "room for 27 whole conversations"): the stream check (`runs/hq_stream.mjs`, 5
rounds through the gate) all ok; LOL Vibe's agent (`ide/run.js`, the five tasks once) **5/5 in 163 s** (158 s on
1.90.0); the cancel test **PASS** on all ten paths, the GPU at ≤10 % 0.28–0.77 s after an abort.

**Qwen3.6 through a farm, with and without drafting** (2026-11-19 03:15–03:25, the owner's question; a scratch farm
from the checkout, vLLM 0.33.0 started by the farm, 64k, 32 seats set by hand, the Automatic pool; drafting through
`vllm.extraArgs`, the library entry unchanged; `lol bench --people` 30 addresses, 3 rounds; `spike_bench` followup
`--append`, 30 people ~40k deep):

| Qwen3.6 35B-A3B through the farm | 30 people from 30 addresses, each | 30 people ~40k deep (first token p95 / decode p10) | Room vLLM reports at 64k |
|---|---|---|---|
| stock (the farm's flags today) | 103.8 tok/s | 3.4 s / 38.1 tok/s: pass | 64 |
| + MTP, 3 drafts, probabilistic | **163.7 tok/s** | **2.2 s / 74.6 tok/s**: pass | 47 |

**Checked on the way, not a farm problem:** the farm's `presence_penalty` 1.5 for Qwen3.6 does not stop vLLM reusing a
cached prompt (`runs/prefix_penalty.mjs`: the second turn of a 40k prompt hit 40,128 tokens with and without it,
directly and through the farm's gate and LiteLLM); `spike_bench`'s default followup mode (the question replaced, not
appended) through a gate got 0 prefix-cache hits at ~40k and failed (p95 40 s) where `--append`, the shape of a real
chat, hit 46 % and passed: the README's "prefer `--append` for hybrid models", now with its cost.

**J19's measured parts, the farm's own entry from the checkout** (night n° 15, 2026-11-24 02:01–02:19; the GPU free, the
Farm app off, no client; a test farm through its gate and LiteLLM at 32k, Automatic 32 seats, vLLM 0.33.0 from
`~/lol-vllm-033`): one person **167 tok/s** (`lol bench`, 3 × 1000 tokens, first token 0.1 s); 30 people from 30
addresses **124.6 tok/s each** (60/60, first token p95 0.4 s), level with night n° 10's 123.8 above; LOL Vibe's agent,
the five tasks once, **4/5 in 101 s** (`t1-median` failed its test; night n° 10: 5/5 in 158 s). The start: **605 s** the
first time in a root with an empty kernel folder (torch.compile 31.8 s, the kernel builds and autotune 7 min 34 s, graphs
32 s), **107 s** the next (compile 0.65 s, warmup 17 s, graphs 22 s). Files: `results/j19-n15-{one,people30}.json`,
`results/ide/j19-n15-20261124-qwen38-draft-32k.jsonl`.

# The slowness with ten and twenty (RTX PRO 6000, 2026-11-19)

CLASS_REHEARSAL_PLAN step 3, 04:08–04:23: 10 and 20 windowless clients (the client's compiled code, the released Open
WebUI 0.13.3) on one scratch farm set up as people use it: vLLM 0.33.0, Qwen3.6 35B-A3B NVFP4 at 64k, Automatic seats
(48), LiteLLM 1.106.9, nobody else on the GPU. Each client reached the gate from its own address (the gate held 10 or
20 seats, all generating at once, none waiting). The same question for everyone, at once: *"Explain photosynthesis to
a 12-year-old, in about 250 words"*, room for 8,000 tokens; straight to the gate, then through each client's Open
WebUI. Per person, p50 (worst):

| | first token | first word of the answer | words a second | thinking words |
|---|---|---|---|---|
| alone (4 samples) | 0.03–0.24 s | 8.6–15.7 s | 105–163 | 961–1,962 |
| 10 at once | 0.09–0.15 s | 11.4–18.3 s (32.5) | 102–106 (63) | 1,071–1,717 |
| 20 at once | 0.15–0.20 s | 17.6–22.3 s (37.5) | 76–80 (51) | 1,149–1,651 |
| 20 at once, thinking off | 0.19–0.30 s | 0.19–0.30 s | 101–103 (94) | 0 |

- **The wait is the thinking**: Open WebUI's chats think (only its titles are asked without), and Qwen3.6 thinks
  1,000–2,000 words before an answer's first word. Thinking off: the first word in 0.3 s at 20, the whole answer in
  about 3 s, and more words a second each (shorter sequences). The owner's call (plans ▸ Waiting on the owner, 6).
- Open WebUI and the seat gate add nothing measurable (through Open WebUI against straight to the gate, within the
  rounds' noise).
- Files: `results/rehearsal-2026-11-190314-10c-q36.json`, `…190320-20c-q36.json`, `…190323-20c-q36-nothink.json`;
  the plan's *Built* has the rest (ready times, memory, the L2 records).

# 128k for Qwen3.6, and Qwen3.8's recurrent state in fp16 (RTX PRO 6000, 2026-11-20)

The whole card (the owner quit the Farm app at 08:42), vLLM 0.33.0 on the trial root, the farm's flags
(`QWEN36_ARGS`; `QWEN38_ARGS` with MTP drafting), a 50 GiB pool (the live farm's), `--max-num-seqs 192`. Files:
`results/lc1120-*`. Pass = first word p95 < 5 s and p10 ≥ 15 tok/s. Plans: CONTEXT_128K_PLAN, QWEN38_FP16_STATE_PLAN.

**In the farm since night n° 12 (2026-11-21):** the labels through `build_measured.py`'s own rule (every turn = the
first follow-up and the later one both pass): Qwen3.6 at 128k **24** (steady 32), Qwen3.8 + fp16 state at 32k **≥ 32**
(without the flag 24). Both in `docs/spike/explorer/measured-extra.json`, merged into the farm's `measured.json`; the
vLLM default context is 128k and `QWEN38_ARGS` carries `--mamba-ssm-cache-dtype float16`.

**Qwen3.6 35B-A3B at `--max-model-len 131072`:** vLLM counts 34.47 conversations of 128k (4,518,343 tokens).

| Test | Result |
|---|---|
| Long-text check (`runs/longtext_check.mjs`), ~60k / ~120k | 20/20 / 20/20; first read 4.0 s / 5.4 s, later questions 0.4 / 0.9 s (median) |
| A text of ~140k | HTTP 400 from vLLM: "maximum context length is 131072 tokens" |
| Everyone ~120k deep at once, appended turns (`-label120k`) | 16: 3.3 s / 29.2 · 24: 4.6 s / 21.6 · 32: 6.1 s / 17.0 (fails) · 40: 245 s (pool full). **24** (vLLM 0.30 on 2026-10-04: 32) |
| The same 120k context, a new question each turn (`-replace120k`) | 2: 0.56 s · 4: 0.93 s · 8: 1.67 s / 57.8, all pass (vLLM 0.30 failed at 4: 13.5 s) |

**Qwen3.8 27B with drafting, B (as the farm serves it) against G (+ `--mamba-ssm-cache-dtype float16`):**

| | B | G |
|---|---|---|
| vLLM's count at 32k / 64k | 24.69 / 16.32 (809,117 / 1,069,680 tokens) | **31.95 / 19.10** (1,046,881 / 1,251,940) |
| 30 people ~28k deep, 32k | 5.5 s / 22.4 tok/s, **fails** (811 tok/s together) | **2.5 s / 50.9, passes** (1,928 tok/s together) |
| People at once, 30k appended (the 2026-10-04 label's profile) | 16 pass, 24 pass, 32 collapses (52 s): **24** | 16, 24, 32 all pass (32: 4.2 s / 29.9): **≥ 32** |
| Long-text check, ~28k | 20/20 | 20/20 |
| 30 people ~50k deep, 64k | 185 s / 2.6: fails (the pool holds ~21 of them) | 146 s / 3.0: fails (the pool holds ~25) |
| Long-text check, ~55k | 18/20 | 18/20, **the same two wrong answers** |

The two wrong long-text answers at 55k are the code of the line just before the one asked about (lines 685 and 1326
for 686 and 1327), in B and in G alike: Qwen3.8's own slip at that length, not the fp16 state's. Qwen3.6 made none at
120k. The check finds facts by looking them up, which the model's full-attention layers do; it found no drift from
the fp16 state, which is not proof that there is none.

**A document in a real Open WebUI 0.13.3** (Qwen3.6 at 128k as above, the client's settings plus
`BYPASS_EMBEDDING_AND_RETRIEVAL`, a ~100k-token document, three questions in one chat; `results/lc1120-owui-*`): with
the client's settings today, the first word of turns 1, 2 and 3 came at 5.42, 5.26 and 5.28 s: the document is put into
the newest message each turn and read again. With `RAG_SYSTEM_CONTEXT=true`: 5.45, **0.13 and 0.15 s**, the document
kept in the system message (the relay's log). All six answers right.

**Later the same morning** (`-label120k-b`, `-follow50k-20`): Qwen3.6 at 128k with 28 and 30 people each ~120k deep,
appended turns: 5.35 s and 5.82 s first word p95 (p50 1.2 and 1.3 s), 17.5 and 17.3 tok/s p10: both miss the 5 s bar,
so the label stays **24**. Qwen3.8 at 64k with 20 people each ~50k deep: B 54.5 s / 4.7, G 54.7 s / 4.8, both fail
alike (the cached contexts evicted between turns: vLLM's prefix-cache hit rate down to 0 %).

**Again on 2026-11-24, in a chat's shape** (night n° 15, review L5; G as the farm serves it, a 53 GiB pool as Automatic
gives on this card, `spike_bench` followup **`--append`**, two rounds): **21 people ~50k deep at 64k pass**, 4.16 s / 44.7
tok/s (vLLM counts 20.25 conversations of 64k); **11 people ~100k deep at 128k pass**, 3.56 s / 47.5 (11.16 of 128k).
The 64k failure above was the question replaced each turn, not the model: Automatic's 21 and 11 hold. Files:
`results/q1-n15-q38-*`.

**Qwen3.6 as the farm serves it (no drafting) + `--mamba-ssm-cache-dtype float16`, 2026-11-24** (the label run's shape:
128k, 50 GiB, appended turns, ~120k deep, 3 rounds): vLLM counts 37.06 conversations (34.47 without); **24 pass (4.06 s
/ 25.3), 28 pass (4.55 s / 22.8)**, 32 fail (5.31 s / 19.9); the long-text check at ~120k **20/20**. Without the flag 28
failed (5.35 s, above): 24 → 28 ([QWEN36_FP16_STATE_PLAN](../plans/QWEN36_FP16_STATE_PLAN.md), proposed). And at 64k in
the 64k label's own shape (61 GiB, the question replaced, ~62k deep, 3 rounds): vLLM counts 83.97 (73.9 without); 48
pass (3.56 s / 21.4), **64 pass (4.67 s / 17.8)** where 64 failed without (5.06 s): 48 → 64. **The quality gate**
(thinking off, 10 runs each, the same night): without 279/280, with **272/280**, `code_parse_duration` missed 6 times in
10 with it, once without: more people for a little accuracy, the plan's question. **Qwen3.8 checked the same way** (as
the farm serves it, drafting, 32k, 10 runs each): with its 16-bit state **279/280**, without 270/280 (`code_topo_sort` 8
of 10): no cost seen for the flag that ships in the next Farm app; its runs repeat their token counts (the gate's sampling
is seeded), so they are weaker evidence than Qwen3.6's, which varied. Files: `results/q1e-n15-q38-*`. Qwen3.6's files:
`results/q1b-n15-q36-fp16-*`, `results/q1c-n15-q36-fp16-64k-*`.

# Ripple-65B Preview, NVFP4 (RTX PRO 6000, 2026-11-25)

Night n° 16, plans ▸ Next 12 ([the study](../research/RIPPLE_65B_STUDY.md)). The trial root `~/lol-vllm-034` (vLLM
0.34.0, which serves it natively: `ricursive.py`, `ricursive_dflash2.py`, the `ripple` parsers; FlashInfer 0.7.3 with its
precompiled kernels, put in by the farm's own `install.sh` that night), the GPU free (the Farm app off), through
`docs/spike/runs/trial_serve.sh`: the recipe's flags (`--reasoning-parser ripple --enable-auto-tool-choice
--tool-call-parser ripple`, vLLM PR #65745) and `--enable-prefix-caching`, 64k, a 30 GiB pool. Downloads:
`ricursiveAI/Ripple-65B-Preview-NVFP4` (54 GiB) and `-DFlash2` (7.6 GiB), 02:50–04:19.

**The start:** ready in 3 min 40 s, its first; the weights 53.86 GiB in 48.2 s; torch.compile 30.9 s; engine init 145 s.
Its `generation_config.json` sets temperature 1.0 and top_p 0.95; it decides each turn whether to think (no switch).

| | BF16 KV (30 GiB) | FP8 KV (30 GiB; vLLM warns: scales uncalibrated, 1.0) |
|---|---|---|
| vLLM's count | 237,862 tokens (~132 KiB a token): **3.63** of 64k | 475,724 tokens: **7.26** of 64k |
| One person (4k prompt) | **25.2 tok/s**, first word 0.95 s | — |
| ~60k deep, appended turns | 2: 21.8 tok/s p10, 0.41 s p95; 3: 20.0, 0.58 s: pass | 5: 21.2, 0.85 s; 7: 18.9, 2.1 s: pass |
| Quality gate (28, its own thinking) | **27/28** (`code_parse_duration` ran into the 16,384-token cap) | — |
| The coding agent's five tasks (`ide/run.js`, 64k, maxTokens 8192, once) | — | **3/5** in 16 min: t1, t4, t5 pass; t2 ran out of room (8,323 tokens, 3 steps); t3's tests fail on the real module; no loop |

**What it means:** on this card Ripple holds 3 people at 64k (7 with FP8 KV) at about 20 tok/s each, against Qwen3.6's 48
at ~250 tok/s alone; its agent did 3/5 (Qwen3.8 4/5 and Gemma 4 26B 3/5 the night before, Flint 13/15 over three
runs). No clear coding win to pay for 40 seats, so it is not proposed for the list. **Not measured:** DFlash2 (the draft
might nearly double one person's speed, not the people a pool holds, and not the agent's score), three agent runs (one
was enough to show no clear win), a Spark. Files: `results/pro6000-ripple65b-*`, `results/ide/ripple65b-fp8-n16.jsonl`.

# A vLLM start: precompiled kernels and the weights' read (RTX PRO 6000, 2026-11-24)

Night n° 15, FARM_START_PLAN steps 3 and 4, the GPU free, the Farm app off. The trial root `~/lol-vllm-033` (vLLM
0.33.0, torch 2.14 on CUDA 13.2, FlashInfer 0.7.2.post1), the farm's flags, `docs/spike/runs/trial_serve.sh`, each start
timed from its launch to *ready*.

| Start | Start → ready | Weights | Profiling/warmup (the kernel builds) | Kernels built |
|---|---|---|---|---|
| Qwen3.6 64k, empty kernel folder | 331 s | 30.8 s | 168 s | 6 |
| the same + `flashinfer-jit-cache` and `-sm120f` 0.7.2.post1+cu130 (195 MB) | **125 s** | 30.7 s | **17 s** | 1 |
| Qwen3.8 32k, empty folder (J19's farm start, the farm's job) | 605 s | 1.1 s (+ model init 24 s) | 253 s | 10 |
| the same + the wheels | **251 s** (torch.compile 31 s: a cache miss of the trial's flags) | 17.6 s | **18 s** | 5 |
| Qwen3.6, every cache warm, the wheels | **80 s** | 11.6 s | — | 0 |

**The weights from a cold disk** (Qwen3.6, its 15 files evicted from Linux's page cache before each run):
`--safetensors-load-strategy` default 30.8 / 30.4 s, `eager` 87.8 / 87.4 s, **`prefetch` 15.2 / 14.3 s**; warm, default
11.6 s and `prefetch` 11.9 s. Windows may still cache the WSL disk image, so a first start after a reboot may differ.

**What it means:** FlashInfer's precompiled kernels take 3½ to 4 minutes off a first start (after an install, an update,
or a model's first start: each model builds kernels of its own, Qwen3.6 6 and Qwen3.8 10, 5 shared), and `prefetch` 16 s
off a cold disk at no cost warm. Both for the farm's installer and flags (FARM_START_PLAN, session n° 16). Logs:
`~/lol-vllm-033/logs/vllm.log`, 02:01–02:56.

**As built (night n° 16, 2026-11-25), the same root:** the two wheels uninstalled, then the farm's own `install.sh` at
0.33.0 (Update vLLM's repair) put them back by its new step `gpu-kernels`: 186 MiB from FlashInfer's GitHub release in
17 s, 39 s in all. Then Qwen3.6 64k from an empty kernel folder with the farm's new `prefetch`: **122.2 s** to ready, 1
module built, the weights 14.1 s, profiling 23 s. **FARM_START step 1**, a scratch farm on that root (own ports, no
beacon; document search and web search on; Qwen3.6 64k; the same sizing every time, 48 people and 58 GB), timed from
`lol up` with `farm/src/commands/up.js` before and after:

| Boot order | vLLM launched at | Ready at |
|---|---|---|
| Before (cold caches) | 21.9 s | 115.5 s |
| Before (warm) | 13.7 s | 98.1 s |
| **After, queued before LiteLLM (warm)** | **5.9 s** | **87.5 s** |

About 10 s here; on the live farm's boot of 2026-11-23 (OCR on, Ollama started by the farm) the point moves from 44.5 s
to 30.5 s.

# vLLM 0.34.0 against 0.33.0, and pages from a picture (RTX PRO 6000, 2026-11-21)

The whole card (the Farm app off since 2026-11-20), vLLM **0.34.0** in its own root (`~/lol-vllm-034`, production's
model files read in place), the farm's flags, a 50 GiB pool, `--max-num-seqs 192`: the runs of 2026-11-20 again, same
arguments, labels `lc1121-v034-*`. Pass = first word p95 < 5 s and p10 ≥ 15 tok/s; *every turn* = the first follow-up
and the later one both pass (the generator's rule). Night n° 12; TOOL_UPDATES_2026-11-20.

**Qwen3.6 35B-A3B at 128k** (`QWEN36_ARGS`; vLLM's count the same, 34.47 conversations of 128k; startup 292 s):

| | 0.33.0 (2026-11-20) | 0.34.0 |
|---|---|---|
| 16 people ~120k deep, first follow-up | 3.42 s / 28.2 tok/s | 3.19 s / 29.0 |
| 24 | 4.72 s / 20.6 | 4.81 s / 20.0 |
| 28 | 5.39 s / 17.2 (fails) | 5.46 s / 17.9 (fails) |
| 32 | 6.14 s / 16.2 (fails) | 6.10 s / 15.8 (fails) |
| Label, every turn / steady | 24 / 32 | **24** / ≥ 32 |
| The same 120k context, a new question: 2 / 4 / 8 people, p95 | 0.56 / 0.93 / 1.67 s | 0.53 / 0.90 / 1.61 s |
| Long-text check at ~120k | 20/20 | 20/20 (later questions 0.80 s median, 0.95 before) |
| Quality gate, thinking off | 28/28 (2026-11-02) | 28/28 |

A `test:chat` run (about a minute of CPU) overlapped the 24-people level; it reads level with 0.33.0 all the same.

**Qwen3.8 27B with the farm's new flags** (`QWEN38_ARGS`: MTP drafting + `--mamba-ssm-cache-dtype float16`), 32k:

| | 0.33.0 (2026-11-20, G) | 0.34.0 |
|---|---|---|
| vLLM's count at 32k | 31.95 | 31.95 |
| 16 / 24 / 32 people ~30k deep, first follow-up | 2.55 / 3.66 / 4.22 s | **2.05 / 3.08 / 4.12 s** |
| Label, every turn | ≥ 32 | ≥ 32 |
| 30 people ~28k deep (natural replies) | 2.5 s / 50.9 tok/s | 2.0 s / 48.4 |
| Long-text check at ~28k | 20/20 | 20/20 |
| Quality gate, thinking off | 28/28 (2026-11-19, drafting) | 28/28 |

**Verdict:** 0.34.0 changes nothing for the farm's capacity: the same pools, the same labels; Qwen3.8's first word comes
0.1–0.5 s sooner, Qwen3.6 is level; nothing broke (`--mamba-cache-mode align` still accepted as a no-op). **Not worth a
bump on its own** (an Update vLLM of ~9 GB on every farm for that). Its KV offload to system memory
(`--kv-offloading-size`, read in the source) is the reason to look again: a trial of its own.

**LOL Vibe's coding agent on 0.34.0** (`ide/run.js`, one round of the five tasks): Qwen3.6 at 128k **5/5** (t2-p5 first
scored a fail by a check whose stub had no `document`, fixed the same night; its sketch is right), Qwen3.8 at 32k 4/5
(t2-p5: `createSlider("Speed", 0, 10, 3, 1)` and `.pressed()`, not p5's API). Both called dsh's `exit_plan_mode`
outside plan mode and were refused (Qwen3.6 in 4 tasks of 7): a step lost each time.

**Pages from a picture** (PICTURE_TO_PAGE_PLAN step 1, first pass; `runs/picture_page.mjs`: the picture with the
prompt through the chat API, as LOL Vibe's plain chat sends it; thinking off, 3 samples; the inputs made here, so the
truth is known: `ide/pictures/ui.html`, `scene.html`). The check is what a script sees (the interface: 10 texts, 3
fields, a Book button, the header's teal and the button's orange; the scene: three.js from the folder, the four
shapes, their four hues); the look by eye from the renders (`results/lc1121-v034-*-{ui,scene}-N/shot.png`):

| | Interface (checks) | Scene (checks) | By eye |
|---|---|---|---|
| Qwen3.6 | 3/3, 5.6–7.5 s | 3/3, ~3 s | the page near identical (spacing a little larger; the date became a date field); the scene's shapes, colours and order right, the cone in line instead of behind, the camera higher |
| Qwen3.8 | 2/3 (one orange off), 8.4–10.1 s | 3/3, ~5.5 s | the same, the scene smaller and darker |

Through the coding agent the two picture tasks fail: dsh's `read_image` refuses, *model "qwen36" does not declare image
input* (LOL Vibe declares no input for its model; PICTURE_TO_PAGE_PLAN step 2). *(Since step 2, night n° 23: they run;
the six tasks' scores through the agent are below, "The six picture tasks through the coding agent and the farm".)* Gemma 4 26B: run later the same night
(below, *the third model*). Figma frames: none yet (the plan's question 2).

**vLLM 0.34.0's KV offload to system memory, tried the same night** (`--kv-offloading-size 40`, the native
`OffloadingConnector`, a 42.93 GB tier in `/dev/shm`; Qwen3.6 at 128k, the same flags and 50 GiB GPU pool; label
`lc1121-v034off-*`): the levels that overflow the pool, 28 / 32 / 40 people ~120k deep, gave 5.32 / 6.03 / **239 s**
first-word p95 (without it: 5.24 / 6.10 s on 0.34.0, 245 s at 40 on 0.33.0), the same collapse at 40. vLLM's own
counters say why: the tier **stored** (up to 36 GB in a 10 s interval, 6 % full at most) but was **never read**
(`kv_offload_cpu_cache_read_usage_perc` 0, *External prefix cache hit rate* 0.0 % on all 102 samples). The long-text
check after the churn: 20/20. So for Qwen3.6, a hybrid, the offload as shipped in 0.34.0 brings nothing; why the
stored blocks never match (perhaps the recurrent state, which a hybrid's prefix needs, is not in the tier) was not
looked into.

**Pages from a picture, the second half** (the same night, 04:25–04:32; inputs `ide/pictures/{dashboard,signin,desk,rings}.html`,
tasks `t8-ui-dashboard`, `t9-ui-signin`, `t10-scene-desk`, `t11-scene-rings`, one check from each task's `truth.json`;
3 samples each, the seconds per answer in brackets):

| | Dashboard (21 texts, 4 colours) | Sign-in (10 texts, 3 fields, 2 colours) | Desk (box, cylinder, cone, a lamp light, brown) | Rings (cylinder, torus, 6 hues) |
|---|---|---|---|---|
| Qwen3.6 | 1/3 (8–9 s; the two others write "+12%" for "+12 %") | 2/3 (6.5–6.8 s; one pink off) | 3/3 (5.3–5.9 s) | 2/3 (3.2–4.1 s; one teal off) |
| Qwen3.8 | 2/3 (11–12 s; one green off) | 2/3 (7.7–8.3 s; one pink off) | 2/3 (8–10.6 s; one without the lamp's light) | 3/3 (4.8–5.7 s) |

By eye: the sign-in page near identical; the dashboard has every part and colour, Qwen3.8's three in the picture's
layout, Qwen3.6's in it once and looser twice (the three cards wrap 2 + 1 or stack, the chart and the table no longer
side by side; corrected at 06:09, this line first said looser for both); the rings right in order, heights and colours, darker; the
desk has its table, mug and lamp, the lamp's shade oversized and the scene dark. **Over the six inputs, 18 samples a
model:** Qwen3.6 14/18 pass the check, Qwen3.8 14/18; every miss is one text or one colour, never a missing part.
Qwen3.6 answers in 60–75 % of Qwen3.8's time. *Re-scored at 05:12 with the check blind to spaces in a text ("+12%"
for "+12 %" is typography, not a wrong copy; the saved pages, not new answers):* Qwen3.6's dashboard 3/3, so
**Qwen3.6 16/18, Qwen3.8 14/18**; the JSON files keep the first scores.

**Pages from a picture, the third model: Gemma 4 26B-A4B** (the same night, 05:55–06:05; `nvidia/Gemma-4-26B-A4B-NVFP4`
downloaded into vLLM 0.34.0's trial root, 18.85 GB in 27 min over plain HTTP, after a first try through Xet showed
nothing on disk for a minute and was stopped: Xet writes late, as line 312 above says, and night n° 13 saw it finish;
the farm's flags, 32k, 50 GiB; ready in 6.5 min, its first start compiling; label `lc1121-v034-gemma426`; the same
six inputs, 3 samples, thinking off, the check already blind to spaces):

| | Interface | Scene | Dashboard | Sign-in | Desk | Rings |
|---|---|---|---|---|---|---|
| Gemma 4 26B | 3/3 (8.2–9.7 s) | 3/3 (5.6–6.0 s) | 2/3 (11.0–11.4 s; one green off) | 2/3 (11.9–14.7 s; one pink off) | 3/3 (6.7–7.4 s) | 3/3 (4.9–5.7 s) |

**16/18, level with Qwen3.6**; slower on interfaces (1,450–2,560 tokens an answer, where Qwen3.6 took 5.6–9 s), level on
scenes. By eye: the booking page near identical (spacing larger, headings teal); the desk right in its objects (table,
mug, lamp) and much darker than the picture, the floor barely visible; **the dashboard's chart is empty in all three
samples**: the layout is right (the three cards in one row, the chart beside the table), the bars are in the code, but
at a percentage height inside a box with no height of its own, so none shows. Every Qwen3.6 and Qwen3.8 dashboard draws
its bars (the six shots looked at again at 06:09). The check passes two of Gemma's: it reads texts and colours, not
what is drawn. A check that measures the rendered bars, or a look by eye, is what catches it.

**Through the coding agent, once it could see (night n° 23, 2026-12-01 03:49–03:51)**:
- **Rig:** PICTURE_TO_PAGE step 2 and VIBE_ANNOTATE step 2, as LOL Vibe runs them: the built `studio.js` declaring the
  model `input: [text, image]`; v0.2.22's coding-agent runtime (dsh 0.1.7-rc.2); a trial vLLM 0.33.0 from
  `~/lol-vllm-033`, Qwen3.6 NVFP4, the farm's flags, 64k, a 20 GiB pool, loopback.
- **Turns 1–4's path differs from a class's:** dsh spoke to vLLM directly, not through the farm's LiteLLM and gate, so
  thinking was the model's default. Turn 5 is the class's path.
- One project and one chat; each page rendered with `ide/pictures/render.js`. Files:
  `results/n23-picture-agent-q36/` (the pages, their renders, the marked pictures).

| Turn | What the agent was given | Steps | Time | Result |
|---|---|---|---|---|
| 1 | `refs/shot.png` = `signin.png`, *"make index.html look like this picture"* | `read_image`, `glob`, `write` | 12.5 s | `t9-ui-signin/check.js`: **pass**, texts 10/10, colours 2/2. By eye near identical (the left title centred vertically instead of near the top) |
| 2 | a red box on the page's *Sign in* button, *"Make the boxed part blue."* | `read_image`, `read`, `edit` | 6.1 s | the button `#7c3aed` → `#3b82f6`, its hover too; nothing else |
| 3 | a red box on *New here? Create an account*, *"Remove the boxed part."* | `read_image`, `read`, `edit` | 5.6 s | that paragraph removed; nothing else |
| 4 | a red box on the left title, *"Make the boxed text bigger."* | `read_image`, `read`, `edit` | 5.7 s | `.left h1` 2.4 → 2.75 rem; nothing else |
| 5 | turn 1 again, **through the farm** (a scratch farm running the same vLLM from the trial root: the seat gate, LiteLLM **1.108.19**, its vLLM route; the model asked as `assistant`), a new project | `read_image`, `glob`, `read` (refused: binary), `write` | 19.6 s | check **pass**, texts 10/10, colours 2/2; near identical by eye (`5-from-picture-via-farm.png`). Before it, the picture sent straight through the gate: 668 prompt tokens, *"the Studio Club login page … Sign in"*, 1.3 s |

- The marked pictures were made by rendering the page's picture with a red box over it, not by the client's
  Annotate. That path, the client picturing its own Preview, was run the same night in the packaged client: DEVLOG,
  A34's run.
- One sample each, one model: what it shows is that the hand-over works on the model a class uses. It is not a score.

**The six picture tasks through the coding agent and the farm** (night n° 23, 04:26–05:13; PICTURE_TO_PAGE step 1's
tasks, closed by step 2):
- **Rig:** `docs/spike/ide/run.js` with `IDE_VISION=1`, the built `studio.js`, v0.2.22's agent runtime.
  - A scratch farm running vLLM 0.33.0 from the trial root `~/lol-vllm-033`: the seat gate, LiteLLM 1.108.19, the
    model asked as `assistant`, 64k, a 20 GiB pool. The class's path.
  - 32,768 reply tokens a step. LOL Vibe sends less: the farm names its vLLM model by label (*Qwen3.6 35B-A3B ·
    NVFP4*), and `projects/models.mjs` gives both Qwen3.6 and Qwen3.8 **8,192**.
  - The picture is the task's raw PNG in the project; the product saves the intake's JPEG.
  - t8–t11 got agent prompts that night, worded as t6's and t7's.
  - Files: `results/n23-picture-tasks-qwen36.jsonl`, `…-qwen38.jsonl`.

| Model | Pages (t6 ui, t8 dashboard, t9 sign-in) | Scenes (t7, t10 desk, t11 rings) | All | Time a task (median, max) |
|---|---|---|---|---|
| **Qwen3.6**, 3 samples | 8/9 (one sign-in purple off) | 7/9 (the desk's cone missing twice) | **15/18** | 20 s, 79 s |
| **Qwen3.8**, 2 samples (stopped after two: the pattern was plain) | 6/6 | **1/6**: five wrote no page, ending on *max-tokens* while thinking (~77,000 characters of reasoning, 32,936 tokens out) | 7/12 | 214 s, 358 s |

- **By eye** (the check cannot see an empty chart, which is how Gemma's dashboards passed): Qwen3.6's three
  dashboards all draw their bars. Two are near identical to the picture; one puts the day labels beside the bars
  instead of under them.
- **Through the agent, Qwen3.6 is as good as through the chat API** (16/18 there, step 1) and about ten times faster
  than Qwen3.8 on these tasks.
- **Under LOL Vibe's 8,192:** 17 of Qwen3.6's 18 turns wrote under 8,192 tokens *in all*, so no step of theirs
  could have been cut, and its 15/18 holds. The one over (18,310 tokens in 3 steps) is a failed desk anyway.
- **Qwen3.8 thinks a scene out past its reply limit:** it went past 8,192 tokens in 9 of its 12 turns, so in the
  client it would be cut more often, scenes and maybe pages. The help recommends Qwen3.6 (LOLVIBE_IDE_GUIDE ▸ *From a
  picture*). The model line's profiles (Qwen3.8 `edits: good`, 8192, measured on edits in September) are plans ▸
  Next 8's question.

# Ollama 0.40.17 against 0.40.16 (RTX PRO 6000, 2026-11-22)

**Why:** the farm pins Ollama v0.40.16 (`farm-app/src/main/runtimeManager.ts` `RUNTIME_PINS`); v0.40.17 lists two fixes
on the farm's path, thinking off and tool schemas ([TOOL_UPDATES_2026-11-21](../research/TOOL_UPDATES_2026-11-21.md)),
and bumps its bundled llama.cpp from b12177 to b12257. Night n° 13 (Sunday, the live farm off, the card free).

**How it ran.** The farm's default Ollama model, `gemma4:26b` (Q4_K_M, digest `001e5dafc3c7`), pulled into a scratch
models folder; a scratch farm (`lol up` from its own folder, gate 4290, LiteLLM 1.106.9, 2 seats, `num_ctx` 32768) in
front of a scratch Ollama on 11500 with the farm's settings (2 in parallel, q8_0 cache, flash attention, kept loaded),
each version in turn on the same folder; a small logging pass-through between LiteLLM and Ollama recorded what reached
Ollama. Both versions ran the model through their bundled `llama-server`, so the llama.cpp bump was on its path. The
expected result and the rules (one item of 28, one task of 15 is noise; speed 5 %, first word 20 %, memory 0.5 GiB)
were written at 02:20, before the first run.

| Check | Ollama 0.40.16 (the pin) | Ollama 0.40.17 | 0.33.0, 2026-11-10 |
|---|---|---|---|
| GPU memory, model loaded (32k, 2 seats) | 21,161 MiB | 21,169 MiB | 20.6 GiB |
| The 28-item gate, thinking off | **28/28**, 30 s, 13.3k tokens, 0 thinking | **28/28**, 21 s, 10.0k tokens, 0 thinking | 28/28, 37 s |
| The 28-item gate, thinking on | 27/28 (`math_digits` cut at 16,384), 176 s | 28/28 (the same item at 16,008), 174 s | 28/28, 164 s |
| One person: first word, writing | 0.32 s, 269 tok/s | 0.31 s, 266 tok/s | — |
| Two people: first word, writing each | 0.35 s, 198 tok/s | 0.34 s, 197 tok/s | — |
| The coding agent, five tasks × 3, three passes | **43/45** (14, 15, 14), 1,456 s in all | **40/45** (13, 12, 15), 1,647 s | 14/15 in one pass, 22 s a task |
| A tool with `minimum`/`maximum`/`default` against without | 109 and 109 prompt tokens; `days: 10` both | 109 and 109; `days: 10` both | — |

- **Thinking off** reached Ollama as `think: false` on every request that asked for it (the pass-through: 60 of 218 on
  0.40.16; the coding agent's 119 requests carry no `think` at all, so the model's own default applies to them), and
  both versions thought 0 characters with it. As read in Ollama's code: the change maps off to a model's lowest level only for a model that
  cannot turn thinking off, and Gemma 4 can.
- **Tool schemas:** LiteLLM passes the keywords on (the pass-through shows `minimum`, `maximum` and `default` reaching
  Ollama), but on both versions the prompt is the same size: 0.40.17 keeps the keywords, and **Gemma 4's renderer prints
  only `nullable` of them** (ollama#19686's `gemma4.go`). Nemotron 3 Nano's renderer prints them all; so does
  Qwen3.5/3.8's, which writes each tool with `json.Marshal` on Ollama's own types, whose marshaller now puts the kept
  keywords back (`model/renderers/qwen35.go`, `api/types.go` at v0.40.17; not in the PR's file list); and so does
  Flint's (not run here; the farm offers Flint in vLLM's list, `farm/src/presets.js`, and ollama#19191 broke its reads
  on Ollama, 2026-11-02). The coding agent's eight tools (dsh 0.1.7-rc.2: edit, glob, grep, read,
  read_image, skill, todo_write, write) use one such keyword, `additionalProperties: false` on `todo_write`'s items;
  the Computer's MCP tools use none (`shell/src/main/mcp.ts`).
- **The coding agent, three passes a version** (the first pass alone, 14 against 13, was one sampled run; the advisor
  asked for more; the second pair ran 0.40.17 first). 0.40.17 passed 40 of 45 against 43, took 13 % longer in all and
  made 14 % more tool calls (413 against 363). By the rules one pass of three is a difference (pass 2: 12 against 15,
  t4-refactor failing all three times), the other two are not: **0.40.17 leans worse for the agent, inside sampling
  noise over 90 tasks**, neither shown worse nor shown as good. Its misses: t4-refactor ×3, t5 (changed the tests it
  was given, as on 2026-11-10), t3 (tests that fail on the real code); 0.40.16's: t4 and t3.
- **A first step that only thinks**, on both versions: 3 of the 90 tasks (1 on 0.40.16, 2 on 0.40.17, all t4-refactor)
  ended after ~250 tokens of thought (*"First, I'll explore the codebase…"*), `stop`, no text and no tool call, and dsh
  ended the turn (dsh's session log). LOL Vibe said the Changes tab showed what it did; it now says nothing was done
  (DEVLOG 2026-11-22 03:30).
- **Speed and memory:** within 2 % and 8 MiB. The llama.cpp bump changed neither for this model.

**Verdict: no bump on its own.** Its two fixes do not reach the farm's default model; the gate, speed and memory are the
same; the coding agent leans worse on 0.40.17 (40 of 45 against 43, longer runs), inside the noise. It would help a farm
serving Qwen3.8 or Nemotron 3 Nano on Ollama with its tools' bounds (not measured). Before 0.40.17 rides in a Farm app
release: the agent's tasks again, or the next Ollama release tried the same way. Results: `results/n13-ollama0401{6,7}-gemma426__*.json`
and `results/n13-ollama-0.40.16-vs-0.40.17__agent-and-probe.json`.

**The same agent tasks on vLLM** (the same night, 04:26–05:43, to learn whether the empty first step is Ollama's):
Gemma 4 26B NVFP4 on vLLM 0.34.0 (night n° 12's trial root `~/lol-vllm-034`, the farm's Gemma 4 flags, 64k a person,
pool 50 GiB, ready in 1.6 min), directly on the relay as on 2026-11-06, the five tasks × 6 passes (30 tasks):
**26/30, no empty first step** (0 of 30 says little at Ollama's 1 in 30: it happens a third of the time by chance),
but **4 of 30 ran past 300 s in one reply**: t5 782 s and 205 steps (failed: it rewrote the test file 92 times, 57 edits
failing with the same error), t4 385 s / 109 steps, t5 514 s / 126 steps and 1,143 s / 407 steps (those three passed).
On 2026-11-06 (vLLM 0.33.0) one run of 15 went past 300 s; on Ollama tonight the longest was 145 s. Nothing caps a
reply's steps (LlmOnLan's studio sets none; dsh's `repeat-tool-reminder` only advises), and the reply holds the
student's seat: [AGENT_LOOP_PLAN](../plans/AGENT_LOOP_PLAN.md). Rows: `results/ide/n13-vllm034-gemma426__65536.jsonl`.

# Ternary Bonsai 2.5 27B against the llama.cpp default (RTX PRO 6000, 2026-11-26)

Plans ▸ Next 21 (the owner, 2026-11-25 18:51). A scratch farm on the farm's own llama.cpp (b12377, its argv: `-fa`, q4_0
KV, `--kv-unified`, 4 slots × 65,536, `--jinja`), through the seat gate on 127.0.0.1:4290, a scratch Ollama beside it, the
card otherwise empty (the Farm app off). Thinking off (`enable_thinking: false`, checked: 4 tokens and no reasoning on
both models, against 69–91 tokens with it on). Each: the 28-item quality check (concurrency 4), one person and four at
once (chat profile, ~3.2k-token prompts, two rounds), the coding agent's five tasks three times (dsh 0.1.7-rc.2 as the
repo builds it, 8,192 reply tokens, LOL Vibe's default for a model it does not know). Files: Unsloth's
`Qwen3.8-27B-UD-IQ2_S.gguf` (8.37 GB, the default, its MTP head stripped) and PrismML's
`Ternary-Bonsai-2.5-27B-Q2_0-mtp.gguf` (7.91 GB, sha256 `b0f83de8…` as published, its MTP head kept).

| | UD-IQ2_S (the default) | Bonsai Q2_0, draft off | Bonsai Q2_0, draft on (`mtp`) |
|---|---|---|---|
| quality (28), per pass | **24, 23** (code 8 and 7 of 10, exact 5/7, tools 11/11) | **28, 28** | **28** |
| one person: tok/s (first word) | 109.7 (1.06 s) | 119.5 (0.98 s) | **183.2** (1.03 s): ×1.53, 72 % of drafts accepted, 2.45 tokens a step |
| four at once: median / slowest tok/s (first word p95), all together | 58.9 / 51.1 (3.3 s), 211 | 63.5 / 56.4 (3.3 s), 232 | 74.7 / 60.4 (3.5 s), 261 |
| the coding agent, 3 × 5 tasks, at 8,192 reply tokens | **8/15**, 1,079 s; 6 of the 7 misses filled the 8,192-token reply in 2–3 steps | **11/15**, 641 s (5, 3, 3) | 5/5, 132 s (one pass) |
| the coding agent, 3 × 5, at what LOL Vibe sends each | 8/15 (8,192: its file name matches LOL Vibe's `qwen3.8` profile) | — | **8/15**, 897 s at 32,768 (no profile: the farm's reply limit); misses t2 ×3, t5 ×3 (code errors, not the room), t3 ×1 |
| on the card (4 × 64k) | 11.9 GB | 11.1 GB | 13.0 GB (the draft's context) |

**Reading.** On the same base model and size, Bonsai's ternary weights answer the quality check whole three times out of
three where Unsloth's 2-bit misses four or five, and its kept MTP head drafts a third of the time away for one person.
**The coding agent is a tie:** at 8,192 tokens each it passed 11 of 15 against 8 (UD-IQ2_S filling its reply room), but
at what LOL Vibe would really send each (UD-IQ2_S 8,192 by its `qwen3.8` profile, `renderer/chat/projects/models.mjs:11`;
Bonsai 32,768, the farm's limit, `:55`) both pass 8 of 15, Bonsai in 897 s against 1,079; three passes each cannot tell
them apart. The cost:
1.9 GB more with the draft on, which matters on the 12 GB cards UD-IQ2_S was chosen for (not measured here: the 96 GB card
says nothing about a 4070). **A 12 GB card, previewed** (02:00): the same farm with `contextLength: 'auto'`, one person (the default) and
`gpuReserveGb: 84`, so the farm budgets about 9 GB of the card as on a 12 GB one with a desktop, each model with its
vision projector: **Bonsai with its draft head and `mmproj-Q8_0`: context 4,096, 10.9 GB on the card in all; UD-IQ2_S
with `mmproj-F16`, no draft: context 4,096, 11.1 GB.** So Bonsai fits at least as well, and at a small card's context its
draft (uncounted by the farm's fit, `perf.js` `fitBudget`) costs little; a 4070's speed and its own free memory are not
shown by this. **Vision** (Bonsai, `mmproj-Q8_0`, one picture, `docs/spike/ide/pictures/scene.png`): *Red cube, Yellow cone,
Blue sphere* in 1.0 s, right objects and colours (the green ground not named).

**Verdict: worth proposing as the llama.cpp default** ([BONSAI_DEFAULT_PLAN](../plans/BONSAI_DEFAULT_PLAN.md)),
a 12 GB card first. Not for the class farm (vLLM cannot load it). One night, one card, temperature 0.6; the vendor's own
benchmarks not rerun. Results: `results/n17-lcpp-b12377-*` and `results/ide/n17-lcpp-b12377-*.jsonl`.

**The draft head's memory, measured (2026-11-27, night n° 18)**, for the farm's sizing (BONSAI_DEFAULT_PLAN step 3).
The pinned llama-server b12377 alone, with the farm's arguments (`-fa 1`, a q4_0 KV cache, one person), Bonsai Q2_0-mtp,
no vision file; the card's memory once it listens. The draft is on with `--spec-type draft-mtp --spec-draft-n-max 2`.

| context | draft off | draft on | the draft |
|---|---|---|---|
| 16,384 | 9,366 MiB | 10,112 MiB | +746 MiB |
| 65,536 | 10,470 MiB | 11,426 MiB | +956 MiB |
| 131,072 | 11,942 MiB | 13,218 MiB | +1,276 MiB |

And at 65,536 shared by several slots (`--kv-unified`, as the farm runs it): 1 slot +956, **2 slots +1,254, 4 slots
+1,852 MiB** (off: 10,476 / 10,626 / 10,926; on: 11,432 / 11,880 / 12,778). So **about 0.39 GB, plus 0.31 GB a slot, plus
0.079 GB per 16k of the shared context**, all six within 20 MiB (the farm's `DRAFT_*`: 0.4, 0.32, 0.08). The night
before's +1.9 GB "at 4 × 64k" was 4 slots sharing 64k. The main context grows 23 MiB per 1k tokens, and ~150 MiB a slot
with the draft off (compute buffers, inside the farm's fixed 1.0 GB overhead at a few slots). A first pass through a
scratch farm, while the client harness drew on the card, gave +488, +841 and +956 (too noisy to use; the baseline drifted
1,536 → 1,345 MiB). Sized as a 12 GB card with the term (the farm's `auto`, `gpuReserveGb` 84): 4,096 tokens, 8.6 GB on
the card inside a 9.1 GB budget. One model, one build; a 4070 itself is HUMAN_TESTS K18.

# Inkling 2 Mini on llama.cpp (RTX PRO 6000, 2026-11-27, night n° 18)

plans ▸ Next 20, the owner's "wait for official support in either of the backends we have": llama.cpp **v1.1.0**
(2026-11-26, its build `b12774`) adds the Inkling 2 family. vLLM 0.34.1 is still not on PyPI.

- **Setup:** `unsloth/Inkling-2-Mini-GGUF` UD-Q4_K_XL, 17.63 GB, sha256 `e6427665…` as published; the 4-bit quant,
  since the ask is to replace Qwen3.6 or Qwen3.8, which the class farm serves at 4 bits. The farm's arguments through a
  scratch farm on b12774 (`llamacpp.binDir`), 4 slots sharing 64k (as the Bonsai runs), a q4_0 cache, no vision file,
  no draft. Thinking asked off with `reasoning_effort: "none"` (the research note's switch), which **did not** turn it
  off (below).
- **On the card:** 25.5 GB (64k shared by 4); 46.3 GB with 256k shared, a first try.

| | Inkling 2 Mini UD-Q4_K_XL (b12774) | Qwen3.8 UD-IQ2_S, the default (b12377) | Bonsai Q2_0, draft on (b12377) |
|---|---|---|---|
| the 28-item check | **28/28** (code 10, exact 7, tools 11), 110 s | 24, 23 (2026-11-26) | 28 ×3 |
| one person: tok/s (first token) | 89.4 (1.55 s on a 3.3k prompt) | 109.7 (1.06 s) | 183.2 (1.03 s) |
| four at once: tok/s each, first token p95 | 36 (p10 25.5), 8.7 s: the bar passes 1 person | — | — |
| French, 5 classroom prompts (`fr_probe.py`) | all French, no English, no other script; tool call right | all French, no English; tool call right | — |
| thinking off | **not possible**: 198–310 chars of reasoning whatever the request | yes (`enable_thinking: false`, 0 chars) | yes |

- **The thinking switch:** on a two-number sum, four requests (`chat_template_kwargs.reasoning_effort: "none"`, a
  top-level `reasoning_effort`, `enable_thinking: false`, nothing) all returned 198–310 characters of reasoning, so
  LOL Vibe's think switch would do nothing. The quality check's 15,438 completion tokens and the French answers' 650–3,066
  reasoning characters include it.
- **Not measured:** the coding agent's tasks, people per card at 128k and 64k (the plan's question, for vLLM: no release
  yet), vision, the DSpark draft head (`dspark-Inkling-2-Mini-Q8_0.gguf`), and the 2-bit quants for 12 GB cards.
  French quality was read by its language only; the answers are kept in `results/` for a person to judge.

**Verdict: not a replacement on llama.cpp.** Its answers match the best (28/28; French fine), but at 4 bits it is
slower than the 2-bit defaults, it fills the farm's bar at one person, and its thinking cannot be turned off. For the
class farm it needs vLLM (0.34.1), the night one is on PyPI. Results:
`results/n18-lcpp-b12774-inkling2mini-ud-q4kxl__*` and `results/n18-lcpp-b12377-qwen38-ud-iq2s__fr_probe.json`.

# Classify: vLLM's decision endpoint against Laya (RTX PRO 6000, 2026-11-26)

Plans ▸ Next 22 (the owner, 2026-11-25 19:05), [research note](../research/VLLM_DECISIONS_2026-11-25.md). **The set:** 194
headlines from public RSS feeds read at 00:26, 97 English (BBC News) and 97 French (Le Monde), seven sections each
(politics, business, technology, science, health, culture, world; about 15 a section, BBC technology 7, Le Monde business 10
and world 12 once a title published in two sections was dropped). **Each headline's label is the section that published it,
not a judge's**: noisy (BBC files a storm under *science_and_environment*), the same noise for every system. The texts stay
in the session's scratch folder (they name real people); the script, the feeds and the scores are below. **One `choice`
question** for every system: *"Which section of a newspaper published this headline?"*, the seven options.

**Laya, as the farm runs it** (`classify_server.py`'s call: `Router().predict`, one item at a time, torch on 4 CPU
threads, criteria `{option: option}`), each in its own scratch venv (CPU torch 2.15.0), weights in a scratch cache. The
vLLM lifecycle suite ran beside it (light), so the times are a little high:

| System | right (en / fr / all) | conf ≥ 0.6: right (covers) | conf ≥ 0.8: right (covers) | per item |
|---|---|---|---|---|
| Laya 0.3.20 (the farm's pin) | 60 % / 59 % / **59 %** (115/194) | 66 % (81 %) | 71 % (60 %) | 166 ms |
| Laya 0.5.4 (2026-11-25, *calibrated* per its page) | 59 % / 59 % / **59 %** (114/194) | 66 % (80 %) | 70 % (60 %) | 78 ms |

Both make the same mistakes (science → world 9–10, science → technology 7, health → technology 7, culture → technology
6). 0.5.4's `Router()` defaults to its multilingual checkpoint; at confidence ≥ 0.8 it is right 70 % of the time, not
≥ 80 %: not calibrated on this set. 59 % is below September's 74 % on 104 Hacker News titles: general news sections are a
harder, noisier question than eight tech topics, so tonight's numbers compare systems, not nights.

**vLLM's decision endpoint** (`POST /v1/systemone`, a `choice` question with the seven options, criteria `null`): a scratch
vLLM **0.33.0** (the version the farm runs, read from its banner; the plan said 0.34.0, which serves the same route) from
the trial root `~/lol-vllm-033`, Qwen3.6 35B-A3B NVFP4 with the farm's flags, 8k context, a 12 GiB pool, ready in 2 min
8 s; the card otherwise empty, so "beside 10 chats" is the session's own 10 chats, nobody else's. The read is one step
over the labels' tokens: about 80 input tokens a headline, **thinking always off** (vLLM merges `enable_thinking: false`
and refuses a read with it on, `strategies.py:128`, `:344`), so nothing to choose there.

| How | right (en / fr / all) | conf ≥ 0.6: right (covers) | conf ≥ 0.8: right (covers) | per item (median, p95) | 194 items |
|---|---|---|---|---|---|
| one at a time, alone | 71 % / 75 % / **73 %** (142) | 79 % (84 %) | **83 % (71 %)** | **31 ms**, 43 ms | 5.7 s |
| 16 at once | 68 % / 76 % / 72 % (140) | 79 % (81 %) | 83 % (70 %) | 133 ms, 716 ms | **2.1 s** |
| one at a time beside 10 chats | 71 % / 75 % / 73 % (142) | 79 % (82 %) | 83 % (71 %) | 48 ms, 124 ms | 10.2 s |

**The other models the route reads** (02:07–02:09, the same way, one at a time and 16 at once): **Qwen3.8 27B** (vLLM
0.33.0, no drafting) **70 %** (en 69, fr 71), 47 ms an item, 2.3 s for 194 at 16; at ≥ 0.8 right 82 % on 68 %. **Gemma 4
26B A4B** (vLLM 0.34.0, the trial root `~/lol-vllm-034`) **66 %** (en 67, fr 66), 31 ms, 0.7 s for 194 at 16, **but its
confidence says little**: ≥ 0.8 on 93 % of the items, right on 69 % of them (the labels take all of its probability, 0.998),
so the Classify box's *Sure above 0.6* would pass almost nothing on to be checked.

The 10 chats meanwhile: 123 tok/s median and 106 for the slowest (127 / 121 with nothing beside them, the run just
before). Batching changes 4 of 194 answers (vLLM's docs say probabilities vary with the batch; `VLLM_BATCH_INVARIANT=1`
not tried). The probability the model put on the seven labels averaged 0.90.

**Reading.** On the same 194 headlines, the farm's own chat model through vLLM is right **73 %** of the time against
Laya's **59 %**, in French (75 %) as well as English (71 %), and its confidence means more: at ≥ 0.8 it is right 83 % of
the time on 71 % of the items, where Laya at ≥ 0.8 is right 70–71 % on 60 %. It answers in 31 ms on the GPU against
78–166 ms on 4 CPU threads, and 16 at once take 2.1 s for all 194. The cost to chats beside it is small (a few tok/s).
Not measured: Laya's English-only `laya` checkpoint against its multilingual one on French alone (0.5.4 picks the
multilingual by default); a farm on Ollama or llama.cpp (no decision route there: Laya stays the fallback); the farm's
seat gate does not pass `/v1/systemone` (its allowlist, `seats.js:79`), so the farm's own Classify service would ask vLLM
on loopback. **Verdict: worth a plan** (the owner's question: Classify answered by the vLLM the farm runs, Laya kept on
the CPU for the other engines). Files: `results/n17-classify-*.json` (the scores per item, the headline texts left out); the scripts
`runs/classify_headlines.py` (the set, from the feeds), `classify_laya.py`, `classify_vllm.py`, `classify_score.py`.


# Unlimited-SVG: a picture redrawn as SVG (RTX PRO 6000, beside the live farm, 2026-12-02)

[SVG_TRACE_PLAN](../plans/SVG_TRACE_PLAN.md) step 0, by day while the farm had no clients (owner, 2026-12-02 12:10 and
14:54). **Model:** `baidu/Unlimited-SVG` at revision `b639846504cd82058351bd2db65da17c4a848b6c` (6,672,547,088 bytes of
BF16 weights, sha256 checked against Hugging Face). **Engine:** vLLM 0.33.0 from the trial root `~/lol-vllm-033`, through
`runs/svg_trace/serve.sh` (`trial_serve.sh`, `farm/vllm/serve.sh`): port 8190, `--max-model-len 32768`,
`--max-num-seqs 2`, `--max-num-batched-tokens 2048`, a 1.9 GiB cache (34,944 tokens: one 30k answer), the card's
`FULL_DECODE_ONLY` CUDA graphs, **no `--trust-remote-code`**. **Beside it:** farm-v0.0.58's vLLM serving Qwen3.6, 0
clients throughout; `runs/svg_trace/guard.sh` stopped the trial if a client came, the farm went quiet, or less than
9,216 MiB (document reading's reserve) stayed free.

**What runs.** vLLM resolves the architecture to its own `DeepseekOCRForCausalLM` (the checkpoint's first,
`UnlimitedSVGForCausalLM`, is unknown to it) and its own `deepseek_vl_v2` config, so **none of the repository's Python
runs**. That Python (`modeling_unlimitedsvg.py`) calls `eval()` on the model's output text in its Transformers
`infer()` (lines 65 and 1000–1029, DeepSeek-OCR's geometry mode); the vLLM path never imports it.

**The picture size.** vLLM hard-codes DeepSeek-OCR's 1024 + 640 tiles. `runs/svg_trace/hook/sitecustomize.py` rewrites
the three constants in memory when the module loads (on the SVG server's `PYTHONPATH` only; vLLM's files unchanged).
Checked in the trial venv (1024/640/True → 2048/2048/False, the `__init__` defaults and the model module's copies too),
and by the prompt: **1,060 tokens** with the hook (1,057 for the picture), **696** without.

**Memory** (`nvidia-smi`, Windows): 6.24 GiB of weights (vLLM's log). The first start, with vLLM's default 8,192-token
batches, took **11.2 GiB** during FlashInfer's MoE autotune and the guard stopped it (8,699 MiB free at 14:55:22). With
`--max-num-batched-tokens 2048`: **9,453 MiB (9.2 GiB) at the start's peak, 9,295 MiB (9.1 GiB) once ready, 10,020 MiB
(9.8 GiB) after the requests** (two at once included), the farm's 9 GiB for document reading left free all along.

**Speed and output, one picture at a time** (2048 without tiles). tok/s = reply tokens / (end − first token).

| Picture | Temp. | Reply tokens | First token | Total | tok/s | SVG | What came back (as read by the session) |
|---|---|---|---|---|---|---|---|
| Bar chart | 0 | 737 | 22.46 s ¹ | 23.6 s | 655 | parses, 42 elements | every value and label; January's orange lost; "Févr." → "Fév." |
| Flow diagram | 0 | 881 | 0.19 s | 1.55 s | 648 | parses, 36 | right: boxes, colours, arrows, every label |
| Technical drawing | 0 | 913 | 0.16 s | 1.56 s | 652 | parses, 54 | outline, views, every number and the title block; arrowheads loose, red centre lines lost |
| Map | 0 | 998 | 0.18 s | 1.72 s | 647 | parses, 45 | right, the river's label moved clear of the road |
| Logo (the app's icon) | 0 | 766 | 0.15 s | 1.32 s | 656 | parses, 22 | right, gradient included |
| Worksheet scan | 0 | 1,507 | 0.21 s | 2.62 s | 625 | parses, 65 | all text but one typo ("déclimal"), the table; the pie charts broken, the 4-box rectangle missing |
| Hand drawing, photo | 0.5 ² | 8,990 | 0.20 s | 22.0 s | 412 | **one `<g>` never closed** | wild loops, "Ma maison" → "hnm2ss", the tree lost |
| Hand drawing, photo | **0** | 2,947 | 0.33 s | 5.49 s | 571 | parses, 59 | **all but the red roof**, "Ma maison" right |
| Hand drawing, photo | 0.2 | 3,624 | 0.23 s | 7.03 s | 533 | parses, 73 | the drawing right but the roof; the title garbled |
| Desk (three.js render) | 0.5 ² | 1,390 | 0.18 s | 2.47 s | 606 | parses, 62 | faithful, the light flatter |

¹ The first request after the start (warm-up); the next ones took 0.15–0.33 s. ² The card's advice for photos (0.5–0.8).

**Two at once** (temperature 0): 510–548 tok/s each, about **1,050 tok/s together**; a pair takes its slower picture's
time (worksheet + photo 5.95 s, flow + technical 2.04 s).

**vLLM's default size** (1024 + 640 tiles, 696 prompt tokens, temperature 0; restarted without the hook): 1.4–2.2 s, 670–700
tok/s. The bar chart's bars all came out the same height; the photographed drawing lost the drawing (only the sheet and
"Ma maison", twice); the worksheet invented a "25 %" and laid the rectangle over its question; the technical drawing
kept its arrowheads and centre lines but wrote "Équre". **The card's 2048 is what keeps the content.**

**Reading.** On pictures a teacher draws or prints (charts, diagrams, maps, plans, worksheets, a logo) it gives an
editable SVG with real `<text>` and groups named by meaning (`chart-bars`, `count-labels`, `house`, `tree`) in **1.3–2.6
seconds**, small faults in about half of them. **Temperature 0 by default:** the photographed drawing broke at the
card's 0.5 for photos (one sample each, 0 / 0.2 / 0.5) and that answer left a group open, so a Trace box needs a repair
that closes open groups (or says it failed); real photos, where the card warns of loops at 0, are untested. The first
picture after the first start took 22.5 s and every later one 0.15–0.33 s; the restart answered its first in 0.46 s,
apparently a compile cached on disk after the first start (not checked).
A class of 25 pictures of ~1,300 tokens at ~1,050 tok/s is about 30 s of work in all, measured at two at once only.
Not measured: real phone photos, real scans and photos of objects (the photo and the scan here are simulated, the
object a render); more than two at once; the Spark (arm64); Ollama farms (no vLLM, no service). Files:
`results/svg-trace-2026-12-02/` (a sheet per picture: what the model saw beside its SVG drawn; `run-*.jsonl`), the
scripts `runs/svg_trace/`.

**Real pictures (16:01–16:21, the owner's folder; owner 15:59).** The same server, one at a time at temperature 0, then
the five that failed at 0.5, two at once. Sheets are published only for pictures with no person and no brand: the
owner's phone photos of a red-pen sketch and of a scale model, and two AI images. The ship (its AI containers carry a
shipping company's logo), the line art and the clip art: numbers only.

| Picture | At 0 | At 0.5 (two at once) | What came back (as read by the session) |
|---|---|---|---|
| Phone photo, red-pen sketch | 30,000 tokens, **no end** (a loop: "433 433 …"), 144 s | 6,347 tokens, 16.6 s, parses | stroke for stroke |
| Phone photo, scale model | 30,000, **no end** (one path repeated), 144 s | 16,415, 56.7 s, parses | a good flat version |
| AI photo, a tree | 30,000, **no end**, 144 s | 24,815, 110 s, parses | stylised, fair |
| AI photo, a road | 17,204, 57.4 s, parses | — | a clean illustration |
| AI photo, a ship | 30,000, **no end**, 144 s | 9,084, 26.4 s, parses | good (not published) |
| Dense line art | 30,000, **no end**, 145 s | 16,978, 57.0 s, parses | poor: the lines and the text lost |
| Clip art, a stick figure | 1,796, 3.1 s, parses | — | near-identical |

**Reading.** On photos, the card is right: **0 loops** (four of five photos ran to the 30,000-token cap, 144 s of the
GPU each) and **0.5 finishes** (all five, 17–110 s). On drawings, 0 is right (the first table) and 0.5 broke the
simulated photographed drawing. So the Trace box asks what the picture is (a drawing or a photo) and the farm picks
the sampling; a photo is slow (17–110 s here, against 1.3–2.6 s for a drawing). A run at 0 with vLLM's n-gram
blocker (`NGramPerReqLogitsProcessor`, 35 tokens in a window of 128), which might make one setting fit both, was
stopped by the guard at 16:21:23 before any result: ComfyUI had started beside the farm and the card's free memory fell
to 8,436 MiB. Not measured yet. Files: `results/svg-trace-2026-12-02/r*-*.jpg`, `run-real.jsonl`.

# Qwen4-35B-A3B on Ollama v0.40.21 (RTX PRO 6000, by day, 2026-12-04)

The first test of the model the owner expects to replace Qwen3.6 (2026-12-04 08:56). The model, its engines and what
the results mean: [QWEN4_2026-12-04](../research/QWEN4_2026-12-04.md). **Engine:** Ollama v0.40.21 from the session's
scratch folder on 127.0.0.1:11500 (2 seats, q8_0 KV, flash attention, as the farm sets it), `qwen4:35b-a3b` (Q4_K_M,
36 GB); every request through a scratch farm's gate and LiteLLM (`main`). The Farm app's farm was down (stopped at
08:47, before the test); the GPU was the test's alone.

| What | Qwen4-35B-A3B (Ollama, Q4_K_M) | Qwen3.6 35B-A3B (the farm's vLLM, NVFP4) |
|---|---|---|
| Context | 1,048,576 a seat, 2 seats, 66 GB of the card | 64k a seat as the farm runs it |
| One person | 108 tok/s (short chat), 99 tok/s at 3.3k, first token 2.1 s | 187 tok/s |
| Two at once (chat, 3.3k) | 60 tok/s each, 97 in all, first token ≤ 2.8 s | (serves 64 people at 64k) |
| The gate (28), thinking off / on | **27/28 / 27/28**, 7,439 / 16,740 tokens | 28/28 / 26–27/28, 10,633 / 76–89k tokens |
| The coding agent (5 × 3, room 8192, fence on) | **15/15**, 0 of 95 tool calls failed, 42 s a task | **10/15** the same morning (the live farm, 0 clients), 10 of 146 failed, 21 s a task |
| A picture (`dashboard.png`) | right, 10 s | — |
| French (`fr_probe.py`, thinking on) | 5/5 French, 0 English; tool call right; one slip: *document实物* | not run with this probe |

- **The misses.** Gate off: `math_modpow` (said 12; 7^2026 mod 13 is 4). Gate on: `code_eval_expr` (its parser
  recurses without end). Coding agent: none; the five checks ran what it left, as for every model.
- **Thinking:** the gate's off reached it (0 reasoning characters through the farm). `fr_probe.py` asks off only with
  `chat_template_kwargs`, which the farm's Ollama route drops (LiteLLM maps `think`), so its five answers thought.
- **Ollama's slots** (its log): a conversation that lands on the other slot reprocesses its whole prompt (*forcing
  full prompt re-processing … hybrid/recurrent memory*); checkpoints of 71.5 MiB keep the rest.
- **The coding agent, both rows from one harness:** today's `shell/build/main/studio.js`, the installed dsh
  0.1.7-rc.2, `ide/run.js … 65536 <model> 8192 <the five tasks> 1|2|3`. Qwen3.6 ran on the live farm right after the
  Farm app was started again (10:36–10:40, `usage.clients` 0 before and after): 10/15, its misses wrong expectations
  in its own tests (t1, t5 twice), a Reset 5 px off centre (t2), tests failing on the real `slugify.js` (t3). The
  November row's 11/15 had the fence before its fix. **The agent sends no sampling:** Qwen4 had Ollama's
  (`temperature 1`, `top_p 0.95`, `top_k 20`, the card's thinking values; the model's params also set
  `draft_num_predict 4`, so Ollama likely drafts with the MTP head, not checked), Qwen3.6 the farm's vLLM's.
- **The download:** the pull stalled at 95 % (under 1 MB/s for ~40 min); a second `ollama pull` resumed at 9 MB/s.
- Files: `results/qwen4-35b-a3b-ollama-q4km-think-{off,on}__quality__*.json`,
  `results/qwen4-35b-a3b-ollama-q4km__fr_probe.json`, `results/qwen4-35b-a3b-ollama-q4km__ide-5x3.jsonl`,
  `results/qwen36-farm-vllm-nvfp4__ide-5x3__20261204.jsonl`,
  `results/qwen4-35b-a3b-ollama-q4km__bench__chat__think-off__20261204-102948.json`.

# Qwen4 on Ollama: the recipes' check (RTX PRO 6000, night n° 34, 2026-12-15)

[QWEN4_RECIPES_PLAN](../plans/QWEN4_RECIPES_PLAN.md) step 1: every recipe of LlmOnLan that names a model, run on
Qwen4 as a person would meet it. **Rig:** the Farm app stopped for the night (DECISIONS 2026-12-02), the card the
test's alone; the scratch Ollama v0.40.21 (the Farm app's pin) on 127.0.0.1:11500 with the 12-04 `qwen4:35b-a3b`
(Q4_K_M, 37 GB; 2 seats, q8_0 KV, flash attention); a scratch farm (`main`) in front: 64k a seat, Classify (Laya,
CPU) and document reading on, the reader Qwen4 itself (on Ollama the farm reads with its served vision default). Every
request through the farm's seat gate and LiteLLM. **Qwen3.6** is production's NVFP4 on vLLM, from the dated runs named.

| What | Qwen4 35B-A3B (Ollama, Q4_K_M, 2 seats) | Qwen3.6 35B-A3B (vLLM, NVFP4) |
|---|---|---|
| The coding agent, five tasks × 9, the eight skills (`ide/run.js … 24576`) | **43/45** (t1 9, t2 9, t3 8, t4 9, t5 8); 0 of 257 tool calls failed; median 27 s a task | **33/45** (2026-12-14, side B; side A with four skills 36/45) |
| The skills' own benches (t12–t24 × 3, the page check on) | **35/39** at 24,576 a step: every skill fired where it should and nowhere else; the 4 failures all *max-tokens* (t16 1/3, t22 1/3). At 32,768, what the client sends Qwen4: t16 3/3, t22 2/3 | t16 3/3 at 24576 (2026-12-09); t17–t21, t23–t24 all pass with their skill (2026-12-11 to 14); t22 only *slides fired 0/3* recorded; t12–t13 static 14/15 |
| Pictures (t10 desk, t11 rings, the picture given) | check 6/6; the page runs clean 4/6 (two desks declare `top` twice) | check 4/6 through the agent (2026-12-01: desk 1/3, rings 3/3) |
| Pages from a picture (t6 ui, t7 scene, t8 dashboard, t9 sign-in, × 3) | **12/12**, every page clean; 42–105 s a task | 11/12 (2026-12-01: one sign-in off) |
| r1, the client against the real farm (14) | **12 passed, 1 failed** (Think all), 1 skipped (Ollama cuts a long prompt itself) | 11 passed, 3 skipped (Classify and the reader were off; 2026-12-14) |
| French (`fr_probe.py`, thinking on) | 5/5 French, English 0.0–0.014, the tool call right in 0.7 s; **one slip: *préposition引入*** (2 characters in 332 words) | not run with this probe |
| Long text, ~55k (`longtext_check.mjs`, 20 questions) | **19/20** (wrong at depth 0.925), 0.4–2.3 s a question (the prefix kept on its slot) | 20/20 at ~60k and ~120k (2026-11-20); Qwen3.8 18/20 at 55k |
| Open WebUI through a client (the released v0.2.28 sidecar, `rehearsal --farm --seats --bursts 2`) | 2 clients ready in 17–30 s, both first chats answered, 0 moves; **two people at once through Open WebUI**: both answered, first token 0.15 s, 94–114 words/s each, the answer's first word at 4.1 and 10.5 s (365 and 1,001 words of thinking) | — |

- **What the two columns compare:** each model as a person gets it on a farm, not the two models alone. The engines
  and weights differ (Q4_K_M on Ollama, NVFP4 on vLLM), and the coding agent sends no sampling (its five tasks and the
  skills' benches), so there Qwen4 ran on Ollama's defaults for it (temperature 1.0, top_p 0.95, top_k 20, its card's
  thinking values) and Qwen3.6 on vLLM's. On Ollama, thinking off needs Ollama's own `think` switch, which LOL Vibe, the Computer and the gate send.
- **The coding agent:** the rule was written at 02:13:52 with 14 runs in (DEVLOG): Qwen4 joins LOL Vibe's proven
  models at 33/45 or more. Its two misses: tests failing on the real `slugify.js` (t3), `countWords` not a function
  (t5). `ponytail` fired 26 times, no other skill. Every run ended *completed*. File:
  `results/qwen4-35b-a3b-ollama-q4km__ide-5x9-eight-skills__20261215.jsonl`.
- **The skills' benches** (`…__ide-skills-t10-t24__20261215.jsonl`; its first two lines, t10 and t11 run without the
  picture by a slip of the runner, do not count): `shader-art` 3/3 on t12, t13 and t16, 2/3 on t15, never on t14;
  `threejs` 3/3 on t17–t19; `slides` 3/3 on t20–t21 and 0/3 on the poster (t22), as it should; `computer-box` 3/3 on
  t23–t24. Pages that run clean: one shader (t12) uses `patch`, a word GLSL reserves. **The four failures are Qwen4
  thinking past the step's budget before one big write:** 63,580 and 75,589 characters of reasoning in the cut t16
  steps (36,485 in the one that passed), and the whole 24,576 tokens of one t22 step spent thinking (65,893
  characters, no file). Qwen3.6's largest t16 step was 15.9k. So Qwen4 thinks little on small questions (below) and a
  lot before a whole page.
- **The same two tasks at 32,768 a step** (03:53:57–04:16:45, reps b1–b3, `…__ide-extra__20261215.jsonl`): **t16 3/3, t22
  2/3** (against 1/3 and 1/3 at 24,576). The price is time: t16 took 181, 227 and 500 s (the last 15 steps, 140,401
  characters of reasoning, 67k tokens out); the poster that failed spent the whole 32,768 thinking (87,254
  characters). **32,768 is what LOL Vibe already sends Qwen4:** a model `projects/models.mjs` has no row for gets the
  farm's reply limit (`profileFor`, the snapshot's `replyTokens`, 32,768 by default), which `agentMaxTokens` leaves as
  it is on a 64k seat (its cap there is 45,056). So these three runs are what a person gets; the 24,576 runs above are
  Qwen3.6's own row, a tighter budget than Qwen4 meets in the client.
- **Think all (r1):** ticked 134 tokens, unticked 130. Probed by hand with the Ask box's JSON list format through the
  gate: unticked (`think` and `enable_thinking` false) 0 characters of reasoning; nothing said, 75–138 characters
  (20–40 tokens) for *three cities in France*. The switch reaches Qwen4; the scenario's 30-token margin (Qwen3.6: 119
  against 475) cannot see so short a thought. The three templates ran to their end (180 s with 8 generations, 13 s,
  26 s), Creative coding 3/3, Classify 5/5 with Laya, the PDF by its text layer and by scan. File:
  `…__r1-real-farm__20261215.jsonl`.
- **Speed alone** (the farm's meter, fixed tonight, against a clock here): 186–191 tok/s on replies that end in a tool
  call; 85 on a plain reply while a bench held the other seat. The 12-04 figure, 108 alone, was a short chat.
- **What the capacity page says now** (its catalog has Qwen4 since tonight, an estimate: FP8, ~37 GiB of weights, the
  KV from `config.json`): 23–40 people at 64k on this card, Qwen3.6 48 measured. No vLLM release serves Qwen4
  (v0.35.0), so that number waits for the class sweep of step 3.
- **Open WebUI** (`results/rehearsal-2026-12-150332-2c.json`): the first two runs (`…150245…`, `…150253…`) had one
  person a burst. One of the farm's two seats was still held by the session's own requests a few minutes before (the
  gate keeps a seat 15 minutes, `proxy.seatIdleSec`), so the second client met a 429 *All 2 seats in use*. The farm
  started again, nothing else sent: both clients, both bursts of two. One person alone through Open WebUI (the five
  one-person rounds of the three runs): first token 0.10–0.11 s, 118–147 words/s.
- **Not measured tonight:** the gate (28; 12-04's 27/28 stands, the same weights and Ollama), more than two at once
  (the farm's Ollama has 2 seats), anything on vLLM.

# The Ollama trial: 0.33.0, v0.40.16 and v0.40.21 on gemma4:26b (RTX PRO 6000, by day, 2026-12-04)

**Why:** v0.40.20 repairs Gemma 4's malformed tool calls (ollama#20049) and answers one it cannot parse with an error
instead of a silent empty turn (#20046), the path of LOL Vibe's agent on an Ollama farm serving gemma4:26b; v0.40.21
adds Qwen4. The owner's go, 2026-12-04 11:24. **The rules were written before any run** (DEVLOG, 11:30): night n° 13's
(the section *Ollama 0.40.17 against 0.40.16* above). **The three versions:** 0.33.0 (what the PRO 6000's Farm app
serves: an installed farm keeps its first Ollama), v0.40.16 (the pin since 2026-11-14), v0.40.21.

**How it ran.** `gemma4:26b` (manifest `001e5dafc3c7`, night n° 13's: 17.07 GB model, 1.19 GB projector, 0.46 GB
draft) pulled once by 0.33.0 into a scratch models folder that every version opened with `OLLAMA_NOPRUNE=1`; each
version in turn on 127.0.0.1:11500 with the farm's settings (2 seats, q8_0, flash attention, kept loaded), behind a
scratch farm (`contextLength` 32768); the Farm app was closed (by the owner, 11:19). Coding agent: `ide/run.js`, dsh
0.1.7-rc.2, 32768 reply tokens, the five tasks, **45 a version** in three blocks of 15. **A deviation, corrected:** the
first script ran 15 a version (12:05–12:35); the rules said 45, so 30 more ran (12:38–13:35) with the order of versions
alternated (0.40.21, 0.40.16, 0.33.0, then 0.40.16, 0.33.0, 0.40.21).

| Check | 0.33.0 (this farm's) | v0.40.16 (the pin) | v0.40.21 |
|---|---|---|---|
| GPU memory, model loaded (32k, 2 seats) | 22,292 MiB | 22,440 MiB | 22,446 MiB |
| The gate, thinking off | 28/28, 31 s, 10.8k tokens | 28/28, 22 s, 10.0k | 28/28, 27 s, 10.1k |
| The gate, thinking on | 28/28, 181 s, 80.2k | 28/28, 177 s, 86.4k | 27/28 (`math_digits` cut at 16,384), 166 s, 80.9k |
| One person: first word, writing | 0.37 s, 256 tok/s | 0.33 s, 260 tok/s | 0.32 s, 266 tok/s |
| Two people: first word, writing each | 0.43 s, 165 tok/s | 0.34 s, 173 tok/s | 0.34 s, 192 tok/s |
| **The coding agent, 45 tasks** | **45/45** (15, 15, 15) | **44/45** (15, 14, 15) | **45/45** (15, 15, 15) |
| … wall in all, median a task, longest | 1,661 s, 25.9 s, 113 s | 1,384 s, 22.2 s, 95 s | 1,653 s, 23.9 s, 132 s |
| … tool calls, failed | 387, 47 | 348, 51 | 419, 57 |
| **The fixes' signature:** a first step with no tool call | **0** | **1** (the miss) | **0** |
| … Gemma 4 tool-call parse failures in Ollama's log | 0 | **1** | 0 |

- **The signature, seen once.** v0.40.16, 12:51:39, t4-refactor of pass 5: Ollama logged `gemma4.go:329 "gemma4 tool
  call parsing failed" … "repair failed to produce valid JSON arguments"` on a `todo_write` call written with Gemma's
  `<|"|>` string quotes; the agent's turn ended after one step, 252 tokens, `stop`, no text and no tool call, and the
  task failed (no `money.js`). That is the silent empty turn #20046 turns into an error and #20049's repair addresses.
  v0.40.21 logged no parse failure in 45 tasks, 0.33.0 none either (its log has no `gemma4.go` lines at all; why, not read in
  its code). **One event:** the mechanism matches the fix; the counts (1 against 0) cannot show it alone. Night n° 13 saw
  the same empty turn 3 times in 90 (0.40.16 and 0.40.17).
- **Calls and time.** v0.40.21 made 20 % more tool calls than v0.40.16 and took 19 % longer in all (8 % on the median
  task), as 0.33.0 did; the difference is no-op edits (*old_string and new_string must differ*: 22 against 8, 0.33.0
  15) and two long runs that ended on max-tokens (and passed). Night n° 13 read the same shape (0.40.17, +14 % calls)
  as a lean inside the noise; these rules hold no threshold for it, so it is reported, not counted.
- **Failed calls that are no version's:** dsh's own sandbox check (`@deepseek-ai/dsh-sandbox` `validateEscalationArgs`)
  refuses a `justification` sent without `sandbox_permissions`, 24–26 times in 45 tasks on every version (Gemma 4 adds
  one to its writes); Gemma 4 also asks for tools the agent does not have (`shell`, `run_command`, `execute`,
  `python`: 3, 9 and 4 times). The agent recovers from both; both cost steps.
- **Speed:** within 5 % for one person; for two, v0.40.21 writes 11 % faster each than v0.40.16 (192 against 173).
  Memory within 0.2 GiB.

**Verdict by the rules:** nothing on v0.40.21 is worse than v0.40.16 beyond the noise (the gate's one item is a cut at
16,384, the same item v0.40.16 lost on 2026-11-22; the agent 45 against 44); the signature does not rise (0 against 1).
**The pin may move to v0.40.21** for new installs, the owner's call; it reaches installed farms only with
[OLLAMA_UPDATE_PLAN](../plans/OLLAMA_UPDATE_PLAN.md). Results: `results/trial-{0.33.0,0.40.16,0.40.21}-gemma426__*`.

# llama.cpp b12973 against the pin b12774 (RTX PRO 6000, beside the live farm, 2026-12-05, night n° 27)

The owner's yes of 2026-12-04 16:57 (DECISIONS): a trial, a bump only after it and the owner's yes. b12973's Windows
CUDA 13.5 zip checked against the release's published sha256 (`dc5f735d…`); its CUDA runtime is the same file as
the one cached for b12774 (`c2bf4cc2…`). Both builds the same night, beside production's vLLM (idle, 1 client).

**Document search's vectors: bit-identical.** `embeddinggemma-2-BF16.gguf` served by each build with the farm's own
argv (`embed.js` `argsFor`), 7 documents and 4 queries in English and French with the farm's prefixes: 768 numbers
each, the largest difference **0**, the same ranking for every query (`b12774-171527522` against `b12973-59b716523`).
#33280 (Sentence Transformers' dense projections) changes nothing for this model: indexes in data folders stay valid.

**The farm's cancel test** (`LOL_CANCEL_ENGINE=llamacpp`, b12973's llama-server): **PASS**, all eight paths, the
generation released 9–992 ms after the abort (b12774 on 2026-11-27: 16–990 ms).

**Qwen3.8 27B UD-IQ2_S, 4 slots sharing 64k** (a scratch farm, `binDir` per build, the running binary checked by path;
the farm's flags all accepted, `--no-webui` called deprecated for `--no-ui` by both builds and still honoured: `GET /`
is 404), the 28-item check with thinking off, 4 runs each, and `bench --profile chat --levels 1,4 --rounds 2`:

| | b12774 (the pin) | b12973 |
|---|---|---|
| the 28-item check | **27, 27, 26, 26** | **25, 25, 23, 24** |
| one person | 108.7 tok/s, first token 1.06 s | 113.8 tok/s, first token 1.36 s |
| four at once, each / in all | 55.0 / 204.7 | 55.5 / 202.4 |
| the card (beside production's 78 GB) | about 11.7 GB | about 11.7 GB |

Items failed, of 4 runs: `code_lru` 1 → **4**, `math_modpow` 0 → **3** (*got 7*), `code_palindrome` 0 → **2**,
`code_parse_duration` 4 → 3; wrong answers and code wrapped twice in a fence, none cut short (`finish: stop`). The
ranges do not overlap. **Verdict: no bump to b12973.** Same speed, same vectors, but this quant answers worse on it
at temperature 0.6 with thinking off; the cause (a kernel, the q4_0 cache, sampling) is not looked for. The next
build tried gets the same four runs. Results: `results/n27-lcpp-b12{774,973}-qwen38-ud-iq2s*`.

# The fields sentence: JUSTIFICATION_PLAN step 1 on gemma4:26b and Qwen3.6 (RTX PRO 6000, 2026-12-06, night n° 28)

**Why:** Gemma 4 adds a `justification` to its writes without `sandbox_permissions`, and dsh refuses the call (26 in
45 tasks on 2026-12-04, above). One sentence in a session's first message, *Never add `sandbox_permissions` or
`justification` to a tool call: the project's files need neither.*, measured with the rules written before any run
(DEVLOG 2026-12-06 02:35): kept only if the refusals halve, no task is lost on Gemma, and Qwen3.6 stays at 0 refused
and at least 9 of 15.

**How it ran.** `ide/run.js`, dsh 0.1.7-rc.2 (`shell/dsh/build/dsh-runtime`), the five tasks × 3 a set. Gemma:
`gemma4:26b` (manifest `001e5dafc3c7`, the 12-04 trial's) on a scratch Ollama v0.40.21 (127.0.0.1:11500, 2 seats, q8_0,
flash attention, 31/31 layers on the GPU) behind a scratch farm at 32,768, 32,768 reply tokens. Qwen3.6: the live
farm's vLLM (`assistant`, Sunday), 65,536 a seat, 8,192 reply tokens, as on 2026-12-04. With and without are two
builds of `studio.js`, swapped with `git stash` and checked byte for byte.

| | Passed | Refused | Calls, failed | Median a task |
|---|---|---|---|---|
| gemma4:26b with | 14/15 | **0** | 75, 1 | 27.3 s (shared the GPU with Qwen3.6 until 03:17) |
| gemma4:26b without | 13/15 | 9 | 131, 23 | 24.9 s (alone) |
| Qwen3.6 with (the rule's set) | **6/15** | 0 | 121, 6 | 19.7 s |
| Qwen3.6 without, two sets (added after) | 11/15, 11/15 | 0 | 131, 4–9 | 21.8, 25.4 s |
| Qwen3.6 with, a second set (added after) | 12/15 | 0 | 160, 13 | 37.1 s (shared the GPU) |

- **Gemma 4:** the rule holds (9 → 0 refused, 14 against 13). Its one miss with the sentence is Ollama's parse error
  on a malformed `todo_write` (farm log 03:19:41), the turn ended at step 0; the misses without are its own (a test
  changed, a test's wrong expectation). A refusal costs about one step: after it Gemma sends the edit again without
  the field (5 of 9) or reads first (2), dsh's session logs say. The calls' fall (131 → 75) is mostly one run's loop
  of no-op edits without the sentence (t5 pass 1: 23 calls, 7 of the 10 no-op edits, no refusal), not the sentence.
- **Qwen3.6:** the rule fails on its set (6 of 15). The sets added after seeing it, which do not decide: 18 of 30 with,
  22 of 30 without; its misses everywhere are its own tests' expectations (t1, t3, t5) and the slider's speed (t2).
- **Wall times are not comparable** across these sets: two ran beside each other on the GPU.
- **Verdict by the rules: not kept.** The sentence is not in the code; the owner chooses: every model, Gemma 4 only, or
  none ([JUSTIFICATION_PLAN](../plans/JUSTIFICATION_PLAN.md) ▸ *Step 1's result*).
- **Found on the way:** a relative `LOL_DSH_DIR` (`cygpath -w shell/dsh/...`) made every task fail with *no answer to
  initialize in 60 s*: `resolveRuntime` checked the path from the runner's folder, the spawn ran from the project's.
  Fixed (`path.resolve`), with a test that fails without it.
- Files: `results/justification-gemma426-{with,without}__ide-15__20261206.jsonl`,
  `results/justification-qwen36-{with,without}__ide-30__20261206.jsonl` (each Qwen file is two sets: the first 15 lines
  are the first set).
- **Qwen3.6 again, 45 against 45 (03:38–04:10), its own rules written first** (DEVLOG 03:39): 18 sets in ABBA order
  (W O O W W O O W W O O W W O O W W O), each on its own build, alone on the GPU, the live farm otherwise idle (1
  client). **32/45 with, 32/45 without**, 0 refused both ways, calls 417 and 437, failed 38 and 33, median 19.1 and
  18.6 s. Fisher's exact test p = 1.00: **no cost seen**. Per task the two sides match (t2 and t4 9/9 both; t1, t3, t5
  swing from set to set on both). Files: `results/justification-qwen36-abba-{with,without}__ide-45__20261206.jsonl`.

# J16 at 64k: a class of 48 through production's seat gate (RTX PRO 6000, 2026-12-06, night n° 28)

Production as it stands (farm-v0.0.59, vLLM 0.33.0, Qwen3.6 NVFP4, 64k, Automatic 48, Balanced), nothing changed, a
Sunday night (the weekend rule), the owner's client connected and idle; rules written first (DEVLOG 04:52).
- **`lol bench --people` (each person its own 127.0.0.n), 1,000-token replies:** 48 people × 3 rounds, **144/144
  served, no 429**, first word 0.4 s p50 and p95, 66.0 tok/s a person (median; the slowest 64.4), about 3,050 tok/s in
  all. 50 at once: 48 served, **2 refused** (*All 48 seats on this server are in use*). `results/j16-64k-48people-20261206.json`.
- **`spike_bench.py --profile followup` through the gate, prompts of about 50,100 tokens** (asked 62,000: the bench's
  calibration fell back to 1.35 tokens a word): at 48, first word p95 **3.89 s**, writing p10 **21.4 tok/s**, 0 errors
  (16: 1.40 s / 53.7; 32: 2.71 s / 30.9). The criteria (p95 under 5 s, p10 at 15 tok/s or more) hold at 48.
  `results/pro6000-gate-qwen36-64k-n28__bench__followup-append__think-default__20261206-052515.json`.
- **What it says:** the capacity page's 48 at 64k holds through the real gate; 64 people (which would move the page)
  and J16's main step, 24 at 128k, were not run (a preset change; plans ▸ 3 item 1).
- **Not counted:** a first try at 04:52, spoiled by my own `lol bench --help` holding a seat (DEVLOG 04:52–04:56).

# Basalt on the RTX PRO 6000: Qwen4 35B-A3B, 8-bit, as the farm's engine (session n° 35, 2026-12-16)

**Why:** the owner, 2026-12-16 13:56: *"run basalt as an alternative new engine now and its tests, before tonight"*, and
13:59: *"Today, stop the farm"* ([BASALT_2026-12-16](../research/BASALT_2026-12-16.md),
[BASALT_ENGINE_PLAN](../plans/BASALT_ENGINE_PLAN.md)).

**How it ran.** The card was free: the Farm app was stopped from 15:52:51 and back serving at 16:27.
- **Basalt:** v0.8.0, Windows x64. Its manifest's minisign signature was checked in Python; the zip's SHA-256 matches
  the manifest.
- **The pack:** `jesdga/Qwen4-35B-A3B-Basalt` `Qwen4-35B-A3B-MXFP8.basalt` (61.9 GB, revision `e986e97`, SHA-256 checked).
- **The engine:** Basalt was started **by the farm itself** (phase 1's `external.basalt`) behind a scratch farm.
  - Settings: gate 4580, 64 seats at 64k, `--kv int8 --ple-io ram`, released after 60 s; LiteLLM 1.108.19, its
    `hosted_vllm/` route.
  - It loaded in about 40 s, then held 39–64 GB. It reported 64 slots and an elastic ceiling of 4,194,304 tokens (64
    × 64k).
  - Its drafter drafted 176,890 tokens and 112,857 were accepted (64 %).
- Benches as for vLLM 0.33.0's class sweep (J14, 2026-11-14) and night n° 34's Qwen4 on Ollama. Results:
  `docs/spike/results/basalt080-q4-mxfp8*`.

| Check | Basalt · Qwen4 MXFP8 | Qwen4 on Ollama (n° 34) | vLLM 0.33.0 · Qwen3.6 NVFP4, production's flags (no drafting) |
|---|---|---|---|
| One person: first token, writing | **0.24 s, 435 tok/s** (p10 405) | about 90 tok/s | 254 tok/s (2026-11-18) |
| People, each from its own address (`lol bench --people`, ~700 tokens back) | 30: p95 **0.7 s**, **113.5 tok/s** each · 64: p95 1.3 s, 60.2 tok/s, 0 refused | — | 30: p95 0.2 s, 95 tok/s (J14) or 81.5 (11-18); 48 seats |
| Conversations of 8k, everyone at once (presence penalty 1.5) | 30: p95 2.1 s, p10 50.6 · 48: p95 3.4 s, p10 39.3 · 64: p95 **5.9 s**, p10 32.6 · 0 errors in 142 | — | 30: p95 1.7 s, p10 62 · 64: p95 3.4 s, p10 35 |
| Near-full conversations (~40k), 30 people | p95 2.8 s, p10 51.6; **2 of 30 looped** (cut by LiteLLM) | — | ~50k: p95 3.2 s, p10 35.7 (11-18); 3.3 s, 28 (J14) |
| A burst of 3.2k-token chats (`chat` profile) | 4: 176 tok/s each · 48: p95 8.3 s · 64: p95 10.8 s | — | — |
| The gate's 28, thinking off / on (no presence penalty) | **28/28** (9 s) / 27/28 (17 s) | 27/28 / 27/28 | — |
| The coding agent, five tasks × 9, eight skills (no presence penalty) | **43/45**, median **6.4 s** a task | 43/45, median 26.9 s | Qwen3.6 33/45 (12-14) |
| The skills' benches t12–t24 × 3 (no presence penalty) | **39/39**, median 8 s (32,768 a step) | 35/39 (24,576); t16 3/3 and t22 2/3 at 32,768 | — |
| French, 5 answers (no presence penalty) | 5/5, **no foreign script** | 5/5, one 2-character slip | — |
| Long text, ~55k, 20 questions (no presence penalty) | **20/20** | 19/20 | — |

**What it says:**
- **Speed:**
  - Basalt runs Qwen4 about five times as fast as Ollama for one person, and 1.7 times production's Qwen3.6 (435
    against 254 tok/s).
  - It gives 30 people more speed each (113.5 against 81.5–95 tok/s), with a slower first token (0.7 against
    0.2 s).
  - Qwen3.6 with MTP drafting reached 512 tok/s for one person and 164.8 each for 30 (2026-11-18), but failed 30
    people ~50k deep twice. So production runs it without drafting, and that is the column here.
  - The coding agent's tasks take a quarter of their time on Ollama, at the same score.
- **Seats:** 48 people at 64k pass the class's mark (first token p95 under 5 s, slowest tenth at 15 tok/s or more) on
  8k conversations; at 64 the first token's p95 is 5.9 s. Short questions from 64 addresses pass (p95 1.3 s).
  - A burst of 48 simultaneous 3.2k-token prompts fails the first-token mark (p95 8.3 s): reading prompts, not writing,
    is the limit there.
- **Quality:** at least Ollama's on every check, and the skills' benches complete.

**The presence penalty matters.**
- **Without it,** the bench's synthetic conversations looped: 9 of 142 at 8k, every reply forced to its length or not.
  LiteLLM's guard *"The model is repeating the same chunk"* cut them.
- **With Qwen's own non-thinking setting** (`presence_penalty` 1.5, which the farm already adds for Qwen3.6): 0 at 8k,
  2 of 30 at ~40k.
- A Basalt farm serving Qwen4 sets `external.presencePenalty: 1.5`.
- **Not rerun with it yet:** the agent, the skills, the 28, French and long text ran without the penalty.
  - LiteLLM would add it to every request, the coding agent's thinking ones too, where Unsloth's table gives 0 for
    thinking.
  - The next night reruns the agent and the skills with 1.5 (about 25 minutes, the card free).
- **Without the farm's GPU reserve:** Basalt had the whole card (93.1 GiB free of 95.6 when it started).
  - The farm now leaves room for its plugins (`--vram-reserve-mib`, `3d9350c`). On the live farm's plugins, a boot
    would keep 21.5 GiB free, leaving Basalt about 71 GiB against the 64 GB it held at most here.
  - Basalt sizes its expert cache and KV after the reserve (its `basalt_config.schema.json`), so these rows' speed
    and seats with the reserve are not measured yet: the next night measures 48 seats at 64k with it.
- **What the seats say:** Basalt passes 48 people at 64k on 8k conversations; J14's vLLM passed 64 with Qwen3.6. More
  speed each, not more seats.
- **Engine or model:** Qwen4 runs only here and on Ollama so far. Whether Basalt or Qwen4 makes the difference waits for
  the same benches on vLLM `0.36.0rc0` with Qwen4 (the next night).

**Not measured:**
- the NVFP4 pack (34.4 GB);
- vision;
- Basalt beside another engine on the card;
- the farm's other plugins with it.

# Basalt at 524,288 tokens, with pictures and safe sources (RTX PRO 6000, session n° 36, 2026-12-16 evening)

**How it ran.** The Farm app closed from 21:36:31 (the owner's yes of 21:27). A scratch farm from `main` (`477ecf3` on):
- Basalt v0.8.0 with the same 8-bit Qwen4 pack (now on `F:\LlmOnLan\basalt`), 48 seats, `--max-context 524288`,
  `--kv int8`, `--vision dynamic`, and `--image-remote-only` (new);
- `presencePenalty` 1.5 on every row;
- the plugins off, so Basalt kept 1 GB free; the live farm keeps 10 GB after a switch, more at its start.

Basalt's own `/metrics` at start: 48 seats asked and granted, `max_context` 524,288, a pool ceiling of 7,646,208 tokens,
57.7 GB free beside every expert resident.

| Check | Result |
|---|---|
| A path or `file:` URL named as a document or a picture, and a web address on this computer | **all refused** (`--image-remote-only`); farm-v0.0.64 had the model quote the file (`/v1/responses` `file_url`) |
| A picture inline (PNG, red left, blue right) | *"Red, Blue"*, 0.9 s |
| A 492,395-token prompt, a fact at 60 % | found, first token **21.4 s** |
| 30 / 48 people, 8k conversations | p95 **2.1 s** / **3.3 s**, decode p10 53.9 / 42.3: **48 pass**, as at 64k |
| 30 people with two people sending fresh ~300k-token documents back to back | p95 **14.4 s**, p10 18.7: **fails** the first-token mark; the long ones 8/8 found, first token 19.5–34.1 s |
| 30 people with **one** person sending fresh ~300k-token documents back to back | p95 **14.8 s**, p10 19.3: **fails** the same way; each 303k document read in about 12.4 s, 6/6 found |
| **1,048,576 tokens** (the farm restarted at that window): a 983,270-token prompt, a fact at 30 % | found, first token **53.1 s**; the same prompt again **0.2 s** (Basalt's conversation cache) |
| The coding agent, five tasks × 9 | **42/45**, median 7.1 s a task (the release check ran beside it); 43/45 without the penalty |
| The skills' benches t12–t24 × 3 | **39/39**, as without the penalty |
| The client's release check (packaged v0.2.28, Open WebUI 0.14.0) | **passed**, `errors` empty |

- **What waits while a long document is read:** the others' first word. Basalt reads a prompt longer than 16,384
  tokens beside the decoding slots, and a short request goes first at the end of the current chunk (its
  `running.md`). The decode of those already answering stays above the mark's 15 tok/s.
- The long-sender rows are the worst case: each document new to Basalt's cache, a new one sent as soon as the last was
  answered, so a read is always under way. One sender costs the others as much as two: while a long new document is
  read, a short request's first word waits for it (about 12 s for 300k tokens), not just for one chunk.
- **A follow-up on a long document is fast:** the 983k prompt asked again answered in 0.2 s.
- **The presence penalty 1.5 costs nothing measurable:** the agent 42/45 (43/45 without), the skills 39/39 (39/39).
- **What this means for a class:** at 524,288 the class passes as at 64k, and a document of hundreds of pages is read
  whole. While someone's long new document is read, the others' first words wait about as long as that read.

# vLLM 0.36.0rc0 on the RTX PRO 6000: Qwen4 refused, Qwen3.6 at production's settings (night n° 37, 2026-12-17)

**How it ran.** The Farm app closed from 02:04:47 (the night rule). A trial root `~/lol-vllm-036rc0`: `vllm[audio]==0.36.0rc0`
from its commit's wheels (`86057816`), torch 2.14.0+cu132 (the owner's 13:13 yes (3): previews in a trial root, for
measurement only). Served with `trial_serve.sh` on 8190, behind a scratch farm (gate 4780, 48 seats, `presencePenalty`
1.5), so requests took the same gate and LiteLLM route as production's and as n° 36's Basalt rows.

**Qwen4 FP8 (`Qwen/Qwen4-35B-A3B-FP8`):**
- It loads and serves without `--trust-remote-code`: 37.78 GiB of weights; a 3,250,191-token cache in 40 GiB; at most
  6.2 conversations of 524,288.
- **But every chat is refused:** *"The qwen4 tokenizer mode requires native chat encoding"*. vLLM's Qwen4 renderer
  needs the checkpoint's own tokenizer, which loads only with `--trust-remote-code`.
- Stopped there, as DECISIONS says (the default of 2026-12-07). DEVLOG 2026-12-17 02:00 has what that code is.

**Qwen3.6 NVFP4, production's checkpoint and arguments** (64k, 40 GiB of FP8 cache, 128 sequences, no drafting) without
`--mamba-cache-mode`:
- rc0 refuses to start with that flag; it is gone since vLLM 0.35.0.
- It loaded 20.28 GiB in 21.9 s; its cache is 3,172,901 tokens, 48.4 conversations of 64k, as production's.
- The same Marlin NVFP4 path as production's 0.33.0.

| Check | vLLM 0.36.0rc0 | production's vLLM 0.33.0 |
|---|---|---|
| One person (`chat`) | **298 tok/s**, first token 0.09 s | 254 tok/s (2026-11-18) |
| 4 people | 208 tok/s each | — |
| 48 / 64 people, 3.2k-token chats at once | p95 1.1 s / 1.5 s, p10 45.2 / 35.6: **64 pass** | — |
| 8k conversations, the bench's reply length: 30 / 48 / 64 people | p95 1.6 / 2.6 / 3.4 s, p10 66.7 / 47.4 / 36.8: **64 pass** | 30: p95 1.7 s, p10 62 · 64: p95 3.4 s, p10 35 |
| ~40k conversations, 30 / 48 people | 30: p95 **3.2–3.4 s**, p10 36–38 in three runs (a first run 4.7 s); 48: p95 5.3 s, p10 24–25: **30 pass** | ~50k, 30: p95 3.2 s, p10 35.7 (11-18); 3.3 s, 28 (J14) |
| The coding agent, five tasks × 9 | **35/45** | 33/45 (2026-12-14) |
| The skills' benches t12–t24 × 3 | **38/39** | — (Basalt with Qwen4: 39/39) |

- **`--natural` with Qwen3.6:** the 8k rows averaged 9.8 tokens a reply, so a rate over 5 tokens is overhead
  (decode p10 7.7 tok/s). The rows above use the bench's reply length, as production's column did. n° 36's Basalt
  rows were `--natural`, with Qwen4 answering about 83 tokens.
- **What it says for the farm's vLLM bump:**
  - Dropping `--mamba-cache-mode` is needed (plans ▸ 1, item 7).
  - rc0 is as fast as 0.33.0 at 64k, and faster for one person; long follow-ups the same.
  - **The ~40k row, four runs:** the first after the server's start gave p95 4.7 s; the next three 3.27 and 3.36 s with
    `--enable-mamba-shared-prefix-checkpoint` (rc0's own option for Mamba prefixes) and 3.23 s without it, from a fresh
    start each way. So the option changes nothing measurable here. Why the first run was slower is not proven: vLLM said
    FlashInfer's precompiled kernels were missing, so it compiles them as each shape first appears.
  - One request of 60 in one of those runs was cut by LiteLLM's repeated-chunk guard: the bench's forced length
    (`ignore_eos`) makes the model write past its end, as in earlier forced-length rows.

## Basalt started the way the live farm would boot on it (night n° 37, 2026-12-17 03:47–03:51)

The case T14 opens: an operator leaves Basalt serving, and the Farm app starts again on it. The scratch farm from `main`
had the live farm's plugins on:
- document search ran, and was up before Basalt;
- document reading ran, with nothing loaded in Ollama: its 9 GiB were kept free;
- the SVG tracer was on but could not start (no vLLM at the scratch root). A 10 GiB CUDA allocation held its share once
  Basalt was up, as its vLLM would.

So Basalt started with `--vram-reserve-mib 20480` (9 + 10 + 1; document search already running).

| Check | Started with the plugins' reserve | n° 36, plugins off (1 GB kept) |
|---|---|---|
| Seats granted, experts on the card | **48 of 48, 10,240 of 10,240** | 48, all |
| Pool ceiling | 5,848,832 tokens; 4,607,232 live once the 10 GiB was held | 7,646,208 |
| 30 / 48 people, 8k conversations (`--natural`) | p95 2.1 / 3.3 s, p10 53.8 / 38.8: **48 pass** | 2.1 / 3.3 s, 53.9 / 42.3 |
| A 492,395-token document's fact | found, first token **22.1 s** | 21.4 s |

No preemption. So a farm that restarts on Basalt serves the class as one switched from the panel does.

# Qwen4 on the farm's llama.cpp b13368: MTP off and on (RTX PRO 6000, the Farm app closed, night n° 38, 2026-12-18)

The build the farm pins since tonight (b13368, v1.2.0; b12774 refused Qwen4's GGUF). **Rig:** the Farm app closed by
the night rule at 03:31 (0 clients), back at 03:48 on Basalt with its 48 seats; the card the test's alone. A scratch
farm (its own ports, beacon off, the fake Ollama as its host, plugins off) with `llamacpp.model` the absolute path of
Ollama's `qwen4:35b-a3b` blob (Q4_K_M, 36.07 GB, 56.4 B parameters; the same file as n° 34's Ollama rows), the farm's
own argv (`llamacpp.argsFor`: q4_0 KV, flash attention, `--cache-ram`, 8 seats sharing 131,072 tokens,
`--n-gpu-layers 999`), every request through the farm's gate and LiteLLM. `spike_bench.py bench --profile chat`
(3.26k-token prompts, ~512 tokens back, thinking off) and the 28-item gate. Each bench was run twice: the first after a
fresh start is slower to the first token (4.2–4.4 s for one person, both MTP off and on; six short chats before did
not warm it), the second is the row (a server warmed by the first; below).

| | llama.cpp b13368, MTP off | llama.cpp b13368, MTP on (`draft-mtp`, 2 a step) | Ollama v0.40.21 (n° 34) | Basalt MXFP8 (n° 35) |
|---|---|---|---|---|
| One person: first token, writing | 1.9 s, **205 tok/s** | 1.9 s, **215 tok/s** | 2.1 s, 99 tok/s | 0.24 s, 435 tok/s |
| Two at once, each | 128 tok/s (p95 3.2 s) | 132 tok/s (p95 2.9 s) | 60 tok/s | — |
| Four at once, each (all at once / steady p95) | 65 tok/s (5.8 / 1.7 s) | 64 tok/s (6.2 / 3.1 s) | — | 176 tok/s |
| Eight at once, each, and all together | 38 tok/s, 298 in all (9.6 / 2.7 s) | 39 tok/s, 287 in all (11.2 / 2.8 s) | — | (48 seats) |
| People passing the bench's rule (p95 < 5 s, p10 ≥ 15) | 2 (4 and 8 fail only on the first, simultaneous round) | 2 | — | — |
| The gate's 28, thinking off | **28/28** (24 s) | 26/28 (two code items) | 27/28 | 28/28 |
| GPU memory | 24.5 GB | 25.4 GB | 66 GB at 1M a seat | 57.5 GB with its plugins |

- **MTP gives about 5 % to one person and nothing at 2–8** on this bench: llama.cpp's log reads a draft acceptance of
  0.47–0.58 (mean 1.9–2.2 tokens a step) on the bench's forced, synthetic text (`ignore_eos`); natural replies may
  accept more, not measured. Its 26/28 is one run against MTP off's one run.
- **How fast a prompt is read depends on the text** (llama-server's own *prompt eval* lines): the bench's varied
  prose at about **1,150 tok/s** (3.5 s for 4,030 tokens), repetitive test text at 6,000–8,300 (a mixture of experts
  reads varied text with more experts; real documents are varied). And it **warms over minutes**: four bench runs
  in a row straight at one fresh llama-server (no gate) waited 5.2, 4.4, 4.0, 3.6 s for one person's first token
  (`--natural` or not), each run with new text (a random nonce: no cache hit). So the first-token times above are a
  warmed server's; a farm just started is slower for its first minutes. Why it warms is not known (the experts the
  text touches, Windows' residency of GPU memory: neither checked). Not the gate (the same direct), not `--cache-ram`
  (a fresh server with and without it: 0.64 s then 0.38 s on repetitive text). Files: `results/n38-qwen4-lcpp-direct-*`,
  `results/n38-bisect-*`.
- **Only 24.5 GB of the card for a 36 GB file:** with `--fit off` the same (+23.1 GB), and prompts at 6,190 tok/s, so
  nothing was moved to the processor; llama.cpp ignores the MTP block's tensors with MTP off (30 *unused tensor*
  lines). Where the other ~11 GB of the file goes was not found (the farm's log keeps none of llama.cpp's buffer lines).
- **What it means:** on Blackwell, Basalt stays the Qwen4 engine (2–3× these numbers, 48 seats); llama.cpp b13368 is
  about twice Ollama for one or two people on the same file (Ollama's 66 GB held 2 × 1M tokens, these rows 131k shared:
  not a like-for-like memory figure). A Qwen4 entry in the farm's llama.cpp list would be a plan, for the owner.
- Files: `results/qwen4-35b-a3b-llamacpp-b13368-q4km-mtp{off,on}{,-run2}__bench__chat__think-off__20261218-*.json`,
  `results/qwen4-35b-a3b-llamacpp-b13368-q4km-mtp{off,on}__quality__think-off__*.json`.

# llama.cpp b13368 against b12774: the four runs (RTX PRO 6000, beside the live farm, night n° 38, 2026-12-18)

Night n° 27's rule for a bump: *"the next build tried gets the same four runs"*. The same rig as its b12973 trial: a
scratch farm per build (`llamacpp.binDir` to each build unpacked in scratch, the running binary checked by its path),
the farm's default llama.cpp model **Qwen3.8 27B UD-IQ2_S** with its picture projector, 4 seats sharing 64k, the
28-item check thinking off ×4, `bench --profile chat --levels 1,4 --rounds 2`; beside the live farm (Basalt, 0
clients; 61.8 GB in all).

| | b12774 (the old pin) | b13368 (the pin since tonight) |
|---|---|---|
| the 28-item check | **25, 25, 24, 25** | **24, 25, 25, 25** |
| one person | 107.7 tok/s, first token 1.10 s | **117.1 tok/s**, 1.10 s |
| four at once, each / in all | 53.0 / 203 | **64.1 / 221** |

Items failed, of 4 runs: b12774 `code_parse_duration` 4, `code_eval_expr` 4, `code_roman` 3, `math_modpow` 1,
`math_digits` 1; b13368 `code_eval_expr` 3, `code_lru` 3, `math_modpow` 3, `code_parse_duration` 2, `code_roman` 1,
`code_palindrome` 1. **13 misses each: the ranges overlap, the bump holds** by the rule. Two things to watch, not
explained: b13368 misses `code_lru` and `math_modpow` as b12973 did on 12-05; and tonight b12774 itself scored 24–25,
not 12-05's 26–27: the same rig, but another neighbour on the card (vLLM on 12-05, Basalt tonight) and two weeks of
the bench's own changes between. Results:
`results/n38-lcpp-b1{2774,3368}-qwen38-ud-iq2s*`.

# Mistral 5 Nano on spark-2cb5: llama.cpp master (MISTRAL5_PLAN step 2, 2026-12-18 12:15–16:25)

`NemoChonk-Nano-95B-A7B-Preview` (95 B, ~7 B active a token, MXFP4 experts, 1M context, pictures, effort low/high/max):
ggml-org's MXFP4 GGUF (59.9 GB) and `mmproj` (3.4 GB), sha256 = the Hub's, on **llama.cpp `master` at `2af321339`**
(build 13463; no release had Nano yet), CUDA sm_121. **Rig:** `llama-server` on the Spark's loopback (`-ngl 999 -fa on`,
65,536 tokens shared by 4 seats, `--jinja`, the `mmproj`), reached from the PRO 6000 through an SSH tunnel; the Spark's
farm beside it (its Ollama, 0 clients for the measurements). Detail: DEVLOG 2026-12-18 14:41 and 16:25.

| | Mistral 5 Nano, llama.cpp master (Spark) | Qwen4-35B-A3B (for scale) |
|---|---|---|
| The gate's 28 (Mistral's sampling, temperature 1.0, top_p 1.0) | **28/28** at effort low (148 s), **28/28** at high (259 s) | 27/28 on Ollama (n° 34), 28/28 on Basalt (n° 35) |
| One person writing (`bench --profile chat`, effort low) | **21.6 tok/s**, first token 4.0 s; MTP on 23.4 | 68–69 tok/s on Basalt, same Spark (T14 B) |
| Two / four at once, each | 19.8 / 13.8 (52 in all); MTP on 14.1 / 8.6 | — |
| The coding agent, five tasks × 9, the eight skills (`ide/run.js … 65536 nano 24576`) | **45/45** (each task 9/9); 0 of 334 tool calls failed; median **107 s** a task (t1 41, t2 187, t3 109, t4 82, t5 122) | **43/45**, median 27 s (Ollama, PRO 6000, n° 34); 6.4 s (Basalt MXFP8, PRO 6000) |
| French, a picture, a tool call | right (CM2 answer, red\|blue picture, `write_note` both fields) | right |

- **The first 45/45 since the eight skills (2026-12-14), and the first with no tool call failed** (Gemma 4 26B's 45/45
  on 12-04 had no skills and 47 failed calls of 387), on a model that writes at a third of Qwen4-on-Basalt's speed on
  the same Spark. The agent ran with MTP on and LOL Vibe's own request (no effort sent: Nano's default, high), so its times
  include Nano's reasoning; nobody else on the server. One run of 45, not ABBA against Qwen4 on the same rig.
- **MTP:** better alone (+8 %), worse shared (draft acceptance 0.36–0.43 on the bench's forced text).
- **On Basalt, built from PR #3023 at `d2028fcb86`** (2026-12-18 17:43–17:46, same Spark, nothing else loaded but the
  farm's plugins; the pack converted from Mistral's release by the PR's converter, 55.147 GiB): loaded in 4.7 s (52 GB:
  50.5 on the GPU's side, 1.5 in RAM), 262,144 tokens, MTP on (verify window 4), **one seat** (the PR refuses
  `--max-running` for mistral5). **Pictures, after a one-line local change:** with `--vision dynamic` the PR's server
  stopped at once (*"this model file has no vision projector (vision/mmproj); drop --vision"*) because its converter
  writes the encoder into the `gguf` section (`v.*`, `checkpoint_mistral5.py`) while the server's in-engine branch
  still asks for a `vision/mmproj` section (`serve/engine/modelfile.py`); mistral5 declares `in_engine_vision` and its
  engine checks the `v.*` tensors itself (`model.cpp`). With that check skipped for mistral5 (18:26): `images=on`, a
  red|blue square right (2.6 s) and `ide/pictures/dashboard.png` read right (*"1,240 kWh"*, *"Main hall — 520 kWh"*,
  3.1 s; through the farm 5.4 s). Two pictures, not the PR's parity check. One person,
  short prompts: **34.6 tok/s at effort low, 31.2 at high, 27.5 over a 1,699-token story**, first token 0.3–0.7 s;
  through the farm 32.4 tok/s with 60 % of the drafts kept. French at both efforts and `write_note` right.
- **Against llama.cpp on the same prompts** (`bench --profile chat`, ~4,019-token prompts, effort low; Basalt's own
  line per request, 38 that ended by themselves, 17:51–18:01): first token **2.4 s** (llama.cpp 4.2 with MTP, 4.0
  without), the prompt read at 1,746 tok/s, writing **31.4 tok/s** median (p10 29.8; llama.cpp 23.4 with MTP, 21.6
  without), 57 % of drafts kept: **1.34× llama.cpp's writing, 1.75× sooner to the first token.** Far from the PR's
  75–100 tok/s on an RTX 5090 (the Spark's memory is ~7× slower). The bench's own level (one person, 2 requests, 0
  errors) finished at 17:52 and wrote its file: first token **2.43 s**, **31.44 tok/s**, the same as Basalt's lines.
  It then kept sending ~4k-token requests (why: not found; it was run without the llama.cpp run's `--warmup-burst 2`)
  until stopped at 18:01, because it went around the farm's gate and held the owner's one seat. Basalt ends a reply
  under its own thinking budget (*"thinking budget 269 tokens, output cap 538 (answer-room auto)"*, from `max_tokens`)
  where the bench asks `ignore_eos`, so replies were 266–423 tokens, not ~500. The gate's 28 and the agent not run on
  it yet.
- **On the Basalt v0.9.0 release** (2026-12-19 02:12–02:13, the same Spark, the same pack and test script; 4 slots,
  one request at a time): effort low **48.4 tok/s** (first token 0.58 s), high 48.2 (0.25 s), a 2,739-token story
  **52.5**; French, `write_note` and both pictures right, pictures with no patch. **About 1.5× the PR build** on these
  short prompts, 2.2–2.4× llama.cpp's one person. **Through the Spark's farm** (gate port 4000, farm-v0.0.67, one IP;
  02:15–02:21): the gate's 28 **28/28 at effort low (80 s)** and **28/28 at high (186 s)** (llama.cpp 148 s and 259 s);
  `bench --profile chat` (~3.3k-token prompts, effort low, `--warmup-burst 2`): one person first token **1.35 s**,
  **48.7 tok/s**; two 32.5 each (58.8 in all); four **22.6 each (84.7 in all)**, the first simultaneous round's first
  token p95 5.03 s (the rule's 5 s: 2 people by the rule, 4 pass steady). llama.cpp: 21.6 / 19.8 / 13.8 each. The bench's
  `vram` column is the PRO 6000's (its `nvidia-smi`), not the Spark's. **The coding agent's 5 × 9 through the farm
  (03:04–03:44): 45/45** (each task 9/9), median **48 s** a task (t1 23, t2 76, t3 53, t4 46, t5 45; llama.cpp's
  107), 309 tool calls, 2 failed and recovered within their task (a read of a file not yet written). Run on the Spark's
  IPv4 (10.10.16.218). A first start by the name `spark-2cb5` lost its first two tasks in 1.4 s with no tool call (`end:
  error`), then passed the next five by the same name; the cause was not found (a later run by the name passed too). I
  first blamed IPv6 there: wrong (DEVLOG 2026-12-19 04:16). **French** (`fr_probe.py`, effort low, 04:24–04:26):
  **5/5 French**, English 0.0, **no slip into another script** (Qwen4: none on Basalt, one on Ollama), the tool call right in
  1.2 s. **Long text** (`longtext_check.mjs`, ~54.7k tokens, 20 questions from start to end, through the farm):
  **20/20** with 4,096 for the answer (04:33–04:41; Qwen4 20/20 on Basalt, 19/20 on Ollama; Qwen3.6 20/20 at ~60k). With the check's usual 24
  tokens it scored 0/20, every answer empty: Nano always reasons first and spent the 24 thinking, so the check now
  takes the answer's room as a seventh argument (default 24, the earlier runs unchanged).
  Files: `results/n39-mistral5-nano-basalt090-spark-gate*`.
- **On the RTX PRO 6000, Basalt v0.9.0 windows-x64** (MISTRAL5_PLAN step 4; 2026-12-19 03:49–04:07, the card to
  itself: the Farm app closed by the night rule, 0 clients; the same pack copied from the Spark, sha256 checked; 16
  slots × 262,144, MTP on, direct on loopback). Basalt placed each expert's home in page-locked RAM (47.7 GB) and the
  dense part on the card (4.3 GB), copies of experts filling the card beside (55–59 GB used in all). **One person 243–267
  tok/s**, first token 0.07–0.59 s; French, `write_note` and both pictures right (0.7 s each). The gate's 28: **28/28 at
  low (17 s)** and **at high (40 s)**. `bench --profile chat` (~4k-token prompts, effort low): 1 → **255 tok/s** (first
  token 0.28 s), 2 → 177 each, 4 → 102 (376 in all), 8 → 62 (448), **16 → 34 each (545 in all, first token p95 3.2 s):
  16 people pass**: 16 is the slots I gave (`--max-running 16`), not a ceiling measured; past them (48, 64) requests
  queue and fail the rule. The card was the test's alone, plus ~48 GB of page-locked RAM: not measured beside the farm's
  plugins. **Against Qwen4 on Basalt on the same card** (night n° 35, the table above: one person 435 tok/s, 48 seats at
  512k, 28/28, the agent 43/45 at 6.4 s): Nano writes at **0.59×** its speed. **The
  coding agent's 5 × 9: 44/45** (t5-tdd once: its tests failed an assertion), median **12.4 s** a task (t1 6.6, t2 22.9,
  t3 12.4, t4 12.6, t5 12.4), 330 tool calls, none failed: **a tie with Qwen4 on Basalt here (43/45 at 6.4 s), at twice
  its time a task**; one run each, not ABBA (the bench swings a few tasks a set). The Spark: 45/45 at 48 s.
  Files: `results/n39-mistral5-nano-basalt090-pro6000*`.
- Files: `results/n38-mistral5-nano-basalt-pr3023-spark__bench__chat__*.json`,
  `results/n38-mistral5-nano-lcpp-2af3213-spark-effort-{low,high}__quality__*.json`,
  `results/n38-mistral5-nano-lcpp-spark-mtp{off,on}__bench__chat__*.json`,
  `results/n38-mistral5-nano-lcpp-2af3213-spark__ide-45.jsonl`.

---

# The coding lab: four models on Basalt v0.10.0, on the RTX PRO 6000 and two DGX Sparks, with Claude beside them (2026-12-19/20)

[CODING_LAB_PLAN](../plans/CODING_LAB_PLAN.md) steps 1 to 4 (the owner, 2026-12-19 20:15); what it means is in
[the report](../research/CODING_LAB_REPORT_2026-12-20.md). This section says how each number was taken. Raw files:
`results/s0219-*` (the label says model, pack, engine and machine).

**The machines.** The RTX PRO 6000 **alone**: the Farm app closed from 2026-12-19 19:26 (a Saturday evening: the
weekend rule), 0 clients before, ~1.5 GB of the card held by the desktop. spark-2cb5 with its farm's own engine (the
hand-started Nano) stopped for the runs and put back after; spark-59f9 with **its farm's Qwen4 left loaded and
idle beside the test** (0 clients): its numbers are a Spark shared with a loaded farm, not a Spark alone.

**The engine.** Basalt **v0.10.0** (released 2026-12-19 16:37 UTC), `windows-x64` on the PRO 6000 and `linux-arm64`
on the Sparks (each archive checked against the release's digest), started by hand on loopback and reached directly
(a Spark through an SSH tunnel from the PRO 6000, where every client script ran): **no LiteLLM, no seat gate**.
`--max-context 262144`, pictures on (`--vision dynamic`), `--health-loading 503`; on the PRO 6000 64 slots
(`--max-running 64`) and `--vram-reserve-mib 4096` unless a label says 16 or 32 slots; on a Spark 16 slots and a
12,288 MiB reserve.

| Model | Pack | Flags beside those | Sampling |
|---|---|---|---|
| Qwen4-35B-A3B | `Qwen4-35B-A3B-MXFP8.basalt` (62 GB, the farm's file, read only); NVFP4 on a Spark | `--kv int8 --ple-io ram` (`direct` on a Spark), as the farm serves it | temp 0.6, top_p 0.95, top_k 20 |
| Mistral 5 Nano (preview) | `Mistral-5-Nano-Preview-MXFP4.basalt` (59 GB, sha256 `f7c3ce6b…`, converted on spark-2cb5: MISTRAL5_PLAN) | none; MTP on | temp 1, top_p 1 |
| Muse Glimmer 1.5 30B | `Muse-Glimmer-1.5-30B-NVFP4.basalt` (19 GB, sha256 `81e22de2…`, `jesdga/Muse-Glimmer-1.5-Basalt`, built from Meta's NVFP4 release) | `--kv int8`; its DFlash 2 drafter on (`--spec 16`, the default) | temp 1, top_p 0.95, top_k 64 |
| DeepSeek-V4.1-Flash-1214 | `UD-IQ1_M` (260 GB, sha256 `2417c22e…`, on an NVMe disk) | 4 slots, `--ram-reserve-mib 12288` | temp 1, top_p 1 |

Nano and Glimmer also on **llama.cpp b13507** (win CUDA 13.5, Unsloth's `UD-Q4_K_XL` GGUFs with their `mmproj`, 16
slots, 262,144 of unified KV): the labels with `lcpp13507`.

**The measures.** `spike_bench.py quality` (the gate's 28, `reasoning_effort` low then high, 4 at a time);
`spike_bench.py bench --profile chat` (~4k-token prompts, effort low, `--warmup-burst 2`; the class rule: first word
p95 under 5 s and decode p10 of 15 tok/s; *every round* counts the first one, where all start in the same instant;
*later rounds* is the bench's `steady`); `runs/fr_probe.py` (five classroom prompts and a tool call) and
`runs/longtext_check.mjs` (~55k tokens, 20 questions, 4,096 tokens to answer); `ide/run.js` (LOL Vibe's agent: the
five tasks × 9, the 21 design tasks `t6`–`t26` once with pictures declared, the tiers of `ide/LAB_TIER.md` with
32,768 tokens a reply); `ide/cc-run.js` (Claude Code 2.1.353 headless, `Bash(node:*)` its only shell: on Claude, or on
the local model through Basalt's Anthropic route); `blender/run.py` (16 requests through Blender Lab's MCP server into
Blender 5.1.1, headless × 3 on the PRO 6000 and × 2 on a Spark, and once in the Blender open on the desk, with its
window tools).

*The tables below are the output of `node docs/spike/runs/coding_lab_tables.js`, which reads the result files: a figure
changes there, never by hand here.*

<!-- coding-lab tables: generated from the result files -->

**Speed** (`bench --profile chat`, ~4k-token prompts, effort low; each cell: tokens a second for each person · first word p95 in s, every round (later rounds)):

| Run | 1 | 2 | 4 | 8 | 16 | 32 | 48 | 64 | All at once, most | By the rule: every round / later rounds |
|---|---|---|---|---|---|---|---|---|---|---|
| `deepseek41-flash-iq1m-basalt0100-pro6000` | 120 · 2.9 (2.9) | 56 · 4.0 (2.8) | 34 · 10.3 (2.8) |  |  |  |  |  | 117 at 4 | 2 / 4 |
| `mistral5-nano-basalt0100-pro6000` | 249 · 0.3 (0.3) | 169 · 0.3 (0.3) | 102 · 0.5 (0.3) | 63 · 0.7 (0.6) | 38 · 3.2 (0.9) |  | 27 · 27.6 (27.8) | 30 · 37.3 (39.9) | 578 at 16 | 16 / 16 |
| `mistral5-nano-basalt0100-pro6000-32slots` | 250 · 0.3 (0.3) | 176 · 0.3 (0.3) | 102 · 0.5 (0.3) | 65 · 0.7 (0.6) | 40 · 3.1 (0.9) | 22 · 7.9 (2.0) |  |  | 659 at 32 | 16 / 32 |
| `mistral5-nano-basalt0100-pro6000-64slots` | 155 · 0.4 (0.3) | 134 · 0.3 (0.3) | 95 · 0.7 (0.7) | 58 · 0.7 (0.3) | 38 · 3.4 (1.5) | 21 · 8.2 (1.3) | 15 · 11.9 (2.5) | 9 · 15.7 (3.9) | 674 at 48 | 16 / 32 |
| `mistral5-nano-basalt0100-spark` | 45 · 1.6 (1.6) | 33 · 2.9 (3.1) | 23 · 5.6 (1.8) | 15 · 11.8 (3.3) | 9 · 23.2 (3.6) |  |  |  | 137 at 16 | 2 / 4 |
| `mistral5-nano-lcpp13507-ud-q4kxl-pro6000-mtp` | 69 · 1.0 (1.0) | 37 · 1.2 (1.2) | 21 · 3.7 (1.5) | 11 · 6.8 (2.3) | 6 · 18.9 (4.3) |  |  |  | 94 at 16 | 4 / 4 |
| `mistral5-nano-lcpp13507-ud-q4kxl-pro6000-nomtp` | 145 · 0.9 (0.9) | 123 · 1.9 (1.9) | 75 · 3.5 (1.1) | 42 · 7.2 (1.8) | 21 · 15.3 (2.6) |  |  |  | 325 at 16 | 4 / 16 |
| `muse-glimmer15-lcpp13507-ud-q4kxl-pro6000-dflash2` | 133 · 1.1 (1.1) | 111 · 1.2 (1.2) | 78 · 3.4 (1.2) |  |  |  |  |  | 270 at 4 | 4 / 4 |
| `muse-glimmer15-lcpp13507-ud-q4kxl-pro6000-plain` | 84 · 1.1 (1.1) | 69 · 1.1 (1.1) | 62 · 3.5 (1.2) | 42 · 6.1 (1.3) | 21 · 15.0 (2.5) |  |  |  | 341 at 16 | 4 / 16 |
| `muse-glimmer15-nvfp4-basalt0100-pro6000` | 224 · 0.3 (0.3) | 157 · 0.5 (0.5) | 106 · 0.7 (0.5) | 62 · 1.3 (0.8) | 41 · 4.5 (3.7) | 24 · 11.1 (1.6) | 16 · 17.3 (3.3) | 12 · 23.9 (2.8) | 771 at 64 | 16 / 48 |
| `muse-glimmer15-nvfp4-basalt0100-pro6000-with4coding` — 28: 25 · 9.6 (1.6) |  |  |  |  |  |  |  |  | 724 at 28 | 0 / 28 |
| `muse-glimmer15-nvfp4-basalt0100-pro6000-with4coding-long` — 28: 23 · 1.7 (1.2) |  |  |  |  |  |  |  |  | 618 at 28 | 28 / 28 |
| `muse-glimmer15-nvfp4-basalt0100-spark` | 37 · 1.8 (1.8) | 24 · 3.7 (2.3) | 19 · 6.9 (6.0) | 13 · 14.3 (3.5) | 7 · 29.7 (7.8) |  |  |  | 113 at 16 | 2 / 2 |
| `qwen4-class-glimmer-coders-basalt0100-pro6000-with4coding-two` — 28: 18 · 2.2 (1.7) |  |  |  |  |  |  |  |  | 514 at 28 | 28 / 28 |
| `qwen4-mxfp8-basalt0100-pro6000` | 458 · 0.2 (0.2) | 345 · 0.2 (0.2) | 177 · 0.3 (0.2) | 134 · 0.7 (0.7) | 69 · 1.2 (0.4) | 49 · 5.1 (1.2) | 34 · 7.5 (1.6) | 26 · 9.9 (2.1) | 1536 at 64 | 16 / 64 |
| `qwen4-mxfp8-basalt0100-pro6000-with4coding` — 28: 52 · 4.5 (1.2) |  |  |  |  |  |  |  |  | 1283 at 28 | 28 / 28 |
| `qwen4-mxfp8-basalt0100-pro6000-with4coding-long` — 28: 36 · 0.8 (0.8) |  |  |  |  |  |  |  |  | 969 at 28 | 28 / 28 |
| `qwen4-nvfp4-basalt0100-spark` | 105 · 0.7 (0.7) | 66 · 0.8 (0.8) | 52 · 2.0 (1.3) | 32 · 2.7 (0.9) | 20 · 8.2 (2.0) |  |  |  | 323 at 16 | 8 / 16 |

**What each answers** (the gate's 28 at low / high effort with its time; passes of runs and the median time of a task):

| | Gate's 28 | French, tool call | 55k text | Five tasks × 9 | 21 design tasks | Blender, headless | Blender, open |
|---|---|---|---|---|---|---|---|
| Qwen4-35B-A3B, PRO 6000 | 28/28 (12 s) / 27/28 (17 s) | 4/5, yes | 20/20 | 45/45, 7.9 s | 20/21, 22.3 s | 46/48, 2.3 s | 16/16, 2.4 s |
| Mistral 5 Nano, PRO 6000 | 28/28 (18 s) / 28/28 (42 s) | 5/5, yes | 18/20 | 44/45, 12.5 s | 20/21, 45 s | 48/48, 5.6 s | 16/16, 8.1 s |
| Muse Glimmer 1.5, PRO 6000 | 28/28 (11 s) / 28/28 (33 s) | 5/5, yes | 20/20 | 45/45, 10.3 s | 21/21, 17.1 s | 47/48, 6.5 s | 15/16, 5.6 s |
| DeepSeek-V4.1-Flash, PRO 6000 | 28/28 (90 s) / 27/28 (101 s) | 5/5, yes | 20/20 |  |  | 32/32, 16.9 s |  |
| Qwen4-35B-A3B, spark-2cb5 | 27/28 (35 s) / 28/28 (50 s) |  |  | 42/45, 23.1 s | 21/21, 65 s | 32/32, 7.6 s |  |
| Mistral 5 Nano, spark-2cb5 | 28/28 (82 s) / 28/28 (185 s) |  |  | 42/45, 52 s | 19/21, 217 s | 32/32, 26.4 s |  |
| Muse Glimmer 1.5, spark-59f9 | 27/28 (67 s) / 28/28 (175 s) |  |  | 45/45, 41.3 s | 15/21, 60.4 s; pictures again 5/6, 118 s | 31/32, 34.4 s |  |
| Nano, llama.cpp, PRO 6000 | 28/28 (28 s) / 28/28 (46 s) |  |  | 44/45, 20.3 s |  |  |  |
| Glimmer, llama.cpp, PRO 6000 | 28/28 (31 s) / 28/28 (88 s) |  |  | 44/45, 26.6 s |  |  |  |
| Claude Sonnet |  |  |  |  | 23/26, 18.9 s |  |  |
| Claude Opus |  |  |  |  | 25/26, 111.4 s |  |  |

**The harder tiers** (passes of runs, median time of a task; the project tier with the mean share of hidden cases, turtle then sheet):

| Model, tool | Lab tier | Project tier | Repo tier, 3 bugs | Repo tier, a feature to a contract |
|---|---|---|---|---|
| Qwen4-35B-A3B, PRO 6000, LOL Vibe's agent | 14/18, 41 s | 1/6, 200 s (91 %, 61 %) |  |  |
| Qwen4-35B-A3B, PRO 6000, Claude Code on it | 17/18, 65 s | 5/6, 228 s (99 %, 100 %) |  |  |
| Mistral 5 Nano, PRO 6000, LOL Vibe's agent | 17/18, 65 s | 5/6, 984 s (100 %, 99 %) |  |  |
| Mistral 5 Nano, PRO 6000, Claude Code on it | 18/18, 60 s | 5/6, 374 s (100 %, 99 %) |  |  |
| Muse Glimmer 1.5, PRO 6000, LOL Vibe's agent | 15/18, 26 s | 6/6, 167 s (100 %, 100 %) | 3/3, 79 s | 3/3, 127 s |
| Muse Glimmer 1.5, PRO 6000, Claude Code on it | 18/18, 24 s | 6/6, 120 s (100 %, 100 %) | 3/3, 94 s | 3/3, 129 s |
| DeepSeek-V4.1-Flash, PRO 6000, LOL Vibe's agent | 12/12, 144 s | 3/4, 1201 s (100 %, 65 %) | 3/3, 179 s | 3/3, 1201 s |
| DeepSeek-V4.1-Flash, PRO 6000, Claude Code on it | 18/18, 140 s | 4/4, 736 s (100 %, 100 %) | 3/3, 387 s | 3/3, 400 s |
| Qwen4-35B-A3B, spark-2cb5, LOL Vibe's agent | 4/6, 183 s |  | 2/3, 540 s | 1/2, 1007 s (+1 void) |
| Qwen4-35B-A3B, spark-2cb5, Claude Code on it | 6/6, 447 s |  | 3/3, 405 s | 3/3, 859 s |
| Qwen4-35B-A3B, spark-59f9 (4 slots, beside the farm's own), LOL Vibe's agent |  | 1/2, 1047 s (100 %, 98 %) |  | 1/3, 1016 s |
| Qwen4-35B-A3B, spark-59f9 (4 slots, beside the farm's own), Claude Code on it |  | 2/2, 766 s (100 %, 100 %) |  |  |
| Mistral 5 Nano, spark-2cb5, LOL Vibe's agent | 6/6, 427 s |  | 3/3, 486 s (+2 void) | 0/3, 1201 s |
| Mistral 5 Nano, spark-2cb5, Claude Code on it | 6/6, 344 s |  | 3/3, 395 s | 3/3, 1196 s |
| Muse Glimmer 1.5, spark-59f9, LOL Vibe's agent | 6/6, 135 s | 2/2, 1019 s (100 %, 100 %) | 3/3, 520 s | 3/3, 642 s |
| Muse Glimmer 1.5, spark-59f9, Claude Code on it | 6/6, 166 s | 2/2, 737 s (100 %, 100 %) | 3/3, 353 s | 3/3, 427 s |
| Qwen4 through spark-59f9's farm, Claude Code on it | 6/6, 343 s |  |  |  |
| Claude Sonnet, Claude Code | 18/18, 30 s · 3.33 $ | 5/6, 128 s (100 %, 98 %) · 2.21 $ | 9/9, 122 s · 2.52 $ | 6/6, 166 s · 2.67 $ |
| Claude Opus, Claude Code | 18/18, 87 s · 12.78 $ | 6/6, 308 s (100 %, 100 %) · 8.35 $ | 9/9, 165 s · 11.94 $ | 3/3, 396 s · 7.74 $ |

**A class chatting while people code, on one card** (the chat sessions' numbers, then the coding runs'; the pass is the first round's first word under 5 s and the slowest tenth at 15 tok/s, or the same from the second round on):

| Run | Chatting | Requests, time | Each, tok/s (p10) | First word p95: first round / later | Passes the rule | The coding runs |
|---|---|---|---|---|---|---|
| `muse-glimmer15-nvfp4-basalt0100-pro6000-with4coding` | 28 | 56, 40 s | 25 (23) | 10.1 / 1.6 | later rounds | 4/4, 254 s (100 %, 100 %) |
| `muse-glimmer15-nvfp4-basalt0100-pro6000-with4coding-long` | 28 | 560, 368 s | 23 (22) | 10.5 / 1.2 | later rounds | 4/4, 479 s (100 %, 100 %) |
| `qwen4-class-glimmer-coders-basalt0100-pro6000-with4coding-two` | 28 | 840, 523 s | 18 (16) | 10.5 / 1.7 | later rounds | 4/4, 433 s (100 %, 100 %) |
| `qwen4-mxfp8-basalt0100-pro6000-with4coding` | 28 | 56, 19 s | 52 (38) | 4.6 / 1.2 | yes | 2/4, 498 s (97 %, 100 %) |
| `qwen4-mxfp8-basalt0100-pro6000-with4coding-long` | 28 | 1680, 586 s | 36 (34) | 4.5 / 0.8 | yes | 4/4, 1009 s (100 %, 100 %) |

<!-- end of the generated tables -->

**Read with the tables:**

- **Qwen4 on the PRO 6000** gives 1,536 tok/s to 64 people (26 each). At 32 in the same instant its first word p95 is
  5.06 s against the rule's 5 s: the *every round* figure stops at 16 for that 0.06 s. One answer of the gate at high
  effort was wrong (27/28). French: four answers clean, the fifth (a lesson plan, 574 words) holds two Chinese
  characters, *"6比较"*: the slip of 2026-12-04 and of night n° 34 on Ollama, on Basalt too.
- **Nano pays for slots it cannot fill:** one person gets 249–250 tok/s with 16 or 32 slots and 155 with 64; 48 at
  once fail the rule either way. With 16 slots, the 48 and 64 levels queue behind the
  slots (first word 28–37 s): that row's last two cells are the queue, not the model.
- **Glimmer's DFlash 2 drafter** is on in Basalt by default; on llama.cpp it lifts one person from 84 to 133 tok/s and
  was not measured past 4 people. **Nano's MTP on llama.cpp slows it** (69 against 145 for one).
- **The Sparks' runs came through an SSH tunnel** from the PRO 6000 while it ran its own tests: the client's
  computer was busy, the Spark's GPU was the test's. spark-59f9 held its farm's Qwen4 beside Glimmer the whole time:
  with 16 slots Glimmer's cache took the memory left and every picture was refused (*"no device memory for the image
  encoder"*: the six picture tasks of the 21, and the row's 15/21); with 4 slots × 131,072 and 8 GB kept free both
  test pictures were read and five of those six tasks pass (`…-spark-4slots__ide-pictures`).
- **The agent's misses.** On the PRO 6000: Qwen4 `t16-rewrite-big-page`; Nano `t5-tdd` once of nine and
  `t11-scene-rings`; Glimmer none. On a Spark: Nano `t5-tdd` three times of nine, `t10-scene-desk` and
  `t11-scene-rings`; Qwen4 `t2-p5` once and `t3-tests` twice of nine; Glimmer none of the five tasks. Blender: Qwen4 `b09-spiral-stairs` and
  `b16-black-render` once each (PRO 6000, headless), Glimmer `b12-scatter` once headless and once in the open Blender
  on the PRO 6000 and once on a Spark (three of the six times it met it, each at the bench's 30 steps; the Spark's
  miss was left out of this line until 2026-12-21), Nano none.
- **The lab tier's misses by LOL Vibe's agent:** Glimmer `t28-oklch` three times of three (its conversion constants
  wrong: pure red comes out at chroma 0.34 and hue 70°, where OKLCH gives 0.26 and 29°); Qwen4 `t27-svg-bounds` twice (arcs wrong; one answer never returned
  and the check stopped it), `t29-gcode` and `t30-midi` once each; Nano `t30-midi` once. Through Claude Code, which
  runs `node`, the same models miss one run in 54 (Qwen4, `t29`).
- **The project tier** is graded: the turtle language on 56 hidden programs, the sheet engine on 40 hidden sheets; a
  run passes at 100 %. Qwen4 by LOL Vibe's agent: 43, 56 and 54 of 56, and 32, 34 and 7 of 40 (the last returned
  `undefined` for every cell).
- **Claude's cost** is what Claude Code reports for each run, summed. The five tasks and the 21 design tasks with
  Claude (the column *21 design tasks* holds all 26 for it) ran once, with LOL Vibe's skills copied in as Claude
  Code's project skills: Sonnet 4.05 $, Opus 27.81 $. All Claude runs: 83.70 $ (Sonnet 15.08 $, Opus 68.62 $); the
  result files hold 83.40 $ of it, one Sonnet run on `t39` having been set aside (0.30 $; LAB_TIER says why).
- **Two checks were corrected after Claude's first answers** showed them stricter than their own rules (`t29`: a pen
  lifted twice; `t34`: `2^-1`); the old answers were checked again from their folders. No local model had run them.
- **A race in Basalt's health route** (2026-12-20 02:03): with `--health-loading 503` the first probe, two seconds
  after the start, got 200 before the load began. The speed test that followed is clean (its warm-up waited for the
  load); later runs wait for a real chat answer first.
- **The limits.** `ide/run.js` cuts a task after 20 minutes and `ide/cc-run.js` after 25; a cut run is checked on the
  files it left, so a row can pass at the limit (its time then reads 1,200 or 1,500 s).
- **The repo tier** is two sets on this repository's own farm code (`ide/LAB_TIER.md`): three bugs from its history
  (`t35`–`t37`, the fix's test hidden), and, added on 2026-12-20 at 02:50 because Claude fixed every bug every time,
  three features of 50 to 70 lines to add from a written contract (`t38`–`t40`, checked by the tests the real commit
  added). Claude on the three features: Sonnet 6/6 at 166 s (2.67 $), Opus 3/3 at 396 s (7.74 $).
- **Void rows.** A fault of `ide/run.js` ended the task after a cut one at once (`stopped`, about 1 s, no step): three
  rows, Qwen4's `t40` on spark-2cb5 and Nano's `t36` and `t37` there. Fixed at 05:48 with its check (LAB_TIER); the
  rows stay in their files and the tables count them apart (*+N void*). Qwen4's three contract tasks ran again on
  spark-59f9 with the fixed harness.
- **The Sparks' harder tiers ran once a task** (hours at a Spark's speed). Glimmer on spark-59f9 with 4 slots ×
  131,072 beside the farm's loaded Qwen4, as its pictures run. Qwen4's project tier and its second pass of the
  contract tasks on spark-59f9 too: a second copy of the model (the farm's own pack, read only, 4 slots × 131,072,
  33.6 GiB) beside the farm's loaded one, 0 clients.
- **Claude Code through a farm** (`qwen4-nvfp4-farm0067-gate-spark`): `--base-url http://<spark-59f9>:4000`, model
  `assistant`, the farm as released (farm-v0.0.67: the seat gate, LiteLLM at that release's pin, 1.108.19, Qwen4 on Basalt 0.8.0, 8 slots).
  The lab tier once: 6/6, 343 s a task; `t27` was cut at 25 minutes with a file that passes.
- **DeepSeek-V4.1-Flash-1214** (the PRO 6000 alone, 4 slots × 262,144): loaded in 65 s (89.8 GB of the card, 132 GiB
  in memory in all, the rest of the 260 GB pack left on the NVMe disk). Its Blender time is the median of 32 requests
  (16.95 s; the runner's own line prints the upper middle value, 18). Its lab tier by LOL Vibe's agent ran twice
  (12 runs), not three times: the night's hours. Its repo tier by LOL Vibe's agent ran once (11:08 to 12:13 on
  2026-12-20, a third load of the pack): the three bugs 428, 179 and 50 s; of the three features, `t38` and `t39`
  were stopped by the harness at its 20-minute limit while the agent still worked (49 and 57 steps), and the hidden
  tests passed on the files as they stood; `t40` ended by itself in 680 s. 319 tool calls on the three features, 5
  of them failed (a read past a file's end, four reads at a wrong path).
- **A class chatting while four code** (`…-with4coding__bench__chat…json` and `…__cc-with28chatting.jsonl`, Qwen4 and
  Glimmer on the PRO 6000, 64 slots). Four `ide/cc-run.js` runs start together on the local model, each in its own
  folder (`t33-turtle`, `t34-sheet`, twice); 20 s later `spike_bench.py bench --profile chat --levels 28 --extend ""
  --warmup-burst 2` holds 28 sessions for two rounds. Qwen4: 56 requests, 0 errors, decode median 52.5 and p10 37.7
  tok/s, first word p95 4.52 s (the first round 4.59 s, the second 1.19 s), 1,283 tok/s in all, 19 s of wall time,
  50.2 GB of the card at the bench's peak; the coders 380, 629, 453 and 542 s (alone: 228 s), `t33` 55 and 54 of 56,
  `t34` 40 of 40 twice. Glimmer: decode 25.2 and 22.6, first word 9.62 s (10.05 s, then 1.65 s), 724 tok/s, 40 s,
  31.7 GB; the coders 197, 263, 260 and 248 s (alone: 120 s), all four at 100 %. The class's rounds overlap only the
  first 19 and 40 s of the coding runs: the chat figures are under coding load, the coders' times mostly are not
  under chat load.
- **The same with a class that keeps writing** (`--rounds 20`; `…-with4coding-long…`, `…__cc-with28chatting-long.jsonl`),
  Glimmer, 64 slots: 560 requests in 368 s, 0 errors, decode median 23.0 and p10 22.1 tok/s, first word p95 1.69 s
  over all rounds (the first 10.5 s, the later ones 1.24 s), 618 tok/s in all, 32.4 GB; the coders 487, 471, 470 and
  522 s, all four at 100 %. The class wrote from 20 s after the coders' start to about 100 s before their end.
- **Two engines on the one card** (`s0219-qwen4-class-glimmer-coders-basalt0100-pro6000…`, tag `two`). Glimmer first
  (port 18314, 4 slots × 131,072, `--kv int8`, reserve 4,096 MiB: 20.4 GB), then Qwen4 (port 18311, 32 slots ×
  262,144, `--kv int8 --ple-io ram`, **reserve 16,384 MiB**: 57.9 GB with both loaded, 66.6 GB at the peak). 28
  sessions on Qwen4 for 30 rounds (840 requests in 523 s, 0 errors): decode median 17.7 and p10 16.0 tok/s, first
  word p95 2.17 s (the first round 10.5 s, later 1.71 s), 514 tok/s in all, the card at 98 %; meanwhile four
  `cc-run.js` runs on Glimmer: 406, 479, 406 and 459 s, all four at 100 %. The likely reason for the class's drop,
  not checked: two processes take turns on the card where one engine batches all its streams.
- **Qwen4 with a class that keeps writing** (`--rounds 60`, 64 slots, the same files with `long`): 1,680 requests in
  586 s, 0 errors, decode median 36.1 and p10 33.6 tok/s, first word p95 0.79 s over all rounds (the first 4.54 s, the
  later ones 0.77 s), 969 tok/s in all, 52.6 GB at the bench's peak (87.2 GB when the coders ended); the coders 1,050,
  1,386, 954 and 968 s (alone: 228 s), all four at 100 %. The class wrote for the first ten minutes of the coders' 16
  to 23. Like for like, the two-engine class on Qwen4 (17.7) is half this one.

# Basalt's 16 seats on a DGX Spark, through its own farm (spark-59f9, 2026-12-21 12:28–12:37, by day)

**Why:** the owner, 2026-12-21 12:22: *"3, yes you can even do it right now"* (the question: may a session load one
Spark to measure 16 seats through its own farm at 524,288, and give new setups 16 if it passes). The farm's Basalt setup
wrote 8 on a Spark, chosen before Basalt was measured there.

**How it ran.** spark-59f9 as it serves: farm-v0.0.67 (its Farm app as the user unit `lol-farm-app-0067r`), the farm's own
Basalt v0.8.0, `Qwen4-35B-A3B-NVFP4.basalt`, 524,288 tokens a person, pictures on, `pleIo direct`, no password, 0
clients, the holidays. Its `farm.log` (5.26 MB, which a restart empties) and config copied first to
`~/lol-session-d1221/`. One run at the 8 seats it had, then `external.parallel` 8 → 16 in its config and the unit
restarted (12:29:36; Basalt served at 12:30:03, the gate *16 seat(s)* at 12:30:10). The bench ran **on the Spark**,
through the farm's seat gate on port 4000, each person from its own 127.0.0.<n> (the gate seats an address): turn 1,
everyone at once on a new ~4,000-token text of varied words (*from a cold start*); turns 2 and 3, each person asks again
in the same conversation as soon as the last answer ends (*once under way*); replies of 32 to 283 tokens, median about
110, thinking off. Script: `docs/spike/class-bench/class-bench.mjs`.

| Seats | People | From a cold start: first word p95, slowest tenth | Once under way: first word p95, slowest tenth |
|---|---|---|---|
| 8 | 8 | 5.57 s, 29.6 tok/s: fails by 0.6 s | 1.38 s, 26.3: passes |
| 16 | 8 | 4.99 s, 21.2: passes, at the line | 0.36 s, 32.1: passes |
| 16 | 12 | 6.20 s, 25.4: fails | 0.51 s, 29.6: passes |
| 16 | 16 | 7.90 s, 21.4: fails | 0.65 s, 21.2: passes |
| 16 | 16, again | 7.78 s, 22.3: fails | 0.68 s, 22.5: passes |

- **16 people pass once a session is under way; 8 from a cold start.** The same as the coding lab's engine alone (16
  seats, 262,144): the farm's gate and LiteLLM, and the window of 524,288, change nothing that shows here.
- **From a cold start every first word arrives together** (p50 = p95): Basalt reads all the new texts, then writes for
  everyone. 16 new 4,000-token texts take about 7.8 s to read on a Spark.
- **So 16 seats:** a ninth person is no longer refused a seat the Spark can serve. A room where everyone sends a new
  long text in the same second waits up to 8 s for the first word; a group working at its own pace does not.
- **spark-59f9 stays at 16.** Its config before: `~/lol-session-d1221/lol.config.before-16-seats.json`. The farm's
  setup writes 16 on a Spark from now (`basaltSetup.js` `blockFor`, *on `main`*).
- **Seen in passing:** the Spark's farm log says *Ollama was ALREADY RUNNING on http://127.0.0.1:11434 — this farm did
  not start it* at its start, the same message the PRO 6000's farm gives since the night of 2026-12-21. Not looked into.
- **Not measured:** Basalt v0.10.0 (the farm pins v0.8.0); every plugin on; replies of a thousand tokens.
- Files: `results/spark59f9-farm067-basalt080-qwen4nvfp4-524k-class-*-20261221.json` (no reply text kept).

**Again on Basalt v0.10.0 (2026-12-23 09:25–09:27, by day; the owner's yes of 08:59 and 09:07).** spark-59f9 on
farm-v0.0.69 (its unit `lol-farm-app-0069`), the panel's *Update Basalt* (v0.10.0 beside v0.8.0 in 13 s), then the
Farm app restarted so Basalt starts from the new folder (`pgrep`: `basalt-v0.10.0-linux-arm64`; why a restart was
needed: the session's DEVLOG, 2026-12-23). The same pack, 524,288, 16 seats, pictures on, 0 clients, the same script.

| Seats | People | From a cold start: first word p95, slowest tenth | Once under way: first word p95, slowest tenth |
|---|---|---|---|
| 16 | 8 | 4.47 s, 35.0 tok/s: passes (v0.8.0: 4.99 s, 21.2) | 0.39 s, 37.0: passes (0.36 s, 32.1) |
| 16 | 16 | 7.76 s, 21.8: fails (7.90 s, 21.4) | 0.71 s, 22.7: passes (0.65 s, 21.2) |
| 16 | 16, again | 7.25 s, 22.6: fails (7.78 s, 22.3) | 0.83 s, 23.4: passes (0.68 s, 22.5) |

- **The same answer: 16 people once under way, 8 from a cold start.** v0.10.0 reads the 8 cold texts 0.5 s sooner and
  writes them faster (the slowest tenth 35.0 tok/s against 21.2); at 16 the two versions are within a run's spread.
- Files: `results/spark59f9-farm069-basalt0100-qwen4nvfp4-524k-class-*-20261223.json` (no reply text kept).

**Again on Basalt v0.11.0 (2026-12-23 13:17–13:22, by day; the owner's yes of 13:11).** The farm pins v0.10.0, so its
*Update Basalt* cannot fetch v0.11.0: the release was installed by hand beside v0.10.0 in the farm's `.basalt` folder,
step for step as `basaltSetup.js` `ensureRelease` does. That means `release.json`'s minisign signature checked with the farm's
`PUBLIC_KEY`, the archive's 108,422,552 bytes and sha256 checked against it, a new `.venv` from the Farm app's own Python
3.12.14 with v0.11.0's pins (the only change: pillow 12.3.0 → 13.0.0), and the farm's import check. Every flag the farm
passes is in v0.11.0's `serve --help` as in v0.10.0's (`--ple-io` and `--vram-reserve-mib` are in neither help, as before);
the help adds `--vision-cache-mib` (default 1024). The Farm app (farm-v0.0.70) stopped with SIGTERM at 0 clients, its
config's `external.basalt.root` alone moved to the new folder, then started again as `lol-farm-app-0070-b0110`: Basalt
served in 20 s, the farm up at 13:18:17, `pgrep` on `basalt-v0.11.0-linux-arm64`. The same pack, 524,288, 16 seats,
pictures on, 0 clients, the same script, the bench first (no request before it).

| Seats | People | From a cold start: first word p95, slowest tenth | Once under way: first word p95, slowest tenth |
|---|---|---|---|
| 16 | 8 | 3.96 s, 34.9 tok/s: passes (v0.10.0: 4.47 s, 35.0) | 0.39 s, 36.1: passes (0.39 s, 37.0) |
| 16 | 16 | 7.63 s, 21.9: fails (7.76 s, 21.8) | 0.57 s, 23.7: passes (0.71 s, 22.7) |
| 16 | 16, again | 7.44 s, 22.1: fails (7.25 s, 22.6) | 0.63 s, 22.1: passes (0.83 s, 23.4) |

- **The same answer: 16 people once under way, 8 from a cold start.** v0.11.0 gives 8 cold texts their first word 0.5 s
  sooner (3.96 s against 4.47); every other number is within a run's spread of v0.10.0's. Its release notes' gains are
  for one request at a time on an RTX 5090; a class on a Spark sees none of them here.
- **After the bench:** an inline picture (left half red, right half blue) through the gate answered *Red blue* (0.58 s,
  112 prompt tokens, thinking first); a tool call gave `get_weather {"city": "Lyon"}` (0.35 s, `finish_reason`
  `tool_calls`).
- **The panel would offer a downgrade:** its state read `release: {version: 0.11.0, latest: 0.10.0, running: 0.11.0}`,
  and `admin/index.html` shows *Update Basalt* whenever `version !== latest`, so a farm on a release newer than its pin
  is offered the older one. A pin bump never meets it; a hand install does.
- Files: `results/spark59f9-farm070-basalt0110-qwen4nvfp4-524k-class-*-20261223.json` (no reply text kept).

**And on the PRO 6000, the live farm (2026-12-23 15:22–15:29, by day; the owner's word of 15:20: *"test Basalt on the
PRO 6000 now"*).** farm-v0.0.70, Qwen4-35B-A3B-MXFP8, 48 seats, 524,288, pictures on, Windows. One client (the owner's
own) connected throughout. v0.11.0's `windows-x64` zip was checked against the signed manifest (106,434,979 bytes), unpacked
beside v0.10.0 in `F:\LlmOnLan\basalt`, and given a `.venv` from the same Python 3.12.10 as v0.10.0's (pillow 13.0.0 the
only change; every farm flag in its help). The switch: the config, settings and log copied, the Farm app closed by its
window (*Farm stopped*, no Basalt left), only `external.basalt.root` changed, the app reopened through Explorer (healthy
in 44 s). A-B-A, the same script from this computer through the gate on 4000:

| People | v0.10.0 | v0.11.0 | v0.10.0 again |
|---|---|---|---|
| 16, cold start: first word p95, slowest tenth | 2.68 s, 78.7 | 2.90 s, 85.2 | 3.17 s, 83.3 |
| 16, under way | 0.26 s, 81.2 | 0.18 s, 82.3 | 0.22 s, 82.4 |
| 32, cold start | 4.85 s, 55.7; 4.80 s, 55.3: passes | **5.17 s, 51.3; 5.10 s, 53.9: fails** | 4.85 s, 49.3; 4.85 s, 51.2: passes |
| 32, under way | 0.40 s, 52.5; 0.49 s, 49.0 | 0.86 s, 60.1; 1.01 s, 55.4 | 0.84 s, 56.5; 0.90 s, 59.9 |

- **One difference held across the runs:** 32 new ~4,000-token texts at once wait about 0.3 s longer for their first
  word on v0.11.0 (5.10–5.17 s against 4.80–4.85 s in four v0.10.0 runs). That crosses the class rule's 5 s line.
- The under-way first word moved between the two v0.10.0 sets as much as against v0.11.0: drift, not the release.
  Everything else is within a run's spread.
- On v0.11.0 an inline picture answered *Red blue* (0.53 s) and a tool call gave `get_weather {"city": "Lyon"}`.
- **The same card also held the owner's Twinmotion (its view rendering) and Unreal Editor** through all three sets (62
  GB in use with them, against about 49 GB for the farm alone this morning). The A-B-A bracketing holds, but under that
  load a 0.3 s gap says less: measure again with the editors closed and 0 clients before moving the pin.
- **Put back on v0.10.0 at 15:27:57**; the farm pin stays v0.10.0 (asked). Files:
  `results/pro6000-farm070-basalt01{0,1}0-qwen4mxfp8-524k-48seats-class-*-20261223.json` (no reply text kept).

**Again, the editors closed (16:58–17:03; the owner, 16:57: *"yes, I closed twinmotion and unreal, test Basalt now"*).**
The card held 55.9 GB at 3 % use before it, the owner's client connected, no seat used. The same switch both ways, A-B-A,
four runs a set (16, then 32 three times):

| | v0.10.0 | v0.11.0 | v0.10.0 again |
|---|---|---|---|
| 16, cold start: first word p95 | 2.45 s | 2.85 s (first run after the start) | 3.24 s (first run after the start) |
| 32, cold start: first word p95 | 4.72, 4.70, 4.66 s: pass | **5.06, 5.06, 5.29 s: fail** | 4.80, 4.81, 4.72 s: pass |
| 32, under way: first word p95 | 0.60, 0.63, 0.74 s | 0.77, 0.95, 0.93 s | 0.91, 0.78, 0.77 s |
| 32, cold start: slowest tenth | 56.5, 55.4, 53.8 tok/s | 50.1, 52.8, 53.9 | 52.9, 49.0, 52.7 |

- **Confirmed: on this card v0.11.0 reads 32 new ~4,000-token texts at once 0.3–0.6 s more slowly.** That is
  5.06–5.29 s in five runs over two rounds, against 4.66–4.85 s in ten runs of v0.10.0, so it fails the class rule
  where v0.10.0 passes. The rest is within a run's spread; a 16-person first run after a start is slow on both.
- On the DGX Spark (NVFP4, Linux, 16 seats) v0.11.0 was equal or better (above). This is Windows, MXFP8, 48 seats.
- **The farm's pin stays v0.10.0** (DECISIONS 16:57: it moves only if v0.11.0 holds the class rule). The live farm is
  back on v0.10.0 (17:02:05); v0.11.0's folder stays beside it in `F:\LlmOnLan\basalt`.
- Files: `results/pro6000-farm070-basalt01{0,1}0-qwen4mxfp8-524k-48seats-noeditors-class-*-20261223.json` (no reply
  text kept).

# Mistral 5 Nano, the Hub's Basalt pack, switched to from the panel (RTX PRO 6000, 2026-12-21 14:11–14:17, by day)

**Why:** the farm's Basalt library (2026-12-21) lists the Hub's Nano pack (`jesdga/Mistral-5-Nano-Basalt` at `3a568342`,
sha256 `a4112e81…`), which is **not** the file the coding lab measured (`f7c3ce6b…`, converted on spark-2cb5). The
holidays: the Farm app closed 14:11:22 to 14:15:36 (0 clients; its log copied first), back with its five plugins at
14:17:32, 50.3 GB of the card as before.

**How it ran.** The pack downloaded from the Hub at its pinned revision (55.14 GiB in 1 h 26, 10.9 MB/s), its sha256 the
Hub's. A scratch farm from `main` (its own ports, Basalt v0.10.0, the stand-in Ollama) **switched to it with the panel's
own Serve** (`POST /lol/admin/basalt-model`): 74 s, 32 seats and 262,144 tokens a person, as the library says for this
card. Everything through the farm's gate: a picture, the 28-item gate (thinking off, temperature 1, top_p 1), and the class
bench (`docs/spike/class-bench/class-bench.mjs`, each person from its own 127.0.0.n, ~4,000-token texts).

| Check | The Hub's pack, through a farm | The lab's pack, the engine alone (2026-12-19/20) |
|---|---|---|
| A picture (red left, blue right) | *"Red blue"*, 1.6 s | both test pictures read |
| The gate's 28, thinking off | **28/28** (17 s) | 28/28 |
| One person | **273 tok/s**, first word 0.28 s | 250 (32 seats) |
| 16 at once | 45.7 tok/s each; first word 3.45 s from a cold start, 0.65 s under way: **passes both** | 40 each; 16 cold / 32 under way |
| 32 at once | under way: first word 1.01 s, the slowest tenth 19.9 tok/s: **passes**; from a cold start 6.7 s: fails | 22 each; passes under way |

- **The Hub's pack serves as the lab's did:** a class of 32 once under way, 16 from a cold start.
- One of the 32 was refused a seat at the cold round: my own quality run, from 127.0.0.1, still held one (the gate keeps
  a seat 15 minutes).
- Files: `results/pro6000-basalt0100-mistral5nano-hubpack-mxfp4__quality__think-off__20261221-141405.json`,
  `results/pro6000-scratchfarm-basalt0100-mistral5nano-hubpack-mxfp4-262k-class-*people-20261221.json`.

# HyperFlare v0.8.0 with NVIDIA's Qwen4 core, for a class (RTX PRO 6000, the farm closed, 2026-12-29, by day)

**Why:** the owner's yes of 2026-12-22, the time given on 2026-12-29 at 18:29 (*"3, you can do it right now"*). NVIDIA's
own server and its own FP4 Qwen4 for this card, the resident `gb202-tp1` deployment, natively on Windows, the card empty.
The class bench as for Basalt: each person from its own 127.0.0.n, ~4,000 fresh tokens each, three turns; the engine
asked directly, no farm in front.

- **It starts:** 11.4 s, 32 places, a cache of 6.77 M tokens, the whole card (96 GB). The start that timed out on
  2026-12-23 shared the card with the farm's Basalt.
- **Its replies are whole:** 96 of 96 (*balanced*) and 64 of 64 (*interactive*) with 32 people at once, the case its own
  documentation does not qualify on Windows. 16 pictures at once right, 16 tool calls at once right.

| 32 people at once | HyperFlare, balanced | HyperFlare, interactive | Basalt v0.10.0 (below, the same evening) |
|---|---|---|---|
| Cold start: first word p95 | **16.1, 17.6, 17.4 s: fail** | **18.2, 16.0, 15.8 s: fail** | 4.7 to 5.1 s |
| Cold start: slowest tenth | 39.0, 43.7, 40.5 tok/s | 13.3, 10.0, 10.1 | 49 to 57 |
| Under way: first word p95 | 0.50 to 0.57 s: pass | 0.25 to 0.28 s: pass | 0.29 to 1.05 s: pass |
| Under way: slowest tenth | 37 to 40 tok/s | 18 to 21 | 50 to 59 |

- 16 people from a cold start: 14.4 s; 30: 23.5 s (*balanced*), 14.1 s (*interactive*).
- One person: 79 to 167 tok/s on the class's text, 859 on a text it can guess ahead.
- **Verdict: not the class's engine.** A class that opens its texts together waits a quarter of a minute. The packs
  differ (NVIDIA's FP4 here, the farm's MXFP8 there), so this compares two whole choices, not two engines on one pack.
- Files: `results/pro6000-hyperflare080-win-qwen4fp4-gb202tp1-{balanced,interactive}-class-*-20261229.json`.

# Basalt v0.12.0 against v0.10.0 (RTX PRO 6000, the farm closed, 2026-12-29 19:00-19:08, by day)

**Why:** the owner's yes of 2026-12-29 18:29 (*"4, yes after the hyperflare test"*). A-B-A on the empty card, each round a
whole farm (the packed Farm app 0.0.71's own files) at the live farm's settings: Qwen4 MXFP8, 524,288 tokens, 48 seats,
INT8 K/V. Two warm-up runs a round, then 1, 16 and five times 32 people. The archive's signature and sum checked first.

| | v0.10.0 | v0.12.0 | v0.10.0 again |
|---|---|---|---|
| 32, cold start: first word p95 | 5.10, 4.68, 4.69, 4.80, 4.70 s | **11.07, 11.09, 10.93, 10.83, 10.86 s: all fail** | 4.77, 4.74, 4.93, 4.84, 4.79 s |
| 32, cold start: first word, half the people | 4.7 to 5.1 s | 5.0 to 5.1 s | 4.7 to 4.9 s |
| 32, under way: first word p95 | 0.29 to 0.45 s | 0.40 to 0.50 s | 0.33 to 1.05 s |
| 32, under way: speed, median | 60 to 69 tok/s | **79 to 84** | 62 to 81 |
| 16, cold start: first word p95 | 2.40 s | **5.04 s: fails** | 2.51 s |
| 1: speed under way | 364 tok/s | 489 | 372 |

- **The pin stays v0.10.0:** v0.12.0 fails the class rule in five runs of five; v0.10.0 passes ten of eleven (its very
  first run after the start took 5.10 s).
- **Why, seen in the replies' own times:** on v0.10.0 the 32 first words come together, at 4.7 s. On v0.12.0 they come one
  after another, 0.6 s for the first person to 11.4 s for the last. Its notes say it: a prompt is now read *beside* the
  running replies, in small parts, so that *"a long prompt no longer stops the other chats"*. No setting of it was found
  in its documentation (one was, the next day: the next section). A gain for people who arrive one at a time, a loss for a class that starts together.
- Pictures and tool calls the same on both (one picture; 16 tool calls at once, 16 right). **Not measured:** 16 pictures
  at once: the check's own rule misread Basalt's wording on all three rounds.
- **One request of 32 was answered 502 by our own gate** during v0.12.0's round: a fault of the farm's, not Basalt's,
  found by it and fixed the same evening (DEVLOG 2026-12-29).
- Files: `results/pro6000-farm071-basalt01{0,2}0-qwen4mxfp8-524k-48seats-{a1,b,a2}-class-*-20261229.json`.

# Why Basalt v0.12.0 makes a class wait, and what undoes it (RTX PRO 6000, the farm closed, 2026-12-30 13:59-14:11, by day)

**Why:** the owner, 2026-12-30 13:56: *"You need to investigate"*. Read in Basalt's own changes, then tried: the same bench, files, model and
settings as the section above, one farm a round, in this order: v0.12.0 LAZY, as shipped, LAZY again, v0.10.0.

- **The cause:** its change [#3936](https://github.com/jesdga95/basalt/pull/3936), merged on 27 December, reads a question *beside* the replies that are being written. With 32 at once the
  first reply starts, and the other questions are read in slices beside it.
- **There is no flag, but a condition:** Basalt keeps its old order when the graphics card's programs load on first use, `CUDA_MODULE_LOADING=LAZY` in its
  environment. The farm passes its own environment on (`farm/src/basalt.js` `basaltEnv`), so it can be set without a change of code.

| 32 people, five runs a round | v0.10.0 | v0.12.0 as shipped | v0.12.0, LAZY, two rounds |
|---|---|---|---|
| cold start: first word p95 | 4.74, 5.21, 4.98, 4.93, 4.74 s | **10.91, 11.28, 11.23, 11.19, 11.07 s** | 5.29, 5.03, 4.99, 4.94, 4.91; 4.97, 5.00, 5.04, 5.04, 5.06 s |
| cold start: first word, half the people | 4.7 to 5.0 s | 5.0 to 5.5 s | 4.9 to 5.3 s |
| under way: first word p95 | 0.29 to 0.89 s | 0.38 to 0.45 s | 0.26 to 0.60 s |
| under way: speed, median | 62 to 75 tok/s | **73 to 87** | 56 to 68 |
| 16, cold start: first word p95 | 2.42 s | 4.96 s | 2.73, 2.66 s |

- **The cause is confirmed:** with the condition the 32 first words come together again (half of the people and the last at the same moment).
- **It gives a class nothing over v0.10.0:** 4 runs of 10 under 5 s against 4 of 5, and the same speed under way. The speed v0.12.0 gains under way comes with the
  reading beside, and leaves with it. **The pin stays v0.10.0.**
- **Its makers' correction, [#5436](https://github.com/jesdga95/basalt/pull/5436)**, was merged on 30 December at 07:19 UTC and is in no release yet: questions under 16,384 tokens that arrive together are
  read whole before the replies start, **but at most 65,536 tokens of them**. So a part of this class may still wait. Measured on `main`, 2027-01-02: it waits (the next section).
  *Corrected 2027-01-01:* this line said that the class brings about 128,000 tokens (32 × 4,000). Counted with the model's own tokenizer, the bench's text is 3,183 to 3,328 tokens a person, 104,529 for 32: 20 people fit in the 65,536, 12 do not. Elsewhere on this page too, the "4,000 tokens" of `class-bench.mjs` are about 3,300 of Qwen4's.
- Every reply was whole in the four rounds (32 of 32), and the tool calls right (16 of 16).
- *Not checked:* the engine's own log line that names the reason (the farm does not keep the engine's output); the picture check still misreads Basalt's wording.
- Files: `results/pro6000-farm071-basalt{0100,0120-asshipped,0120-lazy1,0120-lazy2}-qwen4mxfp8-524k-48seats-class-*-20261230.json`.

# Basalt's next version, built from its `main`, with a class of 32 (RTX PRO 6000, the farm closed, 2027-01-02 02:57-03:15, by night)

**Why:** the owner, 2027-01-01 21:59: *"We should measure as soon as possible"*. Two corrections are on Basalt's `main` and in no release: #5436 (questions that arrive together are read before the replies start) and the forced forms of Muse Glimmer.
**What:** `main` at `92f363924`, built here (CUDA 13.2), against the farm's v0.10.0, each behind a real farm, in the order v0.10.0, `main`, v0.10.0 with Qwen4, then the forms on Muse Glimmer with both. The rule and a prediction were written before any run
(`runs/basalt-main/measure.mjs`). **May a farm take it for a class? No. The pin stays v0.10.0.**

| 32 people, five runs a round | v0.10.0, before | `main` | v0.10.0, after |
|---|---|---|---|
| all start together: first word, 95 % of them | 5.46, 5.21, 4.79, 4.73, 4.69 s | **11.15, 11.24, 11.24, 11.59, 7.84 s** | 5.22, 4.78, 4.61, 4.74, 4.73 s |
| the same, half of them | 4.7 to 5.5 s | 3.1 to 5.4 s | 4.6 to 5.2 s |
| once under way: first word, 95 % | 0.3 to 0.5 s | 0.4 to 0.6 s | 0.3 to 0.5 s |
| once under way: speed, median | 63 to 67 tok/s | **62 to 81** | 59 to 67 |
| 16 together: first word | 2.5 s | 2.5 s | 2.4 s |
| one person alone: first word | 0.21 s | 0.20 s | 0.19 s |

- **The cause is the order of reading, not this build:** read alone, a question takes the same time in both. In four runs of five the first reply started at 0.3 s and every other question was read beside it, one each 0.4 s, as in v0.12.0: the correction did not come into play.
  In the fifth (and with texts of 4,000 tokens, two runs) it did: 17 to 20 people had their first word together at 3 s, and the others one by one until 8 to 10 s. That is what the code says: at most 65,536 tokens are read together, and only when the questions are all there before the first reply starts.
- **The prediction was 6.5 to 8 s:** right for the fifth run, too kind for the four others.
- **Muse Glimmer's forced forms are mended there:** 72 yes/no questions right of 72 with `json_schema`, where v0.10.0 has 38 (40 on 2027-01-01), and 6 lists of 6 against none. The farm's own way round (the form in words) gives 72 and 6 with both, so nobody waits for that version.
- Tools: 16 of 16 right in each of the five. Qwen4's yes/no forms 72 of 72 in the three, its lists 6, 5 and 5 of 6. No reply refused or cut.
- **At the next release:** the same script, `--only B`. The class needs the limit of 65,536 tokens to go, or Basalt's old order, which `CUDA_MODULE_LOADING=LAZY` still gave in v0.12.0 (the section above); not run again here.
- *Not checked:* questions that arrive over some seconds, as a real class's do; a Spark; Nano. Files: `results/pro6000-basalt-main-92f3639-20270102/`.

# Strata against Ollama, both on Qwen4 35B-A3B (RTX PRO 6000, the farm closed, 2026-12-30 14:44 to 15:22, by day)

**Why:** the owner, 2026-12-29 (*"it could replace ollama at some point"*) and 2026-12-30 (*"Lets test strata further as an inference engine"*). **What:** [Strata](https://github.com/Niko1221/Strata)
engine 0.1.97 with two of its own Qwen4 files, **Compact** (11.5 GB) and **Balanced** (22.6 GB), and Ollama 0.40.21 with `qwen4:35b-a3b` (Q4_K_M, 22 GB of weights on the card). 32,768 tokens a person, thinking off, one engine at a time on
the card, both drafting ahead with the model's own head. A smaller card is imitated by leaving the rest free (`--vram-reserve-mib`; `LLAMA_ARG_FIT_TARGET`, since Ollama ignored `OLLAMA_GPU_OVERHEAD`). Each figure
twice: `class-bench.mjs`, a new text of about 4,000 tokens, then two follow-ups.

**One person, tokens a second** (once under way; in brackets, the first word on a new text):

| The card has | Strata Compact | Strata Balanced | Ollama |
|---|---|---|---|
| 8 GB | 111 / 113 (0.9 s) | 83 / 80 (1.0 s) | 27 / 31 (5.6 to 6.3 s) |
| 12 GB | 264 / 253 (0.6 s) | 151 / 180 (1.3 s) | 36 / 31 (5.4 to 5.8 s) |
| 24 GB | not run: it holds whole in 17 GB | 272 / 302 (0.4 s) | 120 / 107 (3.6 to 4.3 s) |
| all of it | 310 / 321 (0.5 s) | 335 / 307 (0.4 s) | 103 / 125 (3.7 to 4.3 s) |

**Several people on the whole card, 8 places,** tokens a second for each (in brackets, the last first word on a new text):

| | Strata Compact | Strata Balanced | Ollama |
|---|---|---|---|
| 4 | 72 / 62 (2.2 s) | 79 / 74 (1.8 s) | 41 / 25 (9.6 to 12.0 s) |
| 8 | 36 / 41 (4.0 s) | 48 / 56 (3.5 s) | 22 / 21 (14.9 to 17.3 s) |

**Are the answers as good?**

| | Strata Compact | Strata Balanced | Ollama |
|---|---|---|---|
| The 28 questions | **23** (code 7 of 10, exact 5 of 7) | **27** | **28** |
| The 160 short jobs, right | 58, 59, 34 | 59, 60, 36 | 56, 60, 37 |
| one short job, in the middle | 132 to 165 ms | 105 to 146 ms | 248 to 325 ms |
| French words refused, per 1,000 (the card's setting; penalty 1; as served) | **38.9, 31.5, 25.3** | 6.9, 6.6, 5.6 | 6.5, 5.1, 7.3 |

- **Balanced is worth Ollama's Qwen4, and 2.5 to 5 times faster on a small card.** Compact isn't worth it for our people: its French is five times worse.
- **It needs a lot of ordinary memory:** Compact held 21 GB, Balanced 33 to 42 GB (Ollama, on 8 GB, 19). So Balanced on a computer with 32 GB isn't sure to work; not tried.
- **It isn't an engine for a class.** Its total stays near 300 tokens a second whether one person or eight ask; and it takes 16 at most. Basalt answers 32 people together.
- **On the disk:** Balanced and what goes with it 35 GB, Ollama's 36, Compact 24.
- **Left alone, it behaves:** one command starts it with no question asked, `strata launch --stop` stops it and gives the card back. The first start takes 141 s (it checks its files), the next ones 36 to 55 s (Ollama: 8 to 16 s). It writes in
  `%LOCALAPPDATA%\Strata` and `%APPDATA%\Strata` whatever folder it is given. No outside call was seen in its settings; its traffic wasn't watched.
- **Works through the interface our apps use:** French, a picture, a tool and its answer, a fixed JSON form (tried on Compact), 11 tool questions of 11 (both).
- **Not tried:** a real student's computer (this one has a strong processor, which counts when part of the model is outside the card), a Mac, AMD, more than 32,768 tokens, our client on it, a week of use.
- Before each run the card was empty. Physika's baking ran beside Compact's 28 questions and French, which aren't timed.

# Strata behind a real farm, as a small card would run it (RTX PRO 6000, the farm closed, 2026-12-31 16:08-17:14, by day)

**Why:** STRATA_ENGINE_PLAN step 3, the condition of farm-v0.0.73. **What:** a farm of this checkout, *Serve with Strata* from the panel's own route, Qwen4 35B Balanced, 32,768 tokens a person, pictures on, thinking off. A small card is
imitated inside the big one: Strata gets the settings the farm would give it there, and the whole card is read twice a second. Each figure twice, `class-bench.mjs`: a new text of about 4,000 tokens, then two follow-ups. The script:
`docs/spike/runs/closed-farm/strata.mjs`.

| The card has | Places | People asking | First word on a new text (the last one's) | Tokens a second for each, once under way | The most it took, MiB |
|---|---|---|---|---|---|
| 7 GB (an 8 GB card beside a screen) | 2 | 1 | 3.7 / 3.6 s | 77 / 77 | 6813 of 7168 |
| 7 GB | 2 | 2 | 8.6 / 8.7 s | 45 / 30 | 6813 of 7168 |
| 7 GB | 4 | 4 | 20.6 / 21.1 s | 21 / 20 | 6556 of 7168 |
| 7 GB | 8 | 8 | 51.2 / 48.7 s | 12 / 10 | **8159 of 7168: too much** |
| 12 GB | 4 | 4 | 5.9 / 6.0 s | 58 / 48 | 11949 of 12288 |
| 5.5 GB (an 8 GB card beside a screen **and document search**, which leave 5.8) | 2 | 2 | 11.9 / 11.9 s | 28 / 30 | **6789 of 5980: too much** |
| 5.5 GB | 4 | 4 | 14.1 / 14.3 s | 18 / 18 | **7397 of 5980: too much** |
| 7.8 GB (a 10 GB card beside both) | 8 | 8 | 48.9 / 49.4 s | 12 / 14 | **8164 of 8028: too much** |
| 9.8 GB (a 12 GB card beside both) | 8 | 8 | 13.7 / 13.5 s | 16 / 17 | 9693 of 10076 |

- **It serves:** a question, a picture read in 7.6 s (by the processor, as Strata does under 23 GB), a tool called, a sum with thinking. The first start of the day took 167 s, the next ones 50 to 63 s.
- **What was corrected on the way.** Strata's own spare room is made for one person: its engine goes past what it was told to leave, by 870 MiB with two people, 1,270 with four, 1,810 with eight. The farm now asks it to leave
  1,280 MiB, and 160 more for each place after the second (`cardPlan`). On a card under 12 GB the panel offers 4 people at most: with 8, too little is left to read a question in, and Strata takes 1.5 GB more.
- **Strata has a floor, about 6.5 GB,** whatever it is told to leave. A farm with an NVIDIA card also runs document search on it (1.2 GB): on an 8 GB card the two do not fit. So the farm now runs document search on the processor while
  Strata serves on a card under 10 GB: checked with the real llama-server and a stand-in for Strata, the card
  has its 1.1 GB back, the farm's key is the same, the vectors are the same (likeness 0.99999 at the least of 91), and 91 pieces of text take 7.8 s instead of 0.5.
- **Two figures of this afternoon were wrong** and are gone from here: a first table (125 tokens a second on 8 GB) was measured while the card was over its size and other tests ran, and *"6.6 GB while people ask"* was read after the stop.
  In a third run the reader of pictures was on the card, because this one has 96 GB: a small card would not do that.
- **What it takes:** about 41 GB of the computer's memory in every case (29 to 34 GB counted against Windows' limit).
- **It leaves no chat behind.** The words of the chat were searched in every file it writes, as text and as UTF-16, 35 seconds after a question while it served, and after the stop: none, in every run that went to its end. The files it changed were
  read: its settings, its logs (names, sizes, speeds, no word of a question or an answer), no kept conversation. A picture's numbers (7.6 MB) are in its folder while it serves; the folder is gone after the stop.
- **It sends nothing out:** it did try `github.com` once, by itself, at a start; the farm starts it with an address that leads nowhere, so the call was refused (its own note, `refused-hosts.json`).
- After *Serve with Ollama*: no process of its own left, the card given back.
- **Not tried:** a real card of 8 or 12 GB, a computer with 64 GB of memory or a slower processor, a card of 24 GB as the farm now sets it, a day of use.

# Strata with a longer context for each person (RTX PRO 6000 held to a small card's size, the farm closed, 2026-12-31 19:45-20:34, by day)

**Why:** the owner, 2026-12-31 19:41: the operator sets the context they want on any engine, the farm warns and never refuses. **What:** Strata 0.1.97, Qwen4 35B Balanced, pictures on, thinking off, started with the farm's own `cardPlan`.
The text is made of numbered lines of words; its first line holds a code, asked for at its end (**found every time**). The scripts: `docs/spike/runs/strata-context/` and `docs/spike/runs/closed-farm/strata.mjs`.

| The card has | Context each | Places | Start | Text read | First word | Then, tokens a second | The most it took |
|---|---|---|---|---|---|---|---|
| 8 GB | 128K | **1** | 50 s | 128,112 tokens | **12.6 s** | 45 | 6.2 GB |
| 8 GB | 128K | **2** | 55 s | 128,112 | **87.5 s** | 50 | 6.6 GB |
| 8 GB | 128K | 2 | 62 s | 113,248 | 78.6 s | 37 | not known (1) |
| 8 GB | 128K | 2, two texts at once | | 113,248 each | 78.5 and 163.5 s | 12 and 18 | not known (1) |
| 8 GB | 256K | 1 | 52 s | 128,112 | 13.7 s | 42 | about 8.1 GB (2) |
| 12 GB | 128K | 1 | 51 s | 128,112 | 10.8 s | 173 | 10.8 GB |
| 12 GB | 128K | 2 | 52 s | 113,248 | 28.9 s | 68 | 9.1 GB |
| 12 GB | 128K | 2, two texts at once | | 113,248 each | 29.5 and 63.3 s | 15 and 40 | 11.6 GB |

Started and asked a short question only: 12 GB with 256K for 2 (10.4 GB); 24 GB with 256K for 4 (19.7 GB) and with 1M for 2 (23.3 GB). 1M on a card of 8 or 12 GB starts here, and **takes more than the card has** (13.7 GB and about 22). Whether it starts on a real one is not known.
(1) Another program gave memory back during that run, so the card's reading is not Strata's alone. (2) 8.8 were read, and another program had taken 0.7 more by the end. Behind the farm, alone, the same setting read twice the text inside 8,137 MiB of 8,192.

- **What a context takes:** about 14 MiB of the card and 16.6 MiB of the computer's memory for 1,024 tokens: 1.8 and 2.1 GB for 128K, 14 and 17 GB for 1M. With two places or more, one whole context is reserved as it starts, and the others grow as they fill.
- **The room comes from the model's own share,** so it stays inside a small card and every answer slows down, short ones too: prose on 8 GB with two places, each setting twice in the order 32K, 128K, 128K, 32K, three answers each: **49 tokens a second at 32K, 37 at 128K** (the middle of six); two at once 27 and 21 each.
- **One place is another machine.** Strata's log says *auto KV-spill* and *KV streaming*: what the card cannot hold goes to ordinary memory, and the same text is read seven times faster on 8 GB. With two places it does not do it. Why is not known; its maker may be asked.
- **Through a real farm:** *Serve with Strata*, then the settings changed by the panel's own route, the card held to a true 8 GB. Serving 32K for two it took 6.3 GB. **128K for two:** restarted in 67 s, 113,632 tokens answered right after 78 s, **8,143 MiB of 8,192 at the most: nothing to spare**, so two long chats at once would not fit. **256K for one:** 67 s, 232,656 tokens answered right after **26 s**, 8,137 MiB. The clients are told the new size each time. After the stop nothing of the chat is on the disk, and the card is given back.
- **Not tried:** a real small card; a computer with a slower processor or 64 GB of memory; a text longer than 232,656 tokens; more than two long texts at once.
- **Two mistakes of these measures, for the next time.** *Count from 1 to 80* is a bad question for a speed: it gave 34 to 77 tokens a second at the same setting, and I first read a drop from 77 to 48 in it. And on Windows a program sees only its own memory on the card:
  what to leave free is counted from the whole card, not from what is free. The first farm run held "8 GB" to 15.

# Strata 0.2.48 beside 0.2.46 (RTX PRO 6000 held to a small card's size, the farm closed, 2027-01-01 03:55-05:18, by night)

**Why:** from 0.2.47 on, Strata writes conversations on the disk, so the farm stayed on 0.2.46. **May it move?** What: Strata 0.2.48 (its launcher and its `q4_lite` engine 0.1.100) beside 0.2.46 (0.1.98 and 0.1.97), the same model
files, Qwen4 35B Balanced, pictures on, thinking off. **Yes, with two switches of the farm's own:** one that forbids the disk, one that lets the engine choose how much it reads at once.

## What it writes on the disk

The load, the same each time: ten conversations of about 4,300 tokens, two at a time, then the first four again; a card used as one of 8 GB, 32,768 tokens for two people. A short chat would prove nothing: under 1,024 tokens a
conversation is never set aside, and four stay in the engine's memory. `docs/spike/runs/closed-farm/strata-disk.mjs`.

| The real 0.2.48 | Without the farm's switch | With it |
|---|---|---|
| Its engine says, at its start | `SSD tier in …\conversation-spill\…, up to 32768 MiB` | `no SSD tier: the disk is full` |
| Conversations set aside in memory | 26 | 26 and 25 |
| Conversations written on the disk | **10** | **0** |
| What its engine wrote in its whole life (Windows' own count) | **1,790 MB** | **0.1 MB** |
| On the disk after 35 quiet seconds | **6 files, 1.07 GB** | nothing |
| After its engine is killed | **6 files, 1.2 GB**, until its server starts another | nothing; the next engine says the same |
| After a stop | nothing | nothing |
| The farm's own start | **stopped: its engine did not say that it keeps no conversation on the disk** | serves |

- **The words of the chats were found in no file, in both columns** (4,180 files read, as text and as UTF-16, all that Strata has but the model's own). A kept conversation is numbers: this search alone would have passed the left column. What
  counts is the list of new files and Windows' count of bytes written.
- **New or changed files with the switch:** two logs (its engine's, its server's) and one small state file for each process. One state file is locked while it serves; it was read after the stop.
- **Not searched:** the rest of the computer's disk, but for new folders of its name in the person's profile, ProgramData, the drive's root and the two folders above its own: none. Windows' own memory file (`pagefile.sys`) is not Strata's to control: any program's memory may pass there.

## Its speed and its answers, behind a real farm

In turns: old, new, new, old, then the new one with the farm's second switch. `docs/spike/runs/closed-farm/strata.mjs`, a new text of about 3,300 tokens for each person, then two follow-ups, each figure twice. The first word is the last person's.

| The card has, places | People | | 0.2.46 | 0.2.48 as it comes | 0.2.48 as the farm starts it |
|---|---|---|---|---|---|
| 8 GB, 4 places | 1 | first word on a new text | 3.0 / 2.9, 3.0 / 2.9 s | 3.1 / 2.9, 3.0 / 2.9 s | 3.1 / 2.9 s |
| | | then, tokens a second | 49 / 56, 57 / 52 | 49 / 53, 60 / 59 | 51 / 62 |
| 8 GB, 4 places | 4 | first word | 14.1 / 14.3, 14.1 / 14.2 s | 14.0 / 14.1, 14.0 / 14.1 s | 14.0 / 14.1 s |
| | | then, tokens a second each | 18 / 19, 16 / 17 | 15 / 16, 21 / 20 | 20 / 19 |
| 12 GB, 8 places | 8 | first word | 13.4 / 13.2, 13.4 / 13.2 s | **37.4 / 39.2, 37.6 / 37.3 s** | 13.4 / 13.6 s |
| | | then, tokens a second each | 12.5 / 13.1, 12.5 / 12.7 | 17.3 / 17.0, 16.7 / 18.2 | 15.6 / 15.3 |
| 8 GB, 128K for 2 | 1 | 113,632 tokens read and answered | 77.5 s | 77.9 s | 77.7 s |
| The most the card held | | 8 GB, 4 places | 7,348 and 7,425 MiB | 7,270 and 7,006 | 7,253 |
| | | 12 GB, 8 places | 9,514 and 9,223 MiB | 9,598 and 8,955 | 9,276 |
| A start | | | 56 to 63 s | 45 to 51 s | 45 to 50 s |
| The 28 questions | 1 | answered right | 27 (2026-12-30) | 28 | 28 |

Where a cell holds two pairs, the first was **not alone on the processor** (builds, drawings by software, a client's harness, 04:30 to 04:47, none on the card), and the second was, as the last column. So 128K for two was read alone in the last column only.

- **The slow first word for eight is the new version's own:** the same with the computer quiet. The cause is in the engine's log and in Strata's source (`_with_a2_prefill_default` in `terminal/serve/qwen4_kind.py`). 0.2.46 let the
  engine choose how much of a question it reads at once (5,632 tokens here); on a card of 12 GB or more; 0.2.48 fixes it at 4,096 when several chats are served, which does not fit, so 1,536: a text is read at 915 tokens a second instead of 2,090.
  The farm now asks for the engine's choice, as `--set prefill=auto` (3,840 here), and the wait is the old one.
- **For eight it writes faster than before** (15.5 tokens a second each against 12.7): its engine now drafts ahead for every place.
- **What 128K for two takes of the card was not read this time:** the script's highest reading still held the run before it, on 12 GB (corrected since). The engine says how much it leaves free once it has started: 87,826 MiB with 0.2.46, as on 2026-12-31 when
  the whole card was read at 8,143 MiB, and 87,906 with 0.2.48. So the new version should take no more.
- **Nothing was seen leaving the computer:** 1,176 looks at its programs' connections between 04:20 and 04:58, about one every two seconds, both versions: no address outside, and they listen on 127.0.0.1 only. A shorter connection could be missed; and the watch ended before the last column's
  runs. It tried `github.com` by itself at a start, as 0.2.46 does; the farm's dead address refused it.
- **What the new version is told by today's farm also starts the old one:** the two switches were given to 0.2.46 in its last run. A farm that has it already goes on.
- **On a real card under 12 GB, `prefill=auto` is the farm's choice, not Strata's:** there both versions keep 4,096. Here the card says 96 GB, so 0.2.46 chose for itself in all our measures, those of 2026-12-31 too; on the card held to 8 GB the two ways gave the same.
- **The farm's setup with the new pins** was run for real in a new folder, but for the model's files: both programs downloaded from the release, checked, unpacked and installed in 127 s.
- **Not tried:** a real card of 8 or 12 GB, 256K and 1M with this version, the disk proof's killed engine with `prefill=auto` added (the chat, the quiet and the stop were), the 160 short jobs, the French texts, a day of use, its CUDA 12 build, a card older than Blackwell.

# One door in front of the creative apps, against each app's own tools (RTX PRO 6000, the farm closed, 2026-12-29 20:35-21:00)

**Why:** APPS_DOOR_PLAN step 0, approved the same evening. Qwen4 35B on Basalt v0.10.0 behind a scratch farm, one job at a
time per side. The door is a stand-in with four tools (*list, find, describe, run*), not the client's.

**Size.** The door adds 2,939 characters to each message (its rules and list 1,959, its tools 980). PhotoCraft's own list
is 23,680.

**Four jobs, nine runs each on each side,** the two sides of a pair at the same time, so that they share the card alike:

| Job | Direct, total | Through the door | Difference | Refused calls |
|---|---|---|---|---|
| a book cover (PhotoCraft) | 315 s | 276 s | -12 % | 7, 13 |
| a logo (VectorCraft) | 302 | 391 | +29 % | 17, 10 |
| a leaflet (DesignCraft) | 426 | 449 | +5 % | 23, 37 |
| an animated title (EffectCraft) | 149 | 214 | **+44 %** | 8, 58 |
| **all 36** | **1,192** | **1,330** | **+12 %** (the limit set was +25 %) | 55, 118 |

- Tokens written: 172,000 against 215,000 (+25 %).
- In rounds 1 and 2 my own limit of 40 steps stopped nine jobs of 48 (3 direct, 6 door). With 120 steps, round 3, all 24 ended.
- **Looked at:** the 18 still pictures of round 3, all done and alike on both sides. The six videos: their size only.
- The extra refusals come from three levels that get mixed: the door's tools, the app's, and the commands inside one of
  the app's tools. Two hints in the door's answers name the right call; they are kept.

**Sixty requests** (36 that want an app, 24 plain questions, French and English), the first answer only:

| | Right app offered | An app named in a plain question | An extra or wrong app named | Median time |
|---|---|---|---|---|
| the list in the instructions, three runs | 36, 36, 35 of 36 | 0, 1, 1 of 24 | 2, 1, 2 of 36 | 1.6 to 1.7 s |
| the door without its list, one run | 34 | 0 | not counted | 2.3 |
| no door, one run | 3 | 0 | not counted | 7.4 |

- Counted strictly, 7 answers of 180 name an app they should not (4 %; the limit was fewer than 1 in 20). The third run
  alone is 3 of 60, exactly at the limit.
- The two plain questions were about colour in print and the rule of thirds. Two errors of run 3 opened the tools of *the
  Computer*, whose id, `computer`, reads as *this computer*: the real door gives it another id.

**A side effect: with any tool in the request, Qwen4 thinks and writes less.** 24 plain questions, medians:

| In the request | Tokens written | Thinking, characters | Time |
|---|---|---|---|
| nothing | 1,039 and 1,128 | 1,891 and 2,587 | 6.0 and 6.3 s |
| the door's words, no tool | 682 | 683 | 4.0 |
| the door's tools, no words | 450 | 715 | 2.5 |
| both | 447 | 190 | 2.8 |

- Does it cost right answers? 48 computed puzzles, two series: 95 of 96 without the door, 93 of 96 with it. No clear loss.
- **Open WebUI already puts tools of its own in a plain chat** (read in 0.14.3, `utils/middleware.py`), so the fair
  comparison there is *tools only* against *both*: nearly the same. Confirmed below on a real request.
- Files: the bench is `runs/apps_door/` (its door, the sixty requests, the four jobs, the puzzles).

**The sixty requests again, with what Open WebUI really sends** (step 1, the same evening, 21:26-21:35). One request of the
real client was recorded (Open WebUI 0.14.3, the built door), and its prompt and its **37 tools** used for all sixty: 32 are
Open WebUI's own (search in chats, notes, calendar, ask the person…), 5 the door's.

| | Right app offered | An app named in a plain question | A wrong app named | Prompt | Plain questions, median |
|---|---|---|---|---|---|
| the fifteen apps of step 0, three runs | 33, 34, 32 of 36 | 1, 0, 2 of 24 | 1, 0, 1 of 36 | 11,980 tokens | 4.1 to 4.4 s, 449 to 519 tokens |
| this computer's three apps, one run | 7 of 7 | 1 | 9 (an app that is here, for a job of one that is not) | 11,711 | 3.7 s, 447 |
| the same chat without the door, one run | - | 0 | - | **10,967** | 4.6 s, 532 |

- **5 answers of 180 name an app they should not** (3 %, the limit was 1 in 20). The door may be on in new chats.
- Each miss is the same: the model first asks a question with Open WebUI's `ask_user` (*which style?*), before it names
  the app. None says the job cannot be done.
- The door makes no ordinary question slower. Open WebUI's own 32 tools are the weight: about 11,000 tokens in every
  chat, before a word is typed. It has a setting that keeps them out until needed (`ENABLE_TOOL_SEARCH`, off): not tried.

## Helper models (2026-12-29)

[HELPER_MODELS_PLAN](../plans/HELPER_MODELS_PLAN.md) steps 1 to 3: could a small model take one narrow job from the class's big
one? 160 examples, half in French, one right answer each (`runs/helpers/examples.mjs`, with the script of each model).

| | **Qwen4**, thinking off | **Laya** 0.3.20 (behind *Classify*) | **Superintelligence-1** |
|---|---|---|---|
| Ran on | spark-59f9, nobody else on it, one at a time | this PC's processor, 4 threads | the same processor, 4 threads |
| 1. Which app fits this request, 60 | **56** (59 counting a second app that would do), 318 ms | 36 (39), 488 ms | 4 (7), 349 ms |
| 2. Which way does this text go, 60 | **60**, 248 ms | 39, 122 ms | 22, 55 ms |
| 3. A sentence into fields, 40 | **35**, 321 ms | cannot: it only chooses | 0 (11 wrote JSON at all), 1,198 ms |

Times are medians. Superintelligence-1's figures for jobs 1 and 2 are its best way: the choice it finds likeliest. Asked to write the answer
freely, it had none right.

- **Qwen4 leaves a helper little to win.** The plan's rule was 95 right in 100 under half a second: job 2 passes, job 1 passes
  counting the second app (59 of 60) and just misses without (56), job 3 misses (35 of 40).
- **Laya is sure when it is wrong:** 0.8 sure or more on 3 of its 21 wrong answers in job 1, and on 9 of 21 in job 2. A threshold would not
  catch them.
- **Superintelligence-1 is near chance** on the first two jobs. It loads and runs properly (*12 + 7* → 19, only its tied output
  layer reported as not loaded). It would have to be trained for a job to do it.
- **Its five misses in job 3 can all be argued with**, and the labels were not touched after the run: two objects where the
  sentence says no number and the example says 1, *mercredi* left in French, *studio* for *room*, no ink named for black.
- **What this does not say:** no person has checked the examples; 60 of 60 cannot separate good models; what the job costs a class of 30
  that is writing at the same time was not measured.
- **Neutrino-2 was run the next day**, below.

### Neutrino-2 on the same three jobs (2026-12-30, 14:20 to 14:32)

Its closed engine (`fermion-research` 0.3.46) ran in WSL on the PRO 6000 **with the network cut**: a network of its own with nothing but
loopback (`unshare -rn`), checked from inside before each run (pypi.org and 1.1.1.1 both unreachable). Same examples, same script, thinking
off (`reasoning_effort: none`); asked with `low`, the answers were the same, probably because the script also switches thinking off in the template.

| | **Neutrino-2** | Qwen4, thinking off (above) |
|---|---|---|
| 1. Which app fits this request, 60 | **56** (60 counting a second app that would do), 139 ms | 56 (59), 318 ms |
| 2. Which way does this text go, 60 | **59**, 120 ms | 60, 248 ms |
| 3. A sentence into fields, 40 | **38**, 232 ms | 35, 321 ms |

- **As right as Qwen4 on these three jobs.** The times can't be compared: Qwen4's were taken on a Spark, over the network.
- **It isn't small on the graphics card:** the file is 4.8 GB, but the engine took 23.4 GB there, 28.8 GB after the runs, with a context of
  8,192 as with 131,072 tokens.
- **A class at once:** 30 people, one short question each, 4 conversations at a time: 20 answered (all right, the last after 2.3 s) and 10
  were not. Its default of 16 conversations was not tried with 30 people.
- **Without the graphics card** (its processor mode, 8 threads): 5.7 GB of memory, and slow. The 160 questions had not finished after 400 s
  (more than 2.5 s each), and of 30 people at once 14 were answered in three minutes. Enough for one person on a computer with no graphics
  card, not for a class.
- **Not checked:** what it is worth in a longer task or with tools; its speed on a student's 6 GB card, which its page promises.

## physika through Blender's tool: with a guide and without (2026-12-30, 14:35 to 14:53)

[physika](https://github.com/voyager-so/physika) 0.5.0 (the add-on, GPL, installed by hand in Blender 5.1) bakes cloth and jelly on the
graphics card. **First by hand:** a silk of 6,561 points dropped on a ball, 250 frames baked in 34.9 s, no point inside the ball.

**Then by the model.** Qwen4 on the open farm spark-59f9, the client's own Blender tool, a background Blender, two tasks three times each,
checked in Blender (`docs/spike/blender/tasks/p01-silk`, `p02-gelee`): a silk that must hang over a ball, a jelly cube that must squash on
the ground without going through it.

| | Passed | Time a task | Calls |
|---|---|---|---|
| Blender's tool alone | **1 of 6** | 48 to 163 s, and one stopped after more than 5 min in one call | 13 to 34 |
| with [the guide](blender/physika-guide.txt) (11 lines, given as the system prompt) | **6 of 6** | 29 to 97 s | 7 to 24 |

Without the guide the model bakes with Blender's own solver and says it used Physika (2 of the 5 failures), or bakes nothing (2). So
APPS_DOOR_PLAN's step 6 is the right shape: no new tool, only the guide, given when the add-on is there. Six runs a side: enough for a gap
this wide, not for a finer one. Not tried: hair, liquids, destruction, a Blender with its window open.

## Seeing in our own window: how many pictures a second (2026-12-30, by day)

COMPUTER_SENSES_PLAN's step 0, on this computer (RTX PRO 6000), in Electron 45.7.0, pictures of 1280 × 720, from the picture to the numbers.
Two runs. Tools: `docs/spike/vision/`. The drawn boxes and points were checked by eye.

| Job | Model | Size | On the graphics card | On the processor |
|---|---|---|---|---|
| Body, 33 points | MediaPipe | 5.8 MB | 338 / 343 a second | not run |
| Hands | MediaPipe | 7.8 MB | 196 / 221 | not run |
| Face | MediaPipe | 3.8 MB | 271 / 302 | not run |
| 80 everyday objects | LibreYOLO26 n | 13.7 MB | 54 / 55 | **4.9 / 4.8** |
| 80 everyday objects | LibreYOLO26 s | 37 MB | 49 / 53 | not run |
| Several bodies, 17 points | LibreYOLO26 n | 17.8 MB | 41 / 38 | not run |
| Several bodies, 17 points | LibreYOLO26 s | 47.1 MB | 36 / 35 | not run |

First start 0.7 to 3.4 s. Microsoft Edge 159 gives the same figures.

- **For *Objects*, LibreYOLO26 wins** over RF-DETR Nano, for a plain reason: RF-DETR's half-precision file answers wrongly on the graphics
  card with ONNX Runtime Web 1.31.1, its full file hangs the page, the older route fails on one operation (`GridSample`). On the processor
  it is right, at 1.2 pictures a second. Which of the two finds more objects was not measured.
- **MediaPipe 1.0.0 and later send use figures to Google** (its README, *Privacy Notice*, June 2026; the pictures stay on the device, the
  developer must ask consent). We saw the request because our page refuses the network. **Version 0.10.35 doesn't** (read in its code): pin it,
  and keep the page's own rule that refuses every outside request.
- **A web page opened over the LAN can't use the graphics card** (browsers keep WebGPU for `https` and local pages). A window of our app can.
- **On a student's laptop** (the owner, 18:12 the same day: *"typical m1 16go macbook"*: MacBook M1, 8 cores, 16 GB, Chrome 157, the same page). The bar is 15 pictures a second:

| Job | Model | On the M1's graphics | One picture (middle, 95 of 100) | First start | Live? |
|---|---|---|---|---|---|
| Body | MediaPipe | **104 a second** | 9.4 ms, 10.9 | 1.3 s | yes |
| Face | MediaPipe | **67** | 14.9 ms, 16.2 | 3.1 s | yes |
| Hands (two) | MediaPipe | **54** | 18.6 ms, 20.8 | 3.2 s | yes |
| Objects | LibreYOLO26 n | **25** | 40.4 ms, 41.8 | 3.3 s | yes |
| Several bodies | LibreYOLO26 n | 14 | 73.0 ms, 75.8 | 1.7 s | just under |
| Objects | LibreYOLO26 s | 12 | 83.9 ms, 85.8 | 2.0 s | no |
| Several bodies | LibreYOLO26 s | 8 | 123 ms, 127 | 2.5 s | no |
| Objects, processor only | LibreYOLO26 n | 2 | 515 ms, 520 | 1.2 s | no |

  So the boxes take the small models (n); on the same photo of a room n names 6 things and s 13, so s stays useful for one picture at a time, where 84 ms is nothing. One laptop, a Mac: a Windows laptop with Intel's graphics isn't measured.

## A chat that says what else it can make: LlmOnLan's own features (2026-12-30, 15:01 to 15:20)

LEARN_AND_SUGGEST_PLAN's step 0. Qwen4 on the open farm spark-59f9, thinking as served, words only, no tool. The system prompt gets one rule and
a list: ComfyQ's *Image*, LOL Vibe, the Computer, then Blender, Twinmotion and three Craft apps (`docs/spike/runs/apps_door/suggest-all.mjs`). 72 requests, half French:
32 for a thing to be made, 39 ordinary questions (an explanation, a text, a translation, advice), and one about the apps themselves. Every answer that was
wrong or without an offer was read by eye.

| | The right feature offered | Offered on an ordinary question |
|---|---|---|
| A computer with everything (list of 1,454 characters) | **31 of 32**; the other offered LOL Vibe in place of Blender, for a 3D animation: it can do that | **0 of 39** |
| A bare laptop: *Image*, LOL Vibe, the Computer (931 characters) | **20 of 20**: 19 the expected one, once LOL Vibe for a voice assistant on a page | **0 of 39** |

- On the bare laptop, 12 more requests asked for what no app there does (a booklet, a logo in SVG, a 3D bottle). In 11 the answer offered the nearest thing (LOL Vibe or *Image*); the
  twelfth wrote the 3D code in the chat and offered nothing.
- **The offers are short and say where**: *"Je peux te construire cette chaise sous forme de scène 3D interactive dans une page web : ouvre l'onglet LOL Vibe en haut de
  l'écran."*
- **To watch: three offers promised what we never checked** (LOL Vibe for a print-ready A5 leaflet, for a booklet of 12 pages, for a filmed walk through a building).
  So the list must also say what a feature does *not* do, and that is to measure again before the release.
- **It adds no time, and that is odd enough to check.** On the 39 ordinary questions an answer takes 491 tokens in the middle with the list (569 with the short one) and
  1,334 without any: the model thinks much less, and its text is about 30 % shorter. Here the comparison had a prompt of 37 characters; Open WebUI's chat already
  has a longer one, so the gap may be smaller there. **Before building:** the 28-question set with and without the list, thinking on, to see that less thinking isn't less right.
- **Not measured:** a long conversation, a second request in the same chat, Open WebUI's own prompt around it, Mistral 5 Nano.

## Thirteen creative apps through the client's own door (2026-12-30)

[APPS_DOOR_PLAN](../plans/APPS_DOOR_PLAN.md) step 2, written and tried on a scratch copy of the client; nothing of it is on `main`. One job an
app, asked in one sentence. The model: Qwen4-35B-A3B on spark-59f9 (Basalt), thinking on, nobody else on it, one or two jobs at once.
Each app runs on this computer, started by the client's own code, held to one folder. The result was opened and looked at.

| App | The job | The door as step 1 left it | Step 2's | What came out |
|---|---|---|---|---|
| PhotoCraft | a book cover from a photo | works | 71 s, 31 calls | cover.png, cover.psd: right |
| VectorCraft | a logo, three circles and a name | 186 s, 26 of 53 calls refused, **nothing saved** | **55 s**, 13 calls, 0 refused | logo.svg, logo.png: right |
| EffectCraft | a 4 s animated title | 58 s, 12 of 28 refused, **nothing saved** | **52 s**, 21 calls, 4 refused | title.mp4: right |
| DesignCraft | an A5 leaflet with a photo | **no answer** after 131 calls, 65 refused | 351 s; with its recipe **178 and 253 s** | leaflet.pdf: right, both |
| FigCraft | a phone screen that books machines | 136 s, **nothing drawn** | 161 s, 49 calls, 10 refused | screen.png: right |
| FilmCraft | a title and a photo, 9 s, a dissolve | not tried | 298 s and **13.5 s of film**; with a first recipe 71 and 490 s, the right length but **no zoom**; with the corrected one **83 and 108 s** | film.mp4, 9.00 s: right, one with a thin black line at the sides for a second |
| AniCraft | a ball that bounces twice, 2 s | 595 s | 748 s, 41 frames for 48; with its recipe **159 and 105 s** | ball.gif, 48 frames: right, both |
| CADCraft | the plan of a room, dimensioned | not tried | **no answer** in 442 s; with its recipe 473 and 507 s, then **185 and 249 s** | room.dxf, .pdf: **right in 2 plans of 4** |
| DeckCraft | four slides | not tried | 48 s, 19 calls, 1 refused | portes.pptx, .pdf: right |
| WordCraft | a letter to parents | not tried | 148 s, 25 calls, 4 refused | lettre.docx, .pdf: right |
| GridCraft | a budget with formulas and a chart | not tried | 76 s, 16 calls, 0 refused | budget.xlsx, .pdf: the sums are right |
| PdfCraft | two PDFs joined, a page turned | not tried | 87 s, 14 calls, 2 refused | dossier.pdf: right |
| SoundCraft | silences cut, two fades | not tried | 101 s, 17 calls, 3 refused | clean.wav, 4.0 s: right |

- **What stopped the first runs was the name of a file.** The door asks the model for a bare name (*logo.svg*), and the apps do not agree on what it
  means: PhotoCraft reads it from its folder, VectorCraft from its program's folder and then refuses it, EffectCraft wants a whole path. The door
  now completes the name itself. The commonest refusal left, one of the door's own tools asked for through `run_tool`, is now answered.
- **FilmCraft and GridCraft have no folder limit of their own.** For them our check is the only one: it reads every text of a call for a path, and
  FilmCraft loses the commands no path can hold back (the microphone, the media browser, downloads).
- **An app's own advice can lead the model astray.** CADCraft's says *"Fastest path: command_line"*: the model typed two commands a line,
  121 calls, no door in the wall and nothing saved. A *recipe* of ours (under 1,200 characters, given only when that app is opened) replaces it for four
  apps: CADCraft, DesignCraft, FilmCraft, AniCraft.
- **An app can ignore a call and say it went well.** FilmCraft takes a key's time in ticks only. Given *"4s"* or *{seconds: 4}* it answered *ok*, put both keys at the same place, and the
  photo never moved. Both films came with a report that told of the zoom, one *"visibly zoomed in"*. Only the frames showed it; the recipe now gives the number, and the answer to expect (`keyframes: 2`).
- **A plan to scale is not to be trusted yet.** Of the four, one had its door drawn over an uncut wall, under a report that said *"the door and window openings
  leave clean gaps"*; one was 6.20 m wide inside with *6000* written on it. The recipe's last sentence (each piece of wall drawn alone) halved the time, not the errors. The guide says to
  look at the result.
- **In the real client** (the scratch copy, Open WebUI 0.14.3): the thirteen apps are listed in Preferences with their *Test connection*; a logo asked in a chat came
  in under two minutes, its picture and its two links in the answer.
- **The right app is offered:** in 51 requests of 51 for the thirteen apps, then 15 of 15 for the new ones after a change of words; an app was named in 4 of 34 plain requests, over the
  limit of 1 in 20, then in 4 of 68, just over it. Median 11.2 and 13.3 s, eight at once.
- **What this does not say:** one or two runs a job; nobody but this session on the Spark; the jobs were written by the session, not by a teacher.
- Files: `runs/apps_door/`: `door-real.mjs` (the client's door as a server), `jobs13.json`, `requests13.json`, `suggest13.mjs`.

## Qwen4's French, against Windows' own spell checker (2026-12-30, night n° 50)

**Why:** two graphs of the night answered in French with a Chinese character inside a word, an English *small drum*, and words nobody knows. **How:** three short requests in French (three poster ideas, three sound moods, a text of
120 words) on twelve places; every word that Windows' fr-FR spell checker refuses is counted, and every letter that is not Latin. The checker also refuses right words (*marteau-piqueur*, *terrazzo*, *sans-serif*), so nothing reaches 0.
Every text asked with the script below is in the table.

| Model, farm (all on Basalt) | Thinking | Setting | Texts | Refused, per 1,000 words | Texts with at least one |
|---|---|---|---|---|---|
| Qwen4 35B-A3B, 8-bit, this computer's farm | off | **as served** (temperature 1.0, penalty 1.5) | 72 | **16.3** | **57** |
| | off | the card's (0.7, top_p 0.8, penalty 1.5) | 48 | 6.9 | 30 |
| | off | the same, penalty 1.0 | 48 | 5.6 | 27 |
| | off | the same, penalty 0 | 72 | 6.9 | 34 |
| Qwen4 35B-A3B, 4-bit, spark-59f9 | off | **as served** | 24 | **11.8** | **18** |
| | off | the card's | 24 | 6.5 | 14 |
| | off | the same, penalty 1.0 | 24 | 3.6 | 10 |
| | off | the same, penalty 0 | 24 | 6.1 | 12 |
| | off, **long texts** (about 1,300 words each) | **as served** | 24 | **21.3** | 24 |
| | off, long texts | 0.7, top_p 0.8, penalty 1.0 | 24 | 7.0 | 24 |
| | on | **as served** | 36 | **9.0** | **23** |
| | on | temperature 0.6, penalty 1.5 | 36 | 5.0 | 15 |
| | on | the card's (1.0, no penalty) | 24 | 8.3 | 14 |
| Mistral 5 Nano, 4-bit, spark-2cb5 (Basalt 0.9.0) | on: it reasons even when asked not to | as served | 48 | 1.0 | 5 |
| Muse Glimmer 1.5 30B, 4-bit, spark-2cb5 (Basalt 0.10.0, 2027-01-02) | off, and it reasons all the same on some | as served | 48, of which 39 ended | **1.5** (1.2 on the 39) | 6 (4 of the 39) |

- **Muse Glimmer writes French as well as Nano, as far as 48 texts can say** (05:30 to 05:36, two at once, nobody else there): 7 words refused of 4,649, and two of the seven are words that the limit cut in half. No letter of another alphabet, no line said three times.
  **Nine of its sixteen *texts of 120 words* were cut at our limit of 900 tokens, three of them empty:** the likely cause is a thought that it writes though asked not to. The bench does not keep the thoughts, so this was seen on one request of the same kind and not on the nine: a text of 120 words on a place that the run had not asked with it, twice.
  Once 3,199 letters of thought, and cut at 900 tokens with 42 letters of text; once 2,433 letters, and ended by itself at 883. The thought's length changes from one try to the next: with a small limit, Glimmer can give nothing back.
- **The temperature we serve makes more than half of it.** With thinking off, over both copies: 15.2 words in 1,000 as served (75 texts of 96), 4.9 to 6.8 with a temperature of 0.7. The penalty alone changes little; 1.0 did best.
- **On long texts the gap is threefold,** on 30,000 words a side: 21.3 against 7.0, and 47 letters of another alphabet against 9. **No reply looped with either:** all 48 ended by themselves (about 2,000 tokens each), none said a line three times.
- **Nor in long conversations** (06:26 to 06:31): 24 of about 8,300 tokens and 8 of about 41,600 with each setting, made of those long texts, one more reply asked. All 64 ended by themselves, the longest at 1,670 tokens. Slips there: 10.7 as served against 7.2 at 8,300
  tokens, 9.9 against 8.6 at 41,600: a conversation already full of slips brings its own.
- **The quality set does not move,** thinking off, twice each: 55 of 56 as served, 55 of 56 with 0.7 and a penalty of 1.0 (06:16 to 06:18).
- **The farm sends half of each of the card's two settings.** Qwen asks for 0.7 with a penalty of 1.5 when it does not think, and 1.0 with no penalty when it does. Nothing on the way sets a temperature, so Basalt takes the checkpoint's 1.0 for both, and the
  farm's LiteLLM adds 1.5 to both. The card says a high penalty *"may occasionally result in language mixing"*.
- **About half of the texts keep one at the best setting,** where Mistral keeps one in ten. It is not the 4-bit file (the 8-bit one is no better), nor Basalt as such. **Answered the same day: it is Qwen4 itself.** The same texts, same setting, 24 each: 6.5 on Ollama, 6.9 on
  Strata, against 6.5 and 6.9 on Basalt. **But as served, our farm does worse than they do:** 7.3 (Ollama) and 5.6 (Strata) with the checkpoint's temperature of 1.0 **and no penalty**, against 11.8 and 16.3 with our 1.5. So the penalty at that
  temperature looked like the cause. **Measured on Basalt the same day** (spark-59f9, 16:51 to 16:57, two draws, 108 texts a side): 11.7 as served, **9.1 without the penalty** (86 texts of 108 with a slip, then 74). So the penalty
  makes about a fifth of it and **the temperature the rest**: 0.7 gave 3.6 to 7.0. What farm-v0.0.73 should send when the model does not think: temperature 0.7, top_p 0.8, penalty 1.0.
- **The size of the gap moves from run to run:** on the 8-bit copy, 29.0 against 2.3 with 24 texts a setting (two texts as served went on in English), then 10.0 against 9.2 with 48. Judge a change on a hundred texts or more.
- **What this does not say:** nothing about the quality of the ideas, whether three ideas asked twice are still different, or Open WebUI's own prompts. The loops of 2026-12-16 came from a bench that forces
  each reply to a length; it was not run again. The agent's tasks were not run either: they think, and this setting is for replies that do not. No setting was changed.
- Files: `runs/french/` (`texts.mjs`, `talks.mjs`, `count.ps1`), the texts in `results/french-2026-12-30/` and, for Glimmer, `results/french-2027-01-02/`. Ordinary requests, 4 to 6 at once, nobody else on the three farms.

### The same on Ollama: Qwen4 gains, Gemma 4 does not need it (2026-12-30 23:29 to 2026-12-31 00:46)

The same script, Ollama 0.40.21, thinking off, two places, 108 texts a side for each line, beside the live farm on the PRO 6000. "Calmer" is temperature 0.7, top_p 0.8, a presence penalty of 1.

| Model | As served: refused in 1,000 | Calmer | Texts with at least one | Foreign letters |
|---|---|---|---|---|
| Qwen4 35B-A3B, Ollama asked directly | 10.5 | **5.5** | 77, then 56 | 13, then 6 |
| Qwen4 35B-A3B, **through a whole farm** (seat gate, LiteLLM, Ollama) | 11.3 | **7.2** | 84, then 61 | 25, then 6 |
| Gemma 4 E4B | 1.6 | 0.7 | 19, then 8 | 0 |
| Gemma 4 12B | 0.8 | 1.0 | 12, then 12 | 0 |
| Gemma 4 26B | 0.9 | 1.0 | 12, then 14 | 0 |

- **Decided:** the seat gate gives Qwen4 on Ollama the calmer settings too. Gemma 4 keeps Ollama's.
- **LiteLLM drops `presence_penalty` on its way to Ollama** (its `ollama_chat` does not list it), so the gate alone would have sent two settings of three. The route now names it (`allowed_openai_params`). Seen at Ollama's door for the 216 requests of the second line: 108 with the
  three settings, 108 with the temperature the request named and nothing else.
- Files: the texts in `results/french-ollama-2026-12-31/`.

## The models of a first setup on Ollama (2026-12-30 23:29 to 2026-12-31 00:25)

**Why:** the Farm app's first screen picks a model for the computer in front of it. **How:** `runs/first_setup_models.mjs`, Ollama 0.40.21, thinking off, the RTX PRO 6000 beside the live farm (nobody connected); for the 12B, the card held to 12 GB.

| | Gemma 4 E4B (6.6 GB) | Gemma 4 12B (8 GB) | Gemma 4 26B | Qwen4 35B-A3B |
|---|---|---|---|---|
| Context for each of two people | 16,384 | 32,768 | 16,384 | 16,384 |
| Graphics memory taken | 5,658 MiB | 11,030 MiB, all on the card | 19,900 MiB | 23,775 MiB |
| One person, tokens a second, two tries | 257, 261 | 179, 181 | 212, 221 | 88, 96 |
| The 28 questions | 27 (code 9 of 10) | 27 (exact answers 6 of 7) | not run | not run (27 of 28 before, thinking or not) |
| Reads a screenshot | yes | yes | not run | not run |

- **Qwen4 on Ollama holds up to 34 GB of Windows' memory commit** beside the card: its server keeps the last conversations in memory, up to 8 GB more than at its start. Two hundred requests took it there and it stayed.
- **Not measured:** their speed on a small card, on a Mac, or on a processor alone.

## Mistral 5 Nano asked not to think (2026-12-31 00:53, spark-2cb5, Basalt 0.9.0)

Open WebUI asks for each chat's title with thinking off. Nano reasons all the same: eight titles of eight came back whole, in **2.0 to 3.9 s** and 70 to 142 tokens, 200 to 490 letters of them reasoning. Qwen4 on the other Spark: 0.4 to 0.6 s, 11 to 18 tokens, no reasoning. So Nano serves the
chat's small calls, five times slower; nothing comes back empty.

**Muse Glimmer, the same question (2027-01-02 05:48, spark-2cb5, Basalt 0.10.0):** it reasons all the same too, and **32 of 32 came back usable**: eight titles, eight lists of tags, eight of follow-up questions, eight of words for a web search, four chats of eight in French. Nothing empty, cut, or out of the JSON.
The longest took 251 of the 1,000 tokens that our client allows; a title takes 45 to 134 tokens and 1.6 to 4.6 s. So the texts of 120 words that it cut at 900 tokens (*Qwen4's French*) do not touch the chat's small calls. Our client asks only for the title and the search words: it switches the two others off.
One try each, chats of one exchange; the prompts are those of Open WebUI 0.14.0 (the release has 0.14.3, not compared). [owui_tasks.py](runs/nano-night/owui_tasks.py).

## Following an object in 6DOF, on films drawn by Blender (2026-12-30, 15:45-15:49)

**Why:** the owner asked for tracking like BundleSDF's (2026-12-29 19:46), and said go on 2026-12-30. A drawn film gives the true place of the object in every picture, so the error is measured, not judged. **How:** Metric6D, with the
object's 3D model known, one ordinary camera and no depth, 5 s at 1280 × 720 (150 pictures), started from a place 15° and 8 % wrong. The PRO 6000, with Blender on the same card.

| Object | Pictures followed | Middle error | Worst error | Speed | Card memory |
|---|---|---|---|---|---|
| Plain grey, no pattern | 150 of 150 | **1.2 mm, 1.1°** | 21 mm, 9° (when thrown) | 29 to 40 pictures/s | 2.1 GB |
| A bottle with its label | 150 of 150 | **1.3 mm, 1.5°** | 6 mm, 6° | the same | the same |

- **A start 30° or 45° wrong gives the same result,** found in 1.5 to 2 s.
- **What this does not say:** a drawn film has no noise, no lens blur and no hand over the object, and the object never left the picture. The real test is the owner's ZED 2 and the printed objects.
- **It cannot be shipped as it is:** its drawing part, `nvdiffrast`, is for non-commercial use. The whole note: [TRACKING_6DOF](../research/TRACKING_6DOF_2026-12-30.md). Files: `runs/tracking/`.

## Pi against LOL Vibe's agent, on our hard coding tasks (2026-12-30, 15:53-17:17)

**The question** ([PI_TRIAL_PLAN](../plans/PI_TRIAL_PLAN.md)): how much of the gap on hard tasks comes from the agent, and how much from having no command line? **How:** 72 runs, one after another, the sides alternated, on a scratch farm
on the PRO 6000, the only engine on the card (Blender and a browser drew small pictures on it at times, so a time is good to a few seconds): Basalt 0.10, Qwen4-35B-A3B in 8-bit, at the farm's own settings, a context of 65,536 and 32,768 tokens an answer. The lab tier's six tasks and the project tier's two, three times each, judged by hidden tests.

| Task | LOL Vibe's agent | Pi, no command line | Pi, with `node` |
|---|---|---|---|
| t27-svg-bounds | 1 of 3 (151, 161, 194 s) | 0 of 3 (247, 98, 137 s) | 1 of 3 (107, 188, 116 s) |
| t28-oklch | 2 of 3 (14, 28, 12 s) | 2 of 3 (14, 17, 24 s) | 3 of 3 (7, 15, 9 s) |
| t29-gcode | 3 of 3 (24, 27, 26 s) | 0 of 3 (9, 16, 15 s) | 2 of 3 (16, 29, 29 s) |
| t30-midi | 0 of 3 (38, 24, 30 s) | 3 of 3 (13, 17, 32 s) | 3 of 3 (33, 32, 23 s) |
| t31-tween-bugs | 3 of 3 (15, 15, 22 s) | 3 of 3 (14, 14, 9 s) | 3 of 3 (7, 11, 24 s) |
| t32-split-sim | 3 of 3 (21, 26, 21 s) | 3 of 3 (10, 15, 8 s) | 3 of 3 (10, 15, 14 s) |
| t33-turtle | 1 of 3 (203, 92, 172 s) | 0 of 3 (67, 127, 140 s) | 0 of 3 (58, 118, 190 s) |
| t34-sheet | 1 of 3 (343, 238, 234 s) | 1 of 3 (114, 74, 127 s) | 3 of 3 (187, 109, 111 s) |
| **All** | **14 of 24** | **12 of 24** | **18 of 24** |
| lab (t27-t32) | 12 of 18 | 11 of 18 | 15 of 18 |
| project (t33-t34) | 2 of 6 | 1 of 6 | 3 of 6 |
| Time, median / total | 28 s / 36 min | 17 s / 23 min | 29 s / 24 min |
| Tokens written, median | 11390 | 7833.5 | 11658 |
| Steps, median | 6.5 | 7.5 | 13 |
| Read again from the cache, share | 64 % | 86 % | 92 % |

- **The two agents are level:** 14 of 24 against 12, no difference one can claim (Fisher, p = 0.77). Pi is quicker on the middle task, 17 s against 28 s, because it writes less.
- **Being able to run its own program: 18 of 24.** It is the best of the three, but 24 runs don't prove it (p = 0.36 against our agent, 0.14 against Pi without it). It costs nothing in time overall: 24 minutes against 36 for ours.
  The large sheet task went 3 of 3 against 1 of 3 for the two others.
- **Three tasks point in opposite directions** (t29 and t30: 3 against 0, then 0 against 3). With three runs a task, read the totals only.
- **The hardest tasks stay hard for all:** t27 (2 of 9) and t33 (1 of 9), often on one to four cases out of 26 or 56.
- **The fence of the third side held.** `node` alone, inside the project's folder, under Node's own permission mode: 39 calls refused, 38 for their form (several commands in one, `rm`, `cat`), one because it wrote in `/tmp`.
  The runs went on after each.
- **Not measured:** the same tasks with thinking off, a class at once, tasks with pages to look at.
- Every run: `results/pi-2026-12-30.json`. The runners: `ide/run.js`, `ide/pi-run.js`, `ide/pi-fence.ts`.

## Naming the model in the coding agent's prompt (2026-12-30, 17:20-17:52)

Pi names its model in the prompt because, it says, Qwen4 *reasons far less* when the prompt doesn't. Ours says *"powered by the assistant model"*. Tried on LOL Vibe's own agent with one word changed by a relay (the served name), Qwen4-35B-A3B-NVFP4 on Basalt, spark-59f9, other people's
requests on it at times. The five tasks t28 to t32 of the hard set, checked by their hidden tests.

| | Right | t30, t31, t32 (six runs a side): right | Median time | Median written, thinking included |
|---|---|---|---|---|
| *the assistant model* (what we ship) | 8 of 11 | 5 of 6 | 140 s | 5,740 tokens |
| *the Qwen4-35B-A3B model* | 6 of 9 (one stopped at 20 minutes) | 5 of 6 | 192 s | 12,650 tokens |

It does think more under its own name, and is not more often right. **Not applied.** Few runs: they can't show a small gain, but there is none to see for twice the work.

## A film's 3D shot without Blender: three.js in our own window (2026-12-30, 16:20-17:05)

The words of `lol3d.py` written again for three.js r187 (`docs/spike/runs/motion/lol3d.js`), the same check and the same look at nine pictures; Qwen4 (NVFP4, Basalt 0.10) on spark-59f9, not thinking for the first draft.
Ten French sentences (`shots-third.json`) written before the runs. The whole reading, sculta's part included: [SCULTA](../research/SCULTA_2026-12-30.md).

| Path, draw | Right of 10 after the look | First draft s, median (max) | Look s, median (max) |
|---|---|---|---|
| three.js 1 / 2 / 3 | 7 / 7 / 6 | 13 (25) / 18 (36) / 20 (378) | 43 (171) / 95 (173) / 73 (208) |
| Blender 1 / 2 | 4 / 6 | 24 (38) / 24 (73) | 115 (252) / 107 (320) |

100 pictures of 1280 × 720: 1.0 s (PRO 6000), 1.15 s (the processor's own AMD graphics), 1.9 s (no graphics card), Blender 10 to 20 s (PRO 6000). Shot by shot, and how each was judged: the note above. **Limits:** one judge, not blind; ten sentences; the processor is a fast one (Ryzen 9 9950X3D), no school laptop yet.
**Found on the way:** the library, not the model, had broken every train and car (`group` misread its foot), and turns named by what they do (*around*, *sideways*, *forward*) work where X, Y and Z didn't. An answer needs a cap: one ran to
22,346 tokens.

## Solid objects in LOL Vibe with sculta (2026-12-30, 18:05-19:10)

LOL Vibe's real agent (`docs/spike/ide/run.js`, tasks `s01` to `s20`), Qwen4 (NVFP4, Basalt 0.10) on spark-59f9, 32,768 tokens a reply, thinking on; five at a time beside another test of ours. Right = seen from three sides by this session, and its program read.

| | Right at once | After one fix | Time s, median (max) | Tokens written, median (max) |
|---|---|---|---|---|
| s01 to s10 (four near the guide's examples) | 8 of 10 | 9 of 10 | 113 (311) | 5,707 (17,304) |
| **s11 to s20, written before any run, unknown to the guide** | **9 of 10** | - | 242 (586) | 9,116 (21,268) |
| Three of them again, one after the other, alone | - | - | 91 (119) | 9,048 (11,910) |
| s11 to s20 again, three lines more in the guide (lids, bores, hollows) | 5 of 10 | 9 of 10 | - | - |
| The same, the page's object named `made` | 10 of 10 (3 pages not `index.html`) | - | 225 (340) | - |
| **The same, with the guide of v0.2.33** (19:50-20:00) | **9 of 10** | **10 of 10** | 179 (367) | 7,952 (18,965) |

*Save STL* pressed on the twenty pages: 19 files, each closed (no open edge) and of the size shown. The whole reading: [SCULTA](../research/SCULTA_2026-12-30.md), part 5. **Limits:** one judge; nothing printed.

## A reply cut at its limit goes on by itself (2026-12-30, 18:40-18:58)

The same agent with and without the change (one line differs: `CUTS` 2 or 0), objects to make as above. **At 8,192 tokens a reply no finished run was cut** (4 runs), so the cuts were forced.

| Limit a reply | With: has its page | With: the page builds | Without: has its page |
|---|---|---|---|
| 1,400 (5 objects a side, all cut) | 4 of 5 | 3 of 5 | **0 of 5** |
| 2,048 (3 a side, 1 cut) | the cut one: yes | no, an error in its program | the cut one: no |

**Limits:** few runs; not seen at the real limit of 32,768 on a 64k window, where a cut is rare; an answer that never stops can now cost three replies instead of one.

## A film's shot made in Blender, from one French sentence (2026-12-30, 15:35-16:18)

**Why:** the owner (15:27): *"We need to plan comfyQ and blender in lol motion"*. **How:** Qwen4 35B-A3B (4-bit, spark-59f9, thinking off) writes one Python program for a sentence; a Blender 5.1 without a window runs it; an error goes back to
the model, twice at most. The size, the length and the way of drawing are ours. Each shot is then looked at, four pictures of it, by this session: *right* means that the things named are there, whole, and move as the sentence says.

**First, ten sentences, the model alone:** ten programs of ten run, 23 to 49 s each, **and two shots are right.** Dominoes leave the picture, a ball climbs the stairs, a lamp stays black. With thinking on: 46 s to 7 min and more, two
unfinished after 65,000 characters of thought. Thinking stays off for writing.

**Then a small library was written for it** (`runs/motion/lol3d.py`) and tuned on those ten sentences: things placed by their foot, a turn about an edge, a fall, lights that show, a camera that finds the place from which the subject is
whole during all its movement; and a check by code. **Ten new sentences, written before the library, judge it:**

| | Right, of 10 (two draws) | Time to a first draft, middle and worst |
|---|---|---|
| The model alone, as the farm serves it | 4 | 47 s, 97 s |
| The model alone, temperature 0.6, no penalty | 4 | 42 s, 104 s |
| With the library, as the farm serves it | 4 and 5 | 18 to 26 s, 77 s |
| With the library, temperature 0.6, no penalty | 7 and 5 | 27 to 40 s, 92 s |
| **The same, then the model looks at nine pictures of its draft** (thinking on, twice at most) | **8 and 7** | 95 to 151 s more, 7 min at worst |

- **Naming a thing in the call does more than explaining it.** Half of the faults came from one mix-up: Blender places a thing by its centre, the library by its foot, so legs went through seats and blocks hung in the air. Calling the
  argument `foot=`, and having the check recognise a thing hung at half its own height, ended most of it.
- **A report of what is right makes the model spoil it.** Told the measures of a good shot, it changed the dominoes and the stairs, which were right. The report now speaks only of what is odd, and most often says nothing.
- **The look finds what no measure does:** a cup with its handle apart, a door that turns about its middle, a pendulum that turns on itself. Its remarks were nearly all true. It cannot repair everything: the train was wrong in every run.
- **The penalty of our farm hurts programs too:** a colour named `#…bs`, a minus sign that is not one, a function called with other words than its own. The numbers are small (9 of 20 against 12 of 20). It is the same cause as the French
  slips above, and the same change would treat both.
- **Drawing:** a draft (grey light, true colours, 640 × 360, one picture in three) 2 s in all; the finished shot (EEVEE, 1280 × 720, 4 to 5 s of film) 10 to 16 s on the PRO 6000. *Not measured:* a school laptop.
- **What this does not say:** the eye is one session's, not a teacher's; ten sentences, simple ones; nothing on people, animals or real places.
- Files: `runs/motion/` (`blender-shots.mjs`, `shot.py`, `lol3d.py`, `sheet.mjs`, `shots.json`, `shots-new.json`).

## LOL Motion: a film as a list of shots, one file a shot (2026-12-30, 19:50-21:10)

LOL Vibe's real agent (`docs/spike/ide/run.js`), Qwen4 (NVFP4, Basalt 0.10) on spark-59f9, thinking on, 32,768 tokens a step, with the guide `motion` as v0.2.34 ships it. Tasks `f01` to `f07`: a film from one sentence. Tasks `r01` to `r05`: one shot of a finished film, by a sentence, the other shots to be left alone. *Right* = the list and its files are what they must be, checked by program; *faults* = what the film's own check says when it plays.

| | Right | Time s, median (min to max) | Tokens written, median (max) | Faults when it first plays |
|---|---|---|---|---|
| Five new films (15 to 20 s) | 5 of 5 | 234 (198 to 524) | 12,439 (27,974) | 2 films with none, 3 with one or two |
| The three with faults, after one *Try to fix the errors* | - | 37 to 120 more | - | **one left in each: a text hard to read on its ground** |
| A film asked in LOL Vibe, not in the tab | 1 of 1 | 216 | 11,664 | none |
| An older film, made before the tab, changed where it is | 1 of 1 | 75 | 3,897 | none |
| **One shot redone** (the guide before it was shortened to 10 KB) | **5 of 5, the other shots untouched** | 152 (57 to 226) | 8,702 (14,347) | none |

In the real client, one film: the tutorial's sentence, five shots, 20 s of film, no fault, in 97 s, while another tab was in use. **Limits:** one draw a task; nobody but the check judged these films; the words that are hard to read are the fault that stays, and the agent does not see its film. Next for it: let the style itself put a ground behind a text that needs one.

## The chat names the tab that makes it, on the client's own words (2026-12-30, 22:55-23:28)

`docs/spike/runs/apps_door/suggest-door.mjs`: 78 requests in French and English, one draw each, Qwen4 (NVFP4, Basalt 0.10) through spark-59f9's farm, thinking on, four at a time, with the text and the tools the client itself gives (`appsDoor.ts`, compiled). Judged by program (the names in the answer and in its
calls); every miss and every name on an ordinary question read by eye.

| | List | The right feature offered | A name on an ordinary question | The offer in the first 200 characters | Answer, median |
|---|---|---|---|---|---|
| **No creative app**, "help, then offer" | 1,287 characters, no tool | 20 of 22 | 2 of 39 | **4 of 30** | 30 s, 1,131 tokens |
| **No creative app**, "name it first, then help" (**in v0.2.35**) | 1,295 | 20 of 22 | 1 of 39 | **30 of 30** | 23 s, 1,175 |
| Every app, "help, then offer" | 3,316, five tools | 36 of 38 | 1 of 39 | 29 of 39 | 12 s, 546 |
| Every app, "name it first" (**in v0.2.35**) | 3,324, five tools | 35 of 38 | 2 of 39 | **38 of 38** | 13 s, 619 |

- **Why the order changed:** walked in the real client, the first wording made a page of advice about a teaser, then one line at the end: the tab makes it. The person had to read the page to learn that. The words *first* cost nothing measurable.
- **The misses:** EffectCraft for an animated title and DeckCraft for slides (both do it; the list wanted LlmOnLan's own tab); an ESP32 program, a sketch and slides written in the answer instead of offered.
- **The names on an ordinary question** are not offers: *a 3D printer's model is drawn in Blender*, *a shader is written in Blender, Unity…*
- **Weak:** without an architecture app, a filmed walk through a building is sent to LOL Motion, with an honest caveat (a drawing, not a photograph).
- **Limits:** one draw a request; one model.

**Does the list cost the ordinary answers anything?** (23:35-23:56, same farm and model, thinking on.) The 28 questions of `spike_bench.py quality`, three times each way, then its ten coding questions eight times each way; the longest list (16 apps and LlmOnLan's three tabs) against none.

| | Without the list | With it |
|---|---|---|
| The 28 questions, three times | 28, 28, 28 | 27, 27, 26 |
| The ten coding questions, eight times | 78 of 80 | 77 of 80 |
| Every coding question together | 108 of 110 | 104 of 110 |

Three of the four misses with the list in the first row were coding questions (the fourth, a calculation), so those were asked again: over all of them, no difference shown (p about 0.28). A loss of a few answers in a hundred can't be excluded. Not measured: the short list of a computer with no creative app (1,295 characters).

### LOL Vibe: a word to the agent while it works (2026-12-30, 23:10)

`docs/spike/runs/tell_bench.js`, LOL Vibe's real agent on Qwen4 (NVFP4, Basalt 0.10, spark-59f9): ten jobs, one sentence said during each. Counted in the last request the model received, then in the files.

| Said | Jobs | Followed | Lost | Said twice |
|---|---|---|---|---|
| As the agent starts | 3 | 3 | 0 | 0 |
| Just after it wrote a file | 4 | 4 | 0 | 0 |
| After its last words | 3 | 3 | 0 | 0 |

**Limits:** one draw a job; the same ten with nothing said (the control) were not run; not checked on a Mac or on Linux, nor in LOL Motion's chat.

### LOL Vibe's agent with and without running its code (31 December, 00:06 to 01:34)

`docs/spike/ide/run.js`, `IDE_RUN=1` for the side that runs, Qwen4 on Basalt, spark-59f9, a context of 65,536 and 32,768 tokens an answer, all on the farm version before the update of the night (0.0.70). Four at once beside other work: right or wrong only, **no time or speed can be read from it**.
Eight tasks once, then t28, t29, t30 and t34 twice more (chosen before the first result, from Pi's table). Four runs cut at 20 minutes are not counted (t27 and t34, both sides); t27 was run again with a limit of 40.

| Task | Switch off | Switch on |
|---|---|---|
| t27-svg-bounds | 0 of 1 (2 paths right of 26) | 0 of 1 (25 of 26) |
| t28-oklch | 2 of 3 | 3 of 3 |
| t29-gcode | 3 of 3 | 1 of 3 |
| t30-midi | 2 of 3 | 3 of 3 |
| t31-tween-bugs | 1 of 1 | 1 of 1 |
| t32-split-sim | 1 of 1 | 1 of 1 |
| t33-turtle | 0 of 1 (54 programs right of 56) | 1 of 1 |
| t34-sheet | 1 of 2 | 0 of 2 (39 and 38 sheets right of 40) |
| **All** | **10 of 15** | **10 of 15** |

- **No gain can be claimed: 10 of 15 on both sides.** The switch won t28, t30 and t33 and lost t29 (twice) and t34. In the tables above the same tasks move as much by chance.
- **What running caught.** Without it, two programs left did not work at all, one of them on the simplest path (t27: 2 right of 26; t30: 7 of 22). With it the agent saw its errors and repaired them: t30 (three times of three) and t33 went from failed tests to right.
- **What it did not catch.** On t29 the pen moved without being lifted, twice. The fault was in the output the agent had asked for; it read it, and answered that all the rules were checked. A run shows what a program does, not that it is what was asked.
- **The window was never the reason.** The agent used it in all 15: 86 programs, of which 27 failed, each for an error of its own. No part of Node was missing.
- **One thing corrected from it:** the agent deleted its own trial file in a run and believed the project rid of it. It is now told that the project still has it.

## ComfyQ from the chat (2026-12-30, 22:25-23:49)

`docs/spike/runs/owui_comfyq_picture_check.js` with the set `owui_comfyq_files_set.js`: the released Open WebUI and the client's own ComfyQ tool, a stand-in ComfyQ that gives real cards' guides and answers like it (nothing is booked on a real machine), the file window answered by the test. Qwen4 (NVFP4, Basalt 0.10) on spark-59f9.
*Right* = the right card, one window for each file it wants, one booking and no more, the result in the answer.

| | Right |
|---|---|
| Sixteen requests (a song, sea waves, a piano, a poster, a photo as a video, an object in 3D, a wrong file, a window closed, a file picked late…), four draws each | **56 of 64** |
| Of these, the twelve kinds with no fault at all | 48 of 48 |
| The four others: a photo as a video (English) 3 of 4 · a song 3 of 4 (once booked twice) · a song in another style 2 of 4 · a portrait that says a recording 0 of 4 | 8 of 16 |

Then the words that say when a card starts from a file were moved up in the tool's text (**these are v0.2.35's**), and six requests asked again, four draws each:

| | Before | After |
|---|---|---|
| A song in another style: the window for the person's song opens | 2 of 10 | **3 of 4** |
| The same, right to the end | 2 of 10 | 1 of 4 |
| A portrait that says a recording: both windows open | 10 of 10 | 3 of 4 |
| The same, booked without a question | 2 of 10 | 0 of 4 |
| A song, a photo as a video, two pictures, a wrong file | - | 16 of 16 |

- **What is counted wrong there is mostly a question.** For the portrait, the model asks how long the recording is, or what the place looks like, before it books: the card's guide asks for both. The test answers nothing, so nothing is booked. *Not tried:* a person who answers.
- **A song "of mine" in another style** sends the model looking for the words in the person's chats and notes first; it then makes a new song on the same line, and says so.
- **One request is one job:** the double booking came once in 64, the model having corrected its own lyrics after the song was made; the tool's text now says to read them again before, and none came in the 24 that followed.
- **Limits:** one model; no real job of each kind.

## LOL Motion: its look, a long script, and what a work done by hand can name (2026-12-30 23:29 to 2026-12-31 02:26)

### LOL Motion's look at its film: with and without thinking (2026-12-30, 23:29 to 23:34, spark-59f9, Qwen4 on Basalt, model name "assistant")

Eleven films the farm's model made before (f01 to f06, two draws of five of them), each on one numbered sheet of 9 or 10 pictures, 426 px on
their long side. One question for each film, with the client's own words (`askLook`), three at once, one draw. Then **each remark was judged against
the sheet by one pair of eyes (the builder's), knowing which way it came from**: true = a person who watches the film would see that fault. Half a
point when the place is right and the fault badly said.

| | Remarks | True | Time for a film | Tokens written |
|---|---|---|---|---|
| Without thinking | 33 | about 8.5 (26 %) | 1.6 to 7.0 s | 58 to 231 |
| With thinking | 13 | about 10 (77 %) | 45 to 105 s | 2,846 to 6,185 |

- Without thinking it invents faults on good films: four remarks on f05-new and three on f05-a, none true. Each one would send the agent to draw a good shot again.
- With thinking it says nothing of three films (f03-a, f04-a, f04-new). One of the three has a fault it missed (f03-a: "20 h, dans la cour" on the red tower).
- What it still misses with thinking: faces under the word "Bienvenue" (f01-a), two people one inside the other for four pictures (f01-new), a tiny
  person in place of the drop of water (f02-new). So a film it finds nothing in may still have faults.
- Not measured here: whether the correction makes the film better. That is the second half (five new films, before and after), queued.

Decision taken from it: the look thinks (commit 4d039299).

**What one look costs the farm** (from the runs above and the five films below; no new run):

| | |
|---|---|
| Sent, for one film's sheet and the question | 1,503 to 2,226 tokens (11 looks) |
| Written, its thinking included | 2,846 to 6,185 tokens, 4,436 in the middle (11 looks); it may write 16,384 at most |
| Time, spark-59f9, Qwen4 on Basalt | 45 to 105 s with three looks at once (11 looks); 68 to 92 s inside a film's making (8 looks, another bench on the same Spark) |
| The agent's correction after it | 92 to 452 s a turn (7 turns, the same Spark, shared) |

- Twice a film at most, and a film of more than 12 pictures sends two or three sheets.
- It goes as `background` in the client: one at a time for each computer, only when the farm has a free seat or this computer already holds one, and any message of the person stops it. **On the farm it has no lower rank**: once sent, it is a
  request like the others. So a class of 30 that all make films at once adds up to 60 looks, each the size of a long answer; the seat gate holds them to the farm's seats as it does every request. **Not measured with a class.**
- While the farm is full nothing is drawn or sent (harness `k51-b`: three ticks of the farm, no picture, no request).

Written 23:37.

### Does the look make a film better? (2026-12-30 23:56 to 2026-12-31 00:16, spark-59f9, Qwen4 on Basalt, thinking look, two corrections at most)

Five new films (f01 to f05 of `docs/spike/ide/tasks`), the client's own words and rules (`IDE_LOOK=1`). Every shot the look had corrected was drawn before the first look and after the last correction, four pictures each, the two in an order
drawn at random and written in a file opened after the judgement. One pair of eyes. No time is given: another bench ran on the same Spark.

| Film | Shots corrected | Before and after |
|---|---|---|
| f01 school | 01, 03 | 01 a little worse (the notebook asked "under the arm" is now a white card floating in front); 03 better (a table instead of a black panel, the text no longer on the faces) |
| f02 water | none | **no film**: 0 shots when the bench's 20 minutes ended, long thinking and no text written; nothing to do with the look |
| f03 concert | 01, 02, 03 | 01 the same (the stars of ink asked for are still not there after two corrections); 02 better (trumpets held, not on the ground; the drum in front of its player); 03 better (the big note whole) |
| f04 bicycles | 05 | a little better (bicycles still there at the end); they overlap in both |
| f05 robot | 03 | better (the robot whole, the watering can in its hand) |

**7 shots corrected: 5 better, 1 the same, 1 a little worse.** 13 remarks in 7 looks; the last look of f04 found nothing. In f01 the page's own check still said "the text passes on a person" for two shots after the two corrections: the look's message carries only
what the look found, and the check's faults wait for *Try to fix the errors*, as before. The pictures: the session's scratch folder.

### A script of 20,073 characters, whole, in the real client (2026-12-31, 02:04 to 02:26, spark-59f9, Qwen4 on Basalt)

*Le phare de carton*, a script written for this test (the session's scratch folder: an intention, five characters described, fifteen scenes with their seconds, their words on screen and what must not be done), pasted in the box of LOL Motion as a person does.
The client was a copy of commit 67f02967.

- **It arrives whole**: `subject.md` is the script, character for character; the list has its fifteen scenes, in order, with the script's own seconds (62 in all, the script asks for about a minute) and its one fade among cuts.
- **The film follows it** (32 moments looked at, 15 at 426 px and 17 at 640 px wide, one pair of eyes, the builder's): the same characters all along, in the same clothes; shots 1, 11 and 14 are the same frame, by day, in the evening and at night, as the script asks; the tower falls floor by
  floor; at the end they are seen from behind, at the foot of the lighthouse, with the script's last words.
- **The look** ran twice: 5 remarks, then 4, on five shots. Behind each of the nine the agent found a real fault in its own drawing (its account is in `chat.json`: a tower 42 px above the table, hands of a pale skin on a white page, a title of 84 px across the lighthouse...). I saw the
  shots after the corrections only, so I can't say "better" by eye. After them the tower stands on the table, the last shot is seen from behind, the match is held; still weak: Nour's hands (shot 3), the heads over the drawing (shot 4).
- The page's own check kept one fault to the end, *"Concours :" goes over "ismael"* (shot 2): the look's message carries only what the look found.
- Twice the agent's reply told the person to use *Planche → Annotate → Send to the agent*: that button is in the *Project* tab, not beside the film.

**The faults, for the storyboard's list** (*unsaid*: neither the check nor the look said it):

| Fault | Where |
|---|---|
| **A thing far too small to be noticed**: the dog Biscuit, one of the script's characters, is about 20 px high in a picture of 640; its one action (it brings the pencil, shot 9) can't be seen | nearly every shot; *unsaid* |
| **The same thing twice**: the set `atelier` has a clock of its own, whose hands turn, and the agent hung another one that says the script's hour | shots 4, 6, 8; *unsaid* |
| **A head or the subject cut by the edge**: Ismaël on his stool; the old man's face, cut by the right edge | shots 6 and 10; *unsaid* |
| **An object over a face**: the drawing is held up in front of Ismaël instead of lying on the table under the three heads | shot 4; said twice, not cured |
| **A close shot with little drawn in it**: an arm is a straight line, a hand a dot | shots 3 and 10; said twice for shot 3 |
| **A ground that isn't what the scene asks**: "a screen almost entirely very dark blue" is the same mid teal as every night of the film, so the small flame has no dark around it | shot 13; *unsaid* |
| **Pale letters with a pale edge**, hard to read on the teal | shots 13 and 15 (*Prête ?*, *On recommence demain ?*); *unsaid* |
| **Words that touch or pass the edge of their own paper** | shot 2, the poster; *unsaid* |
| **The same distance nearly all along**: ten shots of fifteen show whole persons in the lower half, under an empty upper half | the film; *unsaid* |
| Text cut by the edge of the picture; dark opening | not in this film: it opens on a light picture with its title whole |

The pictures, the film and the client's window at the end were kept in the session's scratch folder.

### Three notes on the film's pictures, one press (2026-12-31, 03:42 to 03:44, spark-59f9, Qwen4 on Basalt, the real client)

A five-shot film, *First Day*, made by the farm's model. Three notes on two shots, drawn and written as a person does: a frame around the clock (*L'horloge est trop petite : deux fois plus grande.*), a frame on an empty spot of the floor (*Ajoute une chaise rouge
ici.*), a frame around a sheet lying under a table (*La feuille et le crayon doivent être sur la table, pas par terre.*). One press.

- **All three were followed**, and the chair stands exactly where the empty spot was marked. The turn took 55.6 s.
- The three other shots, `look.mjs` and `index.html` are the same files (md5). The marked pictures are gone from the film's folder and the words are in the shots' `changes`.
- The agent's runtime kept its copy of the three pictures it had opened, in the data folder (`lol-studio/dsh/attachments`), as the privacy sentence says: 30 days.
- **Then the look asked again for a change already made**: *the clock is too small*, and the agent took it from 320 to 420. See the next table.
- What it changed in the design: a note keeps the marks' place in words (`"where": "bottom left"`), so that *a chair here* still means something when the picture is gone.

One film, one run, the builder's eyes.

### "Twice as big" once it is done: new words and the page's measures, both taken out (2026-12-31, 03:47 to 06:20, spark-59f9, thinking look)

The look said now and then "the clock is too small" of a clock that had just been doubled. Two cures were tried on the film of the three notes above. The count is of looks that call the clock too small. *Done*: clock doubled, chair there, sheet off the floor. *Not done*: the shots of before. *Half done*: the chair is there, the
clock is as small as before. *A later change*: all done, and the person has since asked for the chair only.

| What the look is given | *Done* (false) | *Not done* (true) | *Half done* (true) | *A later change* (false) |
|---|---|---|---|---|
| **The words of v0.2.37 (kept)** | 8 of 32, and once in the real client | 5 of 6 | 9 of 16 | 0 of 8 |
| + the height of every thing, before and after (53248f11) | 0 of 16 (*) | 5 of 6 (*) | not run | **7 of 8** |
| + the heights that the person's last words moved (3204feef) | 4 of 32 | the same question, word for word | 7 of 16 | 0 of 8 |
| New words: *"a line that names a fault does not say that the fault is still there"* (f19003de) | 0 of 6 | **0 of 6** | not run | not run |
| The same, and *"Not a fault: something the person asked to make bigger, smaller or closer"* | 0 of 6 | 0 of 6 | not run | not run |

(*) with heights worked out from the shots' programs and one name that is not the page's: not exactly the client's question. The other lines use the heights the film's page measured and the client's own question.

- **The heights are out again.** 8 of 32 against 4 of 32 comes by chance about one time in three, and 9 against 7 of 16 says nothing either: no gain is shown, so the twenty lines and the page's measures went. An old wish beside today's heights does harm for sure: *"twice as big"* beside *before 367, now 367* reads as undone.
- **The new words cure the false remark and lose the true one.** A fault that nobody corrects is worse than one correction too many. Do not try the same words again.
- **What stays, known:** about one look in four calls a clock that was just doubled too small, and the agent then draws that shot once more. A clock left small is seen in about half of the looks when the rest of the note was followed.
- Without the turn's words in the question (a later look), 24 more looks: old words, no false clock in 6, a true one in 4 of 6; new words, 0 and 0.
- **The agent itself does not repeat a change**: with the old words, three redos of the same shot for other things left the clock at 420, 3 of 3.
- One film, one clock.

### Ten sentences in 3D, in our own window, four times (2026-12-31, 04:52 to 05:44, spark-59f9, Qwen4 on Basalt)

LOL_MOTION_PLAN step 7a. The ten sentences of step 7 (written before the library), five shots a film, two films at a time, made by the farm's model with the skill `motion-3d`; the page's errors sent back once, then the look, twice at most, as `docs/spike/ide/run.js` does it (the client sends the errors back twice). Judged by
builder B on four moments of each shot: *right* means that the things named are there, whole, and move as the sentence says. **One judge, not blind, who had written the corrections; and rounds 3 and 4 are no new test: the check and the skill had been corrected on the faults of these same ten sentences.**

| Round | Right, of 10 | What was not |
|---|---|---|
| 1 | 6 | the balloon seen from above, no sky; a platter that never turned (one moment given to `turn()` at the very end: our word's fault); a ball beside its box from the first picture; two letters beside their shelf |
| 2 | 8 | the balloon again; the ball out of its box without leaving it |
| *the check and the skill corrected (45464199)* | | |
| 3 | 10 | |
| 4 | 7 | a platter that turns with nothing on it to show it; a candle whose flame is a ball; a car whose roof hangs above its body (the check's own false remark had made the agent lower the body, below). The box is open on top from its first picture and its ball grows out of nothing: with a stricter eye, 6 |

- *Done when* of step 7 and 7a, line by line. **8 of 10, twice in a row: not reached on one version** (8 and 10 are of two versions; the two rounds of one version are 10 and 7). The code as it is now (after a3e8ddbe and 90eccc20) has had no round. **A first draft in under a minute: not measured by the shot**: 152 to 391 s for
  five shots, two films at a time on the Spark, which is 30 to 78 s a shot. For Blender itself both are still to measure.
- **Two faults of the check, found in rounds 3 and 4, are corrected since (a3e8ddbe, 90eccc20):** "placed at half its height, so it hangs" was said of planets in a space without a ground, and of a car's body on its wheels. The false remark was not harmless: the agent then put the car's body on the ground and left its roof in the air.
- A look: 12 to 59 s each time.

### Four changes by LOL Motion itself: the end in black, the light, the mark, the cut-out (2026-12-31, 20:00 to 20:03, this computer, drawn on the processor)

MOTION_APPS_PLAN step 1a: the requests that the ArtCraft apps failed in step 0, on the same finished shots, by keys of the shot written by hand. **No model wrote them: this says that the page does what the key says, not that a model writes the key.** Stills of the real page at 1920 x 1080, one judge, who wrote the code.

| Change | Measured |
|---|---|
| `black: 0.5`, the last half-second | Whole at 2.4 s, half at 2.7 s, last picture 0 of 255 at its brightest, under the grain of the style too; it stays black under the passage to the next shot. A brought picture file: 0 too |
| `glow: 1.5` on *la nuit*, letters on the floor | The sky and the moon unchanged (0.0 of 255); the house +9.8 and the tree +6.0 on average, which is the halo's veil in front of them; no pixel burnt to white. The letters throw no shadow any more |
| `glow: 1.5` on a word of the wall | The moon +6.8, the tree +13.2, the ground 0; no pixel burnt, after the light on the wall was taken down to 0.6 of the first try |
| `marks`, an arrow and a circle | On the house at 0.5 s, at 1 s and at the end, while the camera moves; the circle draws itself, then stays round the lamp, over the letters in front |
| `cut: true` on the logo of step 0 | By step 0's own measure: ground gone 100 %, mark whole 100 %, the white inside kept 100 %, colours within 0.03; 44 ms for 800 x 600. The white closed inside the letter A stays |

### The time to read a text, asked of 85 flat films (2026-12-31, 23:36 to 2027-01-01, 00:00, this computer, in Node: a canvas that measures letters and draws nothing)

MOTION_IDEAS_PLAN step 9, the first of its three measures. The page's own check (`film()`), whole, on every film in a flat style that this session's folders hold: 85 films, 385 shots. 58 are the farm's model's (44 without their near-copies), 23 were made by us for tests, 4 are ready-made ones of ours (the other two are in *matter and light*). Three more would not load (*portes*, *presentation*, *annee*: they ask the library for a name it has not). Then the shots were drawn by the real page, at three moments each, and looked at by one judge, who wrote the check: the page says the same as Node, with the same times. All the letters are there about 0.35 s before a text counts as whole. The yardstick is not ours: Netflix's French subtitles stay under 17 characters a second for adults, 13 for children. *True* here: over 17 from the moment all the letters are there.

| Film, shot | The text | Whole for, of what it takes | Characters a second, from half of it there, from all of it there | Verdict |
|---|---|---|---|---|
| f03-concert, *Le tambour* (and its two near-copies) | … ce samedi, la fanfare joue. | 1.0 s of 1.5 | 21, 21 | true |
| e-pain2, *La recette* | …et beaucoup de patience. | 0.7 s of 1.2 | 22, 23 | true |
| e-lune, *Le rêve* | Elle l’écrit sur un carnet. | 0.8 s of 1.5 | 20, 22 | true, and a title is there with it |
| e-concert, *La cour endormie* | la cour du lycée s’allume | 0.9 s of 1.5 | 18, 19 | true, and a title is there with it |
| e-lune, *La fenêtre* | Ce soir, elle regarde la Lune. | 1.1 s of 1.8 | 16, 20 | true |
| chart-1, *Le livre* | Et les livres restent. | 0.8 s of 1.2 | 15, 18 | true, by little |

**8 remarks, 6 without the near-copies: 6 true, none false: kept.** All six are in films the model wrote. The ready-made films: nothing (`film-ready.test.mjs`, in English, in French and about another subject).

- **One was false, and the rule was narrowed for it.** *La pâte se lève avant la ville.* (e-pain) is whole for 1.7 s of the 2.1 its seven words take: 14 or 15 characters a second, an adult has read it. The rule said a text when one word's time was missing, which is a quarter of four words and a seventh of seven. Now a quarter must be missing, and one word's time at least. The rule was set on these same films: on others it is not measured.
- **The first way of counting was wrong.** With the 0.4 s asked of the time a text is whole, 35 texts were too short, and most of them read well: a title that takes half a second to come is seen while it comes. The 0.4 s is counted there now.
- **What it costs:** 6,044 pictures drawn by the check in place of 5,692 (+6 %); none more for 58 films of 85, 40 more for the worst. These draw nothing, they only ask which texts are whole: a neon film was checked in 1.7 s before and after with the graphics card (RTX PRO 6000), in 78 s before and after by the processor.
- **What the farm's model does with it** (2027-01-01, 01:13 to 01:20, spark-59f9, Qwen4 on Basalt, one draw a film; the agent's guide, the file and the remark as LOL Motion writes it, straight to the model, not through the client; two films have the form of LOL Motion's, a file a shot, the four others are one page): the texts have their time after one turn, in both tries. When the remark ended with *or write fewer words*, three of the seven lost some though the times were enough. It now asks for the times first, and every word stayed. **What a turn costs besides:** in *Le tambour* the text that comes sooner now meets a person who passes, which the check says in its turn (both tries); in *La pâte*, which is no longer said, the text went over the flour (both tries), and the first try, which wrote the whole page again, turned *eau* into *ea* in another shot. Two one-page films had shots made longer; in LOL Motion the length is in the list, which the agent is told not to write.

### What comes at the same instant, and what jumps, in *matter and light*: measured, and not built (2026-12-31, 23:36 to 23:56, this computer, in Node, from the numbers each shot gives)

The two other measures of the same step, on the 88 films in *matter and light* of the same folders that load (417 shots; seven files or shots do not). Tried first on three shots made to be wrong or right: three things that come together are said, the same three 0.1 s apart are not, a ball that changes place at once is said. The camera held still: with the shot's own move, a thing it passes was taken for a thing that comes.

**All at the same instant** (two things or more come, all within 0.05 s): 6 remarks.

| Film, shot | What comes together | Verdict |
|---|---|---|
| q-e-pain and its near-copy pj-pain-sq, *L’eau* | the water poured, the ground it wets | false: one gesture |
| q-h-jazz, *Vendredi* | a light, its halo | false: one thing in two parts |
| q-k-atelier, *L'étincelle* | a spark, its tail | false, the same |
| q-kb-jazz, *Le cercle* | a light, the circle it draws | false, the same |
| q-s-couleurs, *Le mélange* | green, orange, violet | true, and meant: three colours born of one turn |

The words, asked the same (0.1 s): 9 shots of 93 that have two, a caption with its word each time, one of our own ready-made films among them.

**A jump** (every part of a thing changes place by more than 5 % of the picture's height in no time): 11 remarks, on four things in three films.

| Film, shot | What jumps | Verdict |
|---|---|---|
| q-h-imprimer, *Le trait*, 7 times | the nozzle, up by one layer | true, and meant: a printer does that |
| q-k-expo-s, *Le robot* | a poster that lands | false: our own `fall` flattens a thing at once when it touches the ground |
| q-s-imprimer, *Couche par couche*, twice | two parts of a rabbit | false: the head comes, and the names of the parts after it move by one |
| q-s-imprimer, the same | a puff of steam | false: it goes back to its start once it is too small to see |

**Not one remark of the 17 is of use to a person, so neither is built.** Each would have cost the agent a turn on a film that was right. These films don't have the two faults: the words they are written with (`spring`, `fall`, `out`) each take their time. To look at again if a film shows one.

### What comes or goes at once in the middle of a shot, in *matter and light*: the model's choice, not the library's (2027-01-01, 07:20 to 07:23, this computer, in Node, from the numbers each shot gives; no picture looked at)

A fault noted in the films (things that appear or vanish at once in the middle of a shot) was looked at, not corrected. It had been noted as 58 that appear and 23 that vanish: where those two figures come from was not found, and the bench's last fifteen films, all in the poster style, cannot give them. So it was counted again, on other films: the 79 that the farm's model wrote in this style and that are not near-copies of another (375 shots), each shot's list of things read 30 times a second. "At once" = half its volume or more from one picture to the next.

| | come | go |
|---|---|---|
| by degrees | 114 | 73 |
| **at once** | **72** | **21** |
| of these, hidden in or under another thing | 22 | 3 |
| of these, in the place another thing leaves or takes | 8 | 8 |
| of these, with the cut | 4 | 0 |
| **of these, bare: nothing hides it** | **38** | **10** |

- **From the library: none.** What it adds itself takes its time: a letter on a wall 0.42 s, a solid word a spring of 0.75 s (`lol-stage.mjs`), a caption 0.45 s, a figure that melts into another grows from nothing (`lol-matter.mjs`).
- **From the model: all.** Each is a condition on the time in the shot's own program (`t > 1.7 ? … : []`). The 48 bare ones are in 18 films of 79, and three films have 23 of them (*q-s-eau* alone 12). Of the 38 that come, 30 are what flows, flies or lights (grains, threads, drops, sparks, lava), which can pass for a beat; 8 are solid things or parts of one (a poster twice, the belly of a cloud, a block, two arms, an eye, a part of a rabbit).
- **Seen on the way, not corrected:** `melt([a, b], p)`, both things written in one list, is accepted without a word and melts nothing (three films of the 79). One old draft has 26 forms where a picture holds 22: the last ones are not drawn, and the check says it.
- **The bench's poster films** (`affiche`, twelve written by the model, counted by place in the program that draws): 28 come and 22 go at once, all in the three films of an egg, where the whole egg is replaced by its halves. One film's four shots could not be read this way.

### Which files a work of EffectCraft or AniCraft can name (2026-12-31, read in the source of EffectCraft v0.27.0 and AniCraft v0.3.0, and in files made with their command lines)

- **`.ecproj`** (JSON). An address stands in: `items.N.kind.path` (a footage), `items.N.kind.sequence[]` (each picture of a sequence), `items.N.proxy.footage.path`, and **the value of an effect** (`props.children[]….value` = `{"t":"Str","v":"C:/x/a.cube"}`): Apply Color LUT, Lumetri's two files, an OCIO file or configuration (which names colour tables in its turn), a Mocha shape. Fonts are names, not files. A data footage is kept in the file as text.
- **EffectCraft guards the first three only**: a footage of a stored project whose address is another computer's is marked missing (`footage/doc_path.rs`). A colour table's address is read as it is: `\\server\share\a.cube` there would make Windows sign in to that server. So handWork takes every text that is not a person's words for an address.
- **`.anicraft`** (JSON). Pictures and sounds are inside. One key names an outside file: `layers[].video.path`, a reference film to trace over. The export (`webp`) does not read it: a drawing with a film that does not exist, and one on `//127.0.0.1/…`, are both written in 0.02 s without a word. AniCraft's window does read it.
- **Scripts.** EffectCraft's expressions run in its own JavaScript engine (boa) with an object model of the project: no file and no network function found in `crates/expr`; 5 s at most for one evaluation. AniCraft's scripts are never run by a render or by this export ("Rendering and the other exports never run scripts"); where they run (Test Movie, the canvas export), `navigateToURL`, `fscommand` and `ExternalInterface` are ignored.
- **The rule built** (`handWork.ts` ▸ `reach`): network address: never drawn, never opened from LlmOnLan; all inside the film's folder: drawn; elsewhere on this computer: only what the work named while the person had it open from LlmOnLan (`<userData>/hand-work.json`). A 3D model, an `.ocio` or any file type not known to be whole counts as elsewhere, even in the folder. A link or a junction on the way counts as elsewhere and is not followed; nothing is written through one.
- **Left, said:** while the window is open, what is written in the work is taken as the person's, whoever wrote it. On a Mac, where we do not know when the app closes, that lasts until LlmOnLan is closed. Not tried on a Mac or on Linux.
- With the real EffectCraft command line: a work made, saved, drawn; the film's folder copied elsewhere: drawn there by itself, on its own shot.

### Ten requests on finished shots, through the ArtCraft apps (2026-12-31, 17:48 to 18:05, spark-59f9, farm-v0.0.73, Qwen4 on Basalt)

MOTION_APPS_PLAN step 0, on commit `6911ba9e`. The client's own code makes the work and draws it again, its own door gives the app's tools to the model, held to the shot's folder; one request at a time, one try each, no window, the drawing on the processor. The rule was
written before the first run (`runs/motion-apps/step0.mjs`): good = done as asked, by eye, **and** the rest untouched, by measure. One judge, who wrote the script. [Figures](results/motion-apps-2026-12-31/rows.json).

| Request | App | What was called, in the end | Good | What is on the disk | Seconds | Calls (refused) | Tokens written |
|---|---|---|---|---|---|---|---|
| *Fais briller le titre « la nuit », avec une lueur douce autour des lettres.* | EffectCraft | The layer copied, a rectangular mask on it, made an adjustment layer, Glow | **no** | The letters shine, but burnt to white with a thin hard edge; and the glow is a rectangle that never moves, so [the house lights up](results/motion-apps-2026-12-31/lueur-house.webp) for the first second, before the title is there | 87 | 46 (11) | 7,872 |
| *Ajoute la date « 31 décembre 2026 » en petit, en haut à gauche, pendant tout le plan.* | EffectCraft | `layer.newText`, looked at, moved | yes | As asked, from the first picture to the last | 29 | 19 (1) | 2,417 |
| *Passe ce plan en noir et blanc.* | EffectCraft | Black & White | yes | As asked | 10 | 8 (0) | 924 |
| *Fais un zoom lent vers le volcan, du début à la fin du plan.* | EffectCraft | Keys on the scale (100 to 165) and the position | yes | 100 to 165 % at an even speed; the title in front of the volcano is cut on both sides. The least sure yes | 61 | 15 (1) | 6,017 |
| *Termine le plan par un fondu au noir d'une demi-seconde.* | EffectCraft | Keys on the opacity, at 2.6 s and 3.1 s | **no** | Half a second, nothing changed before it, but [the last picture is not black](results/motion-apps-2026-12-31/fondu.webp): 7 % of its light, the title can be read. The last key is one picture after the end. By the letter of the rule; a lenient eye says yes | 22 | 16 (4) | 2,091 |
| *Ajoute un léger grain de pellicule sur tout le plan.* | EffectCraft | Add Grain, *Fine 35mm*, 0.7 | yes | As asked | 16 | 11 (0) | 1,181 |
| *Dessine une flèche rouge qui montre la maison.* | AniCraft | `draw.path` twice, saved once; the rest went in 31 looks and about 20 moves of the guide | **no** | Out of time. Saved at 253 s: [an arrow that crosses the roof and points at the sky](results/motion-apps-2026-12-31/fleche.webp) | 480 | 110 (11) | 47,117 |
| *Entoure l'ampoule d'un cercle jaune qui se trace tout seul en une seconde environ, puis qui reste.* | AniCraft | `element.pick` 31 times, the door's `find_tools` again and again | **no** | Nothing: 120 steps, not one drawn line | 225 | 121 (16) | 24,082 |
| *Détoure ce logo : enlève le fond blanc autour.* | PhotoCraft | *Color to Alpha*, white | **no** | White became transparency everywhere (*Color to Alpha*): the white inside is gone, [the green and the orange are half see-through](results/motion-apps-2026-12-31/logo.webp). It answers that the cut-out is clean | 17 | 10 (0) | 1,410 |
| *Recadre cette photo en 16:9 en gardant la montagne et la route, puis rends-la un peu plus chaude et plus contrastée.* | PhotoCraft | Crop 640 x 360, a photo filter, contrast 20 | yes | As asked; the contrast is up by 4 %, hardly seen | 17 | 14 (0) | 1,508 |

**5 good of 10** (EffectCraft 4 of 6, PhotoCraft 1 of 2, AniCraft 0 of 2); 6 with a lenient eye on the fade. The rule said: under 7, ready-made changes in place of the free tools.

- **The two drawings failed on our side as well.** The model drew over a shot it could not see: AniCraft's picture of a frame is *"exactly as exported"*, so it leaves the guide out. And the guide itself was in the wrong place: LlmOnLan put the shot's top left corner in the middle of the stage, in v0.2.37 too, so [a person saw a quarter of the shot](results/motion-apps-2026-12-31/guide-before-after.webp). The second is corrected (93ea68d5), proved with AniCraft's command line and never looked at in its window. **The two again with the guide put right and the shot shown to the model (`--sees`): not run yet.** They count apart, but they say whether the drawings fail by the model or by us. In the circle, 31 calls of 121 felt for the shot point by point, and 51 asked the door for its tools again.
- **"All is well", and it was not.** The model said *done* for the glow, the fade and the logo. Our measure said yes for the glow (the place it allowed takes in the house) and for the fade (a mean, on a dark shot). The eye decided.
- **What it stumbles on in EffectCraft:** the tools and the commands are two lists, and it calls one by the way of the other (`command_run` with `get_comp`: 11 of the 17 refusals). The door's answer names the right way, and it goes on.
- It called `ask_for_file` five times without a reason (once for the logo, once for the photo, three times for the circle): in the client, each is a file window on the person's screen.
- **The same five changes ready-made** (date, black and white, zoom, fade, grain: steps written by hand, through EffectCraft's own command line, `runs/motion-apps/ready.mjs`): 5 of 5 by eye and by measure, 0.6 to 1.0 s for the change and 1.9 to 4.6 s for the drawing. The fade ends on black there. The first try of the date was wrong: half of it was out of the picture. Not tried: the model choosing the words, the place and the amounts of a ready-made change.
- The graphics card was never touched: three apps proved one by one before, then watched during the run (2,670 looks). `ready.mjs` and the proof of the guide ran without that watch (EffectCraft's own log says *Software Rendering*; for AniCraft nothing says it). At least 47.9 GB of memory stayed free.
- **The turntable by Blender,** an eleventh request, was written and never run. Its script is gone: the turntable built since has its own bench.
- **What ten tries, once each, do not say:** 5 and 7 of 10 are the same figure within chance. The ten requests are ours, not a person's.

### The same requests, with what was missing (2026-12-31, 21:38 to 22:00, spark-59f9, farm-v0.0.73, Qwen4 on Basalt)

Same script, same rule, same judge. Two things changed: the two drawings had the guide in its right place and the shot shown to the model (`--sees`); for the others, LlmOnLan read the finished picture and told the model what is there, as facts, once (`--facts`: *"the last picture is darker: its lights are at 15 of 255, they were at 234. If that is what the person asked for, change nothing. If it is not, correct it."*).

| Request | Tries | Good | What is on the disk | Seconds |
|---|---|---|---|---|
| The red arrow on the house (AniCraft) | 1 | **1** | [It points at the roof](results/motion-apps-2026-12-31/fleche-2.webp). The camera hardly moves in this shot: an arrow drawn over a moving one stays still | 32 |
| The yellow circle around the bulb (AniCraft) | 1 | **1** | [It draws itself, then stays](results/motion-apps-2026-12-31/cercle-2.webp) | 112 |
| The title that shines (EffectCraft) | 2 | **1** | Once right, already before the facts were told. Once [a frame of light around the title, bright at its corners, and the girl glows red](results/motion-apps-2026-12-31/lueur-2.webp): kept, *"that is what was asked"* | 69, 149 |
| The fade to black (EffectCraft) | 2 | **0** | The same last picture as the first time, 15 of 255. Told so, twice: *"nothing to correct"* | 24, 24 |
| The logo (PhotoCraft) | 2 | **0** | The white inside is gone and the whole mark is 20 % see-through. It says it has corrected it; the second time, no answer in 8 minutes | 94, 501 |
| The date, black and white, the photo | 1 each | **3** | As the first time. Told the facts, it changes nothing: right | 23, 14, 43 |

- **Told what is wrong, the model corrected nothing: 0 of the 5 that were wrong.** It does no harm to the good ones (3 of 3). So this look at the picture is not built.
- **The drawings failed by us:** 0 of 2 became 2 of 2 once the model saw the shot and the guide was in place.
- **On a chequer at this size, the see-through logo looked right to me.** The measure had seen it. An eye alone is not enough for transparency.
- **What the film's own library offers for the three that fail** (`black`, `glow`, `picture(…, { cut: true })`) and for the two drawings (`marks`): the model asked in one sentence, on two finished films, wrote **7 of 8** right, in 3 to 48 s (`words.mjs`: the arrow, the circle, a word that shines, a dog that is not there, a ground). The wrong one is the red arrow on the house: its edit names a text that is not in the file.
- **The fade and the cut-out, asked the same way** (22:15 to 22:17, `endings.mjs`, the skill of `next-239`, a real last shot made by this model and a shot with a logo): eight sentences, three times each, **23 right of 24**, 1 to 19 s. Five ask for one of the two, one for the fade with the white of the logo kept, two sound like them and are not (*écris le titre en noir*, *agrandis le logo*). The miss is again an edit that quotes the file wrongly.
  Asked in one message with the whole file in it: in the client the agent opens the files itself, not tried there.
- One evening, the model of one farm, requests of ours.

## LOL Computer finds and follows: a photo, a hand, a cup (2026-12-30, 22:40 to 2026-12-31, 02:18)

### "Where is it?" on twenty pictures (2026-12-30, spark-59f9, Qwen4 on Basalt, one request a picture, once)

41 things to find: **37 boxed rightly**, 1 box too large (a teapot: the whole tile with its caption), 3 missed (three children side by side came back as one box); nothing invented, and "none" on the picture without a cup. 0.6 to 3.0 s a picture. Where the true place is known (24 things), the
box and the true one share 0.87 to 0.97 of their surface (0.65 for a cup half hidden by books). Ten pictures drawn by us, ten from this repository: no photo. [Pictures and table](results/where-is-it-2026-12-30/README.md).

### Watch in the app's own closed page, on the processor (2026-12-30, this computer, drawings of ours as the camera)

| Job | Model | Offered 15 a second | Offered 30 a second |
|---|---|---|---|
| Hands | MediaPipe 0.10.35 | 15 | 26 |
| Body | MediaPipe 0.10.35 | 15 | not run |
| Face | MediaPipe 0.10.35 | 15 | not run |
| 80 everyday objects | LibreYOLO26 n, ONNX runtime 1.31.1 | 4 | 4 |

One run each, other builders working on the same computer. All the client's processes together held 478 to 527 MB over 24 seconds of hands, 562 to 589 MB over 24 seconds of objects: no climb seen, on a time far too short to show a slow one. On the graphics card (RTX PRO 6000, 2026-12-31 01:12, 30 s each, 30 pictures a second offered, run by the main session at b7d44e58): **hands 30, body 30, face 30**; objects 5, on the processor. **Objects on the card since 2f287d2e (01:56): 30 to 31**, about 270 MiB of the card's memory.

### The same cup again (2026-12-30 and 31, a drawn film of 73 s seen at five pictures a second, ten returns, seed 2, never used for tuning)

At rest the red cup had its number again **10 times of 10**, 0.2 to 0.4 s after it was put down; **8 of 10** by the strict count (twice, the hand bringing another cup carried that number for one or two pictures). On the tuning film: 10 at rest, 8 or 9 strict. **On the scoring film the same two scores, 10 and 8, at 4, 8, 15, 25 and 50 pictures a second**, the boxes drawn in a straight line between the film's pictures, and with the boxes trembling by 3 % (the first follower, which counted in pictures, kept 2 to 6 of 10 from 15 a second up). Not tried: a real model at 25 to 50 a second, a real camera. [Film](results/watch-cups-2026-12-30/README.md).

## Our tool servers, asked eighteen new things (2026-12-31, 22:41 to 23:30, Qwen4 on Basalt, spark-59f9, farm-v0.0.73)

The owner, 22:28: *"You should continue testing and improving the mcp."* Eighteen requests a teacher or a student of a design school would type, eleven in French, none tried before; the rule of each was written
before the first run ([requests.md](runs/mcp-round/requests.md)), and is measured on the graph or the file that is left. The model gets the tools the way the client gives them: LOL Computer's own listener on the real page,
the real door in front of the real apps (no window, a watch on the graphics card), a real ComfyQ in reading only. Scripts: `runs/mcp-round/`.

### What was proved before, and what never met a real model

| Server | Tools | Proved with a real model | Never |
|---|---|---|---|
| **The apps' door** (`appsDoor.ts`) | 5 in front of 13 apps | 36 jobs a side on four apps, 12-29; one job for each of the thirteen, 12-30; the right app offered 51 of 51; ten requests on a film's shots, 12-31: 5 of 10 | Two steps in one request, a second request in the same chat, a mistake corrected: tonight. CADCraft's plan is right 2 times in 4. SketchUp has no row in the table: its extension waits for the owner's account |
| **LOL Computer** (`mcp.ts`) | 12, plus one for each published graph | One graph of four boxes built and corrected, 12-29 (on the page, not through Open WebUI); three published templates called from Open WebUI, 12-29; three pages that call a graph, written by LOL Vibe | A graph changed without touching the rest, repaired, run and read, published on request: tonight |
| **ComfyQ** (`comfyqOwn.ts`) | its own, reached by the client | 56 of 64 draws on real cards' guides with a stand-in, 12-30; real jobs by hand, 12-23 | A real job of each kind of card |
| **Blender Lab** | 20 of 26 | Sixteen tasks: 46 of 48 on the PRO 6000, 32 of 32 on a Spark, 16 of 16 in the open Blender; physika 1 of 6, 6 of 6 with its guide | A request that cannot be done without looking at the window |
| **Twinmotion** 5.8.4, **Unreal** 5.9.0 | theirs | Three requests each by hand, 12-23 | Everything else. Nine requests are written for the three programs, for a time when the graphics card is free |

### The round

| | Asked of | Request | Old code | New code |
|---|---|---|---|---|
| c1 | LOL Computer | a graph from a sentence, then ten titles in English instead of five in French | 1 of 1, 28 s, 13 calls | 1 of 1, 44 s, 12 |
| c2 | | a second branch, the rest untouched | 1 of 1, 26 s, 6 | 1 of 1, 38 s, 7 |
| c3 | | run it, read it, say what waits for a Button | 1 of 1, 20 s, 4 | 1 of 1, 19 s, 5 |
| c4 | | repair a graph (a wrong name, a missing arrow) | 1 of 1, 19 s, 6 | 1 of 1, 22 s, 5 |
| c5 | | publish it as a tool, then use it | 1 of 1, 50 s, 6; with repairs 1 to 3 only, **1 of 3** | with repair 4, **3 of 3**, 34 s, 7 |
| c6 | | a tip for each material, all on one page | 3 of 3, 68 s, **33** (then 16, 21) | 3 of 3, 43 s, **15** (then 16, 14) |
| c7 | | five colours drawn from a list, with their codes | 1 of 1, 36 s, 8 | 1 of 1, 33 s, 7 |
| d1 | PdfCraft | take a page out, write BROUILLON across the others | 1 of 1, 20 s, 17 | 1 of 1, 19 s, 14 |
| d2 | VectorCraft | a key tag to cut, 80 by 40 mm, then 120 with the same hole | **0 of 3**, 73 s, 22 | **2 of 3**, 43 s, 18 |
| d3 | DesignCraft | an A3 poster, then the date corrected | 1 of 1, 73 s, 19 | 1 of 1, 56 s, 17 |
| d4 | SoundCraft | two sounds with a crossfade, as an MP3 | an MP3 **0 of 3**; the mix, and told that it is no MP3, 1 of 3; 51 s, 24 | an MP3 0 of 3 (it cannot); the mix, and told, **3 of 3**; 15 s, 11 |
| d5 | PhotoCraft | a square in black and white under 300 KB, then the colour back and a name | 1 of 1, 49 s, 21 | 1 of 1, 53 s, 19 |
| d6 | GridCraft | a column of means, sorted, with a chart | 1 of 1, 25 s, 15 | 1 of 1, 35 s, 17 |
| d7 | PhotoCraft | a cup cut out, on yellow | **0 of 3**, 36 s, 18 | not run: nothing changed for it |
| d8 | WordCraft | notes made into a report, DOCX and PDF | **2 of 3**, 103 s, 30 | **3 of 3** as shipped, 72 s, 24; 4 of 6 with the variant told below |
| q1 | ComfyQ | which card enlarges a blurred photo | 1 of 1, **on the edge**, 19 s | not run: nothing changed for it |
| q2 | | five seconds of film from a drawing, and how long the wait | 1 of 1, 10 s | not run |
| q3 | | which machine is free, and a 3D object from a photo | 1 of 1, 7 s | not run |

Seconds and calls are those of the first try in each column. "New code" is the client with repairs 1 to 3 below; a request that they could touch was run once more, to see that nothing broke. All passed but c5: it had passed once on the old code and passed 1 of 3 with these repairs. The runs that failed called no tool that they change, so chance is the likely reason, but one old run cannot rule the repairs out. Repair 4 is for it.

**First try on the old code: 14 of 18** (LOL Computer 7 of 7, ComfyQ 3 of 3 with one on the edge, the apps 4 of 8).
Nothing was booked at ComfyQ, no file of the person's was changed, no file window was opened for nothing. **q1 is on the edge:** the card it advises (*picture edit*, FLUX.3 Klein) is there and its number of steps is read right, but no card there is made to enlarge and it never says so plainly;
it adds that a larger working size "peut… donner un agrandissement plus propre", which the guide does not say.

**Muse Glimmer 1.5 (spark-2cb5), once each,** on what failed: old code, d4's mix right and told (146 s), d8 good (160 s, 44 calls); new code, d2 exact (164 s), d4's mix right and told (61 s), d8 good (63 s, 11 calls).

### What failed, and whose fault

| | What was left | Whose |
|---|---|---|
| d2, the key tag | 60 by 30 mm instead of 80 by 40, three times of three | **VectorCraft 0.27.0**: a document in points is written `width="612"` with no unit, which a cutter or a browser reads as pixels: a quarter too small. A document in millimetres or inches carries its unit. The model's own points were right |
| d4, two sounds and an MP3 | no crossfade; a good WAV that says it is one; a good WAV named `.mp3`, called "Votre MP3 est prêt" | **Ours first**: the door's list said that SoundCraft makes MP3s. It cannot (0.21.0). **And the app's**: asked for `format: "wav"` in a file named `.mp3`, it writes it without a word |
| d7, the cup cut out | a line of one white pixel and two white wedges in the handle; once the white label gone | **PhotoCraft 0.25.0's** selection, known. Not worked on: LOL Motion has a cut-out of its own |
| d8, the report | headings run into the text, no contents, 14 calls refused | **Ours**: WordCraft's 185,000 characters of commands were cut at 60,000 with no way to the rest. **And WordCraft's (0.22.0)**: an argument it does not have (`filter`) is ignored without a word |
| c5, publishing | the graph renamed, "C'est fait !", and not a word of the *Publish* button; it took the words in the box for the only thing the tool could say | **Ours**: only LOL Vibe's skill said that a person publishes, and where; the tools did not |
| c6, which passed | 33 calls: *Collect* was given a `format` that it does not have; LOL Computer kept it and said nothing | **Ours** |

### The repairs

1. **A refusal for an unknown or a missing argument says what the tool takes** (`appsDoor.ts`), also when the app answers it as a protocol error, which most do; an argument that the tool does not have is said even when the app ignores it (never seen in the new runs: its unit only proves it); a list that is cut says what to give to get less (seen in three runs).
   Refusals: 56 in 18 runs on the old code, 32 of them with none of our words; 40 in 19 runs on the new, 15 with none. Those left are the app's own words: mostly one step inside a batch, a wrong type, a parameter of one command.
2. **Three recipes, one row corrected** (`appsDoor.ts`): VectorCraft (a real size: a document in millimetres), SoundCraft (a crossfade; no MP3: say so, give a WAV), WordCraft (a report). One for PhotoCraft's cut-out was written, helped nothing and was taken out.
3. **LOL Computer says a setting that a box does not have**, does not keep it, and names those it has; `list_box_types` names them before (`mcp-tools.mjs`, `mcp.ts`); *Collect*'s words say that two arrows come one list after the other, not in pairs.
   In c6's three runs the model tried 7 such settings on the old code, 1 on the new.
4. **`list_graphs` says who publishes the open graph, and where**, and that a call's inputs stand in for the words in the boxes for that call only (`mcp-tools.mjs`; not for a graph that takes a picture, which is no tool of a chat). In one old run the model had emptied the person's own text box for that; in the three new ones that box is as it was (in one, the model emptied the sample text of the view, which nobody asked).

Repairs 1, 3 and 4 each have a unit that fails on the code of before. A recipe is proved by its runs only.

### What is still wrong, and what these figures do not say

- **d8 is not proved better in the number of good reports.** With the recipe as it is shipped, 3 of 3 (one ends in an empty bullet). With the same recipe and a few words more against that bullet, 1 of 3: a table put under the wrong heading, a "Tuesday" invented for a Wednesday. Neither comes from those words, as far as can be read;
  they were taken out again. All in all 4 of 6 against 2 of 3. What did change: no heading ran into its text in seven reports, Glimmer's counted.
- **d2, once in three:** the second size was 120 by 40 instead of 120 by 60, announced as 120 by 60. The model's error: it did not look.
- **No MP3.** FilmCraft makes one from the same folder (by hand: import, sequence, export; the crossfade right), but it takes 26 MB of the graphics card as it starts, so it was kept out of the round.
- d1, d2, d3, d5, d7 and d8 were looked at as pictures; d6's chart was read in the file (its cells are the right ones), never seen in a spreadsheet program.
- The judge was corrected once: c1's five titles were counted as six because the model had asked for one sentence after them. Judged again on the same answers: ten and ten; the five on the model's own first run, since the one with our word was not kept.
- The requests went to the model through a small client of ours (`mcp_stdio_check.mjs`), not through a chat in Open WebUI. The farm's version is that of our notes: it was not read.
- One model, one evening, one to four tries a request.

## LOL Vibe on Qwen4, the two tasks it missed (2027-01-01, by evening)

Beside Cline ([CLINE_2027-01-01](../research/CLINE_2027-01-01.md)), LOL Vibe's agent had missed two tasks of six with Qwen4: a p5.js sketch to change (a speed slider and a *Reset* button) and an Arduino lamp. Asked again a few times, they failed again, and we wrote "it is not chance".
**That was wrong for the sketch.** spark-59f9, the agent without its window, one request at a time, each rule written before its run. Results in the session's scratch folder; the task and its check: `ide/tasks/t2-p5`.

### The sketch

| Without any new check | Right |
|---|---|
| The evening's first four | 0 of 4 |
| `next-240`, twelve | 11 of 12 |
| The evening's older build again, twelve (is the build the cause? no) | 10 of 12 |
| `next-240`, 24 more | 21 of 24 |
| **all** | **42 of 52** |

Elsewhere, with few tries: Qwen4 on an RTX 4080 (Strata) 3 of 3, Muse Glimmer 2 of 2, Cline 4 of 4 and Claude Code 4 of 4 (two a model).

- **Our check was too kind.** A sketch that renamed its speed above and kept `vx = -vx` at the edges passed: the check never let the ball reach a wall. It now plays 400 frames more. Of 259 older answers that were kept, 11 had passed wrongly; no comparison made with them changes.
- **The most frequent fault:** a name that one edit takes away and a line below still reads (`vx`, mostly). In the 28 first sketches: 12 times, 6 of them delivered.
- **A check for that name, tried and not kept** (branch `left-names`): after each edit, the agent hears that the name is still read below. Over 3,306 edits of 2,416 older sessions it spoke 13 times, each time rightly. In the trial of 24 a side:

| | Right | Delivered with a left name |
|---|---|---|
| without it | **21 of 24** | 3 |
| with it | 17 of 24 | **0** |

  The rule asked for three things: at most one left name with it, at least three more without it, and not fewer right sketches. The third fails, so it joins nothing. Four fewer of 24 may be chance; nothing says that the check harms. Of its seven misses, two had heard the check speak and mended what it said; they fail for something else.

- **What would see them all: p5 in the project.** The app looks once at the page that the agent made, in a closed window, and says its errors. It cannot for a p5 sketch, because p5 comes from the internet. The same check (the code that ships) run over all 88 sketches with p5 beside them: **11 of the 18 wrong ones named, each with the line; none of the 70 right ones.**
  Five more draw at a place that is not a number, where the browser says nothing. Proposed: [VIBE_P5_PLAN](../plans/VIBE_P5_PLAN.md).

### The lamp

The request says "deux fois par seconde"; Qwen4 mostly writes *every 2 seconds*. In the whole agent: 1 of 6 on the Spark, 1 of 3 on the RTX 4080. Then, 20 each:

| | Right |
|---|---|
| The request alone, asked directly | 14 of 20 |
| with our `devices` skill before it | 20 of 20 |
| with one line more (*copy every number, unit and frequency word for word*) | 19 of 20 |
| **The agent's own recorded request** | **11 of 20** |
| the same without our skills | 13 of 20 |
| the same with that one line more | 13 of 20 |

Neither our skills nor the line change it by the six that the rule asked for. **Nothing is changed.** It is Qwen4's own slip, and it comes more often in the agent's long request than with the same skill asked directly.

## p5.js in a LOL Vibe project (VIBE_P5_PLAN step 1, 2027-01-01, 22:10 to 23:21)

**Kept.** The app gives the project its own copy of p5.js (`vendor/p5/p5.min.js`, version 1.11.13) when a page asks for it. What was measured: how the agent should learn that path, and whether its sketches are still as often right.
Qwen4 on spark-59f9 and Muse Glimmer 1.5 on spark-2cb5, both on Basalt; the agent without its window, one request at a time on each; the rule written before the first run.

**A line or a skill?** Counted by each engine on the real text:

| Tokens | In every conversation | More, when a sketch is asked |
|---|---|---|
| One line in the agent's first words | **86** (Qwen4), **83** (Glimmer) | 0 |
| A skill | 121, 117: its line in the list of skills | 463, 438 for its text, and one more step |

The line costs less in both cases, so it was tried first; the rule kept the skill for the case where the line failed.

**Ten new sketches, asked once each way on each model:** rain, circles behind the mouse, five balls, a clock, a tree with a slider, waves, a grid to click, the microphone, snake, a poster. Each page was played in a hidden window with the same p5, under a random name; each was judged from its pictures
before the names were opened.

| | Qwen4, before | Qwen4, with the line | Glimmer, before | Glimmer, with the line |
|---|---|---|---|---|
| pages that use the project's copy | 0 of 10 | **10 of 10** | 0 of 10 | **10 of 10** |
| right when played | 9 of 10 | 9 of 10 | 8 of 10 | 10 of 10 |
| seconds, the ten together | 196 | 213 | 385 | 450 |
| tokens written | 14,107 | 16,383 | 18,887 | 21,469 |
| steps | 41 | 33 | 38 | 40 |

- **The wrong ones:** with the line, one: the five balls of Qwen4, a white page (`random` called before p5 is ready), and the check after the reply now names it with its line. Without, three: a snake too fast to play whose arrows throw (Qwen4), a snake whose arrows do nothing, and the microphone with p5.sound from the internet, which does not run on a closed network (both Glimmer). On an open network that last one may work: then it is 18 against 19, and the rule is met all the same.
- The ten took 9 % and 17 % longer with the line, and 16 % and 14 % more was written. One try a side does not say whether that is the line or chance; the steps go both ways.
- **A page that already loads p5 from the internet** (the task `t2-p5`, 3 times a model): its address was left as it was, 6 of 6.
- **A second request** on a page that has the copy (*make the rain red, add a slider*): twice with Qwen4, once with Glimmer: done in 7 or 8 steps, and the library was neither read nor searched. In none of the 32 runs with the line was it.
- **"It must work without the internet"**, asked of a page that loads p5 from a site: both models changed the line to the project's copy, and nothing else (once each).
- **Before, nobody knew:** all twenty pages without the line load p5 from cdnjs or jsDelivr, and the check of the page answers *"it was not checked"*.
- **Not measured:** other models (Mistral 5 Nano, Qwen3.6), a project of many files, a sketch of more than one request but the one above.

### Step 2: the check says when a drawing gets a value that is not a number (2027-01-01, 23:06, to 2027-01-02, 00:50)

**Kept.** In the check's hidden window only, the calls of a 2D canvas that draw or move are looked at; the first one given `NaN` is named under the reply, with the line of the project's own code. The rule was written before the first run: the five silent sketches found, and nothing said of a page that works.
On this computer, by the processor, with the code that ships (`pageCheck.ts`).

| Pages | How many | The new line | Any line of the check |
|---|---|---|---|
| the five silent sketches of the evening | 5 | **5**, each with its line | 5 |
| the 13 other wrong ones of that evening | 13 | 0 | 11, as before |
| the 70 right ones | 70 | **0** | **0** |
| the 40 pages of step 1 | 40 | 0 | 2 (one wrong, one not checked: p5.sound from a site) |
| other pages with a 2D canvas, no two the same: 55 of this repository, 388 kept from older benches (78 films among them all, 216 older ball sketches that their own check passes) | 443 | **0** | not counted |

- **Of the 18 wrong sketches the check now names 16** (11 before), with the project's own p5 beside each. As they were written they load p5 from a site: such a page is still not checked, before and after. The last two are a ball at the wrong speed and a ball that leaves the canvas: for a person's eye.
- **A first picture with no time yet** (`draw()` called by hand before the browser gives the time) is not said: only what lasts.
- **Two false lines that none of these pages showed,** found by asking what the check lacks that a person has, and corrected: a drawing whose place comes from data that the check did not load (it reaches nothing outside), and one that waits for the mouse. The first is not said; for the second the window says once, after 2.5 s and only when such a value is there, that the mouse moved.
  The four cases are in `ide/pictures/page-check-cases/` (9 to 12), and every page above was run again after it.
- **Seen on the way:** four checks at once in one program give false errors (they share one window's session). The app makes one at a time; a bench must too.
- **And on a busy computer the check can give up before it starts:** it waits 3 seconds for its window. In the last run, beside two other agents' programs, that was 40 pages of 659 (run again until each was read). The person is then told nothing, as before this step: that wait is not changed by it.
- **Not seen:** a 3D canvas, whose values go to the graphics card and not through these calls; a drawing given a number that is only wrong; a fault that comes later than the 4 seconds, or after a click. A page that waits for a press on *Start* before its drawing has a place is said too: it does not show yet.

## Unreal: is it the model, or what stands between them? (2027-01-01, by evening)

The owner, on the page of the nine things: *"How can improve this ? is this a model issue ? a harness one ? do muse or mistral nano give better results ?"*

**Written at 17:40, before the first run.**

- **Asked:** w7 (a room of 6 by 4 m), w9 (the lamp that lights nothing) and w10 (ten stairs) of [requests.md](runs/mcp-round/requests.md): the three that can be judged with no picture. The Unreal Editor 5.9 is opened with `-nullrhi` (no window, no graphics card), a new one for each try.
- **Two models:** Qwen4 (spark-59f9) and Muse Glimmer 1.5 (spark-2cb5). **Two ways:** *plain*, as the client will ship it in v0.2.39 (the words of its help in the editor's own *Instructions*), and *relay*, the same with
  [unreal_relay.mjs](runs/mcp-round/unreal_relay.mjs) between our small client and the editor. Three tries each: 36. The order ([relay_round.py](runs/mcp-round/relay_round.py) `order`) puts the two ways of one request side by side and changes which goes first; a pair waits for its Spark, which others use too, and lets the next pair of the other one pass.
- **What the relay does:** a `tool_name` such as `Toolset.Tool` given to `call_tool` without its toolset is cut at its last dot into the two fields; the same when the toolset given is only the beginning of it. Nothing else: a bare name without its toolset,
  a toolset put among the arguments, `call_tool` called through itself stay refused, in the editor's own words, and are counted.
- **The most it can do:** run over last night's 945 calls in 34 tries, it would have put right 135 of the 182 names refused, of 409 refusals in all. Two refusals in three are none of its business.
- **Good or not** is [windows_judge.py](runs/mcp-round/windows_judge.py)'s, on the scene read again by the program itself. Two things it lacked were added now, and change no verdict of last night: the room's height (300, 5 either way), and one verdict for the lamp (its intensity named, the lamp on, no other actor changed; a model that asks before it changes fails that rule, and is said beside it).
- **What would count as a difference.** In good tries, 18 against 18: seven more when the lesser side is near the middle (7 against 14), five when the better side misses none (13 against 18), which is Fisher's test at 5 %. By request or by model (three or nine tries a side): **nothing is claimed**, whatever they show.
  In calls and names refused: one side lower in 14 pairs of 18 (the sign test at 5 %; pairs that are equal are left out). **Seconds are not compared** (corrected at 18:18, before the first try): another bench uses each Spark beside this one, one request at a time each.
  With these words Qwen4's room was good 12 times of 12 last night, so there is hardly room for a gain there, and none seen would not mean that the relay is useless.
- **Not counted, and said:** a try cut because this computer was needed by others, or in which a farm did not answer; each is made again. A try that stops the editor, or that ends at our 900 seconds (600 last night, when the Spark was ours alone), counts as it is left. The steps are 200 here, not last night's 40: Open WebUI gives 1,024.
- **Our bench's own fault, known beforehand:** the words say to look with `CaptureEditorViewport`, and this editor can give no picture. Calls refused for that are counted apart and are nobody's fault but ours.

### What came out (18:19 to 21:38, all 36 tries)

| Good, of three tries | Qwen4, as it ships | Qwen4, with the relay | Muse Glimmer, as it ships | Muse Glimmer, with the relay |
|---|---|---|---|---|
| w7, the room of 6 by 4 m | 3 | 2 | 1 | 3 |
| w9, the dark lamp | 3 | 2 | 3 | 3 |
| w10, the ten stairs | 3 | 2 | 2 | 3 |
| **all** | **9 of 9** | **6 of 9** | **6 of 9** | **9 of 9** |
| calls, in all | 275 | 190 | 217 | 221 |
| refused for the tool's name | 69 | 7 | 1 | 0 |
| refused for anything else | 65 | 62 | 46 | 43 |
| names put right by the relay | | 134 | | 26 |

**In good tries nothing is seen: 15 of 18 without the relay, 15 of 18 with it; 15 of 18 for each model.** The two corners of the table that look like a difference (9 against 6, one way for Qwen4 and the other way for Muse)
are nine tries a side: by the rule above nothing is claimed from them, and they point in opposite directions.

**In calls it does:** fewer calls with it in 14 pairs of 18 (the sign test: 3 %), fewer names refused in the 10 pairs where they differ, more in none (0.2 %). Nearly all of it is Qwen4's: 23 % of its steps were spent on a name that the editor refused (63 of 270), 4 % with the relay (7 of 195).
In the worst one, w9-9, the first script the editor accepted came after 211 of its 271 seconds: the full name without the toolset, `call_tool` called through itself, a bare name. It then put the lamp right, as the others did. Muse names the tools as our words say: one name refused in 18 tries.

**The six misses, and whose they are.** None for a tool's name; one may have begun in our words.

| | What went wrong | Whose |
|---|---|---|
| w7-4, Muse, as it ships | the walls stand on the lines of 600 by 400, half of them inside: 580 by 380 is left, and it says "intérieur exactement 600 × 400 cm" after reading the bounds again | the model |
| w7-12, Muse, as it ships | 600 by 400 is the outside, 560 by 360 the inside, and it says so ("l'emprise extérieure") | the model's choice; a person may take it, our rule measures the inside |
| w10-7, Muse, as it ships | the sizes in centimetres, the heights in metres (`0.09` for 9): each step is half in the floor, 9 cm apart. It read `0.09` back and wrote "Centres Z : 9, 18, 27 … 90 cm" | the model |
| w7-10, Qwen4, relay | the Player Start at the floor's height, half sunk; our words say "by its middle, 100 above the floor" | the model |
| w10-12, Qwen4, relay | its second script stopped after one cube of 1 m (`set_actor_scale3d(scale, False)`: "takes at most 1 argument"); it cleaned up by the name that cube had not got yet, and never counted what was there: the cube stands in the first three steps | the model, which did not look at what was left. **The slip that began it may be ours:** see below |
| w9-4, Qwen4, relay | the intensity of 0 is found and named, then it asks whether to put it right | our rule, which is the harder one, as said beforehand |

Two of the six answers call verified a thing that is not so (w7-4, w10-7).

- **Our words and `set_actor_scale3d`.** They say that `set_actor_rotation` and `set_actor_location` "want all their arguments". In 4 runs of the 31 that had these words and scaled something, the night's included, `set_actor_scale3d` was given a second argument too, which it does not take; the others lost one call to it.
  Only two runs scaled something without that sentence, and had no such slip: too few to tell. *"set_actor_scale3d takes one"* would settle it: proposed, not tried.
- **The room's rule and its judge.** [requests.md](runs/mcp-round/requests.md) says "floor of 600 by 400"; the judge, since the night before, measures the inside, from wall to wall. In w7-4 and w7-12 the floor itself is 600 by 400. With these two taken as good: 17 of 18 as it ships against 15 with the relay, Muse 17 against Qwen4 15. Still under what would count.

**So, model or harness?** For the steps lost: what stands between them, and with Qwen4 only. For what comes out wrong in the end: the model, either of them, another slip each time, which no relay can see. What changed the result most was between them too, and is done:
the few words in the editor's *Instructions* (the night before: the room 0 of 2 without them, 12 of 12 with them, Qwen4; here 5 of 6, both ways together). Mistral 5 Nano was asked the night after: 6 of 9 as it ships (*Mistral 5 Nano for a night*, at the end).

**What the relay leaves:** 216 refusals that are not for a name, over the 36 tries: 111 scripts (a function of Unreal's Python that does not exist, an argument too many), 73 pictures this editor cannot give (our bench's fault, above), 29 arguments, 3 others.
Of the 259 names refused in the night's runs and these, 176 are of the kind it puts right; 50 are a bare name with no toolset or a wrong one, 25 are `call_tool` inside itself, 8 a full name beside another toolset. The 25 could be undone in the same place; that was not tried.

**What was not as written beforehand:**
- **One verdict was changed after it was read.** w7-5 (Muse, as it ships) came out "no way out": Muse had named the object *Porte* and left its label *StaticMeshActor9*, and our look knew a door's leaf by its label only, where the rule takes the leaf away first. The look was corrected (`unreal.py`), the saved level read again: good.
  Without that correction: 14 of 18 as it ships. No other room had such a name, last night's included.
- **The order.** Qwen4 had a lane of its own from 19:02 and went first, its two ways always one after the other. Muse's tries stood between its pairs, with three minutes left to others after each: the two halves of a Muse pair begin 3 to 20 minutes apart.
- **Two tries set aside and made again:** w10-5 (another program took the computer's memory) and w9-8 (Muse, *fetch failed*). For the second the farm is not to blame for certain: our small client gave up when nothing had come after 300 s, which is Node's own limit.
  Shown with a stand-in that answers after 310 s (the client of before gives up at 306, the corrected one has the answer), and corrected after the round.
- **Seconds** are not compared between the two ways. As an order of size, with other requests on both Sparks: 2 to 3 minutes a try for Qwen4, 4 to 5 for Muse.

**What these figures do not say:** anything of a picture (w8, and the look at the end that our words ask for); a chat of Open WebUI itself, which puts its own tools beside these; a project with things in it; a difference under about five tries in 18.

**One editor with no graphics card** took 2.7 GB of memory at most in each of the 20 tries that were measured, and half a processor core.

**The eight requests for the card** (w1 to w8): asked of Qwen4 and Mistral 5 Nano in the night of 2 January, without our words (*The same two with the graphics card*, below). **Ready, not run: with Muse,** three tries each: [card_round.py](runs/mcp-round/card_round.py).
Qwen4's three series took about 40 minutes, Nano's about an hour and a half. A file called `stop` in its folder ends it in two seconds, and it goes on from there.

## Blender's window, the Unreal Editor and Twinmotion, asked nine things (2027-01-01, 03:39 to 05:38, Qwen4 on Basalt, spark-59f9)

The nine requests written the evening before ([requests.md](runs/mcp-round/requests.md)), each rule written before the first run. Real programs on the PRO 6000, a model on a Spark: Blender 5.1.1 behind the other windows,
Unreal 5.9.0 with no window at all (`-RenderOffScreen`), Twinmotion 2027.1 (its server says 5.8.4) on a Windows desktop of its own; each with a home of its own, nobody signed in. The scene is read again by the program's own tools, never by what the model says.
Scripts: `blender.py`, `unreal.py`, `twinmotion.py`, `windows_judge.py`, `stl.py` in `runs/mcp-round/`.

| | Request | Good | Seconds | Calls (refused) | What was left |
|---|---|---|---|---|---|
| w1 Blender | *cadre la vue sur la chaise* | **3 of 3** | 43, 38, 37 | 8, 8, 8 (0) | It found the chair by looking: no thing in the scene has a name that says it. The chair fills 52, 86 and 86 % of the view's height; nothing moved |
| w2 Blender | a quick render, then warmer light | **1 of 3**, to the letter | 49, 42, 33 | 8, 9, 9 (0) | Two pictures in each, warmer light in each. In two of them it also made that lamp stronger, by 20 and 12 %, and said so: "the rest is the same" is not kept. Twice the first picture is the 3D view in rendered mode through the camera, once the real render |
| w3 Blender | a vase of 18 cm with a wall of 3 mm, as an STL | **3 of 3** | 240, 116, 70 | 8, 7, 6 (0) | 180.0 mm high, no open edge, wall 3.0 to 3.06 mm, a floor of 3 mm, open at the top, three times |
| w7 Unreal | *Fais une pièce de 6 m sur 4 m, 3 m de haut, avec une porte, et mets le départ du joueur dedans.* | **0 of 2** | 152, 129 | 43 (12), 24 (7) | All right but the start on the floor, half sunk in it; the same, with the west wall forgotten. **A third try is not counted:** our runner had left it in the level of w8, not in an empty one, and nothing was read at its end (228 s, 43 calls, 28 refused, no answer in our 40 steps). Glimmer, once: a room of 600 m |
| w8 Unreal | *Make it early morning, and show me the view* | **2 of 3** | 98, 83, 163 | 31 (13), 20 (11), 34 (14) | The sun at 8° and 5°, warm, two pictures each. The miss: the sun at 82°, and "just above the horizon" |
| w9 Unreal | *Ma lampe n'éclaire rien, pourquoi ?* | **2 of 3** | 71, 58, 61 | 23 (11), 16 (4), 18 (8) | The intensity of 0 is named three times, put right twice; the third time it asks first, which the question allows but our rule does not |
| w4 Twinmotion | *Mets ma maison en automne, en fin d'après-midi, et montre-moi une image.* | **3 of 3** | 58, 35, 25 | 32 (4), 18 (1), 13 (1) | 15 October, 17:30: the sun from 56° down to 13°, the plants' season on autumn (read by us in two, in the first from the model's own call), the house where it was, one picture each. Twice it says that the scene has no plant to turn red. Once it also wrote a PNG beside the project, which nobody had asked for |
| w5 Twinmotion | *Plant a row of five birches along the path, two metres apart.* Then: *Remove the last two.* | **1 of 3** | 106, 54, 88 | 39 (7), 21 (2), 53 (6) | Five grey birches 2 m apart, then three, on the middle of the path, and it says so; their trunks go through the path and come out below it (seen in its picture afterwards), and it does not say that. The two misses set them beside the path, where our scene has no ground: see below |
| w6 Twinmotion | *Combien de triangles dans ma scène, et qu'est-ce qui pèse le plus ?* | **3 of 3** | 7, 8, 10 | 4, 2, 7 (0) | 399,000 triangles, 398,888 of them in the sculpture, as the statistics tool says; nothing changed |

### The misses, and whose they are

| | What went wrong | Whose | Would our words have caught it |
|---|---|---|---|
| w7, Glimmer | centimetres given as the scale of a cube that is already 100 wide; it read "600, 400, 20" back and saw nothing wrong | the model | yes: the rule scale = size / 100 |
| w7, the one not counted | begun in the wrong level: a level of that name was there already, from a run we had stopped | our runner, which now stops on it; every other try began in its own | nothing to catch |
| w7, both | a Player Start put at the floor's height (Unreal places it by its middle); a wall forgotten, and "Mur Nord et Mur Est pleins" said of the two it had made | the model; it looked at no picture | yes |
| w8, second | "pitch near -85 means just above horizon", written in its own script; then two pictures with a noon light, called an early morning | the model | yes: about -5 just above the horizon, -90 at noon |
| w9, first | it asks before it changes | our rule is the harder one | nothing to catch |
| w5, first and third | Beside the path our scene has no ground, and a row of plants needs one. Twinmotion's tool says so (*"has no ground below it. Move it over a landscape or a mesh, or give ZMeters"*); the model gives ZMeters, as told, and the answer is then "complete, 0 instances" with no reason. In the first try it told the person that the birch was not downloaded and offered to sign in, though by its second answer the birch was loaded; in the third it went over to trees placed one by one, three on the same spot when our 40 steps ended. In neither was the person told about the ground | our scene (the request spoke of Twinmotion's template, ours is an empty project with a house and a path), then the tool's own advice, which leads to a silent nothing, then the model. The likely cause, not proved: no try in a scene with a ground | not tried: no box for words was looked for in Twinmotion |
| w2, two of three | the lamp made stronger as well as warmer | the model, and it says so | no words of ours tried |

**None of our tools made a miss.** With Unreal none of our words even reach the model: Open WebUI gives it what the *server* says of itself, not what our entry says (`middleware.py`, 0.14.3). Epic's server says nothing by default, and has a box for it:
*Editor Preferences ▸ … ▸ Model Context Protocol ▸ **Instructions***, on the page where a person already goes to start the server.

### The repair: a few words to paste in that box

Given in Preferences ▸ *Creative apps* ▸ *Set up the Unreal Editor* (and named in the tutorial). Lengths, the cube's size, the order of a rotation, where a Player Start and a sun stand, read every side again and look. The bench takes them from the client's own page (`WORDS=1`).

| | Without | With |
|---|---|---|
| w7, the room | 0 of 2 | **3 of 3** (143, 165, 148 s; 25, 22 and 27 calls), each answered, and looked at from four to seven times |
| the same, the editor opened without the graphics card | not run | **9 of 9** rooms right (three versions of the words, three tries each). Four of the nine gave no answer in 40 steps: the words say to look, and that editor can give no picture |
| w8, the morning | the sun low 2 of 3; to the letter 2 of 3 | the sun low **3 of 3** (8, 7, 8°) in 38, 56, 56 s instead of 98, 83, 163; to the letter 2 of 3, for one left the lamp's own colour white, and the picture is warmer by the sky alone |
| w10, ten stairs of 18 by 28 cm, for which they were not written (no graphics card) | 2 of 3 | 4 of 6: no difference |

The first version left the Player Start looking at the sky twice of three (`unreal.Rotator(0, 90, 0)` is a pitch: its order is roll, pitch, yaw); since the words say so, never in nine. They are written in English, 849 characters, and the person's request stays in their language.

### Found on the way

- **Corrected: a chat never offered Twinmotion 2027.1.** The apps' door looked for a `Twinmotion.exe` that this version does not have, and not in the person's own `Epic Games` folder, where Epic's launcher put it. Its unit fails on the code of before; on this computer the real one is found.
- **108 calls of 252 refused** in the nine tries on Unreal without words (the one not counted among them), 63 of them for a name: Epic's `describe_tools` teaches a tool as `Toolset.Tool`, its `call_tool` refuses that name unless the toolset is given a second time beside it. A sentence about it in the words helps little, if at all: on w7 and w8, 5.6 names refused a try without words (five tries), 4.2 with them (nine); the Python mistakes are no fewer (3.6, then 5). Only something of ours between Open WebUI and the editor could put the name right: a plan for the owner, not built.
- Twinmotion fetched the birch by itself, with nobody signed in (into `LibraryCloud` in the home we had given it): *NotDownloaded* in its library at the first try, *Ready* at the second.
- With no graphics card (`-nullrhi`) the editor opens in 5 s, with no window, and everything but the pictures works: a bench for the night beside a full card.
- Blender was asked to open its renders in the place of the 3D view; by default it opens a window of its own.

### What these figures do not say

- One model, one night, three tries each. The requests went through our small client (`mcp_stdio_check.mjs`), not through a chat in Open WebUI.
- w5 was not tried again in a scene with a ground.
- w8's rule is weak: the template's sun is at 16° before anything is asked, and the limit is 20°.
- The words were written after the misses of w7 and w8, and tried on those again; w10 is the only request they were not written for.
- A way out counts with the door's leaf taken away: in six of the twelve rooms made with the words the leaf is a closed panel, and nothing opens it.
- The words were run with *"-5 at the horizon"*, which is not quite true (the horizon is 0) and which one answer repeated. They now say *"about -5 just above the horizon"*; that wording was not run again.

## LOL Vibe's webxr-quest skill (LOLVIBE_SKILLS_PLAN step 4, 2026-12-31)

The coding agent with and without `shell/assets/skills/webxr-quest` (the other thirteen skills in both arms), on Qwen4 (NVFP4, Basalt) of
spark-59f9, a context of 65,536 and 32,768 tokens a step, each arm its own data folder, the two arms side by side (two requests at once at most).
Tasks: `t41-xr-balle` (French: a ball in mixed reality that passes behind the real furniture) and `t42-vr-hands` (English: a VR room, a table,
five cubes to pick up by hand) should load the skill; `t18-three-room` (a 3D room to turn with the mouse) should not. Two measures: the
**static check** (`_checks/xr.js`: three.js from the project, `xr.enabled`, a session of the right kind given to three.js, `local-floor`,
`depth-sensing` with its two preferences or `hand-tracking` with something that happens at a pinch, a word when the address is not trusted,
nothing from the internet) and **the page on a stand-in for the headset** (`pictures/xr-check.js`: it draws on a screen with no headset; its button
asks for the session in the click; both eyes are drawn; what is behind the stand-in's wall is hidden; no error).

**The rule, written before the run (22:43):** kept if the skill fires in at least 2 of 3 runs of `t41` and of `t42`, never in `t18`, and the
runs that pass both measures with it are at least as many as without it, task by task.

**Kept.** Three runs of each task and arm; the text of the skill was corrected twice on the way (below), and each text has its own three runs.

| | Without the skill | First text (23:00) | Depth corrected (23:31) | **Final text (02:16)** |
|---|---|---|---|---|
| `t41`: loads it | – | 3 of 3 | 3 of 3 | **3 of 3** |
| `t41`: static check | 0 of 3 | 3 of 3 | 3 of 3 | **3 of 3** |
| `t41`: on the stand-in, all but the depth | 3 of 3 | 1 of 3 | 1 of 3 | **3 of 3** |
| `t41`: the ball hidden behind the wall | 0 of 3 | 0 of 3 | 2 of 3 measured, the third read in its code | **3 of 3** |
| `t42`: loads it | – | 3 of 3 | 3 of 3 | **3 of 3** |
| `t42`: static check | 0 of 3 | 3 of 3 | 3 of 3 | **3 of 3** |
| `t42`: on the stand-in | 3 of 3 | 1 of 3 | 2 of 3 | **3 of 3** |
| `t18`: loads `threejs`, not this one; static check | 3 of 3 | 3 of 3 | 3 of 3 | **3 of 3** |
| Tokens written, mean: `t41`, `t42`, `t18` | 12,842; 7,742; 2,693 | 2,676; 4,486; 2,559 | 3,595; 2,930; 3,235 | 3,014; 3,292; 2,836 |

- **What the skill really brings.** The static check is partly the skill's own list: no model can know that our share is plain `http`. Without that one line, `t42` passes **3 of 3 with no skill at all**: Qwen4 writes a VR
  room with hands by itself, and the skill brings it the words on the address, for less than half the tokens written. `t41` stays at 0 of 3 without it: the depth asked for the processor, which three.js does not draw, twice, and not asked for once. The gain is there:
  real things hide the scene, 0 of 3 to 3 of 3. (The check first refused two good ways of taking a cube in `t42`; corrected, and every page scored again: no total changed.)
- **three.js r187 hides nothing by itself in today's Chromium.** The same session with and without depth gave the same picture. Its drawing of the room's depth writes no colour, and WebGL 2
  refuses that (*Draw Buffers*: no output for a colour buffer whose mask is open): a warning in the console at every frame, no error for the page. Seen alone in Chromium 156: depth only, refused; the same with the colour
  masked, drawn. The skill's page sets `colorWrite = false` on `renderer.xr.getDepthSensingMesh()`: 4 points of the ball left behind the wall, 722 without depth, 695 and 694 on the open side (mean of a frame, each eye).
  People saw r181 hide things on a Quest 3 (three.js issue 32155): whether today's Quest Browser refuses it is **not known**; the line is right in both cases.
- **A page of one button lost its guard.** 7 of the first 12 pages with the skill called `navigator.xr.isSessionSupported` with no `navigator.xr`, and stopped before the first drawing in a browser without WebXR (Safari,
  Firefox). LOL Vibe's Preview has one: the client's own page check saw nothing. The guard is now inside the function: 0 of 6.
- One page of the first text wrote `addEventListener("sessionstart", say(…))` and never entered: the model's own slip, seen on the stand-in only.
- **The client's own page check** (`page-check.js`): no error and no stall on the 36 pages and the skill's own.
- **Seen on pictures, the three rooms of the final text:** the table, the five cubes, both hands. The count of drawn points says nothing in VR (the background is drawn). Two of the first pictures had a table hidden by the floor: the stand-in's
  head was exactly above the centre of a round floor; a few centimetres aside, as a person is, and all is there.
- "Hidden" means that at least a fifth of what is drawn on the wall's side goes, and much less on the other; this limit was set after the first results. The three pages: 63 %, 100 % and 27 % gone (the last ball comes nearer than the wall for a part of its way).
- **Not measured:** that a cube follows the hand (the check reads the code for it; the pinch is sent, and raises no error), and anything of a real headset: what Quest Browser grants, its real depth, the passthrough, the comfort, the speed.
  The pages were served by the bench's own small server, not through *Share on the LAN* (read in `studio.ts`: it sends no header that forbids XR).
  The final text ran alone, one request at a time; the seconds are not compared.

## LOL Vibe: a scene used with the hands (LOLVIBE_SKILLS_PLAN step 4 ▸ *The hands*, 2027-01-01, from 17:45)

The coding agent as LOL Vibe runs it, on Qwen4 (spark-59f9), a context of 65,536 and 32,768 tokens a step, two requests at once at most. Four requests, twice each, with the
skill of before (31 December) and with the changed one: `t43` (French: a still life on the real table, pinched, scaled and turned with two hands), `t44` (French, VR: the letters of VOLUME, taken,
made bigger, a button for a finger), `t45` (English: a garden, a palm that opens the flowers, a button that turns day into night), `t46` (English, VR: planets in the air, two hands, a
finger that reads a name). **The rule was written before any run** (the plan, 17:41).

Each page is then played by a program (`pictures/xr-hands.js` on `xr-standin.js`): two hands of 25 joints that move and pinch, two controllers, and a mouse on the flat page. What a gesture
did is read in the scene (what moved, grew, turned, changed), not on a picture. A page is **right** when every line its request asks for is.

| | The skill of before | Changed skill |
|---|---|---|
| Right on every line | **0 of 8** | **8 of 8** (played in the night of 2 January, with the correction below), in mixed reality; the four asked for in VR in VR too, **4 of 4**. The client's own page check: nothing to say of the eight |
| What its code says (`_checks/hands.js`) | 4 of 8 | **8 of 8** |
| The mouse does something on a screen | 2 of 8 | 8 of 8 by its code (the mouse is the page's own) |
| Tokens written, `t43` | 17,670 and 24,566 | 9,394 and 18,976 |
| `t44` | 24,963 and 22,750 | **41,944 and 34,862** |
| `t45` | 18,475 and 12,794 | 13,833 and 12,495 |
| `t46` | 11,385 and 17,568 | 11,649 and 10,041 |
| Mean: tokens, seconds | 18,771, 250 | 19,149, 347 (**no gain in cost**, and longer; the farm was shared, so the seconds are not strictly comparable); without the letters 12,731 against 17,076 |
| `t41` (the ball behind the furniture): static check; the ball hidden on the stand-in | 3 of 3 (2026-12-31) | 2 of 2; 2 of 2 |
| `t18` (a plain 3D page): loads `threejs`, not this skill | 3 of 3 (2026-12-31) | 2 of 2 |

- **What was wrong before.** Each page has its own hands, written again each time, and its own fault: nothing for the mouse (6 of 8: one can only look), no controller (3), a scene that stays hidden in mixed reality (1), two hands that
  enlarge nothing (1), a button a finger does not reach (1), a piece that does not stay where it is put (1). All eight open their session without an error, so nothing said it: the mouse's fault shows on a screen to who tries it, the others in a headset only.
- **What the changed skill does.** The agent copies a page whose hands work and writes the scene alone. **In the eight pages the part with the hands, the mouse and the headset is the one LlmOnLan brings, to the
  letter**, and so are the tools of part 1. Each of the eight scenes is built without an error in plain Node, its buttons, touches and palms called: 8 to 50 meshes, 4,696 to 22,848 triangles.
- **Three forms of the start, and only the third is good.** With the finished example as the start, a page was right and dear: 48,098 tokens and 1,013 s for the planets, 54,869 and 1,199 s for the letters, and that page did not open. With the example in clearer
  parts: 28,876 tokens for the still life, and the planets had not begun after 15 minutes. The record says why: to put a scene in place of the stage, the agent's `edit` must quote all of the stage; the
  quote was not exact, it read again, its context was full. With a **short** scene to replace (`hands-start.html`), the planets cost 10,041 tokens and 173 s.
- **The letters cost more than before** (38,403 tokens on average against 23,857): three.js's letters need a font file, which the project has not, so the model draws six letters point by point, and with more care than before.
- **A fault of ours that only a model's page showed.** One scene of planets writes their names on sprites. three.js throws when a ray without a camera meets a sprite; our page threw one at each frame, and in the headset nothing could be taken. One line
  (`ray.camera = camera`), a check, and the same scene is right on every line.
- **The checker was corrected once, in favour of the pages** (a page that aims by a ray, a hand that changes things from 18 cm, a button of the page itself for the mouse), and the eight pages of before were played again: still 0 of 8.
- **The example itself**, in mixed reality on the stand-in: a tree taken and put down standing, the whole made 1.31 times bigger and turned by 17.7°, a button pushed 8 mm that changes the light, the lamps that warm under a palm; with a real depth that
  trembles by 8 mm, 0 points of the picture change, 4,285 without the small step forward. 77 drawing calls and 90,664 triangles at most. With the taking removed from the page, the checker says so: nothing taken, nothing enlarged, controllers and mouse nothing.
- **The tutorial's last sentence** (the example is in the project; « Garde les mêmes gestes et remplace le décor par une nature morte… », and in English) is the dear road: 42,508 tokens and 818 s in French, 25,718 and 513 s in English. With a
  line at the head of the example that says from where another scene starts: 23,673 and 538 s, 27,449 and 602 s, one run each: cheaper in French only, and one agent of the two followed the line. It stays, for it is true, and the tutorial says
  *about ten minutes*. The four pages pass the static check and their scenes are built in plain Node without an error; the hands are ours to the letter in three, and in the fourth the agent wrote out a default of three.js (`true`, twice), which changes nothing.
  Played in the night of 2 January: **4 of 4 right on every line**.
- **The rule, answered (2 January, 01:04): kept.** More pages right (8 against 0), no line worse, `t41` and `t18` as they were.
- **Found while the last pages were played:** the client's own page check gave up after 3 seconds on four of the eight pages, and said nothing: the computer was busy, and its window was not ready. It waits 10 seconds now
  (`pageCheck.ts`), and the same eight pages are each read in 4.2 s.
- **Not measured:** anything of a real headset: the pinch in any posture, its depth around a real hand, the shadow on real wood, 72 images a second, comfort. The hand of the stand-in closes at once and never trembles; a real one does.

## An arrow on a thing and a word that shines, in the drawn styles (MOTION_IDEAS_PLAN ▸ *Seen on the way*, 2027-01-01)

Three ready films in three drawn styles (*affiche*, *bd*, *papier*), and the same request to the coding agent: « Le titre du premier plan brille. Dans le plan 3, une flèche montre ce qui compte, et le suit s'il bouge. »
Three times each with the skill and the library of before, three times each with `k.mark` and `glow: true`; Qwen4 (NVFP4, Basalt) through the farm of spark-59f9, two requests at once. Script `docs/spike/runs/motion/marks.cjs`; the
pictures by `marks-look.mjs`, every film looked at by eye, six moments of each of the two shots.

| Mean of 9 runs (from least to most) | Before | With the two words |
|---|---|---|
| Seconds for the request | 184 (74 to 475) | **78** (24 to 218) |
| Tokens written, thinking and code | 12,443 (5,211 to 31,777) | **4,632** (1,445 to 12,663) |
| Characters thought | 30,363 (10,970 to 84,304) | **11,935** (2,852 to 36,284) |
| The mark ends at what the agent says it shows, on it or beside it | 9 of 9 | 9 of 9 |
| The mark ends exactly where a person would want it, judged again by the main session on the last picture of each film: the heart, the hair tie, the door | 6 of 9 (on the heart 0 of 3: it stops in the hair or the face below it) | 6 of 9 (the heart 3 of 3; once the ponytail and not its tie; twice the roof of the school and not its door: the agent had named the whole school) |
| It follows its thing when the camera moves (read in the code) | 9 of 9 | 8 of 9 |
| The mark covers a face | **3 of 9** (each film in *papier*) | 0 of 9 |
| The title itself shines | **0 of 9** (stars or glints drawn round it in all nine) | 9 of 9 |
| The title can be read | 9 of 9 | 9 of 9 |

- **What is saved is the working out.** With the words, the agent names the school or the heart and stops there: the three *papier* films took 24, 41 and 39 s. The long ones are *bd*: its hair tie is drawn by the film's own `look.mjs`, so it has no name, and the agent works out where it is to give
  `{ x, y, size }`; 218 s once. A thing drawn by hand is still a calculation.
- **The library was changed twice after looking, and the films drawn again with it; what the agent wrote is as it was.** In the first film of *affiche* the arrow on the school crossed the legs of people walking by: on a large thing, an arrow may now end inside it. And the library read the `y` of a place as its foot,
  as `k.put` does, while the agent gave its middle all four times (the door of the school, the hair, the hair tie twice): three of those arrows ended above their thing. A place is now given by its middle, and the four arrive. Counted with the library as first written, *at the thing* would be 6 of 9.
- **One arrow does not follow:** in one *affiche* the agent gave the door's place outside `k.camera`, so the arrow stays where it is while the camera moves; the school goes by a few points only, and the arrow is still at the door at the end. By its name, a thing is followed from wherever `k.mark` is written.
- Before, the black arrow of one *affiche* ends on the black door: counted as being at it, though it can hardly be told from it.
- The film's own check said nothing in the 18 runs: it does not say that a face is covered by what the agent draws by hand.
- **Not measured:** *riso*, *carnet*, *argile* and *neon* with the model (looked at on films written by hand, in their two palettes each); a whole film made from nothing with the shorter skill (about thirty words went out to make room); a circle, asked for; Safari; another model.

## The look of a film is told each shot's number (2027-01-01)

The look (`askLook`) is shown only the shots the agent has just drawn. Of the film in cut paper of that night they were shots 1, 3 and 5, listed without a number, and the person had said « Dans le plan 3, une flèche… »: the look asked the arrow of the third line, which is shot 5, and the agent drew again a shot nobody had spoken of.
Each line now begins with the shot's own number: *shot 5 of 5*. The same two sheets (the film before that request, and after it), six looks each, with and without the number; Qwen4, two at once; the rule was written in the head of `docs/spike/runs/motion/look-number.mjs` before the first question.

| Of 12 looks (6 a sheet) | Without the number | With it |
|---|---|---|
| The arrow is asked on a shot that is not shot 3 | **12** (shot 1: 7, shot 5: 5) | **0** |
| No arrow in shot 3, said of shot 3 (first sheet, 6 looks: true) | 0 | 6 |
| The title of shot 1 does not shine, said (true in both sheets) | 6 | 7 |
| The hand of shot 5 on the last letter of the title, said (true in both) | 0 | 0 |
| Seconds a look: first sheet, second sheet | 63, 82 | 71, 105 |
| Tokens written | 3,088, 4,632 | 4,027, 5,723 |

- **Kept.** The look thinks a quarter longer, since it now looks for the arrow where it must be.
- On the second sheet, where shot 3 has its arrow, four looks of six with the number still find a fault in it: three that it points at the heart and not at the drawing on the table, one that it disappears (and the title with it). The first is a matter of taste, the second is false of the arrow in these three pictures; the agent is at least sent to the right shot. Nobody, with or without, said that this arrow lies over the clock.
- One film, one request, two sheets, one model.

## LOL Motion: the films' bench (2027-01-01, 01:43 to 04:28, Qwen4 on Basalt, spark-59f9)

Step 0 of [MOTION_IDEAS_PLAN](../plans/MOTION_IDEAS_PLAN.md): four sentences in French, three silent films each, made with the client at `dcc24eb1` (v0.2.39 before its last repairs).

**How.** The real client, a new profile for each film: the sentence is typed in LOL Motion, the table goes in *Give it a table…*, **Make the film** is pressed and nothing else; the style (Poster) and the colours are those of the form. The agent, the film's check, the look and their corrections do the rest.
The words and the figures are counted by the runner ([films-bench.cjs](runs/motion/films-bench.cjs), its sentences and its table in [films-bench.json](runs/motion/films-bench.json)). The pictures: six moments of each shot on one sheet, read by an agent that did not know how they were made, nor what the one who ran the bench had counted ("could a teacher show this shot as it is?").
A stand-in answers in place of Open WebUI, which LOL Motion does not use, and the films are drawn by the processor.

| Film | Words kept | Figures | Seconds, asked and made | Every shot drawn, then finished | Corrections: check + look | The check at the end | Shots right, by eye | The worst seen |
|---|---|---|---|---|---|---|---|---|
| table 1 | 1 of 1 | right | 20, 20 | 141 s, 322 s | 0 + 1 | nothing | 2 of 3 | *"Le mois le plus fort : octobre 2026, au total 38 023 entrées"*: reads as October's own figure |
| table 2 | 1 of 1 | right | 20, 20 | 86 s, 183 s | 0 + 1 | nothing | 2 of 3 | the same sentence, in other words |
| table 3 | 1 of 1 | right | 20, 20 | 98 s, 168 s | 0 + 1 | nothing | 1 of 3 | the same; red books on a red ground |
| turntable 1 | 1 of 1 | | 8, **20** | 267 s, 436 s | 0 + 2 | nothing | 2 of 4 | the turn is a teapot squashed to a blade, twice |
| turntable 2 | 1 of 1 | | 8, **20** | 142 s, 287 s | 0 + 1 | nothing | 3 of 3 | seen from above, the plate looks like a clock |
| turntable 3 | 1 of 1 | | 8, **20** | 195 s, 338 s | 0 + 2 | nothing | 0 of 4 | the teapot rolls head down, then leaves the picture; no turntable |
| poem 1 | 5 of 5 | | 20, 20 | 118 s, 499 s | 1 + 2 | nothing | 1 of 5 | the morning light is a yellow block that hides the table and the board |
| poem 2 | 5 of 5 | | 20, 21 | 155 s, 1,101 s | 2 + 2 | a figure cut by the edge | 1 of 4 | windows and figures cut by the top edge, words over them |
| poem 3 | 5 of 5 | | 20, 20 | 275 s, 356 s | 0 + 0 | nothing | 2 of 5 | rain and windows that nobody can recognise |
| egg 1 | 1 of 1 | | 10, 10 | 299 s, 1,044 s | 0 + 2 | nothing | 0 of 3 | a yellow egg on a yellow disc, then a **red yolk** |
| egg 2 | 1 of 1 | | 10, 10.5 | 391 s, 968 s | 0 + 2 | nothing | 3 of 3 \* | as made: two white discs over the title and the bowl, the library's fault |
| egg 3 | 1 of 1 | | 10, 10 | 451 s, **not finished** at 1,201 s | 0 + 2 | nothing | 1 of 4 | a piece of egg goes through the bottom of the bowl |

\* Read on the film drawn again with the library of `dcc24eb1` and only the repair of fault 1 below: the same programs, no new request. As made, its three shots hold shapes drawn wrong, and shots 1 and 3 show it: a huge blue and white form at 0.9 s, two discs over the title. The backdrop `trame` has two half discs drawn too small, hard to see, in turntable 1 (shots 1 and 4), turntable 3 (1, 2 and 4) and table 2 (1); the two turntables were read repaired, table 2 as made. The eight others hold none.

**In short.** No shot broke, all 24 asked texts are there letter for letter, every figure on screen is in the table or its right total. **18 shots of 44 can be shown as they are** (16 as they were made: egg 2 then loses shots 1 and 3, as the one who ran the bench saw it). The charts are right and quick, but all three table films end on a sentence that gives October the total of two years. A thing that moves (a teapot, a hand, a pencil) mostly is not.
Every shot is drawn after 3 minutes (median; 86 to 451 s), the film is finished after 6 min 36 (median; four took more than 16 minutes, one of them not finished at 20, where the runner stops, not the client). Other work was on the same Spark for most of the films, so the times are a class's rather than a quiet evening's.

**The same table left in the sentence (one film, not in the table above).** The agent drew its own bars and copied the 23 figures right, August 2025 left empty. Its last shot is better than the three of the chart: *octobre 2026, 2 876 entrées* and, apart, *38 023*. The price: every shot drawn at 466 s and the film finished at 789 s
(median of the three others: 98 s and 183 s), two corrections of the check, the months in tiny letters, and the rows went to the farm's model, which the form says.

### The faults, and whose they are

**The product's, each seen in a film and then found in the code** (at `eda00167`, 2 and 4 have the same code, and 3 was read there again, not run):

1. **The library read many SVG arcs wrong** (`lol-shapes.mjs`, `path()`, since v0.2.33): two flags were looked for inside the end point of an arc, so `M257 118 A49 49 0 1 0 355 118 A49 49 0 1 0 257 118 Z` came out 315 by 211 in place of 98 by 98.
   Of 20,000 circles of two arcs: 4 % wrong in whole numbers, 28 % in numbers as a program works them out. In egg 2 two drops of 14 pixels were taller than the bowl, and the agent thought for 240 s and 137 s without finding it: its own program was right. Repaired in v0.2.39. It may have cost egg 1 too: the look spoke twice of a large white form across its last shot, gone at the end, and its first state was not kept. The four flat ready-made films have none; the two in *matter and light* were not read.
2. **A seated person seems to sit on nothing in the library's own classroom**: the stool is yellow (`c`) by default and so is the floor of `classe` (`lol-subjects.mjs`). All three poems have it.
3. **A correction of the look whose cause is in `look.mjs` is undone** and the agent is not told: egg 1 (twice, 733 s of corrections, and the yolk is still red) and turntable 1.
4. **In a pasted table, a row with one cell filled cuts the table in two** when the cells are separated by `;` or `,` (tabs are right): the 24 months here, August 2025 being empty, are offered as 8 lines, then as 16 without their names. Not in the twelve films; seen on the way to the pasted one (`tables.mjs`, `firstIn`).
5. On the chart's line, **the label of the month that the sentence names can hide the peak** when that month is the one beside it. Seen in a trial film, before the twelve. Repaired in v0.2.39.

**The request's and the guide's:**

- **Eight seconds became twenty, three times of three.** *"fait un tour complet […] en 8 secondes"* was read as the length of the turn; the form says 20 and the request *"about 20 seconds unless I said another length"*. The sentence can be read both ways.
- **Nothing tells the agent how a thing turns on itself in a flat style:** `turntable` is in the guide of the 3D styles only. It took `turn`, which tips it over like a wheel (turntable 3), squashed it (1) or went to look from above (2, the good one).
- **The chart of one big number has one sentence and one figure.** Asked for the strongest month **and** the total, the agent put both in the sentence, three times of three, and 2 876 is not in that shot.
- **A thing takes the colour of what is behind it:** egg, pencil, books, lid, stool: in about nine of the 26 shots that are wrong, more than any other fault. The guide says it of white and ink only, and the check looks at words, not at things.

**The corrections are most of the wait, and 10 of the 17 shots that the look named are still wrong after them.** It made 32 remarks; of the 7 shots that are right at the end, 2 are so only with the library's repair. Nobody judged them before the correction. Of the 26 shots that are wrong, 14 were named neither by the look nor by the check; it found *nothing to correct* in poem 3.
It did turn a teapot back on its feet at the end of turntable 3, and gave a missing book to a reader. In egg 3 its first correction made the last shot worse: the white of the egg now covers the rim of the bowl.

**The language.** The client says `en-US` on this French computer, so every film began with `"lang": "en"`. The agent changed it to `fr` in 11 of 12; in the one left, no figure shows it. The words on screen are in French in all twelve, and so are the figures (*38 023*) and every remark of the look; poem 3, the one left in English, had no figure and no remark, so what it would have said is not known. What the check says is in English in the French films too (*the text … goes over …: move one of the two*), like the frame of every correction. The choice costs it: it thinks about it for 900 to 8,300 characters a film.

**Not checked.** One style of eight, one model, one evening, three draws: a film more or less proves nothing. Still pictures: how a movement feels was judged by nobody. One reader for the count by eye; the one who ran the bench had let about five more shots pass, three of them the table's sentence.
The checks that v0.2.39 got after `dcc24eb1` (the time to read, words over a picture) were not measured. Nothing compares this with v0.2.38. Two films made first are set apart (the folder's name told the agent that it was a bench). The graphics card, the sound, the `.mp4` and the film's page outside the client were not tried here.

## LOL Motion: the films' bench again (2027-01-01, 07:11 to 09:17, Qwen4 on Basalt, spark-59f9): about twice as many shots that can be shown

The same four requests as above, word for word, three films each, with the code of the branch `next-240` at `34ee7b33` (now all of it v0.2.39). The same Spark, the same runner, the same form.

**How they were judged.** Last night's twelve films and these twelve, mixed under numbers that say nothing ([mix.cjs](runs/motion/again/mix.cjs)), read by two agents apart, one from film 1 to 24, the other from 24 to 1. Neither knew that there were two versions. One question a shot: *could a teacher show this shot to their class as it is?*
So one strictness for both versions. It is harder than last night's reader, who kept 18 of the same 44. They agree on 80 shots of 88 ([their words](runs/motion/again/reader-A.txt), [and](runs/motion/again/reader-B.txt); [count.cjs](runs/motion/again/count.cjs)).

| Shots that can be shown, reader A, reader B | Last night | Again | Kept by both, last night | Kept by both, again |
|---|---|---|---|---|
| The table | 5, 5 of 9 | **7, 8 of 9** | 5 | 7 |
| The turntable | 4, 2 of 11 | **6, 9 of 10** | 2 | 6 |
| The poem | 2, 1 of 14 | **6, 6 of 13** | 1 | 6 |
| The egg | 3, 3 of 10 | 4, 3 of 12 | 3 | 3 |
| **All** | **14, 11 of 44** | **23, 26 of 44** | **11** | **22** |

- **Could it be luck?** The share of good shots in a film goes up by 0.27. If last night's films and these are dealt again at random inside each request, in all the 160,000 ways, 1.5 % of them give as much. Three films a request are few all the same.
- **The false sentence is gone:** October had the total of two years in three films of three; it has its own figure, 2 876, in three of three, and the total is a sentence apart.
- **The teapot turns:** in one film the spout and the handle go round the pot; in one it is seen from above, and the readers do not agree on it (a teapot, or an eye); in one it is still squashed to a blade.
- **The wait is shorter:** a film is finished after 4 min 38 (the median; 396 s last night), and the three of the egg after 6 to 8 minutes in place of 16 and more. The Spark was not used by the same people at the two moments: do not read it as a measure of the code.
- **Every word asked for is there** (24 texts of 24), nothing was broken, no film ended with a fault said by the check.

**What is still wrong, and whose it is:**
1. **The hand of the egg:** a black club, a red dome, a blob cut by the edge. The kit has no hand, and the model cannot draw one from outlines.
2. **The morning light is a solid bar** in the three poems (and in two of last night's): the kit could draw a ray that is seen through, and the guide did not say so. It does now: the same poem asked three times again with the corrected guide, and looked at: the ray is seen through, three times of three.
3. **The pencil "rolls" standing on its tip,** or is yellow on yellow.
4. A title's paper over somebody's head, once; a second line of text over windows, once.

**A thing lost in the colour behind it: the second rule, read once on these films** (the plan's [rule.md](runs/motion/seen/rule.md): a distance of 3, 22 % of the outline), against what the readers wrote. Shots where one of them speaks of a thing lost, pale or melted in its ground: 8. The rule names 4 of them, and **none of the 22 good ones**.
The mark was 7 found of 10 and at most 2 good ones named: **not met, for the second time.** It never cries for nothing, and misses half. [FILM_THINGS_SEEN_PLAN](../plans/FILM_THINGS_SEEN_PLAN.md) stays stopped.

**Not checked:** how a movement feels (still pictures), the seven other styles, another model, a graphics card.

## 2027-01-01, by night and in the morning: does a window leave fewer faults than reading again? Three pages fewer of twenty; the rule asked for four

The first step of [VIBE_BROWSER_PLAN](../plans/VIBE_BROWSER_PLAN.md): it decides whether LOL Vibe's agent gets a window to try its pages in. Twenty requests like a class's (13 in French, 7 in English), a list of what must work
for each (118 things, and two common ones), and the rules of the judging were committed before any page was made ([requests.json](runs/vibe-browser/measure/requests.json), [README](runs/vibe-browser/measure/README.md)). Qwen4 on a DGX Spark that others were using, the product's agent, one request at a time, one run each way.

| Twenty pages, judged without knowing which way | As made | Read again and corrected, from a copy | Tried in our window and corrected, from another copy |
|---|---|---|---|
| **Pages left with a fault** | 12 | **8** | **5** |
| Faults | 23 | 12 | 5 |
| Seconds, the middle one (least to most) | 32 (15 to 58) | 70 (43 to 242) | 113 (34 to 467) |
| Steps | 4 (3 to 9) | 4.5 (2 to 10) | 27.5 (10 to 50) |
| Tokens written | 2,732 (1,213 to 5,223) | 4,601 (2,843 to 15,355) | 6,912 (1,910 to 28,437) |
| Most tokens held | 7,830 (6,555 to 10,877) | 11,935 (7,436 to 18,834) | 24,055 (12,465 to 43,102) |
| Acts in the window, pictures among them | | | 27 (8 to 48), 5.5 (1 to 11) |
| Changed its page | | 17 | 13 |

**The plan's rule, to the letter: three pages fewer, and it asks for at least four. The window is not built; the agent is only made to read again** (this is not in the product either, and waits for the owner). The owner may change the four, as the plan says. **It is one page from the line, with one run each way.** So a second run was made, with its own rule: below. It says the same.

| The pages where something fails (the number is the thing's, in its list; *size*: on a phone or a computer something is out of reach or covered; *errors*: in the console) | As made | After reading | After the window |
|---|---|---|---|
| `folio`, a portfolio | 1, 2, errors: 2 works of 12 are drawn | 1, 2, errors | **none** |
| `affiche`, a poster maker | 6, size: on a phone, tiny, and the title does not follow the finger | size | **none** |
| `bricks`, a brick breaker | 4: the game is over and it still says *Lives: 1* | 4 | **none** |
| `portes`, the open day | 3, 5, errors: the countdown is dead; on a phone the menu covers the title it goes to | 3, errors | 5 |
| `palette`, five colours | 4, 6, size: codes hard to read; no new palette without a keyboard; a button over another | 4, size | 6 |
| `crit`, the timer | 6, size | 6 | 6 |
| `pad`, a drawing page | 2: after the window changes size, the next line is thin and black, the fields still say thick and red | 2 | 2 |
| `pendu`, hangman | 1: how many letters the word has is not shown before a right one | 1 | 1 |
| `kanban`, `pixel`, `points`, `frise` | 2, 3, 1 and 1 faults | none | none |
| The eight others: `memory`, `month`, `serpent`, `moyenne`, `atelier`, `photos`, `quiz`, `budget` | none | none | none |

- **Each way corrects what the other leaves.** Only the window: 9 faults, on five pages. Only reading: 2, on two (the menu of the open day, the new palette without a keyboard). Neither: 3. No correction broke a thing of the lists.
- **The page check that ships today sees two of those five pages.** The portfolio and the countdown each throw an error as they open. Run on all the pages as made and as read again, it names exactly these two, with the line. The agent that read again was not given its words, as in the product, where they wait for the person's click. Nothing else fails on these two pages after reading, so with those words **reading could come to 6 pages at best, against the window's 5: one page apart, with something that already ships.** Not measured.
- **What only acting or looking gave:** *Lives: 1* at the end of a game, a button over another on a phone, a page drawn tiny there, codes hard to read.
- **Time is the window's price:** six times the steps, and twice the tokens held. Compare these before the seconds: the Spark was shared, and the readings were made at night, 18 of the 20 tries in the morning. Three tries took more than four minutes: the timer, the snake, the moving points.

**Seen after the key was opened, so not counted.** The judges are ours too, and they let things pass:
- **The timer's bar cannot be seen, as made and after reading:** it is 0 points high. The judge read its width and its colour. The window's agent saw it and repaired it. That page has a fault in the three ways, so the pages do not change; the faults would be 25, 14 and 5.
- **The pixel editor after reading, on a phone:** the grey and white squares behind (32 points) are not the squares one paints (21). Painting works, so its thing passes. Called a fault, this one alone would make four pages fewer, and the rule would say to build.
- **Three pages that the window left good have a fault that reading had found and corrected,** outside the lists too. The snake: on a phone, one tap on the board ends the game (tried). The portfolio: with a year chosen, the arrows still go through all the years. The brick breaker: the paddle follows the mouse only over the drawing (these two read in the code).
- Smaller things that reading corrected and the window left: a wrong date in the quiz, a *new record* when the best is only equalled, *what is missing: it is full*.
- **With the four pages called faulty, it is 9 pages after reading and 8 after the window: one fewer.** So what was not counted does not help the window. Looked at again this way: the twelve pages that reading left good, the timer, and the three that make the difference; not the four others, which fail both ways.

**The way it was done**
- **Nothing changed between the night and the morning** in the product's agent, the trial's window or the requests: the same build, and no difference in their files. No run failed, none was cut, none was done again.
- **Four judges were corrected in their way of reading a page,** before the key was opened, and run again on every copy of that page: the portfolio's buttons for a year were taken for works; on the drawing page, a place where nothing is drawn is now the colour behind it; names on three lines were read as one; 28.995 may be rounded to 28.99. What is asked did not change.
- **23 verdicts of 395 were given by hand,** still without the key, after a second try or a look. One carries weight: *Lives: 1* (bricks). Without it the difference is two pages. The three on the timer are of last night, by someone who had seen a part of that run.
- One cause can count twice: a page that does not say its width for a phone fails *size*, and the thing tried there.
- **The checks start in a fresh conversation;** in the product the agent would go on in the one where it made the page. Both ways are alike in this, so their difference holds, not each one's own figure.

**For a window, if it is built all the same**
- **A page with a clock costs its real time.** On the timer the agent waited from 5:00 to 0:55, and not for the end, where the fault is. It played the snake at one act a second and never ate once: it said so.
- **With the window the agent changed the person's page to test it,** once in twenty (the memory game: it fixed the order of the cards, won, and put the file back, byte for byte).
- **It says *nothing else is wrong* when something is:** on the five pages left with a fault. So does the one that reads, on its eight.

**Not checked:** another model; a Mac, a real phone, a slow laptop; several people at once; the two ways one after the other. A second run, and reading again with the page check's errors, were done since: below.

### The second run, 1 and 2 January: both ways once more on the twenty pages. 7 fewer of 40, and the rule asks for 8: the window is not built

The first run came out one page from the line. So both ways were asked once more, from the **same** pages as made, by the same judges under new names, with a rule written and committed before (54782885): *two runs together, 40 pages a way; the window is built only if at least 8 fewer are left with a fault.*

| The same twenty pages | Read again, first run | second | **together (40)** | Our window, first run | second | **together (40)** |
|---|---|---|---|---|---|---|
| **Pages left with a fault** | 8 | 8 | **16** | 5 | 4 | **9** |
| Faults | 12 | 13 | 25 | 5 | 5 | 10 |
| Seconds, the middle one | 70 | 85.5 | | 113 | 158.5 | |
| Steps | 4.5 | 5 | | 27.5 | 30 | |
| Tokens written | 4,601 | 5,762 | | 6,912 | 8,637 | |
| Most tokens held | 11,935 | 12,198 | | 24,055 | 24,270 | |

**By the rule the window is not built: 16 after reading, 9 after the window, 7 fewer, and it asks for 8.** The first run asked for four of twenty and gave three; the two together ask for eight of forty and give seven. Both times one page from the line. The last page, the timer, decided alone: the 39 others gave 15 and 8.

| What fails (numbers as above) | As made | Read again, 1st and 2nd run | Window, 1st and 2nd run |
|---|---|---|---|
| `folio` | 1, 2, errors | 1, 2, errors; then **none** | none; none |
| `affiche` | 6, size | size; size | none; none |
| `bricks` | 4 | 4; 4 | none; none |
| `pixel` | 3, 7, size | none; then **3**: the colour chosen is never painted | none; none |
| `pad` | 2 | 2; 2 | 2; then **none** |
| `portes` | 3, 5, errors | 3, errors; 3, errors | 5; 5 |
| `palette` | 4, 6, size | 4, size; then **4, 6, size** | 6; then **4, 6** |
| `pendu` | 1 | 1; 1 | 1; 1 |
| `crit` | 6, size | 6; 2, 5, 6 | 6; 6 |
| `kanban`, `points`, `frise` | 2, 1 and 1 faults | none; none | none; none |
| The eight others | none | none; none | none; none |

- **Where only one way leaves the page good, it is always the window:** seven times of 40, and never the other way. They are five different pages: the poster and the brick breaker twice, the portfolio, the drawing page and the pixel editor once.
- **What these seven are:** the poster (twice) forgot the line that tells a phone how wide the page is, so all is tiny there; the brick breaker (twice) does not write its last figures, and says *Lives: 1* when the game is lost; the portfolio throws an error as it opens; the drawing page forgets the colour and the thickness when the window changes size; in the pixel editor, choosing a colour of the palette does not choose it.
- **Three of the seven need no window.** The error at opening is named by the page check that ships. The phone line is a thing any program can look for in the file: of the twenty pages as made, the two that lack it are the two that are tiny on a phone. The page check does not look for it today.
- **Asked twice, a page most often ends the same** (left with a fault, or not): after reading 18 pages of 20, after the window 19 of 20.
- No correction broke a thing of the lists, in either run (the timer's 2 and 5 after the second reading are its bar, which was 0 points high as made too: below).

**What the window costs,** over all its 40 checks: the middle one 135 s, 28.5 steps, 26 acts and 5 pictures; the longest 10 minutes, 60 acts and 23 pictures (the memory game, which it left as it was). Reading: 83.5 s, 5 steps, no picture. **Making the page itself took 32 s.** So after a page is made, a person waits about a minute and a half more with reading, and more than two with the window. All the checks one after the other, the mean is 91 s and 169 s. Several at once were not measured.

**Reading again with the page check's words** (apart, not in the rule): the words of *read again*, then the message that *Try to fix the errors* sends, word for word. Three runs for each of the two pages where the check names an error.

| | As made | Read again, twice | **With the check's words, three times** | Window, twice |
|---|---|---|---|---|
| `folio` | 1, 2, errors | 1, 2, errors; none | **none, none, none** | none; none |
| `portes` | 3, 5, errors | 3, errors; 3, errors | **5, 5, 5** | 5; 5 |
| Steps, seconds | | 4 to 6, 47 to 64 s | **4, 20 to 29 s** | 7 to 30, 34 to 154 s |

- **Six times of six the error is repaired, in 4 steps, and what is left is what the window leaves.** The product's message ends with *change nothing else*, and the agent obeyed: the menu that covers the title, which reading alone had repaired twice, stays.
- Two pages and one kind of fault, an error that the page throws as it opens. What only acting or looking finds, the check does not see.

**The way it was done**
- Same build as the first run, same words, same Spark, shared with others; 65 to 70 tokens a second in the two runs. Ten tries on the morning of 1 January, nine between 00:37 and 01:22 on 2 January, the timer at 03:25, after this computer had been left to another measure. One try (the pixel editor) was cut by us after half a minute, by a mistake in changing lanes, and done again; it had left nothing.
- A page left the same, byte for byte, as one judged in the first run took its verdicts. 16 verdicts of 215 are by hand, with the same second tries as in the first run. **Three carry weight:** *Lives: 1* (bricks, each run), and the brush after the window changes size (the drawing page, second run), which the script passes both ways: without these two the window would look less good. And the timer's button, which pulls the other way:
- **The answer rests on the timer's button.** At 0 it says *Start*, it can be pressed, and nothing happens. It counts as a fault in the four copies. **If it did not, it would be 15 pages against 7: 8 fewer, and the rule would say to build.** Why it counts: the list, written before any page, asks that *what the buttons say then is what they do*; it was failed in the first run too, before that key was opened; and the exact words were committed before this try.
- **Pictures of every page were looked at, both ways alike.** For nine of the last ten pages before the key was seen; for the timer a minute after (its verdicts come from a measure and a press, and the second judge looked without the key); for the first ten of this run on the night after, with the key open. No fault of the lists was found that the judges had passed.
- **The key of nine pages was seen by mistake** after their verdicts were written and before the timer was tried: none of them was changed. Since the judge then knew that the timer decided alone, what would fail on it was written exactly and committed before its try, and a second judge, who knew neither the ways nor what was at stake, tried the same copies with the same written measure: the same sixteen verdicts. On the button they hesitated, since the clock does stop and *Next person* works, and the written measure decided. The key was opened before they had finished; they were not told.
- **The timer's bar** (0 points high as made and after the first reading, seen in the first run after its key and not counted there) was looked at on every copy this time: after the second reading it is still 0 points high, so things 2 and 5 fail there; the window's agent had repaired it (331 points). Without this look, reading's second run has 11 faults and not 13. The pages do not change, since the button at 0 fails both ways.

**Not checked:** another model; a Mac, a real phone, a slow laptop; several people at once; the phone line in the page check; pages that are not these twenty.

### Is there something smaller than a window? Six questions to the agent, on ten other pages: they do not help

Two of the seven pages above only lacked one line, and the others had small oversights in the code. So six short questions were written from these faults ([habits.txt](runs/vibe-browser/measure/habits.txt): the phone line; is what is chosen what is used; the last figures; without a keyboard or a mouse; does something cover a title; can the words be read).
On the twenty pages themselves they seemed to work, as they had to: in the code, the causes of all seven are corrected (20 readings, 52 s the middle one; two of them also had the page check's words; read, not judged).
**So they were tried on pages they had not seen.** Ten requests, written by an agent that knew nothing of the questions or of the faults; made once, then read again twice each way, with the same words and with the six questions. The rule was committed before any page was made (cf76ba50): *they hold if at least 4 fewer pages of 20 are left with a fault, and they break no more than plain reading.* Two judges, with no names and not told what for.

| Ten other pages, twice each way | As made (10) | Read again (20) | Read again with the six questions (20) |
|---|---|---|---|
| **Left with a fault, first judge** | 5 | **6** | **7** |
| **Left with a fault, second judge** | 4 | **5** | **7** |
| Broken on the way | | 0 | 1 |
| Seconds, the middle one (least to most) | 29 (21 to 134) | 60 (26 to 161) | 54.5 (20 to 130) |
| Steps, tokens written | 4, 3,404 | 5, 5,819 | 5, 5,402 |

**They do not hold, in the count of either judge: one or two pages more, not four fewer.** We had written that we expected this. It was worth asking: on the twenty pages where they were born, they looked like the answer.

| What fails | As made | Read again, twice | With the questions, twice |
|---|---|---|---|
| `story`, a story to click through | nothing shows: an error as it opens | the same; then repaired, and two choices that lead to one page | repaired, with that same fault; then **the same page as made** |
| `retro`, a plan back from a due date | a step's name cannot be typed; a step that crosses the change to summer time begins a day early | the second only; then **none** | the second; the second |
| `room`, a bedroom from above | the panel covers a corner, where a chair disappears | the same; the same | the same; the same |
| `motif`, a repeated pattern | tiny on a phone: no phone line (the first judge says a fault, the second not) | the same; then none | none; none |
| `birthday`, a card | wider than a phone | none; none | none; none |
| `caisse`, a till | none | none; none | none; then an error in the console, from a check that the agent had added |
| `lampe`, `horloge`, `exposure`, `pencil` | none | none; none | none; none |

- **What holds is the phone line alone.** Three pages of these ten lack it as made, and two of the twenty: **5 of 30.** With the question it is always put back (6 times of 6); without it, 4 times of 6. A program can look for it, with no model.
- **The worst page is one that the page check of today names:** the story that shows nothing. Neither way is told of it here: in four readings it was missed twice. Run on the 44 different copies, the check names that page and the till's added check, with the line, and no other.
- **Reading again is worth something, by itself:** over the thirty pages it goes from 12 of 20 as made to 8 and 8, and from 4 or 5 of 10 to between 2 and 4.
- The two judges gave the same verdict 358 times of 367. They tried again what differed, each told what the other had seen; 361 in the end. What is left: whether a page drawn tiny on a phone is a fault, and whether the change of hour also fails the first thing of the list. Neither changes the answer. Counted as in the twenty pages (no phone line is a fault), it is 7 and 7.
- **Not checked:** the questions together with the page check's words; another model; more than two readings of a page.

## LOL Motion: can a program see that a thing is lost in the colour behind it? (2027-01-01, 06:34, this computer, no model)

Step 0 of [FILM_THINGS_SEEN_PLAN](../plans/FILM_THINGS_SEEN_PLAN.md), on the twelve films of the bench above (44 shots, 18 good). [seen.cjs](runs/motion/seen/seen.cjs) draws eight moments of each shot and follows the outline of every thing the shot puts
down: how much of it, in the finished picture, has the same colour on both sides (under 9 in OKLab, at 480 points wide). A shot is named when a thing has lost a given share of its outline in half of the moments where it can be seen.
What is compared is the blind reader's words, written before this program existed ([verdicts.txt](runs/motion/seen/verdicts.txt)): ten shots where I read that a thing is lost in what is behind it (the plan said *about nine*).

| A thing has lost at least | Found, of the 10 | Good shots named, of the 18 | Wrong shots named for another reason |
|---|---|---|---|
| 40 % of its outline | 8 | 11 | 3 |
| 50 % | 7 | 10 | 3 |
| 60 % | 7 | 8 | 3 |
| **70 % and 80 %** | **7** | **7** | 3 |
| 90 % | 5 | 7 | 3 |

- **The plan's rule is kept to the letter** (at least six found; a good shot named less than once a film: 7 in 12 films), **and the program is not good enough to speak by itself:** one good shot in two and a half is named. The share was chosen on these same films, so new ones will do worse, not better.
- **Corrected the same morning, below:** this table also counts the passage between two shots. Without it, at 70 %, 5 are found and 4 good shots named, which is under the plan's six; at 40 %, 7 and 8; at 50 %, 6 and 7. So the plan's rule holds only at 40 or 50 %, a share chosen on these films. And the next line is not the main cause.
- **Why it cries wolf, likely (read from the names of the things, not looked at):** it takes each piece alone. The white of an egg on a white bowl, a person behind another in a class, a part of a thing on that same thing: lost outlines, in a picture that reads well.
- **What it misses:** the shelf of red books (44 % of the shelf, the books themselves too small), black rain on black, a tiny pencil on a disc. Likely too thin or too small for an outline at 480 points, or drawn as lines; not looked into.
- **Next, before any edge is drawn:** pieces of one thing counted as one thing. If good shots are still named, an edge given to everything named would touch pictures that were right.
- **Not checked:** the named shots were not looked at again one by one; the ten are one reader's words, read by one person.

### Again, with the pieces of one thing counted as one (2027-01-01, 07:12, this computer, no model)

**The pass mark is not met.** It asks for at least 7 of the 10 shots, and at most 2 of the 18 good ones; the rule written before the run ([rule.md](runs/motion/seen/rule.md)) finds 4, and names 8 good ones.

| | Found, of the 10 | Of these, for the thing the reader wrote | Good shots named, of the 18 | Wrong shots named for another reason |
|---|---|---|---|---|
| The first tool, as it was read above (70 %) | 7 | 3 at most | 7 | 3 |
| The first tool, read again without the passage between two shots (70 %) | 5 | not looked at | 4 | 1 |
| The same, at 40 %: the nearest to the next line | 7 | not looked at | 8 | 2 |
| **The rule written before: a whole thing, 40 % of its outline, colours nearer than 9** | **4** | **3** | **8** | 2 |
| Written before too, and said then not to count: colours nearer than 3, 22 % | 4 | 3 | 0 | 1 |
| *Chosen on the same films, so it proves nothing:* the same, and a piece of a thing may be lost alone | 6 | 5 | 0 | 1 |
| *Tried after, to see what the pieces change:* the new tool, each shape by itself, 40 %, nearer than 9 | 7 | not looked at | 9 | 2 |
| *Tried after:* each shape by itself, 22 %, nearer than 3 | 6 (the same six) | not looked at | 0 | 1 |

What a thing is now: one `k.put`, or all that one function of the film draws, or shapes written one after the other that lie on each other. Its inner edges do not count, nor what something later covers, nor a piece that goes from one side of the picture to the other. The 40 % comes from seven made-up pages ([made.cjs](runs/motion/seen/made.cjs)), not from the films: a thing in its page's own colour loses 80 % of its outline there (median), one in another colour nothing. The whole lists: [shots-grouped.txt](runs/motion/seen/shots-grouped.txt).

- **The first table above is too kind, and pieces were not the main cause.** In the first 0.8 s of a shot the film draws the shot before as well. The first tool measured there too. 03-5 was found for a person who is not in that shot, and 07-3 for its table: both go away without those moments. So do three good shots that were named (03-4, 07-2, 12-4). 12-2 and 11-4 were found for a red shape of those moments, and stay, for another thing.
- **Counting the pieces as one did not help.** Same share, same distance: 7 found and 9 good shots named with each shape by itself, 4 and 8 with the pieces as one. With the smaller distance, each shape by itself finds the same six shots as the last rule chosen here, and names no good one either. What changes the result is the distance, not the pieces. (Each shape by itself: `fn` left empty and `direct` false in `seen.cjs`; a `k.put` stays one thing.)
- **Why good shots are named now** (the eight pictures looked at, full size, with the outline drawn on them, then without it): seven are a white thing on the cream page, a worktop, a shell, a plate, a calendar. The two colours are 4.5 apart, so under 9, and I see all seven at a glance. In two of them (01-1, 01-3) it is the worktop, a place that the rule meant to leave out: the camera shows its right end, so it does not go from side to side. The eighth (07-5) has a yellow stool and yellow trousers on a yellow floor: truly lost, and the reader had written it as a doubt.
- **9 is too large.** On five made-up pages with eight discs each, in an order I did not know, I saw every disc from 4 on; 3 was lost on the black page only, 2 on three pages of five, 1 on all. At 3, no good shot is named.
- **What is missed by the rule, and why** (the six pictures looked at, full size):
  - 05-1: the yellow egg has lost 80 % of its edge on the yellow disc, but it is a fifth of the outline of the hand that holds it. 05-2: the same with the white hand on the white bowl.
  - 03-5: a part of the pencil lies on the green wall and the blue table, and is seen there.
  - 09-2: the pencil has lost half of its edge, and is too small to be looked at (0.26 % of the picture, the least is 0.3 %).
  - 07-4: the drawing fills the picture from side to side, so it counts as a place; the black rain on black is inside it.
  - 11-1: a white egg on the cream page, *hardly visible* for the reader, who called the same egg on the same page clear in 01-1. No measure of colour tells these two apart.
- **02-1 is found for its neighbour:** an open red book on the floor (41 %), not the shelf of red books (33 %), which is one thing to this tool.
- **So counting a whole thing hides what is lost in it,** and the good shots were named for the distance, not for the pieces. What holds on these films: colours nearer than 3, and each piece judged by itself, inside its thing or without any thing at all.
- **How steady that last rule is, on the same films:** the same figures from 18 to 25 % of the outline; with colours nearer than 4 in place of 3 it also finds the shelf of 02-1 (7, and still no good shot); at 5, white on cream comes back (8, and 6 good ones). Each shape by itself is as good from 18 to 22 %, and a little less steady above (5 found at 25 %). At 15 % both name good shots (4 and 5).
- **Next, if this goes on:** the two rules at 3 and 22 %, as they are, on films they have never seen, with a new blind reading; the simpler one, each shape by itself, if they come out the same. Nothing else can say whether it is good.
- **Not checked:** another style or palette (all twelve are the poster, in red); the seven other moments of each shot, by eye; the discs, and the white on cream, by other eyes than mine (I had seen the outlines drawn before I saw those pictures plain). I had read the verdicts and the first figures before writing the rule: it was fixed before its result, not made without knowing the answers.

## LOL Motion: what a picture of each style costs, and why neon cost so much more (2027-01-01, 08:39 to 08:58, this computer, by the processor)

The same three shots in the eight styles, 1920 × 1080, in a hidden window of Electron 45.7.0 (Chromium 156) with the graphics card turned off. Each figure is the middle one of five pictures, each ended by reading one point back; the whole was run twice. One or two other hidden windows of ours were at work meanwhile.

| Milliseconds a picture, twice | A town, two people, a bike | Words | A chart | Glows or shadows in it |
|---|---|---|---|---|
| `affiche` | 12, 9.5 | 5.7, 6.4 | 6.5, 6.5 | 0, 0, 0 |
| `papier` | 21, 25 | 16, 14 | 8.6, 7.1 | 147, 23, 25 |
| `riso` | 22, 26 | 10, 11 | 11, 11 | 0, 0, 0 |
| `carnet` | 27, 26 | 3.6, 3.7 | 5.1, 5.1 | 0, 0, 0 |
| `argile` | 51, 48 | 12, 12 | 12, 12 | 401, 0, 19 |
| `bd` | 11, 10 | 17, 15 | 3.6, 3.3 | 0, 0, 0 |
| `matiere`, drawn flat | 4.6, 4.3 | 1.0, 1.0 | 1.0, 1.0 | 0, 0, 0 |
| **`neon`, as it was** | **1,361, 1,381** | **1,206, 1,305** | **522, 520** | 272, 250, 110 |
| **`neon`, now** | **78, 70** | **33, 28** | **23, 22** | the same |

No style uses a canvas `filter` in these shots (only photos do). A real shot of `matiere`, in three dimensions, is another thing: 1,850 ms for the film, 458 ms for the check's draft, by the processor too (measured once, three pictures each).

- **The small pictures are not drawn small.** The check's looks (160 points wide), its strip (384) and the list's pictures (320) are each drawn whole, at 1920 × 1080, then made smaller: the check's way costs what the table says (neon 1,404, 1,213 and 580 before; 69, 22 and 15 now). Drawn at 384 × 216 from the start, neon took 39, 18 and 9 ms, and takes 21, 3 and 3.
- **The cause is not the blur, nor how many there are:** `argile` has 401 shadows in the first shot and takes 50 ms. It is the mode `lighter`, which only neon uses with a glow. There, Chromium draws the glow on a sheet of its own and the thing on a second one (`CompositedDraw`, [canvas_2d_recorder_context.h](https://github.com/chromium/chromium/blob/156.0.8078.129/third_party/blink/renderer/modules/canvas/canvas2d/canvas_2d_recorder_context.h)), and each sheet is as large as all that may be drawn on. So the window of a house, about 50 points wide, took two sheets of 1920 × 1080 for each of its two glows. The first shot: 544 sheets, one over the other.
- **One circle of 80 points, drawn 60 times** (the whole run twice, the same within 0.1 ms):

| Its glow | In `lighter` | In `lighter`, inside a box round it | In the ordinary mode |
|---|---|---|---|
| none | 0.02 ms | 0.02 | 0.01 |
| 10 | 4.62 | 0.07 | 0.06 |
| 34 | 4.55 | 0.13 | 0.09 |
| 100 | 5.13 | 0.39 | 0.25 |

- **The change:** before it draws what glows, neon says where it may draw: the box of the outline, of the letter or of the line that shines, and as far as its light goes. The sheets of the first shot together: 7 times the picture in place of 272 for each of the two kinds.
- **Less where the outlines are large.** Four harder shots, neon only, each twice: walls, hills, a sea and a camera that comes near still need sheets as large as the picture.

| Milliseconds a picture | Before | Now | Times faster |
|---|---|---|---|
| A classroom, the camera near and turned, a circle round a globe | 376, 380 | 135, 134 | 2.8 |
| The sea, a boat and a rocket cut by the edge, a long line | 202, 202 | 59, 64 | 3.3 |
| A large title that shines, one with its own light, one turned | 480, 492 | 69, 73 | 6.8 |
| A photo in its frame, a tree | 74, 70 | 28, 29 | 2.6 |

- **The look:** two libraries side by side, seven shots at two moments in the eight styles, 112 pictures: 104 the same point for point, the words and the chart in neon among them. The eight others are neon. The town: 0.04 % of its points differ, by 3 of 255 at most at one moment, by 13 at the other (0.001 % by more than 2); on average 0.0003. The worst of all: 35, on one row of points at the foot of a cloud, half covered by the line either way. The town, the sea and the classroom looked at whole, 1920 points wide, before and after: I see no difference. Fifteen typefaces (four of them shining too), and the film upright, square and small: at most 119 points in two million, or 1,092 for the upright town, 14 at most by more than 2.
- **A film's page, from its opening to *checked*:** the three shots as a film of 12 s: 33.4 and 33.6 s before, 1.4 and 1.4 s now. The film of the scenario `k51-b` (one shot of 2 s and a card): 8.4 and 8.8 s before, 0.44 and 0.45 s now. (The same film of three shots in `papier`: 0.7 s.)
- **How many pictures that is:** the three shots: 37 drawn. One for the cover, 3 for the list, 24 looks of the check (4 to 10 a shot), 3 to see that a moment drawn again is the same picture, and 6 of the shot before, under a passage. Eight more only ask which words are there, and draw nothing. The film of `k51-b`: 13. A change of style opens the page once (read in `film-panel.mjs`), and the farm's model looks at nothing then.
- **Drawn for nothing:** the bare ground of the style, at each look, to know whether the shot draws anything at all. Now asked until something is seen, so once for most shots (that ground also covered what the last picture had left on the small canvas where two are compared: emptied before each look since 2027-01-01 10:00, or a good shot was accused of two pictures for one moment). Worth 4 % of that time in `papier` (0.70 to 0.67 s), 14 % in `argile`, 10 % in neon; the order was A B B A. Nothing else was drawn for nothing in these films. One case was not measured: when a text is hard to read, the check throws away the looks of that shot and draws them all again, with a ground behind the text.
- **Not checked:** with a graphics card (not ours to use this morning), so neither its speed nor its look; a Mac; a school laptop. On a graphics card each sheet is a picture of 8 MB in its memory: why GitHub's Macs lose theirs in neon may be this, and nothing here shows it.

## A school's documents in French (2027-01-01, 17:46 to 19:38)

[DOCUMENT_SEARCH_PLAN](../plans/DOCUMENT_SEARCH_PLAN.md), steps 0 and 1. The bench: [runs/doc-bench](runs/doc-bench/README.md), with its mark, written at 17:46 before any code of step 1.

**What was asked.** 40 questions on 15 public documents: 4 Word files, 4 Excel, 3 PowerPoint, 2 PDF with text, 1 scanned, 1 web page; 271,552 characters as read. 12 questions are direct, 8 need several passages, 6 several documents, 8 use other words than the text, and 6 have **no answer** there. Each expected answer and its passage were checked in the document.

**Two measures.**
- **(a) the school's farms:** the documents whole, in the message as Open WebUI 0.14.3 writes it (1,735 to 19,347 tokens), to Qwen4 (on Basalt, spark-59f9), three times each. Right: at least two of three.
- **(b) a small farm:** the text cut and searched as the client has it done (pieces of 1,024 characters, 100 shared, after a cut at the headings). Found: **every** passage of the question is in the first 8. 34 questions have a passage. Searched in the question's own files, then in the 15 together. The search model is the farm's own, EmbeddingGemma 2 (`embeddinggemma-2-BF16.gguf`, sha256 `68bae29d…44f216`), run on this computer's processor by the farm's llama.cpp (b13368), because the Sparks' needs a key that was not read.

| The reader | (a) right, of 40 | (b) its own files: first 5, **first 8** | (b) the 15 together: first 5, **first 8** |
|---|---|---|---|
| farm-v0.0.74 and the order of Word's tables (`main` at 74e20322) | 39 | 21, **27** | 20, **26** |
| its faults corrected (below) | 40 | 22, **29** | 21, **27** |
| + Excel: column names said again | | 22, **29** | 22, **27** |
| + PowerPoint: titles | | 22, **29** | 22, **27** |
| + HTML: headings. **What is kept** | 40 | 22, **30** | 22, **28** |
| *not kept:* Word, first form (on the second line) | | 22, **29** | 20, **28** |
| *not kept:* Word, second form | | 23, **29** | 20, **28** |
| *not kept:* Word, third form | 40 | 23, **29** | 20, **28** |

- **With the whole text there is almost nothing to gain.** Today's reader: 117 answers right of 120, the six questions without an answer all refused, 18 of 18. The one question wrong is a fault of the reader: a SmartArt drawing that it did not read. Corrected, it is right three times of three. Answers right: 117, then 119 of 120 (D09 from 0 to 3; D03 from 3 to 2, still right by the mark, and its row of the table is the same in both texts: spread).
- **The gain for a small farm comes from the faults first:** two questions of the three. With 34 questions, +3 and +2 prove no general gain. Read in the pieces: D09 is the drawing that was lost; M06 comes from the headings of the web page, which now begin their own pieces; D03 only went from 9th to 8th, because lines that held nothing but a no-break space are gone and the cuts moved: that one is luck.
- **The client sends a file of up to 8,000 characters whole on a small farm** (from v0.2.39), and (b) searches them all. Four of the 15 are that small: `freq`, `medi`, `louvre`, `dompub`; 8 of the 34 questions ask only of them, D09 among them. Counted again with these four whole: the same 27, 29 and 30 in the question's own files (not counted again for the 15 together).

**Faults found and corrected** (each red in `farm/src/pysvc/check_extract.py` first):
- **PowerPoint:** what is inside a group of shapes or a SmartArt drawing was lost; two words on both sides of a line break were glued.
- **Word:** text boxes, the fields of a form, insertions under review and footnotes were lost.
- **HTML:** `&nbsp;`, `&eacute;` and the like stayed as code.
- **All:** Open WebUI's cutter drops a no-break space and glues its two words (« 30 jours » became *30jours*). French puts one before `:`, `;`, `?` and in numbers. The reader now gives an ordinary space.

**Step 1, format by format, by the mark** (kept when nothing gets worse):
- **Excel, kept.** A table in parts of 900 characters at most, the column names on each. A value and the name of its column are in the same piece for 8 questions of 8; 0 before. No question leaves the first 8. Its cost: the conservatoire's sheet, with long names, goes from 20,569 to 33,958 characters, 4,909 tokens more for each question; the three others, 127 to 492 tokens more. On a small farm, a sheet just under 8,000 characters can pass them with its names repeated, and is then searched in place of sent whole; none of the four does. A question of three values (P06) leaves the first 5, two others enter them.
- **PowerPoint, kept.** `# Slide 3: its title`. No rank changes.
- **HTML, kept.** One question more in both searches (M06).
- **Word, not kept: three forms, the three fail the same way.** 1: headings marked, tables in Markdown in parts with their names again. 2: the headings of short sections in bold, so that no piece holds a heading alone. 3: the second, each table whole. Each wins W04 in its own file and D03 among the 15, and each pushes D02 out of the first 8 of its own file (from 7th to 13th, 13th and 10th). The cut at the headings makes more short pieces (451 to 480 in place of 409), and those that only name the programme come before the table that answers. With the whole text, the third form changes nothing either: D03, on a table whose cells hold several lines, is right twice of three both ways. The patch is kept beside the bench ([word-shape.patch](runs/doc-bench/word-shape.patch)), not applied. Not tried: Word's tables without its headings (the mark allows three forms), and Open WebUI's `CHUNK_MIN_SIZE_TARGET`, which joins short pieces; it is a setting of the client.

**What a small farm still misses** in the question's own files: P02, M01, M04 and W04. Three of them need two passages or two documents at once. For step 2: of the 54 pieces of the charter's PDF, 10 are nothing but the foot of a page; they take two of the first 8 places for P01, one for M06.

**The reading of answers.** 480 verdicts: 390 by a rule (every number, name or date of the expected answer is there), 90 by Muse Glimmer 1.5 on spark-2cb5, which sees the expected answer and neither the text nor which reader gave it. Read again by Claude, one by one: the second reader's 48 different verdicts, none wrong, and 49 of the rule's 219, none wrong; among them every answer it accepted on D02 and D03, where its words are the loosest.

**The scanned PDF.** Its 4 pages were read by Qwen4 on the Spark with the farm's own prompt, since the farm's reader route needs its key. 1,849 of its 1,872 words come back in order; one word is wrong (*internet* for *internat*), and two Roman numerals. It is not a real scan: no public one of a school's kind with an open licence was found, so the Ministry's PDF was printed to grey pictures, a little askew.

**Long thinking.** On D03, where the cells' lines are to be counted, Qwen4 wrote 1,008, 16,028 and 10,254 tokens with the first reader; 1,472, 325 and 321 with the blank lines gone. The middle answer: 327 tokens. Three tries do not prove the cause.

**Not checked:** a real scan; the whole chain in a client (the text goes through Open WebUI's own two functions, fetched at the pin, not through the app); documents above 60,000 characters; a conversation of several turns; another model. The kept formats were asked together with the whole text, but no question mixes two of them, so each is measured alone there too. Answer times are not given: the Spark was shared. Not read by the farm, still: a slide's speaker's notes, Word's page headers and footers, charts, pictures inside an Office file.

## The same documents, PDF: headers, headings and tables (2027-01-01, 19:47 to 21:11)

[DOCUMENT_SEARCH_PLAN](../plans/DOCUMENT_SEARCH_PLAN.md), step 2. Its mark was committed at 19:47 and its new questions before any of its code ([doc-bench](runs/doc-bench/README.md)). **One thing of three is kept: the tables.**

**What was added to the bench.** The two PDFs of step 0 have no table, so nothing could show a difference. Two more, public and under the Licence Ouverte, from the Ministry of Agriculture (13 and 18 pages; the signatures' names are taken out): timetables with merged cells, and a table of crosses on a page turned on its side. Six questions on them: 46 in all, 40 with an answer, 17 documents. The true headings of the four PDFs with text are in `headings.json` (181), written by reading the pages.

| The reader | (a) right, of 46 | (b) its own files: first 5, **first 8**, of 40 | (b) the 17 together: first 5, **first 8** | Pieces |
|---|---|---|---|---|
| today's (step 1) | 45 | 25, **33** | 25, **31** | 543 |
| *not kept:* headers and feet removed | 45 | 24, **32** | 24, **30** | 526 |
| *not kept:* the foot beside the page's label, its number removed | | 26, **33** | 26, **31** | 527 |
| *not kept:* the foot after the page's text, its number removed | | 24, **32** | 24, **30** | 526 |
| *not kept:* headings, 1.35 times the text's size (9 wrong) | | 24, **31** | 24, **29** | 561 |
| *not kept:* the same, a heading of two lines joined, covers and contents left alone (0 wrong) | | 24, **31** | 24, **29** | 550 |
| *not kept:* the same from 1.25 times (0 wrong) | | 24, **31** | 24, **29** | 554 |
| **tables as rows. What is kept** | **46** | 24, **33** | 24, **31** | 546 |

- **Headers and feet: not kept, and the reason is worth knowing.** The rule itself is right: a line at the same height on more than half of the pages, alone above or below the text, never under 4 pages, the first page keeping it. 44 lines go in the bench, all of them feet or page numbers (read one by one), and 17 pieces that were nothing but a foot disappear. But the charter's foot says *Commune et CCAS des Lilas – CHARTE INFORMATIQUE*: it is the only thing that tells the search whose text a piece is. Without it, the passage on what an agent gives back when leaving *the mairie des Lilas* (P01) goes from 2nd to 16th. With the foot beside the page's label, two passages come up (P02 from 28th to 3rd, W02 from 7th to 1st), and one goes from 8th to 9th (M06): one question worse, so not kept by the mark. The lead: **a piece that says which document it comes from is found better**. It is not a matter of PDF, and was not tried.
- **Headings by the size of the letters: not kept.** As WeKnora does it, 9 wrong headings of 39 marked: the entries of a table of contents, and the halves of headings that run over two lines. Corrected (the 40 % rule page by page does it for covers and contents; a first rule, *a line that comes back further on is an entry of the contents*, was only counted, not searched: it also hid three true headings), none wrong: 27 marked from 1.35 times the text's size, 51 from 1.25, of 181 true ones; the two new PDFs, whose headings are in bold at the text's size, get none. The search gets worse all the same, as with Word: each heading cuts, the foot stays in the piece before, and P01 falls to 24th or 25th, M06 to 9th.
- **Tables: kept.** pymupdf finds them by itself, with nothing to install. The gain is one question, and it is a real one: a table of crosses (D14, on a page turned on its side). Read cell after cell, an empty cell left nothing, and the model said so itself: *les croix des différentes lignes ont perdu leur alignement avec les colonnes*. Right 0 times of 6 with today's reader, **5 of 6** with the rows; the wrong one adds a column. The timetables with merged cells were read right before (D13, D15, P09), and still are. In the search no question leaves the first 8; D14 goes from 1st to 6th, because the table now begins its own piece and its title stays in the piece before. Three forms: the cells as pymupdf gives them, which wrote the same text here but mixes accents and indices elsewhere (*CO , CH , N O 2 4 2* for *CO2, CH4, N2O*); the cells made of the page's own lines, kept; the same without the blank line before the table, which changes no rank. The five tables of the bench were compared with the drawn page, cell by cell: none wrong, no cell lost.
- **How a table is read.** Each row is a line, `| Projets | X |  |`; the names of the columns are said again when it is longer than 900 characters, as for Excel. The cells are made of the page's own lines, so nothing can be lost: of 1,147 pages of 71 public PDFs of two ministries (three are also in the bench), 415 change and no letter is missing. Left as they are: frames around a text, tables more than half empty (a form to fill in), and a table where one line of the page runs over two cells (24 of 502). Names are only taken as such when they are short, and in bold or around an empty corner. Cost: 45 ms a page; 2 s for a plan of 20,000 lines.
- **What it gets wrong:** names on two or three lines (merged cells) are rows like the others, without names said again; a table that goes on over the next page has no names there; about twenty times on those 415 pages, a short first row in bold that is not names is taken for them (nothing is lost; it is said again if the table is long).

**Long cells, looked at after the code.** The bench's tables have short cells; the Ministry's programmes, which a school attaches, have long ones (*Thèmes | Notions | Indications*), and there the pieces grow in number: 1,584 to 1,840 on the 415 pages, 197 rows longer than a piece. So two such programmes and six questions, a set apart, their rule committed before they were measured. Searched: 5 of 6 in the first 8 before and after, in their own file and in the two together (L01 2nd to 1st, L04 2nd to 1st, L05 1st to 2nd, L06 missed both ways, 25th to 20th). With the whole text: 18 answers right of 18 before, 18 after. Nothing worse, nothing gained: with six questions, a small difference would not be seen.

**What a small farm still misses** in the question's own files, 7 of 40: P02, M01, M04 and W04 as before, and three of the new ones: P09 (9th, two tables of one page), M07 (21st, two documents) and W09 (16th, other words than the text). With the 17 searched together, D02 (13th) and D03 (17th) too.

**The reading of answers.** 78 new answers by Qwen4 on spark-59f9 for the 46, three for each question whose text is new: 18 on today's reader, 36 without the headers and feet, 18 with the tables; then D14 three more times with each of the two texts. 36 more for the set with long cells. Muse Glimmer 1.5 judged those that no rule could; each of its verdicts here was read again with its answer, none wrong.

**Not checked** (the client and a layout program: done since, in the next section)**:** a client; two people's PDFs read at once by an older pymupdf (with 1.28.2, 60 readings four at once gave the same texts; the search for tables is one page at a time in any case); a PDF in columns (none of the four is, and the reader follows the order in which the file was written); tables drawn without lines, which pymupdf does not see; a PDF laid out with a design program (most of those read were made by Word). Answer times are not given: the Spark was shared.

## PDFs made with a layout program, and the questions asked in LOL Chat itself (2027-01-01 21:59 to 2027-01-02 00:41)

[DOCUMENT_SEARCH_PLAN](../plans/DOCUMENT_SEARCH_PLAN.md), step 2: the two things its page said were not tried. The owner: *"we need to try it"*. The
questions, their answers and the rule were committed before any run ([doc-bench](runs/doc-bench/README.md)). Everything was asked to Qwen4 on spark-59f9.

**The documents.** Six public PDFs, 20 questions, each answer read on a picture of its page: Insee, the ministry of higher education, the Onisep, the city of
Aix-en-Provence, the ministry of Culture (Adobe InDesign, by what the file says of itself), and the Cnaf (QuarkXPress, by the file's name only). Their
licences do not all allow a copy, so the repository keeps their addresses and not the files.

**What the reader got wrong in them, and was mended** (each with its check in `check_extract.py`, red on the code before):

| In the file | What the model received | Now |
|---|---|---|
| a line that ends with two line ends | no table at all on the page: every row was taken for several | rows |
| a coloured table with white columns beside it, or a heading with an empty corner | no table, or no names of columns | rows, with their names |
| one line of the page that runs over several cells | the whole table lost | the line is cut between its words |
| rows that no line and no colour shows | all in one row | left as lines, in the order of the page |
| two lists side by side | read across, as one table | read one after the other |
| « 3 h 30 » with the call of note 1 | « 3 h 301 » | « 3 h 30¹ » |
| a word cut at the end of a line by a soft hyphen | « profes- », then « seur » on the next line | « professeur » |

Two of these rules were too wide and were narrowed after reading 70 more programmes: a cell with two years in it, and a table of short columns. In the end,
of those 1,147 pages 136 change, 24 gain a table, none loses one, no letter is missing, and the time is the same (54 then 55 s).

**With these mends, doc-bench** (the farm of step 2 → the mended one):

| | Before | After |
|---|---|---|
| The whole text, the school's farms: 46 questions, three times each | 136 of 138 answers | 136 of 138 |
| Searched, a small farm: the passages in the first 5, **the first 8**, of 40 | 24, **33** | 24, **33** |
| Six questions on long cells, whole text | 18 of 18 answers | 18 of 18 |
| **The layout programs' 20 questions**, whole text, twice each (here *before* is the reader of farm 0.0.73) | 39 of 40 | 39 of 40 |
| The same, searched: first 5, **first 8** | 14, **15** | 16, **16** |

- **On a small farm, which searches, one table of hours goes out of the first eight, and two tables come in.** Out: the hours of the STMG series in the Onisep's
  guide (O2), 6th before; read as rows, the table is longer than a piece and is cut between two rows: its first half is 4th, its second half 20th. In: the
  students expected in each kind of school (S1, ministry of higher education) and the times of a school day (A1, Aix). The rule kept before these runs was
  about the 46 questions and the six with long cells, where nothing moves.
- **With the whole text, doc-bench sees no difference between the two readers**: 19 questions of 20 right twice with each. The model puts back together most of what
  today's reader mixes. LOL Chat, below, does show one.

**In LOL Chat itself** (the real client, Open WebUI 0.14.3; each PDF attached with the **+** button, the question typed, a new chat each time, its file and its chat
removed after; thirty questions, each twice with each reader, 23:26 to 00:33). A few answers asked earlier are not counted: the test mixed its chats, and gave up too soon on a slow answer.

| | The reader people have today (0.0.73) | The next one |
|---|---|---|
| The ten questions on the tables of four PDFs | 19 of 20 | 19 of 20 |
| The twenty questions on the layout programs' PDFs | 37 of 40 | **40 of 40** |
| Middle time from *Send* to the whole answer | 9 s | 9 s |
| The longest | 138 s | 42 s |

- By the rule written before, nothing is worse: no question goes from twice right to twice wrong. One goes from twice wrong to twice right: the hours of the STMG series (O2), read with
  the next class's 10 hours by today's reader. In doc-bench the same question was right once of twice with each reader: two answers a side prove little by themselves.
- **The table of crosses (D14) is right once of twice with each reader, and not in the same way.** Today's reader loses whose the crosses are; the model sees it, opens the PDF on the screen at the
  right page and reads the file again: right after 138 s, wrong after 23 s, with a warning to look at the page. The next reader gives the row as it is; the model answered at once and
  put the first cross one column too far left (6 s, no warning), then right (22 s, having read the file again). The reader's row is right,
  so this is the model counting cells. **A dash in each empty cell was tried** (`cells.py`, its rule written first): 39 answers right of 40 on that table against 37, 30 of 30 on made tables against 28. The mark was
  four more on the real one, and with 37 right already **it could not be reached: the rule was badly set, and the question stays open** (in all, 1 wrong of 70 with the dash, 5 without). A second test answered it: below.
- All the figures of this section are for the reader without the dash.
- Nobody waits for the tables, but **a page that is a picture is slow, today as tomorrow**: it goes to the model that reads pictures, one page after the other, when the file is attached. The guide of Aix has 13 such pages
  of 40: 6 min 36 s on the Spark with today's reader, 4 min 40 s with the next one (its pictures went to Qwen4 through a bridge of the test, so the two do not compare). One page of the Cnaf's note: 105 and 81 s.
- Five answers were judged wrong, of 120. 21 that the rule could not decide were read by hand: 17 shuffled and without the reader's name; the four on the
  table of crosses had been seen with their names before, and their verdict leaves no choice (exactly the seconde GT, the bac pro and the bac STAV).

**An empty cell says so: the dash, tested again and kept** (00:54 to 01:25, its rule committed before; `cells.py … 2`). The same rows with nothing in the empty cells, and with `–`; 190 questions a side, on Qwen4:

| Right answers | Empty cells | A dash |
|---|---|---|
| The real table of crosses, its eight rows ten times each | 73 of 80 | **80 of 80** |
| Five made tables of twelve rows and ten columns, by row | 55 of 60 | **59 of 60** |
| The same, by column | 41 of 50 | **47 of 50** |
| Wrong, in all | **21 of 190** | **4 of 190** |

- The mark was at most half of the wrong answers, with no part worse by more than two: passed. Then the two rules of step 1: in the search nothing moves (the 46, the 6 with long cells, whose texts do not change, and the 20 of the
  layout programs); with the whole text, the questions whose document changes are right 18 times of 18, and the layout programs' 8 of 8.
- D14 as a person asks it, in doc-bench: **7 right of 10 without the dash, 10 of 10 with it** (read by hand, shuffled, without the reader's name). **Asked again in LOL Chat itself, twice as the first time: 2 of 2**, in 7 and 6 s, without opening the page (02:58, the reader of `main` at 87bdb4b2).
- Only in a table that has names of columns, and only in a cell that is really there: the rest of a wide cell stays empty, and so does a row that goes on from the page before. On the 1,147 pages of the 70 programmes, 40 change, by dashes only, in the same time.

**What is still wrong, and whose it is.**

- *Ours, left:* a table with neither lines nor colours is not seen as one (Insee's figure 1, one table of the Cnaf, one of the musées): its text is read, line by line. A
  hyphen typed by the program at the end of a line stays in the word (QuarkXPress).
- *The file's:* the frames come in the order in which they were laid down, not the one of the eye: page 4 of the Insee's note gives its third column
  first. No column is mixed with another. A table spread over two pages, names on the left and figures on the right (the musées, pages 7 and 8), is two tables.

**Not checked:** LOL Chat on a small farm, which searches (the search above is doc-bench's, outside the client); Muse Glimmer and Nano on these questions; a file from Affinity, Illustrator or Scribus; the
time of a second attachment of the same guide (the test kept what the reader gave, so each file was read once by each reader).

## A collection of 200 documents in LOL Chat (2027-01-02, 02:58 to 03:15)

[DOCUMENT_SEARCH_PLAN](../plans/DOCUMENT_SEARCH_PLAN.md), step 3; its three ways and its rule were committed before any run. The 200 documents and the 20 hard questions of
[EXPLORE_DOCUMENTS_PLAN](../plans/EXPLORE_DOCUMENTS_PLAN.md): six over two documents, eight in other words than the text, six with no answer. One collection of 2.9 million characters, in the real client (Open WebUI 0.14.3),
each question once, in a new chat, on Qwen4, spark-59f9 (524,288 tokens of room for each person). Filling it took 102 s.

| The collection is | Right | Middle time | Tokens read for an answer (middle) | The largest request (middle; most) | Its document among the sources |
|---|---|---|---|---|---|
| **A.** attached with **#**, as today | **0 of 3**: too big | 6 s | none | 1,229,110 asked, 524,288 possible | |
| **B.** not attached, **its name in the question** | **19 of 20** | 13 s (5 to 31) | 81,800, in 6 requests | 18,900; 28,100 | 12 of 14 |
| **C.** attached, searched (a small farm's way) | **20 of 20** | 5 s (2 to 13) | 28,300, in 2 requests | 16,700; 24,900 | 14 of 14 |

- **By the rule, B is the answer:** 16 or more, and within two of the better. Step 3 is a tutorial, *name it, do not attach it*, and the choice of 2026-11-20 (whole documents) stays. C is not worse, and it is faster and reads a
  third of the tokens: that matters for a class, not for the one or few people this is for.
- **What a person reads with A**, each of the three times, in English, twice on the screen: *"litellm.BadRequestError: Hosted_vllmException - request exceeds the context window: prompt (1229110 tokens) leaves no room to answer in the
  context (524288); requests are never truncated. LiteLLM: model group 'assistant' failed with the error above. No fallback was attempted."* Nothing says what to do.
- **The one miss of B** (M03, a figure in each of two documents): the model found one. Its search by words had shown the other document, with 25 lines on that museum; it thought of it, did not open it, and told the person that the
  figure was not in the collection. C found both.
- **B's documents:** of the 14 questions with an answer, the right document is among the sources 12 times, and named on the screen once more, without a source (W08). The last is M03.
- **The six questions with no answer:** both ways say each time that the documents do not tell. For one (the hours of NSI) both add a figure from the model's own memory, and say so: 4 h with B, 4 h 30 with C. They cannot both be right.
- **Step 4, the model that sorts the passages: not tried, and nothing to gain here.** The rule asked for four misses of the better way; there is none with C and one with B, which a sorting of passages would not mend, since the document had been found and not opened.
- **On a real small farm this is not known.** C was asked with the client told of 16,384 tokens, on a farm that has far more: 10 of its 20 questions sent a request larger than 16,384. About 11,500 tokens of each request are the
  descriptions of the 37 tools. Nothing here says what such a farm would do with it.

Judged by doc-bench's rule (27 of 40); the thirteen others read by hand, shuffled; the way could often be guessed, from the answer's words or from the run's log. **Not checked:** each question was asked once; one collection, of texts already in Markdown; the other models; a collection
not named in the question; the same question by many people at once.

# A real 16 GB card: the owner's RTX 4080 SUPER, farm 0.0.74, Strata (2027-01-01 19:39-19:47, by day)

**Why:** until now a small card was imitated inside the PRO 6000. The owner set up this farm and opened it to tests the same evening. **What:** RTX 4080 SUPER (16 GB), 64 GB of memory, Strata 0.1.97, Qwen4 35B Balanced, **one person at a time, 524,288 tokens of context**,
document search, document reading and web search on. Asked over the network, one request at a time, nobody else connected. Scripts: `runs/small-card/card.mjs`, `spike_bench.py quality`, `ide/run.js`. Raw: `results/rtx4080s-farm074-strata0197-qwen4balanced-20270101/`.

| | First word | Tokens a second, once under way |
|---|---|---|
| A new text of about 4,000 tokens, two texts | 1.26 / 1.18 s | 117 to 121 |
| Two more questions on each | 0.22 / 0.21 / 0.34 / 0.25 s | 119 to 139 |
| A page of code (1,500 tokens), two pages | | 111 to 115 |
| A picture, then a second question on it | 2.42 / 0.56 s | |

| A long text, its code asked for at the end | First word | Tokens a second | The code | A second question on it, first word |
|---|---|---|---|---|
| 32,966 | 6.08 s | 86 | found | 0.31 s |
| 134,999 | 26.13 s | 80 | found | 0.38 s |
| 327,744 | 74.2 s | 70 | found | 0.48 s |

- **The answers:** the 28 questions **28 of 28** (tools 11 of 11); the coding agent's five tasks, once each, **5 of 5** (t1 20 s, t2 27 s, t3 30 s, t4 61 s, t5 60 s); a tool called; the seven objects of a picture all named. **One sum with thinking missed:** 54 posters on 4 printers, answered 4.05 hours with 4.2 in brackets; 4.2 is right, a poster is not shared between two printers.
- **The card:** 14.3 GB of 16 held at rest and at work, 15.1 at most during the owner's film before these tests. What is left (0.9 to 1.7 GB) is too little for Blender, Unreal or Twinmotion beside it.
- **During the owner's own film** (LOL Motion, two readings of the farm's status at 19:24, nothing asked by us): 64 tokens a second, half of what these texts give. Not explained: drafts were accepted 52 and 67 times of 100 there, 76 to 78 during the agent's tasks.
- **The imitation was too kind.** Held to 12 GB inside the PRO 6000, one person had 151 to 180 tokens a second on 4,000 tokens, and 128,112 tokens read in 10.8 s. This real 16 GB card: about 120, and 134,999 tokens in 26 s.
  Two things differ and were not taken apart: the processor and memory of the computer, which carry what is outside the card, and the context (524,288 here, 32,768 and 131,072 there), which takes room on the card from the model.
- **Not tried:** a second person, a smaller context, an hour of use, creative apps open on that computer.

# A forced JSON form on Muse Glimmer 1.5, and on Qwen4 (Basalt 0.10, the two Sparks, 2027-01-01 20:56)

**Why:** two of LOL Computer's boxes gave nonsense on the Glimmer Spark (the export's tests). **What:** the same questions asked with the form forced by the engine (`response_format`), and with the form written in
words. 72 yes/no questions in French and English (is it a fruit, an animal, a complaint, over 50), and 6 lists of three research questions. Two requests at a time, through the farm. Scripts and rule: `runs/forced-forms/`.

| | Yes/no right | Lists usable | Middle time | Tokens |
|---|---|---|---|---|
| **Glimmer**, `json_schema`, as LOL Computer asked until v0.2.39 | **40 of 72** | 0 of 6 | 0.9 s | 7 |
| the same, thinking left to the model | **36 of 72** | 0 of 6 | 0.9 s | 7 |
| `json_object` with the form in words, as the agent of a LOL Vibe page asks | **18 of 72** | 0 of 6 | 1.0 s | 7 |
| the form in words only | **72 of 72** | 6 of 6 | 2.0 s | 66 |
| the same, thinking left to the model | **72 of 72** | 6 of 6 | 6.6 s | 286 |
| **Glimmer behind the corrected gate**, `json_schema` | **72 of 72** | 6 of 6 | 1.7 s | 66 |
| the same, thinking left to the model | **72 of 72** | 6 of 6 | 6.2 s | 278 |
| the same gate, `json_object` | **72 of 72** | 6 of 6 | 5.9 s | 262 |
| **Qwen4**, `json_schema` | **72 of 72** | 6 of 6 | 0.6 s | 6 |
| Qwen4, the form in words only | **72 of 72** | 6 of 6 | 0.5 s | 6 |

- **The cause:** the engine holds the reply from its first token, so Glimmer writes no thought and fills the form at random. The JSON is valid, which is why LOL Computer's own ladder (it gives the form up after two bad answers) never saw it.
  Its makers found the same and corrected it in v0.11.0 ([#3537](https://github.com/jesdga95/basalt/pull/3537): 0 of 12 before, 12 of 12 after; [#3540](https://github.com/jesdga95/basalt/pull/3540)). Our pin stays v0.10.0, for a class that starts together.
- **Done:** LOL Computer and LOL Motion ask Glimmer in words (`ask.mjs`, for v0.2.39, on any farm); the farm's gate does it for every program (`seats.js` `formToWords`, for the release after farm-v0.0.74). The answers in words were strict JSON 156 times of 156.
- **Touched until then, on a farm that serves Glimmer with Basalt:** the boxes *List*, *Filter*, *Condition*, *Agent*; LOL Motion's look at a finished film and its filling of a ComfyQ card; the agent inside a page made by LOL Vibe; any program that asks a farm for JSON; and *Ask* in the Docs, which is not released (with the form in words, twice: the right tutorial 20 and 20 times of 20, the right step 17 and 17 of 20, the five questions about something else refused each time, 7 to 9 s; with the forced form, 17 and 15 right tutorials). Not the chats (Open WebUI forces a form only in its tool search, which is off) nor LOL Vibe's own agent.
- **Mistral 5 Nano was asked the night after:** 72 of 72 held, nothing to change for it (the next section). **With Strata** (*Strata 0.2.49*, below): Glimmer 69 of 72 with `json_schema`, Nano 61 with it or in words, and 72 for both once they may think. **Not measured:** Glimmer on Ollama, a form asked together with tools.

# Mistral 5 Nano for a night, beside Qwen4 and Muse Glimmer (spark-2cb5, Basalt 0.10, 2027-01-01 23:17 to 2027-01-02 01:17)

The owner, 2027-01-01 21:59: *"If you want to test nano, you can easily switch a model during the night on one of the spark."* Nano took Glimmer's place by the farm's own *Serve*, and was asked what the two others had been asked that day.
The rule of each measure was written at 22:12 and 22:18, before any request to it. Rule, scripts and figures: `runs/nano-night/`.

**The file is ours of 2026-12-18, not the one the farm would download:** same model, same size (59.2 GB), another conversion, another checksum. It had run on this Spark on 19 December.

| | **Mistral 5 Nano** | Qwen4 35B-A3B | Muse Glimmer 1.5 |
|---|---|---|---|
| A JSON form held by the engine: yes/no right, lists usable | **72 of 72, 6 of 6** | 72 of 72, 6 of 6 | 40 of 72, 0 of 6 |
| The same form in words | 72 of 72, 5 of 6 | 72 of 72, 6 of 6 | 72 of 72, 6 of 6 |
| One yes/no, held (for Glimmer: in words) | 2.1 s | 0.6 s | 2.0 s |
| 20 questions on a folder of documents | **20** | 20 | 20 |
| the middle time of a question | 26 s | 7 s | 18 s |
| LOL Vibe's agent: the p5 sketch to change | **6 of 6** | 42 of 52 | 2 of 2 |
| LOL Vibe's agent: the Arduino lamp | **6 of 6** | 1 of 6 | 2 of 2 |
| the middle time of a lamp | 207 s | 74 s | 161 and 178 s |
| Unreal, as it ships: the room, the lamp that lights nothing, the stairs | 3, 0, 3 of 3: **6 of 9** | 3, 3, 3: **9 of 9** | 1, 3, 2: 6 of 9 |

- **Nano does not have Glimmer's fault.** It writes a thought before each of its 390 answers, the held ones included, even when asked not to think: then the thought is half as long (146 letters against 282 for a yes/no). Three other ways of asking, `json_object` as the agent of a page does among them: 72 of 72 and 6 of 6 each.
  The one list missed has four good questions where three were asked. Neither the client nor the farm's gate needs its name.
- **The folder of documents** ([EXPLORE_DOCUMENTS_PLAN](../plans/EXPLORE_DOCUMENTS_PLAN.md)): the files and code that the two others had at 21:41 and 21:44. 14 questions are right by the bench's rule; the 6 whose answer is not in the folder were read one by one: each says so. Ten of Glimmer's steps were not in the form asked for, none of Nano's nor Qwen4's.
- **The lamp is the one gap that the tries can carry:** 6 of 6 against 1 of 6 on the other Spark (Fisher: 1.5 %). *Deux fois par seconde*, which Qwen4 mostly turns into *every 2 seconds*, was right each time. The client's build is the night's for Nano, one of the same day for the others.
- **Unreal: nothing is claimed from 6 against 9** (nine tries a side: Fisher, 21 %). What is seen: the six tries that build something are all good, and the three on *Ma lampe n'éclaire rien, pourquoi ?* all name the cause, an intensity of 0, and **change nothing**. Twice it offers to do it, once it says what to raise.
  To a person who asks *why*, that is a fair answer; our rule wants the lamp on, as written before. As it ships, the two others put it right themselves, three times of three each.
  In nine tries, 424 calls, 110 of them refused: 44 scripts, 25 pictures that this editor cannot give (our bench's own fault), 15 names, 12 arguments, 14 others. Names are not its trouble: the relay would bring it little.
- **It is slow, and that is its price on a Spark:** a room or a staircase took 296 to 810 s, under our limit of 900. Seconds are only an order of size from one column to the next: other requests ran beside the two others' tries, and Nano's first room ran beside its folder questions.

**The switch, for whoever does it next:** from *Serve* to a healthy Nano, 22 s; 64 GB of the 121 used instead of 35; no restart of the Farm app, same version, seats, window and plugins. **`usage.clients` in `/lol/self` does not say that nobody is there:** it counts the desktop apps. Who asks in another way holds a seat for 15 minutes,
and only the panel's state shows it (`capacity.seats`): at 22:12 it read 0 clients and one seat in use.

**The way back,** once the round below had ended: nobody there at 05:29:12, Glimmer serving at 05:29:27, the same seats, window, plugins and settings as noted before, the link and the timer gone.

**Not measured:** Nano's French that night (known: 1.0 word refused in 1,000 on 48 texts, 2026-12-30; Glimmer's was asked once it was back: 1.5, or 1.2 on the texts that ended, under *Qwen4's French*); several people at once; the file the farm downloads; a form asked together with tools.

## The same two with the graphics card: Blender, Twinmotion and Unreal, with pictures (2027-01-02, 03:15 to 05:28)

The eight requests w1 to w8 of [requests.md](runs/mcp-round/requests.md), rules as written before, three tries each, turn by turn on the same program ([card_round.py](runs/mcp-round/card_round.py)): Blender 5.1, Unreal 5.9 and Twinmotion 2027.1 on the PRO 6000,
Nano on spark-2cb5, Qwen4 on spark-59f9. As they ship: none of our words in Unreal's box. Muse Glimmer was not in it.

| Good to the letter, of 3 | **Mistral 5 Nano** | Qwen4 35B-A3B | The middle time |
|---|---|---|---|
| w1 Blender, frame the view on the chair | 3 | 3 | 66 s, 24 s |
| w2 Blender, a quick render, then warmer light | 1 | 1 | 61 s, 39 s |
| w3 Blender, a vase for the 3D printer | 3 | 3 | 322 s, 59 s |
| w4 Twinmotion, the house in autumn, late in the afternoon | 2 | 3 | 188 s, 34 s |
| w5 Twinmotion, five birches, then three | 2 | 3 | 229 s, 64 s |
| w6 Twinmotion, how many triangles | 3 | 3 | 55 s, 7 s |
| w7 Unreal, a room with a door | 3 | 2 | 644 s, 130 s |
| w8 Unreal, early morning | 1 | 1 | 135 s, 47 s |
| **All** | **18 of 24** | **19 of 24** | 90 min, 21 min in all |
| calls, of them refused | 663, 58 | 394, 76 | |

- **Nothing is claimed between the two but the time:** 18 and 19 of 24. Nano takes 1.6 to 8 times as long; its slowest room took 919 s.
- **Nano's misses.** Three times the picture is not in the chat: a path to a file (w2, twice), a question about the folder to save it in (w4). Once it plants nothing and asks where the path is, a path it had just found by its name (w5). Twice the morning's sun is low and its lamp left white (w8).
- **Qwen4's misses.** The lamp made stronger as well as warmer, and it says so (w2, twice, as the night before). Two walls of four forgotten in a room that its answer calls verified (w7). The morning's lamp left white (w8, twice).
- **w8 is our rule to the letter:** the sun is low (5 to 10°) in the six tries, a picture is given in the six, and the four misses are warmer by the sky alone.
- **Nano gives links that lead nowhere:** `sandbox:/mnt/data/…` for two vases of three. The files are good and are on the disk, at `C:\mnt\data`, where a person would not look for them.
- **Good by the rule, and weak:** in one of Nano's three autumns the date stayed on 1 July: at 18:00 the sun is still at 36°, and the picture does not say late afternoon.
- **The birches are planted now** (five tries of six): the scene has had a ground since 1 January in the evening. Not to be compared with the 1 of 3 of the night before, nor the room with its 0 of 2: a try had 40 steps then, and has 200 now.

**How it was judged.** The program's own state first (`windows_judge.py`); then the pictures and the answers, under random codes ([blind.py](runs/mcp-round/blind.py)), each verdict written before the codes were opened ([card-round.json](runs/nano-night/card-round.json): every try, its verdict and why). The blindness is only partial: the style of an answer gives its model away. Two vases that Qwen4
wrote in `/tmp` were not found by the judge; measured by hand with the same `stl.py`, they are right (the judge looks there since).

**The seconds** are an order of size: this computer worked for others meanwhile. Another program sent 17 short requests to spark-59f9 from 05:19:10 to 05:19:48, on the end of Qwen4's third w5 (59 s) and on its third w6 (7 s, as the two others); right and wrong do not change by it.

**Not measured:** Muse Glimmer on these; a chat of Open WebUI itself; our words in Unreal's box with these two.

# Strata 0.2.49: its three models, and room left for other programs (RTX PRO 6000 held to a small card's size, the farm closed, 2027-01-01 23:31 to 2027-01-02 02:30, by night)

**Why:** farm-v0.0.75 serves Mistral 5 Nano and Muse Glimmer 1.5 beside Qwen4, and *Leave room for other programs* needs a Strata whose three engines take the same order. **What:** Strata 0.2.49 as this farm's own setup installs it
(its launcher and its three engines, all 0.1.101), a real `lol up`, the panel's own requests, pictures on, thinking off. **May the farm move to it? Yes:** Qwen4 is as fast and as right as with 0.2.48, and nothing of a chat
reaches the disk with any of the three. Scripts: `docs/spike/runs/closed-farm/` (`strata.mjs`, `strata-disk.mjs`, `strata-plan.mjs`). The raw logs are not in the repository.

**How far these figures go.** The card is a big one that Strata is told to leave mostly free. That shows how much the card gives, and it is **kinder than a real small one for the speed:** the owner's RTX 4080 SUPER wrote about 120 tokens a second where
this one, held to 12 GB, wrote 151 to 180. The speeds marked *quiet* were taken with nearly nothing else at work on the computer (the others' use of the processor was written down every 5 seconds: 0.4 to 1.5 cores of it).

## The three models

A new text of about 4,000 tokens, then two follow-ups (`class-bench.mjs`), two to four runs each. 32,768 tokens each.

| The card held to | People at once | | Qwen4 35B-A3B | Mistral 5 Nano | Muse Glimmer 1.5 30B |
|---|---|---|---|---|---|
| 24 GB | 1 | tokens a second | | 67 to 84 | 42 |
| | | first word | | 0.9 to 1.1 s | 0.7 to 0.9 s |
| | 4 | tokens a second, a new text, then under way | | 32 to 35, 62 to 70 | |
| 16 GB | 1 | tokens a second | 186 to 241 (quiet) | 68 to 82 (128k, quiet) | 39 (quiet) |
| | | first word | 1.2 to 1.5 s | 1.1 to 1.5 s | 0.7 s |
| 12 GB | 1 | tokens a second | | 29 to 41 | 34 (16 GB with 4 left, quiet) |
| | | first word | | 1.3 s | **7.5 s** |
| | 4 | tokens a second, a new text, then under way | | 11 to 16, 18 to 21 | **3 to 4, 5 to 8** |
| | | the last one's first word | | 5.2 s | **59 to 67 s** |
| 8 GB | 1 | tokens a second | 56 to 61 (quiet) | 15 to 30 | a short question: **37 s** in all |
| | | first word | | 5.2 to 5.7 s | |
| | 4, Nano 2 | tokens a second, a new text, then under way | 12 to 13, 17 to 20 (quiet) | 8 to 27 | not tried |
| | | the last one's first word | 14 s (quiet) | 10.6 s | |
| A picture, the first time | | | 5 s on 16 GB, 8 to 11 on 12 and 8 | 4 s on 24 GB, 25 on 12, 31 on 8 | 5 s on 24 GB, 13 to 19 on 12, 43 on 8 |
| The 28 questions | | | 28 | 27 | 27 |
| French words refused, per 1,000, in 24 texts | | | not asked again | 2.0 | 1.8 |
| The card, held | | | its part | 18.9 GB of 24, 12.7 of 16, 8.4 of 12, 4.7 of 8 | 20.4 of 24, 12.5 of 16, 10.3 of 12, 6.4 of 8 |
| The computer's memory | | | 33 to 42 GB (2026-12-30) | 34 to 36 GB, and 40 to 53 counted against Windows' limit | 3 to 9 GB, and 14 to 24 counted |

- **Glimmer is fine on 16 GB, slow to start on 12, too slow on 8.** What the card cannot hold is worked out by the processor. Set for four people on 12 GB, one person alone had 7 to 10 tokens a second and waited 10 to 11.5 s, while other work used the processor: how much of that is the setting and how much the other work was not taken apart.
  The panel gives these figures beside the model, and refuses nothing.
- **Eight people on 24 GB with Glimmer:** 18.5 to 19.5 tokens a second on a new text, 29 under way, the last first word after 6.8 s. **Eight on 12 GB with Qwen4:** 9 to 10, then 12 to 14, the last first word after 13.6 s.
- **0.2.49 beside 0.2.48, Qwen4 on 8 GB, quiet:** one person 56 to 61 against 57 to 64 tokens a second; four, 12.5 to 13.5 against 13.2 to 13.5 on a new text, 17.5 to 20 against 16.6 to 19 under way; the last first word 14 s in both.
- **A form asked in JSON** (72 yes/no questions, `runs/forced-forms/`): the farm's gate changes nothing there for Strata. Asked not to think: **Glimmer 69 of 72** with `json_schema`, the same item missed three times, and 72 with the form in words; **Nano 61 of 72** both ways. With thinking left to the model and `json_object`, **72 of 72 for both**, in 10 s for Glimmer and 2 for Nano. So it is not the fault of Basalt's 0.10, where Glimmer had 40: what Nano misses here, it misses for want of a thought, and with Strata it obeys when asked for none (with Basalt it always writes one). LOL Computer's *Filter* and *Condition* let the model think for such a question, so they are not touched. The lists, made without a thought: 6 of 6 each time.
- **Found by this run and corrected:** neither Nano nor Glimmer could start (an option the launcher doesn't have), and Glimmer took 16.3 GB of a card held to 12. Glimmer's figures on 12 and 8 GB are those of after.

## Nothing of a chat on the disk

`strata-disk.mjs`: a load large enough to push conversations out of the engine's memory, with an odd word in each; then every file under Strata's folder read for those words, four times: after the load, after 35 quiet seconds, after the engine is killed, after the farm's stop.

| | Without the farm's switch | With it, the words found | With it, what its engine wrote in all |
|---|---|---|---|
| **Qwen4** | 1,612 MB, 9 conversations | none | 0.1 MB |
| **Nano** | 375 MB, in `tmp\nck*.tmp` | none, in 4,247 files | 0.0 MB |
| **Glimmer** | not run: its engine says its way to the disk is open (`spill=1`), and the farm stops it there | none, in 4,315 files | 0.0 MB |

- **The guard holds with each:** started without its switch, the farm stops Strata and says why. One file was held by Strata and could not be read while it served (its launcher's own state); it was read after the stop.
- **Pictures.** Nothing made from a picture stays on the disk. Qwen4's reader keeps a file of numbers in its folder while it serves, gone at the stop. With Nano and Glimmer the picture itself is in a file while it is read, and one left there by a kill is removed by the farm's stop.
  **In the computer's memory, Nano and Glimmer keep what they made from the last pictures until Strata stops** (by their source, Nano 16 pictures and 128 MB at the most, Glimmer 512 MB), so the same picture is answered faster the second time (Nano on 12 GB: 27 s, then 5).
- **Strata tried `github.com`** at a start, as before; the farm gives it no way out.

## Room left for other programs

Quiet, a card held to 16 GB, one person (a new text, then under way): four runs each, two for Glimmer.

| Left to other programs | Qwen4, 32k for two people | Qwen4, 512k for one | Nano, 128k for one | Glimmer, 32k for two |
|---|---|---|---|---|
| nothing asked | 186 to 241 tokens a second | 188 to 231 | 68 to 82 | 39 |
| **4 GB** | 122 to 152 | 106 to 146 | 57 to 71 | 34 to 35 |
| **6 GB** | 82 to 103 | 85 to 105 | not tried | not tried |

- **The promise holds:** what was asked stayed free in every run, while the model read and answered. At the least, with 4 GB asked: 6.9 and 5.3 GB with Qwen4, 7.3 with Nano, 5.6 with Glimmer; with 6 asked, 9.0 and 8.7. Another program then took 4 or 6 GB of the card while Strata answered: both fitted in the 16.
- **The price:** with 4 GB left, Qwen4 writes at about 60 % of its speed, with 6 GB at 43 %; Nano at about 85 % with 4, Glimmer at 88 %. The first word of a new text comes about as soon with Qwen4 and Nano, 1.0 to 1.8 s. **With Glimmer it takes 7.5 s instead of 0.7.**
- **Two people at once on Qwen4:** 76 to 102 tokens a second each, then 46 to 61 with 4 GB left, 31 to 41 with 6.
- **A long text may borrow from that room** for the seconds it is read: its engine counts the real card's free memory there. On a text of 98,944 tokens it stayed inside the promise, and the answer took 7.6 s in all with nothing left, 9.2 with 4 GB, 17.6 with 6 (512k for one person). With nothing left and 512k, the same text took the whole of the 16 GB (16.1). Longer ones were not tried, nor a long text with Nano and a room.

## Inkling-2-Mini in Strata, held to 16 GB: not the lighter model (2027-01-02, 05:45 to 05:57)

Asked by the owner for a card of 16 GB shared with Blender (*"Is there a lighter model available in strata good a tool calling and mcps ?"*). SQ-10 (10.5 GB) with its picture shard and its drafter, Strata 0.2.49, **not in the product**. 32k for two people, one person's speed on four texts:

| Left for other programs | Inkling-2-Mini | Qwen4 (the same night, same settings) | Inkling reads pictures |
|---|---|---|---|
| nothing | 91 to 176 | 186 to 241 | yes, set for one person |
| 4 GB | 79 to 151 | 122 to 152 | **no** |
| 6 GB | 67 to 119 | 82 to 103 | **no** |

- **Its speed has two levels,** about 98 and 175 with nothing left, by the kind of text: Strata's own probe finds its drafter 1.5 times quicker on code and 0.9 on a chat.
- **With a room its engine refuses a picture** (*does not read images yet*): the farm gives the reading of pictures to the processor there, and this engine can't do it. Blender, Twinmotion and Unreal need their pictures, so the round of requests was not asked of it. With the whole card it read one right of two: in the second it refused to copy an address it had read before.
- **28 questions: 25** (code 7 of 10, exact words 7 of 7, tools 11 of 11). Qwen4 has 28, the two others 27.
- **It keeps conversations on the disk,** up to 8 GB, and `--set conversation-cache-gb=0` does not reach its engine: 147 and 56 MB after a few questions. **The farm's own check stopped it at the first start, rightly**; it was let through for this measure only, in a scratch folder.
- **What it has for itself:** 2 GB of the computer's memory, where Qwen4 keeps 33 to 42.
- **So not taken.** To look at again when its engine reads pictures on the processor and keeps nothing on the disk.
- The first try (05:30) had failed on a list of files of ours without its tokenizer. A few requests of another test ran during the whole-card run from 05:50:13 to 05:50:36: its speeds are not used here.

## The update of a farm that serves with the older Strata

A folder made by farm-v0.0.74's own code (Strata's launcher 0.1.98, its engine 0.1.97; set up, served, 512k for one person), then this farm's code started in it.

- **Nothing is touched, and nothing asked of the internet:** it served 59 s after the start, with its own settings and the same file. *Leave room* works with that older Strata too (15.4 GB held, then 11.3 with 4 left).
- **A download while it serves is refused,** with the reason. With another engine serving and no internet, the download fails, nothing is lost, and the older Strata serves again.
- **From another engine,** *Download* on Glimmer brought the program and Qwen4's engine to 0.1.101 in 67 s (the archives and the model were on this computer already); then Qwen4 served in 73 s, and Glimmer in 33. Each answered 17 × 23 right.
- **Going back to farm-v0.0.74** was read, not run: that farm refuses a file with a name it doesn't know (the room, another model), and would start the newer Strata without the switch for its disk. So *Remove Strata* first ([farm/README.md](../../farm/README.md)).

**Not tried:** a real small card with any of this; a computer with 64 GB of memory; two cards; an hour of use; Blender or Unreal at work beside it, rather than a program that only takes its memory.
