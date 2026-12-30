// Pi (https://github.com/earendil-works/pi), headless, on the bench's tasks: the twin of run.js (LOL Vibe's agent) and
// cc-run.js (Claude Code), for PI_TRIAL_PLAN. The task's seed goes to a fresh folder outside this repository, its prompt
// is the one request, its check.js runs after.
//
//   PI_CLI=<…/pi-coding-agent/dist/cli.js> node docs/spike/ide/pi-run.js <label> <farm /v1 URL> <context per person> <model id> <maxTokens> <task,...> [rep] [--node]
//
// Without --node Pi reads, writes, edits and searches files, like LOL Vibe's agent; with it, it may also run `node …`
// (pi-fence.ts holds both to the task's folder). It gets LOL Vibe's bundled skills, as LOL Vibe's agent does.
// Pi is kept offline, with settings of its own under PI_DATA (default <tmp>/lol-pi-<label>), which also holds the task
// folders, each run's event log and results.jsonl. LOL_FARM_KEY: the farm's password, if any.
const fs = require('fs');
const os = require('os');
const path = require('path');
const { spawn, spawnSync } = require('child_process');

const args = process.argv.slice(2);
const withNode = (() => { const i = args.indexOf('--node'); if (i < 0) return false; args.splice(i, 1); return true; })();
const [label, endpoint, ctxArg, model, maxTokArg, taskArg, repArg] = args;
const CLI = process.env.PI_CLI;
if (!taskArg || !CLI) { console.log('usage: PI_CLI=<pi cli.js> node pi-run.js <label> <farm /v1 URL> <context per person> <model id> <maxTokens> <task,...> [rep] [--node]'); process.exit(2); }
const rep = repArg || '1';
const ROOT = path.resolve(__dirname, '..', '..', '..');
const TASKS = path.join(__dirname, 'tasks');
const THREE_LIB = path.join(ROOT, 'shell', 'assets', 'three-r187');
const studio = () => require(path.join(ROOT, 'shell', 'build', 'main', 'studio.js'));
const dataDir = path.resolve(process.env.PI_DATA || path.join(os.tmpdir(), `lol-pi-${label}`));
const agentDir = path.join(dataDir, 'agent');
fs.mkdirSync(agentDir, { recursive: true });
// `reasoning` left out: Pi then sends nothing about thinking, as LOL Vibe's agent does, and the model's own default holds.
fs.writeFileSync(path.join(agentDir, 'models.json'), JSON.stringify({
    providers: {
        lolfarm: {
            baseUrl: endpoint, api: 'openai-completions', apiKey: '$LOL_FARM_KEY',
            compat: { supportsDeveloperRole: false, supportsReasoningEffort: false, maxTokensField: 'max_tokens' },
            models: [{ id: model, contextWindow: Number(ctxArg), maxTokens: Number(maxTokArg) }],
        },
    },
}, null, 2));
const LIMIT_MS = Number(process.env.IDE_TIMEOUT_S || 1200) * 1000;   // run.js's limit

function childEnv(fenceLog) {
    const env = {};
    for (const [k, v] of Object.entries(process.env)) if (!/^(CLAUDE|ANTHROPIC|OPENAI|PI_|ELECTRON_RUN_AS_NODE$|NODE_OPTIONS$)|(_KEY|_TOKEN|_SECRET)$/i.test(k)) env[k] = v;
    return Object.assign(env, { PI_OFFLINE: '1', PI_CODING_AGENT_DIR: agentDir, LOL_FARM_KEY: process.env.LOL_FARM_KEY || 'none', PI_FENCE_LOG: fenceLog, PI_FENCE_NODE: withNode ? '1' : '0' });
}
const rand = () => Math.random().toString(36).slice(2, 10).padEnd(8, '0');

async function runTask(task) {
    const id = `${task}-${rand()}`;
    const dir = path.join(dataDir, 'projects', id);
    const from = path.join(TASKS, task);
    // As cc-run.js seeds a task.
    fs.mkdirSync(dir, { recursive: true });
    if (fs.existsSync(path.join(from, 'seed'))) fs.cpSync(path.join(from, 'seed'), dir, { recursive: true });
    if (fs.existsSync(path.join(from, 'from-repo.txt'))) {
        for (const rel of fs.readFileSync(path.join(from, 'from-repo.txt'), 'utf8').split(/\r?\n/).map((l) => l.trim()).filter(Boolean)) fs.copyFileSync(path.join(ROOT, rel), path.join(dir, path.basename(rel)));
    }
    if (fs.existsSync(path.join(from, 'vendor-three.txt'))) studio().ensureVendorThree(dir, 'vendor/three/three.module.js', THREE_LIB);
    if (fs.existsSync(path.join(from, 'seed-git.txt'))) {
        const R = require(path.join(TASKS, '_checks', 'repo.js'));
        const s = R.seedOf(from);
        R.materialize(s.commit, s.paths, dir);
    }
    const prompt = fs.readFileSync(path.join(from, 'prompt.txt'), 'utf8').trim();
    const events = path.join(dataDir, `${id}.events.jsonl`);
    const fenceLog = path.join(dataDir, `${id}.refused.jsonl`);
    const tools = 'read,write,edit,grep,find,ls' + (withNode ? ',bash' : '');
    const argv = [CLI, '--mode', 'json', '--offline', '--agent-dir', agentDir, '--no-session', '--no-extensions', '-e', path.join(__dirname, 'pi-fence.ts'), '--no-mcp', '--no-context-files',
        '--no-prompt-templates', '--no-skills', '--skill', path.join(ROOT, 'shell', 'assets', 'skills'), '--no-approve', '--tools', tools, '--model', `lolfarm/${model}`, '--', prompt];
    const t0 = Date.now();
    const r = { steps: 0, calls: {}, failedCalls: 0, usage: { input: 0, cacheRead: 0, output: 0 }, finalText: '', stops: {}, error: null };
    const code = await new Promise((resolve) => {
        const c = spawn(process.execPath, argv, { cwd: dir, env: childEnv(fenceLog), windowsHide: true, stdio: ['ignore', 'pipe', 'pipe'] });
        let cut = false, buf = '', err = '';
        // Pi's own children (a command) go with it.
        const timer = setTimeout(() => { cut = true; if (process.platform === 'win32') spawnSync('taskkill', ['/PID', String(c.pid), '/T', '/F'], { windowsHide: true }); else c.kill('SIGKILL'); }, LIMIT_MS);
        c.stdout.setEncoding('utf8');
        c.stdout.on('data', (d) => {
            buf += d;
            const lines = buf.split('\n'); buf = lines.pop();
            for (const line of lines) {
                let e; try { e = JSON.parse(line); } catch { continue; }
                if (e.type === 'message_update') continue;   // the final message holds it all
                fs.appendFileSync(events, line + '\n');
                if (e.type === 'tool_execution_end' && e.isError) r.failedCalls++;
                if (e.type !== 'message_end' || !e.message || e.message.role !== 'assistant') continue;
                const m = e.message;
                r.steps++;
                r.stops[m.stopReason] = (r.stops[m.stopReason] || 0) + 1;
                if (m.errorMessage) r.error = String(m.errorMessage).slice(0, 300);
                for (const k of Object.keys(r.usage)) r.usage[k] += (m.usage && m.usage[k]) || 0;
                for (const p of m.content || []) {
                    if (p.type === 'toolCall') r.calls[p.name] = (r.calls[p.name] || 0) + 1;
                    if (p.type === 'text' && p.text.trim()) r.finalText = p.text.slice(0, 400);
                }
            }
        });
        c.stderr.on('data', (d) => { err = (err + d).slice(-600); });
        c.on('close', (x) => { clearTimeout(timer); if (x && !cut) r.error = r.error || err; resolve(cut ? 'harness-timeout' : x === 0 ? 'completed' : `exit ${x}`); });
    });
    const wallS = (Date.now() - t0) / 1000;
    try { if (/vendor\/three\//.test(fs.readFileSync(path.join(dir, 'index.html'), 'utf8'))) studio().ensureVendorThree(dir, 'vendor/three/three.module.js', THREE_LIB); } catch { /* no page */ }
    const k = spawnSync(process.execPath, [path.join(from, 'check.js'), dir], { encoding: 'utf8', timeout: 120000 });
    let check;
    try { check = JSON.parse(k.stdout.trim().split('\n').pop()); } catch { check = { pass: false, raw: (k.stdout + k.stderr).slice(0, 300) }; }
    const refused = fs.existsSync(fenceLog) ? fs.readFileSync(fenceLog, 'utf8').trim().split('\n').length : 0;
    return { harness: withNode ? 'pi+node' : 'pi', label, model, task, rep, dir: id, wallS, check, end: code, refused, ...r };
}

(async () => {
    for (const task of taskArg.split(',')) {
        const r = await runTask(task);
        console.log(JSON.stringify(r));
        fs.appendFileSync(path.join(dataDir, 'results.jsonl'), JSON.stringify(r) + '\n');
    }
})();
