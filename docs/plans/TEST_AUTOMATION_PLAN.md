# TEST_AUTOMATION_PLAN: the sessions test the apps; the owner keeps a handful of tests

**Status: approved by the owner, 2026-12-04** (17:42, in the chat: "you should automate tests (unit test, test where
you actually use the apps, etc) and keep a very short number of human tests for me to do"). Step 1 done and step 2
started on 2026-12-05 (n° 27). A new
dependency, or a test hook in the apps' own code (a feed override in `shell/src/main/updater.ts`, Windows Sandbox,
which needs an administrator and a reboot), still needs the owner's yes for that step.

## Why

The old HUMAN_TESTS held 168 tests and 41 ★ never run by a person; the owner's time is the bottleneck. It is now
[HUMAN_TESTS](../HUMAN_TESTS.md), at most five open tests; the old list is
[archive/HUMAN_TESTS_2026-12-04.md](../archive/HUMAN_TESTS_2026-12-04.md).

## What exists (build on it; no new framework)

- Unit suites: `farm` (319, on the Farm app's Electron), `farm-app` (15 + 3), the client's `npm run test:chat` (2,036).
- The client driven for real: `shell/test/chat-harness` (a real Electron over CDP, 430 scenarios in 106 files, a
  scratch profile) against `shell/test/mock-farm.js`.
- The class rehearsal: `shell/test/rehearsal/run.js` (two scripted clients and a scratch farm with a real Ollama).
- The farm: `farm/test/vllm-lifecycle.js` (a fake vLLM), the skill `lol-scratch-farm` (a scratch farm, a scratch
  Ollama, trial vLLM roots beside production), `docs/spike/spike_bench.py`, `docs/spike/ide/run.js` (the coding
  agent's tasks).
- The Farm app's main code run outside Electron with a scratch `userData` (`electron` stubbed): the session scripts of
  2026-12-04 that ran the Ollama swap on real binaries (OLLAMA_UPDATE_PLAN ▸ *Built*), not yet in the repo.
- The farm panel through its API and a headless Edge (archive ▸ J22, run 2026-11-30).

## Steps

1. **Triage the archive (S). Done 2026-12-05** (n° 27): the table below. Each of the archive's 178 test headings
   once (its 168 tests of *Sessions at a glance*, the 4 measurements of its Part 3, Q4, Q5 step 3 and J12–J13 on
   llama.cpp, and the 6 done of its Part 4); three explorers read it by section, every *covered* name was checked against the list of real test names
   (the harness's `--list`, the farm, client and Farm app suites) and its substance read in the test. Where a suite
   covers part of a test, the row is *automate* or *human* for what is left.
2. **The harness against a real farm (M). Started 2026-12-05:** `node test/chat-harness/run.js --real-farm` runs the
   scenarios marked `needsFarm: 'real'` against a scratch farm already listening on the slot's ports (slot 0: its
   `proxy.port` 4009, its `beacon.httpPort` 41987, beacon off), and no other run includes them. The first set,
   `r1-real-farm.mjs`, 14 scenarios (a fan, A12, the Classify box, J21, a paste longer than the context, A3; added
   2026-12-14: the strip shows the farm's speed after a reply, OLLAMA_LOAD_SIGNALS_PLAN; added
   2026-12-07: *Read the news* with the farm's Laya, A8; a real model's three-file page in its Preview, A25 and A29;
   three templates to their end, A14's last line,
   added the same night; a scenario the farm cannot serve is skipped with its reason, `skipIf`), passes against Ollama 0.40.21 serving gemma4:12b with document reading on: a
   chat through the seat gate, Stop then the next answer, a picture painted in the Computer read by the model, a
   person's chat cutting a running program which finishes after (FIELD_NOTES 2026-11-16), Think all making the model
   think (A15, A26), a PDF read from its text layer and a scanned one read by the model. **What the harness cannot reach:** it is the chat-only client (LOL
   Vibe and the Computer) with a mock coding agent and no Open WebUI, so documents in Open WebUI (I1–I5) go to step 3,
   and the coding agent on a real model (A33, A34, G2) needs the packaged client (step 3) or a real dsh.
   Against vLLM on a trial root (2026-12-05, Gemma 4 12B beside production): 4 of the 6 pass; the PDF needs document
   reading on, and Think all a model that thinks by default (the scenario checks it first and says so). On a farm whose password is the harness's own, `r2-real-farm-keyed.mjs` (2):
   the gate refuses no password and a wrong one, the client says so and recovers (D13, G7). Next: step 3.
   **Whole on Qwen3.6, 2026-12-06** (night n° 28): a scratch farm whose `external` server is production's vLLM
   (`127.0.0.1:8100`, *operator-run: this farm routes to it, never restarts it*), its own gate, reader and Classify:
   `r1` **9 of 9** in 74 s, then with `proxy.masterKey` `harness-pw` `r2` **2 of 2** (DEVLOG). A way to run the real
   scenarios on production's model without stopping it.
   **The farm side by script, 2026-12-07** (night n° 29): `farm/test/nothing-kept.real.js` (`LOL_REAL=1`), a real
   `lol up` from a scratch folder with the fake Ollama as its engine, the real gate, LiteLLM, reader, document search
   and Classify. A word made up at run time goes through two chats, six uploads (one the client leaves half-way),
   document search and Classify, and ten uploads and ten searches at once; then every file written since the start
   (the scratch folder, `farm/`, the temp folder, `%APPDATA%`, `%LOCALAPPDATA%`, `~/.cache`) is searched for it, while
   the farm runs and after `lol down`, a planted copy proving the search finds it (I3, I7). It found document
   search's per-text log lines back in the log since llama.cpp b12774 (82 for 80 pieces): fixed, the same night.
   `farm/test/password.real.js` (`LOL_REAL=1`), the same farm stopped and started as an operator does: an open farm's
   plugin keys the same across a restart; a password from the panel and a restart, the keys only through
   `/lol/plugin-keys` for it, the reader refusing the old key; the same keyId across a restart, a new one with a new
   password (D14). And while an Apply bounces LiteLLM, the gate answers the right password only 200 or 502 (the
   client's *the farm is restarting*), a wrong one only 401 (D16's farm half). Both also pass on the Farm app's
   Electron as Node (`ELECTRON_RUN_AS_NODE=1 …/electron.exe test/…`), as the Farm app runs the farm.

3. **A release check a session runs before each tag (M). Started 2026-12-05:** `shell/test/release-check/run.js` (the
   packaged client, a sealed scratch profile, a scratch farm: Open WebUI ready, a chat in it and a PDF it hands to the
   farm's reader, a LOL Vibe answer, one coding-agent task (the runtime `build-runtime.mjs` built), a Computer run;
   `docs/context/release.md`). With `--farm2` (a second scratch farm), A28's steps 1–3: a farm chosen while Open WebUI
   makes its first start waits for it, then Open WebUI is ready on the farm chosen, and the client's own `owui.log` shows
   the first start ended (its restart on B is no first start); passed 2026-12-05 in 31 s, the five checks after it on B.
   Always, A28's steps 4–5: the app quits (its own relaunch) as soon as Open WebUI's first database appears, and the
   next start sets it aside in `interrupted-…` and is a first start again; `owui.log` holds no request line. And it
   clicks the chosen farm as the window opens, works in a folder with a tracing `h2.py` above it, and fails on anything
   written there (the two client bugs it found, DEVLOG 2026-12-05 04:56). The farm from the Farm app's own
   `resources/farm` as the second farm, on its Electron as Node: passed 2026-12-05 (the recipe in release.md). And
   A28 step 7: the client stopped, its database copied where the repair looks and set back one migration (since
   2026-12-10: back past the newest migration that makes a table, a column or an index; Open WebUI 0.14.0's newest
   only rewrites data), *keeps
   exiting* offers the repair, which moves the broken files to `broken-…` and puts the copy back: ready again in 35 s
   (passed 2026-12-05). **Step 3 done; A28 is left to a Mac.** Added 2026-12-07 (night n° 29), each passed on production's
   Qwen3.6 through a scratch farm: document search's adoption and MiniLM's path (I2, I5), `--farm3` for a farm without
   it and the other way round with Reindex (I4, I1), the coding agent's fence (G11 step 3), and `--key`, every phase
   through a farm's password and a relaunch (D4). The packaged client unpacked (`electron-builder --dir`)
   with a scratch profile, and the farm from the Farm app's own `resources/farm` on scratch ports: start, a chat, a
   document, one coding-agent task, a Computer graph, a farm switch while Open WebUI starts (A28). Its result goes in
   the release's DEVLOG entry, in place of a person's first look.
4. **The Farm app's paths with a scratch `userData` (M). Started 2026-12-05:** `farm-app/test/ollama-swap.real.js` (opt-in,
   real binaries: the Ollama swap over an older copy, the pinned zip served locally; a wrong zip fails it) and
   `farm-refresh.real.js` (K1's copy: an installed farm's code, read from its folder, refreshed with an unpacked build's
   `resources/farm` by the app's own `copyTree`; config, ids and venv kept, a second refresh replaces nothing, the CLI
   loads; and K2, a file held open with no sharing during the refresh: it alone fails, the rest arrive, the next
   refresh copies it; passed 2026-12-05 over farm-v0.0.59's install, 10 of 736 files new) and `window.real.js` (the
   unpacked app from a scratch profile over CDP: the welcome screen alone, its words against the installer's model, the
   Electron it pins, nothing started before its button, and its Check for updates (J20 step 3, N4); passed 2026-12-05).
   Left, each a download (the owner's yes): the Python swap served locally, LiteLLM's pip (J18), the first boot after a
   pin bump (J23; its boot path run on b13368 with the zips already on disk, 2026-12-18 night n° 38: the farm serves
   first, Document search unpacks the new build and comes up; the download itself not run); the wizard's phases (N1) and a set-up app's drawer (J20) need a machine that is no farm.
5. **vLLM on a trial root (M). Started 2026-12-05** beside production (Gemma 4 12B, a 3 GiB pool): Apply's dry runs,
   a change without restart and one with, Stop and Start through the API (J3, J17 but Update and Use this), the panel
   photographed serving (`docs/reviews/shots-2026-12-05/`). With the whole card the same night (the Farm app
   stopped and started again, 5 min 24 s): Qwen3.6, production's model, the real-farm scenarios 6 of 6 and the panel
   photographed serving (n° 26's walk). Left: J14, J19, J23 (J21 run 2026-12-18, night n° 38: the harness's
   `--real-farm` set on a scratch farm managing vLLM 0.33.0 on a trial root, the Classify box 5/5 by the farm's model).
6. **Updates from a local feed (S–M, needs the owner's yes for any hook).** The client's update from v(N−1) to vN, its
   kept tokens and Open WebUI's first start after it (C1, C2, A30), if electron-updater can be pointed at a local
   server without a change to the app; else a question.
7. **From then on:** each feature lands with its automated check; HUMAN_TESTS gets a test only for what no session can
   run (devices, other machines, a class, a person's judgement), written short.

## The triage (2026-12-05)

| Verdict | Tests |
|---|---|
| **covered** (16) | A24 (`k29-usage-a-reply-and-a-run-are-counted-and-no-words-reach-the-report`, `usage.test.mjs`); A26 (the Think all wire: `ask.test.mjs` *the think box*, `computer-s2`; passed 2026-11-16); J7 (farm: *seat gate: forwards only the routes the farm serves*); O4 (farm: *storage: the folder is the source of truth*, *a .gguf by path is used where it is*, *a model folder by path anywhere in its Linux*); Q1 (farm: *presets: the picks for an RTX PRO 6000 with vLLM*, *presets: the dry run lists exactly what changes*); Q6 (farm: *presets: a setting changed by hand after Apply marks the preset changed*); I3 and I7, the farm side (`farm/test/nothing-kept.real.js`, opt-in, a real farm: passed 2026-12-07; its engine is a fake, so production's vLLM was checked by hand the same night: a made-up word in two chats through a scratch farm routing to it, in no line of `~/lol-vllm/logs/vllm.log` nor of the Farm app's `farm.log`, DEVLOG); D14 (`farm/test/password.real.js`, the same way, passed 2026-12-07); D16 (its farm half in `password.real.js`; its client half, `farmSelect.ts` `passwordVerdict` and the check that only a refusal forgets a password, in `shell-main.test.mjs`); I2 (the release check on a farm with document search: the fresh folder takes the farm's model, MiniLM never written; passed 2026-12-07 on production's Qwen3.6); I4 (the release check's `--farm3`, a farm without document search: the notice, an upload fails, chat works; passed 2026-12-07); I5 (the release check on a farm without document search: no marker, the PDF answered; passed 2026-12-07); I1 (the release check's `--farm3` with document search after a farm without: the notice, the marker, Reindex, the French passage found in English after it and not before; passed 2026-12-07); D4 (the release check's `--key`: every phase through a farm's password, then a relaunch, one start, no restart; passed 2026-12-07); B2 (the release check's relaunch, every run: one start, no restart, ready again in 14.7 s; passed 2026-12-07) |
| **step 2**, the harness on a scratch farm (28) | A2, A3, A4, A7, A8, A9, A10, A11, A12, A14, A15, A16, A22, A25, A29; D3, D13, D17, F3; G2, G4, G5, G6, G7, G8, G10, G12, G13 |
| **step 3**, the packaged client and farm (20; K12's document half by script, below) | A1, A5 (its quit, kill and temporary-chat lines in the release check since 2026-12-07; the quit passing only after 3 s of streaming: a quit sooner keeps nothing, plans ▸ 1. Now), A27, A31; C2, C3, C4, C5, C7; D5, D11; G1, G3, G11 (its step 3, the fence on the default folder, in the release check since 2026-12-07; its step 2 needs a second drive); J6, J8; K4, K12 (its document half in `nothing-kept.real.js` since 2026-12-07: the reader turned off, then the farm stopped, mid-document, no `lolocr_*` left; its web search half since 2026-12-07 by day: twenty searches through the farm's SearXNG; it found two leaks, SearXNG's *HTTP Request failed* line in `farm.log` and its engine cache on disk in `%TEMP%`, both fixed, 38 of 38 twice), K13; Q3 |
| **step 4**, the Farm app with a scratch `userData` (19) | J5, J18, J20, J22, J23, J24; K1, K2, K3, K10, K11, K14, K16, K17; N1, N2, N3, N4; O5 |
| **step 5**, vLLM on a trial root (18) | A33, A34; J1, J2, J3, J9, J10, J14, J15, J17, J21; K8, K9, K15; P1; Q2, Q5, Q5 step 3 (the Q tests on a scratch farm with production's model, not on production) |
| **step 5 with the whole card**, a night's stop and start of the Farm app (2) | J16 (24 people at 128k; its steps 6–7 need a class; **its 64k step 5 run 2026-12-06** on production as it stands, no stop needed: 48 people pass), Q4 (Nemotron past 64 people) |
| **step 6**, the client's update from a local feed (1) | C1 |
| **human** (65) | A6, A13, A17, A18, A19, A20, A21, A23, A28, A30, A32, A35 (T2), A36 (T1), A37 (T3); B1, B3, B4, B5, B6; C6, C8; D1, D2, D6, D7, D8, D9, D10, D12, D15; E1–E4; F1, F2, F4–F11; G9, G14; H1–H4; J4, J19; K5, K6, K7, K18; L1–L4, L5 (T4); M1, M2; N5; O1b. Grouped by setup in HUMAN_TESTS ▸ *Later* |
| **done or dropped** (9) | Done: O1, O2, O3, J11, J12, J13 (the archive's *Tests of this list*). Dropped: J12 and J13 on llama.cpp (vLLM serves 5–10× the people on this card; done on vLLM), Q7 (putting production back: moot once the Q tests run on a scratch farm) |

**Run against real farms since 2026-12-05** (`r1-*`, `r2-*`, on Ollama and on vLLM with Qwen3.6): a chat through the seat
gate and Stop (A2), a person's chat cutting a running program (A11, FIELD_NOTES 2026-11-16), a fan (A12), Think all
(A15, A26), a picture read in the Computer (A10), J21's Classify box answered by the farm's vLLM, a PDF by its text
layer and by the reader's model, a farm with a password (D13, G7), and *Read the news* with the farm's Laya and model
(A8 but its panel step: Laya labelled 27 and 24 of the 30 stories in two runs, the model the rest, the code counted
all 30, no digit of the model's in the chart's words; 2026-12-07, Ollama gemma4:12b; r1 whole: 9 passed, A3 skipped
on Ollama), a real model's page in three files running in its Preview with its separate script (A25, A29: 4 of 4 on
gemma4:12b, and on Qwen3.6), and Research → problematic, Creative coding and Analyse a dataset (offline) to their
end (A14's last line; on Qwen3.6 69 s, 4 s and 19 s). r1 whole on production's Qwen3.6 through a scratch farm
(2026-12-07): 11 passed, the PDF skipped (no reader on that farm). Again 2026-12-14 with 14 scenarios: 11 passed, 3 skipped (Classify
and the reader off); the strip's check, which had passed on *0 tok/s*, now asks for the farm's speed (DEVLOG). **Found:** Qwen3.6's Creative coding sketch failed
on its own code in 3 of 13 first runs (a name never declared; the Preview says so with its line): DEVLOG.

## Not in this plan

Physical devices, Macs and Linux laptops, a class of laptops, reboots, the Spark's own updates, the owner's
judgement of a look: they stay in HUMAN_TESTS ▸ *Later*, one line each until their time comes.
