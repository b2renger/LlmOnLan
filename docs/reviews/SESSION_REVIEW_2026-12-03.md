# Session review of 2026-12-03 (night n° 25)

*The fifth adversarial review (the skill `lol-review`). Scope: the work since [SESSION_REVIEW_2026-11-29](SESSION_REVIEW_2026-11-29.md)
(its commit `66f0edd`), 130 commits: nights n° 21 to n° 24 (released in client v0.2.24 and farm-v0.0.58) and the day of
2026-12-02, **unreleased work first**: SVG_TRACE_PLAN steps 1–4, the farm's `svg` plugin and the Computer's Trace box
(`f5937af` to `5d1a172`, built by day and never reviewed). The area in depth, in rotation after LOL Vibe and the IDE:
**the Computer**, safety first.*

**In numbers:** 1 high (H1, fixed), 3 medium (M1 fixed; M2 and M3 open, the owner's), 11 low (L1, L2, L5–L11 fixed;
L3 and L4 fixed after the review, L4 from its plan), 7 questions. M3 and L11 came from
`privacy.md` checked whole after the review. Started 02:00, written at 02:31.

**Suites** (each judged by its exit code; see L6): farm `node test/run.js` **314 passed**, exit 0 (02:24, and after each
fix); `npm run test:chat` **2032 passed, 0 failed, 1 skipped**, lint 0 violations in 298 files (02:24); the whole client
harness at 02:06–02:23 **428 passed, 2 failed** (M1), then the two alone, k31 (the Trace box) and k17 (every box's `?`)
alone: all passed; the Farm app `npm test` 13 + 3, exit 0. Not run: `e2e.js` (it cannot run on this computer); the
vLLM lifecycle suite and the tracer's whole run (the GPU held by ComfyUI, pid 7132, all night: 94.9 of 97.9 GB used).

## Findings, by severity

### High

**H1 · `farm/src/svg.js` `createGate` · one request with no key, or a client hanging up mid-upload, ended the SVG tracer
for everyone · fixed (`648e300`).**
- *What:* the gate's request handler was `async` and nothing caught it. `GET //[ HTTP/1.1` makes `new URL(req.url,
  'http://gate')` throw "Invalid URL" before the key is read; a client that hangs up during the upload makes
  `for await (const c of req)` throw "aborted" (ECONNRESET). Either is an unhandled rejection, and the process exits:
  its vLLM in WSL stops, and the farm restarts it (a minute or more). The gate binds where the plugins bind: the LAN.
- *Proof:* two probes in the session's scratch (`n25/gate-abort.js`, `n25/gate-url.js`) against `createGate`: both exit 1
  on Node 26.13, and on Electron 45's Node 24.22.3 (the Farm app's); "gate process still alive" after the fix, the bad
  URL answered 400.
- *Fix:* `createServer` catches the handler: a 400 while it can still answer, else the request closes; a slot is held
  only inside the handler's own try/finally, so none leaks. The farm's other servers already guard both (`bus.js:390`,
  `selfServer.js` `readJson`). The svg gate test sends both over a raw socket and checks the gate still answers and
  traces: before the fix it ended the whole suite.

### Medium

**M1 · the Trace box, `css/computer-look.css` and `c3-landing.mjs` · two harness failures nobody saw · fixed (`8e97451`).**
- *What:* the port sheet had no Trace rows, so the box's picture input was painted grey with no glyph where every other
  image port is red with "▣"; and the palette scenario still listed 32 boxes. The session that built the Trace box ran
  k31 alone, never the whole harness.
- *Proof:* the full harness, 02:06–02:23: `k4-shots-kinds` ("trace.in is "image" and is painted rgb(31, 31, 35)") and
  `c3-landing-catalogue-and-loader`.
- *Fix:* Trace's `in` in the image group, its output in the text group; Trace in c3's list after Classify. Both pass.

**M2 · `shell/src/main/studio.ts` `fileServer` (Share on the LAN) · a project's pasted pictures and marked screenshots
are served to the network · open, the owner's decision.**
- *What:* `resolveIn` refuses dotfiles, not `refs/`. Since VIBE_ANNOTATE (11-27) and PICTURE_TO_PAGE (12-01), `refs/`
  holds what a person gave the coding agent: a pasted screenshot (`refs/image.jpg`: a pasted file's own name, often
  `image.png`) and the marked screenshots (`refs/annotations/<date>-<time>.jpg`). Both are fetchable by anyone on the
  network while the page is shared, at names easy to guess. `privacy.md:74` says the share serves "one project
  read-only"; the person sees "anyone on this network can open it" and thinks of the page.
- *Proof:* `n25/share-refs.cjs` against the built `studio.js` (the studio test's own rig): `/` 200, `/refs/image.jpg` 200,
  `/refs/annotations/20261203-021500.jpg` 200, through the LAN name.
- *Proposed:* the LAN share refuses `refs/` (the local Preview keeps serving it), and a page that shows one of those
  pictures gets a copy beside it. It changes what leaves the computer: `privacy.md` and the owner's yes first. Filed in
  plans ▸ 4.

**M3 · `docs/context/privacy.md` · three things the code sends that the privacy boundary does not say · open, the
owner's (a `privacy.md` line is the owner's yes), found after the review (03:35–03:42, a `search` explorer over the
whole file, each point checked by hand).**
- *Web search's engines:* the farm's SearXNG asks **DuckDuckGo, Bing, Seznam, Mojeek, Qwant, Swisscows and Wikipedia**
  (`farm/src/searxng.js:129-145`), so a person's search words leave the LAN, from the farm's address, in a chat where
  that person turned web search on (off by default, the globe button: `owui-contract.md`). `privacy.md:37-40`
  names only "the farm's SearXNG" and the client's page reads.
- *A Computer Classify box's items* (text) go to the farm's Classify service (`net/classify.mjs`, POST `/classify`):
  `computer.md:89` says so, `privacy.md` does not.
- *The heartbeat's id:* `POST /lol/client-ping` carries a stable random id beside the four fields `privacy.md:50` lists
  (`src/main/index.ts:285`).
- *Proposed:* the three lines in `privacy.md`, as the code does today (no code change). Checked and not findings: the
  farm's `.lol-id` and `.lol-secret` are its configuration, not a person's data; `owui.log` keeps a start whole before
  `/health` answers (its comment says why: nothing a person wrote is open yet); `HF_HUB_OFFLINE` set without MiniLM
  where the farm offers document search (MiniLM is not used then); the OCR and voice services' access lines hold a
  path and a status, no text.

### Low

- **L11 · `lol install` started Ollama with its cloud on · fixed (03:42).** `privacy.md:68`: off "for every Ollama the farm
  or the Farm app starts". `farm/src/commands/install.js:203` spawned `ollama serve` (detached, outliving the command,
  so `lol up` then serves from it) without `OLLAMA_NO_CLOUD`; `up.js` and the Farm app's installer set it. Now set; a
  farm test holds every `ollama serve` in `farm/src` to it (it named `install.js` before the fix). Farm 315 passed.

- **L1 · `shell/src/main/io.ts:34` `FARM_PORTS` lacked the tracer's 8895 · fixed.** The rule "never the farm's ports"
  (Fetch and Send boxes, `computer.md`) was untrue for the new plugin; nothing tied the list to the farm. A farm test now
  holds it against every port `defaultConfig()` names, the bus's three, the beacon's UDP and the tracer's loopback vLLM
  left out by name with io.ts's reasons; run against the old io.ts it names `svg.port 8895`; it skips in a farm-only
  copy. The practical risk was small (a GET reaches `/health`; a POST without the key gets 401).
- **L2 · the Trace box said "this box waits and asks again" · fixed.** Its busy and starting sentences, its code comment,
  its unit test's comment and `computer.md` promised a retry; a yield pauses the run and Run all carries on
  (`graph/runner.mjs:954`, `computer/runbar.mjs:175`).
- **L3 · the run bar's sentence for a yield · fixed after the review (03:48):** the bar now quotes the box that said why
  ("Paused: The farm’s SVG tracer is still starting: press Run all again in a minute."; `runbar.mjs` `outcomeOf`
  `paused`), keeps its hidden-window line, and falls back to "the farm was busy" only for a yield with no sentence. It
  also corrects the ask lane's own case: "The model is answering something else right now" (this laptop's one request),
  which the bar had called someone else's. Test: `computer-s1` (on the old bar, 'busy' !== 'paused').
  *Before (as found):* A tracer still starting yields as `busy`, and the run
  bar says "Paused: the farm was busy with someone else"; the box's own sentence is kept in `report.yieldedBy.message`
  and shown nowhere (the Sound box has the same shape).
- **L4 · Stop waits for a box that does not take the signal · fixed after the review (03:13, [COMPUTER_STOP_PLAN](../plans/COMPUTER_STOP_PLAN.md)):**
  the runner races a box against the abort, with a 100 ms grace; the first version, without it, dropped an item that
  answered as Stop landed, which the fan-out Stop test caught. What a stopped box may still hold when the next run
  starts, read for each: Converse closes its microphone synchronously on Stop (`converse.mjs:687`, `257`; one still
  being granted closes as it opens, `:709-711`; a new conversation needs its own ● Start); the sandbox guest resolves
  synchronously on abort (`sandbox/host.mjs:148-161`) and the Preview's `withGuest` is a FIFO chain; the ask lane
  releases its slot in a `finally` once its fetch aborts (`app/ask.mjs:306-353`), so a run started within those
  milliseconds would pause as busy, nothing worse. The runner awaits each part
  (`runner.mjs:911`); Fetch (`fetch.mjs:124`, `door.get` takes no signal), a Home read and a Send go through IPC with
  none, so Stop holds up to 15 s, 8 s and 5 s. *Proof:* `n25/runner-stop.mjs` (the runner test's own rig, one box that
  ignores the signal and ends after 1.5 s, Stop at 50 ms): the run ended **1,450 ms after Stop**.
- **L5 · the farm panel's password sentences did not name the SVG tracer · fixed.** Its key is the password's
  (`registry.js` `pluginKey('svg', farmPassword(c))`): checked with `proxy.masterKey` set, the snapshot gives
  `{key: null, keyId}`. The panel and its test name it now.
- **L6 · the farm suite's last line hid a failure · fixed.** "313 passed" printed over a FAIL (exit 1), and this review
  read it as all well once. It ends "…, N FAILED" now (a forced failure printed "0 passed, 1 FAILED"). The harness and
  the unit runner already counted failures. *Not checked:* whether a count an earlier session quoted hid one.
- **L8 · the tracer's queue told a waiting picture its place once · fixed (02:37).** `createGate` sent `{waiting: n}` on
  arrival only, so a box read "Waiting for the farm: 8 ahead of this one" for minutes while the queue moved (photos up
  to ~110 s, two at once). Now each waiter hears its new place when one ahead starts or leaves (`moved()`); the Trace
  box already repaints on every such line. The gate test: the second waiting hears "waiting":1 once a running one
  gives up; on the old gate it fails in 3 s (its read raced with a timer: a bare read waited 5 minutes).
- **L9 · the panel's sentence when the SVG tracer cannot install · fixed (02:55, found walking a scratch farm).** On a
  farm without vLLM, *Plugins ▸ SVG tracer ▸ Enable* ended its job red with "it needs vLLM, installed from the panel’s
  vLLM section first.: SVG tracer did not come up — see the farm log.": `ensureSvg` alone reports its reason through
  `progress`, and `pluginToggle` (`commands/up.js`) wraps the last message as a step. A whole sentence is now said as
  the reason: "SVG tracer did not come up: it needs vLLM, installed from the panel’s vLLM section first." (read back
  from the restarted scratch farm's panel); a step keeps "<step>: X did not come up — see the farm log." Test: the
  PLUGIN_PROGRESS failed-install test, both forms. The file keeps `svg.enabled: false` after a failed Enable (checked).
- **L10 · the Trace box's example said "a File box saves it as .svg" · fixed (03:36).** A File box saves to
  `out/value.md` until a person names the file (`graph/parts/file.mjs:24` `DEFAULT_PATH`); the example's output line and
  its second tip (`computer/examples/think.mjs:159, 162`) and HUMAN_TESTS A36 step 4 now say to name it
  `out/trace.svg`. Lint 0; the examples' tests pass.
- **L7 · `context/farm.md:115`, what vLLM's Automatic memory keeps · fixed.** It named OCR's and document search's
  shares, not speech to text's 2 GB on the GPU nor the tracer's 10 GB (up.js `pluginReserves`).

## Questions (not findings: unproved, or not the review's to decide)

1. **M2's choice** (the owner): the summary asks it.
2. **Arming the outputs** is asked in the page (`runbar.mjs:382-388`, an in-page confirm listing every target); main arms
   on any `lol:io:arm` (`index.ts:963`). Home's allow is a native dialog in main (`index.ts:993-1002`). Equal today (the
   page that calls is the app's own; model code runs only in the sandbox, which reaches no preload), but asymmetric if
   the app's page were ever subverted. A design question for a later plan, not the owner's.
3. **The margin's slack after a restart** (the owner's 18:01 yes): estimated 1.7–3 GiB on the PRO 6000 from 12-02's
   19.7 GB free, not measured. A36 now asks the tester to note the figure if the tracer still refuses after a restart.
4. **A hard-killed gate** leaves its vLLM in WSL (by design the next gate, `lol down` and a failed start stop it); a boot
   with the plugin turned off does not. Measure at the real run (`plugin_run.js` `HOLD=1`, then a tree kill).
5. **The Image box's intake** hands the tracer a 1536-px picture on a white matte, not the original step 0 measured: is a
   line drawing as clean? At the real run, the same chart both ways.
6. **The instance's own log** (`logs/svg.log`): the privacy claim was checked on the trial's `logs/vllm.log` only (below);
   scan the instance's at the real run.
7. **A paste of text that also carries a picture**, in a chat tied to a project (`ui/project-panel.mjs:204-209`): the
   hand-over takes the picture and `preventDefault()` drops the text (proved on the code path: `n25/paste-both.mjs`,
   `filesIn` takes 1 file from text/plain + text/html + image/png; no test covers both together). Excel, Word and
   PowerPoint are known to put a picture of the selection beside its text (pasting Excel cells into a GitHub comment
   uploads an image): not tried here, it would need the owner's clipboard. Check: paste a Word paragraph into a
   project chat. If the text is lost, let a paste with `text/plain` keep its text (a screenshot and a browser's Copy
   image carry none).

## Checked and found sound (not to redo)

- **The tracer's scripts:** an instance's stale pid file never stops the engine and the engine's never stops an instance
  (`instof` on both sides of serve.sh, stop.sh, status.sh); no farm path kills `serve.sh` by pattern (only the tests).
- **The tracer's farm wiring:** `lol down` stops the instance after the gate; a failed start runs the same cleanup
  (`registry.js` `afterStop`); the snapshot names the tracer only when on, up and keyed, and hides its key behind the
  password; the client's key lists (`PLUGIN_KEYS`, `pinAddresses`, `publishFarm`) carry it; `keepPending` needs it not
  (only the sidecar's plugins).
- **The tracer and privacy:** no picture, no SVG and no request line in the trial's vLLM log (73,880 lines, every step-0
  and real-photo run of 12-02: 0 `image_url`, 0 base64, 0 `<svg`, 0 "Received request"); the gate logs counts and
  seconds (its test greps them).
- **The Trace box:** it sanitizes before it hands anything on (`cleanTrace`, a second try through `closeGroups`); every
  door code has a sentence; Stop reaches the request (`input.signal`). The Preview and the legacy Render save the
  sanitized SVG; a File box writes what arrives, by design. The example's third tip holds (the Preview unwraps a fence).
- **The client's main process since n° 21:** `capture.ts` pictures only the asking renderer, inside its content, never
  blank; `bringForward` only the asking window; `studio.ts` `inTurn` chains a project's starts and never rejects into
  `dispose`; the mcpo change is the pin alone; the page window is the app's own page (model HTML only in the runner).
- **The Computer:** the MCP server (Host check, timing-safe token, `handleRpc` refuses non-objects, a tool's throw is an
  MCP error; every tool that changes or runs a graph refused while the outputs are armed); Home commands (the entity
  checked before it reaches a URL, the action one HA lists and on the allowlist, dry run and refusals spend no budget,
  1/s per device and 30/min before sending); the Trigger (`mayFire`: armed from main, on screen, budget, gap); Converse
  opens the microphone only on its own Start; the camera and microphone only on a press (`capture.mjs`); the Agent's
  hosts checked on every hop before a request (`io.ts:240`, tested); the Send box's target from its settings only;
  `person-only.mjs` (network targets are covered by the arming question instead); pasted names in `refs/` reduced to
  `[a-z0-9_-]`.
- **`context/computer.md`, whole, after the review (03:16–03:27):** a `search` explorer checked 92 claims against the code
  (limits, rates, defaults, file and function names, counts), 88 matched; of the four it flagged, one was wrong (a
  template's name: "Research → problematic", corrected) and three were not (the Trace box's 1–3 s and two minutes are
  measured timings, RESULTS; Classify on Qwen3.6/3.8 is routed by the farm, not the client). Behaviour claims (the
  handed gate's Cancel, the Resume banner, the presets) were not part of it.
- **The Computer's lessons can be followed to their end:** `computer-lessons.test.mjs` walks the Tour and lessons 1–14
  through the real model and checker, each twice (the farm answering; the farm absent, on the saved answers), and
  passes; the harness adds the Tour by hand, lessons 2–4's gestures and every lesson opening framed (`k5-*`, `k10-*`).
- **The docs:** CLAUDE.md's versions (Open WebUI 0.13.3, `sidecar/OPENWEBUI_VERSION`; Electron 45; v0.2.24 and
  farm-v0.0.58 tagged); the LiteLLM and llama.cpp pins and the Spark's start gate in farm.md and the farm README;
  privacy.md has the marked screenshot (line 28) and the pasted picture (line 30); A36's labels against the panel
  ("Enable") and the job's words.

## Pass 3, the panel as an operator sees it (night n° 26, 2026-12-04)

A scratch farm (beacon off, its own ports, `vllm.root` a folder that does not exist, a scratch Ollama on 11500 serving
qwen3:0.6b), its panel opened by `docs/spike/runs/panel_shots.js` in the client's Electron, every engine section and the
Clients list open, each card photographed and its text kept: [shots-2026-12-04/](shots-2026-12-04/) (addresses and the
computer's name blanked; the shots are the fixed panel). Each Presets row's *Review…* read through its dry run
(`POST /lol/admin/preset`, `dryRun`). The tracer's Enable pressed on that farm.

**The panel has one theme, dark** (`admin/index.html` `:root`, no `prefers-color-scheme`): "both themes" does not apply
to it. The Farm app's own frame has Light and Dark; in Light the dark panel sits in a light frame (L15, filed).

- **L12 · Presets: an Ollama model the capacity catalog does not know was said to read pictures · fixed.** Documents
  and Computer on qwen3:0.6b read *"qwen3:0.6b on Ollama: one model for chat and for reading scanned pages and
  pictures."* (the dry run). `presets.js` wrote that sentence for every Ollama model, and warned *"does not read
  images"* only for a model the catalog knows (`scenarios.js` `matchModel` returns null for qwen3:0.6b, llama3.2:3b,
  qwen3.8:14b). The farm already knows (`litellm.js` `modelSupportsVision`: what Ollama answers, else the name): the
  presets' box now carries it (`box.ollama.vision`), the catalog's answer still first. Seen live after the fix: *"one
  model for chat."* and the warning. Farm test (vision false, true, unknown, and the catalog winning); fails on the old
  sentence.
- **L13 · three model notes had gone stale · fixed.** llama.cpp's UD-Q2_K_XL: *"Highest quality of the three, and the
  only one that can use MTP"*: the list holds five, and Bonsai and the NVFP4 quant carry an MTP head too. vLLM's Qwen3.8:
  *"The best answers of the three"*: the list holds seven, and the farm's own check does not show it (RESULTS: 26–27/28
  thinking on and 28/28 off, against Qwen3.6's 27/28 on and 26–28/28 off: no lead either way); the claim is gone, its speeds and seats stay. vLLM's
  Gemma 4 12B: *"the model Ollama serves by default"*: that is gemma4:26b since 2026-11-10; it is the model that reads
  scanned pages on Ollama while vLLM serves (`up.js` `OCR_BESIDE`). A vLLM list saved by an Add or a Remove kept its old
  notes forever: a built-in's note is now this version's, as its flags already were; llama.cpp's saved list too (a
  built-in matched by id and link, `config.js` `LlamacppWithNotes`, no new key). Farm tests, each failing without its fix.
- **L14 · the SVG tracer's switch said nothing before a press · fixed.** Document search's row says what it costs; the
  tracer's said *"runs on this box · off"*, and its 6.7 GB, its 10 GB and the restart were learnt from a failed job.
  `PLUGIN_NOTES.svg` now says them, and that nothing is kept (privacy.md's line).
- **L15 · filed: the panel is dark only.** In the Farm app's Light theme the panel stays dark inside a light frame. A
  light panel is new work, not a fix: plans ▸ 4.
- **L17 · filed: a saved llama.cpp list never gets a new built-in.** Proved: a list saved before Bonsai joined (night
  n° 18) parses with four of today's five; vLLM's list has `vllm.removed` for this, llama.cpp's has none. A `removed`
  key is a new key in a strict schema, which an older Farm app refuses (as farm-v0.0.49 refuses `preset`): plans ▸ 4.
- **L16 · filed: one service, three names.** The Plugins row says *Document OCR*; the Presets' changes say *Document
  reading (OCR)*; Access's password sentence and the vLLM section say *document reading*; the client's strings say
  *Document OCR* (`examples/bring.mjs`, `takes.en.mjs`). One name everywhere is a small change across both apps: plans ▸ 4.

- **L18 · a file in use stays behind a Move into the farm's folder, unsaid · fixed (03:38).** `up.js` (the llama.cpp folder
  move, about line 5464) swallows a failed delete with the comment *"in use: kept, said below"*, but the message below
  only lists what moved; the confirm promised the originals are DELETED. The copy is used and the list points to it;
  only the space is not freed. Now the message names them (*"Still in use, so not deleted (delete them once nothing
  uses them): …"*); a farm test holds one part open (its delete refused) and fails without the fix.

**The whole page, read statically (03:30–03:36,** two explorers, about 110 sentences, for the states a scratch farm
does not show: vLLM serving, jobs, moves, take-overs). Fixed: the WSL disk move's estimate used 100 MB/s for a hard disk
beside its own comment's measured 56 (now 0.056 GB/s); *"or press Browse"* only where the Browse button exists (the Farm
app); the unreachable-farm sentence names *Restart the farm* too; Access's *"one restart for all of them"* adds that
Ollama's people at once waits for a farm restart (its test's words updated); the Documents preset searches documents
*where document search is on* (it never switches it); L18 above, fixed. Not findings: *clients need app ≥ 0.1.23 to report presence* (the
heartbeat came with 0.1.23), the *45 minutes* of an install (the panel's estimate). The shots predate these five.

**Checked and sound:** Serving; Ollama (its *Models in a folder the farm could not find*: true, the scratch Ollama's
folder is the session's); llama.cpp's other notes and *Default* (Bonsai waits on K18); the vLLM checklist, its Install
sentence (vLLM 0.33.0, 8 GB, the model's 23.4 GB, the scratch root named) and *Serve with vLLM*'s refusal; Access (the
password sentence names the tracer); Model storage; Clients (*Capacity is unverified*: true, the session started that
Ollama); This box; the tracer's refusal on a farm without vLLM, on the job bar: *"SVG tracer did not come up: it needs
vLLM, installed from the panel's vLLM section first."* ([shot](shots-2026-12-04/panel-11-tracer-enable-job.png)), the
switch off again, nothing downloaded.

**Not reachable here:** the tracer's *too little room* and *"Its switch stays on for that restart."*: a scratch farm
reaches it only with real weights in a real vLLM root, which this pass did not point at production's. Its text is held
by the farm test of 2026-12-03 and matches HUMAN_TESTS A36 step 1 word for word (`startFailure`, `svg.js` `noRoom`).

## The next review

Night n° 30. Its area in depth, in rotation after the Computer: **the Farm app and the releases** (the installer and
its copy of `farm/`, the wizard's text, the update path, the release workflow and its assets).

## Not done

- **Pass 3 on a scratch farm, in part:** a scratch farm (beacon off, its own ports, a vLLM root that does not exist)
  was walked through its panel API for the tracer's Enable on a farm without vLLM (L9); the panel page itself was not
  looked at in a browser, and no farm with vLLM was walked (the GPU held). → Night n° 26 (2026-12-04) looked at the
  page itself, above; a farm with vLLM is still not walked.
- **The tracer's whole run, the lifecycle suite's step 24:** the GPU held by ComfyUI (the session watched for it).
- **The `%TEMP%` sweep the owner allowed** (DECISIONS 2026-12-02 09:47): auto mode refused the delete; not worked
  around (the summary asks).
