# PICTURE_TO_PAGE_PLAN: LOL Vibe builds a page from a picture, a Figma export or a scene

**Status: approved by the owner, 2026-11-27, steps 2–4, after the release**. **Since 2026-12-08, a paste or a plain
drop goes with the message instead ([DROP_TO_MESSAGE_PLAN](DROP_TO_MESSAGE_PLAN.md), the owner's direction): this
plan's `refs/` path is now Shift + drop, Add to project's code, or a chip's menu.**
- The source: the chat, 16:04, through [VIBE_ANNOTATE_PLAN](VIBE_ANNOTATE_PLAN.md)'s step 1; DECISIONS.
- The plan: night n° 12, 2026-11-21; plans ▸ Next 18, the owner's ask of 2026-11-20.
- Step 1, the measurement, is done (below). Steps 2–4 come once farm-v0.0.56 and client v0.2.22 are out.
- Annotate on the project's Preview (VIBE_ANNOTATE step 2) builds on step 2.
- **Steps 2–4 built night n° 23, 2026-12-01, released in v0.2.23** (DEVLOG of that date; HUMAN_TESTS A33). Its `privacy.md`
  line: the owner's yes, 2026-12-01 09:05 (summary n° 23 question 1). As built:
  - a paste in the message box or a drop on the chat, in a chat bound to a project;
  - the picture through the Computer's intake (a JPEG, long side at most 1536), an SVG as text;
  - `refs/<name>` never over an existing file;
  - a sentence in the box naming the file and the tool that reads it;
  - a picture refused in words for a model the farm does not mark as seeing, an SVG taken from any;
  - the help in the chat's and the Project panel's empty states and in the IDE guide.
- **Step 1's agent tasks, run the same night** (RESULTS ▸ *The six picture tasks through the coding agent and the
  farm*): through the farm on Qwen3.6, **15/18**; on Qwen3.8 the pages pass and the scenes run out of room while
  thinking. Step 1 is closed but for Figma's frames (question 2).

Size **M**.

## Why

The owner, 2026-11-20: "upload images of interfaces to be able to reproduce them with html css js - and even figma
files, or images of scenes to be able to reproduce them with threejs". And at 12:46: "You mentionned images, but not
figma". Figma comes in by its **export** (DECISIONS, default taken 2026-11-21: no connection to Figma's desktop MCP
server).

## What exists (read 2026-11-21)

- The farm's models see pictures: Qwen3.6, Qwen3.8 and Gemma 4 26B (`vision: true`, `farm/src/config.js`).
- ~~LOL Vibe's plain chat sends a picture with a message~~ (corrected 2026-11-30, night n° 21, as VIBE_ANNOTATE's
  explorer said): the request layer carries a picture (`renderer/chat/net/request.mjs:148-156`, an image block becomes
  an `image_url` part) and the Computer's boxes send one (`app/ask.mjs:254`), but **nothing in a LOL Vibe chat's
  window attaches one today**: `ATTACH_HANDLERS` (`core/registry.mjs:29`) has no handler registered, a drop on the page
  is cancelled (`ui/layout.mjs:124-125`), and the only file picker imports JSON (`ui/transfer.mjs:276-279`). Step 2
  builds the drop and paste in a project chat, not only the hand-over.
- **A chat bound to a project drops it.** Its turn goes to the coding agent with the message's text only
  (`app/controller.mjs:594-599`, `text: askedText`): an attached picture never reaches the agent.
- The agent has a `read_image` tool, inside the fence like `read` (`shell/src/main/studio.ts`, the matcher), **but it
  refuses today**: it asks dsh's model registry whether the model takes images (`dsh-tool-fs` `assertImageCapableRoute`),
  and dsh takes a declared model as text-only (`dsh-llm-pi-ai` `DEFAULT_INPUT = ["text"]`) unless its `input` is
  declared, which LOL Vibe's patch does not (`studio.ts` `buildPatch`: only `id` and `contextWindow`). Step 2 declares
  `input: [text, image]` when the farm says its model sees pictures.
- **Read again 2026-11-30, then run (night n° 21, dsh 0.1.7-rc.2, the client's):** the declaration is the whole
  gate. `dsh-llm-pi-ai/lib/index.js:683` takes a model's `input` from the patch's entry
  (`declaredInput(entry.input) ?? base?.input ?? defaultInput`), `dsh-tool-fs/lib/index.js:898-906`
  (`assertImageCapableRoute`) then passes, and the provider's check (`dsh-llm-pi-ai:1855`) too. pi-ai's
  `openai-completions` sends a tool result that holds a picture as a `tool` message reading *(see attached image)*,
  then a `user` message *Attached image(s) from tool result:* with the picture as an `image_url` data URL
  (`@earendil-works/pi-ai/dist/api/openai-completions.js:1063-1124`), and only when the model's `input` has `image`:
  the same `image_url` part the farm already takes from Open WebUI's pictures. So step 2's patch line is one more key
  under `models:` in `buildPatch` (`studio.ts:201-203`), `input: [text, image]`, written only when the farm's model
  sees pictures. **Run the same night** (scratch: v0.2.21's `dsh-runtime-win32-x64` asset, the built `studio.js`, a fake
  farm that logs each request and answers first with a `read_image` call, `scratchpad/n21/pic/drive.cjs`): with the
  patch as LOL Vibe writes it today, the model gets back *cannot read "refs/shot.png" as an image: model … does not
  declare image input*; with `input: [text, image]` added under the model's `contextWindow`, the next request carries
  the tool's reply (it names the file's full path) and then a `user` message *Attached image(s) from tool result:* with
  the PNG as `data:image/png;base64,…`, the fence letting the read through. Not run: a real model on the farm reading
  it (the farm takes the same part from Open WebUI's pictures, night n° 19); a picture's size against the farm's
  request limits on the agent's path.
- three.js r160 ships in the client for the Computer's sandbox (`renderer/chat/sandbox/libs.mjs`): a project page can
  use a local copy, with no network and no new dependency.

## What would change

1. **Step 1, a measurement (no product change; a session may run it).** Three kinds of input, each through Qwen3.6,
   Qwen3.8 and Gemma 4 26B. The model's own skill through the chat API, as LOL Vibe's plain chat sends a picture
   (`docs/spike/runs/picture_page.mjs`: the answer saved, checked and rendered); the agent's tasks
   (`docs/spike/ide/tasks/t6-ui-shot`, `t7-scene`) once step 2 lets it see:
   - **Interfaces:** three screenshots made here (the farm's panel, the capacity page, a LOL Vibe page), so the true
     page is known.
   - **Figma:** the same frame exported as **PNG and as SVG** (an SVG is text: positions, sizes, colours and text the
     model reads exactly). Needs two or three frames from the owner (a school Figma account), or made on Figma's free
     plan. **Figma's help, read 2026-11-30** (night n° 21, through the `docs` explorer; its quotes are a fetch summary, not
     verbatim): an SVG export turns text into outlines by default (*"Text is exported as glyphs by default"*), through
     the setting **Outline text**, on by default, in the Export section's settings; SVG and PNG export on all plans,
     the free one included (<https://help.figma.com/hc/en-us/articles/13402894554519-Export-formats-and-settings>,
     <https://help.figma.com/hc/en-us/articles/360040028114-Export-from-Figma-Design>). So step 3's help says to turn
     *Outline text* off for an SVG the model should read. Not documented there: that the text then comes out as SVG
     `<text>` (likely, to check with a real export), and how fonts are named in the file.
   - **Scenes:** three pictures rendered with three.js here (known objects, lights, camera), so what the model
     rebuilt can be compared with the scene that made the picture.
   Scored by eye on a fixed grid (layout, colours, text, objects), side by side, the pages and the scores in
   `docs/spike/results/` and RESULTS. *Done when* each model has a score per input kind.
   **First pass, 2026-11-21 (RESULTS ▸ *Pages from a picture*):** one interface and one scene, 3 samples each, through
   the chat API on vLLM 0.34.0: Qwen3.6 3/3 and 3/3 (the page near identical; the scene's shapes, colours and order
   right, the depth and camera off), Qwen3.8 2/3 and 3/3, slower. **The second half the same night** (two more
   interfaces, two more scenes): over the six inputs Qwen3.6 passes 16 of 18 samples and Qwen3.8 14 (with the check
   blind to spaces in a text), every miss one text or one colour; by eye a simple page comes out near identical, a denser one sometimes with a looser layout, a scene with
   its objects and colours right and its light and depth off; Qwen3.6 is the faster. Both are good enough to build on;
   the agent cannot see the picture yet (step 2). **Gemma 4 26B, the same night** (downloaded into the trial root):
   16 of 18, level with Qwen3.6, slower on interfaces; by eye its dashboard's chart is empty in all three samples (bars
   in the code at a height that resolves to nothing), which the check, reading texts and colours, does not see. Still
   to run: Figma frames (question 2).
2. **Step 2, the hand-over (after the owner's yes):** a picture or an SVG dropped or pasted in a project chat (both
   new, above) is saved into the
   project (`refs/<name>`, through main's projects API, inside the fence), and the message the agent gets names it
   ("The picture is refs/x.png; read it with read_image"). One code path for the three kinds.
3. **Step 3, the help:** the Project panel's empty state and the IDE guide say how (drop a screenshot, a Figma frame
   exported as SVG or PNG, or a picture of a scene), and which model did best in step 1.
4. **Step 4, tests:** a unit test (a dropped picture becomes a file and a sentence), a harness scenario (the mock dsh
   sees the file), HUMAN_TESTS (a student's screenshot, five minutes).

## Questions for the owner

1. ~~Approve steps 2–4 after step 1's scores?~~ **Yes**, after the release (the chat, 2026-11-27 16:04, through
   VIBE_ANNOTATE_PLAN).
2. **Two or three Figma frames** exported as SVG and PNG, for step 1. *Default if no answer:* step 1 runs without
   Figma, and says so.
