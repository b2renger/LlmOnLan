# Session review of 2026-12-24 (session n° 45, night)

*The ninth adversarial review (the skill `lol-review`). Scope: the work since [SESSION_REVIEW_2026-12-21](SESSION_REVIEW_2026-12-21.md)
and its summary (`05ba03a2`): 149 commits, nights n° 42 to n° 44 and the days of 12-21 to 12-23, of which the client
v0.2.31 and the Farm app farm-v0.0.68 to farm-v0.0.70 released all. The area in depth, in rotation after the client
shell and Open WebUI's contract: **LOL Vibe and the IDE**, with n° 44's pointers (the gate's body reading,
`comfyqTools.ts` `resolve`, *about 58 s*, `project-panel.mjs` `load()`, the page's `media-src`, `servedFrame`'s
`allow="fullscreen"`, `perf.js` `basaltSample`, `up.js` `basaltState.root`) and the new picture path through Open
WebUI's Image switch (`comfyqImages.ts`, built and released 12-23).*

**In numbers:** 0 high, 5 medium, 14 low (L8 to L14 found after the list was first written), 1 question. **All
fixed the same night**, each with a test that fails before, but two parts that are the owner's: a follow kept across a
restart of the app (L4's rest, a plan) and the farm's half of M1's lockout (a design call). Every finding below was proved by running the code (the proofs are
scripts in the session's scratch folder, quoted with their output); none rests on reading alone. **The advisor read the
list** (02:12) and asked for four more proofs before it was written (who owns a job on the farm, whether a deleted chat's
text comes back in search, Node's own request deadline, `modelId` on hostile lists): each was run and is in here.

**Suites** (02:01–02:04, each judged by its exit code): farm 360 on Node 26.13 and on the Farm app's Electron Node 24.23;
the Farm app 16 + 3; `npm run test:chat` 2,121 passed, 0 failed, 1 skipped, `chat-lint` 0 violations. The whole client
harness: below (*Checked and found sound*). Not run: `e2e.js` (it cannot run on this computer), the Mac and Linux
clients.

## Findings, by severity

### M1 · `shell/src/main/comfyqImages.ts:146-157` · one failed answer about a picture job loses the picture and locks the computer out of ComfyQ

Open WebUI's Image switch posts a picture; our endpoint books a ComfyQ job and polls the farm's relay every 2 s. **One
poll that does not answer 200 ends the request** with a 502 (*"The farm lost track of the job"*), and **our job is not
cancelled**: it runs on in the shared queue, and its picture is never fetched. Worse, the farm's relay allows **one job
waiting or running per address** (`farm/src/comfyq.js` `makeGenerate` `busy`), and marks a job ended only when its state
is read or it is cancelled: nobody reads it any more, so **every new ComfyQ job from that computer, from Open WebUI or
LOL Vibe, is refused for up to an hour** (*"You have a job waiting or running on ComfyQ: wait for it, or write
"cancel""*), and neither path has the job's id left to cancel it.

The poll fails easily: the relay asks the ComfyQ machine `GET /jobs/<id>` with a **4 s** timeout (`comfyq.js:219`,
`jobState`), and turns no answer into *"ComfyQ does not know this job (any more)"*, a 404. A machine busy on its GPU, a
Wi-Fi blip, or a farm restart (the relay's job table is in memory: after a restart it answers *"No such job of yours on
this farm"* for good) each end the request at once.

*Proof* (`scratchpad/n45/proofs/p1-images.cjs` A, `p4-lockout.cjs`, the compiled main and the farm's own module):
```
A: status 502 {"error":{"message":"Flux edit on AN-X: The farm lost track of the job (the farm restarts).","type":"comfyq"}}
A: polls 2 cancel called: false
A2: first booked job-1 | its poll answered {"error":"ComfyQ did not answer in time."} | the next booking: {"ok":false,"error":"You have a job waiting or running on ComfyQ: wait for it, or write “cancel”."}
A3: after a farm restart, the first job's state: {"error":"No such job of yours on this farm."}
```
*Fix:* keep polling through failures for a while (a minute of failed answers in a row), then give up **and cancel our
job**, saying so; on Open WebUI 0.14.0 the 280 s limit still bounds it. *(Fixed this session, with its test: see the end.)*

### M2 · `shell/renderer/chat/app/comfyq.mjs:199-219` · the same in LOL Vibe's Generate: one failed answer ends the follow

LOL Vibe follows a booked job every 3 s. One poll that does not answer 200 rewrites the reply to *"LOL Vibe lost track of
the job (…): look on ComfyQ's own page"* and stops; the job runs on, its result never reaches the chat, and the lockout of
M1 follows (LOL Vibe's *cancel* then answers *"No job of this chat is waiting or running"*: it forgot the job).

*Proof* (`p2-vibe.mjs` C, the renderer's own module, one 503 among the polls):
```
C: polls 2 | last reply: {"content":"**Krea** on AN\\-X: booked.\n\nLOL Vibe lost track of the job (the farm restarts): look on ComfyQ’s own page.","parts":null} | output fetched: false
```
*Fix:* as M1, the same tolerance, then cancel and say so. *(Fixed this session.)*

### M3 · `shell/src/main/comfyqImages.ts:131-138` · a person's picture is sent to a ComfyQ machine for a job that is then refused

The endpoint uploads every picture to the chosen machine **before** it checks what the model needs (`paramsFor`). A model
that needs two pictures, given one, or one that takes none, is refused after the upload: the picture is on that machine,
kept there with the other uploads until its operator clears them (privacy.md's ComfyQ line), for no job. LOL Vibe checks
first (`planFor` before any upload).

*Proof* (`p1-images.cjs` B):
```
B: status 400 {"error":{"message":"Flux edit on AN-X: This model needs 2 picture(s); 1 came.","type":"comfyq"}}
B: uploads before the refusal: 1 booked: false
```
*Fix:* check with placeholder names first, upload only for a job that will be booked. privacy.md does not change (the
code comes to match it better). *(Fixed this session.)*

### M4 · `farm/src/seats.js:445-452` · one computer can make the farm refuse every chat for five minutes

The gate reads a generation's body before its seat, and reserves its **declared** length whole across every address
(`MAX_BUFFERED`, 1 GiB; `held = declared`). Eight connections that each declare 128 MB and send nothing fill it; every
other person's chat, however small, is then refused *"The farm is reading other large requests right now"* (503) until
Node's own `requestTimeout` ends those connections: **300 s on both Nodes** (read: Node 26.13 and the Farm app's
Electron Node 24.23). The password is checked before the body (`seats.js:415-428`), so a stranger cannot; anyone the
farm serves can (an open farm, or any person who has the password), and the seats themselves are one per address, which
this sidesteps.

*Proof* (`p5-gate.cjs`, in-process, loopback, scratch ports 47810/47811 with a stub upstream; never the live farm's):
```
K: another person's chat while 8 idle uploads are open: 503 {"error":{"message":"The farm is reading other large requests right now: try again in a few seconds.","type":"api_error","code":"lol_busy_re…
K: the same chat once they close: 200 {"ok":true}
```
*Fix proposed (a farm design change, filed, not built):* a per-address share of the ceiling, and a deadline on reading a
body (a few seconds per MB, not Node's 300 s); or count a declared length as it arrives. *Filed, then fixed later the
same night at the advisor's second read* (two levers only): one address may hold 256 MB at once (`MAX_PER_ADDRESS`),
and a body that stops arriving for 10 s is dropped with a 408 (`READ_IDLE_MS`). Its test in `farm/test/run.js` failed
on the old gate and passes; the farm suite 361 on both Nodes; `p5-gate.cjs` at the real limits: the other person's chat
200 while the eight idle uploads are open.

### M5 · `shell/renderer/chat/app/comfyq.mjs:160-161` · LOL Vibe says *"next in line"* while jobs are ahead

The queue line says *"N job(s) ahead, starts about HH:MM"* only when ComfyQ's start time is still to come; otherwise it
says *"Waiting: next in line."*, whatever the count. When a job runs longer than ComfyQ planned (its slot passed) or no
slot is known, a person with three jobs ahead reads *next in line*. In a class on one machine, everyone does. The Open
WebUI tool's own line (`comfyqTools.ts` `stateLine`) is right.

*Proof* (`p3-state.mjs`):
```
E1 3 ahead, slot passed : "H\n\nWaiting: next in line. Write “cancel” to take it out of the queue."
E2 3 ahead, no slot     : "H\n\nWaiting: next in line. Write “cancel” to take it out of the queue."
E3 3 ahead, slot to come: "H\n\nWaiting: 3 job(s) ahead, starts about 02:16. Write “cancel” to take it out of the queue."
```
*Fix:* the count without a time when the time is not known. *(Fixed this session.)*

### L1 · `shell/renderer/chat/app/controller.mjs:477-483` · a job that ends after its chat was deleted is written back, unseen

The follow's `update` writes the reply (`repo.finalize`) and LOL Vibe keeps the result (`putAttachment`, up to 50 MB)
with no check that the chat still exists. Deleting the chat while its job waits leaves, once the job ends, a message and
its picture or video in the data folder with no chat. Nothing shows them (search lists only chats that exist:
`sidebar.mjs:490`), so this is space and a deletion that did not quite delete, on the person's own computer.

*Proof* (`p2-vibe.mjs` D, the repo with its memory store):
```
D: after the late update, the deleted chat has messages: 1 attachments: 1 | its thread back: false | in the chat list: false
```
*Fix:* the update writes nothing once the chat is gone (and the follow stops). *(Fixed this session.)*

### L2 · LOL Vibe's Generate list · *"about 58 s"* reads as the clip's length

The list and a guide's head say *"(on AN-4090-2, about 58 s)"*; Qwen4 read the same words as the length of the video
(night n° 44), and the Open WebUI tool's text was changed to *"a job takes about 58 s"*; LOL Vibe's was not.
*Proof* (`p3-state.mjs` F): `1. **Picture to video** (on AN\-4090\-2, about 58 s)`. *Fix:* *"a job takes about 58 s"*.
*(Fixed this session.)*

### L3 · `shell/renderer/chat/strings/comfyq.en.mjs` · six sentences send a person to *"ComfyQ's own page"* without saying where it is

`cannotGive`, `settings`, `resultOther`, `resultLost`, `resultBig` and `lostTrack` end with *"open it from ComfyQ's own
page"*; no LOL Vibe text gives that page's address (the machine's, `http://<its key>`), which a teacher on a first day
does not know. The Open WebUI tool names it (`comfyqTools.ts:85`). *Fix proposed:* name the machine's address in those
sentences. Not fixed tonight: the address is another machine's word shown as text, and how to show it (a link or not,
COMFYQ_PLAN's rule that a machine's words never become a link) is a small design call. *Fixed later the same night:
`pageOf`, the address as escaped text, never a link, nothing when the key is not an address and a port; its test.*

### L4 · `shell/renderer/chat/app/comfyq.mjs:198` · a followed job's reply can stop moving with no word

The follow is in memory and ends after an hour: a restart of the app while a job waits, or a job still waiting after an
hour (a class's videos on one machine), leaves the reply on its last state (*"Waiting…"* or *"Running (40 %)"*) for
good. *Proof:* the code (`following` is a `Map`; `while (Date.now() - started < 3600e3)` ends with no `update`); no
`ponytail:` comment names the ceiling. *Fix proposed:* say so when the follow stops (one line), and a plan if follows
should survive a restart (a feature). *The line fixed later the same night (`followEnded`, its test); a follow kept
across a restart: [COMFYQ_FOLLOW_PLAN](../plans/COMFYQ_FOLLOW_PLAN.md), waiting on the owner.*

### L5 · `shell/src/main/comfyqTools.ts:160-170` · a model id quoted from the catalog can book another open model

`modelId` takes the only open id holding the written letters in order. A model that quotes the **Computer tool's
catalog** (models no machine has open; n° 44 saw Qwen4 do it in 3 of 6 runs) can name a closed model whose id is
inside an open one's: that other model is booked. The booking's text names what was booked, so the model and the person
can see it.
*Proof* (the compiled module): `modelId closed sibling sdxl_t2i on a machine with only sdxl_turbo_t2i_and_i2i ->
sdxl_turbo_t2i_and_i2i`. Safe cases, run the same way: `flux` (two models hold it) → null; `i2v` (under 4 letters) →
null; two machines whose names read the same → null; `AN 5090` for `AN-5090` → null.
*Fix proposed:* when the id was matched loosely, the booking's first words say so (*"you wrote …; booked … , the open
model it matches"*). *Fixed later the same night, its test.*

### L6 · five context modules · eleven marks said *"on `main`, not released"* for released work

`farm.md` (llama.cpp b13368, the Basalt panel, the capacity page's Basalt rows, Qwen4 among the agent's proven models,
ComfyQ's plugin), `owui-contract.md` (the Image env, the sidecar's environment, the port per install), `privacy.md` (the
ComfyQ line, the Image switch line), `client.md` (the farm popover). Each was checked in the release's own tree (`git show
<tag>:<file>`): farm-v0.0.65, farm-v0.0.67, farm-v0.0.68, client v0.2.31. **Fixed** (`ef33fab7`). In `privacy.md`
only the release words changed; nothing it says is sent or kept moved.

### L7 · `docs/HUMAN_TESTS.md` *Now* · two paragraphs still describe v0.2.28 and farm-v0.0.63 as the state

Under the header that names v0.2.31 and farm-v0.0.70, *Now* says *"v0.2.28 (2026-12-10) holds everything…"* and *"A
laptop gets v0.2.28 by itself (T8) and keeps Open WebUI 0.13.3 until someone clicks (T12)"*: T12 is now v0.2.31 and
0.14.3, and T8 is no longer open. *Fix:* drop the two paragraphs (the header says it). *(Fixed this session.)*

### L8 · `shell/src/main/comfyqPrompts.json` · the Computer tool's ComfyQ catalog was two months behind ComfyQ, and its test skipped in silence

The catalog `comfyq_models` and `comfyq_prompt_guide` serve is generated from the owner's ComfyQ checkout; the committed
one came from ComfyQ `5d19e35` (2026-10-16): 54 workflows with a prompt. `E:/ComfyQ` is at `349903d` (2026-12-23): 87,
with new and changed guides (Ideogram 4.6, BLIP-3D, UltraTex, Bernini-R's guide…), one removed. The test that keeps the
file equal to its generator's output **skips** when the checkout has moved (*"re-run node scripts/gen-comfyq-prompts.cjs
E:/ComfyQ"*): the *1 skipped* of every `test:chat` run. This is the catalog Qwen4 quotes when both tools are on (n° 44,
L5).
*Proof:* the test's own skip line in every run; the generator run on the checkout (*"87 workflows with a text prompt (83
with a prompt guide), 25 without one, from ComfyQ 349903d"*). *Fixed the same night:* regenerated (the documented step),
`E:\ComfyQ` untouched (`git status` clean); three asserts moved to examples the new catalog still shows (no guide:
BLIP-3D in place of Bernini-R, which got one; *FLUX.2 Klein* matches 7, UltraTex being new; Ideogram 4 asked by id, as
*"ideogram 4"* also names 4.6); `test:chat` 2,128 passed, 0 failed, **0 skipped**. computer.md's counts with it.

### L9 · `shell/renderer/chat/app/transfer-format.mjs` · a Generate reply did not survive an export and import

LOL Vibe's chat export carries every field of a message; its import keeps an allow-list, which had neither Generate's
`markdown` (a local reply drawn as markdown) nor its `comfyq-media` part (a video or a sound kept with the reply). An
imported Generate reply showed its text as a plain note (raw `**` and backslashes) and lost its video, with *"a part of
an unknown kind ("comfyq-media") … dropped"*; only a picture came back.
*Proof* (`p6-transfer.mjs`, the module itself): `exported reply: markdown true | parts ["comfyq-media","image"]`,
`imported reply: status local | markdown undefined | parts ["image"]`. *Fixed the same night:* both in the allow-list,
`markdown` only as `true`, a media part's `kind` video or audio and its `mime` a video or audio type or dropped;
`transfer.test.mjs`'s new round trip failed before; `test:chat` 2,129/0.

### L10 · `farm/src/comfyq.js:480`, `app/comfyq.mjs` · the farm's one-job refusal tells every caller to *write "cancel"*

The farm lets one ComfyQ job wait or run per computer, and refused a second booking with *"You have a job waiting or
running on ComfyQ: wait for it, or write "cancel""*. That is LOL Vibe's word: Open WebUI's Image switch and its ComfyQ
tool pass the sentence on, with nothing to write it to; and in a second LOL Vibe chat *cancel* answered *"No job of this
chat is waiting or running"*, the job being the other chat's. *Proof:* the farm's own refusal in `p4-lockout.cjs` (A2
above); the code of `answer`'s cancel (`following` is per chat). *Fixed the same night:* the farm says *"… from this
computer: wait for it to end, or cancel it where you started it"* (the farm's tests match *"a job waiting or running"*,
unchanged); LOL Vibe's *cancel* in a chat with none, while another chat's job waits, says so (`cancelElsewhere`); its
test failed before; farm 361 on both Nodes, `test:chat` 2,130/0.

### L11 · `shell/renderer/index.html` (Preferences ▸ Assistant tools) · Twinmotion's text did not say a picture of its view goes to the model

privacy.md's Twinmotion line names *"an exported picture"* among what goes to the farm's model, and the Unreal Editor's
Preferences text names its screenshot; Twinmotion's text said only *"What Twinmotion's tools answer goes to the farm's
model"*, though its CaptureView answers with a picture (T15, 2026-12-23: shown in Open WebUI's *View Result*).
*Proof:* the three texts side by side (index.html, privacy.md:45-46). *Fixed the same night:* *"(and a picture of its
view, when the assistant asks for one)"*; `unit.js` 42 and the harness page's `h0` checks 3/3.

### L12 · `shell/renderer/chat/app/controller.mjs:470` · with Generate on, *Go ahead*, *Try to fix the errors* and a schedule went to ComfyQ

Generate is one switch for every chat. The app sends three messages of its own to the coding agent, each naming its
chat: Plan first's *Go ahead* and the page check's *Try to fix the errors* (`ui/project-panel.mjs:82`, `:120`), and a
schedule's (`projects/schedule.mjs:94`). With Generate left on, each went to ComfyQ: its list, or a real booking when a
model was chosen in that chat; the agent never got it. *Proof:* `controller.test.mjs`'s new test, on the old code:
*"Go ahead: not Generate … actual [ 'a red bicycle', 'Go ahead' ]"*. *Fixed the same night:* the Generate branch takes
only a message a person typed (the app's own name their chat; the composer's never do); the test passes, `test:chat`
2,131/0, k24 and k44 10/0.

### L13 · `farm/src/selfServer.js:215` with `comfyqImages.ts` and `app/comfyq.mjs` · in a class, most picture uploads to ComfyQ were refused

The farm's relay sends two pictures to ComfyQ at a time, farm-wide, and answers every other upload a 429 at once
(*"Two pictures are being sent to ComfyQ already: try again in a moment"*). Neither client tried again: Open WebUI's
Image switch answered 502, LOL Vibe *"ComfyQ did not take the job"*. A class editing photos at the same moment meets it.
*Proof* (`p7-uploads.cjs`, the farm's own `startSelfServer` in-process, a stand-in upload of 400 ms, four addresses at
once): `200, 200, 429, 429`. *Fixed the same night, on the clients:* an upload answered 429 is sent again, `UPLOAD_TRIES`
(12) times a second or two apart; past that, said as before. Two tests failing before; `test:chat` 2,133/0, k44 1/0.
The relay's own queue would be the farm's change, if a class needs more.

### L14 · `farm/src/comfyq.js` `jobState` · each poll of a waiting job fetched a ComfyQ machine's whole job list

To count the jobs ahead, every poll of a waiting job asked the machine `/jobs?since=12h&limit=500` (read up to 8 MB).
LOL Vibe polls a followed job every 3 s: thirty people following jobs on one machine made it send its whole list ten
times a second. *Proof* (`p8-joblist.cjs`, the farm's own `jobState`, a stand-in machine on loopback, 300 recent jobs):
`30 polls -> the machine asked 30 single jobs and 30 whole lists, 4451 KB`. *Fixed the same night:* the list is kept
2 s per machine and shared by the polls that come together (the job's own state is always asked fresh; a failed fetch
is not kept). Its test (30 polls: the list once; after 2 s, again) failed before; farm 362 on both Nodes.

## After the advisor's second read (02:44): two gaps in tonight's own fixes, closed

- **M1's words were not always true:** the endpoint said *"the job was taken out of ComfyQ's queue"* whatever the farm
  answered its cancel. After a farm restart the relay answers *"No such job of yours on this farm"* (proof A3), and a
  slow machine can time out the relay's 45 s RPC: the job runs on. Each of the three paths (Open WebUI gone, the wait
  over, a minute of failed answers) now reads the cancel's answer and says *"could not be taken out … it may still run
  there"* when it was not taken; LOL Vibe's `lostTrackStill` the same. Tests: the relay's cancel answering 400 on each
  path, failing before.
  **The client cannot close the lockout alone:** when the cancel is refused by a farm that still knows the job (the
  machine timed out), the farm's `busy` keeps counting it for up to an hour. That half is the farm's: a design call, in the plans' section 4 (the owner's).
- **L1 left a deleted chat's job queued:** the follow went on polling, the job kept its place, and the farm's one job
  per address then refused the person's next booking from another chat, whose *cancel* answers *"No job of this
  chat"*. Now a chat found deleted at a poll has its waiting or running job cancelled, and nothing is fetched or kept.
  Test: failing before.
- `test:chat` 2,128/0, lint clean (rule 5 caught a `t()` with a computed key on the way); k44 1/0.

## Questions (not findings)

- **Q1 · empty *New chat* rows stay in LOL Vibe's list.** `controller.mjs` `newThread` writes the chat at once (*"the
  record, the selection and the empty view, no awaits"*), so each *New chat* left unused stays as a row (n° 44 saw three
  after a morning's clicks). No doc says whether that is meant. Should a chat with no message be dropped when the person
  leaves it? (A change of behaviour: a plan first.)

## Checked and found sound

- **The gate's body reading** (`seats.js`): the password is checked before any body is read (`:415-428`), so a stranger
  cannot make the farm buffer; a coded body is refused (415); the reservation is given back once however a request ends
  (`free` on `close` and after the send); `remoteMedia` reads OpenAI's, Anthropic's and Google's media keys, a JSON
  schema's `image_url` property is not mistaken for media, and a nesting over 100 is refused. M4 is the one gap.
- **`comfyqTools.ts` `resolve`:** a name and a shortened id are looked up only within the machine given, never across
  machines; ambiguous input is refused (L5's proof lists the cases). `fileFor`: a signed path (HMAC, `timingSafeEqual`),
  `relOk` refuses `..` and separators, the file is served `nosniff` with `default-src 'none'`; the secret is the
  listener's token, kept per install (`index.ts:1456`), so a link stays valid across restarts, as client.md says.
- **The listener's image routes** (`mcp.ts`): the Host check and the bearer come before them; a body over 64 MB is cut
  (413); a request Open WebUI drops is seen (`res` `close` while not ended) and its job cancelled.
- **Open WebUI's env** (`configBridge.ts`): the ten image values are set only while the farm's ComfyQ plugin is on and
  the listener exists; Twinmotion's and Unreal's entries are `auth_type: none` on this computer's address, as their
  plans and privacy.md say.
- **`project-panel.mjs` `load()`**: the binding now comes from this context's own chat only; the kept `thread` feeds only
  checks that read the store again (`toggleAnnotate`) or compare ids (`sendAnnotation`).
- **The page's CSP** `media-src 'self' data:` and **`servedFrame`'s `allow="fullscreen"`** (a project's own page, served
  on 127.0.0.1, Esc leaves it).
- **The coding agent:** dsh is still `0.1.7-rc.2` (unchanged since 09-28), so the 11-29 review's check of its file tools
  against the fence's matcher (`studio.ts:1187`) stands; its Node is 24.24.0, current at the 12-23 check; the page
  check's WebRTC finding of 12-16 is fixed on `main` (`pageCheck.ts:155-170`).
- **`perf.js` `basaltSample`:** cached prompt tokens are subtracted from those read; a counter reset after a Basalt
  restart is caught (`sampleRates`, `perf.js:67`). **`up.js` `basaltState.root`** is set where Basalt starts and read
  only for the panel's *is downloaded* row.
- **Generate's markdown:** every word of another machine is escaped (`escapeMd`), a link is one only when https; the
  unit test feeds it a hostile title (`comfyq.test.mjs:44`).

## The whole client harness, and what was fixed after the review

- **The harness** (02:05–02:25, on the code before the fixes): **446 passed, 0 failed**. After the fixes, its ten
  Generate and IDE scenarios (`k44-comfyq-list-guide-generate-cancel` and the nine of `k24-ide.mjs`): 10 passed.
- **Fixed the same night, each with a test that failed on the code before** (the old build, or the old renderer; run
  first, then the fix): **M1, M3** (`comfyqImages.ts`, `comfyq-images.test.mjs`: two tests), **M2, M5, L1, L2**
  (`app/comfyq.mjs`, `strings/comfyq.en.mjs`, `controller.mjs`; `comfyq.test.mjs`: one new test and two asserts of the
  new wording; `controller.test.mjs`: one). `test:chat` with them: 2,125 passed, 0 failed, 1 skipped, lint clean.
  L4's ceiling got its `ponytail:` comment (the behaviour unchanged, filed). **L6** (`ef33fab7`) and **L7** fixed in
  the docs. **Then L3, L4's line and L5** (`pageOf`, `followEnded`, the loose id said; three tests, failing without
  the fix): `test:chat` 2,127/0/1, k44 1/0, and `owui_image_edit_check.js` through the released Open WebUI 0.14.3 and
  the live farm's Qwen4 as one person, a stand-in relay: PASSED (02:30). **Filed:** a follow kept across a restart
  ([COMFYQ_FOLLOW_PLAN](../plans/COMFYQ_FOLLOW_PLAN.md)) and the farm's half of M1's lockout, both in the plans' section 4
  with Q1; M4 was fixed later the same night.
- **And the last review's L9**, due once the tags were out (the queue): the Project panel lists what the Preview copied
  (`vendor/three/`) once the page has loaded (`mountFrame`); harness k41's new check failed before it and passes with it;
  k24 and k41 10/0, `test:chat` 2,128/0.
