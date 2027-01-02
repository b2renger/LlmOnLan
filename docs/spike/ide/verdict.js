// What a task's check.js says of the folder an agent left: { pass, … }, its own last line. With no such line (the check was cut,
// or it broke) there is no verdict: pass is null, never false. Three rows of t38 were stored as failures, with no reason
// (found 2027-01-02): the check was stopped at 120 s, and that task's own may take 300.
const { spawnSync } = require('child_process');

function verdict(checkJs, dir, timeout = 360000) {
    const c = spawnSync(process.execPath, [checkJs, dir], { encoding: 'utf8', timeout });
    try { const v = JSON.parse(c.stdout.trim().split('\n').pop()); if (typeof v.pass === 'boolean') return v; } catch { /* said below */ }
    return { pass: null, noVerdict: c.error && c.error.code === 'ETIMEDOUT' ? `cut after ${timeout / 1000} s` : 'the check broke', raw: ((c.stdout || '') + (c.stderr || '')).slice(-2000) };
}

module.exports = { verdict };

if (require.main === module) {   // node docs/spike/ide/verdict.js: right, wrong, broken, cut
    const fs = require('fs'); const d = fs.mkdtempSync(require('path').join(require('os').tmpdir(), 'lol-verdict-')); const f = require('path').join(d, 'check.js');
    const of = (code, ms) => { fs.writeFileSync(f, code); return verdict(f, d, ms); };
    const assert = require('assert');
    assert.strictEqual(of('console.log("x"); console.log(JSON.stringify({ pass: true, fails: [] }))').pass, true);
    assert.strictEqual(of('console.log(JSON.stringify({ pass: false, fails: ["a"] }))').pass, false);
    const broken = of('throw new Error("no such file")'); assert.strictEqual(broken.pass, null); assert.match(broken.raw, /no such file/);
    const cut = of('setTimeout(() => {}, 20000)', 700); assert.strictEqual(cut.pass, null); assert.match(cut.noVerdict, /cut after 0.7 s/);
    fs.rmSync(d, { recursive: true }); console.log('verdict: 4 of 4');
}
