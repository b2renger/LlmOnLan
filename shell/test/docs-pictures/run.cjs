'use strict';
// The pictures of the Docs tab (renderer/docs/img): the real client, driven as a person would, one picture a tutorial
// (scenes.cjs), so they are taken again at a release instead of going out of date (DOCUMENTATION_PLAN).
//   node test/docs-pictures/run.cjs --farm <self port> --sidecar <unpacked sidecar> [--only id,id] [--keep] [--attach]
// The client is this checkout's, on a profile of its own that is thrown away, sealed on the farm given: its name is on the
// pictures, so give it a plain one ("The school farm"). --keep leaves it open, --attach takes pictures in the one left open.
const fs = require('fs'); const os = require('os'); const path = require('path'); const http = require('http');
const { spawn, execFileSync } = require('child_process');
const { connect } = require('../chat-harness/cdp.js');
const SHELL = path.join(__dirname, '..', '..'); const OUT = path.join(SHELL, 'renderer', 'docs', 'img'); const CDP = 9379;
const arg = (n) => { const i = process.argv.indexOf(`--${n}`); return i < 0 ? '' : process.argv[i + 1]; }; const has = (n) => process.argv.includes(`--${n}`);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const get = (url) => new Promise((ok, no) => { http.get(url, (r) => { let b = ''; r.on('data', (c) => { b += c; }); r.on('end', () => { try { ok(JSON.parse(b)); } catch (e) { no(e); } }); }).on('error', no); });
const LEFT = path.join(os.tmpdir(), 'lol-docs-pictures.json');

async function start() {
    const farm = arg('farm'); const snap = await get(`http://127.0.0.1:${farm}/lol/self`);
    const root = fs.mkdtempSync(path.join(os.tmpdir(), 'lol-docs-')); const ud = path.join(root, 'userData'); fs.mkdirSync(path.join(root, 'work'), { recursive: true }); fs.mkdirSync(ud);
    fs.writeFileSync(path.join(ud, 'shell-settings.json'), JSON.stringify({ autoUpdate: false, launchAtLogin: false, autoScan: false, theme: 'light', manualPeers: [`127.0.0.1:${farm}`], selectedFarmId: snap.id, knownFarms: { [snap.id]: '127.0.0.1' } }));
    const env = { ...process.env, LOL_FED_GROUP: '239.255.43.98', LOL_FED_PORT: '42199', LOL_FED_HTTP_PORT: farm }; delete env.ELECTRON_RUN_AS_NODE; delete env.LOL_ENDPOINT;
    if (!env.LOL_DSH_DIR) env.LOL_DSH_DIR = path.join(SHELL, 'dsh', 'build', 'dsh-runtime');
    if (arg('sidecar')) execFileSync('cmd', ['/c', 'mklink', '/J', path.join(ud, 'sidecar'), path.resolve(arg('sidecar'))], { stdio: 'ignore' });
    const child = spawn(require('electron'), [SHELL, `--user-data-dir=${ud}`, `--remote-debugging-port=${CDP}`, '--force-device-scale-factor=1.5', '--disable-features=CalculateNativeWinOcclusion', '--disable-renderer-backgrounding', '--disable-backgrounding-occluded-windows'], { env, cwd: path.join(root, 'work'), stdio: 'ignore', detached: true });
    child.unref(); const left = { pid: child.pid, root }; fs.writeFileSync(LEFT, JSON.stringify(left)); return left;
}
async function stop({ pid, root }) {
    try { execFileSync('taskkill', ['/PID', String(pid), '/T', '/F'], { stdio: 'ignore' }); } catch { /* gone */ }
    await sleep(1500); const j = path.join(root, 'userData', 'sidecar'); if (fs.existsSync(j)) execFileSync('cmd', ['/c', 'rmdir', j]);      // the link only, before the folder: never what it points at
    if (!fs.existsSync(j)) fs.rmSync(root, { recursive: true, force: true, maxRetries: 10, retryDelay: 500 }); fs.rmSync(LEFT, { force: true });
}

/** A page of the client: the window, Open WebUI's, or the Docs' own window. */
async function page(match, type = 'page') {
    const cdp = type === 'page' ? await connect({ port: CDP, match, timeoutMs: 60000 }) : await webview(match);
    const ev = async (fn, ...args) => {
        const r = await cdp.send('Runtime.evaluate', { expression: `(${fn})(...${JSON.stringify(args)})`, awaitPromise: true, returnByValue: true, userGesture: true });
        if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception ? r.exceptionDetails.exception.description : r.exceptionDetails.text);
        return r.result.value;
    };
    const until = async (fn, ms = 20000, ...args) => { const end = Date.now() + ms; let last; while (Date.now() < end) { try { last = await ev(fn, ...args); if (last) return last; } catch (e) { last = String(e.message); } await sleep(200); } throw new Error(`waited ${ms} ms for ${String(fn).slice(0, 160)}: ${JSON.stringify(last)}`); };
    // A real click, where the thing is on the screen: what is hidden or covered is not pressed.
    const click = async (sel, text = '') => { const at = await until((s, t) => { const e = [...document.querySelectorAll(s)].find((x) => x.offsetParent !== null && (!t || x.textContent.trim().includes(t) || x.getAttribute('aria-label') === t)); if (!e) return null; e.scrollIntoView({ block: 'nearest' }); const r = e.getBoundingClientRect(); return r.width ? [r.x + r.width / 2, r.y + r.height / 2] : null; }, 15000, sel, text); for (const type of ['mouseMoved', 'mousePressed', 'mouseReleased']) await cdp.send('Input.dispatchMouseEvent', { type, x: at[0], y: at[1], button: type === 'mouseMoved' ? 'none' : 'left', clickCount: 1 }); await sleep(250); };
    const type_ = async (text) => { await cdp.send('Input.insertText', { text }); await sleep(120); };
    const key = async (k, code = k, vk = 0) => { for (const type of ['rawKeyDown', 'keyUp']) await cdp.send('Input.dispatchKeyEvent', { type, key: k, code, windowsVirtualKeyCode: vk }); await sleep(150); };
    return { cdp, ev, until, click, type: type_, key, sleep };
}
/** cdp.js finds 'page' targets; Open WebUI's is a 'webview'. */
async function webview(match) {
    for (let i = 0; i < 300; i++) {
        const t = (await get(`http://127.0.0.1:${CDP}/json`).catch(() => [])).find((x) => x.type === 'webview' && match.test(x.url));
        if (t) { const ws = new WebSocket(t.webSocketDebuggerUrl); let id = 0; const wait = new Map(); await new Promise((ok, no) => { ws.onopen = ok; ws.onerror = no; }); ws.onmessage = (e) => { const m = JSON.parse(String(e.data)); const p = wait.get(m.id); if (p) { wait.delete(m.id); if (m.error) p[1](new Error(JSON.stringify(m.error))); else p[0](m.result); } }; const send = (method, params = {}) => new Promise((ok, no) => { id += 1; wait.set(id, [ok, no]); ws.send(JSON.stringify({ id, method, params })); }); await send('Emulation.setFocusEmulationEnabled', { enabled: true }); return { send, close: () => ws.close() }; }
        await sleep(500);
    }
    throw new Error('Open WebUI did not open');
}

(async () => {
    const left = has('attach') ? JSON.parse(fs.readFileSync(LEFT, 'utf8')) : await start(); let bad = 0;
    try {
        const w = await page(/renderer[\\/]index\.html/); await w.until(() => window.LolChat && document.querySelector('#status-dot.ready') && 1, 60000);
        const owui = arg('sidecar') || has('attach') ? () => page(/^http:\/\/(127\.0\.0\.1|localhost):/, 'webview') : null;
        /** The picture of the window, with a numbered ring around what each step presses. @param {string} id @param {Array<[number|string, number[]]>} rings */
        const shoot = async (id, rings, of = w) => {
            await of.ev((rs) => { document.getElementById('docs-rings')?.remove(); const box = document.createElement('div'); box.id = 'docs-rings'; box.style.cssText = 'position:fixed;inset:0;z-index:2147483000;pointer-events:none'; for (const [n, [x, y, wd, ht]] of rs) { const r = document.createElement('div'); r.style.cssText = `position:absolute;left:${x - 5}px;top:${y - 5}px;width:${wd + 10}px;height:${ht + 10}px;border:3px solid #e8590c;border-radius:10px;box-shadow:0 0 0 2px #fff8`; const b = document.createElement('span'); b.textContent = n; b.style.cssText = `position:absolute;${x > 24 ? 'left:-14px' : 'right:-14px'};${y > 24 ? 'top:-14px' : 'bottom:-14px'};min-width:24px;height:24px;border-radius:12px;background:#e8590c;color:#fff;font:700 14px/24px system-ui;text-align:center`; r.append(b); box.append(r); } document.body.append(box); }, rings);
            await sleep(350);
            for (const quality of [82, 68, 52, 38]) { const r = await of.cdp.send('Page.captureScreenshot', { format: 'webp', quality }); const b = Buffer.from(r.data, 'base64'); if (b.length < 155 * 1024 || quality === 38) { fs.writeFileSync(path.join(OUT, `${id}.webp`), b); console.log(`${id}  ${Math.round(b.length / 1024)} KB, quality ${quality}`); break; } }
            await of.ev(() => document.getElementById('docs-rings')?.remove());
        };
        const S = require('./scenes.cjs'); const ids = arg('only') ? arg('only').split(',') : S.order;
        const say = (await import('file://' + path.join(SHELL, 'renderer', 'docs', 'tutorials.mjs').replace(/\\/g, '/'))).TUTORIALS;
        for (const id of ids) {
            const t = say.find((x) => x.id === id); const words = t.steps.filter(Array.isArray).map((s) => s[1].fr);
            try { await S.scenes[id]({ w, owui, page, shoot: (rings = [], of) => shoot(id, rings, of), words, sleep, view: async (v) => { await w.ev((x) => document.querySelector(`.viewseg-btn[data-view="${x}"]`).click(), v); await sleep(400); }, at: (sel, text = '', of = w) => of.until((s, x) => { const e = [...document.querySelectorAll(s)].find((n) => n.offsetParent !== null && (!x || n.textContent.trim().includes(x) || n.getAttribute('aria-label') === x)); if (!e) return null; const r = e.getBoundingClientRect(); return r.width ? [r.x, r.y, r.width, r.height] : null; }, 15000, sel, text) }); } catch (e) { bad += 1; console.log(`${id}  NOT TAKEN: ${String(e.message).slice(0, 600)}`); await w.cdp.send('Page.captureScreenshot', { format: 'webp', quality: 60 }).then((r) => fs.writeFileSync(path.join(os.tmpdir(), `lol-docs-${id}.webp`), Buffer.from(r.data, 'base64'))).catch(() => {}); }
        }
    } finally { if (!has('keep') && !has('attach')) await stop(left); }
    if (process.argv.includes('--stop')) await stop(left);
    process.exit(bad ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
