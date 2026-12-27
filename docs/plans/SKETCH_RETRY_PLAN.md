# SKETCH_RETRY_PLAN: a model's sketch that fails on its own code gets one second try

Status: approved by the owner, 2026-12-07 (the chat, 09:25: "2 error once"): option 1, the error sent back once.
Proposed night n° 29 (2026-12-07); **built 2026-12-07 by day, kept by its rule (below); released in v0.2.27.**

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

## Built (2026-12-07 by day)

- `graph/parts/preview.mjs` `trySketch`: the sketch drawn once in the guest exactly as a Preview draws an arrival
  (`codeFor('p5', …)`, the box's default size, under `withGuest`); its own error with its line, or null (it drew, or
  the guest could not draw it for another reason). A Stop during the draw is thrown.
- `graph/parts/instruction.mjs`: for a p5 code answer, `trySketch`; on an error, one more `ask.text` with the first
  prompt, then the code and the error (`parts.genFixP5`), the same system message and seed, and `fixing`. The second
  sketch is handed on undrawn. A Stop or a busy farm on that ask are thrown as for any ask; another failure, a cut-off
  answer or the run's cap hand on the first sketch.
- `graph/runner.mjs` `meteredAsk`: `fixing` is kept out of the request and noted on the box's meter; `statsOf` and
  `model.mjs` `normaliseStats` carry `fixed` (one line, ≤ 300 characters); the box paints *asked once more: its first
  sketch failed (…)* beside the cut-off chip. The template's note says "one generation, two when …".
- After the advisor's read (12:57–13:03): the second ask's `max_tokens` is the first's less the added text
  (`ctx/tokens.mjs` `estimateText`, never under `MAX_TOKENS_FLOOR`), so the window is never overrun; a second answer
  cut off paints no "cut off" chip (its box hands on the first sketch); `fixing` cannot reach the farm on any path
  (the runner is the only caller of a part's `run`, and `app/ask.mjs` `normalise` builds the request from named
  fields). The harness scenario `k8-gen-a-sketch-that-fails-on-its-own-code-is-asked-once-more-and-says-so` (the mock
  farm's new `codeReplies`): what a teacher sees, the chip with the error and its line, the Preview drawing, 2 on the
  run bar; and after the brief changes, one generation and no chip.
- Tests: four in `computer-creative.test.mjs` (the second ask's prompt; no generation for a sketch that draws, none
  for three.js or with no guest; the first sketch kept when the second ask fails, is cut off or meets the cap; a Stop
  or busy farm, and a Stop during the draw), one in `graph-runner.test.mjs` (a generation counted, `stats.fixed`, the
  word never sent). `test:chat` 2043 passed, lint 0.

**Measured against the rule** (12:33–12:40, the same scenario, 90 runs, `clients` 1): **89 of 90 ran**. 10 first
sketches failed (as the baseline's rate); the second try fixed 9; one, `Leaf is not defined (line 55)`, failed
twice and its Preview said so. Generations: 1 in 80 runs, 2 in 10, never more. Seconds: median 4 (4 before), max 10.
**Kept.** Not run: gemma4:12b's 30 "for the record" (the model would be downloaded again, about 8 GB; it ran 30 of 30
before the change, and the second try acts only on a failure).

## A sketch that never returns (review n° 30's M2; the owner's yes, 2026-12-08), night n° 31

**The rule, written before the measure ran (2026-12-10 03:18):** on the kept scenario, 90 runs on production's Qwen3.6
through a scratch farm, with the change: **kept if at most 3 fail, no run takes more than 2 generations, and the median
run is at most 2 s slower than the kept change's 4 s.** The stalls (*"may be looping"*) are counted apart: if none
occurs, the 90 runs show only that nothing regressed, and the behaviour on a loop rests on the harness scenario
`k8-gen-a-sketch-that-loops-is-asked-once-more-and-the-preview-draws-the-second` (the mock farm's looping sketch, the
real sandbox).

**Measured against the rule** (2026-12-10 03:47–03:53, `LOL_SKETCH_RUNS=90`, a scratch farm on the harness's slot-0
ports routing to production's Qwen3.6; the live farm had 1 client, yours; the GPU at 94 % during the runs): **89 of 90
ran**; one first sketch failed on its own code and its second try failed too (`bright is not defined (line 49)`);
**generations: 1 in 85 runs, 2 in 5, never more; seconds median 4, max 8**; 90 different sketches. **Stalls: none.**
**Kept** by the rule; as written above, these 90 runs show only that nothing regressed, and the behaviour on a loop
rests on the `k8` scenario (5 of 5 the same night).

## Not in this plan

The other `write-*` presets and LOL Vibe's page: measured first, the same way, if option 1 is chosen.
