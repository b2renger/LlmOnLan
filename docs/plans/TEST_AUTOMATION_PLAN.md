# TEST_AUTOMATION_PLAN: the sessions test the apps; the owner keeps a handful of tests

**Status: approved by the owner, 2026-12-04** (17:42, in the chat: "you should automate tests (unit test, test where
you actually use the apps, etc) and keep a very short number of human tests for me to do"). Not started. A new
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

1. **Triage the archive (S).** One table in this plan: each test id → *covered* (a suite or the harness checks it:
   name it), *automate* (which step below), *human* (why no session can), or *drop* (the feature changed or the test
   is moot). The *human* ones feed HUMAN_TESTS ▸ *Later*.
2. **The harness against a real farm (M).** The same scenarios, run against a scratch farm (a scratch Ollama with a
   small vision model, the farm's real plugins) instead of the mock, where the mock hides behaviour: documents and
   document search (I1–I5), pictures to the coding agent (A33, A34), Blender's "what do you see?" (A31 step 4: Qwen3.6 sees pictures; the portable Blender rig of 2026-11-30), the Trace box (A36 without the panel switch),
   Plan first (G14), the Computer's runs (A10–A16).
3. **A release check a session runs before each tag (M).** The packaged client unpacked (`electron-builder --dir`)
   with a scratch profile, and the farm from the Farm app's own `resources/farm` on scratch ports: start, a chat, a
   document, one coding-agent task, a Computer graph, a farm switch while Open WebUI starts (A28). Its result goes in
   the release's DEVLOG entry, in place of a person's first look.
4. **The Farm app's paths with a scratch `userData` (M).** The session scripts named under *What exists* moved into `farm-app/test/`:
   an update over the previous release's files (K1, the held file of K2), the Python and Ollama swaps, LiteLLM's pip
   (J18), the update check (N4); the window over CDP for its wizard and its words (N1, J20).
5. **vLLM on a trial root (M).** The panel's vLLM jobs and switches through its API on a scratch farm whose
   `vllm.root` is a trial root (J14, J17, J19, J21, J23), never production's.
6. **Updates from a local feed (S–M, needs the owner's yes for any hook).** The client's update from v(N−1) to vN, its
   kept tokens and Open WebUI's first start after it (C1, C2, A30), if electron-updater can be pointed at a local
   server without a change to the app; else a question.
7. **From then on:** each feature lands with its automated check; HUMAN_TESTS gets a test only for what no session can
   run (devices, other machines, a class, a person's judgement), written short.

## Not in this plan

Physical devices, Macs and Linux laptops, a class of laptops, reboots, the Spark's own updates, the owner's
judgement of a look: they stay in HUMAN_TESTS ▸ *Later*, one line each until their time comes.
