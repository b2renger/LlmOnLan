# Human tests

Only what needs the owner's hands, eyes or machines: at most five open at a time, a few minutes each (the owner,
2026-12-04). Everything else is checked by the sessions: the unit suites, the client driven for real, a scratch farm
([TEST_AUTOMATION_PLAN](plans/TEST_AUTOMATION_PLAN.md)). The old list (168 tests, ids A1–Q7, cited by the DEVLOG and
the plans) is archived in [archive/HUMAN_TESTS_2026-12-04.md](archive/HUMAN_TESTS_2026-12-04.md).

**Releases under test:** client v0.2.27 and Farm app farm-v0.0.62 (2026-12-08; the PRO 6000 runs farm-v0.0.62 since 10:00). Write what you saw under a test. After
a test, put back any farm setting you changed.

**Done 2026-12-08:** the PRO 6000's update to farm-v0.0.62, your install, checked by the session (the same set-up as
before, a chat in 383 ms, a scanned page read right; DEVLOG 2026-12-08 by day).

**Done 2026-12-07:** the PRO 6000's update to farm-v0.0.60, by the session on your go (a chat, a scanned page, the
panel's state and the configuration the same as before; DEVLOG 2026-12-07 by day).

**Done 2026-12-04:** the PRO 6000's update to farm-v0.0.59 (Ollama 0.33.0 → 0.40.21, all 10 models kept, the broken
store entry moved aside; a chat and a scanned page checked by the session after your install: archive ▸ J24); client
v0.2.25 on your laptop (Open WebUI ready in 30 s).

## Now

### T5 Client v0.2.27 arrives by itself and opens (5 min, after the release)
*Needs:* your laptop on v0.2.26; v0.2.27 is published (2026-12-08 10:22, its update feeds checked). The packaged client
itself passed the release check before the tag (Open WebUI, LOL Vibe, the coding agent, the Computer, a farm chosen
during Open WebUI's first start); only the update is left to you.
1. Open LlmOnLan, then Preferences ▸ *Startup & updates* ▸ **Check for app updates**, then **Restart & install
   update** when it shows.
2. Preferences ▸ *About* ▸ *LlmOnLan (app)*. Then a question in Open WebUI and one in LOL Vibe.
3. Learn ▸ *Creative coding* ▸ **Run all**.

*Expect:* *LlmOnLan (app)* says 0.2.27; Open WebUI ready as before (about 30 s), both answer; the lesson's sketch
draws in its Preview (a sketch that failed on its own code is now asked for once more, without a word to you).
- [X] Done · Found:ok

### T1 The Trace box draws a picture as an SVG (15 min, a quiet moment)
*Needs:* the PRO 6000 with ComfyUI closed; a laptop; a chart screenshot and a phone photo of a drawing.
1. Farm panel ▸ **Plugins** ▸ *SVG tracer* ▸ **Enable** (6.7 GB, about 8 min; the bar may stand still and say *still
   receiving*). If it ends *"Its switch stays on for that restart."*: stop the farm and start it again.
2. Laptop: Computer ▸ ＋ *Think* ▸ **Trace** ▸ its **?**. Drop the chart on the Image box ▸ **Run all**.
3. On the box choose *A photo*, drop the photo ▸ **Run all**. Wire it into a **File** box named `out/trace.svg`, run,
   open the file in a browser.

*Expect:* *SVG tracer up*; the chart redrawn in seconds with real text; the photo in up to two minutes, recognisable;
in the browser the SVG's words are text you can select. Turn the switch off after if you do not want it on for a class.
- [X] Done · Found: Not OK, even if the svg tracer is on : "the farm offers no svg tracer in the farm panel."
  → (session, 12:03) The tracer was switched on at 11:49 but **did not start: no room on the GPU** (farm.log: 17.3 GB
  free; it needs about 10 GB beside document reading's 9 GB and a 7.6 GB margin). The farm's own way: **restart the
  farm with the switch on** (its chat memory is then sized with the tracer's share), at a quiet moment. The box's
  sentence was wrong ("offers no SVG tracer"): the next client says *"switched on but not running … restarting the farm
  makes room"*. Run T1 again after that restart.

### T2 "Your reply is ready" brings LlmOnLan forward (2 min)
*Needs:* the laptop on v0.2.25 or later, outside Windows' "Do not disturb" hours.
1. LOL Vibe: ask for a 600-word story, then minimize LlmOnLan before the reply ends.
2. Click the Windows notification when it shows. Again with LlmOnLan behind another window (not minimized).

*Expect:* each click brings LlmOnLan to the front, on that chat.
- [X] Done · Found: OK

### T3 Pictures pasted in a project chat (2 min)
*Needs:* a client on v0.2.25 or later, a Google Sheet with a picture in a cell, the farm on Qwen3.6.
1. LOL Vibe ▸ **New chat**. Open the side panel (the **Project** or **Page** button at the top of the chat), its
   **Project** tab, type a name, **New project**: the panel shows the project's Files, and the chat is tied to it.
   A chat with only **Page** is a plain chat, where nothing takes a picture yet (below).
2. In that chat, paste: a Sheet cell holding a picture; a row with text and pictures; a screenshot (Win+Shift+S).
3. Drop a PDF on the message box.

*Expect:* the picture cell gives a sentence naming `refs/pasted-1.jpg` and the picture in Files; the row its text and a
sentence per picture; the screenshot `refs/image.jpg`; the PDF a short message saying what works.
- [X] Done · Found: NOT OK does not work in lol vibe but works on owui and computer
  → n30, 2026-12-08 14:44, in your client with your `sample.pdf`, dragged from Explorer onto the message box: nothing,
  as you saw. The open chat, and another one in the sidebar, have only **Page**: they are **plain** chats. Only project
  chats take a picture or a file (PICTURE_TO_PAGE ▸ *What exists*), and a plain chat says nothing. Run again from
  step 1: the project-chat path was run only in the harness (the same drop on a project chat's message box is `k34`,
  passes), never in a packaged client, which would have needed a project in your data folder. Your answer (15:03): a
  drop goes with the message, Shift adds it to the project: [DROP_TO_MESSAGE_PLAN](plans/DROP_TO_MESSAGE_PLAN.md),
  waiting for your yes; T3 is rewritten once it is built.

### T4 The Spark switches to vLLM (10 min)
*Needs:* spark-59f9, up for a while (not just booted); the arm64 AppImage of
[farm-v0.0.62](https://github.com/b2renger/LlmOnLan/releases/tag/farm-v0.0.62) (the newest; 0.0.59 or later has what
this test needs, 0.0.61 also keeps no web search on the Spark's disk, and 0.0.62 kills no other program after a restart).
1. Update the Spark's Farm app to farm-v0.0.62.
2. Panel ▸ vLLM section ▸ **Serve with vLLM** (Qwen3.6). Then a chat from a laptop.

*Expect:* vLLM serving in about 3 minutes, no *Engine core initialization failed*; the chat answers. If it fails, copy
the panel's sentence here: a session reads the rest over the network.
- [X] Done · Found: OK

### T6 A LOL Vibe page's errors, and "Try to fix the errors" (5 min)
*Needs:* the next client (VIBE_PAGE_ERRORS_PLAN and the `shader-art` skill), or a test build a session makes on your
word; the farm on Qwen3.6. The note, the button and the message were run in the real page by the harness (`k32`);
left to you: the wording, and whether it helps.
1. In LOL Vibe, a project chat: *"Fais un fond animé en shader pour la page d'accueil"*, or a shader request of yours.
2. About 5 seconds after the reply: a note under it, *"The page shows N errors when it runs:"* with each error and its
   line, or none if the page runs clean. With a note, press **Try to fix the errors** once.
3. Ask for a page that loads three.js from the internet (*"a cube with three.js from a CDN"*).

*Expect:* the note names the line; the button sends your message with the errors, and the next reply fixes them or
gets its own note; no sound or window appears during the check; step 3's note says the page *was not checked*.
- [ ] Done · Found:

## Later: only with people or machines a session does not have

One line each, with the archive's ids; the steps are in the archive, and a session writes the test here, short, when
its time comes. The rest of the archive is checked by the suites or goes to the sessions
([TEST_AUTOMATION_PLAN](plans/TEST_AUTOMATION_PLAN.md) ▸ *The triage*).
- A class: 10 or more laptops on one farm, students' judgement of Plan first (J4, J16 steps 6–7, F11, G14).
- Mac and Linux: install, first start, update, the Mac's prompts, a Mac farm (E1–E4, C8, N5).
- A fresh or second Windows laptop: first start offline, behind a proxy, a download cut, a USB stick pulled (B1,
  B3–B6, C6, A23).
- Two laptops or another network: seats between people, a share opened elsewhere, another subnet, Wi-Fi roaming, a
  room with two farms (D1, D2, D6–D10, D12, D15; A28 on a Mac: on Windows the release check runs it whole).
- Devices: a microphone (quiet and noisy rooms, French), a camera, speakers, a DMX light, a board on USB and on Wi-Fi,
  the browser's microphone prompt (A18, A19, A21, F1, F2, F4–F10).
- Home Assistant on the office Green (H1–H4).
- The Spark: the AppImage, vLLM, llama.cpp, Model storage, a reboot (L1–L4, M2).
- Other machines: the 4070 and 4080 cards, a PC with no NVIDIA GPU, a fresh Blackwell PC, the oldest office laptop, a
  ComfyQ box (K5–K7, K18, A17, A20).
- The PRO 6000 rebooted, launch at login (M1). farm-v0.0.62 (review n° 30's H1) is installed since 2026-12-08: restart Windows
  with the farm running (no Quit), log in, and check that nothing else closed when the Farm app opened; farm.log may
  name numbers "left alone" (the old run's, now other programs'), and the farm starts.
- Yours alone: the look and feel (A6, A13, A32, J19), your own client data after an update (A30), a GitHub token (G9),
  your files on F: (O1b).
