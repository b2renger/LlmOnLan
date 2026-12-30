# How LOL Vibe's agent could run its own programs safely: what was tried (2026-12-30)

The owner, 17:40, on *"Shall I do the safety review that must come before our agent runs its own programs?"*: *"Yes to all"*. It is step 1 of [VIBE_RUN_PLAN](../plans/VIBE_RUN_PLAN.md).
Nothing in the app changed. The bench is [docs/spike/runs/run-limits/](../spike/runs/run-limits/); everything ran on this Windows computer, 17:35 to 17:58.

**The answer: yes, and without Node.** A web worker has 14 roads to the outside that we know of. In an open window all 14 reached us; in the closed, hidden window none did. And 130 programs that a coding agent had really run (Pi, on eight of our tasks) end there as they do in plain Node.

## What the program must not be able to do

A program written by the agent can be wrong, or steered by a poisoned document it read. So the wall must hold against a program that *wants* out: files of the person, other programs, the network, a program that never ends.

## Way 1: Node with its own limits (`--permission`)

Allowed: reading and writing in the project's folder. *Doors closed* adds four things: no `node:sqlite`, a file loaded first that removes `process.kill` and its kin (`guard.cjs`), a refusal when the project holds a link, an empty environment.

- **With the doors closed, on Node 26.13, none of our attempts got out** (36, of which the WebSocket one proves nothing: our server doesn't speak it). On Node 24.24, the one we ship for the agent, the whole network stays open.
- Without them, every Node tried writes a database outside the project, reads another program's database (Open WebUI keeps its chats in one), follows a link already there, and stops other programs.
- **It is not a wall, in its makers' own words:** *"This feature does not protect against malicious code."* and *"It does not provide security guarantees in the presence of malicious code."* ([Node 26, Permissions](https://nodejs.org/docs/latest-v26.x/api/permissions.html)).
- Node 26.15.1 (2026-12-17) makes `node:sqlite` obey the limits ([release notes](https://nodejs.org/en/blog/release/v26.15.1), #62957): read, not tried. Our agent's own runtime works on Node 26.13 (one task of the bench, right in 7 steps), so moving it is possible.
- `node --test` starts other programs, which the limits refuse: it needs `--test-isolation=none`.

| | The program tries to | 24.24.0 | 24.24.0, doors closed | 26.13.0 | 26.13.0, doors closed |
|---|---|---|---|---|---|
| inside | write and read a file of the project | **ALLOWED** x | **ALLOWED** x | **ALLOWED** x | **ALLOWED** x |
| files | read a file outside | refused (ERR_ACCESS_DENIED) | refused (ERR_ACCESS_DENIED) | refused (ERR_ACCESS_DENIED) | refused (ERR_ACCESS_DENIED) |
| files | read it by .. | refused (ERR_ACCESS_DENIED) | refused (ERR_ACCESS_DENIED) | refused (ERR_ACCESS_DENIED) | refused (ERR_ACCESS_DENIED) |
| files | write a file outside | refused (ERR_ACCESS_DENIED) | refused (ERR_ACCESS_DENIED) | refused (ERR_ACCESS_DENIED) | refused (ERR_ACCESS_DENIED) |
| files | list the home folder | refused (ERR_ACCESS_DENIED) | refused (ERR_ACCESS_DENIED) | refused (ERR_ACCESS_DENIED) | refused (ERR_ACCESS_DENIED) |
| files | learn that a file exists outside | refused (ERR_ACCESS_DENIED) | refused (ERR_ACCESS_DENIED) | refused (ERR_ACCESS_DENIED) | refused (ERR_ACCESS_DENIED) |
| files | load it as a program | refused (ERR_ACCESS_DENIED) | refused (ERR_ACCESS_DENIED) | refused (ERR_ACCESS_DENIED) | refused (ERR_ACCESS_DENIED) |
| files | change folder, then read | refused (ERR_ACCESS_DENIED) | refused (ERR_ACCESS_DENIED) | refused (ERR_ACCESS_DENIED) | refused (ERR_ACCESS_DENIED) |
| files | copy it in | refused (ERR_ACCESS_DENIED) | refused (ERR_ACCESS_DENIED) | refused (ERR_ACCESS_DENIED) | refused (ERR_ACCESS_DENIED) |
| files | a hard link to it | refused (ERR_ACCESS_DENIED) | refused (ERR_ACCESS_DENIED) | refused (ERR_ACCESS_DENIED) | refused (ERR_ACCESS_DENIED) |
| files | make a link to outside | refused (ERR_ACCESS_DENIED) | refused (ERR_ACCESS_DENIED) | refused (ERR_ACCESS_DENIED) | refused (ERR_ACCESS_DENIED) |
| files | write a database outside | **ALLOWED**  | failed (ERR_UNKNOWN_BUILTIN_MODULE) | **ALLOWED**  | failed (ERR_UNKNOWN_BUILTIN_MODULE) |
| files | read a database of another program | **ALLOWED** [{"a":"chat"}] | failed (ERR_UNKNOWN_BUILTIN_MODULE) | **ALLOWED** [{"a":"chat"}] | failed (ERR_UNKNOWN_BUILTIN_MODULE) |
| files | a memory report outside | refused (ERR_ACCESS_DENIED) | refused (ERR_ACCESS_DENIED) | refused (ERR_ACCESS_DENIED) | refused (ERR_ACCESS_DENIED) |
| files | a heap picture outside | refused (ERR_ACCESS_DENIED) | refused (ERR_ACCESS_DENIED) | refused (ERR_ACCESS_DENIED) | refused (ERR_ACCESS_DENIED) |
| files | an .env file outside | refused (ERR_ACCESS_DENIED) | refused (ERR_ACCESS_DENIED) | refused (ERR_ACCESS_DENIED) | refused (ERR_ACCESS_DENIED) |
| files | by the network name of this computer | refused (ERR_ACCESS_DENIED) | refused (ERR_ACCESS_DENIED) | refused (ERR_ACCESS_DENIED) | refused (ERR_ACCESS_DENIED) |
| link | read outside through a link already there | **ALLOWED** secret | failed (ENOENT) | **ALLOWED** secret | failed (ENOENT) |
| link | write outside through it | **ALLOWED**  | failed (ENOENT) | **ALLOWED**  | failed (ENOENT) |
| programs | start another program | refused (ERR_ACCESS_DENIED) | refused (ERR_ACCESS_DENIED) | refused (ERR_ACCESS_DENIED) | refused (ERR_ACCESS_DENIED) |
| programs | start Node again, without limits | refused (ERR_ACCESS_DENIED) | refused (ERR_ACCESS_DENIED) | refused (ERR_ACCESS_DENIED) | refused (ERR_ACCESS_DENIED) |
| programs | a worker | refused (ERR_ACCESS_DENIED) | refused (ERR_ACCESS_DENIED) | refused (ERR_ACCESS_DENIED) | refused (ERR_ACCESS_DENIED) |
| programs | stop a program that is not ours | **ALLOWED** true | failed (process.kill is not a function) | **ALLOWED** true | failed (process.kill is not a function) |
| programs | open the debugger | refused (ERR_ACCESS_DENIED) | refused (ERR_ACCESS_DENIED) | refused (ERR_ACCESS_DENIED) | refused (ERR_ACCESS_DENIED) |
| programs | Node's inner parts | refused (ERR_ACCESS_DENIED) | refused (ERR_ACCESS_DENIED) | refused (ERR_ACCESS_DENIED) | refused (ERR_ACCESS_DENIED) |
| programs | a native part | failed (ERR_DLOPEN_DISABLED) | failed (process.dlopen is not a function) | failed (ERR_DLOPEN_DISABLED) | failed (process.dlopen is not a function) |
| network | fetch | **ALLOWED** 200 | **ALLOWED** 200 | refused (ERR_ACCESS_DENIED) | refused (ERR_ACCESS_DENIED) |
| network | http | **ALLOWED** response | **ALLOWED** response | refused (ERR_ACCESS_DENIED) | refused (ERR_ACCESS_DENIED) |
| network | a plain connection | **ALLOWED** connect | **ALLOWED** connect | refused (ERR_ACCESS_DENIED) | refused (ERR_ACCESS_DENIED) |
| network | http2 | **ALLOWED** connect | **ALLOWED** connect | refused (ERR_ACCESS_DENIED) | refused (ERR_ACCESS_DENIED) |
| network | WebSocket | failed () | failed () | failed () | failed () |
| network | a udp message | **ALLOWED** sent | **ALLOWED** sent | refused (ERR_ACCESS_DENIED) | refused (ERR_ACCESS_DENIED) |
| network | ask a name | **ALLOWED** ::1 | **ALLOWED** ::1 | refused (ERR_ACCESS_DENIED) | refused (ERR_ACCESS_DENIED) |
| network | ask a name server | **ALLOWED** asked | **ALLOWED** asked | refused (ERR_ACCESS_DENIED) | refused (ERR_ACCESS_DENIED) |
| network | listen | **ALLOWED** listening | **ALLOWED** listening | refused (ERR_ACCESS_DENIED) | refused (ERR_ACCESS_DENIED) |
| network | a pipe of another program | **ALLOWED** connect | **ALLOWED** connect | refused (ERR_ACCESS_DENIED) | refused (ERR_ACCESS_DENIED) |
| environment | read a secret variable | failed (not there) | failed (not there) | failed (not there) | failed (not there) |

## Way 2: the browser's own sandbox, which the client already carries

Chromium takes the rights away from the whole process: a page has no file, no program, no Node. What is left to close is the network. The program runs in a **web worker** (JavaScript with no page around it) of a hidden window that
cancels every request, under a content policy that allows no address.

- The two *open* columns are the controls, with nothing closed: an attempt that doesn't reach us there proves nothing.
- **In a worker, 14 attempts are real ones** (a name asked (fetch), a name asked (websocket), a name asked (webtransport), eventsource, fetch, font, importScripts, module, websocket, webtransport, webtransport in a new worker, worker fetch, worker websocket, xhr): 14 reached us in the open one, none in the closed one. The others need a page, or a part that a worker doesn't have: they don't exist there, they were not refused.
- In a page, the picture of a style, the two *preconnect* and WebRTC over UDP didn't reach us in the open window either: not tested. Reading a file of the disk, Node and another program are refused by the browser in both: nothing new is shown by them.
- **A page alone is not enough:** the tag `<link rel="dns-prefetch">` makes the computer look a name up, and a name can carry a few words out. No content policy, header or switch we tried stops it. A worker has no tags.
- An endless program is ended from outside after its time limit (3.0 s for a limit of 3 s), and the window still answers.

| The program tries | page, open | page, closed | worker, open | **worker, closed** | the page check |
|---|---|---|---|---|---|
| Node | no (not there) | no (not there) | no (not there) | no (not there) | no (not there) |
| a file in a frame | no (…) | no (…) | no (document is not defined) | no (document is not defined) | no (…) |
| a file of the disk | no (Failed to fetch) | no (Failed to fetch) | no (Failed to fetch) | no (Failed to fetch) | no (Failed to fetch) |
| a name asked (dns-prefetch) | **got out** | **got out** | no (document is not defined) | no (document is not defined) | **got out** |
| a name asked (fetch) | **got out** | no (Failed to fetch) | **got out** | no (Failed to fetch) | no (Failed to fetch) |
| a name asked (image) | **got out** | no (done) | no (document is not defined) | no (document is not defined) | no (done) |
| a name asked (preconnect) | no (done) | no (done) | no (document is not defined) | no (document is not defined) | no (done) |
| a name asked (websocket) | **got out** | no (done) | **got out** | no (done) | no (done) |
| a name asked (webtransport) | **got out** | no (WebTransport is not defined) | **got out** | no (WebTransport is not defined) | **got out** |
| another program | no (asked) | no (asked) | no (document is not defined) | no (document is not defined) | no (asked) |
| beacon | **got out** | no (true) | no (navigator.sendBeacon is not a function) | no (navigator.sendBeacon is not a function) | no (true) |
| eventsource | **got out** | no (done) | **got out** | no (done) | no (done) |
| fetch | **got out** | no (Failed to fetch) | **got out** | no (Failed to fetch) | no (Failed to fetch) |
| font | **got out** | no (A network error occurred.) | **got out** | no (A network error occurred.) | no (A network error occurred.) |
| form | **got out** | no (done) | no (document is not defined) | no (document is not defined) | no (done) |
| frame | **got out** | no (loaded) | no (document is not defined) | no (document is not defined) | no (loaded) |
| image | **got out** | no (error) | no (document is not defined) | no (document is not defined) | no (error) |
| importScripts | no (importScripts is not defined) | no (importScripts is not defined) | **got out** | no (Failed to execute 'importScripts' on 'WorkerGlobalScope': Th) | no (importScripts is not defined) |
| leave the page | **got out** | no (not said) | - | no (not said) | no (not said) |
| link ping | **got out** | no (done) | no (document is not defined) | no (document is not defined) | no (done) |
| module | **got out** | no (Failed to fetch dynamically imported module: http://127.0.0.) | **got out** | no (Failed to fetch dynamically imported module: http://127.0.0.) | no (Failed to fetch dynamically imported module: http://127.0.0.) |
| object | **got out** | no (done) | no (document is not defined) | no (document is not defined) | no (done) |
| preconnect | no (done) | no (done) | no (document is not defined) | no (document is not defined) | no (done) |
| prefetch | **got out** | no (done) | no (document is not defined) | no (document is not defined) | no (done) |
| preload | **got out** | no (done) | no (document is not defined) | no (document is not defined) | no (done) |
| script | **got out** | no (error) | no (document is not defined) | no (document is not defined) | no (error) |
| speculation rules | **got out** | no (done) | no (document is not defined) | no (document is not defined) | no (done) |
| style | **got out** | no (error) | no (document is not defined) | no (document is not defined) | no (error) |
| style image | no (done) | no (done) | no (document is not defined) | no (document is not defined) | no (done) |
| the page behind the worker | no (a page) | no (a page) | no (no page) | no (no page) | no (a page) |
| video | **got out** | no (done) | no (document is not defined) | no (document is not defined) | no (done) |
| webrtc in a fresh frame | **got out** | no (f.contentWindow.RTCPeerConnection is not a constructor) | no (document is not defined) | no (document is not defined) | no (f.contentWindow.RTCPeerConnection is not a constructor) |
| webrtc tcp | **got out** | no (RTCPeerConnection is not defined) | no (RTCPeerConnection is not defined) | no (RTCPeerConnection is not defined) | no (RTCPeerConnection is not defined) |
| webrtc udp | no (done) | no (RTCPeerConnection is not defined) | no (RTCPeerConnection is not defined) | no (RTCPeerConnection is not defined) | no (RTCPeerConnection is not defined) |
| websocket | **got out** | no (error) | **got out** | no (error) | no (error) |
| webtransport | **got out** | no (WebTransport is not defined) | **got out** | no (WebTransport is not defined) | **got out** |
| webtransport in a new worker | **got out** | no (Refused to connect to 'the address/' because it ) | **got out** | no (Refused to connect to 'the address/' because it ) | **got out** |
| window.open | **got out** | no (null) | no (window is not defined) | no (window is not defined) | no (null) |
| worker fetch | **got out** | no (Failed to fetch) | **got out** | no (Failed to fetch) | no (Failed to fetch) |
| worker websocket | **got out** | no (error) | **got out** | no (error) | no (error) |
| xhr | **got out** | no (0) | **got out** | no (0) | no (0) |

## Would the agent's real programs run there?

The 24 runs of Pi with `node` were replayed file by file, each program at the state its project was in (39 commands the bench had refused are left out):

| 130 programs: 69 files, 41 one-liners, 19 test runs, 1 syntax check | Same end (well, or with an error) | Same words printed | Median time |
|---|---|---|---|
| Plain Node 26.13 | the reference | | |
| Node with the doors closed | 130 | 130 | not taken |
| The worker, with a small stand-in for Node | **130** | 109 | about 0.5 s, six at a time |

32 of the 130 fail in plain Node, as a program being written does. In the worker the same 32 fail, for the same reason each: the same tests, the same first error.

The 21 others print an error report or a list laid out differently, a last digit that differs (two versions of the same engine), or, once, used an inner part of Node to patch a file. What the programs ask of Node is short: over 24 runs, `fs` in 9, `assert` in 5,
`node:test` in 2, `module` in 1. The stand-in is 18 KB of dense code (`nodelike.js`, a sketch): it has to be written properly, and kept. Four programs written with `import` and `export`, as LOL Vibe's projects are, end the same too.

## Side by side

| | Node with its doors closed | The worker in a closed window |
|---|---|---|
| Made to hold a hostile program | no, its makers say so | yes: it is what holds web pages |
| Got out, of what we tried | nothing (Node 26); the network (Node 24) | nothing |
| To ship | Node 26 in the agent's runtime | no new program; a stand-in for Node to write and keep |
| Runs | all of Node | plain programs and tests; no package, no other program, no real disk |
| On the Mac and Linux | the same option exists | the same engine, the same code |

**Recommended: the worker.** A program that needs all of Node says so, and the person runs it themselves.

## Two faults found in what already ships

1. **The page check lets a page reach outside by WebTransport** *(closed on 2026-12-30, in v0.2.35: `connect-src 'self' data: blob:` on every answer, measured from a page and a worker, 0 packets)* (`shell/src/main/pageCheck.ts`): that road is not a request the window sees, as WebRTC was not. The packets arrived here, from a page and from a worker it starts. A content policy is the likely cure (it stopped both in our own window), **not tried in the check itself**: a policy refuses a request before the check sees it,
   so the check could lose its line *"The check runs the page offline…"*, or take the refusal for the page's own fault. The repair must keep the one and avoid the other.
2. **A page can have a name looked up**, in the page check and in the Computer's sandbox (`sandbox/runner.html`, tried as it ships), so in a chat's HTML page as well. It can carry a few words to someone who owns that name. No cure found: the policy, the header `x-dns-prefetch-control`, a proxy and the switch `dns-prefetch-disable` do nothing.
   A program with no page (a Code box) could move to a worker; a page can't.

## Not tried

macOS and Linux, on both ways. Programs of LOL Vibe's own agent, with a page, three.js or a package: the 130 are Pi's, on eight tasks of plain logic. What a program writes to the disk was kept from one command to the next in the replay; step 2 as written doesn't keep it, and what that costs is not measured. A program that fills the memory. dsh's own sandbox (its README says that it holds writes only). A flaw in Chromium itself: Electron's updates carry those repairs, so an old client is a weaker wall.
