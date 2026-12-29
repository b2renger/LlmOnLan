# CREATIVE_APPS_MCP_PLAN: Unreal Engine, Godot and Figma beside Blender in Preferences ▸ Assistant tools

**Status: approved by the owner, 2026-11-30.** The chat, 12:32: "Blender, Unreal, figma and godot write the plan to
be implemented in future sessions", answering the question after
[UNSLOTH_MCP_ENGINES](../research/UNSLOTH_MCP_ENGINES_2026-11-30.md).

- **Waits on the owner:** the `privacy.md` lines (§ Privacy). Until the owner says yes, each app ships with its picture
  tools filtered out. Unreal's switch is built with its own `privacy.md` line ([UNREAL_MCP_PLAN](UNREAL_MCP_PLAN.md),
  released in v0.2.31); Godot and Figma wait.
- **After the release** of v0.2.22. Size **M**.

## Why

The owner's classes open Blender, Unreal, Figma and Godot. Since 2026-11-28 a teacher can ask the farm's model to
build in Blender (BLENDER_LAB_MCP_PLAN). Unreal Engine 5.8+, Godot (with a plugin) and Figma's desktop app each run
an MCP server of their own on the person's computer. Unsloth's chat app drives all three that way with local models:
a village square in Unreal, a Pong game in Godot.

## What exists (read 2026-11-30)

- **The Computer's MCP server** reaches Open WebUI by env: `TOOL_SERVER_CONNECTIONS` with `type: "mcp"`
  ([owui-contract](../context/owui-contract.md), `configBridge.ts`).
- **Blender** reaches it the same way, as an `openapi` entry to mcpo. It is switched in Preferences ▸ *Assistant
  tools*. A change restarts Open WebUI once (`sidecar.ts` `reloadToolServers`). The existing user-settings write
  selects it for new chats (`ui.tools`).
- **Open WebUI 0.13.3's MCP client**, read from its source through the `docs` explorer, summaries only. Step 0 checks
  each point in the bundle's own source:
  - it speaks **streamable HTTP only** (`utils/mcp/client.py`);
  - `auth_type` is `bearer` (with `key`), `none`, `session` or OAuth;
  - a connection's `config.function_name_filter_list` (a comma-separated string) filters tools by name
    (`utils/tools.py` `connect_mcp_server`): an allow-list, unless an entry starts with `!` (corrected night n° 23,
    step 0 point 3);
  - an image a tool returns goes to the model as an image input (`utils/middleware.py` `process_tool_result`);
  - a server that does not answer is skipped, with an error line in the chat, and the chat goes on;
  - the rounds of tool calls in one reply are capped at 1024 (`CHAT_RESPONSE_MAX_TOOL_CALL_ITERATIONS`).

## The three servers (read 2026-11-30)

| | Unreal Engine 5.8+ | Godot MCP Native 1.0.8 | Figma desktop |
|---|---|---|---|
| **What the person turns on** | *Edit ▸ Plugins*: **Unreal MCP** and **All Toolsets**; *Editor Preferences ▸ Model Context Protocol ▸ Auto Start Server*; restart | the plugin from the AssetLib (Godot 4.5+), *Project Settings ▸ Plugins*; the **MCP** tab ▸ *Start Server* (*Auto Start*) | a design file in the desktop app, **Dev Mode** ▸ *Enable desktop MCP server*; a Dev or Full seat (Education plans included) |
| **Address** | `http://127.0.0.1:8000/mcp`, streamable HTTP (and SSE) | `http://localhost:9080/mcp` | `http://127.0.0.1:3845/mcp`, streamable HTTP |
| **Who can reach it** | loopback by default; requests whose `Origin` is not loopback are refused; no key | **every network interface** (`TCPServer.listen(_port)`, no address); `Access-Control-Allow-Origin: *`; a Bearer token only if turned on, off by default | 127.0.0.1; the docs say nothing on keys or origins |
| **Tools** | a few search tools (`list_toolsets`, `describe_toolset(s)`, `call_tool`) in front of every toolset; results may hold images | 155, including `get_editor_screenshot`, `get_runtime_screenshot`, `compare_render_screenshots`, `execute_script`, `execute_editor_script` (read from its log, night n° 23), and many writers | read tools, `get_screenshot` among them; "doesn't support writing to the canvas" |

Sources:
- Unreal: Epic's *Unreal MCP in Unreal Editor*, the 5.8 and 5.9 pages.
- Godot: <https://github.com/yurineko73/Godot-MCP-Native> at `eef4807`. The bind, CORS and auth lines were read by
  hand in `native_mcp/mcp_http_server_legacy.gd`:107, 513, 392.
- Figma: <https://developers.figma.com/docs/figma-mcp-server/local-server-installation/> and its *tools-and-prompts*
  page.
- Unsloth's page: secondary for all three.

## What would change

0. **Verify before code (a session; nothing built).**
   - Run each server for real on this computer:
     - a portable Godot 4.5+ with the plugin;
     - Unreal 5.8+ if the Epic launcher here has it;
     - Figma's desktop app with the owner's account, at a moment the owner gives.
   - Against each, point Open WebUI 0.13.3 at it by env: does it connect, list the tools and call one?
   - Record:
     - the exact tool names;
     - which tools return pictures;
     - whether Unreal accepts a request with no `Origin` header, as Open WebUI's backend sends.
   - Check the six Open WebUI points above in the bundle's own source.
   - Anything that differs from this plan comes back to the plan before step 1.
   - **Run in part, night n° 23 (2026-12-01 03:15–03:21), Godot only, then stopped** (DEVLOG of that date):
     - Godot 4.7.2 (the current stable) headless, the plugin at `eef4807`, `--mcp-server`: it listened on **`::` port
       9080, every interface**, as the code says.
     - The plugin's `allow_remote` setting (off by default) guards only its `/cli/v1` API
       (`native_mcp/mcp_http_server.gd:30`); `/mcp` has no such check.
     - A hand-written `mcp_settings.cfg` (token on, port 19080) in the self-contained user folder **was not applied**:
       port 9080, no token. Whether the token set from the plugin's own panel holds is not tested. Step 3's no-token
       probe is the check that must say so on a person's computer.
     - **A computer whose Windows firewall is off** (this one, every profile) shows no prompt and blocks nothing, so
       step 4's *Cancel* does not protect it; the Preferences warning must not rely on it.
     - Stopped there: the server was open, without a token, to the school network for about 4 minutes (the session's
       mistake). Not done: Open WebUI pointed at it. A next try runs Godot where nothing else can reach it, or only
       with its token proven on first.
     - **Why the settings file was ignored:** a project's `user://` is `%APPDATA%\Godot\app_userdata\<project>` even
       for a self-contained Godot; the plugin wrote its own defaults there (`auth_enabled=false`, port 9080).
     - **The tool names**, from the plugin's own log (`mcp_server.log`, *Tool registered*): **155**, with underscores,
       not the hyphens this plan wrote. Pictures: `get_editor_screenshot`, `get_runtime_screenshot`,
       `compare_render_screenshots`. Code: `execute_script`, `execute_editor_script`. Step 5's list is therefore
       `!get_editor_screenshot,!get_runtime_screenshot,!compare_render_screenshots` (a bare `!screenshot` would miss
       the last, which ends in *screenshots*).
   - **The six Open WebUI points, read in the 0.13.3 bundle's own source** (the release's `owui-sidecar-win32-x64`,
     night n° 23):
     1. Streamable HTTP only: `utils/mcp/client.py:12, 140` (`streamable_http_client`). Holds.
     2. `auth_type`: `none`, `bearer`, `session`, `system_oauth`, `oauth_2.1`, `oauth_2.1_static`. Holds.
     3. **`function_name_filter_list` is an allow-list unless an entry starts with `!`**
        (`utils/tools.py:254-260`, `utils/misc.py` `is_string_allowed`). A bare name keeps ONLY the tools it names, and
        a match is by the name's end (`endswith`). So step 5 writes each with a leading `!` (the names: below),
        never the bare names: those would leave the screenshot tools as the only ones. **This corrects step 5.**
     4. An image in a tool's result is attached so the model sees it: `utils/middleware.py:833-899`. Holds.
     5. A server that fails to connect is logged, an error event goes to the chat, and the chat goes on:
        `utils/middleware.py` (`except Exception`, `event_emitter(… 'error': True …)`, `continue`). Holds.
     6. `CHAT_RESPONSE_MAX_TOOL_CALL_ITERATIONS` defaults to 1024: `env.py:1085-1090`. Holds.
1. **One table, not three code paths** (ponytail).
   - A list of apps in `configBridge.ts` holds, for each app: `id`, name, default port, path, auth, the tools to hide,
     and its probe.
   - Blender stays as it is, on mcpo: it needs the shipped wheel and its stdio server, and its own HTTP mode answers
     any origin with no key (UNSLOTH_MCP_ENGINES C).
   - Unreal, Godot and Figma are direct `type: "mcp"` entries, with no mcpo, no new dependency and no Open WebUI call:
     `{type: "mcp", url: "http://127.0.0.1:<port><path>", auth_type, key?, config: {enable: true,
     function_name_filter_list}, info: {id: "lol-<app>", name, description}}`.
2. **Preferences ▸ Assistant tools.**
   - Below Blender, one row per app: a switch (off by default, opt-in like Blender), its port, and *Test connection*.
   - A change restarts Open WebUI once, as Blender's does.
   - A switch that is on selects the app for new chats through the existing user-settings write (`ui.tools`), as
     Blender's does.
3. **Test connection**, from main, to the person's own app only.
   - It sends one MCP `initialize` and one tools list over HTTP to 127.0.0.1.
   - It says how many tools answered.
   - **For Godot it also asks without a token.** If Godot answers, it says so: "Godot answers without its token:
     anyone on this network can run code in it. Turn on its token (below)."
4. **Godot's token.**
   - The client makes one per install, kept like the Computer's `mcpToken`, and sends it as `bearer`.
   - Preferences shows it with **Copy**, and the help says: Godot's MCP settings ▸ turn on authentication ▸ paste it.
   - The switch works only once Godot asks for that token.
   - Windows asks whether Godot may use the network, since it listens on every interface. *Cancel* is the right
     answer: LlmOnLan reaches it on this computer.
5. **The tools kept out** (`function_name_filter_list`, each entry with a leading `!`: without it the list keeps only
   what it names, step 0's point 3), until the owner's yes in § Privacy:
   - Godot's two screenshot tools;
   - Figma's `get_screenshot` and its image downloads;
   - Unreal's switch is not shown, since its pictures come through `call_tool` and cannot be named.
   - Code-running tools stay **on** in Godot, as `execute_blender_code` is in Blender: building is the point. The
     help says so in plain words.
6. **Words.** Preferences' hint for each app; the *Test connection* messages; GETTING_STARTED's *Assistant tools*;
   the in-app help; [owui-contract](../context/owui-contract.md)'s `TOOL_SERVER_CONNECTIONS` entry; a HUMAN_TESTS
   ★ per app, ready in minutes.
7. **Tests.**
   - `configBridge` unit tests: each switch yields its entry, its filter and its key; nothing yields no entry.
   - The probe against a stand-in MCP server, with and without a token.
   - The guard of 2026-11-30 (no window shares Open WebUI's partition) stays green.

## Privacy (the owner's yes, before the picture tools or Unreal)

The line `privacy.md` would get, beside Blender's:

> with Unreal Engine, Godot or Figma's tools on, what the model asks of that app on the person's own computer and its
> answers (names, properties, scripts, and — once allowed — a picture of its viewport, editor or selection) go to the
> farm's model with the next request; Open WebUI keeps them in DATA_DIR with the chat; the farm keeps nothing.

The text of the tools' answers (names, properties, code) goes to the farm the same way Blender's does today. Only
the pictures are new. That is why the plan ships without them until the owner's yes.

## Not in this plan

- Unity and Roblox Studio: the owner did not name them.
- A browser-side bridge.
- An MCP box in the Computer.
- Figma for PICTURE_TO_PAGE (UNSLOTH_MCP_ENGINES B), which stays an option of that plan.

## Done when

- Steps 0–7 are on `main` with their tests.
- Each app's HUMAN_TESTS ★ is written and run by the owner or a session with that app.
- The `privacy.md` line is in with the owner's yes, or the picture tools are still filtered and Unreal still hidden.
