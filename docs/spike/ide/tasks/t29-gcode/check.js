// node check.js <project dir> → plot.js follows the seven rules on seven drawings. Hidden from the agent: the drawings,
// and a small G-code reader that follows the pen and compares what it drew, in which order, with what the rules give.
const { spawnSync } = require('child_process'); const fs = require('fs'); const path = require('path');
const dir = process.argv[2];
const OPT = { bed: { width: 297, height: 210 }, feed: 1500, travel: 6000, penUp: 'M5', penDown: 'M3 S90' };
const OPT2 = { bed: { width: 100, height: 100 }, feed: 800.5, travel: 3000, penUp: 'G0 Z5', penDown: 'G1 Z0 F300' };
const CASES = [
    { name: 'a square and a diagonal that touch', opt: OPT, polys: [[[60, 60], [100, 100]], [[10, 10], [60, 10], [60, 60], [10, 60], [10, 10]]] },
    { name: 'the nearer end is the last point', opt: OPT, polys: [[[200, 100], [20, 20]], [[150, 150], [210, 110]]] },
    { name: 'short polylines are skipped', opt: OPT, polys: [[[5, 5]], [], [[30, 30], [40, 40]], [[1, 1]]] },
    { name: 'a tie goes to the first polyline and its first point', opt: OPT, polys: [[[10, 0], [50, 50]], [[0, 10], [80, 80]], [[70, 70], [0, 10.0]]] },
    { name: 'decimals and other pen commands', opt: OPT2, polys: [[[1.23456, 2.5], [10.1, 3.0004], [33.3333, 3.14159]], [[33.33334, 3.1416], [50, 50]], [[90, 90], [50.0004, 50.0004]]] },
    { name: 'nothing to draw', opt: OPT, polys: [] },
    { name: 'five strokes across the bed', opt: OPT, polys: [[[250, 200], [240, 180]], [[30, 10], [40, 30]], [[240, 180], [200, 150]], [[45, 35], [100, 90]], [[5, 200], [10, 190]]] },
];
const BAD = [{ opt: OPT, polys: [[[10, 10], [20, 20]], [[100, 100], [298, 50]]], point: '298,50' }, { opt: OPT, polys: [[[5, -0.5], [20, 20]]], point: '5,-0.5' },
    { opt: OPT2, polys: [[[1, 1], [2, 2]], [[50, 50], [60, 100.01]]], point: '60,100.01' }];

// What the rules give: the strokes in order, each a list of points, and the pen-up distance.
function expected(polys, opt) {
    const left = polys.filter((p) => p.length >= 2).map((p) => p.map((q) => q.slice()));
    const strokes = []; let px = 0, py = 0;
    while (left.length) {
        let best = -1, bd = Infinity, rev = false;
        left.forEach((p, i) => {
            const a = p[0], b = p[p.length - 1];
            const da = Math.hypot(a[0] - px, a[1] - py), db = Math.hypot(b[0] - px, b[1] - py);
            if (da < bd) { best = i; bd = da; rev = false; }
            if (db < bd) { best = i; bd = db; rev = true; }
        });
        const p = left.splice(best, 1)[0]; const pts = rev ? p.reverse() : p;
        if (strokes.length && bd < 0.001) strokes[strokes.length - 1].push(...pts.slice(1)); else strokes.push(pts.slice());
        [px, py] = pts[pts.length - 1];
    }
    return strokes;
}
// Reads G-code as the plotter would. Returns the strokes it drew, or throws on a line that breaks a rule.
function read(text, opt) {
    const lines = String(text).split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
    const say = (m) => { throw new Error(m); };
    if (lines[0] !== 'G21' || lines[1] !== 'G90' || lines[2] !== opt.penUp) say(`it must start with G21, G90, ${opt.penUp}: ${lines.slice(0, 3).join(' / ')}`);
    const end = `G0 X0 Y0 F${+opt.travel}`;
    if (lines[lines.length - 1] !== end) say(`it must end with "${end}": ${lines[lines.length - 1]}`);
    let down = false, x = 0, y = 0; const strokes = [];
    const num = /^-?\d+(\.\d{1,3})?$/;
    lines.slice(3, -1).forEach((l) => {
        // Lifting a pen that is up, or lowering one that is down, draws nothing wrong and no rule forbids it: let it pass.
        // (Claude Code's first answer lifted twice on an empty drawing, 2026-12-19.) Rule 6 is still held: a lift and a
        // lowering between two polylines that touch make two strokes where the rules give one.
        if (l === opt.penUp) { down = false; return; }
        if (l === opt.penDown) { if (!down) { down = true; strokes.push([[x, y]]); } return; }
        const m = /^(G0|G1) X(\S+) Y(\S+) F(\S+)$/.exec(l);
        if (!m) say('a line that is none of the commands: ' + l);
        for (const v of [m[2], m[3], m[4]]) if (!num.test(v) || (v.includes('.') && v.endsWith('0'))) say(`a number with more than three decimals or with trailing zeros: ${v} in "${l}"`);
        if (m[1] === 'G0') { if (down) say('a G0 move with the pen down: ' + l); if (+m[4] !== +opt.travel) say('a G0 at the wrong speed: ' + l); }
        else { if (!down) say('a G1 move with the pen up: ' + l); if (+m[4] !== +opt.feed) say('a G1 at the wrong speed: ' + l); strokes[strokes.length - 1].push([+m[2], +m[3]]); }
        x = +m[2]; y = +m[3];
    });
    if (down) say('the pen is still down before the last move');
    return strokes;
}
const r3 = (v) => +(+v).toFixed(3);
const same = (a, b) => a.length === b.length && a.every((s, i) => s.length === b[i].length && s.every((p, k) => Math.abs(p[0] - r3(b[i][k][0])) < 1e-9 && Math.abs(p[1] - r3(b[i][k][1])) < 1e-9));

const fails = [];
const file = path.join(dir, 'plot.js');
if (!fs.existsSync(file)) fails.push('no plot.js');
else {
    const runner = 'const m=require(process.argv[1]);const q=JSON.parse(process.argv[2]);console.log("\\n"+JSON.stringify(q.map((c)=>{try{return {g:m.toGcode(c.polys,c.opt)}}catch(e){return {error:String(e&&e.message||e).slice(0,200),range:e instanceof RangeError}}})))';
    const r = spawnSync(process.execPath, ['-e', runner, file, JSON.stringify([...CASES, ...BAD])], { encoding: 'utf8', timeout: 20000 });
    let got = null;
    try { got = JSON.parse(String(r.stdout).trim().split('\n').pop()); } catch { /* below */ }
    if (!Array.isArray(got)) fails.push('plot.js did not run: ' + (String(r.stderr || r.error || '').split('\n').find((l) => /Error/.test(l)) || 'no output').slice(0, 160));
    else {
        CASES.forEach((c, i) => {
            const g = got[i];
            if (typeof g.g !== 'string') return fails.push(`${c.name}: it threw "${g.error}"`);
            try {
                const drew = read(g.g, c.opt), want = expected(c.polys, c.opt);
                if (!same(drew, want)) fails.push(`${c.name}: it drew ${JSON.stringify(drew).slice(0, 150)}, the rules give ${JSON.stringify(want.map((s) => s.map((p) => p.map(r3)))).slice(0, 150)}`);
            } catch (e) { fails.push(`${c.name}: ${e.message}`.slice(0, 230)); }
        });
        BAD.forEach((c, i) => {
            const g = got[CASES.length + i];
            if (!(g.range === true && String(g.error).includes(c.point))) fails.push(`a point outside the bed (${c.point}): ${g.error ? 'it threw "' + g.error + '"' + (g.range ? '' : ', not a RangeError') : 'it did not throw'}`.slice(0, 200));
        });
    }
}
console.log(JSON.stringify({ pass: fails.length === 0, fails: fails.slice(0, 6) }));
process.exit(fails.length ? 1 : 0);
