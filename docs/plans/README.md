# The next work, in order

*Written 2026-11-05 from the project review of that day: every plan was read against the code, and the leftovers
of the plans now in [../archive/plans/](../archive/plans/) are here, one line each, so nothing open hides in the
archive. Released 2026-11-09: client v0.2.16 and Farm app farm-v0.0.52, with the review's fixes.*

**What *unreleased* means below (checked in git, 2026-12-14):** an item marked *unreleased* and built before session
n° 32 (2026-12-11) has shipped since. Everything committed by client v0.2.28's tag (2026-12-10 10:23) is in client
v0.2.28 and Farm app farm-v0.0.63, whose farm code is the same: `git diff v0.2.28 farm-v0.0.63 -- farm/src farm/vllm
farm-app/src` is empty. On `main` and not released: session n° 32's work and after, the skills `threejs`, `slides`,
`computer-box` and `devices` ([status](../context/status.md)).

Sizes: **S** under a day, **M** a few days, **L** a week or more. The owner's direction behind the order: one big
box serves the class (20–30 people, 50 at most) with vLLM; the operator does everything from the app; nothing is
processed in a cloud; the code follows the ponytail ladder.

**The open plans:**
- [OWUI_START_PLAN.md](OWUI_START_PLAN.md) — **the class's failure (2026-11-17):** Open WebUI killed during its first
  start by the client's farm switches, its database left broken, every later start *exits (code 1)*. Reproduced;
  **approved and built the same day** (owner 2026-11-17); the client release waits on the owner's go and HUMAN_TESTS A28.
- [OWUI_REPAIR_PLAN.md](OWUI_REPAIR_PLAN.md) — **a button that repairs a laptop the class broke** (night n° 9,
  2026-11-18): on *keeps exiting (code 1)* with Open WebUI's migration error, move the database aside and put back the
  copy taken before the update, if any. **Approved by the owner and built 2026-11-18** (day session); in v0.2.19.
- [CLASS_REHEARSAL_PLAN.md](CLASS_REHEARSAL_PLAN.md) — **the class rehearsed every night** (scratch farms, scripted
  clients, lost beacons, 10 and 20 chats at once). **Approved by the owner 2026-11-18**; steps 1–3 built (night n° 10).
- [VIBE_PAGE_PLAN.md](VIBE_PAGE_PLAN.md) — **LOL Vibe's page preview, its code beside it** (owner, in the chat,
  2026-11-18): errors that name their block and line, the code and the page side by side in the side column, edits
  run as one types and kept with the thread, and a pop-out window. **Approved by the owner 2026-11-18**; Now, built by day.
- [VLLM_DRAFT_PLAN.md](VLLM_DRAFT_PLAN.md) — **Qwen3.8 on vLLM drafts ahead with its own MTP layer** (owner, in the
  chat, 2026-11-18: evaluate HyperQwen, build tonight if the verdict is *try*): twice the speed alone and for 30 people
  at the same quality, a fifth to a third less room, counted by the farm. **Approved by the owner 2026-11-18**; Now,
  built by night (n° 10); HUMAN_TESTS J19. Qwen3.6 with the same drafting: the owner's question.
- [CLASS_TEST_2026-11-17.md](CLASS_TEST_2026-11-17.md) — **the class of 30 students on Tuesday 17 November** (owner
  2026-11-13): chat, LOL Vibe and the Computer tight for that day, and the tutorials, docs and in-app tutorials refined.
  **It comes first until the class**: its nights, its freezes (the client Monday 16 at 12:00, the farm Monday evening)
  and the owner's list of tests ([BEFORE_TUESDAY.md](../BEFORE_TUESDAY.md)).
- [CLOUD_SOURCES_PLAN.md](CLOUD_SOURCES_PLAN.md) — documents from Microsoft 365 and synced folders. Nothing built, and
  **on hold** (owner 2026-11-06): a request from the school's administrators; nothing starts before they and IT say go.
  The school has no Google Workspace.
- [IDE_PLAN.md](IDE_PLAN.md) — LOL Vibe's IDE. Slice 7 and §5 B/C are open.
- [CAPACITY_BASALT_PLAN.md](CAPACITY_BASALT_PLAN.md) — **the farm's capacity page and presets brought up to Basalt**
  (the owner's ask of 2026-12-21): a preset applies on a Basalt farm, the page shows Basalt's measured rows, 16 seats
  on a Spark. The recommendations are in [the report](../reports/2026-12-21-tests-and-capacity.html).
- [COMFYQ_PLAN.md](COMFYQ_PLAN.md) — **ComfyQ's machines found on the network, and generating from the chat** (the
  owner's ask of 2026-12-21). Step 1, the farm finds them, is built on `main`; steps 2 and 3 wait for five answers,
  one a line of `privacy.md`.
- [OWUI_COOKIE_PLAN.md](OWUI_COOKIE_PLAN.md) — **Open WebUI 0.14.2 and later under the client, with no sign-in**
  (the owner's yes of 2026-12-21 to a plan): the page's calls send the token when there is one, else the cookie; the
  release check the same; then the pin moves; a port chosen at random per install (M4). **Approved by the owner,
  2026-12-21 16:29**; built the 21st and 22nd.
- [MODEL_LABELS_PLAN.md](MODEL_LABELS_PLAN.md) — **LOL Vibe's label for a model follows the model, not the first
  letters of its name** (review 2026-12-21 L5): the farm says which catalog model a served name is; a review
  finding's fix, written 2026-12-21; **its patch on `main` since 2026-12-21 16:37** (both suites).
- [COMFYQ_HANDOVER_PLAN.md](COMFYQ_HANDOVER_PLAN.md) — **ComfyQ in Open WebUI: from LlmOnLan's tool to ComfyQ's own MCP
  server** (the owner's decision of 2026-12-23 12:04 (2); its condition measured 2026-12-24: all four machines answer).
  Proposed; waits for the owner (a privacy line, and the name on ComfyQ's queue).
- [COMFYQ_FOLLOW_PLAN.md](COMFYQ_FOLLOW_PLAN.md) — **LOL Vibe's Generate: a job still followed after the app restarts**
  (review 2026-12-24 L4). Proposed; waits for the owner.
- [SIDECAR_ENV_PLAN.md](SIDECAR_ENV_PLAN.md) — **what of a person's environment Open WebUI starts with** (review
  2026-12-21 M3): step 1 built (seven measured names dropped); step 2, only the variables a program needs, by name,
  **approved by the owner, 2026-12-21** (it changes a line of Open WebUI's contract, in the same commit).
- [INSIGHTS_PLAN.md](INSIGHTS_PLAN.md) — opt-in usage statistics, so the sessions can see how the apps are used
  (owner 2026-11-12). Nothing built: it changes the promise "the farm stores nothing", so it **waits for the owner's
  decisions** (its §6). A first step that sends nothing is proposed there.

**How the work is run** (owner 2026-11-12): in sessions, each ending with a dated summary in
[../sessions/](../sessions/README.md). The summaries' "Next" and the owner's lines there give the day's order; this
file stays the whole list.

---

## 1. Now

00000000. **`lol init`'s closing hint names the wrong preinstall** (found 2026-12-27 by night n° 47's docs pass; help
   text corrected to the code: work approved in advance). `farm/src/commands/init.js:29-30` prints *"The default
   preinstall stages a ~8.6 GB Qwen3.8-27B: set "preinstall": [] … to skip it"*. The schema's default is `gemma4:12b`
   (`config.js:741-743`, since farm-v0.0.53: `528475ef`, 2026-11-10; up to farm-v0.0.52 it was
   `qwen3.8-27b-iq2xxs`), as farm.md and GETTING_STARTED say. The Farm app's *deps* phase says
   *staged model (~8.6 GB)* (`installer.ts:53`); gemma4:12b's manifest sums 8.02 GB, as its wizard page says. **The
   patch is ready:** [2026-12-27-n47.lol-init-preinstall.patch](../reviews/2026-12-27-n47.lol-init-preinstall.patch)
   (the hint takes `defaultConfig().preinstall`; the init test asserts it; in a scratch worktree the test failed on
   `main`, 357 + 1 failed, and passed with the patch, 358/0). **Apply it after farm-v0.0.71** (`farm/` and
   `farm-app/` are frozen for the test build `0.0.70+n45`). **XS**. Farm.
   **With it, a second held patch** (night n° 48's revert check, a test for behaviour that exists):
   [2026-12-28-n48.farm-l10-test.patch](../reviews/2026-12-28-n48.farm-l10-test.patch). The farm's test of L10's
   one-job refusal matched only words the old refusal also had; the tightened assertion passes on `main` on both
   Nodes and fails with L10's farm half undone (DEVLOG 2026-12-28). **And a third:**
   [2026-12-28-n48.farm-gate-500-test.patch](../reviews/2026-12-28-n48.farm-gate-500-test.patch), review n° 41's H1
   for the seat gate itself: its own catch was guarded by no test (the suite passed without it); the new test makes
   the gate's first step throw and fails without that catch. **And a fourth** (night n° 49):
   [2026-12-29-n49.farm-catalog-bits-test.patch](../reviews/2026-12-29-n49.farm-catalog-bits-test.patch), for
   `8d20f6e4` (Qwen4's catalog entry counted on its whole 56.8B): each of the catalog's 113 checkpoints must be classed
   at the precision its format names. With `8d20f6e4`'s catalog values put back it fails on exactly Qwen4's two rows
   (*FP8 … classed 16-bit, named 8-bit*; *GGUF Q4_K_M: classed 8-bit, named 4-bit*). **And a fifth** (night n° 49's revert check,
   farm-v0.0.53 to 63 and two older commits):
   [2026-12-29-n49.farm-revert-gaps-test.patch](../reviews/2026-12-29-n49.farm-revert-gaps-test.patch), fourteen
   behaviours each undone alone with no test failing, now each failing its test:
   - `lol down`'s use of `ownRuntime`, and `lol up`'s stale-run reap through it;
   - the Ollama the run started, killed only while it is still an Ollama (`c19d5fab`);
   - the process list read as UTF-8 (`e33a8980`), in the farm and in the Farm app's twin (`farm-app/test`);
   - the seat gate given its names (`f12b268e`);
   - Basalt's GPU reserve, its OCR part and its use (`3d9350c3`);
   - ComfyQ's 256 KiB cap on a guide (`e4c7ef18`; its test's body was not JSON);
   - vLLM started beside LiteLLM and the plugins (`04030e5d`);
   - a 32-bit state not said to give drafting's memory back (`3e8e82b1`);
   - the OCR service's declared length past 100 MB refused before reading (`4bcd8bc1`; in
     `farm/src/pysvc/check_services.py`, which ships with the farm);
   - **no document stays on the farm:** the reader's folder emptied at its start, at its stop and after `lol down`'s
     kill (`291fb0fc`; privacy.md: the farm keeps nothing). Each of the three could be removed with no test failing;
   - a preset on an Ollama farm making its pick the default model, and putting the catalog back on a failure
     (`528475ef`).

   Apply the five in this order: they apply together. With all five the farm suite passes: 368 passed, 3 skipped,
   on Node 26.13.0 and on the Farm app's Electron 45.7.0, with `LOL_PYSVC_PYTHON` set to `farm/.venv`'s Python so
   the services' check runs. The Farm app's `npm test` passes too. Then run the farm's suite on both Nodes, and the
   Farm app's.
0000000. **Review 2026-12-24's findings not fixed that night** ([SESSION_REVIEW_2026-12-24](../reviews/SESSION_REVIEW_2026-12-24.md);
   a review's findings: work approved in advance). Each has its proof in the review.
   - **M4, one computer can make the farm refuse every chat for five minutes:** **fixed on `main` 2026-12-24** (night
     n° 45: 256 MB per address, a body stalled 10 s dropped; its test on both Nodes). In the next Farm app release.
   - The rest is the owner's (section 4): the farm's half of M1's lockout, and [COMFYQ_FOLLOW_PLAN](COMFYQ_FOLLOW_PLAN.md)
     (L4's rest). Everything else of that review was fixed the same night.
000000. **[OWUI_IMAGE_EDIT_PLAN](OWUI_IMAGE_EDIT_PLAN.md): a picture attached in an Open WebUI chat, edited by ComfyQ**
   (the owner's ask of 2026-12-23 13:18; **approved 14:21** with its privacy.md line, generation through the same
   switch, on whenever the farm offers ComfyQ). Open WebUI's own *Image* switch and `generate_image` post the picture to
   an OpenAI-style `/images/edits` on the client's loopback listener, which books ComfyQ through the farm's relay.
   Step 0 (the spike) passed. **Built 2026-12-23 (`c3eac303`); done: a real FLUX.3 Klein edit came back through the
   installed test build `0.2.30+d1223e`'s Open WebUI page (14:57–15:00)**. **Released in v0.2.31** (2026-12-23).
   Left: the owner's run with a photo (HUMAN_TESTS T16). **M**. Client.
00000. **The owner's answers and asks of 2026-12-21, 11:19** ([DECISIONS](../sessions/DECISIONS.md)). In this order:
   - **Night n° 42: the four patches on `main` and both builds made again** (the owner: the tags wait one night),
     as item 0000 says; the owner tests once, then says go.
   - **The farm starts Basalt again when it stops by itself** (the owner's yes; review 2026-12-21, question 2):
     as for vLLM (`up.js`'s engine supervision), with its test; BASALT_ENGINE_PLAN's *a crash marks the engine
     down* and the farm's docs change with it. In the builds n° 42 makes if it is tested by then, else in the next
     pair. **S**. Farm.
   - **[SIDECAR_ENV_PLAN](SIDECAR_ENV_PLAN.md), step 2** (the owner's yes): below, in item 0000's M3. **S–M**. Client.
   - **A plan for Open WebUI 0.14.2 and later under the client, with no sign-in** (the owner's yes, bounded:
     *"I dont really want a signin"*): **[OWUI_COOKIE_PLAN](OWUI_COOKIE_PLAN.md), approved 16:29 and built on `main`
     the same evening**: the cookie sign-in, a port drawn per install (review M4), the pin at **0.14.3**; the release
     check passed on 0.14.3 and on 0.14.0 (and with a hostile environment on both, 2026-12-22). Left: 0.14.3 on a
     laptop and the Mac. **A test build does not bring it by itself** (night n° 43, `sidecarManager.ts`
     `ensureSidecar`: a client takes its Open WebUI bundle from its own version's release, else the latest, so a test
     build runs the 0.14.0 a laptop has). **Windows:** possible by hand, the 0.14.3 folder built on this computer put in
     the laptop's `<userData>\sidecar` (as the release check does), one way for that laptop's chats. **The Mac:** not
     before a tag: CI builds its bundle only on a `v*` tag (`release.yml` has no other trigger). **v0.2.31
     (2026-12-23) carries 0.14.3 for every platform**, so the Mac meets it with *Check for chat-engine update*, then a
     one-minute test (DECISIONS 2026-12-22, the owner's (A)).
   - **The tests' report in HTML, with the capacity plan and the four presets' recommendations** (the owner's ask):
     **written 2026-12-21**, [the report](../reports/2026-12-21-tests-and-capacity.html).
   - **The farm's own pages brought up to it** ([CAPACITY_BASALT_PLAN](CAPACITY_BASALT_PLAN.md), the same ask): step
     1, a preset applies on a Basalt farm, **built on `main` 2026-12-21** (left: Review and Apply pressed on a real
     Basalt farm, at night); step 2, the capacity page shows Basalt's measured rows, **built on `main` 2026-12-21**
     (apart from the estimator's picks, as measured);
     step 3, 16 seats on a Spark (**S**, measured through its farm first: the owner's yes for that run).
   - **ComfyQ** ([COMFYQ_PLAN](COMFYQ_PLAN.md), the owner's ask): **step 1, the farm finds its machines, built on
     `main` 2026-12-21** (off by default; nothing about a person is sent); **the panel's field for an added address
     built 2026-12-22** (night n° 43, used in a scratch farm against the real network). **Steps 2 and 3 built on `main` the same day**
     (the owner's answers of 12:22: Generate in LOL Vibe, ComfyQ untouched, no priority), walked in the client's
     window by the harness (`k44-comfyq-generate`). **On the real network (2026-12-21 17:20, the owner's yes for one
     job):** `r3-comfyq-real` read the list (six models, three machines) and a guide, and booked one test job on
     AN-A6000 (*next in line*; it ran 17:21–17:22); the scenario's own check of the queue's words failed after the
     booking (fixed), so the result was not watched back into LOL Vibe. Left: that last step (one more job, the
     owner's yes).

0000. **The review of 2026-12-21's findings** ([SESSION_REVIEW_2026-12-21](../reviews/SESSION_REVIEW_2026-12-21.md):
   1 high, 5 medium, 10 low; review findings are work approved in advance). **Done the same night, in the test
   builds 0.2.30+n41 and 0.0.67+n41 (commit `8525a001`): M2, M1, M3's step 1, L6 and the release check's `--keep`.**
   **Since:** M5, L5 and L10 on `main` (2026-12-21 16:37), M3's step 2 passed (night n° 43), H1 released in
   farm-v0.0.68 (2026-12-22). **All of it is now on `main`:** M5's llama.cpp remainder (night n° 44, 2026-12-23), L9
   (n° 45, 2026-12-24) and L8 (n° 46, 2026-12-25). M5's remainder is released in farm-v0.0.69 (`0544f099`); L9
   and L8 wait for the next client release. Left: that release, and the farm's stop of
   2026-12-21 to reproduce (last item). As filed:
   - **H1, the farm: one request that needs no password ends the farm's process** (nothing catches what a request
     handler throws; every release through farm-v0.0.67). **Fixed:** both servers
     answer 500 and go on; the open route takes texts and numbers only. **Released in farm-v0.0.68, 2026-12-22 09:51**
     (the owner's go after T14 part D; the farm's suite 357 on both Nodes, the release check with its packed files). Farm.
   - **M2, the client: a sketch's syntax error gets a wrong line** where a call is written over several lines above
     it (a regression of night n° 38's fix, in the test build 0.2.30+n39.2). **On `main` (`8525a001`):**
     [the patch](../reviews/2026-12-21-n41.sketch-line-from-the-end.patch) (`runner.html` reads the prefixes from the
     end; `c3` 29/29 with it, its new check fails on `main`). **S**. Client.
   - **M1, the farm: a model that does not read pictures comes in by its Hub name and is served** (the rule of
     2026-12-18 has one door open; in the test build 0.0.67+n40). **On `main` (`8525a001`):**
     [the patch](../reviews/2026-12-21-n41.blind-by-name.patch) (refused when chosen, once its folder is known blind;
     the farm's suite passes with it). **S**. Farm.
   - **M3, the client: Open WebUI starts with the person's whole environment** (measured on the released sidecar:
     `DATABASE_URL` moves the database out of the data folder, `OPENAI_API_BASE_URLS` the model calls off the farm,
     `PYTHONHOME` stops the start, a person's own Python 3.12 packages are imported in place of the bundle's).
     Step 1, small: one tested function that drops Python's own four, sets `PYTHONNOUSERSITE=1` and drops the three
     Open WebUI names measured; the release check run with those variables set must pass. **S**. Client.
     Step 2, **[SIDECAR_ENV_PLAN](SIDECAR_ENV_PLAN.md), approved by the owner 2026-12-21**: give Open WebUI only
     the variables a program needs (a list by platform; on Windows the released sidecar started with nineteen names, and with
     `SystemRoot` alone, measured), checked on the Mac and Linux. It changes a line of the contract, in the same
     commit. **S–M**. Client. **Its step 1 built on `main` the same day** (checked on Windows with a hostile
     environment); **step 2, the release check with one (`--hostile`), passed 2026-12-22** on 0.14.3 and 0.14.0
     (night n° 43); left: the Mac (step 3, the owner's test).
   - **M5, the farm: vLLM fetches a web address a request names.** **On `main` since 2026-12-21 16:37, with its
     docs** (the farm's suite 352 on both Nodes): [the patch](../reviews/2026-12-21-n41.vllm-no-web-media.patch), and
     [its doc changes](../reviews/2026-12-21-n41.vllm-no-web-media.docs.patch) (`farm.md`, the README)
     (`git apply --check` clean on `main`, 2026-12-21 03:50): every vLLM start names one allowed media domain that no address has
     (`vllm.js` `NO_WEB_MEDIA`, ahead of the model's and the operator's own flags, which win); the adoption check
     keeps a server that runs without it (the take-over too: with that tolerance taken out, six of the suite's
     tests fail, production's golden adoption among them). The farm's suite passes with it; live, a scratch farm
     started from the patched code refused a web address and answered the same picture sent inside the request.
     Its docs went in with it. llama.cpp b13368 was checked the same night:
     it refuses this computer, private addresses and `file:` by itself, and would fetch a public web address (its own
     switch for that, if it has one, not looked for). **S**. Farm.
     **Left, llama.cpp (measured 2026-12-22, night n° 43):** a farm on llama.cpp with a vision model **fetches a
     public web address a request names as a picture**: a request through a scratch farm's gate (the farm's
     llama-server b13368, Qwen3.8 IQ2_S with its projector) naming a picture of this repository on GitHub, and the
     farm's log said *"downloading image from 'https://raw.githubusercontent.com/…'"*, *"downloaded 52609 bytes"*.
     Read in b13368's source (`server-common.cpp` `handle_media`, `download.cpp` `common_remote_get_content`): any
     `http(s)` address that resolves only to public addresses, 10 MB and 10 s at most, redirects followed by hand with
     each hop checked again and its address pinned (no way into the school's network); no switch to refuse web
     pictures (`arg.cpp`: `--media-path`, `--media-allow-private-urls`). Nothing in the farm reads a request's parts
     before llama.cpp (no LiteLLM hook does). The fix is the farm's: refuse a picture or a file named by an address
     (not `data:`) before it reaches llama.cpp, as Basalt's `--image-remote-only` and vLLM's flag do; Open WebUI,
     LOL Vibe and the Computer send pictures inline. A new step in the request path: **the owner's yes, 2026-12-22 09:33** (DECISIONS: the gate,
     every engine, with its test; in the farm release after farm-v0.0.68). **S**. Farm. **Built on `main` 2026-12-23**
     (night n° 44): the seat gate reads a generation's body before its seat and refuses a picture, a sound, a video or a
     file named by an address (`seats.js` `remoteMedia`; the farm's suite 358 on both Nodes, its test failing on the
     code before); **released in farm-v0.0.69** (`0544f099`).
   - **L5, the client stops guessing by a name's first letters:** today a fine-tune named `Qwen4-…-Uncensored` is
     *good at editing code* for the client and unproven for the farm, another size of Qwen4 would get the 35B's
     label, and `hf.co/unsloth/Qwen4-…` gets none. Not simply the farm's word carried over: the two lists do not mean
     the same (Qwen3.6 is proven for the farm's preset and only *tried* for the client, on purpose). The least: the
     client's rows refuse a name with other words than the measured model's (the farm's `PLAIN_WORD` rule) and take a
     publisher's prefix. **[MODEL_LABELS_PLAN](MODEL_LABELS_PLAN.md), written 2026-12-21:** the farm says which
     catalog model a served name is and whether it is that model and nothing else (two optional fields of
     `/lol/self`'s models, one rule in one place); the client's rows are keyed by that id first. **On `main` since
     2026-12-21 16:37:** [the patch](../reviews/2026-12-21-n41.model-labels.patch) (the farm's suite 352, the chat
     suite 2,106). **S** on each side. Farm, client.
   - **L6, the client:** `project.modelWeak` names Qwen4 and no longer nemotron. With M2's batch.
   - **L10, the Farm app: `farm.log` is emptied when a farm that ran long is started again** (over 5 MB, the
     whole file goes: `farmLog.ts`; on 2026-12-21 it took the only record of why the farm had stopped). Keep the old
     file beside it (`farm.log.1`) in place of emptying it, and write the two things the log never held: that the
     farm's process exited (its code, the restart's number), and that the Farm app is closing. **On `main` since
     2026-12-21 16:37:** [the patch](../reviews/2026-12-21-n41.farm-log-kept.patch) (the Farm app's suite 16 + 3;
     four tests fail on the code before it). **S**. Farm app.
   - **The farm's stop of 2026-12-21 04:28, to reproduce** (a test, nothing to build; the cause is not known:
     DEVLOG 2026-12-21, three entries). Only on a weekend night, **the farm people use stopped first** (the owner's
     rule of 2026-11-14), and started again after, its page compared. In this order: (1) a scratch `lol up` with its
     log kept, and the same load beside it (28 busy processes, the harness's k25 group three times, forty seconds):
     does its LiteLLM exit, does the farm's process exit, with which code and which last lines? (2) only if (1)
     shows it: the test build's Farm app from a scratch data folder, with the log patch, under the same load: does
     it restart the farm, does it end, and what do its three new lines say? Whatever it shows is a finding with its
     log; a bug it reproduces is fixed with that run as its test. **S**. Farm, Farm app.
   - **L9, the client: the Project panel's Files menu misses what the Preview copied**: **fixed on `main`
     2026-12-24** (night n° 45: the list refreshed when the Preview's page has loaded; k41 checks it, failing before).
   - **L8, the client and the release pipeline: the Open WebUI bundle and the coding agent's runtime are unpacked
     with no checksum** (the installer has the updater's): **fixed on `main` 2026-12-25** (night n° 46). Each archive
     now has a `<file>.sha256` beside it, written in `release.yml`'s upload step, and `sidecarManager.ts` `releaseSum`
     reads it before the download and compares it before `tar`. A release without one installs as today. Left: the
     next client tag, and its sums compared after it ([release.md](../context/release.md)).
   - **The release check's `--keep`** left no client alive (three runs, 2026-12-21). **Done:** the two relaunches were
     not detached (fixed in `8525a001`, 2026-12-21 03:06); the kept client held at 04:31 and 13:01 that day, and again
     on 2026-12-22 (night n° 43: passed with `--keep` on 0.14.3, the client alive after the script, its debug port
     answering, then stopped by its profile and its junction unlinked). A detached child of the session's shell
     outlives the command (a `ping` tried the same night): no job object is in the way.
   - Waiting on the owner (section 4): M4 (who may reach Open WebUI on this computer) and L7 (a line of `privacy.md`).
000. **[CODING_LAB_PLAN](CODING_LAB_PLAN.md): a near-frontier model for the coding lab, and classes of 30 still
   served** (the owner, 2026-12-19 20:15: *"yes write the near-frontier coding lab plan … You can extend the coding
   bench. We need to test nano, qwen4, glimmer1.5 on the A6000 pro and on the sparks. We need to test deepseek on the
   A6000. I would like a report on all those tasks which should have a tl;dr."*). **Steps 1–5 done, 2026-12-20:**
   [the report](../research/CODING_LAB_REPORT_2026-12-20.md) (the three class models and DeepSeek-V4.1-Flash on
   Basalt v0.10.0, on the PRO 6000 and the Sparks; a Blender bench on the real MCP chain; four harder coding tiers;
   Claude Sonnet and Opus beside them; a class chatting while four people code). Steps 6–8 (lab hours, farm entries,
   a tier of larger tasks) are proposed and wait on the report's five questions (section 4 has Glimmer's).
00. **[MISTRAL5_PLAN](MISTRAL5_PLAN.md): Mistral 5 Nano tested as soon as it runs, the Sparks as the playground** (the
   owner, 2026-12-18 12:12: *"we need to be active about this to be able to test as soon as possible, basalt is fast
   and promising … it may be a good playground"*). **Steps 1–4 done by 2026-12-19 04:09** (llama.cpp on the Spark;
   Basalt v0.9.0, the first release with Nano, on the Spark and on the PRO 6000: one person 255 tok/s there against
   Qwen4-on-Basalt's 435, the gate 28/28 and the coding agent 44–45/45 like Qwen4's 43/45 but at twice its time; RESULTS). spark-2cb5's farm serves it to the owner. **Step 5: the
   owner's question** (Nano in the farm's library, a default, or neither), asked 2026-12-19.
0. **[BASALT_SPARK_PLAN](BASALT_SPARK_PLAN.md): Basalt on the DGX Spark, set up from the panel** (approved 2026-12-17
   16:05, *"I want you to build the spark version so I can test"*): a Set up Basalt job, a shared-memory reserve floor,
   the 4-bit pack on the Spark; the owner tests on spark-2cb5. **M**, farm only. **Built 2026-12-17; released in farm-v0.0.66
   (16:48). T14 part B passed on both Sparks, run over SSH on the owner's yes, 2026-12-18.** Done.

**The order since 2026-12-14 11:48** (the owner: *"We need to focus on the chat and the purely digital part (owui,
lol vibe and computer) our priority will be to test qwen4 and adapt our recipes to it."*; DECISIONS):
1. **Qwen4: test it and adapt the recipes to it: [QWEN4_RECIPES_PLAN](QWEN4_RECIPES_PLAN.md)** (below, *2. Next* ▸ Qwen4;
   the first test on Ollama of 2026-12-04 in [QWEN4_2026-12-04](../research/QWEN4_2026-12-04.md)). On vLLM the day a release serves it (v0.36.0, its runbook
   there); until then on what serves it now (the farm's Ollama v0.40.21, llama.cpp past our pin). **Step 1 and the
   farm's rows done in night n° 34 (2026-12-15)**: the coding agent 43/45, the skills 35/39, r1 12 of 13; Qwen4 in the
   capacity catalog and among LOL Vibe's proven models (unreleased). Left: a client row after the v0.2.29 tag (LOL
   Vibe's label for Qwen4: **done night n° 39**, *good at edits*, 32,768 a step, not in the test build 0.2.30+n39), and
   step 3 on vLLM v0.36.0.
2. **[MODEL_NAMES_PLAN](MODEL_NAMES_PLAN.md)** (approved 2026-12-14, *"5 yes"*): a name the operator gave shows in
   Open WebUI's menu again. **S**. Farm. **Built by day 2026-12-14 (n° 33); released in farm-v0.0.64, 2026-12-16;
   superseded 2026-12-18 by the owner's real names (2. Next; built night n° 39, in the test build 0.0.67+n39).**
3. **Client v0.2.29: released 2026-12-17 09:36** (the owner's go; T13 runs on the release). **The five patches below:
   applied on `main` in night n° 39 (2026-12-19, after v0.2.30), with the pill's panel and the real names: the test build
   0.2.30+n39 (the whole harness 445/0, the real-farm set 12/0, the release check passed; HUMAN_TESTS T13 part C).**
   **Due now, the tag is out** (review 2026-12-16 M1, a review finding): the page check's WebRTC fix and its test,
   [the patch](../reviews/SESSION_REVIEW_2026-12-16.pagecheck-webrtc.patch) (it applies to `main`: `git apply --check`
   clean, 2026-12-18 night n° 38), with the preload's comment (L2: **patch ready**,
   [the patch](../reviews/2026-12-18-n38.preload-comment.patch), the exception the review measured) and the Project
   panel's listeners (L4: **patch ready**, [the patch](../reviews/2026-12-18-n38.project-panel-listeners.patch),
   `git apply --check` clean on `main`; its new k24 scenario counted 3, 5, 7 `pointerdown` listeners after three
   closes on `main`, 1, 1, 1 with it); then a test build for the client after v0.2.29.
   **Also then** (found night n° 38, the harness's `--real-farm` run, a reproduced bug): a Preview sketch's syntax
   error is said without its line (*"Unexpected token '.'"*; `graph/parts/preview.mjs` adds *(line N)* only when the
   sandbox reports one), so a person and *Try to fix* get no line; `r1-creative-coding-first-runs-…` fails on it.
   **Patch ready:** [the patch](../reviews/2026-12-18-n38.sketch-syntax-line.patch) (`git apply --check` clean on
   `main`): the runner finds the line by compiling prefixes, never running them; `c3-sandbox-errors` checks line 2 and
   that a stray `});` runs nothing (fails on `main`'s runner with line 0); c3 29/29, k5 39/39.
   And (found the same night, read in the code): on a farm whose vLLM answers Classify (Qwen3.6 or 3.8), the *Read
   the news* template credits **Laya** with the model's labels (proved by running its count code). It takes any Classify output with a `by`
   as Laya's (`templates/read-the-news.mjs` `if (l) by.laya += 1`), and the chart's footer says *"N by Laya"*, while
   the Classify box says *the farm's model*. **Patch ready:** [the patch](../reviews/2026-12-18-n38.read-the-news-credit.patch)
   (`git apply --check` clean on `main`): the count credits the box's own `by`, a unit test, and the news scenario's
   vLLM branch in place of its skip; passed on a scratch farm managing vLLM 0.33.0 (*Laya 0, the model 30*), and
   failed there on the unfixed template (*24* credited to Laya).
4. **Farm app farm-v0.0.64: released 2026-12-16 17:00** (the owner's go of 16:58, before T14: the owner tests on the
   release). The owner, 2026-12-15 08:38: *"1 yes"*, after the review of n° 35. MODEL_NAMES, the
   Ollama load signals with the meter fix, Qwen4 in the capacity catalog and `AGENT_PROVEN`. The review
   ([SESSION_REVIEW_2026-12-16](../reviews/SESSION_REVIEW_2026-12-16.md)) found no high finding in it; its M2 (a
   community fine-tune counts as proven) is older but widens with Qwen4's entry, and is filed. A test build and its
   human test, then the owner's go. Basalt (item 6) is in it.
5. **Qwen4 on vLLM's release candidate, now** (the owner, 2026-12-16 13:13: previews in a trial root for measurement
   only, *"yes whenever"*):
   - `vllm[audio]==0.36.0rc0` from vLLM's own wheel index for its commit
     (`--extra-index-url https://wheels.vllm.ai/86057816a993ee69884bd171e6dc5def9497b5ac/`; the x86-64 wheel answers,
     checked 2026-12-16) into a trial root of its own, never production's `~/lol-vllm`;
   - then QWEN4_RECIPES_PLAN step 3's runbook, FP8 first (downloaded), then nvidia's NVFP4 (its download approved the
     same day).
   - **Blocked, night n° 37 (2026-12-17):** rc0 installed in `~/lol-vllm-036rc0` and serves Qwen4 FP8, but refuses
     every chat without `--trust-remote-code` (its Qwen4 renderer needs the checkpoint's own tokenizer). Stopped, as
     DECISIONS (default of 2026-12-07) says. It waits for the owner's word on the flag for trial roots, or for vLLM
     #71879 (a native tokenizer) in a release (DEVLOG 2026-12-17 02:00). **v0.36.0, released 2026-12-25, is the same
     by its code** (not run): its Qwen4 renderer is unchanged since #71659, and #71879 is still open
     ([TOOL_UPDATES_2026-12-25](../research/TOOL_UPDATES_2026-12-25.md), the daily check).
6. **Basalt beside vLLM, Ollama and llama.cpp** (the owner, 2026-12-16 13:13, *"1, yes"*; **phase 1 built and measured
   2026-12-16**, [BASALT_ENGINE_PLAN](BASALT_ENGINE_PLAN.md): in farm-v0.0.64, T14 step 4;
   phase 2, the setup and the presets in the panel, waits for the owner's word after T14;
   [BASALT_2026-12-16](../research/BASALT_2026-12-16.md)):
   - its Windows release and its 8-bit Qwen4 pack, as the farm's `external` engine on a scratch farm, with the usual
     benches;
   - for the farm people use, the owner weighs its request monitor (the owner: *"more like cache than data
     retention"*), and PR jesdga95/basalt#1622 (`--private`, it records nothing) would settle it.
   - A supporting comment on #1622 waits for the owner's word on its text.
7. ~~**Before the farm's vLLM pin passes 0.34:** drop `--mamba-cache-mode align`.~~ **Done, night n° 38 (2026-12-18):**
   `farm/src/vllm.js` `withoutDropped` takes it out of the command when the installed vLLM is 0.35.0 or newer (the
   entries in `config.js` and the library entries farms saved keep it; 0.33.0's command is byte-identical), and
   `adoptable` compares against that same command. `serve.sh`'s hand-run fallback (no farm) keeps it: it runs the
   version `install.sh` pins, 0.33.0. Test: *vLLM 0.35 and newer: --mamba-cache-mode leaves the command*; and for
   real the same night, a scratch farm on the rc0 trial root: started, chatted, adopted after a crash (DEVLOG).
   - **Still open: when `install.sh`'s `VER` reaches 0.35,** drop `--mamba-cache-mode align` from `serve.sh`'s fallback
     `ARGS` (the one a hand-run start and the Spark's `lol-vllm.service` use), and the golden adoption test that reads it.
8. ~~**The farm's llama.cpp to a build that serves Qwen4**~~ (the owner, 2026-12-16 13:13: *"we should update llamacpp
   then"*). **Built night n° 38 (2026-12-18), released in farm-v0.0.67:** `PINNED_BUILD` and the Spark workflow's `LLAMACPP_BUILD`
   b12774 → **b13368** (v1.2.0, 399 commits after #33626); checked as at the last bump (DEVLOG 2026-12-18), the four
   quality runs on the default Qwen3.8 against b12774 the same night (13 misses each: it holds; RESULTS), and Ollama's
   Qwen4 GGUF chats and calls a tool on it (b12774: *unknown pre-tokenizer type: 'qwen4'*, which the panel now
   explains in plain words).
   - **The Spark's arm64 build: done 2026-12-18 09:46** on the owner's yes (run 50258081612, green; the prerelease
     `llamacpp-b13368`, its URL 200). **Released in farm-v0.0.67, 2026-12-18 10:23** (the owner: *"tag now"*), and
     running on spark-2cb5 the same morning (DEVLOG).
   - Filed (cosmetic): the Spark's `llama-server --version` says *build 1*: `build-llamacpp-arm64.yml` clones with
     `--depth 1` and llama.cpp counts commits. Passing the build number to its CMake would fix it, checked at the next
     bump.
9. **Boards (Arduino, ESP32) are untested and not tested now:** no session asks for a board test; `arduino-cli` and
   its cores may go into a scratch folder (*"3 yes"*) once the digital work and Qwen4 leave room.

**Released 2026-12-10: client v0.2.28 and Farm app farm-v0.0.63** (the owner, 09:33: "let build all these and then cut
the new releases"; DECISIONS; built, checked and tagged by day, 10:22–10:23; done, nothing left of it here): (a) About's *Check for chat-engine update* offers only a newer Open WebUI or the same
one rebuilt, checked again where the download starts; (b) Electron 45.6.1 → 45.7.0 in both apps; (c) the coding
agent's Node 24.23.0 → 24.24.0; (d) Open WebUI's pin 0.13.3 → 0.14.0 (one way, [OWUI_0140_2026-12-08](../research/OWUI_0140_2026-12-08.md)),
a commit of its own; then the release checks with both Open WebUIs, and the two tags.

**The order since 2026-12-04 17:42** (the owner: "Replan the work for the next sessions you should focus on testing
vllm and qwen4 as soon as it is available", and the tests automated; DECISIONS). Every session, in this order:

1. **Qwen4 on the farm's vLLM, as soon as a vLLM release serves it.** First, 5 minutes: vLLM's releases and PR #71659
   (*[Model] Add Qwen4 MoE*: **merged 2026-12-04 17:23 UTC, not in v0.35.0rc1**; **first in v0.36.0** (**`v0.36.0rc0`, tagged 2026-12-15, maps it**, [TOOL_UPDATES_2026-12-15](../research/TOOL_UPDATES_2026-12-15.md); **v0.36.0 released 2026-12-25**, on PyPI and Docker Hub, but it still needs `--trust-remote-code` for Qwen4's chats, so it waits as *1. Now* item 5 says), vLLM's recipe says (`min_vllm_version`, read 2026-12-14; the PRO 6000 now `verified`, its command in [QWEN4](../research/QWEN4_2026-12-04.md) ▸ *vLLM's recipe on 2026-12-14*);
   [TOOL_UPDATES_2026-12-05](../research/TOOL_UPDATES_2026-12-05.md)), and Qwen4's checkpoints
   for vLLM on the Hub (NVFP4, FP8). **When a release carries it, it is the session's objective:** a trial root (the
   skill `lol-scratch-farm`; `docs/spike/runs/trial_serve.sh`, never production's `~/lol-vllm`), Qwen4-35B-A3B served
   beside the live farm, then what every default model was measured on: the gate's 28 items, people at once at 64k and
   128k through the seat gate, the coding agent's five tasks × 3 against Qwen3.6, French. *Done when:* RESULTS has its
   section, [QWEN4_2026-12-04](../research/QWEN4_2026-12-04.md) its verdict, and a plan for Qwen4 as the PRO 6000's
   default waits for the owner's yes. Until a release: no Docker (the owner, 11:16); a nightly wheel only with the
   owner's yes. **Before it:** `Qwen/Qwen4-35B-A3B-FP8`, vLLM's recipe's checkpoint for the PRO 6000 (about 60 GB),
   downloaded into a trial folder (the owner, 2026-12-05: "4 yes"), so release day starts with the measurements:
   **done 2026-12-06** (n° 28), `~/lol-models-scratch/qwen4-35b-a3b-fp8`, every large file checked. A vLLM release newer than 0.34.0 gets the same trial for Qwen3.6 (production runs 0.33.0).
2. **Otherwise, [TEST_AUTOMATION_PLAN](TEST_AUTOMATION_PLAN.md)** (approved 17:42): step 1, the archive's triage
   (**done 2026-12-05**, the plan's table), then step 2, the harness against a scratch farm (**started 2026-12-05**:
   `run.js --real-farm` and `r1-real-farm.mjs`, 9 scenarios, and `r2-real-farm-keyed.mjs`, 2, for a farm with a password).
   Night n° 27 also did step 3, the release check of the packaged client (**done**: `shell/test/release-check/run.js`,
   A28 whole on Windows, the Farm app's own farm files as the second farm; release.md), and started steps 4 (three
   opt-in real tests in `farm-app/test/`) and 5, and planned step 6 ([UPDATE_FEED_PLAN](UPDATE_FEED_PLAN.md),
   **approved 2026-12-05 for Windows Sandbox**; its run waits on the owner turning the feature on). The release
   check in its final form passed in one run (**done 2026-12-06**, night n° 28: A28 steps 1–7, the packaged farm with
   its reader). Step 2's farm side by script, I3 and I7 (**done 2026-12-07**, night n° 29: `farm/test/nothing-kept.real.js`;
   it found document search's per-text log lines back since llama.cpp b12774, fixed), and D14 and D16's farm half (**done
   2026-12-07**, `farm/test/password.real.js`). Next: step 6 prepared up to the sandbox, then step 4's paths that download, each
   with the owner's yes. *Done when:* (step 1) the table is in the plan, and HUMAN_TESTS ▸ *Later*
   matches its *human* rows; (step 2) a named set of scenarios passes against a scratch farm, in the harness's own run.
3. Then *2. Next*'s approvals of 2026-12-05 15:02 (the dev LiteLLM, JUSTIFICATION_PLAN step 1; those of 2026-12-04
   16:57 are done), then the rest of this list.

- **A Quit while a LOL Vibe reply streams keeps nothing of its first second or two (a reproduced bug, approved in
  advance; night n° 29, 2026-12-07, DEVLOG 04:07–04:15).** The release check quit at 544 characters on screen and the
  reopened record was `interrupted` with 0 characters and no Continue, where the archive's A5 expects the partial reply
  back. The text reaches the record only at the controller's checkpoint (`net/run.mjs` `CHECKPOINT_MS` 1000), the store
  writes it on a trailing 1 s (`state/repo.mjs`), and nothing writes at a quit. A store flush alone is not enough: the
  quit path (main's `before-quit`) must ask the renderer to copy each streaming reply's current text into its record
  and flush, and wait for it with a time limit. Its test: the release check's A5 with the quit at once, not after 3 s.
  **S–M**. Client. Not a regression; v0.2.26 is not held by it. **Built night n° 31 (2026-12-10):** main's
  `before-quit` → the preload's `app-quitting` → the bridge's hook → the controller's `saveStreaming` (the text so far,
  then `repo.flush()`), at most 1.5 s; the release check's A5 quit now 0.3 s into the reply (on the pack before the fix:
  899 characters on screen, 0 kept); a unit test that fails without the save.
- **Review 2026-11-29 L5 (a review finding, approved in advance): Document search's first install from the panel as a
  job** ([SESSION_REVIEW_2026-11-29](../reviews/SESSION_REVIEW_2026-11-29.md) L5). PLUGIN_PROGRESS named it among the
  plugins that report, but its descriptor has no `installed`, so `pluginToggle` takes the quick path. The fix:
  `installed: (c) => embed.ready(c)` in `registry.js`, with a `run.js` case. With the first Farm app build after the
  owner's J22 (left out tonight so J22's build stays the one tested). **S**. Farm. **Built night n° 23 (2026-12-01),
  released in farm-v0.0.57:** the line and its test (the real descriptor, an empty llama.cpp folder: a job, its first step on the bar;
  mutation-checked). GETTING_STARTED names Document search among the job installs and says to turn plugins on outside
  a lesson.
- **The farm keeps its panel and beacon ports when its own boot starts WSL** ([WSL_PORTS_PLAN](WSL_PORTS_PLAN.md), night n° 17, 2026-11-26): on the PRO 6000 (WSL in mirrored networking) a cold WSL boot reserves 40525–44620, which holds the farm's 41997 and 41998, and `lol up` starts WSL before it binds them; reproduced by the lifecycle suite and two cold boots, not seen in production's three boots. **Approved by the owner 2026-11-26** (summary n° 17, question 1: "yes"). **Built night n° 18 (2026-11-27), unreleased:** measured cold before and after; HUMAN_TESTS J20 says what to look for. **S**.
**The next releases wait for these three** (the owner, 2026-11-27 14:23: "We should do all that before releasing new
farm and new client"; "all that" is these three, confirmed 16:04). Farm-v0.0.56 and client v0.2.22 are built and
tested otherwise (HUMAN_TESTS J20, J21, A30, A31).

- **The Computer's input dots sit beside the fields they fill, and say their names**
  ([COMPUTER_DOTS_PLAN](COMPUTER_DOTS_PLAN.md), **approved by the owner 2026-11-27**, day question 3): the owner's J21
  test wired a Text box into Classify's `options` dot, twice. The dots move level with their rows, each row is named,
  a field a wire replaces says so, and hovering a dot names it. Classify, Filter, Code. **M**. Client.
  **Built night n° 19 (2026-11-28), unreleased:** unit tests, `k19-dots` ×3, the full harness, the perf gate;
  HUMAN_TESTS A32.
- **The Blender tools speak to Blender Lab's official MCP extension**
  ([BLENDER_LAB_MCP_PLAN](BLENDER_LAB_MCP_PLAN.md), **approved by the owner 2026-11-27**, day question 4).
  - The move: Lab's server (`blender-mcp` 1.0.2 from projects.blender.org, pinned) replaces the community one,
    `BLENDER_MCP_PORT` replaces `BLENDER_PORT`, and *Test connection* speaks to the add-on (the false ✓ the owner's
    A31 reproduced).
  - Blender 5.1 or later, with *Allow Online Access* on.
  - **The install route: a wheel** built once from Lab's commit, committed in `shell/assets/` with its GPL-3.0 licence
    and a source note, and installed from that file (the owner, 16:04). The plan is built whole.
  - **Its screenshot tools: allowed** (the owner, 16:04), once the farm's gate shows the picture arriving as an image
    part. `privacy.md`'s line goes in the same commit.
  - Its background-Blender tools stay off, even with Blender on the PATH: `BLENDER_PATH` names a path that never
    exists, and they are filtered out where the tool list allows. The wheel is unpacked from `app.asar` for pip.
  - **M**. Client.
  - **Built night n° 19 (2026-11-28), unreleased:**
    - mcpo 0.0.20 in config mode hides the six `_for_cli` tools (by name);
    - FastAPI is pinned to 0.139.0 (FastAPI 0.165 stops mcpo 0.0.20);
    - run against a scratch Blender: a cube added;
    - **the screenshot check done:** on a real Open WebUI 0.13.3 the picture reaches the farm as an image part, so
      the two screenshot tools are on, with `privacy.md`'s line (the owner's yes, 2026-11-27);
    - HUMAN_TESTS A31 rewritten.
- **The panel says what a plugin downloads, and how far it has got**
  ([PLUGIN_PROGRESS_PLAN](PLUGIN_PROGRESS_PLAN.md), **approved by the owner 2026-11-27**, the owner's J21 request).
  - Turning a plugin on that is not installed yet becomes a panel job, on the job bar the vLLM downloads already use.
  - Each step is named, the bytes are counted on disk against measured sizes, and Classify's weights download in the
    install.
  - **S–M**. Farm.
  - **Built night n° 19 (2026-11-28), unreleased:** pip's own bytes (`--progress-bar raw`), the weights followed at
    the first start. A real install of Classify (171 s) and of Speech to text (71 s) from a scratch copy.
    HUMAN_TESTS J22.
- **The Blender tools through Open WebUI's env** ([BLENDER_TOOLS_ENV_PLAN](BLENDER_TOOLS_ENV_PLAN.md), **approved by the owner 2026-11-26**, summary n° 17 question 2): `TOOL_SERVER_CONNECTIONS` (env, as the Computer's), so Open WebUI can move to 0.13.5 without losing them; then the bump (the Open WebUI entry below). **S**. Client. **Built night n° 18 (2026-11-27), steps 1–3 and 5, unreleased:** run on a real 0.13.3 with a stand-in mcpo; HUMAN_TESTS A31. Step 4, the bump, blocked (0.13.5 does not start on Windows, below).
- **Ternary Bonsai 2.5 27B as the llama.cpp default** ([BONSAI_DEFAULT_PLAN](BONSAI_DEFAULT_PLAN.md), night n° 17, **approved by the owner 2026-11-26**, question 3): measured against UD-IQ2_S on the farm's llama.cpp: the quality check 28 (three passes) against 24, one person 183 tok/s with its draft head against 110, the same size; a 12 GB card (the 4070) first. **S**. Farm only. **Built night n° 18 (2026-11-27), unreleased:** the draft's memory in the farm's sizing (measured), Bonsai in the library; the default (step 2) waits on HUMAN_TESTS **K18**, the 4070.
- **The Classify box answered by the farm's vLLM** ([CLASSIFY_VLLM_PLAN](CLASSIFY_VLLM_PLAN.md), night n° 17, **approved by the owner 2026-11-26**, question 4): 73 % right against Laya's 59 % on 194 English and French headlines, 31 ms an item on the GPU, Laya kept for Ollama and llama.cpp. **S–M**. **Built night n° 18 (2026-11-27), unreleased:** steps 1–4, run against a real vLLM serving Qwen3.6; HUMAN_TESTS J21.
- **llama.cpp b12377 → b12774** (the official v1.1.0; **the owner, 2026-11-27, summary n° 18 question 2: b12774 instead of b12751**; [TOOL_UPDATES_2026-11-27](../research/TOOL_UPDATES_2026-11-27.md): within noise of b12751 on quality, speed and memory, the cancel test PASS; first [TOOL_UPDATES_2026-11-26](../research/TOOL_UPDATES_2026-11-26.md), night n° 17, **approved by the owner 2026-11-26**, question 5, in the Farm app after farm-v0.0.56): two llama-server faults one request can reach (a malformed grammar hangs it, #32551; a bad `grammar_triggers` aborted it, #31478), Qwen3.8's recurrent state ~10× smaller (#31669); the same asset names. The pin and the Spark's CI build together, with the farm's suites. **Tried in scratch the same night:** UD-IQ2_S the same speed and quality, the cancel test passing on every path. **S**. Not a llama.cpp farm only: Document search runs `llama-server` from this pin on every GPU farm, the PRO 6000's vLLM farm included (corrected 2026-12-01). **Built night n° 23 (2026-12-01), released in farm-v0.0.57**, with the Spark workflow's pin: flags, `/metrics`, the MTP error line and Document search's vectors checked on b12774 (DEVLOG); HUMAN_TESTS J23.
- **LiteLLM 1.106.9 → 1.108.19, the LTS line** ([TOOL_UPDATES_2026-11-27](../research/TOOL_UPDATES_2026-11-27.md), night n° 18, **approved by the owner 2026-11-27**, summary n° 18 question 3, in the Farm app after farm-v0.0.56, the same build as the llama.cpp bump above): fixes on our `ollama_chat/` and vLLM routes; tried in scratch the same night: the cancel test PASS (fake and real llama.cpp), the lifecycle suite 184/184. `install.js` and the Farm app's `LITELLM_PIN` together. **S**. **Built night n° 23 (2026-12-01), released in farm-v0.0.57:** both pins, a farm test that keeps them in lockstep; the FastAPI bound re-derived (0.140.6, `pip check` clean, the proxy imports); HUMAN_TESTS J23.
- **A farm that is ready sooner** ([FARM_START_PLAN](FARM_START_PLAN.md), approved by the owner 2026-11-23 12:11, "yes on
  all those"): measured, ~2 min 30 s from the Farm app's launch, ~5 min 30 s when FlashInfer rebuilds; the trial-root
  rebuilds fixed the same day. Steps: vLLM alongside the other services (−29 s), the panel's elapsed time and the
  truth (built 2026-11-23), precompiled kernels (**measured night n° 15: a cold start 331 → 125 s**, the shim and the
  `sm120f` provider `--no-deps`, from FlashInfer's GitHub release only), the weights' load strategy (**measured: `prefetch`
  31 → 15 s cold, nothing warm**). **S + S + M + S**. Farm only. **All four built by night n° 16 (2026-11-25),
  unreleased:** step 1 ~10 s off a start (the boot's 29 s were not all movable), step 3 a first start 331 → 122 s, step 4
  ~16 s off a cold disk; the local Farm app `0.0.54+n16` for J16, J19 and the 10-minute check. **Released in Farm app
  farm-v0.0.55** (2026-11-25, the owner's go before the tests).
- **Start a new chat with a plan** ([PLAN_FIRST_NEW_CHAT_PLAN](PLAN_FIRST_NEW_CHAT_PLAN.md), approved by the owner
  2026-11-23 12:11): (a) a new chat from a project's chat stays in it; (b) every new chat offers *Plan first*. **S + S**.
  **Built night n° 16 (2026-11-25), unreleased:** (a) and (b), off by default (the default taken 2026-11-24); the
  harness's two `k24-plan-first-*` scenarios; HUMAN_TESTS G14 steps 6 and 7 for the owner. **Released in client v0.2.21**
  (2026-11-25).
- **The bundled runtimes updated on an installed farm** ([RUNTIME_UPDATE_PLAN](RUNTIME_UPDATE_PLAN.md), approved by the
  owner 2026-11-25 08:51): expat 2.11.0's security fixes (python-build-standalone 20261124) reach new installs only
  today; the plan swaps a newer build of the same CPython while the farm is stopped. **S–M**. Farm app only, after
  farm-v0.0.55 and the Farm app's own Electron 45 (summary n° 16's next objective). **Built night n° 17 (2026-11-26), unreleased** (the plan's *Built*): it reaches Linux farms; on Windows CPython's own expat is 2.9.0 in both pins, and the PRO 6000 runs CPython 3.12.14, which it leaves alone.
- **128k of context per person by default** ([CONTEXT_128K_PLAN](CONTEXT_128K_PLAN.md), approved by the owner
  2026-11-19 18:15, for a night session after the tests of 2026-11-20): the vLLM default and the Balanced preset at
  128k, Qwen3.6's 128k label measured on 0.33.0 (24; the owner, 2026-11-20 12:46: "24, 128k can be the default").
  **Its step 3, Open WebUI's document text in the system message** (`RAG_SYSTEM_CONTEXT`, read once per chat: 5.3 s →
  0.15 s from the second question), **approved 2026-11-20 12:46**. **S**. **Built in night n° 12** (unreleased; the
  plan's *Built*: a farm whose file does not name its context moves on update; Documents stays at 64k, where 128k would
  pick Nemotron; `RAG_SYSTEM_CONTEXT` only with whole documents). HUMAN_TESTS J16 (128k its main step, and a long
  document's three questions) for the owner.
- **Qwen3.8's recurrent state in fp16** ([QWEN38_FP16_STATE_PLAN](QWEN38_FP16_STATE_PLAN.md)): **step 1 passed
  2026-11-20 at 32k** (30 people 28k deep pass with the flag, fail without; people at once 24 → ≥ 32; the long-text
  check unchanged; at 64k both fail alike). Steps 2–4 in night n° 12, after CONTEXT_128K_PLAN (confirmed by the owner
  2026-11-20 12:46). **S**. **Built in night n° 12** (unreleased): the flag, `facts()` halving the state charge, the 32k
  label ≥ 32 (Automatic 32); HUMAN_TESTS J19 for the owner.
- **A plan mode for students in LOL Vibe** ([STUDENT_PLAN_MODE_PLAN](STUDENT_PLAN_MODE_PLAN.md), approved by the owner
  2026-11-20 12:46, as written): a *Plan first* switch, the fence refusing writes while the agent plans, *Go ahead*
  and *Change the plan*. **M**. **Built by day, 2026-11-20**, **released in client v0.2.20** (2026-11-23; the plan's *Built* says the four
  choices made, for the owner to overturn); HUMAN_TESTS G14 passed (the owner, 2026-11-23).
- **Open WebUI 0.13.4 → 0.13.5** (plans ▸ Next 19; approved 2026-11-20 12:46: "yes we can bump"): the pin bump and its smoke
  tests, after the 128k build. **Done when** the smoke tests pass and `docs/spike/runs/owui_doc_check.sh` gives PASS on
  0.13.4 (an attached document stays the same in the system message from turn to turn: CONTEXT_128K_PLAN step 3's
  gain). **S**. **Blocked, night n° 12 (2026-11-21):** `owui_doc_check.sh` PASS on 0.13.4, but 0.13.4 removes a
  person's own tool servers (moved to its Tether app; `ENABLE_DIRECT_INTEGRATIONS` gone), which is how the Blender
  tools reach chats: they would vanish (TOOL_UPDATES_2026-11-20, corrected). The pin stays 0.13.3; the owner's
  question in n° 12's summary. **Unblocked 2026-11-26:** the owner approved BLENDER_TOOLS_ENV_PLAN and the move to
  **0.13.5** (summary n° 17, question 2: "yes"): that plan first, then the bump to 0.13.5, its smoke tests and
  `owui_doc_check.sh` run again on it. **Blocked again, night n° 18 (2026-11-27): 0.13.5 does not start on Windows**
  (`utils/machines/managed.py:48`, `mkdtemp(dir='/tmp')` at import; upstream `main` unchanged;
  [OWUI_0135_2026-11-27](../research/OWUI_0135_2026-11-27.md)). The pin stays 0.13.3 until a release starts on Windows
  (**confirmed by the owner 2026-11-27**, summary n° 18 question 1): each session reads a new release's `managed.py` first. The Blender tools' move (that plan's steps 1–3) is built.
  **Night n° 31 (2026-12-10): 0.14.0 starts on Windows and holds** with no LOL code change (the tool servers, web
  search, the reader, document search, an upgraded folder, the document check PASS, the release check on a built
  0.14.0 sidecar; [OWUI_0140_2026-12-08](../research/OWUI_0140_2026-12-08.md) ▸ *The run*). The pin stays 0.13.3
  until the owner named the release: **pinned and released in v0.2.28** (2026-12-10). Its migration is one way.
- **LOL Vibe's page preview, code beside it** ([VIBE_PAGE_PLAN](VIBE_PAGE_PLAN.md), the owner's request of 2026-11-18,
  approved with its three choices): step 1 the side column (errors with block and line, the shared editor, live
  reload, edits kept with the thread), step 2 the pop-out window. **M**. Built by day, 2026-11-18; **released in client
  v0.2.20** (2026-11-23; HUMAN_TESTS A29 passed).
- **Qwen3.8 drafts ahead** ([VLLM_DRAFT_PLAN](VLLM_DRAFT_PLAN.md), approved 2026-11-18 21:23 in the chat): MTP drafting
  in the Qwen3.8 entry, its memory counted by `facts()`. **S**. Built by night n° 10; J19 for the owner.
- **The class rehearsal** ([CLASS_REHEARSAL_PLAN](CLASS_REHEARSAL_PLAN.md), approved 2026-11-18): two scratch farms,
  scripted clients with fresh first starts, lost beacons, 10 and 20 chats at once, every night. Step 1 first (the
  regression test of the class). **M**. **Steps 1 and 2 built 2026-11-19 (night n° 10):** `shell/test/rehearsal/run.js`,
  sealed on 127.0.0.1; v0.2.18 moves farm 10 times in 5 min where v0.2.19 never does, and kills first starts under a
  blip where v0.2.19 waits; 20 clients ready and answered, ~793 MiB each. **Step 3 built the same night:** Qwen3.6 as
  people use it, a seat per client. Open WebUI and the gate cost nothing measurable. The wait is the thinking: half
  the answers' first word at 11–18 s with 10 people, 18–22 s with 20, against 0.2–0.3 s with thinking off (Waiting on
  the owner, 6). Next: *keeps exiting* itself, step 4.
- **The stack's updates of 2026-12-04** (the owner's yes, 14:10: "1 yes 2 yes … build everything that has to do with
  updating the stack and tools"): **Electron 45.6.0 → 45.6.1** in both apps (approved 08:45; a security patch);
  **Ollama v0.40.16 → v0.40.21** for new Farm app installs (the trial: RESULTS ▸ *The Ollama trial*); and
  **[OLLAMA_UPDATE_PLAN](OLLAMA_UPDATE_PLAN.md)**, an installed farm's Ollama swapped for the pin after an app update.
  **Built by day 2026-12-04, unreleased:** the suites (farm-app 14 + 3 on Electron 45.6.1, the client's `test:chat`
  2,036 and the harness 430/430, `safe-storage.js` both ways); the swap run on the compiled code against copies of the
  PRO 6000's Ollama and of its whole store (its *Built* section), which found one stale `manifests-v2` entry there
  that hides a model from v0.40.21; the app moves such an entry aside itself (the owner's yes, 16:57; the plan's
  *Built*). Released the same day: client v0.2.25 and farm-v0.0.59 (the owner's go, 16:57); J24 passed on the PRO 6000 the same evening (the owner's install, the session's checks). **S–M**.
0. **The class of Tuesday 17 November** ([its plan](CLASS_TEST_2026-11-17.md), owner 2026-11-13): until then, only what
   the 30 students touch and the farm that serves them; no new feature. After the class, the order below resumes.
   *Night n° 5's review* ([SESSION_REVIEW_2026-11-15](../reviews/SESSION_REVIEW_2026-11-15.md)) fixed the sandbox that
   could not start from a `c:\` app path (H1), the chat page's layout (H2) and the Farm app's wait for pip (H4).
   **Done by night n° 6 (2026-11-16, DEVLOG 02:04): all of the list below**, and **released** in client v0.2.18 and
   Farm app farm-v0.0.54 (DEVLOG 03:04). M2 stays in Next 15.
   *Night n° 6, before the releases, in the order students meet them:*
   M4 the Text box's line breaks (lesson 1's haiku on one line; `pre-line`, `css/computer-text.css:139`); M3 Qwen3.6
   "untried" (words only, a measured-but-mixed line; never `edits: 'good'`, which `pickEditor` would prefer to Gemma 4
   26B); M6 `.btn-ghost` (`renderer/styles.css:136`, the declarations of `chat/css/base.css:139-153`); L5 and L6 (words);
   M1 the usage report's boxes after a restart (`chat/main.mjs` `lolUsage.save`: import the parts registry and
   `setBoxTypes` before `report()`; the review's script as the test); M5, if time allows, the Tour's new box over the
   Markdown view (`graph/canvas.mjs placeEntry`: step to a free spot). The near-patches are in the review.
1. **The human testing phase** (owner 2026-11-09): client v0.2.16 and Farm app farm-v0.0.52 carry the review's fixes, the
   owner's decisions of 2026-11-06 and 09 and Gemma 4 26B. Run the ★ list of HUMAN_TESTS (now [archived](../archive/HUMAN_TESTS_2026-12-04.md)) in its order;
   each finding goes back here.
   - *Found 2026-11-10:* the Farm app's **Check for updates** said *Couldn't check: GitHub API 403*. GitHub's API allows 60
     requests an hour to everything behind one public address, and the school's network had used them up. Fixed in
     **v0.2.17 and farm-v0.0.53** (released 2026-11-12): the update check, the wizard's downloads and the client's chat
     engine and coding agent no longer use the API. On older builds, try again after the hour.
   - *Found 2026-11-10:* the default model, Gemma 4 12B, was weak (owner). Released in **farm-v0.0.53** (2026-11-12): the farm ships
     **Gemma 4 26B** for documents, pictures and a little code on 24 GB and above, and Balanced brings a farm to it
     (measured: [RESULTS "Ollama's default"](../spike/RESULTS.md#ollamas-default-rtx-pro-6000-2026-11-10)). Next: HUMAN_TESTS
     **K14** and **K15**.
2. **The ★ list** in [HUMAN_TESTS](../HUMAN_TESTS.md) (proposed 2026-11-05): agree it, then run it in its order.
3. **On the PRO 6000, at a quiet hour:** install farm-v0.0.52, then J14 and J15. J14 is Update vLLM 0.30.0 → 0.33.0,
   which takes it from 32 to 48 people at 64k every turn. J15 is Gemma 4 26B from the panel. **M**, the owner's hour.
   *Owner, 2026-11-14:* J14 **before** the class, by night n° 4 (the box is idle on weekends; a session may switch the
   live farm), with the newer llama.cpp on a scratch farm; the releases are cut after. Every session's research also
   covers the updates of the tools we pin (CLAUDE.md ▸ Sessions).
   **J14 done 2026-11-14 by day (session n° 4):** the live farm on vLLM 0.33.0, Qwen3.6 at 64k, 48 seats, measured for
   30 ([the summary](../sessions/2026-11-14-n4.md)); two panel bugs fixed for the next Farm app (J17). J15 open.
- **[SKETCH_RETRY_PLAN](SKETCH_RETRY_PLAN.md): a model's sketch that fails on its own code gets one second try**
  (2026-12-07, night n° 29): Creative coding's sketch failed in 7 of 43 first runs on Qwen3.6 (a 30-run baseline: 4),
  mostly names never declared (the instruction already asks for it), also a wrong call and a syntax error;
  gemma4:12b ran 30 of 30. **Approved 2026-12-07: the error sent back to the model once** (option 1). **Built the
  same day, released in v0.2.27:** 89 of 90 sketches ran with it (84 of 90 before), median 4 s both. The Computer.
- **Review n° 30's open findings** ([SESSION_REVIEW_2026-12-08](../reviews/SESSION_REVIEW_2026-12-08.md); approved in
  advance as a review's findings, each with its test):
  - **M2, a looping sketch under the sketch retry** (unreleased, v0.2.27): the first draw stalls (no line, so no second
    ask), the sandbox rebuilds, and the Preview's own draw lands during the rebuild: *"The sandbox could not start, so
    nothing was run"* on the first Run all where v0.2.26 said *"did not answer in time — the code may be looping"*;
    5 s instead of 2; paused on the third Run all. Proposed: a stall counts as the sketch's own error (the sandbox's
    own sentence sent back once). Measure it first, as the plan measured the rest. **Approved by the owner
    2026-12-08 09:46** ("3 yes", DECISIONS). **S**. The Computer. **Built night n° 31 (2026-12-10):** the sandbox's
    `run()` and `compute()` say `timeout`, `drawInGuest` keeps it as `stalled`, `trySketch` counts a stall as the code's
    own error (line 0, the sandbox's sentence); unit tests and `k8-gen-a-sketch-that-loops-…` (the real sandbox).
  - **The sandbox's rebuild race** (pre-existing; the root of M2): a draw that arrives while the snapshot guest
    rebuilds after a stall says *could not start* instead of waiting for it (v0.2.26's second Run all of a looping
    sketch, review n° 30's probe). **S–M**. The Computer's sandbox (`sandbox/host.mjs`), safety-sensitive. **Built
    night n° 31 (2026-12-10):** measured first: after a loop the rebuilt frame's boot timed out (the stuck guest's
    process still going) and the sandbox went `disabled`; the next boot, moments later, worked. The first boot after a
    stall is now tried once more (250 ms later) inside the same `booting` promise, so a draw waiting on it runs; a boot
    that fails with no stall before it is not retried. Nothing about the frame, its CSP or its sandbox attribute changed.
    Unit tests (fail without the retry) and the same `k8` scenario. **Both released in v0.2.28** (`bc98560b`).
  - **M3, the SearXNG hook fails open:** without it (a lost `PYTHONPATH`, a runtime with a `._pth`, another
    `sitecustomize` first) SearXNG writes its caches to disk again and nothing says so. Proposed: after `/healthz`, an
    `sxng_cache_*` file in `farm/.searxng/tmp` (one appears at start without the hook) stops web search with a line in
    the log and the panel. **S**. The farm. **Built night n° 31 (2026-12-10):** `searxng.js` `cacheOnDisk`, checked in
    the web-search start after `/healthz`; its test in `farm/test/run.js` (fails with the check removed); farm 325.
  - **L3, `release.mjs` pushes `--follow-tags`:** a local annotated tag on main's history would ride with a release;
    only a person's check (`git tag` against `git ls-remote --tags`) stands in the way. Proposed: both scripts refuse
    while a local tag is missing from origin. **XS**. Releases. **Built night n° 31 (2026-12-10):** both scripts
    refuse while a tag reachable from `HEAD` is not in `git ls-remote --tags origin`; the guard's own lines run in this
    checkout (none) and in a scratch clone with a local-only tag (refused).
- **[LOLVIBE_SKILLS_PLAN](LOLVIBE_SKILLS_PLAN.md): skills that specialise the coding agent** (approved by the owner
  2026-12-08 09:58, DECISIONS): `shader-art` first (the pilot, from gokayfem/shader-skills, MIT), then `threejs` (r187
  served by the Preview and exported with the project's code: step 2 writes how), `computer-box`, `devices`, and
  `webxr-quest` (the Quest Browser's insecure-origin flag, with the owner's headset test). Each is one `SKILL.md`
  ≤ 10 KB, since the fence refuses reading the skills folder, measured with and without on the agent bench (which
  records `skill` calls). **S** each. LOL Vibe. **Step 1 done by day 2026-12-08:** `shader-art` kept in its third round (the
  owner's go; RESULTS ▸ *LOL Vibe's shader-art skill*). Next: step 2, `threejs`, whose plan first writes how three.js
  goes with the project's code (the owner's question 1 answer). **The how, written night n° 31** (the plan ▸ *Step 2,
  how three.js reaches a page*): r187 vendored and pinned in `shell/assets/three-r187/`, copied by main into a project's
  `vendor/three/` the first time its Preview asks for it, an import map with relative paths; then the skill and its
  bench. **Built by day 2026-12-11 (n° 32), kept by its rule** (RESULTS ▸ *LOL Vibe's threejs skill*: fired 6/6 and never
  on the p5 task; 6/6 pages pass and run offline with it, 0/6 without); r187 is 2.35 MB per project (no minified build in
  r187), the addons at `vendor/three/<kind>/` (a project path's 4 segments). **`slides` built and kept the same day** (fired
  6/6, never on a poster; 6/6 decks at 16:9 and printable with it, 0/6 without). **`computer-box` built and kept by day 2026-12-14 (n° 33)** (fired 6/6, never on a 3D page; its box files draw in the Computer 6/6, a three.js page 0/3 without it); **`devices` built and kept the same day** (round 2: fired 6/6, never on a page with a slider; its sketches type-check 6/6 against an Arduino stub, never compiled for a board). A page that reads an ESP32 over `ws://` is not taught: the plan's rule 5, a question for the owner. A gap seen in round 3, not built: the trimmed library has no `vec2` hash (gokayfem's has `hash22`);
  one run used `hash12` as one.
- **[VIBE_PAGE_ERRORS_PLAN](VIBE_PAGE_ERRORS_PLAN.md): a LOL Vibe page's errors after a reply, fixed on a click**
  (approved by the owner 2026-12-08 11:42, "build it"). After a reply that changed a file, the page runs once in a
  small hidden window that reaches nothing outside the project; its errors show under the reply with a **Try to fix
  the errors** button; a page loading code from the internet says it was not checked. One collector shared with the
  bench's draws check. **M**. LOL Vibe. **Built by day 2026-12-08** (steps 1–4): kept by its rule, 4 of 4 shader pages
  with errors ran clean after one click, 2 of 4 then showed what was asked (RESULTS); released in v0.2.28.
- **[DROP_TO_MESSAGE_PLAN](DROP_TO_MESSAGE_PLAN.md): a picture dropped or pasted in LOL Vibe goes with the message;
  Shift + drop adds it to the project** (approved by the owner 2026-12-08 16:59, "1 yes 2 message only, build it", with
  two buttons, **Add to message** and **Add to project's code**, and a notice naming the model behind `assistant` when
  it does not see pictures). Plain and project chats, through the composer's tray and dsh's picture block. Step 0
  first, a probe: Shift from Explorer never moves the file; a project chat stays within vLLM's 4 pictures a request.
  It changes the project chat's plain drop (today it saves to `refs/`), and adds two `privacy.md` lines. **M**. LOL
  Vibe. **Built by day 2026-12-08** (steps 0–3: no file moved in the probe; the agent describes a dropped picture on
  Qwen3.6; `test:chat` 2066, k24/k33/k34 pass); released in v0.2.28; HUMAN_TESTS T3.
- **[PREVIEW_SIZES_PLAN](PREVIEW_SIZES_PLAN.md): LOL Vibe's Preview at a phone's, a tablet's or a projector's size**
  (approved by the owner 2026-12-09 10:50, the six sizes; the owner's ask: "change the screen size … like the inspector in chrome or firefox"). A size menu in the
  Preview's bar (Fit, Phone, Tablet, Laptop, Projector, Desktop, Custom, rotate); the frame at that size in CSS pixels,
  scaled to fit; Annotate's sentence names the size. Pixel density and touch stay the browser's device mode (Open in
  browser). **S**. LOL Vibe. **Built by day 2026-12-09** (`k36`: the page sees 390 × 844 and its narrow media query, rotated,
  Custom, Fit back); released in v0.2.28.
- **[SKILL_SWITCH_PLAN](SKILL_SWITCH_PLAN.md): a switch per skill in LOL Vibe's Project panel** (approved by the owner
  2026-12-09 11:09). Off moves the skill's folder to `DATA_DIR/skills.off` (dsh has no per-skill option; it watches
  the folder), the bundled-skill copier skips it there, the panel lists each skill with its description and a switch.
  Step 0 probes whether a running agent follows the move. **S**. LOL Vibe. **Built by day 2026-12-09** (`k37`); released in v0.2.28.

- **[VIBE_REDESIGN_PLAN](VIBE_REDESIGN_PLAN.md): the model's name, a live "it is working" line, and a calmer LOL Vibe**
  (approved by the owner 2026-12-09 15:00, all four parts; their points 1, 3 and 4 of 14:37; picture: [mockups/VIBE_REDESIGN_MOCKUP.html](mockups/VIBE_REDESIGN_MOCKUP.html)).
  A: a model chip naming the farm's model in LOL Vibe, and the seat gate adds `name` to `/v1/models` so Open WebUI
  0.13.3's own picker shows it (`routers/openai.py:750`; no Open WebUI change). B: one live line under the message
  (waiting for a seat, reading, thinking, writing with live speed, the agent's tool and file, checking the page), a
  dot on a working chat in the list, Send turning into Stop. C: the composer as one card, a one-line project header
  with menus, the Preview's tools as icons. **L** in four steps (A **S**, B **M**, C1+C2 **M**, C3 **M**). LOL Vibe,
  plus the Farm app for A's Open WebUI half. **Built by day 2026-12-09** (`k38`, `k39`, the harness restated for the
  card); released in v0.2.28 (A's Open WebUI half, the model's name in its menu, in farm-v0.0.63).

## 2. Next — the most value for the office

**Pictures whatever the model** (the owner, 2026-12-18 18:29: *"We should definitely have vision whatever the model, the
farm etc. People expect it."*, then 18:45 *"1, yes remove the blind models"*; DECISIONS). **Built 2026-12-18 by day,
released in farm-v0.0.68** (`573b3446`, `8627c6f1`; DEVLOG 2026-12-18 18:51): Nemotron 3.5 Lightning and Flint out of vLLM's list, a saved list drops any
entry marked blind, the capacity page recommends no blind model for any use; farm 338/338. Every running farm sees
(checked 18:31). **Left:** an external server set by hand (`external.vision` defaults to false): the plan is written,
[EXTERNAL_PICTURES_PLAN](EXTERNAL_PICTURES_PLAN.md) (the farm asks the server once, with a picture of its own), and
waits on the owner (its question: serve a blind server with a warning, or not at all).

**The real names of the models and their checkpoint versions** (the owner, 2026-12-18 18:45: *"for the names I just
want the real names of th models and checkpoint versions"*; DECISIONS; replaces MODEL_NAMES_PLAN's rule that a typed
name shows as typed). **Built 2026-12-19 (night n° 39), for the next releases:** each served **id** stays as set
(chats are bound to it); the gate's `name` on `/v1/models`, which Open WebUI and LOL Vibe show, is the real model and
checkpoint for every id (`snapshot.js` `gateNames`); the client's farm card shows the same instead of *"assistant
(…)"*; the panel's fields stay (the default of 2026-12-19), labelled **Name chats use**. **S**. Farm, client.

**The name a Basalt farm shows** (the owner, 2026-12-18 18:29: *"I noticed when using qwen4 that the model name was
nemtron in the interface"*). spark-59f9 served Qwen4 on Basalt as `nemotron`: a name typed while vLLM served Nemotron
(`vllm.alias`), kept through vLLM's switch to Qwen3.6 and carried to Basalt (`litellm.js` `carryNameAcross`), and shown
as typed (MODEL_NAMES_PLAN: only the default `assistant` gets the model's own name). Fixed on both Sparks by putting
`external.alias` back to `assistant` (Open WebUI then shows *Qwen4-35B-A3B-NVFP4 · Basalt*). Both gaps it showed (the
panel has no *Name users see* on the external engine, so an operator on Basalt could not clear a wrong name; a typed
name follows a switch to another model) go with the real-names item above: once the menu always shows the real model,
neither can mislead. **S**. Farm.

**Qwen4-35B-A3B, the likely successor of Qwen3.6** (the owner, 2026-12-04 08:56: "this model will probably replace 3.6
in a very near future"; [QWEN4_2026-12-04](../research/QWEN4_2026-12-04.md)). Watched every session (the `lol-session`
skill's *Qwen4 watch*). Its first test on Ollama v0.40.21, by day on 2026-12-04: the gate 27/28 off and on (a fifth of
Qwen3.6's thinking), **the coding agent 15/15** (Qwen3.6 10/15 the same morning), French with one slip into Chinese, 1M context a seat,
108 tok/s for one person and 60 each for two. The replacement waits on a vLLM release that serves it (the owner,
2026-12-04 11:16: no Docker, "we wait for vllm support"), then the farm's capacity measurements and the coding agent's
tasks against Qwen3.6, as every default model was chosen. Before that, a few people on Qwen4 through the Ollama trial
on v0.40.21 (approved the same day). **M**. Farm.

**Approved by the owner, 2026-12-04 16:57** ("1 yes 2 yes 3 yes 4 yes"; DECISIONS), for the sessions to come:
- **Done 2026-12-05 (n° 27): no bump** (the same vectors and cancel test, but 23–25/28 against b12774's 26–27 on 4 runs each; RESULTS). ~~A trial of llama.cpp b12973~~ against the pin b12774 ([TOOL_UPDATES_2026-12-04](../research/TOOL_UPDATES_2026-12-04.md):
  daily builds; #33280, Sentence Transformers' dense projections, merged 2026-11-30): in scratch, as b12774's was
  (TOOL_UPDATES_2026-11-27): Document search's vectors the same on both, the cancel test, flags and `/metrics`, quality
  and speed within the noise. A bump only after the trial and the owner's yes. **S**. Farm.
- **Done 2026-12-05 (n° 27): [DSH_02_PLAN](DSH_02_PLAN.md), proposed** (plans ▸ 4). ~~The coding agent's 0.2.x releases read, and a plan written, no code~~ (dsh; the pin is 0.1.7-rc.2, `latest`
  0.2.2-rc.5: [TOOL_UPDATES_2026-12-02](../research/TOOL_UPDATES_2026-12-02.md) ▸ *dsh 0.1.7-rc.2 → 0.2.2-rc.5*: the
  package moved, so a plain bump would not install it; the minimum Node rises; `apply_patch`). The plan says what
  changes for LOL Vibe, the fence and the studio, and how to test it. **S**. LOL Vibe.
- **Done 2026-12-05 (n° 27): [JUSTIFICATION_PLAN](JUSTIFICATION_PLAN.md), proposed** (plans ▸ 4). ~~A plan for the coding agent's refused lone `justification` on Gemma 4~~, the plan only (moved here from *4*; the
  trial of 2026-12-04: dsh refuses `justification` without `sandbox_permissions`, 24–26 failed calls in 45 tasks on
  every Ollama version, `@deepseek-ai/dsh-sandbox` `validateEscalationArgs`; the agent recovers, at the price of steps):
  whether LlmOnLan's studio drops a lone `justification` before dsh sees it (compare the fence's fix for Flint's
  `sandbox_permissions` naming the mode it already runs in, RESULTS ▸ *The coding agent: five tasks, Flint vs Qwen3.6*).
  **S**. LOL Vibe.

**Approved by the owner, 2026-12-05 15:02** (night n° 27's questions, "1 a 2 yes 3 yes 4 yes 5 yes"; DECISIONS):
- **[UPDATE_FEED_PLAN](UPDATE_FEED_PLAN.md) in Windows Sandbox on the PRO 6000** (TEST_AUTOMATION_PLAN step 6, *1. Now*
  item 2). The run waits on the owner turning the feature on (an administrator, one restart; the command is in the
  plan); a session prepares the builds, the feed and the driver before that. **S–M**. Client tests.
- **[JUSTIFICATION_PLAN](JUSTIFICATION_PLAN.md) step 1:** the sentence, measured on gemma4:26b's five tasks × 3 with
  and without it, and Qwen3.6's once. Step 3 still needs the owner's yes. **S**. LOL Vibe. **Measured night n° 28
  (2026-12-06), not kept by its rule:** Gemma 4's refusals 9 → 0 (14 against 13 passed), but Qwen3.6 gave 6 of 15 with
  it on the rule's set; measured again for the question, 45 against 45 in ABBA order: **32/45 both ways** (p = 1.00).
  The owner's question: every model (recommended), Gemma only, or none (the plan ▸ *Step 1's result*).
- **The dev checkout's LiteLLM to the pinned 1.108.19** (`farm/.venv`, pip from PyPI; it is at 1.106.9), so the scratch
  farms test what production runs. **XS**. Farm, dev only. **Done night n° 28 (2026-12-06 02:17):** `pip check`
  clean, the cancel test and the farm suite passed on it (DEVLOG).
- **`Qwen/Qwen4-35B-A3B-FP8` downloaded ahead of vLLM's release** (about 60 GB) into a trial folder, never production's
  `~/lol-vllm` (*1. Now* item 1). **XS**, a night's download. Farm. **Started night n° 28 (02:03)** into
  `~/lol-models-scratch/qwen4-35b-a3b-fp8`, each file checked against the Hub's sha256.
- **The gate's 401 is kept** on every route sent without the farm's password but liveness and preflight (night n° 27);
  released in farm-v0.0.60 (`4ed31099`, 2026-12-05). No work left.

**First after the release** (the owner, 2026-11-27 16:04, once farm-v0.0.56 and client v0.2.22 are out): **LOL Vibe
sees a picture, then draws on the preview.**
- First [PICTURE_TO_PAGE_PLAN](PICTURE_TO_PAGE_PLAN.md) steps 2–4: a picture dropped in a project chat is saved in the
  project, and the agent reads it (item 18 below). **Built night n° 23 (2026-12-01), released in v0.2.23:** the hand-over, the
  picture input declared from the farm's verdict, the help (the chat's and the panel's empty states, the IDE guide),
  unit tests, a harness scenario, and a real run through dsh and a scratch farm; HUMAN_TESTS A33 (Qwen3.6 on the PRO
  6000). Its `privacy.md` line is in (the owner's yes 2026-12-01, summary n° 23 question 1).
- Then [VIBE_ANNOTATE_PLAN](VIBE_ANNOTATE_PLAN.md) step 2: marks and a comment on the project's Preview, one screenshot
  saved in the project, its privacy line. **Built night n° 23 (2026-12-01), released in v0.2.23:** HUMAN_TESTS A34.
- Both are **approved 2026-11-27**. **M**. Client.

**Then, the owner's classes' apps** (the owner, 2026-11-30 12:32: "Blender, Unreal, figma and godot write the plan to
be implemented in future sessions"): [CREATIVE_APPS_MCP_PLAN](CREATIVE_APPS_MCP_PLAN.md).
- Unreal Engine, Godot and Figma beside Blender in Preferences ▸ Assistant tools: one Open WebUI MCP entry each, by
  env.
- Its step 0 runs each app's server for real first. Its Unreal (5.8+) and Figma parts wait for the owner's time
  (2026-12-01, summary n° 23 question 3: "later"); Godot runs only on a laptop whose firewall is on.
- Godot needs its token (its server listens on the whole network).
- The picture tools wait for the owner's yes to its `privacy.md` line. **Approved 2026-11-30**. **M**. Client.
- **Also after the release:** the client's Blender hint (`renderer/index.html:146`, `renderer/app.js:305`).
  - It says *Get Extensions ▸ MCP*, which finds nothing on a fresh Blender 5.1.2 (checked 2026-11-30,
    [UNSLOTH_MCP_ENGINES](../research/UNSLOTH_MCP_ENGINES_2026-11-30.md)).
  - It should give Blender Lab's page and its two drags, as GETTING_STARTED and A31 already do. Docs to the code,
    approved in advance. **Done night n° 23 (2026-12-01), released in v0.2.23:** the Preferences hint, *Test connection*'s
    message about the community add-on, `mcpoSupervisor.ts`'s header and the README's Blender step, with a test.
- ~~**Also after the release: mcpo 0.0.20 → 0.0.21**~~ (**approved by the owner 2026-12-01**, summary n° 23 question 4). **Built night n° 24 (2026-12-02), released in v0.2.24:** `MCPO_PIN` alone, the FastAPI pin gone; run in scratch on FastAPI 0.165.0 and 0.139.0 (BLENDER_LAB_MCP_PLAN ▸ Built). HUMAN_TESTS A31 on v0.2.24.
  - `shell/src/main/mcpoSupervisor.ts` `MCPO_PIN`. 0.0.21 no longer passes `ssl_certfile` to FastAPI, the reason for
    the FastAPI 0.139.0 pin beside it ([BLENDER_LAB_MCP_PLAN](BLENDER_LAB_MCP_PLAN.md)); whether that pin can go is
    checked with it.
  - One client change, tested with A31 (the Blender tools through Open WebUI). **S**. Client.

**New models, measured 2026-11-06** ([RESULTS](../spike/RESULTS.md#model-trials-rtx-pro-6000-2026-11-06)): nothing beats Qwen3.6 for a class,
and it serves more than we said. Gemma 4 26B is LOL Vibe's coding model since 2026-11-09 (owner), in Flint's place. Nanbeige4.3 and Apex-35B are not for this farm.
**Measured again 2026-11-13** ([the research](../research/MODELS_2026-11-13.md), [RESULTS](../spike/RESULTS.md#new-models-for-a-class-rtx-pro-6000-2026-11-1213)):
Kolibri-1 and LFM2.5 do not beat Qwen3.6 either; Super VL waits on the owner (4 ▸ The farm).

1. **The class-size test through the seat gate** (HUMAN_TESTS J16): 24 people at 128k (the default since night n° 12), 48–64 at 64k. It is the only
   proof of "a class of 50", and the purchase table rests on it. The harness measured Qwen3.6 at 64 people on Open WebUI's
   traffic shape (2026-11-06): if J16 agrees, the capacity page goes from 48 and 96 to 64 and 128. After Now 3. **S**.
   **64k part run night n° 28 (2026-12-06), production as it stands:** 48 people 144/144, no 429, every request at 15
   tok/s or more; 50 → 2 refused; at 48 with ~50k-token prompts, first word p95 3.89 s, writing p10 21.4 tok/s
   (RESULTS ▸ *J16 at 64k*). Left: 24 at 128k (a preset change, on a weekend night) and 64 people.
2. **One PDF must not hold the shared GPU:** a page cap and a stop between pages when the client leaves (OCR's
   `pysvc/server.py` reads every page), and an upload cap like speech to text's 25 MB (the owner: 100 MB?). OCR runs
   outside the seat gate. **S**. *Built 2026-11-13, released in farm-v0.0.54 (K16): the stop between pages (session 2: `process`
   watches `request.is_disconnected()`, `_extract_pdf` checks before each page; a run of the real service against a slow
   stub model stopped after 2 of 10 pages when its client left), and by day the owner's caps, **200 pages** (the rest
   not read, a last page says so) and **100 MB** (413), `OCR_MAX_PAGES` and `OCR_MAX_MB`; `check_services.py` asserts
   all of it.*
3. **Web search under a class's burst** (one public IP), then the owner decides whether it goes back on by default.
   **S**.
4. **Tests before a release:** the farm suite, the Farm app's test, and the shell's unit, chat-unit and lint, in
   `release.yml` and `release-farm.yml` (a workflow_dispatch dry run first). No release since v0.2.10 ran its ★ tests,
   so the automatic suites should at least block one. The owner: CI minutes. **M**.
5. ~~**Slow down wrong admin-token guesses**~~ *built 2026-11-13 (session 2, released in farm-v0.0.54): `selfServer.js` `refuse`, 400 ms
   before every 401 on `/lol/admin/*` and `/lol/plugin-keys`; a per-address lockout is the upgrade if ever needed.*
   On `/lol/admin/*` (a delay per 401, as `/lol/plugin-keys` waits 400 ms).
   The token guards the whole panel on a LAN of students. **S**.
6. **Small hardening** (*checked 2026-11-13, session 2: all three settled*):
   - ~~a main-frame navigation guard on the client's window~~ *already there since 2026-11-06 (ec67ceb):
     `index.ts` `will-frame-navigate` refuses a main frame that is not the app's own `index.html`;*
   - ~~make the Trigger's gap check and its start record one step~~ *not a race in the code: `trigger.mjs` `onEvent`
     awaits `door.armed()` BEFORE both, and `mayFire` and `st.runs.push` run with no await between them, so a second event
     sees the first's run (code unchanged since 2026-09-28; the review's wording of 2026-11-05 not found);*
   - ~~a timeout before a download's first byte in the Farm app's wizard~~ *built 2026-11-13 (`0a7edd9a`, released in farm-v0.0.54): `runtimeManager.ts`
     `downloadTo` 60 s and its `httpGet` 30 s through the request's own `timeout`; checked against a server that accepts and
     never answers (a scratch script: the error came at 1,010 ms of a 1,000 ms timeout).*

   **S**.
7. **A plugin's first install shows its progress** (Voice takes about 10 minutes behind a "…"). The owner picks: in
   the download slot, or as a job that tells the laptops the farm is busy. **M**.
8. **The IDE's model line agrees with the farm's proven list** (`projects/models.mjs` calls Qwen3.6 untried; Gemma 4 26B
   is good there since 2026-11-09). The owner: does Qwen3.6's 7–11/15 count as good at edits? **S**. *Night n° 23
   adds:* on the picture tasks through the agent, Qwen3.6 15/18 at ~20 s; Qwen3.8 ran five of six scenes past 32,768
   tokens while thinking, and LOL Vibe gives both 8,192 a step (Qwen3.6's turns stayed under it, 17 of 18) (RESULTS ▸ *The six picture tasks through the coding agent
   and the farm*).
9. **The client says when a farm is older than it expects.** Farm updates are manual, and older farms refuse newer
   settings. The owner: the minimum version. **S**.
10. ~~**Prune old coding-agent session logs**~~ *built 2026-11-21 (night n° 12, released in v0.2.20):* `studio.ts`
    `pruneSessions`, once a start before the first runtime: `DATA_DIR/lol-studio/dsh/sessions/<project>/<session>/`
    whose newest file is **older than 30 days** (owner 2026-11-13) goes, and a project folder left empty; a unit test.
    The item was: those older than 30 days in `DATA_DIR/lol-studio/dsh` (IDE_PLAN slice 7), after the class. **S**.
11. **The coding agent's fence check on macOS and Linux** (`sandboxBlocked` checks only on Windows). After HUMAN_TESTS
    E4. **M**.
12. ~~**Measure Ripple-65B Preview**~~ *Measured 2026-11-25 (night n° 16, RESULTS ▸ Ripple-65B Preview): 3 people at 64k
    (7 with FP8 KV), 25 tok/s alone, the gate 27/28, the agent 3/5: no clear win, not proposed for the list. DFlash2 not
    measured. Its files deleted 2026-11-25 (the owner's "yes", 08:51).* A dense model tuned for coding: about 4–13 people at 64k on the PRO 6000 by
    estimate, so a small group's model at best. It needs a vLLM nightly in a root of its own, after Now 3
    ([the study](../research/RIPPLE_65B_STUDY.md)). *2026-11-22: no nightly any more: vLLM 0.34.0 (2026-11-16) lists
    "Ricursive Ripple-65B Preview … `ripple` reasoning and tool parsers | #65745", and night n° 12's trial root
    `~/lol-vllm-034` has 0.34.0, if the owner keeps it. Still after Now 3 (J15 open); 57 GB + 8 GB to download.* Nanbeige, also dense and tuned for agents with a shell, did 5/15 on our
    fenced agent: expect the same risk. **S**, the owner's quiet hour.

13. **From Qwen Code** ([the review](../research/QWEN_CODE_2026-11-14.md), owner 2026-11-14: "those are good, we need
    to include those in our plans"), after the class, in this order:
    - **n° 9 (Thursday 19): loop detection in the Computer's Agent box** (**S**): stop a run on the same tool call
      several times in a row, or two calls alternating, and tell the student why (today it spends its 12 steps and says
      "out of steps"); one unit test. **Built 2026-11-18 (n° 9, released in v0.2.19):** `agent.mjs` `loopOf`, the
      same step and result 3 times in a row or A B A B; unit test and harness `k22-agent-going-round-in-circles…`.
      **Never write from a cut tool call: checked 2026-11-18 (n° 9), nothing to fix** (DEVLOG): dsh drops every tool
      call of a reply cut at max_tokens before running tools; the Agent box never repairs a cut object and writes no
      file. The item was: **never write from a cut tool call** (**S**): first check what dsh and the
      Agent box do with a tool call cut by `finish_reason: length`; the fix only where a file can be written from it.
    - ~~**n° 11: tool-call examples in each model's own style**~~ *measured 2026-11-19 (night n° 10), not adopted: the
      Agent box shows no tool-call examples (one JSON object a step, held to a schema), and the agent spike's two modes
      on our models leave nothing to win: Qwen3.6 native 40/40, JSON 40/40; Qwen3.8 with drafting native 40/40, JSON
      37/40, all three misses on the request September already called ambiguous; episodes 10/10 each
      ([agent-spike RESULTS](../research/agent-spike/RESULTS.md), last section).* The item was: the Agent box's prompt
      on Qwen3.6 with JSON examples against the model's own format; adopted only if it measures better.
    - **n° 11 or 12: a plan mode for students** (**M**): the agent proposes, the student approves, before anything
      changes (LOL Vibe's coding agent and the Agent box). A plan in `docs/plans/` first, for the owner. **Written
      2026-11-20 (n° 11): [STUDENT_PLAN_MODE_PLAN](STUDENT_PLAN_MODE_PLAN.md)**, approved 2026-11-20 12:46 (now in
      *1. Now*). It proposes a
      *Plan first* switch, with LlmOnLan's own fence refusing writes while the agent plans; dsh's own plan mode is out of
      reach (its runtime answers no review). It leaves the Agent box out, since that box changes nothing outside itself.

    (n° 10 is a review. The cron ends on 2026-11-19: n° 9 onwards needs it started again.)

14. ~~**Electron 45**~~ *The client bumped to 45.5.0 on 2026-11-25 (night n° 16; released in v0.2.21 the same day): the full harness 424/424 on
    45.5.0 and on 42.5.1, the same code (`57de2c6`), the same night. **The rest built night n° 17 (2026-11-26),
    released in farm-v0.0.56 and v0.2.22:** the Farm app on 45.5.0 (its tests 12 + 3, the farm's suite 293/293 and the vLLM lifecycle suite run by
    its Electron as Node, the installer `0.0.55+n17` checked inside; HUMAN_TESTS J20 for the owner) and the client's
    `safeStorage` calls on the async API (`6aabfa0`; 42's tokens read with 45's async API and back, `test/safe-storage.js`).
    What was left before that night: **the Farm app** (still 42.6.0; it runs the farm
    on Electron's Node, 24.18 → 24.22: the farm suite 293/293 and a scratch farm's boot under 45's Node, 2026-11-25; its Electron
    calls read against 43–46's changes the same night: nothing to change (`<webview>` with `webviewTag: true`,
    `index.ts:106`; the clipboard only in main, `:261`; `openAtLogin` only; no `safeStorage`; the preload loads only
    `electron`; no `defaultPath`); its own window, tray and updater not yet seen on 45), and the sync `safeStorage` calls (deprecated in 45,
    removed in 46: `src/main/index.ts` 71–80, 833–844). **45 needs macOS 13 Ventura** (42: 12 Monterey; Electron's
    README at each tag) and builds no 32-bit Windows: the owner, 2026-11-25 08:51, "no Macs on Monterey", so the client
    releases on 45 (v0.2.21).* (42 is past its end of life, 2026-10-20): tried 2026-11-14 and dropped for the class. On 45 the
    harness's sandbox stops booting once a long-running window has run earlier scenarios (`--phase c` 57/73 twice,
    k 174/217; on 42.6.0 the same tree gives 73/73), though each scenario passes alone: an order-dependent defect, maybe
    the same one 42 showed rarely on 2026-11-12 (k 175/217). First find what earlier scenario leaves the state, then
    bump (also: the sync `safeStorage` calls before Electron 46). After the class. **S–M**.
    *On Electron 42, three full runs lost one scenario each, a different one each time* (n° 8:
    `k1-runbar-escape-stops-from-the-bar`; n° 9: `k25-graph-preview-live-a-drag-on-a-node-moves-the-drawing`; n° 10,
    2026-11-19 02:48: `k3-control`, the 207th, a 30 s `waitFor`), each passing alone 3/3 and, k1 and k25, 8/8 under a
    20-client rehearsal's load: not load, a full run's order. Likely this same defect: the step above finds it for both.
    *2026-11-22 (n° 13): k25 again, once in a full run (422/423, beside a vLLM measurement), then 3/3 alone under that load.*
    *2026-11-23 (n° 14): not the frame's timing (a 4 ms drag moves the drawing, 10/10); something laid over the live
    frame gives exactly its 0 %, the canvas unpanned. The scenario now names what is under the pointer before it drags
    (DEVLOG 02:19): the next failure says what covered the frame.*
    *2026-11-15 (review H1):* the harness's sandbox failures depend on the case of the drive letter the harness was
    started with (`c:\` refused the runner), now fixed; measure 45 again with it before looking for another cause.
    *2026-11-19 (night n° 10, 05:10–05:32), measured again: Electron 45.3.2 in a worktree of `main` (its own
    `node_modules`): `--phase c` **74/74** (57/73 twice on 2026-11-14), `--phase k` **221/222**. So 45's sandbox defect
    was H1.* The one failure, `k2-shots-dark`, was a race in the test: 14 scenarios waited for the blank placeholder's id
    (`debug.computer.doc().id`) instead of the document really open (`docId()`), so the canvas refused their boxes
    (`unknown-part`; 3 failures in 9 alone on 45). It is fixed in all 14: 8/8 alone on 45; on 42 `--phase c` 74/74,
    `--phase k` 221/222. That run's one failure, `k3-sched`, passed 4/4 alone: the fourth scenario of the
    order-dependent kind, a different defect. The full run after the fix (42, 05:57–06:12): **420/420**, after three
    full runs that lost one scenario each. **Next: the bump itself** (both apps; the sync `safeStorage` calls before
    46), v0.2.20 having shipped (2026-11-23), with `--phase p` and a full run on 45.
    *2026-11-20 (day n° 11), the four read and three fixed* (read each one's waits, n° 10's *Next*):
    - **k1-escape** set `delayMs`, which the mock never reads (its knob is `askDelayMs`), so its "20 s reply" did not
      exist and Escape raced a run that ended in a moment;
    - **k3-sched** reloaded before the journal's write landed; it now waits for the stored row;
    - **k25** looked once after a fixed 700 ms; it now looks again up to 5 s.

    Each of the three passed alone and in all four `--phase k` runs on 42: 222/222, 221/222, 222/222, 220/222.
    **Not fixed:**
    - ~~**k3-control** (run 4, after `k3-canvas-every-notice-has-its-button`): its run's promise **never settled**.~~
      *Found and fixed 2026-11-21 (night n° 12), from the code:* the Dialog box draws its answer field from the start
      and only hides its row while nobody is asked (`graph/parts/dialog.mjs`), so the scenario's wait for
      `.graph-part-answer` was always already true. Step 5 answered before its second run had parked; that run then
      parked with nobody to answer, and `report()` waited 30 s. The scenario waits for the park itself now
      (`debug.computer.waits()`), and asserts the field is there with nothing parked. 3/3 alone, then `--phase k`
      223/223 in the full order. **That was not all:** a third full run (beside other work) failed at the same step,
      and `report()` now names its caller and what the page shows: no park open, the box still `waiting`. Reproduced
      2 runs in 3 under load (`--phase k3` beside ten CPU burners). **The cause is in the product**, the Computer's run
      loop (`graph/runner.mjs`): an answer given while the loop flushes its journal, just before it sleeps, woke
      nobody, and the loop slept up to 60 s, so a run went on up to a minute after a person answered a Dialog, a
      Confirm or a Timer. A wake that finds the loop awake is now kept for its next sleep; a unit test answers during a
      slow journal write (it timed out before, passes now); `--phase k3` under the same load 3/3; the whole
      harness 421/421 on the final code (04:48), and **`--phase k` 223/223 in full order beside the ten burners**
      (05:14–05:21).
    - ~~**k24-the-ide-binds-a-project…** (runs 2 and 4; 3/3 alone): a 20 s `waitFor` came back null.~~ *Found and
      fixed 2026-11-20 by day:* it failed alone too (1 in 3, 2 in 8, 1 in 10), at `k24-ide.mjs:204`, *Address saved*.
      **A race in the page**, not the test: after a refused `http://` address, `gitAct` reloads the saved remote, which
      overwrote the field unless it had focus. The test (or a quick person) typed the https address first, the reload
      put back the saved one (empty), and Save sent nothing. Now the field follows the saved address only while it
      still shows the last one loaded, or is empty (`project-panel.mjs` `shownRemote`). A refused address also stays
      there to fix, where it used to vanish. 12/12 alone after.

    **The harness now says which wait timed out:** `h.waitFor` adds the scenario's line to its message
    (`helpers.js`, e.g. `(scenarios/k24-ide.mjs:204:21)`). k3-control: found in its code before the next failure.

15. **A better LOL Vibe, able to build a proof-of-concept web application** (owner, 2026-11-14: "I am not convinced
    about what we have right now in lol vibe ... we need a better lol vibe experience for the users and we should be able
    to build a poc web application"; no Qwen Code trial for now). First the facts: night n° 5's audit walks LOL Vibe
    through building a small web application end to end, as a student would (a page with a form, a list kept in the
    browser, two or three files), and records every stumble with its screenshot; then a plan in `docs/plans/` for the
    owner (what the experience should be, what to build), after the class. **M–L**.
    *The facts, 2026-11-15* ([the review](../reviews/SESSION_REVIEW_2026-11-15.md)): a reading-list app (form, list, delete,
    kept in the browser, three files) built in 20.5 s and working; the stumbles: the page forgets its data at each restart
    (M2), the class model introduced as untried (M3), a cramped Preview in Split (L2), an empty chat with no example,
    jargon, and the agent sending the student to a browser the Preview already is (L3).
    **The plan: [LOLVIBE_POC_PLAN](LOLVIBE_POC_PLAN.md)** (night n° 12, proposed): a first look with three example
    asks, the words (L3), and the audit again as the proof. Its step 1, the page keeping its data across a restart
    (M2), was built the same night as a review finding.
16. ~~**The capacity page knows drafting**~~ *marked 2026-11-19 (night n° 10, 04:40): the capacity page's Qwen3.8 row
    and a preset that picks a drafting model say what drafting changes and that the estimate leaves it out (the
    catalog's `drafting`; `presets.js` reads the flags the farm starts the model with). The numbers stay the stock
    model's (drafting moves two limits in opposite directions). Test: farm `run.js` "presets and the capacity page".*
    The item was: `src/capacity/estimator.js` and the presets' estimate work from the catalog alone; pass the drafting
    to the estimator, or mark the row. **S**.
17. ~~**Two findings of the review of 2026-11-19**~~ *both fixed in the same night (n° 10, 03:45, released in v0.2.20): L2 by
    a ready record (`lol-owui-ready`) that spares the database, L6 by closing the page window first on quit; the
    review file says how.* ([SESSION_REVIEW_2026-11-19](../reviews/SESSION_REVIEW_2026-11-19.md)):
    **L2** a first-start marker that cannot be removed (a lock on a synced Documents folder) makes the next start set a
    used Open WebUI database aside (`sidecar.ts:268`, `:313`): retry the removal, and let `setAsideUnfinishedDb` spare a
    database Open WebUI has opened since (a record written at ready). **L6** quitting from the main window loses the
    page window's last ~0.85 s of typing (its `pagehide` edits reach a main window already gone): flush the page window
    before the main one closes. **S** each.
18. **LOL Vibe builds from a picture** (owner, 2026-11-20: "upload images of interfaces to be able to reproduce them
    with html css js - and even figma files, or images of scenes to be able to reproduce them with threejs"). Three
    asks: **a screenshot of an interface → a page in HTML, CSS and JS**; **a Figma design → the same**; **a picture of a
    scene → a three.js scene**. **The plan: [PICTURE_TO_PAGE_PLAN](PICTURE_TO_PAGE_PLAN.md)** (steps 2–4 **approved 2026-11-27**, first after the release, above; **built night n° 23, 2026-12-01, released in v0.2.23**; night n° 12:
    step 1 measures three models on screenshots, Figma exports and rendered scenes; found: a picture dropped in a chat
    bound to a project never reaches the agent today, `controller.mjs:594-599`). What exists
    (checked 2026-11-20 in the code, not yet run end to end):
    - the farm's default model sees pictures (Qwen3.6: `vision: true`, `farm/src/config.js`; Qwen3.8 and Gemma 4 26B too);
    - LOL Vibe's chat already sends a picture with a message (`shell/renderer/chat/net/request.mjs:155`, `image_url`);
    - the coding agent has a `read_image` tool (`shell/src/main/studio.ts:867`), so a picture saved in the project
      could be read;
    - three.js r160 ships in the client already, for the Computer's sandbox (`shell/renderer/chat/sandbox/libs.mjs`). A
      project page could use a local copy of it, with no network and no new dependency.

    **The plan must answer:**
    - **How a person hands over the picture:** dropped in the chat, or saved in the project for the agent to read.
    - **How well each farm model copies an interface or a scene.** *Measured in night n° 12* (the plan's step 1 without
      Figma; RESULTS ▸ *Pages from a picture*): six inputs made here, 3 samples each, through the chat API: Qwen3.6
      16/18 by the check, Gemma 4 26B 16 (by eye its three dashboards draw no chart), Qwen3.8 14; a simple page near
      identical, a scene right in objects and colours, off in light and depth. Figma: no frames yet.
    - **Figma** (the owner, 2026-11-20 12:46: "You mentionned images, but not figma"). Five ways in, read on Figma's
      own pages on 2026-11-20 (undated pages; [docs](https://developers.figma.com/docs/figma-mcp-server/),
      [help](https://help.figma.com/hc/en-us/articles/360040028114-Export-from-Figma-Design)):
      1. **Export a frame** (PNG, JPG, SVG or PDF; *all plans*, the free one too). A PNG is a picture like a
         screenshot. An SVG is text: the boxes' positions and sizes, the colours, the text, which the model can read
         exactly where a picture is guessed. Nothing new leaves the computer, and nothing to approve. **The first
         way to build and to measure** (an SVG and a PNG of the same frame through each model). Not checked: whether
         Figma's SVG export keeps text as text or turns it into outlines by default.
      2. **Figma's desktop MCP server** (`http://127.0.0.1:3845/mcp`, in the Figma desktop app, Dev Mode ▸ *Enable
         desktop MCP server*). It is local, and LOL Vibe's coding agent already speaks MCP (the Computer's server,
         `studio.ts:107`). Its tools give the design's code (React and Tailwind by default, plain HTML and CSS when
         asked), a screenshot, the variables (colours, spacing, type), the layers' outline, and the images. **But:** it
         needs a *Dev or Full seat* on a Professional, Education, Organization or Enterprise plan; Figma calls it
         "intended for specific organization and enterprise needs" and recommends its cloud server. High-school
         students and teachers get Figma's Professional plan free (Figma for Education); which seat that gives is not
         stated. The design comes from the person's own Figma account, so it is the case of DECISIONS 2026-11-05 (a
         person's own cloud documents read on their computer): **privacy.md first, with the owner's yes**. Not checked:
         whether the server's code generation calls Figma's cloud (Figma's AI is off for K-12 users).
      3. **A local copy (`.fig`, File ▸ *Save local copy*, all plans)**: a ZIP holding Figma's own binary format with
         no public spec. Open parsers exist, reverse-engineered (`fig-kiwi`, `openfig-core`); one would be a new
         dependency that breaks when Figma changes its format. Not now.
      4. **Figma's cloud MCP server** (`mcp.figma.com`): "Only clients listed in the Figma MCP catalog … can connect";
         a new client joins a waitlist. LlmOnLan cannot use it.
      5. **Figma's REST API** (`api.figma.com`, a personal token): a new cloud service from the client, and 20 calls a
         month for a View seat. The owner's call, after the two local ways.
    - **Where three.js comes from in a project:** copying it from the client's own copy (r160) or a CDN, which needs
      the internet.
    - **What a picture costs the shared GPU:** the image tokens of each turn, for a class at once.

    **M**.
19. **The tools' releases of 2026-11-20** ([the research](../research/TOOL_UPDATES_2026-11-20.md)):
    - **vLLM 0.34.0:** a trial on a second root, a measurement. It fuses the GDN prefill for the Qwen3.5 line
      (1.16–1.50×). It changes the default block size to 64. `--mamba-cache-mode` does nothing there. Then a plan for
      the bump if it wins. **Run in night n° 12 (RESULTS, 2026-11-21): it does not win.** The same pools and labels
      (Qwen3.6 24 at 128k, Qwen3.8 ≥ 32 at 32k), Qwen3.8's first word 0.1–0.5 s sooner, Qwen3.6 level, quality 28/28
      both, nothing broken. No bump on its own. Its **KV offload to system memory** (`--kv-offloading-size`), tried the
      same night on Qwen3.6 at 128k, stored but was never read (0 % hits; 40 people collapsed as without it): no lead
      either, for a hybrid model, as shipped.
    - **Open WebUI 0.13.4:** the pin bump and its smoke tests (invariant 5). Its "fewer repeated context lists" stops
      a 128k chat from filling with repeated skill and knowledge lists. **Approved 2026-11-20 12:46** (now in *1. Now*);
      **blocked 2026-11-21** (the Blender tools; BLENDER_TOOLS_ENV_PLAN); **unblocked 2026-11-26** (that plan approved;
      the bump goes to 0.13.5).
    - vLLM: the owner says go for the bump, after the trial. **S** each.
20. **Evaluate Inkling 2 as a replacement of Qwen3.6 or Qwen3.8** (the owner, 2026-11-23 09:06: "lets wait for
    official support in either of the backend we have. Put that into to the todo list (evaluate inkling 2 small for a
    replacement of qwen3.6 or qwen3.8)"). **Waits for official support:** a vLLM **release** that serves
    `Inkling2LoopForConditionalGeneration` (in main since #69028, 2026-11-21; the recipe says 0.35.0+), an Ollama
    **release** that runs it on NVIDIA (today on Apple Silicon only, #19799), or llama.cpp merging #32187/#32695. Each
    session's look at the pinned tools' releases checks for it. *Which one:* **Inkling 2 Small** is 594B total (17B
    active), about 300 GB in NVFP4: it fits neither the PRO 6000 nor a Spark; **Inkling 2 Mini** (26.4B, 20.2 GB) is
    the one in our range ([the research](../research/INKLING_2_MINI_2026-11-23.md)), so the evaluation is Mini's
    unless the owner says otherwise. *Then:* people per card at 128k and 64k against Qwen3.6's 24 and 48 (estimated
    ~8 and ~13), the gate, a French classroom probe (`docs/spike/runs/fr_probe.py`; the vendor says it is weaker
    outside English), the coding agent's tasks, and the think-off switch (it reads `reasoning_effort`, not
    `enable_thinking`). **S**, the measurement; the adoption is the owner's. **2026-11-24 (by 08:48, `gh`):** vLLM's
    **v0.34.1rc0** (tagged 2026-11-24 06:01 UTC) carries #69028 and the SM12x work (#69021, #69168), so the release
    that unblocks this is likely 0.34.1, not 0.35; it is not on PyPI yet (0.34.0 is). Ollama 0.40.18-rc0 still runs
    Inkling on Metal only; llama.cpp #32187 and #32695 are still open. `~/lol-vllm-nightly` holds part of the checkpoint. **2026-11-25:** **Raon-1-mini** (KRAFTON, 28.8B / 4.3B active,
    Apache-2.0, coding claims; [MODELS_2026-11-25](../research/MODELS_2026-11-25.md)) joins this rule: no vLLM release
    serves its architecture yet (0.34.0 checked); measured the night one does. **2026-11-27 (night n° 18): llama.cpp
    v1.1.0** (2026-11-26, its build `b12774`, an official release) adds the Inkling 2 family, Mini included, and
    RAON-1-mini: the condition is met on llama.cpp. vLLM 0.34.1 is still not on PyPI. Measured the same night on a
    scratch llama.cpp farm (RESULTS ▸ *Inkling 2 Mini on llama.cpp*): UD-Q4_K_XL 28/28, French fine, but 89 tok/s
    for one person, the bar passing one person at once, and its thinking cannot be turned off on llama.cpp: not a
    replacement there. **Still waits** for vLLM 0.34.1 (the class farm's engine), as the plan says.
21. **Measure Ternary Bonsai 2.5 27B against the llama.cpp default** (the owner, 2026-11-25 18:51: "yes after tonight
    objective"; [MODELS_2026-11-25](../research/MODELS_2026-11-25.md) ▸ *Ternary Bonsai 2.5*). PrismML's Qwen3.8 27B in
    ternary weights; its `Q2_0` file (7.67 GB, `-mtp` 7.91 GB with the draft head) runs on stock llama.cpp since b11556
    (#29600, 2026-10-11), so on our pinned b12377. Against `UD-IQ2_S` (the llama.cpp default, 7.8 GB, its MTP head
    stripped), on a scratch llama.cpp farm beside the live one: the 28-item quality check, the coding agent's 5 tasks,
    one person's speed with and without `mtp`, and 4 people at once. Not for the class farm (dense: ~9× Qwen3.6-A3B's
    compute per word; vLLM cannot serve it). **S**, the measurement; if it wins, a plan to make it the llama.cpp
    default, for the owner. After the Farm app's Electron 45 (summary n° 16's objective). **Measured night n° 17 (2026-11-26):** better answers and speed (quality 28 ×3 against 24/23, 183 tok/s with its draft head against 110), the coding agent a tie (8/15 each at what LOL Vibe sends each); [BONSAI_DEFAULT_PLAN](BONSAI_DEFAULT_PLAN.md), approved by the owner 2026-11-26 (now in *1. Now*).
22. **Measure Classify on vLLM's decision endpoint against Laya** (the owner, 2026-11-25 19:05: "yes, after Bonsai in
    tonight's queue"; [VLLM_DECISIONS_2026-11-25](../research/VLLM_DECISIONS_2026-11-25.md)): vLLM 0.33/0.34 answer
    `choice` questions with Qwen3.6, Qwen3.8 or Gemma 4 on `/v1/systemone`. A scratch vLLM 0.34.0 with Qwen3.6 beside
    the live farm; a new labelled set of public headlines, English and French; accuracy and confidence against Laya
    0.3.20 and 0.5.4 on the same items; the time per item alone and beside 10 chats; thinking off for the read. **S**,
    no farm code; if it wins, a plan for the owner (Laya stays the CPU fallback; the Classify box's contract unchanged). **Measured night n° 17 (2026-11-26):** vLLM 73 % right against Laya's 59 % (French included), 31 ms an item against 78–166; [CLASSIFY_VLLM_PLAN](CLASSIFY_VLLM_PLAN.md), approved by the owner 2026-11-26 (now in *1. Now*).

## 3. Later

- **The farm:**
  - free a person's seat when they quit (D-F1; "Free an idle seat after" covers it today);
  - ~~the class rehearsal removes its folder after a clean run, its junctions to the sidecar unlinked first (review
    2026-12-16 L3, a review finding; `shell/test/rehearsal/run.js`, 0.6 GB a run left in `%TEMP%`; the 25 old ones
    deleted 2026-12-16 on the owner's yes)~~ *built 2026-12-18 (`f6f3113c`: `remove-tree.js`, never through the
    junctions); seen at work on 2026-12-22 (night n° 43: "scratch removed" after a clean run);*
  - ~~proof with the coding agent for a model, not its fine-tunes ([PROVEN_NAMES_PLAN](PROVEN_NAMES_PLAN.md); review
    2026-12-16 M2)~~ *built night n° 38 (2026-12-18, released in farm-v0.0.67): `scenarios.js` `matchModelWhole`, `presets.js`
    `PLAIN_WORD`; of 303 names the farm can meet, exactly the four fine-tunes lost their proof, the 60 capacity picks
    unchanged;*
  - ~~the panel drops a finished job's bar after a few minutes (review 2026-11-15 L1: *Updating vLLM … with Qwen3.8* stayed
    up while Qwen3.6 served)~~ *built 2026-11-23 (night n° 14, released in farm-v0.0.55): a bar that finished well leaves after 5 min, a
    failed one stays until the next job; a farm test;*
  - load signals (busy, queued, perf) for Ollama (D-F2): **built by day 2026-12-14 (n° 33), released in farm-v0.0.64** ([OLLAMA_LOAD_SIGNALS_PLAN](OLLAMA_LOAD_SIGNALS_PLAN.md)):
    busy and waiting from the seat gate's requests in flight, the speed from a tap beside the reply's pipe (text
    events, the median of three, no text kept), the panel's Performance on Ollama. Three farm tests, each
    mutation-checked; farm 328 on Electron's Node; `nothing-kept.real.js` 39/0; a real run on a scratch Ollama:
    803 tok/s, 2 busy and 1 waiting with three at once;
  - ~~vision from Ollama's `/api/show` instead of the name pattern (D-F4);~~ **built night n° 17 (2026-11-26)**, released in farm-v0.0.56;
  - per-host slots on a multi-host Ollama farm;
  - split `up.js` (5,300 lines);
  - ~~`lol up`'s banner prints *OpenAI endpoint* and *Reachable at* with the LAN address for a farm bound to 127.0.0.1~~
    **fixed the same day (n° 33)**: every private farm's `farm.log` said it (the Farm app's private mode binds
    127.0.0.1). The banner now takes `net.js` `bannerHosts`, `serviceHosts`' own `advertise`. Its test is in *private
    farm* (FA-4), mutation-checked; a loopback farm's banner now reads 127.0.0.1. Released in farm-v0.0.64 (`4699f41e`);
  - a systemd user service for a Linux farm nobody logs in to (after HUMAN_TESTS M2);
  - the fair queue, Prometheus metrics, the planner learning from bench, and vLLM's speculative decoding, only if
    the gate's counts after real classes show refusals.
- **LAN model sharing between farms** (multi-user 4.1). **L**.
- **LOL Vibe polish:**
  - ~~one Preview server per project even when two `serve()` overlap (review 2026-11-29 L7: the first is left open and
    the remembered port flips; keep the pending promise per project, as `mcpoSupervisor` `ensureInstalled` does);~~
    **built night n° 23 (2026-12-01), released in v0.2.23:** one chain per project for `serve` and `share`, which had the same
    race and a worse one (a LAN share turned off while it was starting stayed on, reproduced); `dispose` waits for a
    start in flight. Two tests, each mutation-checked;
  - ~~the Classify box's item cap from the farm's own `classify.maxItems` (review 2026-11-29 L14: 200 in the client
    whatever the farm says), and `net/governor.mjs:72-73`'s stale comment on `app.ask.queue`;~~ **built night n° 23
    (2026-12-01), released in v0.2.23 and farm-v0.0.57:** the farm advertises `maxItems` with the service (the contract schema too), both
    renderer hops carry it (they rebuilt the entry from url and key), the Classify box and the Agent box's `laya` tool
    refuse at the farm's number (200 from a farm that does not say), a call's timeout grows with its items; the comment
    corrected;
  - publish the farm on every change in the Open WebUI build (D-C3): **its first half built night n° 24 (2026-12-02),
    released in v0.2.24:** with Open WebUI, `onFarms` publishes the moment the farm LOL Vibe talks to changes (a switch reaches it
    in 0.2–0.5 s instead of 3–3.6 s); not on every event, which comes 4 times a second. *Left:* the fallback with no
    `apiKey` (a farm no longer listed, a pinned `LOL_ENDPOINT`), which needs main to hand the password over:
    [FARM_KEY_FALLBACK_PLAN](FARM_KEY_FALLBACK_PLAN.md), waiting for the owner;
  - ~~a notification click brings the window forward (D-C7);~~ **built night n° 24 (2026-12-02), released in v0.2.24:** main's
    `bringForward` (out of the taskbar, shown, focused; a second launch, the dock and the page window use it too),
    the preload's `appWindow.forward`, the chat's `windowDoor` in `projects/bridge.mjs`; the harness proves the old
    click left a minimized window where it was. The proposal's other half, `setAppUserModelId('com.llmonlan.client')`,
    is dropped: the installed shortcut's ID is `electron.app.LlmOnLan` (`Get-StartApps`), Electron's own, so setting
    another would part the toasts from it. HUMAN_TESTS A35 (the real toast);
  - a cached thread path (D-V1);
  - ~~the plural string (D-U2)~~ **done night n° 17 (2026-11-26):** *Bring over 1 remaining chat first* / *N remaining
    chats*, the strings' own `{one, other}` pair.
  - ~~Qwen3.8's 64k and 128k labels from 2026-11-24's runs with drafting (21, 11; review 2026-11-24 L7), in
    `measured-extra.json`, so the panel's *Measured …* sentence names today's flags;~~ **done night n° 17 (2026-11-26).**
  - ~~remove what no person reaches (review 2026-11-24 L3): the batch queue and its chip (`app.ask.queue`, `ui/queue.mjs`,
    `queue.*`), `projects/bridge.mjs` `explain()` and `projects.err_*`, `graph.wireCycle`, with the tests that only
    exercise them; or wire the batch where a plan wants it.~~ **Done night n° 24 (2026-12-02), released in v0.2.24:** the batch
    queue (no plan wants it), `explain()` with `projects.err_unknown`, and `cycle` with `graph.wireCycle`. The other
    `projects.err_*` stay: `normalise` says them when main's answer has no message (the review missed that path).
- ~~**Qwen3.8 above 32k** (review 2026-11-24 Q1)~~ *measured the same night: Automatic's 21 at 64k and 11 at 128k pass
  everyone deep, appended turns (review L5); nothing to build.*
- **The Computer (review 2026-12-03, [SESSION_REVIEW_2026-12-03](../reviews/SESSION_REVIEW_2026-12-03.md)):**
  - L3: a box that yields (busy, or the SVG tracer still starting) has the run bar say "the farm was busy with someone
    else"; its own sentence (`parts.traceErrWarming`, the Sound box's) is recorded in `report.yieldedBy.message` and
    shown nowhere. Show the yielding box's sentence in the run bar (`computer/runbar.mjs` `outcomeOf`); **built night
    n° 25 (2026-12-03), released in v0.2.25:** "Paused: <the box's sentence>", the generic line only for a yield with none;
  - L4: Stop waits for a box whose request ignores the signal: Fetch up to 15 s (`io.ts` `FETCH_TIMEOUT_MS`), a Home
    read 8 s, a Send 5 s (the runner awaits each part, `graph/runner.mjs:911`; a probe ended 1,450 ms after Stop on a
    1.5 s part). The way chosen: [COMPUTER_STOP_PLAN](COMPUTER_STOP_PLAN.md) (night n° 25): the runner races a part
    against the abort; nothing changes in main. **S**. **Built the same night, released in v0.2.25** (a 100 ms grace keeps an
    answer that lands with Stop; the runner test; the whole unit suite and harness).
- **LOL Vibe, a paste of text with a picture** (review 2026-12-03 question 7): in a chat tied to a project, a paste
  that carries text and a picture keeps only the picture (`ui/project-panel.mjs:204-209`; proved on the code path).
  First check that Word or Excel does that (a two-minute human test), then let a paste with `text/plain` keep its text.
  **Built by day 2026-12-03** (`0789993`, from the owner's A37 run: a Google Sheet's picture came only inside the
  paste's HTML): pictures in the HTML taken, the text kept beside them, Office's drawing of the text dropped
  (`projects/handover.mjs` `pasteParts`); unit tests and the harness (`k24-ide` step 2b, 430/430). A37's re-run on
  `0.2.24+day1203b` is the owner's.
- **Test hygiene:**
  - ~~`sidecar/.venv` made again at the pin (review 2026-11-24 L2)~~ *done 2026-11-25 at the owner's yes (night n° 16):
    deleted and made again with `sidecar/README.md`'s two commands, `open-webui 0.13.3` read back from the venv;*
  - retire the old chat-scope gate;
  - ~~lint rule 10 (one door to main) misses `(window).lol`: `render/page-panel.mjs:46` and `chat/page-window.mjs:13`
    reach the preload that way. Route both through `projects/bridge.mjs` and plant `(window).lol` in the lint's own
    check (found night n° 24, 2026-12-02);~~ **done the same night:** `bridge.mjs` `pageWindowDoor()`, the pattern and
    its plant (DEVLOG 02:46);
  - `npm test` runs the chat suites;
  - ~~vllm-lifecycle's stopped-503 assertions follow the new code (needs WSL);~~ *they do: the whole suite passed
    184/184 on 2026-11-27, 2026-11-29 and night n° 23 (2026-12-01), its `…a chat gets 503 "stopped"` checks included;*
  - ~~the CRLF fixture~~ *done night n° 23 (2026-12-01): `test/unit.js` reads `app.js` with LF endings before cutting
    a function out, and a check runs it on a CRLF copy (mutation-checked).*
- ~~**Split DEVLOG.md** at 2026-10-01 into the archive.~~ *Done 2026-11-13: [archive/DEVLOG_2026-06_to_09.md](../archive/DEVLOG_2026-06_to_09.md).*
- **The main-process tests on the Node the apps run** ([ELECTRON_NODE_TESTS_PLAN](ELECTRON_NODE_TESTS_PLAN.md),
  **approved by the owner 2026-12-02**, summary n° 24 question 3): the suites run on the machine's `node` (26.13 here,
  25.2.1 on the Spark), the apps on Electron 45's 24.22.3; two tests already answered differently. The farm suite
  passes on the Farm app's Node; the client's unit suite fails 11 `studio` tests there (their stand-in agent runs on
  `process.execPath`). **S**, tests only. **Built night n° 25 (2026-12-03):** `farm` `npm test` and `shell` `npm run
  test:chat` run on their app's Electron Node (24.22.3 on 45.5.0) through `test/on-electron.js`, the studio tests'
  agent on the launcher's own Node; farm 314 passed, client 2,032 passed, 0 failed. The Spark's Claude runs them the
  same way (step 3): not done, it needs the owner to ask it.
- **"Share on the LAN" no longer serves `refs/`** (review 2026-12-03 M2; the owner's "2 yes", 2026-12-03 10:08; built
  the same day by day, `60c59c44`, released in v0.2.25). The share's listener refuses `refs/`, judged on the real path; the local Preview
  keeps it; `privacy.md` says what the share serves. Not built, because it was not asked: a page that shows one of
  those pictures getting a copy beside it (such a picture shows on this computer only).
- **`privacy.md` says what the code already sent** (review 2026-12-03 M3; the owner's "5 yes"; written the same day
  by day): web search's seven public engines, asked from the farm's address in a chat whose person turned web search
  on; a Computer Classify box's items to the farm; the heartbeat's random id. Docs only.

## 4. Waiting on the owner

- **The LAN share serves `.gitignore`, and privacy.md says it never serves hidden files** (found 2026-12-27, night
  n° 47; the default of 2026-12-28 left privacy.md unchanged): `projectsPath.ts`'s path check refuses every dot name
  but `.gitignore`, and `shell/test/chat/unit/studio.test.mjs` pins it (status 200). privacy.md (the LAN share's
  line) says *"never its hidden files and folders (`.git`, `.env`)"*. Either (a) privacy.md says *"except
  `.gitignore`"*, or (b) the share refuses `.gitignore` too, a small client change after v0.2.32. **The owner's**
  (privacy.md is the owner's file), then **S**. Client.
- **The Farm app's Ollama and Python downloads are unpacked with no checksum** (found 2026-12-25, night n° 46, beside
  the client's L8): `farm-app/src/main/runtimeManager.ts` `fetchAndExtract` downloads the pinned
  `ollama-windows-amd64.zip` (and the other platforms' archives) and python-build-standalone's archive from their
  GitHub releases, then `extractArchive` unpacks and runs them, with no sum compared. Basalt's setup already pins each
  archive's bytes and sha256 (`farm/src/basaltSetup.js`).
  - The fix proposed: the same, a sha256 per pinned file in `RUNTIME_PINS`, compared before `extractArchive`. A pin
    bump then writes the new sums; GitHub's API gives each asset's `digest` to read them from.
  - Not a review finding and no bug reproduced, so not approved work. **The owner's yes**, then **S**. Farm app, after
    farm-v0.0.71.
- **[COMFYQ_HANDOVER_PLAN](COMFYQ_HANDOVER_PLAN.md): Open WebUI's ComfyQ tool handed over to ComfyQ's own MCP server**
  (written 2026-12-24, night n° 45: ComfyQ's MCP answers on all four machines,
  [COMFYQ_MCP_2026-12-24](../research/COMFYQ_MCP_2026-12-24.md)). Its two questions: the name on ComfyQ's queue
  (*LlmOnLan* or the person's), and when. **S** a step. Client, privacy.md.
- **[COMFYQ_FOLLOW_PLAN](COMFYQ_FOLLOW_PLAN.md): LOL Vibe's Generate keeps following a job after the app restarts**
  (review 2026-12-24 L4's rest, written 2026-12-24): today the reply freezes on *Waiting* at a restart. **S**. Client.
- **The farm's half of review 2026-12-24 M1's lockout:** `comfyq.js` `makeGenerate` `busy` counts a job until its
  state says it ended or an hour passed, so a client whose cancel the farm could not pass on (the ComfyQ machine timed
  out) is refused its next booking for that hour. Whether a refused cancel frees the address (the one-job rule bending
  for that job) is **the owner's**, then **S**. Farm.
- **Empty *New chat* rows stay in LOL Vibe's list** (review 2026-12-24 Q1): `controller.mjs` `newThread` writes the
  chat at once, so each *New chat* left unused stays (three after a morning's clicks, 2026-12-23). Whether a chat with
  no message is dropped when the person leaves it is **the owner's**, then a plan.
- **HyperFlare's many-people mode, with NVIDIA's Qwen4 core for one RTX PRO 6000** (the owner's yes of 2026-12-22 for
  the download and the measure, its many-people mode first): downloaded 2026-12-23 into night n° 44's scratch folder
  (about 35 GB) with `flare` v0.7.9 (the native run needs the Windows copy in `scratchpad/d1223/hyperflare`, which a
  reboot or a clean-up can clear: then a 50-minute download again); read offline ([TOOL_UPDATES_2026-12-23](../research/TOOL_UPDATES_2026-12-23.md)):
  the resident deployment `gb202-tp1` serves **32 people at once** (1M window, DFlash2), the offloading one 4. Not
  run: HyperFlare does not qualify many requests at once on Windows (its own `docs/windows.md`), so the measure is in
  WSL; and 32 people beside the live farm's Basalt is a load test while it serves, on a shared card. **Ready to run:**
  the core checked file by file against the Hub (27 files, 35.43 GB; a copy in WSL too, which cannot load it);
  its consent read: NVIDIA
  Corporation, verified through huggingface.co/nvidia, licence apache-2.0, signing key `52e4c188…`. **Not run:** at
  02:57 Claude Code's auto mode refused to close the Farm app (the every-night start/stop rule notwithstanding), so the
  card never came free. **A one-person smoke beside the live farm** (the card bounded at 28 GB): in WSL `flare` cannot
  load this core here (*"host CUDA address collision"*, twice); natively on Windows the offloading deployment loaded
  and its start timed out (*"startup tuning graph completion deadline expired"*), with Basalt on the same card (not
  attributed); the resident 32-person deployment
  (about 33 GiB) not tried beside the farm. **Needs:** the live farm stopped for about an hour, at a time the owner
  chooses. Then, natively on Windows: the resident `gb202-tp1` loads and starts, or not; 1 and 30 people on 8k
  conversations (Basalt's row: p95 2.1 s, p10 53.9), every reply checked whole (HyperFlare's own unqualified case is
  replies ending early), a picture, tool calls. Or a Spark with the `gb10` core, on native Linux. **Decided
  (2026-12-23 08:59, DECISIONS):** the owner closes the Farm app before the night session of 2026-12-27 and says so in
  the chat; that night runs it.
- **Twinmotion's MCP server as a tool in Open WebUI, like Blender** ([TWINMOTION_MCP_PLAN](TWINMOTION_MCP_PLAN.md)):
  **approved 2026-12-23 12:04, built the same day**; **checked with the owner's real Twinmotion 2026 (MCP 5.8.4) on
  2026-12-23 15:05** (statistics read, time set, its capture shown in the answer: HUMAN_TESTS ▸ Done, T15). Left: a
  release.
- **The Unreal Editor's MCP server as a tool, the same way** ([UNREAL_MCP_PLAN](UNREAL_MCP_PLAN.md)): **approved
  2026-12-23 12:33 with its privacy.md line, the switch built the same day**; **checked with the owner's UE 5.9 project on
  2026-12-23 15:08** (Qwen4 through its meta-tools: the actors listed, a point light added). **Step 4, screenshots:** the
  viewport picture comes back, the model sees it, but Open WebUI shows it only inside the collapsed *Explored* group
  when the model makes its calls back to back (as ComfyQ's picture did). **Needs:** the owner's word on whether that is
  enough; we cannot add a line to another server's results as we did for ComfyQ.
- **The ComfyQ tool's picture, shown once** (2026-12-23): Open WebUI shows a tool's image in a *View Result* block, or
  folds it into a collapsed *Explored* group, depending on whether the model wrote a sentence between its calls; with the
  Markdown line added the same day, a picture shows twice in the first case. Dropping the image item shows it once but
  the model no longer sees it. **Needs:** the owner's choice.
- **A *Restart Basalt* button for the model that runs** (found 2026-12-23 on spark-59f9): after *Update Basalt*,
  nothing in the panel starts Basalt from the new release for the model it serves (its Serve answers *already
  serves*; Apply waits for a change). The panel now says so and names what does (Serve on another model, an Applied
  change, the farm's next start: farm `c595dca8`). A button that restarts Basalt on the new release (Basalt's restart,
  a minute or two, people told it is starting) is a new control: **needs the owner's yes**, then a plan.
- **A picture made through Open WebUI's ComfyQ tool is hidden in the collapsed tool block** (found 2026-12-23 with the
  owner's Flux 3 Klein on AN-RTX4090): `get_result` returns a picture as the tool's image content, so the model sees
  it, and Open WebUI files it under the call (*Explored …*), drawn only when that block is opened; the tool's text says
  *shown in the chat*. A video already gets a link the model puts in its answer. **The fix proposed:** also keep a
  picture in the data folder and give its signed link as a Markdown image the model puts in its answer (the video's
  path; to check: Open WebUI draws a Markdown image from the client's listener). **Needs the owner:** it changes the
  tool's design while the owner's own ComfyQ MCP is coming.
- **A farm that restarts moves its clients twice** (seen 2026-12-23: the PRO 6000's farm closed for an update at 09:12;
  the owner's client moved to spark-59f9 at 09:13:27 and back at 09:14:15, each move an Open WebUI restart of 10 to
  27 s). Automatic (least busy) as designed. Whether a client should wait a few minutes before moving back, or before
  leaving a farm that says it is restarting, is a design question: **the owner's**, then a plan.
- **Open WebUI answers its API to a request whose `Host` is another site's** (review 2026-12-21 M4; measured on the
  released 0.14.0 and on 0.14.3: the security releases do not change it). With no login, a page the browser takes
  for Open WebUI's own origin is the one local user. The browser's own guard and the port stand in the way today;
  the client's own servers check `Host`, Open WebUI does not and is not ours to change. Two directions for a plan,
  neither tested: Open WebUI with its login on and the client signing its own window in by a header only it sends
  (an env setting of Open WebUI's and a header added by Electron; the existing user and chats must be kept), or, less,
  a port chosen per install. **The owner, 2026-12-21: a plan may be written, with no sign-in** (*"I dont really
  want a signin, we don't really need one the way we work"*): the first direction is out; the plan (section 1,
  item 00000) may propose the port, or nothing. **S** in that plan.
- **`privacy.md` line 98 says *Not checked yet*** for Basalt's outward connections, looked at once on 2026-12-16
  (review 2026-12-21 L7). Proposed: *Looked at once (2026-12-16): one socket on 127.0.0.1, none outward; not watched
  over time.* The file is the owner's to reword.
- **Open WebUI 0.14.1 to 0.14.3 are security releases, and 0.14.2 moves the browser's token out of our reach**
  (found 2026-12-20, [TOOL_UPDATES](../research/TOOL_UPDATES_2026-12-20.md); the pin is 0.14.0). Each release's notes
  say it holds security fixes not yet listed. 0.14.2's say browser tokens now live in HTTP-only cookies and that a
  browser sign-in no longer returns a token; `shell/renderer/app.js` reads `localStorage.token` in the webview in five
  places (the wait before the webview shows, the check, the three user-settings writes). **Measured on 0.14.3 the
  same day** (a sidecar built in scratch, the release check on it; TOOL_UPDATES' last section): the page has no
  `localStorage.token`, the released client stays on *Finishing sign-in to Open WebUI* (3 min 40 s watched; **watched
  again on 2026-12-21**, TOOL_UPDATES of that day: the wait does end, after many minutes, because its timers run in
  the hidden page and Chromium slows them, eight 250 ms timers in 106 s; after it the window shows a working
  0.14.3, a chat answered, the three settings writes not done), the
  release check's own sign-in gets 403 without an `Origin` and no token with one; the check and the three settings
  calls answer 200 from the page with the cookie alone. So the bump needs a change in our shell (send no token; the
  release check's sign-in), which by the prime directive is the owner's to approve: asked in the summary of
  2026-12-20. The cookie-only form answers on 0.14.0 as well (measured 13:13: 0.14.0 already sets the cookie).
  **The owner's yes to the plan, 2026-12-21, with no sign-in for people** (section 1, item 00000):
  a short plan first (what replaces the wait for the token; the three writes; the release check's sign-in;
  folders migrate one way), then the bump with both release checks. **S** plan, **S–M** build. The
  client shell.
- **Muse Glimmer 1.5 on a farm** (2026-12-20, [the coding lab's report](../research/CODING_LAB_REPORT_2026-12-20.md)):
  the lab's strongest coder of the three class models. Three roads: Basalt (measured: the fastest; the farm's setup
  knows one pack), Ollama (its library has `muse-glimmer-1.5`, which v0.40.25 adds; the Farm app pins v0.40.21; not
  measured), llama.cpp (measured on b13507; the farm pins b13368). First the owner's read of its usage policy (*"not
  intended for individuals under the age of 18"*). CODING_LAB_PLAN step 7.
- **[VIBE_RUN_PLAN](VIBE_RUN_PLAN.md): LOL Vibe's agent runs what it writes** (2026-12-20; the owner, 2026-12-19
  20:48: *"maybe we should add this possibility"*). Measured in the coding lab: the same model through LOL Vibe's
  agent (which runs nothing) and through Claude Code (which may run `node`): Muse Glimmer 1.5 15/18 against 18/18 on
  the lab tier, Mistral 5 Nano 17/18 against 18/18, Qwen4 14/18 against 17/18, and on the two-file projects Qwen4
  1/6 against 5/6. Proposed: a measured sandbox review first (IDE_PLAN §5 C's condition), then a `run` tool for one
  program in the project's folder, no network, off by default. Three questions; the third is now whether the docs
  should say how to point a coding tool at a farm, which a farm as released already serves (measured through
  spark-59f9's gate, 2026-12-20). **S** then **M**. LOL Vibe.
- **[BASALT_SETTINGS_PLAN](BASALT_SETTINGS_PLAN.md): Basalt's window (to 1M), seats and pictures from the panel**
  (2026-12-16, n° 36, from the owner's 21:17 direction). Today they are set in the config file only, and the panel
  refuses a change for an external engine. **S–M**, farm only; LOL Vibe's and the agent's 256k stay a client question.
- **A looping sketch's guest process spins a core for about 12 s** (night n° 31, measured: the frame is torn down at
  once, its process goes on until Chromium ends it). Pre-existing; a laptop's fan for 12 s per loop. Whether to end
  it sooner (main knows the frame's process) is a question, not a plan yet. The Computer's sandbox.
- **[DSH_02_PLAN](DSH_02_PLAN.md): the coding agent from dsh 0.1.7-rc.2 to 0.2.2-rc.5** (2026-12-05). The SDK, the
  provider and the file tools are compatible; the fence's hooks plugin must be installed by its own name; 20 new
  plugins are on by default, among them **`working_directory`, whose `cd` would move the fence's root out of the
  project** (off, and `projectDir` named); a test that the patch turns off every new id. Recommended: wait for 0.2.2's
  release, then one session. **S–M**. LOL Vibe.
- **The class rehearsal cleans up after itself** (night n° 26): each run leaves its `lol-rehearsal-*` folder in
  `%TEMP%` (666 MB on 2026-12-04: two farms' copies, two clients' data), one a night, which the owner's `%TEMP%` sweep
  then meets. Removing it at the end (a `--keep` to inspect) has to unlink the client's `sidecar` junction first
  (`test/rehearsal/run.js:298`, `mklink /J` to the released sidecar outside the folder) and prove the sidecar survives.
  **S**. Client tests. Until then, the summary names the night's folder.
- **The farm panel in the Farm app's Light theme** (review 2026-12-03, pass 3 by night n° 26, L15): the panel
  (`farm/src/admin/index.html`) has one theme, dark; the Farm app's frame has Light and Dark, so in Light a dark panel
  sits in a light frame. A light palette for the panel, following the app's setting (and a browser's), is new work.
  **S–M**. Farm and Farm app. The owner's call.
- **A saved llama.cpp list gets the built-ins a version adds** (the same pass, L17): a list saved by an Add or a
  Remove never gets one (Bonsai, night n° 18, is missing from it). vLLM's list does, with `vllm.removed`; the same for
  llama.cpp is a new key in a strict schema, which an older Farm app refuses. **S**. Farm.
- **One name for document reading** (the same pass, L16): the panel's Plugins row says *Document OCR*, its Presets
  *Document reading (OCR)*, Access and the vLLM section *document reading*; the client's strings say *Document OCR*.
  One name in both apps (and their tests). **S**.
- **Files of various types in a project chat, clearly** ([FILES_IN_PROJECT_CHAT_PLAN](FILES_IN_PROJECT_CHAT_PLAN.md),
  2026-12-03, from the owner's A37 run): text files saved as they are; PDF, Word, PowerPoint and Excel read as text by
  the farm's extractor (the Document box's door) into `refs/`; an **Attach** button; the chat saying what it takes.
  **M**. A `privacy.md` line (a document's bytes to the farm's extraction from LOL Vibe): the owner's yes first.
- **A lighter reader for scanned pages: IBM's granite-vision-5.0-4b** ([MODELS_2026-12-03](../research/MODELS_2026-12-03.md)):
  4.0 B, Apache-2.0, built for documents, charts and tables, French among its languages, a GGUF from IBM since
  2026-12-01. Measured against gemma4:12b (~8 GB) on the spike's OCR check, if our llama.cpp or Ollama loads it (not
  checked). A download of a few GB: the owner's yes for the trial. **A second candidate** ([MODELS_2026-12-04](../research/MODELS_2026-12-04.md)):
  IBM's **Granite Docling V2** (2.68 B, and a 0.58 B sibling, Apache-2.0), a page to Markdown by its own markup and
  `docling-core`, vLLM-ready, French not named among its languages; a new path in document reading if it wins.
- **A picture redrawn as an editable SVG** ([SVG_TRACE_PLAN](SVG_TRACE_PLAN.md), 2026-12-02, from the owner's
  question about Baidu's Unlimited-SVG): 3.3 B parameters (0.5 B active), MIT, served by the farm's own vLLM 0.33.
  It traces a picture; it does not draw from a description. Its home: a **Trace** box in the Computer; Open WebUI
  only as a second step, with nothing changed in Open WebUI. Step 0 is a trial on the PRO 6000 (a 6.7 GB download,
  outside the farm's memory reserves); then **M**. **Step 0 approved and done 2026-12-02** (by day, beside the farm with
  no clients, in its safety margin): no remote code runs; a chart, a diagram, a map, a plan or a worksheet in 1.3–2.6 s,
  good with small faults; temperature 0 by default; about 10 GiB (on this farm Qwen3.6's pool 50 → 40 GiB, the seats
  stay 48). The home: the Computer. Steps 1–4
  (**M**) **approved 15:59 and built the same day** (on `main`, not released; HUMAN_TESTS A36); a whole run on the PRO
  6000 passed 2026-12-03 (DEVLOG). A36 is the owner's.
- **The pictures of Unreal, Godot and Figma** ([CREATIVE_APPS_MCP_PLAN](CREATIVE_APPS_MCP_PLAN.md) § Privacy): its
  `privacy.md` line. Until the owner says yes, those apps' picture tools stay filtered and Unreal stays hidden.

- **LOL Vibe: DOM inspection, fonts and design variations** ([VIBE_ANNOTATE_PLAN](VIBE_ANNOTATE_PLAN.md) steps 3–4,
  the owner's ideas from Google AI Studio). The plan's steps 1–2 are approved (2 ▸ *First after the release*). Step 3
  (the same on a plain chat's page) and step 4 (a plan of its own) are asked once Annotate is in people's hands.
- **A farm's bundled CPython moved to a newer 3.12, its venvs rebuilt** ([CPYTHON_BUMP_PLAN](CPYTHON_BUMP_PLAN.md), night n° 18, proposed): for the PRO 6000's CPython 3.12.14 and its expat 2.8.3, which RUNTIME_UPDATE cannot reach; a button in the Farm app's window, the venvs rebuilt through their install signatures, the old ones kept until a start works. **M**. **Not before** a python-build-standalone release carries a 3.12.x with expat 2.11.0 on Windows (none yet: python/cpython#162493); then the owner's question.
**The ones that unblock the most:**
- **[AGENT_FIRST_STEP_PLAN](AGENT_FIRST_STEP_PLAN.md)** (night n° 13, proposed): Gemma 4 26B on Ollama ends 1 coding
  task in 30 with a thought and nothing else (3 of 90, both Ollama versions); LlmOnLan would ask it once, in the same
  reply, to go on. **S**. Until then the reply says nothing was done (built tonight as a reproduced bug).
- **[AGENT_LOOP_PLAN](AGENT_LOOP_PLAN.md)** (night n° 13, proposed): Gemma 4 26B on vLLM ran 4 coding tasks of 30 past
  300 s in one reply (up to 1,143 s and 407 steps), holding the student's seat. Replayed on 120 logs, the Agent box's
  rule would stop 16 passing tasks; stopping at the fifth identical failure stops 1 passing and 3 failing. **S**.
0. **Client v0.2.19** with [OWUI_START_PLAN](OWUI_START_PLAN.md) (built 2026-11-17 on `main`, approved by the owner):
   your go to push `main` and tag it, then HUMAN_TESTS A28 on the release. `main` now also carries the Agent box's
   loop stop (Next 13, night n° 9; unit tests and the harness, not in A28) and
   [OWUI_REPAIR_PLAN](OWUI_REPAIR_PLAN.md)'s repair button (approved and built 2026-11-18; A28 step 7). Owner
   2026-11-18: go for v0.2.19 once the repair button is in. **Released 2026-11-18** (CI green); A28 is what waits on you.
1. **The next release and the ★ list** (Now 1–2), and which build tests today's fixes: a local build or a pre-release
   tag. *Owner, 2026-11-14: full release tags at the end of Monday's session (n° 6), tested on Monday.*
2. **A quiet hour on the PRO 6000** (Now 3, then Next 1).
3. **May vLLM's own model read documents** instead of a second gemma4:12b? It frees 9 GB, about 14 % more room for
   conversations (multi-user decision 6). **M**.
4. **CI minutes for the tests** (Next 4).
5. **CLAUDE.md:**
   - ~~cut it to about 350 lines~~ done 2026-11-12: 172 lines, the detail moved verbatim to
     [../context/](../context/). Still to do: check each module against the code (the first reviews' job);
   - change it only when a rule, the contract, a port or the map changes;
   - reword invariant #4 to the calls the contract table lists (it says "admin REST API", which the app never uses).
6. **Should Open WebUI chats think by default?** (night n° 10, [CLASS_REHEARSAL_PLAN](CLASS_REHEARSAL_PLAN.md) ▸
   step 3.) The slowness with ten is the thinking. Qwen3.6 thinks 1,000–2,000 words before an answer's first word.
   Half the people wait 11–18 s at 10 at once and 18–22 s at 20, against 0.2–0.3 s with thinking off; with thinking
   off each person also gets 101 words a second instead of 78 at 20. Ways it could go, each a plan first:
   - **off by default for Open WebUI's chats, from env alone:** Open WebUI 0.13.3 reads `DEFAULT_MODEL_PARAMS`
     (`config.py:1727`) as every chat's base parameters, and deep-merges its `custom_params` into the request
     (`utils/payload.py:108-134`). So `{"custom_params":{"chat_template_kwargs":{"enable_thinking":false}}}` would
     do it, with no REST call. A chat's own parameters still win (`main.py:1201-1216`), so a person can turn thinking
     back on in Chat Controls, though only as a custom parameter. LOL Vibe and the Computer ask the farm directly and
     are not touched. The contract table would list the new env. *Read in the code, not run:* the contract found
     that `DEFAULT_MODEL_PARAMS.system` never reaches a farm model's messages, so the plan checks first that
     `custom_params` does;
   - a farm-side default on `assistant` (LiteLLM). This would also stop the thinking of the Computer's thinking
     boxes and LOL Vibe's agent (`ask.mjs`: `think: true` sends nothing, the model's own default);
   - a second model name that thinks;
   - leave it, and say in the help what the *Thinking* fold is.

   Quality: the spike's 28-item check on Qwen3.6 (PRO 6000) scored 27/28 with thinking (77k tokens) and 28/28 without
   (12k; `build_catalog.py`, Qwen3.6's `spike_quality`). Not measured: a class's own kind of questions.
7. ~~**Qwen3.8's recurrent state in fp16?**~~ *Answered: step 1 passed 2026-11-20 and the owner confirmed steps 2–4
   the same day, 12:46 (now in *1. Now*).* (2026-11-19, learnt from HyperQwen's batch mode;
   [research](../research/2026-11-19-codeaf-hyperqwen.md) ▸ *HyperQwen's batch mode*.) One stock vLLM flag,
   `--mamba-ssm-cache-dtype float16`, on the built-in Qwen3.8 entry: 30 people 93 → 124 tok/s each, seats at 32k
   22 → 30, 28/28 and the same answers (210 samples). **The plan is written** (the owner's yes, 2026-11-19):
   [QWEN38_FP16_STATE_PLAN](QWEN38_FP16_STATE_PLAN.md). **Its step 1 is a measurement any session may run:** 30
   people ~30k deep, a long-text check, people at once like for like with today's label, and seats from stock vLLM's
   own line. **Steps 2–4 (the flag, `facts()`, J19 again) wait for the plan's approval.** Not Qwen3.6: there it fails
   30 people ~50k deep (twice), cause not found.

**Choices to make, one line each:**
- **The farm:**
  - ~~may a session serve **Nemotron 3.5 Super VL** with `--trust-remote-code` in the trial vLLM?~~ *Yes, once (owner
    2026-11-13), after the class of 17 November ([the class's plan](CLASS_TEST_2026-11-17.md), night n° 7);*
  - ~~an OCR upload cap of 100 MB~~ *200 pages and 100 MB (owner 2026-11-13), built (Next 2);*
  - FSV-2's progress, (a) or (b);
  - the panel's text for an Ollama the farm did not start (FSV-7);
  - a panel change after a terminal pick writes the picked list whole (FEN-2): fix it, or leave it;
  - CLI farms whose file says `vllm.version 0.30.0` (FEN-3): follow the farm, or a README line;
  - a preset also sets "Free an idle seat after";
  - Ollama's people at once applied without a restart;
  - speech to text on by default on NVIDIA, Qwen3-Omni as the transcriber, and vLLM on a 16 GB card (DEVLOG
    2026-10-10).
- **The client:**
  - ~~**the Computer waits while LOL Vibe answers** (one request at a time per laptop, `net/governor.mjs`): keep it, or
    let the Computer run beside a chat when the farm reports spare places~~ *Keep the rule, for now (owner
    2026-11-16, FIELD_NOTES). The middle way, if asked again: a second lane only when the farm reports spare places,
    the person's chat still first; a plan and a measure of 30 laptops × 2 before code;*
  - Open WebUI's terminal links now open nothing (xterm's blank window): accept it, or allow a blank window;
  - refuse the bus's WebSocket port 8893 in Fetch/Send;
  - LOL Vibe's wait sentence while vLLM starts;
  - LOL Vibe's old discussion items (D-C6 screen capture, D-C8 mailto, D-F7 OCR progress, D-F8 a farm page fetch,
    D-O1 *Continue in Open WebUI* as a file, D-O3, D-U1, D-U6, D-S1).
- **The Computer:**
  - *found 2026-11-12, not reproduced since:* **the Computer's sandbox failed to start in the harness** on the evening
    of 12 November, with *The sandbox could not start, so nothing was run*, each just past its 3,000 ms boot limit
    (`sandbox/protocol.mjs` `TIMEOUTS.boot`): `--phase k` 175/217 then 174/217, every sandbox scenario from the first one
    on; the 500x200 scenario failed alone while another harness ran beside it. **At 22:15 the same day, the same tree:**
    `--phase k` 216/217 (every sandbox scenario passed; `k3-control-branches` timed out once and passed alone), and the
    500x200 scenario alone passed in 863 ms. **The mechanism first written here was wrong:** a failed boot does not stay
    `disabled`; `destroyFrame` clears the frame, and every later `compute`/`run` calls `boot()` and builds a fresh one
    (`sandbox/host.mjs` `boot`), so each box waited its own 3 s. What made every boot slow that evening is not known (a
    large download ran both then and at 22:15; the GPU was full for one failed run and free for the other). **Watch:** if
    a harness run shows it again, note what else runs on the machine; if a real window shows it, the 3 s limit is the
    question (a slow school laptop);
  - which unbuilt plan items still matter: a Section that carries its boxes, wires in their kind's colour, lesson
    buttons on more errors, five lessons, seven templates, a Data/table box;
  - Converse phase 2: events out to devices, speech to text on the laptop, lesson 15, several voices, a bot that
    speaks first;
  - may a model set a Send box's network target, or is it person-only like the USB port;
  - may a calendar's descriptions go to a model;
  - real ids for the home templates.
- **The Studio and the IDE:**
  - the designer bench and the board bench: wanted, as skills or boxes, or dropped;
  - IDE §5 B *Open in the Computer*;
  - which agent-skills project.
- **ComfyQ:** booking jobs from the chat (images, video, audio). Build it, park it or drop it, now that the prompt
  tools shipped.
- **Licences:**
  - p5.js's LGPL relink, wired or recorded as open;
  - who checks Flint's licence with Recursive (its GGUF says flint-preview, its card Apache 2.0).
- **Shipping:**
  - installed Farm apps fetch new runtime pins, or new installs only;
  - pin python-build-standalone for the client's sidecar;
  - commit the spike's vLLM logs.
- **Housekeeping:**
  - only if F: needs the space: WSL's disk file there keeps the 106 GB the test models freed (2026-11-10) until it is
    compacted, which needs `wsl --shutdown` and so stops the farm's vLLM (a quiet hour);
  - `bench/quant-ladder`, not merged: a tag, or `docs/spike/quant-ladder/`.
- **The record:**
  - how vLLM got into `~/lol-vllm` on the PRO 6000 (decides J1);
  - which Farm app runs there now;
  - what your client's About shows (decides C3);
  - A9's 362.7 million;
  - whether B3–B5 and J12–J13 on llama.cpp are still wanted.
- **Kept as "later", or dropped:**
  - the laptop model study (4.3);
  - a laptop fallback for document search once Open WebUI can load EmbeddingGemma 2;
  - Home Assistant's live push;
  - the Art-Net network card on a laptop with several.

## 5. Parked or dropped

- **A project's page that reads an ESP32 directly over `ws://`** (LOLVIBE_SKILLS_PLAN question 6): **dropped**, the
  owner 2026-12-14 (*"2 no"*). Boards go through the Computer's boxes; not asked again.
- **From Open Artifacts** ([OPEN_ARTIFACTS_2026-12-09](../research/OPEN_ARTIFACTS_2026-12-09.md); the owner,
  2026-12-10 09:33): **a flash check on LOL Vibe pages, dropped** ("No"); **PowerPoint, Word or Excel files out of LOL
  Vibe or Open WebUI, parked** ("No maybe later": a new dependency or a large port; not asked again until the owner
  raises it). The third idea, a `slides` skill, is in [LOLVIBE_SKILLS_PLAN](LOLVIBE_SKILLS_PLAN.md), after `threejs`.

- **Qwen3.6's recurrent state in 16 bits** ([QWEN36_FP16_STATE_PLAN](QWEN36_FP16_STATE_PLAN.md)): declined by the owner
  2026-11-24. It held 64 people at 64k and 28 at 128k, for a quality gate of 272/280 against 279/280 (a coding item);
  Qwen3.6 stays at 32 bits.
- **Online documents** ([CLOUD_SOURCES_PLAN](CLOUD_SOURCES_PLAN.md)): the folder way, then the Microsoft 365 steps, all on
  hold until the school's administrators and IT give the green light (owner 2026-11-06). The plan keeps its decisions
  and its open questions, among them which formats `docs_save` may write and who administers Microsoft 365 (IT).
- **Several boxes behind one endpoint, and cache affinity:** parked until a second PRO-class card ("scale up, not
  out", 2026-10-04).
- **The small GPUs as farm capacity:** dropped 2026-10-04 (booked for 3D and VR).
- **Per-person identity:** dropped 2026-10-04; seats stay keyed by IP.
- **QVAC plugins, overflow, TLS:** cut 2026-10-04.
- **A gate that bypasses LiteLLM:** not built, 2026-10-05.
- **RAG, uploads and tools inside LOL Vibe (P3/P4):** replaced by the Studio vision, 2026-09-15.
- **Any new call into Open WebUI** (online documents included): dropped 2026-11-05. A layer in our app instead.
- **"Keep me signed in" and shared computers:** dropped 2026-11-05 (clients run on people's own computers).
- **The model may look on personal Google accounts:** not offered, 2026-11-05. The person is told why.
- **Flint on llama.cpp or Ollama for the coding agent:** not adopted (2026-10-23, 2026-11-02; ollama#19191).
