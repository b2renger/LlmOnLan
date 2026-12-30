# A word to the agent while it works

**Status: approved by the owner, 2026-12-30 (17:40 the idea, 19:40 this plan: *"ok yes to those two"*).** Words only at first, no pictures. **Built 2026-12-30** on the branch `speak-while-it-works`; what was measured is under *Steps*.

## What it is for

LOL Vibe's agent often works for two to five minutes. Today, if you see it take the wrong road (*"not a table, cards!"*), you have two choices: wait for the end, or stop it and lose the step it was in. Pi has a third one: you
write, and the agent reads it at its next step.

## What a person sees

- While the agent works, the message box stays open, with *Stop* where it is today and a second button: **Tell it**.
- Your sentence goes under the reply that is being written, marked *read at its next step*. Once the agent has it, the mark reads *read*.
- If the agent finishes first, it reads your sentence instead of ending, and goes on. So a sentence is never lost, and never needs to be sent twice.
- Nothing changes in an ordinary chat of LOL Vibe (no project), nor in LOL Chat.

## How (built 2026-12-30; the plan's first idea was tried on the real runtime and dropped)

The runtime (dsh) has a `steer` inside, but the door our client uses knows one message only, `session/prompt`, and it is read when the whole turn is over (`dsh-sdk-jsonrpc-server` `prompt()` → `followup`).

**The first idea was two hooks** (after each tool, and at the end of the turn), like the project's fence. Measured on the real runtime with a scripted model, eight steps of small tools, on Windows:

| | a `read` | a `todo` | the sentence was said |
|---|---|---|---|
| nothing | 408 to 595 ms | 14 to 23 ms | |
| a hook on every tool | 814 to 897 ms | 412 to 422 ms | five times |
| **a small plugin of ours** | 401 to 458 ms | 14 to 21 ms | **once** |

The hook costs 0.4 s a tool, over this plan's limit of 0.1 s. And dsh runs a hook in its sandbox, which refuses to rename or delete a file beside the fence (EPERM), so the hook could not take the sentence away once said.

**So it is a plugin** (`TELL_JS` in `studio.ts`, written at each start as `lol-tell.mjs` and named in the profile patch, as our other settings of dsh are; nothing of the runtime is changed). dsh asks its plugins before each step (`agent/pre-step`); ours adds what was said since the
last one, as a message of the person's. The client writes each sentence as one file in `DATA_DIR/lol-studio/dsh/lol-told/`, by a rename; the plugin takes it and deletes it. The runtime then reports that message, and that report is what turns the mark to *read*.

- **Two sentences at once:** two files, read in the order they were written, in the same step.
- **The agent ends without a next step:** the client sends what is unread as a message, and the reply goes on (`sayTheRest`).
- **It had just finished:** the words stay in the message box, and leave as an ordinary message as soon as the reply is saved.
- **Stop, a failure, a restart:** the sentence stays under its reply, marked *not read: it goes with your next message*. It goes with it, before it, once.
- **Another project, another chat:** a file names its session; the plugin gives a session only its own. *Tell it* is only in the chat whose reply is being written.
- **The history:** the sentences are kept on the reply (`told`), under it. A new session's summary gives those that were read, in their place.
- **LOL Motion:** the same agent and the same message box, so *Tell it* is there too. While it makes *one* shot, the film panel puts back whatever else changed and says so, as before: a sentence about another shot is undone by that rule.

## Steps

1. **Done 2026-12-30.** **The sentence reaches the agent.** *Done when:* on ten tasks where the sentence changes the request in the middle, the result follows it at least 9 times, and none is lost or said twice. **Measured on spark-59f9 (Qwen4 on Basalt), 23:10: 10 of 10
   followed, 0 lost, 0 said twice** ([tell_bench.js](../spike/runs/tell_bench.js), counted in the last request the model got). Three moments: as the agent starts (3 jobs), just after it wrote a file (4), and after its last words (3).
2. **Done 2026-12-30.** **The button and the marks.** The harness scenario `k53-a-sentence-told-to-the-agent-while-it-works-is-read-once-and-followed` types with real keys and sees both marks and the changed page; then a restart, *Stop*, LlmOnLan closed in the middle of a reply, a sentence that came too
   late, another chat opened meanwhile, and a picture that stays in the box. *Plan first*, *Keep going*, *Annotate* (`k24-…`) and the page check (`k32-…`) pass their scenarios as before; a sentence said in a round of *Keep going* is in the studio's unit test.
3. **Done 2026-12-30.** **Its words in the Docs:** the tutorial *Say something while the agent works*.

## What it costs, and its limits

- Each sentence is one more message for the model to read. Nothing goes anywhere new: the farm's model already gets what you write.
- During one long answer without any tool (the model writes a big file), the sentence waits for the end of that step. The mark says so.
- Words only: a picture in the message box stays there for the next message, and the client says so.
- Not checked: the plugin on a Mac.

## Questions for the owner (answered, 2026-12-30 19:40: yes, and words only)

1. **Shall I build it after v0.2.33?** I recommend yes: it is small, and it is the only thing in Pi that people would see. *Without an answer: it waits.*
2. **Pictures too?** I recommend words only at first. *Without an answer: words only.*
