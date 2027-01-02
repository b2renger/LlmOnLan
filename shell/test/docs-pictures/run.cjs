'use strict';
// The pictures of the Docs tab (renderer/docs/img): the real client, driven as a person would, one picture a tutorial
// (scenes.cjs), so they are taken again at a release instead of going out of date (DOCUMENTATION_PLAN).
//   node test/docs-pictures/run.cjs --farm <self port, or host:port> --sidecar <unpacked sidecar> [--only id,id] [--keep] [--attach]
// The client is this checkout's, on a profile of its own that is thrown away, sealed on the farm given: its name is on the
// pictures, so give it a plain one ("The school farm"). --keep leaves it open, --attach takes pictures in the one left open; --attach --stop closes it.
// --show <folder>: no picture of a tutorial, but every "Show me" pressed and its ring checked (show.cjs); what it saw goes in that folder. --missing: also, with nothing open, what each other step says.
// --rings: no picture written; at each one, the ring of "Show me" (docs/show.mjs) for that step is compared with the picture's.
// --senses <folder>: the files of src/main/senses.ts, by their names there, for the picture of a Watch box.
const fs = require('fs'); const os = require('os'); const path = require('path'); const http = require('http');
const { spawn, execFileSync } = require('child_process');
const { connect } = require('../chat-harness/cdp.js');
const SHELL = path.join(__dirname, '..', '..'); const OUT = path.join(SHELL, 'renderer', 'docs', 'img'); 
const arg = (n) => { const i = process.argv.indexOf(`--${n}`); return i < 0 ? '' : process.argv[i + 1]; }; const has = (n) => process.argv.includes(`--${n}`);
const CDP = Number(arg('cdp') || 9379);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const get = (url) => new Promise((ok, no) => { http.get(url, (r) => { let b = ''; r.on('data', (c) => { b += c; }); r.on('end', () => { try { ok(JSON.parse(b)); } catch (e) { no(e); } }); }).on('error', no); });
const LEFT = path.join(os.tmpdir(), `lol-docs-pictures-${CDP}.json`);

async function start() {
    const [host, farm] = arg('farm').includes(':') ? arg('farm').split(':') : ['127.0.0.1', arg('farm')]; const snap = await get(`http://${host}:${farm}/lol/self`);
    const root = fs.mkdtempSync(path.join(os.tmpdir(), 'lol-docs-')); const ud = path.join(root, 'userData'); fs.mkdirSync(path.join(root, 'work'), { recursive: true }); fs.mkdirSync(ud);
    fs.writeFileSync(path.join(ud, 'shell-settings.json'), JSON.stringify({ autoUpdate: false, launchAtLogin: false, autoScan: false, theme: 'light', manualPeers: [`${host}:${farm}`], selectedFarmId: snap.id, knownFarms: { [snap.id]: host } }));
    const env = { ...process.env, LOL_FED_GROUP: '239.255.43.98', LOL_FED_PORT: '42199', LOL_FED_HTTP_PORT: farm }; delete env.ELECTRON_RUN_AS_NODE; delete env.LOL_ENDPOINT;
    if (!env.LOL_DSH_DIR) env.LOL_DSH_DIR = path.join(SHELL, 'dsh', 'build', 'dsh-runtime');
    if (arg('senses')) fs.cpSync(arg('senses'), path.join(ud, 'senses'), { recursive: true });
    // Open WebUI: the released one (its folder holds launcher.py). An unpacked client runs "<command> serve" from its logs
    // folder, so the command is that Python, and "serve" a file there that does what launcher.py does.
    const box = path.resolve(arg('sidecar')); fs.mkdirSync(path.join(ud, 'logs')); env.LOL_SIDECAR_CMD = path.join(box, 'python', process.platform === 'win32' ? 'python.exe' : 'bin/python3');
    fs.writeFileSync(path.join(ud, 'logs', 'serve'), 'import sys\nfrom open_webui import app\nsys.argv = ["open-webui", "serve"] + sys.argv[1:]\napp()\n');
    const child = spawn(require('electron'), ['-r', path.join(__dirname, 'quiet.cjs'), SHELL, `--user-data-dir=${ud}`, `--remote-debugging-port=${CDP}`, `--inspect=127.0.0.1:${CDP + 1}`, '--force-device-scale-factor=1.5', '--disable-features=CalculateNativeWinOcclusion', '--disable-renderer-backgrounding', '--disable-backgrounding-occluded-windows', ...(process.env.LOL_HARNESS_NO_GPU ? ['--disable-gpu', '--enable-unsafe-swiftshader'] : [])], { env, cwd: path.join(root, 'work'), stdio: 'ignore', detached: true });
    child.unref(); const left = { pid: child.pid, root }; fs.writeFileSync(LEFT, JSON.stringify(left)); return left;
}
async function stop({ pid, root }) {
    try { execFileSync('taskkill', ['/PID', String(pid), '/T', '/F'], { stdio: 'ignore' }); } catch { /* gone */ }
    await sleep(1500); fs.rmSync(root, { recursive: true, force: true, maxRetries: 10, retryDelay: 500 }); fs.rmSync(LEFT, { force: true });
}

/** Where a thing is, when a person could press it: seen, and nothing over it. `still`: where it is now, nothing scrolled. Runs in the page. */
const WHERE = (s, x, still) => {
    const roots = [document, ...[...document.querySelectorAll('*')].map((e) => e.shadowRoot).filter(Boolean)];      // the film's player draws its buttons in one
    for (const root of roots) for (const e of root.querySelectorAll(s)) {
        if (x && !e.textContent.trim().includes(x) && e.getAttribute('aria-label') !== x) continue;
        if (!still) e.scrollIntoView({ block: 'nearest' }); const r = e.getBoundingClientRect(); if (r.width < 3 || r.height < 3) continue;
        const top = root.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2); if (top && (e.contains(top) || top.contains(e) || top.closest('label') === e.closest('label') && e.closest('label'))) return [r.x, r.y, r.width, r.height];
    }
    return null;
};
/** A page of the client: the window, Open WebUI's, or the Docs' own window. */
async function page(match, type = 'page') {
    const cdp = type === 'page' ? await connect({ port: CDP, match, timeoutMs: 60000 }) : await guest(match, type);
    if (type === 'page') await cdp.send('Emulation.setFocusEmulationEnabled', { enabled: true });      // the screen of the computer may sleep: the page would count as hidden, and LlmOnLan rests its panels then
    const ev = async (fn, ...args) => {
        const r = await cdp.send('Runtime.evaluate', { expression: `(${fn})(...${JSON.stringify(args)})`, awaitPromise: true, returnByValue: true, userGesture: true });
        if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception ? r.exceptionDetails.exception.description : r.exceptionDetails.text);
        return r.result.value;
    };
    const until = async (fn, ms = 20000, ...args) => { const end = Date.now() + ms; let last; while (Date.now() < end) { try { last = await ev(fn, ...args); if (last) return last; } catch (e) { last = String(e.message); } await sleep(200); } throw new Error(`waited ${ms} ms for ${fn === WHERE ? "" : String(fn).slice(0, 160)} ${JSON.stringify(args)}: ${JSON.stringify(last)}`); };
    // A real click, where the thing is on the screen.
    const press = async ([x, y, wd, ht]) => { for (const type of ['mouseMoved', 'mousePressed', 'mouseReleased']) await cdp.send('Input.dispatchMouseEvent', { type, x: x + wd / 2, y: y + ht / 2, button: type === 'mouseMoved' ? 'none' : 'left', clickCount: 1 }); await sleep(250); };
    const click = async (sel, text = '') => press(await until(WHERE, 5000, sel, text));
    const type_ = async (text) => { await cdp.send('Input.insertText', { text }); await sleep(120); };
    const key = async (k, code = k, vk = 0) => { for (const type of ['rawKeyDown', 'keyUp']) await cdp.send('Input.dispatchKeyEvent', { type, key: k, code, windowsVirtualKeyCode: vk }); await sleep(150); };
    const files = async (sel, paths) => { const { root } = await cdp.send('DOM.getDocument', {}); const { nodeId } = await cdp.send('DOM.querySelector', { nodeId: root.nodeId, selector: sel }); await cdp.send('DOM.setFileInputFiles', { nodeId, files: paths }); };
    return { cdp, ev, until, click, press, type: type_, key, files, sleep };
}
/** A function run in the client's own program (not its page), from its debugger: `require` there is main's. */
async function inMain(fn, value) {
    const ws = new WebSocket((await get(`http://127.0.0.1:${CDP + 1}/json`))[0].webSocketDebuggerUrl); await new Promise((ok, no) => { ws.onopen = ok; ws.onerror = no; });
    const said = new Promise((ok) => { ws.onmessage = (e) => { const m = JSON.parse(String(e.data)); if (m.id === 1) ok(m.result); }; });
    ws.send(JSON.stringify({ id: 1, method: 'Runtime.evaluate', params: { expression: `(${fn})(${JSON.stringify(value)})`, returnByValue: true } }));
    const r = await said; ws.close(); if (r.exceptionDetails || !r.result) throw new Error(`the client's program: ${JSON.stringify(r).slice(0, 300)}`); return r.result.value;
}
/** The system's file window cannot be pressed from here: the next one opened answers with this file. Only that window is
 *  replaced, from the client's own debugger; what asks for it and what is done with the file are the client's. */
async function pick(file) {
    const code = (f) => { const d = process.mainModule.require('electron').dialog; const own = d.showOpenDialog; d.showOpenDialog = async (...a) => { d.showOpenDialog = own; globalThis.lolPicked = a[a.length - 1].title; return { canceled: false, filePaths: [f] }; }; return 'set'; };
    const r = await inMain(code, file); if (r !== 'set') throw new Error(`the file window: ${r}`);
}
/** cdp.js finds 'page' targets; Open WebUI's is a 'webview', a project's page an 'iframe'. */
async function guest(match, type) {
    for (let i = 0; i < 300; i++) {
        const t = (await get(`http://127.0.0.1:${CDP}/json`).catch(() => [])).find((x) => x.type === type && match.test(x.url));
        if (t) { const ws = new WebSocket(t.webSocketDebuggerUrl); let id = 0; const wait = new Map(); await new Promise((ok, no) => { ws.onopen = ok; ws.onerror = no; }); ws.onmessage = (e) => { const m = JSON.parse(String(e.data)); const p = wait.get(m.id); if (p) { wait.delete(m.id); if (m.error) p[1](new Error(JSON.stringify(m.error))); else p[0](m.result); } }; const send = (method, params = {}) => new Promise((ok, no) => { id += 1; wait.set(id, [ok, no]); ws.send(JSON.stringify({ id, method, params })); }); await send('Emulation.setFocusEmulationEnabled', { enabled: true }); return { send, close: () => ws.close() }; }
        await sleep(500);
    }
    throw new Error(`no ${type} ${match}`);
}

(async () => {
    const left = has('attach') ? JSON.parse(fs.readFileSync(LEFT, 'utf8')) : await start(); let bad = 0;
    try {
        const w = await page(/renderer[\\/]index\.html/); await w.until(() => window.LolChat && document.querySelector('#status-dot.ready') && 1, 150000);
        let chat = null; const owui = async () => (chat = chat || await page(/^http:\/\/(127\.0\.0\.1|localhost):/, 'webview'));
        /** Where a thing is in the window; oat: in Open WebUI's page, which starts under our bar. */
        const at = (sel, text = '') => w.until(WHERE, 5000, sel, text);
        const seen = (sel) => w.ev(WHERE, sel, '', true);
        const oat = async (sel, text = '') => { const o = await owui(); const [x, y, wd, ht] = await o.until(WHERE, 5000, sel, text); const [ox, oy] = await at('#owui'); return [x + ox, y + oy, wd, ht]; };
        /** The page of a project or of a film, in its frame: its own clicks, and where its things are in the window. */
        const inFrame = async (frameSel) => { const p = await page(/^http:\/\/(127\.0\.0\.1|localhost):\d+\//, 'iframe'); return { p, at: async (sel, text = '') => { const [x, y, wd, ht] = await p.until(WHERE, 8000, sel, text); const [ox, oy] = await w.ev((s) => { const r = document.querySelector(s).getBoundingClientRect(); return [r.x, r.y]; }, frameSel); return [x + ox, y + oy, wd, ht]; } }; };
        /** The picture, with a numbered ring around what each step presses, cropped around them. @param {string} id @param {Array<[number|string, number[]]>} rings @param {{ all?: boolean, crop?: number[], min?: number[] }} [how] */
        const dress = (to) => { const walk = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT); for (let n = walk.nextNode(); n; n = walk.nextNode()) for (const [a, b] of to) if (n.data.includes(a)) n.data = n.data.split(a).join(b); for (const i of document.querySelectorAll('input:not(.graph-part input)')) for (const [a, b] of to) if (i.value.includes(a)) i.value = i.value.split(a).join(b); };
        const { RINGS } = await import('file://' + path.join(SHELL, 'renderer', 'docs', 'show.mjs').replace(/\\/g, '/')); const met = new Set();
        /** "Show me" against the picture: what its table names, now on the screen, and the picture's ring for the same step. */
        const compare = async (id, rings) => {
            for (const n of new Set(rings.map(([k]) => k))) {
                const ring = RINGS[`${id}.${n}`]; if (!ring) { console.log(`-    ${id}.${n}: no "Show me"`); continue; }
                const r = await w.ev((sel) => { const e = [...document.querySelectorAll(sel)].find((x) => x.checkVisibility() && x.getBoundingClientRect().width > 4); if (!e) return null; const b = e.getBoundingClientRect(); return [b.x, b.y, b.width, b.height].map(Math.round); }, Array.isArray(ring) ? ring[0] : ring);
                const same = r && rings.some(([k, p]) => k === n && Math.max(0, Math.min(r[0] + r[2], p[0] + p[2]) - Math.max(r[0], p[0])) * Math.max(0, Math.min(r[1] + r[3], p[1] + p[3]) - Math.max(r[1], p[1])) > 0.6 * Math.min(r[2] * r[3], p[2] * p[3]));
                met.add(`${id}.${n}`); if (!same) bad += 1; console.log(`${same ? 'yes ' : 'NO  '} ${id}.${n}  ${JSON.stringify(r)}${same ? '' : ` and the picture's ${JSON.stringify(rings.filter(([k]) => k === n).map(([, p]) => p.map(Math.round)))}`}`);
            }
        };
        const shoot = async (id, rings, how = {}) => {
            if (has('rings')) { await compare(id, rings); return; }
            if (chat) await chat.ev(dress, [['AN-A6000PRO', 'Studio'], ['AN-A6000', 'Studio']]);
            await w.ev(dress, [['127.0.0.1', '10.10.16.5'], ['AN-A6000PRO', 'Studio'], ['AN-A6000', 'Studio'], ['fake-ollama:1b', 'assistant'], ['external · ', ''], [left.root, 'C:\\Users\\you'], ...(how.dress || [])]);
            await w.ev((rs) => { document.getElementById('docs-rings')?.remove(); if (document.activeElement && document.activeElement.matches('.viewseg-btn')) document.activeElement.blur(); const box = document.createElement('div'); box.id = 'docs-rings'; box.popover = 'manual'; box.style.cssText = 'position:fixed;inset:0;width:100vw;height:100vh;max-width:none;max-height:none;margin:0;padding:0;border:0;background:none;overflow:visible;pointer-events:none'; for (const [n, [x, y, wd, ht], low] of rs) { const r = document.createElement('div'); r.style.cssText = `position:absolute;left:${x - 4}px;top:${y - 4}px;width:${wd + 8}px;height:${ht + 8}px;border:3px solid #e8590c;border-radius:10px;box-sizing:border-box`; const b = document.createElement('span'); b.textContent = n; b.style.cssText = `position:absolute;${x > 24 ? 'left:-15px' : 'right:-15px'};${y > 24 && !low ? 'top:-15px' : 'bottom:-15px'};min-width:24px;height:24px;border-radius:12px;background:#e8590c;color:#fff;font:700 14px/24px system-ui;text-align:center`; r.append(b); box.append(r); } document.body.append(box); box.showPopover(); }, rings);
            const [W, H] = await w.ev(() => [innerWidth, innerHeight]); let clip = how.crop;
            if (!clip && !how.all && rings.length) {
                const x0 = Math.min(...rings.map(([, r]) => r[0])) - 28; const y0 = Math.min(...rings.map(([, r]) => r[1])) - 28; const x1 = Math.max(...rings.map(([, r]) => r[0] + r[2])) + 28; const y1 = Math.max(...rings.map(([, r]) => r[1] + r[3])) + 28;
                const wd = Math.min(W, Math.max(x1 - x0, (how.min || [760])[0])); const ht = Math.min(H, Math.max(y1 - y0, (how.min || [0, 430])[1])); clip = [Math.min(Math.max(0, (x0 + x1 - wd) / 2), W - wd), Math.min(Math.max(0, (y0 + y1 - ht) / 2), H - ht), wd, ht];
            }
            const cut = (clip || [0, 0, W, H]).map(Math.round); await sleep(350);
            // The whole window, then the part: a capture with a clip moves Open WebUI's page, which is a page in the page.
            const png = (await w.cdp.send('Page.captureScreenshot', { format: 'png' })).data;
            const got = await w.ev(async (data, [x, y, wd, ht]) => { const bmp = await createImageBitmap(new Blob([Uint8Array.from(atob(data), (c) => c.charCodeAt(0))], { type: 'image/png' })); const k = bmp.width / innerWidth; const c = document.createElement('canvas'); c.width = Math.round(wd * k); c.height = Math.round(ht * k); c.getContext('2d').drawImage(bmp, -x * k, -y * k); for (const q of [0.86, 0.74, 0.6, 0.45]) { const b = await new Promise((r) => c.toBlob(r, 'image/webp', q)); if (b.size < 155 * 1024 || q === 0.45) return await new Promise((r) => { const f = new FileReader(); f.onload = () => r(String(f.result).split(',')[1]); f.readAsDataURL(b); }); } }, png, cut);
            const bytes = Buffer.from(got, 'base64'); fs.writeFileSync(path.join(OUT, `${id}.webp`), bytes); console.log(`${id}  ${cut[2]}x${cut[3]}  ${Math.round(bytes.length / 1024)} KB`);
            await w.ev(() => document.getElementById('docs-rings')?.remove());
        };
        const S = require('./scenes.cjs'); const ids = arg('only') ? arg('only').split(',') : has('stop') || has('show') ? [] : S.order;
        const say = (await import('file://' + path.join(SHELL, 'renderer', 'docs', 'tutorials.mjs').replace(/\\/g, '/'))).TUTORIALS;
        const view = async (v) => { await w.click(`.viewseg-btn[data-view="${v}"]`); await sleep(400); };
        if (has('show')) bad += await require('./show.cjs')({ w, page, view, inMain, sleep, out: path.resolve(arg('show')), missing: has('missing') });
        for (const id of ids) {
            const t = say.find((x) => x.id === id); const words = t.steps.filter(Array.isArray).map((s) => s[1].fr);
            // as a person who starts again: nothing left open by the tutorial before
            await w.ev(() => { for (const b of document.querySelectorAll("#prefs-close")) if (!document.querySelector("#prefs-backdrop").classList.contains("hidden")) b.click(); document.body.click(); });
            try { await S.scenes[id]({ w, owui, page, shoot: (rings = [], how) => shoot(id, rings, how), words, sleep, view, at, seen, oat, inFrame, pick, inMain, files: path.join(__dirname, 'files'), farm: () => get(`http://${arg('farm').includes(':') ? arg('farm') : `127.0.0.1:${arg('farm')}`}/lol/self`) }); } catch (e) { bad += 1; console.log(`${id}  NOT TAKEN: ${String(e.message).slice(0, 500)}`); await w.cdp.send('Page.captureScreenshot', { format: 'png' }).then((r) => fs.writeFileSync(path.join(os.tmpdir(), `lol-docs-${id}.png`), Buffer.from(r.data, 'base64'))).catch(() => {}); }
        }
        if (has('rings')) console.log(`compared ${met.size}; no picture's ring for: ${Object.keys(RINGS).filter((k) => !met.has(k) && ids.includes(k.split('.')[0])).join(' ')}`);
    } finally { if (!has('keep') && !has('attach')) await stop(left); }
    if (process.argv.includes('--stop')) await stop(left);
    process.exit(bad ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
