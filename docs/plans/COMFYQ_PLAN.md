# ComfyQ: finding its machines on the network, and generating from the chat

**Status: asked by the owner, 2026-12-21** (the chat, 11:19, in [DECISIONS](../sessions/DECISIONS.md)): *"start working
on discovering comfyQ machines on the network … a toggle activable in the ui and in the farm backend to allow us to
generate with comfyQ. When the user activates the tool and ask to generate, the model should list the models served by
comfyQ. When the user chooses a model, we should answer with a small text explaining the basics and the prompt guides;
and tell the user what it needs to provide and in which order. Then the user can attach files and write the prompt to
start the generation."* **Step 1 is built on `main` (2026-12-21; the panel's field for an added address 2026-12-22).**
**Steps 2 and 3 wait for the owner's answers at the end**: one of them is a line of `privacy.md`.

[ComfyQ](https://github.com/b2renger/ComfyQ) is the owner's own tool: a queue in front of ComfyUI, one server per
machine, with a library of ready workflows (pictures, video, sound, 3D). It runs on the school's network beside the
farms. Everything below stays on that network: nothing here reaches a cloud service.

## What ComfyQ offers, read in its code and on the network (2026-12-21)

ComfyQ at commit `94fd022` (the checkout on the development computer), and four machines heard from that computer in
twelve seconds of listening:

- **It announces itself.** Every ComfyQ server sends a JSON status every 5 s by UDP to the group `239.255.42.99`, port
  `41999`, and as a broadcast (`server/federation/beacon.js`). The same status answers `GET /federation/self` on its
  port 3000, with no password. Heard today: two machines in *student* mode (the one that takes bookings) serving five
  models between them, and two in *admin* mode (set-up; no bookings).
- **The status names what a person needs:** the machine's name and addresses, its mode, whether it is locked by a
  password, and `servedWorkflows`: each model it serves now, with a plain title (*"Make a picture, slower but finer"*),
  a summary, its kind (picture, picture edit, video, sound…), whether it is busy and how long a run takes.
- **Each model describes itself.** `GET /workflows/<id>` gives its description and its **prompt guides** (a label, a
  link, a tip: *"medium first, then the scene, the light, the camera…"*). `GET /workflows/<id>/parameters` gives its
  inputs **in order**, each with a label, a type (text, picture, video, sound, number, choice), whether it is
  required, and a default. Read today for two models: a prompt alone for the first; a picture then a prompt for the
  second; six optional settings after.
- **A file is sent with `POST /upload`** (150 MB at most; a picture 30 MB and 2048 × 2048).
- **A job is booked over Socket.IO only** (`register_user`, then `book_job` with an acknowledgement). There is no
  HTTP route to book one. Its progress comes on the same socket, or from `GET /jobs/<id>`; its results from
  `/images/…`, `/media/…` or `/download/…`.
- **What a ComfyQ machine keeps, and shows:** the job (the name given, the prompt, the settings, the uploaded files,
  the results) in its own database and folders, with no automatic deletion; and **its status, sent to the whole
  network every 5 s, carries the name and the first 160 characters of the prompt of each job waiting or running**.
- **Its password,** when one is set, gives a token that the booking, the upload and the socket ask for. None is set
  on the four machines heard.

## Steps

1. **The farm finds ComfyQ machines** (the owner's *"start working on discovering"*). A plugin of the farm, **off by
   default**, with its toggle in the panel beside the others:
   - it listens on ComfyQ's group and port (it never sends there), and asks `GET /federation/self` of an address
     added by hand, for a machine on another part of the network (announcements do not cross the school's two
     subnets; a direct request does);
   - it keeps the machines in memory (stale after 30 s, dropped after 120 s, ComfyQ's own values), and nothing on disk;
   - the panel lists them: name, open for bookings or not, the models served;
   - the farm's own status (`/lol/self`) says ComfyQ is on and how many machines and models are open, so a client
     can show its toggle. The list itself goes to a client with step 2, when one reads it.
   - **What it sends:** a request with no content to a machine that announced itself or that the operator named.
     Nothing about a person. **What it takes in is not trusted:** any device can send a datagram, so the status is
     read with size limits and a strict shape, and a bad one is dropped (the lesson of review 2026-12-21's first
     finding). One runnable check: a stand-in ComfyQ on loopback, a malformed datagram, a machine going stale.
   - **Built 2026-12-21** (`farm/src/comfyq.js`, its own process as the message bus; five tests in the farm's suite;
     run for real from the development computer: four machines listed in 8 s, two open with five models).
     **The panel's field for an added address, built 2026-12-22 (night n° 43):** Add and Remove in the ComfyQ row,
     each address checked (`hostsFrom`: what it keeps, the next start parses), kept in `comfyq.hosts`, handed to the
     running process over its channel and asked at once (no restart, so no booking under way loses its machine); used
     in a scratch farm's panel in headless Edge against the real network (two machines heard, one added by its
     address *answers*, one that does not exist *no answer yet*, a URL refused with its sentence and left in the
     field, the addresses read again at the next start). The run inside a farm: done (a scratch farm on the real
     network, 2026-12-21 evening and this night). **Nothing left of step 1.**
   **M.** Farm.
2. **Built on `main`, 2026-12-21 (the farm's two routes, LOL Vibe's pill and replies):** the farm's
   `GET /lol/comfyq` and `GET /lol/comfyq/guide` (open and read-only like `/lol/self`, as ComfyQ's own lists are;
   only machines its plugin listed, ComfyQ's workflow paths, 4 s and 256 KiB, read strictly, every failure answered
   in the handler). LOL Vibe's **Generate** pill (shown when the farm counts ComfyQ models open now): with it on, a
   message is answered by the app from ComfyQ's data, not by the chat's model (a local reply, no seat): the models
   numbered by kind; a number gives that model's guide. Another machine's words are escaped (no link, picture,
   formatting or bare address); a guide's link only when it is https. **Walked in the client's window** (the harness
   scenario `k44-comfyq-generate`, a stand-in farm and ComfyQ in `shell/test/mock`): it found that a Generate reply,
   a `local` reply, was drawn as a plain note (the list and guide showed their markdown as text); it is now marked
   `markdown` and drawn as a body, still never sent to the model as history. The six real models' guides went through
   the farm's reader. **On the real network** (2026-12-21 17:20, the owner's yes for one test job): the harness's
   `r3-comfyq-real` (reading only unless `LOL_COMFYQ_BOOK=<machine>/<model>`) listed the network's six models on three
   machines, read a guide, and booked one job on AN-A6000's *Make a picture, slower but finer* with a prompt that says
   it is a test: *booked, next in line*; the model ran 17:21–17:22 (the farm's list showed it busy). The scenario then
   failed on its own check of the queue's words (it knew *N job(s) ahead*, not *next in line*; fixed), so the result
   coming back into the chat was not watched on a real machine (it was on the stand-in). The client already had, since v0.2.15,
   two tools of the Computer's MCP server for Open WebUI (`comfyq_models`, `comfyq_prompt_guide`), from a bundled
   snapshot of ComfyQ's workflows: those help write a prompt and never reach a machine; Generate reads what the
   machines serve now. The first wording follows.
   **The toggle in LOL Vibe, reading only.** With the farm's plugin on, a **Generate** pill in the composer. On, and
   asked to generate, the model lists the models served (title, kind, how long). When the person picks one, the reply
   is built from that model's own text: what it does in two sentences, its prompt guides with their links, then
   **what to give and in which order** (*1. the picture to edit; 2. what to change*), then the optional settings with
   their defaults. Still nothing about the person leaves. **M.** Client.
3. **Built on `main`, 2026-12-21 (ComfyQ untouched):** the plugin's own process books through ComfyQ's Socket.IO
   polling transport, written by hand (no dependency), with **no time slot** (the next free one after the jobs already
   waiting: no priority), under the name `LlmOnLan`; it reads our job's state and **counts the jobs ahead**, another
   person's name and prompt never leaving that process; it cancels under the name it booked with. The farm relays a
   picture up (PNG, JPEG or WebP, 30 MB, under a name of ours) and a result down (only a file the job listed, 300 MB),
   behind the farm password when one is set; a job's state, cancel and results go to the address that booked it only
   (memory only). In LOL Vibe, once a model is chosen, a message generates with it: its text into the model's prompt,
   its pictures into the picture inputs in ComfyQ's order; what is missing is said; the reply says the place in the
   queue and the start time, then the progress, then keeps the result (pictures, video, sound) with the chat as the
   reply's parts; "cancel" takes the job out. **Not tried against a real ComfyQ machine** (no job booked on the
   owner's machines: a stand-in ComfyQ in both suites). **Walked in the client's window** by the same scenario: a
   picture pasted, uploaded, the job booked with its place in the queue, running, done, the result shown from the
   chat's store; "list"; "cancel". It found that a picture for ComfyQ was refused when the chat's own model does not
   see pictures; with Generate on it is taken (sent later to a blind chat model, the request carries a placeholder,
   as before). Each of the two fixes, reverted alone, makes the scenario fail.
   The first wording follows. **Generating.** The person attaches the files and writes the prompt; the files are uploaded, the job booked, its
   progress shown, and the result (a picture, a video, a sound, a 3D file) shown in the chat and kept in the data
   folder with the chat. A job can be cancelled. **M–L.** Client and farm. It needs the answers below.
4. **Asked by the owner, 2026-12-22 16:48: generating from Open WebUI, by a tool call.** *"I do not want to generate in
   lol vibe, but in OWUI with a tool call : that is what I asked you"* (the 12-21 words were *"When the user activates the
   tool and ask to generate, the model should list the models"*; LOL Vibe was this plan's default for question 5, not the
   owner's choice). Open WebUI is not touched: a second MCP server on the Computer's listener (`/comfyq`, the same
   loopback port and bearer), its own entry in Open WebUI's public `TOOL_SERVER_CONNECTIONS` (*ComfyQ*), which a person
   switches on in a chat's tools like any tool; nothing selects it for them. Its tools are answered in the client's main
   process, through the active farm's relay (step 3's routes, unchanged): **list** (live), **guide** (what it does, how to
   write the prompt, what it needs, its settings and their defaults), **generate** (books under `LlmOnLan`, no priority, and
   says the place in the queue at once), **result** (waits up to 4 minutes a call: a picture or a sound goes to Open WebUI
   as the tool's own image or audio, which Open WebUI keeps in its data folder and shows; a video is kept in the client's
   data folder and linked), **cancel**. Facts read in Open WebUI 0.14.0's own code: a tool call waits 300 s at most
   (`AIOHTTP_CLIENT_TIMEOUT`); an MCP tool gets only the arguments the model writes, never the chat's attached files (so a
   model that needs a picture is refused from Open WebUI, with where to use it; fetching the file back from Open WebUI
   would be a new call into it); only `image` and `audio` results become files of the message. **M.** Client.
   **The privacy line, answered (2026-12-22 17:25, *"yes change the privacy line"*):** `privacy.md` names both ways
   (LOL Vibe's *Generate*, Open WebUI's *ComfyQ* tool where the model writes the prompt and books when asked).
   **Built on `main`, 2026-12-22 (16:56–17:05):** `shell/src/main/comfyqTools.ts`, the listener's `/comfyq` and its signed
   files (`mcp.ts`), the entry (`configBridge.ts`); its test `comfyq-tools.test.mjs` (a stand-in farm: list, guide,
   generate with the defaults and a fresh seed, get_result's "call again", a picture as an MCP image, a video kept and
   served under its signature only, the bearer and the loopback Host). Against Open WebUI 0.14.0 and the real ComfyQ
   machines through a scratch farm (read only): listed, its instructions in the system prompt, `list_models` run in a
   chat and answered with the two machines' models; the same on Open WebUI 0.14.3 (the pin on `main`). The packed
   `0.2.30+d1222b` on a scratch profile: Open WebUI ready, LOL Vibe's Generate lists both models and gives AN-4090-2's
   guide as sendable (its `/comfyq` listener not reached there: the owner's client holds the port). **Night n° 44
   (2026-12-23):** Open WebUI 0.14.0 and 0.14.3 live through get_result's 240 s on the real clock, keep the picture,
   serve the video's link, and send every picture to the model inline (`docs/spike/runs/owui_comfyq_check.js`, to
   re-run at a pin bump). **With Qwen4 itself** (the live farm's, two turns as a person writes them, a stand-in farm
   with tonight's real list and guides, no job booked): it chose list → guide → generate → get_result, but wrote the
   machine's **name** and a **shortened** model id, and every guide and booking was refused (it told the person the
   machine had gone offline): 0 of 2. Fixed (`machineKey`, `modelId`, and *a job takes about 58 s*, which it had read
   as the clip's length): 3 of 3, one booking each with the right machine and model, the video's link in its answer
   (0.14.3 once, 0.14.0 twice). The test build `0.2.30+n44b` carries it, with the both-tools fix (the Computer tool's catalog says it is one; with both on, booked before 2 of 5, after 5 of 5). **Not run:** a real job from Open WebUI (the
   owner's test), a result shown in Open WebUI's own page.
5. **Asked by the owner, 2026-12-22 17:25: a picture attached in Open WebUI as an ingredient, and an MCP server on each
   ComfyQ machine.** *"why when I attach and image to the caht it cannot be sent to comfyQ card as an ingredient ? I want
   to build an mcp comfyQ side for each machine serving. Would it help ? What should we do to enable this ?"*
   **Why (read in Open WebUI 0.14.3's code):** a chat's files go to Open WebUI's own tools and to Python tools installed
   inside it (`__files__`, `utils/tools.py` 905 and 1163); a tool server, MCP or OpenAPI, which is how anything outside
   Open WebUI plugs in, gets only the JSON the model writes (`utils/middleware.py`: `call_tool(name, function_args=kwargs)`).
   The model sees the picture but cannot hand its bytes on. **An MCP server on each ComfyQ machine does not change this**
   (the limit is Open WebUI's, wherever the server runs); it would also need every machine's address in each client's Open
   WebUI at its start, reach across the two subnets, and go around the farm relay. What it could help with: a clean booking
   API on ComfyQ (book with files, a job's state, its result) that our one local server and the farm relay use, in place of
   the hand-written Socket.IO transport (question 4's option (a)). **Ways to a picture from Open WebUI, for the owner:**
   (a) a picture of an earlier ComfyQ job as the next job's input (our tool keeps its results; no call into Open WebUI);
   (b) the picture read from Open WebUI's files API with the person's own session (Open WebUI forwards it to a tool server
   whose entry says `auth_type: "session"`, a public setting; the model passes the picture's id): a new call into Open
   WebUI, against the owner's 2026-11-05 rule, so only with the owner's exception; not checked: whether the model can learn
   a picture's id (Open WebUI's `list_chat_files` lists a chat's files; pictures in it not checked), and how this holds at a
   pin bump (invariant 5); (c) a picture given to ComfyQ outside Open WebUI (LOL Vibe's Generate, today).
6. **Later, not asked:** a box in the Computer.

## Answered (2026-12-21 12:22)

1. `privacy.md`: yes (the line is in, with *through the farm, which keeps nothing*). 2. The name: `LlmOnLan` (default).
3. The farm relays (default). 4. **ComfyQ is not touched** (the owner has an agent building it): booking goes through
ComfyQ's Socket.IO events from our side; a LlmOnLan job takes no priority (no `scheduledTime`), and the person is
told its place in the queue (a count and an estimated start, never another person's name or prompt). Socket.IO by
hand (no dependency) is the default until the owner says otherwise. 5. LOL Vibe (default).

## Questions for the owner (steps 2 and 3), as first asked

1. **`privacy.md`.** A generation sends the prompt, the attached files and a name to a ComfyQ machine on the school's
   network. That machine **keeps** them (its history, with no automatic deletion), and **shows the name and the start
   of the prompt to the network** while the job waits or runs. The farm keeps nothing. *Proposed line:* "With
   *Generate* on, the prompt, the files you attach and the name *LlmOnLan* go to the ComfyQ machine you choose, on
   this network. That machine keeps them with the result until its operator clears them, and its status shows the
   start of the prompt to this network while the job runs." *Recommended: yes to this line.* *Default if no answer:*
   steps 2 and 3 are not built.
2. **The name on a job.** ComfyQ asks for one and shows it. *Recommended:* one name for everyone, `LlmOnLan`: no
   person is named (the farm tracks which client booked which job, so a person can cancel only their own).
   *Default if no answer:* that.
3. **Who talks to ComfyQ: the farm, or each client?** *Recommended: the farm relays* (it passes the request on and
   keeps nothing): clients on the other subnet reach ComfyQ, there is one place to turn it off, and ComfyQ sees one
   address. *Default if no answer:* the farm relays.
4. **How a job is booked.** ComfyQ books over Socket.IO only. Three ways: (a) a small `POST /jobs` route added to
   ComfyQ itself, your own project, in its repository; (b) the `socket.io-client` package added to the farm, a new
   dependency; (c) Socket.IO's plain-HTTP fallback written by hand in the farm, with no dependency and more to keep
   working. *Recommended: (a).* *Default if no answer:* none is built; step 3 waits.
5. **Where the toggle lives.** *Recommended: LOL Vibe*, our own chat, where attachments and results are ours to
   handle. Open WebUI's chat is not touched (your rule of 2026-11-05). *Default if no answer:* LOL Vibe.

## Not in this plan

- Changing a ComfyQ machine's settings, its queue for other people, or its library.
- A ComfyQ machine with a password (its token would be a secret in the farm's config): asked when one is set.
- Machines in *admin* mode: listed as not open for bookings.
