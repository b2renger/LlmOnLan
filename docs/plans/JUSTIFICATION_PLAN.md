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
2. **Step 1 measured, 2026-12-06 (night n° 28): it helps Gemma 4, it failed its rule on Qwen3.6, so it is not in the
   code.** The owner chooses (below). The fence refusing earlier, in its own words, would still save no step.
3. **Upstream (the owner's call):** dsh could ignore a lone `justification` instead of refusing it (it grants nothing
   by itself). An issue on `deepseek-ai/deepseek-harness`, written by the owner or with the owner's yes.

## Step 1's result (2026-12-06, night n° 28; the rules written before any run: DEVLOG 02:35)

**The sentence measured** (`studio.ts`, a session's first message only, after the recap when there is one, before
*Plan first*'s or *Keep going*'s sentence: `(fresh && o.recap ? recap : '') + (fresh ? FIELDS_PROMPT : '') + …`):
*Never add `sandbox_permissions` or `justification` to a tool call: the project's files need neither.* The plan's own
wording (*write and edit the project's files directly*) would contradict *Plan first*'s *you cannot change any file*.
With it went two test lines, ready to put back: `studio.test.mjs` (a fresh session's prompt holds the recap, then
`S.FIELDS_PROMPT`, then the person's words; the next prompt of a live session holds no `sandbox_permissions`), and
`k24-ide.mjs`'s first answer read as `/Done\. I saw: Never add \W?sandbox_permissions\W? or \W?justification\W?[\s\S]*write index\.html/`
(the mock agent quotes its whole prompt; the page's text drops the backticks). **With the sentence and these two lines
in** (04:22–04:42, then taken out again): the studio tests 60/60, `test:chat` 2038 passed and lint clean, the k24
scenarios 8/8 (*Plan first*'s two included), the whole ordinary harness **430 passed, 0 failed**. A yes is this restore.

| Set (tonight) | Passed | Refused `justification` | Tool calls, failed | When |
|---|---|---|---|---|
| gemma4:26b, with | **14/15** | **0** | 75, 1 | 03:05–03:22, beside Qwen3.6's second *with* set until 03:17 |
| gemma4:26b, without | 13/15 | 9 (in 8 tasks) | 131, 23 | 03:22–03:33, alone |
| Qwen3.6 (the farm's vLLM), with | **6/15** | 0 | 121, 6 | 02:38–02:44, alone (the rule's set) |
| Qwen3.6, without | 11/15 | 0 | 131, 9 | 02:44–02:50, alone (added after the set above) |
| Qwen3.6, without, again | 11/15 | 0 | 145, 4 | 02:50–02:57, alone (added) |
| Qwen3.6, with, again | 12/15 | 0 | 160, 13 | 03:03–03:17, beside gemma (added) |

- **Gemma 4: its rule holds.** The refusals fell from 9 to 0 (the 12-04 trial: 26 in 45), the tasks passed 14 against
  13. Its one miss (t4, pass 2) ended at step 0 on Ollama's own error, *invalid arguments in call to tool "todo_write"
  … repair failed to produce valid JSON* (farm log 03:19:41): Gemma's malformed call, which the 12-04 trial saw once in
  45, not the sentence. **What a refusal costs** (dsh's own session logs, read in order, 04:48): after each of the 9,
  Gemma sent the edit again without the field (5) or read the file first (2), so about one step each. The calls fell
  from 131 to 75, but most of that is one run's loop without the sentence (t5, pass 1: 23 calls, 7 of the set's 10
  no-op edits, *old_string and new_string must differ*, and no refusal in it): not the sentence's.
- **Qwen3.6: its rule fails.** The rule was *at least 9 of 15 with the sentence*; its set gave 6. The three sets added
  after seeing it gave 11, 11 (without) and 12 (with): 18 of 30 with against 22 of 30 without, a gap the noise can
  hold (its earlier runs: 10 and 11 of 15), and the second *with* set shared the GPU. Its misses in every set are its
  own tests' wrong expectations (t1, t3, t5) and a speed that does not double (t2), none about the fields.
- So the sentence is **not in the code**: the rule written before the runs decides. Files:
  `results/justification-{gemma426,qwen36}-{with,without}__ide-*__20261206.jsonl`; RESULTS ▸ *The fields sentence*.

**Qwen3.6 measured again, for the question (03:38–04:10, its own rules written first: DEVLOG 03:39):** 45 tasks each
way, 18 sets in the order W O O W W O O W W O O W W O O W W O, each on its own build, alone on the GPU: **32/45 with the
sentence, 32/45 without**, 0 refused on both sides, 417 and 437 calls. Fisher's exact test p = 1.00: **no cost seen**.
The rule's 6/15 was the model's spread (its five tasks swing from 6 to 12 of 15 a set). Files:
`results/justification-qwen36-abba-{with,without}__ide-45__20261206.jsonl`.

**The owner's question** (summary n° 28): keep it for every model (Gemma 4's refusals gone, Qwen3.6 unchanged on 45
against 45), for Gemma 4 only, or drop it? Recommended: every model. *For Gemma 4 only* is more than one line, but no new path: the
PRO 6000 serves its model as `assistant`, so a test on the model's id in `studio.ts` would miss a Gemma behind an
alias; the client already resolves the model behind it (`info.underlying`) and picks its profile there
(`controller.mjs` → `models.mjs` `profileFor`, which sets the reply limit), so a profile flag carried by
`startAgentTurn` to `studio.prompt` does it (S, with its tests). *Default if no answer:* it stays out.

## Not in this plan

Gemma 4's requests for tools the agent lacks (`shell`, `run_command`, `execute`, `python`: 3 to 9 a version in the same
trial): another habit, another plan if it matters.
