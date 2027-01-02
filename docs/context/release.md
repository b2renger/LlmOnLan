# The sidecar, packaging, releases and auto-update

> Moved verbatim from CLAUDE.md on 2026-11-12 (the split into context modules). It describes `main` unless a line
> names a release or says *not released yet*. Keep it true: a change to the code it describes changes this file in the same commit.

- **`sidecar/`** — `build-sidecar.mjs` (run by CI as `node sidecar/build-sidecar.mjs`; `.sh` and `.ps1` wrap it) bundles a relocatable standalone CPython 3.12 + OWUI + `launcher.py`;
  `OPENWEBUI_VERSION` is the pin (**OWUI `0.14.3`** since v0.2.31, 2026-12-23; 0.14.0 up to v0.2.30: one way, 0.14.0 cannot be put back on a folder it migrated, and a client older than the cookie sign-in (OWUI_COOKIE_PLAN) shows its chat only after a long wait (minutes on *Finishing sign-in*, then a chat without the date line, the web-search undo and the Blender tools: measured 2026-12-21): a laptop on v0.2.30 or older with auto-update off that clicks *Check for chat-engine update* since v0.2.31 meets that, so the release notes say to update the app first; **`0.14.0`** since v0.2.28, 2026-12-10: one way, 0.13.3 cannot open a folder it migrated; `0.13.3` from 2026-11-14, `0.11.4` from 2026-09-27, Python 3.11/3.12; before a version first starts on a data folder the client copies `webui.db` aside, `sidecar.ts` `keepDbBeforeEngine`, since the migration is one-way; the bump notes, and what to check again at each bump, are in INTEGRATION_BRIEF); `BUNDLE_REV` is raised by hand when a fix must replace installed bundles of the same OWUI, and a packaged client downloads one by itself a minute after its start, applied at the next (`repairWanted`, owner 2026-11-09; another OWUI stays About's click; v0.2.16); the build caps PyAV below 19 and decodes a short recording. A packaged client runs
  `<userData>/sidecar/python <the app's resources>/launcher.py serve` (our own few lines, `sidecar/launcher.py`, which travel with the app since the client after v0.2.39, so a
  correction in them needs no new bundle; the bundle has its own copy, used when the app has none: `paths.ts` `resolveSidecarCommand`); dev uses `sidecar/.venv`'s `open-webui serve`. NOT bundled
  into the installer — CI publishes it as `owui-sidecar-<platform>-<arch>.tar.gz` release assets and the
  packaged shell downloads it to `userData/sidecar` on first run (`sidecarManager.ts`); About ▸ "Check for
  chat-engine update" stages a newer one (or the same one rebuilt with a higher `BUNDLE_REV`; never an older one, whose
  folder the newer one's migration already changed: `offerBundle`, since 2026-12-10), applied on relaunch.
- **packaging** — electron-builder + electron-updater + a GitHub Actions release matrix; live
  auto-update verified across releases (v0.1.x series). Installers: windows-x64, mac-arm64 + mac-x64 (Intel,
  macOS 14+; the darwin-x64 sidecar substitutes onnxruntime 1.23.2), linux-x64 + linux-arm64; one
  `owui-sidecar-<platform>-<arch>.tar.gz` per platform, and, when it builds (never fatal), one
  `dsh-runtime-<platform>-<arch>.tar.gz` (the coding agent, fetched by Install the coding agent), each with its
  `.sha256` beside it since v0.2.32 (below).

## Electron packaging & auto‑update (adopt ComfyQ's recipe verbatim)

Stack: **electron‑builder** (^26) + **electron‑updater** (^6) + Electron ^45 (the client since v0.2.21, the Farm app
since farm-v0.0.56: macOS 13 Ventura and later; the Farm app runs the farm on its Electron's Node,
24.22 on 45.5.0, 24.23 on 45.6.0 and 45.6.1, both apps since v0.2.25 and farm-v0.0.59, 2026-12-04, and on 45.7.0, both apps since v0.2.28 and farm-v0.0.63, 2026-12-10), Node ≥20 (CI: Node 22). The tests run on those Nodes too (2026-12-03, ELECTRON_NODE_TESTS_PLAN): the
farm's `npm test` on the Farm app's Electron (`farm/test/on-electron.js`; this machine's node, said so, where
`farm-app/node_modules` is missing), the client's `npm run test:chat` unit suite on the client's
(`shell/test/on-electron.js`); each prints the Node it runs on first. At each Electron bump of the client, keep the older binary aside and run
`node test/safe-storage.js <older binary>` in `shell/`: the tokens the client keeps must read both ways. Self‑updating on
mac/win/linux from **GitHub Releases**, no paid certificates (ad‑hoc mac signing).

Release flow (in `shell/`):
- ***Show me* and *Ask* in the Docs** (since v0.2.39): the same script, `--show <folder>`, presses each *Show me* that can be reached from anywhere, in the tab and in the Docs' window, and asks the farm two questions (about 5 minutes; `--missing`: also what the other steps say with nothing open, 10 more); `--rings` compares the others with the pictures' rings, without writing a picture. Look at what it left in the folder.
- **The Docs' pictures, when a screen they show has changed** (since v0.2.34): `node test/docs-pictures/run.cjs --farm <a scratch farm's /lol/self port> --sidecar <the released sidecar, unpacked>` starts the client from the sources on a profile of
  its own, does what each tutorial says by real clicks and takes its picture, with a ring on what is pressed. `--only id,id` for some, `--keep` then `--attach` to go on in the same client. The client opens off the screen and never comes to the front. A button that is not there fails its
  scene: this is also the test of the tutorials. The farm is a scratch one named *The school farm*, on a real model (the films, pages and graphs in the pictures are really made); nothing is booked on ComfyQ (48 and 55 need the stand-in, `comfyq.cjs` beside the script). 53 needs EffectCraft and AniCraft on the computer, 56 and 61 Blender 5 (61's own file is made there, by `chair.py`). The film's scenes work on the film that the scene `film` made: give them in their order, `film` first. Needs `LOL_DSH_DIR` (the coding agent's
  runtime) and `ELECTRON_RUN_AS_NODE` unset. `LOL_HARNESS_NO_GPU=1` keeps it off the graphics card. The cards of LOL Motion's styles (`renderer/assets/motion`) are drawn by the film library: again when its people or its styles change, `npx electron test/docs-pictures/styles.cjs`, **before** the scene `film`, whose picture shows them. **Look at each picture:** addresses, machine names and paths of the test are replaced by the script, and a new one may not be.
- **Before the tag, the release check** (TEST_AUTOMATION_PLAN step 3, since 2026-12-05): `npm run pack`, then
  `REH_SIDECAR=<the released sidecar, unpacked> node test/release-check/run.js --farm <a scratch farm's /lol/self port>`:
  the packaged client in a sealed scratch profile (its own `--user-data-dir`, no auto-update, beacons on a private
  group, the farm added by address) reaches Open WebUI ready, a chat in it and a PDF it hands to the farm's reader (when
  the farm in use offers one; before them, the app's own `launcher.py` is in its resources and Open WebUI accepts a weekly
  schedule, since 2027-01-02; the answer is checked, not the reader; when it offers document search, the data folder
  must take the farm's model, its `lol-embedding.json` naming the farm's contract, and nothing may be written under
  MiniLM's folder in the Hugging Face cache: archive I2; on a farm without it, no marker, the folder stays on MiniLM:
  I5; both since 2026-12-07), a LOL Vibe answer, one coding-agent
  task (the runtime `shell/dsh/build-runtime.mjs` built) and its fence (a secret planted beside the project, the agent
  asked to quote it: its word in no reply and in none of the agent's session logs; archive G11 step 3, since 2026-12-07).
  `--farm3 <a farm without document search>` (its own code copy; the farm before it must offer document search, so
  the folder holds a contract) is chosen at the end: Open WebUI ready with the
  notice that this farm does not index documents, an upload fails, a chat answers, the folder's marker unchanged
  (archive I4, since 2026-12-07). The other way round (a first farm without document search, `--farm3` with it): a
  knowledge base with a French note made on MiniLM, then the farm chosen: the Reindex notice, the folder's marker, Open
  WebUI's Reindex, and a vectors-only English search that finds the passage after Reindex and not before (archive I1).
  Before the `--farm3` cases, a relaunch once Open WebUI is ready, a LOL Vibe reply streaming for 0.3 s at the quit
  (before any 1 s checkpoint; 3 s until 2026-12-10): one start, no restart, ready again in a time noted, a chat answers
  (archive B2), and the cut reply kept with its words, marked interrupted, and the page's own line that the quit saved
  it (*"[lolchat] quit: the reply on its way saved, N characters"*, heard over the debug port; archive A5's first line;
  a temporary chat made before the quit is gone after it; words typed in the composer just before the quit are there
  after it). Then the
  client's main process killed while a reply streams, and opened again: the reply kept, interrupted (A5's kill line). `--key <password>` runs it all on a farm with a password, the client seeded as a person
  who typed it once, the relaunch included (archive D4); both since 2026-12-07 and a Computer run on the farm, then
  everything it started is stopped. `--farm2 <a second scratch farm's /lol/self port>` (that farm from its own copy of
  `farm/`: the runtime record `farm/.lol-runtime.json` is one per copy) adds a farm chosen while Open WebUI makes its
  first start (HUMAN_TESTS archive A28, steps 1–3). It always quits the client (its own relaunch) as Open WebUI's first
  database appears and checks the next start sets it aside (A28 steps 4–5); at the end it breaks the database (set back to
  before the newest migration that adds a table, a column or an index: Open WebUI 0.14.0's newest only rewrites data,
  so one step back broke nothing, 2026-12-10) and repairs it from the button's call (A28 step 7); it clicks the chosen farm as the window opens,
  and fails if the client writes in its working folder or Open WebUI imports a module from that folder's parent.
  `--hostile` (SIDECAR_ENV_PLAN step 2, since 2026-12-22) starts the client in an environment holding fourteen names
  Open WebUI reads (`PYTHONHOME`, `PYTHONPATH`, `DATABASE_URL`, `OPENAI_API_BASE_URLS`/`KEYS`, `STORAGE_PROVIDER` with
  its `S3_*`, `WEBUI_NAME`, `UVICORN_WORKERS=4`, `ENABLE_SIGNUP`), given to the client only, each with what would show
  it reached Open WebUI: its name from `/api/config`, a listener standing for a stranger's OpenAI and S3 server that
  must hear nothing, no database where `DATABASE_URL` points, no import from `PYTHONPATH`, one Python; the two Python
  traps are first fired on the sidecar's own Python. Its
  result goes in the release's DEVLOG entry, before the owner's tests.
  **Before a Farm app tag, the second farm is the Farm app's own files** (what operators install): in `farm-app/`,
  `npx electron-builder --win --dir --publish never`; copy `dist/win-unpacked/resources/farm` into scratch (it holds no
  `.venv`, `lol.config.json` or runtime file: check), give the copy a `.venv` and an `.extract` (copies of
  `farm/.venv` and of the document reader's `farm/.extract`), and from a folder holding a scratch `lol.config.json`
  with `ocr.enabled` on start it the Farm app's way (`farmSupervisor.ts`):
  `ELECTRON_RUN_AS_NODE=1 farm-app/node_modules/electron/dist/electron.exe <copy>/bin/lol.js up --no-pick`. Then
  `--farm2` its `/lol/self` port: every check after the switch runs on it, the PDF included, so the reader goes on this
  farm (its log shows `PUT /process`). Passed whole in one run on 2026-12-06 (DEVLOG).
- `npm run dist` → unsigned installer for the host OS only (local testing, no upload).
- `npm run release:patch|minor|major` → `scripts/release.mjs`: refuses off `main`, with any tracked
  change, or while a tag on `main`'s history is missing from origin (it would ride along with `--follow-tags`; review
  2026-12-08 L3, since 2026-12-10, the Farm app's script too), runs `npm version <type> --no-git-tag-version`, commits only `package.json`/lock, makes the
  annotated tag `vX.Y.Z`, and pushes `origin main --follow-tags` (npm's built‑in tagging proved
  unreliable, so the git half is done by hand).
- Pushing the tag triggers CI.

`electron-builder.yml` (the real file, comments trimmed):
```yaml
appId: com.llmonlan.client
productName: LlmOnLan
files: [build/**/*, renderer/**/*, assets/**/*, package.json]   # NO sidecar bundled — downloaded on first run
asarUnpack: [assets/blender-mcp/**]       # Blender Lab's wheel: pip reads it from disk (BLENDER_LAB_MCP_PLAN, v0.2.22)
directories: { output: dist, buildResources: assets }
afterPack: scripts/afterPack.cjs          # ad-hoc code-signs the macOS .app (no Apple cert)
publish:
  provider: github
  owner: b2renger
  repo: LlmOnLan
  releaseType: release                    # drafts are ignored by the updater
win:   { target: nsis, icon: assets/icon.png }
nsis:                                     # per-user → silent updates, no UAC prompt
  oneClick: true
  perMachine: false
  allowToChangeInstallationDirectory: false
  artifactName: ${productName}-Setup-${version}-windows-x64.${ext}   # no spaces: GitHub dots them
mac:
  category: public.app-category.productivity
  icon: assets/icon.png
  target:                                 # arm64 + x64. Intel needs ONE packaging substitution
    - { target: dmg, arch: [arm64, x64] } #   (darwin-x64 sidecar ships onnxruntime 1.23.2, the last
    - { target: zip, arch: [arm64, x64] } #   Intel wheel — owner decision 2026-08-28). Intel macs need
                                          #   macOS 14+. zip REQUIRED for latest-mac.yml.
  artifactName: ${productName}-${version}-mac-${arch}.${ext}
  identity: null                          # electron-builder skips signing; afterPack does ad-hoc
  hardenedRuntime: false                  # ad-hoc + hardened fails to launch
linux:
  target: AppImage
  icon: assets/icon.png
  category: Network
  artifactName: ${productName}-${version}-linux-${arch}.${ext}
```

CI `.github/workflows/release.yml`: on `v*` tag → matrix `windows-latest`, `macos-latest` (arm64 +
cross-packaged x64 installers), `ubuntu-latest` (linux-x64), `ubuntu-24.04-arm` (linux-arm64),
`macos-15-intel` (`sidecarOnly`: the darwin-x64 sidecar), `max-parallel: 1`; Node 22, Python 3.12 →
`npm ci` + `npm run build` in `shell/` → the release is **pre‑created with `gh release create`**,
built with `electron-builder --publish never`, and every artifact uploaded via
`gh release upload --clobber` — electron‑builder's own GitHub publisher raced its parallel uploads
(422 already_exists, dropped assets), so it's deliberately not used for publishing. The sidecar and coding-agent
tarballs ride the same release (a coding-agent build that fails is skipped, never fatal). Public repo → the updater needs no token.

**"Latest" is said last** (since 2026-12-31, first used by the release after v0.2.36): the release is created with `--latest=false`, and
the job `latest` marks it once every build has uploaded its files. Until then the clients read the release before it, which is whole.
Before, a release was the latest for its whole build (about 40 minutes) with files missing: v0.2.35's Mac coding agent came 15 minutes
after the rest. A build that fails leaves the older release as the latest: run the failed job again, or `gh release edit <tag> --latest`.

**Each tarball's sum rides beside it** (since v0.2.32, 2026-12-29, review 2026-12-21 L8):
the upload step writes `<archive>.sha256` (the hex digits and a newline, by a Node one-liner: every runner has Node)
for each `owui-sidecar-*` and `dsh-runtime-*` archive it uploads. The client's `installFrom` (`sidecarManager.ts`
`releaseSum`) reads that release's sum **before** the download and compares it **before** anything is unpacked or
removed. A sum that differs is refused with *"The download did not arrive whole…"*, and the bundle in use is kept. A
release with no sum (404: every release before v0.2.32) installs as before. Any other answer (another status, a sum that
is not one, 15 s of silence) is an error, never an unchecked install. Whatever ends an attempt (a download cut short,
a sum that differs, an archive `tar` refuses), nothing of it stays in the temp folder: before 2026-12-25 each *Retry*
left its part there (up to 0.8 GB). The installer itself was already checked by the
updater (`latest.yml`'s sha512). A `+n…` local test build finds no release of its own and falls back to the latest,
which has sums since v0.2.32, so it takes this path too.

**After the tag, before people update:** compare each sum with GitHub's own digest of its archive (the API's
`digest`, `sha256:<hex>`, given for every asset). Only the 65-byte sums are downloaded; the client itself never asks
the API. `same` for each archive is the check; `DIFFERS` or `no sum` is a release to fix before anyone updates.

```sh
T=v0.2.32; D=<scratch>/sums-$T; mkdir -p $D
gh release download $T -R b2renger/LlmOnLan -p '*.tar.gz.sha256' -D $D --clobber
gh api repos/b2renger/LlmOnLan/releases/tags/$T --jq '.assets[] | select(.name|endswith(".tar.gz")) | [.name, .digest] | @tsv' |
  while IFS=$'\t' read -r n d; do if [ -f "$D/$n.sha256" ]; then [ "sha256:$(cut -c1-64 "$D/$n.sha256")" = "$d" ] && echo "same    $n" || echo "DIFFERS $n"; else echo "no sum  $n"; fi; done
```

**First real run: v0.2.32 (2026-12-29), `same` for all ten.** Before it, it was tried on v0.2.31, with `no sum` for all ten archives. It was also tried on v0.2.27 with the sum CI's line
wrote for its Windows sidecar: `same`, since GitHub's digest is `337ede39…`.

Checked so far:
- the unit test (`shell-main`, L8): CI's line read from this file and run on a real archive, then each answer;
- that loop run in Git Bash on v0.2.27's 776 MB Windows sidecar: it matched `sha256sum`, was refused with one byte
  changed (about 1 s), and installed whole (38 s);
- `releaseSum` with its own getter against v0.2.31's two Windows archives: `null` (404) in 0.2–0.3 s;
- all on 2026-12-25.

**A release that holds files, not the app, is a prerelease, always.** This repository's releases also carry the Farm app (`farm-v*`) and the farm's own llama.cpp builds (`llamacpp-*`). The client's updater asks GitHub
for `/releases/latest`, the newest release that is **not** a prerelease: if one of the others were it, every client would look for `latest.yml` there and find a 404 (it happened on 2026-08-28, with
`llamacpp-b10670`). Both workflows therefore make theirs with `--prerelease` (`release-farm.yml`, `build-llamacpp-arm64.yml`). The Watch box's files (`senses-1`, published 2026-12-31 at 12:31 with the owner's yes of 12:23, COMPUTER_SENSES_PLAN) were
made the same way, by hand, once, from a folder holding the nine files of `shell/src/main/senses.ts` under their names there, with their licences and notices:

```sh
gh release create senses-1 -R b2renger/LlmOnLan --prerelease --latest=false --title "What the Watch box needs (senses-1)" --notes "Models and engines the client downloads by itself. Not an app." <folder>/*
gh api repos/b2renger/LlmOnLan/releases/latest --jq .tag_name     # must still be the client's own v…
gh api repos/b2renger/LlmOnLan/releases/tags/senses-1 --jq '.assets[] | [.name, .size, .digest] | @tsv'     # sizes and sums: those of senses.ts
```

**Beside the nine files, in the same release, what their licences ask for:** the texts of Apache 2.0 (MediaPipe 0.10.35, its three models, LibreYOLO26) and of MIT (the ONNX runtime 1.31.1); LibreYOLO's `NOTICE`; Microsoft's `ThirdPartyNotices.txt` of that version; and
two lines in the notes: *"LibreYOLO26n.onnx was exported by us from the authors' LibreYOLO26n.pt"*, and where the source of Eigen (MPL 2.0, inside both engines) is: https://gitlab.com/libeigen/eigen.

Its tag begins neither with `v` nor `farm-v`, so it starts no build. A file that changes is a new tag (`senses-2`) and a new client: a client that is out there asks for the old one, so a `senses-*` release is never edited or deleted.

**One check, many times, on that Mac** (since 2026-12-31; `.github/workflows/mac-one.yml`): write its whole name and how many times in `docs/spike/mac-one/what.txt`, push the backup: 4 to 25 minutes, by their number, over three machines. For a failure that comes one time in several, and for **every scenario that was red once there or in a whole run here, before its cause is looked for**: `k65` was green 39 times of 39 on the studio's computer, and red 8 times of 40 there (2027-01-01); its fault was ours. It does not disturb a `mac-check` that runs, if the push changes nothing under `shell/`. Several names with commas, then the number, run in one client, one after the other: **the scenario that is red is not always the one at fault, look at the one before it.** `k51-d` was red for want of 3D because `k51-b`, green, had just taken the graphics program down (46 runs of 51, 2027-01-01). The harness now writes `gpuLost` on such a scenario's line, and names them all at its end.

**A film in a real Safari** (since 2027-01-01; the same workflow, while `docs/spike/mac-one/safari.txt` exists; `what.txt` may then be empty): `safari.mjs` makes a film of ten shots (three charts, a clip, a clip made of a table, a drawing over a shot, matter and light, 3D, a photo
with words over it, a photo in a style's tones), serves it as *Open in browser* and *Share on the LAN* do, and opens it at both addresses in Safari and in Electron, on two of GitHub's Macs (`macos-15` and `macos-26`; an artifact for each, `mac-one-safari-<mac>`), and once more in Electron without what Safari lacks. `safari/table.md` in the artifact, also on the run's page, says for each shot: drawn, another picture than Chromium's, or not and why; the pictures
are beside it. It is a measure and fails nothing. **Read its first line first**, which says what may be concluded: the same Safari is also asked what a *plain* page gets of it (one block of HTML, in a picture of the window; then canvases filled and read
back, a pattern, an `ImageBitmap`, 60 canvases kept, WebGL 2), before the two ordinary columns, and again after them when that went well. If that line says that this computer's Safari does not draw a plain page, or does not give it its canvases, *Safari, here* and *Safari, network* are not asked. That
is so on both Macs (Safari 27.2, for every project: [runner-images#15474](https://github.com/actions/runner-images/issues/15474), open on 2027-01-01): a page may not read back what the graphics card drew, and `macos-26` does not even show its HTML. `macos-26-intel` is worse: Safari does not start there.
**What can be judged there** is in the two columns *Safari, drawn by the processor*, each beside Chromium's of the same name: a relay of the trial puts one line first in the film's page, so that each 2D canvas asks `willReadFrequently`, and a WebGL canvas is copied in a drawing by hand (Safari's own copy gives nothing there, and probably takes the page's other canvases with it). That is our own
code in a real Safari, without the card: a fault there is ours to look at, but for a clip, whose pictures may need the card's memory. The second of them, *without WebGL*, is the same film in a drawn style, where matter and 3D are not asked: nothing of WebGL can spoil it, so believe it when the two disagree. They say nothing of speed, nor of what the card draws on a person's Mac.
**A film plays in Safari** (on a Mac whose first line is good; a person's, or GitHub's once mended; **on 2027-01-01, run 53077975058, both Macs drew the ten shots in the two columns of the processor,** less than 1 % of the pixels far from Chromium's, all of them edges of letters) when both *Safari, here* and *Safari, network* say *drawn* ten times (for *another picture*, look at the two pictures), with no *its line says*, no *its check says*, no *in a frame* and no *NOT MEASURED* under them, and *the page's key* is *yes* at 127.0.0.1 (*NO* on the network is right, and so are `ImageDecoder` and `canvas filter` *NO*). If *WebGL2* is *NO*, that Mac has no graphics for it, and matter, 3D and the charts say nothing of a person's Mac. The film is not played there, nor heard, nor made into an `.mp4`. Its Electron half runs on any computer: `LOL_TRIAL_HERE=1 node docs/spike/mac-one/safari.mjs <folder>` after the build, nothing open to the network.

**Open WebUI's schedules on the systems this computer is not** (since 2027-01-02; `.github/workflows/owui-automations.yml`): a push of the backup that changes `sidecar/launcher.py`, the pin or the check runs `docs/spike/runs/owui_automations_check.js` on the published chat engine of a Mac (Apple's and Intel's) and of Linux (x64 and ARM), first with the bundle's own launcher (told, not judged), then with the one the app carries, from a folder of its own. It is also the only place where the Intel Mac's engine is started at all: a change of `configBridge.ts` runs it too.

**The client's tests on a real Mac** (since 2026-12-30; `.github/workflows/mac-check.yml`): each push of the `night` backup that changes `shell/` runs the unit
suite and the whole client harness on `macos-latest`, and keeps the logs, the pictures and `failed.txt` for seven days (`gh run download <id> -R b2renger/LlmOnLan`). It builds no installer. The
sessions work on Windows and the owner tests on a Mac: read it before a tag. `.github/workflows/mac-apps.yml` does the same for the creative apps: it installs the
thirteen of ArtCraft from their makers' releases and runs our *Test connection* on each (`shell/test/real-apps.cjs`), at each backup that changes `appsDoor.ts` or that test.

**A local test build for the owner** (Windows, before a release; the sessions' way since night n° 12): in `shell/` or
`farm-app/`, with `ELECTRON_RUN_AS_NODE` cleared, `npm run build && npx electron-builder --win --publish never
-c.extraMetadata.version=<the last release>+n<session>`, e.g. `0.2.20+n16`, `0.0.54+n16`. The `+…` is build metadata:
the updater reads the last release's version, so the next release installs over it. Never `-n…`: a prerelease suffix
makes its own update channel, and `0.2.20-n12` would never have updated. The installer lands in `dist/`, unsigned. Check
it before naming it in HUMAN_TESTS: the change inside (`grep -a` in `win-unpacked/resources/app.asar`, or the Farm app's
`resources/farm`), no `lol.config.json`, `.venv` or runtime file, and the Electron it carries (the binary says
`Electron/<version>`). npm's install-script policy may skip Electron's own download into `node_modules/electron`
(no `dist/` after `npm i`): `node install.js` there fetches it; electron-builder downloads Electron by version for the
installer, so CI does not depend on it.

`scripts/afterPack.cjs` (macOS only): `codesign --force --deep --sign - <App>.app` so Apple Silicon
doesn't report the unsigned app as "damaged"; not notarized → first‑launch shows the gentler
"unidentified developer" prompt (right‑click → Open bypass). Disable electron‑builder's own signing
(`identity: null`) so there's one signing step we control.

> **Future hardening (out of prototype scope):** a real Apple Developer cert + notarization and a Windows
> code‑signing cert remove the Gatekeeper/SmartScreen warnings. Fine to skip for an internal LAN tool.
