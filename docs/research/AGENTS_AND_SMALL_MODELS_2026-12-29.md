# Agents and small models: Pi, Neutrino-2, Superintelligence-1, Inkling, Strata, autobahn (2026-12-29)

The owner asked *"what do you think in our context, if it could be usefull and what we could borrow"* (18:29), then
corrected my first answer (19:46): small models may be **helpers with one job**. Feeds
[HELPER_MODELS_PLAN](../plans/HELPER_MODELS_PLAN.md) and [PI_TRIAL_PLAN](../plans/PI_TRIAL_PLAN.md). Everything below was
**read** on the projects' own pages; **nothing was run**. A figure is its author's.

## Pi: an agent to drive from a program

[earendil-works/pi](https://github.com/earendil-works/pi), MIT, 1.12.0. Node 22.19 or later; 153 MB with what it needs.
- Any server that speaks OpenAI's API. `--mode rpc` or `json`, one-shot `-p`, `--offline`, `--agent-dir`, `--no-session`,
  a list of allowed tools, tool servers (MCP), skills, extensions in TypeScript.
- **No permission system**, said on its own security page. An extension can refuse a tool call.
- Downloaded today (npm, no install scripts), in the scratch folder. Not started.

## Neutrino-2: a real candidate as a helper

[FermionResearch/Neutrino-2](https://www.modelscope.cn/models/FermionResearch/Neutrino-2), 2026-12-23.
- 26.4 billion parameters in **4.80 GB**, made from Inkling-2-Mini. Text only: the part that reads pictures is gone.
- NVIDIA cards from 6 GB, Apple silicon, Vulkan, or the processor. It serves OpenAI's API.
- Its card: 102 tokens a second on a MacBook Air M5; calling tools 78 % (BFCL); following instructions 90 % (IFEval);
  French among its languages.
- **The engine is a closed program.** Licence of its own: free for students, teachers and schools, for education; it may be
  passed on with its licence and *"Powered by Neutrino, Fermion Research"*. Its agent, Collider, is Apache.
- For us: a helper on a student's laptop, or LlmOnLan at home. Not the class's model.

## Superintelligence-1: tiny, open, and not an agent yet

[plasmova/Superintelligence-1](https://huggingface.co/plasmova/Superintelligence-1), 2026-12-25.
- **72.9 million** parameters, Apache-2.0, **English only**, 2,048 tokens at once, a special version of llama.cpp.
- Its card: 19 % on school maths (GSM8K); 27 % (ARC-Challenge) and 51 % (WinoGrande), both near chance. It says it is not a
  *"strict JSON-schema agent"*.
- For us: too weak as it is, in French above all. **As a base to train for one narrow job** it is interesting, since it runs
  on any laptop.

## Inkling-2-Mini: the open model under Neutrino-2

Thinking Machines, Apache-2.0, 26.4 billion (3.4 active), about 20 GB, **reads pictures**. Read in November
([INKLING_2_MINI](INKLING_2_MINI_2026-11-23.md)); its place in the plans is unchanged. If we ever make our own helper, this
is the base to start from.

## Strata: for later, "LlmOnLan at home"

[Niko1221/Strata](https://github.com/Niko1221/Strata), MIT. One person on one PC: at most 8 requests at once (24 to 51 tokens a
second each on three older cards). Its Qwen4 starts on a 6 GB card, by keeping part of the model in the computer's memory.
- **The owner's answer: recorded, *"it could replace ollama at some point"*.**
- What would have to be true first, against Ollama on our own bench: the same answers, people at once on a small farm,
  pictures, Mac and Linux, and an unattended start and stop. Not measured.
- For a class it can't replace Basalt: 8 at once, not 30.

**Read again on 2026-12-30** (v0.2.46, 12-29; its README, `docs/QWEN4_35B.md`, `BATCHING.md`, `SAFETY.md`). Still nothing run. Its author's figures:
- **Its own Qwen4 packs:** Compact 11.49 GB (for a 12 GB card), Balanced 22.64, Ultra 28.08; each starts on a 6 GB card or a Mac with 16 GB. **Each also needs a
  second file**, a table of 11.52 GB that stays in the computer's memory or on its disk: so about 23 GB on disk for Compact, 24 with pictures. Ollama's
  Qwen4, which we have, is 36 GB. What so small a pack costs in quality: not measured by us.
- **People at once, on one RTX 4090:** four chats at 80 tokens a second each; the card held to 12 GB: four at 42. One at a time unless asked
  for more, 8 at most.
- **Pictures** in any chat; OpenAI's and Anthropic's interfaces; Windows, Linux and Mac; NVIDIA, AMD, Intel, Apple and the DGX Spark.
- **Privacy, by its own page:** no telemetry; it listens on this computer only; another device needs a key. Its coding agent is the DeepSeek
  Harness, the one LOL Vibe uses.

**Measured the same day against Ollama, on our own bench** ([RESULTS](../spike/RESULTS.md) ▸ *Strata against Ollama*). Its *Balanced* file answers as well as Ollama's Qwen4 (27 of 28 questions against 28, the same French) and
writes 2.5 to 5 times faster on a card held to 8, 12 or 24 GB: 80 tokens a second on 8 GB where Ollama gives 30. The price is ordinary memory, 33 to 42 GB. Its *Compact* file is as fast but makes five times more French
slips: not for our students. For a class it doesn't replace Basalt.
**My opinion:** the right engine for *LlmOnLan at home* on a good PC (64 GB of memory, a card of 8 GB or more), and not for the farm. Before a plan: the same two runs on one real student's computer.

## autobahn: the idea, not the engine

[tebjan/autobahn](https://github.com/tebjan/autobahn): alpha, a closed engine, no licence, speeds with no method. The idea the
owner keeps: *"scans your machine, picks the best models it can run and downloads everything"*.
- **We have most of it on the farm:** `farm/src/systemInfo.js` `detectHardware` (card, memory, processors), the estimator and
  the recommendation (`farm/src/capacity/scenarios.js` `recommend`), shown first in the panel.
- **Missing:** the Farm app's first setup downloads one fixed model whatever the machine (`gemma4:26b`, about 19 GB:
  `farm-app/src/main/installer.ts:35`), and the client never looks at its own computer.
- So: a small plan when the owner wants it (*the first setup chooses the model for this machine*), and the same scan is the
  first screen of LlmOnLan at home.
