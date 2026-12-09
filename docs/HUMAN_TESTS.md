# Human tests

Only what needs the owner's hands, eyes or machines: at most five open at a time, a few minutes each (the owner,
2026-12-04). Everything else is checked by the sessions: the unit suites, the client driven for real, a scratch farm
([TEST_AUTOMATION_PLAN](plans/TEST_AUTOMATION_PLAN.md)). The old list (168 tests, ids A1–Q7, cited by the DEVLOG and
the plans) is archived in [archive/HUMAN_TESTS_2026-12-04.md](archive/HUMAN_TESTS_2026-12-04.md). A test that is done
leaves this page for one line under *Done*; its steps stay in git history and the DEVLOG.

**Released:** client v0.2.27 and Farm app farm-v0.0.62 (2026-12-08; the PRO 6000 runs farm-v0.0.62).
**Under test:** the next client, as the test build 0.2.27+n30.4 (below). Write what you saw under a test. After a
test, put back any farm setting you changed.

## Now

**The test build** (2026-12-09 11:38): copy
`C:\Users\ateliernum\Documents\code\LlmOnLan\shell\dist\LlmOnLan-Setup-0.2.27+n30.4-windows-x64.exe` (120 MB, unsigned:
Windows may ask *More info ▸ Run anyway*) to your laptop, close LlmOnLan, run it. It installs over any earlier test
build or v0.2.27 and keeps your data folder; *About* says 0.2.27+n30.4; the next release installs over it by itself. It
holds the unreleased changes (status.md): pictures with the message, a page's errors and **Try to fix the errors**, the
Trace box's sentence, the `shader-art` skill, the coding agent's room for a page written anew (Qwen3.6: 8,192 → 24,576
tokens a step), no meter in a project chat, the Preview's screen sizes, and a switch per skill.

### T9 The Preview at a phone's size (2 min)
*Needs:* the test build; a project chat whose page has a layout (your gallery page, say).
1. Project panel ▸ **Preview** ▸ the size menu ▸ **Phone 390 × 844**. Then **⟲**. Then **Projector 1280 × 720**.
2. With Phone on, **Annotate**, a mark, a comment ▸ Send.

*Expect:* 1: the page lays itself out as on a phone (narrow, its own mobile rules), shrunk to fit, the bar saying
*"390 × 844 · N %"*; ⟲ turns it; Projector shows it wide. 2: your message ends with *"It was seen at 390 × 844
(Phone)."*
- [ ] Done · Found:

### T7 Your debug panel again (3 min)
*Needs:* the test build; the farm on Qwen3.6; the project chat of your screenshot of 2026-12-09.
1. In that project chat, ask again: *"add a debug UI that can be hidden so I can tweak the parameters"* (or press ⟳ on
   the reply that stopped).
2. Look beside **Send**.

*Expect:* 1: no *"stopped early … (max-tokens)"*; the Preview shows the page with its debug panel (a minute or two:
writing a big page anew is about 16,000 tokens). 2: no meter (*"~0 / 65.5k"*) in a project chat.
- [ ] Done · Found:

### T6 A LOL Vibe page's errors, and "Try to fix the errors" (5 min)
*Needs:* the test build; the farm on Qwen3.6. The note, the button and the message were run in the real page by the
harness (`k32`); left to you: the wording, and whether it helps.
1. In LOL Vibe, a project chat: *"Fais un fond animé en shader pour la page d'accueil"*, or a shader request of yours.
2. About 5 seconds after the reply: a note under it, *"The page shows N errors when it runs:"* with each error and its
   line, or none if the page runs clean. With a note, press **Try to fix the errors** once.
3. Ask for a page that loads three.js from the internet (*"a cube with three.js from a CDN"*).

*Expect:* the note names the line; the button sends your message with the errors, and the next reply fixes them or
gets its own note; no sound or window appears during the check; step 3's note says the page *was not checked*.
- [X] Done · Found: Ok it works as expected

### T8 The next client arrives by itself (5 min, after the release)
*Needs:* the release after v0.2.27 published (a session says when; its packaged client passes the release check before
the tag); your laptop on the test build or on v0.2.27.
1. Preferences ▸ *Startup & updates* ▸ **Check for app updates**, then **Restart & install update** when it shows.
2. Preferences ▸ *About* ▸ *LlmOnLan (app)*. Then a question in Open WebUI and one in LOL Vibe.

*Expect:* the new version number (no `+n30`); Open WebUI ready as before (about 30 s); both answer.
- [ ] Done · Found:

### T10 A skill off and on (1 min)
*Needs:* the test build; a project chat.
1. Project panel ▸ **Skills…**: the four skills that come with LlmOnLan, each with what it is for.
2. Untick `shader-art`. Ask for *"a shader background"*. Then tick it again.

*Expect:* 1: the list and its switches; 2: *"shader-art is off"*, and the agent still answers (without that skill's
instructions); ticked again: *"shader-art is on"*. Nothing else in the chat changes.
- [ ] Done · Found:

## Done

- **2026-12-09**, on the test build 0.2.27+n30: **T3** pictures with the message, Shift into the project: OK.
  **T1** the Trace box draws a picture as an SVG: OK once the farm started again with the tracer's switch on (on
  2026-12-08 it had been switched on but never started: no room on the GPU).
- **2026-12-08:** **T5** v0.2.27 arrived by itself and opened, Creative coding's sketch drew: OK. **T2** "Your reply is
  ready" brings LlmOnLan forward: OK. **T4** the Spark (farm-v0.0.62) serves Qwen3.6 with vLLM: OK. The PRO 6000 on
  farm-v0.0.62, your install, checked by the session (a chat in 383 ms, a scanned page read right).
- **2026-12-07:** the PRO 6000 on farm-v0.0.60, by the session on your go. **2026-12-04:** farm-v0.0.59 (Ollama 0.33.0
  → 0.40.21, all 10 models kept); client v0.2.25 on your laptop.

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
- The PRO 6000 after a restart (M1). On 2026-12-09 a Windows restart at 00:16 left no farm until morning: the Farm
  app's **Launch at login** is off on the PRO 6000 (`farm-settings.json`), and the app starts the farm by itself only
  once it is open. First turn Launch at login on (Farm app ▸ its settings); at the next restart, log in and check the
  farm comes up and nothing else closed when the Farm app opened (farm.log may name numbers "left alone").
- Yours alone: the look and feel (A6, A13, A32, J19), your own client data after an update (A30), a GitHub token (G9),
  your files on F: (O1b).
