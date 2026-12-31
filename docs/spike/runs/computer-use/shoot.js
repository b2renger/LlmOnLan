// Electron, one hidden window, no graphics card: each page in two themes and two sizes -> PNG, the targets' boxes, the accessibility tree.
process.on('uncaughtException', (e) => { console.log('STOPPED', e && e.stack || e); process.exit(1); });
const { app, BrowserWindow } = require('electron'); const fs = require('fs'); const path = require('path');
const { PAGES, TARGETS, html } = require('./pages.js');
app.disableHardwareAcceleration(); app.setPath('userData', path.join(__dirname, 'profile'));
const OUT = path.join(__dirname, 'shots'); fs.mkdirSync(OUT, { recursive: true });
app.whenReady().then(async () => {
    const win = new BrowserWindow({ show: false, width: 800, height: 600, webPreferences: { offscreen: true } });
    const cdp = win.webContents.debugger; const truth = {}; const trees = {}; const bad = [];
    await win.loadURL('about:blank'); cdp.attach('1.3'); const send = (m, p) => cdp.sendCommand(m, p);
    for (const [w, h] of [[1280, 800], [1920, 1080]]) for (const theme of ['light', 'dark']) for (const page of Object.keys(PAGES)) {
        await send('Emulation.setDeviceMetricsOverride', { width: w, height: h, deviceScaleFactor: 1, mobile: false });
        const f = path.join(OUT, `${page}.html`); fs.writeFileSync(f, html(page, theme)); await win.loadFile(f); await new Promise((r) => setTimeout(r, 250));
        const boxes = await win.webContents.executeJavaScript(`[...document.querySelectorAll('[data-t]')].map((e) => { const r = e.getBoundingClientRect(); const cx = r.x + r.width / 2, cy = r.y + r.height / 2; const at = document.elementFromPoint(cx, cy); return { t: e.dataset.t, x: r.x, y: r.y, w: r.width, h: r.height, free: !!at && (e === at || e.contains(at)) }; })`);
        for (const b of boxes) if (!b.free || b.x < 0 || b.y < 0 || b.x + b.w > w || b.y + b.h > h) bad.push([page, theme, w, b]);
        const key = `${page}-${theme}-${w}`; truth[key] = { w, h, boxes: Object.fromEntries(boxes.map((b) => [b.t, b])) };
        const shot = await send('Page.captureScreenshot', { format: 'png' }); const png = Buffer.from(shot.data, 'base64'); fs.writeFileSync(path.join(OUT, `${key}.png`), png);
        if (png.readUInt32BE(16) !== w || png.readUInt32BE(20) !== h) bad.push([key, 'size', png.readUInt32BE(16), png.readUInt32BE(20)]);
        if (theme === 'light') {
            const { nodes } = await send('Accessibility.getFullAXTree', {}); const rows = [];
            for (const n of nodes) { if (n.ignored || !['button', 'link', 'textbox', 'searchbox', 'combobox', 'checkbox', 'switch', 'slider', 'MenuListPopup', 'columnheader'].includes(n.role?.value) || !n.backendDOMNodeId) continue;
                const { object } = await send('DOM.resolveNode', { backendNodeId: n.backendDOMNodeId }); const { result } = await send('Runtime.callFunctionOn', { objectId: object.objectId, functionDeclaration: 'function(){return this.dataset?.t||""}', returnByValue: true });
                rows.push({ role: n.role.value, name: n.name?.value || '', t: result.value }); }
            trees[`${page}-${w}`] = rows;
        }
        // One copy with the boxes drawn on it, to look at.
        await win.webContents.executeJavaScript(`for (const e of document.querySelectorAll('[data-t]')) { const r = e.getBoundingClientRect(); const d = document.createElement('div'); d.style.cssText = 'position:fixed;outline:2px solid red;pointer-events:none;left:'+r.x+'px;top:'+r.y+'px;width:'+r.width+'px;height:'+r.height+'px'; document.body.append(d); }; 0`);
        const drawn = await send('Page.captureScreenshot', { format: 'png' }); fs.writeFileSync(path.join(OUT, `drawn-${key}.png`), Buffer.from(drawn.data, 'base64'));
    }
    fs.writeFileSync(path.join(__dirname, 'truth.json'), JSON.stringify(truth, null, 1)); fs.writeFileSync(path.join(__dirname, 'trees.json'), JSON.stringify(trees, null, 1));
    const seen = new Set(Object.values(truth).flatMap((v) => Object.keys(v.boxes))); console.log('targets', seen.size, 'missing', Object.keys(TARGETS).filter((t) => !seen.has(t)), 'bad', JSON.stringify(bad)); app.exit(0);
});
