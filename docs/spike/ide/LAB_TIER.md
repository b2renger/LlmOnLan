# The lab tier: harder tasks for the coding agent (`t27`–`t34`)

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

**Hidden tests.** Each `check.js` holds its cases and says only pass or fail with the first few misses: the agent's
project gets `seed/` alone (the client's project fence keeps it out of the rest). Where a check needs its own
implementation (the SVG walk, OKLCH, the MIDI parser), it first holds that implementation against values written by
hand and stops with code 2 if they disagree.

**References.** `ref/` in each task is one solution. `node docs/spike/ide/selftest.js` lays it over the seed: the check
must fail before and pass after (2026-12-19: 8 of 8, and the three repo-tier tasks).

**Running them:** as any task, `node docs/spike/ide/run.js <label> <farm /v1> 65536 <model> 32768 t27-svg-bounds,t28-oklch,t29-gcode,t30-midi,t31-tween-bugs,t32-split-sim <rep>`.

**What the tier does not say.** LOL Vibe's agent has no shell: it writes these without running anything, where Claude
Code runs the example and iterates. A score here is the model *in that harness*; the same model in a harness that runs
code is another measure (the report's lab section).
