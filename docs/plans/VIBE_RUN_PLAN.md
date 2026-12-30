# VIBE_RUN_PLAN: LOL Vibe's agent runs what it writes

**Status: step 1 (the safety review) approved by the owner, 2026-12-30 17:40 (*"Yes to all"*); steps 2 and 3 proposed, 2026-12-20, and they come back to the owner.** The owner's first word was a direction, not a go (the chat, 2026-12-19 20:48, on *"LOL
Vibe's agent has no shell and never runs its code, unlike Claude Code"*): *"maybe we should add this possibility"*.
This plan says what it would be, what it was measured to bring, and what it risks. Nothing is built.

It answers the question [IDE_PLAN](IDE_PLAN.md) §5 C left open on 2026-09-28: *"C only after a measured sandbox
review and your decision on the shell question."* The measurement is below; the sandbox review is step 1.

## What happens today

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

So with the Node we ship, a program could send the project's files away. Before any `run` tool: a way to close the network (Node 26 beside the agent's 24, or the operating system's sandbox), a refusal when the project holds
a link to outside, and an empty environment. Not tried: macOS, Linux, dsh's own sandbox.

## What to build, from the smallest

1. **A sandbox review, measured** (IDE_PLAN's condition). On Windows, macOS and Linux: what dsh's own sandbox for
   its shell tools stops (dsh has a Windows-ACL and a Seatbelt sandbox; on Windows today its hook sandbox does not
   start everywhere, `client.md`), tried with a list of things a wrong or hostile command would do: write outside the
   project, read the person's documents, reach the network, start a program that stays. The result decides which of
   the next two is possible. *Done when* a table says, per OS, what is stopped and what is not. **S**, no product
   change.
2. **A `run` tool, not a shell: one program, one folder, one minute.** The agent may run a file of its project with
   the agent's own Node (`node <file>`, `node --test`), with the project as the only folder it can write, no
   network, a time limit, its output cut to a few thousand characters. No other command. Off by default, a switch
   in the project panel (*"Let the agent run its code"*), with the sentence that says what that means. This is what
   the measurement above used (`Bash(node:*)`), and what the lab tier's tasks need. **M**.
3. **Python where it is there** (the same rule, the person's own Python): a design school's scripts are often Python
   (Blender, data). **S** after 2.
4. **Not proposed: a general shell.** `git`, `npm install`, `curl`: each reaches the network or the whole disk. The
   lab can have that today with another tool (below), on a computer chosen for it.

## What it risks, and what keeps it small

- **Model-written code runs on a person's own computer.** Today nothing the agent writes runs outside the Preview's
  sandboxed page. A program run by Node can read and write any file the person can, and reach the network, unless
  the operating system stops it. That is why step 1 comes first and why the tool is one program in one folder.
- **A document or a web page the agent read can carry instructions.** With a run tool, a poisoned file could make
  the agent run something. The fence (no network, the project folder only) is what limits the damage; the switch
  being off by default is what limits the exposure.
- **A class.** Thirty agents each running tests is thirty processes on thirty laptops, not on the farm: no load on
  the farm, but a slow laptop will feel it. The time limit bounds it.
- **The privacy boundary does not move**: nothing new leaves the computer. `privacy.md` gains a line all the same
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

1. **Go for step 1 (the sandbox review)?** It builds nothing people see. Part of it was done on 2026-12-30, above; what is left is how to close the network, on Windows and on the Mac. *Recommended: yes. Default: it waits.*
2. **After it, the `run` tool as described (step 2), off by default?** *Recommended: yes if step 1 shows the folder
   and the network can be closed on Windows, the OS most of the school's laptops run; otherwise the tool waits.*
3. **Should the docs say how to point a coding tool at a farm?** The farm already lets one through (above). A page
   for the lab's own computers would name the one setting and its limits. *Recommended: yes, once you have read that
   tool's terms; until then it stays a measuring tool of the sessions.*
