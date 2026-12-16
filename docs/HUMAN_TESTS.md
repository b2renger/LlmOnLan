# Human tests

Only what needs the owner's hands, eyes or machines: at most five open at a time, a few minutes each (the owner,
2026-12-04). Everything else is checked by the sessions: the unit suites, the client driven for real, a scratch farm
([TEST_AUTOMATION_PLAN](plans/TEST_AUTOMATION_PLAN.md)). The old list (168 tests, ids A1–Q7, cited by the DEVLOG and
the plans) is archived in [archive/HUMAN_TESTS_2026-12-04.md](archive/HUMAN_TESTS_2026-12-04.md). A test that is done
leaves this page for one line under *Done*; its steps stay in git history and the DEVLOG.

**Released:** client **v0.2.28** (2026-12-10) and Farm app **farm-v0.0.64** (2026-12-16; the PRO 6000 had the test build
0.0.63+n35.3 installed that afternoon, the same farm code). **Under test:** v0.2.28, the next client as the test build 0.2.28+n33 (T13; it replaces 0.2.28+n32), and farm-v0.0.64, with Basalt (T14). Write what
you saw under a test. After a test, put back any farm
setting you changed.

## Now

**v0.2.28** (2026-12-10) holds everything of the test builds n30.5 and n31.2 (the **model chip, live line and calmer
LOL Vibe**, T11; **Skills…**, T10; a quit keeps the LOL Vibe reply on its way; the Computer asks once more for a sketch
that loops), plus **Open WebUI 0.14.0** for new installs and for those who click (T12), **Electron 45.7.0**, the coding
agent's **Node 24.24.0**, and *Check for chat-engine update* never offering an older Open WebUI. Each was checked by the
release check on the packaged build (DEVLOG 2026-12-10). A laptop gets v0.2.28 by itself (T8) and **keeps Open WebUI
0.13.3 until someone clicks** (T12). Results you took on n30.5 or n31.2 still count.

**farm-v0.0.63** (installed by you on the PRO 6000, 2026-12-10; read by the session at 11:59: 0.0.63, vLLM Qwen3.6,
web search on and healthy, its gate lists `assistant` named *Qwen3.6 35B-A3B · NVFP4*): Open WebUI's model picker
names the model that way, not *assistant*; web search turns itself off, saying so, if the farm's privacy hook for it
did not load. T11's last line holds now.

### T14 Farm app farm-v0.0.64 on the PRO 6000: your model's name in Open WebUI, Qwen4 on the capacity page, Basalt (15 min)
*Needs:*
- **farm-v0.0.64** on the PRO 6000, at a quiet moment: the Farm app offers the update, or
  `LlmOnLan-Farm-Setup-0.0.64.exe` from the release page (unsigned: *More info ▸ Run anyway*).
  - The PRO 6000 has had the test build 0.0.63+n35.3 since 2026-12-16 afternoon: the same farm code, so the steps can
    run on it too; the update changes only the version the window shows.
  - It keeps the farm's settings and models. The farm stops while it installs, then starts again; vLLM is back in
    about 2 minutes.
- **A laptop** with LlmOnLan v0.2.28.
- **For step 4:** Basalt is set up on the PRO 6000 (2026-12-16, 17:50): its release and its 62 GB Qwen4 model in
  `F:\LlmOnLan\basalt`, its block in the farm's config, switched off. Until you click **Serve** in step 4, the farm
  keeps serving vLLM.

1. The panel ▸ **Access** ▸ **Name users see**: type `Atelier`, then **Apply changes** (a few seconds; vLLM keeps
   running).
   - On the laptop, Open WebUI restarts by itself and is back in about 12 s: the farm's model has a new name.
   - Its model picker shows **Atelier**, no longer *Qwen3.6 35B-A3B · NVFP4*. Pick it for a new chat: it answers.
   - An older chat, still on `assistant`, says *Model not found* until step 2: this is why the test wants a quiet
     moment.
   - LOL Vibe's chip still names *Qwen3.6 35B-A3B*: it shows the model behind the name.
2. Put the name back: type `assistant`, **Apply changes**. Open WebUI restarts again, and the picker shows
   *Qwen3.6 35B-A3B · NVFP4*. An empty field changes nothing.
3. **Plan capacity ↗** (top of the panel): the table has a row **Qwen4-35B-A3B** (*57B · 3.0B active*).
4. **Basalt.**
   - The panel's section **Basalt** says: *"Basalt runs only on NVIDIA Blackwell GPUs (RTX 50 series, RTX PRO
     Blackwell, DGX Spark). This computer's NVIDIA RTX PRO 6000 Blackwell Workstation Edition (compute capability 12.0)
     is one."*
   - Click **Serve with Basalt**. vLLM stops, and Basalt loads Qwen4 in about 40 s; meanwhile a laptop is told the
     model is starting.
   - Then, on the laptop, Open WebUI's picker shows *Qwen4-35B-A3B-MXFP8 · Basalt*: a chat answers fast, in French.
   - LOL Vibe's chip reads *Qwen4-35B-A3B-MXFP8*.
   - Go back with **Serve with vLLM** in the panel's vLLM section (about 2 minutes).
   - **2026-12-16 evening, on farm-v0.0.64 (the owner):** *"Qwen4 on basalt works well. I cannot seem to be able to
     analyse images in OWUI with the model. PDF works."* The switch took 49 s (17:57:29 → 17:58:18, the farm's log).
     Images: the setup's block lacked `vision: true` (default off), so Basalt ran without `--vision dynamic`; a
     setup fault, not the code's. Not fixed yet: it needs the block changed and the Farm app opened again.

*Expect:* each as written.

**Not in this test** (checked by session n° 35):
- **An Ollama farm's speed and *Generating now*:** the panel showed 737.5 tok/s, where the session timed 732–752.
- **The rename steps 1–2:** seen on a scratch farm with a real Open WebUI 0.14.0 (the restart, the new name, *Model
  not found* on the old name, the way back).
- **Basalt's speed and quality on this card:** RESULTS ▸ *Basalt on the RTX PRO 6000*, with the Farm app stopped for 34
  minutes.

*After the test:* the name back to `assistant` (step 2), and vLLM serving (step 4's last line).
- [ ] Done · Found:

### T13 A 3D scene, a deck and a Computer box in LOL Vibe (6 min, the test build 0.2.28+n33)
*Needs:* the test build: copy `C:\Users\ateliernum\Documents\code\LlmOnLan\shell\dist\LlmOnLan-Setup-0.2.28+n33-windows-x64.exe`
(about 120 MB, unsigned: Windows may ask *More info ▸ Run anyway*) to your laptop, close LlmOnLan, run it. It installs
over v0.2.28 (or 0.2.28+n32) and keeps your data folder; *About* says 0.2.28+n33; the next release installs over it by itself. Your
farm; a phone or a second computer on the same network for step 3.
1. LOL Vibe, a new project chat: *"une scène 3D : un système solaire qu'on fait tourner à la souris"*. Open the
   **Preview**: the scene draws and turns when you drag. **Files ▾** now lists `vendor/three/` (three.js, put there by
   LlmOnLan the first time the Preview opened the page).
2. In the same chat: *"ajoute une lune autour de la Terre"*. The Preview draws again, with the moon.
3. The share button beside the project's name (its tip: *Share on the LAN*), then open the address it shows on the
   phone or the other computer: the same scene draws there, nothing taken from the internet.
4. A new project chat: *"un diaporama de 6 diapositives sur le cycle de l'eau pour ma classe de CM2"*. The Preview's
   size menu ▸ **Projector**: one slide fills it; → and ← move (click the slide first); **F** is full screen. Then the
   browser's print (from the shared address, or the page opened in a browser): one slide a page.
5. Back in step 1's chat: *"make this scene work as a box in the Computer"*. The agent writes a second file (such as
   `computer/scene.js`) and leaves the page alone. In the Computer: **＋ ▸ three.js scene**, **Edit code** on the box,
   paste that file, press the box's ▶: the solar system draws; **▶ Live** turns it with the mouse (Esc gives it back).
*Expect:* each as written, and no *Try to fix the errors* under the replies. Tell me how the scene and the deck look,
and whether the box did what step 5 says: the agent wrote them all (the skills `threejs`, `slides` and `computer-box`;
RESULTS ▸ their benches). **Not in this test:** the `devices` skill (Arduino and ESP32 sketches): *untested on a
board*, by the owner's word of 2026-12-14 (the focus is the digital part); it ships in v0.2.29 marked so.
- [ ] Done · Found:

### T11 LOL Vibe, calmer: the model's name, the live line, the new look (5 min)
*Needs:* v0.2.28 (or the test build n31.2 or n30.5); your farm with a free seat.
1. Open LOL Vibe: the chip at the top right of a chat names the model (*Qwen3.6 35B-A3B*) with a green dot. Click it:
   the farm's models by name (*assistant* in grey) and its line (vLLM, seats in use, the last reply's speed).
2. A plain chat: ask a question. Under it, *Reading your message*, then *Thinking* or *Writing · about N tokens · about
   N a second*; the chat in the list has a small breathing dot; Send is a round arrow, then a square Stop.
3. A project chat: ask for a change. The line names the file the agent works on (*Editing `index.html`*), then
   *Checking the page*.
4. Without help, find **Schedule…** and **Skills…** (the panel's **⋯**), a file (**Files ▾**), and the two picture
   choices (**+** beside the message box). *Keep going until done* sits beside *Plan first* while the Project panel is
   open.

*Expect:* each as written. Tell me what still feels heavy, and **whatever felt hidden**: things moved into menus are
what this change risks. Open WebUI's own picker names the model once the farm runs farm-v0.0.63 (not on
farm-v0.0.62).
- [ ] Done · Found:

### T10 A skill off and on (1 min)
*Needs:* v0.2.28 (or the test build n31.2); a project chat.
1. Project panel ▸ **⋯** ▸ **Skills…**: the skills that come with LlmOnLan (four on v0.2.28; eight, with `threejs`, `slides`, `computer-box` and `devices`, from the next client), each with what it is for.
2. Untick `shader-art`. Ask for *"a shader background"*. Then tick it again.

*Expect:* 1: the list and its switches; 2: *"shader-art is off"*, and the agent still answers (without that skill's
instructions); ticked again: *"shader-art is on"*. Nothing else in the chat changes.
- [ ] Done · Found:

### T12 The chat engine from Open WebUI 0.13.3 to 0.14.0 on one laptop (5 min, one way)
*Needs:* one laptop on v0.2.28 (T8 first) whose Open WebUI is still 0.13.3, with chats you know. **One way:** once
0.14.0 has opened this laptop's data folder, 0.13.3 cannot open it again (the client keeps a copy of the old database
beside it, `webui.db.before-owui-0.14.0`, but nothing puts it back by itself). Try it on one laptop before a class
runs both.
1. Preferences ▸ *About* ▸ **Check for chat-engine update**: *v0.14.0 available — downloading…*, then *v0.14.0
   downloaded.* Click **Restart to apply**.
2. Wait for Open WebUI (about 30–40 s this once: it converts the folder). Open three old chats, among them one with a
   regenerated answer (its *< 1/2 >* arrows) and one with a file. Ask a new question.
3. *About* again, **Check for chat-engine update** once more.

*Expect:* 1 as written; 2: every chat there, its branches and file, a new answer; 3: *Chat engine is up to date
(v0.14.0).* Run by the session on the packaged build, from a seeded 0.13.3 folder, through the client's own apply step
(DEVLOG 2026-12-10 09:49–10:01): every message kept.
- [ ] Done · Found: **steps 1 and 3, yours, 2026-12-10 by 11:58** on this computer's client: *"I checked for updates of
  the chat engin, foun 0.14.0 it dl and restarted and now the client states the right version !"* (About: v0.14.0).
  The client's own log (read by the session): the first 0.14.0 start at 11:53:58, every migration to 0.14.0's head
  (`3b7e1c9a5f20`), *"moved the messages of 18 chats into chat_message"*, no error. **Left: step 2**, your old chats
  (one with a regenerated answer, one with a file) and a new answer.

## Done

- **2026-12-10:** **T8** v0.2.28 arrived (*"I installed the updates"*; About: v0.2.28, Open WebUI still 0.13.3 until the
  click, as designed). farm-v0.0.63 on the PRO 6000, your install, read by the session (above).
- **2026-12-09**, on the test builds 0.2.27+n30.2–n30.4: **T6** a page's errors and **Try to fix the errors**: OK
  (*"Ok it works as expected"*; your question about its *"reaches outside this computer"* note found a false alarm, a web
  font or stylesheet set it, fixed the same day). **T7** your debug panel again (no max-tokens stop, no meter in a
  project chat): OK. **T9** the Preview at a phone's size: OK (*"works as expected"*).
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
- **Boards (Arduino, ESP32): not now** (the owner, 2026-12-14: untested on a board until the owner says; the
  `devices` skill's sketches, `docs/examples/arduino`, Send and Receive by USB and over the bus).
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
