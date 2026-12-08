// Reap a previous farm run's leftover processes, and run `lol down`.
//
// `lol up` records its child PIDs in <farm>/.lol-runtime.json (LiteLLM, the plugins, llama-server, any Ollama it
// started). The plugins spawn DETACHED (their own process group), so a group-kill of `lol up` — or the app being
// force-quit / Ctrl-C'd in a terminal — can orphan them still holding their ports. On the next launch a fresh app
// process has no handle to them, and if the old LiteLLM is still alive `lol up` refuses to start ("already
// running"). So before (re)starting we read the recorded PIDs and kill whatever's still alive, then drop the stale
// runtime file. Combined with ensurePluginPorts(), this keeps restarts clean even after an ungraceful exit.
//
// It never stops vLLM (docs/archive/plans/VLLM_MANAGED_PLAN.md §3.12): the runtime file records where vLLM lives, not a pid, and the
// next `lol up` keeps a vLLM that still runs. Only `lol down` stops it (the Stop button and Quit, through the
// supervisor's stop()).

import * as fs from 'fs';
import * as path from 'path';
import { execFile } from 'child_process';
import { farmRoot, lolEntry } from './paths';
import { killTree } from './util';
import { appendFarmLog } from './farmLog';

function isAlive(pid: number): boolean {
    if (!pid) return false;
    try { process.kill(pid, 0); return true; } catch (e: any) { return e?.code === 'EPERM'; }
}

export function runtimeFile(): string { return path.join(farmRoot(), '.lol-runtime.json'); }

export async function reapStaleFarm(root: string = farmRoot(),
    o: { linesOf?: (pids: number[]) => Promise<Map<number, string | null>>; alive?: (pid: number) => boolean } = {}): Promise<void> {
    const linesOf = o.linesOf || ((p: number[]) => commandLines(p));
    const alive = o.alive || isAlive;
    const rt = path.join(root, '.lol-runtime.json');
    let state: any;
    try { state = JSON.parse(fs.readFileSync(rt, 'utf8')); } catch { return; } // no stale run
    const services: number[] = [
        state.litellmPid, state.searxngPid, state.kokoroPid, state.extractPid,
        state.classifyPid, state.sttPid, state.busPid, state.embedPid, state.llamacppPid,
    ].filter((p) => Number.isInteger(p) && p > 0);
    const ollama: number[] = (Array.isArray(state.ollamaPids) ? state.ollamaPids : []).filter((p: any) => Number.isInteger(p) && p > 0);
    // Only programs this farm started (farm/src/proc.js ownRuntime, this rule's twin): Windows runs no quit handler at a
    // restart or a logout, so the record outlives them, and Windows gives its numbers to other programs. A service's
    // command line names the farm's folder; the farm's Ollama says `ollama … serve` (through cmd.exe). Unreadable: left.
    const lines = await linesOf([...services, ...ollama]);
    // The config's llamacpp.binDir too: an operator's own llama.cpp build serves from outside the farm's folder.
    let binDir: unknown = null;
    try { binDir = JSON.parse(fs.readFileSync(path.join(root, 'lol.config.json'), 'utf8'))?.llamacpp?.binDir; } catch { /* none */ }
    const forms = new Set<string>();
    for (const d of [root, binDir].filter((x): x is string => typeof x === 'string' && !!x.trim())) {
        forms.add(normPath(d));
        try { forms.add(normPath(fs.realpathSync.native(d))); } catch { /* as given */ }
    }
    const ours = (pid: number, test: (c: string) => boolean) => { const c = lines.get(pid); return c != null && test(c); };
    const inFarm = (c: string) => [...forms].some((f) => normPath(c).includes(`${f}/`));
    const isOllama = (c: string) => /ollama/i.test(c) && /\bserve\b/i.test(c);
    const left: number[] = [];
    for (const [pid, test] of [...services.map((p) => [p, inFarm] as const), ...ollama.map((p) => [p, isOllama] as const)]) {
        if (!alive(pid)) continue;
        if (!ours(pid, test)) { left.push(pid); continue; }
        try { await killTree(pid); } catch { /* best-effort */ }
    }
    const whose = (lines as any).failed ? 'could not be told from other programs (the process list did not answer)' : 'are other programs now';
    if (left.length) appendFarmLog(`The last farm run stopped without lol down; process(es) ${left.join(', ')} it recorded ${whose}: left alone.\n`);
    try { fs.unlinkSync(rt); } catch { /* already gone */ }
}

const normPath = (s: string) => String(s).replace(/\\/g, '/').replace(/\/+$/, '').toLowerCase();

/** The command line each pid runs now, or null where it cannot be read: farm/src/proc.js commandLines' twin. */
export function commandLines(pids: number[], platform: string = process.platform,
    run: typeof execFile = execFile, readFile: (p: string) => string = (p) => fs.readFileSync(p, 'utf8')): Promise<Map<number, string | null>> {
    const ids = [...new Set(pids.filter((p) => Number.isInteger(p) && p > 0))];
    const out = new Map<number, string | null>(ids.map((p) => [p, null]));
    if (!ids.length) return Promise.resolve(out);
    if (platform === 'linux') {
        for (const p of ids) { try { out.set(p, readFile(`/proc/${p}/cmdline`).split('\0').join(' ').trim() || null); } catch { /* gone */ } }
        return Promise.resolve(out);
    }
    const [cmd, args] = platform === 'win32'
        ? ['powershell.exe', ['-NoProfile', '-NonInteractive', '-Command',
            `[Console]::OutputEncoding = [Text.Encoding]::UTF8; Get-CimInstance Win32_Process -Filter "${ids.map((p) => `ProcessId=${p}`).join(' OR ')}" | ForEach-Object { "$($_.ProcessId)\`t$($_.CommandLine)" }`]]
        : ['ps', ['-o', 'pid=,command=', '-p', ids.join(',')]];
    return new Promise((resolve) => {
        run(cmd as string, args as string[], { windowsHide: true, timeout: 30000, maxBuffer: 1 << 20, encoding: 'utf8' }, (err, stdout) => {
            if (err && !String(stdout || '').trim()) (out as any).failed = true;   // the reader itself failed
            for (const line of String(stdout || '').split(/\r?\n/)) {
                const m = platform === 'win32' ? /^(\d+)\t(.*)$/.exec(line) : /^\s*(\d+)\s+(.*)$/.exec(line);
                if (m && out.has(Number(m[1])) && m[2].trim()) out.set(Number(m[1]), m[2].trim());
            }
            resolve(out);
        });
    });
}

// `lol down`: the farm's own stop — LiteLLM, the plugins and the vLLM it runs — after which `lol up` exits by itself.
// Waits for it, at most 2 minutes (vLLM's stop.sh gives its processes up to 40 s). Its output goes to farm.log.
export function lolDown(env: NodeJS.ProcessEnv): Promise<void> {
    return new Promise((resolve) => {
        execFile(process.execPath, [lolEntry(), 'down'], { cwd: farmRoot(), env, timeout: 120000, windowsHide: true }, (err, stdout, stderr) => {
            appendFarmLog(`lol down${err ? ` (${err.message.split('\n')[0]})` : ''}\n${stdout || ''}${stderr || ''}`);
            resolve();
        });
    });
}
