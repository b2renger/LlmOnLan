// VIBE_BROWSER_PLAN, the trial: what its scripts share. LOL_REPO: a checkout whose shell is built; TRIAL_WORK: a folder of its own;
// TRIAL_PLAYWRIGHT: the cli.js of @playwright/mcp 0.0.88 (npm install --ignore-scripts, in a folder of its own; nothing else is fetched).
const fs = require('fs'), http = require('http'), path = require('path'), { spawn } = require('child_process');
const need = (n) => { if (!process.env[n]) { console.log('set ' + n); process.exit(1); } return process.env[n]; };
const REPO = need('LOL_REPO'), WORK = need('TRIAL_WORK'), PW = process.env.TRIAL_PLAYWRIGHT || '';
const ELECTRON = path.join(REPO, 'shell', 'node_modules', 'electron', 'dist', process.platform === 'win32' ? 'electron.exe' : 'Electron.app/Contents/MacOS/Electron');
const TYPES = { '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.webp': 'image/webp', '.gif': 'image/gif', '.json': 'application/json', '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.txt': 'text/plain' };
/** The project's own server, as the Preview's: this computer only, that folder only. */
function serve(dir, hook) {
    return new Promise((ok) => {
        const s = http.createServer((q, r) => {
            if (hook && hook(q, r)) return;
            const rel = decodeURIComponent(new URL(q.url, 'http://x').pathname).replace(/^\/+/, '') || 'index.html', f = path.resolve(dir, rel);
            if (!f.startsWith(path.resolve(dir) + path.sep) || !fs.existsSync(f) || !fs.statSync(f).isFile()) return r.writeHead(404).end();
            r.writeHead(200, { 'content-type': TYPES[path.extname(f)] || 'application/octet-stream', 'cache-control': 'no-store' }).end(fs.readFileSync(f));
        });
        s.listen(0, '127.0.0.1', () => ok({ url: `http://127.0.0.1:${s.address().port}/index.html`, port: s.address().port, close: () => { s.closeAllConnections(); s.close(); } }));
    });
}
const envOf = (url, out, more = {}) => ({ TRIAL_URL: url, TRIAL_OUT: out, TRIAL_PLAYWRIGHT: PW, TRIAL_ELECTRON: ELECTRON, LOL_REPO: REPO, ...(process.env.TRIAL_CLOSED ? { TRIAL_CLOSED: process.env.TRIAL_CLOSED } : {}), ...more });
const script = (arm) => path.join(__dirname, arm === 'window' ? 'tools-window.mjs' : 'tools-playwright.mjs');
/** One of the two tool servers, asked by a script (no model). */
async function hands(arm, url, out, more) {
    fs.mkdirSync(out, { recursive: true });
    const child = spawn(process.execPath, [script(arm)], { env: { ...process.env, ...envOf(url, out, more) }, stdio: ['pipe', 'pipe', 'inherit'], windowsHide: true });
    let buf = '', n = 0; const waits = new Map();
    child.stdout.setEncoding('utf8').on('data', (d) => { buf += d; let i; while ((i = buf.indexOf('\n')) >= 0) { const l = buf.slice(0, i); buf = buf.slice(i + 1); try { const m = JSON.parse(l); if (m.id != null && !m.method) waits.get(m.id)?.(m); } catch { /* not ours */ } } });
    const send = (method, params) => new Promise((ok) => { const id = ++n; waits.set(id, ok); child.stdin.write(JSON.stringify({ jsonrpc: '2.0', id, method, params }) + '\n'); });
    await send('initialize', { protocolVersion: '2025-06-18', capabilities: {}, clientInfo: { name: 'trial', version: '0' } });
    child.stdin.write(JSON.stringify({ jsonrpc: '2.0', method: 'notifications/initialized' }) + '\n');
    return {
        pid: child.pid, list: async () => (await send('tools/list', {})).result.tools,
        async call(name, args = {}) { const m = await send('tools/call', { name, arguments: args }); const c = m.result?.content || []; return { ok: !m.error && !m.result?.isError, text: m.error ? m.error.message : c.map((x) => x.text || '').join('\n'), picture: c.some((x) => x.type === 'image') }; },
        close: () => new Promise((ok) => { child.on('exit', ok); child.stdin.end(); }),
    };
}
module.exports = { serve, hands, envOf, script, REPO, WORK, sleep: (ms) => new Promise((r) => setTimeout(r, ms)) };
