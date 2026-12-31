// `lol down` — stop a running farm (proxy + any Ollama we spawned + beacon), and the
// vLLM it runs (never one it does not run: see run()).
//
// Reads .lol-runtime.json (written by `lol up`) and tree-kills the recorded pids.
// Killing the proxy also makes a foreground `lol up` notice and exit. vLLM is not one
// of those pids: it outlives a crashed farm on purpose (the next `lol up` adopts it,
// docs/archive/plans/VLLM_MANAGED_PLAN.md D4), so it is stopped here through its own stop.sh — from
// the runtime file, or, when that file is gone, from the config.

const log = require('../log');
const { readRuntime, clearRuntime, isAlive, killTree, ownRuntime } = require('../proc');
const vllm = require('../vllm');
const strata = require('../strata');
const { engineOf } = require('../litellm');
const { loadConfig } = require('../config');

// Where the farm's vLLM lives: what the runtime file recorded, else the config's choice when it is vLLM. `serving`:
// the farm serves with that vLLM (a runtime file of a farm that only downloaded into a root says false).
async function vllmTarget(rt) {
    if (rt && rt.vllm && rt.vllm.root) return rt.vllm;
    if (!vllm.supported().ok) return null;
    let config;
    try { ({ config } = loadConfig()); } catch { return null; }
    if (engineOf(config) !== 'vllm') return null;
    if (config.vllm.root) return { platform: process.platform, distro: config.vllm.distro, root: config.vllm.root, port: config.vllm.port, serving: true };
    // No root saved yet: the one the farm would use (an install in the candidate roots).
    const t = vllm.targetOf(config, await vllm.probe(config));
    return t && { ...t, serving: true };
}

async function run() {
    const recorded = readRuntime();
    // Only programs this farm started: a recorded number may be another program's by now (a restart or a logout skips
    // `lol down`, and Windows gives the numbers again; proc.js ownRuntime). The others are named and left alone.
    let binDir = null;   // an operator's own llama.cpp build (config `llamacpp.binDir`): its servers are the farm's too
    let basaltRoot = null;   // Basalt's release folder (config `external.basalt.root`, BASALT_ENGINE_PLAN): its server is the farm's
    let strataOn = null;   // Strata, when the config serves with it (STRATA_ENGINE_PLAN): stopped even with no runtime file
    try { const c = loadConfig().config; binDir = c.llamacpp.binDir; basaltRoot = c.external.basalt && c.external.basalt.root; strataOn = c.external.enabled ? c.external.strata : null; } catch { /* no config here: the farm's folder alone */ }
    const { rt, strangers, unsure } = await ownRuntime(recorded, { dirs: [binDir, basaltRoot] });
    const whose = unsure ? 'could not be told from another program (the process list did not answer)' : 'is another program now';
    for (const pid of strangers) log.warn(`Process ${pid} was recorded by this farm but ${whose}: left alone.`);
    let killed = 0;
    if (!rt) {
        log.warn('No running farm recorded (.lol-runtime.json not found).');
    } else {
        // Clear the runtime file FIRST: a foreground `lol up` watches for its
        // disappearance to tell an intentional stop from a real crash (so it exits
        // quietly instead of logging "exited unexpectedly").
        clearRuntime();

        if (rt.litellmPid && isAlive(rt.litellmPid)) {
            log.step(`Stopping LiteLLM (pid ${rt.litellmPid}) …`);
            await killTree(rt.litellmPid);
            killed++;
        }
        if (rt.searxngPid && isAlive(rt.searxngPid)) {
            log.step(`Stopping SearXNG (pid ${rt.searxngPid}) …`);
            await killTree(rt.searxngPid);
            killed++;
        }
        if (rt.kokoroPid && isAlive(rt.kokoroPid)) {
            log.step(`Stopping Kokoro TTS (pid ${rt.kokoroPid}) …`);
            await killTree(rt.kokoroPid);
            killed++;
        }
        if (rt.extractPid && isAlive(rt.extractPid)) {
            log.step(`Stopping OCR service (pid ${rt.extractPid}) …`);
            await killTree(rt.extractPid);
            killed++;
        }
        require('../extract').clearWork();   // a kill skips the service's own cleanup: no document stays (LOG-2)
        for (const [pid, label] of [[rt.classifyPid, 'Classify'], [rt.sttPid, 'speech to text'], [rt.busPid, 'the message bus'], [rt.embedPid, 'document search'], [rt.svgPid, 'the SVG tracer']]) {
            if (pid && isAlive(pid)) {
                log.step(`Stopping ${label} (pid ${pid}) …`);
                await killTree(pid);
            }
        }
        // The SVG tracer's vLLM in WSL outlives its killed gate: stopped by its own files (svg.js stopInstance).
        if (recorded.svgPid) await require('../svg').stopInstance();
        if (rt.llamacppPid && isAlive(rt.llamacppPid)) {
            log.step(`Stopping llama.cpp backend (pid ${rt.llamacppPid}) …`);
            await killTree(rt.llamacppPid);
            killed++;
        }
        // Basalt run by the farm (BASALT_ENGINE_PLAN): its process, then its key file (privacy.md).
        if (rt.basaltPid && isAlive(rt.basaltPid)) {
            log.step(`Stopping Basalt (pid ${rt.basaltPid}) …`);
            await killTree(rt.basaltPid);
            killed++;
        }
        try { require('fs').rmSync(require('path').join(require('path').dirname(require('../proc').RUNTIME_FILE), '.basalt.key'), { force: true }); } catch { /* none */ }
        for (const pid of rt.ollamaPids || []) {
            if (isAlive(pid)) {
                log.step(`Stopping Ollama we started (pid ${pid}) …`);
                await killTree(pid);
                killed++;
            }
        }
    }

    // Strata outlives the command that starts it, so no pid is recorded: its own command stops it, in the farm's folder
    // only (a Strata the person runs for themselves is another one).
    const st = (recorded && recorded.strata) || strataOn;
    if (st && ((recorded && recorded.strata) || await strata.healthy(st, 2000))) {
        log.step('Stopping Strata (this frees its memory) …');
        const r = await strata.stop(st);
        if (r.ok) killed++; else log.err(r.error);
    }

    const t = await vllmTarget(rt).catch(() => null);
    if (t) {
        const s = await vllm.status(t);
        if (s.st && (s.st.running || s.st.installing)) {
            // Only the farm's own vLLM: the one it serves with, or one its marker says it owns (left by a switch).
            // A vLLM someone else runs from that root (an operator's, which this farm only downloaded a model for)
            // keeps running; only the farm's download stops.
            if (s.st.running && (t.serving || s.st.managed)) {
                log.step('Stopping vLLM (this frees its GPU memory) …');
                const r = await vllm.stop({ ...t, root: s.st.root }, { alive: () => vllm.answers(`http://127.0.0.1:${t.port}/v1`, 2000) });
                if (r.ok) { log.ok('vLLM stopped.'); killed++; } else log.err(r.error);
            }
            if (s.st.installing) {
                log.step('Stopping the vLLM download (the files it finished are kept) …');
                await vllm.stopInstall({ ...t, root: s.st.root });
            }
        }
    }
    if (killed) log.ok('Farm stopped.');
    else if (rt) log.info('Recorded processes were already gone; cleared runtime state.');
    return 0;
}

module.exports = { run };
