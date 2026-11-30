# Unsloth's "MCP engines" page, read for LlmOnLan (2026-11-30)

The owner asked, 2026-11-30 08:58: what is interesting in <https://unsloth.ai/docs/basics/mcp/mcp-engines>, and what
could be useful for us. Read at 09:00 from the page's markdown (`…/mcp-engines.md`) and from its parent page
<https://unsloth.ai/docs/basics/mcp.md>. Neither page shows a date or a version. The pages were checked against our
own code: Blender Lab's server as we ship it (`shell/assets/blender-mcp`), `mcpoSupervisor.ts` and
[owui-contract](../context/owui-contract.md).

## What the page is

- **The product.** Unsloth's chat app (Unsloth Desktop/Studio) acts as an MCP *client*: it connects a local model to
  the MCP servers that six creative apps run on the same computer. Studio is AGPL-3.0, so it is never bundled
  ([COMPUTER_DATA_AND_TRAINING](COMPUTER_DATA_AND_TRAINING.md) §2c). The page adds no inference engine.

| App | What the person installs | Port |
|---|---|---|
| Blender 5.1+ | Blender Lab's MCP add-on, <https://www.blender.org/lab/mcp-server/> | 9876 |
| Unity 2021.3+ | *MCP for Unity* (CoplayDev, runs its server with `uv`), transport HTTP | 8080 |
| Unreal Engine 5.8+ | Epic's built-in *Unreal MCP* plugin, plus *All Toolsets*, *Auto Start Server* | 8000 |
| Godot 4.5+ | the *Godot MCP Native* plugin, transport http, `http://localhost:9080/mcp` (a screenshot) | 9080 |
| Figma desktop (Windows, macOS) | nothing: Dev Mode ▸ *Enable desktop MCP server*; read-only; a Dev or Full seat | 3845 |
| Roblox Studio (Windows, macOS) | nothing: Studio starts its own MCP launcher | none |

- **The models.** It recommends Qwen3.8-27B `UD-Q4_K_XL` for tool calling. Its demos use Qwen3.8-27B, Inkling 2 Mini
  and Qwen3.8-Flash-Next.
- **How many calls.** A build takes many tool calls: 7 for the Blender island, 25 for the Godot Pong game. The page
  says to raise *Max Tool Calls Per Message*.
- **Its safety rule.** The tools "run code in your app, so only the owner account can use them". They turn off while
  Remote or LAN access is on. Local (stdio) servers are also refused while the app can be reached from the network.
- **The parent page.**
  - It covers a plain `llama-server` route, with IBM's `mcp-cli` as the client.
  - It recommends `mcp-proxy` to turn a stdio server into an HTTP one.
  - Its default servers are cloud ones: Context7, Exa and Hugging Face.

## What it confirms for us

1. **Our Blender choice.** The page uses Blender Lab's add-on on port 9876, the same one the client speaks to since
   2026-11-28 (the owner's choice, [BLENDER_LAB_MCP_PLAN](../plans/BLENDER_LAB_MCP_PLAN.md)).
2. **Our models.**
   - Qwen3.8-27B is the llama.cpp default on small boxes, but at `UD-IQ2_S`, not the `UD-Q4_K_XL` the page names.
   - Inkling 2 Mini waits on vLLM 0.34.1 ([INKLING_2_MINI](INKLING_2_MINI_2026-11-23.md)). The page is one more
     report that it drives tools.
3. **Our posture.** The tools run on the person's own computer, through 127.0.0.1, for the one person who uses it.
   That is the same rule Unsloth applies.

## Found while reading: our install hint may be wrong

- **The claim.** Four places tell a teacher to install the extension from *Edit ▸ Preferences ▸ Get Extensions*,
  searching **MCP**:
  - the Preferences hint (`shell/renderer/index.html:146`), the first a teacher reads;
  - the client's *Test connection* message (`shell/renderer/app.js:305`);
  - GETTING_STARTED (line 317);
  - HUMAN_TESTS A31.
- **The evidence against it.** Blender's official list (`https://extensions.blender.org/api/v1/extensions/`, 1,719
  extensions, read 09:03) has no Blender Lab MCP extension. Unsloth's page says to drag the install button twice from
  Blender Lab's page: once for the **Blender Lab repository**, once for the add-on.
- **Where the claim came from.** It is the owner's own install (BLENDER_LAB_MCP_PLAN line 21), on a Blender that may
  already have held that repository. Night n° 19 installed the extension from a zip
  (`extension install-file`, DEVLOG 2026-11-28), so it never tried *Get Extensions*.
- **Checked, 12:48: the claim is wrong on a fresh Blender.**
  - A fresh Blender 5.1.2 (portable, checksum matching the published one, a scratch `BLENDER_USER_RESOURCES`)
    knows one online repository, extensions.blender.org (`--command extension repo-list`).
  - After `extension sync`, `extension list` gives 1,435 lines and no MCP extension.
  - Blender Lab's page itself refused an automated read (a Cloudflare challenge), so its repository's URL is not
    written here.
- **Fixed at once (docs):** GETTING_STARTED and A31 now give the page's two drags.
- **After the release:** the two in-app texts (`index.html`, `app.js`), which are in the builds under test.
- **The bridge.** Unsloth's page also names the add-on's own button, *Edit ▸ Preferences ▸ Add-ons ▸ MCP ▸ Start MCP
  Bridge Server*, and the words to look for, *Server is running*. Our "nothing listening on port 9876" message could
  name both.

## What could be useful

**A. More apps beside Blender, in Preferences ▸ Assistant tools.** This is a new feature, so it is the owner's call
and a plan first.

- **The route.** Four of the six servers speak MCP over HTTP on this computer: Unity, Unreal, Godot and Figma. Open
  WebUI 0.13.3 already takes an MCP server by env (`TOOL_SERVER_CONNECTIONS`, `type: "mcp"`, the Computer's since
  2026-09-27). Each app would then be:
  - one more env entry while its switch is on;
  - the one restart the Blender switch already makes;
  - no mcpo, and no new call into Open WebUI.
- **Roblox Studio** starts a launcher program (stdio), so it would need the mcpo route Blender takes.
- **For the school.** A game or 3D class with Unity, Unreal or Godot open on a laptop could ask the farm's model to
  build or change a scene. The demos are that kind of work: a low-poly island, a village square, a Pong game.
- **Unknown before a plan:**
  - each server's exact URL and whether it answers a foreign page (see C);
  - whether Open WebUI 0.13.3's MCP client works with each one;
  - how many tools Unreal's *All Toolsets* adds to every request;
  - Open WebUI's own limit on tool-call rounds in one reply (not read), against builds of 7 to 25 calls.
- **Privacy.** A screenshot of a Game view would reach the farm. Each app would need its line in `privacy.md`, as
  Blender's screenshot has: the owner's yes.

**B. Figma's desktop server, for [PICTURE_TO_PAGE](../plans/PICTURE_TO_PAGE_PLAN.md) step 3.**

- **What it is.** A read-only server on 127.0.0.1:3845 that gives frames, styles and assets.
- **The catch.** It needs a Dev or Full seat. The plan's SVG export works on every Figma plan (night n° 21).
- **How it would connect.** The coding agent already takes an `mcp-client` row (the Computer's,
  [client.md](../context/client.md)).
- **Status.** An option to name in the plan, not a change to it.

**C. Keep mcpo in front of Blender.**

- **The temptation.** Blender Lab's server can serve HTTP itself (`blmcp/__init__.py`, `--transport http`, "written
  to support LLAMA-C++'s Web UI"). Open WebUI could then reach it with no mcpo.
- **Why not.** In that mode the server:
  - answers every origin (`allow_origins=["*"]`);
  - turns DNS-rebinding protection off (`enable_dns_rebinding_protection=False`);
  - asks for no key.
- **The risk.** Any web page open in the person's browser could call `execute_blender_code` on 127.0.0.1. That is
  the class of problem review n° 20 found in H1.
- **What mcpo adds:** a random API key, a 127.0.0.1 bind and the dropped `_for_cli` tools
  (`mcpoSupervisor.ts:25-32`).
- **For a new app.** The same question comes before any new app's server is added.
- **Not run.** This is read in the code only, not tried from a browser.

**D. Nothing for the farm.** The page adds no engine and no flag. Its llama.cpp route is the plain `llama-server` the
farm already runs.

## Not for us

- **Unsloth Studio itself.** It is a second chat app, and our chat is Open WebUI by the prime directive.
- **Its default servers** (Context7, Exa, Hugging Face, Vercel). These are cloud services: search stays on the farm
  (local only).
- **Its Remote and LAN access mode.**

## Sources

- <https://unsloth.ai/docs/basics/mcp/mcp-engines.md> and <https://unsloth.ai/docs/basics/mcp.md>, read 2026-11-30
  09:00.
- <https://extensions.blender.org/api/v1/extensions/>, read 09:03.
- <https://www.blender.org/lab/mcp-server/>: not read (Cloudflare challenge).
- Blender Lab's server as we ship it: `shell/assets/blender-mcp/blender_mcp-1.0.2-py3-none-any.whl`,
  `blmcp/__init__.py` lines 24-105.
