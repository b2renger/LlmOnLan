# VIBE_RUN_PLAN: LOL Vibe's agent runs what it writes

**Status: step 1 (the safety review) approved by the owner, 2026-12-30 17:40 (*"Yes to all"*); step 2 approved 2026-12-30 19:21 (the agent runs its own programs in a closed window, with no network, off until a person turns it on), **built 2026-12-30, released in v0.2.37** ([What was built](#what-was-built-step-2)); [measured](#does-it-help-measured-and-not-proven-step-2-31-december): the agent uses it and repairs what it sees, but is not right more often on our tasks; step 3 proposed, and it comes back to the owner.** The owner's first word was a direction, not a go (the chat, 2026-12-19 20:48, on *"LOL
Vibe's agent has no shell and never runs its code, unlike Claude Code"*): *"maybe we should add this possibility"*.
This plan says what it is, what it was measured to bring, and what it risks.

It answers the question [IDE_PLAN](IDE_PLAN.md) §5 C left open on 2026-09-28: *"C only after a measured sandbox
review and your decision on the shell question."* The measurement is below; the sandbox review is step 1.

## What happened before step 2 (and still does with the switch off)

LOL Vibe's agent (dsh) reads, searches and writes files (`read`, `write`, `edit`, `glob`, `grep`, `read_image`),
keeps a to-do list and loads a skill; in the lab's runs it used nothing else. `studio.ts` switches off dsh's
`tool-bash`, `tool-pwsh` and `tool-jobs`. So the agent writes a program and never runs it: a test file it wrote has
never been run when it says *done*; an error only shows when the person opens the Preview, and only for a page.

Claude Code, on the same request, runs the example, reads the error, and corrects itself before it answers.

## What it was measured to bring (2026-12-19, [CODING_LAB_REPORT](../research/CODING_LAB_REPORT_2026-12-20.md))

The same local model, the same six tasks with hidden tests (the lab tier, three runs each), through LOL Vibe's agent
and through Claude Code driven by that model (which may run `node …` and nothing else):

| Model (RTX PRO 6000, Basalt) | LOL Vibe's agent, runs nothing | Claude Code on the same model, runs `node` |
|---|---|---|
| Muse Glimmer 1.5, lab tier | **15/18** (a colour conversion wrong three times of three), 26 s | **18/18**, 24 s |
| Mistral 5 Nano, lab tier | 17/18, 66 s | 18/18, 60 s |
| Qwen4-35B-A3B, lab tier | 14/18, 41 s | 17/18, 65 s |
| Qwen4-35B-A3B, the two projects | **1/6** (one answer returned `undefined` for every cell) | **5/6** |
| Mistral 5 Nano, the two projects | 5/6, 984 s | 5/6, 374 s |
| Muse Glimmer 1.5, the two projects | 6/6, 167 s | 6/6, 120 s |

Where the model was wrong, running its own code was enough for it to see it and repair it. Where it was already
right, running cost little: the median time a task went down for Glimmer and Nano and up for Qwen4 on the lab tier.
These are small numbers (18 or 6 runs a cell), and the two columns differ by the whole tool, not only by the right
to run code; the direction is the same for the three models and it is the one a person would expect. (Updated
2026-12-20 04:30 with Qwen4's rows and the projects.)

## What was learned on 2026-12-30

**Step 1, the safety review, is done** ([RUN_SAFETY_2026-12-30](../research/RUN_SAFETY_2026-12-30.md)). Two ways were tried on Windows. Node with its doors closed let nothing out on Node 26 (on the Node 24 we ship, the network stays open), but its makers say it *"does not protect against malicious code"*.
**A web worker in a closed, hidden window of the client let nothing out by any of its 14 roads (all 14 reach us from an open one), and 130 programs of 130 that Pi's agent had run on our tasks end there as in plain Node.** It needs no new program, but a stand-in for a part of Node to write and keep. So step 2 below is now that.

**It helps Qwen4 again, a little less clearly.** The same eight tasks, three times each, with the open agent Pi in place of Claude Code: 12 right of 24 without running, **18 with `node`**, 14 for our own agent
([RESULTS](../spike/RESULTS.md) ▸ *Pi against LOL Vibe's agent*). Here the two columns differ by the right to run code and nothing else, which the December 19 table could not say. 24 runs don't prove it (p = 0.14).

**Node's own limits (`--permission`, reading and writing allowed in the project's folder only) are close to what step 2 needs, and not enough.** Tried on Windows in a scratch folder, with a program that attempts each thing:

| The program tries to | The agent's Node 24.24, and Electron 45.7's 24.23 | Node 26.13 |
|---|---|---|
| Read or write a file outside the project with Node's file functions, list the home folder | refused | refused |
| **Write a database outside the project, read another program's database** (`node:sqlite`; Open WebUI keeps its chats in one) | **allowed** | **allowed** (26.13; Node 26.15.1's notes say it checks this, not tried) |
| **Stop another program** (`process.kill`) | **allowed** | **allowed** |
| Start another program, or a Node without limits | refused | refused |
| Make a link to a folder outside | refused | refused |
| **Follow a link that is already in the project** | **allowed, reading and writing** (tried on 24.24) | **allowed** (writing) |
| **Use the network** | **allowed** | refused, unless `--allow-net` |
| Read the environment's variables | allowed: hand it an empty list | allowed: the same |

So with the Node we ship, a program could send the project's files away.

## What to build, from the smallest

1. **Done 2026-12-30** (above). **A sandbox review, measured** (IDE_PLAN's condition). On Windows, macOS and Linux: what dsh's own sandbox for
   its shell tools stops (dsh has a Windows-ACL and a Seatbelt sandbox; on Windows today its hook sandbox does not
   start everywhere, `client.md`), tried with a list of things a wrong or hostile command would do: write outside the
   project, read the person's documents, reach the network, start a program that stays. The result decides which of
   the next two is possible. *Done when* a table says, per OS, what is stopped and what is not. **S**, no product
   change.
2. **A `run` tool, not a shell: one program, the project's files, a few seconds.** (Rewritten 2026-12-30, after the review.) The agent names a file of its project, asks for the project's tests, or gives a few lines to try (a third of what it ran were such lines). The client runs it in a **web worker of a closed, hidden window**: the project's files are handed
   to it as a list, no disk, no network, no other program, 10 seconds at most, its words cut to a few thousand characters. It has a small part of Node (`assert`, `node:test`, `path`, reading and writing that list; what it writes is not kept). A program that asks for more is told so in one sentence. Off by default, a switch in the project panel
   (*"Let the agent run its code"*), with the sentence that says what that means. Before it ships: the same attempts on the Mac, and a program that fills the memory. **M**.
3. **Python**: a design school's scripts are often Python (Blender, data). The person's own Python has no such wall, so it would have to be a Python made for the browser (Pyodide): a download of its own, to study. After 2.
4. **Not proposed: a general shell** (the owner asked for one on 2026-12-31: [AGENT_COMMANDS_PLAN](AGENT_COMMANDS_PLAN.md) takes this line's place). `git`, `npm install`, `curl`: each reaches the network or the whole disk. The
   lab can have that today with another tool (below), on a computer chosen for it.

## What was built (step 2)

**The switch** *Let the agent run its code*, in the project panel's **⋯**, for that project, off by default, off again when LlmOnLan closes, with a note that says what a program gets and what it does not.
**The tool** `run`: a JavaScript file of the project with its arguments, its tests, or a few lines. How it is made: [client.md](../context/client.md) ▸ *Let the agent run its code*.

| *Done when* | What was seen (2026-12-30, Windows, the harness's `k54`) |
|---|---|
| No network | 40 attempts from the closed window while this computer listened: nothing arrived. From an ordinary window, the 14 roads of the review all arrive |
| The project's files only | 36 attempts by Node's own names: only the project's own copy could be read or written; a file behind a link in the project is not handed over; the person's file unchanged |
| 10 seconds | a loop is ended at its time, with what it had printed |
| Stop | ends a loop too |
| Nothing stays | nothing stored by a run is there for the next, and no window is left |
| Memory | under a limit of 200 MB, a program that goes to 300 MB is ended; under the real limit of 600 MB it runs. **The program with no end of its own was not run here** (people use this computer): `k54` runs it where `CI` is set, which is the *Mac check*'s computer |
| The programs an agent really writes | the review's 130, with the product's code: 130 end as in Node, 110 with the same words (the rest: the last digit of a sine, the form of the test report); 32 failures of 32 for the same reason; a quarter of a second each (median) |
| Off, it is not there | the real dsh is offered `run` with the switch and not without it |

**A wall that falls is seen, twice.** The walls cover each other, so the attempts alone would not tell: with one of the three network walls taken out (the policy, the cancelled requests, the dead proxy) nothing gets out still; with two, one road of 14 in one of the three pairs; with the three, 12. So each wall is also asked for by itself, in the unit test `run-program`: 25 were taken out one at a time (these three, the permissions, the sandbox, the emptied store, what is taken from the page and the worker, the closing of the window…), and the test went red 25 times.
**Not on a Mac yet**: `k54` is in the harness that the *Mac check* runs. It must be green there before this ships.
**A limit kept on purpose:** two ES modules that import each other are refused, in a sentence that says so.

## Does it help? Measured, and not proven (step 2, 31 December)

The bench of the tables above, LOL Vibe's own agent on both sides, the product's window for the side that runs. Qwen4 on Basalt, spark-59f9, 00:06 to 01:34, four at once beside other work, so right or wrong only and no times. Eight tasks once; four of them twice more, chosen before the first result as those that Pi's table shows neither always right nor nearly never. Four runs cut by the bench's own limit of 20 minutes (t27 and t34, both sides) are not counted; t27 was run again with 40.

| Task | Switch off | Switch on |
|---|---|---|
| t27-svg-bounds | 0 of 1 (2 paths right of 26) | 0 of 1 (25 of 26) |
| t28-oklch | 2 of 3 | 3 of 3 |
| t29-gcode | 3 of 3 | 1 of 3 |
| t30-midi | 2 of 3 | 3 of 3 |
| t31-tween-bugs | 1 of 1 | 1 of 1 |
| t32-split-sim | 1 of 1 | 1 of 1 |
| t33-turtle | 0 of 1 (54 programs right of 56) | 1 of 1 |
| t34-sheet | 1 of 2 | 0 of 2 (39 and 38 sheets right of 40) |
| **All** | **10 of 15** | **10 of 15** |

- **No gain can be claimed: 10 of 15 on both sides.** The switch won t28, t30 and t33 and lost t29 (twice) and t34. In the tables above the same tasks move as much by chance.
- **What running caught.** Without it, two programs left did not work at all, one of them on the simplest path (t27: 2 right of 26; t30: 7 of 22). With it the agent saw its errors and repaired them: t30 (three times of three) and t33 went from failed tests to right.
- **What it did not catch.** On t29 the pen moved without being lifted, twice. The fault was in the output the agent had asked for; it read it, and answered that all the rules were checked. A run shows what a program does, not that it is what was asked.
- **The window was never the reason.** The agent used it in all 15: 86 programs, of which 27 failed, each for an error of its own. No part of Node was missing.
- **One thing corrected from it:** the agent deleted its own trial file in a run and believed the project rid of it. It is now told that the project still has it.

## What it risks, and what keeps it small

- **Model-written code runs on a person's own computer.** Today nothing the agent writes runs outside the browser's sandbox (its Preview, the page check), and with step 2 as rewritten that stays true. It rests on Chromium: a client that is not updated is a weaker wall.
- **A document or a web page the agent read can carry instructions.** With a run tool, a poisoned file could make
  the agent run something. The fence (no network, the project folder only) is what limits the damage; the switch
  being off by default is what limits the exposure.
- **A class.** Thirty agents each running tests is thirty processes on thirty laptops, not on the farm: no load on
  the farm, but a slow laptop will feel it. The time limit bounds it.
- **The privacy boundary does not move**: nothing new leaves the computer. What a program prints goes to the farm's model, as the files the agent reads do. `privacy.md` gains a line all the same
  (what runs, where), with the owner's yes.

## What the lab can do today, with no change

Claude Code runs on a farm's model, **through the farm as released**: the seat gate's allow-list has Anthropic's
`POST /v1/messages` (`farm/src/seats.js`, since the multi-user plan) and LiteLLM translates it. Measured 2026-12-20
02:11–03:00 on spark-59f9's farm (farm-v0.0.67, Qwen4 on Basalt): `ANTHROPIC_BASE_URL=http://<the farm>:4000` and
nothing else; the lab tier 6 of 6 (`docs/spike/ide/cc-run.js` shows the other settings: a config folder of its own,
nonessential traffic off). On a lab computer the owner controls, that is a coding agent with a shell on a local
model, today, with a seat like any chat. It is not a product surface, and what that tool's terms say about a model
that is not Anthropic's was not read.

## Questions for the owner

1. ~~Go for step 1 (the sandbox review)?~~ **Yes (2026-12-30), and done.**
2. ~~The `run` tool as rewritten (step 2), off by default, after v0.2.33?~~ **Yes (2026-12-30 19:21), and built.** *It was recommended: yes: the review shows that everything can be closed on Windows, with what the client already carries. Default: it waits.*
3. **Should the docs say how to point a coding tool at a farm?** The farm already lets one through (above). A page
   for the lab's own computers would name the one setting and its limits. *Recommended: yes, once you have read that
   tool's terms; until then it stays a measuring tool of the sessions.*
   **Asked by the owner on 2026-12-31 (18:40, *"Can we use one of the farm agent with claude code extension in vs code ?"*), answered at 18:43: yes, in the chat, with the settings.** Run that evening with the
   extension's own program (2.1.358, headless, not its panel), the settings in the project's `.claude/settings.local.json` and no sign-in: a function with its tests, written and run, right on both farms
   (Qwen4 on spark-59f9 in 25 s, Muse Glimmer 1.5 on spark-2cb5 in 31 s). `CLAUDE_CODE_AUTO_COMPACT_WINDOW` is needed: it takes an unknown model's window for 1,000,000 tokens. Anthropic's
   [page on gateways](https://code.claude.com/docs/en/llm-gateway.md) says that it *"doesn't support routing Claude Code to non-Claude models through any gateway"*; its terms were read on 2026-12-31: no sentence forbids another model or allows it.
   **Measured the same evening** ([the report](../reports/2026-12-31-2012-claude-code-in-vs-code-on-a-farm.html), [the evidence](../spike/runs/claude_code_on_a_farm)): 22 runs of six tasks, 20 right; with the report's settings nothing is asked for outside the farm. `CLAUDE_CODE_MAX_CONTEXT_TOKENS` tells it the model's window
   (`/context` then says 200k), and `WebSearch` must be denied: it is Anthropic's servers that search, and the farm's model invents results. The panel itself, in VS Code, is the owner's test. Two questions there: Cline for a group, and a page in our docs.
