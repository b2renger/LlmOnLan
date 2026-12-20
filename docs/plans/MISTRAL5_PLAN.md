# MISTRAL5_PLAN: test Mistral 5 Nano as soon as it runs, with the Sparks as the playground

**Status: approved by the owner, 2026-12-18** (the chat, 12:12): *"Ok we need to be active about this to be able to
test as soon as possible, basalt is fast and promising we won't put everything into it, but it may be a good
playground."* What Mistral 5 is and where it runs: [MISTRAL5_2026-12-18](../research/MISTRAL5_2026-12-18.md).

Nothing here changes a farm's default, the farm's code or the client. Each step is a measurement in a session folder
(`~/lol-session-mistral5` on a Spark, the session's scratch on the PRO 6000), over SSH under SPARK_SSH's rules: the
owner's word above is the yes for these test runs on the Sparks (a download, a build in that folder, a model loaded
beside the Spark's farm). A change of default, a farm library entry or a pin bump comes back as its own question.

## Why the Sparks

By day the PRO 6000 serves people and has ~38 GB free beside Basalt: Nano's MXFP4 (60 GB) does not fit there before a
night. A Spark has 128 GB of shared memory, SSH since 2026-12-18, and Basalt set up by T14 part B the same day.

## Steps

**Where it stands (2026-12-19 04:09):** steps 1–4 done. **On spark-2cb5** (Basalt v0.9.0 since 02:12, through its
farm): 28/28 at low and high, one person 48.7 tok/s, four 22.6 each, **the coding agent 45/45** (48 s a task); its farm
serves it to the owner (1 seat). **On the RTX PRO 6000** (Basalt v0.9.0 windows-x64, the Farm app closed 03:48–04:08):
28/28 at both efforts, **one person 255 tok/s** (Qwen4 on Basalt there: 435), 16 at once 34 each (the 16 slots given: the
ceiling not measured), the agent **44/45** at 12.4 s a task (Qwen4 on Basalt: 43/45 at 6.4 s: a tie, Qwen4 twice as fast).
llama.cpp (b13467+) serves it too (21.6 tok/s on the Spark). **Step 5 is next: the question for the owner** (below), with
these numbers. DEVLOG and RESULTS, 2026-12-18 and 2026-12-19.

**After the coding lab (2026-12-20, Basalt v0.10.0; the report:
[CODING_LAB_REPORT](../research/CODING_LAB_REPORT_2026-12-20.md)):** beside Qwen4 and Muse Glimmer 1.5 on the same
card and the same scripts, Nano is **neither the class model nor the lab's**. For a class on the PRO 6000 it gives 32
people 22 tokens a second each where Qwen4 gives 49, and it wants 32 seats, not 64 (one person alone: 250 tok/s with
32 seats, 155 with 64). For coding it passes what Glimmer passes (the lab tier 18/18 through a tool that runs code,
the projects 5/6) at two to three times Glimmer's time (60 s a lab task against 24 s; 374 s a project against 120 s).
Where it leads: French (5 answers of 5 clean, where Qwen4 let two Chinese characters into one) and Blender (48/48).
On a Spark it serves 2 to 4 people by the class rule (Qwen4: 8 to 16). For step 5's question the session
recommends *neither*: Nano stays the Sparks' playground, no farm entry. The owner decides; that is also the default.

**For a farm entry later (a plan, not now):** the farm's `basaltArgs` passes `--ple-io` to every pack, and v0.9.0
still declares it for Qwen4, DeepSeek and Hy4 only (`data/flags.toml` line 52, read 2026-12-19): a Nano pack started by
the farm would be refused at start until `--ple-io` goes only to a pack that takes it. `--max-running`: v0.9.0 takes it
for mistral5 (its exception list is ERNIE and GLM now, line 211). `vision` per pack.

1. **Now: the model and an engine that reads it, on spark-2cb5.**
   - ggml-org's GGUF, `NemoChonk-Nano-95B-A7B-Preview-MXFP4.gguf` (59.9 GB, the original MXFP4 experts, its MTP head)
     and `mmproj-…-BF16.gguf` (3.4 GB), each checked against the Hub's sha256.
   - llama.cpp built from `master` at or after #35052 (Nano and Flash #35028, MTP #35052, merged 2026-12-17/18; no
     release had them yet), CUDA for sm_121, `llama-server` only, in the session folder. Nothing system-wide.
2. **The first measurement** (llama-server on a scratch port, loopback, the Spark's farm untouched): one chat and one
   in French, a picture, reasoning effort low and high, the gate's 28 (thinking off and on), speed at 1/2/4/8 people
   with and without MTP, memory used; the coding agent's five tasks × 9 with the eight skills (against Qwen4's 43/45).
   RESULTS gets its section beside Qwen4's.
3. **Basalt, the playground** (the owner's word): its author's PR #3023 (*models: Mistral 5 Nano*) is work in progress
   (chat, reasoning, tools, prompt cache, MXFP4 experts across VRAM and RAM, MTP, 256K on one RTX 5090). When it lands
   in a release or a test pre-release: its pack on a Spark where Basalt is set up, the same measurement. Until then,
   a build of the PR branch only if step 2 says Nano is worth it (Basalt builds with CMake and Ninja on Linux).
4. **The PRO 6000, at night** (the Farm app closed by the night rule): the same rows on the farm's own card, with the
   first llama.cpp release that has Nano, or Basalt's. **2026-12-18 16:02:** a build of `master` in WSL for sm_120 is
   not possible as WSL stands (GCC 15.2 and its C library headers against CUDA 13.0's: DEVLOG), so this step waits
   for a llama.cpp release (its Windows CUDA zip) or Basalt's Nano. The 60 GB GGUF still to bring here (this PC's link
   is 100 Mbps: ~85 min from spark-2cb5 over the LAN, filling the farm's link meanwhile, so at a quiet hour).
5. **Then a question for the owner,** with the numbers: Nano in the farm's library (llama.cpp, Basalt), a default on
   the Sparks or the PRO 6000, or neither. The license's *Model as a Service* clause goes with it.

## Watch, each session and each daily check

llama.cpp's releases (the first with #35028 and #35052), Basalt's releases and PR #3023, mainline vLLM, Ollama
(its MLX PR #20649 is Mac only), Mistral's fork's notes on sm_120/sm_121, Unsloth's guide when it comes.
