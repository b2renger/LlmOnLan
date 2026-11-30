# Session review of 2026-11-29 (night n° 20)

*The fourth adversarial review (the skill `lol-review`). Named for the night it started (summary n° 19 called it
`SESSION_REVIEW_2026-11-28`). Scope: the work since the last review ([SESSION_REVIEW_2026-11-24](SESSION_REVIEW_2026-11-24.md),
night n° 15, whose summary's last commit is `2d6fc11`), sessions n° 16 to n° 19, **unreleased work first** (60 commits
beyond `origin/main`: the three fixes the owner's morning list installs, BLENDER_LAB_MCP, PLUGIN_PROGRESS,
COMPUTER_DOTS, BLENDER_TOOLS_ENV, CLASSIFY_VLLM, WSL_PORTS, RUNTIME_UPDATE). The area in depth, in rotation after the
client shell: **LOL Vibe and the IDE**, safety first: where a page or code another party wrote runs.*

*How the scope was read:* the code diff from `3acbd79` (n° 17's first commit, 2026-11-26 01:48) to HEAD line by line;
the 80 commits before it (n° 16 and the day of 2026-11-25: FARM_START, PLAN_FIRST_NEW_CHAT, Electron 45, n° 17's
RUNTIME_UPDATE and the tokens on `safeStorage`'s async API) for what could fail: RUNTIME_UPDATE's swap read in full
(below), the rest by their own tests, which pass. A first `git log` took `3acbd79` for the last review's commit (it
only edited that file); the gap was found at 02:44 and read then.

**In numbers:** 1 high (H1, fixed), 2 medium (M1, M2, fixed), 15 low (L1–L4, L6, L8–L15 fixed; L5 and L7, and two small
code items of L14, filed for after the release), 1 question for the owner. The client build of the morning list was
rebuilt with the fixes (`0.2.21+n20`, 02:44, `796d638`); the Farm app's (`0.0.55+n19`) is unchanged. After the builds
only docs and tests changed, so a release cut from `main` is the build the owner tests.

**Suites:** farm `node test/run.js` **305/305** (02:01, 02:26, 03:03); `npm run test:chat` **2008 passed, 0 failed, 1
skipped**, lint 0 in 296 files (02:35); the client harness, full: 427/428 at 02:03–02:20 (the one: L6), then
**428/428** at 02:50–03:07 with every change of the night; the class rehearsal twice (below). Not run: `e2e.js` (it
cannot run on this computer).

## Findings, by severity

### High

**H1 · Open WebUI as the client starts it · a web page of another origin could act as the person's Open WebUI admin:
read every chat, and change Open WebUI itself.** Fixed tonight (`sidecar.ts`), in every client since the first:
`WEBUI_AUTH=false` (no login, the product's choice: one person, one computer) with `CORS_ALLOW_ORIGIN` never set, so
Open WebUI 0.13.3 kept its default `*` (`open_webui/config.py:2202`, which itself logs *"CORS_ALLOW_ORIGIN IS SET TO
'*' - NOT RECOMMENDED"*) and answered any page's cross-origin requests, credentials allowed (`main.py:805-811`).
- *Proof (02:06–02:09, scratch only: v0.2.21's released sidecar, the client's own `buildSidecarEnv`, a scratch DATA_DIR
  on port 18181):* with the `Origin` of another local port, of `https://example.com`, and `null`, Open WebUI answered as
  its admin and served a chat's text. **In a real browser** (a headless Edge 158 on a scratch profile), a page served on
  `127.0.0.1:5555`, as `studio.ts` serves a project's Preview, did the same, and went on to make Open WebUI run code on
  the computer (a file written in the scratch folder). The detailed steps are kept out of this public file until the
  fix is released.
- *Who reached it:* a project page in LOL Vibe's **Preview** tab or **Open in browser**: the served page has no CSP
  (`studio.ts:1108-1111`), and main filters no request (no `webRequest` handler). So did any project a person did not
  write (a pulled repository, a classmate's), and a page the coding agent wrote when a document or a page steered its
  prompt. The chat's own html Preview never did: its runner has `connect-src 'none'`. A public website in a browser:
  Chromium's Local Network Access asks before a public page reaches loopback (not tested here). The tool servers' keys
  (the Computer's, Blender's) sit in Open WebUI's env, so an admin's view may show them (not tried).
- *Fix (test first; the test failed on the old code):* `sidecar.ts` sets `CORS_ALLOW_ORIGIN` to Open WebUI's own origin,
  from the very `url` the webview loads, plus its `localhost` twin; never `*`. Every call the shell makes into Open WebUI
  runs inside that page (`app.js` `executeJavaScript`, relative URLs) or from main (no `Origin`). `shell-main`'s *H1*
  test checks the spawned env. *Checked after, on the same scratch rig:* every foreign origin's preflight 400 with no CORS
  header, and in the browser the page's first request fails, nothing written; **a chat streams in Open WebUI's own page**
  (a headless Edge driven over CDP, the answer of a mock model shown) and socket.io's WebSocket handshake is 101; Open
  WebUI starts with the value (it validates it at start). A program the person runs can still call it, as before: CORS
  binds browsers only. `owui-contract.md` says so, with *re-check on every pin bump*.

### Medium

**M1 · `shell/src/main/studio.ts` `prompt` (released since the IDE, 2026-09) · a Stop pressed while a Send is still
starting the coding agent is lost: the turn runs anyway, unseen, and writes into the project.** `prompt` checks `turn`
(busy) first, then awaits the old runtime's kill and `startRuntime` (whose `sandboxBlocked` runs dsh's ACL runner as
a process), and sets `turn` only after. A Stop in that gap finds no turn to finish and no runtime to kill
(`stopRuntime`: `rt` is still null); the start goes on, the turn runs and is committed (*Agent: …*). The page has
already shown *stopped* and dropped the turn's events, and a next Send answers *The coding agent is already working.
Stop it first.* *Proof (02:31):* the studio's own code (`build/main/studio.js`), the test's mock dsh, a stand-in sandbox
check of 1.5 s, all in scratch: Stop at 312 ms; `prompt()` answered `ok`, `index.html` was written after the Stop, the
turn ended `completed`. The real check takes ~125 ms here (dsh's runner, three runs: 132, 123, 124 ms), longer when a
runtime of another project or model must be killed first. *Reach:* a person who presses Stop within a fraction of a
second of Send, on the first Send of a runtime (a new project, another model, the app's first). Recoverable (the
project's History holds the commit), but the Stop button did not do what it says. *Fixed tonight (test first; it
failed on the old code on every platform, with no slow check needed):* each Stop counts, and a prompt whose runtime
came up after a Stop returns `E_STOPPED` and starts no turn (the runtime stays idle for the next Send). The scratch
proof again: `E_STOPPED`, nothing written, no event. `test:chat` 2008 (1 skipped), lint 0. client.md says so.

**M2 · `studio.ts` `prompt` (released since the IDE; found testing M1's fix, at the advisor's ask) · Send, Stop and Send
again at once: two runtime starts overlapped, and the second Send failed after a minute.** The Stop frees Send at once
(the governor), and a Send during another's start started a second runtime; `rt` then named one of them, so the other's
`initialize` was never heard (`onLine` serves only `rt`), and its 60 s timeout ran `stopRuntime()`, killing the runtime
`rt` named. *Proof (03:19–03:23, scratch, the compiled studio, nothing awaited between the three calls):* with the test's
mock dsh, the first Send took 60 s to fail (*no answer to initialize in 60 s*) while the second ran; with a 1.5 s
stand-in sandbox check (Windows' shape), M1's fix made the first answer `E_STOPPED` and **the second Send failed after
60 s**, nothing written. Before M1 the same overlap existed (the Stop then stopped nothing). *Fixed tonight (test
first; it failed, the stopped Send hanging):* one runtime start at a time; a Send during another's start waits for it
and goes on from the runtime it left, and a Stop during that wait still counts (`stopsAtSend` is read before it). After:
both variants, the first `E_STOPPED`, the second completes, 4 s in all, **one** runtime process while it works, none
after a last Stop. `test:chat` 2009 (1 skipped), lint 0; the harness's IDE family (`k24`, which runs the compiled studio)
6/6.

### Low

**L7 · `studio.ts` `serve` · two `serve()` of one project at once start two servers; the first is never closed, and the
remembered port flips.** `serve` checks its cache, then awaits `fileServer`, and caches after. The panel asks at every
refresh (`project-panel.mjs:857`). *Proof (02:30, scratch, the compiled studio):* `Promise.all` of two `serve(PID)`:
ports 49646 and 49647 both answer 200, `preview-ports.json` keeps 49647, a third call returns 49647; 49646 stays open
until the app quits. *Reach:* only the first serve of a project in an app run, two refreshes within its few
milliseconds; the cost, a loopback listener and, once, a page's stored data (its origin changed). *Fix (filed, plans ▸
Later):* keep the pending promise per project (as `ensureInstalled` does). Not tonight: low.

**L1 · `docs/context/owui-contract.md:96` · Blender's tool-server address without `/blender`.** The entry said
`url:"http://127.0.0.1:<mcpo's port>"`; since BLENDER_LAB_MCP (2026-11-28) mcpo's config mounts Lab's server at
`/blender`, and the env carries that path (`mcpoSupervisor.ts:197` `plannedConnection`, `:263`; `configBridge.ts:269`
passes it unchanged). *Proof:* the two lines read side by side (an explorer's claim, re-read here). *Fixed tonight.*

**L2 · `owui-contract.md` ▸ Webview · the renderer's Blender selection was not in the row that lists its reads and
writes.** The row named the web-search undo and the date line; `app.js` `maybeSeedBlender` (`:694-720`) also reads and
writes the person's settings once a session, to put `server:lol-blender` in `ui.tools` once mcpo answers or take it out
while the switch is off (the Config row did list it among the three writes). *Fixed tonight.*

**L3 · `docs/context/farm.md:25` · *LiteLLM's `supports_vision`, without which it strips a picture*.** Measured false on
2026-11-26 (night n° 17: LiteLLM 1.106.9 passes the picture either way; `litellm.js:17-21` was corrected then, farm.md
was not). The flag matters because LOL Vibe and the Computer refuse a picture to a model flagged blind. *Fixed tonight.*

**L4 · `farm/README.md` ▸ Classify · the section did not say that the farm's vLLM answers instead of Laya** while it
serves Qwen3.6 or Qwen3.8 (CLASSIFY_VLLM_PLAN, built 2026-11-27; `classify_server.py:46-52`, farm.md:283-286 says it).
*Fixed tonight* (one sentence: the decision endpoint on this computer, not through the seat gate, 8 items at a time).

**L5 · `farm/src/plugins/registry.js:129-152` (unreleased, PLUGIN_PROGRESS) · turning **Document search** on from the
panel when it is not installed is not a job: no bar, the request open for the whole download**, as before the plan,
which named Document search among the plugins that report (*Document search passes it to its existing
`onProgress`*). Its descriptor has no `installed`, so `FarmService.installed` answers `true` whatever is on disk
(`registry.js:230`), and `up.js` `pluginToggle` takes the quick path. *Proof (02:22):* `pluginToggle` called with the
real descriptor and a stand-in `jobs`: it took `serialize`, never `runJob`. *Reach:* small. On a GPU farm Document
search is `'auto'` and installs at boot; the panel path meets it only on a farm where it was off before its first
install. *Fix (filed, plans ▸ Now, with the next Farm app build after J22):* `installed: (c) => embed.ready(c)` with a
`run.js` case. Not tonight: it changes the Farm app build the owner's J22 installs, and the finding is not high.

**L6 · `shell/test/chat-harness` `c1-landing-one-document` · a flake.** 427/428 in tonight's full run (02:03–02:20),
then 2 of 3 alone (02:21), with nothing rebuilt between those three; seen once before (DEVLOG 2026-10-07 10:23: *a load
flake*, under 0.5 s). *The cause, a test race:* the Computer's session holds a placeholder document with an id of its
own before the library opens one (`computer/host.mjs:114`; `docIdOpen` is set at `:347`), and `place` refuses until
then (`graph/canvas.mjs:473, 1289`). The scenario waited on `doc().id`, which the placeholder satisfies at once; every
other Computer scenario waits on `docId()`. A person cannot meet the gap (milliseconds of IndexedDB, behind the surface
appearing). *Fixed tonight:* the scenario waits for the opened document. **33 of 33 alone** after (02:28–02:30), and
the `c1` family 21/21.

**L8 · `docs/LOLVIBE_IDE_GUIDE.md` ▸ 4 · the LAN share's address as `http://<this computer>:<port>/`.** The panel shows
the computer's IPv4 addresses (`studio.ts` `lanAddresses`), and the share answers only a request that names one of them
or loopback (`fileServer`'s Host check, a DNS-rebinding guard): a teacher who types the computer's name gets 403.
*Proof:* `studio.ts:722-723` and the Host check read side by side (an explorer's claim, re-read here). *Fixed tonight:*
the guide gives a number address as the example and says a name is refused.

**L9 · `shell/renderer/chat/strings/project.en.mjs` `modelWeak` · the panel's advice for a weak coding model names
*qwen3.8 or nemotron*, not Gemma 4 26B,** the farm's coding model since 2026-11-09 (`projects/models.mjs:15`, *good*,
12/15 agent tasks; the guide's own row already names it). A person on `gemma4` (12b, the only *weak* entry) on a farm
serving Gemma 4 26B was pointed at models that farm may not serve. *Fixed tonight* (in the client build below).

**L10 · `docs/context/client.md:47` · *9 file tools*.** The studio test that runs the real dsh pins what it offers:
`edit`, `glob`, `grep`, `read`, `read_image`, `skill`, `todo_write`, `write` (`studio.test.mjs:778-782`;
`exit_plan_mode` asserted absent): 8 tools, 6 of them file tools. *Fixed tonight.*

**L11 · small things a reader meets:** the guide named the install button *Install the coding agent* (it reads *Install
the coding agent (about 120 MB)*, `project.en.mjs:90`); its git row gave the Pull refusal's sentence for Push too (Push
says *… has changes this copy does not have: pull first*, `studio.ts:468`); it said Plan first stops the agent building
or running a graph (the fence refuses every Computer tool while planning, reading ones too, `studio.ts:851`);
`net/governor.mjs`'s header said nothing uses the background lane (every graph run does, since K1, as its `freeSeat`
says). *Fixed tonight.*

**L12 · `shell/renderer/chat/computer/examples/think.mjs` · Classify's **?** listed its inputs as *items, options,
question*; since COMPUTER_DOTS the box shows *Items, Question, Options*.** *Proof (02:42):* every box example's inputs
against its box's ports (a scratch script over `EXAMPLES` and `specMap()`): the help's names are reader labels, but of
the three boxes with several inputs, Filter and Code are in their box's order and Classify is not. *Fixed tonight* (in
the client build below); `box-examples` and the `k17` scenarios pass.

**L13 · `docs/context/farm.md:304` · *one job at a time (Classify and speech to text answer 429 + Retry-After …)*.**
Both keep up to 4 requests waiting and one per laptop before the 429 (`MAX_WAITING`, `per_client`:
`classify_server.py:39, 206-210`, `stt_server.py:48, 170-172`). *Fixed tonight.*

**L14 · `docs/context/computer.md`, HUMAN_TESTS A32, `farm/README.md` · the Computer's module and A32 against the code**
(an explorer's check of computer.md's dots, Classify and the background lane, and of every text A32 expects; each re-read
here). The dots' paragraph holds. Behind it: computer.md did not say Classify's *Sure above* is a setting (0.3–0.95,
`classify.mjs:170-173`), nor that the box sends at most 200 items a run whatever the farm's `classify.maxItems` (up to
1000, `config.js:571`; the box's refusal then says *the farm takes at most 200*, which such a farm does not); it gave
`runner.mjs` `meteredAsk` as where JSON's thinking goes off (that is `app/ask.mjs`'s JSON lane; `meteredAsk` does it for a
code answer); A32 quoted the screen's curly quotes (*From the wire: “Text”*, `fields.mjs:38`) as straight ones. *Fixed
tonight*, docs only. *Filed with L7 (after the release):* the box's cap from the farm's own `maxItems`, and
`net/governor.mjs:72-73`'s comment that a graph run goes through `app.ask.queue` (`graph/runner.mjs:46-47`: deliberately
not).

**L15 · `shell/test/chat-harness/helpers.js` `fresh()` · the p2 flake (n° 19's, instrumented then), caught.** Tonight's
third full run (03:30–03:46): `p2-groups-pin-rename`, *wanted 2 rows, the sidebar held: [] | stored: [], mode: idb,
writeFailed: null*: two chats created and flushed, then gone from IndexedDB, a delete landing after the seed. `fresh()`
cleared storage with CDP `Storage.clearDataForOrigin`, whose answer need not wait for IndexedDB's delete. *Fixed
tonight (test code only):* CDP clears everything but IndexedDB and localStorage, and `fresh()` clears those two from a
page of the app's own origin (`blank.html`), waiting for each `deleteDatabase`'s success. The first form kept CDP's
IndexedDB clear and added the page's: in its family's run the scenario then failed **1 in 3**, which it never had
alone, so the late clear was CDP's (it works below the API's request queue: nothing can wait behind it). With CDP's
IndexedDB clear gone: **0 in 12** family runs (04:19–04:40). Its pair from n° 19, `p2-notify`, failed once in those
(a third Send right after a Stop, through `requestSubmit`, while the stopped reply still held the slot: its first Stop
waits for *aborted*, its second did not); the scenario now waits for the slot to be idle, and says what it saw on a
timeout: **0 in 6** after. A first slip of mine on the way: `blank.html`'s load check compared `file:///c:/` with
Chromium's `file:///C:/`, so every `fresh()` waited 15 s; found from the run's notes, the run stopped, fixed.

**Still open from the last review:** its L3 (LOL Vibe code no person reaches: the batch queue and its chip,
`projects/bridge.mjs` `explain()`, `graph.wireCycle`), plans ▸ Later.

## Questions (suspicions not proved, or the owner's to decide)

1. **`privacy.md` does not list the Computer's Classify box.** Its items' text goes to the farm's Classify service
   (Laya since 2026-09-27; since 2026-11-27, unreleased, the farm's own vLLM when it serves Qwen3.6 or Qwen3.8), and
   no line of *Over the network* says so (searched: no *Classify*, *Laya* or *decision*). Nothing is kept or logged
   there (`classify_server.py` has no log call; uvicorn runs `--no-access-log`, `classify.js:125`). The boundary is the
   owner's to word: proposed *a Computer Classify box's items (their text, or an item as JSON when it has no text of
   its own), with its question and options, to the farm's Classify service, answered by Laya or by the farm's own vLLM
   on the farm's computer (nothing kept, no item logged)* (`net/classify.mjs:57-60`, `classify.mjs:73-80`).

## Checked and found sound

- **The Blender helper, adversarially** (`mcpoSupervisor.ts`): a switch turned off during the first install supersedes
  the waiting start (`gen`), and the shared install ends without spawning anything; a port change during the install
  waits for it (n° 19's fix); a crash during the health wait restarts within the three tries and the superseded wait
  returns; `removeOtherVenvs` keeps any folder still in use. Its known limit stands as n° 19 wrote it: an installer run
  over a running client leaves the old helper running until the computer restarts (harmless: another port, another
  key, nothing calls it). The Open WebUI side (`index.ts` `syncBlenderTools`, `sidecar.ts` `reloadToolServers`): the
  switch sets `enabled` before its first `await`, so the env Open WebUI restarts with is the new one.
- **The screenshot tools and their privacy line:** the line the owner made a condition is in `privacy.md:28-31`, worded
  to what n° 19 saw. The wheel has two tools that send pixels (`get_screenshot_of_window_as_image`,
  `get_screenshot_of_area_as_image`); a third, `get_screenshot_of_window_as_json`, sends a text description of the
  layout (areas, active object, selection), not a picture (read in the shipped wheel, unpacked in scratch).
- **`holdPort`** (`net.js:90-99`, `up.js:2044-2045`): released and then listened on with no step between; a WSL VM
  cannot boot into that gap in practice.
- **PLUGIN_PROGRESS's pip:** the venv's own pip upgrade runs quiet (`progress.js:49`), the installs after it read
  `--progress-bar raw`; an unknown plugin id still reaches `setPlugin`'s *Unknown plugin*.
- **CLASSIFY_VLLM:** no item text in any farm log (no log call in `classify_server.py`, uvicorn `--no-access-log`); at
  most 8 items at once to vLLM, one request per client, 4 waiting, then 429 (`classify_server.py:39-58, 206-210`).
- **COMPUTER_DOTS:** wires name their port (`types.mjs:295` `port: string`), so Classify's inputs reordered (*items,
  question, options*) leave a saved graph's wires where they were.
- **LOL Vibe's pages, where model-written code runs:** the chat's html and SVG Previews run in the opaque runner
  (`sandbox="allow-scripts"`, `connect-src 'none'`, `runner.html:14`) or as an `<img>` (SVG: no scripts); the
  preload exposes nothing to a subframe (`preload/index.ts:17-19`); a subframe may navigate only to the runner or a
  served origin (`pageWindow.ts:81-86`); `openExternal` takes http(s) only.
- **The coding agent's fence** (`studio.ts` `FENCE_JS`): dsh boots in *native* tool mode (`dsh-base` sets none, the
  default `native`), so the model is never offered `run_code`; the file tools the base config loads are `read`,
  `write`, `edit`, `read_image` (`tool-fs`) and `glob`, `grep` (`tool-fs-search`), all in the fence's matcher; the
  runtime's `str_replace_editor` package is not loaded by that config, and `tool-plugin-manager` is disabled in it. A
  Windows junction is a link to Node (`lstat` `isSymbolicLink() === true`, made and read in scratch), so `projects.ts`
  `noLinks` refuses it, and the fence's `realpathSync.native` resolves it.
- **`pruneSessions`** deletes only under `<DATA_DIR>/lol-studio/dsh/sessions/<project>/<session>`, real folders older
  than 30 days.
- **The Computer's MCP server** (`mcp.ts:96-98`): a Host check and a bearer token, and no CORS headers, so a page of
  another origin can neither read it nor send it a token.
- **The project LAN share** (bound to `0.0.0.0`, no login, read-only, the project's files only) is in `privacy.md:67`.
- **RUNTIME_UPDATE's swap** (`farm-app/src/main/runtimeManager.ts` `updateBundledPython`, unreleased): the new build
  is unpacked beside the old one and must run as the same CPython before any rename; a failed download, a failed
  first or second rename, or a venv that does not run on it each put the old Python back and leave `farmCodeVersion`
  for the next start; only a venv built on the bundled Python is checked. Two gaps need a crash between the two renames
  or a rename failing inside the rollback, too narrow to rate. n° 17 ran a swap and a rollback for real.
- **The IDE's git tokens:** sealed by the OS (`safeStorage`), in `<userData>/git-tokens.json`, never in the data folder
  (`index.ts:844-863`); none kept where the OS cannot encrypt.
- **The chat's Markdown links and images** (`render/md-inline.mjs`, `render/dom.mjs`; at the advisor's ask, 03:29: the
  map had not opened them): only `http:` and `https:` become links (`safeHref`, after decoding; an over-encoded href is
  refused and stays text), each with `target="_blank"`, which the window-open handler sends to the system browser
  (`index.ts:695-698`); a Markdown image never loads (it becomes a link chip, `dom.mjs:202-206`), behind the page's
  `img-src 'self' data:`; the main frame itself may never leave the app's page (`will-frame-navigate` → `frameAllowed`,
  `pageWindow.ts:81-86`, for the main frame too).
- **The Computer's MCP listener's two doors** (`/mcp` and Open WebUI's `/web/search`): both need the Host check and the
  bearer before any route (`mcp.ts:90-98`).
- **H1's fix, against the requests a browser sends without asking first** (night n° 21, 2026-11-30, at the advisor's
  ask; `scratchpad/n21/cors/simple.cjs` on v0.2.21's sidecar started with the fixed env, port 18182, scratch data).
  CORS stops a foreign page from *reading* an answer, but a browser still *sends* a `text/plain`, form or multipart
  POST with no preflight, carrying the cookies it holds for the host (and cookies ignore ports, so `127.0.0.1:5555` is
  same-site with Open WebUI's port: SameSite does not separate them).
  - Open WebUI takes a token from the `Authorization` header or its `token` cookie (`utils/auth.py:398-415`, 0.13.3);
    with neither, `/api/v1/auths/`, `/chats/` and `/functions/` answer **401**.
  - **No cookie** (a project page: LOL Vibe's Preview and its pop-out window run in the client's own session,
    `index.ts:237-247, 546-563`; Open WebUI's cookie lives only in the webview's `persist:owui` partition, where only
    Open WebUI's own pages load, `index.ts:711-730`): sign-in as `text/plain`, form and multipart **422** with no
    cookie set (FastAPI 0.136.3's `strict_content_type`); a function, a chat and a file upload **401**.
  - **With the cookie** (the worst case: a browser in which the person opened Open WebUI's address by hand): sign-in,
    a function and a chat **422**; nothing ran. **One residual:** a multipart file upload is accepted (200, one file
    added to the person's Open WebUI; nothing read back, no code run). Not reachable from the app, since no project page
    shares the webview's partition; rated below low, not filed.
  - **socket.io:** a foreign origin's WebSocket upgrade **403** (`https://example.com` and another local port), its
    own origin's **101**; the polling handshake 400 for every origin (0.13.3 serves the WebSocket transport only,
    `socket/main.py:126`).
  - **An uploaded HTML file:** `/api/v1/files/<id>/content` serves inline only PDF and plain text, anything else as an
    attachment (`routers/files.py:855-862`). `/content/html` serves an admin's file as its own type
    (`files.py:887-915`), and in the client every person is their Open WebUI's admin. Open WebUI's page shows it only in
    an iframe sandboxed **without** `allow-same-origin` unless the person turns that setting on
    (`iframeSandboxAllowSameOrigin ?? false`, the 0.13.3 frontend), so its scripts run in an opaque origin, which the
    fixed CORS list refuses (`null` is not in it). Opened directly in an app window (a link to it inside a chat,
    `index.ts:711-716` lets Open WebUI's own addresses through), it would run in Open WebUI's origin: a file the person
    uploaded, and a link to its id. **Not tried**; Open WebUI's own design, the same for any admin.
