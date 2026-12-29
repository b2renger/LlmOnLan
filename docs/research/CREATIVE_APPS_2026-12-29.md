# Creative apps as tools: ArtCraft, SketchUp, Rhino, physika (2026-12-29)

What was read and what was run, for [APPS_DOOR_PLAN](../plans/APPS_DOOR_PLAN.md). *Run* means on this computer with the
farm's own model (Qwen4-35B-A3B on Basalt v0.10.0, a scratch farm); *read* means on the project's own page.

## ArtCraft: run

Installed by the owner through the launcher 0.21.3. Each app has its own server: `<app>-cli.exe mcp --headless
--automation-read-root <folder> --automation-write-root <folder>` (AniCraft: `mcp --sample`; FilmCraft 0.21.1:
`--data-dir <folder> mcp`, no folder limit, and it quits on `--headless`).

| App | Job | Time | Calls (refused) | What I saw |
|---|---|---|---|---|
| PhotoCraft 0.25.0 | a book cover | 19 s | 21 (1) | very good |
| VectorCraft 0.27.0 | a logo | 29 s | 32 (1) | good |
| EffectCraft 0.27.0 | a 4 s title, MP4 | 15 s | 13 (1) | as asked |
| DesignCraft 0.23.0 | an A5 leaflet in French | 50 s | 39 (3) | good; straight apostrophes, one English hyphenation |
| FigCraft 0.21.0 | a booking screen | 36 s | 16 (3) | good; busy machines keep a *Book* button |
| AniCraft 0.3.0 | a bouncing ball, GIF | 156 s | 39 (4) | only one frame looked at |
| CADCraft 0.22.1 | a room plan, DXF and PDF | 80 s | 63 (7) | right sizes; the door is drawn closed, with its swing |
| FilmCraft 0.21.1 | a title and a photo, 9 s film | 65 s | 44 (3) | plays; **the zoom is about 3 %, the model said 15 %** |

- CADCraft and FilmCraft needed 90 steps, not 40. Open WebUI's own ceiling is 1024.
- **The model checks still pictures, not movement**: the lesson for [LOL_MOTION_PLAN](../plans/LOL_MOTION_PLAN.md).
- **A class at once** (PhotoCraft's job): 15 people, 15 done, 67 s in the middle, 79 s the longest. 30 people, 29 done
  within 200 s, 151 s in the middle; a model step 4.6 s in the middle, 31.1 s at the 95th percentile.
- The tool: `docs/spike/runs/mcp_stdio_check.mjs`. Its folder check reads the paths in a call: a test aid, **not a
  security boundary**.
- **The suite's own server** (`craft-ai-mcp`) shows four tools for every app: `craft_list_apps`, `craft_find_tools`,
  `craft_describe_tool`, `craft_call_tool`. Not run: the launcher 0.21.3 hides its switch behind its maker's flag
  (`AI-MCP`, off). A later version of an app may ask for that same permission.
- **Not checked:** any of it through Open WebUI; SoundCraft, DeckCraft, GridCraft.

## SketchUp: read, SketchUp 2026 is on this computer

- [zinin/sketchup-mcp2](https://github.com/zinin/sketchup-mcp2), MIT, v0.5.0 (2026-11-20): a signed extension (`.rbz`) and
  a Python server (`sketchup_mcp2-0.5.0-py3-none-any.whl`). They talk on 127.0.0.1:**9876, Blender's port too**.
- A token of 32 random bytes in `%APPDATA%\MCPforSketchUp\auth_token`, proved on every connection.
- Tools: simple solids, materials, booleans, chamfer and fillet, mortise and tenon, export (skp, obj, dae, stl, png),
  listing, undo, a picture of the view (SketchUp 2026 or later), and `eval_ruby`. One call is one undo.
- `eval_ruby` is **on by default**, with the disk and the network; a box in its settings closes it.
- Its cookbook makes walls, roofs and joists through `eval_ruby` only.

## Rhino: read, not installed here

- [mcneel/RhinoAI](https://github.com/mcneel/RhinoAI), MIT, plugin 0.4.1 (2026-12-17), by Rhino's makers. Rhino 8.19 or
  later, Windows and Mac. `http://localhost:10500/`, one port per document, started by `MCPStart`; no token, a check
  of the web page's origin.
- Tools: `run_command`, `run_python`, `run_csharp`, `open_doc`, `save_doc`, a picture of the view, Grasshopper 1 and 2.
- Its privacy page: *"does not collect, log, or transmit user data on its own"*; its tools *"can touch any file the
  user's account has access to"*.
- The other choice: jingcheng-chen/rhinomcp (not read in depth).

## physika: read

[voyager-so/physika](https://github.com/voyager-so/physika), v0.4.2 (2026-12-28). The engine and the Python package are MIT or
Apache-2.0; **the Blender add-on is GPL-3.0-or-later**. Blender 4.5 or later. Cloth, soft bodies and hair need an NVIDIA
GTX 16 or RTX 20 card or better, or Apple silicon; gas and liquids need Metal or Vulkan. A Python API and a command line
with JSON; no tool server named on its page. Not run.
