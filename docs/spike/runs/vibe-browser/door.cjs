// VIBE_BROWSER_PLAN, the trial: what Electron's own debugging port opens (what Playwright's --cdp-endpoint would need). A scratch app with
// two hidden windows in two separate sessions, one holding a made-up private page. Then a plain Node program, given nothing, reads both.
//   node door.cjs        (starts Electron on this same file)
process.on('uncaughtException', (e) => { console.log('STOPPED', e && e.stack || e); process.exit(1); });
const path = require('path'), { spawn } = require('child_process');
if (process.versions.electron) {
    const { app, BrowserWindow } = require('electron');
    app.disableHardwareAcceleration(); app.setPath('userData', path.join(process.env.TRIAL_WORK, 'door'));
    app.whenReady().then(async () => {
        for (const [partition, words] of [['chat', 'PRIVATE-CONVERSATION'], ['page', 'the page of the agent']]) {
            const w = new BrowserWindow({ show: false, webPreferences: { partition, sandbox: true } });
            await w.loadURL('data:text/html,<title>' + partition + '</title><p>' + words);
        }
        console.log('READY');
    });
    app.on('window-all-closed', () => {});
} else (async () => {
    const { ELECTRON_RUN_AS_NODE, ...env } = process.env;
    const exe = path.join(process.env.LOL_REPO, 'shell', 'node_modules', 'electron', 'dist', 'electron.exe');
    const app = spawn(exe, ['--remote-debugging-port=0', __filename], { env, stdio: ['ignore', 'pipe', 'pipe'], windowsHide: true });
    let said = ''; app.stdout.on('data', (d) => (said += d)); app.stderr.on('data', (d) => (said += d));
    for (let i = 0; i < 100 && !(/READY/.test(said) && /DevTools listening/.test(said)); i++) await new Promise((r) => setTimeout(r, 100));
    const port = (/ws:\/\/([\d.]+:\d+)\//.exec(said) || [])[1]; console.log('listens on', port);
    const list = await (await fetch(`http://${port}/json/list`)).json(); console.log('windows it shows to any program here:', list.map((t) => t.title).join(', '));
    for (const t of list) { const ws = new WebSocket(t.webSocketDebuggerUrl); await new Promise((r) => (ws.onopen = r)); const got = new Promise((r) => (ws.onmessage = (m) => r(JSON.parse(m.data)))); ws.send(JSON.stringify({ id: 1, method: 'Runtime.evaluate', params: { expression: 'document.body.innerText' } })); console.log(' read from', t.title + ':', (await got).result.result.value); ws.close(); }
    app.kill(); process.exit(0);
})();
