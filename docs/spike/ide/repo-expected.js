// node docs/spike/ide/repo-expected.js <task> [<task> …] → writes tasks/<task>/expected.json for a repo-tier task:
// the tests its fix made pass (f2p: failing on the tree just before the fix, passing on the fix's own tree) and the
// tests that pass on both (p2p). Each tree is tested twice and only what both runs agree on is kept, so a test that
// depends on timing lands in neither list. About 3 minutes a task. Run it once when a task is made.
const fs = require('fs'); const os = require('os'); const path = require('path');
const R = require('./tasks/_checks/repo.js');
for (const task of process.argv.slice(2)) {
    const taskDir = path.join(__dirname, 'tasks', task);
    const seed = R.seedOf(taskDir);
    const fix = fs.readFileSync(path.join(taskDir, 'fix.txt'), 'utf8').trim();
    const both = (commit) => {
        const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'lol-repo-expected-'));
        try {
            R.materialize(commit, seed.paths, dir);
            const a = new Set(R.runHidden(taskDir, dir).ok), b = new Set(R.runHidden(taskDir, dir).ok);
            return { always: [...a].filter((n) => b.has(n)), ever: new Set([...a, ...b]) };
        } finally { fs.rmSync(dir, { recursive: true, force: true }); }
    };
    const before = both(seed.commit), after = both(fix);
    // A bug that ends the test process takes every later test down with it: a test is the fix's own only when it also
    // fails ALONE on the tree before the fix. The others pass before and after.
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'lol-repo-expected-'));
    const f2p = [], carried = [];
    try {
        R.materialize(seed.commit, seed.paths, dir);
        for (const n of after.always.filter((x) => !before.ever.has(x))) (R.runHidden(taskDir, dir, n).ok.includes(n) ? carried : f2p).push(n);
    } finally { fs.rmSync(dir, { recursive: true, force: true }); }
    const p2p = [...after.always.filter((n) => before.always.includes(n)), ...carried];
    fs.writeFileSync(path.join(taskDir, 'expected.json'), JSON.stringify({ parent: seed.commit, fix, f2p, p2p }, null, 1) + '\n');
    console.log(`${task}: ${f2p.length} test(s) the fix made pass, ${p2p.length} that pass before and after (${carried.length} of them only once the process no longer ends)`);
    for (const n of f2p.slice(0, 6)) console.log('   f2p: ' + n.slice(0, 150));
}
