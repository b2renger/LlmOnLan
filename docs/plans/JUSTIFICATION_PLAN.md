# JUSTIFICATION_PLAN: Gemma 4's refused lone `justification` in the coding agent

**Status: approved by the owner, 2026-12-05, step 1** (the chat, 15:02: "2 yes"). Written on the owner's yes of
2026-12-04 16:57 (a plan only), by night n° 27. Step 3 posts to another project and still needs the owner's yes.

## What happens

Gemma 4 adds a `justification` to its writes and edits without the `sandbox_permissions` it belongs to. dsh refuses
the call (*invalid escalation: justification is only valid together with sandbox_permissions*), the model sends it
again without, and the task goes on one step later: **24–26 refused calls in 45 tasks** on gemma4:26b, on every
Ollama version tried (RESULTS ▸ *The Ollama trial*, 2026-12-04). Gemma 4 on vLLM showed the same (RESULTS ▸ *Model
trials*, 2026-11-06). How often Qwen3.6, the farm's model, does it was not counted (step 1 counts it); Flint's opposite habit (both fields, naming the
mode it already runs in) was fixed in the fence (RESULTS ▸ *Flint for coding*, 2026-10-23).

## What the code allows (dsh 0.1.7-rc.2, the same in 0.2.2-rc.5)

- The refusal is dsh's: `sandbox/sandbox/src/escalation.ts` `validateEscalationArgs`, unchanged in 0.2.2 (a typed
  error only). A dsh bump does not end it.
- The two fields are offered to the model whenever a confining sandbox is mounted (`fs/tool-fs/src/sandbox.ts`
  `escalationModes`, `edit.ts` `parameters`), with no setting to hide them. LOL Vibe keeps the sandbox on purpose, so
  the fields stay.
- LOL Vibe's fence runs before the call (a `PreToolUse` hook) but cannot change it: `hooks-claude-code` logs and
  ignores `updatedInput` (`src/index.ts:6, 181`). The fence can only refuse, which is what dsh does already.

## Steps

1. **Say it to the model (S).** One sentence in what LOL Vibe sends with the person's first message of a session
   (`studio.ts`, beside the recap and Plan first's prompt): *Write and edit the project's files directly; never send
   `sandbox_permissions` or `justification`.* Measured as the Ollama trial was: the five tasks × 3 on gemma4:26b
   (Ollama v0.40.21), with and without the sentence, counting the refused calls and the tasks passed; and Qwen3.6's
   five tasks × 3 once, to see it changes nothing there. Kept only if the refusals fall and no task is lost.
2. **If the sentence does not help:** nothing more in LOL Vibe. The fence refusing earlier, in its own words, saves no
   step.
3. **Upstream (the owner's call):** dsh could ignore a lone `justification` instead of refusing it (it grants nothing
   by itself). An issue on `deepseek-ai/deepseek-harness`, written by the owner or with the owner's yes.

## Not in this plan

Gemma 4's requests for tools the agent lacks (`shell`, `run_command`, `execute`, `python`: 3 to 9 a version in the same
trial): another habit, another plan if it matters.
