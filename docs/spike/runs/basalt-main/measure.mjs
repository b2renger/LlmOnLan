// Basalt's `main` against the farm's v0.10.0, for a class that starts together (RTX PRO 6000, the farm closed).
//
//   node measure.mjs --farm <a farm's files> --old <Basalt v0.10.0> --new <Basalt built from main> --packs <folder of .basalt files>
//                    --cuda <CUDA's bin\x64> --node <Electron, used as Node> --out <folder> [--only A1,B,A2,G1,G2,L] [--go]
//   Without --go it only checks that the measure can run, and starts nothing. With --stop it stops a farm that a cut run left;
//   with --table it prints the table again from the files in --out.
//   Order: A1 (v0.10.0), B (main), A2 (v0.10.0) with Qwen4, then G1, G2 (v0.10.0, main) with Muse Glimmer for the forced forms. L, only when named:
//   main with CUDA_MODULE_LOADING=LAZY, the one condition that reads every question first (v0.12.0 with it: 4.9 to 5.3 s).
//   --rehearse: stand-ins in place of Basalt (no card, no pack): the sizes, the memory and the card are not checked.
//
// RULE, written 2027-01-01 before any run. The class rule (class-bench.mjs, RESULTS): the first word within 5 s for 95 % of people, and
// 15 tokens a second or more for 90 %. The pin (DECISIONS 2026-12-23 16:57 and 2026-12-29 18:29): it moves only if the new version "holds
// the class rule as v0.10.0 does".
//  - `main` holds it if at least 4 of its 5 runs of 32 pass from a cold start (v0.10.0: 23 of 25), all 5 pass once under way, and no
//    reply is refused, cut or failed.
//  - If A1 or A2 (v0.10.0, before and after) passes fewer than 3 of 5, the card or the computer was not itself: the set says nothing
//    about the 5 s. v0.10.0 sits on that line (4.7 to 5.2 s), so a second comparison is read in every case, on the first word of 95 %
//    of 32 people: `main` is SLOWER if its best run is above the worst of v0.10.0's ten, FASTER if its worst is under their best,
//    and otherwise no difference was shown.
//  - Is it the order of reading, or this build? One person alone (three runs) and the first of two long questions are read alone in
//    every version: no order there. If `main` is over 15 % slower than v0.10.0's slowest median on either, the build, or another
//    change since v0.10.0, may be the cause, and the verdict says so. So too if only the speed under way fails.
//  - Tools: 16 of 16 right. Forms: 68 of 72 right and 6 lists of 6 (forced-forms/RULE.txt), for Glimmer in the arm `schema`.
//  - WHATEVER THE RESULT, THE PIN DOES NOT MOVE ON THIS. Only a RELEASED version, signed by its makers and measured the same way, moves it.
//    A good result here says: measure the next release the day it is out. A bad one says: that release will not do, and why.
//  - This build is made here with CUDA 13.2; the releases are made with 13.0.2, and docs/building.md says the decode path differs
//    (FP8 and FP4 to BF16 directly from 13.2 on), and this pack is MXFP8. So neither the speed under way nor the seconds a question
//    takes to read are what a release will give. What the toolkit does not change is the ORDER in which questions are read.
//
// PREDICTION from the code, before any run (src/program/serve/prompt_window.hpp `prompt_burst_whole`, kPromptBurstMax = 65536;
// session_request_read.cpp `burst_held`; qwen4exp `prefill_burst_rows` = 2 x 8192 = 16384):
//  - Questions under 16,384 tokens that arrive together are read whole, one after another, until the next one would pass 65,536 tokens.
//    That one is read beside the replies, which now run; from then on every running reply has run a window, so the rule is off for the
//    rest of the class. There is no second group of 65,536.
//  - This class's text is 3,183 to 3,328 tokens a person (counted with the pack's own tokenizer, not the "about 4,000" of RESULTS),
//    104,529 for 32. So 20 people are read first and 12 wait beside the replies. (With 4,000 tokens each: 16 and 16.)
//  - v0.10.0 reads a question in 0.147 s (4.7 s for 32); v0.12.0 read one beside 14 replies or more in 0.40 s (the rounds of 2026-12-30).
//    So: 20 people at about 2.9 s, then one more every 0.4 s, the last at about 7.7 s. The 95 % mark is the 31st person: 6.5 to 8 s.
//    It FAILS the 5 s, better than v0.12.0 (11 s) and worse than v0.10.0 (4.7 to 5.2 s). Half the class starts sooner than today.
//  - 32 people with a true 4,000 tokens each (`4k`, two runs, outside the rule): 16 are read first, 16 wait, the last at about 9 s. v0.10.0 itself
//    should then take about 5.8 s, over the line: it never was measured with 4,000.
//  - 16 people bring 52,000 tokens: all read first, about 2.4 to 2.7 s, as v0.10.0.
//  - If the first reply runs a window before the others arrive, the rule never starts: about 11 s again. The first words, person by
//    person, tell the two apart.
//  - Two people with 17,600 tokens each: 16,384 or more never joins a group. The second is read beside the first one's reply.
import { spawn, spawnSync } from 'node:child_process';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import crypto from 'node:crypto';
import fs from 'node:fs';
import net from 'node:net';
import path from 'node:path';

const HERE = path.dirname(fileURLToPath(import.meta.url)); const SPIKE = path.join(HERE, '..', '..');
const arg = (n, d = null) => { const i = process.argv.indexOf(`--${n}`); return i < 0 ? d : process.argv[i + 1]; };
const has = (n) => process.argv.includes(`--${n}`);
const A = Object.fromEntries(['farm', 'old', 'new', 'packs', 'cuda', 'node', 'out'].map((n) => { const v = arg(n); if (!v) { console.log(`--${n} is missing`); process.exit(2); } return [n, path.resolve(v)]; }));
const PORT = { gate: 4780, litellm: 4781, self: 4789, basalt: 8782, ollama: 11520 };
const GATE = `http://127.0.0.1:${PORT.gate}/v1/chat/completions`;
const REHEARSE = has('rehearse'); const START_GB = 80; const STOP_GB = Number(arg('stop-gb', 12)); const CARD_MIB = 6144;   // Basalt takes about 65 GB of Windows' commit: from 60 free, a start would meet the 12 itself
const QWEN = { pack: 'Qwen4-35B-A3B-MXFP8.basalt', bytes: 61871688510, contextLength: 524288, presencePenalty: 1.5, pleIo: 'ram' };
const GLIMMER = { pack: 'Muse-Glimmer-1.5-30B-NVFP4.basalt', bytes: 19307681408, contextLength: 262144, presencePenalty: null, pleIo: null };
const ROUNDS = { A1: [A.old, QWEN], B: [A.new, QWEN], A2: [A.old, QWEN], G1: [A.old, GLIMMER], G2: [A.new, GLIMMER], L: [A.new, QWEN, { CUDA_MODULE_LOADING: 'LAZY' }] };
const ONLY = (arg('only') || 'A1,B,A2,G1,G2').split(','); for (const r of ONLY) if (!ROUNDS[r]) { console.log(`no round ${r}`); process.exit(2); }
const CONF = path.join(A.out, 'farm'); const LOL = path.join(A.farm, 'bin', 'lol.js');
const clock = () => new Date().toTimeString().slice(0, 8);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const ps = (c) => spawnSync('powershell', ['-NoProfile', '-Command', c], { encoding: 'utf8', windowsHide: true }).stdout.trim();
const freeGb = () => Number(ps('[int]((Get-CimInstance Win32_OperatingSystem).FreeVirtualMemory/1MB)'));
const cardMib = () => Number(spawnSync('nvidia-smi', ['--query-gpu=memory.used', '--format=csv,noheader,nounits'], { encoding: 'utf8', windowsHide: true }).stdout.trim());
const portFree = (p) => new Promise((r) => { const s = net.createServer(); s.once('error', () => r(false)); s.listen(p, '127.0.0.1', () => s.close(() => r(true))); });
const exe = (root) => path.join(root, 'bin', 'basalt.exe');

async function check() {
    const rows = []; const t = (ok, what) => rows.push([!!ok, what]);
    for (const [n, root] of [['v0.10.0', A.old], ['main', A.new]]) { t(fs.existsSync(exe(root)), `${n}: ${exe(root)}`); t(fs.existsSync(path.join(root, 'bin', 'basalt-vision.exe')), `${n}: its picture reader`); t(fs.existsSync(path.join(root, '.venv', 'Scripts', 'python.exe')), `${n}: its Python`); }
    for (const m of [QWEN, GLIMMER]) { const f = path.join(A.packs, m.pack); t(fs.existsSync(f) && (REHEARSE || fs.statSync(f).size === m.bytes), `the pack ${m.pack}, ${(m.bytes / 1e9).toFixed(1)} GB`); }
    t(fs.existsSync(path.join(A.cuda, 'cublas64_13.dll')), 'cublas64_13.dll'); t(fs.existsSync(LOL) && fs.existsSync(path.join(A.farm, 'node_modules')), `the farm's files: ${A.farm}`); t(fs.existsSync(A.node), `the farm's Node: ${A.node}`);
    // A gate that turns a forced form into words would hide what the engine does with one (farm v0.0.75 does, for Glimmer on v0.10.0).
    t(fs.existsSync(LOL) && !/inWords/.test(fs.readFileSync(path.join(A.farm, 'src', 'seats.js'), 'utf8')), 'its gate passes forced forms on as they are');
    t(!fs.existsSync(path.join(A.farm, '.lol-runtime.json')), 'no farm left running from these files (.lol-runtime.json)');
    t(spawnSync('where', ['litellm'], { encoding: 'utf8' }).status === 0, 'litellm on PATH');
    const running = ps("Get-CimInstance Win32_Process -Filter \"Name='basalt.exe' or Name='LlmOnLan Farm.exe'\" | ForEach-Object { $_.Name + ' ' + $_.ProcessId }"); t(!running, `no other Basalt, and the Farm app closed${running ? `: ${running.replace(/\s+/g, ' ')}` : ''}`);
    for (const [n, p] of Object.entries(PORT)) t(await portFree(p), `port ${p} is free (${n})`);
    const gb = freeGb(); t(REHEARSE || gb >= START_GB, `${gb} GB of memory free (${START_GB} needed)`);
    const mib = cardMib(); t(REHEARSE || mib <= CARD_MIB, `${mib} MiB of the card taken (${CARD_MIB} at most)`);
    for (const [ok, what] of rows) console.log(ok ? 'ok  ' : 'NO  ', what);
    return rows.every((r) => r[0]);
}

const farmEnv = () => { const e = { ...process.env, ELECTRON_RUN_AS_NODE: '1' }; for (const k of Object.keys(e)) if (/^CUDA_(MODULE_LOADING|BINARY_LOADER_THREAD_COUNT)$/i.test(k)) delete e[k]; return e; };   // each Basalt as it ships: LAZY would undo on `main` what is measured
function writeConfig(root, m) {
    fs.mkdirSync(CONF, { recursive: true });
    fs.writeFileSync(path.join(CONF, 'lol.config.json'), JSON.stringify({ name: 'LOL scratch Basalt main', beacon: { enabled: false, httpPort: PORT.self }, proxy: { port: PORT.gate, host: '127.0.0.1', internalPort: PORT.litellm },
        models: [{ id: 'fake-ollama:1b', default: true }], preinstall: [], ollama: { hosts: [`http://127.0.0.1:${PORT.ollama}`] }, llamacpp: { enabled: false, port: 8789 }, vllm: { enabled: false, root: '/home/nobody/lol-vllm-none', port: 8790 },
        external: { enabled: true, parallel: 48, contextLength: m.contextLength, presencePenalty: m.presencePenalty, vision: true, basalt: { root, pack: path.join(A.packs, m.pack), port: PORT.basalt, kv: 'int8', pleIo: m.pleIo, cudaBin: A.cuda } },
        websearch: { enabled: false, port: 8791 }, ocr: { enabled: false, port: 8787, model: 'fake-ollama:1b' }, tts: { enabled: false }, classify: { enabled: false, port: 8792 }, stt: { enabled: false }, bus: { enabled: false }, embed: { enabled: false, port: 8788 },
        admin: { token: crypto.randomBytes(16).toString('hex') } }, null, 1));
}
let up = null; let stopping = null; let low = null;
async function down() {
    if (!fs.existsSync(path.join(CONF, 'lol.config.json'))) return;
    spawnSync(A.node, [LOL, 'down'], { cwd: CONF, env: farmEnv(), encoding: 'utf8', windowsHide: true });
    // `lol up` stopped in its first second has written no process number yet: `lol down` does not see it, and it would go on to start Basalt
    for (let i = 0; i < 5 && up && up.exitCode == null; i++) await sleep(1000);
    if (up && up.exitCode == null && up.signalCode == null) { console.log('the farm did not end by itself: stopped'); spawnSync('taskkill', ['/PID', String(up.pid), '/T', '/F'], { windowsHide: true }); }
    for (let i = 0; i < 30 && !(await portFree(PORT.basalt)); i++) await sleep(1000);
    // one of ours that outlived its farm: only from the two folders measured here
    const mine = ps("Get-CimInstance Win32_Process -Filter \"Name='basalt.exe'\" | ForEach-Object { [string]$_.ProcessId + '|' + $_.ExecutablePath }").split(/\r?\n/).filter(Boolean).map((l) => l.split('|')).filter(([, p]) => [A.old, A.new].some((r) => path.resolve(p || '').toLowerCase() === exe(r).toLowerCase()));
    for (const [pid] of mine) { console.log(`Basalt ${pid} outlived its farm: stopped`); try { process.kill(Number(pid)); } catch { /* gone */ } }
    up = null;
}
const quit = (code, why) => { stopping ||= (async () => { console.log(`STOPPED ${clock()}: ${why}`); await down(); process.exit(code); })(); return stopping; };
function watchMemory() {   // one PowerShell for the whole run, a line every 3 s
    const w = spawn('powershell', ['-NoProfile', '-Command', 'while ($true) { [int]((Get-CimInstance Win32_OperatingSystem).FreeVirtualMemory/1MB); Start-Sleep 3 }'], { stdio: ['ignore', 'pipe', 'ignore'], windowsHide: true });
    w.stdout.on('data', (d) => { for (const l of String(d).split(/\s+/).filter(Boolean)) { const gb = Number(l); if (low == null || gb < low) low = gb; if (gb < STOP_GB) quit(3, `${gb} GB of memory left`); } });
    return w;
}
const run = (file, args, env = {}, cwd = A.out) => new Promise((resolve) => {
    const c = spawn(process.execPath, [file, ...args.map(String)], { cwd, env: { ...process.env, ...env }, stdio: ['ignore', 'pipe', 'pipe'], windowsHide: true }); let out = '';
    for (const s of [c.stdout, c.stderr]) s.on('data', (d) => { out += d; process.stdout.write(d); });
    c.on('exit', () => resolve(out));
});
const read = (name) => JSON.parse(fs.readFileSync(path.join(A.out, `${name}.json`), 'utf8'));
const firsts = (j) => j.rows.filter((r) => r.turn === 1 && r.ok).map((r) => r.ttftS).sort((a, b) => a - b).map((x) => x.toFixed(1)).join(' ');
const bench = async (round, name, people, env) => { await run(path.join(SPIKE, 'class-bench', 'class-bench.mjs'), [people, path.join(A.out, `${round}-${name}.json`), GATE, 'assistant'], env); if (!/^warm/.test(name)) console.log(`  first words: ${firsts(read(`${round}-${name}`))}`); };
const forms = (round, arms) => run(path.join(SPIKE, 'runs', 'forced-forms', 'ask.mjs'), ['x', `${round}-forms`, arms], { ASK_URL: GATE });

async function round(name) {
    const [root, m, more] = ROUNDS[name]; writeConfig(root, m);
    console.log(`\n=== ${name}  ${root === A.old ? 'v0.10.0' : 'main'}${more ? ' LAZY' : ''}  ${m.pack}  ${clock()}  card ${cardMib()} MiB`);
    const log = fs.openSync(path.join(A.out, `farm-${name}.log`), 'w'); const t0 = Date.now();
    up = spawn(A.node, [LOL, 'up', '--no-pick'], { cwd: CONF, env: { ...farmEnv(), ...more }, stdio: ['ignore', log, log], windowsHide: true });
    let dead = false; up.on('exit', () => { dead = true; }); let ready = false;
    while (!ready && !dead && Date.now() - t0 < 600000) { await sleep(2000); try { const r = await fetch(GATE, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ model: 'assistant', max_tokens: 3, messages: [{ role: 'user', content: 'hi' }] }), signal: AbortSignal.timeout(60000) }); ready = r.ok && !!(await r.json()).choices; } catch { /* not yet */ } }
    if (!ready) return quit(4, `${name} did not answer (${dead ? 'the farm ended' : '10 minutes'}): see farm-${name}.log`);
    console.log(`answers after ${Math.round((Date.now() - t0) / 1000)} s, card ${cardMib()} MiB`);
    await bench(name, 'warm', 1); await bench(name, 'warm32', 32);
    if (m === QWEN) {
        for (const k of 'abc') await bench(name, `1${k}`, 1);
        await bench(name, '16', 16);
        for (const k of 'abcde') await bench(name, `32${k}`, 32);
        for (const k of 'ab') await bench(name, `4k${k}`, 32, { SENTENCES: '282' });
        for (const k of 'ab') await bench(name, `long2${k}`, 2, { SENTENCES: '1250' });   // about 17,600 tokens each
    } else for (const k of 'ab') await bench(name, `16${k}`, 16);   // what v0.10.0 passes from a cold start on this card (RESULTS, the coding lab)
    await run(path.join(HERE, 'whole.mjs'), [32, 1, GATE, 'assistant']);
    await run(path.join(HERE, 'extras.mjs'), [GATE, 'assistant']);
    await forms(name, m === QWEN ? 'schema' : 'schema,schema-free,object-free,words');
    await down(); await sleep(5000);
}

function table() {
    const f = (x, n = 2) => (x == null ? '-' : x.toFixed(n)); const med = (a) => [...a].sort((x, y) => x - y)[a.length >> 1]; const out = {};
    for (const r of ONLY.filter((x) => ROUNDS[x][1] === QWEN)) {
        const js = [...'abcde'].map((k) => read(`${r}-32${k}`)); const ones = [...'abc'].map((k) => read(`${r}-1${k}`)); const mid = read(`${r}-16`); const long = [...'ab'].map((k) => read(`${r}-long2${k}`)); const four = [...'ab'].map((k) => read(`${r}-4k${k}`)); const size = (j) => j.rows.find((x) => x.turn === 1)?.prompt ?? '?';
        out[r] = { pass: js.filter((j) => j.cold.passes).length, p95: js.map((j) => j.cold.ttftP95), alone: med(ones.map((j) => j.cold.ttftP95)), long: med(long.map((j) => Number(firsts(j).split(' ')[0]))), clean: js.every((j) => j.underWay.passes && !j.cold.failed && !j.cold.refused), fast: js.every((j) => j.underWay.passes) };
        console.log(`\n${r} (${ROUNDS[r][0] === A.old ? 'v0.10.0' : 'main'})\n  32, cold start, first word p95: ${js.map((j) => f(j.cold.ttftP95)).join(', ')} s: ${out[r].pass} of 5 pass\n  32, cold start, half the people: ${js.map((j) => f(j.cold.ttftP50)).join(', ')} s\n  32, cold start, slowest tenth: ${js.map((j) => f(j.cold.tpsP10, 0)).join(', ')} tok/s`);
        console.log(`  32, under way, first word p95: ${js.map((j) => f(j.underWay.ttftP95)).join(', ')} s; median ${js.map((j) => f(j.underWay.tpsMedian, 0)).join(', ')} tok/s: ${js.filter((j) => j.underWay.passes).length} of 5 pass\n  failed or refused: ${js.reduce((n, j) => n + j.cold.failed + j.cold.refused + j.underWay.failed + j.underWay.refused, 0)}`);
        console.log(`  16, cold start: ${f(mid.cold.ttftP95)} s; 1 alone: first words ${ones.map((j) => f(j.cold.ttftP95)).join(', ')} s, under way ${ones.map((j) => f(j.underWay.tpsMedian, 0)).join(', ')} tok/s; 2 with ${size(long[0])} tokens: first words ${long.map(firsts).join(' | ')} s\n  32 with ${size(four[0])} tokens (the rule's runs: ${size(js[0])}), cold start, first word p95: ${four.map((j) => f(j.cold.ttftP95)).join(', ')} s`);
    }
    const { A1, B, A2 } = out; if (!A1 || !B || !A2) return;
    console.log(`\nBY THE RULE: ${A1.pass < 3 || A2.pass < 3 ? 'nothing said about the 5 s: v0.10.0 itself passed fewer than 3 of 5' : B.pass >= 4 && B.clean ? '`main` holds the class rule' : '`main` does not hold the class rule'}. The pin does not move on a build of main.`);
    const old = [...A1.p95, ...A2.p95]; const lo = Math.min(...B.p95); const hi = Math.max(...B.p95);
    console.log(`32 people, first word of 95 %: main ${f(lo)} to ${f(hi)} s, v0.10.0 ${f(Math.min(...old))} to ${f(Math.max(...old))} s: ${lo > Math.max(...old) ? 'main is SLOWER' : hi < Math.min(...old) ? 'main is FASTER' : 'no difference shown'}`);
    const slow = ['alone', 'long'].filter((k) => B[k] > 1.15 * Math.max(A1[k], A2[k]));
    console.log(`read alone: one person ${f(B.alone)} s (v0.10.0 ${f(A1.alone)}, ${f(A2.alone)}), a long question ${f(B.long, 1)} s (${f(A1.long, 1)}, ${f(A2.long, 1)}): ${slow.length ? 'this BUILD reads slower by itself: a slower class may be the build, not the order' : 'this build reads as fast: a slower class is the order of reading'}${B.fast ? '' : '. The speed under way fails: that may be the build (CUDA 13.2)'}`);
}

if (has('table')) { table(); process.exit(0); }
if (has('stop')) { await down(); console.log('stopped'); process.exit(0); }
const ok = await check();
if (!has('go')) { console.log(ok ? '\nREADY: the same command with --go' : '\nNOT READY'); process.exit(ok ? 0 : 1); }
if (!ok) { console.log('\nnot started'); process.exit(1); }
fs.mkdirSync(A.out, { recursive: true });
process.on('uncaughtException', (e) => quit(5, e.stack || e)); process.on('unhandledRejection', (e) => quit(5, (e && e.stack) || e)); for (const s of ['SIGINT', 'SIGTERM', 'SIGBREAK']) process.on(s, () => quit(6, s));
const { startFakeOllama } = createRequire(import.meta.url)('../../../../farm/test/fake-ollama.js'); await startFakeOllama(PORT.ollama);   // without it `lol up` starts the owner's own Ollama
const w = watchMemory(); console.log(`started ${clock()}: ${ONLY.join(', ')}`);
const last = ONLY.filter((r) => ROUNDS[r][1] === QWEN).pop();
for (const r of ONLY) { await round(r); if (r === last) table(); }   // before Glimmer's rounds: a fault there must not lose the class's table
w.kill();
console.log(`\ndone ${clock()}, card ${cardMib()} MiB, least memory free ${low} GB`);
process.exit(0);
