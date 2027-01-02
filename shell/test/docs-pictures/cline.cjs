'use strict';
// The picture of the tutorial "Use the farm from VS Code, with Cline": the real VS Code and the real Cline, in a profile of
// their own, on a stand-in of a farm. It also answers two questions that were only read in Cline's program: does it change a
// file without asking, as installed, and which addresses does the extension ask for when it starts.
//   node test/docs-pictures/cline.cjs --code <Code.exe> --ext <an extensions folder that holds Cline> --work <a folder that does not exist yet>
//   node test/docs-pictures/cline.cjs --check          the stand-in and the recorder only: no VS Code, no window
// IT OPENS A WINDOW of VS Code: run it when nobody is at the computer. Nothing leaves: VS Code's way out is a recorder on this
// computer that writes the name of each address and refuses it. The person's own VS Code, settings and home are not used.
// It leaves <work>/results.json and the pictures of each step, and renderer/docs/img/cline.webp (under 155 KB).
// Written for VS Code 1.151 and Cline 4.1.30, the labels read in their files, then met for real on 2027-01-01.
const fs = require('fs'); const os = require('os'); const path = require('path'); const http = require('http');
const { spawn, execFileSync } = require('child_process');
const { getJson, sleep } = require('../chat-harness/cdp.js');
const arg = (n, d = '') => { const i = process.argv.indexOf(`--${n}`); return i < 0 ? d : process.argv[i + 1]; };
const has = (n) => process.argv.includes(`--${n}`);
const CDP = Number(arg('cdp', '9391')); const FARM = Number(arg('farm-port', '42391')); const EXITS = Number(arg('exits-port', '42392'));
const SHOWN = 'http://10.10.16.5:4000/v1';       // the address the other pictures show
const OUT = path.join(__dirname, '..', '..', 'renderer', 'docs', 'img', 'cline.webp');
const WORK = path.resolve(arg('work', path.join(os.tmpdir(), 'lol-cline-never')));
const PROJECT = path.join(WORK, 'poster');
const result = { asked: [], exits: {}, steps: [] };
const say = (s) => { console.log(s); result.steps.push(s); };

// ---- a farm that is not one: one model, and a reply that writes a file ----------------------------------------------
/** What the next reply writes: each message of ours names one file. */
let file = 'first.html';
function farm() {
    return http.createServer((q, r) => {
        let b = ''; q.on('data', (c) => { b += c; }); q.on('end', () => {
            result.asked.push(`${q.method} ${q.url}`);
            if (q.method === 'GET' && q.url === '/v1/models') { r.writeHead(200, { 'content-type': 'application/json' }); return r.end(JSON.stringify({ object: 'list', data: [{ id: 'assistant', object: 'model', owned_by: 'farm' }] })); }
            if (q.method !== 'POST' || q.url !== '/v1/chat/completions') { r.writeHead(404); return r.end(); }
            let m; try { m = JSON.parse(b); } catch { r.writeHead(400); return r.end(); }
            if (!result.agent) result.agent = q.headers['user-agent'];
            const last = m.messages[m.messages.length - 1]; const tool = (m.tools || []).find((t) => t.function && t.function.name === 'editor');
            const chunk = (delta, finish = null) => r.write(`data: ${JSON.stringify({ id: 'c1', object: 'chat.completion.chunk', created: 1, model: m.model, choices: [{ index: 0, delta, finish_reason: finish }] })}\n\n`);
            r.writeHead(200, { 'content-type': 'text/event-stream' }); chunk({ role: 'assistant', content: '' });
            if (last.role !== 'tool' && tool) {
                const args = { path: path.join(PROJECT, file), new_text: '<!doctype html>\n<title>Open day</title>\n<h1>Open day</h1>\n' };
                chunk({ content: 'I will write the page.' }); chunk({ tool_calls: [{ index: 0, id: `call_${result.asked.length}`, type: 'function', function: { name: 'editor', arguments: JSON.stringify(args) } }] }); chunk({}, 'tool_calls');
            } else { chunk({ content: 'The page is ready.' }); chunk({}, 'stop'); }
            r.end('data: [DONE]\n\n');
        });
    });
}
/** Every way out of VS Code: the name is written, the request refused. */
function exits() {
    const put = (h) => { result.exits[h] = (result.exits[h] || 0) + 1; };
    const s = http.createServer((q, r) => { let h = q.headers.host || '?'; try { h = new URL(q.url).host; } catch { /* the header's */ } put(h); r.writeHead(403); r.end(); });
    s.on('connect', (q, sock) => { put(q.url); sock.on('error', () => {}); sock.end('HTTP/1.1 403 Forbidden\r\n\r\n'); });
    return s;
}
const listen = (s, port) => new Promise((ok, no) => { s.once('error', no); s.listen(port, '127.0.0.1', () => ok(s)); });

// ---- VS Code, apart from the person's ---------------------------------------------------------------------------------
function start() {
    for (const n of ['code', 'ext', 'work']) if (!arg(n)) throw new Error(`--${n} is missing`);
    if (fs.existsSync(WORK)) throw new Error(`${WORK} exists: give a folder that does not`);
    if (!fs.readdirSync(arg('ext')).some((f) => /^saoudrizwan\.claude-dev-/.test(f))) throw new Error('no Cline in --ext');
    const home = path.join(WORK, 'home'); const ud = path.join(WORK, 'ud');
    for (const d of [PROJECT, path.join(home, 'Documents'), path.join(home, 'AppData', 'Roaming'), path.join(home, 'AppData', 'Local', 'Temp'), path.join(ud, 'User')]) fs.mkdirSync(d, { recursive: true });
    fs.writeFileSync(path.join(ud, 'User', 'settings.json'), JSON.stringify({
        'telemetry.telemetryLevel': 'off', 'update.mode': 'none', 'extensions.autoUpdate': false, 'extensions.autoCheckUpdates': false, 'extensions.ignoreRecommendations': true,
        'workbench.enableExperiments': false, 'workbench.startupEditor': 'none', 'workbench.tips.enabled': false, 'workbench.secondarySideBar.defaultVisibility': 'hidden', 'chat.disableAIFeatures': true,
        'security.workspace.trust.enabled': false, 'git.enabled': false, 'workbench.colorTheme': 'Light Modern', 'window.autoDetectColorScheme': false, 'window.commandCenter': false,
        'http.proxy': `http://127.0.0.1:${EXITS}`, 'http.noProxy': ['127.0.0.1', 'localhost'],
    }, null, 1));
    // Nothing of this program's own surroundings goes in, and its home is the work folder. PATH is Windows' alone: Cline asks
    // PowerShell where "Documents" is, and would make a folder in the person's; without PowerShell it takes the home above.
    const sys = process.env.SystemRoot || 'C:\\Windows'; const proxy = `http://127.0.0.1:${EXITS}`;
    const env = {
        SystemRoot: sys, windir: sys, SystemDrive: process.env.SystemDrive || 'C:', ComSpec: path.join(sys, 'System32', 'cmd.exe'), PATH: `${path.join(sys, 'System32')};${sys}`, PATHEXT: '.COM;.EXE;.BAT;.CMD',
        HOME: home, USERPROFILE: home, APPDATA: path.join(home, 'AppData', 'Roaming'), LOCALAPPDATA: path.join(home, 'AppData', 'Local'), TEMP: path.join(home, 'AppData', 'Local', 'Temp'), TMP: path.join(home, 'AppData', 'Local', 'Temp'),
        ProgramData: process.env.ProgramData || 'C:\\ProgramData', USERNAME: 'you', CLINE_DIR: path.join(home, '.cline'),
        HTTP_PROXY: proxy, HTTPS_PROXY: proxy, NO_PROXY: '127.0.0.1,localhost',
    };
    const child = spawn(arg('code'), [PROJECT, `--user-data-dir=${ud}`, `--extensions-dir=${path.resolve(arg('ext'))}`, `--remote-debugging-port=${CDP}`, '--new-window', '--skip-welcome', '--skip-release-notes', '--disable-workspace-trust',
        '--disable-telemetry', '--disable-updates', '--disable-crash-reporter', `--proxy-server=${proxy}`, '--force-device-scale-factor=1.5', '--disable-features=CalculateNativeWinOcclusion', '--disable-renderer-backgrounding', '--disable-backgrounding-occluded-windows'],
    { env, stdio: 'ignore', detached: true });
    child.on('error', (e) => { console.error(`VS Code did not start: ${e.message}`); process.exit(1); });
    child.unref(); return child.pid;
}

// ---- its pages, over CDP -----------------------------------------------------------------------------------------------
async function attach(type, match, ms = 60000) {
    const end = Date.now() + ms; let t = null;
    while (!t && Date.now() < end) { t = (await getJson(`http://127.0.0.1:${CDP}/json`).catch(() => [])).find((x) => x.type === type && match.test(x.url)); if (!t) await sleep(400); }
    if (!t) throw new Error(`no ${type} ${match}`);
    const ws = new WebSocket(t.webSocketDebuggerUrl); await new Promise((ok, no) => { ws.onopen = ok; ws.onerror = () => no(new Error('the debugger closed the door')); });
    let id = 0; const wait = new Map();
    ws.onmessage = (e) => { const m = JSON.parse(String(e.data)); const p = wait.get(m.id); if (!p) return; wait.delete(m.id); if (m.error) p[1](new Error(JSON.stringify(m.error))); else p[0](m.result); };
    ws.onclose = () => { for (const [, no] of wait.values()) no(new Error('VS Code closed')); wait.clear(); };
    const send = (method, params = {}) => new Promise((ok, no) => { const n = ++id; wait.set(n, [ok, no]); ws.send(JSON.stringify({ id: n, method, params })); });
    const ev = async (fn, ...a) => {
        const r = await send('Runtime.evaluate', { expression: `(${fn})(...${JSON.stringify(a)})`, awaitPromise: true, returnByValue: true, userGesture: true });
        if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception ? r.exceptionDetails.exception.description : r.exceptionDetails.text); return r.result.value;
    };
    const until = async (what, fn, ms2, ...a) => { const stop = Date.now() + ms2; let last; while (Date.now() < stop) { try { last = await ev(fn, ...a); if (last) return last; } catch (e) { last = e.message; } await sleep(250); } throw new Error(`waited ${ms2 / 1000} s for ${what}: ${String(last).slice(0, 200)}`); };
    return { send, ev, until };
}
/** In Cline's page (a page inside the webview's). `how`: 'text' finds what carries exactly these words (or begins with them,
 *  with a * at the end), 'after' the box that follows a label, 'css' a selector. Gives where it is, or null. */
const FIND = (how, what, act, value) => {
    const fr = document.querySelector('#active-frame'); const d = fr && fr.contentDocument; if (!d || !d.body) return null;
    const words = (e) => (e.textContent || '').replace(/\s+/g, ' ').trim().toLowerCase(); const seen = (e) => { const r = e.getBoundingClientRect(); return r.width > 2 && r.height > 2; };
    const BOX = 'input,textarea,vscode-text-field,vscode-dropdown,vscode-checkbox'; const all = [...d.querySelectorAll('*')].filter(seen);
    const want = what.toLowerCase(); const same = (e) => (want.endsWith('*') ? words(e).startsWith(want.slice(0, -1)) : words(e) === want);
    let e = null;
    if (how === 'css') e = all.find((x) => x.matches(what));
    else {
        const hits = all.filter(same); e = hits.filter((x) => !hits.some((y) => y !== x && x.contains(y)))[0] || null;      // the innermost
        if (e && how === 'after') { const own = e.closest('vscode-text-field,vscode-checkbox'); e = own || all.slice(all.indexOf(e) + 1).find((x) => x.matches(BOX)) || null; }
    }
    if (!e) return null;
    const host = e.closest('vscode-checkbox') || e;
    if (act === 'checked') return { checked: !!host.checked };
    if (act === 'value') return { value: String(e.value == null ? '' : e.value) };
    if (act === 'set' || act === 'show') {       // 'show' changes what is seen and tells nobody
        const box = e.shadowRoot ? e.shadowRoot.querySelector('input') : e; const kind = box instanceof d.defaultView.HTMLTextAreaElement ? 'HTMLTextAreaElement' : 'HTMLInputElement';
        Object.getOwnPropertyDescriptor(d.defaultView[kind].prototype, 'value').set.call(box, value); if (act === 'show') return { value };
        if (e.shadowRoot) e.value = value; for (const t of ['input', 'change']) e.dispatchEvent(new d.defaultView.Event(t, { bubbles: true, composed: true })); return { value };
    }
    e.scrollIntoView({ block: 'nearest' }); const r = e.getBoundingClientRect(); const f = fr.getBoundingClientRect(); return { rect: [r.x + f.x, r.y + f.y, r.width, r.height] };
};

async function main() {
    const servers = [await listen(farm(), FARM), await listen(exits(), EXITS)];
    if (has('check')) {
        const ask = (messages) => fetch(`http://127.0.0.1:${FARM}/v1/chat/completions`, { method: 'POST', body: JSON.stringify({ model: 'assistant', messages, tools: [{ type: 'function', function: { name: 'editor' } }] }) }).then((r) => r.text());
        const list = await getJson(`http://127.0.0.1:${FARM}/v1/models`); const one = await ask([{ role: 'user', content: 'x' }]); const two = await ask([{ role: 'tool', content: 'ok' }]);
        const out = await new Promise((ok, no) => { const q = http.request({ host: '127.0.0.1', port: EXITS, method: 'CONNECT', path: 'example.invalid:443' }); q.on('connect', (r) => ok(r.statusCode)); q.on('error', no); q.end(); });
        const good = list.data[0].id === 'assistant' && /"name":"editor"/.test(one) && /tool_calls"/.test(one) && /"stop"/.test(two) && out === 403 && result.exits['example.invalid:443'] === 1;
        for (const s of servers) s.close(); console.log(good ? 'check: the stand-in and the recorder answer as they should' : `check: WRONG ${JSON.stringify({ list, one, two, out })}`); process.exit(good ? 0 : 1);
    }
    const real = path.join(os.homedir(), 'Documents', 'Cline'); const before = fs.existsSync(real);
    const pid = start(); let w = null; let c = null;
    const shot = async (name, rings = []) => {
        await w.send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: 900, y: 860, button: 'none' });      // off the side bar's edge, which turns blue under it
        await w.ev((rs) => {
            document.getElementById('docs-rings')?.remove(); const box = document.createElement('div'); box.id = 'docs-rings'; box.style.cssText = 'position:fixed;inset:0;z-index:99999;pointer-events:none';
            for (const [n, [x, y, wd, ht]] of rs) {
                const ring = document.createElement('div'); ring.style.cssText = `position:absolute;left:${x - 5}px;top:${y - 5}px;width:${wd + 10}px;height:${ht + 10}px;border:3px solid #e5484d;border-radius:9px;box-sizing:border-box`;
                const dot = document.createElement('div'); dot.textContent = String(n); dot.style.cssText = 'position:absolute;left:-13px;top:-13px;width:24px;height:24px;border-radius:50%;background:#e5484d;color:#fff;font:700 14px/24px system-ui;text-align:center'; ring.append(dot); box.append(ring);
            } document.body.append(box);
        }, rings);
        await sleep(350); let bytes = null;
        for (const quality of [86, 74, 60, 45]) { bytes = Buffer.from((await w.send('Page.captureScreenshot', { format: 'webp', quality })).data, 'base64'); if (bytes.length < 155 * 1024) break; }
        fs.writeFileSync(path.join(WORK, `${name}.webp`), bytes); await w.ev(() => document.getElementById('docs-rings')?.remove()); say(`picture ${name}: ${Math.round(bytes.length / 1024)} KB`); return bytes;
    };
    try {
        w = await attach('page', /workbench\.html/, 90000); await w.send('Page.enable'); await w.send('Emulation.setFocusEmulationEnabled', { enabled: true });
        await w.send('Emulation.setDeviceMetricsOverride', { width: 1120, height: 900, deviceScaleFactor: 1.5, mobile: false });
        const press = async ([x, y, wd, ht]) => { for (const type of ['mouseMoved', 'mousePressed', 'mouseReleased']) await w.send('Input.dispatchMouseEvent', { type, x: x + wd / 2, y: y + ht / 2, button: type === 'mouseMoved' ? 'none' : 'left', clickCount: type === 'mouseMoved' ? 0 : 1 }); await sleep(350); };
        const ICON = () => { const e = [...document.querySelectorAll('.part.activitybar [aria-label]')].find((x) => /^Cline/.test(x.getAttribute('aria-label') || '')); if (!e) return null; const r = e.getBoundingClientRect(); return r.width ? [r.x, r.y, r.width, r.height] : null; };
        await press(await w.until('Cline’s icon', ICON, 60000));
        c = await attach('iframe', /^vscode-webview:.*claude-dev/i);
        // The side bar, wide enough for the form: its edge is dragged, as a person would.
        const edge = await w.until('the side bar', () => { const r = document.querySelector('.part.sidebar').getBoundingClientRect(); return r.width > 50 ? [r.right, r.y + r.height / 2] : null; }, 10000);
        for (const [type, x] of [['mouseMoved', edge[0]], ['mousePressed', edge[0]], ['mouseMoved', edge[0] + 60], ['mouseMoved', 660], ['mouseReleased', 660]]) await w.send('Input.dispatchMouseEvent', { type, x, y: edge[1], button: 'left', buttons: type === 'mouseReleased' ? 0 : 1, clickCount: 1 });
        await sleep(800);

        /** Where Cline's page is in the window: what is found in it moves by that much. */
        const at = async (how, what, ms = 15000) => { const { rect } = await c.until(`"${what}"`, FIND, ms, how, what); const o = await w.ev(() => { const f = [...document.querySelectorAll('iframe.webview')].map((x) => x.getBoundingClientRect()).find((r) => r.width > 50); return f ? [f.x, f.y] : [0, 0]; }); return [rect[0] + o[0], rect[1] + o[1], rect[2], rect[3]]; };
        const there = async (how, what) => !!(await c.ev(FIND, how, what).catch(() => null));
        const click = async (what, how = 'text') => press(await at(how, what));
        const fill = async (label, text) => { await at('after', label); await c.ev(FIND, 'after', label, 'set', text); await sleep(900); const v = (await c.ev(FIND, 'after', label, 'value')).value; if (v !== text && !/key/i.test(label)) throw new Error(`${label}: "${v}" in place of "${text}"`); };
        const tick = async (label, on) => { const is = async () => (await c.until(`"${label}"`, FIND, 15000, 'text', label, 'checked')).checked; const was = await is(); if (was !== on) await click(label); await sleep(500); if (await is() !== on) throw new Error(`${label} did not change`); return was; };

        // 2. the first page. Which one depends on a word from its maker's server: refused here, so the one with the choices is expected.
        await c.until('Cline’s first page', FIND, 60000, 'css', 'button,vscode-button'); await sleep(1500); await shot('1-first');
        result.firstPage = await there('text', 'Bring my own API key') ? 'How will you use Cline?' : 'the form at once';
        if (await there('text', 'Bring my own API key')) { await click('Bring my own API key'); await click('Continue'); }
        // 3 and 4. the farm
        await at('text', 'API Provider'); await click('#api-provider', 'css'); await c.ev(FIND, 'css', '#api-provider', 'set', 'OpenAI Comp'); await sleep(500); await click('OpenAI Compatible');
        await fill('Base URL', `http://127.0.0.1:${FARM}/v1`); await fill('OpenAI Compatible API Key', 'lol'); await sleep(2500);
        await click('#openai-compatible-model-picker', 'css'); await click('assistant'); await sleep(700);
        if (!await there('text', 'Context Window Size')) await click('Model Configuration');
        result.picturesTicked = (await c.until('Supports Images', FIND, 10000, 'text', 'Supports Images', 'checked')).checked; await tick('Supports Images', true);
        await fill('Context Window Size', '200000');
        if (!result.asked.includes('GET /v1/models')) throw new Error('Cline did not ask the farm for its list');
        // the picture: the farm's address as the other tutorials show it
        await at('text', 'API Provider'); await sleep(400); await c.ev(FIND, 'after', 'Base URL', 'show', SHOWN);
        const rings = []; for (const [n, how, what] of [[3, 'css', '#api-provider'], [3, 'after', 'Base URL'], [4, 'after', 'OpenAI Compatible API Key'], [4, 'css', '#openai-compatible-model-picker'], [4, 'after', 'Context Window Size']]) rings.push([n, await at(how, what)]);
        rings.unshift([2, await w.ev(ICON)]); const inView = rings.filter(([, r]) => r && r[1] > 0 && r[1] + r[3] < 900); if (inView.length < rings.length) say(`${rings.length - inView.length} ring(s) outside the picture`);
        const picture = await shot('2-form', inView);
        await c.ev(FIND, 'after', 'Base URL', 'show', `http://127.0.0.1:${FARM}/v1`);
        // that picture is the tutorial's as soon as it is taken: a fault in what follows does not lose it
        fs.writeFileSync(OUT, picture); say(`${OUT} written: look at it before it is committed`);
        await click('Continue'); const TASK = 'textarea';
        // Before the message box, Cline asks whether the folder is trusted (met in the first run of this script, 2027-01-01: its program had not told).
        for (let i = 0; i < 60 && !await there('css', TASK) && !await there('text', 'Trust folder'); i++) await sleep(250);
        result.asksTrust = await there('text', 'Trust folder'); if (result.asksTrust) { await shot('3-trust'); await click('Trust folder'); }
        await at('css', TASK, 30000); await shot('3-ready');

        // 5 and 6. Does it ask before it writes? Once as installed, once with "Edit files" cleared.
        const ask = async (name) => {
            file = name; await click(TASK, 'css'); await w.send('Input.insertText', { text: `Make ${name}: a page for the open day.` }); await sleep(300);
            if (!/open day/.test((await c.ev(FIND, 'css', TASK, 'value')).value)) await c.ev(FIND, 'css', TASK, 'set', `Make ${name}: a page for the open day.`);
            const n = result.asked.length; for (const type of ['rawKeyDown', 'char', 'keyUp']) await w.send('Input.dispatchKeyEvent', { type, key: 'Enter', code: 'Enter', windowsVirtualKeyCode: 13, ...(type === 'char' ? { text: '\r' } : {}) });
            for (let i = 0; i < 80 && result.asked.length === n; i++) await sleep(250); if (result.asked.length === n) throw new Error(`the message for ${name} never reached the stand-in`);
            for (let i = 0; i < 60; i++) { const written = fs.existsSync(path.join(PROJECT, name)); const asks = await there('text', 'Save'); if (written || asks) return { written, asks }; await sleep(250); }
            return { written: false, asks: false };
        };
        result.asInstalled = await ask('first.html'); say(`as installed: ${JSON.stringify(result.asInstalled)}`); await sleep(2500); await shot('4-as-installed');
        await click('[aria-label="Open auto-approve settings"]', 'css'); await sleep(500); result.editFilesAsInstalled = await tick('Edit files', false); result.webAsInstalled = await tick('Fetch web content', false); await shot('5-auto-approve', [[5, await at('text', 'Edit files')], [5, await at('text', 'Fetch web content')]]);
        await click('[aria-label="Close auto-approve settings"]', 'css');
        result.withoutEditFiles = await ask('second.html'); say(`"Edit files" cleared: ${JSON.stringify(result.withoutEditFiles)}`); await sleep(800);
        if (result.withoutEditFiles.asks) { await shot('6-save', [[6, await at('text', 'Save')]]); await click('Save'); await sleep(2500); result.savedAfterYes = fs.existsSync(path.join(PROJECT, 'second.html')); }
        // 5. the statistics: the gear is VS Code's, above Cline's page
        await press(await w.until('the gear', () => { const e = [...document.querySelectorAll('.part.sidebar .actions-container [aria-label]')].find((x) => /^Settings/.test(x.getAttribute('aria-label') || '')); if (!e) return null; const r = e.getBoundingClientRect(); return r.width ? [r.x, r.y, r.width, r.height] : null; }, 10000));
        await click('General'); result.reportingAsInstalled = await tick('Allow error and usage reporting', false); await shot('7-general', [[5, await at('text', 'Allow error and usage reporting')]]);
        result.ok = true;
    } catch (e) {
        result.ok = false; result.error = e.message; console.error(e.message);
        try { await shot('failed'); } catch { /* no window any more */ }
        try { fs.writeFileSync(path.join(WORK, 'failed.txt'), String(await c.ev(() => document.querySelector('#active-frame').contentDocument.body.innerText))); } catch { /* not that far */ }
    } finally {
        try { execFileSync('taskkill', ['/PID', String(pid), '/T', '/F'], { stdio: 'ignore' }); } catch { /* closed already */ }
        for (const s of servers) { s.close(); s.closeAllConnections(); }
        if (!before && fs.existsSync(real)) { result.madeOutside = real; console.error(`Cline made a folder outside the work folder: ${real}`); }
        if (fs.existsSync(WORK)) fs.writeFileSync(path.join(WORK, 'results.json'), JSON.stringify(result, null, 1));
        console.log(JSON.stringify({ ok: result.ok, exits: result.exits, agent: result.agent, asInstalled: result.asInstalled, withoutEditFiles: result.withoutEditFiles, firstPage: result.firstPage }, null, 1));
    }
    process.exit(result.ok ? 0 : 1);
}
process.on('uncaughtException', (e) => { console.error(e); process.exit(1); });
main().catch((e) => { console.error(e.message); process.exit(1); });
