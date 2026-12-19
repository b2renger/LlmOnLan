// node docs/spike/ide/selftest.js → every task that has a reference solution (tasks/<name>/ref): its check must FAIL on
// the seed alone and PASS once the reference's files are laid over it. No model, no agent. Run it after touching a task.
const fs = require('fs'); const os = require('os'); const path = require('path'); const { spawnSync } = require('child_process');
const TASKS = path.join(__dirname, 'tasks');
const copy = (a, b) => { for (const f of fs.readdirSync(a)) fs.copyFileSync(path.join(a, f), path.join(b, f)); };
const check = (task, dir) => { const c = spawnSync(process.execPath, [path.join(TASKS, task, 'check.js'), dir], { encoding: 'utf8', timeout: 120000 }); try { return JSON.parse(c.stdout.trim().split('\n').pop()); } catch { return { pass: false, fails: ['the check printed no result: ' + (c.stdout + c.stderr).slice(0, 200)] }; } };
let bad = 0;
for (const task of fs.readdirSync(TASKS).filter((t) => fs.existsSync(path.join(TASKS, t, 'ref'))).sort()) {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'lol-ide-selftest-'));
    try {
        if (fs.existsSync(path.join(TASKS, task, 'seed'))) copy(path.join(TASKS, task, 'seed'), dir);
        const before = check(task, dir);
        copy(path.join(TASKS, task, 'ref'), dir);
        const after = check(task, dir);
        const ok = !before.pass && after.pass;
        if (!ok) bad++;
        console.log(`${task.padEnd(18)} seed ${before.pass ? 'PASSES (wrong)' : 'fails (right)'}, reference ${after.pass ? 'passes' : 'FAILS: ' + JSON.stringify(after.fails).slice(0, 300)}`);
    } finally { fs.rmSync(dir, { recursive: true, force: true }); }
}
console.log(bad ? `selftest: ${bad} task(s) wrong` : 'selftest: all right');
process.exit(bad ? 1 : 0);
