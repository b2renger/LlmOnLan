# QWEN4_RECIPES_PLAN: test Qwen4, then adapt every recipe that names a model to it

**Status: the how of the owner's priority of 2026-12-14** (the chat, 11:48: *"our priority will be to test qwen4 and
adapt our recipes to it"*; DECISIONS). Written by day 2026-12-14 by session n° 33. A step that changes code is built
once its measurement below holds, by the rule the step names; nothing here changes the prime directive or the privacy
boundary. Client-side steps waited for the v0.2.29 tag (released 2026-12-17); LOL Vibe's Qwen4 row is built, released in v0.2.31.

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

**Done, night n° 34 (2026-12-15)** (RESULTS ▸ *Qwen4 on Ollama: the recipes' check*). The reader was Qwen4 itself (on
Ollama the farm reads with its served vision default), so nothing was pulled.
1. r1: **12 passed, 1 failed** (Think all: the switch reaches Qwen4, but it thinks 20–40 tokens on the scenario's
   question, under its 30-token margin), 1 skipped by design.
2. Open WebUI (the released v0.2.28 sidecar): 2 clients ready, both first chats answered; two people at once through
   Open WebUI both answered (first token 0.15 s, 94–114 words/s each).
3. The coding agent **43/45** (5 × 9; Qwen3.6 33/45); the skills' benches **35/39**, the four failures *max-tokens*
   (t16, t22: Qwen4 thinks past 24,576 before one big write; at 32,768, what the client sends it, t16 3/3, t22 2/3);
   pages from a picture t6–t9
   **12/12**, the scenes t10–t11 check 6/6, clean 4/6.
4. French 5/5 with one slip (*préposition引入*); long text ~55k **19/20**.

## Step 2: the recipes, each changed only when its number says so

| Recipe | Where | Changes when |
|---|---|---|
| The capacity catalog | `farm/src/capacity/catalog.json` (no Qwen4 among its 31) via `docs/spike/explorer/build_catalog.py` | Step 1 gives its gate and agent scores: the entry, so the capacity page and the presets can pick it |
| The presets' proven models | `farm/src/presets.js` `AGENT_PROVEN` (Qwen3.6 11/15, Gemma 4 26B 12/15) | its 15/15 holds with the eight skills: Qwen4 joins, its text the measured score |
| Classify on the farm's model | `farm/src/pysvc/classify_server.py` `VLLM_MODELS` (`qwen3.6`, `qwen3.8`) | on vLLM only, once its decision endpoint is measured on Qwen4 against Laya (CLASSIFY_VLLM_PLAN's set) |
| vLLM's library entry | `farm/src/config.js` `VLLM_LIBRARY`, `farm/src/vllm.js` `familyArgs` | vLLM v0.36.0: the recipe's flags (QWEN4 ▸ *vLLM's recipe on 2026-12-14*), its seats measured (the runbook) |
| Pictures | `farm/src/litellm.js` `VISION_MODEL_RX` | only if Ollama's `/api/show` does not say `vision` for it (`learnVision` reads that first) |
| LOL Vibe's model profile | `shell/renderer/chat/projects/models.mjs` (a Qwen4 row since 2026-12-19: good at edits, 32,768 a step) | after the tag: a row once step 1 shows its edits and the room a page needs (**done**, night n° 39) |
| The Computer's thinking rules | `shell/renderer/chat/core/types.mjs` `DEFAULT_THINK`, `THINKING_TASKS`; the Condition's budget | after the tag, only if step 1's templates fail on Qwen4 where Qwen3.6 passes |

*Done when:* each row is changed with its test, or says *unchanged: <its number>*.

**Where each row stands, night n° 34 (2026-12-15):**
- **The capacity catalog: changed.** Qwen4's entry, the builder's own output inserted as text (its Hugging Face dumps
  are not in the repo, so it cannot rebuild the file). The capacity page's picks are the same on all six cards;
  estimated 23–40 people at 64k on a PRO 6000 (FP8), Qwen3.6 48 measured.
- **The presets' proven models: changed.** `AGENT_PROVEN` names Qwen4 at 43/45. A farm whose served model matches the
  catalog's Qwen4 counts as proven: Ollama's `qwen4:35b-a3b` (a test), and a checkpoint's name on another engine. The
  PRO 6000 still picks among vLLM's list.
- **Classify on the farm's model: unchanged: no vLLM release serves Qwen4** (v0.35.0). On the Ollama farm Laya
  answered r1's two Classify scenarios (5/5; in the news template Laya labelled 24 and the model the other 6).
- **vLLM's library entry: unchanged: v0.35.0** is still the newest release.
- **Pictures: unchanged: `/api/show` says `vision`** (with `tools` and `thinking`), and r1's picture was read.
- **LOL Vibe's model profile: done night n° 39 (2026-12-19), after v0.2.29 and v0.2.30:** `{ re: /^qwen4/i, edits: 'good',
  maxTokens: 32768, measured: '43/45 agent tasks with the eight skills, 2026-12-15' }`, by Ollama's or Basalt's name
  (unit test; `test:chat` 2099/0/1). **Its budget needed no change; a row only for its label, after the tag.** With no row,
  Qwen4 gets the farm's reply limit, 32,768 a step on a 64k seat (`profileFor`, `agentMaxTokens`), where t16 passed
  3/3 and t22 2/3, slowly (t16 181–500 s). At 24,576 (Qwen3.6's row, which the bench used first) both cut 2 of 3. A
  row would add *good at editing code* (43/45) and its measured line; lowering its thinking for a whole-file write is
  not measured.
- **The Computer's thinking rules: unchanged: the templates ran to their end on Qwen4** (3 of 3, Creative coding 3/3).
  Think all's scenario cannot see Qwen4's short thinking; the scenario, not the rule, is what to look at.

## Step 3: on vLLM (the day v0.36.0 is out)

The runbook in [QWEN4_2026-12-04](../research/QWEN4_2026-12-04.md): a trial root, the class sweep to 64 people at 64k
and 128k, the gate, the coding agent, French, with and without the NVFP4 draft head. Then a plan for Qwen4 as the PRO
6000's default, for the owner's yes.
