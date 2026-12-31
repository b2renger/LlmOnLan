// Reap a previous farm run's leftover processes, and run `lol down`.
//
// `lol up` records its child PIDs in <farm>/.lol-runtime.json (LiteLLM, the plugins, its engine, any Ollama it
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
import { farmModule, farmRoot, lolEntry } from './paths';
import { appendFarmLog } from './farmLog';

export function runtimeFile(): string { return path.join(farmRoot(), '.lol-runtime.json'); }

// The farm's own rule and its own list (farm/src/proc.js ownRuntime, endRecorded), those of this app's version: only
// programs this farm started and that still run, whatever the record names. A list of its own here had never heard of
// Basalt, and dropped the record: the next farm then found the graphics card taken (2026-12-31). `o`: for the tests.
export async function reapStaleFarm(root: string = farmRoot(), o: Record<string, unknown> = {}): Promise<void> {
    const rt = path.join(root, '.lol-runtime.json');
    let state: any;
    try { state = JSON.parse(fs.readFileSync(rt, 'utf8')); } catch { return; } // no stale run
    // Engines the config names outside the farm's folder: an operator's own llama.cpp build, Basalt's release.
    let config: any = {};
    try { config = JSON.parse(fs.readFileSync(path.join(root, 'lol.config.json'), 'utf8')) || {}; } catch { /* none */ }
    const proc = farmModule('proc');
    const { rt: ours, strangers, unsure } = await proc.ownRuntime(state, { root, dirs: [config.llamacpp?.binDir, config.external?.basalt?.root], ...o });
    await proc.endRecorded(ours, o);
    const whose = unsure ? 'could not be told from other programs (the process list did not answer)' : 'are other programs now';
    if (strangers.length) appendFarmLog(`The last farm run stopped without lol down; process(es) ${strangers.join(', ')} it recorded ${whose}: left alone.\n`);
    try { fs.unlinkSync(rt); } catch { /* already gone */ }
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
