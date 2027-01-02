# The Open WebUI integration contract

> Moved verbatim from CLAUDE.md on 2026-11-12 (the split into context modules). It describes `main` unless a line
> names a release or says *not released yet*. Keep it true: a change to the code it describes changes this file in the same commit.

## The integration contract (the entire OWUI coupling)

| Direction | Mechanism | Notes |
|---|---|---|
| Lifecycle | Shell spawns the OWUI sidecar as a child process and supervises it, in its own working folder `<userData>/logs`: Open WebUI's migrations put a relative `..` first on `sys.path` (its `alembic.ini`), and a stray `h2.py` beside the client's own working folder kept it from starting (2026-12-05). A farm chosen before the boot's first start starts nothing (`repoint` on a supervisor never started: it had no data folder). It waits for Open WebUI on `GET /health`. | Shell = process manager + window. |
| Config → OWUI | Env vars at **every** launch, made authoritative by `ENABLE_PERSISTENT_CONFIG=false` — repointing the farm restarts the sidecar with new env. **Three exceptions**, all written from the authed webview via OWUI's user‑settings API `POST /api/v1/users/user/settings/update`: switching web search back off, once, on a profile a client up to v0.2.7 turned on (`ui.webSearch` 'always' → null, only while its `lolWebSearchSeeded` marker is there and the value is still 'always'; marked `lolWebSearchUnseeded`) — web search is off by default; the globe button turns it on for a chat; the **date line** (2026‑10‑05: the model otherwise believes it is 2025): `ui.system` = `Today is {{CURRENT_WEEKDAY}} {{CURRENT_DATE}}.`, once per profile and only when the person's system prompt is empty (marked `lolDateLineSeeded` either way, so a prompt they wrote or emptied is never touched; OWUI fills the variables at each message, on chat requests only, not title generation); and the tools selected in new chats: `server:mcp:lol-apps` (*Apps on this computer*, 2026-12-29, released in v0.2.33, marked `lolAppsDoor`, below) and the opt‑in Blender tools (`ui.tools` gets `server:lol-blender`; since 2026-11-27 the server itself is in `TOOL_SERVER_CONNECTIONS`, below, and the entry clients up to v0.2.21 wrote in `ui.toolServers`, with its `direct_server:<idx>`, is removed once). None has a usable env (`DEFAULT_MODEL_PARAMS.system` never reaches a farm model's messages; 0.11's `DEFAULT_INTERFACE_SETTINGS` is missing from 0.10 and comes back when a person empties it). | See gotchas below. |
| Data | `DATA_DIR` → the user's chosen local folder; the vectors are kept there whoever computes them (the farm's document search once the folder adopted it, else OWUI's MiniLM on this computer); telemetry off. | Enforces invariant #3. |
| Net out of OWUI | Chat completions to the farm endpoint; plus, when the farm advertises them: web searches, Kokoro TTS requests, uploaded‑file bytes to the farm OCR extractor, and (2026-10-09) the microphone's and Call mode's recordings to the farm's speech to text (written down and dropped there; OWUI keeps its copy in `DATA_DIR/cache/audio`, as with its local engine); and, on 127.0.0.1 only (this machine), tool calls to this app's listener (the Computer, ComfyQ, *Apps on this computer* (released in v0.2.33), and the picture service, which receives the pictures to edit) and to Blender's mcpo, Twinmotion and Unreal while their switches are on. The Computer's server also answers the home tools, against the Home Assistant a person linked. **Web search v2** (2026-10-05): OWUI's searches go to this app's main on 127.0.0.1 (`POST /web/search` on the MCP listener, OWUI's external-search env); main sends the query to the farm's SearXNG and itself reads the top pages of each search — up to 6 automatic GETs, public internet only (`webSearch.ts` through `io.ts`) — instead of OWUI fetching only the pages the model picks; a page the model still fetches itself (`fetch_url`) is OWUI's own GET. That is native tool calling, OWUI's default; a chat set to Legacy function calling gets main's results too, but OWUI then loads those pages itself (its web loader). When that port is taken, OWUI queries SearXNG directly, as before. **Document search** (2026-10-08): once the data folder adopted the farm's contract, the text of each piece of an uploaded document, and of a search, goes to the farm's document search (`RAG_OPENAI_API_BASE_URL`, its own port and key) and the vectors come back. | The vectors are stored only in DATA_DIR; the farm keeps no text and no vector. |
| Webview | The renderer asks `GET /api/v1/auths/` from Open WebUI's page before revealing the webview, sending the origin's `localStorage.token` when there is one (up to 0.14.1) and no header otherwise, as the page's HTTP-only sign-in cookie goes by itself (0.14.2 and later keep the sign-in there only; 0.14.0 sets it too: OWUI_COOKIE_PLAN, 2026-12-21, since v0.2.31) (a refused token: drop + reload; not signed in yet: the client asks again every 250 ms from its own page for 20 s, then reloads; ≤4 tries), and reads the user's settings (`GET /api/v1/users/user/settings`) once per session, the same way, to undo the old web‑search seed, write the date line and select *Apps on this computer* for new chats (released in v0.2.33) (a failed read writes nothing), and once per session again for the Blender selection (`app.js` `maybeSeedBlender`: `server:lol-blender` into `ui.tools` once mcpo answers, or out of it while the switch is off; a write that did not land is tried at the next load); a page that loaded while the farm in use was not answering is reloaded once, 500 ms after that farm answers (`reloadIfFarmBack`: OWUI reads the model list only as its page loads, measured on 0.11.4; re-check on a pin bump); the `persist:owui` partition is granted mic/camera/clipboard only, and only to the sidecar's own origin; a link Open WebUI opens in a new window (a citation, a search's source, a link in a reply) goes to the system browser, except Open WebUI's own pages (a file it shows) and openwebui.com (its *Community* share), which open in an app window where they are signed in (both 2026-11-05, v0.2.16: `keepOwuiLinks`, `util.ts` `sameOrigin`). | `renderer/app.js`, `src/main/index.ts`. |
| LOL Chat's notes and workspace, to read (2027-01-01, EXPLORE_DOCUMENTS_PLAN step 4, since v0.2.39) | The one call allowed since the decision of 2026-11-05 (the owner, 2027-01-01 21:41), behind a switch of *Documents* that is off at first: `POST /api/v1/mcp`, Open WebUI's own tool server (JSON-RPC; in its release notes since 0.14.0). Main asks it by a `fetch` run **in Open WebUI's page** (`index.ts`: the webview whose address is the sidecar's, looked at just before each call), as the row above does: `localStorage.token` when there is one, else the page's cookie. No account, no key. `tools/list` once for each start of LlmOnLan, then `tools/call` for five tools, with arguments written here and nowhere else (`chatDoor.ts` ▸ `LEAVES`): `search_notes` `{query, count}`, `manage_note` `{method: 'view', note_id}`, `query_knowledge_files` `{query, count}`, `search_knowledge_files` `{query: '', count: 50}`, `view_file` `{file_id, offset, max_chars}`. **`manage_note` can write; it is only ever asked to view.** A model never names an Open WebUI tool, an id or an argument: it gives words, or a number of ours. Read whole in 0.14.3 (`tools/builtin.py`): none of the five writes, and through this door no event reaches a chat (`routers/mcp.py`: without `turn` the emitter does nothing). Each call makes Open WebUI connect to every MCP server of its list (ours and the person's); they get nothing of the question. A tool, an argument or *view* missing, or no such door (404): the switch goes off with a sentence before anything is asked. No answer, or not signed in: another sentence, and the switch stays. A failure is never read as "nothing found" (`{"error"}`, `isError`, an answer cut at 100,000 characters). Nothing of the answers is written down by main. | `chatDoor.ts`, units `chat-door`, harness `k74`; the real one at each pin bump: `docs/spike/runs/owui_notes_door_check.js`. |
| Hugging Face cache | Before each start of a data folder still on MiniLM (none once it indexes on the farm), main repairs a half or damaged MiniLM in huggingface_hub's cache, never OWUI's own files. `repairMiniLm` removes the hub's file list and dangling links, and the snapshots only if the model is still half there; the blobs always stay. While MiniLM is not on disk, main also sends huggingface.co one HEAD (3 s) to choose `HF_HUB_OFFLINE` for that launch. "Whole" (`hfModelState`) copies huggingface_hub 1.33's local lookup and the files MiniLM's loader reads: re-check both on every pin bump. | `configBridge.ts`, `sidecar.ts`. |
| Everything else | None. OWUI is a black box. | No DB poking (its database is only copied or moved as a whole file, never opened: a copy before a new version's first start, `sidecar.ts` `keepDbBeforeEngine`, OWUI_START_PLAN; the repair button's move and restore, OWUI_REPAIR_PLAN), no template/CSS edits, no internal imports. |

### Verified OWUI config surface (re‑verify per pinned version; authoritative list = `shell/src/main/configBridge.ts`)

Connection: `OPENAI_API_BASE_URL` + `OPENAI_API_KEY` (the farm is OpenAI‑compatible via LiteLLM;
`ENABLE_OLLAMA_API=false` so OWUI never talks to Ollama directly). The exact env the shell sets
(values from `configBridge.ts`):

- **Always:** `DATA_DIR`=<chosen, default `<userData>/owui-data`> · `WEBUI_SECRET_KEY`=<hex generated once
  into `<userData>/.webui-secret-key`> · `WEBUI_AUTH=false` · `ENABLE_PERSISTENT_CONFIG=false` ·
  `ENABLE_VERSION_UPDATE_CHECK=false` · `ENABLE_OLLAMA_API=false` · `RAG_FULL_CONTEXT` (**adaptive**:
  `'true'` — whole‑document answers — when the farm's `backend.contextPerSlot` ≥ 24576 or is not advertised,
  else `'false'`; full injection produced hard ContextWindowExceededErrors on small‑context farms) ·
  `FULL_TEXT_THRESHOLD`=`8000`, on those small farms only: since 0.13.1 Open WebUI sends any file of up to 50,000 characters whole
  even with `RAG_FULL_CONTEXT=false`, which one file is enough to overflow them; above 8,000 characters it is searched again
  (`docs/spike/runs/owui_small_farm_check.sh`, **re-run it on every pin bump**; PASS on 0.14.3, 2026-12-31) ·
  `RAG_SYSTEM_CONTEXT` (the same as `RAG_FULL_CONTEXT`; owner 2026-11-20: a whole document goes at the end of the
  system message, the same bytes every turn, so the farm reads it once per chat instead of at every question:
  0.13–0.15 s instead of 5.3 s for the 2nd and 3rd questions about ~100k tokens on 0.13.3; passages in retrieval mode
  stay by the question; `docs/spike/runs/owui_doc_check.sh` proves the placement, **re-run it on every pin bump**; PASS on 0.14.0, 2026-12-10, and on 0.14.3, 2026-12-21) ·
  `RAG_TOP_K=8` (always set; read only in retrieval mode) · `ENABLE_LOCAL_WEB_FETCH=true` (OWUI's SSRF guard
  otherwise refuses attaching any LAN/intranet page — matrix‑verified) · `ENABLE_RETRIEVAL_QUERY_GENERATION=false`
  (with files attached OWUI otherwise runs a hidden extra LLM call whose output full‑context mode never uses;
  `ENABLE_SEARCH_QUERY_GENERATION` stays on) · `DEFAULT_MODEL_METADATA={"capabilities":{"vision":true,"file_context":true}}`
  (+ `"web_search":true` with a farm SearXNG; `file_context` is 0.13's "Preload files": an attached file goes into the
  conversation as on 0.11.4) · `ENABLE_DIRECT_INTEGRATIONS=true` (0.12.4 to 0.13.3: a person's own tool servers in chats, where Blender's
  was until 2026-11-27; gone in 0.13.4, which dropped those servers; 0.14.0 no longer reads the name at all, still set,
  harmless) · `AUDIO_STT_ENGINE=''` + `WHISPER_MODEL=base` (local STT, unless
  the farm advertises speech to text, below) · `AUDIO_TTS_SPLIT_ON=punctuation` (OWUI's default, restated: Call mode
  speaks a streamed reply sentence by sentence) ·
  `AUDIO_TTS_ENGINE=''` · the **TTFT trio** `ENABLE_FOLLOW_UP_GENERATION`/`ENABLE_TAGS_GENERATION`/
  `ENABLE_AUTOCOMPLETE_GENERATION` = `false` (OWUI's background calls would otherwise queue ahead of the user
  on llama‑server's single slot; title generation stays ON) · `TASK_MODEL_PARAMS={"chat_template_kwargs":
  {"enable_thinking":false},"think":false,"max_tokens":1000}` (owner decision 9, 2026‑10‑04: title and
  web‑search‑query generation answer without thinking — OWUI 0.11 copies it onto those requests; `max_tokens`
  restates the title default it would otherwise drop; chats untouched; 0.10.x ignores it — the Computer's
  lists, JSON, agent steps and code answers (an Instruction with a code kind, owner 2026‑11‑14) send the same pair unless a person ticks the canvas toolbar's **Think all**
  box, `pref:computeThink`, default `DEFAULT_THINK` = off, MCP runs included; its yes/no decisions, Condition
  and Filter, think either way, `THINKING_TASKS`, owner 2026‑10‑05 from a measurement) · `DEFAULT_LOCALE=en-US`
  (+ Chromium `--lang en-US`) · `ANONYMIZED_TELEMETRY=false` · `DO_NOT_TRACK=true` · `SCARF_NO_ANALYTICS=true` ·
  `RAG_EMBEDDING_MODEL_AUTO_UPDATE=false` (no per-boot huggingface.co revision check; a missing MiniLM is still
  downloaded, and a half-downloaded one is repaired before the start so it is too) · `HF_HUB_OFFLINE=1` when the
  models test as cached (every needed file in the snapshot `refs/main` names), else `HF_HUB_ETAG_TIMEOUT=2` —
  plus, per launch and outside `buildSidecarEnv` (so `repoint`'s env comparison never sees it), `HF_HUB_OFFLINE=1`
  when MiniLM is not whole on disk (missing or half there: `miniLmState()` not `cached`), no proxy is set in the environment (`HTTPS_PROXY`/`HTTP_PROXY`/`ALL_PROXY`, either
  case), and huggingface.co does not answer a 3 s HEAD sent through Electron's `net.fetch` (the system proxy);
  `HF_HUB_ETAG_TIMEOUT=2` stays set beside it. A data folder that indexes on the farm needs only whisper-base cached
  for `HF_HUB_OFFLINE=1`, and gets no MiniLM repair and no HEAD.
- **Document search** (when the data folder's contract, `DATA_DIR/lol-embedding.json`, or the farm's advertised
  `embed.contract` is one this client knows — `configBridge.ts` `EMBEDDING_CONTRACTS`): `RAG_EMBEDDING_ENGINE=openai` ·
  `RAG_EMBEDDING_MODEL=embeddinggemma-2` · `RAG_OPENAI_API_BASE_URL=<embed.url>/v1` (NEVER unset: OWUI then falls back
  to the chat address) · `RAG_OPENAI_API_KEY=<embed key>` (fetched through the farm password on a keyed farm) ·
  `RAG_EMBEDDING_QUERY_PREFIX="task: search result | query: "` · `RAG_EMBEDDING_CONTENT_PREFIX="title: none | text: "`
  (OWUI 0.11.4 prepends them; no field name) · `RAG_EMBEDDING_BATCH_SIZE=32` · `RAG_EMBEDDING_CONCURRENT_REQUESTS=2` ·
  `RAG_EMBEDDING_TIMEOUT=300`. A folder with a contract on a farm that does not offer it: the same, with
  `RAG_OPENAI_API_BASE_URL=http://127.0.0.1:0/v1` (port 0: nothing listens, an upload fails at once) and
  `RAG_OPENAI_API_KEY=sk-lol-none`. The env changes only with the farm's service or the folder's marker.
  **An Intel Mac** with a folder that has no contract (`miniLmRuns`, 2027-01-02): the same engine pointed nowhere, with the model named `none`, in place
  of MiniLM. The last PyTorch made for that Mac is 2.2.2 and OWUI's transformers 5 asks for 2.4, so importing its document model ended OWUI's start. The
  person is told that documents need a farm that indexes them (`INTEL_MAC_NOTICE`).
- **With a farm:** `ENABLE_OPENAI_API=true` · `OPENAI_API_BASE_URL=http://<host we reached it at>:<proxyPort>/v1`
  · `OPENAI_API_KEY`=<farm password> or `sk-lol-lan` · `DEFAULT_MODELS`=<the farm's default id, when listed>.
  **Without:** `ENABLE_OPENAI_API=false` (a no‑farm boot must not fall back to api.openai.com).
- **SearXNG** (when advertised): `ENABLE_WEB_SEARCH=true` · `WEB_SEARCH_RESULT_COUNT=5` ·
  `WEB_SEARCH_CONCURRENT_REQUESTS=10` · `WEB_FETCH_MAX_CONTENT_LENGTH=12000`; then, while the MCP listener is up
  (web search v2, 2026-10-05): `WEB_SEARCH_ENGINE=external` · `EXTERNAL_WEB_SEARCH_URL=http://127.0.0.1:41995/web/search`
  · `EXTERNAL_WEB_SEARCH_API_KEY`=<per-install mcpToken>; else `WEB_SEARCH_ENGINE=searxng` ·
  `SEARXNG_QUERY_URL=<url>/search?q=<query>` · `SEARXNG_LANGUAGE=auto`. No external page loader
  (`WEB_LOADER_ENGINE` stays unset): attaching a LAN page keeps working through `ENABLE_LOCAL_WEB_FETCH`.
- **Kokoro** (when advertised): `AUDIO_TTS_ENGINE=openai` · `AUDIO_TTS_OPENAI_API_BASE_URL=<ttsUrl>` ·
  `AUDIO_TTS_OPENAI_API_KEY=sk-lol-tts` · `AUDIO_TTS_MODEL=<ttsModel|kokoro>` · `AUDIO_TTS_VOICE=<ttsVoice|af_heart>`.
- **Speech to text** (when advertised with a key, 2026-10-09): `AUDIO_STT_ENGINE=openai` ·
  `AUDIO_STT_OPENAI_API_BASE_URL=<stt.url>/v1` (OWUI appends `/audio/transcriptions` and trims no slash) ·
  `AUDIO_STT_OPENAI_API_KEY=<stt.key>` (fetched through the farm password on a keyed farm) ·
  `AUDIO_STT_MODEL=<stt.model|whisper-1>`. OWUI's Call mode (0.11.4, unmodified) then does the voice mode: the
  browser ends a phrase after 2 s of silence (hard-coded in its frontend), the recording is written down on the farm,
  the reply streams and each sentence goes to Kokoro as soon as it is complete; a person can interrupt by speaking
  only with OWUI's own setting *Allow voice interruption in call* (off by default).
- **OCR** (when advertised): `CONTENT_EXTRACTION_ENGINE=external` · `EXTERNAL_DOCUMENT_LOADER_URL=<extract.url>`
  · `EXTERNAL_DOCUMENT_LOADER_API_KEY=<extract.key>` (the key fetched through the farm password on a keyed farm;
  `sk-lol-ocr` when there is none, because OWUI's loader needs a non-empty key). The URL is sent without trailing slashes.
- **The Computer's MCP server** (2026-09-27, when its port is free): `TOOL_SERVER_CONNECTIONS=[{type:"mcp",
  url:"http://127.0.0.1:41995/mcp", auth_type:"bearer", key:<per-install mcpToken>, config:{enable:true},
  info:{id:"lol-computer", name:"LlmOnLan Computer", description:"Build and run graphs on the LlmOnLan Computer, and write prompts for ComfyQ's image, video and audio models (this computer only)."}}]`
  — OWUI 0.11.4's own tool-server setting (config.py), no OWUI change. Set once at boot, before the first spawn, so it
  never makes `repoint`'s env differ (the description's change of 2026-11-02 reaches OWUI at the first start after the update, no extra restart).
- **The creative apps as one tool server** (2026-12-29, [APPS_DOOR_PLAN](../plans/APPS_DOOR_PLAN.md) step 1, released in v0.2.33;
  the same listener and bearer): an entry `{type:"mcp", url:"http://127.0.0.1:41995/apps", auth_type:"bearer", key:<the same
  mcpToken>, headers:{"x-lol-chat":"{{CHAT_ID}}"}, config:{enable:true}, info:{id:"lol-apps", name:"Apps on this computer", …}}`.
  - **The chat's id by a public setting:** OWUI fills the templates of a connection's `headers` at each call (0.14.3
    `utils/headers.py`, `utils/tools.py`), so the door gives each chat its own folder and its own app process. A temporary
    chat sends an id of its own. No id: one shared folder a day.
  - **Selected in new chats** by the page (`app.js` `selectAppsDoor`): `ui.tools` gets `server:mcp:lol-apps`, and
    `ui.lolAppsDoor` keeps what was last written, so it writes only when that value changes (*Let the chat suggest*:
    on every computer since 2026-12-30, before that only where a creative app was); a person who takes the tool out keeps it out. It is the write already there for Blender, one more name in it (the owner's yes, 2026-12-29).
  - **What a plain chat already carries** (one real request captured on 0.14.3): 32 tools of OWUI's own, 43,000 characters of
    definitions with ours, about 11,000 tokens before the first word. The door adds 5 tools and 750 to 1,000 tokens, with 3 to 15 apps in its list.
  - A tool's picture reaches the model as a next user message; an `isError` answer as `{"error": …}`, its pictures dropped.
    A call left waiting 240 s on the file window came back (its limit: 300 s).
  - **A page reuses a picture by its address**, `no-store` or not: a file saved again under its name needs another link
    (`&v=<moment of writing>`), or the answer shows the old picture beside the new words.
- **ComfyQ as its own tool server** (2026-12-22, [COMFYQ_PLAN](../plans/COMFYQ_PLAN.md) step 4; the same listener and bearer,
  with the Computer's): a second entry `{type:"mcp", url:"http://127.0.0.1:41995/comfyq", auth_type:"bearer", key:<the same
  mcpToken>, config:{enable:true}, info:{id:"lol-comfyq", name:"ComfyQ", description:"Make pictures, videos and sounds with
  ComfyQ's machines on this network (a real job in their shared queue)."}}`. A person switches it on in a chat's tools; nothing
  selects it. Its five tools (`list_models`, `model_guide`, `generate`, `get_result`, `cancel_job`, `shell/src/main/comfyqTools.ts`)
  are answered in main through the active farm's `/lol/comfyq*` relay. Read in 0.14.0's code: a tool call waits 300 s at most
  (`AIOHTTP_CLIENT_TIMEOUT`, so `get_result` waits 4 minutes a call); an MCP tool gets only the model's arguments, never the
  chat's files; an MCP `image` or `audio` result becomes a file of the message, kept in OWUI's data folder and **drawn only
  inside the tool call's collapsed block** (0.14.0, a real Flux picture, 2026-12-23): so `get_result` also gives a
  picture as a Markdown image for the answer, served by our listener, which OWUI's page draws. Checked
  against 0.14.0 on 2026-12-22: listed as `server:mcp:lol-comfyq`, its instructions in the system prompt, `list_models` run in
  a chat sent as the page sends it (`d1222rel/owui-comfyq.js`, a scratch script). **Pictures reach the model inline:**
  before each model call OWUI turns an `image_url` that is an address or its own `/api/v1/files/<id>/content` into a
  `data:` URL (0.14.3 `utils/middleware.py` `convert_url_images_to_base64`, called from `process_chat_payload`), and
  gives a tool's picture to the model as a user message holding one; so the farm's seat gate, which refuses a picture
  named by an address (2026-12-23), refuses none of OWUI's. **Re-run on every pin bump:**
  `docs/spike/runs/owui_comfyq_check.js` (listed; the 240 s wait on the real clock, answered under OWUI's 300 s and
  handed to the model; the picture kept, the video's link served; every body the model gets passes the gate's
  `bodyRefusal`, a tool's picture and a person's attached one inline; since 2026-12-23 also 4: the picture as a Markdown
  image in the answer, its link served, and drawn by OWUI's own page in a headless Edge). PASS on 0.14.0 and 0.14.3,
  2026-12-23 (point 4 failed on the code before the fix).
  **Since [COMFYQ_HANDOVER_PLAN](../plans/COMFYQ_HANDOVER_PLAN.md)** (2026-12-29, released in v0.2.33) the same entry (id, address,
  bearer) is answered by **ComfyQ's own server**: main asks a ComfyQ machine its words and tools and hands each call to it
  (`shell/src/main/comfyqOwn.ts`), so Open WebUI's setting never changes and never restarts for a machine. The tools are
  ComfyQ's: `comfyq_list_cards`, `comfyq_card_guide`, `comfyq_generate`, `comfyq_job`, `comfyq_cancel` (`comfyq_upload` is
  not offered; since COMFYQ_FROM_CHAT_PLAN, after v0.2.34, `comfyq_give_file` stands in its place, and the entry sends
  `headers:{"x-lol-chat":"{{CHAT_ID}}"}`, as the creative apps' entry does). A sound or a video is a line of the answer that the
  page plays (`<audio>`, the address, `</audio>`, each alone on its line; seen in 0.14.3's page, 2026-12-30). A chat whose tool was on keeps it (the id is the same). **Re-run on every pin bump:**
  `docs/spike/runs/owui_comfyq_own_check.js` (a farm's model, a ComfyQ machine read only; `LOL_CQ_REAL=1` books one job).
  PASS on 0.14.3, 2026-12-29, with Qwen4 on Basalt, read only and with one real picture. **And** `owui_comfyq_picture_check.js`
  with `LOL_CQ_SET=files` (every kind of card, the file window answered by a script, ComfyQ a stand-in: no job is booked).
  `owui_comfyq_check.js` still
  walks the farm's relay, kept for one release (`comfyqThroughFarm` in `shell-settings.json`).
- **Twinmotion's own MCP server** (2026-12-23, [TWINMOTION_MCP_PLAN](../plans/TWINMOTION_MCP_PLAN.md); while Preferences'
  Twinmotion switch is on): `{type:"mcp", url:"http://localhost:<port>/mcp", auth_type:"none", config:{enable:true},
  info:{id:"lol-twinmotion", name:"Twinmotion", …}}`, listed as `server:mcp:lol-twinmotion`. Read in 0.14.0's code:
  `auth_type` other than bearer, session or an OAuth type sends no header. Checked against a stand-in that answers as
  Twinmotion's page says (127.0.0.1 only, no key, tools named `EnvironmentToolset.SetTimeAndLocation`), on 0.14.0 and
  0.14.3: OWUI reaches `localhost` on IPv4, offers the model `lol-twinmotion_EnvironmentToolset_SetTimeAndLocation`
  (dots become `_`) and calls the dotted name on the server, with no Authorization and no Origin; the answer reaches the
  model. **Re-run on every pin bump:** `docs/spike/runs/owui_twinmotion_check.js`. Then run against the owner's real
  Twinmotion on 2026-12-23 (its server answering as 5.8.4; [client](client.md)).
- **The Unreal Editor's own MCP server** (2026-12-23, [UNREAL_MCP_PLAN](../plans/UNREAL_MCP_PLAN.md); while Preferences'
  Unreal switch is on): `{type:"mcp", url:"http://127.0.0.1:<port>/mcp", auth_type:"none", …, info:{id:"lol-unreal",
  name:"Unreal Editor", …}}`, listed as `server:mcp:lol-unreal`. Checked against a stand-in with the editor's four
  meta-tools and its Origin allow-list (a request with another Origin refused) on 0.14.0 and 0.14.3: OWUI's server sends
  no Origin, so it passes; the model's `call_tool` reaches the server with its tool name and arguments. **Re-run on every
  pin bump:** `owui_twinmotion_check.js <port> unreal`. Then run against a real editor on 2026-12-23 (unreal-mcp
  5.9.0): a screenshot the model saw was shown by OWUI only inside the collapsed *Explored* group.
- **Open WebUI's own image making and editing, answered with ComfyQ** (2026-12-23,
  [OWUI_IMAGE_EDIT_PLAN](../plans/OWUI_IMAGE_EDIT_PLAN.md), since v0.2.31). **The env, set only while the active
  farm's ComfyQ plugin is switched on** (its beacon's `plugins.comfyq.enabled`, carried in the farm context and the saved
  `lastFarmComfyq`, so a cold launch boots with it):
  - generation: `ENABLE_IMAGE_GENERATION=true`, `IMAGE_GENERATION_ENGINE=openai`,
    `IMAGES_OPENAI_API_BASE_URL=http://127.0.0.1:41995/images/v1`, `IMAGES_OPENAI_API_KEY=<the mcpToken>`,
    `IMAGE_GENERATION_MODEL=comfyq-picture`;
  - editing: `ENABLE_IMAGE_EDIT=true`, `IMAGE_EDIT_ENGINE=openai`, `IMAGES_EDIT_OPENAI_API_BASE_URL` (the same address),
    `IMAGES_EDIT_OPENAI_API_KEY=<the mcpToken>`, `IMAGE_EDIT_MODEL=comfyq-edit`.

  (`configBridge.ts` `imagesEnv`). **How Open WebUI uses it, read in its code:**
  - 0.14.3 turns these values into *image connections* (`utils/images/connections.py` `migrate_legacy_image_config`).
    With `ENABLE_PERSISTENT_CONFIG=false` it rebuilds them from the env at every start, and folds both into one
    connection with two models because they share an address and key. 0.14.0 reads them as two engines.
  - With the chat's *Image* switch on (`features.image_generation`) and native tools, its own `generate_image` is
    offered. The model passes `image_urls` (the attached file's `/api/v1/files/<id>/content`, which Open WebUI lists to
    it in `<attached_files>`, or an earlier result's).
  - Open WebUI loads each picture and posts multipart to `…/images/edits` (`image[]`), or JSON to
    `…/images/generations`. It reads back `data[].b64_json`.
  - The listener answers through the farm's ComfyQ relay (`comfyqImages.ts`): one job per request, the open model of
    the right kind.
  - **What the model knows of it** (0.14.3, one request of each kind recorded 2026-12-30): with the switch on, a 33rd tool,
    `generate_image`, whose description names no engine; with it off, nothing, and a call to it is answered *Error: Tool
    "generate_image" not found.* (`utils/middleware.py` `execute_tool_call`), which our words tell the model how to read. The tool's result holds each picture's `id`,
    `url`, `name` (always `generated-image`) and `content_type` (`routers/images.py` `upload_image`): no word of our answer
    reaches the model, except an error's message (`raise_for_provider_status`). So who made the picture is said by the
    *ComfyQ* tool's own words (`IMAGE_SWITCH`). An attached picture stays in `<attached_files>` beside its message for the
    rest of the chat (`utils/middleware.py` `add_file_context`): it is not attached again when the switch comes on later.
    **Re-run on every pin bump:** `docs/spike/runs/owui_comfyq_picture_check.js` (the owner's conversation on a farm's real
    model, ComfyQ and the farm's relay stand-ins: no job is booked).
  - 0.14.0 waits 300 s at most, so there a job not done in 280 s is cancelled. 0.14.3 sets no limit, so there the answer
    follows ComfyQ's queue, up to 30 minutes (`imagesWaitMs`, from the installed sidecar's version).

  Run on 0.14.0 and 0.14.3 by `docs/spike/runs/owui_image_edit_check.js`, which uses our env, our listener and a
  stand-in relay (`LOL_IMG_REAL=1` books real jobs). **Re-run on every pin bump.** No new call into Open WebUI: it calls
  us.
- **Blender's mcpo** (2026-11-27, [BLENDER_TOOLS_ENV_PLAN](../plans/BLENDER_TOOLS_ENV_PLAN.md); while Preferences' Blender
  switch is on): a second `TOOL_SERVER_CONNECTIONS` entry, `{type:"openapi", url:"http://127.0.0.1:<mcpo's port>/blender"`
  (mcpo's config mounts Blender Lab's server there, since 2026-11-28),
  path:"/openapi.json", auth_type:"bearer", key:<a key per app run>, config:{enable:true}, info:{id:"lol-blender",
  name:"Blender", …}}`, which OWUI lists as the tool `server:lol-blender`. mcpo's port (8765 when free) is chosen before
  OWUI's first start and kept for the app's run, so a launch with Blender on starts OWUI once; the switch, or a port
  mcpo had to change, restarts OWUI (`sidecar.ts` `reloadToolServers`: this value alone is compared, never during a
  start). Without Redis, OWUI fetches an OpenAPI server's spec again at each tool listing, so mcpo may come up after
  OWUI. Admin-only (no `access_grants`), which the one local user is. Checked on a real 0.13.3 with a stand-in mcpo
  (DEVLOG 2026-11-27 02:35): listed once it answers, and a chat's tool call run by OWUI against it, the bearer sent.
- The supervisor adds `PYTHONUTF8=1`, `PYTHONIOENCODING=utf-8` and `PYTHONNOUSERSITE=1`, and takes from the shell's
  environment **only the variables a program needs to run, by name** (`sidecar.ts` `inheritedEnv`, compared without
  case; SIDECAR_ENV_PLAN, approved by the owner 2026-12-21, *since v0.2.31*: up to v0.2.30 the whole
  environment is inherited, and the test build 0.2.30+n41 drops seven measured names). Windows: `SystemRoot`, `windir`,
  `SystemDrive`, `PATH`, `PATHEXT`, `ComSpec`, `TEMP`, `TMP`, `USERPROFILE`, `HOMEDRIVE`, `HOMEPATH`, `APPDATA`,
  `LOCALAPPDATA`, `ProgramData`, `NUMBER_OF_PROCESSORS`, `PROCESSOR_ARCHITECTURE`, `OS`, `USERNAME`, `COMPUTERNAME`; the
  Mac and Linux: `PATH`, `HOME`, `USER`, `LOGNAME`, `SHELL`, `TMPDIR`, `LANG`, `LC_ALL`, `LC_CTYPE`, `TZ`, `XDG_RUNTIME_DIR`,
  `XDG_DATA_HOME`, `XDG_CONFIG_HOME`; everywhere, what the client reads on purpose too: the model cache's place
  (`HF_HOME`, `HF_HUB_CACHE`, `SENTENCE_TRANSFORMERS_HOME`, `XDG_CACHE_HOME`) and a network's proxy and certificates
  (`HTTPS_PROXY`, `HTTP_PROXY`, `ALL_PROXY`, `NO_PROXY`, `SSL_CERT_FILE`, `SSL_CERT_DIR`, `REQUESTS_CA_BUNDLE`,
  `CURL_CA_BUNDLE`). **So an Open WebUI variable a person set on their computer has no effect on the chat** (Preferences
  is where the client is set). Why (review 2026-12-21 M3, measured on the released 0.14.0): `DATABASE_URL` put the
  database outside the data folder, the plural `OPENAI_API_BASE_URLS`/`OPENAI_API_KEYS` sent the model list to another
  server, `PYTHONHOME` stopped the start, `PYTHONPATH` and a person's own packages replaced the bundle's; and 0.14.0
  reads 983 names. **Checked on Windows (2026-12-21 13:5x):** the released sidecar through the built client's filter,
  with those and `STORAGE_PROVIDER=s3`, `WEBUI_NAME`, `UVICORN_WORKERS=4`, `ENABLE_SIGNUP` set: ready in 28 s, signed
  in, the farm's model only, *"Open WebUI"* from `/api/config`, its database in the data folder. **The release check
  with `--hostile` passed on the packed client** (2026-12-22, night n° 43, on Open WebUI 0.14.3 and 0.14.0: every phase,
  the names reaching nothing); started unfiltered, 0.14.3 showed what each would do: *"A Stranger (Open WebUI)"*, the
  stranger's model only, the PDF sent to the stranger's bucket, the database elsewhere, and with `UVICORN_WORKERS=4` the
  bundle's launcher started again in each worker, never ready (`ENABLE_SIGNUP` changes nothing while `WEBUI_AUTH=false`).
  **Not run:** the Mac, Linux (a human test on the Mac before a release carries it).
  It also sets **`CORS_ALLOW_ORIGIN`** = `http://127.0.0.1:<its port>;http://localhost:<its port>` (`sidecar.ts`, from
  the same `url` the webview loads, at each start; review 2026-11-29 H1): only Open WebUI's own page may call its API
  from a browser. Its default is `*`, and with `WEBUI_AUTH=false` that let a page of any other origin act as its admin.
  Every call the shell makes runs inside that page (`app.js` `executeJavaScript`) or from main, which sends no Origin;
  socket.io takes the same list (`socket/main.py`). Checked on the released 0.13.3: a page of another origin is refused,
  and a chat streams in Open WebUI's own page (DEVLOG 2026-11-29 02:17). **Re-check on every pin bump** that
  `CORS_ALLOW_ORIGIN` still governs both: the class rehearsal does it at each run on the released sidecar
  (`test/rehearsal/run.js` `corsOf`: a foreign origin's preflight gets no CORS header, Open WebUI's own gets its own;
  the report's `owuiSignIn.cors`).
  **What this does not cover** (review 2026-12-21; filed in the plans, the owner's call): CORS is the browser's rule
  between origins. A page the browser takes for Open WebUI's own origin, because the name it was loaded from now
  points at this computer, is not stopped by it, and Open WebUI does not look at the `Host` it is asked under:
  measured on the released 0.14.0 and on 0.14.3, a sign-in and the chat list asked with another site's `Host` and
  `Origin` both answered 200. The client's own servers refuse such a `Host` (the Preview's, the Computer's MCP
  listener); for Open WebUI the browser's own guard against pages reaching this computer is the only one.
  **The lesser answer, chosen by the owner (2026-12-21, since v0.2.31):** Open WebUI's port is **drawn at
  random once per install** between 20000 and 31999 and kept (`shell-settings.json` `owuiPort`, `sidecar.ts`
  `owuiPortOf`; it was 8080 when free), so such a page must find the port first. A port still busy after a second is replaced
  for that start only (`findFreePort`), so the page's address and what Open WebUI's page keeps under it stay put.
  Open WebUI keeps no login (the owner: *"I dont really want a signin"*).

- **Gotcha #1 — persisted URLs beat env.** Connection URLs saved via the admin UI go to OWUI's DB
  and **take precedence over env on later starts.** The shipped strategy: `ENABLE_PERSISTENT_CONFIG=false`
  — env is authoritative on **every** launch, so repointing the farm is just a sidecar restart with new
  env, and no stale persisted URL can win. (OWUI's admin REST API is deliberately NOT used — it's
  session‑only while persistence is off. All the writes go to the user‑settings API
  `POST /api/v1/users/user/settings/update` from the authed webview: the one‑time undo of the old web‑search‑on
  default, the one‑time date line in an empty system prompt, the opt‑in Blender tools' selection for new chats, and
  *Apps on this computer*'s selection for new chats (released in v0.2.33).) Ref: https://docs.openwebui.com/reference/env-configuration/
- **Gotcha #2 — JSON config env.** Open WebUI 0.10.1 did not parse `OPENAI_API_CONFIGS`/`OLLAMA_API_CONFIGS` from
  env (open‑webui#19017); 0.11.4 parsed both (its config.py, read then; not re-read for the 0.13.3 pin). The shell still seeds
  the connection with the simple `*_BASE_URL(S)` env and sets no `*_API_CONFIGS`.

Data locality:
- `DATA_DIR` → user‑chosen local folder (all persistent data lives here: OWUI's, and — in its `lol-client`
  subfolder, the main window's Chromium session — LOL Vibe's history and the Computer's graphs and media;
  File-box outputs in `LOL Studio Projects/`).
- **Document search: the farm computes the vectors, the laptop keeps them** (owner decision 2026-10-08, replacing
  "keep default local embeddings"). A document's text MAY be sent to the farm to be turned into vectors: the farm's
  document search (EmbeddingGemma 2, `farm/src/embed.js`) keeps nothing and logs no text, and the vectors are stored in
  `DATA_DIR` as before. One model per data folder, for good (`DATA_DIR/lol-embedding.json`, written the first time
  the folder meets a farm offering a contract this client knows): vectors of two models cannot be searched together,
  so a folder that adopted the farm's model never falls back to MiniLM (an upload fails on a farm without it, with a
  toast). Until then a folder stays on OWUI's in‑process default (`all-MiniLM-L6-v2`, on this computer), cached in
  the default HF_HOME — `~/.cache/huggingface`, deliberately NOT under `DATA_DIR` so a data‑folder move never
  re‑downloads it; `SENTENCE_TRANSFORMERS_HOME`, `HF_HUB_CACHE`, `HF_HOME` or `XDG_CACHE_HOME` in the inherited
  environment move it, as `hfHubDir` and `miniLmRoot` read them. For such a folder the app writes there only to
  repair MiniLM before a start: a half or damaged copy loses the hub's file list and its dangling links, and its
  snapshots too while it is still half-downloaded, so Open WebUI's loader fetches it again (~92 MB). The downloaded
  bytes (`blobs/`) stay. Never point the embedding engine anywhere but the farm's document search (never Ollama,
  never an unset `RAG_OPENAI_API_BASE_URL`, which falls back to the chat address). With the default‑on farm OCR, an
  uploaded file's raw bytes also go to the farm, for text extraction; nothing is kept there either.
- **Single worker** (default). Default Chroma is a local SQLite client that is not fork‑safe — never
  raise worker/replica counts in the client.

Kiosk/privacy: `WEBUI_AUTH=false` (single‑user, no login — nothing to gate since data is local and
per‑user; first user is auto‑admin); set a stable `WEBUI_SECRET_KEY`; `ANONYMIZED_TELEMETRY=false`,
`DO_NOT_TRACK=true`, `SCARF_NO_ANALYTICS=true`. Do **NOT** enable OWUI's built‑in local inference
engine (inference must go to the farm, not the laptop).
