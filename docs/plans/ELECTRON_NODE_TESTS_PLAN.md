# ELECTRON_NODE_TESTS_PLAN: the main-process tests on the Node the apps run

**Status: approved by the owner, 2026-12-02** (summary n° 24, question 3: "3 yes"). Proposed night n° 24. Size **S**.
No product change. **Built night n° 25 (2026-12-03)**, steps 1 and 2 (the second option of step 1: the whole unit
suite moves, the studio tests' agent on the launcher's own Node, as the app runs it on one of its own); step 3, the
Spark's Claude, waits for the owner. DEVLOG 2026-12-03.

## Why

The suites run on whatever `node` the machine has: Node 26.13 on this computer, Node 25.2.1 on spark-59f9 (DEVLOG
2026-12-01 12:20). The apps do not: the client's main process and the farm under the Farm app run on their Electron's
own Node, **24.22.3** in Electron 45.5.0 (`release.md`). Two Node versions have already given two answers:

- the farm suite's legacy loose `assert.deepEqual` took `[null]` as equal to `['flint']` on Node 26.13 and 24.22.3,
  and the Spark failed that test on Node 25.2.1 (night n° 24 made the farm suite strict; the Spark's side is inferred
  from its report, not run here);
- `io.fetchText`'s windows-1252 test failed on the Spark's Node 25.2.1 (its report); the same bytes decode to
  *café €* on Node 26.13 and on Electron 45's Node 24.22.3 (run here, night n° 24). The shipped behaviour is right;
  the test said otherwise on a Node the app never runs.

A test of `build/main/*.js` says the most when it runs on the Node those files run on.

## What exists (run night n° 24, finished before 03:27)

- `ELECTRON_RUN_AS_NODE=1 farm-app/node_modules/electron/dist/electron.exe farm/test/run.js`: **308 passed**, the
  same as on Node 26.13.
- `ELECTRON_RUN_AS_NODE=1 shell/node_modules/electron/dist/electron.exe shell/test/chat-unit.js`: **2011 passed, 11
  failed**, every failure a `studio` test. They start their stand-in coding agent with `process.execPath`
  (`studio.test.mjs:243, 512, 552, 613, 677, 860`), which is `electron.exe` there: in the app the agent runs on its
  own Node (`studio.ts`, dsh's runtime), so on Electron's Node the test, not the code, is wrong.

## What would change

1. `shell/test/chat-unit.js`: `shell-main.test.mjs` (the compiled main modules) runs on the client's Electron Node,
   the rest stays where it is; or the studio tests take their runtime Node from `process.env.npm_node_execpath` /
   the system `node` instead of `process.execPath`, and the whole unit suite moves. One of the two, by the smaller
   diff.
2. `farm`: `npm test` runs `test/run.js` on the Farm app's Electron Node when `farm-app/node_modules` is there, and on
   `node` otherwise (a Spark checkout without the Farm app's modules).
3. The Spark's Claude runs both the same way, so a failure there means the same as here.

*Done when* both suites pass on Electron 45's Node on this computer, and the docs (`release.md`, the session skill's
test line) say which Node runs what.

## Question for the owner

1. **Run the main-process tests on Electron's Node, as above?** Recommended: yes, both steps. *Default if no answer:*
   nothing changes; the Spark's three client failures stay unexplained until their output is read.
