// Process supervision + on-disk runtime state.
//
// `lol up` runs in the foreground and supervises the LiteLLM proxy child; it also
// records a small runtime file so `lol status` / `lol down` work from ANOTHER
// shell. Killing a Node-spawned LiteLLM cleanly means killing its uvicorn worker
// tree, so we tree-kill (taskkill /T on Windows, process-group on POSIX).

const fs = require('fs');
const path = require('path');
const { spawn, execFile } = require('child_process');

const RUNTIME_FILE = path.join(__dirname, '..', '.lol-runtime.json');

// ---- runtime state file ----------------------------------------------------

function readRuntime() {
    try {
        if (fs.existsSync(RUNTIME_FILE)) return JSON.parse(fs.readFileSync(RUNTIME_FILE, 'utf8'));
    } catch { /* corrupt → treat as none */ }
    return null;
}
function writeRuntime(state) {
    // `savedAt`: every number in it was running by then, so a program that started later is not the one recorded (ownRuntime).
    fs.writeFileSync(RUNTIME_FILE, JSON.stringify({ ...state, savedAt: Date.now() }, null, 2) + '\n', 'utf8');
}
function clearRuntime() {
    try { fs.unlinkSync(RUNTIME_FILE); } catch { /* already gone */ }
}

// ---- pid helpers -----------------------------------------------------------

// True if a pid is alive (signal 0 probes without killing).
function isAlive(pid) {
    if (!pid) return false;
    try { process.kill(pid, 0); return true; } catch (e) { return e.code === 'EPERM'; }
}

// Kill a process and its children, cross-platform. Resolves when done.
function killTree(pid) {
    return new Promise((resolve) => {
        if (!pid || !isAlive(pid)) return resolve();
        if (process.platform === 'win32') {
            execFile('taskkill', ['/pid', String(pid), '/T', '/F'], () => resolve());
        } else {
            // Negative pid → the whole process group (children spawned with detached).
            try { process.kill(-pid, 'SIGTERM'); } catch {
                // No group of its own: an engine (Basalt, llama-server). It ends by itself, Basalt once its engine has left the
                // card (up to 20 s, its serve/engine/process.py); resolved then and not before, so the next one finds the room.
                try { process.kill(pid, 'SIGTERM'); } catch { return resolve(); }
                const until = Date.now() + 30000;
                const look = () => {
                    if (!isAlive(pid)) return resolve();
                    if (Date.now() < until) return setTimeout(look, 100);
                    try { process.kill(pid, 'SIGKILL'); } catch { /* gone */ }
                    return setTimeout(resolve, 200);
                };
                return look();
            }
            setTimeout(() => {
                try { process.kill(-pid, 'SIGKILL'); } catch { /* gone */ }
                resolve();
            }, 1500);
        }
    });
}

// The program a pid runs now ("ollama.exe", "ollama"), or null when it cannot be told. A pid the farm recorded may
// belong to another program by now (its Ollama died and the number was given again): read before killing it.
function processName(pid, { platform = process.platform, run = execFile } = {}) {
    return new Promise((resolve) => {
        if (!pid || !isAlive(pid)) return resolve(null);
        if (platform === 'linux') { try { return resolve(fs.readFileSync(`/proc/${pid}/comm`, 'utf8').trim() || null); } catch { return resolve(null); } }
        const [cmd, args] = platform === 'win32'
            ? ['tasklist', ['/FI', `PID eq ${pid}`, '/FO', 'CSV', '/NH']]
            : ['ps', ['-p', String(pid), '-o', 'comm=']];
        run(cmd, args, { windowsHide: true, timeout: 10000 }, (err, out) => {
            if (err) return resolve(null);
            const t = String(out || '').trim();
            resolve(platform === 'win32' ? ((/^"([^"]+)"/.exec(t) || [])[1] || null) : (path.basename(t) || null));
        });
    });
}
// Is `pid` an Ollama? Unknown counts as yes (the farm's own record, as before); another program, no. Read in its command
// line, not its name: on Windows the farm starts `ollama serve` through a shell (up.js spawnLocalOllama), so the number
// it records is cmd.exe's (`cmd.exe /d /s /c "ollama serve"`, the PRO 6000, 2026-12-08), which a name never matched.
async function isOllamaProcess(pid, opts) {
    if (!pid || !isAlive(pid)) return false;
    const c = (await commandLines([pid], opts)).get(pid);
    return c == null ? isAlive(pid) : isOllamaServe(c);
}
const isLolUp = (c) => /\blol(\.js)?["']?\s+(up|serve)\b/.test(c);
const isOllamaServe = (c) => /ollama/i.test(c) && /\bserve\b/i.test(c);

// ---- is a recorded pid still this farm's? --------------------------------------------------------------------------
// A process's number goes to another program once it ends: Windows gives it again at once, and every number a run
// recorded before a restart or a logout (Electron runs no quit handler then, so the Farm app's `lol down` never ran)
// names some other program afterwards. `lol down`, `lol up`'s stale-run reap and the Farm app's (farm-app
// farmProcess.ts reapStaleFarm, which calls these) kill a recorded number only while the program holding it was started
// from this farm's folder: its command line names the folder (every service runs from a venv, a build or a script inside
// it), or, for an Ollama the farm started, says `ollama … serve`; and it was running when the record was written
// (`savedAt`). One whose command line cannot be read is left alone.
// Review n° 30 (2026-12-08): `lol down` tree-killed a program of ours holding a recorded number, and its child.
const FARM_ROOT = path.join(__dirname, '..');

// The command line each pid runs now, or null where it cannot be read (gone, another user's, no tool). One PowerShell
// call on Windows for all of them (pids are integers: nothing else reaches the filter), told to write UTF-8: into a pipe
// Windows PowerShell writes the console's code page, and `C:\Users\Élève\…` came back as `�l�ve` (2026-12-08), which
// would have made every service of such a farm a stranger. `failed` is set on the map when the tool itself failed.
// `started` on it: when each one began, in ms, for those the tool tells.
function commandLines(pids, { platform = process.platform, run = execFile, readFile = fs.readFileSync } = {}) {
    const ids = [...new Set(pids.filter((p) => Number.isInteger(p) && p > 0))];
    const out = new Map(ids.map((p) => [p, null]));
    out.started = new Map();
    const began = (p, ms) => { if (Number.isFinite(ms) && ms > 0) out.started.set(p, ms); };
    if (!ids.length) return Promise.resolve(out);
    if (platform === 'linux') {
        for (const p of ids) {
            try {
                out.set(p, String(readFile(`/proc/${p}/cmdline`, 'utf8')).split('\0').join(' ').trim() || null);
                // Field 22, counted after the name's bracket: hundredths of a second after the computer started.
                const ticks = Number(String(readFile(`/proc/${p}/stat`, 'utf8')).split(') ').pop().split(' ')[19]);
                began(p, Date.now() - (parseFloat(readFile('/proc/uptime', 'utf8')) - ticks / 100) * 1000);
            } catch { /* gone */ }
        }
        return Promise.resolve(out);
    }
    const [cmd, args] = platform === 'win32'
        ? ['powershell.exe', ['-NoProfile', '-NonInteractive', '-Command',
            `[Console]::OutputEncoding = [Text.Encoding]::UTF8; Get-CimInstance Win32_Process -Filter "${ids.map((p) => `ProcessId=${p}`).join(' OR ')}" | ForEach-Object { "$($_.ProcessId)\`t$(if ($_.CreationDate) { ([DateTimeOffset]$_.CreationDate).ToUnixTimeMilliseconds() })\`t$($_.CommandLine)" }`]]
        : ['ps', ['-o', 'pid=,etime=,command=', '-p', ids.join(',')]];
    return new Promise((resolve) => {
        run(cmd, args, { windowsHide: true, timeout: 30000, maxBuffer: 1 << 20, encoding: 'utf8' }, (err, stdout) => {
            // ps exits 1 when one of the pids is gone: only no output at all is a failed read.
            if (err && !String(stdout || '').trim()) out.failed = true;
            for (const line of String(stdout || '').split(/\r?\n/)) {
                const m = platform === 'win32' ? /^(\d+)\t(?:(\d*)\t)?(.*)$/.exec(line) : /^\s*(\d+)\s+(?:([\d:-]+:\d\d)\s+)?(.*)$/.exec(line);
                if (!m || !out.has(Number(m[1])) || !m[3].trim()) continue;
                out.set(Number(m[1]), m[3].trim());
                if (platform === 'win32') began(Number(m[1]), Number(m[2]));
                // ps says how long it has run, [[days-]hours:]minutes:seconds.
                else if (m[2]) { const [s, min, h = 0, d = 0] = m[2].split(/[:-]/).map(Number).reverse(); began(Number(m[1]), Date.now() - (((d * 24 + h) * 60 + min) * 60 + s) * 1000); }
            }
            resolve(out);
        });
    });
}

// A path as a command line may hold it: either slash, any case, no slash at the end.
const normPath = (s) => String(s).replace(/\\/g, '/').replace(/\/+$/, '').toLowerCase();

// The runtime record with every number that is not this farm's program any more taken out (null, or out of
// `ollamaPids`), and the live ones left alone named in `strangers`, for a line in the log. A number whose command line
// Windows does not show this user (another user's program, a system one) is not the farm's: the farm's own run as the
// same user. When the reader itself failed, nothing can be told: every live number is left alone and `unsure` is true
// (`lol up` then still refuses to start over a LiteLLM that may be the farm's).
// A program that began after the record was written holds a number given again, even one started from the farm's folder:
// a person's own Basalt or `ollama serve`. A minute of slack, for a clock set right meanwhile.
// `dirs`: more folders whose programs are the farm's, the config's `llamacpp.binDir` (an operator's own llama.cpp
// build, which serves the engine and document search from outside the farm's folder).
async function ownRuntime(rt, { root = FARM_ROOT, dirs = [], alive = isAlive, ...opts } = {}) {
    if (!rt || typeof rt !== 'object') return { rt, strangers: [], unsure: false };
    const keys = Object.keys(rt).filter((k) => /Pid$/.test(k) && Number.isInteger(rt[k]) && rt[k] > 0);
    const ollama = Array.isArray(rt.ollamaPids) ? rt.ollamaPids.filter((p) => Number.isInteger(p) && p > 0) : [];
    const lines = await commandLines([...keys.map((k) => rt[k]), ...ollama, rt.up], opts);
    const unsure = !!lines.failed;
    const forms = new Set();
    for (const d of [root, ...dirs].filter((x) => typeof x === 'string' && x.trim())) {
        forms.add(normPath(d));
        try { forms.add(normPath(fs.realpathSync.native(d))); } catch { /* as given */ }
    }
    const inFarm = (c) => [...forms].some((f) => normPath(c).includes(`${f}/`));
    const out = { ...rt }; const strangers = [];
    const later = (p) => Number.isFinite(rt.savedAt) && lines.started.get(p) > rt.savedAt + 60000;
    const keep = (p, test) => {
        const c = lines.get(p);
        if (c != null && test(c) && !later(p)) return true;
        if (alive(p)) strangers.push(p);
        return false;
    };
    for (const k of keys) if (!keep(rt[k], inFarm)) out[k] = null;
    // `up`: the `lol up` that wrote it, while it runs. Never this process: a container gives each run the same number.
    if (rt.up && (rt.up === process.pid || !keep(rt.up, isLolUp))) out.up = null;
    if (Array.isArray(rt.ollamaPids)) out.ollamaPids = ollama.filter((p) => keep(p, isOllamaServe));
    return { rt: out, strangers, unsure };
}

// End what a farm that stopped without `lol down` left running. `rt`: its record, as ownRuntime left it. Every number in
// it, whatever its name: `lol up` and the Farm app each had a list of their own, and Basalt was missing from one, five
// plugins from the other (2026-12-31). vLLM has no number there and stays: the next `lol up` keeps it (D4).
async function endRecorded(rt, { kill = killTree } = {}) {
    if (!rt) return;
    const pids = [...Object.keys(rt).filter((k) => /Pid$/.test(k)).map((k) => rt[k]), ...(rt.ollamaPids || [])];
    for (const pid of pids) if (pid) { try { await kill(pid); } catch { /* already gone */ } }
}

// ---- spawning the proxy ----------------------------------------------------

// Resolve how to invoke a command. A path-like command (contains a separator or
// ends in .exe) runs directly (shell:false); a bare name on Windows needs the
// shell to resolve .cmd/.exe via PATHEXT.
function resolveSpawn(command) {
    const looksLikePath =
        command.includes('/') || command.includes('\\') || /\.(exe|cmd|bat)$/i.test(command);
    const useShell = process.platform === 'win32' && !looksLikePath;
    return { command, useShell };
}

// Path to a LiteLLM installed into the farm's own .venv (created by `lol install`),
// or null if there isn't one.
function venvLitellmPath() {
    const venv = path.join(__dirname, '..', '.venv');
    const p = process.platform === 'win32'
        ? path.join(venv, 'Scripts', 'litellm.exe')
        : path.join(venv, 'bin', 'litellm');
    try { return fs.existsSync(p) ? p : null; } catch { return null; }
}

// What to actually launch LiteLLM with: an explicit litellm.command wins; else the
// farm's .venv if `lol install` made one; else a bare `litellm` from PATH. So a
// fresh pull works with the default config (litellm.command:"litellm") and no edit.
function resolveLitellmCommand(config) {
    const configured = config.litellm.command;
    if (configured && configured !== 'litellm') return configured;
    return venvLitellmPath() || 'litellm';
}

// Spawn LiteLLM: `<command> --config <yaml> --port <port> --host <host> [extra]`.
// Returns the child process. Caller wires stdout/stderr/exit.
// port/host override the config binding — with the seat gate on, LiteLLM binds
// loopback-only behind the farm's own listener on the public proxy.port.
function spawnLitellm(config, configYamlPath, { env = {}, port = null, host = null } = {}) {
    const { command, useShell } = resolveSpawn(resolveLitellmCommand(config));
    const args = [
        '--config', configYamlPath,
        '--port', String(port ?? config.proxy.port),
        '--host', host ?? config.proxy.host,
        ...config.litellm.extraArgs,
    ];
    const child = spawn(command, args, {
        shell: useShell,
        windowsHide: true,
        // detached on POSIX → its own process group so killTree(-pid) reaps uvicorn.
        detached: process.platform !== 'win32',
        env: {
            ...process.env,
            // Force UTF-8 for the child's stdio (these win over an inherited
            // cp1252 setting). Without this, LiteLLM's startup banner
            // (box-drawing/emoji glyphs) crashes the proxy on a Windows cp1252
            // console with UnicodeEncodeError before it ever serves.
            PYTHONUTF8: '1',
            PYTHONIOENCODING: 'utf-8',
            ...env,
        },
        stdio: ['ignore', 'pipe', 'pipe'],
    });
    return child;
}

module.exports = {
    RUNTIME_FILE,
    readRuntime,
    writeRuntime,
    clearRuntime,
    isAlive,
    killTree,
    processName,
    isOllamaProcess,
    commandLines,
    ownRuntime,
    endRecorded,
    resolveSpawn,
    venvLitellmPath,
    resolveLitellmCommand,
    spawnLitellm,
};
