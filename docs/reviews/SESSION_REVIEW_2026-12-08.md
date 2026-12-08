# Session review of 2026-12-08 (night n° 30)

*The sixth adversarial review (the skill `lol-review`). Scope: the work since [SESSION_REVIEW_2026-12-03](SESSION_REVIEW_2026-12-03.md)
(its last commit `9bc541b`), 139 commits: nights n° 26 to n° 29 and the days of 2026-12-04, -05 and -07 (released in
client v0.2.25/v0.2.26 and farm-v0.0.59 to v0.0.61), **unreleased work first**: SKETCH_RETRY_PLAN (client v0.2.27,
RELEASE READY since 2026-12-07 13:26), and, as night n° 29 asked, the SearXNG hook and K12's script (privacy, released
in farm-v0.0.61 that morning). The area in depth, in rotation after the Computer: **the Farm app and the releases**
(the installer and its copy of `farm/`, the update path, the Ollama swap, the window's words, the release scripts,
workflows and assets).*

**In numbers:** 2 high (H1 and H2, fixed), 3 medium (M1 fixed; M2 and M3 open, filed), 4 low (L1 and L2 fixed, L3 and L4
filed), a test bug that read as a flake (fixed), 2 stale HUMAN_TESTS lines (fixed), 5 questions. Started 02:00, written
at 02:50; H1's sibling (02:58) and H2 (03:02–03:10) added after.

**Suites** (each judged by its exit code): farm **323** on Node 26.13 and on the Farm app's (Electron 45.6.1, Node
24.23.0) after the fixes (322 before); the Farm app **15 + 3**; `npm run test:chat` **2043 passed, 1 skipped**, lint 0
in 298 files, also when started from a lower-case `c:` folder after the studio fix; the whole client harness **431
passed, 0 failed** (02:04–02:21); `nothing-kept.real.js` **40 of 40** (with DuckDuckGo answering); the release check with
the packed Farm app's farm as farm B **passed**; `window.real.js` and `farm-refresh.real.js` (over the installed
farm-v0.0.61, read only) **ok**. Not run: `e2e.js` (it cannot run on this computer); `ollama-swap.real.js` (its pinned
zip is a download).

## Findings, by severity

### High

**H1 · `farm/src/commands/down.js`, `up.js` (the stale-run clean-up), `farm-app/src/main/farmProcess.ts`
`reapStaleFarm` · a recorded process number was tree-killed, whoever held it · fixed (`cd7bf61`, `e33a898`).**
- *What:* each ran `taskkill /T /F` (a process group on Linux) on every number in `.lol-runtime.json` that was alive,
  never asking what held it. Electron runs no quit handler when Windows restarts, shuts down or logs off (`app.md` at
  v45.6.1, for `before-quit`, `will-quit` and `quit`), so the Farm app's `lol down` never runs then: the record outlives
  the restart (the PRO 6000's names six numbers), Windows gives the numbers to other programs, and the Farm app's next
  launch (at login, with *Launch at login*) tree-killed whatever held them: a person's editor, the desktop, the client.
  `reapStaleFarm` has run at every launch since OLLAMA_UPDATE_PLAN (2026-12-04), and at every start before that.
- *Proof:* `scratchpad/n30/reap-proof/proof.js`: a dummy program with a child, its number written as `searxngPid` in an
  empty `farm/.lol-runtime.json`, `lol down` from an empty folder: *"Stopping SearXNG (pid 37844)"*, both gone.
- *Fix:* `proc.js` `ownRuntime` (and its twin in `farmProcess.ts`): a recorded number is killed only while its
  program's command line names the farm's folder (or the config's `llamacpp.binDir`), or says `ollama … serve` for
  `ollamaPids`; read in one PowerShell call told to write UTF-8 (`/proc` on Linux, `ps` on macOS); the live ones left
  alone are named in the log; a reader that fails leaves everything and says so, and `lol up` still refuses over a live
  LiteLLM number then. Its sibling inside one boot: `lol up` kept the numbers of the Ollama it started for its whole
  run (no exit listener) and killed them by number at its shutdown; now only while `isOllamaProcess` says the number
  is still an `ollama … serve` (by reading; the live wrapper reads as one). No other kill by a held number remains:
  the plugins' and llama.cpp's numbers clear on exit, and so do the client's children.
- *Checked:* the proof again (the dummy left alone, named); unit tests in both suites (own, a person's editor,
  unreadable, a folder that only begins like the farm's, gone, Ollama through cmd.exe, the Ollama app's tray, an
  operator's llama.cpp folder, a failed reader); an accented farm folder (`C:\Users\Élève\…` came back `�l�ve` before the
  UTF-8 line); the live record read by both readers, read only (all six the farm's); a real stop of a scratch farm
  (`nothing-kept.real.js`: *`lol down` ends every process the run recorded (5)*) and of the packed Farm app's farm on its
  own Node; the Farm app's compiled reader and reap on dummies (inside killed, outside alive, farm.log names it).
- *Residual:* a reader that fails leaves the orphans and deletes the record: the next start may fail to bind a port
  instead of refusing with a clear line. Rare; the price of never killing a stranger. And the rule counts as the farm's
  any program whose *arguments* name a path inside the farm's folder (an editor opened on `lol.config.json`): low, as
  it must also hold one of the recorded numbers.
- *Until a Farm app with it is installed:* quit the Farm app from its window before a planned restart of the PRO 6000;
  Windows Update's own restarts stay exposed.

**H2 · `shell/src/main/sidecar.ts` `logChild` · `owui.log` kept every request line after a start, against
`privacy.md` · fixed (`8e489d0`).**
- *What:* Open WebUI 0.13.3's loguru colours its lines even into a pipe; the filter tested `/\bINFO\b/` on the raw line
  (`\x1b[1mINFO    \x1b[0m`: no word boundary before `INFO`), so no INFO line was ever dropped once a start had ended,
  and the colours were stripped only on the way into the file. `privacy.md` says the file keeps "then only its
  warnings and errors, never a request line". It stays on the person's computer, but it is the file a person sends
  when something goes wrong, and a request's address can hold a chat's or a file's id, or what a person searched.
- *Proof:* found in tonight's rehearsal: both test clients kept *"OPTIONS /api/v1/auths/signin HTTP/1.1" 400* minutes
  after their start. The released sidecar run from scratch (`scratchpad/n30/owui-raw.js`): its three request lines
  after the start, raw, each kept by the client's test. The owner's own `owui.log`, counted and never printed: 35
  starts, 128 INFO lines kept after a start had ended, 54 request lines (page assets only; no chat path, no search
  words).
- *Fix:* the colour codes out before the tests. The unit test fed uvicorn's plain line only; it now feeds the coloured
  line the sidecar writes: 2042/1 failed without the fix, 2043 with it. End to end: the rehearsal again, both clients'
  `owui.log` with 0 request lines and 0 INFO lines after their start (the same CORS probe run); the packaged client's
  release check passed again (03:15–03:18, `errors` and `notes` empty).
- *Not fixed:* lines already written stay in people's `owui.log` until it rotates (1 MB). n° 29's chunk cut (a line
  split between two chunks) stays a question.

### Medium

**M1 · `farm/src/proc.js` `isOllamaProcess` · the farm did not recognise its own Ollama on Windows · fixed (`cd7bf61`).**
- *What:* the farm starts `ollama serve` through a shell on Windows (`up.js` `spawnLocalOllama`, `shell: true`), so the
  number it records is `cmd.exe /d /s /c "ollama serve"`'s; `isOllamaProcess` matched the program's name. The storage
  move's `stopFarmOllama` then left the farm's Ollama running and warned the number "belongs to another program now".
- *Proof:* read only, on the live farm's recorded Ollama (pid 10268): `processName` *cmd.exe*, `isOllamaProcess`
  *false*. After the fix: *true*.
- *Fix:* the same command-line rule (`ollama` and `serve`).

**M2 · `shell/renderer/chat/graph/parts/preview.mjs` `trySketch` + `instruction.mjs` · a looping sketch under the sketch
retry · open, unreleased (client v0.2.27), filed in plans ▸ 1. Now.**
- *What:* a sketch that never returns (an endless loop in `setup`) stalls in `trySketch`'s first draw; a stall has no
  line, so no second ask; the sandbox rebuilds, and the Preview's own draw arrives during the rebuild.
- *Proof:* a harness probe (`scratchpad/n30/zz-n30-probe-hanging-sketch.mjs`, run with `--only`, then deleted from the
  repo), three Run alls of the same looping sketch, against the code before the retry (`e23201a`'s `instruction.mjs`
  put back for one run, then restored):

  | | before the retry | with it |
  |---|---|---|
  | Run all 1: the Preview | *did not answer in time — the code may be looping* | *The sandbox could not start, so nothing was run* |
  | Run all 1: seconds | 2.3 | 5.2 |
  | Run all 3 | the timeout sentence, 2 rebuilds | *paused*, 3 rebuilds |
- *Not blocking v0.2.27* (the advisor's read): no looping sketch in 133 runs on Qwen3.6; an ordinary sketch is not
  affected.
- *Proposed:* count a stall as the sketch's own error and send the sandbox's sentence back once. That widens the
  plan's rule ("an error with its line"): measured first, the owner asked.

**M3 · `farm/src/pysvc/searxng_hook/sitecustomize.py` · the hook fails open · open, filed in plans ▸ 1. Now.**
- *What:* if the hook is not imported (a lost `PYTHONPATH`, a runtime with a `._pth` file, another `sitecustomize`
  first), SearXNG writes its caches to disk again and nothing says so.
- *Proof:* the venv's Python building a SearXNG cache without the hook: `ExpireCacheSQLite`,
  `sxng_cache_PROBE.db`, `-shm`, `-wal` in its temp folder; with it, `ExpireCacheMemory`, nothing
  (`scratchpad/n30/py/cache_probe.py`).
- *Proposed:* after `/healthz`, an `sxng_cache_*` file in `farm/.searxng/tmp` (one appears at start without the hook)
  turns web search off with a line in the log and the panel.

### Low

**L1 · `farm/test/nothing-kept.real.js` · K12's web half passed when no engine answered · fixed (`cd7bf61`).** SearXNG
answers 200 with the query when every engine fails, and the disk check proves nothing for DuckDuckGo's path unless
DuckDuckGo answered. *Proof:* 02:25, DuckDuckGo answered none of 20 (*"vqd: got HTTP 202 from duckduckgo.com"*), the
check passed. Now a line says how many DuckDuckGo answered, and a run where it answered none ends *NOT PROVEN: …*
(the internet decides it, not the farm). At 02:34 it answered 9 of 20: 40 of 40.

**L2 · `docs/context/farm.md`, `farm/README.md` · "not released yet" for SearXNG's in-memory caches · fixed
(`cd7bf61`).** They shipped in farm-v0.0.61.

**L3 · `shell/scripts/release.mjs`, `farm-app/scripts/release.mjs` · `git push --follow-tags` · open, filed.** A local
annotated tag on main's history would ride with a release; only a person's check stands in the way (none tonight: 138
tags local and remote). Proposed: both scripts refuse while a local tag is missing from origin.

**L4 · `farm-app/test/copytree.test.js`, `farm/test/run.js` (and `studio.test.mjs` when a file is held) · the suites
leave folders in `%TEMP%` · open, not built.** Tonight's runs left 18 `lol-copytree-*`, 6 `lol-nobin-*`, 5
`lol-projects-links-*` and 5 `lol-studio-*` (about 1.4 MB; 269 in all from earlier nights). Small, but every run adds
some. Not built or cleaned: the owner's default of 2026-12-07 for the rehearsal's folders is "left as they are, no
cleanup built", and deleting outside the scratch folder needs a yes.

### Also fixed

- **The studio "flake" of 2026-12-07 is a test bug** (`shell/test/chat/unit/studio.test.mjs`): started from a folder
  whose drive letter is lower case (`c:\…`, VS Code's terminal), `path.resolve` gives `c:\…` where the test expected
  `C:\…`. From `c:\…\shell`: 2042/1 failed every time before, 2043 after (`scratchpad/n30/case-probe.js`). `4aaf4ab`.
- **HUMAN_TESTS:** the releases under test (farm-v0.0.61), T2 and T3 "v0.2.25 or later", T4's Spark on farm-v0.0.61;
  the PRO 6000's reboot line now says what to look for after H1's Farm app. `9ac0bb9`.

## Questions (suspicions not proven)

1. **The 250 ms log edge** (`farm/src/log.js` `childPrefix`): a line a service writes in two pieces more than 250 ms
   apart is flushed in halves, and neither half matches a `logSkip` filter (SearXNG's URL lines). Python writes a log
   record in one write and llama.cpp a line at a time: not seen, not proved.
2. **The SearXNG hook on the Sparks' Python** (Linux, arm64): checked on this computer's venv and on production's
   Python 3.12.14 only. Their update to farm-v0.0.61 is the owner's.
3. **H1 on a real restart and on macOS's `ps`:** run on Windows, and on Linux in WSL's Ubuntu (`/proc` read intact,
   only the farm's dummy's process group ended, 03:24); never on a real restart nor on macOS. HUMAN_TESTS ▸ *Later*
   has the restart, after the next Farm app.
4. **`owui.log`'s chunk cut** (n° 29's, `sidecar.ts` `logChild`): a line split between two chunks is tested in halves,
   so an INFO line's tail, or half of *keeps exiting*'s trigger, can slip through. Measured: the released sidecar
   under 600 requests (bursts of 25) gave 586 data events, none ending mid-line. The farm's filter got its carry on
   2026-12-07, the client's has none.
5. **The sandbox's rebuild race** (pre-existing, M2's root): a draw that arrives while the snapshot guest rebuilds after
   a stall says *could not start* rather than waiting (v0.2.26's second Run all of a looping sketch). Filed with M2.

## Checked and sound (the next review need not redo these)

- **The SearXNG hook:** every SearXNG cache goes through `ExpireCache.build_cache` (`enginelib`, `data/core.py`,
  `weather.py`); `ExpireCacheSQLite` has no `build_cache` of its own; the favicon cache (`favicons/cache.py`, its own
  SQLite) is never written: `favicon_resolver: ""` and `/favicon_proxy` asks an HMAC only result pages carry (the JSON
  API does not); the engines' debug lines with the query (`duckduckgo.py:454–456`) are below SearXNG's WARNING; the
  limiter is off (no Valkey). DuckDuckGo's path ran end to end tonight (9 of 20) and kept nothing.
- **K12's script:** it names files it could not read (two tonight: the owner's client's and Chrome's cookie files, held
  open, outside the farm), finds both planted copies in UTF-8 and UTF-16, and stops the farm in the middle of a scan.
- **The sketch retry, besides M2:** a Stop during the first draw ends as a cancel (the runner checks its signal on any
  error); the run's cap is checked before `fixing` is recorded, so a capped second ask paints no chip; a busy farm or an
  abort on the second ask yields; the ask cache keys the second ask on its own prompt (a rerun with the same seed costs
  nothing). Its strings are in `computer-gen.en.mjs` (English only, as every string).
- **The farm's other changes:** the gate's own 401 for the model list on a farm with a password (`seats.js`), the
  engine's sentence (`net/errors.mjs`), *1 person at once*, the capacity range, `lol <command> --help`.
- **The client's:** Open WebUI's working folder is `<userData>/logs`, whose parent holds `blob_storage`, `lockfile`,
  `logs`, `sidecar` (no Python module name); `repoint` before the first start starts nothing; `resolveRuntime` absolute;
  a Home cover that is not a blind cannot have its tilt set (behind the allowlist `allowedAction`).
- **The Farm app's update path:** the refresh copies over and deletes nothing, and no farm code is loaded by listing a
  folder (`readdir` in `farm/src` reads models, caches and temp files only), so a file a release drops stays inert; the
  keep rule keeps `lol.config.json*`, `.searxng` (its secret), the venvs, ids and secrets; the new hook folder arrives
  (the refresh over farm-v0.0.61: 739 files, 10 new or changed).
- **The Ollama swap** (`runtimeManager.ts`): its probe runs the old and new Ollama on a free loopback port with
  `OLLAMA_NOPRUNE`; a broken `manifests-v2` entry is moved aside only in a folder the farm made (`storage.dir`, with its
  `.lol-storage` marker), never deleted; a lost model rolls the swap back; the version probe asks port 1.
- **The Farm app's window and IPC:** the main window's bridge passes no renderer string to `spawn`, `openPath` or a
  fetch; `open-external` takes http(s) only, and the shipped window passes only the release page; the panel's webview
  gets one function (`chooseFolder`, no argument); every panel link opens a new window, which the open handler sends to
  the system browser; context isolation on, no Node in the renderer. The welcome screen's words match the installer's
  model (`window.real.js`).
- **The release side:** `v*` and `farm-v*` tag patterns never overlap; `release.md`'s CI matrix, Node 22, Python 3.12,
  `max-parallel: 1` and `electron-builder.yml` match the files; v0.2.26 has 27 assets and is `/releases/latest`;
  farm-v0.0.60 and v0.0.61 are prereleases of 10 assets (Windows, macOS arm64, the Spark's arm64 AppImage); the Farm
  app's update check reads `releases.atom` for `farm-v*` and the API only without one, as its README says; no local tag
  is missing from origin; the release check and the rehearsal kill only processes they started (by this run's profile
  in the command line).
- **Research:** Open WebUI 0.14.0 (2026-12-07) fixes the line that kept 0.13.5 from starting on Windows
  (`utils/machines/managed.py:48`); vLLM v0.35.0's registry has no `Qwen4MoeForConditionalGeneration`
  ([TOOL_UPDATES_2026-12-08](../research/TOOL_UPDATES_2026-12-08.md)).

## The next review

Night n° 35. Its area in depth, in rotation after the Farm app and the releases: **the farm** (the engines, the panel,
presets, model storage, the plugins and the seat gate). Go hard at whatever M2's and M3's fixes become.

## Not done

- **A real Windows restart** with a Farm app carrying H1: the owner's (HUMAN_TESTS ▸ *Later*, after the next Farm app).
- **`ollama-swap.real.js`:** its pinned zip is a download (DECISIONS 2026-12-07, n° 28's question 2: no download).
- **The release check's new 681 lines read line by line:** its kills, its teardown and its "nothing was tested" cases
  were read (sound, but A5's kill passed silently when the reply had already ended: now a note); its other checks were
  not read one by one.
