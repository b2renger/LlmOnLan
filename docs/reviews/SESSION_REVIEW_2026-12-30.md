# Session review of 2026-12-30 (session n° 50, night)

*The tenth adversarial review (the skill `lol-review`). Scope: the work since
[SESSION_REVIEW_2026-12-24](SESSION_REVIEW_2026-12-24.md) and its summary (`3baccc4e`): 147 commits, nights n° 46 to
n° 49, the day and evening of 12-29 and the first hours of 12-30 (the client v0.2.32 and the Farm app farm-v0.0.71 were
released inside it). The area in depth, in rotation after LOL Vibe and the IDE: **the Computer**, last read whole in
[SESSION_REVIEW_2026-12-03](SESSION_REVIEW_2026-12-03.md).*

**In numbers:** 5 high, 13 medium, 8 low, 9 questions. **All 26 fixed the same night**, each code fix with a test that
failed before it. Every finding was proved by running the code, or on the real model: Qwen4-35B-A3B on spark-59f9's open
farm, as one person, from a scratch client. **The advisor read the list** (02:39) and asked what each green *Done*
really contained: that question found H4, M6 and M9, and doubled the reach of H3. Asked again at the end (03:02), it corrected
four sentences of this page and led to M10. H5 came after the page was written, from asking why a test left
folders in the temporary folder, M11 from a picture of the client taken for something else, and M12 and M13 last,
from walking the steps of the test the owner would be given.

**What the night teaches:** a box says *Done* when its code ended, and a lesson ticks a step when its box ran. Neither
says that the answer is about the question. Twelve green boxes stood over a chart of departments titled *Festival Types
in France*. The next review reads the values, not the states.

**In people's hands today:** 17 of the 26 are in the released v0.2.32, checked in its tag: H1 to H5, M4 to M7, M9 to M12, L3 and L6 to
L8. The other nine are in work not released yet.

## High

### H1 · `renderer/chat/computer/mcp-tools.mjs` · a graph that holds one photo sent the whole photo to the model as text
`read_graph` and `set_box` answered every setting whole, so an Image box's picture went out as base64. *Proof:* a graph
of one 350 KB photo, `read_graph` = **487,180 characters**, about 359,000 tokens: past the context of a farm at 262,144,
and minutes of reading on the others. *Fix:* a picture, a sound or a file is told as *(a picture, 352 KB: it stays in the
box)* and a text over 20,000 characters is cut with its length; those words written back by a model change nothing. The
same graph in the real Computer: **325 characters**.

### H2 · `renderer/chat/graph/parts/agent.mjs`, template *Ask a dataset* · half of the answers were wrong, two of them invented
*Proof:* the template's own kind of question (*"Which 5 regions have the most music festivals, and how many each?"*), 14
runs: **7 right**, 3 partial and saying so, 2 without an answer after 8 steps, **2 with made-up numbers presented as
counted over the whole file**. Three causes: every list was cut to 8 rows before the model saw it, however small; the
last step's answer went into the *why* field; the address in the task led to parameters the API refuses (21 steps of 61).
*Fix:* a result under 4,000 characters is shown whole, a shortened one says how many items are missing, the last step has
only an answer to give, the task gives one full address and says it takes no other word. After: **10 of 10**, 1 step of
30 refused, then **5 of 5** on the data as H3 now reads it (416, 408, 386, 345, 315), and 4 of 4 on another question.

### H3 · `renderer/chat/graph/parts/opendata.mjs` · data.gouv.fr stopped counting text columns, and the Open data box said "0 distinct values"
Its profile now answers `{"tops":[],"nb_distinct":0,"nb_missing_values":0}` for every plain-text column: 21 of the
festivals file's 30, and all of them in five of the six other files tried (the sixth has not changed since February). The
box passed the zeros on as facts.
*What a person saw:* **lesson 12 read live drew no chart** (*No column named "discipline dominante" with values to
count*), the model described that notice, and the lesson ticked every step. *Analyse a dataset* wrote that these columns
are *"structurellement vides"* and charted another one (M6). Offline, with the shipped copy, all was well: no test could
see it. *Fix:* 0 distinct and 0 missing together are never repeated; the columns data.gouv.fr itself lists as having few
values are counted through its table service (one GET a column, four at a time, 40 at most, the two hosts the box already
uses). Live: 13 columns counted, the read takes 0.4 s; 2.3 s for a file of 139,373 rows and 52 columns. Lesson 12 and the
template then give the right chart on the real model.

### H4 · `renderer/chat/graph/parts/preview.mjs` `svgToPng` · a chart reached the model as a 300 × 150 picture, and it made the hours up
An SVG with a `viewBox` and no width is 300 px wide to a browser, and the picture handed to the next box took that size.
*Energy report*'s and lesson 12's charts are such SVGs, and so is any a model writes that way. *Proof:* the template's cutter works from 10:00 to
18:30; the model wrote *"peaks in the late evening stretch"*. Then the same request on both pictures, 20 times each,
asking when the long rest begins and ends, right within an hour: **0 of 20 at 300 × 150, 15 of 20 at 1024 × 512**.
*Fix:* an SVG is drawn at 1,024 px on its longest side. The template run three times more: the right part of the day each time.

### H5 · `src/main/dataMigration.ts` `moveDataDir` · moving the data folder deleted files outside it
*Preferences, Data location, Change folder, move* copies the folder, then removes the old one with `fs.rmSync`. Since Node 23
that call is native code, and Electron's build of it does not take a Windows folder link (a *junction*: `mklink /J`,
`npm link`, workspaces, pnpm) for a link: it goes in and deletes what the link points to. *Proof:* the released code on
Electron 45.7.0, a data folder with one LOL Vibe project that holds a link to a folder elsewhere: the move answered
`{"ok":true}`, that folder was **empty**, and the new place held a link to it. The same call on this computer's own Node
26 keeps the files, and so does Electron's `fs.promises.rm` (18 cases on each Node). Others met it
([Orca](https://github.com/stablyai/orca/pull/93315), [OpenClaw](https://github.com/openclaw/openclaw/issues/205369)).
*Who can meet it:* somebody whose project holds such a link, with Windows' Developer Mode on (it is on here). Without
it, by Windows' own rule for links, the copy is refused and nothing is removed: not tried.
Two smaller faults of the same move, proved too: one read-only file (a git history made by git holds many) left the old
folder in place; and a packaged Electron app in a project (`app.asar`) arrived as a folder, which no longer starts.
*Fix:* `removeTree.ts` takes a link off and never follows it; the move carries a folder link over itself, and one that
points inside the data folder points at the new place. Used wherever a person's or an app's files are removed; a test
refuses a new recursive `rmSync` elsewhere in the main process. The farm's own moves use another call, which is safe.

## Medium

- **M1 · `src/main/comfyqOwn.ts` · with ComfyQ's machine off, every message waited 7.6 to 15 s more.** The search for a
  ComfyQ that answers ran on every request. *Fix:* one search at a time, and *none answers* is kept 30 s.
- **M2 · `computer/published.mjs` · the camera opened behind another question, and again right after a Cancel.** *Fix:* it
  opens in its question's turn; after a Cancel, a page that asks again at once gets no picture for 1.5 s. (Harness `k46-b`.)
- **M3 · `src/main/pageGraphs.ts`, `assets/agent-page/lol-computer.mjs` · a page's photo over 12 MB was refused with a
  sentence about something else** (*"only when opened from LlmOnLan"*, 14 times of 15): the connection was cut before the
  answer. *Fix:* the body is read to its end and answered 413 with its own sentence, and the page's helper makes a photo
  given as text smaller, as it does a file.
- **M4 · `mcp-tools.mjs` `run_graph` · a long run ended in an error for the model while it went on.** It waited 10
  minutes; Open WebUI stops listening at 300 s, and *Research* took 277 s with one person on the farm. *Fix:* it answers
  at 270 s that the graph still runs, and to call `read_graph` later. **The first fix did nothing in the real app,** and this page said it worked: the
  tool awaited a promise that settles at the END of the run, and the unit test's stand-in settled at once. Found with M12, corrected, and now tested on the
  real runner (harness `k49`), the stand-in made like the real one.
- **M5 · `sandbox/host.mjs` · `d3` was undefined in an HTML Preview box,** which the computer-box skill and computer.md
  promise. *Fix:* the page's own text is read for the libraries it names. (Harness `k4-preview-an-html-page-may-use-d3`.)
- **M6 · template *Analyse a dataset* · a chart of one column under another's title.** When the model's column cannot be
  charted, the code draws another and says so in small, but kept the title, the subtitle and the comment: Bouches-du-Rhône,
  Paris, Var… under *"Festival Types in France"*. *Fix:* the model's words go with the model's column.
- **M7 · `src/main/comfyqTools.ts` `get_result` · one missed answer and the job was said lost.** The same fault as M1 and M2 of
  the last review, fixed then in its two other places and not looked for in this third one. *Fix:* asked again for a
  minute; *no such job* is still said at once.
- **M8 · `src/main/appsDoor.ts` · Stop in the chat while the file window is open: the picked file was lost,** and the model said
  that nothing was picked. *Fix:* it is the next call's file, with no second window.
- **M9 · template *Research → problematic* · nothing said that nothing is looked up.** The model named an *"Autistic Museum
  Access Project"* by Autistica; a web search finds no trace of it. For students, five boxes called *research* read as
  sources. *Fix:* the note on the graph says that the model writes from what it learned, can invent a project, a name or a
  number, and that each one must be checked.

- **M10 · `sandbox/runner.html` · the picture of a web page that holds a `<canvas>` was that canvas alone.** The page's words were lost, for
  the person and for the next box: a red title and a canvas gave a 300 × 60 picture with no red in it. *Fix:* a page is drawn
  whole; a sketch is still its canvas. (Harness `k4-preview-a-page-with-a-canvas-keeps-its-words`.) See question 8.
- **M11 · `graph/parts/preview.mjs` · a Preview box lost its drawing as soon as another graph was opened, or the client restarted.** It read *Done* and
  *"Nothing to show yet: write code below, or wire something in"*, with something wired in: every chart of every finished lesson, until the graph
  ran again. The drawing was only in memory. *Proof:* lesson 12 in the real client after a restart; then the harness, where a graph left for another and
  opened again showed the same. *Fix:* the box draws again from what the graph holds (the words wired in, or its own when it is locked; for a sketch, the picture it
  handed on), and asks no model. A wired box that never ran says *"Press ▶ in the title bar to draw what is wired in"*. A box that drew a whole list still waits for a run.
  (Harness `k48-a-drawing-is-shown-again-when-its-graph-is-opened-again-or-the-client-restarts`.)
- **M12 · `net/governor.mjs`, `mcp-tools.mjs` `run_graph` · LOL Vibe's agent could not run a graph that asks the model, and was not told why.** A graph gives way
  to the reply on screen, and here that reply was the agent waiting for the graph: each box that asks the model stayed *Needs a re-run*, with no error. The same for a
  published graph, which the Publish panel says the agent can use. *Proof:* in the packed client, `run_graph` answered after 0.4 s, and the agent told the person that the
  farm probably had no model. *Fix:* a turn with *Use the Computer* on lends its place to the graphs it runs, any other reply still comes first; `run_graph` gives the run
  bar's own sentence (`ended`); and the agent listens to a tool for 300 s, not 180. (Harness `k49-the-agent-runs-a-graph-that-asks-the-model-during-its-own-turn`; unit `governor`.)
- **M13 · `graph/publish.mjs`, `mcp-tools.mjs` `list_graphs` · a page the agent wrote for its graph could not find it, or lost its answer.** The agent writes the page first, a person publishes the
  graph after, and nothing told the agent the names it would have: it guessed. *Proof:* two walks in the real client. In the first the graph ran and the page said *"Réponse inattendue du graphe"*: the
  panel had proposed `answer` for a box whose arrow is named *idees*. In the second the page said *"No graph named “trois_matieres” is published … turn Published on"*, which the person had just done.
  *Fix:* the panel takes the arrow's name for what comes out too, as it did for what goes in, and `list_graphs` gives the open graph's names to come (`ifPublished`). The third walk: one press on
  *Published*, and the page answered. (Unit `computer-publish`; harness `k49`.)
  **The same with a photo was worse, because nothing said so:** the agent had put a one-pixel picture in the Image box to try its graph, a box that holds a picture is not proposed as a way in, and the photo the page sent was
  dropped in silence. The page showed a blue photo and wrote *"L'image est entièrement constituée d'une couleur rouge uni"*. *Fix:* an input the graph does not take is refused, with the box to tick, and the skill has the agent
  empty the box after its test. Walked again: the blue photo described, in 1.7 s. (Harness `k46`, which fails without it.)

## Low

- **L1 · `appsDoor.ts` `test()`:** each *Test* in Preferences left an empty `lol-app-test-…` folder: it was removed before
  the app had closed (`EBUSY`, measured on PhotoCraft). It now waits for the app, and removes what the app wrote.
- **L2 · `appsDoor.ts` `inApp`:** a tool whose own name starts with the app's could not be called.
- **L3 · `mcp-tools.mjs` `add_box`:** a model could put a box a billion pixels away, where nobody finds it again.
- **L4 · `assets/agent-page/lol-motion.mjs`:** a music longer than the film was reported as a fault the agent could not
  repair; the sentence, the skill and the recipe now give `loop: true`.
- **L5 · the motion skill:** three colour roles, what a photo without `w` does, the buttons' names on an English page.
- **L6 · `assets/agent-page/lol-agent.mjs`:** a malformed step reached the page's code without its `args` and `why`.
- **L7 · the devices skill:** a Trigger's limits (once every 2 s, 60 times an hour, 1,800 for a sensor) were not there.
- **L8 · `opendata.mjs`:** one 503 ended the whole read. data.gouv.fr's table service answered a few of them in a row
  while it reloaded (02:42). Asked once more, 1 to 3 s later; a 429 too, for a class (question 2).

## Questions (not findings)

1. **A lesson ticks a step when its box ran,** whatever came out (H3). Should the steps that end on a chart or an answer
   also look at it? A new kind of check: filed.
2. **A class behind one address and data.gouv.fr:** a read is 17 GETs for the festivals file and 48 at most
   (3, one for each column counted, 5 pages of rows). The table service takes
   [100 calls a second](https://www.data.gouv.fr/dataservices/api-tabulaire-data-gouv-fr-beta); its page does not say per address or in all.
   Thirty people pressing *Run* in the same second ask for about 500. No limit was met with one person; thirty were not tried, on a public
   service.
3. A sandbox paused after three stalls stays paused for a published graph's runs until a person presses Run. It says so.
4. A page keeps its yes when the graph behind it changes later. What only a person may choose is still guarded.
5. The apps' door does not look for a path inside a text that holds JSON or a script. The app's own folder limit is the guard.
6. *Ask a dataset* often answers in French to a question in English (the dataset is French), and on untidy values the
   model adds sums up itself, which vary (61, 59, 66).
7. The Farm app: `gpuFit` against `poolGib`, a preset's *Every plugin on*, a wrong password's delay on ComfyQ's routes:
   seen on 12-29, already filed in the plans.

8. **A web page's own scripts run only in ▶ Live.** The box says so (*A picture, drawn in the sandbox. ▶ Live runs it for real*), but the
   picture handed to the next box is the page without them: a chart a script draws reaches a model as an empty place. An SVG chart, and
   a p5 or three.js sketch, are not touched by this. Should a page's scripts run for its picture too? Written as a choice in the code, so not
   changed: filed.

9. **In Qwen4's French, a spell checker refuses about 15 words in 1,000,** on this computer's farm and on spark-59f9 alike; in Mistral 5
   Nano's, on the same engine, 1 ([RESULTS](../spike/RESULTS.md) ▸ *Qwen4's French*). The farm sends half of each of the model card's two
   settings; a cooler temperature takes away half to two thirds of them, with the same quality set and no loop in 24 long texts. Does it hold
   on long conversations, and is the rest the model, or Basalt's way of running it? Filed in the plans, with its next test.

## Checked and found sound

- **Values read, not states** (Qwen4): *Read the news* (30 stories, the code's counts, the unsure ones listed), *Comfort
  advisor*, *Morning briefing*, *Creative coding*; lessons 5 (17, 10, 40), 8 (it described the picture it was given), 11
  (14.71 and 30). *Talk to a board*, *A board on Wi-Fi*, *Ask out loud* and *Voice persona* stop with a sentence that says
  what is missing. Lesson 10 says its hourly limit and why its Trigger pauses.
- **A published graph:** 26 box types in one graph, called from a chat: the same states as a person's run. A name stays
  through a rename; a copy arrives unpublished; deleting removes the tool; undo keeps it.
- **What a model may write in a box:** 1,728 malformed settings over 47 box types, no error, every box still drawn.
- **The page door:** the `Host` is checked before the graph route; the shared address on the network has no such route;
  signed links are checked signature first.
- **The sandbox** (`runner.html`, read whole): no network, no storage, no frame; WebRTC, which a page policy does not
  cover, is taken away in every frame but the app's own (`EGRESS-02`); each message carries a token.
- **`comfyqTools.ts` and `comfyqImages.ts`** (read whole): only the prompt, the settings and the pictures attached leave,
  to the farm's relay; the log line never holds the prompt; M7 is the one gap.
- `sidecarManager.ts`, `seats.js`, `init.js`, `installer.ts`, Generate's follow after a restart, the film engine: read,
  nothing found. About 60 numbers of computer.md, client.md and owui-contract.md match the code.

**Not read:** the drawings themselves in `lol-shapes.mjs`, `lol-styles.mjs` and `lol-subjects.mjs`; the tests of the farm's
held patches. **Not run:** a real camera, a board, a voice, two chats at once through the apps' door, a class at once, the
packed client (run after this page was written, 03:33: it passed), a Mac.

## The suites

On the code of the first 22 findings (`0230c417`): the whole client harness 456 passed, 0 failed (03:11 to 03:19; two whole passes
before it, on `7289599a` and on `a904950f`, had no failure either); the client's unit tests 2,189 passed, 0 failed, 1 skipped, lint 0
violations; the farm 372 passed on both Nodes; the Farm app 19 passed (all by 03:21).
After M11: the whole harness 457 passed, 0 failed (04:31 to 04:36); the unit tests 2,192 passed, 0 failed, 1 skipped; lint 0.
After M12 and M13: the whole harness 458 passed, 0 failed (05:18 for `k49`, 05:22 to 05:27 for the others, on the same code); the unit tests 2,195 passed, 0 failed, 1 skipped; lint 0.
After M13's third part, the last change: the whole harness 458 passed, 0 failed (05:42 to 05:47); the unit tests 2,195 passed, 0 failed, 1 skipped; lint 0.
