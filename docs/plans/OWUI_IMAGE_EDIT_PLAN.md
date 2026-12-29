# OWUI_IMAGE_EDIT_PLAN: a picture attached in an Open WebUI chat, edited by ComfyQ

**Status: approved by the owner, 2026-12-23** (14:21: *"yes to all, build the image edit plan and then act on it"*: the
plan, its privacy.md line, generation through the same switch, on whenever the farm offers ComfyQ). Step 0, the spike,
passed the same day (below). Built the same day, released in v0.2.31. The owner asked at
13:18: *"We want the image in the chat to be usable for edits"*. That was after Open WebUI's *ComfyQ* tool told them
*"pictures attached in this chat cannot be sent to ComfyQ from here"* about FLUX.3 Klein edit. Size **M**: one endpoint
in the client, ten env values, the tool's text, a check script, the help.

## Why the ComfyQ tool cannot do it

Open WebUI's ComfyQ tool is our MCP server (`shell/src/main/comfyqTools.ts`), and it gets only the arguments the model
writes:
- **No picture.** A model cannot copy a picture's bytes into an argument.
- **No file or chat id.** Open WebUI sends an MCP server none (`comfyqTools.ts`'s header, read in 0.14.0's code; the
  same in 0.14.3's `utils/mcp/client.py` by the docs explorer, not re-read).
- **No fetching it back.** Getting the file from Open WebUI would be a new call into it (owner, 2026-11-05).

## What Open WebUI 0.14.3 does by itself

Read 2026-12-23 in the pinned package (`site-packages/open_webui` of the 0.14.3 sidecar build). Open WebUI has its own
image editing, and it already does the part we cannot.

- **The env.** `config.py`:
  - generation: `ENABLE_IMAGE_GENERATION`, `IMAGE_GENERATION_ENGINE`, `IMAGES_OPENAI_API_BASE_URL`,
    `IMAGES_OPENAI_API_KEY`, `IMAGE_GENERATION_MODEL`;
  - editing: `ENABLE_IMAGE_EDIT`, `IMAGE_EDIT_ENGINE` (default `openai`), `IMAGE_EDIT_MODEL`, `IMAGE_EDIT_SIZE`,
    `IMAGES_EDIT_OPENAI_API_BASE_URL`, `IMAGES_EDIT_OPENAI_API_KEY`.
- **Read from the env at every start, the way we run it.** 0.14.3 turns these values into *image connections*
  (`utils/images/connections.py` `migrate_legacy_image_config`, called at start in `main.py:447`), "once": it skips the
  step when `images.connections` already exists. With `ENABLE_PERSISTENT_CONFIG=false`, `Config.get` returns the
  in-memory defaults and `Config.upsert` writes only to them (`models/config.py:146–211`). `images.connections` has no
  default, so every start finds none and builds the connections from the env again. The env stays authoritative, as our
  contract requires.
- **The model learns the picture's address.** With native tools, every user message that carries files gets an
  `<attached_files>` list put in front of it (`utils/middleware.py:1695–1730` `add_file_context`). Each entry is a
  `<file type="image" … url="/api/v1/files/<id>/content" name="…"/>`.
- **Its own tool takes that address.** `generate_image(prompt, size, image_urls)` (`tools/builtin.py:327–363`):
  *"transform existing images when image_urls is given"*. Open WebUI loads each address itself and calls its own
  `image_edits`.
- **When the tool is offered** (`utils/tools.py:1015–1021`), all of these together:
  - generation or editing is on;
  - the model has the `image_generation` capability;
  - **the chat's *Image* switch is on** (`features.image_generation`);
  - the person is allowed image generation.

  So it is Open WebUI's own button. Without native tools (`function_calling: legacy`), the same switch sends the
  message's pictures to the edit path directly (`middleware.py:1776`).
- **The request it sends** (`routers/images.py:1014–1160`): `POST {base}/images/edits`, multipart.
  - Fields: `model`, `prompt`, `n`, `size`, `response_format=b64_json`, and the picture as `image` (one) or `image[]`
    (several).
  - It reads back `data[].url`, else `data[].b64_json`.
  - Generation is `POST {base}/images/generations`, in JSON.
- **The result** comes back as Open WebUI's own picture in the chat, kept in Open WebUI's data folder like any file of a
  message.
- **No time limit** in 0.14.3 when `AIOHTTP_CLIENT_TIMEOUT` is unset (`env.py:614–618`; 0.14.0 waited 300 s). Our env
  sets none.

## The shape: Open WebUI calls us; we never call it

1. **An OpenAI-style images endpoint in the client.**
   - **Where:** on the Computer's loopback listener, beside `/comfyq` (`mcp.ts`), under the listener's own key:
     `GET …/v1/models`, `POST …/v1/images/edits`, `POST …/v1/images/generations`.
   - **How it reads Open WebUI's request:** multipart through the platform's own `Response.formData()`, no new
     dependency.
   - **What it does with it, the way LOL Vibe's *Generate* does, through the active farm's relay** (`/lol/comfyq/upload`,
     `/book`, `/job`, `/output`, which keeps nothing): it uploads the picture, books it under ComfyQ's one name for us
     (`LlmOnLan`, no priority), waits for the result, and answers with `data: [{ b64_json }]`.
   - **Which ComfyQ model:** the open one of the right kind in the farm's live list. That is `image-edit` for an edit
     (today FLUX.3 Klein edit on AN-A6000) and `t2i` for a picture from text (FLUX.3 Klein, Krea 2 Turbo).
   - **When none is open or reachable,** it gives an error Open WebUI shows, in plain words.
2. **The env (`configBridge.ts` `buildSidecarEnv`).**
   - The variables: `ENABLE_IMAGE_EDIT=true`, `IMAGE_EDIT_ENGINE=openai`,
     `IMAGES_EDIT_OPENAI_API_BASE_URL=http://127.0.0.1:<listener>/images/v1`, `IMAGES_EDIT_OPENAI_API_KEY=<the
     listener's key>`, `IMAGE_EDIT_MODEL=comfyq-edit`, and the same five for generation (`comfyq-picture`), if the
     owner wants generation too (question 2).
   - No new call into Open WebUI: it calls us, as it calls the farm and the tool servers.
3. **The ComfyQ tool's words.**
   - Its refusal for a picture-taking model and its INSTRUCTIONS no longer say *"cannot be used from here"*. They say:
     *switch on Image in this chat (the + button), attach the picture, ask for the change*.
   - Videos, sounds, 3D and a model chosen by name stay with the tool.
4. **One check script**, like `owui_comfyq_check.js`: the real Open WebUI 0.14.3 sidecar, a stand-in farm and ComfyQ.
   - An attached picture reaches the endpoint as multipart, with its bytes and the prompt.
   - The edited picture shows in the chat.
   - A second edit of that result works.
   - A pin bump runs it (invariant 5).
5. **The help and the docs:** the in-app help, `client.md`, `owui-contract.md` (the ten env values), and privacy.md (below).

**Step 0, before any code: a spike.** A stand-in `/images/edits` that only logs and answers a red square, the real
0.14.3 sidecar, and Qwen4 through a scratch client to the live farm's gate (one person). It answers three questions:
- Does the model pass the `/api/v1/files/…` address to `generate_image` without being told?
- Does the picture arrive whole?
- Can a follow-up edit find the last result's address? `add_file_context` lists only the person's own files. The tool's
  result names the images it made, which the model sees.

If the model does not pass the address, the plan stops there and says so.

**Step 0 done, 2026-12-23 13:28: PASSED** (`docs/spike/runs/owui_image_edit_spike.js`). The setup: Open WebUI 0.14.3
with only the five edit variables set, and the live farm's Qwen4 MXFP8 on Basalt, as one person. The stand-in endpoint
logs what arrives and answers a recoloured picture.
- **Turn 1:** *"Make the sky in this picture orange…"*, with a picture attached the way the page attaches one (uploaded,
  then named in the message's `files`). The model called `generate_image`. Open WebUI posted
  `multipart/form-data` to `/v1/images/edits`:
  - our key;
  - `model=comfyq-edit`;
  - the model's own prompt;
  - `response_format=b64_json`;
  - **the attached picture in `image[]`, byte for byte**.

  The answer came back carrying the result as Open WebUI's own image file.
- **Turn 2:** *"Now make the grass yellow too"*. The model passed **the first result's address**
  (`/api/v1/files/<id>/content`) in `image_urls`, and that picture reached the endpoint. A chain of edits works with
  nothing added.
- **Seen:** each turn took 2 s with the stand-in. The model's edit prompt named things the picture does not have
  (*"the mountains, buildings, roads"*): it writes a generic *keep everything else*. The real edit model receives that
  text.

## The privacy.md line (needs the owner's yes)

The ComfyQ line now covers *"pictures you attach in LOL Vibe"* and the Open WebUI tool's text prompts. Proposed
addition:

> *From Open WebUI, when you switch on* Image *in a chat and ask to change a picture you attached or one it made, that
> picture and your request go the same way: from Open WebUI to LlmOnLan on this computer, then through the farm, which
> keeps nothing, to the ComfyQ machine that edits it. The result is kept in Open WebUI's data on this computer, like any
> picture in a chat.*

## What it does not do

- No Open WebUI source change, no injected CSS, no new REST call into it. Open WebUI is configured by env, and its own
  *Image* switch and built-in tool do the rest.
- No priority in ComfyQ's queue, no cancelling another person's job.
- No cloud: the picture goes only to a ComfyQ machine on this network, through the farm.

## Questions for the owner

1. **Yes to this plan and its privacy.md line?** Recommended yes. *Default if no answer: nothing is built.*
2. **Generation through the same switch too,** or only edits? Recommended both: the switch then makes a picture from
   text as well, shown once, as Open WebUI's own. *Default: edits only.*
3. **On for every chat whose farm offers ComfyQ, or behind a Preferences switch** like Blender's? Recommended: on when
   the farm offers ComfyQ (the *Image* switch is still the person's). *Default: a Preferences switch, off.*

## A known ceiling

Open WebUI 0.14.0 waits 300 s at most for an image, so the endpoint cancels a job not done in 280 s. ComfyQ's edit model
takes about 70 s, so a class of 30 sending edits at once to one edit machine would queue past that: most jobs would be
cancelled and those people told to try again. 0.14.3 sets no limit, so once the client ships 0.14.3, the wait can follow
the queue (the client knows its sidecar's version). **Built 2026-12-23 (the owner, 15:20: yes):** on 0.14.3 and later the
answer follows the queue for up to 30 minutes (`imagesWaitMs`); 0.14.0 keeps the 280 s.

## Not checked

- A real ComfyQ edit (FLUX.3 Klein edit), its time in the queue, and how Open WebUI waits for it (0.14.3 sets no limit).
- Other models than Qwen4 (Mistral 5 Nano, Glimmer) choosing `generate_image`.
- 0.14.0, the released client's Open WebUI. The release this would ship in carries 0.14.3.
- How Open WebUI shows a refused edit (an error from our endpoint).
