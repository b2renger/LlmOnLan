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

**The test build for T6 and T7** (2026-12-09 10:30; the first one, 0.2.27+n30, was T3's): copy
`C:\Users\ateliernum\Documents\code\LlmOnLan\shell\dist\LlmOnLan-Setup-0.2.27+n30.2-windows-x64.exe` (120 MB, unsigned:
Windows may ask *More info ▸ Run anyway*) to your laptop, close LlmOnLan, run it. It installs over 0.2.27+n30 or
v0.2.27 and keeps your data folder; *About* says 0.2.27+n30.2; the next release installs over it by itself. It holds the
unreleased changes (DEVLOG 2026-12-09): pictures with the message, the page's errors and **Try to fix the errors**, the
Trace box's sentence, the `shader-art` skill, and today's two fixes: the coding agent's room for a page written anew
(Qwen3.6: 8,192 → 24,576 tokens a step) and no meter in a project chat.

### T7 Your debug panel again (3 min)
*Needs:* the test build 0.2.27+n30.2 above; the farm on Qwen3.6; the project chat of your screenshot of 2026-12-09.
1. In that project chat, ask again: *"add a debug UI that can be hidden so I can tweak the parameters"* (or press
   ⟳ on the reply that stopped).
2. Look beside **Send**.

*Expect:* 1: no *"stopped early … (max-tokens)"*; the Preview shows the page with its debug panel (it may take a
minute or two: writing a big page anew is about 16,000 tokens). 2: no meter (*"~0 / 65.5k"*) in a project chat.
- [ ] Done · Found:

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
  Ok now it works on the 9th dec 2026

### T2 "Your reply is ready" brings LlmOnLan forward (2 min)
*Needs:* the laptop on v0.2.25 or later, outside Windows' "Do not disturb" hours.
1. LOL Vibe: ask for a 600-word story, then minimize LlmOnLan before the reply ends.
2. Click the Windows notification when it shows. Again with LlmOnLan behind another window (not minimized).

*Expect:* each click brings LlmOnLan to the front, on that chat.
- [X] Done · Found: OK

### T3 A picture goes with the message; Shift puts it in the project (5 min)
*Needs:* the test build **0.2.27+n30** on your laptop (above) or the next client
([DROP_TO_MESSAGE_PLAN](plans/DROP_TO_MESSAGE_PLAN.md), built 2026-12-08, not released); the farm on Qwen3.6; a picture file in a folder, a screenshot, a Google
Sheet with a picture in a cell. The harness ran each step with the mock farm (`k24`, `k34`); a real Qwen3.6 described a
dropped picture through the coding agent (DEVLOG 2026-12-08). Left to you: real Explorer drags in a packaged client,
and whether it reads well.
1. LOL Vibe ▸ **New chat** (a plain chat). Drag the picture file from Explorer onto the chat: a line above the box says
   where it goes. Let go. Paste a screenshot (Win+Shift+S, then Ctrl+V). Type *"What is in these pictures?"* ▸ Send.
2. Drag the file again, hold **Shift**, let go.
3. Side panel (**Project** at the top) ▸ **Project** tab ▸ a name ▸ **New project**. Drag the file with **Shift** held;
   press **Add to project's code** and pick another picture; paste the Sheet's picture cell, click its chip ▸ **Add to
   project's code instead**. Type *"make index.html show these pictures"* ▸ Send.
4. In Explorer, the files you dragged.

*Expect:* 1: two chips with their thumbnails, then your message shows the pictures and the answer describes them.
2: a sentence saying a project is needed, and no chip. 3: each picture named in the box (*"The picture is
refs/….jpg …"*) and in the panel's Files; the page shows them. 4: every file still in its folder (Shift never moves
it). With a model that does not see pictures, a notice names it (*assistant: …*) and nothing is added.
- [X] Done · Found: OK It works on dec 9th
  (The run of 2026-12-08 on v0.2.27: nothing in a plain chat, where pictures were never taken; your answer at 15:03
  became this plan. DEVLOG 2026-12-08 14:33.)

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
*Needs:* the test build **0.2.27+n30.2** on your laptop (above) or the next client (VIBE_PAGE_ERRORS_PLAN and the
`shader-art` skill); the farm on Qwen3.6. The note, the button and the message were run in the real page by the harness (`k32`);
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
