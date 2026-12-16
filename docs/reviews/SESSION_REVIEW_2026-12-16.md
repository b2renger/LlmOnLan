# Session review of 2026-12-16 (session n° 35, by day)

*The seventh adversarial review (the skill `lol-review`). Scope: the work since [SESSION_REVIEW_2026-12-08](SESSION_REVIEW_2026-12-08.md)
(its last commit `6481440`): 198 commits, nights n° 31 to n° 34 and the days of 2026-12-09, -10, -14 and -15. The
**unreleased work first** (108 commits since the release `2fa3178`):
- farm-v0.0.64, which the owner approved on 2026-12-15 08:38: MODEL_NAMES, the Ollama load signals with the meter fix,
  Qwen4 in the capacity catalog and `AGENT_PROVEN`, and the `lol up` banner;
- client v0.2.29's three.js copy, waiting for T13.

The area in depth, in rotation after the Farm app: **the farm**:
- the seat gate (admission, password, allowlist, release, the model list's names, the reply meter);
- the Ollama perf path;
- the presets' proof;
- the panel's Ollama section, walked on a scratch farm.*

**In numbers:** 0 high, 2 medium (M1 has a tested patch kept off `main` by the client freeze; M2 is filed, with its
plan), 4 low (L1 fixed; L2 and L4 filed with M1; L3, the rehearsal's leftover folders, filed), 3 questions (in the session's
summary). Started at 09:21; first completed at 09:52, the rest of the scope by 10:03 (`date`).

**Suites** (each judged by its exit code):
- **farm:** 330 on Node 26.13; exit 0 on the Farm app's Electron Node (`npm test`).
- **The Farm app:** exit 0.
- **`npm run test:chat`:** 2,097 passed, 0 failed, 1 skipped.
- **The client harness, k32 with M1's new step:** it fails on `main`'s check and passes with the patch.
- **c3-sandbox-webrtc:** passes.
- **The whole harness** (09:21–09:41, on `main`'s build): 443 passed, 1 failed. The failure, k25 (*a drag on a node
  moved the drawing: 0.00 %*), is a known flake (nights n° 9, 13, 14): it ran while the Farm app's installer was being
  built, and passed alone twice after (3.07 % and 3.03 %).
- **The class rehearsal** (2 clients, 3 min): 0 moves, no *keeps exiting*, ready at 42.9 and 29.6 s, first chats at
  32.5 and 30.9 s, `sealHeard` empty (`docs/spike/results/rehearsal-2026-12-160845-2c.json`).
- **Not run:** `e2e.js` (it cannot run on this computer).

## Findings, by severity

### Medium

**M1 · `shell/src/main/pageCheck.ts:143-170` · the hidden page check lets a page use WebRTC · patch ready, not on `main`.**

*What.* VIBE_PAGE_ERRORS_PLAN's check runs a project's page in a hidden window after every LOL Vibe reply that
changes files, on its own, and promises a run that *reaches nothing outside the project*. It cancels every request
whose origin is not the project's (`onBeforeRequest`). But a STUN packet (UDP) or a TURN connection (TCP) is not a
request that hook sees. Unlike the main window and the page window, this window has neither the WebRTC policy nor the
preload that strips WebRTC.

*Proof:*
- **The shipped `build/main/pageCheck.js`**, in this Electron (`scratchpad/d1216/webrtc-probe`):
  - a page making an `RTCPeerConnection` with a STUN server on 127.0.0.1: **4 UDP packets** received;
  - TURN over TCP on 127.0.0.1: **1 connection**;
  - on the LAN address 10.10.17.145: **5 UDP packets and 1 connection**.
- **The main window's policy alone** (`disable_non_proxied_udp`, `index.ts:613`) stops the UDP, but TURN over TCP still
  connected (1 connection with the policy, as without).
- **A sixth step in k32** (the patch's test, below): on `main`'s check it fails with *"the page check reached the network
  over WebRTC: udp 127.0.0.1:… 20 B, tcp connection, …"*. With the fix it passes: 0 packets, and the note under the
  reply reads *P is not a constructor* and *RTCPeerConnection is not defined*.

*The threat:*
- **Who writes the page:** the coding agent, or a repository the person pulled into the project.
- **What it can read:** the project's files and `lol-farm.json` (the farm's address, and whether it needs a key; not
  the key).
- **Where it can send:** any host, by STUN, or by TURN with a data channel whose peer the page carries in its own
  code.
- **When:** without the person opening anything.

*Why medium, not high:* the Preview tab, open by default, mounts the same page, and its server sends no CSP
(`studio.ts:1400`), so a page there can already reach the web; the harness's own Preview reached the TURN listener. The
check adds no new way out for the page. It breaks its own promise on a run nobody started, and it can double whatever
the page does on the network.

*The fix* (tested; [SESSION_REVIEW_2026-12-16.pagecheck-webrtc.patch](SESSION_REVIEW_2026-12-16.pagecheck-webrtc.patch),
applies to `main`):
- **What changes:**
  - The script the check already injects into every new document (the `print()` stub) also deletes `RTC*` from the
    window, as the preload's `STRIP_WEBRTC` does.
  - The main window's policy is added besides.
- **Probes against it:** STUN 0; TURN over TCP on loopback 0; on the LAN address 0; a fresh iframe's
  `RTCPeerConnection` gone.
- **Its test:** k32's sixth step, in the same patch.
  - The page runs its WebRTC only inside the check, recognised by its stubbed `print()`, so the Preview beside it is
    not counted.
- **Tried and dropped: a proxy that goes nowhere.**
  - Chromium never proxies loopback, so the first test passed for that reason, not for the proxy.
  - With `<-loopback>`, the page itself failed to load.
- **Why it is not on `main`:** client v0.2.29 waits for T13 on the test build 0.2.28+n33, and any client change needs
  a new test build (DECISIONS, 2026-12-12). It lands right after the tag (plans ▸ 1). Question 1 asks the owner
  whether sooner.

**M2 · `farm/src/presets.js:93-96` (`provenOf`, through `scenarios.js` `matchModel`) · a community fine-tune counts as
proven with the coding agent · filed.**

*What.* Proof follows the served name through the catalog's substring match.

*Proof* (`node`, `S.matchModel(catalog, name)`, today). All four of these match the base model's catalog entry, so
`provenOf` gives them its proof:
- `hf.co/GCSA-AiLab/Qwen4-35B-A3B-Uncensored-GGUF-Q4_K_M`
- `jan1k/Qwen4-35B-A3B-Uncensored-Balanced-Genesis-NVFP4`
- `hdbenni/Swift-Qwen4-35B-A3B-Uncensored-Heretic-EXL3-4.08bpw`
- `Qwen3.6-35B-A3B-abliterated`

*What follows:*
- On an Ollama farm serving one of them, the LOL Vibe preset keeps it rather than llama.cpp (`presets.js:224`).
- It says *proven with the IDE's coding agent (43/45 …)* (`presets.js:242`) for a model nobody measured; for a school,
  an uncensored fine-tune called proven.
- The pattern is older than Qwen4 (Qwen3.6's *abliterated* builds). Qwen4's community builds, dozens a day on the Hub
  (the 2026-12-16 watch), make it likely.

*Fix, proposed:* proof only for a served name that is one of the catalog's own names: its id, its checkpoints'
repositories and Ollama tags, compared whole and not as a substring. The capacity estimate keeps the substring match,
where a fine-tune's size is the base model's. Not small enough to be sure of today (a catalog checkpoint's name on
another engine must still count). Filed in plans ▸ 3 as a review finding, its design and test table in
[PROVEN_NAMES_PLAN](../plans/PROVEN_NAMES_PLAN.md).

### Low

**L1 · `farm/README.md:1228` · the meter's floor · fixed.** It said *a reply under 20 events gives none*. The floor is
on the stream's `usage` count when it has one (`seats.js:332`), and a reply whose text came in one event gives none
too (`record`: `ms > 0`). Corrected in this commit.

**L2 · `shell/src/preload/index.ts:6-10` · the comment overclaims · filed with M1.**
- **The claim:** every frame but the main one loses WebRTC, *an `<iframe srcdoc>`* included.
- **The exception:** an `about:blank` iframe that a page's script makes inside a same-origin frame (the Preview's)
  keeps a working `RTCPeerConnection`.
  - *Proof:* `scratchpad/d1216/webrtc-probe/preview.js` builds the main window as `index.ts` does (the shipped preload,
    `nodeIntegrationInSubFrames`, the policy) and the Preview's iframe as `host.mjs` `servedFrame` does. TURN over TCP
    from that `about:blank` frame reached the listener; the `srcdoc` variant was stripped.
- **Where it matters, it holds:** the sandbox runner (`RUNNER_CSP`: `default-src 'none'`, the page window too).
  - c3-sandbox-webrtc's probe (`c3-sandbox.mjs:96-102`) uses the Preview's exact pattern: it appends an iframe and reads
    `f.contentWindow.RTCPeerConnection` at once.
  - In the guest that read throws *SecurityError* (its origin is opaque), so the frame gives no constructor, and its
    `srcdoc` frame is stripped by the preload: 0 packets today.
- **Where it fails, nothing is lost:** the Preview has the web open anyway.
- **The fix:** a comment, corrected with M1's patch after the tag (the client freeze).

**L3 · `shell/test/rehearsal/run.js:463-466` · every rehearsal leaves its folder in `%TEMP%` · filed.** It prints
`scratch: <folder>` and never removes it.
- *Proof:* today's run left `lol-rehearsal-Puu9WJ`, 642 MB of its own files (the farms' copies and the two clients'
  data). `%TEMP%` holds 23 such folders; their total was not taken (the count timed out).
- *Why it is not small:* each client's `userData\sidecar` is a **junction** to `REH_SIDECAR`. A recursive delete
  that followed it would empty the sidecar folder the person gave, which can be anywhere.
- *The fix:* when the run found nothing (0 moves, no *keeps exiting*, no `sealHeard`, every first chat answered)
  and `--keep` is not given, unlink the junctions first, then remove the folder, and say so. Otherwise keep it, and
  say why.
- *The 23 old folders:* deleting them is outside a session's scratch folder (question 3).

**L4 · `shell/renderer/chat/ui/project-panel.mjs:382`, `:480` · the Project panel leaks two document listeners each
time it opens · filed with M1.**
- *What:* each opening runs `createPanel` again (its own comment, line 170), which adds two `pointerdown` listeners on
  the whole document. `destroy()` (`:1202-1214`) removes the panel's other document listeners (`lolchat:model`,
  `lolchat:project-files`) but not these two. Each one keeps the closed panel's elements alive, and its
  `ResizeObserver` (`applySize`'s) is never disconnected.
- *Proof:* the code as read. Not measured: the memory a class's worth of openings costs.
- *The fix:* named handlers removed in `destroy()`, and the observer disconnected; client code, after the tag, with
  M1.

## Reviewed after the first draft (09:55–10:03), and what is left

The rest of the released client work since `6481440` was read after the first draft, on the advisor's word that the
scope was not done:
- `thread-view.mjs` (the live line), `project-panel.mjs` whole (L4), and `studio.ts`'s other hunks
  (`pruneAttachments`, the skills, `checkPictures`). See *found sound*.
- **Pass 3, walked in the harness** (two pictures, `scratchpad/d1216/shots`):
  - The empty chat's *press Project at the top* matches the **‹› Project** button at the top left.
  - That button opens the side panel, whose first tab is *Project*, with *New project name* and **New project**.
    So the pictures' *side panel ▸ Project ▸ New project* names the same path.
  - The skills sentences match `studio.ts` (`skills.off`).
  - *tooMany*'s 4 is both sides' limit (`PICTURES_MAX`, `PROMPT_PICTURES_MAX`).
  - *other*'s BMP and AVIF are safe: `readImage` re-encodes every picture on a canvas, so main's four types are
    all it ever receives.

**Left for the next review** (LOL Vibe and the IDE): a person's whole first day in LOL Vibe on the new layout, by
screen, not by string.

## Questions for the owner

1. **M1: a fix before v0.2.29, or right after its tag?**
   - Before means a new client test build, and T13 run again on it.
   - Recommended: after the tag; the Preview already gives the same page the web.
   - Default if no answer: after the tag.
2. **L3: may a session delete the 23 `lol-rehearsal-*` folders in `%TEMP%`** (past rehearsals; about 0.6 GB each),
   unlinking each junction first?
   - Recommended: yes.
   - Default if no answer: they stay.
3. **M2: should [PROVEN_NAMES_PLAN](../plans/PROVEN_NAMES_PLAN.md) be built as written?** Proof would then follow a
   model across quantizations and engines, but not to a fine-tune whose name carries other words (*Uncensored*,
   *abliterated*).
   - Recommended: yes.
   - Default if no answer: a session builds it after farm-v0.0.64's tag, as a review finding.

## Checked and found sound (not to redo)

- **The reply meter (unreleased):**
  - **Zero span:** a reply whose text is one event gives no figure. `record` needs `ms > 0`; live, a tool call of 20
    tokens in one event gave none.
  - **Engines:** it runs only for Ollama (`active: engineOf(config) === 'ollama'`), so the `arguments` pattern never
    meets vLLM's stream.
  - **Effect:** display only (the client's pill and tooltip, `app.js:458-505`, and LOL Vibe's strip); nothing chooses
    a farm or a seat by it.
  - **Privacy:** it keeps no text (one event's bytes while they pass). The scratch farm's log (62 lines) holds none of
    what was sent.
- **Live, on a scratch farm** (Ollama 0.40.21, `qwen3:0.6b`, the gate on 4480):
  - three replies timed here at 732–752 tok/s; the farm said 737.5;
  - the panel's Ollama section shows *Performance: 737.5 tok/s while generating · Generating now 0/2*;
  - the figures lag a reply by up to ~10 s (the health timer, `max(10, 2 × beacon.intervalSec)` s, as for vLLM).
- **MODEL_NAMES against today's clients:**
  - The client takes the model behind an alias from `/lol/self`'s `models[].underlying` (`net/farm.mjs:50-53`,
    `controller.mjs:647`, `project-panel.mjs:649`, `models.mjs:40`), never from `/v1/models`' `name`. A v0.2.28 client
    keeps its profiles on a farm whose default is renamed.
  - Live, a farm whose default is named *tutor* lists `tutor` with no `name`, and `gemma3:1b` under its own id.
- **The seat gate:**
  - **Release:** one release per gated request, on `res` `close`, which fires after a clean end and after an abort; an
    abandoned stream destroys the upstream request.
  - **Allowlist:** matched on the decoded path; `..`, `?`, `#` and NUL are refused.
  - **Password:** two SHA-256 digests compared with `timingSafeEqual`, before a seat.
  - **The naming path:** it reads the list whole only for a 200 that is not compressed, and rebuilds `content-length`.
    An encoded `/v1/%6dodels` passes the allowlist unnamed, which is harmless.
- **The SearXNG guard (released):** `TMP` is emptied before every start (`searxng.js:345`), so an old cache file cannot
  turn web search off.
- **`ensureVendorThree` (v0.2.29):**
  - It refuses `..`, `.`, empty parts and backslashes. Each folder is `lstat`-ed and must resolve inside the project.
    Files are written with `wx` (a person's edit, or a planted link, is never overwritten).
  - The bundle (9 files, 2.3 MB) ships inside `app.asar`, which Electron's `fs` reads in the main process.
  - It is unit-tested (`studio.test.mjs`).
- **`bannerHosts`:** tested (`run.js:2883`). Live, a private farm's banner names 127.0.0.1 only, and its ports listen on
  loopback only.
- **The docs explorer's other items are not findings:**
  - The guide's Gemma 43/45 on Ollama is RESULTS 2026-11-22.
  - 576 tok/s was the strip's figure and 1,776 one reply's.
  - MODEL_NAMES_PLAN's line numbers were right when it was written.
  - The guide's *two models … a third from the next Farm app on* is the release's wording.
- **For the release of farm-v0.0.64:** every *not released yet* about MODEL_NAMES, the Ollama signals and Qwen4 changes
  in the release commit (LOLVIBE_IDE_GUIDE, farm/README, farm.md, status.md, HUMAN_TESTS).
- **What a farm's names can do in the client:** any machine on the LAN can beacon as a farm, so its model names are
  untrusted. The model chip writes every one with `textContent` (`model-chip.mjs:107-185`), and `live-line.mjs` is
  pure. Neither `thread-view.mjs` nor `project-panel.mjs` uses `innerHTML`.
- **The Farm app test build `0.0.63+n35`** (`farm-app/dist`, 114 MB):
  - its `resources/farm` holds `gateNames`, `createReplyMeter` with the `arguments` pattern, and Qwen4 in the catalog
    and the presets;
  - it holds no `lol.config.json`, `.venv`, runtime, identity or `litellm/` file;
  - Electron 45.7.0;
  - T14 in HUMAN_TESTS.
- **Open WebUI's side of v0.2.28** (released): no new way into Open WebUI.
  - `configBridge.ts` changed a comment only.
  - `offerBundle` never offers an older Open WebUI, and the check repeats where the download starts. It compares the
    *installed* sidecar's version (`paths.ts` `bundledOwuiVersion`: `userData/sidecar` when packaged), so a laptop on
    0.13.3 is still offered 0.14.0. Tested: `shell-main.test.mjs:878-886`, *0.14.0 → 0.13.3* refused.
- **`index.ts`'s new calls** (released):
  - the pictures are checked (`checkPictures`);
  - the skill switch takes a name, never a path (`moveSkill`: `SKILL_NAME`, no `..`);
  - *Open skills folder* opens a fixed folder;
  - the quit-time save listens to the main window only, and gives up after 1.5 s.
- **When the page check runs:** once per turn that changed files, never for a plan or a turn the person stopped. One
  check at a time, and a new turn cancels it (`studio.ts` `checking`), so two runs never share the hidden session.
  `checkPictures` takes at most `PROMPT_PICTURES_MAX` pictures of four types, each bounded base64.
- **Hidden windows:** only three windows exist (`index.ts:551`, `:591`, `pageCheck.ts:143`); the first two carry the
  policy and the preload. `capture.ts` creates none.
