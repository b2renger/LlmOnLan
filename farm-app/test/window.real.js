// The Farm app's own window from a scratch profile (TEST_AUTOMATION_PLAN step 4, "the window over CDP for its wizard and
// its words": the start of archive N1 and J20). Opt-in, after an unpacked build (`npx electron-builder --win --dir`):
//
//   LOL_FARMAPP_WINDOW=1 node test/window.real.js [--cdp 9372]
//
// The unpacked app with its own --user-data-dir (its own settings, data and single-instance lock: the Farm app this
// computer runs is never reached), its update check off. A profile never set up opens the welcome screen and waits for
// its button: nothing is installed, nothing started (it reads this computer, and a few seconds of one model file to
// tell the time a download takes). Checked: that screen alone, its models against the farm's own table, the Electron it runs, no child process but Electron's own; then it is stopped by its process tree.
'use strict';
const assert = require('assert');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { spawn, execFileSync } = require('child_process');
const { connect } = require('../../shell/test/chat-harness/cdp.js');

if (!process.env.LOL_FARMAPP_WINDOW) { console.log('skip window.real: set LOL_FARMAPP_WINDOW=1 to run it (after an unpacked build)'); process.exit(0); }
if (process.platform !== 'win32') { console.log('skip window.real: written for the Windows build'); process.exit(0); }
const EXE = path.join(__dirname, '..', 'dist', 'win-unpacked', 'LlmOnLan Farm.exe');
if (!fs.existsSync(EXE)) { console.error(`FAIL window.real: no unpacked build at ${EXE}`); process.exit(1); }
const i = process.argv.indexOf('--cdp');
const CDP = i > 0 ? Number(process.argv[i + 1]) : 9372;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const root = fs.mkdtempSync(path.join(os.tmpdir(), 'lol-farmapp-window-'));
const ud = path.join(root, 'userData');
fs.mkdirSync(ud);
fs.writeFileSync(path.join(ud, 'farm-settings.json'), JSON.stringify({ autoUpdate: false }));
const env = { ...process.env };
delete env.ELECTRON_RUN_AS_NODE;
const child = spawn(EXE, [`--user-data-dir=${ud}`, `--remote-debugging-port=${CDP}`], { env, cwd: root, stdio: 'ignore', windowsHide: true });
const others = () => {   // processes the app started that are not Electron's own (a farm, an Ollama, a Python)
    const out = execFileSync('powershell.exe', ['-NoProfile', '-Command',
        `Get-CimInstance Win32_Process | Where-Object { $_.ParentProcessId -eq ${child.pid} -and $_.Name -ne 'LlmOnLan Farm.exe' } | ForEach-Object { $_.Name }`]).toString().trim();
    return out ? out.split(/\r?\n/) : [];
};

(async () => {
    const cdp = await connect({ port: CDP, match: /renderer[\\/]index\.html/, timeoutMs: 60000 });
    const ev = async (expression) => (await cdp.send('Runtime.evaluate', { expression, returnByValue: true })).result.value;
    let seen = null;
    for (let n = 0; n < 40; n++) {
        seen = await ev(`({ screens: [...document.querySelectorAll('main.screen')].filter((m) => !m.classList.contains('hidden')).map((m) => m.id),
            h1: (document.querySelector('#screen-welcome h1') || {}).textContent,
            button: (document.getElementById('btn-setup') || {}).textContent,
            list: [...document.querySelectorAll('#pick-computer, #pick-name, #pick-line, #pick-size, #pick-warning')].map((e) => e.textContent.replace(/\\s+/g, ' ').trim()),
            offered: [...document.querySelectorAll('#pick-list input')].map((e) => e.value),
            electron: (navigator.userAgent.match(/Electron\\/([\\d.]+)/) || [])[1] })`);
        if (seen.offered.length) break;
        await sleep(250);
    }
    // J20 step 3: the drawer's version and its Check for updates (GitHub's release feed, read only). A build with
    // +n<session> is the release it was built on: up to date, never "Couldn't check".
    const version = await ev(`(document.getElementById('app-version') || {}).textContent`);
    await ev(`document.getElementById('btn-check-update').click()`);
    let status = '';
    for (let n = 0; n < 60 && !status; n++) { await sleep(500); status = await ev(`(document.getElementById('update-status') || {}).textContent || ''`); }
    cdp.close();
    await sleep(2000);   // anything it would start on its own, given the time to start
    const started = others();
    assert.deepEqual(seen.screens, ['screen-welcome'], 'a profile never set up shows the welcome screen alone');
    assert.equal(seen.button, 'Install');
    // It offers the first setup's own table (farm/src/firstModel.js), the model that suits this computer first.
    const hw = await require('../../farm/src/systemInfo').detectHardware();
    assert.deepEqual(seen.offered, require('../../farm/src/firstModel').firstChoices(hw).choices.map((c) => c.id), JSON.stringify(seen.list));
    const pkgElectron = require(path.join(__dirname, '..', 'node_modules', 'electron', 'package.json')).version;
    assert.equal(seen.electron, pkgElectron, 'the window runs the Electron the app pins');
    assert.deepEqual(started, [], 'nothing started before the button');
    assert.match(version || '', /^v\d+\.\d+\.\d+/, `the drawer's version: ${version}`);
    assert.match(status, /^Up to date \(v[\w.+-]+\)\.$|^Version [\d.]+ is available\.$/, `Check for updates: ${status}`);
    console.log(`ok   window.real: the welcome screen alone on Electron ${seen.electron}, "${seen.h1}", button "${seen.button}"; nothing started; ${version}: ${status}`);
    for (const l of seen.list) console.log(`       · ${l}`);
})().catch((e) => { console.error(`FAIL window.real: ${e.message}`); process.exitCode = 1; }).finally(async () => {
    try { execFileSync('taskkill', ['/PID', String(child.pid), '/T', '/F'], { stdio: 'ignore' }); } catch { /* gone */ }
    for (let n = 0; n < 40 && child.exitCode === null; n++) await sleep(250);
    try { fs.rmSync(root, { recursive: true, force: true }); } catch { /* a file still held */ }
});
