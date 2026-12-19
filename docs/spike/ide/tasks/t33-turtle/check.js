// node check.js <project dir> → turtle.js runs 40 programs as the reference does and refuses 16 with the right words.
// Hidden from the agent: the programs. What each must give comes from ref/turtle.js, which this check first holds
// against results worked out by hand. The result carries a score (programs right / all): pass means all of them.
const { spawnSync } = require('child_process'); const fs = require('fs'); const path = require('path');
const ref = require(path.join(__dirname, 'ref', 'turtle.js'));
const dir = process.argv[2];
const OK = [
    'repeat 4 [ fd 100 rt 90 ]',
    'fd 50 bk 20 lt 90 fd 10',
    'pu fd 30 pd fd 10 penup forward 5 pendown back 5',
    'setcolor "Red fd 10 setpc "blue fd 10',
    'setxy 30 40 setxy 30 40 home',
    'pu setxy -20 (-30) pd seth 90 fd 5',
    'make "side 40 repeat 3 [ fd :side rt 120 ]',
    'repeat 5 [ fd repcount * 10 rt 90 ]',
    'repeat 3 [ repeat 2 [ fd repcount ] rt repcount * 30 ]',
    'polygon 6 40\nto polygon :sides :length\n  repeat :sides [ fd :length rt 360 / :sides ]\nend',
    'to spiral :n\n  if :n > 60 [ stop ]\n  fd :n rt 91\n  spiral :n + 7\nend\nspiral 5',
    'to tree :s\n  if :s < 10 [ stop ]\n  fd :s lt 30 tree :s * 0.6 rt 60 tree :s * 0.6 lt 30 bk :s\nend\ntree 60',
    'repeat 6 [ ifelse repcount > 3 [ setcolor "green ] [ setcolor "orange ] fd 10 rt 60 ]',
    'fd 2 + 3 * 4 rt 90 fd (2 + 3) * 4 rt 90 fd 20 / 4 - 1',
    'fd sqrt 16 + 9 rt 90 fd sqrt (16 + 9) rt 90 fd abs -7 rt 90 fd 10 * sin 30 fd 10 * cos 60',
    'fd -10 rt -90 fd 3 * -2 bk -5',
    'make "n 5 if :n + 1 > 3 * 2 [ fd 1 ] rt 10 if :n + 1 >= 3 * 2 [ fd 2 ] rt 10 if :n <> 5 [ fd 4 ] rt 10 if :n = 5 [ fd 8 ] rt 10 if :n <= 4 [ fd 16 ] rt 10 if :n < 6 [ fd 32 ]',
    'REPEAT 2 [ FD 10 Rt 90 ] Make "Len 5 fd :LEN SetColor "BLUE fd :len',
    'fd 10 ; go up\nrt 90 ; turn\n; nothing here\nfd 5',
    'make "n 100\nto f :n\n  make "n :n + 1\n  fd :n\nend\nf 1 rt 90 fd :n',
    'to g\n  make "k 7\nend\ng fd :k',
    'fd 10 stop fd 20',
    'to walk\n  repeat 10 [ if repcount = 4 [ stop ] fd 5 rt 10 ]\n  fd 100\nend\nwalk fd 1',
    'repeat 2.9 [ fd 10 rt 5 ] repeat 0 [ fd 99 ] repeat -3 [ fd 99 ]',
    'rt 450 lt 1170 fd 3 rt 725',
    'lt 30 fd 10',
    'seth 45 fd 10 setheading 270 fd 5',
    'fd 10 pu home pd fd 5',
    'to down :n\n  if :n = 0 [ stop ]\n  fd 1\n  down :n - 1\nend\ndown 150',
    'fd .5 rt 90 fd 2.50',
    'rt 30 fd 100',
    'to sq :s\n  repeat 4 [ fd :s rt 90 ]\nend\nto row :n :s\n  repeat :n [ sq :s pu rt 90 fd :s + 5 lt 90 pd ]\nend\nrow 3 10',
    'setcolor "Dark_Blue fd 1',
    'make "len 1 repeat 6 [ fd :len rt 60 make "len :len * 2 ]',
    'fd sqrt abs -16 rt 90 fd abs sin 270 * 10',
    'pu setxy 10 (-5) pd fd 1',
    'fd 10 -5',
    'to check :v\n  ifelse :v < 0 [ setcolor "blue ] [ ifelse :v = 0 [ setcolor "gray ] [ setcolor "red ] ]\n  fd 1 rt 90\nend\ncheck -1 check 0 check 3',
    'to roof :w\n  rt 30 fd :w rt 120 fd :w rt 120 fd :w rt 90\nend\nto house :w\n  repeat 4 [ fd :w rt 90 ]\n  fd :w roof :w\nend\nsetcolor "brown house 40 pu setxy 60 0 pd setcolor "black house 20',
    { src: 'repeat 10 [ fd 1 ]', opt: { maxSteps: 11 } },
];
const BAD = [
    ['fd 10 jump 5', 'unknown command: jump'], ['fd :nope', 'unknown variable: nope'], ['fd', 'not enough inputs to fd'], ['repeat 3 [ rt ]', 'not enough inputs to rt'],
    ['setxy 10 -5', 'not enough inputs to setxy'], ['to p :a :b\n  fd :a\nend\np 1', 'not enough inputs to p'], ['fd 1 / (2 - 2)', 'division by zero'],
    ['if 1 [ fd 1 ]', 'not true or false'], ['repeat 2 [ fd 1', 'missing ]'], ['to f\n  fd 1', 'missing end'], ['to f\n  fd 1\n  f\nend\nf', 'too deep'],
    ['repeat 1000000 [ fd 1 ]', 'too many steps'], [{ src: 'repeat 10 [ fd 1 ]', opt: { maxSteps: 10 } }, 'too many steps'], ['FORWARD', 'not enough inputs to forward'],
    ['to a :p\n  b\nend\nto b\n  fd :p\nend\na 5', 'unknown variable: p'], ['make "x 5 fd :X pu bk :y', 'unknown variable: y'],
];
const norm = (c) => (typeof c === 'string' ? { src: c, opt: {} } : c);
// The reference, held against three results worked out by hand.
const hand = [['repeat 4 [ fd 100 rt 90 ]', { segments: [[0, 0, 0, 100, 'black'], [0, 100, 100, 100, 'black'], [100, 100, 100, 0, 'black'], [100, 0, 0, 0, 'black']], x: 0, y: 0, heading: 0 }],
    ['rt 30 fd 100', { segments: [[0, 0, 50, 86.602540, 'black']], x: 50, y: 86.602540, heading: 30 }], ['fd 10 -5', { segments: [[0, 0, 0, 5, 'black']], x: 0, y: 5, heading: 0 }]];
const same = (a, b) => !!a && !!b && Array.isArray(a.segments) && a.segments.length === b.segments.length
    && a.segments.every((s, i) => Array.isArray(s) && s.length === 5 && s[4] === b.segments[i][4] && [0, 1, 2, 3].every((k) => typeof s[k] === 'number' && Math.abs(s[k] - b.segments[i][k]) <= 2e-6))
    && typeof a.x === 'number' && Math.abs(a.x - b.x) <= 2e-6 && Math.abs(a.y - b.y) <= 2e-6 && typeof a.heading === 'number' && a.heading >= 0 && a.heading < 360
    && Math.min(Math.abs(a.heading - b.heading), 360 - Math.abs(a.heading - b.heading)) <= 2e-6;
for (const [src, want] of hand) if (!same(ref.run(src), want)) { console.log(JSON.stringify({ pass: false, fails: ['the check is wrong about: ' + src] })); process.exit(2); }

const fails = [];
let right = 0;
const total = OK.length + BAD.length;
const file = path.join(dir, 'turtle.js');
if (!fs.existsSync(file)) fails.push('no turtle.js');
else {
    const runner = 'let out;try{const m=require(process.argv[1]);const c=JSON.parse(process.argv[2]);out={ok:m.run(c.src,c.opt)}}catch(e){out={err:String(e&&e.message||e).slice(0,160),isError:e instanceof Error}}console.log("\\n"+JSON.stringify(out))';
    const one = (c) => {
        const r = spawnSync(process.execPath, ['-e', runner, file, JSON.stringify(c)], { encoding: 'utf8', timeout: 10000 });
        try { return JSON.parse(String(r.stdout).trim().split('\n').pop()); } catch { return { err: r.error ? 'it did not end in 10 s' : 'no result: ' + String(r.stderr).split('\n').find((l) => /Error/.test(l)), crashed: true }; }
    };
    const show = (c) => norm(c).src.replace(/\s+/g, ' ').slice(0, 70);
    for (const c of OK) {
        const want = ref.run(norm(c).src, norm(c).opt), got = one(norm(c));
        if (got.ok && same(got.ok, want)) right++;
        else if (fails.length < 6) fails.push(`"${show(c)}": ${got.err ? 'it threw "' + got.err + '"' : JSON.stringify(got.ok).slice(0, 110) + ', not ' + JSON.stringify(want).slice(0, 110)}`);
    }
    for (const [c, text] of BAD) {
        const got = one(norm(c));
        if (got.err && got.isError && got.err.includes(text)) right++;
        else if (fails.length < 9) fails.push(`"${show(c)}" must throw an Error that says "${text}": ${got.err ? 'it said "' + got.err + '"' : 'it returned a result'}`);
    }
    if (right < total) fails.unshift(`${right} of ${total} programs right`);
}
console.log(JSON.stringify({ pass: fails.length === 0, fails, score: right / total, right, total }));
process.exit(fails.length ? 1 : 0);
