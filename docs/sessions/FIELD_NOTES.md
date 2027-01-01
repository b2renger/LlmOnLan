# Field notes: what happened when people used LlmOnLan

**The owner writes here; every session reads it first.** One line after a class, a workshop or a day of use is enough:
what someone tried, what went wrong or confused them, what they asked for. A note here **outranks a session's own
ideas**: the work exists for these people.

Write it the way it happened, not the way to fix it. **No names**, no student's work or text: the repository is public.

A session that acts on a note answers under it: `→ <date>: what was done, the commit` (or why not, and the plan line
it went to). A note with no answer is still open.

## Notes

- 2027-01-01 19:27, **the owner**, farm v0.0.74 on a computer with an RTX 4080 SUPER (16 GB) and 64 GB of memory, Qwen4 in Strata, a film made with it:
  *"Qwen leaves not much room to work with blender or unreal or twin on such a machine. Is there a lighter model available in strata good a tool calling and mcps ?"*
  → open, 19:28: read on the farm at rest, 14.3 GB of the card's 16 taken. It is Strata's way, not Qwen4's need: it fills the card but for 1.3 GB and the plugins' share
  (`cardPlan`), and the panel has no setting for more. Two ways asked in the chat: *leave room for other programs* in the panel (STRATA_ENGINE_PLAN), and Inkling-2-Mini measured in Strata.
  → 2027-01-01 19:47: this farm measured with the owner's yes, [the page](../reports/2027-01-01-1949-your-4080-with-strata-tested.html): 28 of 28, the coding agent 5 of 5, about 120 tokens a second, 14.3 GB held. The two ways still wait for the owner's answer.

- 2026-12-31 01:53, **the owner**, by their own tests: *"i tested effect craft mcp, blender and comfyQ mcp with success _ aswell as lol motion even if it didn't held up to what I was hoping for."*
  → 01:53: recorded in HUMAN_TESTS. The films' quality is the note just below.

- 2026-12-31 01:50, **the owner**, on the films LOL Motion makes: *"we are far from what projects like ffframes showcase. We need a better harness, a better thinking and a better visual outcoume (probably with shaders) something more polished and we need to be
  aware of the 12 principles of ani"*, and *"we should be able to anotate each shot"*.
  → open: [FILM_CRAFT_PLAN](../plans/FILM_CRAFT_PLAN.md).

- 2026-12-31 01:21, **the owner**, the client v0.2.35 (on their Mac, as far as GitHub's counters tell): *"when I try to use lol motion coding agent it says the agent is not
  available on this machine. I also notice that the length of the prompt is too limited in lol motion."*
  → 2026-12-31 (01:39): the agent is a separate download that nobody had made there (0 downloads of the Mac's file of v0.2.35, which came 15 minutes after the rest of that release). The
  button for it was a small row away from *Make the film*, and the refusal did not say where to press. Now *Make the film* reads **Install the agent, then make the film** and does both, a
  release still being uploaded is no longer "there is none" (the versions before are asked too), and GitHub out of reach says so (`c06cc51f`, tests `k57` and `newestWith`). The three
  boxes stopped at 1,200 and 800 characters: now 60,000 for a film's subject and 20,000 for a shot (`02ebdc75`; the agent's own reader cut a line at 2,000, cured too). Both for v0.2.37, not
  released. What stays open: the exact words the owner saw, if the install button fails on the Mac.

- 2026-12-23 12:33, **the owner, on this computer**, the client test build `0.2.30+d1223c`, the PRO 6000 on farm-v0.0.70
  with ComfyQ on: *"When I try to generate images in owui I get this"*: in Open WebUI, *"I would like to generate image
  with comfyQ"*; Qwen4 (Blender's tools on, **the ComfyQ tool not switched on in that chat**) searched the chats, notes
  and memories with Open WebUI's own tools, read older ComfyQ chats, called `127.0.0.1:41995` (our tool server) through
  Blender's code tool three times, and asked the owner, in an `ask_user` card, for *"an access token"*.
  → 2026-12-23 (12:33–): our listener's refusal said only `unauthorized`; it now says it is LlmOnLan's own tool server,
  answering Open WebUI only, that **nothing is to be asked of the person**, and that the ComfyQ tool is switched on in
  the chat (the **+** button ▸ Tools); its test fails before. In the client test build after `0.2.30+d1223c`. Asked: may
  the ComfyQ tool be selected for new chats when the farm offers ComfyQ, as Blender's is (the same user-settings write
  the client already makes for Blender), so a person need not know to switch it on?

- 2026-12-22 afternoon, **the owner, on this computer**, the client test build `0.2.30+d1222` (installed 16:20), the
  PRO 6000 on `0.0.67+n42` with ComfyQ on: *"the client doesn't seem to be able to send work to comfyQ and I don't see a
  tool"*. In **Open WebUI** (the paste holds its *profile* avatar text and its `ask_user` question card; the session's
  16:35 answer below read it as LOL Vibe), with Blender's tools on, the owner asked Qwen4 to generate images with
  ComfyQ; Qwen4 answered as itself and offered to reach a ComfyUI at 127.0.0.1:8188 through Blender's Python.
  → 2026-12-22 (16:31–16:35, read, nothing changed): Generate is not a tool of the model's: it is the **Generate** button
  under the message box (beside **+** and **Plan first**). While it is on, a message goes to ComfyQ and Qwen4 never sees
  it; while it is off, Qwen4 answers and knows nothing of ComfyQ. The same build on a scratch profile, on a scratch farm
  with ComfyQ on (the same two machines): the button shows, and pressed, *"Can you generate some images?"* is answered
  with ComfyQ's list (AN-4090-2's picture-to-video, AN-5090-2's 3D layout to video). **No picture model is open on
  ComfyQ now** (`/lol/comfyq` on the live farm: `video_fastvideo_fasth3_i2v`, `video_edit_ltx2_5_layout_to_render`):
  pictures need a ComfyQ machine to open one. Asked of the owner: whether Qwen4 should be told the button exists, or
  should book through a tool of its own (each a plan first).
  → 2026-12-22 (16:48, the owner): the button, then **1**, answered *"This model needs text, which LOL Vibe cannot send
  yet"*: a bug (required settings with ComfyQ's defaults counted as inputs to give), fixed on `main` with its test; and
  the 09:35 answer above (*"LOL Vibe can drive the picture-to-video one"*) was not true of the test build. And: *"I do
  not want to generate in lol vibe, but in OWUI with a tool call : that is what I asked you"* (the owner's 2026-12-21
  words were *"activates the tool … the model should list"*; LOL Vibe was a default taken for the plan's question 5).
  → 2026-12-22 (16:56–17:05): [COMFYQ_PLAN](../plans/COMFYQ_PLAN.md) step 4 built on `main`: a **ComfyQ** tool server in
  Open WebUI's tools (list, guide, generate, result, cancel), checked against Open WebUI 0.14.0 and the two real machines
  (read only); the test build `0.2.30+d1222b` (HUMAN_TESTS T13 C step 5). A real job from Open WebUI: the owner's test.
  → 2026-12-23 (night n° 44, 03:06–03:19): **with Qwen4 itself, d1222b's tool would have failed step 5**: Qwen4 wrote
  the machine's name (`AN-4090-2`) and a shortened model id (`video_fasth3_i2v`), every guide and booking was refused,
  and it told the person the machine had gone offline (the live farm's Qwen4, a stand-in that books nothing). Fixed on
  `main` with its test (a name and a shortened id taken when only one fits); then 4 of 4 runs booked the right model
  and gave the video's link. **The test build `0.2.30+n44b` replaces d1222b** for T13 C (DEVLOG 2026-12-23; with a second fix for the Computer tool switched on beside it).
- 2026-12-22 morning, **the owner, on this computer**, client v0.2.30, the PRO 6000 on the Farm app test build
  `0.0.67+n42` with the ComfyQ plugin on: *"I do not have generation possibilities with comfyQ, I have the service
  enabled in the farm, but it does not work in the client."*
  → 2026-12-22 (09:35, read, nothing changed yet): the farm side works: `/lol/self` counts 2 machines and 2 models, and
  `/lol/comfyq` lists AN-4090-2's picture-to-video and AN-5090-2's 3D-layout-to-video. The client is the released
  v0.2.30 (2026-12-18): its `app.asar` holds the two prompt-writing tools Open WebUI uses (`comfyq_prompt_guide`, they never
  generate) and no Generate (`net/comfyq.mjs`, `/lol/comfyq`: absent). LOL Vibe's Generate pill came on 2026-12-21
  (`d65b00fc`, `6a2e1368`), on `main` only: it reaches people with the next client release, and the owner with a test
  build. Of the two models open now, LOL Vibe can drive the picture-to-video one (a prompt alone, or with a first or
  last picture); the layout one needs a video, which LOL Vibe cannot send yet (it says so, and points to ComfyQ's page).
  → 2026-12-22 (09:40–10:00): the client test build `0.2.30+d1222` has Generate (`net/comfyq.mjs` inside); its release
  check passed, and so did an upgrade from the installed v0.2.30 on a scratch profile (the chat and a setting kept,
  Open WebUI signed in on its new port). HUMAN_TESTS T13 part C, step 4. Not released: the next client release.
- 2026-12-17 morning, **the owner's Mac**, client v0.2.29, the PRO 6000 on farm-v0.0.65 serving Basalt (Qwen4): the
  chat works on that farm, but the client's pill does not show it as connected; the farm panel shows 0 clients, 1 seat
  in use, and does not list the Mac.
  → 2026-12-17 (11:01, read, nothing changed yet): the seat is the Mac's (10.10.16.77; the farm is 10.10.17.145, the same
  /23). No `client-ping` arrives: the client sends it only for a farm its discovery sees and does not hold stale
  (`index.ts:279`), and the pill reads the same list (`app.js` `renderPill`). Open WebUI boots on the last farm used
  (`lastEndpoint`, `index.ts:166`) before discovery confirms it, so it chats while the client's own process does not
  see the farm. At 11:00 no connection from 10.10.16.77 reached the farm's 41997 in 15 s. The farm's snapshot passes the
  client's shape check (`validSnapshot`). Not known: the pill's words, the Mac's mask, macOS's Local Network permission
  for LlmOnLan (the Mac build declares no `NSLocalNetworkUsageDescription`, and an ad-hoc signature changes at each
  update). Asked of the owner.
  → 2026-12-17 (16:57): the owner: the pill says *"No server"* in orange, and Qwen4 answers. With the Mac connected, it
  reached the farm's :4000 and never its :41997 in 30 s: the farm is not in the client's list (not a Local Network
  refusal, which would read *not responding*). Fixed in `main` (`6843524`): the client always polls the farm Open WebUI
  is pointed at. Not released yet: a client tag, on the owner's go.
  → 2026-12-18 (night n° 38): still on `main`, unchanged (the client's freeze line from `6843524` is empty); HUMAN_TESTS
  T13 part B is the one-minute check on the Mac once v0.2.30 is out.
  → 2026-12-18 11:44, the owner: still *No server* on the Mac (v0.2.29). **v0.2.30 tagged 11:46** with the fix.
- 2026-12-16 evening, **the owner's own use**, PRO 6000 (farm-v0.0.64, Basalt, Qwen4, 64k a person): Qwen4 works well;
  images cannot be analysed in Open WebUI; PDFs work. Asked to export a conversation on two PDFs to PDF, the model wrote
  the summary into Open WebUI's `write_note` tool, which answered *"Error: Tool call arguments could not be parsed. The
  model generated malformed or incomplete JSON for `write_note`. Please try again."* The owner: *"64k is short when
  working with almost anything"*.
  → 2026-12-16 (21:24, read, nothing changed yet): images: the setup's Basalt block lacked `vision: true`
  (`7e4642b`). The error: the two whole PDFs and the conversation filled the 65,536-token window while the model wrote
  the note, so the call was cut mid-string; Open WebUI's follow-up then held 66,850 tokens and Basalt refused it
  (*"requests are never truncated"*, the farm's log 21:20:58; again 21:22, 66,860; at 21:13 a 100,559-token request).
  The fix is the window: 512k by default (DECISIONS 21:17), waiting on the owner's go to restart the Farm app.
  → 2026-12-16 (session n° 36, 21:27–22:13): the farm's config has pictures on and 524,288 tokens a person (vLLM stays
  the engine). Measured on the fixed code: a picture read, a 492k-token document answered, 48 people pass at 512k.
  Found on the way: farm-v0.0.64's Basalt let a request read a file of the PRO 6000; the farm went back to vLLM, and
  the test build 0.0.64+n36 fixes it (HUMAN_TESTS T14). Still open: the owner's T14 on that build.
- 2026-11-17, **the class of 30 students**, PRO 6000 (farm-v0.0.54, vLLM) and one open Spark in the room, client
  v0.2.18: very few students got Open WebUI working. Their laptops saw the PRO 6000, but the Open WebUI tab said
  *"Could not start the chat — Open WebUI keeps exiting (code 1)"*, Retry did not help (a Mac's screen and `boot.log`).
  → 2026-11-17 (afternoon, read and reproduced, nothing changed in the code): the farm was healthy when read (5 of
  48 seats used at 12:31). On the one Mac whose log was read, the client moved Open WebUI between the two farms about
  30 times in 20 minutes (a farm not heard for 12 s loses even its pin), each move killing Open WebUI; a kill inside
  one of its first start's migrations leaves its database broken for good, and every later start exits with code 1.
  Reproduced with Open WebUI 0.13.3 on Windows (3 kill points of 8) and with the released Linux sidecar (2 of 8). Repair of a laptop, and the fix proposed: [OWUI_START_PLAN](../plans/OWUI_START_PLAN.md),
  waiting on the owner.
  → 2026-11-17, later: the owner said "the app was sluggish with ten people on the farm" and approved the plan. The
  PRO 6000 never ran more than 1 request (16 chat requests reached its model, 12:21–12:26, then none until it was
  stopped at 14:13), but LOL Vibe and the Computer use Open WebUI's farm (`renderer/app.js` `activeFarm`), so each
  switch also sent them to the Spark (2 seats, both in use, gemma4:12b): the likely sluggishness. **Built** (the plan,
  all four items; tests and a run with the real Open WebUI); the release waits on the owner (HUMAN_TESTS A28).
  → 2026-11-18 (night n° 9): the laptops the class already broke are not repaired by v0.2.19. A button that does it
  is planned, **not built, waiting on the owner**: [OWUI_REPAIR_PLAN](../plans/OWUI_REPAIR_PLAN.md) (its error line
  checked on the released sidecar, DEVLOG 02:29). Until then, the manual repair at the end of HUMAN_TESTS A28.

- 2026-11-16, the owner's tests on a Windows laptop, client v0.2.18, the PRO 6000 on farm-v0.0.54: A25, A26, A27 and
  BEFORE_TUESDAY 3 pass. "If I have an agent running in LOL Vibe I cannot run the Computer boxes, it waits. It should
  all be parallel; what happens if everyone uses it at the same time?"
  → 2026-11-16 (read in the code, not changed): **by design, one request to the farm at a time per laptop.** LOL Vibe
  (a chat or the coding agent) takes the laptop's one foreground slot (`app/controller.mjs` → `gov.acquire('foreground')`);
  the Computer's boxes go in the background lane (`graph/runner.mjs`, `priority: 'background'`), which runs only while
  the foreground is idle, one box at a time, and which a Send cuts (`net/governor.mjs`: "the user always wins").
  The rule dates from farms with one llama.cpp slot, where a second request from the same laptop only slowed its own
  answer. **Across laptops everything runs at once:** each laptop holds one seat, the farm counts a seat per computer,
  and vLLM serves the 48 together; the class of 30 is 30 requests at a time, inside the 48. Letting one laptop run two
  at once makes a person count twice on the farm (30 people could ask 60 at a time against 48 places). Open: a
  choice for the owner, plans ▸ 4 ▸ *The client* (after the class).
  → 2026-11-16: the owner: **keep the rule for now.** Nothing changed; plans ▸ 4 records the middle way if it comes back.

- 2026-11-13, the owner's own tests before the class, PRO 6000: in LOL Vibe, asked for a small website and could not see
  the result right away: "the clients needs a way to run directly the result of a html js css project, or python
  script ... it should be rewarding right away" (in the app, as an artifact, or live in the browser). The live farm
  was on llama.cpp with 1 seat: vLLM "should be the default for this configuration". Preferences ▸ Usage report was not
  found on client 0.2.17 / farm 0.0.53 (it is in the unreleased v0.2.18).
  → 2026-11-14: vLLM as the default on big cards: the owner said yes; a plan after the class. The usage report ships with
  client v0.2.18, cut after night n° 4's engine tests (owner). **LOL Vibe running code: not built, still open.** What
  exists: a Project's Preview tab and *Open in browser* (a bouncing-ball page showed after 58 s, night n° 3); in a plain
  chat only an SVG answer gets a Preview, an HTML page shows as code; nothing runs Python. The owner was asked
  (2026-11-14) whether an HTML/JS/CSS Preview in the chat may be built by day before the client freeze (Monday 12:00).
  → 2026-11-14 11:56: the owner said yes (Python: never mind). **Built** (6c17a63, DEVLOG): an answer's html block has
  Preview, and the page runs there with the answer's CSS and JavaScript; the owner's own ask checked in the real app.
  Ships with client v0.2.18.

<!-- Newest first. Example:
- 2026-11-14, class of 24, PRO 6000: three students' PDF uploads failed with "file too large"; nobody found where to
  change the model in LOL Vibe; the Computer's tour was skipped by everyone.
  → 2026-11-15: …
-->
