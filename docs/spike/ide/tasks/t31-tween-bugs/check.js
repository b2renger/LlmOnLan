// node check.js <project dir> → tween.js has the three reported bugs fixed and behaves as before everywhere else.
// Hidden from the agent: the tests. (node check.js --run <tween.js> is this file running them, in a child with a time limit.)
const { spawnSync } = require('child_process'); const fs = require('fs'); const path = require('path');

function run(file) {
    const failed = [];
    const near = (a, b) => (Array.isArray(a) ? Array.isArray(b) && a.length === b.length && a.every((x, i) => near(x, b[i])) : typeof a === 'number' && Math.abs(a - b) < 1e-9);
    const test = (name, f) => { try { if (f() !== true) failed.push(name); } catch (e) { failed.push(name + ' (threw ' + String(e && e.message).slice(0, 60) + ')'); } };
    const throws = (f, Type) => { try { f(); return false; } catch (e) { return e instanceof Type; } };
    const { EASE, track, timeline } = require(file);
    const ramp = () => track([{ t: 0, v: 0 }, { t: 2, v: 10 }]);
    test('report 1: a key\'s ease shapes the move into it', () => {
        const x = track([{ t: 0, v: 0 }, { t: 1, v: 100, ease: 'outCubic' }, { t: 2, v: 50 }]);
        return near(x.at(0.5), 87.5) && near(x.at(1.5), 75) && near(x.at(0.25), 100 * (1 - Math.pow(0.75, 3)));
    });
    test('report 2: a yoyo with an even loop rests at its start', () => {
        const tl = timeline({ duration: 2, loop: 2, yoyo: true }).add('a', ramp());
        const four = timeline({ duration: 2, loop: 4, yoyo: true }).add('a', ramp());
        return near(tl.at(4).a, 0) && near(tl.at(100).a, 0) && near(four.at(8).a, 0) && near(four.at(9).a, 0);
    });
    test('report 3: a track holds its last key', () => {
        const d = ramp();
        const many = track([{ t: 0, v: 0 }, { t: 1, v: 4 }, { t: 2, v: 2 }, { t: 3, v: 9 }]);
        const tl = timeline({ duration: 5 }).add('d', d);
        return near(d.at(2), 10) && near(d.at(3), 10) && near(d.at(50), 10) && near(tl.at(4).d, 10) && near(many.at(3), 9) && near(many.at(7), 9) && near(many.at(2.5), 5.5);
    });
    test('a yoyo with an odd loop, and a plain loop, rest at the end', () => near(timeline({ duration: 2, loop: 3, yoyo: true }).add('a', ramp()).at(6).a, 10)
        && near(timeline({ duration: 2, loop: 2 }).add('a', ramp()).at(4).a, 10) && near(timeline({ duration: 2 }).add('a', ramp()).at(9).a, 10));
    test('before its first key a track holds the first value', () => near(track([{ t: 1, v: 5 }, { t: 2, v: 9 }]).at(0), 5) && near(track([{ t: 1, v: 5 }]).at(3), 5));
    test('arrays are mixed value by value', () => near(track([{ t: 0, v: [255, 0, 0] }, { t: 2, v: [0, 0, 255] }]).at(1), [127.5, 0, 127.5]));
    test('the eases', () => ['linear', 'inQuad', 'outQuad', 'inOutQuad', 'inCubic', 'outCubic', 'inOutCubic', 'step'].every((n) => typeof EASE[n] === 'function' && near(EASE[n](1), 1) && near(EASE[n](0), 0))
        && near(EASE.inOutCubic(0.25), 0.0625) && near(EASE.outQuad(0.5), 0.75) && EASE.step(0.99) === 0);
    test('keys given out of order are sorted', () => near(track([{ t: 2, v: 20 }, { t: 0, v: 0 }]).at(1), 10));
    test('a step ease', () => { const s = track([{ t: 0, v: 0 }, { t: 1, v: 10, ease: 'step' }]); return near(s.at(0.5), 0) && near(s.at(1), 10); });
    test('wrong arguments throw', () => throws(() => track([{ t: 0, v: 0, ease: 'bounce' }]), RangeError) && throws(() => track([]), TypeError) && throws(() => timeline({ duration: 0 }), RangeError));
    test('an offset delays a track', () => { const tl = timeline({ duration: 4 }).add('a', ramp(), { offset: 1 }); return near(tl.at(2).a, 5) && near(tl.at(0.5).a, 0) && near(tl.at(3.5).a, 10); });
    test('a loop starts again', () => { const tl = timeline({ duration: 2, loop: 3 }).add('a', ramp()); return near(tl.at(2.5).a, 2.5) && near(tl.at(4.5).a, 2.5) && near(tl.at(0).a, 0) && near(tl.at(-1).a, 0); });
    test('a yoyo plays its second pass backwards', () => { const tl = timeline({ duration: 2, loop: 2, yoyo: true }).add('a', ramp()); return near(tl.at(3).a, 5) && near(tl.at(2.5).a, 7.5) && near(tl.at(1.5).a, 7.5); });
    test('an endless loop', () => near(timeline({ duration: 2, loop: Infinity }).add('a', ramp()).at(1000000.5).a, 2.5));
    test('the marks passed', () => {
        const tl = timeline({ duration: 2, loop: 2, yoyo: true }).mark('b', 1.5).mark('a', 0.5);
        const eq = (x, y) => JSON.stringify(x) === JSON.stringify(y);
        return eq(tl.passed(0, 4), ['a', 'b', 'b', 'a']) && eq(tl.passed(0.5, 1.5), ['b']) && eq(tl.passed(1, 1), []) && eq(tl.passed(2, 9), ['b', 'a']);
    });
    test('the shape of the API', () => { const t = ramp(); const tl = timeline({ duration: 3 }); return t.start === 0 && t.end === 2 && tl.duration === 3 && tl.add('a', t) === tl && tl.mark('m', 1) === tl; });
    return failed;
}

if (process.argv[2] === '--run') { console.log('\n' + JSON.stringify(run(process.argv[3]))); process.exit(0); }
const dir = process.argv[2];
const fails = [];
const file = path.join(dir, 'tween.js');
if (!fs.existsSync(file)) fails.push('no tween.js');
else {
    const r = spawnSync(process.execPath, [__filename, '--run', file], { encoding: 'utf8', timeout: 20000 });
    let failed = null;
    try { failed = JSON.parse(String(r.stdout).trim().split('\n').pop()); } catch { /* below */ }
    if (!Array.isArray(failed)) fails.push('tween.js did not run: ' + (String(r.stderr || r.error || '').split('\n').find((l) => /Error/.test(l)) || 'no output').slice(0, 160));
    else for (const f of failed) fails.push((/^report/.test(f) ? 'not fixed, ' : 'broken: ') + f);
}
console.log(JSON.stringify({ pass: fails.length === 0, fails: fails.slice(0, 8) }));
process.exit(fails.length ? 1 : 0);
