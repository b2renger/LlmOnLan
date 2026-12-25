# Session review of 2026-12-21 (session n° 41, night)

*The eighth adversarial review (the skill `lol-review`), owed since n° 40. Scope: the work since
[SESSION_REVIEW_2026-12-16](SESSION_REVIEW_2026-12-16.md) (its last commit `9db1c38a`): 271 commits, nights n° 36 to
n° 39, the coding-lab run (n° 40) and the days between. **The unreleased work first**: the two test builds waiting for
the owner's tests, client 0.2.30+n39.2 and Farm app 0.0.67+n40.*

*The area in depth, in rotation after the farm: **the client shell and Open WebUI's contract** (how the client starts
Open WebUI, what environment it gives it, what reaches its API), with the last review's leftover, a person's first
screens in LOL Vibe, walked on the packed test build.*

**In numbers:** 1 high (found last, at 05:08, by reading on from the night's outage), 5 medium, 10 low, 3
questions. Of the medium ones, two are in the work since the last
review (M1, M2), three are older than it and were found by going deep (M3, M4, M5). What was done with each is said
under it; the docs findings are corrected in this session's commits. **Fixed the same night, after this file was
first written** (work approved in advance, each with its test; *Fixed after the review*, at the end): M1, M2, M3's
small step and L6, in two new test builds. **Left:** H1 (a tested patch, held out of this public repository until
a release carries it; released in farm-v0.0.68, 2026-12-22); M5, L5 and L10 (a tested patch each, off `main` until the
tags), M3's second step (a plan is written), M4, L7, L8 and L9.

**The advisor could not be consulted**: its tool is not in this session (it was, before the session's context was
summarised). The findings below were not read by a second model; each carries its own proof.

**Suites** (each judged by its exit code, 02:01–02:25 unless said):
- **farm:** 338 on Node 26.13 and on the Farm app's Electron Node, exit 0. **The Farm app:** 15 + 3, exit 0.
- **`npm run test:chat`:** 2,099 passed, 0 failed, 1 skipped; `chat-lint` 0 violations.
- **The whole client harness:** 444 passed, 1 failed: k25 (*a drag on a node moved the drawing: 0.00 %*), the known
  flake (nights n° 9, 13, 14, the last review). It ran while a probe of this session held a processor core; alone it
  passed twice (3.03 %).
- **The release check on the packed client 0.2.30+n39.2**, against a scratch farm managing vLLM 0.33.0 (Qwen3.6):
  passed three times (02:33–02:39).
- **Not run:** `e2e.js` (it cannot run on this computer); the Mac and Linux clients.
- **k25 was not reproduced** on purpose: alone four times and with its group three times, under 24 to 28 busy
  processes on this 32-thread computer, it passed each time (3.03 %). Load alone is not its trigger. **That hunt
  cost more than it found: the farm people use went down during it** (about 04:28 to 04:39, 0 clients; the Farm
  app reopened by the session; the cause not established, the farm's own log lost at the reopening: DEVLOG and the
  session's summary). No load test belongs on a computer that serves people.

## Findings, by severity

### High

**H1 · the farm (`lol up`), every release through farm-v0.0.67 · one request ends the farm · older than this
review's scope · a tested patch, held back.**
The farm's process has no net under its two HTTP servers: what a request handler throws is caught nowhere, and Node
ends a process on it. One of the farm's open routes (no password, by design) can be made to throw by one malformed
request, so any device on the farm's network can stop the farm for everyone, with one request. The Farm app starts
the farm again, five times at most, each time a model load; one request more and it stays down until a person
reopens the Farm app. A farm run from the command line (`lol up` on a Linux box) is not started again at all. A web
page cannot send it (the route refuses what a browser sends without asking first).
*Proof* (05:09 and 05:14, on loopback, no farm started): the farm's own server module and its own handler, cut from
the source, in a script: a well-formed request was answered 200; the malformed one got no answer and the process
exited with code 1 on a `TypeError`, on Node 26.13 and on the Farm app's Node 24.23 (Electron 45.7.0). No such
request is known to have reached a real farm, and the night's outage is not explained by it: nothing sent one.
*Fix, written and tested:* both servers answer 500 when a handler throws and go on serving (the panel's server, and
the seat gate, for which no throwing request is known); the open route keeps a field only when it is a text or a
number. One test, which fails on the released code. The farm's suite with it: 335 passed, 4 skipped (a worktree's),
on both Nodes, alone and together with the other patches of this night.
**The patch is not in this repository.** The repository is public, and every farm in use has the weakness until a
release carries the fix: the finding and its fix are named here, not the way in (the rule taken on 2026-12-01 for
the last finding of this kind, DECISIONS). The patch is kept on the development computer with the session's notes;
night n° 42 puts it on `main` with the others, and the builds made from that carry it.

### Medium

**M1 · `farm/src/vllm.js:274-282` (`newLibraryEntry`), `:591-598` (`applyChange`) · a model that does not read pictures
still comes in by its Hub name, and is served · in the test build 0.0.67+n40 · tested patch ready.**

*What.* The owner's rule of 2026-12-18 (DECISIONS): *nothing a farm lists or recommends is blind*. The farm refuses a
blind **folder** and a blind **path** at Add, and drops entries marked blind from a saved list. Add by a model's
**name on the Hub**, the panel's main Add, checks nothing: nothing is known of the model until it is downloaded, so
its entry is `vision: null`, which the list keeps. Once it is on the disk the check of its folder says it is blind,
and nothing reads that: **Use this** takes it. `status.md` said *Add and the take-over never bring one in*, and the
refusal's own sentence says *every model this farm serves must* read pictures.

*Proof.*
- On a running scratch farm (this checkout's code, 02:33): `POST /lol/admin/vllm/library/add` with
  `nvidia/NVIDIA-Nemotron-3.5-Lightning-30B-A3B-NVFP4`, the model retired on 2026-12-18, answered *"… is in the list.
  Press Download, then Use this."*, and the list showed it (removed again after).
- In the code's own functions: that entry survives the config's transform (a restart), and `applyChange({model})`
  with a check that says `vision: false` for its folder returns `patch.model`, no error.
- The suite holds the gap: the Flint test chooses an operator-added Flint whose folder is `vision=0` and expects
  it chosen (`run.js`, *vLLM list, Flint*).

*Fix.* [The patch](2026-12-21-n41.blind-by-name.patch): `applyChange` refuses a model whose own `vision` is not
`true` when the check of its folder says blind, with Add's sentence; a built-in keeps its own word. Three new
assertions, two fixtures adapted (Flint's now refused, then chosen when its folder sees). In a scratch worktree: the
farm's suite passes with it, and the new assertions fail without the change.

**M2 · `shell/renderer/chat/sandbox/runner.html:77-85` (`syntaxLine`) · a sketch's syntax error is given a wrong line
where the code gave the right one before · a regression in the test build 0.2.30+n39.2 · tested patch ready.**

*What.* Night n° 38's fix gives a syntax error the line of the first prefix of the sketch that fails with the same
words. A call written over several lines, cut in its middle, fails with the same words as a later *missing ) after
argument list*: the call is blamed. The Preview box's older scanner (`graph/unfence.mjs` `syntaxLine`, whose own
comment says *a wrong line is worse than none: the box offers to jump there*) names the right line for the same
sketch, and `lineOf` (`graph/parts/preview.mjs:318`) now takes the runner's line first. So a line that was right in
v0.2.30 is wrong in the test build.

*Proof.* The sketch `function setup() {` / `createCanvas(` / `400,` / `400` / `);` / `background(220 10);` / `}`:
- the runner's function says line 4, the scanner line 6, V8 itself line 6 (run in Node);
- in the real sandbox (harness, `c3-sandbox-errors` with one more check, on `main`'s runner): *got 4, want 6*.

*Fix.* [The patch](2026-12-21-n41.sketch-line-from-the-end.patch): read the prefixes from the end. Every prefix
that holds the broken line fails as the whole sketch does, so the line is where that stops being true. Night n° 38's
two cases keep their lines; eight sample sketches checked in Node; `c3` 29 of 29 with it, and its new check fails on
`main`'s runner. Cost, measured: 16 ms for a mistake on line 1 of 300 lines, under 1 ms at the end. (The old order
took 9.3 s for a mistake at the end of 4,000 lines; neither is a sketch's size.)

**M3 · `shell/src/main/sidecar.ts:272-285` · Open WebUI starts with the person's whole environment under the
client's own variables · older than this review's scope (documented since September: `owui-contract.md`, *"otherwise
inherits the shell's environment"*) · filed; a small tested fix is possible.**

*What.* The client builds Open WebUI's variables and lays them **over** `process.env`. A variable the client does
not set, and that Open WebUI or its Python reads, keeps the person's value. Four cases measured on the released
sidecar (Open WebUI 0.14.0, the bundle of v0.2.30), started with the variables the client gives it:
- **`DATABASE_URL`** (a name web courses and tools use): the database was written at that address; the data folder
  held none. Invariant 3 says all persistent data stays under the folder the person chose.
- **`OPENAI_API_BASE_URLS` with `OPENAI_API_KEYS`** (Open WebUI prefers the plural pair to the singular the client
  sets: its `config.py`): Open WebUI asked that server for its models, with that key, and never the farm.
- **`PYTHONHOME`** (other Pythons' installers leave it): the bundled Python does not start (*Python path
  configuration*, exit 1). In the client that is *"Open WebUI keeps exiting (code 1)"*, and Repair cannot help.
- **A person's own Python 3.12 packages** (`pip install --user`): the bundle's Python has its user folder on,
  **ahead of its own packages**. A module there with the name of one Open WebUI uses is imported in its place
  (shown with a stand-in file; the same for `PYTHONPATH`). On Linux that folder is `~/.local/lib/python3.12/`, the
  system Python's own on Ubuntu 24.04.
The farm already keeps `PYTHONHOME` and `PYTHONPATH` out of its vLLM scripts (`farm/src/vllm.js` `ENV_DROP`); the
client has no such guard. Whether a laptop of the class of 2026-11-17 failed this way is not known (a `boot.log`
with a Python traceback would say).

*Proof.* The probes are this session's (`env-probe.js`, the scratch folder): with the two stray variables, *the
models Open WebUI lists: `model-of-the-stray`*, the farm asked nothing, `webui.db` absent from the data folder and
958,464 bytes at the stray address; the control without them: the farm asked, the database in the data folder.
`PYTHONHOME` and the user folder: the bundle's `python.exe` run directly. **Then through the client itself**
(03:00–03:03, the release check on the packed test build 0.2.30+n39.2, the variables set around it): with
`DATABASE_URL` and the plural pair it **failed** (*no webui.db 60 s into the first start*), the database was at the
stray address (958,464 bytes) and the stray server was asked for its models twice, with the stray key; with
`PYTHONHOME` it failed the same way, Open WebUI's own log saying *Fatal Python error … No module named
'encodings'*.

*Fix proposed.* Two steps. Now, small: drop Python's own (`PYTHONHOME`, `PYTHONPATH`, `PYTHONSTARTUP`,
`PYTHONUSERBASE`), set `PYTHONNOUSERSITE=1`, and drop the three Open WebUI names measured, in one tested function.
Then, a plan: give Open WebUI only the variables a program needs to run (a short list by platform) in place of
everything, which closes the names nobody has measured; it needs a check on the Mac and on Linux.

**M4 · Open WebUI on `127.0.0.1`, `WEBUI_AUTH=false` · it answers its API to a request whose `Host` is another
site's · older than this review's scope · the owner's call; not closed by Open WebUI 0.14.3.**

*What.* Review 2026-11-29 H1 closed the way in from a page of another origin (CORS). CORS is the browser's rule
between origins; a page the browser takes for Open WebUI's own, because the name it came from now points at this
computer, is not another origin. Open WebUI does not look at the `Host` it is asked under, and with no login its
sign-in gives the one local user, an admin, to whoever asks. The client's own servers refuse a foreign `Host` (the
Preview's server, the MCP listener); nothing can do it for Open WebUI from outside, and its source is not ours to
change. What stands in the way today is the browser's own guard against pages reaching this computer (recent
Chromium asks; others differ), and the port (8080 when free).

*Proof.* On the released 0.14.0 sidecar and on the 0.14.3 one built in scratch on 2026-12-20: a sign-in and then
the chat list, sent with another site's `Host` and `Origin` and a browser's same-origin headers, both answered 200
(0.14.0 gives the token in the answer, 0.14.3 in a cookie). **So the security releases do not close this**, which
matters for the question about them. No browser was driven; no step-by-step is written here (as for H1).

*Fix proposed (not tested).* Not small. Two directions, for a plan: (a) Open WebUI with its login on, the client's
own window signed in by a header only it sends (`WEBUI_AUTH_TRUSTED_EMAIL_HEADER`, an env setting, with a header
name made per install and added by the client to its own webview's requests): no page elsewhere can then be signed
in; it must keep the existing `admin@localhost` user and its chats, to be proved on a copy of a real data folder.
(b) Less: a port chosen per install in place of 8080, which makes a page guess it.

**M5 · `farm/src/vllm.js` `argvFor` · on a vLLM farm, a chat request that names a picture by a web address makes
the farm fetch it · older than this review's scope · tested patch ready, off `main`.**

*What.* vLLM fetches the pictures a request names. The farm's gate lets any laptop of the network send a request
(with the farm's password where one is set), so a laptop can have the farm's computer read a web address the laptop
chose: one on the farm's computer itself, on the school's network, or outside. The model then answers about what
it found when it is a picture; anything else comes back as an error. Open WebUI and LOL Vibe send pictures inside
the request, so nothing of ours uses the fetch. `privacy.md` names what a farm sends out; this is not in it.
Basalt got the like closed on 2026-12-16 (`--image-remote-only`). The farms people use serve Basalt today, not vLLM.

*Proof.* A scratch farm managing vLLM 0.33.0 (02:33): a request through its gate naming a picture on a listener of
this session on the same computer was answered *"Red"*, and the listener logged the fetch (`ua=vLLM/0.33.0`). A
`file:` address was refused (vLLM's `--allowed-local-media-path` is unset). **The remedy, measured at 02:47:** with
`--allowed-media-domains` set to a name no address has, the same request was refused (*"The URL must be from one of
the allowed domains"*), the listener saw nothing, and the same picture inside the request still answered. An Ollama
farm (LiteLLM 1.108.19, a stand-in Ollama) did not fetch. **llama.cpp b13368**, the farm's pin (one server alone,
Qwen3.8 with its projector, 04:00): it refuses this computer
(by `127.0.0.1` and by the name `localhost`), the computer's own LAN address and another private one (*"host is not a
public address"*), and a `file:` address (*"not allowed unless --media-path is specified"*, which the farm never
passes); a picture inside the request answered. A public web address is what it would fetch: not tried (it would
send a request outside).

*Fix.* The flag in every vLLM start (`argvFor`). It is not one line: the adoption check and the take-over compare a
running server's flags with the farm's, so a hand-started server could no longer be taken over unless they are
taught it. [The patch](2026-12-21-n41.vllm-no-web-media.patch), written the same night and **kept off `main`** (the
farm's test build had just been made and checked again): `NO_WEB_MEDIA` ahead of the model's and the operator's
own flags, and an adoption check that keeps a server running without it. The farm's suite passes with it; with the
tolerance taken out, six tests fail (production's golden adoption and take-over among them). Live at 03:53, a
scratch farm started from the patched code: a web address refused, the listener silent, the same picture inside the
request answered. The setting is in vLLM 0.30.0's config too (read, not run).

### Low

**L1 · `docs/HUMAN_TESTS.md` T13 part C, step 3 · the test asked the owner to read text that is not on screen ·
corrected.** It said *the IDE's model line says Qwen4 is good at editing code (43/45 agent tasks with the eight
skills)*. Since v0.2.28 that line shows only for a model weak at edits (`project-panel.mjs:661`); the sentence is
the last line of the model chip's menu, and `measured` is shown nowhere. Seen on the packed test build (02:42): the
line hidden, the sentence in the menu. The step now says where to click and what it reads.

**L2 · `docs/LOLVIBE_IDE_GUIDE.md` §1 · two stale statements · corrected.** *The line under the project's name says
how the chosen model did* (the same move to the chip's menu, 2026-12-09), and *a third from the next Farm app on (not
released yet)* for Qwen4, released in farm-v0.0.64 on 2026-12-16.

**L3 · `farm/README.md` *What each preset picks* · three sentences still gave Nemotron and Flint a place ·
corrected.** Nemotron as the Documents pick on a Max-Q, 5500 or 5000, *Nemotron does not read images: documents reach
it as text*, and *Flint stays in vLLM's list*. Since 2026-12-18 no blind model is a candidate
(`capacity/scenarios.js:95`; `run.js` *Nothing recommended is blind*). `GETTING_STARTED.md`'s heading *Rename what
users see* is now *Rename the name chats use*.

**L4 · `docs/research/CODING_LAB_REPORT_2026-12-20.md` §4, `docs/spike/RESULTS.md` · the Blender misses were
miscounted · corrected.** The report said *the three misses are three different requests*. The result files
(`s0219-*__blender*.jsonl`) hold five: Qwen4's two (a spiral staircase, a black render background), and **Glimmer's
three, all the geometry-nodes scatter**, once in each setting, each at the bench's 30 steps: three of the six times
it met that request. RESULTS left the Spark's out. The rest of the report's numbers were compared with RESULTS'
generated tables by an explorer (about 300, no mismatch); the ones it could not place were checked here against the
result files where a file holds them (DeepSeek's projects: three of four cut at the limit, as written).

**L5 · `shell/renderer/chat/projects/models.mjs:10-31` · LOL Vibe's labels follow a name's first letters · filed.**
The farm's proof is for the model and nothing else since night n° 38 (PROVEN_NAMES_PLAN); the client's rows are
`/^qwen4/`, `/^qwen3\.8/`…. Run side by side on six names: `Qwen4-35B-A3B-Uncensored-Q4_K_M` and a
`qwen4-…-abliterated` are *good at editing code* for the client and unproven for the farm; `Qwen4-8B-Q4_K_M`
(another size, should one appear) gets the 35B's label; `hf.co/unsloth/Qwen4-35B-A3B-GGUF:Q4_K_M` is proven for
the farm and *Nobody has tried* for the client, with 8,192 tokens a step for a model that thinks long before a
write. *Fix proposed:* not simply the farm's word carried to the client: the two lists do not mean the same
(Qwen3.6 is *proven* for the farm's LOL Vibe preset and only *tried* for the client, on purpose: `models.mjs`'s own
comment). The least: the client's rows refuse a name that carries other words than the measured model's, as the
farm does since night n° 38 (`presets.js` `PLAIN_WORD`), and take a publisher's prefix (`hf.co/unsloth/…`). So that
the rule lives in one place, the farm says which model a name is: [MODEL_LABELS_PLAN](../plans/MODEL_LABELS_PLAN.md),
and [its patch](2026-12-21-n41.model-labels.patch), written the same night and kept off `main` (both suites pass
with it in a worktree).

**L6 · `shell/renderer/chat/strings/project.en.mjs:141` (`modelWeak`) · the hint names a model the farm retired and
not the one the school serves · filed (the client is frozen).** *If the farm serves Gemma 4 26B, qwen3.8 or nemotron,
pick one*: Nemotron left the farm's list on 2026-12-18, and Qwen4, *good at editing code* in the test build, is what
the PRO 6000 and a Spark serve.

**L7 · `docs/context/privacy.md:98` · a line says *Not checked yet* for something checked · not changed: the file
is the owner's.** *Whether Basalt itself opens any connection outward while it serves*: looked at once on 2026-12-16
(DEVLOG, n° 36: one socket listening on 127.0.0.1, no outbound one, no UDP; *one look, not a watch*). Proposed
wording: *Looked at once (2026-12-16): one socket on 127.0.0.1, none outward; not watched over time.*

**L8 · `shell/src/main/sidecarManager.ts:137` (`installFrom`) · the Open WebUI bundle and the coding agent's runtime
are unpacked and run with no checksum · older than this review's scope · filed.** The client downloads
`owui-sidecar-<platform>.tar.gz` (771 MB on Windows) at its first start and at a chat-engine update, and
`dsh-runtime-<platform>.tar.gz` (about 120 MB) at *Install the coding agent*, from this repository's release over
HTTPS, and runs what it unpacked. Nothing compares the file with a sum: the release's manifest is
`{"owuiVersion":"0.14.0","bundleRev":"2"}` (read from v0.2.30's assets), `release.yml` writes no sum, `installFrom`
reads none (its three callers: `sidecarManager.ts:241`, `:307`, `index.ts:952`). The installer itself is checked by
the updater (`latest.yml`'s sha512). A file cut short fails at `tar`; one swapped or damaged in a way that still
unpacks does not. The same release would carry the sum, so this guards the file, not the release. *Fix proposed:*
a `<file>.sha256` beside each of the two archives (one more line in two steps of `release.yml`), fetched and
compared before `tar`; a release without one (the older ones) installs as today. It changes the release pipeline:
to try on a tag the owner cuts. **→ Fixed on `main` 2026-12-25 (night n° 46)**, as proposed: the sums are written in
`release.yml`'s upload step, and `sidecarManager.ts` `releaseSum` reads them before the download and compares them
before anything is unpacked. Its test (`shell-main`, L8) fails on the code before it. Its first real run is the next
client tag ([release.md](../context/release.md)).

**L9 · `shell/renderer/chat/ui/project-panel.mjs` (`paintFiles`, its list) · the Project panel's Files menu does not
show what the Preview copied into the project · older than this review's scope (v0.2.29) · the human test corrected,
the list filed.** A person's first project on the packed test build, on a real farm (04:33: *make a three.js page
with a rotating cube*, the panel's own example): the agent wrote `index.html` in 8 s, the Preview drew the cube, and
the folder then held `vendor/three/` (nine files, copied by the client when the page first asked for them).
**Files ▾** listed `index.html` alone, and still did after **Reload** and after a look at **Code**; closed and
opened again, the panel listed all ten (`window.lol.projects.listFiles` returned ten throughout). HUMAN_TESTS T13
step 1 told the owner *Files ▾ now lists vendor/three/*: it now says when it does. *Fix proposed:* list the files
again when the Preview's page has loaded (the panel already does after a reply); one line and a harness check,
with the next client batch.

**L10 · `farm-app/src/main/farmLog.ts:27-31` · the Farm app empties `farm.log` when a long-running farm is started
again · older than this review's scope · a tested patch, off `main`.** Every error screen of the Farm app says
*see the log*. The log is append-only and *size-capped by truncation-on-open when huge*: at an app start, a file
over 5 MB is cut to nothing.
A farm that has served for a day or more is over 5 MB, so starting it again after trouble destroys the record of
the trouble. Seen tonight, at a cost: the farm people use stopped at about 04:28 (a load test of the session's:
the summary), the Farm app was reopened at 04:38:06, and `farm.log` now begins at 04:38:06 (29 KB): what the farm
and the Farm app wrote when they stopped is gone, and the cause could not be established. *Fix:* the old file is
moved aside (`farm.log.1`, one kept) in place of being emptied, and emptied as before only when it cannot be
renamed. [The patch](2026-12-21-n41.farm-log-kept.patch), with its test: a 6 MB log is whole in `farm.log.1` after
the next start's first line, a small one is appended to, a second `farm.log.1` replaces the first. **And two
things the log never held** (read in the code while looking for tonight's cause): when the farm's process exits,
the Farm app starts it again, five times at most, and said so with `console.warn` only, which a packaged app shows
nobody (`farmSupervisor.ts` `onChildExit`); and a Farm app that closes wrote nothing, so one that was closed
cannot be told from one that was killed. The patch writes one line for each: *The farm's process exited (code N).
The Farm app starts it again (i of 5).*, *… and is not started again: 5 restarts are used up.*, *The Farm app is
closing (its window closed, or Quit): the farm stops first.* The Farm app's suite passes with it (16 + 3); on the
code as released the new test fails (*no such file … farm.log.1*) and so do the three tests that now ask for
those lines. Kept off `main` like M5's: it changes `farm-app/src` after the build was checked; it touches no file
the two other patches touch.

**A correction of 2026-12-20's own finding** (no severity: the pin is 0.14.0): the released client does not stay
on *Finishing sign-in* for ever under Open WebUI 0.14.2 and later. Its gate gives up after four waits
(`app.js:554`), each written as 20 s and each lasting minutes, because its 80 timers run inside the hidden page,
where Chromium slows them (eight 250 ms timers: 106 s, measured 04:11). After them the window shows a working
0.14.3 (signed in by its cookie, the farm's model listed, a chat answered), without the client's three settings
writes. [TOOL_UPDATES_2026-12-21](../research/TOOL_UPDATES_2026-12-21.md) has the measure.

**Also seen** (no finding of its own): HUMAN_TESTS T14 part B still said *no session can reach the Spark yet, so
this part is yours*, above the line that says a session did it on both Sparks on 2026-12-18: corrected. The release
check's `--keep` did not hold tonight: the client it leaves died with the script each of three times. Found by
reading: the first client is started detached, the two the check starts again after its kill and its repair are
not (`run.js:579`, `:707`), so `--keep` held only for a check that stopped early (2026-12-20's did). Both now
detach under `--keep` (the test script, this session).

## Questions for the owner

1. **M3 and M4 are the client's two open edges around Open WebUI** (its environment; who may reach it on this
   computer). M3's small step is pre-approved work (a reproduced fault, with its test). M4 needs a plan and your
   yes: it changes how Open WebUI is started (its login on, the client signing its own window in). The summary
   carries the question.
2. **Basalt is not started again when it stops by itself** (BASALT_ENGINE_PLAN: *a crash marks the engine down*), as
   for a server a developer set up. Read in `up.js`: the farm is then marked unhealthy and stays so until someone
   switches engines or restarts the Farm app. The farm the school uses has served Basalt since 2026-12-16. vLLM and
   llama.cpp are supervised. Not a finding (the plan says it); a question whether it should stay so.
3. **L7's line in `privacy.md`**: may it be reworded as proposed?

## Checked and found sound (not to redo)

- **The pill's panel** (the test build, a fleet of six farms put into the list): at 1264 × 821 and at the window's
  minimum, 900 × 600, the panel is 440 px, inside the window (its bottom at 560 of 600), the list scrolls (360 of
  1,030 px), no line is clipped, the page does not scroll sideways. A card's second line names the model itself.
- **The real names**: a scratch farm's `GET /v1/models` gives `assistant` the name *Qwen3.6 35B-A3B · NVFP4*, and
  Open WebUI's own menu in the test build shows that name (its page's title is still *Open WebUI*).
- **The client asks the farm it chats with** (`discovery.ts` `setInUse`): the tests keep it off the live farm by
  `LOL_FED_HTTP_PORT`; the live farm counted 0 clients while a sealed test client ran here. An IPv6 address written
  in brackets is not polled (`parseHost` splits on `:`), as for a farm added by hand: nothing new.
- **The page check's WebRTC** (review 2026-12-16 M1, now on `main`): k32 covers the top frame, a blank frame made by
  script and TURN over TCP, 0 packets; in tonight's whole harness run.
- **The Project panel's listeners, Read the news' credit, the preload's comment** (night n° 38's patches): read;
  their scenarios pass.
- **The real-farm retry** (`r1`, a change to a test): it runs again once only when every error is the model's
  *spent its thinking* sentence, which is what that sentence tells a person to do; the scenario still fails on any
  other error and on a run that is cut.
- **The bench harness's fix** (`docs/spike/ide/run.js` `stopAtLimit`): a cut turn's `done` is awaited (60 s at most)
  before the next task listens.
- **Basalt** (`basalt.js`, `basaltSetup.js`, `up.js`): the release and the pack are pinned by sha256 and the pack's
  Hub revision; the Blackwell check comes before any download; the key is in a file, never on the command line;
  `--image-remote-only`, by Basalt's own page (`docs/configuration/image-sources.md`: *makes every request remote*;
  a web address then needs `--image-url-host`, which the farm never passes), is what `privacy.md` says it is.
- **`--mamba-cache-mode`** (`withoutDropped`): by the installed version, in the launch and the adoption alike; an
  unknown version leaves the command as it was.
- **The blind-model rule's other doors**: a folder, a path, the saved list's transform, the take-over, the capacity
  page (`unmet` refuses every blind model); tested (`run.js`). The door left is M1's.
- **The contract's list of variables** (`owui-contract.md`) against `configBridge.ts`: two explorers listed each
  side, compared here: every name the code sets is in the module, with its value. The client makes five kinds of
  call into Open WebUI (`/health`; from its page, `GET /api/v1/auths/`, the settings read and the three settings
  writes), reads one `localStorage` key (`token`), touches no cookie and inserts no CSS.
- **An Ollama farm does not fetch a web address a request names** (above, M5).
- **A first project in LOL Vibe** (the test build, a real farm, the coding agent's runtime as this checkout builds
  it): the panel's own example request gave a page in 8 s, the Preview drew it with the client's own three.js (no
  address outside the project in the page), **History** names the turn and shows its diff, **Changes** says *New
  file: index.html*, the composer offers **Plan first** and **Keep going until done**, and the chat's reply says
  what the page shows and how to change it. No *Try to fix the errors*. The one thing off is L9.
- **First screens in LOL Vibe** (the test build): the empty chat's *press Project at the top* leads to a panel with
  *New project name*, **New project** and the list; **+** beside the message box offers *Add a picture to the
  message* and *… to the project's code*, as the panel's text says; **Plan first** is beside the message box; a new
  project says *There is no index.html yet. Ask the agent to make one.* With the screen locked the panel stays empty
  by design (a hidden page starts nothing): the walk needs the harness's `forcePageVisible`.
- **Preferences ▸ About**: *LlmOnLan v0.2.30+n39.2 · Open WebUI v0.14.0 · Chat experience powered by Open WebUI*.
- **The Open WebUI webview** (`index.ts:716-745`, read): it stays on Open WebUI's own address; a window it opens is
  kept only for Open WebUI's own pages and its community site; other links go to the system browser; the
  microphone, camera and clipboard are granted to its own origin only. The page holds one `<webview>`, written in
  its own markup, and nothing creates another. There is no `will-attach-webview` guard (Electron's checklist names
  one): what could attach a second webview is the app's own page, which already holds the `lol` door, so none was
  filed.
- **The lab's second harness** (`docs/spike/ide/cc-run.js`, read): Claude Code headless in a fresh folder outside
  the repository, `acceptEdits`, its tools limited to the file tools and `Bash(node:*)`; a local server's key read
  from a file into the child's environment only, never into a result row. `node` is not a confinement (it can do
  what the account can): right for a bench a session runs on tasks it wrote, and not a model for LOL Vibe's agent,
  as VIBE_RUN_PLAN already says.
- **What the scope put in a public repository:** the 442 files added or changed since the last review (369 new, most
  of them the lab's result files) hold no key, token or private-key pattern (a scan by pattern, not a reading); the
  e-mail addresses in them are fixtures (`example.com`, `school.org`) and one package author's.

## Fixed after the review, the same night (commit `8525a001`, then the test builds 0.2.30+n41 and 0.0.67+n41)

- **M1** (farm): the patch applied. The farm's suite 338 on both Nodes.
- **M2** (client): the patch applied. `c3` 29 of 29; its new check fails on the old runner (*got 4, want 6*).
- **M3, the small step** (client, `sidecar.ts` `inheritedEnv`): Open WebUI starts without `PYTHONHOME`, `PYTHONPATH`,
  `PYTHONSTARTUP`, `PYTHONUSERBASE`, `DATABASE_URL`, `OPENAI_API_BASE_URLS` and `OPENAI_API_KEYS` (compared without
  case), and with `PYTHONNOUSERSITE=1`. A unit test; and the release check with six of those names set around the
  packed client: **the old build failed it twice (above), the new build passed it** (03:29–03:32), the stray server
  asked nothing, no database at the stray address. Every other name is still inherited: the second step.
- **L6** (client): the hint reads *If the farm serves Qwen4, Gemma 4 26B or qwen3.8 …*.
- **Two test scripts:** the release check's `--keep` (above; seen holding at 03:34), and `k24`'s listener count,
  which compared the first close with the third and failed when another module's one listener reached the document
  between them (two runs of five alone: *0, 1, 1*); it now compares the second and third, which still catches the
  leak it was written for (3, 5, 7).
- **The builds' checks** (DEVLOG 2026-12-21): `test:chat` 2,100 / 0 / 1; the whole harness 444 and `k24`'s own
  fault (6 of 6 alone once fixed); the release check on the packed 0.2.30+n41 alone, with the stray variables, and
  with the Farm app 0.0.67+n41's own files as the second farm; the real-farm set (the session's summary has its
  count); inside both installers as `release.md` asks.

## Not checked

- The Mac and Linux clients, and `e2e.js`.
- M4 in a browser; whether llama.cpp fetches a public web address (M5: the private ones it refuses).
- The farm panel's page by eye (its API only), the Farm app's wizard, the Computer's lessons (not this rotation).
- Whether a laptop of a past class failed for M3's reason.

**Left for the next review** (LOL Vibe and the IDE): the coding agent's install on a laptop that has none (the
120 MB download itself, not run here), a second and a third turn on the same project, and the page check's
messages as a person reads them.
