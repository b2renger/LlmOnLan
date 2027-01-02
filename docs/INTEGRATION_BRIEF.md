<!--
  MACHINE-GENERATED research brief (2026-06-29), produced by a multi-agent
  web-research workflow with an adversarial fact-check pass. It pins down the
  version-specific facts the milestones depend on (OWUI pin + config surface,
  LiteLLM↔Ollama routing, sidecar packaging, electron-builder recipe). Treat the
  "high" confidence rows as actionable and re-verify "medium"/§7 items on the rig.
  This is reference material, not first-party code — see DEVLOG.md for what was
  actually built on top of it.
-->

# LlmOnLan — Integration Brief

> **A dated snapshot, plus the pin-bump notes.** The research is of 2026-06-29, on Open WebUI 0.10.1. The NOTEs
> below record each pin bump since (0.10.2 on 2026-07-01, 0.11.4 on 2026-09-27, 0.13.3 on 2026-11-14, 0.14.0 on 2026-12-10, 0.14.3 on 2026-12-21)
> and what was checked again;
> [What to check again at each pin bump](#what-to-check-again-at-each-pin-bump) gathers those checks. The pin and the
> env have moved since: the pin is `sidecar/OPENWEBUI_VERSION`, and the authoritative env list is
> `shell/src/main/configBridge.ts`, summed up in [context/owui-contract.md](context/owui-contract.md) ▸ *Verified OWUI config surface*. Superseded: §2's
> admin-REST reconcile (never built: the client uses only Open WebUI's user-settings API), §3's "leave
> `RAG_EMBEDDING_ENGINE` empty" (true until the farm's document search, 2026-10-08: see its note) and §5's
> PyInstaller packaging (never built: a standalone CPython, downloaded on first run). Also out of date, checked against
> the code on 2026-12-04: §1's table (its pin is 0.10.1's; and there is no `python -m open_webui`, so
> `sidecar/launcher.py` drives Open WebUI's Typer app), `WEBUI_AUTH` (always `false`, not optional), §6's Electron row (added
> 2026-12-27: ^42 then; both apps run Electron 45 since v0.2.21 and farm-v0.0.56, 45.7.0 since v0.2.28 and farm-v0.0.63), and §5's ports and
> spawn (LiteLLM runs on the farm, never beside the client; Open WebUI takes a port drawn at random once per install and kept, 20000–31999, since
> 2026-12-21 (8080 before; review M4), else a port the system gives, `sidecar.ts` `owuiPortOf` and `findFreePort`; the sidecar is downloaded into `<userData>/sidecar`, not shipped in the installer).

**Project:** Electron client that bundles a pinned, UNMODIFIED Open WebUI and connects it to a LAN LiteLLM + Ollama farm.
**Brief date basis:** mid-2026 verified findings. Every "exact value" below carries a confidence + source note. Treat anything tagged **medium** or flagged in §7 as guidance to re-verify on the rig.

### What to check again at each pin bump

The upgrade itself is a version bump ([sidecar/README.md](../sidecar/README.md), *The upgrade test*). Then, in the
new pin's source and on one box:

- every env name `configBridge.ts` sets still exists, with the same meaning; `WHISPER_MODEL_DIR` is still
  `{CACHE_DIR}/whisper/models`;
- the user-settings API (`POST /api/v1/users/user/settings/update`) round-trips from Open WebUI's page, and
  `GET /api/v1/auths/` answers it signed in by whatever holds the sign-in (a token up to 0.14.1, the cookie from
  0.14.2): the release check reads the date line the page wrote back, and times the chat shown;
- a test script still signs in as a script (`shell/test/owui-signin.js`: 0.14.2+ refuses a browser-looking sign-in);
- Open WebUI's own tool server (`/api/v1/mcp`) still gives the five tools that *LOL Chat's notes and workspace* asks, with our arguments, and still writes nothing when `manage_note` is asked to `view`:
  `REH_SIDECAR=<sidecar> node shell/test/on-electron.js docs/spike/runs/owui_notes_door_check.js` prints `PASSED` (about a minute). A tool renamed there switches the thing off in people's clients, with a sentence: nothing else breaks;
- a schedule is still accepted, and runs: `REH_SIDECAR=<sidecar> node shell/test/on-electron.js docs/spike/runs/owui_automations_check.js` prints `PASSED` (about two minutes; Open WebUI reads a schedule in a process that loads our
  `sidecar/launcher.py` once more: everything in it stays under `if __name__ == "__main__":`);
- the release check's broken database still breaks: its step picks a migration that makes something without looking
  first (0.14.3's newest all look first);
- `TOOL_SERVER_CONNECTIONS` still takes the Computer's `type: "mcp"` entry with `auth_type: "bearer"`;
- Open WebUI still reads the model list only as its page loads (`app.js` `reloadIfFarmBack`);
- `hfModelState` still matches the bundled huggingface_hub's local lookup (1.33 at 0.11.4, 1.33.0 at 0.13.3, 0.14.0 and 0.14.3) and the files MiniLM's
  loader reads;
- the pinned dependencies the build substitutes (onnxruntime 1.23.2 for darwin-x64) still install;
- a `DATA_DIR` of the old pin upgrades (its migrations run, a chat and a user setting survive);
- `alembic.ini`'s `prepend_sys_path` (`..` at 0.13.3, 0.14.0 and 0.14.3): its migrations put it first on `sys.path`, relative to the
  working folder, so `sidecar.ts` starts Open WebUI in `<userData>/logs`, whose parent is the client's own. A new
  relative entry needs that folder again (the release check plants an `h2.py` in the client's working folder's parent
  and fails if Open WebUI imports it);
- whether `OPENAI_API_CONFIGS` / `OLLAMA_API_CONFIGS` are parsed from env (the shell sets neither; §2's note);
- `RAG_SYSTEM_CONTEXT` still keeps an attached document in the system message, the same each turn:
  `bash docs/spike/runs/owui_doc_check.sh <the new pin's open-webui executable> <an empty folder>` prints `PASS` (about
  40 s, no GPU; PASS on 0.13.3, 2026-11-20, on 0.14.0, 2026-12-10, and on 0.14.3, 2026-12-21). A change in Open WebUI's middleware would otherwise undo it silently, and
  the farm would read every document again at each question;
- on a small farm a long file is still searched, not sent whole: `bash docs/spike/runs/owui_small_farm_check.sh` with the same two
  arguments prints `PASS` (about 40 s, no GPU; PASS on 0.14.3, 2026-12-31);
- the tool and picture checks in `docs/spike/runs/` pass again: `owui_comfyq_check.js`, `owui_comfyq_own_check.js`,
  `owui_twinmotion_check.js` (a second time with `unreal`) and `owui_image_edit_check.js`
  ([context/owui-contract.md](context/owui-contract.md) says what each proves);
- `CORS_ALLOW_ORIGIN` still governs the API and socket.io (the class rehearsal checks it, `shell/test/rehearsal/run.js`
  `corsOf`).

---

## 1. Open WebUI pin (version + Python + run command)

| Item | Value |
|---|---|
| **Pin** | `open-webui==0.10.1` (pip package is `open-webui`; import module is `open_webui`, underscore) |
| **Python** | `>= 3.11, < 3.13` — i.e. **3.11 or 3.12 only; 3.13 is NOT supported.** Build/run against **3.11** (safest, best-tested) |
| **Run** | `open-webui serve` (console script). Fallback if not on PATH: `python -m open_webui serve` |
| **Default bind** | host `0.0.0.0`, port `8080` |
| **Override host/port** | CLI flags only: `open-webui serve --host 0.0.0.0 --port 8080`. **The `PORT` env var is NOT honored by `open-webui serve`** — use `--port` |

> **NOTE (2026-07-01, post-brief): the pin moved to 0.10.2** — `sidecar/OPENWEBUI_VERSION` is the
> single source of truth. The 0.10.1 facts here (Python range, console script, `--port`, license rider,
> External Document Loader contract) were re-verified to hold on 0.10.2.
>
> **NOTE (2026-09-27): bumped to 0.11.4.** The changelog 0.11.0–0.11.4 has no breaking change to any env var or API
> the shell uses; the standard pip package still pins sentence-transformers 5.5.1, faster-whisper 1.2.1 and
> onnxruntime 1.26.0 (the darwin-x64 substitution still applies). **Tool servers (2026-09-27):**
> `TOOL_SERVER_CONNECTIONS` (config.py:382) takes `type: "mcp"` entries with `auth_type: "bearer"` + `key`;
> the shell sets one for the Computer's MCP server, and OWUI's MCP client (streamable HTTP, JSON responses)
> was verified against it on the rig — the model built a graph through it. The one dependency REMOVED is langchain-community (OWUI now ships
> its own readers; none of our surface imports it); rapidocr stays (3.9.2).
> Every env name configBridge.ts sets was found in the 0.11.4 source; WHISPER_MODEL_DIR is still
> `{CACHE_DIR}/whisper/models`. Smoke-tested standalone on this box: a cold boot in 22 s, /api/version 0.11.4,
> auth off, signin → token, GET /api/v1/auths/ 200, the user-settings write round-trips; and an UPGRADE of a
> 0.10.2 DATA_DIR (8 alembic migrations, no error) keeps a chat and a user setting written under 0.10.2.
> The full client has run on 0.11.4 since (RIG_CHECKLIST's open items moved to HUMAN_TESTS); macOS's microphone
> and camera are HUMAN_TESTS E2.
>
> **NOTE (2026-11-14): bumped to 0.13.3** (owner: the security fixes of 0.12.5, 0.13.0 and 0.13.1, before the class).
> Read in the 0.13.3 package and run on this box (DEVLOG 2026-11-14). **Two defaults changed what students use, and
> two env values keep them** (the owner, asked that day: "we should keep the document and blender tool working"):
> - 0.13.1, "Preload files": with native function calling, the default, an attached file is no longer put into the
>   conversation unless the model's capability `file_context` is on (`utils/tools.py` `is_file_context_enabled`).
>   `DEFAULT_MODEL_METADATA` now carries `file_context: true` (merged under any per-model value, `utils/models.py`).
>   Nothing changes for the person: they attach as before.
> - 0.12.4, "Direct Integrations" (off by default): a person's own tool servers, as the renderer registers Blender's
>   through the user-settings API, are dropped from chats (`main.py`: `tool_servers = None`).
>   `ENABLE_DIRECT_INTEGRATIONS=true`. It does not gate `TOOL_SERVER_CONNECTIONS`: a fresh 0.13.3 with the Computer's
>   entry lists `server:mcp:lol-computer` in `/api/v1/tools/`.
>
> Both are env (invariant 4); invariant 5's "no LOL code changes" was read as "env is configuration", and the owner
> chose to keep both features. Also: `RAG_TOP_K`'s default became 10, ours stays 8 (env wins);
> `WEB_SEARCH_CONCURRENT_REQUESTS` now limits searches to the provider, and the old meaning is
> `WEB_LOADER_CONCURRENT_REQUESTS`, whose default is 10 (ours): no change. Same: requires-python `>=3.11,<3.13`,
> huggingface_hub 1.33, onnxruntime 1.26.0. Checked on 0.13.3: signin → token, `GET /api/v1/auths/` 200, the
> user-settings write reads back; a copied data folder (schema of 0.10.1) migrated (24 alembic steps), kept its chat,
> and the client's window ran a chat through the live farm and answered from an attached text file (1 source).
> **The migration is one-way** ("rolling updates are not supported"): the client now copies `webui.db` (and its
> `-wal`) to `webui.db.before-owui-<version>` before a version first starts on a folder (`sidecar.ts`
> `keepDbBeforeEngine`). Not checked: the Blender tools end to end (HUMAN_TESTS A27), Call mode, macOS and Linux.
> Open WebUI shows its "What's New" note once at the first start.
>
> **NOTE (2026-11-27): 0.13.5 tried, not pinned.** It does not start on Windows: `utils/machines/managed.py:48` runs
> `tempfile.mkdtemp(dir='/tmp')` at import ([research/OWUI_0135_2026-11-27.md](research/OWUI_0135_2026-11-27.md)). The
> pin stays 0.13.3 until a release starts on Windows. The same night the Blender tools moved to `TOOL_SERVER_CONNECTIONS`
> (0.13.4 dropped a person's own tool servers). Read again at the bump: an OpenAPI entry listed as `server:<info.id>`
> (`routers/tools.py`); its spec fetched again at each listing without Redis (`utils/tools.py` `get_tool_servers`);
> a new chat's tools from `$settings.tools` when the model names none (`Chat.svelte`, 0.13.3's source map); and
> 0.13.5's chat-history migration, which converts existing chats.
>
> **NOTE (2026-12-21): bumped to 0.14.3** (the owner's yes of 2026-12-21 to OWUI_COOKIE_PLAN, with the pin's move: three
> security releases, 0.14.1 to 0.14.3). The client's change came first, on 0.14.0, and passed there: 0.14.2 keeps a
> browser's sign-in in an HTTP-only cookie only, so the page's calls send the token when there is one, else nothing
> (the plan; the owner chose no login). The bump itself is the pin file and these notes. **Checked:** the release
> check passed on the packed client with 0.14.3 (Open WebUI ready 14.9 s, the chat shown 1.9 s after it, the page's
> date line written, the PDF read by the farm, the quit, the kill, the repair) and with 0.14.0; `owui_doc_check.sh`
> PASS on both; a 0.14.0 folder with a chat and a user setting started on 0.14.3: both kept (migrations to
> `a8c3e5f2d917`); no env name the client sets is read by 0.14.0 and not by 0.14.3; `alembic.ini` and
> huggingface_hub (1.33.0) unchanged, onnxruntime still `==1.26.0`; `TOOL_SERVER_CONNECTIONS`' `type: "mcp"` entry
> with `auth_type: "bearer"` still has its branches in `utils/tools.py` (read; the lines changed around it are a retry
> cooldown and MCP named as a source). **New dependencies with native code**
> (`python3-saml` with `xmlsec` 1.3.18 and `lxml` 6.1.1, `python-calamine` 0.10.0, `jiter` 0.19.0, `datasets` with
> `pyarrow` 20.0.0 and `xxhash`): cp312 wheels for the five platforms CI builds (PyPI, read 2026-12-21). Gone from the
> requirements: `python-docx`, `python-pptx`, `openpyxl`, `xlrd` and the langchain packages: 0.14.3 reads Word and
> PowerPoint with its own loaders (`retrieval/loaders/local.py`) and spreadsheets with calamine; the client sends
> documents to the farm's reader when the farm has one. **Not checked:** the Mac and Linux (CI builds them at the
> tag), Open WebUI's own Word, PowerPoint and spreadsheet reading without a farm reader, `reloadIfFarmBack`'s
> premise, a chat in Open WebUI calling the Computer's MCP tools or Blender's on 0.14.3 (only read in the source). **One way:** 0.14.0 cannot be put back on a folder 0.14.3 migrated (the client keeps
> `webui.db.before-owui-0.14.3`); a laptop on a client older than the cookie sign-in that clicks *Check for
> chat-engine update* gets 0.14.3 and waits long for its chat (every other laptop updates the client first).
>
> **NOTE (2026-12-10): bumped to 0.14.0** (the owner, for v0.2.28), with no LOL code change. Read and run the night
> before ([research/OWUI_0140_2026-12-08.md](research/OWUI_0140_2026-12-08.md) ▸ *The run*): it starts on Windows; 56
> of the env names the client sets are still read, the renamed ones (13 `RAG_*`, `TASK_MODEL_PARAMS`, the loader's,
> web search's, `TOOL_SERVER_CONNECTIONS`) through their old names, and `ENABLE_DIRECT_INTEGRATIONS` no longer at all
> (harmless: the Computer's and Blender's tool servers come from `TOOL_SERVER_CONNECTIONS`, both reach a chat); a
> 0.13.3 folder upgrades with every chat, branch and file kept (15 migrations, among them *chat messages only in
> `chat_message` rows*); `owui_doc_check.sh` PASS. **One way:** 0.13.3 exits at once on a folder 0.14.0 migrated
> (*"Can't locate revision"*), so `offerBundle` now offers only a newer Open WebUI, or the same one rebuilt with a higher `BUNDLE_REV`, never an older one (2026-12-10); the client's copy
> `webui.db.before-owui-0.14.0` still holds the old database. New dependencies with native code (`av` 14.0.1,
> `pydantic-monty-runtime` and `-client` 1.6.0) have cp312 wheels for the five platforms CI builds (PyPI, read
> 2026-12-10); onnxruntime is still pinned `==1.26.0`, so the Intel mac rewrite still finds it.
>
> **NOTE (2026-09-27):** the sidecar bundles standalone **CPython 3.12**, not 3.11
> (`sidecar/build-sidecar.mjs`), and a packaged client runs `<userData>/sidecar/python launcher.py serve`;
> only dev runs `sidecar/.venv`'s `open-webui serve` console script (`shell/src/main/paths.ts`).

**Conservative fallback:** v0.10.1 and v0.10.0 both shipped 2026-06-29 (brand-new); v0.10.1 is a single-bug fix on 0.10.0 ("shared-folder read-only chats no longer sign users out"). If you want a release with settling time, the prior stable is **v0.9.6** (2026-06-01). Recommended pin remains **v0.10.1**.

**Licensing — no obligation for this project:** v0.10.1 is BSD-3-Clause + a branding/attribution rider (added in v0.6.6). The rider restricts removing/altering Open WebUI branding above 50 end users / rolling 30 days. **Because LlmOnLan vendors Open WebUI UNMODIFIED with branding intact, the rider imposes no obligation at any scale.** Keep the branding intact and you stay fully compliant.

> Confidence: **high** for all rows. Sources: `releases/tag/v0.10.1`, `blob/v0.10.1/pyproject.toml`, `blob/v0.10.1/backend/open_webui/__init__.py`, `blob/v0.10.1/LICENSE`, `docs.openwebui.com/getting-started/quick-start/`.

---

## 2. OWUI config surface — env seed + admin REST reconcile (the precedence gotcha)

### The core gotcha
`OPENAI_API_BASE_URL(S)` / `OPENAI_API_KEY(S)` are **PersistentConfig (ConfigVar)**. Environment is read **only on the first launch**; thereafter the value is stored in the SQLite `configs` table and **the DB wins** — a single Admin-UI edit pins a stale URL that overrides your env forever after.
> Confidence: **high**. Source: `docs.openwebui.com/reference/env-configuration/` (PersistentConfig + AIOHTTP recovery notes), corroborated in `config.py`.

### Three levers controlling DB-vs-env precedence

| Var | Default | Effect |
|---|---|---|
| `ENABLE_PERSISTENT_CONFIG` | `true` | **`false` = env is always authoritative.** DB never loaded for ConfigVar settings; UI edits apply for the session but are lost on restart. **This is the kiosk/lab move.** |
| `RESET_CONFIG_ON_START` | `false` | One-shot: on next startup, reset persisted config back to env values, then revert. Use once to clear a bad UI-saved URL. |
| (do neither) | — | DB wins after first boot — the gotcha. |
> Confidence: **high**. Source: `docs.openwebui.com/reference/env-configuration/`.

### Env vars to point at the external endpoint (LiteLLM)

| Var | Type / default | Note |
|---|---|---|
| `ENABLE_OPENAI_API` | bool, `True` | master enable (ConfigVar) |
| `OPENAI_API_BASE_URL` | str, `https://api.openai.com/v1` | singular base URL (ConfigVar) |
| `OPENAI_API_KEY` | str | singular key (ConfigVar) |
| `OPENAI_API_BASE_URLS` | str, `;`-separated | plural / load-balanced (ConfigVar) — admin REST reads/writes this list |
| `OPENAI_API_KEYS` | str, `;`-separated | plural keys, positionally paired |
| `ENABLE_OLLAMA_API` | bool, `True` | **set `false`** — OWUI talks only to LiteLLM, never directly to Ollama |

**CRITICAL — set ONE pair only.** Do **not** set both singular and plural OpenAI vars. A config.py bug (issues #19684/#19683) can unconditionally reset the singular `OPENAI_API_BASE_URL` back to the OpenAI default and silently swallow key↔URL mapping errors. For a single LiteLLM endpoint, set only `OPENAI_API_BASE_URL` + `OPENAI_API_KEY` **or** only the plural pair — never both.
> Confidence: **high** for var names/types; **medium** for the precedence bug (from issue reports, not docs). Source: `docs.openwebui.com/reference/env-configuration/`, issues #19684/#19683.

### `*_API_CONFIGS` cannot be set from env
`OPENAI_API_CONFIGS` / `OLLAMA_API_CONFIGS` (per-connection model restrictions, naming, tags) **always initialize to `{}` and are NOT parsed from env** (issue #19017, closed not-planned; base URL + key DO work from env). Set per-connection model restrictions only via the **admin REST API** or Admin UI.
> Confidence: **high**. Source: `issues/19017`, `config.py`.
> *NOTE (2026-11-05): that was 0.10.1. 0.11.4 parses both from env (its `config.py`, `OLLAMA_API_CONFIGS`
> and `OPENAI_API_CONFIGS` read with `os.getenv` as JSON objects). The shell sets neither: the simple
> `OPENAI_API_BASE_URL` + `OPENAI_API_KEY` pair is the whole connection.*

### Admin REST API — reconcile the connection each launch

| Method + path | Purpose |
|---|---|
| `GET /openai/config` | read `{ ENABLE_OPENAI_API, OPENAI_API_BASE_URLS[], OPENAI_API_KEYS[], OPENAI_API_CONFIGS{} }` |
| `POST /openai/config/update` | write same shape (keys list padded to base-URLs length) |
| `GET /ollama/config`, `POST /ollama/config/update` | Ollama equivalents (unused if `ENABLE_OLLAMA_API=false`) |

> Paths are under the `/openai` (and `/ollama`) prefix — **NOT** `/api/v1/...`.
> **Auth:** both require `get_admin_user` — a token/cookie for a user whose `role == 'admin'`. **`WEBUI_AUTH=false` does NOT make these token-free** — `get_current_user` still raises 401 with no `Authorization: Bearer <token>` header or `token` cookie. Send the admin's JWT (from signin) or an API key (Settings > Account).
> A value written here **persists to the DB and beats env on next start** (the same gotcha) — unless `ENABLE_PERSISTENT_CONFIG=false`, in which case a REST/UI write applies for the session and reverts on restart.
> Confidence: **high**. Source: `routers/openai.py`, `utils/auth.py`.

### Recommended strategy for LlmOnLan
1. **Bake the endpoint into env AND set `ENABLE_PERSISTENT_CONFIG=false`** so env is authoritative on every launch and no UI edit can pin a stale URL.
2. If you ever need to reconcile/override at runtime without a restart, drive `POST /openai/config/update` with an admin token — but understand it's session-only while `ENABLE_PERSISTENT_CONFIG=false`.
3. `WEBUI_AUTH=false` (kiosk/single-user) auto-provisions `admin@localhost` / password `admin` on first signin (fresh install only) and mints the JWT + `token` cookie you'd use for the REST API.

---

## 3. OWUI data-locality + privacy env

| Var | Value | Effect |
|---|---|---|
| `DATA_DIR` | `./data` (default) | **Single base dir for ALL local data** — uploads, cache, vector DB, `config.json`, SQLite DB, embedding-model cache. Put on a persistent volume. |
| `WEBUI_SECRET_KEY` | (set explicitly) | Signs JWTs + encrypts data at rest. `open-webui serve` auto-generates + persists `.webui_secret_key` in CWD; **set it explicitly to a stable value** so tokens survive app re-creation. `openssl rand -hex 32`. |
| `RAG_EMBEDDING_ENGINE` | **leave empty** | Empty = local SentenceTransformers (in-process). Do NOT set to `ollama`/`openai`. *NOTE (2027-01-02): never empty on an Intel Mac, where that import ends Open WebUI's start (`configBridge.ts` `miniLmRuns`).* *NOTE (2026-10-08): a data folder that adopted the farm's document search sets `RAG_EMBEDDING_ENGINE=openai` and `RAG_EMBEDDING_MODEL=embeddinggemma-2` at the farm's service (`configBridge.ts` `EMBEDDING_CONTRACTS`; the text goes to the farm, the vectors stay in `DATA_DIR`); MiniLM is left only for a folder that has not met one.* |
| `RAG_EMBEDDING_MODEL` | `sentence-transformers/all-MiniLM-L6-v2` (default) | Local MiniLM; downloaded from HuggingFace on first use unless cached. |
| `OFFLINE_MODE` | `true` (optional) | Sets `HF_HUB_OFFLINE=1` — first-party offline switch. **Requires a pre-seeded HF cache** under `DATA_DIR` or first RAG use fails. *NOTE (2026-09-27): the client never sets `OFFLINE_MODE`; it sets `HF_HUB_OFFLINE=1` itself once both models are on disk (`shell/src/main/configBridge.ts` `hfModelsCached`). Verified on 0.10.2: MiniLM loads from the **default HF hub cache** (`~/.cache/huggingface/hub`, `SENTENCE_TRANSFORMERS_HOME` unset), not `DATA_DIR`; faster-whisper downloads to `WHISPER_MODEL_DIR` = `<DATA_DIR>/cache/whisper/models`.* |
| `WEBUI_AUTH` | `false` (optional, kiosk) | Disables login; auto-creates `admin@localhost`/`admin` on fresh install only. |

**Telemetry off** (consumed by *dependencies*, not OWUI's own code — but correct + harmless to set):
- `ANONYMIZED_TELEMETRY=false` — ChromaDB/PostHog (OWUI's default vector DB). May be a no-op on Chroma ≥1.5.4.
- `DO_NOT_TRACK=true` — cross-vendor convention (HF/Scarf).
- `SCARF_NO_ANALYTICS=true` — Scarf download pixel.
> OWUI's own offline switch is `OFFLINE_MODE`; the three telemetry vars are not in the OWUI env reference but work via dependencies.
> Confidence: **high** (data/privacy rows). Source: `docs.openwebui.com/reference/env-configuration/`, `config.py`, `env.py`, `chroma-core/docs/telemetry.md`.

### Synthesized local-only env recipe
```
ENABLE_OPENAI_API=true
OPENAI_API_BASE_URL=http://<proxy-host>:4000/v1      # set ONLY this pair (not the plural)
OPENAI_API_KEY=sk-1234
ENABLE_OLLAMA_API=false
ENABLE_PERSISTENT_CONFIG=false                       # env stays authoritative
# (or RESET_CONFIG_ON_START=true once to clear a stale DB URL, then remove)
RAG_EMBEDDING_ENGINE=                                # empty = local MiniLM (until the folder adopts the farm's document search, 2026-10-08)
WEBUI_SECRET_KEY=<openssl rand -hex 32>
DATA_DIR=/persistent/volume/data
ANONYMIZED_TELEMETRY=false
DO_NOT_TRACK=true
SCARF_NO_ANALYTICS=true
# OFFLINE_MODE=true   # only with a pre-seeded HF cache
```
> Confidence: **medium** (synthesis; each component independently **high**).

---

## 4. LiteLLM config.yaml for N Ollama hosts (load-balance + failover)

### Model entry shape
- `model_name` = client-facing alias (what OWUI requests).
- `litellm_params.model` = `ollama_chat/<model>` (hits Ollama `/api/chat`, **recommended** over `ollama/<model>` which hits `/api/generate`).
- `litellm_params.api_base` = `http://<host>:11434` — **required per entry for remote hosts** (the localhost doc snippet omits it only because it relies on the `:11434` default).
- **Same `model_name` across multiple entries → automatic load-balancing + failover** via the built-in router.

### Complete working config (two hosts, one logical model)
```yaml
model_list:
  - model_name: "gemma4:12b"
    litellm_params:
      model: "ollama_chat/gemma4:12b"
      api_base: "http://hostA:11434"
  - model_name: "gemma4:12b"
    litellm_params:
      model: "ollama_chat/gemma4:12b"
      api_base: "http://hostB:11434"

router_settings:
  routing_strategy: simple-shuffle   # DEFAULT + recommended
  num_retries: 2                     # retried on ALTERNATE deployments
  allowed_fails: 3                   # default 3; fails/min before cooldown
  cooldown_time: 30                  # default 5s; secs a dead host stays out

general_settings:
  master_key: sk-1234                # optional; omit for no-auth
```
**Failover semantics:** a dead Ollama host is retried-around (`num_retries`), then cooled down (`allowed_fails` over `cooldown_time`) so traffic shifts to the healthy host. To scale to N hosts, add more identical-`model_name` entries.
> Confidence: **high**. Sources: `docs.litellm.ai/docs/providers/ollama`, `/docs/proxy/load_balancing`, `/docs/routing`.

### Install + run + Python
- **Install:** `uv tool install 'litellm[proxy]'` (current docs form) — equivalently `pip install 'litellm[proxy]'`.
- **Run:** `litellm --config config.yaml --port 4000` (defaults: `--host 0.0.0.0`, `--port 4000`).
- **Python:** **`>=3.10, <3.14`** (litellm v1.91.0) — i.e. 3.10–3.13. **The earlier "≥3.9,<4.0" is REFUTED** (outdated).
> Confidence: **high**. Sources: `/docs/proxy/quick_start`, `/docs/proxy/cli`, `BerriAI/litellm/main/pyproject.toml`.

### Auth + endpoints
- **Auth:** proxy is **unauthenticated by default**. Set `general_settings.master_key` (or `LITELLM_MASTER_KEY` env) — **must start with `sk-`** — to require it. OWUI sends it as `Authorization: Bearer <key>`. If no master_key, any/empty key works (not recommended for production).
- **OWUI points at:** `http://<proxy-host>:4000/v1` (the bare `:4000` also works with OpenAI SDKs); key = the `master_key`.
- **OpenAI-compatible routes:** `GET /v1/models`, `POST /v1/chat/completions` (also without `/v1`), `POST /completions`, `POST /embeddings`.
- **Health probes:** `/health/readiness` and `/health/liveliness` are **UNPROTECTED** — use these for Electron/orchestration probes. `/health` makes a real LLM call per model and **requires auth** (good for confirming both Ollama hosts are reachable: returns `healthy_endpoints`/`unhealthy_endpoints`).
> Confidence: **high**. Sources: `/docs/proxy/virtual_keys`, `/docs/proxy/health`.

---

## 5. Sidecar packaging recommendation (single best approach for a prototype)

**Topology:** two Python sidecars under one Electron host, both bound to **loopback**:
- Open WebUI — `127.0.0.1:8080`
- LiteLLM proxy — `127.0.0.1:4000` (bind loopback-only to keep it off the LAN)
- Wire OWUI → `http://127.0.0.1:4000/v1` via `OPENAI_API_BASE_URL`.
- The LAN-facing Ollama farm is reached only by LiteLLM, not by the Electron host directly.
> Confidence: **medium** (integration design, not a single documented reference; constituent facts all **high**).

### Recommended approach: **PyInstaller → `extraResources` → spawn as child process**
1. **PyInstaller** each Python server (Open WebUI, LiteLLM) into a standalone executable.
2. **electron-builder `extraResources`** copies the binaries **outside `app.asar`** into the resources dir (`Contents/Resources` on mac, `resources/` on win/linux). Reference at runtime via `path.join(process.resourcesPath, '<binary>')`. **A binary cannot be exec'd while packed inside `app.asar`** — `extraResources` (or `asarUnpack`) is mandatory.
3. **Spawn at app startup** via Node `child_process` (`execFile` the packaged binary, not `python script.py`).

**Rationale:** This is the standard community pattern, keeps the Python runtime fully bundled (no system Python dependency on lab machines), and `extraResources` is the electron-builder-recommended home for large sidecar executables. Both `extraResources` and `asarUnpack` ship inside the installer/zip, so **auto-update replaces the sidecar binaries too**.

**Gotchas:**
- **macOS** PyInstaller-spawned binaries can return a null/unkillable handle — **plan a graceful sidecar shutdown** on app quit. On mac you may also need an afterPack `codesign --force --sign - <binary>` so hardened-runtime/Gatekeeper peers don't block the sidecar.
- Set OWUI's sidecar env at spawn time **and** keep `ENABLE_PERSISTENT_CONFIG=false` (§2) so the env-driven endpoint isn't "ignored" after first run.
> Confidence: **high** (pattern + `extraResources` mechanics). Sources: `electron.build/docs/contents/`, `electron/electron#17074`.

> **Note:** the `desktop/` workspace referenced here (a vanilla HTML/JS renderer, no bundler) is the
> **sibling ComfyQ repo's** app that this brief was benchmarked against — it does not exist in LlmOnLan,
> whose Electron client is `shell/`. The PyInstaller+sidecar packaging above was ultimately superseded by
> the standalone-CPython, download-on-first-run sidecar (`sidecar/build-sidecar.mjs` +
> `shell/src/main/sidecarManager.ts`).

---

## 6. electron-builder / electron-updater recipe — deltas vs the CLAUDE.md spec

The CLAUDE.md mentions Electron **^42** (good) and treats `electron-builder` as an ad-hoc-only dep. For LlmOnLan's self-update via GitHub Releases (no paid signing), apply these corrections:

| Item | CLAUDE.md / common assumption | **Corrected value (mid-2026)** | Conf. |
|---|---|---|---|
| **electron-builder** | ^25 (or "ad-hoc only") | **^26 (26.15.x)** — current stable; pairs in lockstep with updater ^6. Stays a **devDependency**. | high |
| **electron-updater** | (not specified) | **^6 (6.8.9)** — **MUST be a real runtime dependency** (packed into the app), not dev. | high |
| **electron** | ^42 | **^42 (42.5.1)** bundles Node 22 — keep. | high |
| **Node floor** | — | electron-builder 26.x `engines.node` = `>=14` — **runs fine on Node 22**. The `>=22.12.0` floor + native-ESM break is **v27-only**; **avoid v27-alpha** for a lab tool. | high |

### GitHub Releases self-update recipe (no paid code-signing)
- **Publish provider:** `build.publish = { provider:'github', owner, repo, releaseType:'release'|'prerelease'|'draft' }`. electron-builder **creates a DRAFT by default**; **the updater only sees PUBLISHED (non-draft, non-prerelease) releases** (`/releases/latest`). Canonical flow: publish as draft → QA → flip to published. Set `releaseType:'release'` for CI to publish immediately.
- **CI:** matrix `[windows-latest, macos-latest, ubuntu-latest]`, each runs `npx electron-builder --publish always` with `env: GH_TOKEN: ${{ secrets.GITHUB_TOKEN }}`. **MUST grant `permissions: contents: write`** or release-create 403s even on a public repo.
  **SUPERSEDED in practice:** electron-builder's GitHub publisher raced its own parallel uploads
  (duplicate/draft releases, 422 `already_exists`, dropped assets in v0.1.2/v0.1.3) — the shipped
  `.github/workflows/release.yml` pre-creates the release with `gh release create`, builds with
  `--publish never` (which still emits the `latest*.yml` manifests), and uploads via
  `gh release upload --clobber`, with `max-parallel: 1`.
- **Windows (NSIS):** **`perMachine:false`** (per-user, no admin) → electron-updater applies updates **silently, no UAC**. This is the load-bearing setting. No cert needed for updates; unsigned `.exe` triggers SmartScreen "Unknown publisher" on **first** download only (in-app updates don't re-trigger it).
- **Linux:** **AppImage** is the auto-updatable target (generates `latest-linux.yml`, no signing). Caveat: the AppImage must be **launched as an AppImage** or the updater logs "APPIMAGE env is not defined".
- **macOS — the one hard signing constraint:**
  - **Auto-update REQUIRES the app be signed.** A completely unsigned mac app **fails to auto-update** (Squirrel.Mac validates the update's signature against the running app). **Ad-hoc signing is the weakest link** — it works in practice for self-built self-updating but is not robustly documented; **validate on the actual target Macs.**
  - Require **both `dmg` AND `zip` mac targets** (zip feeds Squirrel.Mac + generates `latest-mac.yml`; dmg alone breaks auto-update). dmg+zip is the default set.
  - Ad-hoc config: `mac.identity:'-'` (or `null` to skip) + **`hardenedRuntime:false`** (ad-hoc + hardened runtime's library validation rejects the pre-signed Electron framework). Set `CSC_IDENTITY_AUTO_DISCOVERY=false` in CI so a stray keychain cert doesn't hijack signing. Add an afterPack `codesign --force --deep --sign - App.app`.
  - **Build BOTH mac arches (arm64+x64) in the single `macos-latest` job** — separate jobs each emit `latest-mac.yml` and the last writer overwrites the other (#5592/#7975).
  - Gatekeeper first-launch warning is unavoidable without paid notarization (users right-click→Open or `xattr -dr com.apple.quarantine`) — only the first launch, not updates.

> Confidence: **high** for versions/engines/CI/win/linux/mac-target rules; **medium** for ad-hoc mac auto-update reliability and the NSIS install-path wording. Sources: npm registry (live), `electron.build/docs/mac`, `/nsis.html`, `/docs/features/auto-update/`, `/docs/features/github-actions/`, `/docs/migration/v26-to-v27/`, GitHub REST releases docs.

---

## 7. Open questions / verify empirically on the rig

1. **OWUI 0.10.x is brand-new (shipped 2026-06-29).** Decide v0.10.1 (latest) vs v0.9.6 (settled fallback). Re-check `docs.openwebui.com/license` wording at deploy time.
2. **`--port` vs `PORT` env** for `open-webui serve` — confirm against `backend/open_webui/__init__.py` at your exact pinned tag.
3. **Singular vs plural OpenAI env precedence** — set only one pair; verify the config.py reset bug (#19684/#19683) behavior on the pinned release.
4. **`OPENAI_API_CONFIGS` env-parsing** — still `{}`-only in current config.py; confirm a later release hasn't added parsing on your pin (else use REST/UI for per-connection model limits). *NOTE (2026-11-05): 0.11.4 parses it, and `OLLAMA_API_CONFIGS` (§2's note); the shell sets neither.*
5. **`/v1` suffix on the OWUI base URL** — confirm OWUI's URL normalization for your pin; the `/v1`-suffixed base is the safe convention.
6. **Full air-gap RAG** — confirm `OFFLINE_MODE=true` + a pre-seeded HF/sentence-transformers cache path under `DATA_DIR`; exact cache subpath not fully verified. *NOTE (2026-09-27): answered for 0.10.2 — see the `OFFLINE_MODE` row: MiniLM is in the HF hub cache, Whisper under `<DATA_DIR>/cache/whisper/models`, and the client flips `HF_HUB_OFFLINE` itself (docs review SA-2).*
7. **`ANONYMIZED_TELEMETRY` effectiveness** — may be a no-op on Chroma ≥1.5.4; confirm bundled Chroma version.
8. **LiteLLM Python floor** — `>=3.10,<3.14` for v1.91.0; the floor may rise — confirm the version you pin.
9. **macOS ad-hoc auto-update** — the recipe's weakest link; validate end-to-end on real target Macs. Note the v26.0.13+ ad-hoc **Camera/Microphone regression (#9529)** if LlmOnLan ever touches AV devices (it likely doesn't). *NOTE (2026-09-27): it does — the OWUI webview is granted mic and camera (`shell/src/main/index.ts` `configureWebviewPermissions`), voice is a headline feature, and the locked electron-builder is 26.15.3 (≥ 26.0.13). Now a rig check: "macOS ad-hoc build: OWUI voice (mic) and camera prompt and work" (docs/archive/testing/RIG_CHECKLIST.md).*
10. **Windows NSIS install path / no-UAC** — `%LocalAppData%\Programs\<productName>` is clearest for `oneClick:false`+`perMachine:false`; verify the exact folder + silent-update behavior on a real Windows build. The no-UAC guarantee rides on `perMachine:false`.
11. **macOS dual-job `latest-mac.yml` overwrite** — confirm CI builds both mac arches in one `macos-latest` job, and that the afterPack `codesign` step doesn't run on Linux/Windows runners.