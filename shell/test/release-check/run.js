// TEST_AUTOMATION_PLAN step 3: the packaged client checked before a tag, in place of a person's first look.
//
//   npm run pack                                         (from shell/: dist/win-unpacked, what the installer holds)
//   REH_SIDECAR=<the released Open WebUI sidecar, unpacked> node test/release-check/run.js --farm <its /lol/self port>
//     [--exe dist/win-unpacked/LlmOnLan.exe] [--cdp 9371] [--keep]
//
// The farm is a scratch farm already running, beacon off (the skill lol-scratch-farm). The client is the packaged app
// itself, sealed from the owner's client and farm on this computer (a dev client ran the same way on 2026-09-27):
//   - its own profile (--user-data-dir): its data folder (<userData>/owui-data), its settings and its single-instance
//     lock are its own, so it never reaches the owner's client;
//   - shell-settings.json seeded before its first start: no auto-update (an unpacked build counts as installed, and an
//     update installed at quit would land on the owner's install), the scratch farm added by address and chosen, no
//     subnet scan;
//   - beacons heard on a private group and port (LOL_FED_GROUP/LOL_FED_PORT, as the class rehearsal does): it never
//     hears the farm people use, so its presence pings go to the scratch farm only;
//   - Open WebUI from the released sidecar through a junction (no 771 MB download), on a free port (sidecar.ts);
//   - the Computer's MCP port (41995) is the owner's client's: a second client does without it (mcp.ts, a failed bind).
// It reports the times to the window, to Open WebUI ready and to a LOL Vibe answer, and a Computer run on the farm.
'use strict';
const fs = require('fs');
const os = require('os');
const path = require('path');
const { spawn, execFileSync } = require('child_process');
const { connect } = require('../chat-harness/cdp.js');

const SHELL = path.join(__dirname, '..', '..');
const arg = (n, d) => { const i = process.argv.indexOf(n); return i > 0 ? process.argv[i + 1] : d; };
const FARM = Number(arg('--farm', '0'));
const EXE = path.resolve(SHELL, arg('--exe', 'dist/win-unpacked/LlmOnLan.exe'));
const CDP = Number(arg('--cdp', '9371'));
const KEEP = process.argv.includes('--keep');
const SIDECAR = process.env.REH_SIDECAR;
const t0 = Date.now();
const sec = () => ((Date.now() - t0) / 1000).toFixed(1);
const log = (m) => console.log(`[${sec()}s] ${m}`);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function main() {
    if (!FARM) throw new Error('--farm <the scratch farm\'s /lol/self port> is required');
    if (!SIDECAR || !fs.existsSync(path.join(SIDECAR, 'launcher.py'))) throw new Error('REH_SIDECAR must be the unpacked released sidecar (a folder with launcher.py)');
    if (!fs.existsSync(EXE)) throw new Error(`no packaged client at ${EXE}: run npm run pack first`);
    const snap = await (await fetch(`http://127.0.0.1:${FARM}/lol/self`)).json();
    log(`farm "${snap.name}" ${snap.id}: ${snap.backend.engine} serving ${snap.backend.model}, gate ${snap.proxyPort}`);

    const root = fs.mkdtempSync(path.join(os.tmpdir(), 'lol-release-check-'));
    const ud = path.join(root, 'userData');
    fs.mkdirSync(ud, { recursive: true });
    fs.writeFileSync(path.join(ud, 'shell-settings.json'), JSON.stringify({
        autoUpdate: false, launchAtLogin: false, autoScan: false,
        manualPeers: [`127.0.0.1:${FARM}`], selectedFarmId: snap.id, knownFarms: { [snap.id]: '127.0.0.1' },
    }, null, 2));
    const junction = path.join(ud, 'sidecar');
    execFileSync('cmd', ['/c', 'mklink', '/J', junction, SIDECAR], { stdio: 'ignore' });

    const env = { ...process.env, LOL_FED_GROUP: '239.255.43.98', LOL_FED_PORT: '42199' };
    delete env.ELECTRON_RUN_AS_NODE;
    delete env.LOL_ENDPOINT;
    const child = spawn(EXE, [`--user-data-dir=${ud}`, `--remote-debugging-port=${CDP}`], { env, stdio: ['ignore', 'pipe', 'pipe'], windowsHide: true });
    let out = '';
    child.stdout.on('data', (d) => { out += d; });
    child.stderr.on('data', (d) => { out += d; });
    const result = { version: require(path.join(SHELL, 'package.json')).version, windowS: null, owuiReadyS: null, owuiHealth: null, chatS: null, chatText: null, computerS: null, computerOk: null, errors: [] };
    let cdp = null;
    try {
        cdp = await connect({ port: CDP, match: /renderer[\\/]index\.html/, timeoutMs: 60000 });
        result.windowS = Number(sec());
        const ev = async (expression) => {
            const r = await cdp.send('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true });
            if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception ? r.exceptionDetails.exception.description : r.exceptionDetails.text);
            return r.result.value;
        };
        const until = async (what, expression, ms) => {
            const end = Date.now() + ms;
            let last;
            while (Date.now() < end) {
                try { last = await ev(expression); if (last) return last; } catch (e) { last = String(e.message || e); }
                await sleep(500);
            }
            throw new Error(`timed out waiting for ${what}: ${JSON.stringify(last)}`);
        };
        log(`window up (${result.windowS} s)`);
        // Open WebUI: the shell's own state, then its health on the port it was given.
        const sc = await until('Open WebUI ready', `window.lol.getSidecarState().then((s) => (s && s.status === 'ready' ? s : null))`, 240000);
        result.owuiReadyS = Number(sec());
        const owuiUrl = sc.url || (sc.port ? `http://127.0.0.1:${sc.port}` : null);
        if (owuiUrl) { try { result.owuiHealth = (await fetch(`${owuiUrl}/health`)).status; } catch (e) { result.owuiHealth = String(e.message); } }
        log(`Open WebUI ready (${result.owuiReadyS} s), health ${result.owuiHealth}`);
        // LOL Vibe: a question, answered by the farm's model.
        await ev(`document.getElementById('view-chat').click(), true`);
        await until('LOL Vibe with the farm\'s model', `(() => { const s = document.getElementById('chat-model'); return !!(window.LolChat && window.LolChat.app && s && s.options.length && window.__lolFarm) || null; })()`, 60000);
        const askedAt = Date.now();
        await ev(`(() => { const i = document.getElementById('chat-input'), f = document.getElementById('chat-form'); const set = Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, 'value').set; set.call(i, 'Answer with one English word: what colour is a ripe banana?'); i.dispatchEvent(new Event('input', { bubbles: true })); f.requestSubmit(); return true; })()`);
        const reply = await until('the answer', `(() => { const rows = document.querySelectorAll('.chat-msg.assistant'); const r = rows[rows.length - 1]; const st = r && r.getAttribute('data-status'); return st && st !== 'streaming' ? { status: st, text: (r.querySelector('.chat-body') || r).textContent } : null; })()`, 180000);
        result.chatS = Number(((Date.now() - askedAt) / 1000).toFixed(1));
        result.chatText = reply.text.trim().slice(0, 80);
        if (reply.status !== 'done' || !/yellow/i.test(reply.text)) result.errors.push(`LOL Vibe: ${reply.status} "${result.chatText}"`);
        log(`LOL Vibe answered in ${result.chatS} s: ${result.chatText}`);
        // The Computer: a Text box into an Instruction, run on the farm.
        await ev(`document.getElementById('view-computer').click(), true`);
        await until('the Computer', `!!(window.LolComputer && window.LolComputer.debug && window.LolComputer.debug.computer.docId()) || null`, 60000);
        const ranAt = Date.now();
        const comp = await ev(`(async () => {
            const c = window.LolComputer.debug.computer;
            const note = await c.place('note', 40, 40); const ask = await c.place('ask', 360, 40);
            await c.setSettings(note, { text: 'Paris' });
            await c.setSettings(ask, { instruction: 'Name the country this city is in, in one English word.' });
            await c.wire(note, ask, 'in');
            const report = await c.run({});
            const p = c.state().parts.find((x) => x.id === ask);
            return { errors: report.errors, state: p.state, value: p.value && String(p.value.data).slice(0, 60) };
        })()`);
        result.computerS = Number(((Date.now() - ranAt) / 1000).toFixed(1));
        result.computerOk = comp.state === 'done' && /france/i.test(comp.value || '');
        if (!result.computerOk) result.errors.push(`Computer: ${JSON.stringify(comp)}`);
        log(`Computer: ${comp.state} "${comp.value}" (${result.computerS} s)`);
    } catch (e) {
        result.errors.push(String(e && e.message ? e.message : e));
    } finally {
        if (cdp) { try { cdp.close(); } catch { /* closed */ } }
        if (!KEEP) {
            // The client and everything it started (Open WebUI, its tools), by its own process tree; then the junction
            // unlinked BEFORE the profile goes, so the released sidecar it points to is never touched.
            try { execFileSync('taskkill', ['/PID', String(child.pid), '/T', '/F'], { stdio: 'ignore' }); } catch { /* gone */ }
            for (let i = 0; i < 40 && child.exitCode === null; i++) await sleep(250);
            try { fs.rmdirSync(junction); } catch (e) { result.errors.push(`junction not removed: ${e.message}`); }
            if (!fs.existsSync(path.join(SIDECAR, 'launcher.py'))) result.errors.push('THE RELEASED SIDECAR LOST ITS FILES');
            if (!fs.existsSync(junction)) { try { fs.rmSync(root, { recursive: true, force: true }); } catch { /* a file still held */ } }
        } else {
            log(`--keep: the client runs (pid ${child.pid}), CDP ${CDP}, profile ${ud}`);
        }
    }
    console.log(JSON.stringify(result, null, 1));
    if (result.errors.length) console.log(`[release-check] FAILED: ${result.errors.join(' | ')}\n--- the client's output (end) ---\n${out.slice(-2000)}`);
    else console.log('[release-check] passed');
    return result.errors.length ? 1 : 0;
}

main().then((c) => process.exit(c), (e) => { console.error(`[release-check] ABORT: ${e.message}`); process.exit(1); });
