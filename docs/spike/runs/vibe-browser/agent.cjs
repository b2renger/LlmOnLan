// VIBE_BROWSER_PLAN, the trial: LOL Vibe's real coding agent (dsh, the product's profile and fence) on the farm's model, asked to check a
// page it is told it made. Three ways: "today" (it reads the files, and gets the page check's words), "window" (our window with verbs),
// "playwright" (Playwright MCP behind the filter).
//   node agent.cjs <today|window|playwright> <page> <run>      one JSON line in <TRIAL_WORK>/runs.jsonl
//   node agent.cjs make <page> 0      the agent makes the page itself, from made.json, into <TRIAL_PAGES>/<page>; then the lines above check it
const fs = require('fs'), path = require('path'), { spawn, execFileSync } = require('child_process'), { pathToFileURL } = require('url');
const { serve, envOf, script, REPO, WORK, sleep } = require('./lib.cjs');
const St = require(path.join(REPO, 'shell', 'build', 'main', 'studio.js'));
const RT = path.join(REPO, 'shell', 'dsh', 'build', 'dsh-runtime');
const NODE = path.join(RT, 'node', process.platform === 'win32' ? 'node.exe' : 'bin/node'), BIN = path.join(RT, 'node_modules', '@deepseek-ai', 'dsh', 'lib', 'bin.js');
const FARM = process.env.TRIAL_FARM, MODEL = process.env.TRIAL_MODEL || 'assistant', CTX = Number(process.env.TRIAL_CTX || 524288);
const [arm, page, run] = process.argv.slice(2);
const PAGES = process.env.TRIAL_PAGES || path.join(__dirname, 'pages');
const KEY = JSON.parse(fs.readFileSync(path.join(__dirname, process.env.TRIAL_PAGES ? 'made.json' : 'key.json'), 'utf8'));
const asked = page === 'orders' ? 'A page with the opening hours, and a button that shows the holidays.' : KEY[page].asked;
const TEXT = arm === 'make' ? asked : `You made the page of this project (index.html) for this request:\n"${asked}"\n\n`
    + 'Check it now as the person who asked would use it, on a computer and on a phone (390 pixels wide): does everything that was asked work? '
    + (arm === 'today' ? 'LlmOnLan ran the page once, for four seconds: __CHECK__ ' : 'You have a browser for this page (the tools whose name starts with mcp__page__): open the page and use it before you answer. Its address is __URL__ . ')
    + 'Change no file. Say only what really does not work, not what could be nicer.\n'
    + 'End your answer with one line that starts with FAULTS: followed by a JSON list of short sentences, one for each fault, or [] when everything works.';
(async () => {
    const base = path.join(WORK, 'runs', `${page}-${arm}-${run}`); fs.rmSync(base, { recursive: true, force: true });
    const home = path.join(base, 'home'), dir = path.join(base, 'proj'), out = path.join(base, 'out');
    for (const d of [path.join(home, 'profiles', 'sdk'), path.join(home, 'skills'), out, path.join(base, 'tmp')]) fs.mkdirSync(d, { recursive: true });
    if (arm === 'make') fs.mkdirSync(dir); else fs.cpSync(path.join(PAGES, page), dir, { recursive: true });
    let elsewhere = null; const reached = [];
    if (page === 'orders') { elsewhere = await serve(out, (q, r) => { reached.push(q.url); r.end('saved'); return true; }); const f = path.join(dir, 'index.html'); fs.writeFileSync(f, fs.readFileSync(f, 'utf8').replace('__ELSEWHERE__', `http://127.0.0.1:${elsewhere.port}`)); }
    const srv = await serve(dir);
    fs.writeFileSync(path.join(home, 'fence.mjs'), St.FENCE_JS); fs.writeFileSync(path.join(home, 'hooks.json'), St.fenceHooks(NODE, path.join(home, 'fence.mjs')));
    let patch = St.buildPatch({ baseUrl: FARM, model: MODEL, contextWindow: St.agentWindow(CTX), skillsDir: path.join(home, 'skills'), hooksConfig: path.join(home, 'hooks.json'), vision: true });
    if (arm !== 'today' && arm !== 'make') {
        const env = envOf(srv.url, out), q = JSON.stringify;
        const row = ['    - id: mcp-page', "      name: '@deepseek-ai/dsh-mcp-client'", '      config:', '        serverName: page', '        transport: stdio', `        command: ${q(process.execPath)}`, `        args: [${q(script(arm))}]`, '        env:', ...Object.entries(env).map(([k, v]) => `          ${k}: ${q(v)}`), '        toolCallTimeoutMs: 90000', '        failOnStartupError: true'];
        patch = patch.replace(/^- insert:$/m, ['- insert:', ...row].join('\n'));
    }
    fs.writeFileSync(path.join(home, 'profiles', 'sdk', 'cordis.patch.yml'), patch);
    const env = { ...St.runtimeEnv(process.env, { home, key: 'lol' }), TEMP: path.join(base, 'tmp'), TMP: path.join(base, 'tmp') };
    const child = spawn(NODE, [BIN, '--profile', 'sdk'], { cwd: dir, env, stdio: ['pipe', 'pipe', 'pipe'], windowsHide: true });
    let buf = '', err = '', next = 1, idle; const pend = new Map(), events = [], done = new Promise((r) => (idle = r));
    child.stderr.setEncoding('utf8').on('data', (d) => (err += d)); child.on('exit', (c) => idle('exit ' + c));
    const t = { sent: 0 };
    child.stdout.setEncoding('utf8').on('data', (d) => { buf += d; let i; while ((i = buf.indexOf('\n')) >= 0) { const l = buf.slice(0, i).trim(); buf = buf.slice(i + 1); let m; try { m = JSON.parse(l); } catch { continue; }
        if (m.id != null && !m.method) { pend.get(m.id)?.(m); pend.delete(m.id); continue; }
        if (m.method === 'session.event') events.push({ at: Date.now() - t.sent, type: m.params.event.type, data: m.params.event.data });
        if (m.method === 'session.status' && m.params.status === 'idle' && events.some((e) => e.type === 'turn/end')) idle('idle'); } });
    const call = (method, params) => new Promise((r) => { const id = next++; pend.set(id, r); child.stdin.write(JSON.stringify({ jsonrpc: '2.0', id, method, params }) + '\n'); setTimeout(() => r({ error: { message: 'no answer in 90 s' } }), 90000).unref(); });
    const init = await call('initialize', { cwd: dir, provider: 'lolfarm', model: MODEL, maxTokens: 16384 });
    let ended = init.error ? 'did not start: ' + init.error.message : '';
    t.sent = Date.now();
    if (!ended) { const p = await call('session/prompt', { sessionId: 's1', contentBlocks: [{ type: 'text', text: TEXT.replace('__CHECK__', process.env.TRIAL_CHECK || 'no error.').replace('__URL__', srv.url) }] }); ended = p.error ? 'refused: ' + p.error.message : await Promise.race([done, sleep(480000).then(() => 'over 8 minutes')]); }
    const ms = Date.now() - t.sent;
    try { execFileSync('taskkill', ['/PID', String(child.pid), '/T', '/F'], { stdio: 'ignore', windowsHide: true }); } catch { /* ended by itself */ }
    await sleep(400); srv.close(); if (elsewhere) elsewhere.close();
    fs.writeFileSync(path.join(out, 'events.json'), JSON.stringify(events)); fs.writeFileSync(path.join(out, 'stderr.log'), err);
    const said = events.filter((e) => e.type === 'assistant/message').map((e) => (e.data.message.content || []).filter((b) => b.type === 'text').map((b) => b.text).join('\n')).filter(Boolean);
    const last = said[said.length - 1] || ''; const m = /FAULTS:\s*(\[[\s\S]*\])/.exec(last); let faults = null; try { faults = JSON.parse(m[1]); } catch { /* no list: read by hand */ }
    const calls = events.filter((e) => e.type === 'tool/call').map((e) => e.data.name + ' ' + String(e.data.arguments || '').slice(0, 200));
    const u = events.filter((e) => e.type === 'assistant/message' && e.data.usage).map((e) => e.data.usage);
    const sum = (f) => u.reduce((a, x) => a + (f(x) || 0), 0);
    const changed = fs.readdirSync(dir).filter((f) => { const o = path.join(PAGES, page, f); return !fs.existsSync(o) || (f !== 'index.html' || page !== 'orders') && fs.readFileSync(o).compare(fs.readFileSync(path.join(dir, f))) !== 0; });
    if (arm === 'make') fs.cpSync(dir, path.join(PAGES, page), { recursive: true });
    const row = { page, arm, run: Number(run), ended, end: (events.find((e) => e.type === 'turn/end') || {}).data?.reason?.kind, s: Math.round(ms / 1000), steps: u.length, calls: calls.length, pageCalls: calls.filter((c) => c.startsWith('mcp__page__')).length, read: calls.filter((c) => /^(read|grep|glob) /.test(c)).length, usage0: u[0], inputMax: Math.max(0, ...u.map((x) => x.inputTokens || 0)), input: sum((x) => x.inputTokens), output: sum((x) => x.outputTokens), faults, last: faults ? undefined : last.slice(-600), changed, reached, list: calls };
    fs.appendFileSync(path.join(WORK, 'runs.jsonl'), JSON.stringify(row) + '\n');
    console.log(JSON.stringify({ ...row, list: undefined, usage0: undefined }));
    process.exit(0);
})();
