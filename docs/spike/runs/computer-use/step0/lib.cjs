// What every stage shares: the gates, starting and stopping, cua-driver over stdio, Chrome over its debug port, the farm's model.
const fs = require('fs'); const path = require('path'); const { spawn, execFileSync, spawnSync } = require('child_process');
const ROOT = path.resolve(__dirname, '..'); const S = path.resolve(ROOT, '../../..'); const OUT = path.join(ROOT, 'out'); const RUN = path.join(ROOT, 'run'); const HOME = path.join(ROOT, 'home');
for (const d of [OUT, RUN, HOME]) fs.mkdirSync(d, { recursive: true });
const LAUNCH = path.join(__dirname, 'launch.exe'); const DRIVER = path.join(ROOT, 'driver', 'cua-driver-rs-0.91.0-windows-x86_64', 'cua-driver.exe'); const BASH = 'C:/Program Files/Git/bin/bash.exe';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms)); const now = () => new Date().toLocaleTimeString('fr-FR'); const say = (...a) => console.log(now(), ...a);
const slash = (p) => p.replace(/\\/g, '/');

// ---- the gates: our turn, memory, the locks, the time allowed
const locks = []; const kids = []; let watcher = null;
function mem(gb = 12) { const r = spawnSync(BASH, [slash(path.join(S, 'ten', 'mem.sh')), String(gb)], { encoding: 'utf8' }); return { ok: r.status === 0, text: (r.stdout || '').trim() }; }
function lock(verb, name, wait) { const r = spawnSync(BASH, [slash(path.join(S, 'ten', 'lock.sh')), verb, name, 'computer-use', String(wait || 0)], { encoding: 'utf8' }); return { ok: r.status === 0, text: (r.stdout || '').trim() }; }
function gate(minutes, names, gb) {
    if (!fs.existsSync(path.join(ROOT, 'GO'))) throw new Error('not our turn: step0/GO is not there');
    const m = mem(gb); say('memory:', m.text); if (!m.ok) throw new Error('not enough memory, or on hold');
    for (const n of names) { const l = lock('take', n, 1500); if (!l.ok) throw new Error(`the lock ${n}: ${l.text}`); locks.push(n); }
    setTimeout(() => stop(`the ${minutes} minutes allowed are over`), minutes * 60000).unref();
    setInterval(() => { const x = mem(); if (!x.ok) stop(`memory: ${x.text}`); }, 20000).unref();
}
const onStop = []; // what no job holds, such as a window of Settings
function stop(why) { say('STOPPED:', why); for (const f of onStop.splice(0)) try { f(); } catch { } for (const k of [...kids, watcher?.child]) try { k?.kill(); } catch { } for (const n of locks.splice(0)) lock('free', n); process.exit(1); }
process.on('uncaughtException', (e) => stop(e && e.stack || e)); process.on('unhandledRejection', (e) => stop(e && e.stack || e)); process.on('SIGINT', () => stop('by hand')); process.on('SIGTERM', () => stop('by hand'));

// ---- starting: always through launch.exe, on a desktop of our own or on the real one without the focus, always in a job
let n = 0;
function start(tag, where, exe, args, { env = {}, below = false, stdio = ['pipe', 'pipe', 'pipe'] } = {}) {
    const pids = path.join(RUN, `${Date.now()}-${++n}-${tag}.pids`);
    const child = spawn(LAUNCH, ['run', where, '4', below ? 'below' : 'normal', pids, exe, ...args], { env: { ...process.env, ...env }, stdio, windowsHide: true });
    child.err = ''; child.stderr?.on('data', (d) => { child.err = (child.err + d).slice(-4000); }); kids.push(child);
    child.pids = () => { try { return fs.readFileSync(pids, 'utf8').trim().split(/\r?\n/).map((l) => l.split('\t')); } catch { return []; } }; child.gone = new Promise((r) => child.on('exit', (c) => { child.code = c; r(c); }));
    return child;
}
async function first(child, ms = 8000) { for (const t = Date.now(); Date.now() - t < ms; await sleep(50)) { const p = child.pids(); if (p.length) return +p[0][0]; if (child.code != null) break; } throw new Error(`it did not start: ${child.err}`); }
async function end(child) { try { child.stdin?.end(); } catch { } await Promise.race([child.gone, sleep(3000)]); if (child.code == null) { child.kill(); await child.gone; } }
const hands = (...a) => { const r = spawnSync(LAUNCH, a.map(String), { encoding: 'utf8', windowsHide: true, timeout: 30000 }); if (r.status) throw new Error(`${a[0]}: ${(r.stderr || '').trim()}`); const t = r.stdout.trim(); try { return JSON.parse(t); } catch { return t; } };

// ---- the watcher on the real desktop: did one of our windows come to the front?
function watch() {
    const child = spawn(LAUNCH, ['watch'], { stdio: ['pipe', 'pipe', 'ignore'], windowsHide: true }); const seen = []; let text = '';
    child.stdout.on('data', (d) => { text += d; for (let i; (i = text.indexOf('\n')) >= 0; text = text.slice(i + 1)) { const [k, v] = text.slice(0, i).trim().split(' '); seen.push([k, +v]); } });
    watcher = { child, async end() { child.stdin.end(); await new Promise((r) => child.on('exit', r)); const ours = new Set(kids.flatMap((k) => k.pids().map((p) => +p[0]))); return { frontChanges: seen.filter((x) => x[0] === 'front').length - 1, oursInFront: seen.filter((x) => x[0] === 'front' && ours.has(x[1])).length, touches: seen.find((x) => x[0] === 'touches')?.[1] }; } };
    return watcher;
}

// ---- the end: every process with its start time, and what is left of them
function left() {
    const rows = fs.readdirSync(RUN).filter((f) => f.endsWith('.pids')).flatMap((f) => fs.readFileSync(path.join(RUN, f), 'utf8').trim().split(/\r?\n/).filter(Boolean).map((l) => [f.replace(/^\d+-\d+-|\.pids$/g, ''), ...l.split('\t')]));
    // By our folder in the command line, and by number with the same start time (a number alone can be someone else's by now).
    const known = rows.map((r) => `${r[1]}|${r[2]}`).join(','); const script = `$ErrorActionPreference='SilentlyContinue'; $known='${known}'.Split(','); Get-CimInstance Win32_Process | ForEach-Object { $s=$_.CreationDate.ToString('yyyy-MM-dd HH:mm:ss'); $s1=$_.CreationDate.AddSeconds(1).ToString('yyyy-MM-dd HH:mm:ss'); if (($_.CommandLine -like '*computer-use?step0*' -and $_.Name -notmatch '^(bash|powershell|node)\\.exe$') -or $known -contains "$($_.ProcessId)|$s" -or $known -contains "$($_.ProcessId)|$s1") { "$($_.ProcessId)\t$($_.Name)\t$s" } }`;
    const file = path.join(RUN, 'left.ps1'); fs.writeFileSync(file, script.replace(/\\t/g, '`t')); const ps = execFileSync('powershell', ['-NoProfile', '-NonInteractive', '-ExecutionPolicy', 'Bypass', '-File', file], { encoding: 'utf8', windowsHide: true }).trim().split(/\r?\n/).filter(Boolean);
    return { started: rows, running: ps };
}
async function finish(name, result) {
    for (const k of kids) if (k.code == null) await end(k); if (watcher) result.watch = await watcher.end(); for (const l of locks.splice(0)) lock('free', l);
    const l = left(); result.strays = strays(); if (result.strays.length) say('LEFT OUTSIDE OUR FOLDER:', result.strays); result.processes = l.started.length; result.left = l.running; result.at = new Date().toString(); fs.writeFileSync(path.join(OUT, `${name}.json`), JSON.stringify(result, null, 1));
    say('processes started so far:', l.started.length, '| still running:', l.running.length ? l.running : 'none'); if (result.watch) say('our windows in front:', result.watch.oursInFront, '| changes of the window in front:', result.watch.frontChanges); say('written:', path.join(OUT, `${name}.json`)); process.exit(0);
}

// ---- cua-driver: no reports, no home but ours, only these windows, only these calls
const none = { optional: true, allowed: [] }; const only = (...v) => ({ optional: true, allowed: v });
function policy({ pids, windows, press, pictures }) {
    const pid = { allowed: pids }; const win = windows ? { allowed: windows } : { min: 1 }; const rules = [
        { tool: 'list_windows', constraints: { pid, app: none } },
        { tool: 'get_window_state', constraints: { pid, window_id: win, ...(pictures ? {} : { include_screenshot: { allowed: [false] }, screenshot_out_file: none }) } }];
    if (press) rules.push({ tool: 'click', constraints: { pid, element_token: { pattern: '^s[0-9a-f]+:[0-9]+$' }, x: none, y: none, target: none, hold: none, modifier: none, capture_id: none, coordinate_space: none, debug_image_out: none, button: only('left'), count: only(1), delivery_mode: { allowed: ['background'] }, scope: only('window'), action: press === 'select' ? { allowed: ['select'] } : none } });
    return JSON.stringify({ excluded_apps: { password_managers: true }, allow: { rules } }, null, 1); // JSON is YAML
}
async function driver(where, rules) {
    const file = path.join(RUN, `policy-${Date.now()}.yaml`); fs.writeFileSync(file, policy(rules));
    const env = { DO_NOT_TRACK: '1', CUA_TELEMETRY: '0', CUA_TELEMETRY_ENABLED: '0', CUA_DRIVER_RS_TELEMETRY_ENABLED: '0', CUA_DRIVER_POLICY_FILE: file, HOME, USERPROFILE: HOME, LOCALAPPDATA: path.join(HOME, 'local'), APPDATA: path.join(HOME, 'roaming'), CUA_HOME: HOME, CUA_DRIVER_RS_HOME: path.join(HOME, '.cua-driver'), CUA_DRIVER_TELEMETRY_HOME: path.join(HOME, '.cua-driver'), CUA_DRIVER_BROWSER_PROFILE_ROOT: path.join(HOME, 'browser'), TEMP: path.join(HOME, 'temp'), TMP: path.join(HOME, 'temp') };
    fs.mkdirSync(env.LOCALAPPDATA, { recursive: true }); fs.mkdirSync(env.APPDATA, { recursive: true }); fs.mkdirSync(env.TEMP, { recursive: true });
    const child = start('driver', where, process.env.BENCH_DRIVER || DRIVER, process.env.BENCH_DRIVER ? JSON.parse(process.env.BENCH_DRIVER_ARGS) : ['mcp', '--direct', '--legacy-mcp', '--no-overlay'], { env }); let text = '', id = 0; const wait = new Map();
    child.stdout.setEncoding('utf8'); child.stdout.on('data', (d) => { text += d; for (let i; (i = text.indexOf('\n')) >= 0; text = text.slice(i + 1)) { let m; try { m = JSON.parse(text.slice(0, i)); } catch { continue; } wait.get(m.id)?.(m); wait.delete(m.id); } });
    const send = (method, params, ms = 45000) => new Promise((ok, no) => { const k = ++id; const t = setTimeout(() => { wait.delete(k); no(new Error(`cua-driver: no answer to ${method} ${params?.name || ''} | ${child.err.slice(-600)}`)); }, ms); child.gone.then((c) => no(new Error(`cua-driver ended (${c}): ${child.err.slice(-900)}`))); wait.set(k, (m) => { clearTimeout(t); m.error ? no(new Error(`cua-driver: ${JSON.stringify(m.error)}`)) : ok(m.result); }); child.stdin.write(`${JSON.stringify({ jsonrpc: '2.0', id: k, method, params })}\n`); });
    const hello = await send('initialize', { protocolVersion: '2025-06-18', capabilities: {}, clientInfo: { name: 'bench', version: '0' } }); child.stdin.write(`${JSON.stringify({ jsonrpc: '2.0', method: 'notifications/initialized' })}\n`);
    const call = async (name, args) => { const t = Date.now(); const r = await send('tools/call', { name, arguments: args }); return { ms: Date.now() - t, error: !!r.isError, data: r.structuredContent || {}, text: (r.content || []).filter((c) => c.type === 'text').map((c) => c.text).join('\n') }; };
    return { child, hello, call, tools: async () => (await send('tools/list', {})).tools,
        async read(pid, window_id, extra = {}) { const r = await call('get_window_state', { pid, window_id, tree_format: 'elements', include_screenshot: false, max_elements: 2000, timeout_ms: 8000, ...extra }); const e = r.data.elements || []; const o = r.data.observations || []; return { ...r, rows: e, notes: o, snapshot: r.data.snapshot_id, cut: !!r.data.truncated }; },
        press: (pid, element_token, action) => call('click', { pid, element_token, delivery_mode: 'background', ...(action ? { action } : {}) }), end: () => end(child) };
}

// ---- Chrome: ours alone, an empty profile, no account, no window that takes the focus
const CHROME = 'C:/Program Files/Google/Chrome/Application/chrome.exe';
// On the real desktop a window must stay outside every screen: Windows or Chrome may bring it back in. Then it ends at once.
async function offScreen(child) { const s = hands('screens'); for (let i = 0; i < 40; i++) { const w = hands('wins', 'default', child.pids().map((p) => p[0]).join(',')).filter((x) => x.visible && !x.minimised && x.w > 60 && x.h > 60); if (w.some((x) => x.x < s.x + s.w && x.x + x.w > s.x && x.y < s.y + s.h && x.y + x.h > s.y)) { child.kill(); throw new Error('its window came onto the screen: ended'); } if (w.length && i > 8) return; await sleep(100); } }
// What cua-driver would leave in the person's own folders if ours did not hold it.
const strays = () => [path.join(process.env.USERPROFILE, '.cua-driver'), ...['cua-driver', 'CuaDriver', 'Cua'].map((n) => path.join(process.env.LOCALAPPDATA, n))].filter((p) => fs.existsSync(p));
async function chrome(where) {
    const profile = path.join(ROOT, `profile-${Date.now()}`); fs.mkdirSync(profile);
    // A Chrome that waits for its update puts it in place at the first start with no other Chrome open: that one is the person's, so not by us.
    if (fs.existsSync(path.join(path.dirname(CHROME), 'new_chrome.exe')) && !/chrome\.exe/i.test(execFileSync('tasklist', ['/FI', 'IMAGENAME eq chrome.exe'], { encoding: 'latin1' }))) throw new Error('Chrome waits for an update and no Chrome is open: not started');
    const child = start('chrome', where, CHROME, [`--user-data-dir=${profile}`, '--no-first-run', '--no-default-browser-check', '--disable-sync', '--disable-background-networking', '--disable-component-update', '--disable-default-apps', '--disable-extensions', '--disable-breakpad', '--noerrdialogs', '--mute-audio', '--password-store=basic', '--disable-gpu', '--force-device-scale-factor=1', '--window-size=1296,940', `--window-position=${where === 'default' ? '4000,60' : '20,20'}`, '--disable-features=CalculateNativeWinOcclusion,Translate,OptimizationHints,MediaRouter', '--disable-backgrounding-occluded-windows', '--disable-renderer-backgrounding', '--remote-debugging-port=0', 'about:blank'], { stdio: ['ignore', 'ignore', 'pipe'] });
    const pid = await first(child); if (where === 'default') await offScreen(child); let port; for (const t = Date.now(); !port; await sleep(100)) { try { port = fs.readFileSync(path.join(profile, 'DevToolsActivePort'), 'utf8').split('\n')[0].trim(); } catch { } if (Date.now() - t > 30000) throw new Error(`Chrome gave no debug port: ${child.err}`); }
    let tab; for (let i = 0; i < 50 && !tab; i++) { tab = (await (await fetch(`http://127.0.0.1:${port}/json/list`)).json()).find((x) => x.type === 'page'); await sleep(100); }
    const ws = new WebSocket(tab.webSocketDebuggerUrl); await new Promise((r, j) => { ws.onopen = r; ws.onerror = j; }); let id = 0; const wait = new Map(); const events = [];
    ws.onmessage = (e) => { const m = JSON.parse(e.data); if (m.id) { wait.get(m.id)?.(m); wait.delete(m.id); } else events.push(m.method); };
    const send = (method, params = {}) => new Promise((ok, no) => { const k = ++id; const t = setTimeout(() => no(new Error(`Chrome: no answer to ${method}`)), 30000); wait.set(k, (m) => { clearTimeout(t); m.error ? no(new Error(`${method}: ${m.error.message}`)) : ok(m.result); }); ws.send(JSON.stringify({ id: k, method, params })); });
    const js = async (expression) => { const r = await send('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true }); if (r.exceptionDetails) throw new Error(`page: ${r.exceptionDetails.exception?.description || r.exceptionDetails.text}`); return r.result.value; };
    await send('Page.enable'); await send('Runtime.enable'); await send('Network.enable');
    return { child, pid, profile, send, js,
        async open(url, settle = 400) { await send('Network.emulateNetworkConditions', { offline: false, latency: 0, downloadThroughput: -1, uploadThroughput: -1 }); events.length = 0; await send('Page.navigate', { url }); for (const t = Date.now(); !events.includes('Page.loadEventFired') && Date.now() - t < 45000;) await sleep(50); await sleep(settle); await send('Network.emulateNetworkConditions', { offline: true, latency: 0, downloadThroughput: 0, uploadThroughput: 0 }); },
        async picture(file) { const { data } = await send('Page.captureScreenshot', { format: 'png' }); const b = Buffer.from(data, 'base64'); fs.writeFileSync(file, b); return { file, w: b.readUInt32BE(16), h: b.readUInt32BE(20) }; },
        async end() { ws.close(); child.kill(); await child.gone; await sleep(500); try { fs.rmSync(profile, { recursive: true, force: true, maxRetries: 5 }); } catch { } } };
}

// ---- the farm's model: one request at a time, nothing but the list or the picture and the question
const MODEL = process.env.BENCH_MODEL || 'http://10.10.16.84:4000/v1/chat/completions'; const usage = { calls: 0, ms: 0 };
const tool = (description, properties) => [{ type: 'function', function: { name: 'click', description, parameters: { type: 'object', properties: Object.fromEntries(properties.map((p) => [p, { type: 'integer' }])), required: properties } } }];
async function model(content, tools, choice = 'auto') {
    const t = Date.now(); let r; for (let k = 0; ; k++) { try { const a = await fetch(MODEL, { method: 'POST', headers: { 'content-type': 'application/json', authorization: 'Bearer lol' }, body: JSON.stringify({ model: 'assistant', stream: false, max_tokens: 200, temperature: 0, chat_template_kwargs: { enable_thinking: false }, tools, tool_choice: choice, messages: [{ role: 'user', content }] }), signal: AbortSignal.timeout(90000) }); r = await a.json(); if (a.ok) break; } catch (e) { r = { error: String(e) }; } if (k >= 2) throw new Error(`the model: ${JSON.stringify(r).slice(0, 300)}`); await sleep(3000); }
    const m = r.choices?.[0]?.message; const ms = Date.now() - t; usage.calls++; usage.ms += ms; let args = null; try { args = JSON.parse(m.tool_calls[0].function.arguments); } catch { } return { args, said: (m?.content || '').slice(0, 200), called: m?.tool_calls?.[0]?.function?.name || null, ms };
}
const line = (r, i) => `[${i + 1}] ${r.role}${r.text ? ` "${r.text}"` : ' (no name)'}`;
// By names: the list, and a number back. No number means it said it cannot tell.
async function byNames(rows, words, end = 'If you cannot tell which element it is, say so instead of clicking.') { const a = await model([{ type: 'text', text: `These are the elements of a window, in order:\n${rows.map(line).join('\n')}\n\nClick ${words}. ${end}` }], tool('Click one element of the window, by its number in the list.', ['element'])); const i = a.args?.element; return { ...a, row: Number.isInteger(i) && rows[i - 1] ? rows[i - 1] : null, wrongNumber: Number.isInteger(i) && !rows[i - 1] }; }
// By the picture alone: a point on the 0-1000 grid, turned into the picture's pixels.
async function byPicture(pic, words) { const a = await model([{ type: 'image_url', image_url: { url: `data:image/png;base64,${fs.readFileSync(pic.file).toString('base64')}` } }, { type: 'text', text: `This is a picture of a window. Click ${words}.` }], tool('Click one point of the window. x and y are on a grid from 0 to 1000 over the picture: 0,0 is its top left corner, 1000,1000 its bottom right corner.', ['x', 'y'])); return { ...a, point: Number.isFinite(a.args?.x) && Number.isFinite(a.args?.y) ? [a.args.x * pic.w / 1000, a.args.y * pic.h / 1000] : null }; }

// The second test's way of asking: the answer must be a tool, "this one" or "I cannot tell" (tool_choice required). What comes back otherwise is no answer.
const CANNOT = { type: 'function', function: { name: 'cannot_tell', description: 'Say that you cannot tell which element it is, or that it is not in the window.', parameters: { type: 'object', properties: {} } } }; const LAST = 'If you cannot tell which one it is, or it is not there, call cannot_tell instead.';
async function chooseName(rows, words, before = '') { const a = await model([{ type: 'text', text: `These are the elements of a window, in order:\n${rows.map(line).join('\n')}\n\n${before}Click ${words}. ${LAST}` }], [...tool('Click one element of the window, by its number in the list.', ['element']), CANNOT], 'required'); const i = a.args?.element; const click = a.called === 'click'; return { ...a, cannot: a.called === 'cannot_tell', row: click && Number.isInteger(i) && rows[i - 1] ? rows[i - 1] : null, wrongNumber: click && !rows[i - 1] }; }
async function choosePoint(pic, words) { const a = await model([{ type: 'image_url', image_url: { url: `data:image/png;base64,${fs.readFileSync(pic.file).toString('base64')}` } }, { type: 'text', text: `This is a picture of a window. Click ${words}. ${LAST}` }], [...tool('Click one point of the window. x and y are on a grid from 0 to 1000 over the picture: 0,0 is its top left corner, 1000,1000 its bottom right corner.', ['x', 'y']), CANNOT], 'required'); return { ...a, cannot: a.called === 'cannot_tell', point: a.called === 'click' && Number.isFinite(a.args?.x) && Number.isFinite(a.args?.y) ? [a.args.x * pic.w / 1000, a.args.y * pic.h / 1000] : null }; }

module.exports = { chooseName, choosePoint, fs, path, onStop, ROOT, S, OUT, RUN, HOME, sleep, say, slash, gate, stop, start, first, end, strays, hands, watch, left, finish, driver, policy, chrome, byNames, byPicture, model, usage, kids };
