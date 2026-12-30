# PI_TRIAL_PLAN: the Pi agent against LOL Vibe's, on our own tasks

**Status: approved by the owner, 2026-12-30** (*"tonight"*, 13:56; and *"we don't want to replace but we can always dive in the code and see if ideas
would be interesting for us"*). Steps 1 and 2 are done (2026-12-30, 17:17): our agent 14 of 24, Pi 12, Pi with `node` 18. Step 3 is your decision, below. What
Pi's code taught us: [PI_IDEAS](../research/PI_IDEAS_2026-12-30.md). Using Pi in LlmOnLan would be a second decision. Part of
[the overview](NEXT_CHAPTER_OVERVIEW.md). Size **S** for the runner, one or two nights for the runs.

## What Pi is

[Pi](https://github.com/earendil-works/pi) 1.12.0 is an open agent (MIT) that works with any model server, ours included. It is
small, made to be driven by another program (`--mode rpc`), reads skills and tool servers, and takes extensions in
TypeScript. LOL Vibe's agent today is DeepSeek's dsh, pinned and held by our project fence.

**What it doesn't have: a permission system.** Its own page says it *"does not ask for approval before every tool call"*,
and that the working folder *"does not prevent commands from accessing other paths"*. Our fence would have to be rebuilt as
a Pi extension (one can refuse a tool call), and tested as hard as today's.

## My opinion

- **Don't change LOL Vibe's agent now.** With Qwen4 it passes 43 of 45 runs on our basic tasks, and its fence is tested.
- **Try Pi first where we have no agent yet:** the conductor of [LOL Motion](LOL_MOTION_PLAN.md), and the Computer's
  longer agents.
- **But measure first**, because one question matters for LOL Vibe too: how much of the gap on hard tasks comes from the
  agent, and how much from having no command line? On 20 December Qwen4 passed 14 of 18 lab tasks with LOL Vibe's
  agent and 17 with Claude Code, and on the project tier 1 of 6 against 5. Claude Code could run its own tests; ours can't.

## The comparison, fixed before any run

- **Same model, same farm, same tasks, same checks:** Qwen4 on Basalt v0.10.0, alone on the card.
- **Three sides:**
  1. LOL Vibe's agent, as released;
  2. Pi **without** a command line (`--tools read,write,edit,grep,find,ls` or their exact names), the fair match;
  3. Pi **with a command line that accepts `node` and nothing else**, to weigh the command line by itself. Pi's `--tools` chooses
     tools, not commands: this takes one small extension of ours that refuses every other command, the only one loaded.
- **The hard tasks, not the easy ones:** the lab tier and the project tier (43 of 45 leaves no room to see a difference).
- **24 runs a side:** the lab tier's six tasks and the project tier's two, three times each, sides alternated (1-2-3-3-2-1).
  72 runs. Qwen4's own times on these tasks are not in our log; Glimmer took 135 to 167 s a task, which would make about 3 h,
  but Nano took 984 s a task on the project tier. So the first eight runs are timed, and the rest fitted to one night or two.
- **What 24 runs can say:** a large difference only (like 1 of 6 against 5). 14 of 18 against 17 is not one.
- **Pi kept offline** (`--offline`), with a settings folder of its own (`--agent-dir`), no saved sessions, no extension but the one of side 3, no tool server (`--no-mcp`).
- **Read:** tasks passed, time, tokens, requests to the farm, and any file touched outside the task's folder.

## Steps

1. **The runner**, `docs/spike/ide/pi-run.js`, the twin of `cc-run.js`, tried on a stand-in model with no graphics card. *Done
   when:* one task goes from prompt to check.
2. **The runs**, one night with the card free. *Done when:* the table is in RESULTS, with what was not measured.
3. **The decision, yours,** with one of three ends: Pi for Motion and the Computer; a command line for LOL Vibe's own agent
   (a safety question, its own plan); or nothing.

## The result, and what I recommend (2026-12-30)

| 24 hard tasks each | Right | Middle time |
|---|---|---|
| LOL Vibe's agent | 14 | 28 s |
| Pi, no command line | 12 | 17 s |
| Pi, allowed to run `node` in the project's folder | **18** | 29 s |

[RESULTS](../spike/RESULTS.md) ▸ *Pi against LOL Vibe's agent*. **Keep our agent:** Pi is not better. **What helps is to let the agent run the program it has just written.** 24 runs a side do not prove it, but it goes the way
Claude Code pointed on 20 December. So of the three ends of step 3 I recommend the second: a plan for `node` in LOL Vibe, held to the project's folder by Node's own permission mode, with nothing else allowed. It is a question of
safety first, so it gets its own plan and its own tests before any code.

## Question

1. ~~A night with the farm closed for step 2?~~ Done on the afternoon of 2026-12-30.
2. **Shall I write the plan for letting LOL Vibe's agent run the program it wrote, `node` only, inside the project's folder?** The plan only, no code. Recommended: yes. *Default: yes, the plan.*
