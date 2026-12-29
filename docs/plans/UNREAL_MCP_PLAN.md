# UNREAL_MCP_PLAN: the Unreal Editor's own MCP server as a tool in Open WebUI, like Blender and Twinmotion

**Status: approved by the owner, 2026-12-23** (12:33: *"yes to both, keep both pictures, build the unreal switch"*, with its
privacy.md line; asked 12:04: *"build a plan for unreal mcp aswell"*, with Epic's page *Unreal MCP in Unreal Editor*). Size **S** for the switch (the Twinmotion switch's shape, built
the same day), plus a privacy.md line that needs the owner's yes; **M** if screenshots must show in the chat (step 4).

## What Unreal offers (Epic's page, read 2026-12-23; the UE 5.9 documentation)

- **A plugin, on by default:** *"Unreal MCP is enabled by default"* (its toolsets: the **All Toolsets** plugin, with the
  Toolset Registry); **Experimental**: *"Many features are still under development and APIs and data formats may change
  at any time."* It starts with the editor (*Edit ▸ Editor Preferences ▸ Agentic Workflows ▸ Model Context Protocol ▸
  Auto Start Server*), or by the console command `ModelContextProtocol.StartServer`.
- **Transport:** Streamable HTTP (or SSE), **`http://127.0.0.1:8000/mcp`** by default; the port (*Server Port Number*,
  or `-ModelContextProtocolPort=`) and the path (*Server URL Path*) can change; bound to 127.0.0.1 unless
  `[HTTPServer.Listeners] DefaultBindAddress` says otherwise. **No authentication:** *"don't expose the server beyond the
  local machine."* An **Origin allow-list** (localhost, 127.0.0.1, [::1], and any added): Open WebUI's server sends no
  Origin (checked with the Twinmotion stand-in, 2026-12-23); whether Unreal accepts a request with none is not said.
- **Tools:** with tool search on (the default), `tools/list` gives four meta-tools (`list_toolsets`, `describe_toolsets`,
  `describe_tools`, `call_tool`); the toolsets cover actors, Blueprints, materials, MetaSounds, PCG, Niagara, Sequencer,
  profiling and automation tests; tools are defined as Python toolsets. **Screenshots** come back as MCP image blocks.
- **Limits:** *"The MCP server runs tool calls one at a time on the game thread"*; some clients stop waiting after
  about 120 s (Open WebUI waits 300 s); no Prompts or Resources.
- **Here:** the PRO 6000 has **UE 5.7** (`C:\Program Files\Epic Games\UE_5.7`), whose plugins hold no MCP plugin: the
  server needs **UE 5.9** (or the release that first ships it).

## The shape: Twinmotion's switch, a second time

Open WebUI runs on the person's computer, the same one as the editor, so it reaches `127.0.0.1:8000` itself:
- **A Preferences switch *Unreal Editor*** (off by default), its port (8000) and path (`/mcp`), and *Test connection*
  (`util.ts` `probeMcp`, built for Twinmotion). On: one more `TOOL_SERVER_CONNECTIONS` entry, `{type: "mcp", url:
  "http://127.0.0.1:<port><path>", auth_type: "none", config: {enable: true}, info: {id: "lol-unreal", name: "Unreal
  Editor", …}}`; Open WebUI restarts once. No default selection (no new call into Open WebUI): switched on per chat.
- **Help:** the editor must be open, the server started (Auto Start Server), its changes are real (the editor's undo,
  save first); one request at a time.

## To check before it ships

1. **The Origin allow-list with no Origin:** Unreal's server answers Open WebUI's server (no Origin header), or not.
2. **The four meta-tools with Qwen4:** the model must go through `describe_tools` and `call_tool` (a two-step call);
   measured on real tasks (place an actor, change a material, a screenshot), on the PRO 6000 with UE 5.9.
3. **Screenshots:** an MCP image block lands in Open WebUI's collapsed tool block (found 2026-12-23 with ComfyQ); if
   they must show in the chat, the client would relay Unreal's server through its own listener (as the ComfyQ tool
   keeps a picture and gives a link): **step 4**, only if the owner wants it after step 3.
4. **Port 8000:** a common development port; the switch's help says to change both if taken.
5. **One call at a time:** a long operation (a build, a bake) against Open WebUI's 300 s.

## Privacy (needs the owner's yes before it ships)

privacy.md, beside Blender's and Twinmotion's: *with the Unreal Editor tool on, what the editor's tools answer (the
level's actors and assets, a screenshot of the editor) goes to the farm's model in the next request; Open WebUI keeps it
with the chat; the farm keeps nothing.*

## Steps

1. The switch, its port and path, *Test connection*, the env entry; `shell-main` tests (Twinmotion's, extended).
2. `docs/spike/runs/owui_twinmotion_check.js` made to take either server (a stand-in with four meta-tools, an Origin
   check like Unreal's); on 0.14.0 and 0.14.3.
3. UE 5.9 on the PRO 6000 (the owner installs it): Qwen4 on three real tasks; check 1.
4. Only with the owner's word after step 3: screenshots shown in the chat through the client's listener.
5. HUMAN_TESTS: the owner on a real project.

## Built (2026-12-23, by day; released in v0.2.31)

Steps 1 and 2: the switch, its port and *Test connection* (`renderer/index.html`, `app.js`), the entry (`configBridge.ts`
`setUnrealTools`, `unrealUrl`), both apps set together at boot and on each change (`index.ts` `setAppTools`,
`syncAppTools`); `shell-main`'s test; `owui_twinmotion_check.js <port> unreal` (a stand-in with the four meta-tools and
the Origin allow-list) PASSED on 0.14.0 and 0.14.3. **Not done:** step 3, the real editor (UE 5.9, being installed by
the owner on the PRO 6000, 2026-12-23 12:37), and step 4, screenshots in the chat (the owner's word after step 3).
**Since:** step 3 passed with the owner's UE 5.9 project (2026-12-23 15:08). Step 4: the picture shows only in the
collapsed *Explored* group, *left as it is* (the owner, 2026-12-23 15:20).
