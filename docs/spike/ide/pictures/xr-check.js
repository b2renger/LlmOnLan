// The skill webxr-quest: does a page that a model wrote for a headset work, as far as a computer can tell? Each folder's index.html
// in the client's Electron, in a hidden window, over http on this computer only:
//   screen   no headset: the page draws, and says no error;
//   headset  with xr-standin.js: each button of the page is pressed with a real click until one asks for a session; what it asks
//            for, both eyes drawn, the far things hidden behind the "real" wall on the left of the view (three.js's own depth
//            code), pinches, and the way back to the screen;
//   nodepth  the same session without the headset's depth, to compare;
//   refused  the person says no: the page says something in words, and draws on.
//   env -u ELECTRON_RUN_AS_NODE [IDE_NO_GPU=1] [XR_PICTURES=<dir>] shell/node_modules/electron/dist/electron.exe docs/spike/ide/pictures/xr-check.js <dir> [...]
// One JSON line a folder. What it cannot prove is written at the head of xr-standin.js.
process.on('uncaughtException', (e) => { console.log('STOPPED', (e && e.stack) || e); process.exit(1); });
const ASKED = /xr-check\.js$/.test(process.argv[1] || '');   // started by its name, not required by another script (Electron sets no require.main)
const { app, BrowserWindow, session } = require('electron');
const fs = require('fs'); const http = require('http'); const path = require('path');
if (process.env.IDE_NO_GPU === '1') { app.disableHardwareAcceleration(); app.commandLine.appendSwitch('enable-unsafe-swiftshader'); }
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.json': 'application/json' };
const serve = (dir) => new Promise((ok) => { const s = http.createServer((q, r) => { const f = path.join(dir, decodeURIComponent(new URL(q.url, 'http://x').pathname).replace(/^\/+/, '') || 'index.html'); if (!f.startsWith(path.resolve(dir)) || !fs.existsSync(f) || !fs.statSync(f).isFile()) { r.writeHead(404).end(); return; } r.writeHead(200, { 'content-type': TYPES[path.extname(f)] || 'application/octet-stream' }).end(fs.readFileSync(f)); }); s.listen(0, '127.0.0.1', () => ok(s)); });
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

/** How many different colours the picture has, a point in 12: 1 or 2 is an empty page. */
const colours = (img) => { const b = img.toBitmap(); const set = new Set(); for (let i = 0; i < b.length; i += 48) set.add((b[i] >> 4) << 8 | (b[i + 1] >> 4) << 4 | b[i + 2] >> 4); return set.size; };

async function open(url, how, dir) {
    const win = new BrowserWindow({ show: false, width: 960, height: 540, useContentSize: true, webPreferences: { offscreen: true, sandbox: false, contextIsolation: false, nodeIntegration: false, preload: path.join(__dirname, 'xr-standin.js'), additionalArguments: [`--xr-standin=${how}`], partition: `xr-${how}-${Date.now()}`, backgroundThrottling: false } });
    const errors = []; const outside = [];   // a drawing that the graphics layer refuses is only a warning in the console: it counts, once
    win.webContents.on('console-message', (e) => { const gl = (e.message.match(/GL_INVALID.*/) || [])[0]; if (e.level === 'error' || (gl && !errors.includes(gl))) errors.push((gl || e.message).slice(0, 200)); });
    win.webContents.session.webRequest.onBeforeRequest((d, cb) => { const out = !/^(http:\/\/127\.0\.0\.1|data:|blob:|devtools:)/.test(d.url); if (out) outside.push(d.url.slice(0, 120)); cb({ cancel: out }); });
    await win.loadURL(url); await wait(1500);
    const run = (code, click = false) => win.webContents.executeJavaScript(code, click);
    const shot = async (name) => { const img = await win.webContents.capturePage(); if (process.env.XR_PICTURES) fs.writeFileSync(path.join(process.env.XR_PICTURES, `${path.basename(dir)}-${name}.png`), img.toPNG()); return colours(img); };
    return { win, errors, outside, run, shot };
}
const WORDS = 'document.body.innerText.replace(/\\s+/g, " ").trim().slice(0, 400)';
/** Press the page's buttons, one after the other, until a session is asked for. `want`: the mode to look for first. */
async function press(p, want) {
    const n = await p.run('document.querySelectorAll("button, [role=button], a[href=\\"#\\"]").length');
    for (let i = 0; i < n; i += 1) {
        const before = await p.run('__xr.asked.length');
        const label = await p.run(`(() => { const b = document.querySelectorAll('button, [role=button], a[href="#"]')[${i}]; if (!b || b.disabled) return ''; b.click(); return b.textContent.trim() || '?'; })()`, true);
        await wait(700);
        const asked = await p.run('__xr.asked.map((a) => ({ ...a }))');
        if (asked.length > before && (!want || asked.at(-1).mode === want)) return { label, asked: asked.at(-1) };
        if (asked.length > before) { await p.run('__xr.session && !__xr.session.over && __xr.session.end().catch(() => {})'); await wait(300); }
    }
    return null;
}
/** What three.js put in the picture: how many points are drawn (not see-through) left and right of the middle of the view, for each
 *  eye; the mean of every frame in `ms` milliseconds, longer than a swing: a thing that comes nearer than the wall is rightly seen there for a while. In VR everything is drawn. */
const READ = (ms) => `new Promise((ok) => { const sum = [0, 0, 0, 0]; let frames = 0; setTimeout(() => { s.requestAnimationFrame = was; const mean = sum.map((v) => Math.round(v / Math.max(1, frames))); ok({ frames, leftEye: mean.slice(0, 2), rightEye: mean.slice(2) }); }, ${ms}); const c = document.querySelector('canvas'); const gl = c.getContext('webgl2'); const s = __xr.session; const was = s.requestAnimationFrame.bind(s);
  s.requestAnimationFrame = (f) => was((t, fr) => { f(t, fr); { frames += 1; const w = gl.drawingBufferWidth, h = gl.drawingBufferHeight; const b = new Uint8Array(w * h * 4); gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.readPixels(0, 0, w, h, gl.RGBA, gl.UNSIGNED_BYTE, b); const n = [0, 0, 0, 0]; for (let y = 0; y < h; y += 1) for (let x = 0; x < w; x += 1) if (b[(y * w + x) * 4 + 3] > 8) n[Math.min(3, Math.floor(x / (w / 4)))] += 1; n.forEach((v, i) => { sum[i] += v; }); } }); })`;

/** Did the real wall (left) hide something that is drawn there without depth, and nothing on the right? Hands stay in front of the wall:
 *  a fifth of the points gone is enough. null: nothing was drawn on the left even without depth. */
const hidden = (on, off) => { const gone = (k, i) => 1 - on[k][i] / Math.max(1, off[k][i]); const eyes = ['leftEye', 'rightEye']; return eyes.some((k) => off[k][0] < 20) ? null : eyes.every((k) => gone(k, 0) > 0.2 && gone(k, 0) > gone(k, 1) + 0.2); };

module.exports = { serve, open, press, colours, wait, WORDS };
if (ASKED) app.whenReady().then(async () => {
    for (const dir of process.argv.slice(2).filter((a) => !a.startsWith('--') && !/xr-check\.js$/.test(a) && a !== '.')) {
        if (!fs.existsSync(path.join(dir, 'index.html'))) { console.log(JSON.stringify({ dir: path.basename(dir), none: true })); continue; }
        const server = await serve(dir); const url = `http://127.0.0.1:${server.address().port}/index.html`; const row = { dir: path.basename(dir) };
        try {
            const a = await open(url, 'none', dir); row.screen = { colours: await a.shot('screen'), errors: a.errors, outside: a.outside, says: await a.run(WORDS) }; a.win.destroy();
            const b = await open(url, 'yes', dir); const got = await press(b, process.env.XR_MODE || '');
            row.headset = { pressed: got };
            if (got) {
                await wait(600); row.headset.eyes = await b.run(READ(7000)); await b.shot('headset');
                row.headset.features = await b.run('__xr.session && __xr.session.enabledFeatures');
                await b.run('["selectstart", "select", "selectend"].forEach((t) => { __xr.session.press(0, t); __xr.session.press(1, t); })'); await wait(400);
                row.headset.frames = await b.run('__xr.frames');
                if (await b.run('!!window.__all')) row.headset.pieces = await b.run('window.__all');   // a page that counts for itself what its code reached
                await b.run('!__xr.session.over && __xr.session.end()'); await wait(700);
                row.headset.after = { colours: await b.shot('after'), says: await b.run(WORDS) };
            }
            row.headset.errors = [...b.errors, ...await b.run('__xr.errors.slice(0, 3)')]; b.win.destroy();
            // The same without the headset's depth: what is behind the wall is then drawn on it. This is what shows that it was hidden, not absent.
            if (got && got.asked.mode === 'immersive-ar') { const d = await open(url, 'nodepth', dir); if (await press(d, 'immersive-ar')) { await wait(600); row.nodepth = { eyes: await d.run(READ(7000)), features: await d.run('__xr.session.enabledFeatures') }; await d.shot('nodepth'); row.hidden = hidden(row.headset.eyes, row.nodepth.eyes); } d.win.destroy(); }
            const c = await open(url, 'refuse', dir); const no = await press(c); await wait(300);
            row.refused = { asked: !!no, says: await c.run(WORDS), errors: c.errors, colours: await c.shot('refused') }; c.win.destroy();
        } catch (e) { row.stopped = String((e && e.message) || e); for (const w of BrowserWindow.getAllWindows()) w.destroy(); }
        server.close(); console.log(JSON.stringify(row));
    }
    app.quit();
});
if (ASKED) app.on('window-all-closed', () => { /* quit is ours */ });
