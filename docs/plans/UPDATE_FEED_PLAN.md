# UPDATE_FEED_PLAN: the client's update from v(N−1) to vN, run by a session

**Status: approved by the owner, 2026-12-05** (the chat, 15:02: "1 a"): the run goes in **(a) Windows Sandbox on the
PRO 6000**. It waits on one step of the owner's: turning the feature on, in a PowerShell run as administrator,
`Enable-WindowsOptionalFeature -Online -FeatureName Containers-DisposableClientVM -All`, then a restart at a quiet hour
(the restart stops the farm people use). A session may prepare the rest before that: the two builds, the feed, the
driver. It is [TEST_AUTOMATION_PLAN](TEST_AUTOMATION_PLAN.md) step 6: *"if electron-updater can be pointed at a local
server without a change to the app; else a question"*. Until its first run passes, the update stays a human test
(HUMAN_TESTS T5 at each release).

## What an update does (read in the code: electron-updater 6.8.9, the shell)

- **The feed.** A packaged build reads `app-update.yml` from `process.resourcesPath` (`AppUpdater.js` 155–157,
  483–486). electron-builder writes it from `publish:` (GitHub, `electron-builder.yml`). An unpacked `--dir` build has
  none (`shell/dist/win-unpacked/resources/` holds no `app-update.yml`), so its updater has no feed. The shell sets
  neither `setFeedURL` nor `updateConfigPath` (`src/main/updater.ts`). **A local feed needs no change to the app:** a
  build made with `-c.publish.provider=generic -c.publish.url=http://127.0.0.1:<port>/` reads that server instead,
  which serves `latest.yml` and the installer.
- **The shell.** `initAutoUpdate` runs only in a packaged build with the setting on; `autoDownload` is on.
  `quitAndInstallUpdate` → `NsisUpdater.doInstall` (`NsisUpdater.js` 101–135) runs the downloaded installer with
  `--updated` (and `/S` when silent). The one-click per-user installer installs where the app is installed and starts it
  again, **with none of the arguments it was started with**.
- **On this computer:**
  - your client is installed per user in `%LOCALAPPDATA%\Programs\llmonlan-shell` (HKCU's Uninstall list: *LlmOnLan
    0.2.25*), so an update of the real app id installs over it;
  - the client sets its own name in code (`app.setName('LlmOnLan')`, `index.ts` 44). A client the installer starts
    again opens **your** profile (`%APPDATA%\LlmOnLan`) and data folder, and meets your running client's
    single-instance lock;
  - the release check's sealing (`--user-data-dir`) does not survive an update.

## So, on this computer, a session cannot run it safely as it stands

Another app id and product name (build config only:
`-c.appId=com.llmonlan.client.updatetest -c.productName="LlmOnLan Update Test" -c.extraMetadata.name=llmonlan-shell-updatetest`)
gives the test builds their own install folder and uninstall entry. It still gives them your profile: the name is fixed
in code. Ways out, each yours to choose:

| | What | Cost | Change to the app |
|---|---|---|---|
| a | **Windows Sandbox** on this computer: a throwaway Windows where the real app installs, updates and is discarded | Windows 11 Pro has it as an optional feature, **off here** (no `System32\WindowsSandbox.exe`, 2026-12-05); turning it on needs an administrator and one restart | none |
| b | **A laptop** that is not yours (one of the class's) | its time, and a session reaching it | none |
| c | **A second Windows account** on this computer | an account to create | none |
| d | The name follows the build (`setName` from the product name) | a change to the app for a test | yes: not recommended |

## The run, once a place is chosen (a, b or c)

1. Two builds with the same local feed:
   - v(N−1) is the last release's tag, built in a `git worktree`;
   - vN is `main`, with `-c.extraMetadata.version` above it.
2. A local HTTP server serves vN's `latest.yml` and installer, inside the same Windows (a sandbox's `127.0.0.1` is its
   own).
3. Install v(N−1), open it, sign in a farm with a password (a kept token), let it find vN, then **Restart & install**
   over CDP.
4. **Checks** (archive C1, C2, A30):
   - About says vN;
   - the kept tokens read (safe-storage);
   - Open WebUI's first start after the update keeps the chats (`webui.db.before-owui-<v>` when the pin moved);
   - LOL Vibe's history is there.
5. Discard: the sandbox closes, or the test app is uninstalled from its own entry.

## Question for the owner

Where may step 6 run: (a) Windows Sandbox on the PRO 6000 (turn the feature on once: an administrator and a restart,
at a quiet hour), (b) a laptop, (c) a second account? Or does the update stay your T5 at each release? Recommended:
(a). *Default if no answer:* it stays T5.

**Answered 2026-12-05, 15:02: (a).**

## The run's mechanics, prepared 2026-12-06 (night n° 28; nothing built, the sandbox still off)

What a session does the night the sandbox is on, each piece read in the code tonight:
- **Builds, that night** (a build made earlier is stale once `main` moves): v(N−1) from the last tag in a `git worktree`
  (its `shell/package.json`, lockfile and `electron-builder.yml` are the same as `main`'s from v0.2.25 to tonight, so
  a junction to `shell/node_modules` replaces `npm ci`), vN from `main` with `-c.extraMetadata.version` above it. Both
  `npx electron-builder --win -c.publish.provider=generic -c.publish.url=http://127.0.0.1:<port>/
  -c.directories.output=<scratch> --publish never`: the installer, its blockmap and `latest.yml` (vN's is the feed).
- **Never on this computer, even sealed:** the updater downloads by itself (`updater.ts`: `autoDownload = true`) and
  installs at quit when the setting is on (`autoInstallOnAppQuit = autoUpdate`). With the real app id, a test client
  that quits installs over the owner's client (`%LOCALAPPDATA%\Programs\llmonlan-shell`). The sandbox only.
- **Inside the sandbox** (a `.wsb` mapping one scratch folder read-only, its `LogonCommand` a PowerShell script):
  - the feed served by PowerShell's own `System.Net.HttpListener` (the sandbox has no Node or Python);
  - Open WebUI pre-seeded: the client counts its sidecar installed when `%APPDATA%\LlmOnLan\sidecar` holds it
    (`paths.ts` `sidecarRoot`, `sidecarInstalled`), so the released `owui-sidecar-win32-x64.tar.gz` unpacked there
    replaces the first run's 771 MB download;
  - v(N−1)'s installer with `/S`, then the client with `--remote-debugging-port`; the driver over CDP needs a Node,
    so the host's Node folder is mapped read-only too (the harness's `cdp.js`);
  - a farm: the sandbox reaches the host through its own network adapter, not `127.0.0.1`. Still open: which host
    address a scratch farm binds to without exposing it on the office LAN (this computer's firewall is off).
    **Microsoft's docs, read 2026-12-06 (the `docs` explorer):** networking is on by default, *"The sandbox uses the
    Hyper-V default switch"*, *"creating a virtual switch on the host and connects the sandbox to it via a virtual NIC"*
    ([configure with a .wsb](https://learn.microsoft.com/en-us/windows/security/application-security/application-isolation/windows-sandbox/windows-sandbox-configure-using-wsb-file));
    the `.wsb` offers only `Networking` Enable/Disable, no host-only network, port forward or fixed address; the docs
    name no host address to reach nor a way to keep a host server from the LAN. So the first sandbox night measures it:
    the host's addresses before and after the sandbox starts (the default switch's own address), `wsb ip --id`
    (Windows 11 24H2+: `wsb start`, `exec -r ExistingLogin|System`, `share -f -s [-w]`, `stop`;
    [the CLI](https://learn.microsoft.com/en-us/windows/security/application-security/application-isolation/windows-sandbox/windows-sandbox-cli)),
    and a scratch farm bound to the default switch's address only, checked from another machine to be unreachable.
    Read-only mapped folders and a `LogonCommand` running a script from one are documented
    ([sample](https://learn.microsoft.com/en-us/windows/security/application-security/application-isolation/windows-sandbox/windows-sandbox-sample-configuration)).
    `wsb exec` returns only an exit code (*"no support for process I/O"*), so the driver writes its results into a
    folder mapped with write.
