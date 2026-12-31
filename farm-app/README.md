# LlmOnLan Farm — the self-installing farm app

A downloadable desktop app that turns a GPU box into a running LlmOnLan farm with
**zero terminal and zero prerequisites**. It installs its own Ollama + Python, fetches
the inference backend and the model weights, runs the [`lol`](../farm/) farm as a
managed process, and gives the operator the existing **admin panel** as its window.

It's the operator-facing sibling of the client [`shell/`](../shell/): same Electron /
electron-builder packaging recipe, but its process supervisor points at `lol up`
instead of the Open WebUI sidecar. **Updates are manual** (a notice + a Download
button), not auto-installed — see "Updates" below.

## What it does on first run

A setup wizard runs once (needs internet). **Its first screen looks at the computer and picks the model** (since
2026-12-30, not released yet; [FIRST_SETUP_PLAN](../docs/plans/FIRST_SETUP_PLAN.md)): the graphics card and its memory, the
computer's memory and the free disk in one line; the model that suits it, why, what there is to download and how long that
takes on this connection (measured on the first seconds of a model file, thrown away); **Install**; and *Choose another
model*, one honest line for each. Too little disk is said there, with Install greyed out. Nothing is installed before the button.

| Graphics memory | Model | Its download |
|---|---|---|
| 48 GB or more | Qwen4 35B (`qwen4:35b-a3b`) | 37 GB, and the reader's 8 |
| 24 to 47 GB | Gemma 4 26B (`gemma4:26b`) | 19 GB, and the reader's 8 |
| 12 to 23 GB | Gemma 4 12B (`gemma4:12b`) | 8 GB |
| less, or no NVIDIA card | Gemma 4 E4B (`gemma4:e4b`) | 6.6 GB |

**Where the panel can offer a stronger model next, the first choice is Gemma 4 E4B, whatever the card** (since 2026-12-31, not released yet): on an NVIDIA
Blackwell card (RTX 50, RTX PRO Blackwell, DGX Spark), and on Windows with an NVIDIA card and 64 GB of memory. About 10 GB in all, and the farm is
there; the panel then opens on [Get started](../farm/README.md#get-started-three-models). The other models stay under *Choose another model*.

A Mac and a DGX Spark share one memory between everything: two thirds of it count. The memory of an AMD or Intel card is
not read, so such a computer gets the last row, and can choose another. All four read pictures. The table and its
sentences are in one file, `farm/src/firstModel.js`. **An installed farm does not change**: a wizard run again (its
programs gone) shows the farm's own model first and keeps its settings.

After **Install**, a phase checklist + progress + a log:

| Phase | What happens | Where it lands |
|---|---|---|
| **Runtime** | Downloads a relocatable standalone **CPython 3.12** ([python-build-standalone](https://github.com/astral-sh/python-build-standalone) 20261201) + the **Ollama** binary (v0.40.21) for this OS/arch: the pins in `src/main/runtimeManager.ts`. After an app update, with the farm stopped, an installed farm's Ollama is swapped for the pinned one when it is older (`updateBundledOllama`, [OLLAMA_UPDATE_PLAN](../docs/plans/OLLAMA_UPDATE_PLAN.md); the PRO 6000's was 0.33.0 on 2026-12-04): the new one is unpacked beside the old, must say the pin's version, then serve the farm's models folder and list every model the old one listed, or the old one goes back (`farm.log` names a model it would lose); never to an older version. Before that check, in the farm's own models folder (`storage.dir`'s), a `manifests-v2` entry that names a missing blob while the model's `manifests/` entry is whole is moved to `<folder>-aside`, never deleted (`moveAsideStaleV2`: v0.40.21 reads that entry first and would skip the model). Its Python is swapped after an app update for a newer pin's build of the **same** CPython, while the farm is stopped, every farm venv checked on it or the old one put back (`updateBundledPython`, [RUNTIME_UPDATE_PLAN](../docs/plans/RUNTIME_UPDATE_PLAN.md)). A farm on another CPython (the PRO 6000's 3.12.14) keeps its own. The swap to 20261201 brings OpenSSL 3.5.10 (on Windows too: its build answers `OpenSSL 3.5.10`, 2026-12-03) and libffi 3.8.2; 20261124's brought expat 2.11.0 to Linux and macOS farms only (on Windows CPython builds its own, 2.9.0). | `userData/farm-runtime/{python,ollama}` |
| **Farm code** | Copies the bundled farm CLI to a **writable** location + writes `lol.config.json` (the chosen model as the default, a pinned admin token; `preinstall: []` when that model is the 12B or the E4B). | `userData/farm/` |
| **Model** | Pulls the chosen model, with one % bar over the whole of it and the time left (an app-owned Ollama, or the one already running at `ollama.hosts`): the model people use, and the one that reads scanned pages on Ollama. Until 2026-12-30 `gemma4:26b` on every computer (`gemma4:12b` before 2026-11-10). | Ollama's model store |
| **Services** | `lol install` builds the LiteLLM / SearXNG / OCR venvs and, on an NVIDIA GPU (Windows x64, DGX Spark), sets up **document search**: the llama.cpp build with its CUDA runtime (~0.6 GB) and EmbeddingGemma 2 (~0.6 GB). The llama.cpp engine's own model comes only if `llamacpp.enabled` (off by default). | `userData/farm/.venv` · `.searxng` · `.extract` · `.llamacpp` + `.models` (document search on an NVIDIA GPU; the engine's model when enabled) |
| **Reader model** | On a computer that got one of the two biggest models, the same step also pulls the `preinstall` model, `gemma4:12b` (~8 GB): it reads scanned pages beside vLLM (and beside llama.cpp while the Ollama default is the shipped one), never served. Until 2026-11-10 a Qwen3.8-27B staged for 12 GB cards (~8.6 GB). | Ollama's model store |
| **Launch** | Starts `lol up`, health-waits `http://127.0.0.1:41997/lol/self`. | — |

vLLM is not part of the first run. On a big NVIDIA GPU (an RTX PRO 6000, a DGX Spark, or a 32 GB card for Gemma 4
12B), the panel's **vLLM** section checks this computer and installs vLLM later (about 8 GB plus the model, about
45 minutes; on Windows inside WSL, which an administrator installs once). The card needs about 27 GB as the farm
ships (18 GB with document reading off); with document reading on, only Gemma 4 12B fits below about 36 GB.

Every phase is **idempotent + resumable** — a Retry after a failure only redoes
what's missing. On the 2nd+ launch it skips the wizard and goes straight to the
running screen (and auto-starts the farm).

> **The first run is big: from about 9 GB (no card) to about 48 GB (a card of 48 GB or more), and the first screen says how
> much for this computer** ([breakdown](../docs/GETTING_STARTED.md#first-run-download-both-routes)). The start screen narrates
> what `lol up` is doing — step lines ("Starting LiteLLM …") and live download
> progress ("llama.cpp: model weights — 43%") — so a working bootstrap is
> distinguishable from a hang. The supervisor waits as long as the farm keeps making
> progress and only errors after **5 silent minutes** (or 2 hours in all, `farmSupervisor.ts`). The screen then clears itself if the farm comes up later
> (`farm.log`, from Settings ▸ **Open data & logs folder**, shows whether it still works). **Restart the farm**, the
> top bar's **Restart** (both say so since 2026-12-04) or the wizard's **Retry** at that moment kill the run, and a model file it was downloading (a
> `.gguf`) starts over from zero.
>
> An app **update** keeps the Ollama model `lol.config.json` names: a new default model
> reaches new installs only.

## Steady state

The window IS the farm's admin panel — `http://127.0.0.1:41997/lol/admin` in a
`<webview>`, with the admin token auto-seeded into `localStorage` (via a webview
preload reading it from the URL hash) so it unlocks with no prompt. Thin app chrome
adds: a **status dot**, **Start/Stop** (Stop and Quit stop the farm with `lol down`, which also stops a vLLM the
farm runs: the window says "Stopping the farm…" until the GPU is free, and such a farm takes about 2 minutes to
start again), a **privacy line** (private vs. the shared
LAN endpoint), and **Settings** (share compute, theme, launch-at-login, update
notifications + **Check for updates**, the **panel access token** (Copy — to drive the
panel from another computer's browser: with Share compute on, open
`http://<this computer's LAN address>:41997/lol/admin` there and paste it; a private farm binds the
panel to `127.0.0.1`), and **Open data & logs folder**) — the model
itself is run from the panel below.

## The model, its name, and capacity — in the panel, not in Settings

All of it lives in the window itself. The panel opens on **Get started** (three models, for a general use, for code, for speed; the
farm picks the engine; not released yet), then **By use**, the presets (one click sets the farm up for a kind of
session: Balanced, the default; Documents; LOL Vibe; Computer; **Review…** shows why and every change first), then
**Serving** (what serves, people at once, who is connected), then one section per engine (Ollama, llama.cpp, vLLM; Basalt on an NVIDIA Blackwell card; Strata on a Windows computer with an NVIDIA card, not released yet).
Each section holds everything about its engine (its models, its part of Model storage); every section but the
serving one ends with **Serve with …**, and the serving one holds **People and context** (people served at once,
the context window; on vLLM context per person and GPU memory for conversations). **Access** holds **Name chats
use** (llama.cpp, vLLM; on Ollama, each model row's Rename), **Free an idle seat after** and the farm password. One
**Apply changes** applies these and the serving section's people and context together, in one restart, and writes
them back to `lol.config.json` (Ollama's "people served at once" takes effect after a farm restart; on vLLM, Apply
says first whether vLLM restarts, about 2 minutes). The vLLM section also holds the check of this computer,
Install, its model list, Start and Stop, its log. Below Access, **Model storage** keeps all the farm's models in one
folder (**Browse…** picks it; **Move here** copies and checks them before anything is deleted:
[farm/README.md](../farm/README.md#where-the-models-are-on-disk-model-storage)), then Plugins, Clients and This box.

These used to be split between Settings and the panel, in two half-versions that could disagree: the
app re-applied its own stored values on every launch, so a rename done in the panel came back wrong
after the next restart. Settings now holds only what belongs to the *app* (share-with-network, theme,
launch-at-login, update notifications + Check for updates, the panel access token, logs folder).

**Naming.** This renames the served **id**, the name a chat binds to and LOL Vibe and the API ask for: on llama.cpp
and vLLM, *Access* ▸ **Name chats use**; on Ollama, each model row's **Rename** (`models[].alias`). The farm's
model list gives the default name, `assistant`, a display `name`, the model behind it (*Qwen3.6 35B-A3B · NVFP4*),
which Open WebUI's menu shows; a name given here shows as given (MODEL_NAMES_PLAN, since farm-v0.0.64; farm-v0.0.63
shows the model behind every name, *gemma4:26b* for a model renamed *tutor*). LOL Vibe's chip shows both. A name you
gave the model survives an engine switch and a fallback, so bound chats keep working; an unnamed
default is served under its raw id on Ollama (`gemma4:26b`) and under `llamacpp.alias` (`assistant`)
on llama.cpp, so name the model first if chats should survive a switch. The real checkpoint stays
visible to clients as the beacon's `underlying` field: only the label is friendly, not the truth.

> **Caveat:** it changes the model **id**, so chats a user started under the old name will ask them to
> re-select the model. New chats are unaffected. Pick the name once, early.
## Serving more than one person at a time

Out of the box the farm serves the model its first setup picked, on Ollama, **2 requests at a time** (`ollama.numParallel`,
applied after a farm restart). On llama.cpp the default is 1; its slots share one context pool
(`kvUnified`), so a person alone gets the whole window. Raise it in the panel: the serving engine's section ▸
*People and context* ▸ **People served at once** (or a preset). Past capacity, new generations get a clear "all
seats in use" until a seat has been idle for *Access* ▸ **Free an idle seat after** (15 min by default). On a big
NVIDIA GPU, vLLM serves far more: 48 people at 64k on an RTX PRO 6000, 8 on a DGX Spark (the panel's vLLM
section). Sizing table + budget:
[`farm/README.md`](../farm/README.md#multiple-users--capacity).

Every client shows how full each box is, so people can spread themselves across boxes without being
told to.

> A fresh install starts on **Automatic**: the farm measures the largest window this GPU holds and
> caches it. (It used to seed a fixed 64k — a figure measured on a 96 GB box, which spills to CPU and
> runs ~5x slower on 12 GB.) Pin a number in the panel only to trade window for something else.

## Private by default (share compute is opt-in)

Out of the box the farm is **fully private**: the proxy, discovery **and the plugins**
(web search, document OCR, document search, voice, Classify, speech to text, the message bus) bind
`127.0.0.1` only and the UDP beacon is off, so
**no other machine can reach or use it** — not by direct IP, not by subnet scan. You run
models for your own machine and nobody else spends your GPU.

Flip **Settings → Share compute with the network** to advertise as a compute box: the
farm rebinds to `0.0.0.0` + starts the beacon, so LlmOnLan clients on the LAN discover
and use it. Toggling restarts the farm (the bind address + beacon are read at boot); a vLLM the farm runs keeps
running through it.
The posture maps to the farm's own `proxy.host` + `beacon.enabled` config, so CLI
users get the same control by editing `lol.config.json`.

> Note: while private, your *own* other devices can't reach it either (it's localhost-
> only). "Share" opens it to everyone on the LAN. To limit who uses a shared farm, set a
> farm password (panel ▸ Access ▸ Farm password); clients prompt for it once.

## Why bundled Python + Ollama on PATH

- **Python is mandatory** — LiteLLM *is* the OpenAI-compatible proxy, and SearXNG +
  OCR are default-on; all three are Python. The app provides one **3.12** interpreter.
- The farm's `resolvePython()` honors **`$LOL_PYTHON`**, so the bundled interpreter is
  chosen deterministically (a stray system `py -3.12` can't win the venv builds).
- The bundled Ollama dir is prepended to `PATH`, so `lol install`'s `onPath('ollama')`
  check finds it and skips winget/brew/curl, and `lol up` spawns *that* Ollama (with
  the right concurrency + context env — the app seeds `ollama.contextLength` ("auto")
  once, at setup; the panel owns it afterwards).
- Before every farm start the app moves SearXNG / OCR off a taken 8888 / 8890 (e.g.
  JupyterLab on a DGX) by patching `websearch.port` / `ocr.port` in `lol.config.json`;
  clients follow automatically, since the port rides the beacon.
- The app passes its own version as `$LOL_FARM_VERSION`, so the farm advertises the
  release it runs (`lol fleet`, `/lol/self`) instead of `farm/package.json`'s 0.1.0.

The farm code writes its venvs + runtime state **inside its own dir**, so it's copied
to `userData/farm` (writable) rather than run from the read-only app resources.

## Develop

```bash
cd farm-app
npm install
npm run dev        # tsc → build/, then electron .
npm test           # tsc, then test/supervisor.test.js (lol down before the kill, keepEngine, the reap, the Linux autostart entry, what the farm copy and the installer leave out, the bundled Python's swap decision and which venvs it checks) and test/copytree.test.js (the update's copy over a held file, under Electron)
```

In dev the app copies the sibling `../farm` into its `userData/farm` at setup (so `farm/node_modules` must exist:
run `cd ../farm && npm install` once) and runs that copy. It copies again only when `farm-app/package.json`'s
version changes: after editing `../farm`, remove `farmCodeVersion` from `farm-settings.json` in the app's userData
folder (Settings ▸ **Open data & logs folder**), then start the app again. The wizard runs as in a packaged app: it
downloads its own Python and Ollama into `userData/farm-runtime`.

> **Gotcha:** if `electron .` errors with *"Electron failed to install correctly"* or a
> snapshot assertion, the binary postinstall was skipped — run
> `node node_modules/electron/install.js`. And this repo's dev shell sometimes exports
> `ELECTRON_RUN_AS_NODE=1` (which makes `electron .` run as plain Node) — unset it for a
> GUI run.

## Build + release

- `npm run pack` — unpacked build (`dist/`) for a quick local check.
- `npm run dist` — installers for the current OS.
- `npm run release:patch` (or `:minor`/`:major`) — bumps the version, tags
  **`farm-vX.Y.Z`**, pushes; [`.github/workflows/release-farm.yml`](../.github/workflows/release-farm.yml)
  builds Windows (x64) / macOS (arm64) / Linux arm64 (DGX) and publishes them to the
  repo's GitHub Releases as a **prerelease** (see "Updates").

## Updates (manual)

The farm shares its GitHub repo with the client, and electron-updater resolves updates
via GitHub's `/releases/latest` — so a farm release becoming "latest" would break the
**client's** auto-update (it'd find `farm.yml` instead of `latest.yml`), and vice-versa.
There's no clean one-repo fix (electron-updater parses the git tag as semver, so `farm-v*`
tags don't work on the prerelease path). So:

- Farm releases are published as **prereleases** → the client's `v*` release stays
  GitHub's "latest", keeping client auto-update working.
- The farm app does **not** auto-install. On launch (when **Notify me about updates** is
  on) and via **Settings → Check for updates** it reads the repo's releases feed (`releases.atom`, the 10 newest releases)
  for the newest `farm-v*` release, and asks the GitHub API only when none is there: the API allows 60 requests an hour to
  everything behind one public address, a school's whole network. If newer, it shows
  a notice and a **Download vX** button that opens the release page. The operator downloads
  the new installer. (electron-updater was removed — the app has no runtime deps.)

To restore true auto-update later, give the farm its **own releases repo** and re-add
electron-updater pointed at it (a small change).

## Platform notes

| Target | Status | Notes |
|---|---|---|
| **Windows + NVIDIA (x64)** | primary | bundled Ollama uses CUDA; per-user one-click NSIS. First download trips SmartScreen (unsigned). Ollama, llama.cpp, and vLLM inside WSL2 on a card of about 27 GB or more as the farm ships (18 GB with document reading off) — never an RTX 4070; a 4090 only with document reading off, a 4080 only with document reading and document search off. Basalt on a Blackwell card. |
| **macOS Apple Silicon (arm64)** | supported | ad-hoc signed (right-click → Open on first launch). The first screen counts two thirds of its memory: Gemma 4 12B from 18 GB, Gemma 4 26B from 36 GB, Qwen4 35B from 72 GB, Gemma 4 E4B below. Ollama only: no llama.cpp build for it, no vLLM. |
| **NVIDIA DGX Spark (linux arm64)** | supported | AppImage built on `ubuntu-24.04-arm`; Ollama, llama.cpp, vLLM (8 people at 64k on Qwen3.6) and Basalt. Launch at login starts the farm only when someone logs in to the desktop. Needs FUSE (`--appimage-extract-and-run` is the FUSE-free fallback). |
| **Linux x64** | no build | Run the `lol` CLI instead ([farm/README.md](../farm/README.md)): Ollama and vLLM; Basalt on a Blackwell card; llama.cpp only with a llama-server you build. |
