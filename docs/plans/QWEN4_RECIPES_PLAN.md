# QWEN4_RECIPES_PLAN: test Qwen4, then adapt every recipe that names a model to it

**Status: the how of the owner's priority of 2026-12-14** (the chat, 11:48: *"our priority will be to test qwen4 and
adapt our recipes to it"*; DECISIONS). Written by day 2026-12-14 by session n° 33. A step that changes code is built
once its measurement below holds, by the rule the step names; nothing here changes the prime directive or the privacy
boundary. Client-side steps wait for the v0.2.29 tag (the test build must stay the one T13 runs).

## What is known (QWEN4_2026-12-04, Ollama v0.40.21 on the PRO 6000, the farm stopped)

`qwen4:35b-a3b` (Q4_K_M, 36 GB): the gate 27/28 thinking off and on (a fifth of Qwen3.6's thinking), **the coding
agent 15/15** (Qwen3.6 10/15 the same morning), French 5/5 with one slip of two Chinese characters in 867 words, a
picture read right, the whole 1M window for each of 2 seats in 66 GB, 108 tok/s alone, 60 each for two. Not measured:
the class (vLLM has no release that serves it: v0.36.0 will), the skills added since (`threejs`, `slides`,
`computer-box`, `devices`), the Computer's templates, Classify, Open WebUI with documents.

**Its weights are here:** this Claude Code session's `scratchpad/qwen4/ollama-models` (35 GB of blobs, the 12-04 pull),
and the FP8 checkpoint for vLLM in WSL (`~/lol-models-scratch/qwen4-35b-a3b-fp8`, 57 GB). No download.

## Step 1: measure on Ollama, a night, the Farm app stopped (DECISIONS 2026-12-02: start and stop only, running again by morning)

A scratch Ollama v0.40.21 (`d1214/ollama-copy`) on 11500 with the Qwen4 models folder, a scratch farm in front with
Classify and document reading on (the reader's `gemma4:12b` is the one pull, about 8 GB, at night). Each result goes to
RESULTS ▸ *Qwen4 on Ollama* with Qwen3.6's figure beside it:
1. r1's 14 real-farm scenarios (the chat, Stop, pictures, the fan, Think all, Classify, the templates, Creative coding,
   the PDF): the Computer's recipes on Qwen4.
2. Open WebUI through a client: the release check's chat and PDF, or the rehearsal's `--bursts` with `--farm` on this
   scratch farm (2 seats).
3. The coding agent's five tasks × 3 with all eight skills, and the skills' own benches (`t10`–`t24`; not the boards'
   `t25`–`t26`, out of focus): LOL Vibe's recipes on Qwen4.
4. French (`fr_probe.py`) again, and the long-text check.

*Done when:* each line has its number, or says why it has none.

## Step 2: the recipes, each changed only when its number says so

| Recipe | Where | Changes when |
|---|---|---|
| The capacity catalog | `farm/src/capacity/catalog.json` (no Qwen4 among its 41) via `docs/spike/explorer/build_catalog.py` | Step 1 gives its gate and agent scores: the entry, so the capacity page and the presets can pick it |
| The presets' proven models | `farm/src/presets.js` `AGENT_PROVEN` (Qwen3.6 11/15, Gemma 4 26B 12/15) | its 15/15 holds with the eight skills: Qwen4 joins, its text the measured score |
| Classify on the farm's model | `farm/src/pysvc/classify_server.py` `VLLM_MODELS` (`qwen3.6`, `qwen3.8`) | on vLLM only, once its decision endpoint is measured on Qwen4 against Laya (CLASSIFY_VLLM_PLAN's set) |
| vLLM's library entry | `farm/src/config.js` `VLLM_LIBRARY`, `farm/src/vllm.js` `familyArgs` | vLLM v0.36.0: the recipe's flags (QWEN4 ▸ *vLLM's recipe on 2026-12-14*), its seats measured (the runbook) |
| Pictures | `farm/src/litellm.js` `VISION_MODEL_RX` | only if Ollama's `/api/show` does not say `vision` for it (`learnVision` reads that first) |
| LOL Vibe's model profile | `shell/renderer/chat/projects/models.mjs` (no Qwen4 row: it asks the farm's reply limit) | after the tag: a row once step 1 shows its edits and the room a page needs |
| The Computer's thinking rules | `shell/renderer/chat/core/types.mjs` `DEFAULT_THINK`, `THINKING_TASKS`; the Condition's budget | after the tag, only if step 1's templates fail on Qwen4 where Qwen3.6 passes |

*Done when:* each row is changed with its test, or says *unchanged: <its number>*.

## Step 3: on vLLM (the day v0.36.0 is out)

The runbook in [QWEN4_2026-12-04](../research/QWEN4_2026-12-04.md): a trial root, the class sweep to 64 people at 64k
and 128k, the gate, the coding agent, French, with and without the NVFP4 draft head. Then a plan for Qwen4 as the PRO
6000's default, for the owner's yes.
