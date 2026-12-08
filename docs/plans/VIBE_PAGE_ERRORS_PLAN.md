# VIBE_PAGE_ERRORS_PLAN: a LOL Vibe page's errors, shown after a reply, fixed on a click

**Status: proposed, 2026-12-08 (by day). Waits for the owner's approval.** From the owner's direction of 11:28
(DECISIONS): the page is checked after the agent's reply, and **the person stays in the loop**: *"there were errors"*
and a button to send them to the agent. Nothing goes back to the agent by itself.

## Why

- **The agent never sees its page run.** After every write, `CHECK_JS` parses the project's JavaScript and sends a
  `SyntaxError` back (`studio.ts:919-1007`), but nothing runs the page. A shader that does not compile, or a script
  that throws when it runs, stays unseen.
- **Measured:** in the three rounds of the `shader-art` pilot (RESULTS ▸ *LOL Vibe's shader-art skill*), about half
  the shader pages did not compile, with the skill or without it. These were the model's own type errors
  (`vec3 = vec2`, `vec3 = 0.0`).
- **What one look at the error does:** in the Computer, sending a p5 sketch's error back once took Creative coding
  from 84 to 89 of 90 (SKETCH_RETRY_PLAN).
- **The Preview cannot be reused for this** (checked 2026-12-08, an explorer then `grep`):
  - it is a sandboxed iframe on the project's own loopback origin (`sandbox/host.mjs` `servedFrame`);
  - it reloads after a reply only while its panel shows (`project-panel.mjs` `onEnd`, `mountFrame`);
  - nothing in the client reads its console (no `console-message` anywhere in `shell/src`).

## What the person sees

After an agent reply that changed a file, in a project whose Preview page (`index.html`, or the page open in the
Preview) exists:

- **The page runs without an error:** nothing new.
- **Otherwise, under the reply:**
  - a note: *"The page shows 2 errors when it runs:"*;
  - each error on one line, with its file and line, at most five, then *"and 3 more"*;
  - a button, **Fix the errors**.
- **Nothing more happens unless the person clicks.** A click sends a message in the chat, visible as theirs: *"The
  page shows these errors when it runs. Fix them, and change nothing else:"* followed by the errors. The reply to it
  is checked the same way.
- **The note stays on the reply** (the message's record, as `planning` does). The button works once; it is gone after
  the click, or after the next message in the chat.
- **Pages with an error display of their own still show it.** `shader-art`'s runner writes the error in red on the
  page itself.

## How

**Main: a new `src/main/pageCheck.ts`.** It is given to the studio as a dependency, as `agentLib` is.
`studio.ts` stays free of Electron, because the bench (`docs/spike/ide/run.js`) runs it in plain Node.

1. **When:** after `finish()` has committed a turn that changed files. The check uses the served URL of the page the
   Preview would show.
   - One check runs at a time; a new turn cancels a running one.
   - A planning turn (it writes nothing) is never checked.
2. **The run:**
   - a `BrowserWindow` with `show: false`;
   - its own in-memory session partition, fresh for each run, so no cookies or storage of the person's;
   - the window destroyed 4 s after `did-finish-load`, and at most 10 s after the start.
3. **What the run must never start on its own:**
   - **The network:** `webRequest.onBeforeRequest` cancels every request whose origin is not the project's loopback
     origin. That covers the farm (so an agent page cannot take a seat or spend a generation), a device's
     `ws://` socket, any web address, and the LAN share.
   - **Devices and permissions:** the permission request and check handlers refuse everything (camera, microphone,
     serial, HID, USB, MIDI, Bluetooth, location, notifications). The device-picker events are cancelled.
   - **Everything else:** the audio is muted; no popup (`setWindowOpenHandler` denies); no navigation away
     (`will-navigate` is prevented); no download (`will-download` is cancelled).
4. **What it collects:**
   - `console-message` at the error level (an uncaught exception, a shader runner's compile log);
   - a request from the page's own origin answered 404 (a missing `sketch.js`);
   - `did-fail-load`;
   - `render-process-gone`.
   - **A request the check cancelled is not listed as an error.** If any was cancelled, the network errors that
     follow it (*Failed to fetch*, `ERR_BLOCKED_BY_CLIENT`) are dropped. One neutral line says instead: *"the page
     reaches outside this computer (the farm, a device or the web): that part was not run in the check"*.
   - The text is capped at 2,000 characters.
5. **Its result goes to the renderer** as a studio event tied to the turn (`pageCheck`, with the `turnId`).
   - The renderer keeps it on the reply's record (`message.pageErrors`).
   - `ui/project-panel.mjs` draws the note and the button, the way it draws *Plan first*'s actions.
   - The button sends its text through the same path as *Go ahead*.

**Cost:**
- no generation unless the person clicks;
- each click is one turn of the person's own, as any message;
- one hidden page at a time on the person's computer, for a few seconds, never on the farm.

**Privacy: nothing new leaves the computer.**
- The check runs here and cancels every request out.
- The errors reach the farm only in the message the person sends by clicking. That message holds lines of the
  project's own code, which the coding agent already reads and sends to the farm.
- The note is kept on this computer with the chat.
- So `privacy.md` needs no change. The owner may say otherwise.

## Steps

1. **`pageCheck.ts`, its safety and its collector**, with a harness scenario (`shell/test/chat-harness`, the real
   client over CDP):
   - a page with a shader that does not compile gives the note and its error;
   - a page that throws at load gives the note and its line;
   - a clean page gives no note;
   - a page that calls the farm, `fetch`es a web address and opens a `ws://` socket to a local listener at load: the
     mock farm and the listener count **zero** requests, and the note says only the neutral line.
2. **The note and the button** (`agent.en.mjs` strings, `project-panel.mjs`, the record). In the harness: the click
   sends the message with the errors; the next reply is checked; the button is gone.
3. **Measured before it is kept**, with the rule written first in the DEVLOG:
   - the `shader-art` bench's pages that do not draw get one simulated click (the same message, as one more turn);
   - **kept if** the pages that draw after one click rise clearly above the 6 of 12 of round 3, and no page that drew
     before stops drawing.
4. **Docs:**
   - `client.md`;
   - LOLVIBE_IDE_GUIDE (*"When the page has errors"*, in a person's words);
   - HUMAN_TESTS: one test of the wording and the button on the owner's laptop, within the five open.

**Size: M.** LOL Vibe.

## Not in this plan

- **The Computer's own Preview boxes:** they already have the sketch retry and their errors.
- **A check that runs the page's network parts:** that would need the person's yes for each run, so it is a later
  plan if ever asked.
- **A model that sees the page as a picture** (`read_image` of a screenshot) is another plan: it would judge the look,
  not the errors.

## Questions for the owner

1. **Approve this plan?** Recommended: yes. *Default if no answer:* nothing built; the bench's "draws" check (tests,
   approved in advance) is built anyway.
2. **The button's label:** **Fix the errors** (recommended), or one of yours. *Default if no answer:* "Fix the errors".
