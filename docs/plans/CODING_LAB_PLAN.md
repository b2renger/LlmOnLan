# CODING_LAB_PLAN: a near-frontier model for the coding lab, and classes of 30 still served

**Status: approved by the owner, 2026-12-19** (the chat, 20:15), for steps 1 to 5: *"yes write the near-frontier coding
lab plan; You can run continuously to work on all this, you need to commit, document, and test … You can extend the
coding bench. We need to test nano, qwen4, glimmer1.5 on the A6000 pro and on the sparks. We need to test deepseek on
the A6000. I would like a report on all those tasks which should have a tl;dr."* Steps 6 and 7 change the farm or
the client and are **proposed**: each comes back as its own question.

Nothing in steps 1 to 5 changes a farm's default, the farm's code or the client. Every run is a measurement from a
session folder (the session's scratch on the PRO 6000, `~/lol-session-lab` on a Spark, `F:\lol-coding-lab` for the
one model too large for the scratch disk), with the PRO 6000's farm closed by the weekend rule and the Sparks over
SSH on the owner's yes of 20:25.

## The aim, in the owner's words (DECISIONS 2026-12-19)

- *"I am looking to run a near frontier model for local coding … I have a lab and I would like to test local coding
  to the better level we can to compare to claude. But I also need to keep the possibility to serve smaller models to
  people for basic research and coding."*
- *"Remember we are a design school, we want to server small groups of users or a class of 30 at least, through LRM
  and AI assisted coding in specifics domain. We also like tool calling and blender mcp."*

So two services, judged differently:

| | The class | The lab |
|---|---|---|
| Who | 30 people at once, at least; small groups the rest of the time | one to four people, coding for hours |
| What counts | every person's first word in 5 s and 15 tok/s (the class rule), pictures read, French, tool calls, Blender through MCP | how far the coding agent gets on hard tasks, against Claude Code on the same tasks; speed second |
| Models | Qwen4-35B-A3B (today's), Mistral 5 Nano, Muse Glimmer 1.5 | DeepSeek-V4.1-Flash first; the strongest of the class models as the baseline |

## The three machines (what was known on 2026-12-19, before the runs)

- **The RTX PRO 6000 (96 GB card, 125 GB of RAM)** is the best box for both services: 48 seats measured with Qwen4 on
  Basalt (night n° 35), and the only one where Basalt can keep a 250 GB-class model's most-used experts on a fast
  card with the rest in RAM (Basalt's own numbers for DeepSeek: 62–65 tok/s on a weaker two-card PC). So the question
  is how it shares its time, not which box does what.
- **The two Sparks (128 GB each, shared with the system)** serve a model of the class size to a few people each, and
  keep people served while the PRO 6000 is the lab's.
- **Linking the Sparks** (one QSFP cable, 200 Gb/s, Ethernet: NVIDIA's pages name no NVLink between two units) adds a
  private network, not a bigger computer. Basalt does not span machines; vLLM and llama.cpp's RPC mode do. A model
  split over the cable waits on 25 GB/s where one Spark's memory gives 273 GB/s. Worth one measurement, after the
  rest (step 5).

## The measures

Each model gets the same ones, with the same scripts, the engine reached directly on loopback (through an SSH tunnel
for a Spark), the machine's farm closed or idle:

1. **The look**: a French answer for a class, a tool call, two pictures with known content.
2. **The gate's 28** (`spike_bench.py quality`), at low and at high reasoning effort.
3. **Speed for a class** (`spike_bench.py bench --profile chat`, ~4k-token prompts): 1, 2, 4, 8, 16, 32, 48 and 64
   people at once on the PRO 6000 (64 slots), 1 to 16 on a Spark; the class rule (first word p95 under 5 s, 15 tok/s
   at the 10th percentile) says how many pass.
4. **The coding agent, five tasks × 9** (`ide/run.js`, LOL Vibe's own agent with the eight skills).
5. **The 21 design tasks** the bench already holds (`t6`–`t26`: a page from a picture, three.js scenes, shaders,
   slides and a poster in French and English, a debug panel on a big page, boxes for the Computer, an Arduino and an
   ESP32), once each, pictures declared.
6. **The Blender bench** (new, [docs/spike/blender](../spike/blender/README.md)): eleven requests driven through
   Blender Lab's MCP server as the client ships it, into a real background Blender 5.1, each checked in Blender.
7. **The lab tier** (new, step 3): harder coding tasks with hidden tests, where a 30B model fails sometimes, run by
   LOL Vibe's agent and by Claude Code alike.

## Steps

1. **The class models on the PRO 6000**: Mistral 5 Nano, Qwen4 and Muse Glimmer 1.5 on Basalt v0.10.0 (the first
   release that runs all three), measures 1 to 6; Nano and Glimmer on llama.cpp too (Unsloth's GGUFs), the engine a
   farm already manages. *Done when* RESULTS holds one table with the three, and the report says which serves a class
   of 30.
2. **The same three on a Spark**, Basalt v0.10.0 from `~/lol-session-lab`: Nano and Qwen4 on spark-2cb5, Glimmer on
   spark-59f9 beside its farm. *Done when* the table has its Spark columns, and each Spark's farm answers as before.
3. **The bench, extended**: the Blender bench (done 2026-12-19, selftest 11/11), and the lab tier: tasks in
   `docs/spike/ide/tasks` with hidden tests, a reference solution each, the check failing on the seed and passing on
   the reference. *Done when* both run from one command and their READMEs say what they do not measure.
4. **DeepSeek-V4.1-Flash on the PRO 6000**: Basalt's `UD-IQ1_M` pack (260 GB, MIT like the model; in
   `F:\lol-coding-lab`), measures 1, 2, 4, 6 and 7, speed for 1, 2 and 4 people, and French looked at closely (a model
   at 1–2 bits a weight). *Done when* the report says whether it is worth the PRO 6000's evenings, with its numbers
   beside the class models' on the lab tier.
5. **The report**, `docs/research/CODING_LAB_REPORT_2026-12-20.md`: a TL;DR first, then the class, the lab, Blender
   and tool calling, the machines, what was not measured, and the questions. *Done when* the owner can decide from it.
   The Claude Code baseline on the lab tier and the two-Spark measurement are in it if they were run, and named as
   not run otherwise.
6. **Proposed: the PRO 6000 between the class and the lab.** The operator switches the model from the panel today;
   what is missing is a schedule or a one-click "lab hours" (the farm drops to the lab's model, the Sparks carry the
   people, clients are told). A design after the owner's read of the report.
7. **Proposed: a farm entry for each model that earns it** (Basalt's setup knows one pack, Qwen4's; Nano and Glimmer
   need theirs, and Nano needs the farm not to pass `--ple-io`). After the owner's choice of models.
8. **Proposed (2026-12-20): a tier with room above the local models.** Claude passes nearly every task of the four
   tiers, and so does Glimmer through a tool that runs code: the bench shows where a local model stops, not how far
   Claude goes beyond. The next tier is larger work taken from this repository's own history, each a real commit with
   the tests it added, the contract written from its docs. Candidates, by what each added under `farm/src`: `f5937af`
   (the SVG plugin: 431 lines in 8 files), `ce2818c` (the Basalt engine: 334 in 8), `1d85448` (Basalt's setup: 297 in
   6), `d5fcfdd` (a plugin's progress: 265 in 8); tonight's three contract tasks are 50 to 70 lines each. Each is
   hours of a local model and several dollars of Claude Opus a run, so it is a question first: how many Claude runs,
   and how many of the PRO 6000's hours.

## Where it stands

**2026-12-20 10:45: steps 1 to 5 are done**, each in [the report](../research/CODING_LAB_REPORT_2026-12-20.md) and, for
how its numbers were taken, in [RESULTS](../spike/RESULTS.md) ▸ *The coding lab*:

1. The three class models on the PRO 6000: done (Qwen4 for a class; all three serve 30 once under way).
2. The same on a Spark: done, with the harder tiers once a task; both Sparks' farms answer as before.
3. The bench: the Blender bench grew to 16 requests; the lab tier became four tiers (`ide/LAB_TIER.md`, `t27`–`t40`)
   and `ide/cc-run.js` runs them through Claude Code, on Claude or on a local model.
4. DeepSeek-V4.1-Flash on the PRO 6000: done. It passes every tier through a tool that runs code and does not earn
   the card against Glimmer on these tasks (Glimmer: a third to a sixth of the time for the same passes); a larger
   tier would say more (step 8).
5. The report: written, with Claude Sonnet's and Opus's baselines on every tier (83.70 $). The two Sparks linked
   were not measured, and the report says why nothing asks for it.

Added to the plan's measures on the way: a class of 28 chatting while four people code, on one engine and on two.
**Steps 6 to 8 wait on the report's five questions** (§9). The session's reading for step 6, the owner's to
confirm: a class and a few coders share one engine without a switch, so "lab hours" may be a choice of model for a
session and not a schedule to build.

**A new candidate for the lab's coder seat, found by the daily check of 2026-12-20:** NVIDIA's Nemotron-Labs
Cascade-3-30B-A3B (2026-12-18), a coding model of Glimmer's size
([TOOL_UPDATES](../research/TOOL_UPDATES_2026-12-20.md) has what its card says and needs). A session's own work
under the watch's rule (a new model worth it is measured within days): the lab's tiers on llama.cpp, once a GGUF
from Unsloth or bartowski exists. Not on vLLM without the owner (it runs the repository's code), and not a model a
farm lists (its card has no word on pictures).

**Set aside by the owner (2026-12-21, 11:06, the chat):** *"for me it has no vision module, and nvidia will release
nemotron4 soon I think"*. Checked the same hour in the repository itself: its `config.json` has no vision part
(`NemotronHForCausalLM`, no key naming pictures) and it ships no image processor file, so it reads text only. It is
**not run on the lab's tiers**, with or without a GGUF; what is watched in its place is Nemotron 4
([TOOL_UPDATES](../research/TOOL_UPDATES_2026-12-21.md)).
