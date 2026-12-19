// node check.js <project dir> → pathbounds.js gives the right box for 26 paths. Hidden from the agent: the paths, and the
// boxes, which are known by hand for the simple ones and measured here by walking each segment in 20,000 points for the rest.
const { spawnSync } = require('child_process'); const fs = require('fs'); const path = require('path');
const dir = process.argv[2];
const HARD = [
    ['M10 10 L50 30', [10, 10, 50, 30]],
    ['m10 10 l40 20 l-60 5', [-10, 10, 50, 35]],
    ['M10 10 H50 V-5 h-70 v20', [-20, -5, 50, 15]],
    ['M0 0 C0 100 100 100 100 0', [0, 0, 100, 75]],
    ['M0 0 Q50 100 100 0', [0, 0, 100, 50]],
    ['M0 0 A5 5 0 0 1 10 0', [0, -5, 10, 0]],
    ['M0 0 A5 5 0 0 0 10 0', [0, 0, 10, 5]],
    ['M0 0 a1 1 0 0 1 20 0', [0, -10, 20, 0]],
    ['M0 0 A0 5 0 0 1 10 10 L0 10', [0, 0, 10, 10]],
    ['M10-5l.5.5 1e1-2', [10, -6.5, 20.5, -4.5]],
    ['M0 0 a5 5 0 0110 0', [0, -5, 10, 0]],
    ['M10 10 L20 10 L20 20 Z l5 5', [10, 10, 20, 20]],
    ['M5 5 10 20 -3 8', [-3, 5, 10, 20]],
    ['m5 5 10 20', [5, 5, 15, 25]],
    ['M1e2,1E1L-1.5e+1.5', [-15, 0.5, 100, 10]],
    ['M 10 0 A 10 10 0 1 0 -10 0 A 10 10 0 1 0 10 0', [-10, -10, 10, 10]],
    ['M0 0 L10 0 T 30 20', [0, 0, 30, 20]],
    ['M 0 0', null],
    ['', null],
];
const SAMPLED = [
    'M10 20 C 20 -30, 60 90, 80 20 S 150 -40 160 20',
    'M0 0 Q 30 60 60 0 T 120 0 T 200 40',
    'M50 50 A 40 20 30 1 0 110 80',
    'M0 0 C 10 0 20 0 30 0 S 50 40 60 0 Q 70 -30 80 0 S 100 20 110 0',
    'M100 100 a 50 30 -45 1 1 20 -60 z m 10 10 h 5',
    'M0 0 a10 10 0 0 0 10 10 10 10 0 0 0 10 -10',
    'M3 7c4-9 12 14 20 2s-6-11 1-15q8 9-2 14t-9-3a6 3 20 1 1 9 4',
];
function parse(d) {
    const segs = [];
    const n = d.length;
    let i = 0, cmd = null;
    let cx = 0, cy = 0, sx = 0, sy = 0;        // the current point, the subpath's start
    let lcx = null, lcy = null, lqx = null, lqy = null;   // the last cubic and quadratic control points
    const ws = () => { while (i < n && /[\s,]/.test(d[i])) i++; };
    const num = () => {
        ws();
        const m = /^[+-]?(?:\d+\.?\d*|\.\d+)(?:[eE][+-]?\d+)?/.exec(d.slice(i, i + 40));
        if (!m) throw new SyntaxError('a number was expected at ' + i);
        i += m[0].length;
        return parseFloat(m[0]);
    };
    const flag = () => {
        ws();
        const c = d[i];
        if (c !== '0' && c !== '1') throw new SyntaxError('an arc flag was expected at ' + i);
        i++;
        return c === '1';
    };
    for (;;) {
        ws();
        if (i >= n) break;
        if (/[a-zA-Z]/.test(d[i])) cmd = d[i++];
        else if (cmd === null || cmd === 'Z' || cmd === 'z') throw new SyntaxError('a command was expected at ' + i);
        else if (cmd === 'M') cmd = 'L';
        else if (cmd === 'm') cmd = 'l';
        const rel = cmd === cmd.toLowerCase();
        const ox = rel ? cx : 0, oy = rel ? cy : 0;
        const up = cmd.toUpperCase();
        let keepC = false, keepQ = false;
        if (up === 'Z') {
            segs.push({ t: 'L', p: [cx, cy, sx, sy] });
            cx = sx; cy = sy;
        } else if (up === 'M') {
            cx = ox + num(); cy = oy + num();
            sx = cx; sy = cy;
        } else if (up === 'L') {
            const x = ox + num(), y = oy + num();
            segs.push({ t: 'L', p: [cx, cy, x, y] });
            cx = x; cy = y;
        } else if (up === 'H') {
            const x = ox + num();
            segs.push({ t: 'L', p: [cx, cy, x, cy] });
            cx = x;
        } else if (up === 'V') {
            const y = oy + num();
            segs.push({ t: 'L', p: [cx, cy, cx, y] });
            cy = y;
        } else if (up === 'C' || up === 'S') {
            let x1, y1;
            if (up === 'C') { x1 = ox + num(); y1 = oy + num(); } else if (lcx === null) { x1 = cx; y1 = cy; } else { x1 = 2 * cx - lcx; y1 = 2 * cy - lcy; }
            const x2 = ox + num(), y2 = oy + num(), x = ox + num(), y = oy + num();
            segs.push({ t: 'C', p: [cx, cy, x1, y1, x2, y2, x, y] });
            lcx = x2; lcy = y2; keepC = true;
            cx = x; cy = y;
        } else if (up === 'Q' || up === 'T') {
            let x1, y1;
            if (up === 'Q') { x1 = ox + num(); y1 = oy + num(); } else if (lqx === null) { x1 = cx; y1 = cy; } else { x1 = 2 * cx - lqx; y1 = 2 * cy - lqy; }
            const x = ox + num(), y = oy + num();
            segs.push({ t: 'Q', p: [cx, cy, x1, y1, x, y] });
            lqx = x1; lqy = y1; keepQ = true;
            cx = x; cy = y;
        } else if (up === 'A') {
            const rx = num(), ry = num(), rot = num(), fa = flag(), fs = flag(), x = ox + num(), y = oy + num();
            segs.push({ t: 'A', p: [cx, cy, rx, ry, rot, fa, fs, x, y] });
            cx = x; cy = y;
        } else throw new SyntaxError('unknown command ' + cmd);
        if (!keepC) { lcx = null; lcy = null; }
        if (!keepQ) { lqx = null; lqy = null; }
    }
    return segs;
}
// An arc from its ends to its centre (SVG 1.1, appendix F.6.5). Null when it is a straight line or nothing.
function arcCentre(x1, y1, rx, ry, rotDeg, fa, fs, x2, y2) {
    if (x1 === x2 && y1 === y2) return { none: true };
    rx = Math.abs(rx); ry = Math.abs(ry);
    if (rx === 0 || ry === 0) return null;
    const phi = rotDeg * Math.PI / 180, cos = Math.cos(phi), sin = Math.sin(phi);
    const dx = (x1 - x2) / 2, dy = (y1 - y2) / 2;
    const xp = cos * dx + sin * dy, yp = -sin * dx + cos * dy;
    const lam = (xp * xp) / (rx * rx) + (yp * yp) / (ry * ry);
    if (lam > 1) { const s = Math.sqrt(lam); rx *= s; ry *= s; }
    const num = rx * rx * ry * ry - rx * rx * yp * yp - ry * ry * xp * xp;
    const den = rx * rx * yp * yp + ry * ry * xp * xp;
    const co = (fa !== fs ? 1 : -1) * Math.sqrt(Math.max(0, num / den));
    const cxp = co * rx * yp / ry, cyp = -co * ry * xp / rx;
    const cx = cos * cxp - sin * cyp + (x1 + x2) / 2, cy = sin * cxp + cos * cyp + (y1 + y2) / 2;
    const ang = (ux, uy, vx, vy) => Math.atan2(ux * vy - uy * vx, ux * vx + uy * vy);
    const t1 = ang(1, 0, (xp - cxp) / rx, (yp - cyp) / ry);
    let dt = ang((xp - cxp) / rx, (yp - cyp) / ry, (-xp - cxp) / rx, (-yp - cyp) / ry);
    if (!fs && dt > 0) dt -= 2 * Math.PI;
    if (fs && dt < 0) dt += 2 * Math.PI;
    return { cx, cy, rx, ry, cos, sin, t1, dt };
}

function sampledBox(d) {
    let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
    const add = (x, y) => { if (x < minX) minX = x; if (x > maxX) maxX = x; if (y < minY) minY = y; if (y > maxY) maxY = y; };
    const N = 20000;
    for (const s of parse(d)) {
        const p = s.p;
        if (s.t === 'L') { add(p[0], p[1]); add(p[2], p[3]); continue; }
        if (s.t === 'A') {
            const c = arcCentre(...p);
            if (c && c.none) continue;
            add(p[0], p[1]); add(p[7], p[8]);
            if (c) for (let k = 0; k <= N; k++) { const t = c.t1 + c.dt * k / N; add(c.cx + c.rx * Math.cos(t) * c.cos - c.ry * Math.sin(t) * c.sin, c.cy + c.rx * Math.cos(t) * c.sin + c.ry * Math.sin(t) * c.cos); }
            continue;
        }
        for (let k = 0; k <= N; k++) {
            const t = k / N, u = 1 - t;
            if (s.t === 'Q') add(u * u * p[0] + 2 * u * t * p[2] + t * t * p[4], u * u * p[1] + 2 * u * t * p[3] + t * t * p[5]);
            else add(u * u * u * p[0] + 3 * u * u * t * p[2] + 3 * u * t * t * p[4] + t * t * t * p[6], u * u * u * p[1] + 3 * u * u * t * p[3] + 3 * u * t * t * p[5] + t * t * t * p[7]);
        }
    }
    return minX === Infinity ? null : [minX, minY, maxX, maxY];
}

const cases = [...HARD.map(([d, box]) => ({ d, box, tol: 1e-3 })), ...SAMPLED.map((d) => ({ d, box: sampledBox(d), tol: 2e-3 }))];
// The check checks itself: the walk must agree with the boxes known by hand.
for (const [d, box] of HARD) {
    const w = sampledBox(d);
    if ((w === null) !== (box === null) || (w && w.some((v, i) => Math.abs(v - box[i]) > 2e-3))) { console.log(JSON.stringify({ pass: false, fails: ['the check is wrong about ' + d] })); process.exit(2); }
}
const fails = [];
const file = path.join(dir, 'pathbounds.js');
if (!fs.existsSync(file)) fails.push('no pathbounds.js');
else {
    const runner = 'const m=require(process.argv[1]);const f=m.pathBounds;const out=JSON.parse(process.argv[2]).map((d)=>{try{return f(d)}catch(e){return {error:String(e&&e.message||e).slice(0,80)}}});console.log("\\n"+JSON.stringify(out))';
    const r = spawnSync(process.execPath, ['-e', runner, file, JSON.stringify(cases.map((c) => c.d))], { encoding: 'utf8', timeout: 20000 });
    let got = null;
    try { got = JSON.parse(String(r.stdout).trim().split('\n').pop()); } catch { /* below */ }
    if (!Array.isArray(got)) fails.push('pathbounds.js did not run: ' + String(r.stderr || r.error || '').split('\n').find((l) => /Error/.test(l) || l.trim()) || 'no output');
    else {
        let ok = 0;
        cases.forEach((c, i) => {
            const g = got[i];
            const right = c.box === null ? g === null
                : !!g && ['minX', 'minY', 'maxX', 'maxY'].every((k, j) => typeof g[k] === 'number' && Math.abs(g[k] - c.box[j]) <= c.tol);
            if (right) ok++;
            else if (fails.length < 5) fails.push(`"${c.d.slice(0, 50)}": ${JSON.stringify(g).slice(0, 90)}, not ${JSON.stringify(c.box && c.box.map((v) => +v.toFixed(3)))}`);
        });
        if (ok < cases.length) fails.unshift(`${ok} of ${cases.length} paths right`);
    }
}
console.log(JSON.stringify({ pass: fails.length === 0, fails }));
process.exit(fails.length ? 1 : 0);
