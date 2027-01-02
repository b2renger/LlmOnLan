# Data flow and the privacy boundary

> Moved verbatim from CLAUDE.md on 2026-11-12 (the split into context modules). It describes `main` unless a line
> names a release or says *not released yet*. Keep it true: a change to the code it describes changes this file in the same commit.

## Data‑flow & privacy boundary

- **On the device, all under `DATA_DIR`:** every conversation, folder, prompt, document, and RAG vector
  (OWUI's); LOL Vibe's history (with, since 2026-11-18, a person's edits of a page from an answer, on that answer's
  record: owner, VIBE_PAGE_PLAN) and the Computer's graphs and media (the main window's session,
  `DATA_DIR/lol-client`); the Computer's File-box outputs (`DATA_DIR/LOL Studio Projects`); the coding agent's own log
  of each session (`DATA_DIR/lol-studio/dsh/sessions`: what it asked the farm and did, kept 30 days since 2026-11-21,
  plans ▸ Next 10; nothing reads one back); and, since 2026-11-12 (released in
  v0.2.18), the **usage counts** (`chat/core/usage.mjs`, in the same session's storage): per day, which surface was
  opened, how LOL Vibe's replies ended and their timings, the Computer's runs and the box types they used, numbers and
  names from fixed lists only, kept 30 days, counted for everyone from the update on, and **sent nowhere**: a person
  saves them as a file from Preferences ▸ Usage report and gives that file to whom they choose. The vectors are kept
  here; the farm's document search computes them (MiniLM on this computer for a folder that has not met it yet),
  and which model a folder uses is written in `DATA_DIR/lol-embedding.json`. Outside DATA_DIR, under userData, only app plumbing: settings, the downloaded engine,
  OWUI's webview token/caches, logs (`logs/boot.log`, `logs/client-data.log`, the Computer's opt-in recordings,
  `logs/owui.log`: Open WebUI's own output, all of each start, then only its warnings and errors, never a request
  line; 1 MB, then the old one as `.1`; since 2026-11-17, approved with OWUI_START_PLAN), and
  — after an upgrade from v0.1.x — the old LOL Vibe copy kept as a backup. Outside both, the machine's Hugging Face
  cache (`~/.cache/huggingface`, shared by every data folder) holds MiniLM, the old search model: no user content.
  The app repairs a half-downloaded copy there before the start of a folder still on it.
- **Over the network (all to the trusted‑LAN farm, which stores nothing; the client trusts its network, so use it on one you trust: a device that answers as a farm gets this list, above all a new client's first farm, but every address stays on the host the chat goes to, except the ComfyQ machines, whose addresses the farm gives, 2026-11-06 and 2026-12-30):** the chat context per
  completion (from OWUI, LOL Vibe, or a Computer Instruction — with an Image box's or a Preview's rendered pixels when wired);
  LOL Vibe: a marked screenshot of the person's own project page, sent with a request to the coding agent (the picture stays in
  the project's `refs/annotations/`, and the agent's copy of it stays in LlmOnLan's data folder on this computer for 30 days; the owner's yes 2026-11-27 16:04,
  VIBE_ANNOTATE_PLAN step 2, and 2026-12-31 12:23 for the words on the copy);
  LOL Vibe: a picture or an SVG a person puts in a chat tied to a project with Shift + drop, **Add to project's code**,
  or a picture chip's own menu (and an SVG dropped there), saved in the project's `refs/` and sent with a request to the
  coding agent when it reads it (the owner's yes 2026-12-01 09:05, PICTURE_TO_PAGE_PLAN steps 2–4; the way in changed
  2026-12-08, DROP_TO_MESSAGE_PLAN);
  LOL Vibe: a picture a person drops, pastes or picks in a LOL Vibe chat goes to the farm's model with that message
  (at most 4 pictures in one request, the newest; none for a model the farm says does not see pictures), and is kept in
  LOL Vibe's history on this computer, with the chat (`DATA_DIR/lol-client`; deleted with the chat; a chat's export
  carries it) — the owner's yes 2026-12-08 16:59, DROP_TO_MESSAGE_PLAN;
  LOL Vibe: in a chat tied to a project, that picture goes with the request to the coding agent, which sends it to the
  farm's model with each of that agent session's requests, and keeps it in its own store on this computer
  (`DATA_DIR/lol-studio/dsh/attachments`) for 30 days, as its session logs — the same yes;
  with the Blender tools on, a screenshot of the person's own Blender window or one of its areas, taken when the model
  calls that tool, goes to the farm's model as a picture in the next request (Open WebUI keeps its copy in DATA_DIR's
  `uploads` with the chat; the farm keeps nothing; no log holds its pixels) — the owner's yes 2026-11-27 16:04, once
  checked on a real Open WebUI 0.13.3 on 2026-11-28 (BLENDER_LAB_MCP_PLAN);
  with the Twinmotion tool on (Preferences, off by default), what Twinmotion's own tools answer (its scene's contents,
  an exported picture) goes to the farm's model in the next request (Open WebUI keeps it with the chat; the farm keeps
  nothing); Twinmotion's server is reached on this computer only — the owner's yes 2026-12-23 12:04 (TWINMOTION_MCP_PLAN);
  with the Unreal Editor tool on (Preferences, off by default), what the editor's tools answer (the level's actors and
  assets, a screenshot of the editor) goes to the farm's model in the next request (Open WebUI keeps it with the chat;
  the farm keeps nothing); the editor's server is reached on this computer only — the owner's yes 2026-12-23 12:33
  (UNREAL_MCP_PLAN);
  with a creative app's switch on (Preferences, off by default), what that app's tools answer (names, measures, a
  picture of the document) goes to the farm's model with the next request; Open WebUI keeps it with the chat; the farm
  keeps nothing. While "Let the chat suggest what this computer can do" is on (it is, by default), the names of this computer's
  creative apps and of LlmOnLan's own features, and whether each is switched on, go to the farm's model with each new chat (the
  owner's yes 2026-12-30 19:21, LEARN_AND_SUGGEST_PLAN step 1): they are in the words of the tool *Apps on this computer*, so with every message of a
  chat where that tool is on, and new chats have it on. A file reaches an app only when the
  person picks it in the file window; it is copied under `DATA_DIR/apps`, beside what the app makes, and stays there until
  the person deletes it. The names of the picked files, and which creative apps are switched on, go to the farm's model too;
  this computer's paths, which hold the person's name, are taken out of what the model reads — the owner's yes
  2026-12-29 20:22, and 2026-12-30 13:40 for the copies, the names and *which are switched on* (APPS_DOOR_PLAN; released
  in v0.2.33). The name and the description of a graph a person published, and the names of what goes in and what comes out, go to
  the farm's model with each message of a chat where the Computer's tool is on, and to LOL Vibe's agent when *Use the
  Computer* is on — the owner's yes 2026-12-29 20:22, and 2026-12-30 13:40 for the names and the agent
  (COMPUTER_BACKEND_PLAN step 2; released in v0.2.33);
  web‑search queries, only in a chat whose person turned web search on (off by default: the globe button), to the
  farm's SearXNG, which asks seven public engines from the farm's address (DuckDuckGo, Bing, Seznam, Mojeek, Qwant,
  Swisscows and Wikipedia: `farm/src/searxng.js` `keep_only`), so that chat's search words leave the LAN (the owner's
  yes 2026-12-03, review M3) — since web search v2 sent by this app's main, which then itself
  reads the top pages of each search (up to 6 GETs, to the public internet only, never the LAN; nothing kept),
  while a page the model picks is fetched by OWUI as before (main's page reads are for OWUI's native tool calling,
  its default; a chat set to Legacy function calling still has OWUI load the result pages itself); TTS requests when
  the farm hosts Kokoro (and a Computer Speak box's text, with the farm voice); a Computer Sound box's
  recording, only in **Listen** mode, to be written down by the farm's speech-to-text (never logged or
  kept), and — when the farm offers speech to text — every recording of Open WebUI's microphone button and Call
  mode, written down the same way (Open WebUI's own copy and transcript stay in `DATA_DIR/cache/audio`); and — with the default‑on farm OCR — an uploaded file's (or a Computer Document
  box's) raw bytes, for text **extraction** (nothing kept); with the farm's **document search**, the text of each
  piece of a document and of each search, turned into vectors that come back and are kept on this computer (the
  farm keeps no text and no vector, and its log holds token counts only); a Computer **Trace** box's picture, to be
  redrawn as an SVG by the farm's SVG tracer when the farm offers it (owner, 2026-12-02, SVG_TRACE_PLAN step 3: the farm
  keeps no picture and no SVG, and its log holds counts and seconds only); a Computer **Classify** box's items, question
  and options, to the farm's Classify (Laya on its CPU, or the farm's own vLLM when it serves Qwen3.6 or Qwen3.8; it
  never logs a request body, `farm/src/pysvc/classify_server.py`); presence heartbeats (`POST /lol/client-ping` every
  10 s: a random id made once per install and kept in the app's settings, hostname, platform, version, idle seconds;
  `shell/src/main/index.ts` `getClientId`). The last two lines: the owner's yes 2026-12-03 (review M3).
- While a film is made in LOL Motion, small pictures of the film go to the farm's model, which looks for faults in them. The farm keeps nothing of them. — the owner's yes
  2026-12-30 19:21 (LOL_MOTION_PLAN, question 5; since v0.2.37).
- Your pictures, clips and voice in a film: the names of your files go to the farm's model. The files do not, but it looks at small pictures of the shots, and your photos are seen in them. — the owner's yes
  2026-12-31 17:48 (so since v0.2.37).
- LOL Motion: when a person presses the button that corrects the shots of their film, the picture they marked, the words they wrote, the moment and the place of the mark, and the shot's sentence go to the farm's model. The words then stay with the shot, in the film's history, so they go with a Push. For a shot made by ComfyQ, the farm's model writes them again in English, and the ComfyQ machine gets that. The picture stays in the film's folder until the shot is corrected, and the agent's copy of it stays in LlmOnLan's data folder on this computer for 30 days. — the owner's yes
  2026-12-31 12:23 (FILM_CRAFT_PLAN step 1), these words 2026-12-31 17:48 (since v0.2.38).
- When you give a film a Blender file or a 3D model of yours, LlmOnLan draws the shot from a copy of it on this computer. The names of the things, groups and cameras in it, their sizes, what moves and when, how many lamps there are, whether there is a sky, and small pictures of the shot go to the farm's model. The file itself does not leave this computer. The film keeps its copy of your file, and the list of the names in it, on this computer until you delete them. Neither goes with a Push; the names a shot uses do, in that shot's program. LlmOnLan also remembers the file's name, but not where it is. — the owner's yes
  2026-12-31 14:40 (MOTION_APPS_PLAN step 3, way A) and 17:48 (MOTION_IDEAS_PLAN step 2), its first three sentences 2027-01-01 17:16, in place of two lines, the others 2026-12-31 17:48 (a Blender file since v0.2.38, a 3D model since v0.2.39; **not released yet**).
- When you give a film a table, LlmOnLan keeps it in its data folder on this computer and draws the charts here. The names of its columns, the kind of each and the number of rows go to the farm's model, which chooses the chart. The rows do not. If you share the film on the network, whoever opens it receives the figures its charts show. — the owner's yes
  2026-12-31 17:48 (MOTION_IDEAS_PLAN steps 3 and 4; since v0.2.39; **not released yet**).
- When you give LOL Vibe or LOL Computer a folder of documents, its Word, PowerPoint, Excel and PDF files go to the farm, which turns them into text and keeps nothing. The text stays in LlmOnLan's data folder on this computer until you forget the folder. The names of the files and of the folders inside yours, and the passages the model reads, go to the farm's model. — the owner's yes
  2027-01-01 (21:41) (EXPLORE_DOCUMENTS_PLAN steps 1 and 2; **not released yet**).
- When a box of LOL Computer looks in your folder, its answer can say what your documents say. Whoever can run that graph can get that answer: a person who opens its page on your network, a chat, or a program you connected. A web host you listed on the box can get it too. — the owner's yes
  2027-01-01 (21:59) (EXPLORE_DOCUMENTS_PLAN step 2; **not released yet**).
- When you switch on LOL Chat's notes and workspace in Documents, the agent of LOL Vibe or LOL Computer can read them. What it reads goes to the farm's model. It changes nothing in them. — the owner's yes
  2027-01-01 (21:59) (EXPLORE_DOCUMENTS_PLAN step 4; **not released yet**).
- With "Let the agent run its code" on (LOL Vibe, off by default, per project), a program the agent writes runs on the person's computer, in a closed window: it gets a copy of the project's text files, no network and nothing else of the disk; what it prints goes to the farm's model with the conversation. — the owner's yes
  2026-12-31 12:23 (VIBE_RUN_PLAN; since v0.2.37).
- The names, folders, sizes and dates of the files of a project go to the farm's model when LOL Vibe's or LOL Motion's agent lists them. The farm keeps nothing. — the owner's yes
  2026-12-31 15:53 (AGENT_COMMANDS_PLAN step 1; since v0.2.38).
- LOL Vibe's and LOL Motion's agent tells the farm's model where the project's folder is on this computer. That path can have the name of your account in it. The farm keeps nothing. — the owner's yes
  2027-01-01 (21:41). It has always been so; this page did not say it until then.
- With "Let the agent run commands" on (LOL Vibe, off by default, per project), the agent can ask to run a command on the person's computer. Nothing runs before the person says yes to that command. LlmOnLan keeps a command from changing files outside the project's folder and the temporary folders (on Windows, a file outside that also has a name in the project can still be changed), but it can read any file the person's account can read, and it can use the internet: a command that is allowed can send files anywhere. What it prints goes to the farm's model with the conversation; the farm keeps nothing, and the agent's copy stays in LlmOnLan's data folder on this computer for 30 days. The list of the commands stays on this computer. A command can also ask a program that is already open (Blender with its add-on, Docker, Open WebUI, LlmOnLan's own Computer), and what that program does is not kept inside the project. The files of a USB stick may not be protected either. — the owner's yes
  2026-12-31 15:53, its last two sentences 2027-01-01 17:16 (AGENT_COMMANDS_PLAN step 2; since v0.2.39, on Windows; **not released yet**).
- When you press **Ask** in the Docs, your question and the text of LlmOnLan's tutorials go to the farm's model, which finds the right one. The farm keeps nothing, and LlmOnLan does not keep the question. The search box of the Docs stays on this computer. — the owner's yes
  2027-01-01 17:16 (COMPUTER_USE_PLAN §1, step 3; since v0.2.39; **not released yet**).
- What you changed by hand in a project of LOL Vibe or LOL Motion is recorded in its history when you send the next message, so it goes with a Push. The long answers that the agent gets from its tools are kept whole on this computer until LlmOnLan closes. — the owner's yes
  2026-12-31 17:48 (since v0.2.38).
- A Watch box opens the camera only after a person presses Start on it. The pictures are analysed on this computer and are neither sent nor kept; only what is found (points, boxes, numbers) goes into the graph. What is found, never a picture, goes to the farm's model only if you wire the box into one that asks it, such as an Instruction: every ten seconds at most. — the owner's yes 2026-12-31 12:23 (COMPUTER_SENSES_PLAN), the last sentence 2026-12-31 17:48 (since v0.2.38).
- The first time a person presses Start on a Watch box for each kind of thing (a hand, a body, a face, objects), LlmOnLan downloads what it needs, 15 to 45 MB, and keeps it on this computer. It comes from LlmOnLan's own page on GitHub, and each file is checked. Nothing about the person or the pictures is sent. — the owner's yes 2026-12-31 12:23 (the same plan), these words 2026-12-31 17:48 (since v0.2.38).
- **To third parties a person names:** a Computer **Fetch** box's GET to the address typed in it (nothing
  from the graph is sent with it); an **Open data** box's GETs to data.gouv.fr for the dataset pasted in it; an **Agent** box's GETs, only to hosts a person listed on it; a **Send** box's message to the device typed in it, only once a person
  armed the outputs (a dry run otherwise); the **Home Assistant** a person linked (states and actions read when a model asks or a Computer Home box runs; a Home box also reads the home's forecasts, its calendar's events and the past values of its devices — and what a model read can leave with its other
  tools in the same chat, e.g. Open WebUI's `fetch_url` when a person turns web search on, so the docs say to leave it off there; a
  command only while a person allowed home commands). A board on this computer's USB cable (Send by USB, Receive) stays
  on this computer; the farm's message bus carries what a graph publishes (armed) to whoever subscribed on the
  LAN, and keeps nothing.
- **A ComfyQ machine, only when a person generates with it** (the owner's yes, 2026-12-21 12:22, for LOL Vibe's
  *Generate*; this wording, which adds Open WebUI's *ComfyQ* tool, the owner's yes, 2026-12-22 17:25: COMFYQ_PLAN steps
  2–4, since farm-v0.0.68 and client v0.2.31): when you generate with ComfyQ (LOL Vibe's *Generate* button, or the *ComfyQ* tool
  switched on in an Open WebUI chat, where the model writes the prompt and books the job when you ask), the prompt, the
  pictures you attach in LOL Vibe and the name *LlmOnLan* go, through the farm, which keeps nothing, to the ComfyQ machine
  chosen on this network. That machine keeps them with the result until its operator clears them, and its status shows
  the start of the prompt to this network while the job runs. The result is kept in the person's data folder (with the
  LOL Vibe chat; from Open WebUI, a sound in Open WebUI's data, a video in `comfyq-results`, a picture in both: in
  `comfyq-results` too since 2026-12-23, the owner's *"fix the picture now"*, so the answer shows it through a link the
  client's own listener serves on this computer only). **Open WebUI's *ComfyQ* tool since
  [COMFYQ_HANDOVER_PLAN](../plans/COMFYQ_HANDOVER_PLAN.md)** (the owner's yes, 2026-12-29 18:29; released in v0.2.33): the
  prompt, the job's choices and the name *LlmOnLan* go from this computer straight to a ComfyQ machine of this network,
  no longer through the farm, which only says where the machines are; that machine may pass the job to another ComfyQ
  machine that has the model. A picture is kept in the data folder and a sound in Open WebUI's data, as before; a video
  or a 3D file stays on the ComfyQ machine, and the answer links to it (anyone on this network who has the link can open
  it, until that machine's operator clears it). **A file for a card, and the results kept** (the owner's yes to this
  sentence, 2026-12-30 19:37, [COMFYQ_FROM_CHAT_PLAN](../plans/COMFYQ_FROM_CHAT_PLAN.md); after v0.2.34): when you ask Open WebUI's ComfyQ tool for a
  card that works from a file (3D from a picture, a video from a picture), a window of LlmOnLan asks you to pick that file;
  the file you pick goes from this computer straight to the ComfyQ machine that has the card, which keeps it with the
  result until its operator clears it. Nothing goes without a pick, and never under the file's own name (it is sent as
  `llmonlan.<extension>`). A sound or a video of up to 150 MB is fetched from the machine that made it and kept in
  `comfyq-results`, like a picture; a 3D file and a larger one stay a link. *Generate* and *Image* still go through the farm. **From Open WebUI's own *Image* switch** (the owner's yes,
  2026-12-23 14:21, [OWUI_IMAGE_EDIT_PLAN](../plans/OWUI_IMAGE_EDIT_PLAN.md), since v0.2.31): when you switch on
  *Image* in a chat and ask to change a picture you attached or one it made, that picture and your request go the same
  way: from Open WebUI to LlmOnLan on this computer, then through the farm, which keeps nothing, to the ComfyQ machine
  that edits it. The result is kept in Open WebUI's data on this computer, like any picture in a chat. A picture made
  from text through the same switch sends only your request. Finding the
  machines (COMFYQ_PLAN step 1, built) sends nothing about a person: the farm listens to their announcements and asks an
  address its operator added.
- When a shot of a film is made by ComfyQ, its sentence, its choices, the pictures of the film it starts from and the name LlmOnLan go to a ComfyQ machine of this network, once you book it (since v0.2.37), or the agent you asked does (since v0.2.38). While the job waits or runs, the start of what ComfyQ is told shows on its queue and to this network. — the owner's yes
  2026-12-30 16:19 (LOL_MOTION_PLAN, question 8), the dates and the last sentence 2026-12-31 17:48.
- When a shot of a film is made by a ComfyQ card, the words, the colours, the pictures and the table you give it, and the name LlmOnLan, go to a ComfyQ machine of this network once you press Book. That machine keeps them with the result until its operator clears them, and the start of the title shows on its queue and to this network. Do not send the names or marks of pupils. — the owner's yes
  2026-12-31 17:48 (MOTION_IDEAS_PLAN step 5; since v0.2.39; **not released yet**).
- **The farm's Basalt engine** (the owner's yes, 2026-12-16 13:56: *"I think the cached behind the farm is fair enough
  from our standpoint"*; [BASALT_2026-12-16](../research/BASALT_2026-12-16.md)).
  - **What it keeps:** Basalt's server holds each model's last 100 requests (the conversation as sent, the thinking,
    the answer, the tool calls; `serve/monitor.py`) **in memory only**, until it restarts or stops. Nothing goes to
    disk.
  - **The conditions that keep that store behind the farm,** which the farm sets every time it runs Basalt:
    - it listens on 127.0.0.1 only;
    - it uses an `api-key` that only the farm holds, which no client and no panel shows;
    - `totals-file` is `none` (no request counts on disk);
    - `debug` is off (no text in its log);
    - no `conversation-cache-dir` (no conversation on disk);
    - `image-remote-only` (since farm-v0.0.65, released 2026-12-17): every request is treated as
      another computer's, so a picture or a document must travel inside it (a `data:` URL), never as a path or a web
      address Basalt would read itself. LiteLLM forwards every request from this computer, and Basalt lets this
      computer's requests read any file it can. farm-v0.0.64 lacked it: a request to `/v1/responses` naming a file by
      its path had the model quote that file (a marker file of the session's, 2026-12-16 21:30). The live farm went
      back to vLLM at 21:32 until a build with the flag is installed.
    - The exposure: the PRO 6000 served Basalt from 17:58 to 21:32 on farm-v0.0.64. Its log holds no `/v1/responses`
      or `/v1/messages` call in that time but the session's three probes (21:32:00); 38 chat completions, the routes
      Open WebUI and LOL Vibe use, which send pictures inline (Open WebUI's `process_chat_payload`, LOL Vibe's
      `request.mjs`). No other farm runs Basalt: it takes an `external.basalt` block written by hand.
    - **farm-v0.0.64 must not serve Basalt:** with `vision` on, its picture and document routes open as well.
  - These are held by the farm's own command, the same at every start (`basalt.js` `basaltArgs`, its test in
    `farm/test/run.js`), and the key is in no snapshot a client receives and no panel line (tested).
  - Seen on 2026-12-16: Basalt listened on `127.0.0.1` only. The farm does not re-check its sockets at each start,
    and this computer's firewall is off.
  - Not checked yet: whether Basalt itself opens any connection outward while it serves.
  - **Upstream:** Basalt's PR #1622 (`--private`, *"the request monitor records nothing"*) would remove the store; the
    farm passes it once a release has it.
- **The farm's Strata engine, and the Farm app's first screen** (since farm-v0.0.73; the first sentence, the owner's yes 2026-12-31 14:40; the second, the owner's yes 2026-12-31 12:23, its programs and models 2027-01-01 21:59, since farm-v0.0.75):
  - "**The farm's Strata engine** (a few people, who share its speed): it listens on this computer only, keeps no conversation on the disk and sends nothing out
    (its updater is off, and its way out leads nowhere). A picture is written on the farm computer's disk while it is read, then deleted;
    what the model made of it (numbers, not the picture) stays there for the last 64 pictures, until Strata stops or starts again."
  - "The panel's **Set up Strata** (the operator's click): Strata's programs from GitHub (its own, and one engine for each model) and the models the operator picks from
    Hugging Face, each at a fixed version and checked. **Get started**'s *Apply* (the operator's click) makes the same downloads: Basalt or Strata from GitHub, the model from
    Hugging Face or from Ollama's registry. The Farm app's first screen reads at most 64 MB of the model's file from Ollama's registry when it opens, to say
    how long the download takes."
- **Beyond the farm (no user content):** GitHub, for the app update check and the chat-engine (sidecar)
  download/update check, and the IDE's coding-agent runtime when a person clicks Install; huggingface.co, until
  MiniLM and whisper-base are cached (then `HF_HUB_OFFLINE=1`): Open WebUI's downloads and, while MiniLM is not on
  disk, one HEAD from this app's main before each Open WebUI start (3 s, through the system proxy, none behind an env
  proxy; nothing about the person) to decide whether that launch starts offline; PyPI, when the Blender tools are first
  turned on (by a person in Preferences, or by a farm that recommends them to a client whose person never chose): PyPI
  gives only mcpo, and what the two need to run (pip installs them, and upgrades itself, in `<userData>/mcp-tools`);
  blender-mcp comes inside the app. The coding agent itself talks only to the farm's
  `/v1` (a command the person allows can reach anything) (its cloud, web and telemetry rows are off; checked with a netstat watch, 2026-09-28) — and, with **Use the
  Computer** on, to the Computer's MCP server on 127.0.0.1 (this machine). **The panel's Set up Basalt** (a Blackwell
  farm, the operator's click; since farm-v0.0.66, BASALT_SPARK_PLAN): Basalt's release from GitHub, its nine Python
  packages from PyPI, and a Qwen4 pack from Hugging Face, each at a pinned version and checked; nothing about a person.
  **The farm's Ollama** pulls models from
  ollama.com when the operator picks one; its cloud features (remote models, web search through ollama.com), on by
  default in Ollama, are off for every Ollama the farm or the Farm app starts (`OLLAMA_NO_CLOUD=1`, 2026-11-14; before,
  they were on but never asked for: no farm model names a cloud one). Open WebUI 0.13.3 with the client's env opened no
  connection but the farm's, from its start through a chat and an upload (2026-11-14).
- **The IDE's publishing, only on a person's click:** **Push** sends a project's committed files to the https git
  server a person typed (GitHub or a LAN Gitea), with a token kept encrypted by the OS (`safeStorage`,
  `<userData>/git-tokens.json`, never handed back to the page); **Pull** brings that server's commits here
  (fast-forward only, local work committed first). **Share on the LAN** serves one project read-only to the LAN
  until it is turned off or the app closes: its files, never its hidden files and folders (`.git`, `.env`) except `.gitignore`, a link
  leading out of it, or its `refs/` folder (the pictures a person pasted for the coding agent and the marked
  screenshots, which only the Preview on this computer shows; review 2026-12-03 M2, the owner's yes the same day). A
  project's history (`.git`, isomorphic-git) stays in its folder in
  DATA_DIR.
- **Open WebUI's own *Share* button** can open openwebui.com, where a person may publish a chat by their own choice (this line,
  the Home box's and blender-mcp's: the owner's yes 2026-12-30 13:40; they say what was already so).
- A Watch box opens the camera only after a person presses Start on it. The pictures are analysed on this computer and are neither sent nor kept; only what is found (points, boxes, numbers) goes into the graph.
- **Never sent anywhere:** a document's text for indexing to anyone but the farm in use (its document search, on the host the chat goes
  to: an advertised address cannot point elsewhere, `discovery.ts` `onHost`), a Computer Sound box's recording unless its Listen switch is on, and telemetry
  (off).
- **Planned, not built: a person's own documents in Microsoft 365 or Google** (owner, 2026-11-05,
  [docs/plans/CLOUD_SOURCES_PLAN.md](../../docs/plans/CLOUD_SOURCES_PLAN.md)): LlmOnLan may read them client side only, when
  that person asks, with their own account and the rights their IT set, or from a folder a sync app keeps; nothing of it
  on the farm. When it is built, its lines go in this section.

If a feature would move *stored* data off the device or persist anything server‑side, it breaks the
promise — flag it.
