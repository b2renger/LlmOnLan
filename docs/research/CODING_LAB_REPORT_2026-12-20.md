# The coding lab: three machines, four local models, and Claude beside them

**Status: complete, 2026-12-20 12:36.** The runs went from 2026-12-19 20:15 to 2026-12-20 12:14; nothing is still
running. Plan: [CODING_LAB_PLAN](../plans/CODING_LAB_PLAN.md) (the owner, 2026-12-19 20:15). Raw results:
`docs/spike/results/s0219-*`. How each number was taken: [RESULTS](../spike/RESULTS.md) ▸ *The coding lab*.

The question (the owner, 2026-12-19): *"I am looking to run a near frontier model for local coding … to compare to
claude. But I also need to keep the possibility to serve smaller models to people for basic research and coding."* For
a design school: *"small groups of users or a class of 30 at least … AI assisted coding in specifics domain. We also
like tool calling and blender mcp."*

## TL;DR

1. **A class of 30 is served by the RTX PRO 6000 alone, with any of the three class models.** Qwen4-35B-A3B is twice
   as fast as the others: 32 people writing at once get 49 tokens a second each, 64 get 26. Muse Glimmer 1.5 gives 32
   people 24 each, Mistral 5 Nano 22 each. All three read pictures, answer in French and call tools (Qwen4 let two
   Chinese characters into one long French answer of five).
2. **A class and a few coders can share that card, on one model.** With 28 people writing without a pause and four
   people coding on the same engine, the class keeps its speed on Glimmer (23 tokens a second each) and three
   quarters of it on Qwen4 (36). The coders pay: a project takes them about four times as long, and still comes out
   right. **Not on two models at once:** Qwen4 for the class beside Glimmer for the coders loads and works, but the
   class's speed falls by half.
3. **For coding, Muse Glimmer 1.5 is the strongest of the three, and on our tasks it equals Claude Sonnet.** On the
   two-file projects graded on hidden cases it scores 6 of 6 by our agent, where Qwen4 scores 1 of 6. Through a tool that runs its
   code, it solves the lab tier 18/18 in 24 s a task (Claude Sonnet: 18/18 in 30 s; Claude Opus: 18/18 in 87 s). It
   fixed the three real bugs and added the three features of the repo tier by both tools, on the PRO 6000 in under
   four minutes each (Sonnet: 2 to 3 minutes) and on a Spark in 6 to 11.
4. **That sentence has a limit: Claude is at the ceiling of our tasks.** Sonnet and Opus pass nearly everything we
   wrote in a day and a night (Sonnet 38 of 39 runs on the harder tiers, Opus 36 of 36). The bench shows where
   the local models stop; it cannot show how far above them Claude goes on long work in a large code base.
5. **The tool counts as much as the model.** LOL Vibe's agent cannot run the code it writes. The same model, on the
   same tasks, through Claude Code pointed at our own server: Glimmer 15/18 → 18/18, Nano 17/18 → 18/18, Qwen4
   14/18 → 17/18, and Qwen4's projects 1/6 → 5/6. A proposal follows from it: [VIBE_RUN_PLAN](../plans/VIBE_RUN_PLAN.md).
6. **DeepSeek-V4.1-Flash, the near-frontier candidate, runs on the PRO 6000 and passes everything we gave it** through
   a tool that runs code (lab tier 18/18, projects 4/4, the three bugs, the three features), and it is the only model
   with no miss on the lab tier by our own agent, where Glimmer misses one task of the six; its one miss on the
   coding tiers is a project by our agent. **With a tool that runs code, Glimmer passes the same tasks three to six
   times faster**, and DeepSeek needs the whole card (120 tokens a second for one person, 34 each for four; 260 GB on
   a disk). Two models that both pass everything cannot be ranked by this bench (point 4); on what it measures,
   Glimmer is the lab's model on this hardware.
7. **Blender through MCP works with all four**, on the chain the client ships (Blender Lab's server, the add-on, a
   real Blender 5.1): 46 to 48 of 48 requests done and checked in Blender for the three class models, Qwen4 in 2 s a
   request; DeepSeek 32 of 32.
8. **A Spark is a group's machine, not a class's.** With Qwen4 one Spark serves 8 people by the class rule (16 once
   a session is under way); with Nano or Glimmer, 2 to 4, or one or two coders. Keep the two apart: no model here
   gains from linking them.
9. **What we would set up:** the PRO 6000 on Qwen4 for classes, as today; Glimmer 1.5 as the coding model on one
   Spark, for one or two people at a time, and on the PRO 6000 for a lab session (it serves that session's class
   too); the other Spark on Qwen4 for a group. The decisions are the owner's (§9): Glimmer's usage policy (*"not
   intended for individuals under the age of 18"*), whether LOL Vibe's agent may run code, a tier of larger tasks,
   and DeepSeek's 260 GB.

## 1. What was measured

Four models, each served by Basalt v0.10.0 (the first release that runs all four), reached directly on the machine,
the machine's farm closed or idle:

| Model | Pack | Licence | Where |
|---|---|---|---|
| Qwen4-35B-A3B | MXFP8, 62 GB (PRO 6000); NVFP4 (Spark) | Apache-2.0 | PRO 6000, spark-2cb5 |
| Mistral 5 Nano (preview) | MXFP4, 59 GB | see [MISTRAL5_PLAN](../plans/MISTRAL5_PLAN.md) | PRO 6000, spark-2cb5 |
| Muse Glimmer 1.5 30B | NVFP4, 19 GB | Apache-2.0, with a usage policy | PRO 6000, spark-59f9 |
| DeepSeek-V4.1-Flash-1214 | UD-IQ1_M, 260 GB | MIT | PRO 6000 |

Nano and Glimmer were also run on llama.cpp b13507 with Unsloth's GGUFs, the engine a farm already manages (§6).

The measures, the same scripts for every model:

- **The class:** the gate's 28 checks at low and high reasoning effort; speed with 1 to 64 people at once on prompts
  of about 4,000 tokens; French answers, one tool call, two pictures, a 55,000-token text.
- **The coding agent** (`docs/spike/ide`): five tasks × 9, and 21 design tasks once each (a page from a picture,
  three.js scenes, shaders, slides and a poster in French and English, boxes for the Computer, an Arduino, an ESP32).
- **New, the Blender bench** (`docs/spike/blender`): 16 requests in French and English, driven through Blender Lab's
  MCP server into a real Blender, each checked in Blender.
- **New, three harder tiers** (`docs/spike/ide/LAB_TIER.md`), each with hidden tests:
  the **lab tier** (six tasks from a design school's code: an SVG path's bounds, OKLCH colours, pen-plotter G-code, a
  MIDI parser, a tween library's bugs, a splitting simulation); the **project tier** (a turtle-graphics language and a
  spreadsheet engine, each from a written specification, graded on 56 and 40 hidden cases); the **repo tier** (three
  bugs taken from this repository's own history, the fix's test hidden; then, added in the night because Claude
  fixed all three every time, three features of 50 to 70 lines to add to the same code from a written contract,
  checked by the tests the real commit added).
- **Two tools on those tiers:** LOL Vibe's agent as the client ships it (it reads, writes and edits files; it cannot
  run them), and Claude Code headless (it runs `node`), on Claude Sonnet, on Claude Opus, and on the local model
  through Basalt's Anthropic-compatible port.
- **New, a class while people code:** 28 chat sessions and four Claude Code runs at once, on one engine and on two
  engines loaded together on the one card (§2).

## 2. The class: 30 people at once

The class rule: the first word within 5 s for 95 % of people, and 15 tokens a second for 90 %. The bench reports it
twice: **from a cold start** (the whole class presses Enter in the same second on a new 4,000-token prompt) and
**under way** (people write at their own pace, the later rounds).

**RTX PRO 6000, Basalt v0.10.0, 64 seats** (tokens a second for each person; first word p95 cold / under way):

| | alone | 16 at once | 32 at once | 48 | 64 | People by the rule: cold / under way |
|---|---|---|---|---|---|---|
| Qwen4-35B-A3B | 458 | 69 | **49** (5.1 s / 1.2 s) | 34 | 26 | 16 / **64** |
| Muse Glimmer 1.5 | 224 | 41 | **24** (11.1 s / 1.6 s) | 16 | 12 | 16 / **48** |
| Mistral 5 Nano (32 seats) | 250 | 40 | **22** (7.9 s / 2.0 s) | | | 16 / **32** |
| Mistral 5 Nano (64 seats) | 155 | 38 | 21 (8.2 s / 1.3 s) | 15 | 9 | 16 / 32 |

- Qwen4 misses "32 from a cold start" by 0.06 s on the first word, and passes everything else up to 64: it is the
  model for a full room. The whole card gives 1,536 tokens a second with 64 people.
- Glimmer and Nano serve a class of 30 once it is under way, at half Qwen4's speed. A room where everyone sends the
  same long prompt in the same second waits 8 to 11 s for the first word.
- Nano pays for seats it cannot fill: with 64 seats one person alone gets 155 tokens a second, with 32 seats 250,
  and 48 people fail the rule either way. Give it 32.

**What each one answers** (PRO 6000):

| | The gate's 28 (low / high effort) | Five tasks × 9 | 21 design tasks | French (5 answers) | 55,000-token text (20 questions) |
|---|---|---|---|---|---|
| Qwen4-35B-A3B | 28 / 27 | 45/45, 7.9 s | 20/21 | 4 clean; two Chinese characters in the longest | 20 |
| Muse Glimmer 1.5 | 28 / 28 | 45/45, 10.3 s | 21/21 | 5 clean | 20 |
| Mistral 5 Nano | 28 / 28 | 44/45, 12.5 s | 20/21 | 5 clean | 18 |

All three made the tool call asked for, and read the two test pictures. Qwen4's slip is the one seen before on
Ollama (night n° 34): in a long French answer, a word comes out in Chinese (*"6比较"* in a 574-word lesson plan). Nano
and Glimmer did not do it in these five answers; five answers do not make a rate.

**A class chatting while four people code**, on the one card (PRO 6000, 64 seats): four Claude Code runs start the
two projects on the local model, and 20 s later 28 chat sessions send their 4,000-token prompts, each a new one the
moment its answer ends.

| | The class of 28: tokens a second each (median / slowest tenth) | First word p95: all at once / under way | The class rule | The four coders: passes, time (one coder alone) |
|---|---|---|---|---|
| Qwen4-35B-A3B, the class writing for 19 s | 52 / 38 | 4.6 s / 1.2 s | passed, both ways | 2/4 (97 %, 100 %), 380 to 629 s (228 s) |
| Qwen4-35B-A3B, the class writing for 10 minutes (1,680 requests) | 36 / 34 | 4.5 s / 0.8 s | passed, both ways | 4/4 (100 %, 100 %), 954 to 1,386 s (228 s) |
| Muse Glimmer 1.5, the class writing for 40 s | 25 / 23 | 10.1 s / 1.6 s | passed under way | 4/4 (100 %, 100 %), 197 to 263 s (120 s) |
| Muse Glimmer 1.5, the class writing for 6 minutes (560 requests) | 23 / 22 | 10.5 s / 1.2 s | passed under way | 4/4 (100 %, 100 %), 470 to 522 s (120 s) |
| **Two engines on the card:** Qwen4 for the class, Glimmer for the coders, the class writing for 9 minutes (840 requests) | 18 / 16 | 10.5 s / 1.7 s | passed under way, by one token a second | 4/4 (100 %, 100 %), 406 to 479 s (120 s) |

- **The class keeps its speed, or most of it.** On Glimmer the class of 28 got what 32 plain chat sessions get (23
  tokens a second each against 24), for 40 seconds or for six minutes: there a coder is one more seat. On Qwen4 ten
  minutes of four coders cost the class a quarter of its speed (36 each against 49), still more than twice the rule's
  15, with the first word in under a second.
- **The coders pay.** With a class that never pauses, a project takes each of four coders 8 minutes on Glimmer where
  one coder alone takes 2, and 17 minutes on Qwen4 where one alone takes 4. About half of that is the four of them
  sharing the card with each other (four streams get 106 tokens a second each on Glimmer against 224 alone, 177
  against 458 on Qwen4).
- **The same split as everywhere in this report:** Qwen4 serves the class faster and codes less well (two of its
  eight projects missed one and two of the 56 hidden programs); Glimmer's eight projects are all right, in half the
  time.
- **Two engines on the one card work, and are worse than one.** Qwen4 (32 seats) and Glimmer (4 seats) load together
  in 40 s and hold 67 GB of the 96 at their fullest; no request failed and every project came out right. But the
  class on Qwen4 got 18 tokens a second each: half of what Qwen4 gives it when the coders are on Qwen4 too (36), and
  less than Glimmer alone gives the same class with the same coders (23). The coders gained a minute in eight. The
  likely reason, not checked: one engine batches all its streams, two processes take turns on the card. So: one
  model on the card at a time, and the second model on another machine.
- **So, for a class with a few coders on this card:** Glimmer for everyone (the class at 23 tokens a second each,
  the coders' projects right in 8 minutes) or Qwen4 for everyone (the class at 36, the coders' projects in 17 minutes
  and less sure). Not both at once.
- **Read it as a ceiling on the load:** 28 sessions that each send a new 4,000-token prompt the instant the last
  answer ends are a harder class than a real one, where people read and type.

## 3. The lab: coding, against Claude

Passes of all runs, and the median time for a task. *LOL Vibe* is our agent (no way to run code); *Claude Code* is
Anthropic's tool, on Claude or on the local model named. PRO 6000 for the local models; the repo tier's two sets ran
on the Sparks for the three class models (§5), on the PRO 6000 for DeepSeek and Glimmer.

| Model, tool | Lab tier (6 tasks × 3) | Project tier (2 × 3; share of the hidden cases) | Repo tier (3 bugs) | Repo tier, a feature to a contract (3) |
|---|---|---|---|---|
| Claude Opus, Claude Code | 18/18, 87 s | 6/6 (100 %, 100 %), 308 s | 9/9, 165 s | 3/3, 396 s |
| Claude Sonnet, Claude Code | 18/18, 30 s | 5/6 (100 %, 98 %), 128 s | 9/9, 122 s | 6/6, 166 s |
| Muse Glimmer 1.5, Claude Code | **18/18, 24 s** | **6/6 (100 %, 100 %), 120 s** | **3/3** (once each), 94 s | **3/3** (once each), 129 s |
| Muse Glimmer 1.5, LOL Vibe | 15/18, 26 s | 6/6 (100 %, 100 %), 167 s | 3/3 (once each), 79 s | 3/3 (once each), 127 s |
| Mistral 5 Nano, Claude Code | 18/18, 60 s | 5/6 (100 %, 99 %), 374 s | on a Spark: §5 | on a Spark: §5 |
| Mistral 5 Nano, LOL Vibe | 17/18, 66 s | 5/6 (100 %, 99 %), 984 s | on a Spark: §5 | on a Spark: §5 |
| Qwen4-35B-A3B, Claude Code | 17/18, 65 s | 5/6 (99 %, 100 %), 228 s | on a Spark: §5 | on a Spark: §5 |
| Qwen4-35B-A3B, LOL Vibe | 14/18, 41 s | 1/6 (91 %, 61 %), 200 s | on a Spark: §5 | on a Spark: §5 |
| DeepSeek-V4.1-Flash, Claude Code | 18/18, 140 s | 4/4 (2 × 2; 100 %, 100 %), 736 s | 3/3 (once each), 387 s | 3/3 (once each), 400 s |
| DeepSeek-V4.1-Flash, LOL Vibe | **12/12** (6 × 2), 144 s | 3/4 (2 × 2; 100 %, 65 %), 1,201 s | 3/3 (once each), 179 s | 3/3 (once each), 1,201 s |

What the table says:

- **Glimmer 1.5 with a tool that runs code matches Claude Sonnet on every tier, as fast or faster.** It runs on one
  card that also serves a class. On the repo tier it lost nothing by LOL Vibe's agent either: twelve runs, twelve
  passes.
- **The losses of LOL Vibe's agent are the kind a test run catches:** Glimmer's three failures are one task (OKLCH)
  with its conversion constants wrong, three times; Qwen4's spreadsheet engine returned `undefined` for every cell in one
  run, and one of its answers looped for ever. Through Claude Code the same models ran their code, saw it, and fixed
  it. The two arms differ by the whole tool, not only by the shell, so this is evidence, not proof.
- **Qwen4 is the weakest coder of the three** (the project tier separates them), and the fastest. It stays the class
  model; it is not the lab's.
- **DeepSeek-V4.1-Flash passes everything it was given through Claude Code, and is the only model with no miss on
  the lab tier by LOL Vibe's agent.** By our agent it also passed the repo tier's six tasks, as Glimmer did; its one
  miss on the coding tiers is a project our agent left at 65 % of the hidden cases. It takes three to six times
  Glimmer's time for the same passes (§7), and the whole card.
- **The card's cost:** it draws about 420 W while one agent works (`nvidia-smi`, Nano on the PRO 6000; the whole
  computer was not measured). Four hours of that is about 1.7 kWh.
- **Claude's cost for these runs** (what Claude Code reported): Sonnet 0.19 $ a lab task, 0.37 $ a project, 0.28 $ a
  repo bug, 0.45 $ a feature; Opus 0.71 $, 1.39 $, 1.33 $ and 2.58 $. All the Claude runs of this report: 83.70 $
  (Sonnet 15.08 $, Opus 68.62 $). As arithmetic, not a measurement: 30 students × 20 tasks of this size is about 150 $ a session on Sonnet
  and 600 $ on Opus at these prices; a subscription changes the sum.
- **On the 26 everyday tasks** (the five and the 21 design tasks, with LOL Vibe's skills): Claude Opus 25/26, Claude
  Sonnet 23/26; through LOL Vibe's agent, Glimmer 26/26 once (45/45 on the five), Qwen4 25/26, Nano 24–25/26. These
  tasks are tuned to our agent and its skills; they show that none of the local three is behind on a design
  student's ordinary requests.

**A coding tool on the farm, today.** Claude Code does not need the engine's own port: the farm's seat gate already
forwards Anthropic's `/v1/messages`, and LiteLLM translates it. With one setting
(`ANTHROPIC_BASE_URL=http://<the farm>:4000`) on a Spark's farm as released (farm-v0.0.67, Qwen4 on Basalt), it fixed
the bench's first task in 12.6 s and ran its tests, then passed the six lab tasks, 6 of 6 (343 s a task at a Spark's
speed; the longest stopped at the 25-minute limit with a file that passes). So the lab can try local
coding with a tool that runs code before LOL Vibe's agent learns to. Not read: what that tool's terms say about
another model behind it.

**The limit of this comparison.** Each task is one to four files and a few minutes of work. Claude passes nearly all
of them, so the bench has no room above the local models. What it does not measure: hours of autonomous work, a code
base of hundreds of files, a vague request, a review of someone else's code, a language other than JavaScript and
Python. A lab that wants to know where Claude is still ahead needs tasks of that size; the repo tier is the first
step (real bugs, real tests) and can grow from this repository's history.

## 4. Blender and tool calling

The Blender bench runs the chain a person uses: the model receives the MCP server's tools, calls them, the add-on
executes in Blender, and a script in Blender checks the scene (16 requests: objects, materials, modifiers, a camera
and lights, an animation, an armature, a driver, a scatter with geometry nodes, a render setting).

| | PRO 6000, headless (16 × 3) | PRO 6000, in an open Blender with pictures (16) | A Spark, headless (16 × 2) |
|---|---|---|---|
| Qwen4-35B-A3B | 46/48, 2.3 s a request | 16/16, 2.4 s | 32/32, 7.6 s |
| Mistral 5 Nano | 48/48, 5.6 s | 16/16, 8.1 s | 32/32, 26 s |
| Muse Glimmer 1.5 | 47/48, 6.5 s | 15/16, 5.6 s | 31/32, 34 s |
| DeepSeek-V4.1-Flash (16 × 2) | 32/32, 17 s a request | | |

- Every model did the work through tool calls, with no malformed call that stopped a run. A failed call (a Python
  error in Blender) was read and corrected in the same request: 2 to 7 of those a pass.
- The five misses fall on three requests. Qwen4 missed a spiral staircase and a black render background, once each
  in three tries. **Glimmer missed the geometry-nodes scatter three times of the six it met it**, once in each
  setting (the PRO 6000 headless, the open Blender, a Spark), each time at the bench's limit of 30 steps, and
  nothing else. No request defeated a model every time. (Corrected 2026-12-21, from the result files: this line
  said *three misses*, and did not say that Glimmer's three were the same request.)
- The bench does not judge how the result looks, only that the scene holds what was asked.

## 5. The machines

**One Spark** (Basalt v0.10.0, 16 seats; tokens a second each):

| | alone | 4 | 8 | 16 | People by the rule: cold / under way | Five tasks × 9 | Lab tier, LOL Vibe / Claude Code |
|---|---|---|---|---|---|---|---|
| Qwen4-35B-A3B | 105 | 52 | 32 | 20 | **8 / 16** | 42/45, 23 s | 4/6, 183 s / 6/6, 447 s |
| Mistral 5 Nano | 45 | 23 | 15 | 9 | 2 / 4 | 42/45, 52 s | 6/6, 427 s / 6/6, 344 s |
| Muse Glimmer 1.5 (beside the farm's loaded Qwen4) | 37 | 19 | 13 | 7 | 2 / 2 | 45/45, 41 s | 6/6, 135 s / 6/6, 166 s |

- **Qwen4 on a Spark serves a group of 8** (16 under way, at 20 tokens a second each). Two Sparks: 16 to 32 people
  while the PRO 6000 does something else. It passed the 21 design tasks there, 21 of 21 (65 s a task), and Blender
  32 of 32 (8 s a request).
- **Glimmer on a Spark is a seat for one or two coders**: the same answers as on the PRO 6000 (lab tier 6/6 by both
  tools), five to six times slower (135 s a task against 26 s).
- **Two models on one Spark need their memory bounded.** Glimmer beside the farm's Qwen4 first failed every picture
  ("no device memory for the image encoder"): its cache had taken the free memory. With 4 seats of 131,072 tokens it
  read both pictures and passed five of the six picture tasks. The farm's own Qwen4 answered as before, throughout.

**The harder tiers on a Spark**, each task once (passes, median time for a task):

| | Project tier (2) | Repo tier, 3 bugs | Repo tier, a feature to a contract (3) |
|---|---|---|---|
| Muse Glimmer 1.5 on spark-59f9, Claude Code | 2/2 (100 %, 100 %), 737 s | 3/3, 353 s | 3/3, 427 s |
| Muse Glimmer 1.5 on spark-59f9, LOL Vibe | 2/2 (100 %, 100 %), 1,019 s | 3/3, 520 s | 3/3, 642 s |
| Qwen4-35B-A3B on spark-2cb5, Claude Code | | 3/3, 405 s | 3/3, 859 s |
| Qwen4-35B-A3B on spark-2cb5, LOL Vibe | | 2/3, 540 s | 1 of 2 (the third run is void) |
| Qwen4-35B-A3B on spark-59f9 (a second copy beside the farm's own), Claude Code | 2/2 (100 %, 100 %), 766 s | | |
| Qwen4-35B-A3B on spark-59f9, LOL Vibe | 1/2 (100 %, 98 %), 1,047 s | | 1/3, 1,016 s |
| Mistral 5 Nano on spark-2cb5, Claude Code | | 3/3, 395 s | 3/3, 1,196 s |
| Mistral 5 Nano on spark-2cb5, LOL Vibe | | 3/3, 486 s | 0/3, each cut at the 20-minute limit |

- **Glimmer on a Spark passed everything Claude passed on these three tiers, by both tools**, at 6 to 17 minutes a
  task: slow, and right. It did so beside the farm's own loaded Qwen4.
- **Qwen4 with a tool that runs code passed all six repo tasks and both projects; with LOL Vibe's agent it lost four
  of eight repo runs**, each time by thinking past its limit before a large write (32,768 tokens in one step, the
  habit night n° 34 measured), and one project by one hidden case of 40.
- **Nano with a tool that runs code passed all six repo tasks too**, the slowest of the three (20 minutes a feature;
  one run was cut at the 25-minute limit with files that pass). By LOL Vibe's agent it fixed the three bugs and
  finished none of the three features inside 20 minutes: at a Spark's speed the limit decides, not the model.
- **Three runs are void**: our bench stopped each after one second, a fault of the bench that follows a task cut at
  the 20-minute limit (fixed at 05:48, `LAB_TIER.md` has its check). They are not counted; Nano's two ran again
  and passed, Qwen4's three contract tasks ran again on the other Spark.

**Linking the two Sparks** was not measured, and nothing here asks for it: each of the three class models fits in
one Spark with room to spare; DeepSeek's 260 GB pack does not fit in two (2 × 128 GB, shared with the systems);
Basalt does not span machines; and NVIDIA's pages name a 200 Gb/s Ethernet link between two units, not NVLink
([TOOL_UPDATES 2026-12-19](TOOL_UPDATES_2026-12-19.md)). Apart, they are two rooms, or one room and a spare.

**The PRO 6000 between the class and the lab** (the plan's step 6): the three class models load in 15 to 75 s, and a
class with a few coders shares one engine (§2), so a lab session is a choice of model for that session, made from
the panel; a schedule may not be needed. What is missing is a farm's own entry for Glimmer: the farm's Basalt setup
knows Qwen4's pack only, and its Ollama and llama.cpp are older than the releases that run Glimmer (§9).

## 6. The engines

Same model, same card, Basalt v0.10.0 against llama.cpp b13507 with Unsloth's `UD-Q4_K_XL` GGUF (tokens a second
each):

| | alone | 16 at once | People by the rule: cold / under way | Five tasks × 9 |
|---|---|---|---|---|
| Nano, Basalt (16 seats) | 249 | 38 | 16 / 16 | 44/45, 12.5 s |
| Nano, llama.cpp | 145 | 21 | 4 / 16 | 44/45, 20.3 s |
| Glimmer, Basalt (64 seats) | 224 | 41 | 16 / 48 | 45/45, 10.3 s |
| Glimmer, llama.cpp | 84 (133 with its DFlash 2 drafter) | 21 | 4 / 16 | 44/45, 26.6 s |

Basalt is 1.7 to 2.7 times faster and holds three times the people; llama.cpp still serves a group of 16 under way.
Basalt runs on Blackwell cards only (the PRO 6000, the Sparks) and is one author's project, released the day of
these runs: what that means for a farm is in [BASALT_2026-12-16](BASALT_2026-12-16.md). Nano's MTP drafter slowed
llama.cpp (69 tokens a second alone): leave it off there.

## 7. DeepSeek-V4.1-Flash on the PRO 6000

A model of 510 GB in its makers' files, here in Basalt's `UD-IQ1_M` pack: 260 GB on an NVMe disk, for a card of
96 GB and 125 GB of RAM. Basalt loaded it in **65 s**: 132 GiB in memory (the card full, 61 GB of RAM), the rest left
on the disk. In these runs the card's own copy answered about 97 % of the look-ups of the model's experts; the others
came from RAM or the disk (Basalt's log does not say which).

| | |
|---|---|
| One person | **120 tokens a second**; the first word after 2.9 s on a 4,000-token prompt (it reads slowly: the three class models start in 0.2 to 0.4 s) |
| Two at once | 56 each |
| Four at once (the 4 seats given) | 34 each; the first word after 10.3 s when all four send together, 2.8 s once under way |
| The gate's 28 | 28 at low effort (90 s), 27 at high (101 s) |
| French, five answers | 5 clean; the tool call right |
| A 55,000-token text, 20 questions | 20 |
| Pictures | both test pictures read |

So it answers like a class model, on a pack at one to two bits a weight. It is a lab's model, for two to four
people: it takes the whole card and most of the RAM, and a class would wait on its slow reading.

**Its coding** (§3, §4):

- **The lab tier: no miss by either tool.** 18/18 through Claude Code and 12/12 by LOL Vibe's agent, the only one
  of the four models that loses nothing when it cannot run its code (Glimmer 15/18, Nano 17/18, Qwen4 14/18).
- **The projects:** 4/4 through Claude Code, every hidden case right. By LOL Vibe's agent 3/4, with three of the
  four runs cut at the 20-minute limit.
- **Blender:** 32/32, 17 s a request.
- **It passes what Glimmer passes, and takes three to six times as long:** 140 s a lab task against 24 s, 736 s a
  project against 120 s, 387 s a bug against 94 s, 400 s a feature against 129 s. It produces about three times the tokens for the same task (22,000 against 8,000 on a lab task,
  110,000 against 32,000 on a project, thinking included) and writes them at about half Glimmer's speed.
- **The repo tier, through Claude Code:** the three bugs 3/3 (387 s a task) and the three features to a contract
  3/3 (400 s a task; Claude Opus 396 s, Claude Sonnet 166 s).
- **The repo tier, by LOL Vibe's agent** (once each): the three bugs 3/3 (179 s a task; Glimmer 79 s) and the three
  features 3/3. Two of the three features were stopped at the 20-minute limit with the agent still working, and
  the hidden tests passed on the files as they stood; the third ended by itself in 680 s (Glimmer: 127 s a task).

## 8. What was not measured

- **Through a farm.** Every number but one is the engine reached directly. A farm adds LiteLLM and the seat gate;
  night n° 35 measured that path for Qwen4 (48 seats), and this run sent Claude Code through one Spark's farm (§3),
  for one person. A class through a farm on Glimmer or Nano was not measured.
- **Real people.** The class figures are a script's 4,000-token prompts, not a room.
- **Glimmer and Nano at the seat count a farm would give them**, and Glimmer alone on a Spark (it ran beside the
  farm's loaded Qwen4).
- **A second pass of the harder tiers on a Spark:** each task ran once there (hours at a Spark's speed), so those
  rows say "it can", not how often. The same for DeepSeek's repo tier.
- **The repo tier on the PRO 6000 for Qwen4 and Nano**; their rows are a Spark's.
- **DeepSeek on the five tasks × 9 and the 21 design tasks**: its hours went to the harder tiers.
- **Two engines on the card at other settings** (fewer seats, the other order of loading): one setting was tried.
- **Glimmer on Ollama.** Ollama's library gained `muse-glimmer-1.5` with v0.40.25, found the morning of these runs
  ([TOOL_UPDATES](TOOL_UPDATES_2026-12-20.md)): the engine a farm runs by default, not measured.
- **NVIDIA's Nemotron-Labs Cascade-3-30B-A3B,** a coding model of Glimmer's size released on 2026-12-18: the daily
  check found it on 2026-12-20 at midday, after the runs ([TOOL_UPDATES](TOOL_UPDATES_2026-12-20.md)). Not run.
- **How a result looks** (a Blender scene, a web page): the checks read structure.
- **What Anthropic's terms say about Claude Code on another model.** We used it as a measuring tool; a lab that
  wants it daily should read them, or use an open tool with the same loop.
- **Two Sparks linked**, and any model split across machines.

## 9. Questions for the owner

1. **Glimmer's usage policy.** The licence is Apache-2.0; the policy beside it says the model *"is not intended for
   individuals under the age of 18"*. Is every person who would use it at the school an adult, and is that policy
   acceptable? Nothing below happens without a yes.
2. **Glimmer on a farm.** Today it is started by hand. Three roads to a farm entry: Basalt (the fastest here; the
   farm's setup knows one pack), Ollama (in its library, added with v0.40.25; the farm's default engine; not measured),
   llama.cpp (measured; half Basalt's speed). We recommend measuring Ollama's first, on a scratch farm.
3. **A Spark for the coders.** spark-2cb5 serves Nano today, which is neither the class's model nor the lab's.
   Glimmer there instead, started by hand as Nano is, would give the lab one or two seats that pass every tier.
4. **May LOL Vibe's agent run the code it writes?** [VIBE_RUN_PLAN](../plans/VIBE_RUN_PLAN.md): a measured sandbox
   review first, then one `run` tool, off by default.
5. **A tier of larger tasks** ([CODING_LAB_PLAN](../plans/CODING_LAB_PLAN.md) step 8), to see where Claude is still
   ahead and whether DeepSeek earns its card: four commits of this repository of 265 to 431 lines each. It costs
   Claude runs (tens of dollars: a feature of 50 to 70 lines cost 0.45 $ on Sonnet and 2.58 $ on Opus here, and
   these are five times larger) and a weekend night of the PRO 6000. DeepSeek's 260 GB pack stays on `F:` until
   this is answered.
