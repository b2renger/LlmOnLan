'use strict';
// A stand-in for Strata's launcher and server (STRATA_ENGINE_PLAN): no graphics card, no model. It takes the place of
// `app/strata.py` in a farm's Strata folder, run by Node in the place of its Python (`install`). Its commands and answers
// are the real 0.1.98's, read by running that one with its own `--engine mock` (2026-12-30): `launch …` starts a server
// that outlives it, `launch --stop` ends it, /health, /v1/models and vLLM's names in /metrics. Requests past `--parallel`
// wait, as Strata's do. What it saw goes to `seen.json` in its `data` folder; a file `fail` there makes the next starts fail, the next one alone with `once`
// in it. Its engine's log is where the real one's is, added to at each start, with the real one's words about the folder for conversations: off with the farm's
// switch, on without it; a file `stop` there: how long `--stop` takes, in ms, its port shut first; a file `tier` in `data` holds another line (or nothing) to write in its place. It serves the model whose file it is given, as the
// real one; for the two others its words are the source's (0.2.48 and 0.2.49), and it refuses what the farm must never send them: Qwen4's own switches, and five people for Nano.
const fs = require('fs');
const path = require('path');
const http = require('http');
const { spawn, execFileSync } = require('child_process');

const ID = 'qwen4-35b-a3b-balanced';
const NAMES = { 'Qwen4-35B-A3B-Balanced.strata': ID, 'NemoChonk-Nano-95B-A7B-Preview-GSQ-RCO-IQ3_XXS.gguf': 'nemochonk-gsq-rco-iq3_xxs', 'Muse-Glimmer-1.5-30B-GSQ-RCO-IQ3_XXS.gguf': 'glimmer-gsq-rco-iq3_xxs' };
// What `strata launch --help` of 0.1.101 lists: another option is refused, as the real one refuses it (2027-01-02: its own advice, "Run again with --name", names one it does not take).
const OPTIONS = new Set(('access api-key api-key-env backend context cpu-coexec custom-label data-dir delete-preset deterministic dfly-model draft draft-tokens draft-vocab drafting effort engine-path engram engram-quant '
    + 'expert-skip expert-vram family fast-kernels feed gpu gpu-roles help kv kv-grow kv-resident list-presets listen loop model model-path move-data mtp new-key no-api-key no-kv-grow no-resident-experts no-tui open output '
    + 'pack-path parallel plan ple pool-cores port preset ram-budget-gib resident-experts restart retune save-preset set show-key split-engine status stop thinking tier tp tune tune-allow-small turbo turbo-max turbo-ssd vision '
    + 'vision-mode vision-tokens vram-budget-gib vram-reserve-mib yes').split(' ').map((x) => `--${x}`));
const val = (a, n) => { const i = a.indexOf(n); return i < 0 ? null : a[i + 1]; };

function serve(port, parallel, ID) {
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
                // nemochonk_kind.refuse, 0.2.49.
                if (ID.startsWith('nemochonk') && ((j.repetition_penalty ?? 1) !== 1 || j.presence_penalty || j.frequency_penalty)) { res.writeHead(400, { 'content-type': 'application/json' }); res.end(JSON.stringify({ error: { message: 'NemoChonk does not support sampling penalties' } })); return next(); }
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
    if (argv[0] === 'serve') return serve(Number(argv[1]), Number(argv[2]), argv[3]);
    const data = path.join(__dirname, '..', 'data');
    fs.mkdirSync(data, { recursive: true });
    const pidFile = path.join(process.env.LOCALAPPDATA, 'fake.pid');
    const stop = () => { try { process.kill(Number(fs.readFileSync(pidFile, 'utf8'))); } catch { /* none */ } fs.rmSync(pidFile, { force: true }); };
    if (argv[0] === 'components') { console.log(`installed ${path.basename(argv[2])}`); return; }
    if (argv.includes('--stop')) { stop(); const slow = path.join(data, 'stop'); if (fs.existsSync(slow)) await new Promise((r) => setTimeout(r, Number(fs.readFileSync(slow, 'utf8')))); console.log('Stopped balanced-32k.'); return; }
    fs.writeFileSync(path.join(data, 'seen.json'), JSON.stringify({ argv, env: process.env }));
    const fail = path.join(data, 'fail');
    if (fs.existsSync(fail)) { if (fs.readFileSync(fail, 'utf8') === 'once') fs.rmSync(fail); console.log('A graphics card is too full for this start.'); process.exit(1); }
    const id = NAMES[path.basename(val(argv, '--model-path'))]; const context = `${Number(val(argv, '--context')) / 1024}k`;
    const no = (why) => { console.log(why); process.exit(1); };
    if (!id) no('this is no model file Strata knows');
    if (id !== ID && (argv.includes('--ple') || val(argv, '--mtp') !== 'off' || argv.some((x) => /^(session-min-free-mib|prefill)=/.test(x)))) no(`a switch of Qwen4's for ${id}`);
    if (id.startsWith('nemochonk') && Number(val(argv, '--parallel')) > 4) no('NemoChonk runs 2 to 4 concurrent text requests on one NVIDIA GPU with an ncx pack.');
    // What it saves of a start is named from the build and the context alone: two models of the same build stop each other.
    const odd = argv.slice(1).find((x) => x.startsWith('--') && !OPTIONS.has(x)); if (odd) no(`strata: '${odd}' is not a strata launch option. See: strata launch --help`);
    const name = val(argv, '--save-preset') || `${id === ID ? 'balanced' : 'gsq-rco-iq3_xxs'}-${context}`;
    stop();   // --restart
    const logs = path.join(process.env.LOCALAPPDATA, 'Strata', 'launch');
    fs.mkdirSync(logs, { recursive: true });
    const saved = path.join(logs, `${name}.json`); const was = fs.existsSync(saved) ? fs.readFileSync(saved, 'utf8') : id;
    if (was !== id) no(`The saved launch at ${saved} belongs to ${was}, not ${id}.`);
    fs.writeFileSync(saved, id);
    const tier = path.join(data, 'tier'); const free = argv.find((x) => x.startsWith('session-min-free-mib='));
    const own = id.startsWith('nemochonk') ? `${process.env.NCX_KV_SSD_SPILL === '0' ? '' : '[ncx] E12 DSA cold-KV SSD spill ON (auto): VRAM hot-ring=4096 cells\n'}[ncx] READY: trunk 2.50 GiB + experts 3.10 GiB (pool)\n`
        : id.startsWith('glimmer') ? `[glimmer] ready: arch=A kv_global=q8_0(res=13/13,host_mib=0.0,hm=0,ssd_tier2_mib=0.0,spill=${argv.includes('kv-spill-dir=0') ? 0 : 1}) kv_swa=q8_0\n` : null;
    const said = fs.existsSync(tier) ? fs.readFileSync(tier, 'utf8') : own || `strata serve: conversation cache: ${free && Number(free.split('=')[1]) > 1e9 ? 'no SSD tier: the disk is full' : 'SSD tier in C:\\x\\conversation-spill\\1, up to 32768 MiB'}\n`;
    fs.appendFileSync(path.join(logs, `${name}.engine.log`), said);
    const port = val(argv, '--port');
    console.log('Loading the model…');
    const c = spawn(process.execPath, [__filename, 'serve', port, val(argv, '--parallel'), id], { detached: true, stdio: 'ignore', windowsHide: true });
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
/** A farm's Strata folder at `root` with this stand-in in it: the program (Node as its Python) and, for each model of `ids`, an empty file. False: no Node here. */
function install(root, ids = ['qwen4-35b-a3b']) {
    const { LIBRARY } = require('../src/strata');
    const node = nodeBin();
    if (!node) return false;
    const py = path.join(root, 'app', 'python', 'python.exe');
    fs.mkdirSync(path.dirname(py), { recursive: true });
    fs.mkdirSync(path.join(root, 'models'), { recursive: true });
    fs.rmSync(py, { force: true });
    try { if (process.platform === 'win32') fs.linkSync(node, py); else fs.symlinkSync(node, py); } catch { fs.copyFileSync(node, py); }
    fs.copyFileSync(__filename, path.join(root, 'app', 'strata.py'));
    for (const m of LIBRARY.filter((x) => ids.includes(x.id))) {
        fs.mkdirSync(path.join(root, 'models', m.dir), { recursive: true });
        fs.writeFileSync(path.join(root, 'models', m.dir, m.files[0].file), '');
        fs.writeFileSync(path.join(root, m.mark), '');   // the setup's mark: Remove deletes what it made
    }
    return true;
}

module.exports = { install, ID, nodeBin };
if (require.main === module) main(process.argv.slice(2));
