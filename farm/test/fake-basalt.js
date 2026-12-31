'use strict';
// A stand-in for Basalt (STARTING_PRESETS_PLAN step 1): no graphics card, no model. Its program is Node itself, in the
// place of `bin/basalt`: Node runs the file named by the first argument (`serve`, `doctor`) from the release's folder,
// which is where the farm starts it. It listens and answers as basalt.js expects: /health (503 while it loads, then
// `loaded: true`), the key of `--api-key-file`, a chat answered with the name of its pack. What it was started with goes
// to `seen.json` in its folder, its process number to `pid`. A file `fail` there makes the starts fail whose pack's name holds its text ('' = all). A
// file `load` there: how long it loads, in ms. A file `stop`: how long it takes to end once asked to (SIGTERM), its port shut
// first, as the real one waits for its engine to leave the card.
const fs = require('fs');
const path = require('path');
const http = require('http');
const { nodeBin } = require('./fake-strata');

const val = (a, n) => { const i = a.indexOf(n); return i < 0 ? null : a[i + 1]; };

function serve(argv) {
    const root = process.cwd(); const pack = path.basename(argv[0]).replace(/\.basalt$/, '');
    fs.writeFileSync(path.join(root, 'seen.json'), JSON.stringify(argv));
    fs.writeFileSync(path.join(root, 'pid'), String(process.pid));
    const fail = path.join(root, 'fail');
    if (fs.existsSync(fail) && pack.includes(fs.readFileSync(fail, 'utf8'))) { console.error('[server] error: the weights do not fit on this card'); process.exit(1); }
    const key = fs.readFileSync(val(argv, '--api-key-file'), 'utf8').trim();
    const slow = path.join(root, 'load'); const load = fs.existsSync(slow) ? Number(fs.readFileSync(slow, 'utf8')) : 500;
    const t0 = Date.now(); const id = val(argv, '--alias');
    const server = http.createServer((req, res) => {
        const json = (status, o) => { res.writeHead(status, { 'content-type': 'application/json' }); res.end(JSON.stringify(o)); };
        if (req.url === '/health') return Date.now() - t0 < load ? json(503, { loading: true }) : json(200, { status: 'ok', loaded: true });
        if (req.headers.authorization !== `Bearer ${key}`) return json(401, { error: { message: 'wrong key' } });
        if (req.url === '/v1/models') return json(200, { object: 'list', data: [{ id, object: 'model' }] });
        if (req.url === '/metrics') { res.writeHead(200, { 'content-type': 'text/plain' }); return res.end('basalt_requests_running 0\n'); }
        let body = '';
        req.on('data', (c) => { body += c; });
        req.on('end', () => json(200, { id: 'x', object: 'chat.completion', model: JSON.parse(body || '{}').model, choices: [{ index: 0, message: { role: 'assistant', content: `Bonjour de ${pack}` }, finish_reason: 'stop' }], usage: { prompt_tokens: 3, completion_tokens: 2, total_tokens: 5 } }));
    }).listen(Number(val(argv, '--port')), '127.0.0.1');
    const end = path.join(root, 'stop');
    if (fs.existsSync(end)) process.once('SIGTERM', () => { process.on('SIGTERM', () => {}); server.close(); server.closeAllConnections(); setTimeout(() => process.exit(0), Number(fs.readFileSync(end, 'utf8'))); });
}

/** An unpacked release at `root` with this stand-in in it. False: no Node here. */
function install(root) {
    const node = nodeBin();
    if (!node) return false;
    const bin = path.join(root, 'bin', process.platform === 'win32' ? 'basalt.exe' : 'basalt');
    fs.mkdirSync(path.dirname(bin), { recursive: true });
    fs.rmSync(bin, { force: true });
    try { if (process.platform === 'win32') fs.linkSync(node, bin); else fs.symlinkSync(node, bin); } catch { fs.copyFileSync(node, bin); }
    fs.writeFileSync(path.join(root, 'serve.js'), `require(${JSON.stringify(__filename)}).serve(process.argv.slice(2));\n`);
    fs.writeFileSync(path.join(root, 'doctor.js'), 'console.log("ok");\n');
    fs.writeFileSync(path.join(root, 'pyproject.toml'), 'dependencies = [\n    "numpy==2.5.3",\n]\n');
    return true;
}

module.exports = { install, serve };
