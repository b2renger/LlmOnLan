// Claude Code, headless, on the bench's tasks: the other harness of the coding lab (CODING_LAB_PLAN, LAB_TIER.md).
// The task's seed goes to a fresh folder outside this repository, its prompt is the one request, its check.js runs
// after. Unlike LOL Vibe's agent, Claude Code has a shell: here it may run `node …` and nothing else.
//
//   node docs/spike/ide/cc-run.js <label> <model> <task,task,...> [rep] [--base-url <url> --key-file <file>]
//
// - Without --base-url the model is Claude itself, on the account this computer is signed in to: it uses that
//   account's allowance. <model> is a Claude Code model name (sonnet, opus, …).
// - With --base-url the model is a LOCAL server that speaks Anthropic's Messages API (Basalt does, on the port its
//   OpenAI API is on, without /v1): <model> is the alias it serves. Nothing of the task leaves the computer: Claude
//   Code's own nonessential traffic is switched off and its settings go to a folder of their own under CC_DATA.
// CC_DATA (default <tmp>/lol-cc-<label>) holds the task folders and results.jsonl; CLAUDE_BIN names the binary when
// it is neither `claude` on the PATH nor the VS Code extension's.
const fs = require('fs');
const os = require('os');
const path = require('path');
const { spawnSync } = require('child_process');

const TASKS = path.join(__dirname, 'tasks');
const args = process.argv.slice(2);
const opt = (name) => { const i = args.indexOf(name); return i >= 0 ? args.splice(i, 2)[1] : null; };
const baseUrl = opt('--base-url');
const keyFile = opt('--key-file');
// --skills: LOL Vibe's bundled skills (shell/assets/skills) go into the project as Claude Code's own project skills,
// for the tasks whose answer depends on them (a box for the Computer, a board's sketch): the same help for both tools.
const withSkills = (() => { const i = args.indexOf('--skills'); if (i < 0) return false; args.splice(i, 1); return true; })();
const ROOT = path.resolve(__dirname, '..', '..', '..');
const THREE_LIB = path.join(ROOT, 'shell', 'assets', 'three-r187');
const studio = () => require(path.join(ROOT, 'shell', 'build', 'main', 'studio.js'));
const [label, model, taskArg, repArg] = args;
if (!taskArg) { console.log('usage: node cc-run.js <label> <model> <task,...> [rep] [--base-url <url> --key-file <file>]'); process.exit(2); }
const rep = repArg || '1';
const dataDir = process.env.CC_DATA || path.join(os.tmpdir(), `lol-cc-${label}`);
fs.mkdirSync(dataDir, { recursive: true });

function findBinary() {
    if (process.env.CLAUDE_BIN) return process.env.CLAUDE_BIN;
    const ext = path.join(os.homedir(), '.vscode', 'extensions');
    const dirs = fs.existsSync(ext) ? fs.readdirSync(ext).filter((d) => d.startsWith('anthropic.claude-code-')).sort() : [];
    for (const d of dirs.reverse()) {
        const bin = path.join(ext, d, 'resources', 'native-binary', process.platform === 'win32' ? 'claude.exe' : 'claude');
        if (fs.existsSync(bin)) return bin;
    }
    return 'claude';
}
const BIN = findBinary();

// The child must not think it is part of the session that started it, nor inherit that session's model settings.
function childEnv() {
    const env = {};
    for (const [k, v] of Object.entries(process.env)) if (!/^(CLAUDE|ANTHROPIC|ELECTRON_RUN_AS_NODE$|NODE_OPTIONS$)/i.test(k)) env[k] = v;
    // The repo tier's projects are the farm's tree without its node_modules: its tests find them here when run.
    env.NODE_PATH = path.join(ROOT, 'farm', 'node_modules');
    if (baseUrl) {
        const key = keyFile ? fs.readFileSync(keyFile, 'utf8').trim() : 'none';
        Object.assign(env, {
            ANTHROPIC_BASE_URL: baseUrl, ANTHROPIC_AUTH_TOKEN: key, ANTHROPIC_MODEL: model,
            ANTHROPIC_SMALL_FAST_MODEL: model, ANTHROPIC_DEFAULT_HAIKU_MODEL: model, ANTHROPIC_DEFAULT_SONNET_MODEL: model, ANTHROPIC_DEFAULT_OPUS_MODEL: model,
            CLAUDE_CODE_DISABLE_NONESSENTIAL_TRAFFIC: '1', DISABLE_TELEMETRY: '1', DISABLE_AUTOUPDATER: '1',
            CLAUDE_CONFIG_DIR: path.join(dataDir, 'claude-config'), API_TIMEOUT_MS: '1200000',
        });
    }
    return env;
}

const rand = () => Math.random().toString(36).slice(2, 10).padEnd(8, '0');
function copyDir(a, b) { fs.mkdirSync(b, { recursive: true }); for (const f of fs.readdirSync(a)) fs.copyFileSync(path.join(a, f), path.join(b, f)); }

function runTask(task) {
    const dir = path.join(dataDir, 'projects', `${task}-${rand()}`);
    const seed = path.join(TASKS, task, 'seed');
    if (fs.existsSync(seed)) copyDir(seed, dir); else fs.mkdirSync(dir, { recursive: true });
    // As run.js does: the files a task takes from the repo, and three.js where the client's Preview would have put it.
    const fromRepo = path.join(TASKS, task, 'from-repo.txt');
    if (fs.existsSync(fromRepo)) {
        for (const rel of fs.readFileSync(fromRepo, 'utf8').split(/\r?\n/).map((l) => l.trim()).filter(Boolean)) fs.copyFileSync(path.join(ROOT, rel), path.join(dir, path.basename(rel)));
    }
    if (fs.existsSync(path.join(TASKS, task, 'vendor-three.txt'))) studio().ensureVendorThree(dir, 'vendor/three/three.module.js', THREE_LIB);
    // The repo tier: the project is the repository's own tree as it was at a commit (tasks/_checks/repo.js).
    if (fs.existsSync(path.join(TASKS, task, 'seed-git.txt'))) {
        const R = require(path.join(TASKS, '_checks', 'repo.js'));
        const s = R.seedOf(path.join(TASKS, task));
        R.materialize(s.commit, s.paths, dir);
    }
    if (withSkills) fs.cpSync(path.join(ROOT, 'shell', 'assets', 'skills'), path.join(dir, '.claude', 'skills'), { recursive: true });
    const prompt = fs.readFileSync(path.join(TASKS, task, 'prompt.txt'), 'utf8').trim();
    const t0 = Date.now();
    const c = spawnSync(BIN, ['-p', prompt, '--model', model, '--output-format', 'json', '--max-turns', '80', '--permission-mode', 'acceptEdits',
        '--allowedTools', 'Read,Write,Edit,MultiEdit,Glob,Grep,LS,TodoWrite,Bash(node:*)' + (withSkills ? ',Skill' : '')],
    { cwd: dir, env: childEnv(), encoding: 'utf8', timeout: 25 * 60000, maxBuffer: 64 * 1024 * 1024, windowsHide: true });
    const wallS = (Date.now() - t0) / 1000;
    try { if (/vendor\/three\//.test(fs.readFileSync(path.join(dir, 'index.html'), 'utf8'))) studio().ensureVendorThree(dir, 'vendor/three/three.module.js', THREE_LIB); } catch { /* no page */ }
    let out = null;
    try { out = JSON.parse(String(c.stdout).trim().split('\n').pop()); } catch { /* not JSON: an error text */ }
    const k = spawnSync(process.execPath, [path.join(TASKS, task, 'check.js'), dir], { encoding: 'utf8', timeout: 120000 });
    let check;
    try { check = JSON.parse(k.stdout.trim().split('\n').pop()); } catch { check = { pass: false, raw: (k.stdout + k.stderr).slice(0, 300) }; }
    return {
        harness: 'claude-code', label, model, local: !!baseUrl, task, rep, dir: path.basename(dir), wallS, check,
        end: c.error ? String(c.error.code || c.error.message) : c.status === 0 ? 'completed' : `exit ${c.status}`,
        turns: out && out.num_turns, costUsd: out && out.total_cost_usd, usage: out && out.usage,
        isError: out ? !!out.is_error : undefined,
        finalText: out ? String(out.result || '').slice(0, 400) : String(c.stdout || c.stderr || '').slice(0, 400),
    };
}

for (const task of taskArg.split(',')) {
    const r = runTask(task);
    console.log(JSON.stringify(r));
    fs.appendFileSync(path.join(dataDir, 'results.jsonl'), JSON.stringify(r) + '\n');
}
