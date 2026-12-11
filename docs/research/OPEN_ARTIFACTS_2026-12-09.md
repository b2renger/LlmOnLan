# Open Artifacts, read for LlmOnLan (2026-12-09)

The owner asked, 2026-12-09 21:20: inspect <https://github.com/openartifactsai/open-artifacts>, "maybe there are some
good ideas there, as tools for OWUI or the computer." Read 21:20–21:30 with `gh api`, at commit
`d1bcf6a9bbd1498fe7dfeeb567f11e59b1acb954` (2026-12-09 18:58 UTC, release v0.26.3; the repo was created 2026-11-17 and
releases about twice a day). Every path below is at that commit. Nothing was installed or run.

> **2026-12-11 10:01: the repository is gone.** `gh api repos/openartifactsai/open-artifacts` and
> `https://github.com/openartifactsai/open-artifacts` answer 404 (deleted, or private); its files can no longer be read
> at the commit above. `open-artifacts-ai/open-artifacts` is another project (created 2026-10-18, MIT, without that
> commit). So the `slides` skill is written in LlmOnLan's own words, with no text taken from it (LOLVIBE_SKILLS_PLAN).

## What it is

- **The idea.** A coding agent writes an ordinary folder of files; a local daemon (Node 22.18+, `127.0.0.1`) serves it
  in a real editor where a person edits by hand, pins comments and exports, and **Send to agent** takes the comments
  back to the agent's session (`README.md`, `docs/overview.md`). Apache-2.0 (`LICENSE`, `NOTICE`), so its code can be
  ported with credit.
- **Nine types**, each one skill (`artifact-types/<type>/SKILL.md` + `reference/` + an editor): Slides (1920×1080 HTML
  slides, export PDF/PPTX/HTML/PNG), Design (a canvas of artboards), Design System, Whiteboard, Sheets (a formula engine
  in Rust/WebAssembly, XLSX), Data (a dashboard whose *Sources* show where each number comes from), Docs (suggested
  edits, DOCX/PDF), Motion (a short film from HTML/CSS/JS, MP4/GIF, with a flash check) and Page (a free HTML page).
- **For agents:** MCP tools (`Artifact`, `ArtifactData`, `ArtifactComments`, `ShowArtifact`) and a plugin per agent
  app, **DeepSeek Harness included** (`dsh-open-artifacts` on npm; `plugins/dsh/`), the agent LOL Vibe runs.
- **A page may ask a model** (`docs/integrating/sampling.md`, `docs/settings.md` ▸ *Models, permissions and
  connectors*): the person picks the source (an API key for an OpenAI-, Anthropic- or Gemini-compatible endpoint, "a
  model on your network", or an agent app), allows it per page, per type or always, with an hourly cap per artifact
  (60) and a usage line per call that never holds the prompt or the answer.

## What LOL already has

| Open Artifacts | LlmOnLan today |
|---|---|
| Comments pinned on the page, **Send to agent** | LOL Vibe's **Annotate** on the Preview (marks + a comment, sent through the composer; `projects/annotate.mjs`) |
| A page that asks a model (`sample`) | **Agent pages**: `/lol-agent.mjs` and `/lol-farm.json` from the Preview's loopback server, the `agent-page` skill; each run bounded by `maxSteps`, the farm's seat gate shares the seats ([client.md](../context/client.md)) |
| Page, Design | LOL Vibe's projects and Preview (with screen sizes since today) |
| Showing HTML beside a chat | Open WebUI 0.13.3's own Artifacts view (`showArtifacts` in its build, `sidecar/.venv`): a tool that only shows pages would rebuild it, which CLAUDE.md forbids |

## Bringing it in whole: not recommended

Installing the daemon or `dsh-open-artifacts` into LOL Vibe would break rules we keep:
- **Local only:** its model settings take cloud API keys (`docs/settings.md`); we never offer a cloud model.
- **Outbound calls:** `packages/ui/src/fonts.ts:172` names `https://fonts.googleapis.com/css2` (read; when the UI calls
  it was not traced); `plugins/dsh/src/server/updates.ts:27` asks `https://registry.npmjs.org/` for the plugin's
  latest release (read). Slides' and Motion's font code names Google Fonts too (found by search, not read).
- **Weight and downloads:** Node 22.18+, an npm install or a 70 MB skill copy (`README.md` ▸ *As a skill*), its own
  editors on another port beside our Preview; our dsh is pinned (0.1.7-rc.2) and its compatibility was not checked.
- **Sharing:** its sites use Cloudflare, a VPS, or a LAN server whose artifact names need either the public `nip.io`
  DNS or a wildcard DNS of the network's own (`docs/hosting-lan.md`); the farm keeps nothing, so a shared site has no
  place here.

## Ideas worth a plan (each needs the owner's yes)

| # | Idea | Touches | Size | Notes |
|---|---|---|---|---|
| 1 | **A flash check on LOL Vibe pages** (WCAG 2.3.1's *general* flash rule: no more than three flashes a second). After a reply, the page check already runs the page 4 s in a hidden 640×400 window (`src/main/pageCheck.ts`, `backgroundThrottling: false`); it would also sample frames and, if the page flashes too fast, say so under the reply with the same **Try to fix** button. | LOL Vibe, the page check | M | The method is one file, `crates/open-artifacts-motion/src/flash.rs` (Apache-2.0, 447 lines of Rust), whose header says *general* flash analysis: relative luminance; a transition is a change ≥ 0.1 whose darker side is < 0.8; transitions count where they cover a quarter of a window a tenth of the view (341 × 256 of 1024 × 768), summed over a few frames with a decay; six transitions in one place make three flashes. **It has no red-flash rule**, WCAG 2.3.1's other half, so a saturated red flicker passes: the note may say a page *flashes too fast*, never that a page is *safe*. A port to a few hundred lines of JS, not a dependency. **Why for us:** the `shader-art` skill makes moving pages that a teacher may show a whole class on a projector. **Step 0 before anything:** whether the hidden window gives about 30 frames a second (Electron's offscreen rendering, `paint` events with `setFrameRate`, is the likely way), measured. |
| 2 | **A `slides` skill for LOL Vibe**: a deck as one HTML page (16:9 sections, arrow keys, full screen, a print style for PDF), seen at the Preview's Projector size. | LOL Vibe, [LOLVIBE_SKILLS_PLAN](../plans/LOLVIBE_SKILLS_PLAN.md) | S | Their `slides/SKILL.md` is 21.9 KB and tied to their editor; our ceiling is 10 KB a skill. What would carry over is the craft (`slides/reference/craft.md`, 8.5 KB), trimmed and credited, measured on the agent bench like `shader-art`. |
| 3 | **PowerPoint, Word or Excel files** out of LOL Vibe or Open WebUI. | LOL Vibe, or a tool on the tool server Open WebUI already has | L | The gap teachers will feel most. Their PPTX export is their own 50 KB module over their slide model (`packages/slides-editor/src/services/export/pptx.ts`), DOCX 38 KB (`packages/type-server/src/docs/docx.ts`): neither lifts out. It means a new dependency or a large port: a question, not a plan yet. In Open WebUI it would be one more tool of the Computer's MCP server, the `lol-computer` entry of `TOOL_SERVER_CONNECTIONS` set by env at boot ([owui-contract](../context/owui-contract.md)), so no new call to Open WebUI; a new entry of its own would change that env and is the owner's call (DECISIONS 2026-11-05). |

**For the Computer, nothing new.** Its Data type's best idea, "Sources shows where each number comes from", is already
in the Computer, stricter: the *Analyse a dataset* template (`computer/templates/analyse-a-dataset.mjs`) takes every
number from data.gouv.fr or from a Code box, draws its chart in code, and hides a digit a model writes. Whiteboard,
Sheets' formula engine and Motion films are whole products of their own. The per-page consent and hourly cap fit paid
API keys, not a school's own farm, whose seat gate already shares the seats.
