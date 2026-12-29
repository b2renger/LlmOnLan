# Sessions: the thread the owner and Claude share

One file per work session, named by its date and its number: `2026-11-14-n4.md` (owner, 2026-11-14: sessions now run
by day too, so a day can hold two). The three first ones kept their date alone (`2026-11-12.md` to `2026-11-14.md`, n° 1
to 3): links point at them.
A session starts by reading [DECISIONS.md](DECISIONS.md) (the owner's standing decisions; it copies the owner's chat
answers there first), then [FIELD_NOTES.md](FIELD_NOTES.md) (what happened when people used LlmOnLan, written by the
owner after a class) and the **five last** summaries, and ends by writing one.

**Owner:** answer the questions in the chat, where they are asked; the next session copies the answers into
DECISIONS.md. You can also edit any of these files: a line that starts with `> owner:` is an instruction or a comment
for the next session, and it outranks the summary's own "Next".

## What a summary holds

```markdown
# Session 2026-11-12 (n° 1)

**Ran:** 02:00 to 06:55, by night. **Model:** Sonnet 5.5. **Branch:** main, abc1234 → def5678 (backed up to `night`).

**RELEASE READY** (only when it is; early, for small batches): what the unreleased work brings, and the HUMAN_TESTS to
run before the tag, each ready to run in minutes.

## Done
- What changed, each with its evidence: the test that passed, the number measured, the commit.

## Not done, and why
- What was planned and dropped or left half-way, and what state it is in.

## Found
- Bugs, surprises, facts that contradict a doc. Each one fixed, or filed in docs/plans/README.md.

## Next objective
One objective, precise enough to start on without this conversation, from an approved plan or the plans list.
**Done when:** what will be true, checkable (a test passes, a file exists, a number is measured).
**Side task** (at most one, small): …

**Queue** (taken in order when the objective is done or blocked):
1. …

## Questions for the owner
At most five, the same ones the session's final chat message asks. Each: a decision only the owner takes, the choice
recommended, and *Default if no answer:* what the next session does. Never one that DECISIONS.md answers.
```

Rules for the writer:
- **Facts with their evidence.** "Passed" names the command and the count; "measured" names the number and where the raw
  result is. What was not checked is said as such.
- **No secrets and nothing about a person:** no password, token, name of a student, text of a chat or a document.
- **Short:** the summary is read five at a time, every session. The detail goes to [the DEVLOG](../DEVLOG.md).
- **The session number** is the count of dated files here (`20*.md`), plus one. Every fifth (5, 10, 15…) is an adversarial review (the skill
  `lol-review`); its findings go to `docs/reviews/`, and its summary says which ones are fixed.

The procedure itself: the skill `lol-session` (`.claude/skills/lol-session/SKILL.md`). The rules it runs under:
[CLAUDE.md](../../CLAUDE.md) ▸ *How we work*.
