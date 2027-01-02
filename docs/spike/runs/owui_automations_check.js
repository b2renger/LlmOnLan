// Open WebUI's scheduled automations and the repeated events of its calendar, against the REAL Open WebUI of a sidecar: run it at each bump of its pin.
// It checks a schedule in a process of its own, which loads the program that started the server once more: without `if __name__ == "__main__":` in our
// sidecar/launcher.py that process started a second server, and every schedule ended in "Invalid RRULE: Error during worker process initialization" (up to v0.2.39).
//   REH_SIDECAR=<sidecar> node shell/test/on-electron.js docs/spike/runs/owui_automations_check.js [port] [launcher]      about two minutes, loopback only, no farm: a stand-in answers
//   [launcher]: the one the client ships (sidecar/launcher.py) unless given: <sidecar>/launcher.py is the one of the bundle.
const fs = require('fs'); const os = require('os'); const path = require('path'); const http = require('http'); const { spawn, execFileSync } = require('child_process');
const REPO = path.join(__dirname, '..', '..', '..'); const SHELL = path.join(REPO, 'shell'); const BUILD = path.join(SHELL, 'build', 'main');
const root = fs.mkdtempSync(path.join(os.tmpdir(), 'lol-owui-auto-')); const USER_DATA = path.join(root, 'userData'); fs.mkdirSync(USER_DATA, { recursive: true });
const resolved = require.resolve('electron', { paths: [BUILD] });
require.cache[resolved] = { id: resolved, filename: resolved, loaded: true, exports: { app: { isPackaged: false, getPath: (n) => (n === 'temp' ? os.tmpdir() : USER_DATA), getVersion: () => '0.0.0-check', getAppPath: () => SHELL } } };
const CB = require(path.join(BUILD, 'configBridge.js')); const { owuiSignIn } = require(path.join(SHELL, 'test', 'owui-signin.js'));
const PORT = Number(process.argv[2] || 8197); const SIDECAR = path.resolve(process.env.REH_SIDECAR || 'no-sidecar'); const LAUNCHER = path.resolve(process.argv[3] || path.join(REPO, 'sidecar', 'launcher.py'));
const sleep = (ms) => new Promise((r) => setTimeout(r, ms)); let bad = 0; const is = (ok, what, more = '') => { if (!ok) bad += 1; console.log(`${ok ? 'ok    ' : 'FAILED'} ${what}${more ? `: ${more}` : ''}`); };
const ASK = 'Say hello to the class of 9 o\'clock'; const ANSWER = 'Hello, class of 9 o\'clock.';

(async () => {
    let owui = null; let farm = null; const asked = [];
    try {
        farm = http.createServer((req, res) => { let b = ''; req.on('data', (d) => { b += d; }); req.on('end', () => {
            if (!/chat\/completions/.test(req.url)) { res.writeHead(200, { 'content-type': 'application/json' }); res.end(JSON.stringify({ object: 'list', data: [{ id: 'assistant', object: 'model', owned_by: 'check' }] })); return; }
            const q = JSON.parse(b || '{}'); asked.push(JSON.stringify(q.messages)); const one = { id: 'x', model: 'assistant', created: 1 };
            if (!q.stream) { res.writeHead(200, { 'content-type': 'application/json' }); res.end(JSON.stringify({ ...one, object: 'chat.completion', choices: [{ index: 0, message: { role: 'assistant', content: ANSWER }, finish_reason: 'stop' }] })); return; }
            res.writeHead(200, { 'content-type': 'text/event-stream' }); for (const c of [{ delta: { role: 'assistant', content: ANSWER }, finish_reason: null }, { delta: {}, finish_reason: 'stop' }]) res.write(`data: ${JSON.stringify({ ...one, object: 'chat.completion.chunk', choices: [{ index: 0, ...c }] })}\n\n`); res.end('data: [DONE]\n\n'); }); });
        await new Promise((r) => farm.listen(0, '127.0.0.1', r));
        const env = { ...process.env, ...CB.buildSidecarEnv({ endpoint: `http://127.0.0.1:${farm.address().port}/v1`, dataDir: path.join(root, 'data') }) }; delete env.ELECTRON_RUN_AS_NODE;
        const python = process.platform === 'win32' ? path.join(SIDECAR, 'python', 'python.exe') : path.join(SIDECAR, 'python', 'bin', 'python3');
        owui = spawn(python, [LAUNCHER, 'serve', '--host', '127.0.0.1', '--port', String(PORT)], { cwd: USER_DATA, env, windowsHide: true, stdio: ['ignore', 'pipe', 'pipe'] });
        const out = fs.createWriteStream(path.join(root, 'owui.log')); owui.stdout.pipe(out); owui.stderr.pipe(out); const t0 = Date.now();
        const url = `http://127.0.0.1:${PORT}`; for (const end = Date.now() + 240000; ;) { try { if ((await fetch(`${url}/health`)).status === 200) break; } catch { /* not yet */ } if (Date.now() > end || owui.exitCode !== null) throw new Error('Open WebUI did not start'); await sleep(500); }
        const token = await owuiSignIn(url); const api = async (method, p, body) => { const r = await fetch(url + p, { method, headers: { authorization: `Bearer ${token}`, 'content-type': 'application/json' }, ...(body ? { body: JSON.stringify(body) } : {}) }); const text = await r.text(); let j = null; try { j = JSON.parse(text); } catch { /* not JSON */ } return { status: r.status, j, text: text.slice(0, 220) }; };
        console.log(`Open WebUI ${(await api('GET', '/api/version')).j.version}, ready after ${Math.round((Date.now() - t0) / 1000)} s, launcher ${LAUNCHER}`);

        const make = (name, rrule) => api('POST', '/api/v1/automations/create', { name, data: { action: { type: 'prompt', prompt: ASK, model_id: 'assistant' }, triggers: [{ type: 'schedule', rrule }] } });
        const weekly = await make('Every Monday at 9', 'RRULE:FREQ=WEEKLY;BYDAY=MO;BYHOUR=9;BYMINUTE=0'); is(weekly.status === 200, 'every Monday at 9 is accepted', weekly.status === 200 ? '' : weekly.text);

        const cal = (await api('GET', '/api/v1/calendars/')).j; const id = Array.isArray(cal) && cal[0] && cal[0].id; const day = 86400e9; const start = Math.floor(Date.now() / 1000) * 1e9 + day;
        const ev = id && await api('POST', '/api/v1/calendars/events/create', { calendar_id: id, title: 'Atelier', start_at: start, end_at: start + 3600e9, rrule: 'FREQ=WEEKLY' }); is(ev && ev.status === 200, 'a repeated event of the calendar is accepted', ev ? (ev.status === 200 ? '' : ev.text) : 'no calendar');
        const seen = await api('GET', `/api/v1/calendars/events?start=${encodeURIComponent(new Date(Date.now()).toISOString())}&end=${encodeURIComponent(new Date(Date.now() + 28 * 864e5).toISOString())}`); const n = Array.isArray(seen.j) ? seen.j.filter((x) => x.title === 'Atelier').length : 0; is(n === 4, 'and is there four times in four weeks', n ? String(n) : seen.text);

        const at = new Date(Date.now() + 40000); const p = (x) => String(x).padStart(2, '0'); const when = `${at.getFullYear()}${p(at.getMonth() + 1)}${p(at.getDate())}T${p(at.getHours())}${p(at.getMinutes())}${p(at.getSeconds())}`;
        const once = await make('In a moment', `DTSTART:${when}\nRRULE:FREQ=DAILY;COUNT=1`); is(once.status === 200, 'once, in 40 seconds, is accepted', once.status === 200 ? '' : once.text);
        if (once.status === 200) {
            let runs = []; for (const end = Date.now() + 120000; Date.now() < end && !runs.length; await sleep(1000)) runs = (await api('GET', `/api/v1/automations/${once.j.id}/runs`)).j || [];
            const run = runs[0] || {}; is(run.status === 'success', 'it ran by itself', run.status ? `${run.status}${run.error ? `, ${run.error}` : ''}, ${Math.round(run.created_at / 1e9 - at / 1000)} s after its time` : 'not in two minutes');
            is(asked.some((m) => m.includes('Say hello to the class')), 'the model was asked its words'); const chat = run.chat_id ? await api('GET', `/api/v1/chats/${run.chat_id}`) : null;
            for (let i = 0; i < 20 && chat && !JSON.stringify((await api('GET', `/api/v1/chats/${run.chat_id}`)).j).includes('Hello, class of 9'); i += 1) await sleep(1000);
            is(chat && JSON.stringify((await api('GET', `/api/v1/chats/${run.chat_id}`)).j).includes('Hello, class of 9'), 'and its answer is in a chat');
        }
        out.end(); await sleep(200); const log = fs.readFileSync(path.join(root, 'owui.log'), 'utf8'); is(!/worker process initialization/.test(log), 'nothing in the log of a process that did not start');
    } catch (e) { bad += 1; console.log(`FAILED ${e.stack || e.message}`); try { console.log(fs.readFileSync(path.join(root, 'owui.log'), 'utf8').slice(-1500)); } catch { /* none */ } } finally {
        if (owui) { try { if (process.platform === 'win32') execFileSync('taskkill', ['/PID', String(owui.pid), '/T', '/F'], { stdio: 'ignore' }); else owui.kill(); } catch { /* gone */ } }
        if (farm) farm.close(); await sleep(2000); try { fs.rmSync(root, { recursive: true, force: true }); } catch (e) { console.log(`left ${root}: ${e.message}`); }
        console.log(bad ? 'FAILED' : 'PASSED'); process.exit(bad ? 1 : 0);
    }
})();
