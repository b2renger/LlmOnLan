# The next work, in order

*Written 2026-11-05 from the project review of that day: every plan was read against the code, and the leftovers
of the plans now in [../archive/plans/](../archive/plans/) are here, one line each, so nothing open hides in the
archive. Released 2026-11-09: client v0.2.16 and Farm app farm-v0.0.52, with the review's fixes.*

**What *unreleased* means below (2026-12-30):** an item marked *unreleased* or *not released yet* and built before 2026-12-30 19:30 has shipped since,
at the latest in client **v0.2.38** and Farm app **farm-v0.0.74** (2026-12-31 and 2026-12-31). What each release holds: [status](../context/status.md).

Sizes: **S** under a day, **M** a few days, **L** a week or more. The owner's direction behind the order: one big
box serves the class (20–30 people, 50 at most) with vLLM; the operator does everything from the app; nothing is
processed in a cloud; the code follows the ponytail ladder.

**The open plans:**
- [OWUI_START_PLAN.md](OWUI_START_PLAN.md) — **the class's failure (2026-11-17):** Open WebUI killed during its first
  start by the client's farm switches, its database left broken, every later start *exits (code 1)*. Reproduced;
  **approved and built the same day** (owner 2026-11-17); released in v0.2.19; HUMAN_TESTS A28 on a Mac left.
- [OWUI_REPAIR_PLAN.md](OWUI_REPAIR_PLAN.md) — **a button that repairs a laptop the class broke** (night n° 9,
  2026-11-18): on *keeps exiting (code 1)* with Open WebUI's migration error, move the database aside and put back the
  copy taken before the update, if any. **Approved by the owner and built 2026-11-18** (day session); in v0.2.19.
- [CLASS_REHEARSAL_PLAN.md](CLASS_REHEARSAL_PLAN.md) — **the class rehearsed every night** (scratch farms, scripted
  clients, lost beacons, 10 and 20 chats at once). **Approved by the owner 2026-11-18**; steps 1–3 built (night n° 10).
- [VIBE_PAGE_PLAN.md](VIBE_PAGE_PLAN.md) — **LOL Vibe's page preview, its code beside it** (owner, in the chat,
  2026-11-18): errors that name their block and line, the code and the page side by side in the side column, edits
  run as one types and kept with the thread, and a pop-out window. **Approved by the owner 2026-11-18**; released in v0.2.20.
- [VLLM_DRAFT_PLAN.md](VLLM_DRAFT_PLAN.md) — **Qwen3.8 on vLLM drafts ahead with its own MTP layer** (owner, in the
  chat, 2026-11-18: evaluate HyperQwen, build tonight if the verdict is *try*): twice the speed alone and for 30 people
  at the same quality, a fifth to a third less room, counted by the farm. **Approved by the owner 2026-11-18**; built
  by night (n° 10); HUMAN_TESTS J19. Qwen3.6 with the same drafting: the owner's question.
- [CLASS_TEST_2026-11-17.md](CLASS_TEST_2026-11-17.md) — **the class of 30 students on Tuesday 17 November** (owner
  2026-11-13): chat, LOL Vibe and the Computer tight for that day, and the tutorials, docs and in-app tutorials refined.
  **It came first until the class**: its nights, its freezes (the client Monday 16 at 12:00, the farm Monday evening)
  and the owner's list of tests ([BEFORE_TUESDAY.md](../BEFORE_TUESDAY.md)).
- [CLOUD_SOURCES_PLAN.md](CLOUD_SOURCES_PLAN.md) — documents from Microsoft 365 and synced folders. Nothing built, and
  **on hold** (owner 2026-11-06): a request from the school's administrators; nothing starts before they and IT say go.
  The school has no Google Workspace.
- [IDE_PLAN.md](IDE_PLAN.md) — LOL Vibe's IDE. Slice 7 and §5 B/C are open.
- [CAPACITY_BASALT_PLAN.md](CAPACITY_BASALT_PLAN.md) — **the farm's capacity page and presets brought up to Basalt**
  (the owner's ask of 2026-12-21): a preset applies on a Basalt farm, the page shows Basalt's measured rows, 16 seats
  on a Spark. The recommendations are in [the report](../reports/2026-12-21-tests-and-capacity.html).
- [COMFYQ_PLAN.md](COMFYQ_PLAN.md) — **ComfyQ's machines found on the network, and generating from the chat** (the
  owner's ask of 2026-12-21). Steps 1 to 4 built 2026-12-21 and 22, released in farm-v0.0.68 and v0.2.31.
- [OWUI_COOKIE_PLAN.md](OWUI_COOKIE_PLAN.md) — **Open WebUI 0.14.2 and later under the client, with no sign-in**
  (the owner's yes of 2026-12-21 to a plan): the page's calls send the token when there is one, else the cookie; the
  release check the same; then the pin moves; a port chosen at random per install (M4). **Approved by the owner,
  2026-12-21 16:29**; built the 21st and 22nd, released in v0.2.31.
- [MODEL_LABELS_PLAN.md](MODEL_LABELS_PLAN.md) — **LOL Vibe's label for a model follows the model, not the first
  letters of its name** (review 2026-12-21 L5): the farm says which catalog model a served name is; a review
  finding's fix, written 2026-12-21; released in farm-v0.0.68 and v0.2.31.
- [COMFYQ_HANDOVER_PLAN.md](COMFYQ_HANDOVER_PLAN.md) — **ComfyQ in Open WebUI: from LlmOnLan's tool to ComfyQ's own MCP
  server** (the owner's decision of 2026-12-23 12:04 (2)). **Approved 2026-12-29 18:29, built the same day**
  (`3065ccf5`); released in v0.2.33.
- [COMFYQ_FOLLOW_PLAN.md](COMFYQ_FOLLOW_PLAN.md) — **LOL Vibe's Generate: a job still followed after the app restarts**
  (review 2026-12-24 L4). **Approved 2026-12-29 18:29, built the same day** (`40c56651`); released in v0.2.33.
- [NEXT_CHAPTER_OVERVIEW.md](NEXT_CHAPTER_OVERVIEW.md) — **the map of the plans of 2026-12-29** (apps as tools, the
  Computer as a backend, vision and sound, LOL Motion, helper models, Pi; and since 20:22 a local live conversation,
  teaching a model, exporting an app; Gemini Live is set aside). The first steps of four are
  approved (2026-12-29 20:22): section 1, first item. The rest: section 4.
- [VIBE_CONTEXT_PLAN.md](VIBE_CONTEXT_PLAN.md) — **the memory of LOL Vibe's agent: a ring, Compact now, a line when it compacted** (the owner,
  2026-12-31 22:28). Built the same night, not released. Left to the owner: a sentence of what must be kept; the last summary in the reminder after a Stop.
- [SIDECAR_ENV_PLAN.md](SIDECAR_ENV_PLAN.md) — **what of a person's environment Open WebUI starts with** (review
  2026-12-21 M3): only the variables a program needs, by name, **approved by the owner, 2026-12-21**; built, released
  in v0.2.31; the check with a hostile environment passed; the Mac left.
- [INSIGHTS_PLAN.md](INSIGHTS_PLAN.md) — opt-in usage statistics, so the sessions can see how the apps are used
  (owner 2026-11-12). The usage report that sends nothing (§6.5, approved) is built, released in v0.2.18. Sending
  would change the promise "the farm stores nothing", so decisions 1 to 4 **wait for the owner** (its §6).

**How the work is run** (owner 2026-11-12): in sessions, each ending with a dated summary in
[../sessions/](../sessions/README.md). The summaries' "Next" and the owner's lines there give the day's order; this
file stays the whole list.

---

## 1. Now

**For v0.2.39: p5.js given to a LOL Vibe project, and its page checked** ([VIBE_P5_PLAN](VIBE_P5_PLAN.md), approved by the owner 2027-01-01, 21:59). Step 1, the project's own copy, is built: 10 pages of 10 use it with Qwen4, 10 of 10 with Muse Glimmer.
Step 2, the check that says when a drawing is given a value that is not a number, is built too: the five silent sketches are named, and nothing is said of 553 other pages.

**The next chapter's approved steps** (the owner, 2026-12-29 20:22: *"start with the apps and the computer"*), in this order:
   0. **[FILM_CRAFT_PLAN](FILM_CRAFT_PLAN.md), asked by the owner on 2026-12-31 (01:50) and first in line:** a person annotates each shot of a film; then films nearer to fframes' showcase: the camera, the twelve principles of animation and shaders inside the
      film library (a storyboard written before the code was tried on 2026-12-31 and set aside). For the releases after v0.2.37. Added by the owner on 2026-12-31 (14:40): three typefaces for each kind of letters, and the simple people in every style: both **released in v0.2.38**, with the notes on the shots and the style *Matter and light*.
      Then **[MOTION_APPS_PLAN](MOTION_APPS_PLAN.md)** (approved the same minute): the ArtCraft apps and a person's own Blender file, by words, on a film's shots. Step 0, a measure on the card, comes first.
      Then, approved on 2026-12-31 (15:53):
      **[AGENT_COMMANDS_PLAN](AGENT_COMMANDS_PLAN.md)**, step 0 (a list of more than 100 files, **released in v0.2.38**), step 1 (files, in LOL Vibe and LOL Motion, no question to answer; **released in v0.2.38**, its ten jobs with the farm's model right three times of three; a Mac to try), step 2 (commands in LOL Vibe, each after the person's yes; built and on `main`, on Windows only until a Mac has been tried, offered from v0.2.39 on, with the owner's yes to its sentences of 2027-01-01);
      **[COMPUTER_USE_PLAN](COMPUTER_USE_PLAN.md) step 0**, the trial of cua-driver on Chrome, Blender, Twinmotion and Unreal: its figures decide the rest. The owner chose on 2026-12-31 (18:34): cua for the system's settings, *show and tell* in our own app for the tutorials, and Playwright MCP for LOL Vibe's agent ([VIBE_BROWSER_PLAN](VIBE_BROWSER_PLAN.md)). **Show and tell is written** (four questions to the owner, 2026-12-31); LOL Vibe's browser is written and tried ([its page](../reports/2026-12-31-2152-lol-vibe-tries-its-pages.html), four questions; it recommends a window of our own); **measured twice by 2 January: one page short of its rule both times, so the window is not built**; what is smaller waits for the owner (the plan's question 2);
      **the ideas of [ComfyUI-Code2Video](../research/CODE2VIDEO_2026-12-31.md) for LOL Motion, and its cards on ComfyQ for a shot** (the ComfyQ session makes the cards): the plan is [MOTION_IDEAS_PLAN](MOTION_IDEAS_PLAN.md), **approved by the owner 2026-12-31 17:48, for client v0.2.39**: the words in fields, the turntable, the charts, ComfyQ's cards, the colours, the six ready-made films and words over a picture are all built and on `main`, not released yet.
   1. [APPS_DOOR_PLAN](APPS_DOOR_PLAN.md) steps 0 to 2, the door with the thirteen ArtCraft apps: **released in v0.2.33**.
   2. [COMPUTER_BACKEND_PLAN](COMPUTER_BACKEND_PLAN.md) steps 1 to 3, a chat's tools, a published graph, a page in front: **released in v0.2.33**.
   3. [LOL_MOTION_PLAN](LOL_MOTION_PLAN.md) steps 1 and 1b, films in LOL Vibe, and 7b, solid objects to print: **released in v0.2.33**. **The LOL Motion tab** (the owner,
      2026-12-30 19:21), steps 2, 3 and 5: **released in v0.2.34**. 4 (*Open in EffectCraft / AniCraft*), 7a (3D), 6 (ComfyQ), 7 (Blender) and the look: **released in v0.2.37**. Then people who sit (1c).
   4. [HELPER_MODELS_PLAN](HELPER_MODELS_PLAN.md) steps 1 to 3, the test of the small models: **done the same evening**, no helper earns its place on
      the three jobs; Neutrino-2 not run (its closed engine needs the owner's yes).

**The release after v0.2.33** (the owner, 2026-12-30 19:21 and 19:37), in this order:
   1. **The LOL Motion tab** (above), with the tabs' new names and order: *LOL Chat · LOL Motion · LOL Vibe · LOL Computer*. **Released in v0.2.34.**
   2. **A Docs tab inside the app, which can leave the window**, one tutorial a feature with pictures of the real app, each one validated by the owner: [DOCUMENTATION_PLAN](DOCUMENTATION_PLAN.md). **Released in v0.2.34**, 47 tutorials; the owner validates them by number (HUMAN_TESTS T18).
   3. **ComfyQ from the chat for everything it can make** (3D, video, sound): [COMFYQ_FROM_CHAT_PLAN](COMFYQ_FROM_CHAT_PLAN.md). **Released in v0.2.35.** Left: one real job of each kind, when the owner says so; its question (a result carried from one machine to another).
   4. **The chat suggests what LlmOnLan can do** ([LEARN_AND_SUGGEST_PLAN](LEARN_AND_SUGGEST_PLAN.md) step 1). **Released in v0.2.35.** And **a word to LOL Vibe's agent while it works** ([SPEAK_WHILE_IT_WORKS_PLAN](SPEAK_WHILE_IT_WORKS_PLAN.md)): **released in v0.2.35.**
   5. **LOL Vibe's agent runs its own programs** ([VIBE_RUN_PLAN](VIBE_RUN_PLAN.md) step 2): a closed window, no network, off until a person turns it on. **Released in v0.2.37.** Its bench proves no gain (10 of 15 right with and without): it stays off by default.
   6. ~~The faults filed on 2026-12-30: the page check and WebTransport, the Computer's dead sandbox~~ both cured on 2026-12-30, in v0.2.35.

**The release of Saturday 2 January: client v0.2.39 and farm v0.0.75** (the owner, 2027-01-01 21:59: *"put as many things (tested) in the release as you can … before sunday"*; [DECISIONS](../sessions/DECISIONS.md)). Everything joins `main`; it is **frozen at 12:00 that day**, and every check then runs on that exact commit.
   1. **In `main` already:** what v0.2.39 was on 1 January (tutorials 63 to 71, all its corrections), what was called v0.2.40 (an arrow, a circle and a title that shines in the seven drawn styles; a hand; *Share on the LAN* at a fixed address; the words for the Unreal Editor's *Instructions*; four vision graphs; *Export as an app…*; Muse Glimmer asked in words), and the farm's part (Word, Excel, PowerPoint and PDF tables read; three models for Strata; Glimmer's forced forms written in words at the gate; *Leave room for other programs*), a folder of documents for LOL Vibe and LOL Computer (tutorial 75), LOL Chat's notes and workspace for the two agents, off at first ([EXPLORE_DOCUMENTS_PLAN](EXPLORE_DOCUMENTS_PLAN.md) step 4), *Show me* and *Ask* in the Docs, Cline in both documentations (76) and a longer wait for it on a full farm, p5.js inside a LOL Vibe project and its page looked at ([VIBE_P5_PLAN](VIBE_P5_PLAN.md)), a scene for the Quest 3 taken in the hands (71), and the corrections of the reviews of 1 January on the documents, the export, the films and the farm's reader.
   2. **Being built or finished, each joins when its checks pass:** Strata 0.2.49 and the review's corrections of its panel (`strata-room`);
      if they are whole by then, printed tags and a poster followed ([TEACH_A_MODEL_PLAN](TEACH_A_MODEL_PLAN.md) steps 1 and 2), which also need the owner's yes to a sentence and to the publication of their file.
   3. **Measured tonight:** Strata's three models on the card; Inkling-2-Mini with room for Blender (done: no faster than Qwen4 there, and blind: not taken, RESULTS); Basalt's correction of 30 December with a class of 32 (done: it makes a class wait, the pin stays); Mistral 5 Nano on one Spark, at night (its forced forms: 72 right of 72, so no correction is needed for it); a PDF's tables and a layout program's PDF asked in LOL Chat itself; a very large collection of documents.
   4. **The checks on the frozen commit:** units and lint, the whole harness with the graphics card, the packed client with a data folder of v0.2.38, GitHub's Mac whole, the whole farm suite. **The rule, unchanged:** a red whose cause is in the product blocks. A red shown to be in the test does not, if that scenario then passes 20 times of 20 through `mac-one` on the same commit. A red whose cause is not found blocks. The whole run is not started again to have a green one.
   5. **After the release:** the export tried with Ollama on a computer without LlmOnLan (HUMAN_TESTS, 73); ~~the second run on LOL Vibe's agent and its pages~~ done on 2 January: 7 pages fewer of 40, the rule asked for 8, so the window is not shipped ([VIBE_BROWSER_PLAN](VIBE_BROWSER_PLAN.md), question 2: two smaller things to choose); **one real shot with a card** on a ComfyQ machine; the eight requests to Blender, Twinmotion and Unreal that need the card, with Muse (asked of Qwen4 and Nano in the night of 2 January: 19 and 18 of 24); **spark-59f9's key** on 4 January, with the owner beside it.
   6. **Rare, filed, the cause not found:** a film just made whose page stayed silent for 40 seconds, once in about 63 runs: it was never checked. To be asked 60 times on GitHub's Macs.

**The farm release after v0.0.72:**
   1. [STARTING_PRESETS_PLAN](STARTING_PRESETS_PLAN.md) (the owner, 2026-12-31 00:48): **General, Code, Fast**, and the computer chooses the engine. **Step 1 released in farm-v0.0.73;** steps 2 and 3 are on `main` for Strata (2027-01-02, farm-v0.0.75): General and Code run with Strata where Basalt can't. The same merge repairs **Set up Basalt**, broken in farm-v0.0.68 to v0.0.72.
   2. [FIRST_SETUP_PLAN](FIRST_SETUP_PLAN.md) steps 0 to 2: released in farm-v0.0.73. The preset's plan changes what the first screen installs on a computer that can run Basalt or Strata.
   3. [STRATA_ENGINE_PLAN](STRATA_ENGINE_PLAN.md) steps 1 to 3: released in farm-v0.0.73, measured behind a real farm on this computer's card, used as one of 8 and of 12 GB ([RESULTS](../spike/RESULTS.md)); step 4, the context the operator's choice, in farm-v0.0.74. Since then, not released: **a choice of three models**, Qwen4, Mistral 5 Nano and Muse Glimmer 1.5 30B (the owner, 2027-01-01 19:03), measured on 2027-01-02 on this computer's card held to 24, 16, 12 and 8 GB, and **room left for other programs**. Left: a real small card with the two new ones.
   4. Qwen4's calmer settings, on Basalt and on Ollama: built and measured, on `main`.
   5. ~~LiteLLM dies or `lol up` is killed, and Basalt keeps the graphics card (Linux)~~: repaired 2026-12-31, on `main`; ten minutes on a Spark are in HUMAN_TESTS.
   6. ~~The owner's yes to two sentences of the privacy page (Strata; the 64 MB the first screen reads before *Install*)~~: both given on 2026-12-31 (14:40 and 12:23).

**Also from the night of 2026-12-30:**
   3. [CAPACITY_PAGE_PLAN](CAPACITY_PAGE_PLAN.md), *Plan capacity* made useful again (01:16). The notes are written, and step 1, the figures already measured, is on `main`.
      Steps 2 to 5 (ten measurements, a new page) need the owner's yes, and an evening with the farm closed.

- **Review 2026-12-30** ([SESSION_REVIEW_2026-12-30](../reviews/SESSION_REVIEW_2026-12-30.md)): 26 findings, all fixed the same night,
  released in v0.2.33. Left from its questions:
  - **a lesson's tick looks at what came out**, not only that the box ran (lesson 12 ticked every step over a notice instead of a chart). A new
    kind of check: the owner's yes first. **S to M.**
  - **a class behind one address and data.gouv.fr**: an Open data read is 17 GETs for the festivals file, 48 at most, and the table service takes 100 a
    second. A refused call is asked again once. To watch at the next class, never to load-test on a public service.
  - **a page's own scripts in the picture of a Preview box** (question 8): today they run only in ▶ Live, so a chart a script draws reaches the next box
    empty. The owner's yes first. **S.**
- **Qwen4's files by Unsloth, remade on 2026-12-28** ([TOOL_UPDATES_2026-12-30](../research/TOOL_UPDATES_2026-12-30.md)): less thinking at the same
  size, its author says. To measure beside Ollama's own on the five coding tasks, a night with the GPU free. A 37 GB download: the owner's yes first. **S.**
- **Found in the code while the documents were read against it (2026-12-29): closed in the night of 2026-12-30.** Two were faults, fixed with their
  tests: the *Computer* preset said "Every plugin on" and *Balanced* "the others off", when no preset switches the SVG tracer or ComfyQ; and Open WebUI's ComfyQ tool
  asked the machine it used last even when the farm listed others and not it. Two are not: a card is called large enough while a start refuses it only between
  15.5 and 16.75 GB (25.5 and 26.5 with document reading) at 128k a person, and the refusal says to lower the context; and a wait after a wrong farm password on
  ComfyQ's routes protects nothing while the chat's own gate answers at once.
- **Released in farm-v0.0.72:** the five held patches of nights n° 47 to 49
  (`6284877a`: `lol init`'s hint, and tests for eighteen behaviours none guarded) and the gate's own connection for each
  request (`23c18e5d`: a chat could be told the model server was not answering when it was). 372 on both Nodes.
- **Review 2026-12-24** ([SESSION_REVIEW_2026-12-24](../reviews/SESSION_REVIEW_2026-12-24.md)): fixed; M4 released in
  farm-v0.0.71. L4's rest is built ([COMFYQ_FOLLOW_PLAN](COMFYQ_FOLLOW_PLAN.md), 2026-12-29), released in v0.2.33. Waiting on
  the owner (section 4): the farm's half of M1's lockout.
- **[OWUI_IMAGE_EDIT_PLAN](OWUI_IMAGE_EDIT_PLAN.md): a picture attached in an Open WebUI chat, edited by ComfyQ**
  (approved 2026-12-23): built the same day, released in v0.2.31. Left: the owner's run with a photo (HUMAN_TESTS T16).
- **The owner's answers and asks of 2026-12-21, 11:19** ([DECISIONS](../sessions/DECISIONS.md)): built and released
  (farm-v0.0.68 and v0.2.31): the Basalt restart; [SIDECAR_ENV_PLAN](SIDECAR_ENV_PLAN.md);
  [OWUI_COOKIE_PLAN](OWUI_COOKIE_PLAN.md) (Open WebUI 0.14.3, no sign-in);
  [the tests' report](../reports/2026-12-21-tests-and-capacity.html). Left:
  - 0.14.3 on a laptop and the Mac, and SIDECAR_ENV's step 3, the Mac (the owner's tests);
  - [CAPACITY_BASALT_PLAN](CAPACITY_BASALT_PLAN.md) step 3, 16 seats on a Spark (**S**, measured through its farm first:
    the owner's yes for that run);
  - [COMFYQ_PLAN](COMFYQ_PLAN.md): one test job's result watched back into LOL Vibe on the real network (one more job,
    the owner's yes).
- **The review of 2026-12-21's findings** ([SESSION_REVIEW_2026-12-21](../reviews/SESSION_REVIEW_2026-12-21.md)):
  fixed and released in farm-v0.0.68, farm-v0.0.69, v0.2.31 and v0.2.32 (among them
  [MODEL_LABELS_PLAN](MODEL_LABELS_PLAN.md)). The farm's stop of 2026-12-21 was not reproduced (2026-12-29, DEVLOG):
  closed. Left: the Mac (above), and L7, a line of `privacy.md` (section 4).
- **[CODING_LAB_PLAN](CODING_LAB_PLAN.md): a near-frontier model for the coding lab, and classes of 30 still served**:
  steps 1 to 5 done 2026-12-20 ([the report](../research/CODING_LAB_REPORT_2026-12-20.md)). Steps 6 to 8 wait
  (section 4); Muse Glimmer 1.5 is in the panel's Basalt switch with Meta's under-18 line (the owner, 2026-12-21 16:29;
  farm-v0.0.68).
- **[MISTRAL5_PLAN](MISTRAL5_PLAN.md): Mistral 5 Nano on the Sparks** (approved 2026-12-18): steps 1 to 4 done by
  2026-12-19 (RESULTS). Step 5 waits (section 4).
- ~~**[BASALT_SPARK_PLAN](BASALT_SPARK_PLAN.md): Basalt on the DGX Spark, set up from the panel**~~ released in
  farm-v0.0.66; T14 part B passed on both Sparks, 2026-12-18.

**The order since 2026-12-14 11:48** (the owner: *"We need to focus on the chat and the purely digital part (owui,
lol vibe and computer) our priority will be to test qwen4 and adapt our recipes to it."*; DECISIONS):
1. **Qwen4: test it and adapt the recipes to it: [QWEN4_RECIPES_PLAN](QWEN4_RECIPES_PLAN.md)** (below, *2. Next* ▸ Qwen4;
   the first test on Ollama in [QWEN4_2026-12-04](../research/QWEN4_2026-12-04.md)). Step 1, the farm's rows and LOL
   Vibe's row are done and released (v0.2.31). **Left: step 3 on vLLM** (item 5), and **its French** (night n° 50, [RESULTS](../spike/RESULTS.md) ▸ *Qwen4's French*):
   three short texts in four hold a word the spell checker refuses; Mistral 5 Nano, one in ten. **Temperature 0.7, top_p 0.8 and a penalty of 1.0 when it does not think** divides them by two to three, with 55 of 56 on the quality set as today and no loop in 24 long
   texts and 32 long conversations (8k and 40k). Next: (1) the farm sends it itself, for Qwen4, to a request that names no sampling and asks for no thinking, with its test; (2) the same by mode with thinking on, on the agent's 45 tasks; (3) the same texts from Qwen4 on Ollama, to
   tell the model from Basalt: `ollama-0.40.21` and its `qwen4:35b-a3b` (36 GB) are in the session's scratch folder, `scratchpad/qwen4`, nothing to download, but it does not fit beside the live farm (54 GB held): a day the farm is closed.
2. ~~**[MODEL_NAMES_PLAN](MODEL_NAMES_PLAN.md)**~~ released in farm-v0.0.64; superseded by the owner's real names
   (*2. Next*).
3. ~~**Client v0.2.29**~~ released 2026-12-17. The five patches that followed it were released in v0.2.31
   (DEVLOG 2026-12-19).
4. ~~**Farm app farm-v0.0.64**~~ released 2026-12-16
   ([SESSION_REVIEW_2026-12-16](../reviews/SESSION_REVIEW_2026-12-16.md)).
5. **Qwen4 on vLLM** (the owner, 2026-12-16 13:13: previews in a trial root for measurement only, *"yes whenever"*).
   **Blocked, night n° 37 (2026-12-17):** 0.36.0rc0 serves Qwen4 FP8 but refuses every chat without
   `--trust-remote-code`; the default of 2026-12-07 stands. v0.36.0 (2026-12-25) is the same by its code (not run).
   vLLM #71879, a native tokenizer, merged on main 2026-12-29 and is in no release yet. **A trial can run since
   2026-12-30:** the nightly wheel `17d1fbeb` holds it (read in its code, not run:
   [TOOL_UPDATES_2026-12-30](../research/TOOL_UPDATES_2026-12-30.md)), in a trial root, for measurement only, with
   the live farm closed (FP8 is 57 GB, NVFP4 44 GB; 43 GB are free beside it). Then
   QWEN4_RECIPES_PLAN step 3's runbook, FP8 first, then nvidia's NVFP4 (its download approved).
6. **Basalt beside vLLM, Ollama and llama.cpp** ([BASALT_ENGINE_PLAN](BASALT_ENGINE_PLAN.md),
   [BASALT_2026-12-16](../research/BASALT_2026-12-16.md)): released in farm-v0.0.64; setup and settings from the panel
   in farm-v0.0.66 and farm-v0.0.68 ([BASALT_SETTINGS_PLAN](BASALT_SETTINGS_PLAN.md)). No comment on Basalt's PR #1622
   (the owner, 2026-12-16).
7. ~~**`--mamba-cache-mode align` out of the command from vLLM 0.35**~~ 2026-12-18 (`farm/src/vllm.js`).
   **Still open: when `install.sh`'s `VER` reaches 0.35,** drop it from `serve.sh`'s fallback `ARGS` (the one a
   hand-run start and the Spark's `lol-vllm.service` use), and from the golden adoption test that reads it.
8. ~~**The farm's llama.cpp to a build that serves Qwen4**~~ b13368, released in farm-v0.0.67, 2026-12-18. Filed
   (cosmetic): the Spark's `llama-server --version` says *build 1* (`build-llamacpp-arm64.yml` clones with `--depth 1`).
9. **Boards (Arduino, ESP32) are untested and not tested now:** no session asks for a board test; `arduino-cli` and
   its cores may go into a scratch folder (*"3 yes"*) once the digital work and Qwen4 leave room.

**Released 2026-12-10: client v0.2.28 and Farm app farm-v0.0.63** (DECISIONS; nothing left of it here).

**The order since 2026-12-04 17:42** (the owner: "Replan the work for the next sessions you should focus on testing
vllm and qwen4 as soon as it is available", and the tests automated; DECISIONS). Every session, in this order:

1. **Qwen4 on the farm's vLLM, as soon as a vLLM release serves it** without `--trust-remote-code` (*1. Now* item 5,
   above). First, 5 minutes: vLLM's releases ([QWEN4](../research/QWEN4_2026-12-04.md) has the recipe). **When a release
   carries it, it is the session's objective:** a trial root (the skill `lol-scratch-farm`;
   `docs/spike/runs/trial_serve.sh`, never production's `~/lol-vllm`), Qwen4-35B-A3B served beside the live farm, then
   what every default model was measured on: the gate's 28 items, people at once at 64k and 128k through the seat gate,
   the coding agent's five tasks × 3 against Qwen3.6, French. *Done when:* RESULTS has its section,
   [QWEN4_2026-12-04](../research/QWEN4_2026-12-04.md) its verdict, and a plan for Qwen4 as the PRO 6000's default waits
   for the owner's yes. Until a release: no Docker (the owner, 2026-12-04 11:16); a nightly wheel in a
   trial root, for measurement only (the owner, 2026-12-16). The FP8 checkpoint is downloaded (2026-12-06, `~/lol-models-scratch/qwen4-35b-a3b-fp8`). A vLLM release newer
   than 0.34.0 gets the same trial for Qwen3.6 (production runs 0.33.0).
2. **Otherwise, [TEST_AUTOMATION_PLAN](TEST_AUTOMATION_PLAN.md)** (approved 17:42). Step 1 done and step 3 done (A28 left
   to a Mac); steps 2, 4 and 5 started 2026-12-05 and added to since (the plan). Left: step 6 ([UPDATE_FEED_PLAN](UPDATE_FEED_PLAN.md), its run waits on the owner turning Windows
   Sandbox on), then step 4's paths that download, each with the owner's yes. *Done when:* (step 1) the table is in the
   plan, and HUMAN_TESTS ▸ *Later* matches its *human* rows; (step 2) a named set of scenarios passes against a scratch
   farm, in the harness's own run.
3. Then *2. Next*'s approvals of 2026-12-05 15:02, then the rest of this list.

- ~~**A Quit while a LOL Vibe reply streams kept nothing of its first second or two**~~ 2026-12-10, released in
  v0.2.28 (DEVLOG).
- ~~**Review 2026-11-29 L5:** Document search's first install from the panel as a job~~ 2026-12-01, released in
  farm-v0.0.57.
- ~~**The farm keeps its panel and beacon ports when its own boot starts WSL**~~ ([WSL_PORTS_PLAN](WSL_PORTS_PLAN.md))
  2026-11-27, released in farm-v0.0.56; HUMAN_TESTS J20.
- ~~**The Computer's input dots sit beside the fields they fill**~~ ([COMPUTER_DOTS_PLAN](COMPUTER_DOTS_PLAN.md))
  2026-11-28, released in v0.2.22; HUMAN_TESTS A32.
- ~~**The Blender tools speak to Blender Lab's official MCP extension**~~
  ([BLENDER_LAB_MCP_PLAN](BLENDER_LAB_MCP_PLAN.md)) 2026-11-28, released in v0.2.22; HUMAN_TESTS A31.
- ~~**The panel says what a plugin downloads, and how far it has got**~~
  ([PLUGIN_PROGRESS_PLAN](PLUGIN_PROGRESS_PLAN.md)) 2026-11-28, released in farm-v0.0.56; HUMAN_TESTS J22.
- ~~**The Blender tools through Open WebUI's env**~~ ([BLENDER_TOOLS_ENV_PLAN](BLENDER_TOOLS_ENV_PLAN.md)) 2026-11-27,
  released in v0.2.22; its step 4, the pin bump, done in v0.2.28.
- **Ternary Bonsai 2.5 27B as the llama.cpp default** ([BONSAI_DEFAULT_PLAN](BONSAI_DEFAULT_PLAN.md), approved by the
  owner 2026-11-26). Step 1 built 2026-11-27, released in farm-v0.0.56. **Left: the default (step 2)**, after
  HUMAN_TESTS K18, the 4070.
- ~~**The Classify box answered by the farm's vLLM**~~ ([CLASSIFY_VLLM_PLAN](CLASSIFY_VLLM_PLAN.md)) 2026-11-27,
  released in farm-v0.0.56 and v0.2.22; HUMAN_TESTS J21.
- ~~**llama.cpp b12377 → b12774**, **LiteLLM 1.106.9 → 1.108.19**~~ 2026-12-01, released in farm-v0.0.57; HUMAN_TESTS
  J23.
- ~~**A farm that is ready sooner**~~ ([FARM_START_PLAN](FARM_START_PLAN.md)) 2026-11-25, released in farm-v0.0.55.
- ~~**Start a new chat with a plan**~~ ([PLAN_FIRST_NEW_CHAT_PLAN](PLAN_FIRST_NEW_CHAT_PLAN.md)) released in v0.2.21;
  HUMAN_TESTS G14 steps 6 and 7 for the owner.
- ~~**The bundled runtimes updated on an installed farm**~~ ([RUNTIME_UPDATE_PLAN](RUNTIME_UPDATE_PLAN.md))
  2026-11-26, Farm app (DEVLOG).
- ~~**128k of context per person by default**~~ ([CONTEXT_128K_PLAN](CONTEXT_128K_PLAN.md)) 2026-11-21, released in
  v0.2.20 and farm-v0.0.55; HUMAN_TESTS J16 for the owner.
- ~~**Qwen3.8's recurrent state in fp16**~~ ([QWEN38_FP16_STATE_PLAN](QWEN38_FP16_STATE_PLAN.md)) 2026-11-21, released
  in farm-v0.0.55; HUMAN_TESTS J19 for the owner.
- ~~**A plan mode for students in LOL Vibe**~~ ([STUDENT_PLAN_MODE_PLAN](STUDENT_PLAN_MODE_PLAN.md)) released in
  v0.2.20; HUMAN_TESTS G14 passed.
- ~~**Open WebUI 0.13.4 → 0.13.5**~~ passed by: 0.13.5 does not start on Windows
  ([OWUI_0135_2026-11-27](../research/OWUI_0135_2026-11-27.md)); 0.14.0 pinned in v0.2.28
  ([OWUI_0140_2026-12-08](../research/OWUI_0140_2026-12-08.md)), 0.14.3 since v0.2.31.
- ~~**LOL Vibe's page preview, code beside it**~~ ([VIBE_PAGE_PLAN](VIBE_PAGE_PLAN.md)) released in v0.2.20.
- ~~**Qwen3.8 drafts ahead**~~ ([VLLM_DRAFT_PLAN](VLLM_DRAFT_PLAN.md)) built 2026-11-19; J19 for the owner.
- **The class rehearsal** ([CLASS_REHEARSAL_PLAN](CLASS_REHEARSAL_PLAN.md), approved 2026-11-18): steps 1 to 3 built
  2026-11-19 (`shell/test/rehearsal/run.js`; the plan). **Left: step 4**, *keeps exiting* itself. The wait it measured is
  the thinking (section 4, *Waiting on the owner*, 6).
- ~~**The stack's updates of 2026-12-04**~~ (Electron 45.6.1, Ollama v0.40.21,
  [OLLAMA_UPDATE_PLAN](OLLAMA_UPDATE_PLAN.md)) released in v0.2.25 and farm-v0.0.59; J24 passed.

0. **The class of Tuesday 17 November** ([its plan](CLASS_TEST_2026-11-17.md)): past; its work was released in v0.2.18
   and farm-v0.0.54 (2026-11-16).
1. **The human testing phase** (owner 2026-11-09): client v0.2.16's round; its two findings of 2026-11-10 were fixed in
   v0.2.17 and farm-v0.0.53 (the ★ list is [archived](../archive/HUMAN_TESTS_2026-12-04.md)).
2. **The ★ list** in [HUMAN_TESTS](../HUMAN_TESTS.md) (proposed 2026-11-05): agree it, then run it in its order.
3. **On the PRO 6000, at a quiet hour:** J14 done 2026-11-14 ([the summary](../sessions/2026-11-14-n4.md)). J15
   (Gemma 4 26B from the panel) is not recorded as run.

- ~~**[SKETCH_RETRY_PLAN](SKETCH_RETRY_PLAN.md):** a model's sketch that fails gets one second try~~ 2026-12-07,
  released in v0.2.27.
- ~~**Review n° 30's findings** M2, the sandbox's rebuild race, M3 and L3~~ built 2026-12-10, released in v0.2.28 and
  farm-v0.0.63 ([SESSION_REVIEW_2026-12-08](../reviews/SESSION_REVIEW_2026-12-08.md)).
- **[LOLVIBE_SKILLS_PLAN](LOLVIBE_SKILLS_PLAN.md): skills that specialise the coding agent** (approved by the owner
  2026-12-08 09:58). `shader-art`, `threejs`, `slides`, `computer-box` and `devices` built and kept, 2026-12-08 to
  12-14 (RESULTS; the plan). `webxr-quest` built 2026-12-31 and kept (not released); its finished scene to take in one's hands, and the short one the agent starts from, 2027-01-01, for v0.2.39; **left: the owner's headset test** (HUMAN_TESTS 71) and question 7. Seen, not built:
  `shader-art`'s trimmed library has no `vec2` hash. **S** each. LOL Vibe.
- ~~**[VIBE_PAGE_ERRORS_PLAN](VIBE_PAGE_ERRORS_PLAN.md):** a page's errors after a reply, fixed on a click~~
  2026-12-08, released in v0.2.28.
- ~~**[DROP_TO_MESSAGE_PLAN](DROP_TO_MESSAGE_PLAN.md):** a picture dropped or pasted goes with the message~~
  2026-12-08, released in v0.2.28; HUMAN_TESTS T3.
- ~~**[PREVIEW_SIZES_PLAN](PREVIEW_SIZES_PLAN.md):** the Preview at a phone's, a tablet's or a projector's size~~
  2026-12-09, released in v0.2.28.
- ~~**[SKILL_SWITCH_PLAN](SKILL_SWITCH_PLAN.md):** a switch per skill~~ 2026-12-09, released in v0.2.28.
- ~~**[VIBE_REDESIGN_PLAN](VIBE_REDESIGN_PLAN.md)** ([picture](mockups/VIBE_REDESIGN_MOCKUP.html))~~ 2026-12-09,
  released in v0.2.28 and farm-v0.0.63.

## 2. Next — the most value for the office

**A graph counts as open a moment before its boxes are drawn** (found 2027-01-02 by reading, then shown with a write slowed by 400 ms; v0.2.38 has it too): `openInner` in
`shell/renderer/chat/computer/host.mjs` swaps the document, waits for the last-graph mark to be written, and only then tells the canvas. Until then the screen shows the graph one leaves, while an edit goes to the one that opens. A few milliseconds on an ordinary disk.
The correction: tell the canvas in the same step as the swap, then write the mark. Done when: `k8-input-a-graph-switch-builds-fresh-boxes`, with the mark written late and without its wait on `opening()`, is red before and green after. For the client after v0.2.39. **S**.

**The farm's automatic context with Ollama takes the model's maximum for Gemma 4, whatever the card** (found 2027-01-02 by running `resolveOllamaContext` on Ollama 0.40.21 with the card held small; older than farm-v0.0.75): Ollama's `/api/ps`
does not count the weights of a model that comes with a small draft model, which is Gemma 4's case (E4B and the 12B measured; Qwen4, Qwen3 and Gemma 3 are counted), so a card that is too small is never seen to be. A new farm on a small card starts with Gemma 4 E4B: for two people, held to 8 GB, it wrote 43 tokens a second in place of 243. Being corrected on the branch `auto-context`, **for the farm that
comes after client v0.2.39**: with the right context a small card gives about 16,000 tokens a person, where LOL Chat needs `small-farm-tools` (section 4). Done when: the right size on a card that spills, one that fits, a Mac and a card without `nvidia-smi`; the old answers in
`ollama-ctx.json` measured again; a first start not much longer. **M**.
*State, 2027-01-02, 11:54:* written, the farm's suite green (417 passed, 5 skipped for want of a Python or a file). Run for real on the card at 11:50, since the order in which the
card is read changed after the measures: the 12B after Qwen4 on the whole card, 262,144; E4B after the 12B on 12 GB, 98,304, as without it; E4B on 8 GB, 32,768, 251 tokens a second. **Before it joins:** a stranger's reading. Seen and not corrected: `up.js` reads the same wrong number for Gemma 4 in two other places (what llama.cpp is sized beside, and the memory shown for the document reader's model).
*A question for the owner:* should the panel say so when a person gets 8,192 tokens or less? Today only the farm's log gives the number.

**Open WebUI's scheduled automations fail in our client** (found 2027-01-02 in the real client, Open WebUI 0.14.3, on Windows; older than v0.2.39): *"Every Monday at 9…"*,
in LOL Chat or through its Automations, ends in *Invalid RRULE: Error during worker process initialization*. The process that checks the schedule loads our `sidecar/launcher.py` again, which calls `app()` with no
`if __name__ == "__main__":`, so it tries to start the server a second time. With the line added in a copy, the two schedules tried were accepted. **Two lines, with the next build of the sidecar** (a new pin, or `BUNDLE_REV` raised):
it reaches nobody without a new download of the chat engine, so it was not put in v0.2.39 at the last minute. Then: one schedule accepted **and run** by the built sidecar on Windows and on a Mac. **S**.

**Pictures whatever the model** (the owner, 2026-12-18 18:29: *"We should definitely have vision whatever the model, the
farm etc. People expect it."*, then 18:45 *"1, yes remove the blind models"*; DECISIONS). **Built 2026-12-18 by day,
released in farm-v0.0.68** (`573b3446`, `8627c6f1`; DEVLOG 2026-12-18 18:51): Nemotron 3.5 Lightning and Flint out of vLLM's list, a saved list drops any
entry marked blind, the capacity page recommends no blind model for any use; farm 338/338. Every running farm sees
(checked 18:31). **Left:** an external server set by hand (`external.vision` defaults to false): the plan is written,
[EXTERNAL_PICTURES_PLAN](EXTERNAL_PICTURES_PLAN.md) (the farm asks the server once, with a picture of its own), and
waits on the owner (its question: serve a blind server with a warning, or not at all).

**The real names of the models and their checkpoint versions** (the owner, 2026-12-18 18:45; DECISIONS): **built
2026-12-19, released in farm-v0.0.68 and v0.2.31** (`652e9a3b`). It also closes the wrong name a Basalt farm showed
(the owner, 2026-12-18 18:29).

**Qwen4-35B-A3B, the likely successor of Qwen3.6** (the owner, 2026-12-04 08:56: "this model will probably replace 3.6
in a very near future"; [QWEN4_2026-12-04](../research/QWEN4_2026-12-04.md)). Watched every session (the `lol-session`
skill's *Qwen4 watch*). Its first test on Ollama v0.40.21, by day on 2026-12-04: the gate 27/28 off and on (a fifth of
Qwen3.6's thinking), **the coding agent 15/15** (Qwen3.6 10/15 the same morning), French with one slip into Chinese, 1M context a seat,
108 tok/s for one person and 60 each for two. The replacement waits on a vLLM release that serves it (the owner,
2026-12-04 11:16: no Docker, "we wait for vllm support"), then the farm's capacity measurements and the coding agent's
tasks against Qwen3.6, as every default model was chosen. Before that, a few people on Qwen4 through the Ollama trial
on v0.40.21 (approved the same day). **M**. Farm.

**Approved by the owner, 2026-12-04 16:57 and 2026-12-05 15:02** (DECISIONS): **done but for two.** The llama.cpp
b12973 trial (no bump), the two plans ([DSH_02_PLAN](DSH_02_PLAN.md), [JUSTIFICATION_PLAN](JUSTIFICATION_PLAN.md)),
the dev checkout's LiteLLM, the Qwen4 FP8 download and the gate's 401 (farm-v0.0.60): 2026-12-05 and 12-06 (DEVLOG).
- **[UPDATE_FEED_PLAN](UPDATE_FEED_PLAN.md) in Windows Sandbox on the PRO 6000** (TEST_AUTOMATION_PLAN step 6). The run
  waits on the owner turning the feature on (an administrator, one restart; the command is in the plan). **S–M**.
  Client tests.
- **[JUSTIFICATION_PLAN](JUSTIFICATION_PLAN.md) step 1:** measured 2026-12-06, not kept by its rule (32/45 both ways).
  Step 3 still needs the owner's yes.
  Default taken 2026-12-07: none; the sentence stays out of the code.

**First after the release** (the owner, 2026-11-27 16:04): **done, released in v0.2.23.**
[PICTURE_TO_PAGE_PLAN](PICTURE_TO_PAGE_PLAN.md) steps 2 to 4 and [VIBE_ANNOTATE_PLAN](VIBE_ANNOTATE_PLAN.md) step 2
(HUMAN_TESTS A33, A34).

**Then, the owner's classes' apps** (the owner, 2026-11-30 12:32: "Blender, Unreal, figma and godot write the plan to
be implemented in future sessions"): [CREATIVE_APPS_MCP_PLAN](CREATIVE_APPS_MCP_PLAN.md). **Approved 2026-11-30**.
- **Built and released in v0.2.31:** the Unreal Editor's own MCP server ([UNREAL_MCP_PLAN](UNREAL_MCP_PLAN.md)) and
  Twinmotion's ([TWINMOTION_MCP_PLAN](TWINMOTION_MCP_PLAN.md)), both checked with the owner's apps (2026-12-23).
- **Left: Godot and Figma** beside Blender in Preferences ▸ Assistant tools, one Open WebUI MCP entry each, by env.
  Figma's part waits for the owner's time (2026-12-01: "later"); Godot runs only on a laptop whose firewall is on, and
  needs its token (its server listens on the whole network). Their picture tools wait for the `privacy.md` line. **M**.
  Client.
- The client's Blender hint and mcpo 0.0.21: released in v0.2.23 and v0.2.24
  ([BLENDER_LAB_MCP_PLAN](BLENDER_LAB_MCP_PLAN.md) ▸ Built).

**New models, measured 2026-11-06** ([RESULTS](../spike/RESULTS.md#model-trials-rtx-pro-6000-2026-11-06)): nothing beats Qwen3.6 for a class,
and it serves more than we said. Gemma 4 26B is LOL Vibe's coding model since 2026-11-09 (owner), in Flint's place. Nanbeige4.3 and Apex-35B are not for this farm.
**Measured again 2026-11-13** ([the research](../research/MODELS_2026-11-13.md), [RESULTS](../spike/RESULTS.md#new-models-for-a-class-rtx-pro-6000-2026-11-1213)):
Kolibri-1 and LFM2.5 do not beat Qwen3.6 either; Super VL waits on the owner (4 ▸ The farm).

1. **The class-size test through the seat gate** (HUMAN_TESTS J16): 24 people at 128k (the default since night n° 12), 48–64 at 64k. It is the only
   proof of "a class of 50", and the purchase table rests on it. The harness measured Qwen3.6 at 64 people on Open WebUI's
   traffic shape (2026-11-06): if J16 agrees, the capacity page goes from 48 and 96 to 64 and 128. After Now 3. **S**.
   **64k part run night n° 28 (2026-12-06), production as it stands:** 48 people 144/144, no 429, every request at 15
   tok/s or more; 50 → 2 refused; at 48 with ~50k-token prompts, first word p95 3.89 s, writing p10 21.4 tok/s
   (RESULTS ▸ *J16 at 64k*). Left: 24 at 128k (a preset change, on a weekend night) and 64 people.
2. ~~**One PDF must not hold the shared GPU**~~ built 2026-11-13, released in farm-v0.0.54: a stop between pages when
   the client leaves, 200 pages and 100 MB; HUMAN_TESTS K16.
3. **Web search under a class's burst** (one public IP), then the owner decides whether it goes back on by default.
   **S**.
4. **Tests before a release:** the farm suite, the Farm app's test, and the shell's unit, chat-unit and lint, in
   `release.yml` and `release-farm.yml` (a workflow_dispatch dry run first). No release since v0.2.10 ran its ★ tests,
   so the automatic suites should at least block one. The owner: CI minutes. **M**.
5. ~~**Slow down wrong admin-token guesses**~~ built 2026-11-13, released in farm-v0.0.54 (`selfServer.js` `refuse`).
6. ~~**Small hardening**~~ all three settled 2026-11-13 (session 2; DEVLOG), the wizard's download timeout released in
   farm-v0.0.54.
7. ~~**A plugin's first install shows its progress**~~ built as a panel job
   ([PLUGIN_PROGRESS_PLAN](PLUGIN_PROGRESS_PLAN.md), released in farm-v0.0.56).
8. **The IDE's model line agrees with the farm's proven list** (`projects/models.mjs` keeps Qwen3.6 `unknown`, with
   *tried* words; Gemma 4 26B is good there since 2026-11-09). The owner: does Qwen3.6's 7–11/15 count as good at
   edits? **S**. *Night n° 23 adds:* on the picture tasks through the agent, Qwen3.6 15/18 at ~20 s; Qwen3.8 ran five
   of six scenes past 32,768 tokens while thinking (RESULTS ▸ *The six picture tasks through the coding agent and the
   farm*). Since 2026-12-09 LOL Vibe gives Qwen3.6 24,576 tokens a step.
9. **The client says when a farm is older than it expects.** Farm updates are manual, and older farms refuse newer
   settings. The owner: the minimum version. **S**.
10. ~~**Prune old coding-agent session logs**~~ built 2026-11-21, released in v0.2.20 (`studio.ts` `pruneSessions`, older
    than 30 days).
11. **The coding agent's fence check on macOS and Linux** (`sandboxBlocked` checks only on Windows). After HUMAN_TESTS
    E4. **M**.
12. ~~**Measure Ripple-65B Preview**~~ measured 2026-11-25, no clear win, not proposed for the list (RESULTS ▸
    *Ripple-65B Preview*).
13. ~~**From Qwen Code**~~ ([the review](../research/QWEN_CODE_2026-11-14.md)): the Agent box's loop stop (v0.2.19), a
    plan mode for students ([STUDENT_PLAN_MODE_PLAN](STUDENT_PLAN_MODE_PLAN.md), v0.2.20); the tool-call examples
    measured 2026-11-19, not adopted.
14. ~~**Electron 45**~~ the client in v0.2.21 (2026-11-25), the Farm app in farm-v0.0.56. Still open: the harness's
    `k25` scenario fails now and then in a full run, its cause not found (DEVLOG).
15. **A better LOL Vibe, able to build a proof-of-concept web application** (owner, 2026-11-14: "I am not convinced
    about what we have right now in lol vibe ... we need a better lol vibe experience for the users and we should be able
    to build a poc web application"; no Qwen Code trial for now). First the facts: night n° 5's audit walks LOL Vibe
    through building a small web application end to end, as a student would (a page with a form, a list kept in the
    browser, two or three files), and records every stumble with its screenshot; then a plan in `docs/plans/` for the
    owner (what the experience should be, what to build), after the class. **M–L**.
    *The facts, 2026-11-15* ([the review](../reviews/SESSION_REVIEW_2026-11-15.md)): a reading-list app (form, list, delete,
    kept in the browser, three files) built in 20.5 s and working; the stumbles: the page forgets its data at each restart
    (M2), the class model introduced as untried (M3), a cramped Preview in Split (L2), an empty chat with no example,
    jargon, and the agent sending the student to a browser the Preview already is (L3).
    **The plan: [LOLVIBE_POC_PLAN](LOLVIBE_POC_PLAN.md)** (night n° 12, proposed): a first look with three example
    asks, the words (L3), and the audit again as the proof. Its step 1, the page keeping its data across a restart
    (M2), was built the same night as a review finding.
16. ~~**The capacity page knows drafting**~~ 2026-11-19 (night n° 10; DEVLOG).
17. ~~**Two findings of the review of 2026-11-19**~~ released in v0.2.20
    ([SESSION_REVIEW_2026-11-19](../reviews/SESSION_REVIEW_2026-11-19.md)).
18. **LOL Vibe builds from a picture** ([PICTURE_TO_PAGE_PLAN](PICTURE_TO_PAGE_PLAN.md), the owner, 2026-11-20): steps
    2 to 4 released in v0.2.23. **Left: Figma's frames** (question 2 of the plan). Figma comes in by its export (default
    taken 2026-11-21). The other ways, read on Figma's pages on 2026-11-20:
    - its desktop MCP server (`http://127.0.0.1:3845/mcp`): needs a Dev or Full seat, and `privacy.md` first;
    - a local `.fig` copy: Figma's own binary format, a new dependency to read it, not now;
    - its cloud MCP server: only clients in Figma's catalog can connect;
    - its REST API: a new cloud service, 20 calls a month for a View seat, the owner's call.
19. ~~**The tools' releases of 2026-11-20**~~ ([the research](../research/TOOL_UPDATES_2026-11-20.md)): vLLM 0.34.0
    measured 2026-11-21, no bump (RESULTS); Open WebUI passed 0.13.4 by (the pin is 0.14.3).
20. **Evaluate Inkling 2 as a replacement of Qwen3.6 or Qwen3.8** (the owner, 2026-11-23 09:06: "lets wait for
    official support in either of the backend we have. Put that into to the todo list (evaluate inkling 2 small for a
    replacement of qwen3.6 or qwen3.8)"). **Waits for official support:** a vLLM **release** that serves
    `Inkling2LoopForConditionalGeneration` (in main since #69028, 2026-11-21; the recipe says 0.35.0+), an Ollama
    **release** that runs it on NVIDIA (today on Apple Silicon only, #19799), or llama.cpp merging #32187/#32695. Each
    session's look at the pinned tools' releases checks for it. *Which one:* **Inkling 2 Small** is 594B total (17B
    active), about 300 GB in NVFP4: it fits neither the PRO 6000 nor a Spark; **Inkling 2 Mini** (26.4B, 20.2 GB) is
    the one in our range ([the research](../research/INKLING_2_MINI_2026-11-23.md)), so the evaluation is Mini's
    unless the owner says otherwise. *Then:* people per card at 128k and 64k against Qwen3.6's 24 and 48 (estimated
    ~8 and ~13), the gate, a French classroom probe (`docs/spike/runs/fr_probe.py`; the vendor says it is weaker
    outside English), the coding agent's tasks, and the think-off switch (it reads `reasoning_effort`, not
    `enable_thinking`). **S**, the measurement; the adoption is the owner's. **2026-11-24 (by 08:48, `gh`):** vLLM's
    **v0.34.1rc0** (tagged 2026-11-24 06:01 UTC) carries #69028 and the SM12x work (#69021, #69168), so the release
    that unblocks this is likely 0.34.1, not 0.35; it is not on PyPI yet (0.34.0 is). Ollama 0.40.18-rc0 still runs
    Inkling on Metal only; llama.cpp #32187 and #32695 are still open. `~/lol-vllm-nightly` holds part of the checkpoint. **2026-11-25:** **Raon-1-mini** (KRAFTON, 28.8B / 4.3B active,
    Apache-2.0, coding claims; [MODELS_2026-11-25](../research/MODELS_2026-11-25.md)) joins this rule: no vLLM release
    serves its architecture yet (0.34.0 checked); measured the night one does. **2026-11-27 (night n° 18): llama.cpp
    v1.1.0** (2026-11-26, its build `b12774`, an official release) adds the Inkling 2 family, Mini included, and
    RAON-1-mini: the condition is met on llama.cpp. vLLM 0.34.1 is still not on PyPI. Measured the same night on a
    scratch llama.cpp farm (RESULTS ▸ *Inkling 2 Mini on llama.cpp*): UD-Q4_K_XL 28/28, French fine, but 89 tok/s
    for one person, the bar passing one person at once, and its thinking cannot be turned off on llama.cpp: not a
    replacement there. **Still waits** for vLLM 0.34.1 (the class farm's engine), as the plan says.
21. ~~**Measure Ternary Bonsai 2.5 27B against the llama.cpp default**~~ measured 2026-11-26
    ([BONSAI_DEFAULT_PLAN](BONSAI_DEFAULT_PLAN.md), *1. Now*; [MODELS_2026-11-25](../research/MODELS_2026-11-25.md)).
22. ~~**Measure Classify on vLLM's decision endpoint against Laya**~~ measured 2026-11-26
    ([CLASSIFY_VLLM_PLAN](CLASSIFY_VLLM_PLAN.md), *1. Now*; released in farm-v0.0.56 and v0.2.22).

**Approved by the owner 2026-12-23 11:02, a plan to write** ([DECISIONS](../sessions/DECISIONS.md)); none written yet:
- **A *Restart Basalt* button** for the model that runs: after *Update Basalt*, nothing in the panel starts Basalt from
  the new release for the model it serves (farm `c595dca8` says so in the panel).
- **A client waits before moving back** to a farm that restarted: a farm closed for an update moves its clients twice,
  each move an Open WebUI restart of 10 to 27 s (seen 2026-12-23).

## 3. Later

- **LlmOnLan at home** (the owner, 2026-12-29: *"yes record that, it could replace ollama at some point"*): one person, one
  PC, with Strata (MIT) in place of a farm. Measured 2026-12-30: as right as
  Ollama's Qwen4 and 2.5 to 5 times faster on a small card, but it wants 33 to 42 GB of ordinary memory. Left: one real student's computer, then a plan.
  [Research](../research/AGENTS_AND_SMALL_MODELS_2026-12-29.md).
- **The first setup picks the model for this machine** (the owner, the same day, on autobahn: *"yes keep this idea of
  scanning up and seeing what's best"*): the Farm app downloads `gemma4:26b` whatever the machine, while the farm's panel
  already knows what fits (`farm/src/capacity/scenarios.js` `recommend`).
  **Approved 2026-12-30, steps 0 to 2 built: [FIRST_SETUP_PLAN](FIRST_SETUP_PLAN.md).**
- **Pictures written inside a text** (the second reading of the *Watch* box, 2027-01-02; the same in v0.2.38):
  - base64 in the middle of a text goes to the model with it: a page with `<img src="data:…">`, a sketch with a picture as a constant (`shell/renderer/chat/computer/mcp-tools.mjs:42` `held` takes only a text that is a picture
    from its first character). A plain placeholder would destroy the picture when the model writes the code back. Sure only if each has a number, and the box puts the bytes back where the model wrote that number, or refuses when one is missing;
  - a published graph's answer to a chat gives the whole base64 of a picture that a box returns as text or inside an object, 24,033 characters in the reader's try (`shell/renderer/chat/graph/publish.mjs:193` `heldText`).
- **The farm:**
  - free a person's seat when they quit (D-F1; "Free an idle seat after" covers it today);
  - ~~the class rehearsal removes its folder after a clean run~~ 2026-12-18 (`f6f3113c`);
  - ~~proof with the coding agent for a model, not its fine-tunes ([PROVEN_NAMES_PLAN](PROVEN_NAMES_PLAN.md))~~
    2026-12-18, released in farm-v0.0.67;
  - ~~the panel drops a finished job's bar after a few minutes~~ 2026-11-23, released in farm-v0.0.55;
  - ~~load signals for Ollama (D-F2, [OLLAMA_LOAD_SIGNALS_PLAN](OLLAMA_LOAD_SIGNALS_PLAN.md))~~ 2026-12-14, released in
    farm-v0.0.64;
  - ~~vision from Ollama's `/api/show` (D-F4)~~ 2026-11-26, released in farm-v0.0.56;
  - per-host slots on a multi-host Ollama farm;
  - split `up.js` (5,300 lines);
  - ~~`lol up`'s banner for a farm bound to 127.0.0.1~~ 2026-12-14, released in farm-v0.0.64;
  - a systemd user service for a Linux farm nobody logs in to (after HUMAN_TESTS M2);
  - the fair queue, Prometheus metrics, the planner learning from bench, and vLLM's speculative decoding, only if
    the gate's counts after real classes show refusals.
- **LAN model sharing between farms** (multi-user 4.1). **L**.
- **LOL Vibe polish:**
  - ~~one Preview server per project (review 2026-11-29 L7)~~ 2026-12-01, released in v0.2.23;
  - ~~the Classify box's item cap from the farm's `classify.maxItems` (L14)~~ 2026-12-01, released in v0.2.23 and
    farm-v0.0.57;
  - publish the farm on every change in the Open WebUI build (D-C3): the first half released in v0.2.24. *Left:* the
    fallback with no `apiKey`, [FARM_KEY_FALLBACK_PLAN](FARM_KEY_FALLBACK_PLAN.md), waiting for the owner;
  - ~~a notification click brings the window forward (D-C7)~~ released in v0.2.24; HUMAN_TESTS A35 (the real toast);
  - a cached thread path (D-V1);
  - ~~the plural string (D-U2)~~, ~~Qwen3.8's 64k and 128k labels~~ 2026-11-26 (DEVLOG);
  - ~~remove what no person reaches (review 2026-11-24 L3)~~ 2026-12-02, released in v0.2.24.
- ~~**Qwen3.8 above 32k** (review 2026-11-24 Q1)~~ measured 2026-11-24, nothing to build (RESULTS).
- ~~**The Computer (review 2026-12-03)** L3 and L4~~ released in v0.2.25
  ([COMPUTER_STOP_PLAN](COMPUTER_STOP_PLAN.md), DEVLOG).
- **LOL Vibe, a paste of text with a picture** (review 2026-12-03 question 7): built 2026-12-03 (`0789993`). Left: the
  owner's A37 re-run.
- **Test hygiene:**
  - ~~`sidecar/.venv` made again at the pin~~ 2026-11-25;
  - retire the old chat-scope gate;
  - ~~lint rule 10 misses `(window).lol`~~ 2026-12-02;
  - `npm test` runs the chat suites;
  - ~~vllm-lifecycle's stopped-503 assertions~~, ~~the CRLF fixture~~ 2026-12-01 (DEVLOG).
- ~~**Split DEVLOG.md** at 2026-10-01~~ done 2026-11-13 ([archive/DEVLOG_2026-06_to_09.md](../archive/DEVLOG_2026-06_to_09.md)).
- **The main-process tests on the Node the apps run** ([ELECTRON_NODE_TESTS_PLAN](ELECTRON_NODE_TESTS_PLAN.md)):
  built 2026-12-03. Left: step 3, the Spark's Claude runs them the same way (needs the owner to ask it).
- ~~**"Share on the LAN" no longer serves `refs/`**~~ 2026-12-03, released in v0.2.25 (DEVLOG).
- ~~**`privacy.md` says what the code already sent**~~ written 2026-12-03 (DEVLOG).

## 4. Waiting on the owner

- **LOL Vibe's agent and chat inside VS Code** ([VSCODE_EXTENSION_PLAN](VSCODE_EXTENSION_PLAN.md), 2027-01-01, asked by the owner: *"reuse what we have … feel like claude code extension"*): both ran outside LlmOnLan the same evening, their files unchanged. Step 0 in a real VS Code (S), then M M M S; *Open in VS Code* beside them, S. **On hold** (the owner, 2027-01-02, 00:22: *"For now we wait on the vscode extension"*). If it starts again: one yes to steps 0 to 2, which also covers one sentence for privacy.md.
- **A full farm and the programs that are not ours** ([FULL_FARM_WAIT_PLAN](FULL_FARM_WAIT_PLAN.md), 2027-01-01): Cline gave up after 15 seconds; built for farm-v0.0.75, it asks for 3 minutes. **Left:** B, a request held in the gate until a seat frees, which is the old question *keep the 429, or queue?*
- **[UNREAL_RELAY_PLAN](UNREAL_RELAY_PLAN.md)** (asked by the owner, 2027-01-01): a small piece of LlmOnLan between Open WebUI and the Unreal Editor: a tool's name put right, our few words given without pasting them, the editor's pictures shown in the answer. Measured for the name only (36 tries): fewer calls, no more right answers, so not worth building alone. Its yes, and a sentence in privacy.md for the pictures. **S** to **M**.
- **Open WebUI's own 32 tools weigh about 11,000 tokens in every chat** (one real request recorded, 0.14.3, 2026-12-29). It has a
  setting that keeps them out until the model looks for one (`ENABLE_TOOL_SEARCH`, env, off by default). Proposed: measure it
  with the class's load (first word, and does the model still find a tool), then decide. Nothing tried yet. **S**.
- ~~**`privacy.md`, eight sentences to add or correct**~~ **written in 2026-12-30, the owner's yes at 13:40** (the documents' review, 2026-12-29): (1) *every address stays on the host the
  chat goes to*: not ComfyQ's machines, once `3065ccf5` is released; (2) a Home box also reads forecasts, calendar events and past
  values; (3) the files a person picks for a creative app, and what it made, are copied under `DATA_DIR/apps`; (4) the picked files' names, and which apps are
  on, reach the model too; (5) *new chats have it*: only on a computer with a creative app; (6) a published graph's inputs and outputs are named to the
  model, and LOL Vibe's agent with *Use the Computer* gets the list; (7) blender-mcp comes inside the app, it is not fetched by pip; (8) Open WebUI's *Share*
  can open openwebui.com (`ENABLE_COMMUNITY_SHARING`, on by default there): say it, or switch it off by env. **S**. **(1), (3), (4), (5) and (6) are about work v0.2.33 ships for the first time:
  they go in before that release, with the owner's yes** (n° 50's question 1 holds their exact words, its question 4 the other three).
- **The plans of 2026-12-29** ([the overview](NEXT_CHAPTER_OVERVIEW.md)): what is not approved yet of each, in the order
  recommended. No code before the owner's yes:
  1. [APPS_DOOR_PLAN](APPS_DOOR_PLAN.md): the ArtCraft suite, SketchUp, Rhino, physika, and a chat that suggests its tools.
     Steps 2 to 6 (the rest of the suite, then SketchUp, Rhino, physika).
  2. [COMPUTER_BACKEND_PLAN](COMPUTER_BACKEND_PLAN.md): a graph published as a tool, a page's backend, and boxes of one's own.
     Steps 4 to 7.
  3. [LOL_MOTION_PLAN](LOL_MOTION_PLAN.md) (the owner, 2026-12-30 15:27: a list of shots, each one opened in EffectCraft or drawn over in AniCraft; ComfyQ and Blender as makers; the tabs
     *LOL Chat · LOL Motion · LOL Vibe · LOL Computer*): steps 1c to 5, then 6 (ComfyQ) and 7 (Blender), both allowed by the owner on 2026-12-30 16:19. Both round trips by hand are proven (2026-12-30), and a Blender shot from one sentence is right 7 to 8 times of 10 with
     our small library and a look at the draft, 4 without.
  4. [COMPUTER_SENSES_PLAN](COMPUTER_SENSES_PLAN.md): live vision and sound on the person's computer; an unknown object
     followed in space, as an experiment. A sentence for privacy.md. Step 0 is measured here (2026-12-30: LibreYOLO26 for objects,
     MediaPipe 0.10.35 for bodies) and on a MacBook M1 (the owner, the same evening): body, face, hands and objects are live there.
  5. [HELPER_MODELS_PLAN](HELPER_MODELS_PLAN.md): what follows the test (step 4). Neutrino-2 was run on 2026-12-30, its network cut:
     as right as Qwen4 on the three jobs, so nothing changes for the farm.
  6. [PI_TRIAL_PLAN](PI_TRIAL_PLAN.md): Pi against LOL Vibe's agent. **Done 2026-12-30:** ours 14 of 24, Pi 12, Pi running `node` 18. Our agent stays. From Pi's ideas (the owner, 17:40: *"Yes to all"*): the safety review
     is done ([VIBE_RUN_PLAN](VIBE_RUN_PLAN.md); step 2, the agent running its own programs, off until a person turns it on, has the owner's yes since 2026-12-30 19:21); a reply cut in the middle of a file goes on by itself since v0.2.33; a word to the agent while it works has [its plan](SPEAK_WHILE_IT_WORKS_PLAN.md), approved on 2026-12-30.
  7. [LOCAL_LIVE_PLAN](LOCAL_LIVE_PLAN.md): *Converse* answers in under a second, sees, does things; first a trial of Sophon-Realtime v2 for one
     evening (22 GB, the owner's yes of 2026-12-30 19:40). In place of [GEMINI_LIVE_PLAN](GEMINI_LIVE_PLAN.md), set aside.
  8. [TEACH_A_MODEL_PLAN](TEACH_A_MODEL_PLAN.md): things taught by example, a confidence that is checked, folders labelled.
     Written anew on 2027-01-01 (the owner, 21:41): first printed tags and a poster followed with OpenCV, then examples, then LibreYOLO26 taught from a 3D file; judged on drawn films. **Steps 0 to 2, the measure of step 3, then step 4: approved on 2027-01-01 (22:58).**
     Its research: [TEACH_TRACK_OPENCV](../research/TEACH_TRACK_OPENCV_2027-01-01.md).
  10. [LEARN_AND_SUGGEST_PLAN](LEARN_AND_SUGGEST_PLAN.md) (2026-12-30, the owner's ask of 13:56): lessons in the app, an example for each
      feature, a chat that says what it can make. Three questions, one of them a sentence for privacy.md.
- **[EXTERNAL_PICTURES_PLAN](EXTERNAL_PICTURES_PLAN.md):** an external server that cannot read pictures: serve it with
  a warning, or not at all.
- **[FARM_KEY_FALLBACK_PLAN](FARM_KEY_FALLBACK_PLAN.md):** proposed 2026-12-02.
- **[CODING_LAB_PLAN](CODING_LAB_PLAN.md) steps 6 to 8:** the report's questions. Step 8's default, taken 2026-12-21:
  not built. Muse Glimmer 1.5 is on a farm by Basalt only: on Ollama (v0.40.25 adds it; the Farm app pins v0.40.21)
  and on llama.cpp (measured on b13507; the farm pins b13368) it is not.
- **[MISTRAL5_PLAN](MISTRAL5_PLAN.md) step 5:** Mistral 5 Nano as a default, or not (it is in the panel's Basalt
  library since farm-v0.0.68).
- **The Farm app's Ollama and Python downloads are unpacked with no checksum** (found 2026-12-25, night n° 46, beside
  the client's L8): `farm-app/src/main/runtimeManager.ts` `fetchAndExtract` downloads the pinned
  `ollama-windows-amd64.zip` (and the other platforms' archives) and python-build-standalone's archive from their
  GitHub releases, then `extractArchive` unpacks and runs them, with no sum compared. Basalt's setup already pins each
  archive's bytes and sha256 (`farm/src/basaltSetup.js`).
  - The fix proposed: the same, a sha256 per pinned file in `RUNTIME_PINS`, compared before `extractArchive`. A pin
    bump then writes the new sums; GitHub's API gives each asset's `digest` to read them from.
  - Not a review finding and no bug reproduced, so not approved work. **The owner's yes**, then **S**. Farm app, after
    farm-v0.0.71.
- **The farm's half of review 2026-12-24 M1's lockout:** `comfyq.js` `makeGenerate` `busy` counts a job until its
  state says it ended or an hour passed, so a client whose cancel the farm could not pass on (the ComfyQ machine timed
  out) is refused its next booking for that hour. Whether a refused cancel frees the address (the one-job rule bending
  for that job) is **the owner's**, then **S**. Farm. Default taken 2026-12-25: unchanged.
- **Empty *New chat* rows stay in LOL Vibe's list** (review 2026-12-24 Q1): `controller.mjs` `newThread` writes the
  chat at once, so each *New chat* left unused stays (three after a morning's clicks, 2026-12-23). Whether a chat with
  no message is dropped when the person leaves it is **the owner's**, then a plan.
- **`privacy.md` still says *Not checked yet*** for Basalt's outward connections, looked at once on 2026-12-16
  (review 2026-12-21 L7). Proposed: *Looked at once (2026-12-16): one socket on 127.0.0.1, none outward; not watched
  over time.* The file is the owner's to reword.
- **A fault of the released client, found by the safety review of 2026-12-30** ([RUN_SAFETY](../research/RUN_SAFETY_2026-12-30.md), reproduced by `docs/spike/runs/run-limits/window.cjs leaks`): a page's `<link rel="dns-prefetch">`
  has a name looked up, in the page check and in the Computer's sandbox: no cure found yet, low. (Its other fault, WebTransport, is closed on 2026-12-30: v0.2.35.)
- **[VIBE_RUN_PLAN](VIBE_RUN_PLAN.md): LOL Vibe's agent runs what it writes** (2026-12-20, default taken 2026-12-21: the plan waits; the owner, 2026-12-19
  20:48: *"maybe we should add this possibility"*). Measured in the coding lab: the same model through LOL Vibe's
  agent (which runs nothing) and through Claude Code (which may run `node`): Muse Glimmer 1.5 15/18 against 18/18 on
  the lab tier, Mistral 5 Nano 17/18 against 18/18, Qwen4 14/18 against 17/18, and on the two-file projects Qwen4
  1/6 against 5/6. On 2026-12-30, Pi with and without `node`: 18 and 12 of 24. **The safety review is done** (owner 17:40; [RUN_SAFETY](../research/RUN_SAFETY_2026-12-30.md)): a web worker in a closed window let nothing out by any of its 14 roads, and ran 130 of the 130 programs that Pi's agent had written. Proposed: a `run` tool on that,
  off by default. **Step 2: yes, the owner, 2026-12-30 19:21**, after v0.2.33; the other question is whether the docs
  should say how to point a coding tool at a farm, which a farm as released already serves (measured through
  spark-59f9's gate, 2026-12-20). **S** then **M**. LOL Vibe.
- **[DSH_02_PLAN](DSH_02_PLAN.md): the coding agent from dsh 0.1.7-rc.2 to 0.2.2-rc.5** (2026-12-05). The SDK, the
  provider and the file tools are compatible; the fence's hooks plugin must be installed by its own name; 20 new
  plugins are on by default, among them **`working_directory`, whose `cd` would move the fence's root out of the
  project** (off, and `projectDir` named); a test that the patch turns off every new id. Recommended: wait for 0.2.2's
  release, then one session. **S–M**. LOL Vibe.
- **The farm panel in the Farm app's Light theme** (review 2026-12-03, pass 3 by night n° 26, L15): the panel
  (`farm/src/admin/index.html`) has one theme, dark; the Farm app's frame has Light and Dark, so in Light a dark panel
  sits in a light frame. A light palette for the panel, following the app's setting (and a browser's), is new work.
  **S–M**. Farm and Farm app. The owner's call.
- **A saved llama.cpp list gets the built-ins a version adds** (the same pass, L17): a list saved by an Add or a
  Remove never gets one (Bonsai, night n° 18, is missing from it). vLLM's list does, with `vllm.removed`; the same for
  llama.cpp is a new key in a strict schema, which an older Farm app refuses. **S**. Farm.
- **One name for document reading** (the same pass, L16): the panel's Plugins row says *Document OCR*, its Presets
  *Document reading (OCR)*, Access and the vLLM section *document reading*; the client's strings say *Document OCR*.
  One name in both apps (and their tests). **S**.
- **Files of various types in a project chat, clearly** ([FILES_IN_PROJECT_CHAT_PLAN](FILES_IN_PROJECT_CHAT_PLAN.md),
  2026-12-03, from the owner's A37 run): text files saved as they are; PDF, Word, PowerPoint and Excel read as text by
  the farm's extractor (the Document box's door) into `refs/`; an **Attach** button; the chat saying what it takes.
  **M**. A `privacy.md` line (a document's bytes to the farm's extraction from LOL Vibe): the owner's yes first.
- **A lighter reader for scanned pages: IBM's granite-vision-5.0-4b** ([MODELS_2026-12-03](../research/MODELS_2026-12-03.md)):
  4.0 B, Apache-2.0, built for documents, charts and tables, French among its languages, a GGUF from IBM since
  2026-12-01. Measured against gemma4:12b (~8 GB) on the spike's OCR check, if our llama.cpp or Ollama loads it (not
  checked). A download of a few GB: the owner's yes for the trial. **A second candidate** ([MODELS_2026-12-04](../research/MODELS_2026-12-04.md)):
  IBM's **Granite Docling V2** (2.68 B, and a 0.58 B sibling, Apache-2.0), a page to Markdown by its own markup and
  `docling-core`, vLLM-ready, French not named among its languages; a new path in document reading if it wins.
- **A picture redrawn as an editable SVG** ([SVG_TRACE_PLAN](SVG_TRACE_PLAN.md)): built 2026-12-02, released in v0.2.25
  and farm-v0.0.59. Left: the owner's HUMAN_TESTS A36.
- **The pictures of Godot and Figma** ([CREATIVE_APPS_MCP_PLAN](CREATIVE_APPS_MCP_PLAN.md) § Privacy): its
  `privacy.md` line. Until the owner says yes, those apps' picture tools stay filtered. (Unreal's switch is built,
  with its own line: released in v0.2.31.)
- **LOL Vibe: DOM inspection, fonts and design variations** ([VIBE_ANNOTATE_PLAN](VIBE_ANNOTATE_PLAN.md) steps 3–4,
  the owner's ideas from Google AI Studio). Steps 1–2 were released in v0.2.23. Step 3
  (the same on a plain chat's page) and step 4 (a plan of its own) are asked once Annotate is in people's hands.
- **A farm's bundled CPython moved to a newer 3.12, its venvs rebuilt** ([CPYTHON_BUMP_PLAN](CPYTHON_BUMP_PLAN.md), night n° 18, proposed): for the PRO 6000's CPython 3.12.14 and its expat 2.8.3, which RUNTIME_UPDATE cannot reach; a button in the Farm app's window, the venvs rebuilt through their install signatures, the old ones kept until a start works. **M**. **Not before** a python-build-standalone release carries a 3.12.x with expat 2.11.0 on Windows (none yet: python/cpython#162493); then the owner's question.
**The ones that unblock the most:**
- **[AGENT_FIRST_STEP_PLAN](AGENT_FIRST_STEP_PLAN.md)** (night n° 13, proposed): Gemma 4 26B on Ollama ends 1 coding
  task in 30 with a thought and nothing else (3 of 90, both Ollama versions); LlmOnLan would ask it once, in the same
  reply, to go on. **S**. Until then the reply says nothing was done (built tonight as a reproduced bug).
- **[AGENT_LOOP_PLAN](AGENT_LOOP_PLAN.md)** (night n° 13, proposed): Gemma 4 26B on vLLM ran 4 coding tasks of 30 past
  300 s in one reply (up to 1,143 s and 407 steps), holding the student's seat. Replayed on 120 logs, the Agent box's
  rule would stop 16 passing tasks; stopping at the fifth identical failure stops 1 passing and 3 failing. **S**.
0. **Client v0.2.19** with [OWUI_START_PLAN](OWUI_START_PLAN.md): released 2026-11-18. Left: HUMAN_TESTS A28 on a Mac.
1. **The next release and the ★ list** (Now 1–2), and which build tests today's fixes: a local build or a pre-release
   tag. *Owner, 2026-11-14: full release tags at the end of Monday's session (n° 6), tested on Monday.*
2. **A quiet hour on the PRO 6000** (Now 3, then Next 1).
3. **May vLLM's own model read documents** instead of a second gemma4:12b? It frees 9 GB, about 14 % more room for
   conversations (multi-user decision 6). **M**.
4. **CI minutes for the tests** (Next 4).
5. **CLAUDE.md:**
   - ~~cut it to about 350 lines~~ done 2026-11-12: 172 lines, the detail moved verbatim to
     [../context/](../context/). Still to do: check each module against the code (the first reviews' job);
   - change it only when a rule, the contract, a port or the map changes;
   - reword invariant #4 to the calls the contract table lists (it says "admin REST API", which the app never uses).
6. **Should Open WebUI chats think by default?** (night n° 10, [CLASS_REHEARSAL_PLAN](CLASS_REHEARSAL_PLAN.md) ▸
   step 3.) The slowness with ten is the thinking. Qwen3.6 thinks 1,000–2,000 words before an answer's first word.
   Half the people wait 11–18 s at 10 at once and 18–22 s at 20, against 0.2–0.3 s with thinking off; with thinking
   off each person also gets 101 words a second instead of 78 at 20. Ways it could go, each a plan first:
   - **off by default for Open WebUI's chats, from env alone:** Open WebUI 0.13.3 reads `DEFAULT_MODEL_PARAMS`
     (`config.py:1727`) as every chat's base parameters, and deep-merges its `custom_params` into the request
     (`utils/payload.py:108-134`). So `{"custom_params":{"chat_template_kwargs":{"enable_thinking":false}}}` would
     do it, with no REST call. A chat's own parameters still win (`main.py:1201-1216`), so a person can turn thinking
     back on in Chat Controls, though only as a custom parameter. LOL Vibe and the Computer ask the farm directly and
     are not touched. The contract table would list the new env. *Read in the code, not run:* the contract found
     that `DEFAULT_MODEL_PARAMS.system` never reaches a farm model's messages, so the plan checks first that
     `custom_params` does;
   - a farm-side default on `assistant` (LiteLLM). This would also stop the thinking of the Computer's thinking
     boxes and LOL Vibe's agent (`ask.mjs`: `think: true` sends nothing, the model's own default);
   - a second model name that thinks;
   - leave it, and say in the help what the *Thinking* fold is.

   Quality: the spike's 28-item check on Qwen3.6 (PRO 6000) scored 27/28 with thinking (77k tokens) and 28/28 without
   (12k; `build_catalog.py`, Qwen3.6's `spike_quality`). Not measured: a class's own kind of questions.
7. ~~**Qwen3.8's recurrent state in fp16?**~~ answered 2026-11-20 12:46, built and released in farm-v0.0.55
   ([QWEN38_FP16_STATE_PLAN](QWEN38_FP16_STATE_PLAN.md)).

**Choices to make, one line each:**
- **The farm:**
  - ~~may a session serve **Nemotron 3.5 Super VL** with `--trust-remote-code` in the trial vLLM?~~ *Yes, once (owner
    2026-11-13), after the class of 17 November ([the class's plan](CLASS_TEST_2026-11-17.md), night n° 7);*
  - ~~an OCR upload cap of 100 MB~~ *200 pages and 100 MB (owner 2026-11-13), built (Next 2);*
  - FSV-2's progress, (a) or (b);
  - the panel's text for an Ollama the farm did not start (FSV-7);
  - a panel change after a terminal pick writes the picked list whole (FEN-2): fix it, or leave it;
  - CLI farms whose file says `vllm.version 0.30.0` (FEN-3): follow the farm, or a README line;
  - a preset also sets "Free an idle seat after";
  - Ollama's people at once applied without a restart;
  - speech to text on by default on NVIDIA, Qwen3-Omni as the transcriber, and vLLM on a 16 GB card (DEVLOG
    2026-10-10).
- **The client:**
  - ~~**the Computer waits while LOL Vibe answers** (one request at a time per laptop, `net/governor.mjs`): keep it, or
    let the Computer run beside a chat when the farm reports spare places~~ *Keep the rule, for now (owner
    2026-11-16, FIELD_NOTES). The middle way, if asked again: a second lane only when the farm reports spare places,
    the person's chat still first; a plan and a measure of 30 laptops × 2 before code;*
  - Open WebUI's terminal links now open nothing (xterm's blank window): accept it, or allow a blank window;
  - refuse the bus's WebSocket port 8893 in Fetch/Send;
  - LOL Vibe's wait sentence while vLLM starts;
  - LOL Vibe's old discussion items (D-C6 screen capture, D-C8 mailto, D-F7 OCR progress, D-F8 a farm page fetch,
    D-O1 *Continue in Open WebUI* as a file, D-O3, D-U1, D-U6, D-S1).
- **The Computer:**
  - *found 2026-11-12, not reproduced since:* **the Computer's sandbox failed to start in the harness** on the evening
    of 12 November, with *The sandbox could not start, so nothing was run*, each just past its 3,000 ms boot limit
    (`sandbox/protocol.mjs` `TIMEOUTS.boot`): `--phase k` 175/217 then 174/217, every sandbox scenario from the first one
    on; the 500x200 scenario failed alone while another harness ran beside it. **At 22:15 the same day, the same tree:**
    `--phase k` 216/217 (every sandbox scenario passed; `k3-control-branches` timed out once and passed alone), and the
    500x200 scenario alone passed in 863 ms. **The mechanism first written here was wrong:** a failed boot does not stay
    `disabled`; `destroyFrame` clears the frame, and every later `compute`/`run` calls `boot()` and builds a fresh one
    (`sandbox/host.mjs` `boot`), so each box waited its own 3 s. What made every boot slow that evening is not known (a
    large download ran both then and at 22:15; the GPU was full for one failed run and free for the other). **Watch:** if
    a harness run shows it again, note what else runs on the machine; if a real window shows it, the 3 s limit is the
    question (a slow school laptop);
  - which unbuilt plan items still matter: a Section that carries its boxes, wires in their kind's colour, lesson
    buttons on more errors, five lessons, seven templates, a Data/table box;
  - Converse phase 2: events out to devices, speech to text on the laptop, lesson 15, several voices, a bot that
    speaks first;
  - may a model set a Send box's network target, or is it person-only like the USB port;
  - may a calendar's descriptions go to a model;
  - real ids for the home templates.
- **The Studio and the IDE:**
  - the designer bench and the board bench: wanted, as skills or boxes, or dropped;
  - IDE §5 B *Open in the Computer*;
  - which agent-skills project.
- **Licences:**
  - p5.js's LGPL relink, wired or recorded as open;
  - who checks Flint's licence with Recursive (its GGUF says flint-preview, its card Apache 2.0).
- **Shipping:**
  - pin python-build-standalone for the client's sidecar;
  - commit the spike's vLLM logs.
- **Housekeeping:**
  - only if F: needs the space: WSL's disk file there keeps the 106 GB the test models freed (2026-11-10) until it is
    compacted, which needs `wsl --shutdown` and so stops the farm's vLLM (a quiet hour);
  - `bench/quant-ladder`, not merged: a tag, or `docs/spike/quant-ladder/`.
- **The record:**
  - how vLLM got into `~/lol-vllm` on the PRO 6000 (decides J1);
  - which Farm app runs there now;
  - what your client's About shows (decides C3);
  - A9's 362.7 million;
  - whether B3–B5 and J12–J13 on llama.cpp are still wanted.
- **Kept as "later", or dropped:**
  - the laptop model study (4.3);
  - a laptop fallback for document search once Open WebUI can load EmbeddingGemma 2;
  - Home Assistant's live push;
  - the Art-Net network card on a laptop with several.

## 5. Parked or dropped

- **[FILM_THINGS_SEEN_PLAN](FILM_THINGS_SEEN_PLAN.md)** (2027-01-01): films whose things can be seen. Stopped at its own step 0: by the mark written before the run, a program finds 4 of the 10 shots with a lost thing
  and names 8 good ones of 18. A second rule (a smaller distance between the colours) is read once on the next films of the bench; if it fails too, the plan is dropped.
- **HyperFlare as the farm's engine: measured and set aside** (2026-12-29, [RESULTS](../spike/RESULTS.md)): 32 whole replies at
  once, but a first word after 16 to 18 s when a class starts together (Basalt v0.10.0: 4.7 s). Look again if NVIDIA
  qualifies many people at once.
- **Basalt v0.11.0 and v0.12.0: measured and set aside** (2026-12-23 and 12-29, RESULTS): a class starting together waits
  5.1 to 5.3 s, then 11 s. The pin stays v0.10.0; measure each new release the same way before moving it. The cause and the one setting that undoes it
  (`CUDA_MODULE_LOADING=LAZY`, no better than v0.10.0) are known since 12-30; **the next release holds its makers' correction (#5436): measure it with 32 people first**.

- **A project's page that reads an ESP32 directly over `ws://`** (LOLVIBE_SKILLS_PLAN question 6): **dropped**, the
  owner 2026-12-14 (*"2 no"*). Boards go through the Computer's boxes; not asked again.
- **From Open Artifacts** ([OPEN_ARTIFACTS_2026-12-09](../research/OPEN_ARTIFACTS_2026-12-09.md); the owner,
  2026-12-10 09:33): **a flash check on LOL Vibe pages, dropped** ("No"); **PowerPoint, Word or Excel files out of LOL
  Vibe or Open WebUI, parked** ("No maybe later": a new dependency or a large port; not asked again until the owner
  raises it). The third idea, a `slides` skill, is in [LOLVIBE_SKILLS_PLAN](LOLVIBE_SKILLS_PLAN.md), after `threejs`.

- **Qwen3.6's recurrent state in 16 bits** ([QWEN36_FP16_STATE_PLAN](QWEN36_FP16_STATE_PLAN.md)): declined by the owner
  2026-11-24. It held 64 people at 64k and 28 at 128k, for a quality gate of 272/280 against 279/280 (a coding item);
  Qwen3.6 stays at 32 bits.
- **Online documents** ([CLOUD_SOURCES_PLAN](CLOUD_SOURCES_PLAN.md)): the folder way, then the Microsoft 365 steps, all on
  hold until the school's administrators and IT give the green light (owner 2026-11-06). The plan keeps its decisions
  and its open questions, among them which formats `docs_save` may write and who administers Microsoft 365 (IT).
- **Several boxes behind one endpoint, and cache affinity:** parked until a second PRO-class card ("scale up, not
  out", 2026-10-04).
- **The small GPUs as farm capacity:** dropped 2026-10-04 (booked for 3D and VR).
- **Per-person identity:** dropped 2026-10-04; seats stay keyed by IP.
- **QVAC plugins, overflow, TLS:** cut 2026-10-04.
- **A gate that bypasses LiteLLM:** not built, 2026-10-05.
- **[GEMINI_LIVE_PLAN](GEMINI_LIVE_PLAN.md):** set aside (owner 2026-12-29 20:22: a local alternative instead,
  [LOCAL_LIVE_PLAN](LOCAL_LIVE_PLAN.md)).
- **A sign-in for Open WebUI:** not wanted (owner 2026-12-21: *"I dont really want a signin"*). The other way against
  review 2026-12-21 M4, a port drawn per install, shipped in v0.2.31. Open WebUI still answers a request whose `Host`
  is another site's; it is not ours to change, and nothing more is proposed.
- **RAG, uploads and tools inside LOL Vibe (P3/P4):** replaced by the Studio vision, 2026-09-15.
- **Any new call into Open WebUI** (online documents included): dropped 2026-11-05. A layer in our app instead. One door was allowed since, to read and nothing else: `/api/v1/mcp` for LOL Chat's notes and workspace (the owner, 2027-01-01 21:41, [EXPLORE_DOCUMENTS_PLAN](EXPLORE_DOCUMENTS_PLAN.md) step 4).
- **"Keep me signed in" and shared computers:** dropped 2026-11-05 (clients run on people's own computers).
- **The model may look on personal Google accounts:** not offered, 2026-11-05. The person is told why.
- **Flint on llama.cpp or Ollama for the coding agent:** not adopted (2026-10-23, 2026-11-02; ollama#19191).
