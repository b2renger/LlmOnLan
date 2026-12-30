# Sessions: the thread the owner and Claude share

One file per work session, named by its date and its number: `2026-12-30-n50.html` (`.md` up to n° 49; owner, 2026-11-14: sessions now run
by day too, so a day can hold two). The three first ones kept their date alone (`2026-11-12.md` to `2026-11-14.md`, n° 1
to 3): links point at them.
A session starts by reading [DECISIONS.md](DECISIONS.md) (the owner's standing decisions; it copies the owner's chat
answers there first), then [FIELD_NOTES.md](FIELD_NOTES.md) (what happened when people used LlmOnLan, written by the
owner after a class) and the **five last** summaries, and ends by writing one.

**Owner:** answer the questions in the chat, where they are asked; the next session copies the answers into
DECISIONS.md. You can also edit any of these files: a line that starts with `> owner:` is an instruction or a comment
for the next session, and it outranks the summary's own "Next".

## The sum-up: where each thing the owner asked for stands

Since 2026-12-30 (owner, 13:56: *"Record this sum up as a timestamped html file […] we will need this kind of reporting for each session"*), each session, by
night or by day, also ends with **a sum-up for the owner**: `docs/reports/summary-<date>-<hhmm>.html`, its time read from the clock by the
command that writes it. Copy the newest one there. It holds, in this order:
1. `asks`: **one row for each thing the owner asked for** that is not finished, in their words, with its state (*Measured, Built, Read, Under way, Planned, Waits* and on whom)
   and what came out, in one or two sentences. A result is told once in the chat **and** here. Nothing they asked for is left out because it did not move.
2. `measured`: the figures behind the rows, as small tables.
3. what the owner asked to be explained since the last one, with a drawing when it shows more than words.
4. `questions`, then `next`, with what waits for the owner.

It is written for the owner, who has not followed the work: no code names, each term said in plain words. The report below stays the thread for the next
session; it links to the sum-up and does not repeat its table.

## A page for each task

Since 2026-12-30 (owner, 16:34: *"At the end of each task you achieve I'll need a report summary in html format, it will help me keep up with the rythm"*). The minute a task ends, by day or by night:
`node docs/reports/task.mjs <name> <body.html>`. It writes `docs/reports/<date>-<hhmm>-<name>.html`, the time read from the clock, and puts it at the top of
[docs/reports/index.html](../reports/index.html), the one page the owner keeps open. One screen or two, for the owner: what was asked (in their words), the answer first, the pictures or the film that show it, the few figures
behind it, what it changes, and what it needs from them. Its pictures go in `docs/reports/assets/<date>/`. The path goes in the chat. A task is a thing the owner asked for, or an item of the plans: not each commit.

## What a report holds

Since 2026-12-30 (owner: *"I would like the daily reports to be html they could include images, videos and other type of
assets, they should tell what as been done, what needs to be answered and what is next"*), a report is an **HTML page**:
`<date>-n<number>.html`, copied from [template.html](template.html), styled by [report.css](report.css) (linked, never
copied into the page). Open it in a browser. The reports before it are Markdown and stay so. The words *summary* and
*report* mean the same file.

Its three parts, in this order, then the details:

| `id` | What it holds |
|---|---|
| `release` | only when a release is ready: what it brings, and the HUMAN_TESTS to run before the tag |
| `done` | one `article` per thing done, titled by what is different now for a person; its picture or film; its proof in `<p class="proof">` |
| `questions` | what the owner must answer, at most five, `q1` to `q5`: each stands alone, with *Recommended* and *If no answer* |
| `next` | `objective` with its *Done when* and side task, then the `queue` |
| `details` | `not-done`, `found`, `run` (model, branch, commits) |

These ids never change: a session finds a part by them (`grep -A40 'id="questions"' docs/sessions/2026-12-3*.html`), in
the five last reports or in all of them.

**Pictures, films, sounds, 3D views** go in `docs/sessions/assets/<date>-n<number>/`, linked by a relative path. Use one
wherever it shows the thing better than a sentence: a screen before and after, a run filmed, a generated result, a chart
of a measure. Each has an `alt` or a caption that says what to look at, in words a search finds.
- They are **published with the repository**, like the text: only our own test material and our own windows, never a
  person, somebody's chat or document, or the rest of a desktop.
- They stay in git for ever: a picture under 500 KB (`.webp`), a film under 5 MB (`.mp4`), at most 10 MB a report.

**The owner's lines:** a line that starts with `> owner:`, or a `<p class="owner">`, anywhere in a report.

Rules for the writer:
- **Facts with their evidence.** "Passed" names the command and the count; "measured" names the number and where the raw
  result is. What was not checked is said as such.
- **No secrets and nothing about a person:** no password, token, name of a student, text of a chat or a document.
- **Look at it once** in a browser before the commit (headless is enough): every picture and film loads, nothing is cut.
- **Short:** the summary is read five at a time, every session. The detail goes to [the DEVLOG](../DEVLOG.md).
- **The session number** is the count of dated files here (`20*.md` and `20*.html`), plus one. Every fifth (5, 10, 15…) is an adversarial review (the skill
  `lol-review`); its findings go to `docs/reviews/`, and its summary says which ones are fixed.

The procedure itself: the skill `lol-session` (`.claude/skills/lol-session/SKILL.md`). The rules it runs under:
[CLAUDE.md](../../CLAUDE.md) ▸ *How we work*.
