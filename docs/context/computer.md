# The Computer: the node-graph surface

> Moved verbatim from CLAUDE.md on 2026-11-12 (the split into context modules). It describes `main` unless a line
> names a release or says *not released yet*. Keep it true: a change to the code it describes changes this file in the same commit.

- **The Computer** (third client surface, `shell/renderer/chat/{computer,graph,sandbox}/`) — a node-graph
  canvas where boxes wired by **named arrows** make a small program, kept in a library of graphs. Boxes:
  Text, Image (+ **Take a picture**: one frame of this computer's webcam), Document, Sound (+ **● Record**: this computer's
  microphone, and a **Listen** switch: the farm's speech to text writes it down) — mic and camera through ONE door,
  `graph/parts/capture.mjs` (lint rule 16), granted by main only to the window's own `file://` page (`serial.ts`
  `grantRequest`); the take is kept like a dropped file — File, **Fetch**, **Open data**
  (a data.gouv.fr dataset from a pasted link: its description, the whole-file column profile data.gouv.fr computed,
  a sample of ≤ 1000 rows — `graph/parts/opendata.mjs`, data.gouv.fr's public API v2 + tabular API only, every GET
  through `io.ts`; since 2026-12-30, released in v0.2.33: data.gouv.fr stopped counting text columns, so the box asks its table service for the
  counts of the columns that have few values, one GET a column, 40 at most, says nothing of a column nobody counted, and asks once more
  after a 429, 502, 503 or 504), **Receive**
  (a board's lines over USB serial — Web Serial in the page, the port picked by a person through main's
  `select-serial-port`, `src/main/serial.ts` + `net/serial.mjs` — or a topic of the farm's message bus through
  its WebSocket hub, `net/bus.mjs`, the one file that opens a WebSocket; lint rule 11 lets twelve network doors use
  one, `chat-lint.js`), **Home** (2026-10-09, `graph/parts/home.mjs`: the
  Home Assistant devices a PERSON ticked with Choose… — states, a weather's forecast, a calendar's next 24 h, up to 168 h
  of history thinned to 240 points, ≤ 720 device-hours a read, one history read per 5 s, ≤ 8 MB, never for person/
  device_tracker/zone — read by main's `homeAssistant.ts` `read`; no coordinate or place; ONLY with no home linked it
  hands on the copy it holds, so a template's made-up reading never drives a real device) (*bring*); Instruction (+ "Write a p5.js/three.js/SVG/HTML"
  and "Describe a picture" presets, plus "Write code" — a model writes a Code box's program into its **code**
  port — and "Write a Laya question" — a model writes Classify's question + options into its **question**
  port — and **"Where is it?"** (2026-12-30, [COMPUTER_SENSES_PLAN](../plans/COMPUTER_SENSES_PLAN.md) step 1, released in v0.2.38: ONE picture and a
  few words in; the model answers in `graph/found.mjs` `FOUND_SCHEMA`, its sides named and out of 1000, by rules that ride the system message
  (`planFor`); out comes `{count, found: [{what, x, y, w, h}]}` in parts of the picture, 0 to 1, and the box shows the picture with the boxes
  drawn on it; an Instruction holding exactly that schema IS the preset; two pictures are refused, an empty list is an answer)), **Classify** (the farm's Laya, or its vLLM's model when it serves Qwen3.6 or Qwen3.8, the status line naming
  which, 2026-11-27: one multiple-choice question per item,
  with a confidence; unsure below its *Sure above* (0.6 by default, 0.3–0.95); at most the farm's
  `classify.maxItems` a run (200 by default, and from a farm of farm-v0.0.56 or older, which does not advertise it), refused before
  anything is sent (`net/classify.mjs` `itemCap`, the Agent box's `laya` tool too; a call may take 0.6 s an item, at
  least 2 minutes, `timeoutFor`; review 2026-11-29 L14, night n° 23, in v0.2.23); no Laya → every item passed on unsure; the unsure items' text rides a `check` list for a
  second opinion), **Trace** (2026-12-02, released in v0.2.25, `graph/parts/trace.mjs`, [SVG_TRACE_PLAN](../plans/SVG_TRACE_PLAN.md): an
  Image in, the same picture redrawn as an editable SVG out by the farm's SVG tracer (`net/trace.mjs`, the one door,
  lint rule 11; `farm.trace` from the snapshot's `svg`); the person says *A drawing* (temperature 0, 1–3 s) or *A photo*
  (0.5, up to two minutes); a live line (waiting, the tokens) and Stop; what comes back has its open groups closed and
  is rewritten by `design/svg-sanitize.mjs` before it leaves the box, as text with the `svg` format — a Preview draws it,
  a File saves it; busy and starting pause the run, as the Sound box's do, and Run all carries on), **Agent** (P4, 2026-09-27, `graph/parts/agent.mjs`: a model in ≤ 12 short steps, each ONE tool —
  `run_code` in the sandbox over the labelled inputs and earlier results, `fetch` on hosts a PERSON listed on the box
  (exact names, through `io.ts`), `laya`, `search_documents` and `read_document` in the folder a PERSON chose for the box (below), `answer` — JSON mode through the same ask door, a result shown to the model whole under 4,000 characters, else shortened with what is
  missing (2026-12-30), the last step only an answer, one generation per step on
  the Cap (the plan quotes `1–N` via `mostGenerations`); a failed or malformed step is fed back, and so is an `answer` with nothing in it (2026-12-29, released in v0.2.33: Qwen4 did it in 2 runs of 3, and the box ended on its steps alone); a run going round in circles stops early and says why (`loopOf`, 2026-11-18: the same step with the same result three times in a row, or two steps back and forth A B A B; a step whose result changed never counts; plans ▸ Next 13); the answer carries
  every step and its result; no output tool, never arms), **Converse** (2026-10-12, `graph/parts/converse.mjs` + the pure
  `graph/voice.mjs`, [docs/archive/plans/COMPUTER_VOICE_PLAN.md](../../docs/archive/plans/COMPUTER_VOICE_PLAN.md): a spoken conversation with the farm's model, for
  designing voice interaction — a person's **● Start** on THAT box opens the microphone through `capture.mjs`
  `openListening` (the press is Button's registry plus a 15 s freshness, so a queued or stale press asks again; Run all
  never runs it, `manual`; the title-bar ▶, a Trigger, a wave from upstream and MCP `run_graph` are refused); an energy
  detector per animation frame (calibration, a noise floor that follows the room, an end-of-turn silence and a sensitivity
  a person sets, a raised threshold ×4 ≥ 0.07 while the bot speaks for barge-in); each turn cut out of a MediaRecorder take
  and sent as a 16 kHz WAV to the farm's speech to text (one retry after its Retry-After); the answer streamed (`app.ask`
  `onText`, `history` of the last 8 turns, `thinking:false`) and said sentence by sentence by Kokoro (n+1 made while n
  plays) or `speechSynthesis`; talking over it aborts the ask and the voice; ■ End finishes the sentence, Stop cuts it, and
  leaving the Computer (`EV.COMPUTER_SHOWN`) or hiding the window ENDS it and closes the microphone. Its events go to
  whatever Preview is ▶ Live — the face — as `lol.on(type|'*', fn)` / `lol.voice` in the sketch (sandbox `event` command,
  the live handle's `send`); one generation per answered turn on the Cap (`mostGenerations` = turns at most); the value is
  the transcript with each turn's timings, never sound), **Watch** (*bring*; 2026-12-30,
  [COMPUTER_SENSES_PLAN](../plans/COMPUTER_SENSES_PLAN.md) steps 2 and 3, released in v0.2.38): this computer's camera, looked at on this
  computer: hands, a body, a face (MediaPipe **pinned at 0.10.35**: from 1.0.0 it sends use figures to Google; its face
  "blendshapes", what emotions are read from, are never asked for) or 80 everyday objects (LibreYOLO26's smallest, on the ONNX runtime).
  **● Start** opens the camera, and only a person's own click on THAT box does (`isTrusted`; Run all, ▶, a Trigger, MCP and a
  script's click never do); the files come first, then the model, and the camera last. ■ Stop, leaving the Computer, a hidden window,
  another graph, the box deleted, a camera unplugged and any error close it, also while it is still opening. One picture at a time goes
  from the camera to a closed page of the app and is dropped (`graph/eye.mjs`, the one more guest; `sandbox/eye.js`, what runs in its worker, on
  the graphics card or, without one, the processor): every way out of that worker and that page is closed and counted, and the box stops at the first try.
  The objects' model alone, when it is on the graphics card, runs in the closed page itself: a worker made by a page without an origin has no
  `navigator.gpu` (measured 2026-12-31); the worker still prepares the picture and reads the answer, since a ▶ Live sketch shares the page's thread. A card that
  refuses is said on the box when it is slow, and always with its reason in the state's tooltip. That page goes with the guests' common process (below): the
  box stops, says so, and the camera is closed in the same moment; a loop in another window is noticed by its own watchdog, 2 to 4 s after it began. A look
  over 20 s stops the box and nothing beside it. Out:
  `{job, count, found: [{what, side?, number?, x, y, w, h, points?}]}`, the shape of "Where is it?" with MediaPipe's own point names, as parts of
  the picture, mirrored unless *Like a mirror* is off (`graph/watch.mjs`; a hand's `side` is the model's guess). A ▶ Live sketch hears every
  picture (`lol.on('watch', …)`, with every point in `dots`; the preset **Follow my hand**); the boxes after it run about twice a second, as **quiet**
  runs (`runner.mjs` `live`: no journal row, no run bar, no log line; any other run waits for the one going), or, when one of them asks the farm or the web, as ordinary runs, one
  each 10 s and 60 an hour at most. An object keeps its **number** (`graph/follow.mjs`: position first, then its colours, in memory until Stop): two
  things of one colour can swap, another light can lose one, and a person has no colours kept, so one who leaves is a new number. The engines and models (15 to 43 MB
  a job) are downloaded at the first Start from the project's own GitHub release, `src/main/senses.ts` (one address, a size and a sum for each file, checked at
  each reading, kept in `<userData>/senses`); without a network the box says so. A model whose line is taken out of that
  file is *not available*: its job says it in one sentence, Start stays grey, and the other jobs work (made for the face's, should it have to stay out).
  **Printed tags** and **My picture** ([TEACH_A_MODEL_PLAN](../plans/TEACH_A_MODEL_PLAN.md) steps 1 and 2, built 2027-01-02) are two more jobs, on OpenCV 4.14.0 in the same closed worker, on the processor only.
  They are **not in the box's list while `senses.ts` has no line for `opencv-4.14.0.js`**: its publication waits for the owner. OpenCV fetches its own WebAssembly when there is a `fetch`; without one it reads it
  from its own file, so `graph/eye.mjs` wraps it in a function whose `fetch` is undefined. A tag (AprilTag's family 36h11) is found by OpenCV and its edge measured by us (`eyeEdges`: OpenCV's corners are ten times less exact,
  its exact way takes 260 ms a picture); out come `number`, `turn`, `nod`, `swing` in degrees (0 when it faces the camera; in three.js `rotation.set(-nod, swing, -turn, 'YXZ')`) and `cm: {x, y, away}`, from the black square's side (`mm`) and the camera's angle:
  65° until a person measures it with one tag at 50 cm (`localStorage`, one camera a computer). When a tag faces the camera its `nod` and `swing` are often several degrees off, and 4 times in 1,000 mirrored; its `turn` was never more than 1.3° off (the lens bends, and nobody tells us how much). The box prints its own sheet of twelve tags (`graph/tag-sheet.mjs`, a PDF written by hand: a printer keeps its sizes). A picture to follow is held in the box's settings (`dataUrl`)
  as a small copy, a JPEG of 640 points at most and without the file's name (the graph is written again with every value: twice a second while the camera is on), tried on itself before any camera (`trial`: eight tries on a bare ground, under half it is refused; then eight in front of 400 things, and what is lost there is *weak*, not *good*), then followed: its four corners in `points`, its angles, and no distance. The ▶ Live sketch gets that copy once a second (`given`), never the camera's picture.
  The picture and the tags' size (`mm`) go with the graph's file, and only a person sets them (`graph/person-only.mjs`). The camera goes off when the job or the picture it was started on changes: an undo, an agent's `set_box`. Measured on drawn films:
  [results](../spike/results/teach-2027-01-01/README.md). Tests: units `tags`, `teach-graphs`, `watch-box`; harness `k81-follow-real` (the real OpenCV, from `LOL_SENSES_DIR`). Tests of the rest: unit `watch`, `follow`, `senses`; harness `k55-watch` (a stand-in model, a film
  as the camera) and `k56-watch-real` (the real ones, from a folder given as `LOL_SENSES_DIR`), Split, Filter, Collect,
  Repeat (*think*); Preview (+ p5.js/three.js/SVG/HTML/Markdown presets, and since 2026-09-28 **Graph**: node-link
  JSON — graphify's `graph.json` — as a d3-force map by ONE viewer, `sandbox/graph-view.mjs`, which the IDE reuses;
  its drawing lives in memory, so a box that is *Done* draws again from what its graph holds when that graph is opened again: `recalled`, no model asked;
  since 2026-09-27 it hands on a
  **PNG** of what it drew — SVG rasterised in the renderer, 1,024 px on its longest side since 2026-12-30 (before, an SVG with no width came out at
  300 × 150, and a model read the hours of a chart wrong 20 times of 20) — so a vision model can see its own work; a web page is drawn whole, but its own scripts run only in ▶ Live, so what they draw is not in it) and
  Code (a plain-words **What it does** line, and a fold that hides the program behind it), **Speak** (says text with the farm's voice or this computer's) and **Send** (OSC, Art-Net DMX, MQTT,
  WebSocket, HTTP POST, USB serial to a device, or a topic of the farm's message bus — through ONE choke point in main (USB and the bus: main decides, the page writes), `src/main/outputs.ts`: DISARMED by default
  and after every reload so a run is a dry run, arming asks and lists every target, a target from the
  box's settings only (never from a wire), never the farm's ports, 20 msg/s per target, DMX ≤ 3 frames/s, Panic blacks out every universe lit) and
  **Home command** (2026-10-09: ONE action on ONE device, both a person's pick, its details only its own **With** — what arrives is the go signal; main's
  `command(…, {outputsArmed})` makes it a DRY RUN unless the Computer's outputs are armed — read in main — AND home commands
  are allowed, with every rule of the MCP home tools; the arming question names each one (id first, details shown) and
  refuses while a run is going; Panic disarms but undoes nothing)
  (*show*); Button, Condition, Confirm, Dialog, Toggle, Timer, **Trigger** (starts runs by itself on a bus message or
  a schedule, ONLY while a person armed the outputs and the Computer is on screen; one run per `gapSec`, latest wins;
  `perHour` runs at most) (*control*); Sticky, Section, Title
  (*annotate*). **A graph that came from a file** (library Import…, a dropped file, Replace from file…, or boxes pasted
  from elsewhere: a paste this window did not copy) keeps its settings, marked `doc.settings.handed` when it holds
  anything only a person chooses (`graph/person-only.mjs`; never read from the file); the first run, whichever way it
  starts (`host.mjs` `createHandedGate`, inside `start`), lists them in one question, and Cancel runs nothing. MCP
  `run_graph` refuses until a person said yes; shipped templates and examples pass `shipped: true` (owner 2026-11-06,
  v0.2.16). Thinking boxes ask the farm **directly** (never through OWUI) on the background lane: one
  request in flight, they yield to a person's chat (except to a LOL Vibe turn with *Use the Computer* on, which lends them its place, since its agent waits for the graph:
  `net/governor.mjs` `lend`, 2026-12-30, released in v0.2.33), and a hidden window sends nothing; a run that yields pauses, and the
  run bar quotes the box that said why ("Paused: …", `runbar.mjs` `outcomeOf`, 2026-12-03, v0.2.25; review L3), else
  says the farm was busy. The toolbar's **Think all**
  (default off) decides thinking: off, lists, JSON, agent steps and **code answers** (an Instruction with a code kind:
  p5, three, SVG, HTML, a Code box's program; owner 2026‑11‑14, widening decision 9) send thinking off (`runner.mjs`
  `meteredAsk` for a code answer, `app/ask.mjs`'s JSON lane for the rest); yes/no decisions and prose keep the model's default.
  **On Muse Glimmer the JSON lane never sends `response_format`** (`ask.mjs` `ASKED_IN_WORDS`, v0.2.39): held by it, the model answered at random in valid JSON, which the ladder cannot see (RESULTS 2027-01-01).
  The farm's gate repairs the same thing for every program from farm-v0.0.75 on; this rule covers the farms before it.
  **A p5 sketch gets one second try** ([SKETCH_RETRY_PLAN](../plans/SKETCH_RETRY_PLAN.md), the owner's "error once",
  2026-12-07, since client v0.2.27): an Instruction whose code kind is p5 draws its answer once in the guest, as its Preview
  will (`preview.mjs` `trySketch`, under the same `withGuest` turn); when the sketch fails on its own code (an error with
  its line, or, since 2026-12-10, a draw that never returned: the sandbox's *"did not answer in time — the code may be
  looping"*, review n° 30 M2), the model gets its code and the error after the first prompt and is asked once more (its
  `max_tokens` less the added text). That generation is
  counted like any other, the box shows *asked once more* with the first error (`stats.fixed`, kept by `model.mjs`
  `normaliseStats`), and the second sketch is handed on undrawn: if it fails too, its Preview says so. A Stop or a busy
  farm on the second ask act as on any ask; another failure of it, or the run's cap, hands on the first sketch. p5 only:
  the other `write-*` presets and LOL Vibe's page are measured first. Every run is bounded by
  `RUN_LIMITS` (`core/types.mjs`): 8 passes per box, 50 generations (the toolbar **Cap**), 10 min of wall
  clock including waits, 2000 activations; a loop is legal only through a gate box (`topo.mjs`
  `GATE_TYPES`). **Stop** ends a run within 100 ms whatever a box waits for (2026-12-03, v0.2.25,
  [COMPUTER_STOP_PLAN](../plans/COMPUTER_STOP_PLAN.md): `runner.mjs` `untilStopped`): a box that takes the signal
  stops its request; one whose request went to main by IPC (Fetch, a Home read, a Send) is let go after that grace,
  its request ending in main and its late answer dropped; a box answering within the grace keeps its answer. Code/p5/three/HTML run in ONE opaque-origin sandbox iframe (`sandbox/runner.html`,
  `allow-scripts` only, no network, vendored three r160 / p5 / matter, and d3 7.9 (2026-09-27, loaded for code that names
  `d3.`, an HTML page's scripts too since 2026-12-30); `sandbox/host.mjs` is the only iframe maker; the main process lets a subframe load only the app's own
  `runner.html`, compared without regard to case on Windows, `util.ts sameFileUrl`: an app path spelt `c:\` refused it
  and no sandbox started, review 2026-11-15, v0.2.18). The iframe is a child of `<body>`, out of sight, not of the Computer: that one has no layout while
  LOL Vibe is on screen, and a graph run by a page then drew in a frame of 0 × 0: the picture of an HTML page came back half empty (2027-01-01, since v0.2.39). A guest that stops answering (a loop) is torn down and rebuilt,
  never re-run; three such stalls in a minute pause it until a person runs again. Main ends its process at that moment (2026-12-30, `pageWindow.ts` `endGuest`, by the frame's name): left alone it spun a core for about 12 s, and after a sketch that had tried to leave for a website it never ended, with every new guest put into it: no box could draw until the app restarted.
  **All guests share one process**, those of LOL Vibe's page in its own window too (measured 2026-12-31), so a loop in one
  stops them all, and nothing tells whose it was: the first watchdog to fire has the process ended, and `host.mjs`
  `endProcess` tells the other guests of the page at once (another window's by their own watchdog, 2 to 3 s). A ▶ Live
  sketch or a page says it was stopped, *it, or something running beside it*, and starts again at a press; a finished box
  keeps its result, and its next run boots a new guest; a guest with nothing in hand counts no stall. The page asks main
  by the app's one synchronous message, so `answerEndGuest` always answers: in v0.2.35 an error in there (a dead frame's
  name) stopped the whole window. A request that runs out of time in a guest that still answers its pings (a Code box that
  waits for something that never comes) is no loop: only its own frame goes, and what runs beside it goes on. A model that a **Watch** box
  opens on the graphics card holds that thread too (260 ms on a fast workstation): its request says so (`holds`), and
  while it is in hand the watchdogs of that page wait 10 s without a sign in place of two pings (LOL Vibe's page in its own window does not know, and keeps its two). Since 2026-12-10 the rebuild's first
  boot, which can time out while the stuck guest's process is still going, is tried once more inside the same boot, so
  a draw waiting on it runs instead of saying *could not start* (review n° 30, the rebuild race)
  **WebRTC out** (2026-11-06, v0.2.16; its CSP never governed WebRTC, and Chromium ignores `webrtc 'block'` here: a guest sent UDP and a TURN TCP connection to an address it chose, and an `<iframe srcdoc>` is a fresh realm): the window has `nodeIntegrationInSubFrames`, so `src/preload/index.ts` runs in every frame before its scripts, gives the `lol` door to the main frame alone (`process.isMainFrame === true`) and strips `RTC*` from every other; `setWebRTCIPHandlingPolicy` is the backstop for UDP; harness `c3-sandbox-webrtc`. **One road is still open** (found 2026-12-30, [RUN_SAFETY](../research/RUN_SAFETY_2026-12-30.md)): a page's `<link rel="dns-prefetch">` has a name looked up, which its content policy does not stop. Plus at most one **Live** guest that gets the mouse and keys (`lol.orbit(camera)` is the first-party
  camera control); a Preview box's **Edit code** opens a drawer editor. View tools: Select (V) · Hand (H) · − % + Fit,
  answering from anywhere on the Computer, never while typing. What leaves the machine: prompt text and an
  Image's (or a Preview's rendered) pixels inside the Instruction's chat completion to the farm; a Document's PDF bytes to the farm
  OCR for text only; a Classify box's items (text) to the farm's Classify service for one read each (Laya, or the farm's own vLLM on the farm's loopback); a Trace box's picture (its
  bytes) to the farm's SVG tracer, which keeps no picture and no SVG; a Sound
  box's recording ONLY when a person turns on its **Listen** switch (an imported graph always opens with it off) — to the farm's speech-to-text, written down
  and dropped (never logged or kept); a **Converse** box's turns ONLY after a person's ● Start on it and ONLY while the
  Computer is on screen — each turn's sound (the speech plus 250 ms before and 150 ms after, a 16 kHz WAV) to the farm's
  speech-to-text, written down and dropped, no take kept or logged (the Record log gets its events and timings as
  `voice.*`, never sound); its words and the last 8 turns to the model like an Instruction's prompt; each sentence of the
  answer to the farm's Kokoro (or this computer's voice, which sends nothing); the transcript stays the box's value in
  DATA_DIR; a **Speak** box's text to the farm's Kokoro when it uses the farm voice
  (its own-computer voice, `speechSynthesis`, sends nothing); a **Watch** box sends nothing: its pictures stay between the camera and a closed page of the app,
  and only points, boxes and numbers go on ([privacy.md](privacy.md)), its Record log included (**Mark bug** takes no picture of the window while its camera is on); a **Fetch** box (2026-09-27) sends ONE GET to the address a person
  typed — run in main (`src/main/io.ts`): http(s), never loopback/link-local/farm ports, ≤ 1 MB text, keeps
  its last copy offline; an **Open data** box sends GETs to www.data.gouv.fr and tabular-api.data.gouv.fr only,
  derived from the dataset link a person pasted (nothing from the graph), each through the same `io.ts`; an **Agent** box's prompts (its task, a sketch of its inputs and
  results, the passages it read in its folder of documents and the names of the files there) go to the farm like an Instruction's, and its `fetch` steps GET addresses the MODEL picks, but only on the hosts a
  person listed on the box, through `io.ts` (a URL can carry what the model read — the listed hosts are the boundary); a
  **Send** box's value goes to the target a person set, only while the outputs are armed; a **Home** box asks the linked
  Home Assistant for the devices a person ticked, and a **Home command** box sends it its one command only while the
  outputs are armed and home commands are allowed. Where data lives: all of it in DATA_DIR — graphs and their
  files in the renderer's IndexedDB (`lol-chat` → `graphs`, `attachments`), which is the main window's
  session at `<DATA_DIR>/lol-client`, and File-box outputs in `<DATA_DIR>/LOL Studio Projects/` (one
  project per graph); a data-folder move carries both. A database slower than 3 s to open is waited for
  (`docstore.mjs storeOpened`): until then no graph is open, and nothing is written in its place. The opt-in **Record log** writes `%APPDATA%\LlmOnLan\logs\computer\*.jsonl`
  (25 MB per file; 15 recordings kept + up to 30 with a marked bug; keys redacted; `src/main/debugLog.ts`,
  [docs/COMPUTER_DEBUG_LOG.md](../../docs/COMPUTER_DEBUG_LOG.md)). Learn shelf: the tour, lessons 1–14 (5 = code counts,
  the model names; 6 = a loop that stops; 7 listen and speak, 8 a picture to a model, 9 act on the world, 10 hear the
  world, 11 an agent with tools, 12 open data — 2026-09-28, all walkable on the mock farm; 13 read the room, 14 switch the
  home — 2026-10-09, walkable with no home) and these templates (Research → problematic, Creative coding, Read the news, **Analyse a
  dataset**, **Ask a dataset**, **Ask out loud**, **Talk to a board**, **A board on Wi-Fi** — the last five 2026-09-27/28; the board ones generated by `scripts/gen-board-templates.cjs`;
  **Morning briefing**, **Comfort advisor**, **Energy report** — 2026-10-09, each with a saved reading, `templates/home-readings.mjs`;
  **Voice persona** — 2026-10-12: a French museum guide's persona, Converse in French with Kokoro's `ff_siwis`, the **Voice
  face** p5 preset to ▶ Live, and an Instruction that reads the transcript;
  **See an edge** and **What changed?** — 2027-01-01, for the next client: computer vision in steps one can read, plain JavaScript in Code boxes, no model. Each Code box hands on its picture as the SVG its Preview shows; the next one
  takes the picture out of it. Their two pictures are ours, `docs/spike/runs/vision-table/table.py`). A Preview folds the code of an SVG that carries a photo, and hands on a JPEG when the PNG passes 1 MB (harness `k71`);
  **Count what is on the table** and **The pose game** — 2027-01-01, for the next client, no farm: a Watch box with a Code box that counts by name and a ▶ Live sketch that remembers the last minute; a Watch box with
  a ▶ Live sketch that compares the directions of limbs, `limbsOf` and `comparePoses`, legs optional; unit `computer-vision-graphs`, harness `k70`),
  and since 2026-09-27 an **MCP server** (`src/main/mcp.ts`, 127.0.0.1:41995,
  a per-install bearer, JSON responses over Streamable HTTP; since 2026-10-05 the same listener, Host check and bearer
  also answer Open WebUI's web search, `POST /web/search` → `src/main/webSearch.ts`): Open WebUI's models list, build, correct (since 2026-12-29, released in v0.2.33:
  `remove_box`, `remove_arrow`, `rename_graph`) and run graphs through `computer/mcp-tools.mjs` — the Computer's own debug doors; no tool arms the outputs, and while a person has
  them armed NO tool changes or runs a graph (reading stays open); what only a person chooses (a Fetch address, an Open data
  link, an Agent's hosts, its folder of documents and its mark of LOL Chat's notes, a USB board, Listen, a Home box's devices, a Home command's device/action/data) is dropped from a model's settings and reported as left for a person.
  Since 2026-12-31 a setting the box does not have is not kept either: the answer names those it has (`not_settings`, `settings_of_this_box`), and `list_box_types` names them before.
  Since 2026-12-30 (released in v0.2.33) a setting that IS a picture, a sound, a video or a file (a `data:` address from its first character) is told to a model by its kind and size, in place of its bytes; since v0.2.39 however small it is, and in a box's value too.
  In the middle of a text (a page with `<img src="data:…">`, a sketch with a picture as a constant), since the client after v0.2.39: each picture, sound or file of more than 400 characters is told by a name made of its bytes, `data:image/jpeg;base64,STAYS-IN-THE-BOX-3f9a1c42`, with a `note` that says to keep it where it is;
  `set_box` and `add_box` put the bytes back from any box of the open graph, and change nothing when a name is in none (`backIn`). Base64 without its `data:` goes out as it is. A published graph's answer to a chat names them too (*a picture, 26 KB*); a page gets the bytes. A text over 20,000
  characters is cut with its length, and `run_graph` says how the run ended in the run bar's own words (`ended`), or at 270 s that the graph still runs, to be read later with `read_graph`.
  **A published graph is a tool of its own** (since 2026-12-29, released in v0.2.33; COMPUTER_BACKEND_PLAN step 2): *Publish* in the run bar opens a
  panel (`computer/published.mjs`, the run itself in `computer/run-copy.mjs`, rules in `graph/publish.mjs`) with a name, a sentence for the model, the Text boxes a chat fills in and the
  boxes whose text goes back (the text alone when the graph gives one answer; else each under its name, also when a *Condition* let a single one through); the graph then joins the same MCP list as `graph_<name>` (24 at most), so LOL Vibe's agent sees it too while
  *Use the Computer* is on. The record is `doc.settings.publish`: no tool can write it, and a copy or an imported file arrives unpublished. A call runs a
  **copy** with a runner of its own, the Computer hidden or not: the person's graph, texts, answers and run history stay as they are. One run at a time:
  calls wait in a line, a person's run and `run_graph` are refused meanwhile (and a call is told *busy* during a person's run), a bar above the canvas
  names the graph with a Stop that ends the whole line, and tells the model not to call again. *Stop* pressed in the chat hangs up, which ends the run too,
  unless another chat waits for the same one (`src/main/mcp.ts` tells the page). Open WebUI stops listening to a tool after 300 s, so a call still running at 270 s is answered *still
  running, call again with the same text*, and that call joins the same run (stopped after 5 minutes with nobody asking, or 20 in all). Refused while the outputs are
  armed. A graph that waits for a person or a device (Button, Confirm, Dialog, Converse, a receiving box, Trigger), or that came from someone and
  was not accepted, can't be published. Its Send and Home command boxes only do a dry run; a File box does write its file. For a chat it is text in, text out: a picture is only named.
  The panel proposes each name from the graph's own arrows, on both sides (`doorName`; with none, `text`, `picture` or `answer`), and `list_graphs` gives, for the open graph, the names it
  will have once published (`ifPublished`), so that an agent writes the page before a person publishes and guesses nothing (2026-12-30). Beside it, `publishing` says that only the person can publish, where, and, unless the graph takes a picture, that a call's inputs stand in for the boxes' words (2026-12-31: a model asked to publish renamed the graph and said it was done). An Image box that holds a picture is not proposed as a way in. Tests: `computer-publish`, `shell-main`, harness `k45`, `k49`.
  **A page of LOL Vibe runs a published graph** (since 2026-12-29, released in v0.2.33; COMPUTER_BACKEND_PLAN step 3): it imports `/lol-computer.mjs`
  (`assets/agent-page/`), whose `run(name, inputs, {onStep, signal})` posts to `/lol-computer/run` on the project's own Preview server
  (`src/main/pageGraphs.ts`; never on the LAN share), answered line by line: the steps, then what comes out. An Image box is a way in too, for a page
  only: a graph that needs a picture is no tool of a chat. A page gets pictures back as data URLs, a Preview box giving the one it drew. **The person is asked once** per page and graph, with
  what goes in; the question's focus is on *Cancel*; the yes is kept in the client's own store (`computer:pages`, by project and graph), out of the project's folder where the agent writes, is
  shown in the Publish panel with *Take back*, and goes with the graph. After a No, the same page is refused for 30 s without a question. Refused before the Computer hears of
  it: another web site (the request's `Origin` is checked), an input the graph does not take (named, with where to tick it), a second request while one runs, more than 12 MB (answered 413 with its own sentence; the helper makes a photo smaller first). Same line, same rules as a chat's call, but it waits to the end (20 minutes at most). `takePicture()` opens
  LlmOnLan's own camera window, since a page in the Preview cannot open the camera: after the question of the turn, never behind it, and not for 1.5 s after a *Cancel*. The page check runs a page with this road cut. Leaving LOL Vibe empties the Preview, which ends a page's run;
  *Open in browser* keeps it. Left out: sound and documents as ways in; a list of pictures comes out as text. Tests: `computer-publish`, `studio`, harness `k46`.
  **The same graph outside LlmOnLan** (EXPORT_PROJECT_PLAN step 1, since v0.2.39; the button and the folder are in [client.md](client.md)): in an exported app it runs in
  the page, by these same files, copied at the export (`renderer/chat/export/engine.mjs` and every module it imports; nothing in LlmOnLan loads that one). `run-copy.mjs` is the part
  both share: what the page gives goes into the boxes, a copy runs, what the ticked outputs hold comes back. So **a box that imports something new, or reads a new `window.lol…`,
  is also a change to the exported apps**. `graph/outside.mjs` has the list of the boxes that work there (Text, Image, Instruction, Split, Repeat, Filter, Collect, Condition, Toggle,
  Timer, Code, Preview, Render) and decides what leaves: the boxes that an output is made from, without any result. A box that the page fills goes empty; any other goes with what is in it, a picture and its file's name too, and the export names each Text or Image box of that kind first (`filled`).
  Another box refuses there in its own name; the export names it first. One thing at a time there too; no question, since the person who exported said yes; the camera
  is a small window over the page. Every Instruction asks the one model of `settings.json`, whatever model the box names here. Tests: `export-app`, harness `k69`. Since 2026-09-30 the MCP
  server also answers **Home Assistant** itself, in main (`src/main/homeAssistant.ts`, [docs/HOME_ASSISTANT.md](../../docs/HOME_ASSISTANT.md)), listed only
  while a home is linked in **Preferences ▸ Home Assistant** (a person-typed address + long-lived token, the token `safeStorage`-encrypted in
  `<userData>/home-assistant.json`, never handed back to the page): `home_devices`, `home_state`, `home_command` — reading free, a command a
  DRY RUN until a person clicks **Allow commands…** (main's native dialog listing exactly the devices, naming ≤ 30 per kind and counting the rest; forgotten at close, on a relink that lands — a
  link generation refuses an allow that raced one — and on a window reload/crash like the outputs; the top bar shows **Home commands on · N**,
  one click stops); one device per command and only an action on `ACTIONS`' per-domain ALLOWLIST (HA registers a service per script, and
  `scene.apply`, `play_media`, `send_command` reach past the device — a security review found the first, 2026-09-30); never unlock/open a
  lock, disarm/trigger an alarm, sound a siren, open a valve, or open a cover (nor open, set or stop its tilt, 2026-12-04) unless HA says it is a blind/curtain/shade/shutter/awning/window;
  helpers/number/select stay commandable and the dialog says a switch, button, helper, scene or script does whatever the home wired;
  never a coordinate to a model (`HIDDEN_ATTRS`: latitude/longitude/gps_accuracy/altitude, a camera's token), never a street
  address (a sensor with a place attribute reads `(hidden: a place)`, `isPlace`), and a person's or a tracker's state reads
  home or not_home, never a zone's name (`readableState`, owner 2026-11-09); a redirect is refused, never
  followed; a command unconfirmed in 20 s is "sent, not confirmed" (HA shields the call, so it may still run); ≤ 1/s per device and 30/min.
  The MCP composition is `withHome()` (tested through `handleRpc`). The Computer's Home boxes reach the same module through
  `lol:home:read/entities/actions/command` (`projects/bridge.mjs` `homeDoor`); tests `home-boxes.test.mjs` (main),
  `home-part.test.mjs`, harness `k26-home` (with `LOL_HARNESS_HA` = the demo home's creds file, the live half). Since 2026-11-02 the same
  server also answers **prompts for ComfyQ** (owner: "a tool to write prompts", nothing more — it never reaches ComfyQ or looks for a machine;
  the student pastes the text into ComfyQ's form), in main (`src/main/comfyqPrompts.ts`, composed by `withComfyq()`, always listed):
  `comfyq_models` (ComfyQ's workflows that take a text prompt, grouped by ComfyQ's own kinds, an optional kind) and `comfyq_prompt_guide`
  (`model` = an id or a name; one workflow's prompt guides — the official links and tips the bundle carries, none invented where it has none —
  its form's text fields with the shipped text as an example, the negative prompt, switches, choices and sizes/durations, then what to write;
  a name matching several gives the candidates, never a guess). PURE DATA, no network, nothing about the person: `src/main/comfyqPrompts.json`,
  GENERATED by `scripts/gen-comfyq-prompts.cjs <ComfyQ checkout>` from its `workflows/*/*.meta.json` (100 with a prompt, 85 of them with a
  guide, 30 without a prompt, from ComfyQ d62668c, 2027-01-02, just after its 2.3.0; its new category `motion-graphics`, the Code2Video cards, has its name here and in LOL Vibe's list) — re-run it when ComfyQ's workflows change; `comfyq-prompts.test.mjs` keeps the
  committed file equal to the generator's output for the commit it names. Also a **? on every box** that opens that box's example (`computer/examples/`: one per ＋
  menu entry, a Sticky with what it does / inputs / output / how to use it next to a working setup, imported
  as a library graph once and reopened after). A run cut short by the app's close is offered again when its graph opens (the **resume banner**, host.mjs: Resume = Run all, only unfinished boxes re-run; Dismiss closes it — 2026-09-28). Docs: [the user tutorial](../../docs/LOLCHAT_COMPUTER_TUTORIAL.md); the built
  plans, archived: [plan](../../docs/archive/plans/COMPUTER_PLAN.md), [live plan](../../docs/archive/plans/COMPUTER_LIVE_PLAN.md),
  [voice plan](../../docs/archive/plans/COMPUTER_VOICE_PLAN.md), [ecosystem plan](../../docs/archive/plans/ECOSYSTEM_PLAN.md); a dated
  [status report](../../docs/archive/COMPUTER_STATUS.md) to 12 Oct; their leftovers go to [docs/plans/README.md](../../docs/plans/README.md).
- **The folder of documents of an *Agent* box** ([EXPLORE_DOCUMENTS_PLAN](../plans/EXPLORE_DOCUMENTS_PLAN.md) step 2, 2027-01-01, since v0.2.39; `graph/parts/agent-folder.mjs`, `ui/documents-box.mjs`, `src/main/documents.ts`,
  which [client.md](client.md) ▸ *Documents…* explains): *Look in a folder…* on the box opens the sheet of LOL Vibe, in the words of a graph.
  - **Whose it is:** main keeps the folder under the graph's id and the box's together. The graph has `settings.folder`, the folder's **name**, a label. What main has decides, never the label: a copy, an import or another computer has the name and no folder, its face says *Not chosen for this box on this computer*, and a run stops in words before the farm is asked.
  - **The run** has two tools more, `search_documents` and `read_document`, by the document's number. Choosing a folder sets *Steps at most* to 12 when it was 6. What a search gave is shown to the model whole, the last one first, in half of the farm's window; what no longer fits is cut at 4,000 characters. Without a folder, the prompt and the answer's shape are what they were, to the letter.
  - **`run.person`** (`graph/runner.mjs`): true for ▶, *Run all*, a *Button*, *Resume* and the run bar's own buttons. Only then is the folder looked through again and a changed file read, three seconds at most. A Trigger, a Watch box, the MCP tools, a page and a chat say nothing, and search what was read.
  - **Cleared** with the files of the graphs, at the same moments (`computer/media.mjs` ▸ `sweep`: a graph opened or deleted): the text of a box that no saved graph, not the open one and not its Undo holds. Not within ten minutes of a folder given or read; not when the graphs cannot be read; not in a session that is not this data folder's (`graphs`, when the folder did not open at the start: every box would seem gone). An Undo or a Redo leaves the name on the box as it is, as a Preview's *Live* (`graph/undo.mjs` ▸ `VIEW_SETTINGS`): the *Publish* panel tells by it who can learn what is in the folder.
  - **What stays after *Forget this folder*:** the answers of the box: what the model wrote, and for each step the words it looked for and the names of the documents (`placesOf`), never their text. They are in the graph, in a `.lolgraph.json` exported with its results, and in what the MCP tools, a page or a chat get. The *Record log* keeps the box's requests, as any other's, while a person has it on.
  - **Who can ask:** whoever can run the graph (its page on the network, a chat, an MCP program), and the sheet says so. `folder` is a person's alone (`graph/person-only.mjs`). In an exported app the *Agent* box does not work, and neither its task nor the folder's name leaves (`graph/outside.mjs`).
  - **LOL Chat's notes and workspace** (step 4, 2027-01-01, since v0.2.39): a switch in the same sheet, kept by main for this box (`chatDoor.ts`, [client.md](client.md) ▸ *Documents…*). The graph has a mark only, `settings.chat`, a person's alone. **Only a run with `run.person` looks there:** it opens all of a person's notes, not one folder that they chose. Any other run has the folder alone, and its answer ends with a line that says so; a box with no folder stops, in words, before the farm is asked. A mark without the switch (a copy, an import, another computer) stops too. An Open WebUI that no longer fits: the folder goes on, with a line under the answer. Switched on, *Steps at most* goes from 6 to 12, as for a folder. The *Publish* panel says what a page or a chat does not get.
  - Units `documents`, `chat-door`, `agent-part`, `computer-media`, `person-only`, `export-app`; harness `k73`, `k74`.
- **A box's input dots** (COMPUTER_DOTS_PLAN, 2026-11-28, in v0.2.22):
  - **Even spacing by default.** A box's input dots sit evenly down its left edge, in the order of its spec's
    `inputs`.
  - **Rows instead, on three boxes.** On Classify (*Items*, *Question*, *Options*), Filter (*Items*, *Criterion*) and
    Code (*Inputs*, *Code*):
    - each input names the `row` it fills, and the canvas puts the dot level with that row (`graph/wires.mjs`
      `rowOffsets`);
    - the measure comes from one ResizeObserver on the box's body, at a resize and on a body scroll, never on a pan;
    - every wire, snap and hit test reads the measured y.
  - **Each row starts with its dot's name.**
  - **A field a wire replaces** turns read-only and dimmed, and reads *From the wire: "<box>"*. The box asks the canvas
    through `PartCtx.wiredFrom`. Code's editor stays editable.
  - **Hovering a dot** shows its glyph and name. So does every input dot of a box a wire is dragged over.
  - **Saved graphs are unchanged:** a wire is saved by its port's name.
