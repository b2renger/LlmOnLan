# The lab tier: harder tasks for the coding agent (`t27`–`t40`)

Added 2026-12-19 for the coding lab ([CODING_LAB_PLAN](../../plans/CODING_LAB_PLAN.md) step 3). The five tasks × 9
no longer tell models apart: Qwen4, Mistral 5 Nano and others score 43 to 45 of 45. These six are meant to be failed
sometimes by a 30B model, and to be run the same way by LOL Vibe's agent (`run.js`) and by another harness (Claude
Code, on Claude or on a local model): a folder, a request, a check.

| Task | The request | What makes it hard |
|---|---|---|
| `t27-svg-bounds` | the exact bounding box of an SVG path, for the pen plotter | the whole path grammar (compact numbers, arc flags stuck together), curve extrema, arcs from their end points |
| `t28-oklch` | OKLCH conversions, colours outside sRGB brought in by chroma, a mix along the shorter hue | exact constants, a search, hues that wrap |
| `t29-gcode` | G-code for the plotter from polylines, seven written rules | every rule at once: order by nearest end, ties, the pen kept down, number format |
| `t30-midi` | a MIDI byte-stream parser | running status, real-time bytes inside a message, sysex dropped or ended, cut anywhere |
| `t31-tween-bugs` | three bugs to find from students' reports in a small animation library | reading code from a symptom, not from a failing test |
| `t32-split-sim` | split a p5.js sketch into a simulation and its drawing, motion unchanged to the last decimal | an in-place update whose order matters; a module that works in a page and in Node |

## The project tier (`t33`, `t34`), graded

Added the same evening, when Mistral 5 Nano (through LOL Vibe's agent, running nothing) and Claude Sonnet (through
Claude Code) both passed all six above. These two are larger: a specification of two pages to follow to the letter,
and a score, not only a verdict.

| Task | The request | Cases |
|---|---|---|
| `t33-turtle` | an interpreter for the turtle language of `LANGUAGE.md` (procedures, recursion, expressions, nine kinds of error) | 40 programs that must draw what the reference draws, 16 that must be refused with the right words |
| `t34-sheet` | the formula engine of `SHEET.md` (operators, ranges, 14 functions, six errors, loops between cells) | 40 small sheets |

Each check prints `score` (cases right / all) beside `pass` (all of them). What a case must give comes from `ref/`,
which the check first holds against results worked out by hand. A case is only in the set where the specification
leaves one answer: where two readings were possible, the case was left out, and Claude's runs were read for such
places (2026-12-19).

## The repo tier (`t35`–`t37`): bugs this repository once had

Added the same night, when Claude and Mistral 5 Nano both passed nearly everything above. Here the project is not a
folder made for the task: it is **the farm's own tree** (`farm/`, 103 files, about 11,000 lines of source and a
9,000-line test file) as it was just before a fix of December 2026, and the request is the bug as it was reported.
The change that fixes it is small; finding where it goes is the work.

| Task | The bug | The fix it had |
|---|---|---|
| `t35-gate-models` | on a passworded farm the model list goes past the seat gate and LiteLLM answers a 500 | `4ed3109`, 15 lines of `seats.js` |
| `t36-svg-gate` | a bad URL, or a client hanging up mid-upload, ends the SVG tracer's gate | `648e300`, 7 lines of `svg.js` |
| `t37-move-in-use` | a move into the farm's folder hides an original it could not delete | `9bc541b`, 4 lines of `commands/up.js` (a 5,400-line file) |

- `seed-git.txt` names the commit and the paths the project starts from; `run.js` and `cc-run.js` lay that tree out
  with `git archive`. `fix.txt` names the fix.
- **The check** (`tasks/_checks/repo.js`) puts the farm's whole test folder *as it was at the fix* beside the project's
  `src` and runs it, with the repository's `farm/node_modules`. `expected.json` lists the one test the fix made pass
  (`f2p`: it fails, alone, on the tree before) and the ~305 that pass before and after (`p2p`). A task passes when
  all of both pass: the bug gone, nothing else broken. `node docs/spike/ide/repo-expected.js <task>` computes the
  file (each tree run twice, so a test that depends on timing is in neither list).
- The tests look at behaviour (requests to the gate, a job's message), not at the names of new functions, so a fix
  written another way passes. A fix commit whose tests call functions it added was not taken.
- Limits: three tasks, one codebase, JavaScript only; the hidden test's sentence is quoted in `t37`'s request, as an
  issue would quote it.

## The repo tier, a feature to a written contract (`t38`–`t40`)

Added 2026-12-20, when Claude Sonnet and Claude Opus had fixed the three bugs above nine times of nine. The same farm
tree, a larger piece of work: the request describes a feature, and gives the names and the behaviour its tests will
call, as a written contract. The hidden tests are the ones the real commit added.

| Task | The request | The change it had |
|---|---|---|
| `t38-reply-meter` | measure a reply's speed at the seat gate for an engine that has no metrics, and say how busy it is | `baeb188`: `seats.js` (+68), `perf.js` (+24), `up.js` (+23) |
| `t39-own-pids` | kill a recorded process number only while this farm's program still holds it | `cd7bf61`: `proc.js` (+72), `down.js`, `up.js` |
| `t40-name-models` | the gate adds each model's name to the model list it forwards | `f12b268`: `seats.js` (+53), `snapshot.js`, `up.js` |

- Unlike `t35`–`t37`, these tests call functions the commit added, so the request states their names, their arguments
  and their rules, and nothing of how to write them. What is measured: reading a contract closely, and fitting it into
  an 11,000-line codebase without breaking its other tests.
- The wiring each request asks for in `up.js` is outside the hidden tests, as it was outside the commit's own: a run
  can pass with it missing.
- A contract is fair only if it says everything its test asks. Claude Sonnet's first answer to `t39` kept a `null` in
  `ollamaPids` where the test wants the number gone: the request had said *"becomes null"* for a key and nothing for
  the list. One sentence added (02:50), that run discarded and run again; `t38` it had passed as written.
- `node docs/spike/ide/selftest.js` (2026-12-20 02:50): all right, the 8 reference tasks and the 6 repo tasks.

**Hidden tests.** Each `check.js` holds its cases and says only pass or fail with the first few misses: the agent's
project gets `seed/` alone (the client's project fence keeps it out of the rest). Where a check needs its own
implementation (the SVG walk, OKLCH, the MIDI parser), it first holds that implementation against values written by
hand and stops with code 2 if they disagree.

**References.** `ref/` in each task is one solution. `node docs/spike/ide/selftest.js` lays it over the seed: the check
must fail before and pass after (2026-12-20: 8 of 8, and the six repo-tier tasks).

**Running them:** as any task, `node docs/spike/ide/run.js <label> <farm /v1> 65536 <model> 32768 t27-svg-bounds,t28-oklch,t29-gcode,t30-midi,t31-tween-bugs,t32-split-sim <rep>`.

**The limit, and its check.** `run.js` cuts a task after 20 minutes (`harness-timeout`), stops the agent and checks
what it left. Until 2026-12-20 05:48 the task after a cut one could end at once (`stopped`, about 1 s, no step): the
cut turn's `done` comes after its commit, the harness's listener names no turn, and on a repo-tier project the commit
outlasts the stop. Three runs were lost to it: one of the 1,186 on record at the fix (Qwen4 on a Spark, `t40` after
`t39`; of the six other cuts then on record, none was followed by a lost task), and two that same morning in a series
started nine minutes before the fix (Nano on a Spark, `t36` then `t37` after `t35`: a lost task's own late `done`
ends the next one too). Such a row is void, and the tables leave it out. `run.js` now waits for the cut turn's own
`done`. To check it, on any
farm, with a 30-second limit (`IDE_TIMEOUT_S`):
`IDE_TIMEOUT_S=30 node docs/spike/ide/run.js limit <farm /v1> 65536 <model> 32768 t39-own-pids,t40-name-models 1`:
both lines must end `harness-timeout` after about 31 s, with steps. Before the fix: `t40` `stopped`, 1.0 s, 0 steps;
after: `harness-timeout`, 31.8 s, 6 steps (Qwen4 through spark-59f9's farm).

**What the tier does not say.** LOL Vibe's agent has no shell: it writes these without running anything, where Claude
Code runs the example and iterates. A score here is the model *in that harness*; the same model in a harness that runs
code is another measure (the report's lab section).
