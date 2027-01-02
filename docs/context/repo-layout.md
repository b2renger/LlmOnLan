# Repo layout

> Moved verbatim from CLAUDE.md on 2026-11-12 (the split into context modules). It describes `main` unless a line
> names a release or says *not released yet*. Keep it true: a change to the code it describes changes this file in the same commit.

## Repo layout

```
LlmOnLan/
  shell/                 # Electron + TypeScript — first-party client code
    src/main/            #   index (boot/IPC/selection), sidecar, sidecarManager, configBridge, discovery,
                         #   store, paths, util, types, dataMigration, clientData (the window's session
                         #   in DATA_DIR/lol-client), updater, mcpoSupervisor,
                         #   farmSelect (pure farm choice), clientMode.ts; projects/projectsPath/debugLog = the Computer's;
                         #   studio + projectGit (the IDE's agent and history), mcp + comfyqPrompts + homeAssistant +
                         #   webSearch + appsDoor (the MCP listener on 127.0.0.1:41995; the creative apps), io + outputs + serial + senses (the Computer's doors;
                         #   senses: what a Watch box downloads),
                         #   pageWindow + capture (LOL Vibe's page window and the annotated page's picture),
                         #   comfyqTools + comfyqOwn (Open WebUI's ComfyQ tool), comfyqImages (its image making, on ComfyQ),
                         #   pageCheck (a LOL Vibe page run once for its errors), runProgram (the agent's programs, in a closed window), pageGraphs (a page runs a graph), exportApp (Export as an app…: a folder that runs without us), documents (the person's folder that LOL Vibe's agent, or an Agent box, searches), chatDoor (LOL Chat's notes and workspace for the same two: the one door into Open WebUI, to read),
                         #   handWork (a film's shot changed by hand in EffectCraft or AniCraft), shotJobs + comfyqShots + blenderShots + ownBlend (one made by ComfyQ, or drawn by Blender, also from the person's own file), tables (a film's tables, kept beside the projects)
    src/preload/
    renderer/            #   index.html + app.js (topbar, webview host, prefs); tokens.css (ComfyQ palette)
      docs/              #   the Docs tab and its own window: tutorials.mjs (the texts), docs.mjs, show.mjs ("Show me": the ring on the real button), window.html, img/ (its pictures);
                         #   main/docsWindow.ts opens the window
      chat/              #   LOL Vibe + the Computer — ES modules, no build; IndexedDB `lol-chat` (in DATA_DIR/lol-client)
        main.mjs         #     LOL Vibe entry (+ app/ core/ ctx/ net/ render/ state/ ui/ strings/ css/)
        computer/        #     the Computer surface: layout, library, run bar, drawer (+ code editor),
                         #     host (session/runner/canvas), drops/intake/media, devlog + recorder,
                         #     tutorial/ (Learn shelf, rail, lessons), templates/, examples/ (one per box),
                         #     published.mjs (a graph run for a chat or a page; run-copy.mjs = the run, shared with export/)
        graph/           #     engine + canvas: model, topo, runner, bind, undo, serialize, canvas.mjs,
                         #     wires, palette, parts/ (one file per box type)
        sandbox/         #     host.mjs (the ONLY iframe maker), runner.html (opaque-origin guest,
                         #     lol.orbit), protocol.mjs, eye.js (a Watch box's models, in a worker of a guest), lib/ (vendored three / p5 / matter / d3; p5 also copied into a project's vendor/p5/)
        projects/        #     the IDE: agent, bridge, models, schedule, memory, linediff,
                         #     annotate (draw on the Preview), handover (a pasted picture into the project), preview-sizes;
                         #     film.mjs (LOL Motion's list of shots; its panel: ui/film-panel.mjs; its page: assets/agent-page/lol-film.mjs), film-cards.mjs (the form of a ComfyQ card),
                         #     tables.mjs (a table read; its box: ui/film-tables.mjs)
        export/          #     engine.mjs: what runs a graph in an exported app (copied there; not loaded here)
        design/          #     svg-sanitize.mjs
    test/                #   unit.js, chat-unit.js (+chat/unit), chat-lint.js, chat-scope.js (not a gate), asar-probe.js,
                         #   chat-harness/ (chat-only Electron over CDP; --real-farm against a scratch farm), mock-farm.js (+mock/), e2e.js (legacy),
                         #   docs-pictures/ (walks each tutorial in the real client and takes its picture),
                         #   release-check/ (the packaged client before a tag), rehearsal/ (the class rehearsal),
                         #   on-electron.js (tests on Electron's Node), safe-storage.js, mock-dsh.mjs (the agent's stand-in)
    assets/              #   icon.png / icon.svg; skills/ (the coding agent's bundled skills: ponytail, agent-page,
                         #   graphify, shader-art, threejs, slides, solid, computer-box, computer-page, motion, motion-3d, motion-matter, devices, webxr-quest (and its pages hands.html, hands-start.html); one SKILL.md each,
                         #   test/chat/unit/skills.test.mjs), agent-page/
                         #   (lol-agent.mjs, the agent pages' loop; lol-computer.mjs, a page runs a graph; lol-motion.mjs, a film made of code, with
                         #   lol-styles.mjs, lol-subjects.mjs and lol-shapes.mjs, lol-scene.mjs, its shots in 3D, and lol-stage.mjs with
                         #   lol-matter.mjs and lol-figures.mjs, its shots with matter and light, lol-chart.mjs, the charts of a person's table, fifteen lol-<name>.ttf, the films' letters (their licences: lol-letters.LICENSE.txt); lol-mediabunny.mjs,
                         #   Mediabunny 1.66.8, unmodified, MPL-2.0, its licence beside it), three-r187/ (three.js r187, unmodified, copied into a
                         #   project's vendor/three/; three-vendor.test.mjs), sculta-0.6.0/ (sculta's web engine, unmodified, MIT, and our
                         #   solid.mjs; copied into a project's vendor/sculta/; sculta-vendor.test.mjs), blender-mcp/ (Blender Lab's wheel),
                         #   blender-shot/ (what Blender runs for a film's shot: shot.py and lol3d.py, the words of a scene and the check; bring.py and
                         #   theirs.py, a copy of the person's own .blend; src/main/blenderShots.ts and ownBlend.ts),
                         #   agent-run/ (node-like.js: what stands for Node when the agent runs its code; src/main/runProgram.ts),
                         #   export-app/ (what an exported app holds besides the page and the engine: server.mjs, page.mjs, start, README; src/main/exportApp.ts)
    scripts/             #   release.mjs, afterPack.cjs (adapted from ComfyQ), gen-board-templates.cjs,
                         #   gen-comfyq-prompts.cjs (ComfyQ's workflow bundles → src/main/comfyqPrompts.json)
    dsh/                 #   the coding agent's runtime: build-runtime.mjs + a committed lockfile
                         #   (CI's dsh-runtime-<platform>-<arch>.tar.gz)
    electron-builder.yml
  farm-app/              # the operator-facing Farm app (Electron) — installs + supervises `lol`
    src/main/            #   index (window, IPC, the admin webview), installer (setup wizard) + copyTree (the update's copy),
                         #   farmSupervisor + farmProcess (lol down, the reap), runtimeManager, updater, farmLog (farm.log),
                         #   store, paths (the farm copy in userData/farm), util, types
    test/                #   supervisor.test.js (npm test: lol down before the kill, keepEngine, the reap, the Linux autostart entry),
                         #   copytree.test.js (the update's copy over a held file, run under Electron's own Node),
                         #   ollama-swap.real.js (opt-in: the Ollama swap on real binaries, LOL_SWAP_OLD/ZIP/MODELS),
                         #   farm-refresh.real.js (opt-in: an installed farm's code refreshed from an unpacked build, LOL_REFRESH_OLD),
                         #   window.real.js (opt-in: the unpacked app's window from a scratch profile over CDP, LOL_FARMAPP_WINDOW)
    renderer/            #   status chrome + Settings + the admin panel in a <webview> (webviewPreload.js seeds its token)
    electron-builder.yml #   ships `../farm` as an extraResource, without what a dev checkout's `lol up` wrote there
                         #   (venvs, models, the config and its backups: the list is installer.ts FARM_COPY_SKIP's,
                         #   checked by supervisor.test.js; 2026-11-05, farm-v0.0.52); tags are `farm-v*`
  sidecar/               # packaging of the pinned, UNMODIFIED Open WebUI
    OPENWEBUI_VERSION    #   single source of truth for the pin
    build-sidecar.*      #   a standalone CPython with OWUI at the pin + launcher.py, a self-contained folder (CI's
                         #   owui-sidecar-<platform>-<arch>.tar.gz, downloaded by the client on first run); BUNDLE_REV
  farm/                  # the `lol` CLI (Node) + beacon — the backend, NOT shipped to clients
    bin/lol.js           #   CLI entry
    src/                 #   beacon.js, selfServer.js (+ admin/ panel page, capacity/ the Plan capacity page), snapshot.js, seats.js,
                         #   plugins/ (registry), pysvc/ (the OCR, Classify and speech-to-text services), extract.js,
                         #   embed.js (document search), stt.js, classify.js, kokoro.js, searxng.js, bus.js, comfyq.js (ComfyQ's machines),
                         #   llamacpp.js/gguf.js, vllm.js, svg.js (the SVG tracer), storage.js (where the models are; Move here), ollamaApp.js (the
                         #   Ollama app's Model location), presets.js, proxy.js, systemInfo.js,
                         #   litellm.js/ollama.js, config.js (every default), configFile.js, commands/ (up/down/install/...),
                         #   identity.js (the farm's id), modelPicker.js, peerListener.js (lol fleet, --coordinator), python.js,
                         #   basalt.js/basaltSetup.js (the Basalt engine), strata.js (Strata), firstModel.js (the first setup's table),
                         #   starts.js (Get started: the three models and the engine for this computer), proc.js, net.js, perf.js, log.js
    tools/               #   listen.js (hears the beacon, to check discovery by hand)
    {install,run}.*      #   one-command bootstrap and run (sh, ps1)
    contract/            #   snapshot.schema.json — the beacon / GET /lol/self shape; farm + shell tests check it
    vllm/                #   the vLLM scripts the farm drives (serve/stop/install/status.sh, relay.py, test_scripts.sh) —
                         #   also the operator recipe (start-windows.ps1, lol-vllm.service); svg_hook/ (the SVG tracer's hook)
    test/                #   run.js (npm test, through on-electron.js: the unit suite on Electron's Node), litellm-cancel.js (Stop reaches the engine, a real
                         #   LiteLLM), vllm-lifecycle.js (LOL_VLLM_FAKE=1), nothing-kept.real.js and password.real.js (LOL_REAL=1: nothing stays on the farm; a password's keys), fake-ollama.js, fake-farm.js (a real `lol up` on
                         #   stand-ins, for how it ends), fake-vllm/ (stands in for vLLM), fixtures/
    bench/               #   Ollama Modelfiles of the Qwen3.8-27B quants measured for the preinstall pick (the method
                         #   and data: the bench/quant-ladder branch)
    litellm/             #   generated config.generated.yaml lives here at runtime
    README.md            #   prereqs (Ollama, LiteLLM) + usage + the full config reference
  docs/                  # README (the map), the living docs: DEVLOG (dated build log), HUMAN_TESTS, GETTING_STARTED,
                         # INTEGRATION_BRIEF, the guides (LOLCHAT_COMPUTER_TUTORIAL, LOLVIBE_IDE_GUIDE, HOME_ASSISTANT,
                         # COMPUTER_DEBUG_LOG), SPARK_SSH, CLASS_SHEETS, BEFORE_TUESDAY (a past record)
    reports/             #   dated report pages (HTML)
    plans/               #   open plans only, and README (the next work, in order)
    archive/             #   what is done, not kept up to date: plans/ (executed plans, visions, specs, studies),
                         #   testing/ (the checklists HUMAN_TESTS replaced), logs/ (night logs), dated reports,
                         #   DEVLOG_2026-06_to_09.md (the DEVLOG's entries before 2026-10-01),
                         #   HUMAN_TESTS_2026-12-04.md (the long test list, ids A1–Q7, until 2026-12-04)
    reviews/             #   critic and consistency reports, dated
    research/            #   dated research and spikes (the Computer, the coding agent)
    spike/               #   the capacity measurements the capacity page is built from (paths stay put)
    examples/            #   example graphs and Arduino sketches (tests and a template generator read them)
    img/                 #   screenshots for the DEVLOG's early entries
  .github/workflows/release.yml              # client, on `v*` tags
  .github/workflows/release-farm.yml         # Farm app, on `farm-v*` tags
  .github/workflows/build-llamacpp-arm64.yml # the Spark's llama-server tarball (on a pin bump)
  .github/workflows/owui-automations.yml     # Open WebUI's schedules with the app's launcher.py, on Mac and Linux (a push of `night`)
  .github/workflows/build-dsh-runtime.yml    # a dry run of the coding agent's runtime on every platform (publishes
                                             # nothing; release.yml builds it)
  .claude/               # how Claude Code works here: agents/ (the Haiku explorers search, grep, docs), skills/
                         # (lol-session, lol-review, lol-scratch-farm), settings.json (Sonnet runs, Opus advises)
  CLAUDE.md, README.md, LICENSE
```

Since 2026-11-12, under `docs/`: `context/` (these modules, split out of CLAUDE.md) and `sessions/` (one dated summary per
work session, the thread the owner and Claude share; HTML pages since 2026-12-30, their pictures and films in
`sessions/assets/`).
`sidecar/` must never contain edited Open WebUI source — that enforces invariant #1 structurally.
