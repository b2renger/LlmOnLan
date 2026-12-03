# LOL Vibe IDE (P5 v1) — build plan

> **Status (2026-11-05): built and released.** v1 (slices 1–6) in v0.2.3 (2026-09-29); Keep going until done, the
> schedule, Use the Computer (§6) and agent pages (§5 A) in v0.2.6 (2026-09-30). Still open, and kept in this plan:
> §3 item 7 (a project's own `.dsh/skills`; pruning old dsh session logs: built 2026-11-21, 30 days); §5 B's import button (Use the Computer, §6,
> already lets the agent build graphs in the Computer: the owner says whether the button is still wanted); §5 C
> (agents as programs: after a measured sandbox review and the owner's decision on a shell).

Owner, 2026-09-28: "yes start the build" (after the P5-0 spike passed — [research/p5-spike/RESULTS.md](../research/p5-spike/RESULTS.md));
qwen3.8 first, "it should adapt to several models, new models will appear"; git to the real GitHub, not a priority.
The target is [ECOSYSTEM_PLAN.md §4.3](../archive/plans/ECOSYSTEM_PLAN.md): a lightweight IDE in LOL Vibe, driven by DeepSeek Harness
(dsh) on the farm's models, no shell tool in the first cut, projects in `DATA_DIR/LOL Studio Projects/`.

## 1. What the probes settled (2026-09-28, 13:25–13:45, a private test farm on 127.0.0.1:4100)

| Question | Answer | So the IDE… |
|---|---|---|
| Can dsh run on Electron's own Node (`ELECTRON_RUN_AS_NODE`)? | **No.** Its native addon accepts Electron 43–45 only; the shell is on 42.5.1 (`node-addon-require-builtin unsupported … fingerprint`). | ships **its own Node** inside the dsh runtime, like the sidecar ships its own Python. dsh and Electron then upgrade independently. |
| Can the app write the profile before dsh's first start? | Yes: a fresh `DSH_HOME` with only `profiles/sdk/cordis.patch.yml` boots in 0.7 s; dsh adds its own files beside it. | writes the patch from the **current farm** before every start (base URL, catalog, context per slot). |
| What does the model see with our patch? | 9 tools: `read write edit glob grep read_image skill todo_write exit_plan_mode`; skills: **only** the ones in our folder. | no shell, jobs, goals, subagents, workflows or web. The owner's `~/.claude` skills no longer leak in (they did in the spike). |
| Does anything leave for the internet? | A 1 s netstat watch over a whole session: **no non-loopback connection**. | also sets `DSH_TELEMETRY_DISABLED=1` and disables every DeepSeek cloud row (telemetry, account, cloud LLM, web search/fetch, session-log upload). |
| Can a new dsh process continue a session? | **No** — `session "…" already exists`; the SDK has no resume and no cancel. | treats a dsh session as **working memory for one process**. The LOL Vibe thread is the durable history; a new session (after Stop, a relaunch, a model or project switch) starts with a short **recap** of the thread. The files on disk are the real state. |
| What does a turn look like? | Per **step**, not per token: `assistant/message` (reasoning, text, tool-call blocks, `usage`, `stopReason`), `tool/call` {name, arguments}, `tool/result` {isError, `meta.diffs: [{path, oldText, newText}]` for edits}, `turn/end` {reason}. | shows the answer (text), a step log in the collapsible reasoning block ("read index.html", "edit index.html ✓"), and the **Changes** view straight from `meta.diffs` — no diff algorithm. |
| max-tokens | The SDK profile reports it as success unless `DSH_MAX_TOKENS_AS_SUCCESS=false`. | sets it false, and a `stopReason: length` step with no text is shown as "the model ran out of room", never as done. |

## 2. Architecture

```
renderer (LOL Vibe)                                    main                                   children
controller.generate()  ── project thread? ──┐
  projects/agent.mjs  (a generation: {done, abort}, │   src/main/studio.ts                     node + dsh --profile sdk
    same shape as net/run's startGeneration) │ IPC  │   - resolve the runtime                  (JSON-RPC on stdio,
  projects/bridge.mjs (the ONE door, rule 10)├─────►│   - write the profile patch               cwd = the project)
  ui/project-panel.mjs (a workbench panel:   │      │   - one runtime per window; restart on
    files · Preview · Code · Changes)        │      │     project/model change; Stop = kill tree
                                             │      │   - project events → compact records
                                             │      │   - a static server per project on
                                             │      │     127.0.0.1 (the Preview + "serve locally")
```

- **Data** (invariant #3): projects in `DATA_DIR/LOL Studio Projects/<project>` (the existing projects API);
  `DSH_HOME` = `DATA_DIR/lol-studio/dsh` (dsh's own session logs); skills in `DATA_DIR/skills` (pinned, each with
  its licence; the bundled ponytail, agent-page and graphify are seeded, and refreshed while a person has not edited
  them). Nothing is stored on the farm.
- **Network**: only the farm's `/v1` (the chat completions dsh makes). The Preview's static server listens on
  127.0.0.1; **Share on the LAN** (slice 6) is a person's per-project switch.
- **Seats**: dsh's requests come from this machine's IP — the same seat as LOL Vibe. A turn holds the foreground
  slot of LOL Vibe's governor, like any reply (the Stop button works the same).
- **Models** (`projects/models.mjs`, pure): a per-model profile {maxTokens, edits: good | weak | unknown}. qwen3.8 and
  nemotron **good** (3/3 on the spike's edit task), ornith unknown-ish (2/3), gemma4 **weak** (1/3; it thinks itself
  out of budget) → the panel says so and suggests a good one. A new model is `unknown` until someone runs
  `docs/research/p5-spike/run.mjs --task edit` on it. Its reply room (2026-10-27): the farm's reply limit when the farm
  says one (`backend.replyTokens`, 32768 by default), else 8192; main shrinks a room above 8192 on a small window as it
  does Keep going's (`studio.ts` `agentMaxTokens`). Qwen3.6 keeps 8192: 15 agent tasks never came near it (DEVLOG
  2026-10-23).

## 3. Slices (each lands with its tests)

**Status (2026-09-28 afternoon):** slices 1–4 are built and tested: the runner (`src/main/studio.ts`, 11 unit tests
over `test/mock-dsh.mjs` and a recorded session, plus one run of the REAL dsh through it: a three.js page in 7 s on
qwen3.8); the agent reply (`projects/agent.mjs` + the one branch in `app/controller.mjs`, 6 unit tests); the Project
panel (`ui/project-panel.mjs`); the harness scenario **k24**. Slice 5 is built too: `shell/dsh/` pins dsh with its
lockfile (594 packages, each hashed), `build-runtime.mjs` makes `dsh-runtime-<platform>-<arch>.tar.gz` (Node 24.23.0 since 2026-12-03, 24.14.0 before
checked against nodejs.org's SHASUMS256 + `npm ci`, minus the unused 188 MB LibreOffice build: **110 MB**, 424 MB
unpacked; the built runtime ran a turn on its own Node), the release job builds and uploads it, and the Project panel
offers **Install the coding agent** (main downloads it from this version's release into `<userData>/dsh-runtime`
with the sidecar's own download + unpack). The build boots the runtime before packing it (dsh must answer
`initialize` on its own Node), and `build-dsh-runtime.yml` dry-ran it on all five CI machines on 2026-09-28: it
builds and boots everywhere (initialize in 0.7–7.4 s; win-x64 110 MB, darwin-arm64 115, darwin-x64 119, linux-x64
131, linux-arm64 133). In the release job the step is non-fatal: a failure costs that OS its runtime, never its
installers. A project chat starts on a model that is good at edits when the farm serves one (`pickEditor`, never
over a person's pick), and the panel's model line follows the picker. Released in v0.2.3. In dev, set
`LOL_DSH_DIR` to `shell/dsh/build/dsh-runtime` (its own Node) or to any folder with dsh installed + `LOL_DSH_NODE`.

1. **Main runner** — `src/main/studio.ts`: runtime resolution (`LOL_DSH_DIR` + `LOL_DSH_NODE` in dev; the downloaded
   runtime later), the profile patch builder (pure, unit-tested), spawn + JSON-RPC, the event projection (pure,
   unit-tested on recorded events), Stop, the per-project static server. IPC `lol:studio:*`, preload `lol.studio`.
2. **The agent generation** — `projects/agent.mjs` + one branch in `controller.generate()`: a thread with
   `studio.projectId` sends its prompt to dsh instead of `/chat/completions`; the recap for a fresh session.
3. **The Project panel** — the first tenant of the workbench (a 0-px column since K1): a project picker (new /
   open), the file tree, **Preview** (the loopback server in a sandboxed frame, reloaded after a turn that changed
   files), **Code** (the Computer's `code-edit.mjs`; save writes through the projects API), **Changes** (the last
   turn's `meta.diffs`).
4. **A mock dsh** for the harness (`test/mock-dsh.mjs`: speaks the SDK protocol, replays scripted steps, edits a
   file) and a scenario: new project → prompt → the file appears, Changes shows the edit, Preview reloads, Stop
   ends the process.
5. **The runtime download** — CI builds `dsh-runtime-<platform>-<arch>.tar.gz` (a pinned Node 24 + `npm ci` from a
   committed lockfile of `@deepseek-ai/dsh@0.1.7-rc.2`) on the client release; the shell fetches it on first use
   (like the sidecar), with progress in the panel.
6. **Built the night of 2026-09-28** (docs/archive/logs/NIGHT_LOG_2026-09-28.md): **Share on the LAN** (a per-project toggle,
   off by default, forgotten at restart, read-only, the Host check extended to this machine's addresses);
   **History** (`src/main/projectGit.ts`, isomorphic-git: a commit per reply and per Save, a line diff, *Go back to
   this version* as a new commit); **GitHub push/pull** (an https remote, a token per host kept with `safeStorage`,
   fast-forward-only pull). The user guide: [LOLVIBE_IDE_GUIDE.md](../LOLVIBE_IDE_GUIDE.md). **The project fence:**
   dsh's `workspace-write` confines WRITES only ("preserving the local filesystem's read behavior") — on the real
   runtime the agent read a file outside its project. Now a PreToolUse command hook (dsh-hooks-claude-code, inserted
   by the patch; `FENCE_JS` in studio.ts, run by the runtime's own Node) refuses read/glob/grep/read_image/write/edit
   outside the project (after links), a climbing glob, and any `sandbox_permissions` request wider than the standing
   `workspace-write` (2026-10-23); it denies when unsure, because the bridge fails OPEN. Two Windows traps found on
   the real runtime: dsh runs hooks through PowerShell, so the command needs `&` and `; exit $LASTEXITCODE` (else a
   parse error or a 2 turned into 1 = "pass"). Verified: an outside read refused, the secret never reached the
   model, an inside read works. Cost: ~0.4 s per file tool on Windows. Not yet run on macOS/Linux (bash -c; the
   plain command): [HUMAN_TESTS.md](../HUMAN_TESTS.md) E4. Since 2026-10-09 it also refuses a write or edit to
   `project.json` or anything under `.git/` (reading stays allowed). dsh runs a hook only where its sandbox starts;
   elsewhere it lets every call through, so on Windows `sandboxBlocked` tries dsh's own runner first, and the agent
   does not start on a folder whose permissions a person cannot change, such as a second drive or a USB stick
   (2026-10-23, [HUMAN_TESTS.md](../HUMAN_TESTS.md) G11). A PostToolUse hook (`CHECK_JS`, 2026-09-30) parses each
   written .js/.mjs/.cjs file or inline `<script>` of an .html with `node:vm` and hands a SyntaxError back to the
   model.
7. **Later**: the project's own
   `.dsh/skills`, pruning old dsh session logs.

## 4. Not in v1
A shell tool; web fetch/search by the model; subagents; background jobs; editing outside the project folder; the
dsh web UI.

## 5. Autonomous agents — options for the owner (written 2026-09-28, night)

The vision says LOL Vibe "builds web apps, three.js apps **and autonomous agents**, and serves them locally". v1 writes
files and serves pages; it cannot RUN a program (no shell, by design). An agent is a program that keeps asking a
model and acting with tools, in a loop. Three ways to get there, from the safest:

| | What it is | Needs | Contained by | Limits |
|---|---|---|---|---|
| **A. Agents as web pages** *(recommended first)* | the project's page runs the agent loop in JavaScript and calls the farm's `/v1` from the browser — **the farm already answers any origin's CORS preflight** (checked on a farm, 2026-09-28) | a skill ("agent-page": the loop pattern, the farm call, tools a page has — fetch of listed public APIs, compute, draw, `speechSynthesis`); the loopback server serves `/lol-farm.json` {baseUrl, model} (**never** on the LAN share, and never a password: on a keyed farm the page asks the person); one lesson | the browser: the Preview's origin, no files, no hardware beyond Web APIs | runs while the page is open |
| **B. Agents as Computer graphs** | the Computer's Agent box + Trigger + Send ARE an event-driven, armed, bounded agent today | "Open in the Computer": the IDE writes a `.lolgraph.json` the Computer imports | `RUN_LIMITS`, armed outputs, the sandbox | a graph, not code |
| **C. Agents as programs** | a **Run** button: `node agent.js` in the project with the runtime's own Node | a real process sandbox (dsh has Windows-ACL / Seatbelt sandboxes for its shell tool) and a network allow-list (the farm only) — Node alone cannot be fenced | an OS sandbox, to be measured first | the most power (files, schedules, long runs) and the most risk |

**A — built 2026-09-30** (the owner: "agents as web pages"): the Preview's loopback server serves `/lol-agent.mjs` (the
loop library, `shell/assets/agent-page/`: the Agent box's JSON-step loop — one of the page's tools per step, a wrong
or malformed step fed back, the last step made to answer, the farm's failures as sentences) and `/lol-farm.json`
({baseUrl, requiresKey, defaultModel} — never the password: on a keyed farm the page asks the person, `setKey`, session only; `defaultModel` since 2026-10-04, multi-user 1.6) — both
never on the LAN share. The **agent-page** skill tells the coding agent how to write one (the page's tools, each step
shown, a Stop button, 4–8 steps, no secret in the files).

**Recommendation (as written 2026-09-28):** A now (a skill, `/lol-farm.json`, one lesson — about half a day), B as the Computer's side (already
built; the import button later), C only after a measured sandbox review and your decision on the shell question.

## 6. Agent loops — "Keep going until done" (owner, 2026-09-29; built the same day)

The owner asked whether qwen3.8 can run agent LOOPS in the harness we ship. The P5-L spike
([results](../research/p5-loop-spike/RESULTS.md)) answered yes: dsh has its own goal loop (the model creates a goal; dsh
starts round after round until the model marks it complete), which our patch had switched off. Decisions: loops that
finish a project, watch and act, research and report, and on a schedule; reach = the project's files (+ the Computer
and devices, later); **only a person starts one**; qwen3.8. Built:

- A **Keep going until done** switch in the Project panel, per project, off by default and forgotten at restart.
- With it on, main starts dsh with `tool-goal` + `goal-round-driver` (never otherwise: create_goal's words invite the
  model to use it on any long request), `maxTokens` 16384 (a turn cut on max-tokens disarms the goal), lowered on small
  windows so dsh can still compact (`studio.ts` `agentMaxTokens`), and prefixes
  the message with the sentence that makes the model set a goal (`GOAL_PROMPT`; only the model can start one).
- The reply stays open across rounds (`studio.ts`: an idle with the goal active waits for dsh's next round), shows
  `◎ Goal set / Round n of 10 / Goal done` from the `goal/change` and round events, and ends with a sentence when the
  loop stops early: max-tokens, no next round (30 s), our cap of **10 rounds** (whatever the model asked), blocked.
- Compaction fitted to small windows (v0.2.5) — without it a long loop on a 32k farm died at round 5.

- **On a schedule** (built the same day; dsh's own scheduler needs its web host, so it is ours:
  `renderer/chat/projects/schedule.mjs`): a person's per-project form — every N ≥ 5 minutes, or each day at HH:MM, and
  the message — forgotten at restart, running only while the app is open. Each run is an ordinary message (marked ⏰)
  sent through the controller into the chat it was set from, even when another chat is on screen (`send({threadId})`;
  only the chat on screen owns the controller's `cur`); skipped, never queued, while a reply runs.

- **Use the Computer** (built the same day): the same kind of per-project switch; with it, main adds the Computer's MCP
  server (127.0.0.1:41995) to the dsh profile as an `mcp-client` row — its bearer read from the runtime's env through a
  `!!js` header (`LOL_MCP_TOKEN`), never written into the patch file in the data folder — only when this session holds
  the MCP port. The agent then builds and runs graphs; the MCP server's own rules keep devices a person's (no tool arms
  the outputs; nothing changes or runs while they are armed; person-only settings are dropped). A refused arrow now
  names the ports that would fit (nemotron went round in circles on a bare `unknown-port` in the spike).
