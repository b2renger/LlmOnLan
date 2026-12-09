# VIBE_REDESIGN_PLAN: the model's name, a live "it is working" line, and a calmer LOL Vibe

**Status: approved by the owner, 2026-12-09 (15:00: "1 yes 2 yes 3 yes 4 yes, build everything now"): all four parts, built in order A, B, C1+C2, C3. Built by day the same afternoon (DEVLOG 2026-12-09 15:00–16:05), not released; A's Open WebUI half ships with the next Farm app.** *Send turning into Stop* (B) was built with the composer card (C1). The owner's points of 2026-12-09 14:37 (the chat):

1. "we do not know what model actually runs, when we are on OWUI or Lol vibe: we need the name of the model displayed"
2. "The page reaches outside this computer … I have this message often, what does it mean?": **answered and fixed the
   same day** (a web font or stylesheet set it; the note now names the host: DEVLOG 2026-12-09 14:37, commit 0645546).
   Not part of this plan.
3. "we need a way better user feedback to know when the model is working and generating"
4. "the UI/UX of this lol vibe panel is really not great we should work on something slick, modern and minimalist"

**The picture:** [mockups/VIBE_REDESIGN_MOCKUP.html](mockups/VIBE_REDESIGN_MOCKUP.html). Open it in any browser: it
shows two moments of the window at its real size (a project chat while the agent works; a plain chat with the model
menu open), and the six moments of the live line. Shell colours, font and radii from
[design.md](../context/design.md); nothing in it loads from the network.

Client, plus one small farm change (part A2). Size **L** in all, in four steps that each end tested and usable.

## Today (read in the code, 2026-12-09)

- **The model's name.**
  - The farm knows it: `/lol/self` says `backend.model` "Qwen3.6 35B-A3B · NVFP4" and `models[].underlying`
    (`farm/src/snapshot.js:49-51, 235`).
  - LOL Vibe's picker shows only the alias (`ui/model-picker.mjs:145`, `new Option(id, id)`). The name sits in the
    small grey line under the title ("assistant (Qwen3.6 35B-A3B · NVFP4) · vllm · seats · GPU · tok/s",
    `ui/strip.mjs:39-45`), easy to miss.
  - Open WebUI shows `assistant`. The farm's `GET /v1/models` (LiteLLM's, passed through by the seat gate,
    `farm/src/seats.js:84, 336`) carries ids only.
  - Open WebUI 0.13.3 displays a model's `name` when the list has one: `routers/openai.py:750`,
    `'name': model.get('name', model_id)`. It re-reads the list within a second: the list's cache lives
    `MODELS_CACHE_TTL` = 1 s (`openai.py:703`, `env.py:1039`), and the base-model cache is off by default and in our
    env (`config.py:362`). The names are not written to its database, only kept in memory to announce a model that
    comes or goes (`utils/models.py:94-117`). Our env sets no `prefix_id` (which would rewrite the name, `openai.py:660`).
- **While a reply is on its way** (map by the `search` explorer, checked):
  - A seat wait shows a grey card and a "Waiting for a seat…" button (`app/seat-wait.mjs:249-291`).
  - Between Send and the first word there is only a caret (`thread.css:139-144`): no event says the farm is reading
    the prompt.
  - Thinking shows "Thinking… 8s", live (`render/thread-view.mjs:343-347, 655-664`).
  - While the answer is written, nothing counts. The renderer counts the pieces (`controller.mjs:591-594`) but shows
    the speed only at the end (`net/run.mjs:116`). The tok/s in the grey line is the farm's *last* reply's, refreshed
    on the farm's tick (`ui/strip.mjs:51`).
  - The coding agent: a tool call's start arrives with its name and file (`studio.ts:372-381`) and is stored, but
    nothing is drawn until it ends (`projects/agent.mjs:65-77`). The step log sits inside the folded "Thought for"
    block. The page check after the reply shows nothing while it runs (`studio.ts:603-616`).
  - The chat list shows nothing while a chat's reply streams (`ui/sidebar.mjs`).
- **The look** (the harness's screenshots, `k36-preview-phone.png`, `p2-shots-*`):
  - Three bordered buttons sit above the message box (Plan first, Add to message, Add to project's code). The box is
    squeezed between them and the meter.
  - The Project panel opens with eight bordered buttons on two rows (Other project, Open folder, Open in browser, Share
    on the LAN, Keep going until done, Use the Computer, Schedule…, Skills…), then a model note, then the file list
    beside four more tabs and the Preview's own row of buttons. The page gets what is left.

## The proposal

### A. The model's name, in both places (point 1) — S

1. **LOL Vibe:**
   - The chat header gets a model chip at its right: the farm's dot (green ready, amber full or waiting: design.md's
     colours), then the model's short name ("Qwen3.6 35B-A3B", the part before " · ").
   - The chip opens a menu:
     - each model the farm serves, by its full name, with its alias in grey (`assistant`);
     - the farm's line from under the title (engine, seats in use, context per chat, the last reply's speed).
   - The select and the grey line go. The value sent stays the alias, so nothing else changes. With no name from the
     farm (an older farm), the chip shows the alias as today.
2. **Open WebUI:**
   - The seat gate adds `name` to each model of `GET /v1/models` and `GET /models` (not `/v1/models/<id>`): the
     model's full name from the snapshot ("Qwen3.6 35B-A3B · NVFP4").
   - The id stays `assistant`. Chats, the default model, the coding agent and agent pages are untouched.
   - Open WebUI's own picker then reads "Qwen3.6 35B-A3B · NVFP4". No Open WebUI change, no env, no REST call: the
     farm describes its model in the list it already serves.
   - **The owner's call (the prime directive is theirs to read):** `name` is not in the OpenAI spec, and Open WebUI
     shows it only because of the line above in its router, which no documentation promises. If a later Open WebUI
     stops reading it, its picker falls back to `assistant` by itself: a version bump never forces a LOL change.
   - How: only on those two GET routes, the gate asks LiteLLM without `accept-encoding`, reads the small JSON (cap
     1 MB, else passed through as it came), adds the names, and fixes `content-length`.
   - Ships with the next Farm app. A client on an older farm keeps `assistant` in Open WebUI.
   - Test: `farm` unit test of the rewrite (a name added, an unknown id left alone, a non-JSON body passed through);
     the harness's mock farm gets the field; a real check on a scratch farm with Open WebUI's picker.

### B. The live line (point 3) — M

**One line under your message, from Send to the end**, where the answer will appear:
- a breathing dot (green; amber while waiting for a seat);
- what is happening now;
- the seconds, ticking.

Motion stops under `prefers-reduced-motion`. The six moments (the mockup's section 3):

| Moment | The line | From (all exist but two) |
|---|---|---|
| The farm is full | *Waiting for a seat · 2 of 2 in use · 0:12 · it sends by itself* | seat-wait's state; its long sentence stays under a *Why?* |
| Sent, no word yet | *Reading your message · 0:03* | the time between Send and the first piece (no new event) |
| Thinking | *Thinking · 0:08* (the thought stays folded under it) | today's reasoning stream |
| Writing | *Writing · about 312 tokens · about 41 a second* | the stream's pieces counted live (`controller.mjs:591`): a piece can hold several tokens (vLLM under load, MTP), hence "about"; the end's stats use the stream's `usage` when it comes |
| A tool (the agent) | *Editing `script.js` · round 2 of 8 · 0:14* | the tool call's start (`studio.ts:372-381`), today unused |
| The page check | *Checking the page · a few seconds* | **new**: one `pageCheck: 'start'` event from `checkAfter` |

- The agent's finished steps show as short lines above the live line, each with a check or a cross (✓ Read
  `index.html`, ✓ Edited `style.css` · 2 changes), as the mockup shows. They are no longer folded inside "Thought
  for". The long log stays in the fold.
- **The chat list:** a small breathing dot on a chat whose reply is on its way, so a person who opens another chat
  still sees it working.
- **Send becomes Stop in place**: one round button (an arrow, then a square). Today Send and Stop are two buttons.
- When the reply ends, the line becomes today's stats line ("412 tokens · 96 tokens a second · first word after
  0.4 s").
- Test:
  - a pure `liveLine(state)` → text (unit, every moment above);
  - a harness scenario that walks a plain reply and an agent turn over the mock farm and the mock dsh and reads the
    line at each moment, with screenshots;
  - the seat wait's existing scenarios keep passing.

### C. A calmer panel (point 4) — L, in two steps

What a button does does not change; where it sits and how loud it is does.

- **Rules:**
  - one quiet row per area;
  - secondary actions in a menu;
  - icons carry their name on hover and for a screen reader (`aria-label`, the old label);
  - fewer borders; the work (the chat, the page) gets the room.
  - The shell's tokens, Inter and the radii stay (design.md). Light and dark both.
- **C1. The composer, one card** (the mockup's both frames):
  - the text on top;
  - one row under it:
    - **+** (a menu: *Add a picture to the message*, *Add a picture to the project's code*);
    - in a project chat, **Plan first** and **Keep going until done** as two toggles;
    - the context meter as a small ring (the number on hover and for a screen reader);
    - the round Send/Stop button.
  - The three buttons above the box go.
- **C2. The chat header:** the title, then *System prompt* and *Project* as quiet text buttons, then the model chip
  (A1).
- **C3. The Project panel:**
  - One header line:
    - the project's name with a menu: switch, new project, *Other project…*;
    - three icons: open folder, open in browser, share on the LAN;
    - **⋯** for *Schedule…*, *Skills…* and *Use the Computer* (a toggle);
    - Chat · Split · Panel at its right, as today.
  - *Preview · Code · Changes · History* become one segmented control. The file becomes a small menu beside it, not a
    column.
  - The Preview's tools (reload, annotate, the size menu, turn) become icons over the frame, and the frame takes the
    rest of the height.
  - The "is good at editing code" note goes into the model chip's menu.
- **Not changed:**
  - the words of the help;
  - the keyboard (Enter sends, Shift+Enter breaks a line);
  - the Computer's surface;
  - Open WebUI's look, which is its own (design.md).
- **Tests:**
  - Every harness scenario that clicks a button that moves gets its new path. At least 24 of the 114 scenario files
    use the composer's, the picker's or the Project panel's selectors (counted 2026-12-09; a click by label adds more).
    Each step lists the ones it touched.
  - Light and dark screenshots of each area.
  - An accessibility pass: each icon button has a name, the menus open and close with the keyboard, focus is visible.

### Order, and what each step ends with

1. **A** (S): the chip and its menu in LOL Vibe; the farm's `name`. A test build, plus a Farm app build for the Open
   WebUI half.
2. **B** (M): the live line, the list's dot, Send/Stop in place. A test build.
3. **C1 + C2** (M): the composer card and the header. A test build.
4. **C3** (M): the Project panel. A test build.

Each step updates the guide ([LOLVIBE_IDE_GUIDE](../LOLVIBE_IDE_GUIDE.md)), [client.md](../context/client.md), the
in-app empty-state text that names a moved button, and HUMAN_TESTS (one short look per step: "does it feel calmer,
can you find X").

## Risks

- **Things in menus are harder to find on a first day.** The guide and the empty-state text name the menus. Each icon
  says its old label on hover. The two toggles a teacher uses most (Plan first, Keep going) stay in sight.
- **The harness:** many scenarios click by label. Step C3 is mostly their update. Its size is that work, not the CSS.
- **Open WebUI on an older farm** keeps `assistant` until the farm is updated. Nothing breaks.
- **A long model name** in the chip is cut with an ellipsis; the menu shows it whole.

## Questions for the owner (a yes per part)

1. **A in LOL Vibe**, the model chip and its menu? Recommended yes. *Default if no answer: not built.*
2. **A in Open WebUI**: the farm adds a `name` to its model list, so Open WebUI's own picker shows the model? It
   reaches a person's Open WebUI only with the next Farm app (the farm runs `farm-v0.0.62`). Recommended yes.
   *Default if no answer: not built; Open WebUI keeps showing `assistant`.*
3. **B**, the live line, the dot in the chat list, Send turning into Stop? Recommended yes. *Default if no answer: not
   built.*
4. **C1 + C2 and C3**, the calmer composer, header and Project panel, after a look at the mockup? Recommended yes, after
   A and B. *Default if no answer: not built; the plan waits.*

## Not in this plan

- The Computer's surface.
- Settings.
- The connection screen.
- The Farm app.
- A theme change: the tokens stay ComfyQ's.
- Open WebUI's look.
