'use strict';
// A stand-in for Strata's launcher and server (STRATA_ENGINE_PLAN): no graphics card, no model. It takes the place of
// `app/strata.py` in a farm's Strata folder, run by Node in the place of its Python (`install`). Its commands and answers
// are the real 0.1.98's, read by running that one with its own `--engine mock` (2026-12-30): `launch …` starts a server
// that outlives it, `launch --stop` ends it, /health, /v1/models and vLLM's names in /metrics. Requests past `--parallel`
// wait, as Strata's do. What it saw goes to `seen.json` in its `data` folder; a file `fail` there makes the next starts fail, the next one alone with `once`
// in it. Its engine's log is where the real one's is, added to at each start, with the real one's words about the folder for conversations: off with the farm's
// switch, on without it; a file `tier` in `data` holds another line (or nothing) to write in its place.
const fs = require('fs');
const path = require('path');
const http = require('http');
const { spawn, execFileSync } = require('child_process');

const ID = 'qwen4-35b-a3b-balanced';
const val = (a, n) => { const i = a.indexOf(n); return i < 0 ? null : a[i + 1]; };

function serve(port, parallel) {
    let busy = 0; let most = 0; let served = 0; const waiting = [];
    const next = () => { while (busy < parallel && waiting.length) { busy++; most = Math.max(most, busy); waiting.shift()(); } };
    http.createServer((req, res) => {
        const json = (o) => { res.writeHead(200, { 'content-type': 'application/json' }); res.end(JSON.stringify(o)); };
        if (req.url === '/health') return json({ status: 'ok', loaded: true, service: 'strata', most, served });
        if (req.url === '/v1/models') return json({ object: 'list', data: [{ id: ID, object: 'model' }] });
        if (req.url === '/metrics') { res.writeHead(200, { 'content-type': 'text/plain' }); return res.end(`vllm:num_requests_running{model_name="${ID}"} ${busy}\nvllm:num_requests_waiting{model_name="${ID}"} ${waiting.length}\n`); }
        let body = '';
        req.on('data', (c) => { body += c; });
        req.on('end', () => {
            waiting.push(() => setTimeout(() => {
                busy--; served++;
                const j = JSON.parse(body || '{}');
                const usage = { prompt_tokens: 3, completion_tokens: 2, total_tokens: 5 };
                if (j.stream) {
                    res.writeHead(200, { 'content-type': 'text/event-stream' });
                    res.write(`data: ${JSON.stringify({ id: 'x', object: 'chat.completion.chunk', model: ID, choices: [{ index: 0, delta: { role: 'assistant', content: 'Bonjour de Strata' }, finish_reason: null }] })}\n\n`);
                    res.end(`data: ${JSON.stringify({ id: 'x', object: 'chat.completion.chunk', model: ID, choices: [{ index: 0, delta: {}, finish_reason: 'stop' }], usage })}\n\ndata: [DONE]\n\n`);
                } else json({ id: 'x', object: 'chat.completion', model: ID, choices: [{ index: 0, message: { role: 'assistant', content: `Bonjour de Strata, on m'a demandé ${j.model}` }, finish_reason: 'stop' }], usage });
                next();
            }, 150));
            next();
        });
    }).listen(port, '127.0.0.1');
}

async function main(argv) {
    if (argv[0] === 'serve') return serve(Number(argv[1]), Number(argv[2]));
    const data = path.join(__dirname, '..', 'data');
    fs.mkdirSync(data, { recursive: true });
    const pidFile = path.join(process.env.LOCALAPPDATA, 'fake.pid');
    const stop = () => { try { process.kill(Number(fs.readFileSync(pidFile, 'utf8'))); } catch { /* none */ } fs.rmSync(pidFile, { force: true }); };
    if (argv[0] === 'components') { console.log(`installed ${path.basename(argv[2])}`); return; }
    if (argv.includes('--stop')) { stop(); console.log('Stopped balanced-32k.'); return; }
    fs.writeFileSync(path.join(data, 'seen.json'), JSON.stringify({ argv, env: process.env }));
    const fail = path.join(data, 'fail');
    if (fs.existsSync(fail)) { if (fs.readFileSync(fail, 'utf8') === 'once') fs.rmSync(fail); console.log('A graphics card is too full for this start.'); process.exit(1); }
    stop();   // --restart
    const logs = path.join(process.env.LOCALAPPDATA, 'Strata', 'launch');
    fs.mkdirSync(logs, { recursive: true });
    const tier = path.join(data, 'tier'); const free = argv.find((x) => x.startsWith('session-min-free-mib='));
    const said = fs.existsSync(tier) ? fs.readFileSync(tier, 'utf8') : `strata serve: conversation cache: ${free && Number(free.split('=')[1]) > 1e9 ? 'no SSD tier: the disk is full' : 'SSD tier in C:\\x\\conversation-spill\\1, up to 32768 MiB'}\n`;
    fs.appendFileSync(path.join(logs, `balanced-${Number(val(argv, '--context')) / 1024}k.engine.log`), said);
    const port = val(argv, '--port');
    console.log('Loading the model…');
    const c = spawn(process.execPath, [__filename, 'serve', port, val(argv, '--parallel')], { detached: true, stdio: 'ignore', windowsHide: true });
    c.unref();
    fs.writeFileSync(pidFile, String(c.pid));
    for (let i = 0; i < 50; i++) {
        try { if ((await fetch(`http://127.0.0.1:${port}/health`)).ok) break; } catch { /* not yet */ }
        await new Promise((r) => setTimeout(r, 100));
    }
    console.log('Strata is serving.');
}

/** A real Node's path (Electron's program does not run alone from another folder), or null. */
function nodeBin() {
    if (!process.versions.electron) return process.execPath;
    if (process.env.npm_node_execpath) return process.env.npm_node_execpath;
    try { return execFileSync(process.platform === 'win32' ? 'where' : 'which', ['node'], { encoding: 'utf8', windowsHide: true }).split(/\r?\n/)[0].trim() || null; } catch { return null; }
}
/** A farm's Strata folder at `root` with this stand-in in it: the program (Node as its Python) and an empty model file. False: no Node here. */
function install(root) {
    const { MODEL } = require('../src/strata');
    const node = nodeBin();
    if (!node) return false;
    const py = path.join(root, 'app', 'python', 'python.exe');
    fs.mkdirSync(path.dirname(py), { recursive: true });
    fs.mkdirSync(path.join(root, 'models'), { recursive: true });
    fs.rmSync(py, { force: true });
    try { if (process.platform === 'win32') fs.linkSync(node, py); else fs.symlinkSync(node, py); } catch { fs.copyFileSync(node, py); }
    fs.copyFileSync(__filename, path.join(root, 'app', 'strata.py'));
    fs.writeFileSync(path.join(root, 'models', MODEL), '');
    fs.writeFileSync(path.join(root, 'engine-ok'), '');   // the setup's mark: Remove deletes what it made
    return true;
}

module.exports = { install, ID, nodeBin };
if (require.main === module) main(process.argv.slice(2));
