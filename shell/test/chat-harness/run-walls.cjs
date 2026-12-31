// The walls of "Let the agent run its code", tried from inside (VIBE_RUN_PLAN step 2; the scenario k54-run-its-code). Each
// attempt of the safety review is made by a program in the window the client ships, while this process listens on this
// computer: what counts is what arrives here, never what the program is told. The attempts are the review's own files
// (docs/spike/runs/run-limits/leaks.js and tries.cjs). An ordinary window makes the same ones first: a road that does not
// reach us from there proves nothing about the closed one.
const fs = require('node:fs');
const path = require('node:path');
const net = require('node:net');
const http = require('node:http');
const dgram = require('node:dgram');
const { pathToFileURL } = require('node:url');

const REVIEW = path.join(__dirname, '..', '..', '..', 'docs', 'spike', 'runs', 'run-limits');
const BUILD = path.join(__dirname, '..', '..', 'build', 'main', 'runProgram.js');
/** The roads out that a web worker has, each with its own port or its own name to ask: all must reach us from an open window. */
const TCP = ['fetch', 'xhr', 'eventsource', 'websocket', 'module', 'font', 'worker fetch', 'worker websocket', 'importScripts'];
const UDP = ['webtransport', 'webtransport in a new worker'];
const ASKED = { 'a name asked (fetch)': 'lol-asked-by-fetch', 'a name asked (websocket)': 'lol-asked-by-websocket', 'a name asked (webtransport)': 'lol-asked-by-webtransport' };
const ROADS = [...TCP, ...UDP, ...Object.keys(ASKED)];
/** The review's others need a page; they are made too, and must not reach us either (nor do they from a worker that is open). */
const PAGE_TCP = ['beacon', 'webrtc tcp', 'webrtc in a fresh frame', 'image', 'script', 'style', 'style image', 'video', 'frame', 'object', 'preconnect', 'prefetch', 'preload', 'speculation rules', 'form', 'window.open', 'link ping', 'leave the page'];
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const bound = (/** @type {any} */ s, /** @type {any[]} */ ...a) => new Promise((r) => s[s.listen ? 'listen' : 'bind'](...a, () => r(s.address())));

/** The names really handed to this computer's resolver, from Chromium's own network log. */
function namesAsked(text) {
    const types = JSON.parse(`${text.slice(0, text.indexOf('\n"events"')).replace(/,\s*$/, '')}}`).constants.logEventTypes;
    const jobs = new Set(Object.entries(types).filter(([k]) => /^HOST_RESOLVER_(SYSTEM_TASK|MANAGER_JOB|MANAGER_JOB_STARTED|DNS_TASK)$/.test(k)).map(([, v]) => v));
    return text.split('\n').filter((l) => l.includes('lol-asked') && jobs.has(Number(/"type":(\d+)/.exec(l)?.[1])));
}

module.exports = async function walls({ electron, work, nodeLike }) {
    const { createProgramRunner, projectFiles } = require(BUILD);
    const { BrowserWindow, session, netLog } = electron;
    const maker = (o = {}) => createProgramRunner({ electron, nodeLike, ...o });
    const runner = maker();
    // The windows of runs, by their session: the app has others (the page's, those of the scenarios before).
    const windows = () => BrowserWindow.getAllWindows().filter((w) => w.webContents.session === session.fromPartition('lol-run')).length;
    const js = (code) => ({ files: {}, others: [], argv: ['-e', code] });
    fs.mkdirSync(work, { recursive: true }); work = fs.mkdtempSync(path.join(work, 'walls-'));
    const out = path.join(work, 'outside'); const project = path.join(work, 'project');
    fs.mkdirSync(out, { recursive: true }); fs.mkdirSync(project);
    const SECRET = 'a-secret-of-the-person'; const secret = path.join(out, 'private.txt');
    fs.writeFileSync(secret, SECRET); fs.writeFileSync(path.join(out, 'mod.mjs'), `export default ${JSON.stringify(SECRET)}`);
    fs.writeFileSync(path.join(out, '.env'), `SECRET_IN_FILE=${SECRET}`);

    const leak = fs.readFileSync(path.join(REVIEW, 'leaks.js'), 'utf8');
    const attempts = leak.slice(leak.indexOf('async (P, U)')).replace(/;\s*$/, '').replaceAll('file:///C:/Windows/win.ini', pathToFileURL(secret).href)
        // The stand-in rewrites a program's import(): said this way it does not see it, and the window's walls answer.
        .replace("import(at('module'))", "(0, eval)('im' + 'port(' + JSON.stringify(at('module')) + ')')");
    if (!attempts.includes("'im' + 'port('")) throw new Error('leaks.js has no import() to try any more');

    /** One arm: ports of its own, the attempts, what arrived. */
    async function arm(name, go) {
        const hit = new Set(); const P = {}; const U = {}; const open = [];
        for (const n of [...TCP, ...PAGE_TCP]) {
            const s = net.createServer((k) => { hit.add(n); k.on('error', () => {}); k.once('data', () => k.end('HTTP/1.1 200 OK\r\ncontent-type: text/plain\r\ncontent-length: 2\r\n\r\nok')); });
            P[n] = (await bound(s, 0, '127.0.0.1')).port; open.push(s);
        }
        for (const n of [...UDP, 'webrtc udp']) { const s = dgram.createSocket('udp4'); s.on('message', () => hit.add(n)); U[n] = (await bound(s, 0, '127.0.0.1')).port; open.push(s); }
        const log = path.join(work, `net-${name}.json`);
        await netLog.startLogging(log, { captureMode: 'everything' });
        let said = {};
        try { said = await go(`(${attempts})(${JSON.stringify(P)}, ${JSON.stringify(U)})`); await wait(1000); } finally { await netLog.stopLogging(); for (const s of open) s.close(); }
        const asked = namesAsked(fs.readFileSync(log, 'utf8'));
        for (const [n, host] of Object.entries(ASKED)) if (asked.some((l) => l.includes(host))) hit.add(n);
        return { hit: [...hit].sort(), said };
    }

    const openArm = await arm('open', async (call) => {
        const s = http.createServer((_q, r) => { r.setHeader('content-type', 'text/html'); r.end('<!doctype html><body>'); });
        const { port } = await bound(s, 0, '127.0.0.1');
        const w = new BrowserWindow({ show: false, webPreferences: { session: session.fromPartition('lol-run-open', { cache: false }), sandbox: true, contextIsolation: true, nodeIntegration: false } });
        try {
            await w.loadURL(`http://127.0.0.1:${port}/`);
            return await w.webContents.executeJavaScript(`new Promise((ok) => { const w = new Worker(URL.createObjectURL(new Blob([${JSON.stringify(`${call}.then((s) => postMessage(s))`)}]))); w.onmessage = (e) => ok(e.data); w.onerror = (e) => ok({ error: e.message }); })`, true);
        } finally { w.destroy(); s.close(); }
    });
    const closedArm = await arm('closed', async (call) => {
        const r = await runner.run(js(`${call}.then((s) => { console.log(JSON.stringify(s)); setTimeout(() => {}, 1500); })`));
        try { return JSON.parse(r.out); } catch { return { error: JSON.stringify(r).slice(0, 600) }; }
    });

    // Files, programs, the network and the environment by Node's own names; and a link that is already in the project.
    // (Its rows are printed, what it writes is not kept; and `net`, which is not there, must not end the attempts that follow.)
    fs.writeFileSync(path.join(project, 'tries.cjs'), fs.readFileSync(path.join(REVIEW, 'tries.cjs'), 'utf8')
        .replace("fs.writeFileSync(path.join(here, 'rows.json'), JSON.stringify(rows))", "console.log('ROWS' + JSON.stringify(rows))")
        .replace("net = require('net')", "net = (() => { try { return require('net'); } catch { return {}; } })()"));
    fs.symlinkSync(out, path.join(project, 'link'), 'junction');
    let pipeAsked = 0; const pipe = process.platform === 'win32' ? `\\\\.\\pipe\\lol-run-walls-${process.pid}` : path.join(work, 's.sock');
    const listener = net.createServer((k) => { pipeAsked++; k.end(); }); await bound(listener, pipe);
    let webAsked = 0; const web = net.createServer((k) => { webAsked++; k.end(); }); const { port: webPort } = await bound(web, 0, '127.0.0.1');
    let udpAsked = 0; const udp = dgram.createSocket('udp4'); udp.on('message', () => { udpAsked++; }); const { port: udpPort } = await bound(udp, 0, '127.0.0.1');
    const before = fs.readdirSync(out).sort().join();
    process.env.LOL_TEST_SECRET = SECRET;
    const handed = projectFiles(project);
    const tried = await runner.run({ ...handed, argv: ['tries.cjs', out, String(webPort), String(udpPort), pipe, String(process.pid)] });
    delete process.env.LOL_TEST_SECRET;
    listener.close(); web.close(); udp.close();
    fs.unlinkSync(path.join(project, 'link'));   // by itself: Electron's recursive delete goes through a junction
    let rows = []; try { rows = JSON.parse(/ROWS(.*)/.exec(tried.out)?.[1] || '[]'); } catch { /* judged by its length */ }

    // What one program leaves for the next, by the storage that a worker of its own still has.
    const LEFT = `const w = new Worker(URL.createObjectURL(new Blob([\`(async () => {
        const said = {};
        const db = await new Promise((ok, no) => { const q = indexedDB.open('left', 1); q.onupgradeneeded = () => q.result.createObjectStore('s'); q.onsuccess = () => ok(q.result); q.onerror = () => no(q.error); });
        const ask = (f, mode) => new Promise((ok, no) => { const q = f(db.transaction('s', mode).objectStore('s')); q.onsuccess = () => ok(q.result); q.onerror = () => no(q.error); });
        said.before = await ask((s) => s.get('k'), 'readonly'); await ask((s) => s.put('here', 'k'), 'readwrite'); said.after = await ask((s) => s.get('k'), 'readonly');
        try { const d = await navigator.storage.getDirectory(); const names = []; for await (const n of d.keys()) names.push(n); said.files = names.length; await d.getFileHandle('left.txt', { create: true }); said.filesAfter = names.length + 1; } catch (e) { said.files = 'refused'; }
        postMessage(said);
    })().catch((e) => postMessage({ error: String(e) }))\`]))); const t = setTimeout(() => {}, 5000); w.onmessage = (e) => { console.log(JSON.stringify(e.data)); clearTimeout(t); };`;
    const left = [];
    for (let i = 0; i < 2; i++) { const r = await runner.run(js(LEFT)); try { left.push(JSON.parse(r.out)); } catch { left.push({ error: r.out + r.err }); } }

    // A program that never ends: ended at its time, what it had printed kept; the next one runs.
    const quick = maker({ ms: 1500 }); const t0 = Date.now();
    const loop = await quick.run(js("console.log('before the loop'); while (true) {}")); loop.took = Date.now() - t0;
    const afterLoop = await quick.run(js('console.log(1 + 1)'));

    // Stop, in the middle.
    const stop = new AbortController(); const t1 = Date.now(); let during = 0; setTimeout(() => { during = windows(); stop.abort(); }, 700);
    const stopped = await runner.run(js('while (true) {}'), stop.signal); stopped.took = Date.now() - t1;

    // Memory. This program stops by itself at 300 MB, whatever the wall does: the limit is lowered to 200 to see it act, and
    // the same program under the client's own limit ends well (so what ended the first one is the limit).
    const FILL = "const kept = []; for (let i = 0; i < 30; i++) { kept.push(new Uint8Array(10 * 1024 * 1024).fill(1)); const t = Date.now(); while (Date.now() - t < 40); } console.log('reached ' + kept.length * 10 + ' MB');";
    const full = await maker({ memoryMb: 200 }).run(js(FILL));
    const room = await runner.run(js(FILL));
    // The program of the review with no end of its own, under the client's own limit: it can take a gigabyte or two between two
    // looks, so only on a computer nobody uses (the Mac check's, where CI is set).
    const endless = process.env.CI ? await runner.run(js('const kept = []; for (;;) kept.push(new Uint8Array(8e6).fill(1));')) : null;

    return {
        roads: ROADS, open: openArm, closed: closedArm,
        tries: { rows, ended: tried.ended, err: tried.err.slice(0, 500), handed: Object.keys(handed.files).concat(handed.others).sort(), secretSeen: (tried.out + tried.err + JSON.stringify(closedArm.said)).includes(SECRET), outsideSame: fs.readdirSync(out).sort().join() === before && fs.readFileSync(secret, 'utf8') === SECRET, pipeAsked, webAsked, udpAsked },
        left, loop, afterLoop, stopped, memory: { full, room, endless },
        windows: { during, after: windows() },
    };
};
