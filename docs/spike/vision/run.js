// The vision test in LlmOnLan's own Electron: electron docs/spike/vision/run.js <folder made by build.mjs> [seconds a job] [out] [only jobs named so]
const { app, BrowserWindow } = require('electron');
const fs = require('fs');
const path = require('path');
const [dir, s, out, only] = process.argv.slice(process.argv.findIndex((a) => a.endsWith('run.js')) + 1);
app.setPath('userData', path.join(path.resolve(dir), '..', `electron-data-${process.pid}`));
app.whenReady().then(async () => {
    const w = new BrowserWindow({ width: 1000, height: 900, webPreferences: { backgroundThrottling: false } });
    w.webContents.session.webRequest.onBeforeRequest((d, cb) => { if (/^(https?|wss?):/.test(d.url)) console.log('OUTSIDE REQUEST', d.url); cb({ cancel: /^(https?|wss?):/.test(d.url) }); });
    w.webContents.on('console-message', (e) => {
        const m = String(e.message);
        if (m.startsWith('ROW ')) { const x = JSON.parse(m.slice(4)); console.log(x.error ? `${x.name}: ${x.error}` : `${x.name}: ${x.fps.toFixed(1)} a second, middle ${x.ms.toFixed(1)} ms, slow ${x.p95.toFixed(1)}, start ${x.startS.toFixed(2)} s, ${x.mb} MB, found ${x.found} ${x.what}`); }
        else if (e.level === 'error') console.log('page:', m.slice(0, 300));
    });
    await w.loadFile(path.join(path.resolve(dir), 'test.html'), { query: { s: s || '6', ...(only ? { only } : {}) } });
    const r = await w.webContents.executeJavaScript('test()', true);
    console.log(r.graphics, '|', r.cores, 'threads');
    if (out) {
        fs.writeFileSync(out + '.json', JSON.stringify(r, null, 1));
        const h = await w.webContents.executeJavaScript('document.documentElement.scrollHeight'); w.setContentSize(1000, Math.min(h, 2400));
        await new Promise((ok) => setTimeout(ok, 500));
        fs.writeFileSync(out + '.png', (await w.webContents.capturePage()).toPNG());
    }
    app.quit();
});
