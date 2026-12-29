# Open WebUI 0.14.2 and later under the client, with no sign-in

Status: approved by the owner, 2026-12-21 (16:29, the chat: *"yes plan and move and apply the plan"*; both questions
below answered yes: build it and move the pin; a port chosen at random per install). Built 2026-12-21 and 22, released in v0.2.31.

**Written 2026-12-21 (by day).** The owner, 2026-12-21 11:19
(DECISIONS): *"2, yes but I dont really want a signin, we don't really need one the way we work"*. So Open WebUI stays
with no login (`WEBUI_AUTH=false`), and this plan only makes the client work with how 0.14.2 and later keep that
automatic sign-in: in a cookie the page sends by itself, not in a token the client reads.

## What is true today (measured 2026-12-20 and 2026-12-21, TOOL_UPDATES of those days)

- The client pins Open WebUI **0.14.0**. **0.14.1 to 0.14.3 are security releases** (their notes: fixes not yet listed).
- **0.14.2's notes:** a browser's sign-in keeps its token in an HTTP-only cookie and no longer returns it. In the
  client's window, measured on 0.14.3: the page has no `localStorage.token`; the page's own calls
  (`GET /api/v1/auths/`, the user settings read and write) answer **200 with the cookie alone**, and **0.14.0 already
  sets the same cookie**, so a client changed this way works on both.
- **The client reads `localStorage.token` in five places** (`shell/renderer/app.js`): `ensureAuthenticated` (the wait
  before the chat shows, `MAX_AUTH_RELOADS` 4, each wait 80 timers of 250 ms run in the hidden page, which Chromium
  slows: on 0.14.3 a person waits many minutes on *Finishing sign-in to Open WebUI*), and the three writes it makes once
  (`unseedWebSearch`, `seedDateLine`, `maybeSeedBlender`). On 0.14.3 the chat then works, without those three.
- **The release check** (`shell/test/release-check/run.js`) signs in from Node: on 0.14.3 a sign-in sent by Node's
  `fetch` got 403 (*Invalid request origin*), one sent by `http.request` got 200 and a token in the answer; why the two
  differ was not looked into.

## What it changes

1. **The page's calls send the token when there is one, else nothing: the cookie goes by itself** (a same-origin fetch
   sends it). One helper in `app.js`, `owuiFetchHeaders()`, used by the five places. `ensureAuthenticated` asks
   `GET /api/v1/auths/` that way: 200 is signed in, whatever holds the sign-in. Its wait is then one request, not
   80 timers, so the hidden page's slow timers no longer matter. On 0.14.0 nothing changes for a person: the token is
   there and is sent as today.
2. **The three writes** (the web-search undo, the date line, the Blender tool server) use the same helper: they run
   again on 0.14.2 and later.
3. **The release check** signs in with `http.request` (as measured) and uses the token in the answer, or the cookie of
   its `Set-Cookie`, whichever 0.14.x gives. Both release checks (0.14.0 and the new pin) must pass.
4. **Then the pin moves** to the newest 0.14.x that passes its release check (a version bump: invariant 5), with the
   smoke tests; `docs/context/owui-contract.md` says the cookie.
5. **One way:** Open WebUI migrates its database on the first start of a newer version, and an older one may not read
   it back. A person who installs the new client keeps the new folder format; a client downgrade would need the
   repair button. Said in the release notes.

## What it does not change

- **No sign-in for people, and no new call into Open WebUI** (the owner, 2026-11-05: the calls the contract lists stay
  as they are): the same three calls, sent with the cookie.
- **The review's finding M4** (Open WebUI with no login answers a request sent under another site's name, on 0.14.0
  and 0.14.3 alike): with no sign-in, the lesser direction is left, **a port chosen at random per install** in place of
  today's fixed one, so a web page cannot know where to send. It costs one setting kept with the install; Open WebUI's
  own `CORS_ALLOW_ORIGIN` (already set to its page only) and the browser's own guard stay. A question below.

## Tests

- `app.js`'s helper: a page with a token sends it; with none, sends no header (unit, the extracted function).
- The whole harness (`test/chat-harness`) on the new pin; both release checks (`--keep` to walk it); `ensureAuthenticated`
  timed on a hidden window (it was minutes).

## Questions for the owner

1. **Build it, then move the pin to the newest 0.14.x that passes?** *Recommended: yes* (four security releases are
   waiting). *Default if no answer:* the plan waits; the pin stays 0.14.0.
2. **A port chosen at random per install, for finding M4?** *Recommended: yes, with the pin's move.* *Default if no
   answer:* the fixed port stays; M4 stays filed.

**Size:** S (the helper and the five places), S (the release check), then the bump with its checks.
