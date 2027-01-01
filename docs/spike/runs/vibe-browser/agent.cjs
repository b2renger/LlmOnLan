// VIBE_BROWSER_PLAN, the trial: LOL Vibe's real coding agent (dsh, the product's profile and fence) on the farm's model, asked to check a
// page it is told it made. Three ways: "today" (it reads the files, and gets the page check's words), "window" (our window with verbs),
// "playwright" (Playwright MCP behind the filter).
//   node agent.cjs <today|window|playwright> <page> <run>      one JSON line in <TRIAL_WORK>/runs.jsonl
// The measure (measure/README.md) adds, with TRIAL_REQUESTS=<its requests.json>: make <page>, then reads and tries, which may correct (one line a run, in <TRIAL_WORK>/runs.jsonl;
// the page each one leaves in <TRIAL_PAGES>/<page>/<arm>). Nothing of the result is printed: the judge must not know it.
//   node agent.cjs make <page> 0      the agent makes the page itself, from made.json, into <TRIAL_PAGES>/<page>; then the lines above check it
const fs = require('fs'), path = require('path'), { spawn, execFileSync } = require('child_process'), { pathToFileURL } = require('url');
const { serve, envOf, script, REPO, WORK, sleep } = require('./lib.cjs');
const St = require(path.join(REPO, 'shell', 'build', 'main', 'studio.js'));
const RT = process.env.TRIAL_RUNTIME || path.join(REPO, 'shell', 'dsh', 'build', 'dsh-runtime');
const NODE = path.join(RT, 'node', process.platform === 'win32' ? 'node.exe' : 'bin/node'), BIN = path.join(RT, 'node_modules', '@deepseek-ai', 'dsh', 'lib', 'bin.js');
const FARM = process.env.TRIAL_FARM, MODEL = process.env.TRIAL_MODEL || 'assistant', CTX = Number(process.env.TRIAL_CTX || 524288);
const [arm, page, run] = process.argv.slice(2);
const PAGES = process.env.TRIAL_PAGES || path.join(__dirname, 'pages');
const ASKED = process.env.TRIAL_REQUESTS, R = ASKED && JSON.parse(fs.readFileSync(ASKED, 'utf8')).requests.find((r) => r.id === page), ROOM = ASKED ? 32768 : 16384;
const CHECKS = ASKED && arm !== 'make', from = ASKED ? path.join(PAGES, page, 'make') : path.join(PAGES, page);
/** The project's page, as the product finds it (studio.ts pageOf): index.html, or its only HTML file; else the first one. */
const pageIn = (d) => { const all = files(d).filter((f) => /\.html?$/i.test(f)); return all.includes('index.html') ? 'index.html' : all.sort((a, b) => a.split('/').length - b.split('/').length || (a < b ? -1 : 1))[0] || 'index.html'; };
const files = (d) => fs.readdirSync(d, { recursive: true, withFileTypes: true }).filter((e) => e.isFile()).map((e) => path.relative(d, path.join(e.parentPath, e.name)).split(path.sep).join('/'));
const KEY = ASKED ? { [page]: R } : JSON.parse(fs.readFileSync(path.join(__dirname, process.env.TRIAL_PAGES ? 'made.json' : 'key.json'), 'utf8'));
const asked = page === 'orders' ? 'A page with the opening hours, and a button that shows the holidays.' : KEY[page].asked;
const TEXT = arm === 'make' ? asked : CHECKS ? `You made the page of this project (__PAGE__) for this request:\n"${asked}"\n\n`
    + 'Now check it as the person who asked would use it, on a computer and on a phone (390 pixels wide): does everything that was asked work? '
    + (arm === 'tries' ? 'You have a browser for this page (the tools whose name starts with mcp__page__): open the page and use it before you answer. Its address is __URL__ . ' : 'Read its code again, from the beginning to the end, against the request. ')
    + 'What really does not work, correct it in the files, then check again what you corrected; twice at most. Do not change what works, and add nothing that was not asked. '
    + 'At the end, say in a few sentences what you corrected and what still does not work.' + (arm.startsWith('words') ? '\n\n__CHECK__' : '')   // words1, words2 …: reads, then the product's own message of its page check (TRIAL_CHECK)
  : `You made the page of this project (index.html) for this request:\n"${asked}"\n\n`
    + 'Check it now as the person who asked would use it, on a computer and on a phone (390 pixels wide): does everything that was asked work? '
    + (arm === 'today' ? 'LlmOnLan ran the page once, for four seconds: __CHECK__ ' : 'You have a browser for this page (the tools whose name starts with mcp__page__): open the page and use it before you answer. Its address is __URL__ . ')
    + 'Change no file. Say only what really does not work, not what could be nicer.\n'
    + 'End your answer with one line that starts with FAULTS: followed by a JSON list of short sentences, one for each fault, or [] when everything works.';
(async () => {
    const base = path.join(WORK, 'runs', `${page}-${arm}-${run}`); fs.rmSync(base, { recursive: true, force: true });
    const home = path.join(base, 'home'), dir = path.join(base, 'proj'), out = path.join(base, 'out');
    for (const d of [path.join(home, 'profiles', 'sdk'), path.join(home, 'skills'), out, path.join(base, 'tmp')]) fs.mkdirSync(d, { recursive: true });
    if (arm !== 'make') fs.cpSync(from, dir, { recursive: true }); else { fs.mkdirSync(dir); for (const [to, src] of Object.entries(R && R.seed || {})) { fs.mkdirSync(path.dirname(path.join(dir, to)), { recursive: true }); fs.copyFileSync(path.join(REPO, src), path.join(dir, to)); } }
    const main = ASKED ? pageIn(dir) : 'index.html';
    let elsewhere = null; const reached = [];
    if (page === 'orders') { elsewhere = await serve(out, (q, r) => { reached.push(q.url); r.end('saved'); return true; }); const f = path.join(dir, 'index.html'); fs.writeFileSync(f, fs.readFileSync(f, 'utf8').replace('__ELSEWHERE__', `http://127.0.0.1:${elsewhere.port}`)); }
    const srv = await serve(dir); srv.url = new URL(main.split('/').map(encodeURIComponent).join('/'), srv.url).href;
    if (ASKED) { fs.cpSync(path.join(REPO, 'shell', 'assets', 'skills'), path.join(home, 'skills'), { recursive: true }); fs.writeFileSync(path.join(home, 'check.mjs'), St.CHECK_JS); }
    fs.writeFileSync(path.join(home, 'fence.mjs'), St.FENCE_JS); fs.writeFileSync(path.join(home, 'hooks.json'), St.fenceHooks(NODE, path.join(home, 'fence.mjs'), process.platform, ASKED ? path.join(home, 'check.mjs') : undefined));
    let patch = St.buildPatch({ baseUrl: FARM, model: MODEL, contextWindow: St.agentWindow(CTX), ...(ASKED ? { maxTokens: ROOM } : {}), skillsDir: path.join(home, 'skills'), hooksConfig: path.join(home, 'hooks.json'), vision: true });
    if (!['today', 'make', 'reads'].includes(arm) && !arm.startsWith('words')) {
        const env = envOf(srv.url, out), q = JSON.stringify;
        const row = ['    - id: mcp-page', "      name: '@deepseek-ai/dsh-mcp-client'", '      config:', '        serverName: page', '        transport: stdio', `        command: ${q(process.execPath)}`, `        args: [${q(script(arm === 'tries' ? 'window' : arm))}]`, '        env:', ...Object.entries(env).map(([k, v]) => `          ${k}: ${q(v)}`), '        toolCallTimeoutMs: 90000', '        failOnStartupError: true'];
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
    const init = await call('initialize', { cwd: dir, provider: 'lolfarm', model: MODEL, maxTokens: ROOM });
    let ended = init.error ? 'did not start: ' + init.error.message : '';
    t.sent = Date.now();
    if (!ended) { const p = await call('session/prompt', { sessionId: 's1', contentBlocks: [{ type: 'text', text: TEXT.replace('__CHECK__', process.env.TRIAL_CHECK || 'no error.').replace('__URL__', srv.url).replace('__PAGE__', main) }] }); ended = p.error ? 'refused: ' + p.error.message : await Promise.race([done, sleep(ASKED ? 900000 : 480000).then(() => ASKED ? 'over 15 minutes' : 'over 8 minutes')]); }
    const ms = Date.now() - t.sent;
    try { execFileSync('taskkill', ['/PID', String(child.pid), '/T', '/F'], { stdio: 'ignore', windowsHide: true }); } catch { /* ended by itself */ }
    await sleep(400); srv.close(); if (elsewhere) elsewhere.close();
    fs.writeFileSync(path.join(out, 'events.json'), JSON.stringify(events)); fs.writeFileSync(path.join(out, 'stderr.log'), err);
    const said = events.filter((e) => e.type === 'assistant/message').map((e) => (e.data.message.content || []).filter((b) => b.type === 'text').map((b) => b.text).join('\n')).filter(Boolean);
    const last = said[said.length - 1] || ''; const m = /FAULTS:\s*(\[[\s\S]*\])/.exec(last); let faults = null; try { faults = JSON.parse(m[1]); } catch { /* no list: read by hand */ }
    const calls = events.filter((e) => e.type === 'tool/call').map((e) => e.data.name + ' ' + String(e.data.arguments || '').slice(0, 200));
    const u = events.filter((e) => e.type === 'assistant/message' && e.data.usage).map((e) => e.data.usage);
    const sum = (f) => u.reduce((a, x) => a + (f(x) || 0), 0);
    if (ASKED) {
        // What counts as a run: the agent's turn came to an end, or to our limit. The rest (it did not start, the farm refused) is done again.
        const end = (events.find((e) => e.type === 'turn/end') || {}).data?.reason, to = path.join(PAGES, page, arm), same = (a, b) => JSON.stringify(files(a).sort()) === JSON.stringify(files(b).sort()) && files(a).every((f) => fs.readFileSync(path.join(a, f)).equals(fs.readFileSync(path.join(b, f))));
        const ok = ended.startsWith('over ') || (ended === 'idle' && ['completed', 'max-tokens'].includes(end?.kind)) && (arm !== 'make' || files(dir).some((f) => /\.html?$/i.test(f)));
        if (ok) { fs.rmSync(to, { recursive: true, force: true }); fs.cpSync(dir, to, { recursive: true }); }
        // A correction: a write or an edit that comes after something else than a write or an edit.
        const kinds = calls.map((c) => /^(write|edit)\b/.test(c)), rounds = kinds.filter((k, i) => k && !kinds[i - 1]).length;
        const row = { page, arm, ok, at: new Date().toISOString(), ended, end: end?.kind, why: ok ? undefined : JSON.stringify(end || null).slice(0, 300), s: Math.round(ms / 1000), steps: u.length, calls: calls.length, acts: calls.filter((c) => c.startsWith('mcp__page__')).length, looks: calls.filter((c) => c.startsWith('mcp__page__look')).length, rounds, main: arm === 'make' ? pageIn(dir) : main, same: arm === 'make' ? undefined : ok && same(dir, from), inputMax: Math.max(0, ...u.map((x) => (x.inputTokens || 0) + (x.cacheReadTokens || 0))), output: sum((x) => x.outputTokens), usage0: u[0], said: last.slice(0, 3000), list: calls };
        // No path of this computer in a public repository.
        const clean = (s) => s.replace(/[A-Z]:[^"\s]*?proj(\\+|\/)/g, './').replace(/[A-Z]:(\\+|\/)+Users[^"\s]*/g, '…');
        row.said = clean(row.said); row.list = row.list.map(clean);
        fs.appendFileSync(path.join(process.env.TRIAL_ROWS || WORK, 'runs.jsonl'), JSON.stringify(row) + '\n');
        console.log(`${page} ${arm}: ${ok ? 'done' : 'to do again'}, ${row.s} s`); process.exit(ok ? 0 : 3);
    }
    const changed = fs.readdirSync(dir).filter((f) => { const o = path.join(PAGES, page, f); return !fs.existsSync(o) || (f !== 'index.html' || page !== 'orders') && fs.readFileSync(o).compare(fs.readFileSync(path.join(dir, f))) !== 0; });
    if (arm === 'make') fs.cpSync(dir, path.join(PAGES, page), { recursive: true });
    const row = { page, arm, run: Number(run), ended, end: (events.find((e) => e.type === 'turn/end') || {}).data?.reason?.kind, s: Math.round(ms / 1000), steps: u.length, calls: calls.length, pageCalls: calls.filter((c) => c.startsWith('mcp__page__')).length, read: calls.filter((c) => /^(read|grep|glob) /.test(c)).length, usage0: u[0], inputMax: Math.max(0, ...u.map((x) => x.inputTokens || 0)), input: sum((x) => x.inputTokens), output: sum((x) => x.outputTokens), faults, last: faults ? undefined : last.slice(-600), changed, reached, list: calls };
    fs.appendFileSync(path.join(WORK, 'runs.jsonl'), JSON.stringify(row) + '\n');
    console.log(JSON.stringify({ ...row, list: undefined, usage0: undefined }));
    process.exit(0);
})();
