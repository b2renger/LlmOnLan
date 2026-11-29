# Session review of 2026-11-29 (night n° 20)

*The fourth adversarial review (the skill `lol-review`). Named for the night it started (summary n° 19 called it
`SESSION_REVIEW_2026-11-28`). Scope: the 82 commits since the last review's (`3acbd79`,
[SESSION_REVIEW_2026-11-24](SESSION_REVIEW_2026-11-24.md)), sessions n° 16 to n° 19, **unreleased work first** (60
commits beyond `origin/main`: the three fixes the owner's morning list installs, BLENDER_LAB_MCP, PLUGIN_PROGRESS,
COMPUTER_DOTS, BLENDER_TOOLS_ENV, CLASSIFY_VLLM, WSL_PORTS). The area in depth, in rotation after the client shell:
**LOL Vibe and the IDE**, safety first: where a page or code another party wrote runs.*

*(in progress)*

## Findings, by severity

### High

**H1 · Open WebUI as the client starts it · a web page of another origin could act as the person's Open WebUI admin:
read every chat, and change Open WebUI itself.** Fixed tonight (`sidecar.ts`), in every client since the first:
`WEBUI_AUTH=false` (no login, the product's choice: one person, one computer) with `CORS_ALLOW_ORIGIN` never set, so
Open WebUI 0.13.3 kept its default `*` (`open_webui/config.py:2202`, which itself logs *"CORS_ALLOW_ORIGIN IS SET TO
'*' - NOT RECOMMENDED"*) and answered any page's cross-origin requests, credentials allowed (`main.py:805-811`).
- *Proof (02:06–02:09, scratch only: v0.2.21's released sidecar, the client's own `buildSidecarEnv`, a scratch DATA_DIR
  on port 18181):* with the `Origin` of another local port, of `https://example.com`, and `null`, Open WebUI answered as
  its admin and served a chat's text. **In a real browser** (a headless Edge 158 on a scratch profile), a page served on
  `127.0.0.1:5555`, as `studio.ts` serves a project's Preview, did the same, and went on to make Open WebUI run code on
  the computer (a file written in the scratch folder). The detailed steps are kept out of this public file until the
  fix is released.
- *Who reached it:* a project page in LOL Vibe's **Preview** tab or **Open in browser**: the served page has no CSP
  (`studio.ts:1108-1111`), and main filters no request (no `webRequest` handler). So did any project a person did not
  write (a pulled repository, a classmate's), and a page the coding agent wrote when a document or a page steered its
  prompt. The chat's own html Preview never did: its runner has `connect-src 'none'`. A public website in a browser:
  Chromium's Local Network Access asks before a public page reaches loopback (not tested here). The tool servers' keys
  (the Computer's, Blender's) sit in Open WebUI's env, so an admin's view may show them (not tried).
- *Fix (test first; the test failed on the old code):* `sidecar.ts` sets `CORS_ALLOW_ORIGIN` to Open WebUI's own origin,
  from the very `url` the webview loads, plus its `localhost` twin; never `*`. Every call the shell makes into Open WebUI
  runs inside that page (`app.js` `executeJavaScript`, relative URLs) or from main (no `Origin`). `shell-main`'s *H1*
  test checks the spawned env. *Checked after, on the same scratch rig:* every foreign origin's preflight 400 with no CORS
  header, and in the browser the page's first request fails, nothing written; **a chat streams in Open WebUI's own page**
  (a headless Edge driven over CDP, the answer of a mock model shown) and socket.io's WebSocket handshake is 101; Open
  WebUI starts with the value (it validates it at start). A program the person runs can still call it, as before: CORS
  binds browsers only. `owui-contract.md` says so, with *re-check on every pin bump*.

## Questions (suspicions not proved)

## Checked and found sound
