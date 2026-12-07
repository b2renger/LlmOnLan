# SKETCH_RETRY_PLAN: a model's sketch that fails on its own code gets one second try

Status: approved by the owner, 2026-12-07 (the chat, 09:25: "2 error once"): option 1, the error sent back once.
Proposed night n° 29 (2026-12-07); not built yet.

## What was found

The *Creative coding* template (the Computer's Learn shelf) has one generation: a brief → *Write a p5.js sketch* (the
`write-p5` preset) → a *p5.js sketch* box that runs it. On production's model, Qwen3.6 on vLLM, **3 of 13 first runs
failed on the model's own code** (DEVLOG 2026-12-07, 02:39–02:58): `createLeaf is not defined (line 12)`,
`t is not defined (line 23)`, `z is not defined (line 43)`, each a name the sketch used and never declared. The client
does its part: the box says the error, its line, and a hint (*add "let createLeaf;" at the top of the code*). The
model's instruction already says it (`strings/computer-gen.en.mjs` `genSystemP5`, rule 4: *Declare every variable with
let or const.*). On gemma4:12b the template ran 2 of 2 tonight (too few to say more).

**The baseline, 30 runs** (03:00, the plan's own measure, a scenario not kept): **26 of 30 ran**; the 4 failures were
`t is not defined (line 7)`, `seed is not defined (line 48)`, `c.get is not a function (line 73)` and `Unexpected
token ':' (line 16)`. Two are undeclared names, one a call on the wrong kind of value, one a syntax error: a sharper
line about declaring names would reach half of them at most. Tonight in all: **7 of 43 first runs failed (16 %)**.

**gemma4:12b, the same 30** (03:35, Ollama, the Ollama farms' default): **30 of 30 ran**. The farm's own model on the
PRO 6000, Qwen3.6, is the one whose sketches fail.

A teacher's first *Run all* on that template shows a broken sketch about one time in six. The same can happen
to every box whose code a model writes (`write-three`, `write-svg`, `write-html`, LOL Vibe's page): not measured.

## Options

1. **The error back to the model, once** (recommended): when a box running a model's code fails on that code
   (a `ReferenceError`, a `SyntaxError`, a `TypeError` thrown by the sketch), the Instruction that wrote it is asked
   again, once, with the code and the error line, for a corrected sketch; the run bar counts it as one more
   generation, and the box says *the model fixed its sketch* (or shows the second error and stops). Only on a
   failure: a working sketch costs nothing more. **S–M**, client only (`graph/` run loop, the Preview's error).
2. **A sharper instruction only**: rule 4 moved to the top and repeated after the skeleton (*every name you use is
   declared or is a p5 function*). Cheapest; rule 4 is already there and is missed, so it may not be enough.
3. **Nothing**: the hint stays the person's next step (they edit the code or press Run all again).

## How it is measured (whichever option)

Written before any run, as JUSTIFICATION_PLAN's were: Creative coding run 30 times on production's model through a
scratch farm (the harness's `--real-farm`, a scenario kept for it), before and after, alone on the GPU. Kept if the
first-run failures fall from the baseline (4 in 30) to at most 1 in 30, with no sketch slower than 2
generations. The same 30 on gemma4:12b, the Ollama default, for the record (30 of 30 before any change).

## The baseline again, and the rule for the change (2026-12-07 by day, written before the change ran)

On the kept scenario (`r1-creative-coding-first-runs-on-the-farms-model`, the harness's `--real-farm`, a scratch farm
routing to production's Qwen3.6, the released client code, the change stashed): **30 of 30 ran** (12:21), then **54
of 60** (12:24–12:28; 60 different sketches; failed: `leaf.update is not a function (line 28)`,
`autumnColors.floor is not a function (line 29)`, `leaf.update is not a function (line 21)`, `LeafPrototype is not
defined (line 68)`, `LeafPrototype is not defined (line 120)`, `Leaf is not defined (line 62)`). Today **6 of 90**;
with the night's 7 of 43, **13 of 133 (about 10 %)**. One set of 30 swings from 0 to 4 failures: the rule is judged
on 90. **Kept if, on 90 runs after the change: at most 3 fail (1 in 30, as written above), no run takes more than 2
generations, and the median run is at most 2 s slower.** `clients` was 1 on the live farm (the owner's) throughout.

## Not in this plan

The other `write-*` presets and LOL Vibe's page: measured first, the same way, if option 1 is chosen.
