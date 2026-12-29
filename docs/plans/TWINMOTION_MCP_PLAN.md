# TWINMOTION_MCP_PLAN: Twinmotion's own MCP server as a tool in Open WebUI, like Blender

**Status: approved by the owner, 2026-12-23** (12:04: *"yes to both, build the twinmotion tool"*, with the privacy.md
line below; asked 11:24: *"I would like also to be able to support twinmotion mcp in OWUI through a tool like blender"*). Size **S** (one setting, one env entry, its
tests, the help), plus one change to [privacy.md](../context/privacy.md) that needs the owner's yes.

## What Twinmotion offers (read 2026-12-23)

Epic's page ([Twinmotion MCP](https://dev.epicgames.com/documentation/twinmotion/twinmotion-mcp), English and French
versions agree):
- **Built in:** *"Twinmotion includes a Model Context Protocol (MCP) server that lets an AI assistant read scene state
  (objects, materials, lights, environment) and perform actions in Twinmotion."* Turned on in Twinmotion itself:
  Ctrl+P (Edit ▸ Preferences) ▸ Settings ▸ *MCP server* ▸ *Start automatically*; its status reads *Running on port 8100*.
- **Transport:** HTTP, `http://localhost:8100/mcp`, the port changeable in that panel. **Localhost only**: *"it can
  only be reached from the computer running Twinmotion."* No key is mentioned.
- **Tools:** the page names three (`TwinmotionStatisticsToolset.GetSceneStatistics`,
  `EnvironmentToolset.SetTimeAndLocation`, `EnvironmentToolset.ApplyEnvironmentPreset`) and says the tools cover
  *"environment, weather, seasons, materials, lighting, objects, vegetation, cameras, and image and video export"*.
  How an exported image comes back (an MCP image, a file path) is not said.
- **Warnings it gives:** the AI's actions *"really change the project"* (Ctrl+Z undoes them); save before heavy work;
  Twinmotion must stay open; a modal dialog blocks the assistant.
- Not said: the version that brought it, the systems, a licence rule, one client at a time. **Twinmotion 2026.1 is
  installed on the PRO 6000** (`C:\Program Files\Epic Games\Twinmotion2026.1`), not running.

## The shape: the same as Blender's, simpler

Open WebUI runs on the person's own computer (the client's sidecar), the same computer as Twinmotion, so it reaches
`localhost:8100` itself. Blender needs mcpo (Blender Lab's server speaks stdio); Twinmotion's speaks MCP over HTTP, as our
own ComfyQ server does, so Open WebUI connects to it directly, through its public config surface (invariant 4):
- **A Preferences switch *Twinmotion*** beside *Blender* (off by default), and its port (8100 unless the person changed
  it in Twinmotion). On: one more `TOOL_SERVER_CONNECTIONS` entry, `{type: "mcp", url: "http://127.0.0.1:<port>/mcp",
  auth_type: "none", config: {enable: true}, info: {id: "lol-twinmotion", name: "Twinmotion", description: "Control
  Twinmotion running on this computer: its scene, environment, materials, cameras and exports."}}`; Open WebUI restarts
  once, as for Blender (`configBridge.ts` `buildSidecarEnv`). Off: no entry.
- **No default selection** (no new call into Open WebUI, the owner's rule of 2026-11-05): the person switches
  *Twinmotion* on for a chat in Open WebUI's Tools menu, as for ComfyQ.
- **Help:** the switch's line says to turn on *MCP server ▸ Start automatically* in Twinmotion's Preferences, that
  Twinmotion must stay open, and that the model's actions change the project (Ctrl+Z undoes them).

## To check before it ships (each in the plan's tests)

1. **Does `127.0.0.1` answer, or only `localhost` as `::1`?** Read on the PRO 6000 with Twinmotion 2026.1 running.
2. **Open WebUI 0.14.0 and 0.14.3 list `server:mcp:lol-twinmotion`** and a call reaches it: a stand-in MCP server on a
   spare port in the check (as `docs/spike/runs/owui_comfyq_check.js` does), then the real Twinmotion.
3. **Port 8100 on a computer that also runs a farm:** the farm's vLLM default port is 8100. Twinmotion runs on a
   person's computer, not on a farm, in the usual case; on the PRO 6000 (both), the farm's engine is Basalt (8781)
   today. The switch's help says to change Twinmotion's port if 8100 is taken.
4. **Pictures:** if an export comes back as an MCP image, Open WebUI draws it only inside the collapsed tool call (found
   2026-12-23 with ComfyQ); if it comes back as a file path on this computer, the model cannot show it. Read what
   Twinmotion returns, then decide (the ComfyQ fix, a link served by the client's listener, is one way).
5. **One request at a time:** a heavy Twinmotion operation (vegetation, a path-traced render) may take longer than
   Open WebUI's 300 s tool wait.

## Privacy (needs the owner's yes before the code ships)

What Twinmotion's tools answer (the scene's objects, materials, lights; a picture if an export returns one) goes to the
farm's model with the next request, as Blender's scene does; the farm keeps nothing. privacy.md gets a line beside
Blender's: *with the Twinmotion tool on, what Twinmotion's own tools answer (its scene's contents, an exported picture)
goes to the farm's model in the next request; Open WebUI keeps it with the chat; the farm keeps nothing.*

## Steps

1. The setting and the env entry, with `configBridge`'s unit test (off: no entry; on: the entry, its port).
2. The Preferences switch and its help line; the client's help page.
3. The check against a stand-in MCP server on both Open WebUI pins; then Twinmotion 2026.1 on the PRO 6000 (a scene of
   Twinmotion's own samples: statistics, the time of day, an export), at a quiet hour (Twinmotion takes the GPU).
4. HUMAN_TESTS: the owner on a laptop with Twinmotion and a real project.

## Built (2026-12-23, by day; released in v0.2.31)

Steps 1 to 3 against a stand-in: the switch, its port and *Test connection* in Preferences (`renderer/index.html`,
`app.js`; `util.ts` `probeMcp`), the entry in Open WebUI's env (`configBridge.ts` `setTwinmotionTools`, `twinmotionUrl`),
set at boot and on each change (`index.ts` `syncTwinmotionTools`); `shell-main`'s two tests;
`docs/spike/runs/owui_twinmotion_check.js` PASSED on 0.14.0 and 0.14.3 (checks 1 and 2 above: `localhost` reaches a
server on 127.0.0.1; Open WebUI renames `EnvironmentToolset.SetTimeAndLocation` to
`lol-twinmotion_EnvironmentToolset_SetTimeAndLocation` for the model and calls the dotted name). **Not done:** the real
Twinmotion: the PRO 6000's Twinmotion 2026.1 has no MCP module (`Manifest_*Files_Win64.txt` names none; its log never
said `LogTwinmotionMCP`), so it needs the Twinmotion release that has it (HUMAN_TESTS T15); checks 4 (how an export
comes back) and 5 (a long render against Open WebUI's 300 s) wait for it.
**Since:** checked with the owner's Twinmotion 2026 (MCP 5.8.4) on 2026-12-23 15:05 (HUMAN_TESTS ▸ Done, T15).
