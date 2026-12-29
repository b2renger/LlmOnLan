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
