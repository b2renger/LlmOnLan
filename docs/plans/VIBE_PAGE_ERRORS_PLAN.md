# VIBE_PAGE_ERRORS_PLAN: a LOL Vibe page's errors, shown after a reply, fixed on a click

**Status: built 2026-12-08, by day (steps 1–4; kept by its rule: RESULTS ▸ *LOL Vibe's page check*); approved by the
owner, 2026-12-08** (the chat, 11:42: "1 yes 2 Try to fix the errors, build it";
DECISIONS). Proposed the same day, from the owner's direction of 11:28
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
- **How it loads libraries:** it loads them from the internet, as written. The file server sets no policy and main
  has no request filter. The chat's own page sandbox maps p5, three and d3 to bundled copies; the project Preview
  does not.

## What the person sees

After an agent reply that changed a file, **the page checked** is the project's `index.html`, or, without one, the
single `.html` the turn changed (otherwise nothing is checked; main does not know which page the Preview has open).

- **The page runs without an error:** nothing new.
- **The page has errors, under the reply:**
  - a note: *"The page shows 2 errors when it runs:"*;
  - each error on one line, with its file and line, at most five, then *"and 3 more"*;
  - a button, **Try to fix the errors** (the owner's label).
- **The page loads code from the internet** (a `<script src>`, a module or a worker from another address, such as
  three.js from jsDelivr): one line, *"This page loads code from the internet (cdn.jsdelivr.net): it was not checked."*
  No error list and no button.
  - Without that code the page would throw errors it does not have (`THREE is not defined`).
  - Mapping it to the chat's bundled copies could mean another version (the bundled three.js is r160 UMD; the skills
    target r187 modules).
  - The `threejs` skill puts three.js in the project (the owner's answer of 09:58), so its pages are checked whole.
- **Nothing more happens unless the person clicks.** A click sends a message in the chat, visible as theirs: *"The
  page shows these errors when it runs. Fix them, and change nothing else:"* followed by the errors. The reply to it
  is checked the same way.
- **The note stays on the reply** (the message's record, as `planning` does). The button works once; it is gone after
  the click, or after the next message in the chat.
- **Pages with an error display of their own still show it.** `shader-art`'s runner writes the error in red on the
  page itself.

## How

**One collector, `src/main/pageCheck.ts`.**
- It exports `collectPageErrors(webContents, { origin, capMs })`, used by both:
  - the client, given to the studio as a dependency, as `agentLib` is; `studio.ts` stays free of Electron, because the
    bench runs it in plain Node;
  - the bench's "draws" check (tests, approved in advance), which loads it from `shell/build/main` in its own Electron
    script.
- So the measure in step 3 runs the code that ships.

1. **When:** after `finish()` has committed a turn that changed files.
   - One check runs at a time; a new turn cancels a running one.
   - A planning turn (it writes nothing) is never checked.
2. **The run:**
   - a `BrowserWindow` with `show: false`, 640 × 400 (a full-screen raymarcher must not stall the GPU the visible app
     shares on a school laptop);
   - its own in-memory session partition, fresh for each run, so no cookies or storage of the person's;
   - the window destroyed 4 s after `did-finish-load`, and at most 10 s after the start.
   - **A page that never returns** (a busy loop at load): at the cap its renderer is ended
     (`forcefullyCrashRenderer`, not only `destroy`). The note then shows the sandbox's own sentence: *"did not answer
     in time — the code may be looping"*.
3. **What the run must never start on its own.** An origin here is the scheme, the host and the port: the project's
   loopback server is `http://127.0.0.1:<its port>`, and the farm on the same machine (`127.0.0.1:4000`) is another
   origin.
   - **The network:** `webRequest.onBeforeRequest` cancels every request whose origin is not the project's. That covers
     the farm (so an agent page cannot take a seat or spend a generation), a device's `ws://` socket, any web address,
     and the LAN share.
   - **Devices and permissions:** the permission request and check handlers refuse everything (camera, microphone,
     serial, HID, USB, MIDI, Bluetooth, location, notifications). The device-picker events are cancelled.
   - **Everything else:** the audio is muted; no popup (`setWindowOpenHandler` denies); no navigation away
     (`will-navigate` is prevented); no download (`will-download` is cancelled); no dialog (`disableDialogs`: `alert`,
     `confirm` return at once); **no print** (added when built: a page's `print()` held Electron's main process, so
     every document of the check gets a `print()` that does nothing before its own scripts, through Chromium's
     `Page.addScriptToEvaluateOnNewDocument`; without it, no check).
4. **What it collects:**
   - `console-message` at the error level (an uncaught exception, a shader runner's compile log);
   - a request from the page's own origin answered 404 (a missing `sketch.js`), except `/favicon.ico`, which Chromium
     asks for on every page;
   - `did-fail-load`;
   - `render-process-gone`;
   - the stall above.
   - **What the check cancelled is not an error:**
     - a cancelled script, module or worker is the *"loads code from the internet"* case above;
     - a cancelled data request (`fetch`, a socket, a picture): the network errors that follow it are dropped
       (*Failed to fetch*, `ERR_BLOCKED_BY_CLIENT`), and one neutral line is added: *"the page reaches outside this
       computer (the farm, a device or the web): that part was not run in the check"*. The other errors and the
       button stay.
     - *Changed 2026-12-09* (the owner saw that line "often" and asked what it meant): a web font or a stylesheet is
       cancelled with no line (no code waits for it; a Google font alone gave every page the line), and the line
       names where the page went: *"The check runs the page offline: what it gets from example.org was not loaded,
       and the code that uses it did not run."* (`pageCheck.ts` `reachedHosts`, k32 steps 4–5).
   - The text is capped at 2,000 characters.
5. **Its result goes to the renderer** as a studio event tied to the turn (`pageCheck`, with the `turnId`).
   - The renderer keeps it on the reply's record (`message.pageErrors`).
   - `ui/project-panel.mjs` draws the note and the button, the way it draws *Plan first*'s actions.
   - The button sends its text through the same path as *Go ahead*.

**Cost:**
- no generation unless the person clicks;
- each click is one turn of the person's own, as any message;
- one small hidden page at a time on the person's computer, for a few seconds, never on the farm.

## Steps

1. **`pageCheck.ts`, its safety and its collector**, with harness scenarios (`shell/test/chat-harness`, the real
   client over CDP):
   - a page with a shader that does not compile: the note and its error;
   - a page that throws at load: the note and its line;
   - a clean page: no note (and no `/favicon.ico` line);
   - a page loading p5 from jsDelivr: the *"loads code from the internet"* line, no error, no button;
   - a page that calls the farm, `fetch`es a web address and opens a `ws://` socket to a local listener at load: the
     mock farm and the listener count **zero** requests, and the note says only the neutral line;
   - a page with `while (true) {}` at load: ended within the cap, the looping sentence, the main window responsive.
2. **The note and the button** (`agent.en.mjs` strings, `project-panel.mjs`, the record). In the harness: the click
   sends the message with the errors; the next reply is checked; the button is gone.
3. **Measured before it is kept**, with the rule written in the DEVLOG before the run:
   - the `shader-art` bench's pages that do not draw get one simulated click (the same message, as one more turn);
   - **kept if at least half of the pages that failed draw after one click, and no page that drew before stops
     drawing**;
   - this measures the ceiling: the bench always clicks, a person may not.
4. **Docs:**
   - `client.md`;
   - LOLVIBE_IDE_GUIDE (*"When the page has errors"*, in a person's words);
   - HUMAN_TESTS: one test of the wording and the button on the owner's laptop, within the five open.

**Size: M.** LOL Vibe.

## Not in this plan

- **The Computer's own Preview boxes:** they already have the sketch retry and their errors.
- **A check that runs the page's network parts:** that would need the person's yes for each run, so it is a later
  plan if ever asked.
- **The chat's bundled copies for a CDN library:** possible later, version by version.
- **A model that sees the page as a picture** (`read_image` of a screenshot) is another plan: it would judge the look,
  not the errors.

## Questions for the owner

1. **Approve this plan?** That includes:
   - the hidden check that cancels everything outside the project;
   - **the privacy reading: nothing new leaves the computer.** The check runs here and cancels every request out. The
     errors reach the farm only in the message the person sends by clicking, which holds lines of the project's own
     code, as the agent already sends. The note stays with the chat on this computer. So `privacy.md` is unchanged.

   Recommended: yes. *Default if no answer:* nothing built; the bench's "draws" check (tests, approved in advance) is
   built anyway, as the shared collector.
2. **The button's label:** **Try to fix the errors** (recommended), or one of yours. *Default if no answer:* "Fix the errors".
