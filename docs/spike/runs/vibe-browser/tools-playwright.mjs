// VIBE_BROWSER_PLAN, the trial: Playwright MCP behind a filter, the only form that could ship. Its own options cannot take a tool
// out (browser_run_code_unsafe runs any code in its process), so this one stands between: it passes the lines, shows the tools
// below and no other, and takes `filename` and the like out of what they accept.
import fs from 'node:fs';
import path from 'node:path';
import readline from 'node:readline';
import { spawn } from 'node:child_process';
const KEEP = (process.env.TRIAL_KEEP || 'browser_navigate,browser_click,browser_type,browser_fill_form,browser_select_option,browser_press_key,browser_wait_for,browser_snapshot,browser_take_screenshot,browser_resize,browser_console_messages,browser_handle_dialog,browser_evaluate').split(',');
const DROP = ['filename'];
const OUT = process.env.TRIAL_OUT, origin = new URL(process.env.TRIAL_URL).origin;
const work = path.join(OUT, 'pw'); fs.mkdirSync(path.join(work, 'tmp'), { recursive: true });
const config = path.join(work, 'config.json');
fs.writeFileSync(config, JSON.stringify({ browser: { launchOptions: { args: ['--disable-gpu'] } } }));   // nothing on the graphics card
const args = [process.env.TRIAL_PLAYWRIGHT, '--config', config, '--browser', process.env.TRIAL_BROWSER || 'msedge', '--headless', '--isolated', '--no-webmcp', '--block-service-workers',
    '--codegen', 'none', '--viewport-size', '1280x720', '--console-level', 'error', '--output-dir', path.join(work, 'out'), '--allowed-origins', origin, ...(process.env.TRIAL_MORE ? process.env.TRIAL_MORE.split(' ') : [])];
// Its list of allowed sites leaves sockets, calls and redirects open (walls.cjs). With TRIAL_CLOSED=1, what we would have to add: a proxy that
// leads nowhere for all but the project's own address, and a page without the names that go round a proxy.
if (process.env.TRIAL_CLOSED === '1') {
    const strip = path.join(work, 'strip.js'); fs.writeFileSync(strip, 'for (const n of Object.getOwnPropertyNames(window)) if (/^(webkit)?RTC|^WebTransport/.test(n)) delete window[n];');
    args.push('--proxy-server', 'http://127.0.0.1:9', '--proxy-bypass', new URL(origin).host, '--init-script', strip);
}
const child = spawn(process.execPath, args, { cwd: work, env: { ...process.env, TEMP: path.join(work, 'tmp'), TMP: path.join(work, 'tmp') }, stdio: ['pipe', 'pipe', 'pipe'], windowsHide: true });
child.stderr.on('data', (d) => fs.appendFileSync(path.join(OUT, 'window.log'), d));
child.on('exit', (c) => process.exit(c || 0));
const asked = new Map();
readline.createInterface({ input: process.stdin }).on('line', (l) => {
    let m; try { m = JSON.parse(l); } catch { return; }
    if (m.id != null && m.method) asked.set(m.id, { method: m.method, name: m.params?.name, args: m.params?.arguments, at: Date.now() });
    if (m.method === 'tools/call') {
        if (!KEEP.includes(m.params.name)) { process.stdout.write(JSON.stringify({ jsonrpc: '2.0', id: m.id, result: { content: [{ type: 'text', text: 'no such tool' }], isError: true } }) + '\n'); return; }
        for (const k of DROP) if (m.params.arguments) delete m.params.arguments[k];
    }
    child.stdin.write(JSON.stringify(m) + '\n');
}).on('close', () => child.stdin.end());
readline.createInterface({ input: child.stdout }).on('line', (l) => {
    let m; try { m = JSON.parse(l); } catch { return; }
    const q = asked.get(m.id);
    if (q && q.method === 'tools/list' && m.result) {
        fs.writeFileSync(path.join(OUT, 'all-tools.json'), JSON.stringify(m.result.tools));
        m.result.tools = m.result.tools.filter((t) => KEEP.includes(t.name));
        for (const t of m.result.tools) for (const k of DROP) if (t.inputSchema?.properties) delete t.inputSchema.properties[k];
    }
    if (q && q.method === 'tools/call') {
        // It saves the page's words in a file of its own and gives the link: the agent may not read there, so it is told how to get them.
        for (const x of m.result?.content || []) if (x.text) x.text = x.text.replace(/^- \[Snapshot\]\([^)]*\)$/gm, '- Call browser_snapshot to read the page.');
        const c = m.result?.content || []; const text = c.map((x) => x.text || '').join('\n'); const pic = c.find((x) => x.type === 'image');
        fs.appendFileSync(path.join(OUT, 'calls.jsonl'), JSON.stringify({ at: Date.now(), name: q.name, args: q.args, ok: !m.result?.isError && !m.error, ms: Date.now() - q.at, chars: text.length, picture: !!pic, text }) + '\n');
        if (pic) fs.writeFileSync(path.join(OUT, `look-${m.id}.png`), Buffer.from(pic.data, 'base64'));
    }
    process.stdout.write(JSON.stringify(m) + '\n');
});
