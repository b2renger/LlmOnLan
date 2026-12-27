# DROP_TO_MESSAGE_PLAN: a picture dropped or pasted in LOL Vibe goes with the message; Shift adds it to the project

**Status: approved by the owner, 2026-12-08 (16:59: "1 yes 2 message only, build it", with two buttons and the
model's notice, below).** Proposed 15:05 the same day, from the owner's answer to T3's finding: *"We should be able to
drag and drop to be included in the message to the model. If we hold shift, the media could be added to the project."*
**Built by day 2026-12-08 (steps 0–3), released in v0.2.28** (DEVLOG 17:00–17:31; HUMAN_TESTS T3 for the next client).
Size **M**. Client only.

## Today (read in the code, and run, 2026-12-08)

- **A plain LOL Vibe chat takes nothing.** A dropped file is swallowed by the page's drop guard (`ui/layout.mjs:124-125`).
  A pasted picture does nothing, and nothing says so. Reproduced in the owner's client (HUMAN_TESTS T3, DEVLOG
  2026-12-08 14:33).
- **A project chat** saves a pasted or dropped picture or SVG to `refs/`, and puts a sentence naming it in the message
  box (`ui/project-panel.mjs` `installHandOver`, PICTURE_TO_PAGE). The agent then reads it with `read_image`. A PDF or an
  Office file gets a notice instead.
- **What exists to reuse:**
  - The composer's **part tray**: chips with a thumbnail, a name and a remove button (`ui/composer.mjs` `addPart`).
  - A send carries the tray's parts (`app/controller.mjs:350-364`).
  - The request turns an `image` block into an `image_url` part (`net/request.mjs:148-156`).
  - The `ATTACH_HANDLERS` slot (`core/registry.mjs:29`), with no handler registered.
  - The Computer's intake `readImage`: a JPEG, long side at most 1536, EXIF stripped, a size cap.
  - `seesPictures`: the farm's verdict for the chat's model.
- **The coding agent.** dsh 0.1.7-rc.2's `session/prompt` declares an inline picture block, `{type: 'image', data
  (base64), mimeType: png | jpeg | webp | gif}`, "admitted into the runtime's durable attachment store"
  (`dsh-sdk-protocol/lib/types/types.d.ts`). Run in step 0 (below): it works. `studio.ts` sends a text block only today.
- **The farm's limit:** vLLM takes at most **4 pictures per request** for the two models that hear sound
  (`farm/src/config.js` MM_LIMIT: Gemma 4, Qwen3-Omni), counted over the whole conversation sent. The default,
  Qwen3.6, runs with vLLM's own default: 5 pictures in one request were answered (step 0).
- **Missing:** nothing shows a picture in a sent user message. The thread view only renders a markdown picture's alt
  text (`render/dom.mjs:168`). Step 1 builds this.
- **Where a chat lives:** LOL Vibe's history is in the main window's session, `session.fromPath(<DATA_DIR>/lol-client)`
  (`src/main/clientData.ts:6`). The chat store already keeps attachment bytes apart from the messages, and a chat's
  export carries them (`ui/transfer.mjs:170-185`).
- **This changes released behaviour.** Since v0.2.23, a picture dropped or pasted in a project chat goes to `refs/`
  (PICTURE_TO_PAGE step 2); since v0.2.25, so does a Google Sheets cell's picture (the owner's A37 run). Under this
  plan, without Shift, they go with the message instead. What changes with it:
  - the harness's `k24`, `k33` and `k34` assertions;
  - the hand-over's unit tests;
  - the chat's empty state and LOLVIBE_IDE_GUIDE where they say `refs/`;
  - PICTURE_TO_PAGE's status line.
- **Pictures only.** "The media" here means pictures. Sound and video are not in this plan (vLLM allows one sound on
  some models).

## The proposal

1. **A drop or a paste goes with the message, in any LOL Vibe chat.**
   - A picture (PNG, JPEG, GIF, WebP, BMP or AVIF) goes through `readImage` and becomes a chip above the message box,
     with its thumbnail and × to take it off. **Send** sends it with the text, and the sent message shows the picture.
   - This works only when the farm says the chat's model sees pictures (`seesPictures`: the farm's `supports_vision`
     for the chat's name, `assistant`, and for the model behind it). Otherwise the person is told, and the notice
     names the model behind the alias, since `assistant` alone says nothing (the owner, 16:59): *"This chat's model
     (assistant: Qwen3.6 35B-A3B · NVFP4) does not see pictures…"*, the name the farm gives (`/lol/self`
     `underlying`). A farm that says nothing gets its own sentence: *"The farm
     does not say whether this chat's model sees pictures…"*. "We could not ask" and "it cannot see" stay apart, as in
     `app/caps.mjs`.
   - At most 4 pictures in one message. In a plain chat, later requests replace the chat's older pictures with the
     words *[a picture]*, so a request never carries more than 4. In a project chat, the agent (dsh) resends every
     picture of its session (step 0): Qwen3.6 answers with 5 and more; on Gemma 4 or Qwen3-Omni under vLLM, the 5th
     picture of one agent session fails the turn with the farm's error. A known limit, not built around: those two are
     not LOL Vibe's measured models, and a new chat starts a new session.
   - **A plain chat:** the picture is an `image` part of the message, the farm's model sees it, and the chat keeps it
     in LOL Vibe's history on this computer.
   - **A project chat:** the picture goes in the agent's prompt as dsh's picture block (step 0 runs it first). The agent
     sees it in the message itself, with no `read_image` needed, and the project's folder stays unchanged.
2. **Shift + drop adds it to the project, and never moves the file.** On Windows, Shift while dragging from
   Explorer asks for a **move**: if the page accepted one, Explorer could delete the person's original. The chat's
   `dragover` always sets `dropEffect = 'copy'`, and step 0 proves the original stays (below).
   In a project chat this is today's path: `refs/<name>` and the sentence,
   which is how a picture becomes part of the page (a logo, a photo). In a plain chat, Shift + drop gets a sentence
   saying it needs a project: *"Shift adds a picture to a project: this chat has none (side panel ▸ Project ▸ New
   project)."* While a file is dragged over the chat, a line says which way it will go: *"Drop: with your message ·
   Shift: into the project"*.
3. **Paste.** Ctrl+V goes with the message. Ctrl+Shift+V is not built: Chromium's paste-as-plain-text is likely to
   carry text only, and probing it would replace the person's clipboard. The button below is the way in without a drag.
3b. **Two buttons beside the message box** (the owner, 16:59: *"add to message, and add to project's code"*): **Add to
   message** opens a file picker for pictures, which become chips as a drop does. **Add to project's code** opens one
   for pictures and SVGs, which go to `refs/` with the sentence, as Shift + drop does. In a plain chat the second
   button says it needs a project (the sentence of 2). Each button has a tooltip that names its drag (*"or drop a
   picture"*, *"or hold Shift as you drop"*). The picker is the page's own `<input type="file">`: no new IPC.
4. **Left as they are:**
   - **SVG:** an SVG is text, and models do not take it as a picture. In a project chat it still goes to `refs/`, with
     or without Shift. In a plain chat it gets a sentence saying so.
   - **Documents** (PDF, Word, Excel): the notice, as today. FILES_IN_PROJECT_CHAT_PLAN (proposed 2026-12-03, waiting)
     covers them; if it is built, its documents follow the same rule (the text with the message, Shift into
     `refs/`).
5. **Say it** in three places: the chat's empty state, the drag line above, and LOLVIBE_IDE_GUIDE. The text: *"Drop or
   paste a picture: it goes with your message. Hold Shift as you drop to add it to the project, to use it in the page."*
6. **Tests:**
   - Unit tests for the drop's decision (Shift or not × plain or project chat × the model sees or not) and the
     4-picture rule.
   - The harness:
     - real drops with and without Shift (`Input.dispatchDragEvent` with `modifiers: 8`), as `k34` does today;
     - the request to the mock farm carries `image_url`;
     - the agent's prompt carries the picture block (the mock dsh records `contentBlocks`).
   - A real run through dsh on Qwen3.6, on a scratch farm aimed at production's model: the agent describes a dropped
     picture correctly.
   - HUMAN_TESTS T3 rewritten for this.

## Steps

0. **Probe, no product code. Done 2026-12-08 17:00–17:10 (DEVLOG): all passed.** No file moved (4 real drags, with and
   without Shift, guard alone and guard + copy: Chromium starts an external drag at `copy`); the agent described a
   dropped picture right in 12.5 s; dsh keeps it in `DSH_HOME/attachments/v1/objects/` (not pruned today: step 2 prunes
   it at 30 days); the request carried it; 5 pictures in one session went through on Qwen3.6. What was asked:
   - **The move check:** a scratch file, Shift-dragged from Explorer with real mouse input onto a harness client's
     chat, is still in its folder afterwards. This runs on a harness window and a scratch file, never a person's.
   - dsh 0.1.7-rc.2 takes a picture block through `session/prompt` with Qwen3.6, and the agent describes it right;
   - where dsh keeps the picture on disk, and whether `pruneSessions` removes it after 30 days;
   - whether the agent's request to the farm carries it;
   - **the 4-picture limit in a project chat:** one dsh session with 5 or more pictures across turns, dropped and read
     with `read_image`, against Qwen3.6 behind vLLM. Either dsh (`dsh-compaction-image-offload`) keeps each request at
     4 or fewer, or vLLM answers 400. If today's `read_image` path alone can pass 4, that is its own bug, recorded
     with its run.
1. **The plain chat:** the chip, the send, the picture shown in the thread, the 4-picture rule, the notice naming the
   model.
2. **The project chat:** the chip and the agent's picture block; Shift + drop goes to `refs/` (today's path);
   `pruneSessions` also removes the agent's pictures older than 30 days.
3. **The two buttons, the drag line, the empty state and the guide; `privacy.md`; HUMAN_TESTS.**

## Privacy: the owner's yes first

Two new paths. Each one sends a picture only to the farm the chat goes to, which keeps nothing. `privacy.md` would gain:

- *"LOL Vibe: a picture a person drops or pastes in a chat goes to the farm's model with that message, and is kept in
  LOL Vibe's history on this computer, with the chat (`DATA_DIR/lol-client`); a chat's export carries it."*
- *"LOL Vibe: in a chat tied to a project, that picture goes with the request to the coding agent, which sends it to
  the farm's model with each of that session's requests, and keeps it in its store on this computer
  (`DATA_DIR/lol-studio/dsh/attachments`) for 30 days, as its session logs."* (Step 0 found the folder.)

The Shift path is the existing `refs/` line (PICTURE_TO_PAGE, the owner's yes of 2026-12-01).

## The owner's answers (2026-12-08, 16:59)

1. Build it, with the two `privacy.md` lines: **yes**.
2. In a project chat, a drop without Shift: **the message only**.
