# Human tests

Only what needs the owner's hands, eyes or machines: at most five open at a time, a few minutes each (the owner,
2026-12-04). Everything else is checked by the sessions: the unit suites, the client driven for real, a scratch farm
([TEST_AUTOMATION_PLAN](plans/TEST_AUTOMATION_PLAN.md)). The old list (168 tests, ids A1–Q7, cited by the DEVLOG and
the plans) is archived in [archive/HUMAN_TESTS_2026-12-04.md](archive/HUMAN_TESTS_2026-12-04.md). A test that is done
leaves this page for one line under *Done*; its steps stay in git history and the DEVLOG.

**Released:** client **v0.2.31** (2026-12-23 15:47: Open WebUI 0.14.3, the Twinmotion and Unreal switches, picture
edits through Open WebUI's *Image* switch; T12 is its test on other machines) and Farm app **farm-v0.0.70** (2026-12-23 11:03: farm-v0.0.69's gate that
fetches nothing, and the panel's cache share and reading speed on Basalt and its line after *Update Basalt*; installed
by a session on the PRO 6000 and both Sparks). **On this computer until it updates itself to v0.2.31** (its Open WebUI stays 0.14.0 until *Check for chat-engine
update*, your click): the session's test build of the client
**0.2.30+d1223e** (`shell\dist\LlmOnLan-Setup-0.2.30+d1223e-windows-x64.exe`, 120,630,846 bytes, sha256
`5ff0143fce80629f3cf82fe58645c08818aa7b20b52331f86e241a65bb99de75`: d1223d and **a picture attached in an Open WebUI chat,
edited by ComfyQ through Open WebUI's own *Image* switch**; d1223d was 0.2.30+n44b, and Generate's video plays, F is full
screen in the Preview, Other project on a new chat, the project hint and tab row on a narrow window, **a picture made
through Open WebUI's ComfyQ tool shows in the answer**, the **Twinmotion** and **Unreal Editor** switches (T15), and a
model no longer told nothing when it reaches LlmOnLan's tool server without the tool on). **Ready, not installed** (night
n° 45, 2026-12-24; the client's made again by n° 46, 2026-12-25, with the review of 2026-12-21's L8): the client test
build **0.2.31+n46** (T16) and the Farm app test build **0.0.70+n45** (T14 part F).
Write what you saw under a test. After a test, put back any farm
setting you changed.

## Now

The open tests. What each needs is under its name; the header above says what is released.

### T14 Farm app farm-v0.0.65 on the PRO 6000: Basalt safe, reading pictures, at 512k; your model's name; Qwen4 on the capacity page (15 min); part B, Basalt set up on the DGX Spark (2 h, mostly waiting); part C, the next farm's llama.cpp on the PRO 6000 (5 min); part D, the test build 0.0.67+n42, the farm-only release (10 min); part E, the test build 0.0.68+n44b, the gate that fetches nothing (5 min)
**Where it stands (2026-12-25):**
- **Open, and first: part F** (below, 3 min at a quiet hour): the test build `0.0.70+n45`, farm-v0.0.71's candidate.
- **Open, yours if you want them:**
  - part C's step 3 (1 min): a document indexed before your farm left farm-v0.0.65 is still found. Its steps 1 and 2
    happened when the PRO 6000 took the 0.0.67 code (part D's test build), then v0.0.68 and v0.0.70;
  - part A's step 5 (your model's name). It switches the farm's engine to vLLM or llama.cpp, so only at a quiet hour.
- **Done:**
  - part A's other steps were walked by a session on farm-v0.0.69, 2026-12-23;
  - parts B, D and E passed.
- The PRO 6000 runs farm-v0.0.70. The *Needs* just below are part A's of 2026-12-16 (farm-v0.0.64 and v0.0.65):
  history now, nothing to install.

*Needs:*
- **Do not click Serve with Basalt on farm-v0.0.64:** it lets a laptop's request read files of the PRO 6000
  (2026-12-16 21:30, DEVLOG). farm-v0.0.65 closes it.
- **farm-v0.0.65** on the PRO 6000, at a quiet moment: the Farm app offers the update, or
  `LlmOnLan-Farm-Setup-0.0.65.exe` from the release page (unsigned: *More info ▸ Run anyway*). It keeps the farm's
  settings and models; the farm stops, then starts again on vLLM (about 2 minutes). Afterwards the Farm app's window
  says *v0.0.65*.
- **A laptop** with LlmOnLan v0.2.28, two PDFs, and a photo.
- Basalt's block in the farm's config already says: pictures on, 524,288 tokens a person, 48 seats (written 21:37 by
  session n° 36; switched off until step 1).

1. **Basalt.**
   - The panel's section **Basalt** says it runs only on NVIDIA Blackwell, that this computer's RTX PRO 6000 is one,
     then: *"Model: Qwen4-35B-A3B-MXFP8.basalt. The farm starts and stops Basalt itself. Laptops never talk to Basalt:
     they talk to the farm, and only this computer can reach Basalt (port 8781). Pictures: read. Each person's window:
     512k tokens."*
   - Click **Serve with Basalt**: about 50 s; meanwhile a laptop is told the model is starting.
2. **A picture in Open WebUI:** attach the photo, ask what it shows. It answers about the photo.
3. **The two PDFs again:** attach both, ask for a summary of each, then *"save this as a note"*. The note is saved
   (Open WebUI's notes), with no *"malformed or incomplete JSON"*: the window is now 512k, not 64k.
4. **A picture in LOL Vibe:** drop the photo in a chat and ask about it. It answers about the photo.
5. **Your model's name** (farm-v0.0.64's change; on vLLM or llama.cpp only: while Basalt serves, the panel has no name
   field, plans ▸ 2): the panel ▸ **Access** ▸ **Name users see** (**Name chats use** from farm-v0.0.68): type
   `Atelier`, then **Apply changes**.
   - Open WebUI restarts by itself (about 12 s), and its picker shows **Atelier** (from farm-v0.0.68: the model itself, on vLLM
     *Qwen3.6 35B-A3B · NVFP4*, your rule of 2026-12-18; `Atelier` is then only the name chats are bound to).
   - Put `assistant` back, **Apply changes**.
6. **Plan capacity ↗** (top of the panel): a row **Qwen4-35B-A3B** (*57B · 3.0B active*).
7. Leave Basalt serving, or go back with **Serve with vLLM** (about 2 minutes). Left serving, a later start of the Farm
   app starts on Basalt: measured on 2026-12-17 with your plugins' reserve, 48 seats pass as after a switch (RESULTS, n° 37).

*Expect:* each as written. **While someone sends a very long new document** (hundreds of pages), the others' first
word can wait about 15 s until it is read (RESULTS, n° 36); a follow-up on the same document is fast.

**Part B, on spark-2cb5: Basalt set up from the panel** (farm-v0.0.66, released 2026-12-17 16:48; BASALT_SPARK_PLAN).
**Done on both Sparks on 2026-12-18, by a session over SSH (*Earlier on this test*, below): nothing here is left for
you.** The steps stay for the record.
1. spark-2cb5 already runs farm-v0.0.67 (updated over SSH by a session, 2026-12-18 10:39; its window says
   *v0.0.67*). The panel's
   section **Basalt** reads *not set up*, and says Basalt runs only on
   NVIDIA Blackwell, that this computer's NVIDIA GB10 (compute capability 12.1) is one, and what **Set up Basalt**
   downloads: Basalt v0.8.0 (93 MB, GitHub) and Qwen4 35B-A3B, 4-bit (34 GB, Hugging Face), into the folder it names.
2. Click **Set up Basalt**. Its progress shows at the top: Basalt's download, its Python environment and packages,
   then the 34 GB model, about 95 minutes at 6 MB/s (an interrupted download starts over), a few minutes' check,
   then *Basalt checks this computer*. The farm keeps serving Ollama meanwhile.
   - It ends with *"Basalt is set up … press Serve with Basalt"*.
   - It has no Stop button, and while it runs the farm refuses other model downloads (*"A download is already
     running"*).
   - **If it fails,** the message holds Basalt's own check lines: copy them to the chat. *cuBLAS* means CUDA 13's
     cuBLAS is not where Linux looks; *GLIBC_2.38* means the system is older than Ubuntu 24.04; *driver* means an
     NVIDIA driver older than 580.95.
3. **Serve with Basalt** (Ollama's model leaves memory first): Basalt loads the 4-bit Qwen4; a chat answers in French,
   and a picture is described. Note how fast it writes (the panel's Performance).
4. Go back with **Serve with Ollama**.

**Part C, on the PRO 6000: the next farm's llama.cpp (5 min, at a quiet hour)** (**farm-v0.0.67**, released 2026-12-18:
the Farm app offers the update, or `LlmOnLan-Farm-Setup-0.0.67.exe` from the release page; the same code as the test
build 0.0.66+n38.2). Already seen on spark-2cb5 by a session: Document search fetched b13368 and came up in 72 s.
It changes llama.cpp, which Document search runs on every farm: every laptop's Open WebUI restarts once when Document
search comes back, so not during a lesson.
1. Install it over farm-v0.0.65 (unsigned: *More info ▸ Run anyway*). The farm stops and starts again on the engine it
   had (Basalt or vLLM); the window says *v0.0.67*.
2. The farm serves first; Document search starts after it, once it has downloaded
   `llama-b13368-bin-win-cuda-13.5-x64.zip` (230 MB, under a minute at the school's speed). Within a few minutes its
   line in the panel's plugins is green (the farm's log says *Document search up*).
3. On a laptop, ask Open WebUI something only a document you indexed **before** the update answers. It finds it: the
   old index stays valid (the vectors are identical, worst cosine 1.0000000; DEVLOG 2026-12-18).

*Expect:* as written.

**Part D, the test build 0.0.67+n42: the farm-only release (10 min, this computer, at a quiet hour).** Your yes of
2026-12-21 16:29: the fix of review n° 41's H1 (*one request ends the farm*) ships alone, as farm-v0.0.68, after this
test. `farm-app\dist\LlmOnLan-Farm-Setup-0.0.67+n42.exe` (unsigned: *More info ▸ Run anyway*; it installs over 0.0.65
or 0.0.67, and farm-v0.0.68 over it; built 2026-12-21 16:41). **It carries everything of the farm since farm-v0.0.67**,
not the fix alone (the release is tagged from `main`): every listed model sees pictures and has its real name; the
panel's speed for Basalt; **Basalt from the panel** (its models with their recommendations: Qwen4, Mistral 5 Nano and
**Muse Glimmer 1.5**, shown with Meta's *not for people under 18*; Serve, Download, Update Basalt to v0.10.0, the window
and seats, Start); presets on a Basalt farm; the capacity page *At a glance*; the ComfyQ plugin (off); vLLM fetches no
web address a request names; `farm.log` kept as `farm.log.1`. **Checked** (DEVLOG 2026-12-21 16:29–): the farm's suite
353 on both Nodes (the fix's test fails without it), the Farm app's 16 + 3; inside, its 748 farm files are the
checkout's by hash, no config, venv, runtime or key file, Electron 45.7.0; started from those files the Farm app's way,
the request that ended released farms got its answer and the farm went on; **the client's release check with these
files as the second farm passed** (16:49–16:53: chosen while Open WebUI started, the PDF read by that farm, the quit,
the kill and the repair).
1. Install it; the window says *v0.0.67+n42*; the farm comes back on Basalt with Qwen4, 48 people at once.
2. The panel's Basalt section lists three models, Qwen4 marked as served; Glimmer's *Watch* line says *Meta's usage
   policy: not for people under 18*.
3. *Update Basalt* (to v0.10.0, its signature checked; about a minute, the farm keeps its model and settings), then on
   a laptop: a chat and a photo in Open WebUI, whose menu says *Qwen4-35B-A3B-MXFP8 · Basalt*.
4. After the chat, the Performance card reads hundreds of tok/s at most, never thousands.
*Expect:* as written. Then say go, and the session tags farm-v0.0.68 (the laptops' client is not touched). A step that
fails: say which; your farm goes back with `LlmOnLan-Farm-Setup-0.0.67.exe` from the release page.
**Walked again by the session on farm-v0.0.69, 2026-12-23** (DEVLOG): step 2 as written (three models, Glimmer's
*not for people under 18*); step 4: *500.5 tok/s while generating*, but the card's *Reading* said 326,410 tok/s and
*Context cache hits* 50 % for a prompt read whole from the cache: Basalt counts cached tokens among its prompt tokens.
Fixed in 0.0.69+d1223a (installed here): a new 17k-token prompt reads at about 27,000 tok/s (reading is that fast; the
*hundreds, never thousands* of step 4 is the speed while generating), the same prompt again shows cache 100 %.
**Since this build (night n° 43, 2026-12-22):** `main` has one more farm change, which farm-v0.0.68 would carry and this
build does not: the ComfyQ row's field for a machine added by its address (shown only with the ComfyQ plugin on, which
is off by default). Checked by the session: the farm's suite 356 on both Nodes, and the field used in a scratch farm's
panel against the real network (DEVLOG 2026-12-22). Nothing in steps 1–4 touches it.
**Part D passed** (the owner, 2026-12-22 09:33: *"T14 part D is a pass"*). **farm-v0.0.68 tagged 09:51** from `main`
with the fix: the farm's suite 357 on both Nodes, and the client's release check passed with farm-v0.0.68's own
packed files as the second farm (DEVLOG 2026-12-22). Your Farm app offers the update: accepting it restarts your farm.

**Part E, the test build 0.0.68+n44b: farm-v0.0.68 and the gate that fetches nothing (5 min, this computer, a quiet
hour).** Your yes of 2026-12-22 09:33 (question 3): the farm refuses a picture or a file named by a web address, for
every engine, in the farm release after farm-v0.0.68. `farm-app\dist\LlmOnLan-Farm-Setup-0.0.68+n44b.exe` (built
2026-12-23 04:19 from `main`, 114,352,911 bytes, sha256 `1396de79e4ab4796e15dd3f7b12153ceff44b5824fee374d2457244e0d4bcd58`;
unsigned: *More info ▸ Run anyway*; it installs over 0.0.67+n42, your farm now, or over 0.0.68, and the release over
it). It is farm-v0.0.68 (the ComfyQ address field, off by default) **plus one change**: the farm's gate reads each
request before an engine does and answers *"This farm does not fetch pictures, sounds, videos or files from an
address"* to one that names a picture by its address (llama.cpp fetched them; Basalt and vLLM already refused); while
the requests it is reading reach 1 GiB, a new one is told to wait a few seconds.
Open WebUI, LlmOnLan and the Computer send pictures inside the request, so nothing you do changes. **Checked**
(DEVLOG 2026-12-23): the farm's suite 359 on both Nodes (the gate's two tests fail without it); its 105 farm files equal
the checkout; started from those files, the client's release check through it passed (Open WebUI's chat and PDF, LOL
Vibe, the agent, the Computer); Open WebUI 0.14.0 and 0.14.3 send every picture inside the request (the ComfyQ tool's,
and one you attach); a Stop still reaches the engine; a picture inline was described by Qwen3.6 through the gate.
1. Install it; the window says *v0.0.68+n44b*; the farm comes back on Basalt with Qwen4, 48 people at once.
2. In Open WebUI, attach a photo and ask what it shows: it answers about the photo.
3. In LOL Vibe, paste a picture and ask the same: it answers.
*Expect:* the three. Then say go, and the session tags farm-v0.0.69 (the laptops' client is not touched). A step that
fails: say which; your farm goes back with `LlmOnLan-Farm-Setup-0.0.68.exe` from the release page.
- [ ] Done · Found: the owner, 2026-12-23 08:59: *"T14 part E is a pass"*. Read by the session at 09:00: the Farm app
  on the PRO 6000 is still `0.0.67+n42` (running since 2026-12-22 09:24, its gate without the new refusal), so step 1
  did not happen on this computer, and steps 2 and 3 pass on the old farm too. Open until step 1 runs, or the owner
  says to tag without it. **Passed, run by the session (2026-12-23 09:12–09:46, the owner's word of 09:07):** the
  released farm-v0.0.69 (the same farm code) installed here, back on Basalt with Qwen4 and 48 seats; the live gate
  refused a picture named by an address (400) and read one inline; a photo in Open WebUI and in LOL Vibe described
  (DEVLOG 2026-12-23). farm-v0.0.69 tagged at 09:08.

**Part F, the test build 0.0.70+n45: the gate one computer cannot fill (3 min, this computer, a quiet hour).** Built
2026-12-24 by night n° 45, not installed: `farm-app\dist\LlmOnLan-Farm-Setup-0.0.70+n45.exe` (114,356,721 bytes, sha256
`c09e5cb154234923ecc34473287d92bdb8bac9d9f66daad5077884d6229a4f42`, built from `423fd1e5`; unsigned: *More info ▸ Run anyway*; it installs over
farm-v0.0.70, and the next release over it). It is farm-v0.0.70 **plus three changes** (review 2026-12-24 M4, L10, L14): one
computer may have at most 256 MB of requests being read at once, and a request that stops arriving for 10 s is dropped
(before, eight idle uploads from one laptop refused everyone's chat for five minutes); the farm's refusal of a second
ComfyQ job from one computer says *"cancel it where you started it"*, not *"write cancel"*; a ComfyQ machine is asked
for its job list once every 2 s, not at every poll of every job. Nothing a person does
changes. **Checked** (DEVLOG 2026-12-24): the farm's suite 362 on both Nodes (each new test fails without its change);
the client's release check through farm A from the same code passed on Open WebUI 0.14.3 and 0.14.0.
1. Close the Farm app, install it; the window says *v0.0.70+n45*; the farm comes back on Basalt with Qwen4, 48 people.
2. A chat in Open WebUI and one in LOL Vibe answer; a photo attached in Open WebUI is described.
*Expect:* the two. Then say go for farm-v0.0.71, or leave it for the next farm release. A step that fails: say which;
your farm goes back with `LlmOnLan-Farm-Setup-0.0.70.exe` from the release page.
- [ ] Done · Found:

**Earlier on this test:**
- **2026-12-18, part B run by a session over SSH** (the owner's yes of 11:26): spark-2cb5 **passed** (set up in ~66 min,
  Serve with Basalt in 25 s, 8 seats at 512k, French right, the picture read, 69 tok/s for one person, back on Ollama in
  10 s); **spark-59f9 passed** (set up in ~68 min, Serve with Basalt in 35 s, the same answers, 68 tok/s, back on vLLM in
  200 s). **Part B is done on both Sparks**; parts A and C (the PRO 6000) stay yours.
- **2026-12-16 evening, on farm-v0.0.64 (the owner):** *"Qwen4 on basalt works well. I cannot seem to be able to
  analyse images in OWUI with the model. PDF works."* The switch took 49 s. Pictures: the block lacked `vision: true`,
  and the farm's log holds Basalt's refusals (*"started without image input"*, 17:59:58 and 21:07:36). The note's
  error: the 64k window filled (FIELD_NOTES).

**Not in this test** (checked by sessions n° 35 and 36): the file probe refused on the test build's code; a picture
read (*"Red, Blue"*); a 492k-token document's hidden fact found in 21.4 s; 48 people at 512k; the client's release
check on Basalt; an Ollama farm's speed; the rename on a scratch farm.

*After the test:* the name back to `assistant` (step 5).
- [ ] Done · Found: **part A walked by the session on farm-v0.0.69, 2026-12-23** (DEVLOG): step 1's text word for word
  (Basalt was already serving); steps 2 and 4 (a photo in Open WebUI and in LOL Vibe, described); step 6 (the row
  *Qwen4-35B-A3B · 57B · 3.0B active* on the capacity page); step 3 on farm `0.0.69+d1223a` (two PDFs of 3 pages, read
  by the farm in 0.0 s; a French summary of each, sources cited; *save this as a note*: *Saved note*, the note
  *"Résumés — cycle-eau-cm2.pdf & bauhaus-histoire.pdf"* in Open WebUI's notes, no JSON error; it is the only note
  there: delete it if you like). Not walked: step 5 (the name, on vLLM or llama.cpp only: it switches your farm's
  engine).

### T13 A 3D scene, a deck and a Computer box in LOL Vibe (6 min, v0.2.29); part B, the pill on your Mac (1 min, v0.2.30); part C, the test build 0.2.30+n44b (5 min)
**Where it stands (2026-12-25):** every step was walked by a session on 2026-12-23. What it found was fixed and
released in v0.2.31, except a picture shown twice, which your word of 12-23 keeps. **Left for you:**
- part A: how the scene and the deck look, and step 3's share opened on a phone;
- part B: the pill on your Mac, now on v0.2.31 (the fix came in v0.2.30).

Any client from v0.2.31 on has everything below.

*Needs:* **v0.2.29** on your laptop: LlmOnLan updates itself (or *Check for updates*), or
`LlmOnLan-Setup-0.2.29-windows-x64.exe` from the release page (unsigned: *More info ▸ Run anyway*); it keeps your data
folder, and *About* says 0.2.29. A laptop on 0.2.28+n33 has the same code. Your farm; a phone or a second computer on the same network for step 3.
1. LOL Vibe, a new project chat: *"une scène 3D : un système solaire qu'on fait tourner à la souris"*. Open the
   **Preview**: the scene draws and turns when you drag. three.js is now in the project, under `vendor/three/` (put
   there by LlmOnLan the first time the Preview opened the page): **Files ▾** lists it once the page has loaded, on
   `main` since 2026-12-24 (review 2026-12-21 L9; harness k41). Up to v0.2.31 it listed it only once the panel had been
   closed and opened again (the **Project** button twice).
2. In the same chat: *"ajoute une lune autour de la Terre"*. The Preview draws again, with the moon.
3. The share button beside the project's name (an icon: pointed at, its tip begins *Let anyone on this network open the page*), then open the address it shows on the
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
**Walked by the session, 2026-12-23 09:29–09:37, on `0.2.30+n44b`** (your words of 09:07; DEVLOG): steps 1, 2, 3 and 5 as
written (the scene in 21 s and turning when dragged; the shared address serves three.js from this computer; the box
drawn, ▶ Live turns it); step 4's slides, *Projector*, a click and → ← and the print (6 pages) as written, but **F does
nothing in the Preview** (its frame does not allow full screen): **fixed in 0.2.30+d1223a**, checked on this
computer's client (F fills the screen with the slide; your keyboard's Esc leaves it). Left for you: how the scene and
the deck look, and the share on a phone.

**Part B, v0.2.30 on your Mac (1 min, once v0.2.30 is released):** the fix for *"the pill says No server orange, but
I can talk with qwen4"* (2026-12-17). The Mac updates itself; *About* says 0.2.30. Open it on the office Wi-Fi.
1. The pill at the top names the PRO 6000's farm (not *No server*) within a few seconds.
2. The farm's panel counts **1** client (or one more than before) and lists the Mac; *1 of 48 seats in use* while you chat (the PRO 6000's 48).
*Expect:* both. Checked before the tag on this PC (the release check, `--endpoint-only`: the farm counted the client
at once), but not with the farm on another subnet than the laptop, as yours was: only your Mac shows that.
- [ ] Done · Found:

**Part C, the test build 0.2.30+n44b (5 min, Windows, this computer):**
`shell\dist\LlmOnLan-Setup-0.2.30+n44b-windows-x64.exe` (built 2026-12-23 03:56 from `main`, 120,620,000 bytes,
sha256 `0e985d6d470a9d607eae48fc66eefee4f03ccbd2b9d1029ca021b31c3f909220`; unsigned: *More info ▸ Run anyway*; it
installs over 0.2.30, d1222 or d1222b, your client now, and keeps your data folder and its Open WebUI 0.14.0; the next
release installs over it). **Why not d1222b:** with Qwen4 itself, its ComfyQ tool failed step 5 every time (night n° 44:
Qwen4 wrote the machine's name and a shortened model id, every guide and booking was refused, and it told you the
machine had gone offline); this build takes both, and booked the right model in every run with Qwen4 (DEVLOG
2026-12-23). **Checked on this build:** the release check in a hostile environment with a second farm, on Open WebUI
0.14.0 and 0.14.3; Open WebUI living through the ComfyQ tool's 4-minute wait and sending every picture inline. Not
checked by a session: a real ComfyQ job (step 5 books one). It holds everything of the client since v0.2.30: the panel fix of 2026-12-18 (*"the
pill information is often truncated"*), the real model names, night n° 38's five small fixes, LOL Vibe's profile for
Qwen4, the review of 2026-12-21's fixes (a sketch's syntax error names its own line; Open WebUI takes from your
computer's environment only the names a program needs; the hint for a model weak at edits names Qwen4), the cookie
sign-in that Open WebUI 0.14.3 will need and a port drawn per install, and **LOL Vibe's Generate with ComfyQ** (your
field note of 2026-12-22: v0.2.30 has none of it). Checked: the release check on this packed build (2026-12-22
09:48–09:51: a second farm from farm-v0.0.68's own files chosen while Open WebUI started, the PDF read by that farm,
the coding agent and its fence, the Computer, the quit, the kill, the repair); **your upgrade, on a scratch profile**
(10:00): the installed v0.2.30 made a folder with a chat and a setting, then this build opened it: Open WebUI signed
in on its new port, the chat and the setting kept, its page lists the chat. Its code is the code of the night
before's whole harness (446/0, Generate walked against a stand-in ComfyQ: k44) and of the release check `--hostile`
on 0.14.0 and 0.14.3 (run then on the packed `0.2.30+n42`, and on this build the night after).
1. Click the pill: the panel is wider; every line of each farm's card is whole (the model, the seats, the GPU, the
   plugins), wrapped where long, nothing cut with "…"; all your farms show, the list scrolls past a screenful.
2. Each card names the model itself, e.g. *Qwen4-35B-A3B-MXFP8 · Basalt ★*, not *assistant (…)*.
3. On your PRO 6000 farm (Qwen4), a LOL Vibe project chat: click the model's name at the top right of the chat. The
   last line of the menu that opens reads *Qwen4-35B-A3B-MXFP8 · Basalt is good at editing code.* (v0.2.30 says
   *Nobody has tried Qwen4-35B-A3B-MXFP8 · Basalt on code edits yet: it may do well, or not.*). Nothing shows under
   the project's name: that line is only for a model that is weak at edits (seen on the test build on a scratch
   farm serving Qwen3.6, 2026-12-21: its own sentence was in that menu and nowhere else; Qwen4's is read from the
   code).
4. **Generate** (your PRO 6000 farm, ComfyQ plugin on; it books one real job, in turn with everyone's): in a LOL Vibe
   chat, click the **Generate** pill among the message box's buttons, then write anything. The reply lists *ComfyQ on this
   network*, numbered (at 09:35 today: AN-4090-2's *Start or end on your picture*, a video, and AN-5090-2's *Turn a 3D
   layout animation into a finished shot*). Write the picture-to-video one's number: its guide says how to write the
   prompt, and *Your next message books a real job on AN-4090-2*. Write a short prompt (a picture attached is used as
   the first frame). The reply says *booked*, its place in the queue, then *Running*, then shows the video in the chat.
   The layout one's number says it needs a video, which LOL Vibe cannot send yet. Generate off: the chat's model again.
   **Found by you, 2026-12-22 16:48, on `0.2.30+d1222`:** the picture-to-video one answered *"This model needs text,
   which LOL Vibe cannot send yet"*: its required settings (shape, size, duration, steps, seed, each with ComfyQ's
   default) were counted as inputs to give. My checks never wrote a number on the real machine, so the expectation above
   was not true of this build. Fixed on `main` (the defaults sent, the seed drawn afresh, as ComfyQ's batch planner
   does), with a test from that model's real inputs; step 4 needs the next test build.
5. **ComfyQ in Open WebUI, by a tool call** (this build; d1222 has no such tool). In an **Open WebUI**
   chat on Qwen4: where you switch on Blender for a chat, switch on **ComfyQ**, and only ComfyQ (the *LlmOnLan Computer*
   entry has older prompt-writing tools of the same name). Ask *"What can ComfyQ make?"*: Qwen4 calls
   `list_models` and names the two models (AN-4090-2's video from a picture, AN-5090-2's layout to video). Ask for the
   first, with a short scene: it reads `model_guide`, writes the prompt, calls `generate` (a **real job**, in turn with
   everyone's) and tells you its place in the queue, then `get_result` (again while it waits). The video comes as a link
   in its answer: click it, it opens in your browser from this computer (kept in your data folder,
   `comfyq-results`). A picture attached in Open WebUI is not sent (Open WebUI gives tools only what the model writes):
   for a first frame, LOL Vibe's Generate.
*Expect:* all five. If what you meant by *truncated* was the pill's own line (on the Mac), a screenshot tells me.
- [ ] Done · Found: **walked by the session, 2026-12-23 09:27–09:45** (your words of 09:07; DEVLOG): steps 1, 2, 3 and 5
  as written (step 5's real job booked *next in line*, its link served from this computer, a real 5 s MP4). **Step 4
  books and runs (*Done in about 87 s*), but the video never plays in LOL Vibe:** the page refuses a `data:` video (its
  content security policy has no rule for videos). **Fixed in 0.2.30+d1223a**, checked on this computer's client: the
  video already in that chat (*bonjour*) plays, 5.2 s at 864 × 480; Open WebUI's link for step 5 plays in a browser.
  **Your Flux 3 Klein models (10:35), a real job each on 0.2.30+d1223a:** LOL Vibe's Generate edited a pasted picture
  with *Edit a picture in seconds* (*Done in about 33 s*, the picture in the chat, as asked). In Open WebUI, *Make a
  picture in seconds* worked and Qwen4 described the picture, **but the picture shows only inside the collapsed
  *Explored …* block** (open it to see it), while the tool says *shown in the chat*. **Fixed in 0.2.30+d1223b** (your
  *"fix the picture now"*, 11:02): the answer starts with the picture (checked on Open WebUI 0.14.0 and 0.14.3, and
  with real Qwen4). **Done by the session at 12:14 on your client (0.2.30+d1223c) with your Flux 3 Klein on AN-A6000:**
  the red bicycle came back in the answer, 1248 × 832; that time it showed **twice** (Open WebUI also drew the tool's
  own copy, in a *View Result* block: it does when the model writes a sentence between its calls): asked in the chat.

### T16 A photo of yours in an Open WebUI chat, edited by ComfyQ (3 min, this computer)
*Needs:* the client test build **0.2.31+n46**, built 2026-12-25 by night n° 46, not installed:
`shell\dist\LlmOnLan-Setup-0.2.31+n46-windows-x64.exe` (120,661,472 bytes, sha256
`eb5eb0c9eb015e1be7c6ece82c371fcf8b90235db33dcbdc03484c878fa11c7b`, built 02:58 from `7ef8c753`; unsigned: *More info ▸
Run anyway*; it installs over this computer's `0.2.30+d1223e` and keeps your data folder). It is night n° 45's build
plus two changes you will not see here, both in how the chat engine is downloaded:
- a downloaded chat engine is compared with its release's checksum before it is unpacked (the review of 2026-12-21, L8);
- a failed download leaves nothing in the temp folder.

This computer has its chat engine already, and v0.2.31 on GitHub carries no checksum, so nothing here takes that path.
(Your temp folder holds one such leftover since 2026-11-25: `%TEMP%\lol-sidecar-13748-1795594798908.tar.gz`, 254 MB;
yours to delete.) It is v0.2.31 plus the review of 2026-12-24: a picture job
the farm loses track of for a minute is cancelled and said (it locked the computer out of ComfyQ for an hour), no
picture leaves for a job that is refused, LOL Vibe's Generate counts the jobs ahead and keeps nothing of a chat you
delete, *Go ahead* and *Try to fix* stay the agent's with Generate on, an upload the farm turns away is tried again,
and an exported chat keeps its ComfyQ video (the review's list). Its Open WebUI stays 0.14.0 until *Check for
chat-engine update* (your click; one way). Also: the PRO 6000's farm (its ComfyQ is on), ComfyQ's AN-A6000 up.
1. An Open WebUI chat on Qwen4: the **+** beside the message box ▸ switch on **Image** (it stays on for that chat).
2. Attach a photo of yours and ask *"make the sky a sunset, keep everything else"*: after a minute or two, the edited
   picture in the answer (FLUX.3 Klein edit, about 70 s plus any queue).
3. Ask *"now make it black and white"*: the last result changes again.
4. Ask *"make a new picture: a red bicycle on a white background"*: a new picture (Krea 2 Turbo, about 40 s).
5. In LOL Vibe: **Generate**, a model's number, then a prompt; while its reply says *Waiting* or *Running*, delete that
   chat. On ComfyQ's page (the address its sentences now give) the job leaves the queue; a new booking from another
   chat is taken.
*Expect:* your photo kept, only what you asked changed. Say what the model wrote and how long it took. Walked by the
session on a drawn landscape through this page (2026-12-23 14:57–15:00: the sky orange, the sun and field kept).
- [ ] Done · Found:

### T11 LOL Vibe, calmer: the model's name, the live line, the new look (5 min)
**Where it stands (2026-12-25):** every step was seen by a session on 2026-12-23 (its result, below). **Left for you:**
what still feels heavy, and whatever felt hidden. Any client from v0.2.28 on.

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
- [ ] Done · Found: **seen by the session while walking T13 on 0.2.30+n44b and d1223a, 2026-12-23** (DEVLOG): the chip
  names the model with a green dot, and its menu says *The farm: ready · external · 1/48 seats · GPU 1 % · 493 tok/s*;
  a project chat's live line said *Thinking · 0:14*, then *Checking the page*; Send became a Stop while the agent
  worked; **⋯** holds *Schedule…* and *Skills…*; *Files ▾* and the **+** are there; *Keep going until done* sits beside
  *Plan first* in a project chat. Left for you: what still feels heavy, and whatever felt hidden.

### T12 v0.2.31 on your other machines: the app, then the chat engine 0.14.3 (10 min a machine)
*Needs:* a computer on v0.2.30 with chats you know (one with a regenerated answer, one with a file), and one computer
with no LlmOnLan, both on the office network with the PRO 6000's farm. **One way:** once Open WebUI 0.14.3 has opened a
data folder, 0.14.0 cannot open it again. The client keeps a copy of the old database beside it
(`webui.db.before-owui-0.14.3`), but nothing puts it back by itself.
1. **The update:** the app updates itself to v0.2.31 (or *Preferences ▸ Startup & updates ▸ Check for app updates*). After its
   restart, *About* says v0.2.31 and the chat engine still says **v0.14.0**: the app never changes it by itself.
2. *About ▸ **Check for chat-engine update***: *v0.14.3 available — downloading…*, then **Restart to apply**. Wait for
   Open WebUI (longer this once: it converts the folder). Open your three old chats and ask a new question.
3. **The new things:**
   - T16 (a photo edited through **+ ▸ Image**);
   - on a computer with Twinmotion or Unreal 5.9, its switch in *Preferences ▸ Assistant tools* and **Test
     connection**.
4. **The fresh install:** on the computer with no LlmOnLan, install `LlmOnLan-Setup-0.2.31-windows-x64.exe` (or the Mac
   or Linux one). It downloads Open WebUI 0.14.3 by itself; then a chat answers.

*Expect:* 1–4 as written; every old chat there with its branches and file. Say which machine, which system, and how
long step 2's first start took. Checked by the session before the tag: the release check on the packed client, with
0.14.3 and 0.14.0 (DEVLOG 2026-12-23 15:20–15:49). Folds in the old T12's step 2 (old chats after an engine update).
- [ ] Done · Found:

## Done

- **2026-12-23:** **T15** walked by the session (15:02–15:09) on the installed `0.2.30+d1223e`, your Twinmotion 2026 (its MCP
  server 5.8.4) and your UE 5.9 project, each tool switched on alone in its chat and seen on screen first:
  - *Test connection*: both ✓.
  - **Twinmotion:** the scene's statistics read; the time set to 16:50, sunset (its first call refused HH:MM-less,
    corrected by the model); its *CaptureView* picture shown in the answer, in a *View Result* block (and a 1920×1080
    PNG written to `Documents\scene_sunset.png`).
  - **Unreal:** the level's actors listed; a viewport screenshot taken (1526×862), **shown only inside the collapsed
    *Explored* group** (open it to see; the model saw and described it); a point light added 500 units above the
    PlayerStart.
  - **Part C**, a picture edited by ComfyQ through the *Image* switch: the sky turned orange, the sun and field kept.
    Your own run of part C still says what a real photo gives.
- **2026-12-23:** **T10** a skill off and on, run by the session on `0.2.30+n44b` (your words of 09:07): eight skills
  listed; *shader-art* off, then *"shader-art is off: the next message in any chat goes without it"* and the agent still
  answered; on again, *"shader-art is on"*. **T14 part E** (farm-v0.0.69, above).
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
