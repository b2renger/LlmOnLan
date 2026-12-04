# Human tests

Only what needs the owner's hands, eyes or machines: at most five open at a time, a few minutes each (the owner,
2026-12-04). Everything else is checked by the sessions: the unit suites, the client driven for real, a scratch farm
([TEST_AUTOMATION_PLAN](plans/TEST_AUTOMATION_PLAN.md)). The old list (168 tests, ids A1–Q7, cited by the DEVLOG and
the plans) is archived in [archive/HUMAN_TESTS_2026-12-04.md](archive/HUMAN_TESTS_2026-12-04.md).

**Releases under test:** client v0.2.25 and Farm app farm-v0.0.59 (2026-12-04). Write what you saw under a test. After
a test, put back any farm setting you changed.

**Done 2026-12-04:** the PRO 6000's update to farm-v0.0.59 (Ollama 0.33.0 → 0.40.21, all 10 models kept, the broken
store entry moved aside; a chat and a scanned page checked by the session after your install: archive ▸ J24); client
v0.2.25 on your laptop (Open WebUI ready in 30 s).

## Now

### H1 The Trace box draws a picture as an SVG (15 min, a quiet moment)
*Needs:* the PRO 6000 with ComfyUI closed; a laptop; a chart screenshot and a phone photo of a drawing.
1. Farm panel ▸ **Plugins** ▸ *SVG tracer* ▸ **Enable** (6.7 GB, about 8 min; the bar may stand still and say *still
   receiving*). If it ends *"Its switch stays on for that restart."*: stop the farm and start it again.
2. Laptop: Computer ▸ ＋ *Think* ▸ **Trace** ▸ its **?**. Drop the chart on the Image box ▸ **Run all**.
3. On the box choose *A photo*, drop the photo ▸ **Run all**. Wire it into a **File** box named `out/trace.svg`, run,
   open the file in a browser.

*Expect:* *SVG tracer up*; the chart redrawn in seconds with real text; the photo in up to two minutes, recognisable;
in the browser the SVG's words are text you can select. Turn the switch off after if you do not want it on for a class.
- [ ] Done · Found:

### H2 "Your reply is ready" brings LlmOnLan forward (2 min)
*Needs:* the laptop on v0.2.25, outside Windows' "Do not disturb" hours.
1. LOL Vibe: ask for a 600-word story, then minimize LlmOnLan before the reply ends.
2. Click the Windows notification when it shows. Again with LlmOnLan behind another window (not minimized).

*Expect:* each click brings LlmOnLan to the front, on that chat.
- [ ] Done · Found:

### H3 Pictures pasted in a project chat (2 min)
*Needs:* the laptop on v0.2.25, a Google Sheet with a picture in a cell, the farm on Qwen3.6.
1. LOL Vibe ▸ a chat tied to a project. Paste: a Sheet cell holding a picture; a row with text and pictures; a
   screenshot (Win+Shift+S).
2. Drop a PDF on the chat.

*Expect:* the picture cell gives a sentence naming `refs/pasted-1.jpg` and the picture in Files; the row its text and a
sentence per picture; the screenshot `refs/image.jpg`; the PDF a short message saying what works.
- [ ] Done · Found:

### H4 The Spark switches to vLLM (10 min)
*Needs:* spark-59f9, up for a while (not just booted); the arm64 AppImage of
[farm-v0.0.59](https://github.com/b2renger/LlmOnLan/releases/tag/farm-v0.0.59).
1. Update the Spark's Farm app to farm-v0.0.59.
2. Panel ▸ vLLM section ▸ **Serve with vLLM** (Qwen3.6). Then a chat from a laptop.

*Expect:* vLLM serving in about 3 minutes, no *Engine core initialization failed*; the chat answers. If it fails, copy
the panel's sentence here: a session reads the rest over the network.
- [ ] Done · Found:

## Later: only with people or machines a session does not have

One line each; the steps are in the archive, and a session writes the test here, short, when its time comes.
- A class at once: 10 or more laptops on one farm (archive J16, F11).
- Mac and Linux laptops: install, first start, update (E1–E4).
- A fresh Windows laptop, offline at its first start, behind a proxy (B1–B6).
- The Computer's devices: a microphone in a noisy room, a camera, speakers, a DMX light, a board on USB (F1–F10).
- Home Assistant on the office Green (H1–H4 of the archive).
- Two laptops: a project shared, a farm with a password, two farms in a room (D1–D17).
- Reboots: launch at login on the PRO 6000 and the Spark (M1, M2).
- The K test box and the 4070/4080 cards (K1–K18).
