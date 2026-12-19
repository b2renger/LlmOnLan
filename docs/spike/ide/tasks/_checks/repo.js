// The repo tier's shared pieces: a task is a bug this repository once had. Its project is the farm's tree as it was
// just before the fix (seed-git.txt: "<commit> <path> …"), its hidden tests are the farm's whole test folder as it was
// AT the fix (fix.txt), and expected.json lists the tests the fix made pass (f2p) and those that passed before and after
// (p2p). A task passes when all of both pass; its score is the share of f2p that pass.
const fs = require('fs'); const os = require('os'); const path = require('path'); const { spawnSync } = require('child_process');
const ROOT = path.resolve(__dirname, '..', '..', '..', '..', '..');

/** Puts `paths` of the repository, as they were at `commit`, under `dir`. */
function materialize(commit, paths, dir) {
    fs.mkdirSync(dir, { recursive: true });
    const a = spawnSync('git', ['-C', ROOT, 'archive', '--format=tar', commit, ...paths], { maxBuffer: 512 * 1024 * 1024 });
    if (a.status !== 0) throw new Error('git archive failed: ' + String(a.stderr).slice(0, 200));
    const x = spawnSync('tar', ['-x', '-f', '-'], { cwd: dir, input: a.stdout, maxBuffer: 16 * 1024 * 1024 });
    if (x.status !== 0) throw new Error('tar failed: ' + String(x.stderr).slice(0, 200));
}
function seedOf(taskDir) {
    const [commit, ...paths] = fs.readFileSync(path.join(taskDir, 'seed-git.txt'), 'utf8').trim().split(/\s+/);
    return { commit, paths };
}
/** Runs the fix's own tests on the farm tree in `dir/farm` (`only`: the tests whose name holds that text). Returns
 * { ok: [names], failed: [names], raw }. */
function runHidden(taskDir, dir, only = '') {
    const fix = fs.readFileSync(path.join(taskDir, 'fix.txt'), 'utf8').trim();
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'lol-repo-tier-'));
    const hidden = path.join(dir, 'farm', 'test.hidden');
    try {
        materialize(fix, ['farm/test'], tmp);
        fs.rmSync(hidden, { recursive: true, force: true });
        fs.cpSync(path.join(tmp, 'farm', 'test'), hidden, { recursive: true });
        const r = spawnSync(process.execPath, [path.join('test.hidden', 'run.js')], {
            cwd: path.join(dir, 'farm'), encoding: 'utf8', timeout: 300000, maxBuffer: 64 * 1024 * 1024,
            env: { ...process.env, NODE_PATH: path.join(ROOT, 'farm', 'node_modules'), LOL_TEST_ONLY: only },
        });
        const out = String(r.stdout || '') + '\n' + String(r.stderr || '');
        const names = (re) => out.split(/\r?\n/).map((l) => re.exec(l)).filter(Boolean).map((m) => m[1].trim());
        return { ok: names(/^\s+ok\s+(.+)$/), failed: names(/^\s+FAIL (.+)$/), raw: out.slice(-600), timedOut: !!r.error };
    } finally {
        fs.rmSync(hidden, { recursive: true, force: true });
        fs.rmSync(tmp, { recursive: true, force: true });
    }
}
/** node check.js <project dir>: prints { pass, fails, score, right, total } as every task's check does. */
function check(taskDir, dir) {
    const want = JSON.parse(fs.readFileSync(path.join(taskDir, 'expected.json'), 'utf8'));
    const fails = [];
    let right = 0;
    if (!fs.existsSync(path.join(dir, 'farm', 'src'))) fails.push('the project has no farm/src any more');
    else {
        const got = runHidden(taskDir, dir);
        const ok = new Set(got.ok);
        right = want.f2p.filter((n) => ok.has(n)).length;
        const broken = want.p2p.filter((n) => !ok.has(n));
        if (got.timedOut) fails.push('the tests did not end in 5 minutes');
        if (!got.ok.length) fails.push('no test ran: ' + got.raw.split(/\r?\n/).filter((l) => /Error|Cannot find/.test(l)).slice(0, 2).join(' | ').slice(0, 300));
        for (const n of want.f2p) if (!ok.has(n) && fails.length < 6) fails.push('not fixed: ' + n.slice(0, 150));
        if (broken.length) fails.push(`${broken.length} test(s) that passed before now fail: ` + broken.slice(0, 3).map((n) => n.slice(0, 90)).join(' | '));
    }
    console.log(JSON.stringify({ pass: fails.length === 0, fails, score: want.f2p.length ? right / want.f2p.length : 0, right, total: want.f2p.length }));
    process.exit(fails.length ? 1 : 0);
}
module.exports = { ROOT, materialize, seedOf, runHidden, check };
