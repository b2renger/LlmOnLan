# LlmOnLan shell (Electron + TypeScript)

The desktop client. It supervises a bundled, **unmodified** Open WebUI sidecar, points it at the
discovered LAN farm through OWUI's public config surface, keeps all data on the machine, and wraps
it in ComfyQ‑styled chrome (topbar · connection screen · preferences).

The main area has a tab for each surface, switched in the topbar: **Open WebUI** (RAG, documents, web
search, voice), **LOL Vibe** (named LOL Chat until 2026-09-27; the code keeps the old name: `renderer/chat/`,
entry `chat/main.mjs`) — straight to the farm's OpenAI endpoint, tok/s + TTFT per reply, a message tree,
seat-aware sending, a context meter; no RAG or document uploads (pictures can go with a message), tools only in its IDE (the Project panel's coding agent), and **Generate** asks ComfyQ; history in IndexedDB `lol-chat`, in the data folder — the **Computer** (`renderer/chat/computer/`), **LOL Motion** (`renderer/chat/ui/film-panel.mjs`) and the **Docs** (`renderer/docs/`). The app
remembers the last surface (`localStorage['lol:view']`). Which surfaces ship is one constant —
`src/main/clientMode.ts` `OWUI_ENABLED` (with a matching `NO_OWUI` in `renderer/app.js`; flip both) —
so an OWUI-free build is a boolean flip, not a fork.

## Architecture

```
src/main/                       (TypeScript → build/ via tsc; Electron main process)
  index.ts        boot: window + IPC + orchestrates sidecar/discovery; presence heartbeat
                  (every 10 s POST /lol/client-ping to the active farm: id, name (the hostname), platform, version, idleSec)
  farmSelect.ts   which farm to use + the context OWUI runs with for it (pure; unit-tested)
  sidecar.ts      SidecarSupervisor — spawn/health-wait/restart/repoint/stop OWUI
  configBridge.ts the module that knows OWUI's config surface (env; sidecar.ts adds five per launch, and
                  the renderer's app.js holds the few user-settings REST writes env cannot do)
  discovery.ts    LAN farm discovery — UDP beacon listener + subnet scan + manual peers
  webSearch.ts    OWUI's web search (web search v2): the farm's SearXNG → the top pages, read through io.ts
                  (public internet only) → their best passages; served at POST /web/search on mcp.ts's listener
  sidecarManager.ts first-run download + staged update of the OWUI sidecar tarball
  updater.ts      app self-update (electron-updater, GitHub releases)
  mcpoSupervisor.ts opt-in local Blender assistant-tools server (mcpo)
  dataMigration.ts move the OWUI data folder between locations (lol-client excluded: it moves at the next boot)
  clientData.ts   the main window's session in DATA_DIR/lol-client (LOL Vibe + the Computer): the boot-time
                  pending move, the writability fallback, the one-time v0.1.x import (pure fs; unit-tested)
  clientMode.ts   which surface this build ships (OWUI_ENABLED) — gates the whole sidecar lifecycle
  store.ts        shell settings (a hand-rolled userData/shell-settings.json) — incl. the last farm
                  context, which seeds the next cold boot so OWUI starts ONCE ("Launch time" below)
  paths.ts        resolve the sidecar exe (dev venv vs packaged) + default DATA_DIR
  util.ts         free-port, tree-kill, http GET/health-poll
  types.ts        shared types + the renderer IPC contract
  projects.ts / projectsPath.ts / debugLog.ts   the Computer's projects API and debug log
  mcp.ts          the Computer's MCP server on 127.0.0.1:41995 (also answers OWUI's web search, the home tools,
                  ComfyQ's prompt and generate tools, Open WebUI's image engines and the apps' tool)
  comfyqTools.ts / comfyqOwn.ts / comfyqImages.ts  ComfyQ in Open WebUI: its tool through the farm, the same
                  tool answered by ComfyQ's own server, and OWUI's *Image* switch
  appsDoor.ts     one tool in front of this computer's creative apps
  comfyqPrompts.ts ComfyQ's two prompt-writing MCP tools (bundled data from scripts/gen-comfyq-prompts.cjs; no network)
  homeAssistant.ts the Home Assistant a person linked: reading, and commands only once a person allowed them
  io.ts           the GETs main sends for the Computer (Fetch, Open data, an Agent's hosts) and web search's page reads
  outputs.ts / serial.ts  the Send box's one choke point (armed outputs) and USB serial (+ mic/camera grants)
  studio.ts / projectGit.ts  LOL Vibe's IDE: the coding agent (DeepSeek Harness on its own Node) and git per project
  pageCheck.ts / capture.ts  the hidden run of a project's page after a reply; the picture Annotate marks
  pageWindow.ts   a page from LOL Vibe in a window of its own
  pageGraphs.ts   a project's page running a graph of the Computer
  runProgram.ts   "Let the agent run its code": one program of the agent, in a closed hidden window with no network
  agentFiles.ts   the agent's tool that lists, moves, copies and deletes the files of a project
  agentCommand.ts "Let the agent run commands": one command, after a person's yes, behind the wall of the system (Windows)
  shotJobs.ts     a film's shot made by another program, written down and followed: comfyqShots.ts (a ComfyQ machine),
                  blenderShots.ts (this computer's Blender, no window), ownBlend.ts (the copy of a person's own .blend)
  handWork.ts     a film's shot opened in EffectCraft or AniCraft, and what comes back
  senses.ts       the files a Watch box needs to see, downloaded once for each kind of thing
  docsWindow.ts   the Docs in a window of their own
src/preload/index.ts            contextBridge `window.lol` API (no Node in the renderer)
renderer/                       index.html + app.js (topbar, webview host, prefs); tokens.css (ComfyQ palette)
  chat/                         LOL Vibe: main.mjs + app/ core/ ctx/ design/ net/ projects/ render/ state/ ui/ strings/ css/
                                (chat/computer, graph, sandbox = the Computer)
test/                           unit.js, chat-unit.js (+chat/unit), chat-lint.js, chat-scope.js, asar-probe.js,
                                chat-harness/ (chat-only Electron over CDP), mock-farm.js (+mock/), e2e.js (legacy)
assets/                         icon.svg / icon.png
```

The shell's own renderer (`app.js`) is intentionally thin: chrome + the `<webview>` of
`http://127.0.0.1:<port>` (the local OWUI) + the settings UI; the shell's settings, discovery and the
sidecar live in the main process. LOL Vibe and the Computer (`renderer/chat/`) are the exception: they
keep their state in the renderer's IndexedDB — and the main window runs on
`session.fromPath(<DATA_DIR>/lol-client)`, so that state lives in the user's data folder with OWUI's
(owner rule 2026-09-27: all data in DATA_DIR). The OWUI `<webview>` keeps its `persist:owui` partition
under userData (its token and caches only). A link it opens in a new window goes to the system browser (Open
WebUI's own pages, such as a file it shows, open in an app window, the one place they are signed in), and its
microphone, camera and clipboard are granted only to the sidecar's own origin.

**Data-folder changes restart the app.** Chromium holds the window's session open, so Preferences ▸
Data location copies OWUI's data right away (sidecar stopped; a move into a folder that already holds anything is
refused before that, since it would write over what the folder holds: `dataMigration.ts` `NOT_EMPTY`), saves `dataDir` plus a
`pendingClientMove` marker, and relaunches without the quit prompt; the next boot — before app `ready`,
before any session exists — moves `lol-client` via a staging folder, clears the marker, removes the old
copy, and tells the user in a toast. A move that fails keeps the marker, opens the window on the
untouched source and retries at the next launch. A DATA_DIR that cannot be written falls back to
`<userData>/lol-client` for that session (toast + a line in Preferences); the first launch after an
upgrade from v0.1.x copies the default session's `IndexedDB`, `Local Storage` and `WebStorage` into
`lol-client` once and leaves the originals as a backup. Every step is logged to
`<userData>/logs/client-data.log`.

## How the OWUI coupling works (the whole contract)

We touch Open WebUI **only** through its public surface (invariant #4): env vars, plus the four
user‑settings API writes (and the auth token/settings reads they need) listed at the end.
`configBridge.buildSidecarEnv()` is the env side, and the supervisor adds five at each launch (`sidecar.ts`:
`HF_HUB_OFFLINE=1` when the hub is out of reach, `PYTHONUTF8`, `PYTHONIOENCODING`, `PYTHONNOUSERSITE` (the bundle's own
packages only), and `CORS_ALLOW_ORIGIN`, so only Open WebUI's own page may call its API):

- **Connection** — `OPENAI_API_BASE_URL` (+ a key) point OWUI at the farm's OpenAI‑compatible endpoint.
  `ENABLE_OLLAMA_API=false` so OWUI never talks to Ollama directly.
- **Env stays authoritative** — `ENABLE_PERSISTENT_CONFIG=false`. OWUI's `OPENAI_*` are PersistentConfig
  (env seeds only the first boot, then the DB wins). Turning persistence off means **repointing the farm
  is just a sidecar restart with a new env** — no OWUI edits, no stale persisted URL winning (M1).
- **Data locality** — `DATA_DIR` → a user‑chosen local folder; a stable `WEBUI_SECRET_KEY`. The vectors are
  always stored there. **Document search on the farm:** a folder that met a farm offering a contract this client
  knows (`EMBEDDING_CONTRACTS`, written once to `DATA_DIR/lol-embedding.json`) gets `RAG_EMBEDDING_ENGINE=openai`,
  `RAG_EMBEDDING_MODEL=embeddinggemma-2`, `RAG_OPENAI_API_BASE_URL=<embed.url>/v1` with its key, the query and
  content prefixes, batches of 32, 2 at a time and a 300 s timeout. The text of each piece of a document (and of
  each search) goes to the farm, which keeps nothing, and the vectors come back. On a farm without it, such a folder
  gets `RAG_OPENAI_API_BASE_URL=http://127.0.0.1:0/v1` (key `sk-lol-none`), so an upload fails at once and two
  models never mix in one folder. A folder that never met one keeps Open WebUI's in‑process MiniLM
  (`RAG_EMBEDDING_ENGINE` unset). With the farm's OCR, an uploaded file's bytes go to the farm too (below).
- **Kiosk + privacy** — `WEBUI_AUTH=false` (single‑user, auto‑admin); telemetry fully off;
  `ENABLE_VERSION_UPDATE_CHECK=false` (the app's own updater is the single source of update truth).
- **Adaptive document answers** — `RAG_FULL_CONTEXT=true` when the farm's per-slot context ≥ 24576 (or
  unknown), else top-k retrieval with `RAG_TOP_K=8`; plus `ENABLE_LOCAL_WEB_FETCH=true` and
  `ENABLE_RETRIEVAL_QUERY_GENERATION=false`.
- **Boot + closed LAN** — `RAG_EMBEDDING_MODEL_AUTO_UPDATE=false`: OWUI no longer asks huggingface.co for MiniLM's
  latest revision at every boot, a request with no timeout that cost 21 s a boot where the site is silently blocked.
  `HF_HUB_OFFLINE=1` once MiniLM (in the HF hub cache) and faster-whisper base (under
  `DATA_DIR/cache/whisper/models`, where the pinned OWUI puts it) are both whole on disk (whisper alone for a folder
  on the farm's document search; `hfModelState`: the snapshot
  `refs/main` names, every file the loader reads, no dangling link); until then `HF_HUB_ETAG_TIMEOUT=2`. For a folder
  still on MiniLM (never one on the farm's document search): before each start `sidecar.ts` repairs a half or damaged
  MiniLM (`repairMiniLm`: the hub's file list and dangling links, then the snapshots only if it is still half; never
  the blobs), and while MiniLM is not on disk it asks huggingface.co once
  (a 3 s HEAD through Electron's `net.fetch`, so the system proxy applies; no probe behind an env proxy). No answer
  → that launch alone gets `HF_HUB_OFFLINE=1`: the chat opens in ~12 s, and a toast says document uploads need one
  start online.
- **Model preselection + capabilities** — `DEFAULT_MODELS` (the farm's advertised default) and
  `DEFAULT_MODEL_METADATA` (vision on; `web_search` when the farm hosts SearXNG).
- **Farm plugins ride the beacon** — when the farm advertises them: web search (`ENABLE_WEB_SEARCH`, 5
  results, `fetch_url` cut at 12000 characters; `WEB_SEARCH_ENGINE=external` → this app's main at
  `127.0.0.1:41995/web/search` while the MCP listener is up, else `SEARXNG_QUERY_URL` with `SEARXNG_LANGUAGE=auto`),
  neural voice (`AUDIO_TTS_*` → Kokoro), document OCR (`CONTENT_EXTRACTION_ENGINE=external` +
  `EXTERNAL_DOCUMENT_LOADER_URL/_API_KEY`: an uploaded file's bytes go to the farm for their text), document search
  (Data locality, above) and speech to text. Speech to text goes to the farm when it advertises one with a key
  (`AUDIO_STT_ENGINE=openai` → `<stt.url>/v1`, its key and model: each recording of OWUI's microphone and Call mode
  is written down there and dropped, and OWUI keeps its own copy in `DATA_DIR/cache/audio`); otherwise it stays local
  (`AUDIO_STT_ENGINE=''` → faster‑whisper, `WHISPER_MODEL=base`). The plugin keys of a farm with a password come
  from `GET /lol/plugin-keys` with that password, never from the beacon.
- **Keeping the farm's slot for the user (TTFT)** — OWUI runs *extra* LLM calls around a chat, against
  the same farm endpoint. A farm has **few inference slots** — 2 per box on the default Ollama engine
  (`ollama.numParallel`), 1 on `llama-server` (`llamacpp.parallel`) — so anything in flight makes the
  user's own completion queue behind it. Since
  v0.1.31 we set `ENABLE_FOLLOW_UP_GENERATION=false` and `ENABLE_TAGS_GENERATION=false` (both
  default-ON upstream and fired after *every* response — exactly while the user types the next one),
  and pin `ENABLE_AUTOCOMPLETE_GENERATION=false` so a pin bump can't silently enable per-keystroke
  completions. Title generation stays ON: once per chat, and it's what names chats in the sidebar.
- **Task calls without thinking** — `TASK_MODEL_PARAMS={"chat_template_kwargs":{"enable_thinking":false},"think":false,"max_tokens":1000}`:
  title and web-search-query generation answer without thinking (OWUI 0.11 copies it onto those requests; 0.10.x
  ignores it). Chats are untouched.
- **The Computer as a tool server** — `TOOL_SERVER_CONNECTIONS` (type `mcp`, `http://127.0.0.1:41995/mcp`, the
  per-install bearer) while the Computer's MCP listener holds its port. It is set once at boot, before the first
  spawn, so it never makes a repoint restart OWUI. The same setting carries ComfyQ, *Apps on this computer* (not
  released yet), and Blender, Twinmotion and Unreal Editor while switched on. While the farm's ComfyQ plugin is on,
  Open WebUI's image generation and editing also point at this listener, and their pictures go to ComfyQ's machines.
- **Branding kept** — we never set `WEBUI_NAME`, so OWUI keeps its own name/branding (invariant #2).
- **Four non‑env exceptions**, all written from the authed webview through OWUI's own supported
  **user‑settings API** (`POST /api/v1/users/user/settings/update`) because none has a working env:
  1. **Web search back to off** — web search is off by default; the globe button turns it on for a
     chat. Clients up to v0.2.7 set `ui.webSearch='always'` once per profile (marked
     `ui.lolWebSearchSeeded`); `unseedWebSearch` switches that back to `null` (what OWUI's own toggle
     writes) **once**, only on a profile carrying that marker whose value is still `'always'`, and
     marks it `ui.lolWebSearchUnseeded` so a person who later picks "always" keeps it. Why off
     (2026‑10‑05): with it on, a chat cost ~2.5× the GPU work and got 1 of 4 fresh facts right.
     Web search v2 (2026‑10‑06: the client's `/web/search` and the date line) costs about the same
     as off (2.33 vs 2.4 generations per message) and got 17/18 fresh facts; it stays off until a
     check with a whole class searching from one school network.
  2. **The opt‑in Blender tools' selection for new chats** — `ui.tools` gets `server:lol-blender`, and loses it when
     the switch is off (`app.js` `seedBlenderToolServer`). Since v0.2.22 (BLENDER_TOOLS_ENV_PLAN, 2026-11-27) the
     server itself reaches OWUI by env, a second `TOOL_SERVER_CONNECTIONS` entry beside the Computer's (above;
     [owui-contract.md](../docs/context/owui-contract.md)), because Open WebUI 0.13.4 drops a person's own tool
     servers. The entry clients up to v0.2.21 wrote in `ui.toolServers`, with its `direct_server:<idx>` selection, is
     removed once, and a higher `direct_server:<n>` shifts down by one, so a user's own tool servers keep pointing at
     the right entries.
  3. **The date line** — without it the model believes it is 2025 (it searches for "2025" and calls a
     2026 fact "the future"). `seedDateLine` writes `ui.system` = `Today is {{CURRENT_WEEKDAY}}
     {{CURRENT_DATE}}.` once per profile, only when the person's system prompt is empty, and marks
     `ui.lolDateLineSeeded` either way, so a prompt they wrote or later emptied is never touched. OWUI
     fills both variables at each message (chat requests only; title generation never sees it). No env:
     `DEFAULT_MODEL_PARAMS.system` never reaches a farm model's messages, and 0.11's
     `DEFAULT_INTERFACE_SETTINGS` is missing from 0.10 and comes back when a person empties it.
  4. **The apps' tool selected for new chats** — `selectAppsDoor` adds `server:mcp:lol-apps` to
     `ui.tools` or takes it out, marked `ui.lolAppsDoor`, written only when that changes, so a person who takes the tool
     out of their selection keeps it out.

## Launch time (why OWUI boots once)

Until v0.1.31 a cold launch booted OWUI **twice**: the boot started the sidecar before the first
beacon arrived (so model / SearXNG / TTS / OCR were all `null`), then the first beacon differed from
what we booted with and forced a repoint — which is a full sidecar restart. What fixed it:

- the **farm context is persisted** alongside `lastEndpoint` (`lastFarmModel` / `lastFarmSearxng` /
  `lastFarmTts` / `lastFarmExtract` / `lastFarmEmbed` / `lastFarmStt` / `lastFarmCtxPerSlot` / `lastFarmComfyq` / `lastFarmKey`) and seeds the boot, so an
  unchanged farm *confirms* what we started with instead of contradicting it. The auto-connect and a
  pinned card go through the same `connectTo()`. There `farmSelect.ts` `connectPlan` decides two things
  apart: restart OWUI (the context differs from the one it runs) and save (the settings lack this context, password
  included). A boot that found its farm before OWUI started therefore saves it too; until 2026-10-07 it did not, and
  every later launch waited up to 4.5 s for discovery or booted OWUI twice;
- a page OWUI loaded while the farm was not answering lists no model until it is reloaded: `app.js`
  `reloadIfFarmBack` reloads it once when that farm answers (500 ms after the farm list, so a restart about to
  happen goes first);
- `chooseActive()` **stays with last session's farm** at cold boot while it's healthy — the
  load-scatter re-roll used to pick a different box on a multi-farm LAN, guaranteeing a repoint.
  Load-aware spreading still applies to first-ever connects and to failover.

Verifying a change here: watch for `[sidecar] spawning` in the console — a healthy cold launch prints
it **once**, with no `[sidecar] repoint` before it. A packaged client has no console: read
`<userData>/logs/boot.log` (each OWUI state with the seconds since launch — `starting`, `ready`, `restarting` with the
farm, `stopped` or an error; 1 MB, then `.1`). A healthy cold launch shows one `starting` and one `ready`. The
search-model repair and an offline start are not in it (console only).

## Choosing a farm

The pill's popover (**Servers on your network**) lists every farm found. **Clicking a card pins it**:
the client uses that farm whenever it is healthy. The **Automatic — least busy farm** row above the
cards removes the pin. Without a pin the client stays on the farm it is using while it works, picks
last session's farm on a cold boot, and otherwise the least busy healthy farm (coordinators first; load
= clients/slots, else GPU%; ties within 15 points picked at random). The least-busy pick skips a
password-protected farm until its password was entered on its card and verified; entering it does not
pin it. A pinned, current or last-session farm is used anyway, and when a stored password stops working
(the operator rotated it) the client drops it and the card asks again. A farm restarting its proxy (502–504, after
Apply changes or an engine switch) says nothing about the password, and the client keeps it
(`farmSelect.ts` `passwordVerdict`).

Anything on the network can answer as a farm, so what it says is not taken on trust (2026-11-06):
- **Its addresses:** every plugin address keeps its port and path and takes the host the farm was reached at
  (`discovery.ts` `onHost`, in `getFarms`, the one door main and the renderer read). A beacon that crossed the network is
  filed under the address it came from.
- **Its id:** an id is public, so while a farm's host answers, another host repeating its id changes nothing.
- **Its password:** stays at the address it was typed for (`storedFarmKey`, `farmKeyHosts`); a farm that moved asks again.
- **Its load:** a farm this client trusts, the first it used or one a person clicked or typed a password for
  (`knownFarms`, id and address), comes before any stranger. A failover to a stranger goes back once a trusted farm is good.

What this does not do: a new client still takes the first farm it finds, and an open farm proves nothing about itself.

A farm seen under two names (its beacon and a hostname or second IP you added) keeps the address it
was first reached at while that address answers, so OWUI is not restarted every time the other name
answers.

## Run it (dev)

Prereqs: the OWUI sidecar venv exists (`sidecar/.venv` — see [`sidecar/`](../sidecar/)) and a farm is
running (`lol up` in [`farm/`](../farm/)), or set `LOL_ENDPOINT`.

```bash
cd shell
npm install
npm run dev          # tsc build + electron .
```

Useful env:
- `LOL_ENDPOINT=http://<farm-ip>:4000/v1` — pin the farm endpoint (overrides LAN discovery; while
  pinned, discovery is informational only).
- `LOL_SIDECAR_CMD=<path>` — override the sidecar executable (e.g. a different venv/binary).
- `LOL_SMOKE_SHOT=<png>` — boot, wait for OWUI, capture the window to a PNG, and quit (smoke test).
  With it: `LOL_SMOKE_WAIT=<ms>` (default 9000) after "ready", `LOL_SMOKE_CLICK=<element id>` (or
  `LOL_SMOKE_POPOVER=1` for the connection popover) before the capture, `LOL_SMOKE_RESIZE=<W>x<H>`,
  and `LOL_SMOKE_TIMEOUT=<ms>` (default 200000) to give up.
- `LOL_RELEASE_REPO=<owner/repo>` — where the sidecar tarball and chat-engine updates are fetched
  (default `b2renger/LlmOnLan`).
- `LOL_MCP_PYTHON=<python>` — the interpreter the Blender tools venv is built from.
- `LOL_FED_GROUP` / `LOL_FED_PORT` / `LOL_FED_HTTP_PORT` — the discovery multicast group, beacon port
  and `/lol/self` port (defaults `239.255.43.10` / `41998` / `41997`).

> **Gotcha:** if your environment has `ELECTRON_RUN_AS_NODE=1`, Electron runs as plain Node and the app
> errors with `Cannot read properties of undefined (reading 'setName')`. Unset it
> (`env -u ELECTRON_RUN_AS_NODE npm run dev`).

## Build

```bash
npm run build        # tsc → build/
npm run dist         # build + electron-builder installers
npm run release:patch|minor|major   # bump + tag + push → CI builds and publishes the release
```

Packaging + auto‑update (electron‑updater; installed apps update themselves from GitHub releases), the
data‑folder + connection Preferences, and LAN discovery are all shipped — see `updater.ts`,
`dataMigration.ts`, and `discovery.ts`.

## Test

Everyday gates, all dependency-free (Node ≥ 22), none of which starts the app or touches a farm
(`test/chat/README.md` has the details and the rules for a box that runs a live farm):

```bash
npm run test:unit                        # app.js: capacity helpers and the user-settings writes (test/unit.js)
npm run test:chat                        # THE gate: build, then chat-unit on Electron's own Node (test/on-electron.js,
                                         #   ELECTRON_NODE_TESTS_PLAN) and chat-lint on this machine's node; judge by the exit code
node test/chat-unit.js                   # LOL Vibe + Computer suites, and the compiled main process
                                         #   (chat/unit/shell-main.test.mjs — run `npm run build` first)
node test/chat-lint.js                   # static rules for renderer/chat/** (every string via t(), tokens only, …)
node test/chat-scope.js                  # the LOL Vibe phase's allowlist, not a gate today: it flags any farm, main or root change by design
node test/asar-probe.js                  # ES modules still load from a packed app.asar under the CSP
node test/chat-harness/run.js --slot N   # chat-only Electron over CDP against a NON-beaconing mock-farm.js
node test/chat-harness/run.js --real-farm # the same against a real scratch farm on slot 0's ports (test/chat/README.md)
```

### Legacy E2E (the real app, a spare box only)

`test/e2e.js` drives the **real** app over the Chrome DevTools Protocol against a fake farm — no GPU, no
dependencies (Node ≥ 22 for the global `WebSocket`). It needs a machine with **no LlmOnLan client
running** (single-instance lock, CDP port 9222) because the mock beacons. Three terminals from `shell/`:

```bash
npm install && npm run build                         # 0. REQUIRED — build/ is gitignored
LOL_MOCK_BEACON_OK=1 node test/mock-farm.js --coordinator   # 1. beacon + endpoint — only on a box with no LlmOnLan client running
LOL_ENDPOINT=http://127.0.0.1:4009/v1 npx electron . --remote-debugging-port=9222   # 2. the app
npm test                                             # 3. assertions (= node test/e2e.js)
```

`npm test` is only step 3 — it drives an app that must already be running. Skip steps 1–2 and it
retries for ~45 s, then fails with
`E2E FAIL: no CDP page target after 45s — is electron running with --remote-debugging-port=9222?`

It asserts the chain a user hits: farm discovered → `/v1/models` fetched (the renderer CSP must allow
the LAN call) → the farm's advertised default preselected → the LOL Vibe toggle opens the surface → a
reply streams to completion with its stats row, fast enough to prove the render path isn't throttling
the stream. (A still-visible connection overlay only prints a warning — the sidecar isn't needed for
these assertions.)

`LOL_ENDPOINT` pins the client to the mock: with real farms on the LAN, the cold-boot stickiness above
beats even a coordinator mock — by design.

Two ways it fails for reasons unrelated to your change: it asserts a **render floor of >150 tok/s**
(the mock streams ~330/s, so a heavily loaded machine can dip under it) and it requires
`reasoning_content` deltas to render. Re-run on an idle machine before believing a red result.
