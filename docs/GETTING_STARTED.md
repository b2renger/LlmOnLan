# Getting started with LlmOnLan

LlmOnLan has **two pieces**:

- **The farm** — the `lol` CLI (or the Farm app) running on one or more **GPU boxes**. It serves the model(s) over the LAN — through **Ollama** by default (`gemma4:26b`, Gemma 4 26B, vision included, for GPUs of 24 GB and above), the opt-in **llama.cpp** speed engine, **vLLM** for many people at once on a big NVIDIA card (Windows with WSL, or Linux such as a DGX Spark; installed and run by the farm), or **Basalt** on an NVIDIA Blackwell card (an RTX PRO 6000, a DGX Spark; set up and run by the farm since farm-v0.0.66), all chosen in the farm's panel — hosts shared **web search**, **document OCR** and **document search** (and, opt-in, **neural voice**, **speech to text**, **Classify** and a **message bus** for the Computer), and **broadcasts itself** so clients find it automatically.
- **The client app** — a desktop app (bundled, unmodified Open WebUI) that people install on their laptops. It **auto-discovers the farm** on the same network — no URL, no config — and keeps all chat data on their own machine.

You set up the farm once per GPU box, and everyone else just installs the client app.

---

## 1. Set up a farm (on a GPU box) — pick a route

|  | **Route A — the Farm app** | **Route B — the `lol` CLI** |
|---|---|---|
| For | anyone; no terminal, no prerequisites | operators comfortable in a terminal |
| Gets you | a running farm + the admin panel in a window | the same farm, driven directly |
| **Required if you want to** | — | — (the Farm app's window is the admin panel: model, picker and capacity are all there) |

### First-run download (both routes)

| What | Size |
|---|---|
| The model everyone gets: documents, pictures and a little code (it also reads scanned pages). Route B: `gemma4:26b`, for GPUs of 24 GB and above. Route A: the one its first screen picks for the computer (since 2026-12-30, not released yet): `gemma4:e4b` 6.6 GB, `gemma4:12b` 8 GB, `gemma4:26b` 19 GB or `qwen4:35b-a3b` 37 GB | ~19 GB |
| `gemma4:12b` — the `preinstall` model that reads scanned pages beside vLLM (never offered to people). Route A leaves it out on a computer that gets the 12B or the E4B | ~8 GB |
| LiteLLM / SearXNG / OCR venvs | ~1 GB |
| *With an NVIDIA GPU (Windows x64, DGX Spark):* document search — llama.cpp's build (with its CUDA runtime) and EmbeddingGemma 2 | ~1.2 GB |
| **Total, one time** | **~28 GB (~29 GB with an NVIDIA GPU), 30–75 min** on a normal office line (the school's gave about 6 MB/s on 2026-11-10) |
| *Only if you enable the llama.cpp engine:* its `.gguf` weights (and its build + CUDA runtime, unless document search already brought them) | *+~10 GB, fetched at enable time* |
| *Only if you choose vLLM in the panel (Windows with WSL, or Linux such as a DGX Spark):* vLLM and its GPU libraries, then the model you pick | *~8 GB + the model, about 45 min, when you press Install vLLM* |

Everything is cached afterwards.

**Want to skip the ~8 GB reader?** `gemma4:12b` only reads scanned pages while vLLM (or llama.cpp, while the Ollama
default is the shipped one) serves; a farm that only ever serves Ollama reads them with its own model. Removing it means
scaffolding the config *before* installing, which only Route B can do (Route A leaves it out by itself where the chosen
model is the 12B or the E4B):

```bash
cd farm && npm install
node bin/lol.js init          # writes farm/lol.config.json
# edit it: "preinstall": []
./install.ps1                 # macOS/Linux: ./install.sh
```

### Route A — the Farm app (recommended)

Download the newest **`farm-v…`** build from **[the releases page](https://github.com/b2renger/LlmOnLan/releases)**.

> **Look past the top of the page.** Farm builds are published as **pre-releases**, so they are *not*
> the big "Latest" box — scroll to the newest entry tagged `farm-v…`.

- **Windows + NVIDIA** — `LlmOnLan-Farm-Setup-<version>.exe`
- **macOS Apple Silicon** (the wizard picks a model for its memory: Gemma 4 E4B, the 12B from 18 GB, the 26B from 36 GB, Qwen4 35B from 72 GB) — `LlmOnLan-Farm-<version>-arm64.dmg`
- **NVIDIA DGX Spark / Linux arm64** — `LlmOnLan-Farm-<version>-arm64.AppImage`
- **Linux x64** — no Farm app build: use Route B (the `lol` CLI).

Run it and follow the wizard; leave the window open — that *is* the farm. Full details:
[`farm-app/README.md`](../farm-app/README.md).

**The farm starts private**: only this computer can use it, and no laptop finds it. To serve the network, open
⚙ **Settings** ▸ **Share compute with the network** (the farm restarts by itself). Turn on **Launch at login**
there too, so the farm starts again when someone logs in after the computer restarts.

> **The first screen looks at the computer and says which model suits it, what there is to download and how long it takes
> here** (from about 9 GB with no card to about 48 GB on a card of 48 GB or more); press **Install**, or choose another model. The screen
> then narrates each step and shows download percentages. On a slow line the screen can say the farm stopped making
> progress while it is still downloading: wait (see [Known rough edges](#known-rough-edges-v1)). Pressing the
> wizard's **Retry**, **Start the farm** or the top bar's **Start** at that moment stops the farm's run, and a
> model download it was making can start over from zero.

Then jump to **[§4](#4-a-room-full-of-people-capacity--multiple-gpu-boxes)** if a group will use it —
the default (gemma4 on Ollama) serves **two people at a time** per box, and that number is a control
in the panel (the Ollama section ▸ **People served at once, per box**).

### Route B — the `lol` CLI

Clone the repo on the **GPU box** (client users install a prebuilt app — they don't clone anything):

```bash
git clone https://github.com/b2renger/LlmOnLan.git
cd LlmOnLan
```

#### Prerequisites (Route B)
- **[Node.js ≥ 20](https://nodejs.org)** (LTS).
- **[Python 3.10–3.13](https://python.org)** — for the LiteLLM proxy (3.9 is enough for it alone), the **default-on** web search and document OCR (these need 3.10+), and, if you enable it, voice (3.10–3.12 only). `lol install` will **not** install Python for you. On Windows, `py -3.12` works after installing Python.
- **[git](https://git-scm.com)** (you already used it to clone).
- **[Ollama](https://ollama.com)** and **LiteLLM** are installed **for you** by the next step — and the **llama.cpp** backend too, only if you enable it (on an NVIDIA box, document search brings llama.cpp's build anyway, see below).
- **GPU:** the shipped default model (Gemma 4 26B on Ollama) targets an **NVIDIA card with ≥ 24 GB VRAM**; the
  llama.cpp engine's shipped quant fits 12–16 GB cards (the table under *Serving a group*). The llama.cpp bootstrap is automatic on **Windows x64 + NVIDIA** and on the **DGX Spark** (linux-arm64 — our CI publishes the binary). Anywhere else the farm serves via **Ollama automatically** (no config edit needed); installing llama.cpp yourself and setting `llamacpp.binDir` re-enables the fast engine.

### Bootstrap (one command)

```powershell
cd farm
./install.ps1          # Windows  (macOS/Linux: ./install.sh)
```

This installs the CLI's Node deps, then runs `lol install`, which:
- installs **Ollama** (winget on Windows / brew on macOS / the official script on Linux),
- creates a local Python venv with **LiteLLM**,
- **pulls the Ollama models** in your config (`gemma4:26b` by default — the model everyone chats with — and `gemma4:12b`, which reads documents beside vLLM) — about 27 GB on first run,
- **fetches the llama.cpp backend** *only if you enabled it* (`llamacpp.enabled: true`) — the pinned
  `llama-server` build + CUDA runtime + `.gguf` weights — so the first `lol up` doesn't stall on it (on an
  NVIDIA box, document search below brings the build anyway),
- sets up **shared web search** (SearXNG) — **on by default**, so every client that connects can search the web with zero setup (off in each chat until the globe button turns it on),
- sets up **shared document OCR** — **on by default**: scanned PDFs and photographed documents become readable + searchable in every client's chat (a small torch-free Python service that reuses the vision model you already serve),
- sets up **document search** — **on when the computer has an NVIDIA GPU**: the farm turns the text of the laptops' documents into numbers Open WebUI can search, in any language (EmbeddingGemma 2 on llama.cpp, about 0.6 GB to download and 1.2 GB of GPU memory). The laptops keep what comes back; the farm keeps nothing.

So a fresh install already gives you a working farm with the model downloaded and web search + document OCR ready — no config editing required. (Neural **voice** is the one extra you opt into — see below — because its install is multi-GB.)

> Prefer the CLI directly? `node bin/lol.js install` does the same. `npm link` in `farm/` puts `lol` on your PATH so it's just `lol install`.

### Configure (optional: the panel does it once the farm runs)

The defaults already give you a working farm (model + web search). Change them in the farm panel (§5), not in a file: the engine (Ollama, llama.cpp, vLLM, or Basalt on an NVIDIA Blackwell card), the name chats use, people served at once, the context window, the password, the Ollama catalog and the plugins are all there, and the panel writes `farm/lol.config.json` for you (the plugin switches too: they are kept for the next start). The keys below are the developer reference, for what the panel does not have (ports, several Ollama hosts, coordinator mode); every key is in [`farm/README.md`](../farm/README.md#config--lolconfigjson):

```jsonc
{
  "name": "Studio Farm",                 // shown in the client
  "llamacpp": {                          // the OPT-IN speed engine (off by default —
    "enabled": true,                     //   the default farm serves gemma4:26b on Ollama)
    "alias": "assistant",                //   the name chats use (the menu shows the model itself)
    "model": "https://…/Qwen3.8-27B-GGUF/resolve/main/Qwen3.8-27B-UD-IQ2_S.gguf",
    "contextLength": "auto",             //   DEFAULT: the largest that fits this GPU (a number pins it); one pool shared by the slots below (kvUnified)
    "parallel": 1                        //   how many people it answers at once — see §4
  },
  "modelAlias": null,                    // stable id for the default OLLAMA model (used when
                                         //   llamacpp is disabled); swap the model underneath freely
  "models": [ { "id": "gemma4:26b", "default": true },          // the Ollama catalog — standby (not in the
              { "id": "qwen2.5-coder:14b", "alias": "coder" } ],  //   picker) while llamacpp serves; alias = role name
  "websearch": { "enabled": true, "port": 8888 },   // ON by default → every client can search the web
                                                    //   (set enabled:false to turn it off)
  "tts":       { "enabled": false, "port": 8880, "voice": "af_heart", "model": "kokoro" }, // set true to opt in
  "ocr":       { "enabled": true, "port": 8890 },   // ON by default → scanned docs/images readable on every client
  "embed":     { "enabled": "auto", "port": 8894 }, // document search: "auto" = on with an NVIDIA GPU
  "ollama":    { "hosts": ["http://127.0.0.1:11434"], "numParallel": 2, "keepAlive": "-1",
                 "contextLength": "auto" },         // window for the OLLAMA models — probed per box (a number pins it).
                                                    //   Measured: 65536 spills on a 12 GB card —
                                                    //   raise it on a big-VRAM box
  "coordinator": false                   // for multi-box: aggregate LAN peers behind one endpoint
}
```

**Web search and document OCR are on by default** on the farm, and **document search** too when it has an NVIDIA GPU (each chat still starts with web search off; the globe button turns it on) — turn any of them on or off in the panel's *Plugins* card (**Enable** / **Disable**); the farm keeps that choice, across restarts too. **Voice (TTS) is off by default** because its install is multi-GB; turn it on the same way. So are **Speech to text** (Open WebUI's microphone and Voice mode, and the Computer's Listen and Converse), **Classify**, the **Message bus**, **ComfyQ** and the **SVG tracer** (the Computer's Trace box; a Windows farm with vLLM installed; 6.7 GB at its first Enable). Turning on web search, voice, OCR, document search, Classify or speech to text when it is not installed yet installs it as a panel job: the bar at the top of the panel names each step and counts what it downloads, its row reads *installing*, and chats go on meanwhile. **Turn plugins on outside a lesson:** when web search, voice, OCR, document search or speech to text comes up, every laptop restarts its Open WebUI once (about 13 s), and a reply being written at that moment is cut off. See the full reference in [`farm/README.md`](../farm/README.md).

### Run it

```powershell
./run.ps1              # = `lol up`  (foreground; Ctrl-C stops)
```

On start, `lol up`:
1. ensures Ollama is up,
2. **prompts you to pick which installed Ollama model(s) to serve** (press Enter for the default; or `lol up --model gemma4:12b --no-pick` to skip the prompt),
3. if llama.cpp is the engine, starts **`llama-server`** (downloading the backend + weights if `lol install` didn't already); if vLLM is, keeps a vLLM already running with the same settings or starts it ("Starting vLLM" in the panel, about 2 minutes, once the farm is up); else sizes the Ollama context,
4. generates + runs the **LiteLLM proxy** that fronts the serving engine as one endpoint (behind the farm's seat gate),
5. if enabled, **installs (first run) and starts SearXNG + document OCR + Kokoro voice**; document search starts before step 3 when it is already downloaded (so the engine sizes its memory around it), else here,
6. starts the **discovery beacon** so clients find it.

> **First run of web search / voice installs them.** SearXNG is small. **Kokoro voice pulls a multi-GB PyTorch build** — expect a few minutes the first time (it auto-detects your GPU: 4070/4090/Blackwell all work, and it falls back to CPU). Everything is auxiliary — if an install fails, the farm still comes up without that feature.

### Verify

```bash
lol status     # Ollama + proxy + loaded model health
lol fleet      # every farm on the LAN (this box + peers): load, VRAM, model, search/voice
```

When it's up you'll see the OpenAI endpoint (`http://<box-ip>:4000/v1`) and, if enabled, the search/voice URLs.
Clients auto-select the farm's default model — `gemma4:26b` on the default Ollama engine (or its alias
if you set one); with llama.cpp enabled, `llamacpp.alias` (`assistant`) is the only model they see (one
engine at a time; the Ollama catalog is standby). Confirm what's actually served with
`curl http://<box-ip>:4000/v1/models`.

The banner also prints the **admin panel** URL — `http://<box-ip>:41997/lol/admin` — plus an access
**token** (regenerated each run; set a fixed one with `"admin": { "token": "…" }` in `lol.config.json`).
From any browser on the LAN, that panel is where the farm is run: a **preset** for the session, which
**engine** serves (Ollama, llama.cpp, vLLM, or Basalt on an NVIDIA Blackwell card, which the panel installs and starts
itself) and which model it loads, the **name chats use**, **how many people** it serves at once, the **context window**, the farm
**password**, the **Ollama catalog** (download / offer / delete), the folder that holds the models (**Model
storage**), the **plugins** (web search, OCR, document search, voice, speech to text, Classify, the message bus,
the SVG tracer, and **ComfyQ**: the network's ComfyQ machines, a machine on another subnet added by its
address in its row),
and who is **connected** right now. **Plan capacity ↗** (open without the token, at `/lol/capacity`) says which hardware and model serve how
many people. Everything except the Blender recommendation is kept for the next start (Ollama's people served
at once applies after a farm restart).

§5 walks through the common changes.
> **Firewall:** the first time the farm (and SearXNG/Kokoro) binds to the network, Windows may prompt to allow it — **allow it** so clients can reach it.

---

## 2. Install the client app (on each laptop)

### Option A — download the installer (for everyone)

Go to **[the latest release](https://github.com/b2renger/LlmOnLan/releases/latest)** and grab the small installer for your OS:

- **Windows** — `LlmOnLan-Setup-<version>-windows-x64.exe` (SmartScreen: **More info → Run anyway**).
- **macOS** — `LlmOnLan-<version>-mac-arm64.dmg` (Apple Silicon) or `…-mac-x64.dmg` (Intel, macOS 14+). First launch: **right-click → Open → Open** (unsigned-app bypass). On macOS 15 and later that may not be offered for an app that is not notarized: try to open it once, then **System Settings → Privacy & Security → Open Anyway** (an administrator's password).
- **Linux** — `LlmOnLan-<version>-linux-x86_64.AppImage` (or `-linux-arm64.AppImage`, e.g. a DGX Spark) → `chmod +x`; Ubuntu/Mint may need `sudo apt install libfuse2`.

On **first launch** the app downloads the chat engine (Open WebUI, about 0.8 GB, 1.1–1.3 GB on Linux, from GitHub) once. Then it **auto-discovers your farm** on the LAN and drops you into a chat. A farm with **document search** (farm-v0.0.44 and later; on by default with an NVIDIA GPU) indexes your documents, so nothing more is downloaded for them. On an older farm, Open WebUI's first start downloads its own search model instead (about 92 MB, from huggingface.co); if huggingface.co does not answer (no internet, or a network that blocks it), chat still opens, and a message says document uploads need one start with internet access: quit and reopen the app once the computer is online. It **auto-updates** itself from GitHub Releases after that.

### Option B — run from source (for developers)

```bash
cd shell
npm install
npm run dev            # builds + launches the app against the discovered farm
```

Two prerequisites the app will otherwise error on: the **OWUI sidecar venv** must exist
(`sidecar/.venv` — see [`sidecar/`](../sidecar/)), and `ELECTRON_RUN_AS_NODE` must be **unset**
(some shells export it, which makes Electron run as plain Node and die on `app.setName`). Pin a farm
with `LOL_ENDPOINT=http://<box-ip>:4000/v1` if discovery isn't available.

---

## 3. Using it

- **Model** — pick it in the model menu inside the message box, at the bottom right (Open WebUI 0.13; the top-left
  dropdown before it). It's preselected for you: everyone lands on the farm's
  model. The menu shows the real model and its checkpoint (*Qwen3.6 35B-A3B · NVFP4*, say; farm-v0.0.68 and later),
  while its id is the name the operator chose in the farm panel (`gemma4:26b` by default on Ollama, `assistant` on
  llama.cpp and vLLM). That id is stable, so the operator can swap the checkpoint underneath without breaking your
  existing chats.
- **The tabs** — the switch at the top picks **LOL Chat** (Open WebUI: documents, RAG, web search, voice,
  history), **LOL Motion** (a film as a list of shots, since v0.2.34), **LOL Vibe** (a fast chat straight to the farm; no documents — and its **IDE**, below),
  **LOL Computer** (boxes wired into small programs: data, pictures, the microphone and webcam, sound, boards and
  lights — [the tutorial](LOLCHAT_COMPUTER_TUTORIAL.md), and the Learn shelf inside it) or the **Docs**: 47 short tutorials with a picture, one a feature, which *Open in a window* puts beside the app. The app remembers your
  last choice. (Before v0.2.34 the first three read *Open WebUI · LOL Vibe · Computer*.)
- **The connection pill** (top bar) shows the farm and its free seats (`· 2/3 free`), and how many messages
  are queued at the model when the farm reports it (`· 12 waiting`: a new message waits its turn, so its first
  word is slow). Amber means wait — connecting, every seat busy, messages queued, the farm not responding, or
  a password needed; red means a problem: "problem on the server" is the farm's (tell the operator), "Error" is
  Open WebUI on this laptop (its screen has **Retry**). Click it for **Servers on your network**: one card per farm (seats, engine and model, plugins,
  **Manage this farm ↗** for the operator's panel), the password field of a protected farm, add‑by‑address
  and Rescan. **Clicking a card pins that farm**; the **Automatic — least busy farm** row above the cards
  lets the app choose again.
- **Web search** — if the farm hosts it, it's **off by default; the globe button turns it on for a chat** (in Open WebUI 0.11: **Integrations** under the message box ▸ **Web Search**). Then ask something current and it searches + cites pages.
  With it on, a message costs the farm about as much work as with it off, but the first word comes a few seconds
  later (a search takes about 2 s) and the model reads a few thousand more tokens of search results per chat. It
  stays off by default until it has been checked with a whole class searching from one school network. To have it
  on in every chat, pick **Always** in Open WebUI's own settings (Interface ▸ **Web Search in Chat**); the client
  keeps your choice. Clients up to v0.2.7 turned it on for every chat; the first launch of a newer one switches
  that back off once, and only if you had not changed it.
- **Today's date** — in Open WebUI, the model is told the date by your system prompt (Settings ▸ General ▸ **System Prompt**), which goes with every message; without it, it assumes an older year. If that prompt is empty, the first launch writes `Today is {{CURRENT_WEEKDAY}} {{CURRENT_DATE}}.` there, once; it is yours to edit or empty, and the app never touches it again. If you wrote your own prompt, add `{{CURRENT_DATE}}` to it.
- **Voice** — click the microphone to talk, or, while the message box is empty, the sound-wave button where **Send** is (**Voice mode**) for a spoken conversation (allow the microphone the first time). Where your words are written down depends on the farm. When its **Speech to text** plugin is on (the panel's *Plugins* card, off by default), each recording goes to the farm, is written down there and dropped; the farm keeps nothing. Otherwise Whisper runs **on your laptop** (its first use downloads the model, about 150 MB, from huggingface.co, so it needs internet access once). Open WebUI keeps its own copy of each recording in your data folder. Read-aloud uses the farm's **Kokoro** neural voice if it is on, otherwise your OS voices.
- **Documents** — attach a PDF or a photo of a document and ask about it. Scanned pages and images are OCR'd by the farm's vision model; on farms with a large context window (≥ 24k tokens per chat) answers read the whole document; on smaller ones, the 8 most relevant passages. On a farm with **document search**, the farm reads each document for search, in any language (ask in English about a French document), and your laptop keeps the result. The first time a laptop meets such a farm, its documents switch to that model for good, and the app says once how to bring older documents along: in Open WebUI, **Admin Panel ▸ Settings ▸ Documents ▸ Reindex** (next to "Reindex Knowledge and Memory Vectors"); a file attached straight to an older chat is simply attached again. After that, on a farm without document search, uploading a document fails (with a message saying why) rather than mixing two models, and chat works. On an older farm, before any switch, uploads need the search model on your laptop (about 92 MB, downloaded once at a start with internet access); until it is there, the app says so when it opens, and chat works without it.
- **Where your data lives** — everything sits in one folder on **your** machine (by default
  `…/LlmOnLan/owui-data` in your user app‑data; Preferences (⚙) ▸ **Data location** shows it and can move
  it): Open WebUI's chats, documents and RAG vectors; LOL Vibe's conversations and the Computer's graphs
  with the pictures, PDFs and sounds in them (in its `lol-client` subfolder — the app's own local
  database, so they don't appear in Open WebUI); and the files the Computer's File boxes write
  (`LOL Studio Projects`). Changing the folder restarts the app: **Move my data** carries all of it into
  an empty folder, **Start fresh** leaves the old folder as it was. A folder that already holds something is
  only offered as it is (**Use this folder**): a move there would write over what it holds, so your current
  data stays where it is. Updating from v0.1.x copies your LOL Vibe history
  into that folder once, on the first launch, and keeps the old copy in the app's user-data folder as a
  backup. With farm OCR on, an uploaded file's bytes go to the trusted‑LAN farm for text
  extraction; with document search, the document's text goes there to be turned into the numbers
  search uses, which come back to your laptop; with speech to text, each recording goes there to be written
  down. The farm keeps none of it.
- **Use it on a network you trust.** LlmOnLan finds farms on its own, and a farm cannot prove who it is. So on a network
  you do not trust, a device could answer as a farm, above all the first time a laptop looks for one. Once a laptop has
  used a farm, it stays with that one, its password stays at that address, and a farm's services are only ever reached
  at the farm's own address. If a farm's card asks for a password you already gave, check that its new address is right.
- **LOL Vibe** — reopens your last chat on launch. Each reply shows tok/s and time to first token.
  A message's icons (hover one to see what it does): **Regenerate**, **Regenerate with…** (**More creative** /
  **More precise**), **Edit**, **Fork from here**, **Delete from here**, **Keep in context** (always sent, even
  when older turns no longer fit); ◀ ▶ walk a reply's versions; **Continue** picks up a reply that was cut
  short. The chat header sets a **System prompt** for this chat. The meter beside **Send** shows how much of
  what the model can read at once this chat fills (click it for the details). On a full farm the reply waits
  for a seat (**Try now** / **Cancel**) instead of failing.
  Keys: **Esc** stops a reply (or cancels a seat wait), **↑** in an empty box edits your last
  message (**Ctrl+Enter**, or **Save & send**, sends it again), **Alt+← / Alt+→** walk the last reply's versions,
  **Ctrl+Shift+O** (⌘⇧O) starts a new chat. **LOL Vibe › Settings** holds Storage (space used, **Export
  all chats**, **Import chats…** — `.json` / `.lolchat.json`, new ids, up to 512 MB), the send‑cost gate
  (**Ask before sending more than N tokens**), **Tell me when a long reply is done**, and About; each
  chat's … menu exports Markdown or `.lolchat.json`.
- **LOL Vibe's IDE** — a chat's **Project** button ties it to a project folder: a coding agent (DeepSeek Harness,
  thinking with the farm's model) writes and edits the files as you ask, and the panel shows the **Preview**, the
  **Code**, the **Changes** and the **History** (go back to any version). A project can be shared read-only on the
  LAN, or pushed to GitHub. The agent is a one-time ~120 MB install from the panel; it only touches files inside its
  project. **Ctrl+1** opens or closes the panel. To build from a picture, paste or drop a screenshot, a Figma export
  or a picture of a scene in the chat; to show what to change, press **Annotate** on the Preview and draw on the page
  (both need a model that sees pictures; since v0.2.23). See [LOLVIBE_IDE_GUIDE.md](LOLVIBE_IDE_GUIDE.md).
- **The Computer's tool in Open WebUI** — turn on the **LlmOnLan Computer** tool for a chat (**Integrations ▸
  Tools**, under the message box). Then ask it to build or run a Computer graph, or to write a prompt for one of
  ComfyQ's image, video or audio workflows (it only writes the text: you paste it into ComfyQ;
  [how](LOLCHAT_COMPUTER_TUTORIAL.md#write-a-prompt-for-comfyq)). It works on this computer only.
- **Generate, in LOL Vibe** (since v0.2.31, on a farm whose **ComfyQ** plugin is on): turn on the
  **Generate** pill under the message box, then write anything: LOL Vibe lists the pictures, videos and sounds the
  network's ComfyQ machines make now. A model's number gives its guide (how to write the prompt, what to give and in
  which order; from LOL Vibe, text and pictures); the next message books a real job on that machine. While Generate is
  on, messages go to ComfyQ, not to the chat's model. The job waits its turn in ComfyQ's queue, never ahead of anyone's: LOL Vibe says how many are
  ahead, then the result comes back into the chat. The prompt, the attached pictures and the name *LlmOnLan* go to
  that machine, which keeps them with the result ([privacy](context/privacy.md)).
- **ComfyQ in Open WebUI** (since v0.2.31, on a farm whose **ComfyQ** plugin is on): turn on the
  **ComfyQ** tool for a chat (**Integrations ▸ Tools**, under the message box; only that one: the *LlmOnLan Computer*
  tool's ComfyQ tools only write prompts). Ask what ComfyQ can make, then for one of its models with your scene: the
  model reads that model's guide, writes the prompt and, when you ask, books a real job, telling you its place in the
  queue. It then waits for the result, 4 minutes at a time, and asks again while the job waits or runs. A picture or a
  sound appears in the chat; a video comes as a link that opens in your browser from this computer (kept in the data
  folder's `comfyq-results`). A picture you attach is not sent through this tool (Open WebUI gives a tool only what
  the model writes). To change a picture you attach, use Open WebUI's own **Image** switch instead (below; with both on, just ask: the
  model uses the switch by itself). The switch only changes pictures: to turn a picture of yours into 3D, open the
  ComfyQ machine's own page, `http://<machine>:5173` (the model gives you its address); for a video's first frame, that page or LOL
  Vibe's **Generate**.
- **A picture edited in Open WebUI** (since v0.2.31, on a farm whose **ComfyQ** plugin is on): the **+** beside the
  message box ▸ switch on **Image** (it stays on for that chat), attach a picture and ask for the change (*"make the
  sky a sunset, keep everything else"*). Open WebUI sends it to ComfyQ's picture-edit model through LlmOnLan, and the
  edited picture comes back in the answer after its turn in ComfyQ's queue. Without a picture, the same switch makes a
  new one from your words. The picture and your request go through the farm, which keeps nothing, to the ComfyQ
  machine that edits it ([privacy](context/privacy.md)).
- **Home Assistant** — Preferences (⚙) ▸ **Home Assistant**: type the address, paste a long-lived token, then
  **Link**. With the **LlmOnLan Computer** tool on, a chat can then read your home. Commands are a dry run until
  you click **Allow commands…**, which lists the devices and lasts until the app closes. **Leave web search off in
  a chat that uses your home**: a web page could steer the model into sending what it read to a web address.
  Works best with a model that calls tools well (Qwen). See [HOME_ASSISTANT.md](HOME_ASSISTANT.md).
- **Closing the window quits** — the app asks "Quit LlmOnLan?" first, then stops the chat engine; your seat on
  the farm frees once it has been idle a while. Reopening takes about 12 seconds while Open WebUI starts again
  (about 30 the first time after the computer restarts). If it is much slower, send the operator `boot.log` from
  the app's logs folder (Windows: `%APPDATA%\LlmOnLan\logs`; macOS: `~/Library/Application Support/LlmOnLan/logs`;
  Linux: `~/.config/LlmOnLan/logs`): it lists each step of the start with the seconds since launch.
- **Usage report** — Preferences (⚙) ▸ **Usage report** ▸ **Save a usage report…** saves counts of how the app was
  used (never what you wrote) to a file you can give the operator.
- **Updates** — the app updates itself (Preferences (⚙) ▸ Startup & updates). The chat engine is separate:
  Preferences (⚙) ▸ About ▸ **Check for chat‑engine update** downloads a newer Open WebUI, applied on the next
  launch (**Restart to apply**).
- **No login, by design** — the chat surface is single‑user with authentication off, because the data is
  already local and per‑machine. Anyone who can use the laptop can read its chats: on a **shared**
  machine, use separate OS accounts.

---

## Control Blender from the chat (opt-in)

The assistant can drive **Blender running on your own machine** (create objects, run scripts, inspect the
scene). This is **opt-in, off by default**: turn it on in Preferences (⚙) ▸ **Creative apps** ▸ check
**Blender tools**, and the client configures everything else automatically — it runs a local helper and
registers it with Open WebUI for you. (A farm admin can also **recommend** it to the whole fleet from the
admin panel; clients that never made an explicit choice then enable it automatically.)

**In Blender (your side, once):**
1. Use **Blender 5.1 or later**. Install Blender Lab's **MCP** extension from its page,
   <https://www.blender.org/lab/mcp-server/>. Drag its install button into Blender **twice**: once for the **Blender
   Lab repository**, once for the extension.
   - *Get Extensions* alone does not find it on a fresh Blender, since it is not on extensions.blender.org (checked on
     Blender 5.1.2, 2026-11-30).
   - Since 2026-11-28 LlmOnLan speaks to this extension, Blender's own. It no longer speaks to the community
     BlenderMCP add-on; turn that one off if you had it.
2. In the same Preferences, *System ▸ Network*: turn on **Allow Online Access**. The extension asks for it, and its
   server then starts by itself each time Blender opens (*Auto Start*, on by default).
3. In the chat, ask something like *“add a red cube and a sun lamp.”*

**Notes:**
- **Enabling Blender tools the first time** installs a small local helper (~1 min, needs internet); after that it's instant.
- It only works while **Blender is open with the MCP extension's server running** — otherwise the tools are listed but a call returns a "can't reach Blender" message.
- **Port:** the extension talks on a socket port (default **9876**, in its preferences). If yours is different, set the same value in Preferences (⚙) ▸ **Creative apps** ▸ **Blender port** — a mismatch here is the usual cause of "could not connect."
- **Test connection** (Preferences (⚙) ▸ Creative apps) checks both hops at once: the local helper, and **what answers** on the port: *Blender's MCP extension ✓*, the community add-on (turn it off), something else, or nothing (install the extension, allow online access, or fix the port).
- **Kept out of the chat:** the extension's tools that run a hidden Blender in the background.
- **Screenshots:** the model can ask for a picture of your Blender window (or one of its areas) to see what it did. The picture goes to the farm's model with your request, as a picture you attach would; Open WebUI keeps it with the chat in your data folder, and the farm keeps nothing. A full window is about 0.8 MB, sent again with each later message of that chat. It needs a model that sees pictures (Qwen3.6 does).
- Use a model that's **good at tool calling**. `gemma4:12b` made 95% correct tool calls in a test with 8 tools (2026-09-27, [results](research/agent-spike/RESULTS.md)); Blender's own tools were not measured. If results are hit-or-miss, ask the operator to serve a model that calls tools well (a Qwen, for example). OWUI defaults to **Native** tool calling; if the model chats but never calls a tool, try switching **Function Calling** to **Legacy** (Chat Controls → Advanced Params) — some models served via Ollama need the prompt-based path.
- **Privacy & safety:** the tool server runs on **localhost only** (never exposed to the LAN); Blender Lab's server sends nothing anywhere (its source read 2026-11-28). It can run arbitrary Python inside Blender, so treat it like any automation on your own scene.
- Changed your mind? Uncheck **Blender tools** in the same place — your explicit choice always wins over a farm recommendation.

## Unreal Editor and Twinmotion (opt-in)

Since client v0.2.31. In Preferences (⚙) ▸ **Creative apps**, check **Unreal Editor** (Unreal Engine 5.9 or later,
port 8000) or **Twinmotion** (port 8100), with that app open on your computer, then switch the tool on in the Open
WebUI chat. The text under each box in Preferences says what to set in the app. Its changes are real: save your work
first.

## The ArtCraft apps (opt-in)

*Since v0.2.33.* The chat can work in the creative apps of the **ArtCraft** suite that are installed on your
computer. No app opens on the screen: you see its work as pictures in the answer.

| Ask for | App | You get |
|---|---|---|
| a book cover, a crop, corrected colours, a title over a photo | PhotoCraft | PNG, JPEG, PSD |
| a logo, an icon, a plan to laser cut | VectorCraft | SVG, PDF |
| a leaflet, a poster, a booklet | DesignCraft | PDF |
| the screens of an app | FigCraft | PNG |
| an animated title | EffectCraft | MP4 |
| a short film from your clips and photos | FilmCraft | MP4 |
| a cartoon, a bouncing ball | AniCraft | GIF, MP4 |
| a plan to scale, with its dimensions | CADCraft | DXF, PDF |
| a recording cut and mixed | SoundCraft | WAV, MP3 |
| slides, a letter or a report, a budget | DeckCraft, WordCraft, GridCraft | PPTX, DOCX, XLSX, PDF |
| two PDFs joined, a page turned | PdfCraft | PDF |

1. Preferences (⚙) ▸ **Creative apps** ▸ switch the app on. **Test connection** starts it once and says its version. The apps you do
   not have are folded below, each with a link to its page.
2. In an Open WebUI chat, ask: *"Make a book cover from one of my photos, with the title* La mer *on it."* The tool, *Apps on this
   computer*, is already on in new chats (with **Let the chat suggest…** off, switch it on yourself: **+ ▸ Tools**).
3. **To use a file of yours, let the assistant ask for it:** the computer's file window opens, and the file you pick is copied into
   that chat's folder. A photo attached to the message does not reach the app: Open WebUI gives a tool only what the model writes.
4. The finished work comes as a link in the answer. **Open their folder** in Preferences shows every chat's files, in your data folder.

A simple job takes one to three minutes; a layout, a film or a drawing to scale, up to five. **Look at the result before you use it:** the model checks its
own work, and misses things; of four plans drawn in CADCraft, two had a wall or a door in the wrong place. What an app answers goes to the farm's model with your request. While **Let the chat suggest this
computer's apps** is on, the names of the creative apps installed here go to the farm's model with every message, so that the chat can
offer one ([privacy](context/privacy.md)).

## 4. A room full of people (capacity) & multiple GPU boxes

> ### Serving a group? Set the farm up first.
> **The quickest way: a preset.** The **Presets** card at the top of the panel (**By use** in the next release, under **Get started**) sets the farm up for a session in
> one go: **Balanced** (the farm as it ships), or **Documents**, **LOL Vibe** or **Computer**, each picked for this
> box from measurements, for the most people. **Review…** says why, what would change, what restarts and what must
> be downloaded first, and changes nothing. **Apply** (it reads *Apply Balanced*, *Apply Documents*, …) does it as one job, once any download is done. Anything stays
> yours to change by hand afterwards. Details: [farm/README.md ▸ By use](../farm/README.md#by-use-the-four-presets).
>
> By hand: out of the box the farm (gemma4 on Ollama) answers **two requests at a time**; raise it in the panel
> (the serving engine's section ▸ **People served at once**; on Ollama it applies after a farm restart). On llama.cpp the
> default is 1, and the slots share one context pool: a person alone gets the whole window. On a big NVIDIA
> card (an RTX PRO 6000, a DGX Spark), choose **vLLM** in the panel (**Serve with vLLM**): it serves many people at once (on a
> PRO 6000 24 at 128k, the default context per person, or 48 at 64k; 8 at 64k on a Spark; measured), and *Automatic*
> sets how many. See
> [farm/README.md ▸ vLLM, run by the farm](../farm/README.md#vllm-run-by-the-farm). When every seat is taken, a
> new question gets a clear "all seats in use" until someone has been idle 15 min (*Access* ▸ **Free an idle
> seat after**; 2 min suits a workshop). **Plan capacity ↗** at the top of the panel says which hardware and
> model serve how many people.

**How many people can one box serve at once?** As many requests as it has slots — `ollama.numParallel`
(2) per box on Ollama, `llamacpp.parallel` (1) on llama.cpp. With one slot, the second person's
question waits for the first answer to finish; throughput is fine, but their *time to first token* is
however long that answer takes.

**`parallel` is simultaneous *requests*, not people.** In a class, people read, type and think at
different moments, so a room of 12 rarely has more than a handful of answers generating at once —
`parallel: 4` serves a workshop far better than the number of students suggests. Someone who already
holds a seat waits for a free slot; a newcomer only gets "all seats in use" when every seat is held.

On the llama.cpp engine, shapes that fit (VRAM totals for the shipped quant):

| People in the room | Card | Setting | Uses |
|---|---|---|---|
| 1–2 | 12 GB | People served at once **2**, Context window **32k** | ~10.2 GB |
| 3–6 | 16 GB | People served at once **4**, Context window **64k** | ~12.6 GB |
| 6–12 | 24 GB+ | People served at once **8**, Context window **128k** | ~17.4 GB |
| 12+ | 24 GB+ | People served at once **8** **and a second GPU box** (see below), or vLLM on a big card — or accept short queues at busy moments | |

> **⚠ On a 12 GB card, document uploads and the chat model compete.** Those figures are the chat model
> alone. Document OCR is **on by default** and loads a *second* model — `gemma4:12b`, ~7.6 GB — onto the
> same GPU the moment someone uploads an image or a scanned PDF. On 12 GB the two do not fit, and the
> box tips into CPU offload: everything gets ~5–10× slower and stays that way (this is
> [§7 cause 2](#7-if-its-slow)). Pick one before the workshop:
>
> - **turn OCR off on this box** — the panel's *Plugins* card ▸ Document OCR ▸ **Disable** (no scanned-document reading until you **Enable** it again: the switch is kept across restarts);
> - **give OCR a smaller vision model** — not in the panel yet: a developer sets `ocr.model` ([`farm/README.md`](../farm/README.md));
> - **run OCR on a second box**;
> - **or use a ≥ 16 GB card**, where both fit comfortably.
>
> Full reference: [`farm/README.md` ▸ Multiple users & capacity](../farm/README.md#multiple-users--capacity).

On llama.cpp the slots **share one context pool** (`kvUnified`, the default): a person alone gets the
whole window, and under full contention each is guaranteed the context window ÷ people served at once. So
for a group, set **both** in the panel (the llama.cpp section ▸ **People served at once** and **Context window**,
then one **Apply changes**, at the end of *Access*): for example 2 people and 32k gives 2 busy people 16k each, which fits 12 GB.

…and check it still fits VRAM — the whole KV cache is allocated at load. Rough budget for the shipped
quant: ~7.8 GB of weights plus **~1.2 GB per 16k** of total `contextLength`, so 4 × 16k (`parallel: 4,
contextLength: 65536`) needs a **16 GB** card, and 8 × 16k needs 24 GB. Remember farm OCR loads a second
(vision) model on the same GPU when someone uploads a document. Then **measure instead of guessing**:

```bash
lol bench --users 8 --rounds 3     # first-token latency p50/p95 + tokens/s under real concurrency
```

There are **no accounts to manage**: every client is a single-user app that keeps its own chats and
documents locally, so "multi-user" here is purely a capacity question — how many people the box can
answer at once, which you set in the panel (the serving engine's section ▸ **People served at once**).

Both ends show how full a box is. The panel's **Clients** card reads *"N of M seats in use"* and lists
who is on (hostname, app version, idle time); each farm card in the desktop client shows the free
seats (and how many are connected, when that differs), in amber once every seat is taken. When every
seat is taken, a new question gets a clear "all seats in use" until someone has been idle 15 min — so
the next person can pick a different box. Full reference:
[`farm/README.md` ▸ Multiple users & capacity](../farm/README.md#multiple-users--capacity).

**More GPU boxes** — run the farm on each and clients spread across them automatically:

- **Simplest:** the Farm app on every GPU box, with Settings ▸ **Share compute with the network** on → each broadcasts itself; clients pick the **least-loaded** one. (Route B: `lol up` on each.)
- **One endpoint:** run `lol up --coordinator` on one box → it aggregates the others behind a single balanced endpoint that clients prefer.
- **One farm, many GPUs:** list every box in `ollama.hosts` on a single farm → LiteLLM load-balances the **Ollama** models across them. (`llama-server` is per-box: each farm runs its own.)

`lol fleet` shows the whole LAN, and one Ollama serves `numParallel` (default 2) generations per host.

---

## 5. Change the model, the name, or the capacity

All of this lives in **one place**: the farm panel. In the Farm app that is the main window; from any
other machine on the LAN it's `http://<box-ip>:41997/lol/admin` with the token the farm printed. The panel
applies each change itself, restarting only what it must (on vLLM it asks first), *and* remembers it across
restarts; only Ollama's people served at once waits for a farm restart.

In the next release, the panel opens on **Get started**: three models, General, Code and Fast, and the farm picks the engine that runs each on
this computer ([how it works](../farm/README.md#get-started-three-models)). Until then it opens on the **Presets** card ([§4](#4-a-room-full-of-people-capacity--multiple-gpu-boxes)): **Review…**
then **Apply** sets the farm up for a kind of session, and a setting changed by hand afterwards marks the card *changed*. Then a
**Serving** card that answers the two questions that used to need a config file:
what users' model is called, and which engine is behind it. Under it, **one section per engine** — Ollama,
llama.cpp, vLLM (and Basalt on an NVIDIA Blackwell card) — each opened and closed by its line, which says its state without opening it (*serving*,
*standby*, *not installed*, *cannot run on this computer* …); the serving one is open. Then **Access**: what every
engine shares (the name chats use, the idle seat, the farm password) and the one **Apply changes**. Then **Model
storage**, **Plugins**, **Clients** and **This box**.

**Put the models on another drive.** In *Model storage*, type a folder (or **Browse…** in the Farm app), then
press **Move here**. The farm copies its models there, checks every copy, switches, and only then deletes the old
copies. It keeps serving while it copies; at the switch, what uses the files stops for about a minute. An SSD is
best. On Windows, vLLM's models live in WSL's Linux disk, which
moves from the vLLM section. Details:
[farm/README.md ▸ Model storage](../farm/README.md#where-the-models-are-on-disk-model-storage).

**Rename the name chats use.** On llama.cpp or vLLM: *Access* ▸ **Name chats use** → type e.g. `Studio Assistant`
→ Apply changes. On Ollama: the **Rename** button on the model's row.
Because the name *is* the model id that clients request, renaming takes a few seconds and chats started
under the old name will ask their user to re-pick the model; new chats are unaffected.
**What Open WebUI shows:** from farm-v0.0.68, always the real model and its checkpoint (*Qwen3.6 35B-A3B · NVFP4*,
*gemma4:26b* for a model you named *tutor*; the owner's rule of 2026-12-18): the name you type is the one chats are
bound to. farm-v0.0.64 to 0.0.67 showed a typed name as you typed it, and the model only behind `assistant`. LOL
Vibe's chip has always shown the model.

**Name each model.** Every model in the *Ollama* section is offered under its **checkpoint name**
(e.g. `gemma4:26b`) until you press its **Rename** button — give each one whatever people should see
(`tutor`, `coder`, …); empty puts the checkpoint name back. Duplicates are refused (the name is the id
clients request).

**Swap the model everyone gets.** On the default Ollama engine: the *Ollama* section ▸ **Download a model**
if it is not there yet, then its **Make default** (the ★ one is what clients auto-select). On
llama.cpp, its section ▸ pick an entry and press **Use this** (before a switch it only chooses and downloads it;
**Serve with llama.cpp** then serves it). To serve something not in the list, paste a `.gguf` link into **Add a model** first — on
Hugging Face that is the file's *download* link (`…/resolve/main/….gguf`), not the page you were
reading. The first **Use this** on a new model downloads several GB and shows progress; afterwards it
is cached and switching back is quick. On llama.cpp the alias stays the same, so existing chats keep
working.

If the weights don't load, **the farm goes back to the model that was working** and says why. The two
usual causes:

- **`mmproj` must match the new model family** — it's the vision projector. A library entry carries the
  right one; for a hand-pasted URL, take it from the same repo as the weights or leave it empty for a
  text-only model.
- **MTP only works on `UD-Q2_K_XL`-or-above quants.** Below that Unsloth strips the head the feature
  needs and llama-server refuses to start. Picking a library entry handles this for you.
  See [the quant rule](../farm/README.md#backends--ollama-default-and-llamacpp).

**Switch engine.** Open the engine's section and press **Serve with …** at its end: **Ollama**, **llama.cpp** or
**vLLM** (on an NVIDIA Blackwell card a fourth, **Basalt**: **Set up Basalt**, then **Serve with Basalt**; *External
server* appears only when a developer set one up). Opening a section never switches. **One engine serves at a time**: llama.cpp serves its one
model as fast as the hardware can, for a few people; vLLM serves one model to many people at once on a big NVIDIA
card (Windows with WSL, or Linux such as a DGX Spark; opening its section checks this computer first, and the section
installs vLLM and its models, about 45 minutes the first time); Ollama serves its catalog, so people can choose
between several models. The others go **standby** — invisible to clients; in the panel their sections' lines say
*standby*. A name you gave the model (**Rename** / **Name chats use**) survives the
switch, so existing chats keep working; an unnamed default is served under its raw id on Ollama
(`gemma4:26b`) and under the engine's own name (`assistant`) on llama.cpp and vLLM, so name the model first if
chats should survive a switch. About a minute for Ollama or llama.cpp, about 2 minutes for vLLM (longer the very
first time). While it runs, every client shows the switch, *Switching to vLLM…* say, instead of an error.

**Context window.** On Ollama and llama.cpp, leave it on **Automatic** (the default): each box serves
the largest context it holds for the current model — on llama.cpp with the shipped Qwen quant a 12 GB
card lands around 36k, a 16 GB card near 78k, the Spark gets the model's full native window. On the
Ollama engine the farm *measures* instead of computing (it loads the model at 16k and at 32k, aims at
what the VRAM holds, verifies that with one more load — halving once if it spilled to system RAM —
and remembers the answer; e.g. gemma4:26b gets two people at about 48k on a 24 GB card and its native 262k on a 48 GB
one). Pick a
number only to trade context for more slots. On vLLM the row is **Context per person**, a number (128k by
default, at most what the model reads; a longer one fits fewer people), and there **People served at once** and
**GPU memory for conversations** are Automatic; **Plan capacity ↗** shows what each choice serves.

**Attachments follow the context.** Clients read the farm's per-chat window from the beacon: with
**24k or more** they inject attached documents *whole* (best answers); under that they fall back to
classic top-passages retrieval so a big attachment can never overflow the model and error out.
More context on the farm = better document answers on every client, automatically.

**Password-protect the farm.** *Access* ▸ **Farm password** → Apply. Every client then asks for
it once (with a 🔒 on the farm card) and remembers it. **Remove** (next to the field) takes it off. Details:
[`farm/README.md` ▸ Password-protecting a farm](../farm/README.md#password-protecting-a-farm).

**Serve more people at once.** The serving engine's section ▸ **People served at once** (on Ollama: per box, applied after
a farm restart). On llama.cpp the slots share one context pool; the panel shows the guaranteed share per
person. On vLLM, *Automatic* takes the number measured on this card, or what its memory holds; Apply asks first
when a change would restart vLLM (about 2 minutes without chat). On Basalt, set **People at once** and **Each
person's window** under *Settings* in the **Basalt** section, then **Apply**. Raise the context window alongside it if you need both — and check it still fits VRAM:
[`farm/README.md` ▸ Multiple users & capacity](../farm/README.md#multiple-users--capacity).

**Manage the Ollama catalog.** The *Ollama* section ▸ **Download a model** → an Ollama tag such as
`qwen2.5-coder:14b`. These serve (and appear in users’ pickers) **when Ollama is the selected
engine**; while llama.cpp or vLLM is the engine its line reads *standby*. **Delete** removes one from the box.
(Developers: the CLI path is in [`farm/README.md` ▸ Adding or changing models](../farm/README.md#adding-or-changing-models).)

> **Everything above is in the panel; you never need to edit a file.** From another computer, open
> `http://<box-ip>:41997/lol/admin` (with **Share compute** on) and paste the token from the Farm app's Settings
> (**Panel access token**). Developers: the panel writes `farm/lol.config.json`, documented key by key in
> [`farm/README.md`](../farm/README.md).

---

## 6. If a client can't find the farm

- **Farm app?** It is private until the operator turns on Settings ▸ **Share compute with the network**.
- **Same Wi-Fi/LAN?** Discovery is automatic. Give it a few seconds after the farm starts.
- **Managed / school Wi-Fi** often blocks broadcast. The client also **sweeps the subnet** for the farm, and you can **add it by address**: click the connection pill ▸ **Servers on your network** and add the farm's `<box-ip>` there, or use Preferences (⚙) ▸ **Connection**: type it in the *Add by address* field, then **Add**. (To check the laptop can reach it, open `http://<box-ip>:41997/lol/self` in a browser: a page of text about the farm means it answers.)
- **Different subnets** only work if the network routes between them — otherwise put the boxes and clients on one LAN — or set Preferences (⚙) ▸ Connection ▸ **Search range** to cover the farm's subnet (unicast crosses subnets that block broadcast).

---

## 7. If it's slow

Work down this list — the first two causes account for most reports.

1. **Several people at once, few slots** (Ollama default 2 per box, llama.cpp default 1): the rest
   queue, or get "all seats in use" once every seat is held. This looks exactly like "the model is
   slow" but the tokens/s of any single answer is normal. Fix: [§4](#4-a-room-full-of-people-capacity--multiple-gpu-boxes).
2. **The model spilled to the CPU.** If the weights + KV cache don't fit VRAM, llama.cpp runs part of
   the model on the CPU and throughput collapses (think 5–10× slower, and it never recovers on its own).
   Usual causes: the **Context window** raised too far, **People served at once** raised without checking
   VRAM, or a bigger model swapped in. Look at the panel's **This box** card: if VRAM is full and the GPU
   is *not* busy, that's the signature. Fix: lower the **Context window** (or set it back to Automatic), or pick a smaller model.
3. **Something else is on the GPU.** While vLLM or llama.cpp serves, farm OCR loads a *second* (vision) model on
   Ollama (usually `gemma4:12b`, which the install downloads) whenever someone uploads an image or scanned PDF (on Ollama it reads with the served model
   when that one sees pictures), and a browser or a game will take VRAM too. Watch it during
   a slow moment: `lol status` and the admin panel both show what's loaded.
4. **Web search is on in that chat.** It is off by default; the globe button turns it on for a chat,
   and then the model may search, read pages and search again before it answers, so the first word
   comes a few seconds later (about 2 s per search). If replies are slow to *start* but fast once they
   begin, turn the globe off and compare. (Clients up to v0.2.7 turned it on for every chat; a newer one switches that back off.)
5. **A big document is attached.** Whole-document mode sends the entire text with every message, so a
   long PDF makes every turn in that chat slower. Start a new chat when you're done with it.
6. **Measure it** rather than guessing — on the farm box:
   ```bash
   lol bench --users 4 --rounds 3     # first-token latency p50/p95 + tokens/s
   ```
   Compare a single-user run (`--users 1`) with a concurrent one: if single-user is fine and
   concurrent is not, it's cause 1; if both are slow, it's cause 2 or 3.

---

## Known rough edges (v1)

Four behaviors the v1 acceptance audit chose to ship **documented** rather than blocked on:

- **A very slow first install can show an error over a working farm.** The wizard gives up after
  5 silent minutes but keeps the bootstrap running; if it then finishes, the running screen is fine
  but the wizard's error stays. On a slow connection: wait it out or restart the app — clicking
  **Retry** there bounces a farm that may already be serving (~1–2 min of downtime).
- **After the operator changes the farm password**, already-connected clients keep a green pill while
  their chats fail, until each person re-enters the password on the farm's card (click the pill →
  the farm list). The app forgets the stale password by itself; it just can't know the new one.
- **A hiccuping farm can log a client out of its password** (the client treats "the farm answered
  but not OK" as "wrong password"). Re-entering the same password fixes it. Since v0.2.16, the answer a
  farm gives while it restarts its proxy (502–504: Apply changes, an engine switch, a model start) keeps the
  password.
- **One password per farm.** A fleet of separately-passworded farms means entering each box's
  password by hand, and a coordinator skips passworded peers. To keep automatic spreading on a
  passworded fleet, run it as ONE farm (all boxes in `ollama.hosts`, one password) or
  coordinator + open peers on a trusted LAN.

## Glossary

Terms that show up in the config and in this guide.

| Term | What it means here |
|---|---|
| **GGUF** | The single-file format the chat model ships in (`llamacpp.model` points at one). |
| **quant**(isation) | A compressed version of a model — smaller and faster, slightly less accurate. `UD-IQ2_XXS`, `UD-IQ2_S`, `UD-Q2_K_XL` etc. are Unsloth's quants of the same model, from smallest to largest. Which one you use decides both VRAM and whether `mtp` works. |
| **context window** (`contextLength`, `num_ctx`) | How much text the model can consider at once — your question, the conversation so far, and any attached document. Bigger = longer documents, more VRAM. |
| **KV cache** | The memory the model uses to hold that context while generating. It's allocated **in full when the model loads**, which is why the context window costs VRAM even on an idle farm. |
| **slot** (`parallel`) | One generation the server runs at a time. llama.cpp slots share one context pool by default (`kvUnified`). |
| **alias** | The model's id, the name a chat binds to and LOL Vibe and the API ask for (Open WebUI's menu always shows the real model, whatever the alias, since farm-v0.0.68). The default Ollama farm serves `gemma4:26b` with no alias (clients see the raw id); `assistant` is the default alias on llama.cpp and vLLM. It's a stable stand-in for the real checkpoint, so you can swap the model underneath without breaking chats. |
| **`mmproj`** | The "vision projector" file that lets a model read images. Must come from the same repo as the weights. |
| **`ngl`** | How many model layers go on the GPU. `999` = all of them; anything less spills to CPU and is dramatically slower. |
| **MTP** (`mtp`) | Speculative decoding — the model drafts several tokens then checks them, which is faster. Only works on quants that still carry the extra "head" it needs (`UD-Q2_K_XL` and above). |
| **TTFT** | Time to first token — how long you wait before the answer starts appearing. |
| **beacon** | The small UDP broadcast the farm sends so clients find it with no URL typed. |
| **coordinator** | A farm started with `--coordinator` that fronts the other farms on the LAN behind one endpoint clients prefer. |

---

For the design rationale, the full config reference, and the development history, see [`README.md`](../README.md), [`farm/README.md`](../farm/README.md) and [`docs/DEVLOG.md`](DEVLOG.md). Every other document is on the map, [`docs/README.md`](README.md); what a person must still check is in [`docs/HUMAN_TESTS.md`](HUMAN_TESTS.md), and the next work in [`docs/plans/README.md`](plans/README.md).
