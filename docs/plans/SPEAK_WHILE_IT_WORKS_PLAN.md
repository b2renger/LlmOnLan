# A word to the agent while it works

**Status: approved by the owner, 2026-12-30 (17:40 the idea, 19:40 this plan: *"ok yes to those two"*).** Words only at first, no pictures. Nothing built yet: after client v0.2.33.

## What it is for

LOL Vibe's agent often works for two to five minutes. Today, if you see it take the wrong road (*"not a table, cards!"*), you have two choices: wait for the end, or stop it and lose the step it was in. Pi has a third one: you
write, and the agent reads it at its next step.

## What a person sees

- While the agent works, the message box stays open, with *Stop* where it is today and a second button: **Tell it**.
- Your sentence goes under the reply that is being written, marked *read at its next step*. Once the agent has it, the mark reads *read*.
- If the agent finishes first, it reads your sentence instead of ending, and goes on. So a sentence is never lost, and never needs to be sent twice.
- Nothing changes in an ordinary chat of LOL Vibe (no project), nor in LOL Chat.

## How (read in the runtime's code, 2026-12-30; not tried yet)

The runtime (dsh) has a `steer` inside, but the door our client uses knows one message only, `session/prompt`, and it is read when the whole turn is over (`dsh-sdk-jsonrpc-server` `prompt()` → `followup`). Two hooks do it without touching the
runtime. We already write hooks at each start (the project's fence and the syntax check, `studio.ts` `fenceHooks`):

| Moment | What the runtime does with a hook's answer | Used for |
|---|---|---|
| after each tool (`PostToolUse`) | its `additionalContext` is given to the model with the tool's result | the usual case: read at the next step |
| at the end of the turn (`Stop`) | refused with a reason, the turn goes on with that reason as a message (`agent.steer`) | a sentence that came after the last tool |
| before a tool (`PreToolUse`) | its `additionalContext` is **dropped** | not usable |

The client writes the sentence in a file beside the fence; the first hook that runs takes the file and gives its words. One file, taken by a rename, so two tools finishing together can't say it twice.

## Steps

1. **The hooks and the file,** with the stand-in runtime, then on the real one with Qwen4. *Done when:* on ten tasks where the sentence changes the request in the middle (*"in blue"*, *"without a table"*, *"in French"*), the result follows it at least 9 times, and none is
   lost or said twice.
2. **The button and the marks** in LOL Vibe's message box. *Done when:* a harness scenario types a sentence during a reply, sees both marks, and the page has changed; *Stop*, *Plan first* and *Keep going* behave as before.
3. **Its words in the help,** and one line in HUMAN_TESTS.

## What it costs, and its limits

- Each sentence is one more message for the model to read. Nothing goes anywhere new: the farm's model already gets what you write.
- A hook on every tool starts a small program each time. Today only the file tools have one: to measure in step 1, and to keep only if a step gets less than 0.1 s longer.
- During one long answer without any tool (the model writes a big file), the sentence waits for the end of that step. The mark says so.

## Questions for the owner (answered, 2026-12-30 19:40: yes, and words only)

1. **Shall I build it after v0.2.33?** I recommend yes: it is small, and it is the only thing in Pi that people would see. *Without an answer: it waits.*
2. **Pictures too?** I recommend words only at first. *Without an answer: words only.*
