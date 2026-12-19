// node check.js <project dir> → sim.js moves the dots exactly as the old sketch did, alone in Node and in a page, with no
// global state; sketch.js draws from it; the page loads it. Hidden from the agent: the oracle below (the old sketch's
// own arithmetic, in its own order) and the frames compared.
const { spawnSync } = require('child_process'); const fs = require('fs'); const path = require('path'); const vm = require('vm');

function oracle({ seed, width, height, count }) {
    let s = seed, frame = 0; const dots = [];
    const rand = () => { s = (s * 1664525 + 1013904223) % 4294967296; return s / 4294967296; };
    for (let i = 0; i < count; i++) dots.push({ x: rand() * width, y: rand() * height, vx: rand() * 2 - 1, vy: rand() * 2 - 1, hue: rand() * 360 });
    return {
        dots,
        step() {
            frame++;
            let gx = 0, gy = 0;
            if (frame % 120 === 0) { const a = rand() * Math.PI * 2; gx = Math.cos(a) * 1.5; gy = Math.sin(a) * 1.5; }
            for (let i = 0; i < dots.length; i++) {
                const d = dots[i];
                let cx = 0, cy = 0, ax = 0, ay = 0, sx = 0, sy = 0, n = 0;
                for (let j = 0; j < dots.length; j++) {
                    if (i === j) continue;
                    const o = dots[j];
                    const dx = o.x - d.x, dy = o.y - d.y;
                    const dist = Math.sqrt(dx * dx + dy * dy);
                    if (dist < 80) { cx += o.x; cy += o.y; ax += o.vx; ay += o.vy; n++; if (dist < 20 && dist > 0) { sx -= dx / dist; sy -= dy / dist; } }
                }
                if (n > 0) {
                    d.vx += (cx / n - d.x) * 0.0005 + (ax / n - d.vx) * 0.05 + sx * 0.05;
                    d.vy += (cy / n - d.y) * 0.0005 + (ay / n - d.vy) * 0.05 + sy * 0.05;
                }
                d.vx += gx; d.vy += gy;
                const sp = Math.sqrt(d.vx * d.vx + d.vy * d.vy);
                if (sp > 3) { d.vx = d.vx / sp * 3; d.vy = d.vy / sp * 3; }
                d.x += d.vx; d.y += d.vy;
                if (d.x < 0) d.x += width;
                if (d.x >= width) d.x -= width;
                if (d.y < 0) d.y += height;
                if (d.y >= height) d.y -= height;
                d.hue = (d.hue + sp * 0.5) % 360;
            }
        },
        scatter() { for (const d of dots) { const a = rand() * Math.PI * 2; d.vx = Math.cos(a) * 3; d.vy = Math.sin(a) * 3; } },
    };
}
// What to compare: the dots after these frames, a scatter, then more frames. Two set-ups.
const PLANS = [{ cfg: { seed: 42, width: 800, height: 600, count: 60 }, stops: [0, 1, 10, 119, 120, 121, 300], after: [1, 50] },
    { cfg: { seed: 7, width: 640, height: 360, count: 25 }, stops: [5, 240, 241], after: [130] }];
function play(sim, plan) {
    const shots = []; let f = 0;
    const shot = () => shots.push(sim.dots.map((d) => [d.x, d.y, d.vx, d.vy, d.hue]));
    for (const stop of plan.stops) { while (f < stop) { sim.step(); f++; } shot(); }
    sim.scatter();
    for (const more of plan.after) { for (let k = 0; k < more; k++) sim.step(); shot(); }
    return shots;
}

if (process.argv[2] === '--run') {
    const out = { plans: [], independent: false, error: null };
    try {
        let Sim = require(process.argv[3]);
        if (Sim && typeof Sim.create !== 'function' && Sim.Sim) Sim = Sim.Sim;
        for (const plan of PLANS) out.plans.push(play(Sim.create(plan.cfg), plan));
        const a = Sim.create(PLANS[0].cfg), b = Sim.create(PLANS[0].cfg);
        const before = JSON.stringify(b.dots);
        for (let k = 0; k < 10; k++) a.step();
        const untouched = JSON.stringify(b.dots) === before;
        for (let k = 0; k < 10; k++) b.step();
        out.independent = untouched && JSON.stringify(a.dots) === JSON.stringify(b.dots) && a.dots !== b.dots;
    } catch (e) { out.error = String(e && e.message || e).slice(0, 200); }
    console.log('\n' + JSON.stringify(out));
    process.exit(0);
}

const dir = process.argv[2];
const fails = [];
const read = (n) => { try { return fs.readFileSync(path.join(dir, n), 'utf8'); } catch { return null; } };
const simSrc = read('sim.js'), sketch = read('sketch.js'), html = read('index.html');
if (simSrc === null) fails.push('no sim.js');
else {
    const r = spawnSync(process.execPath, [__filename, '--run', path.join(dir, 'sim.js')], { encoding: 'utf8', timeout: 30000 });
    let got = null;
    try { got = JSON.parse(String(r.stdout).trim().split('\n').pop()); } catch { /* below */ }
    if (!got) fails.push('sim.js did not run in Node: ' + (String(r.stderr || r.error || '').split('\n').find((l) => /Error/.test(l)) || 'no output').slice(0, 160));
    else if (got.error) fails.push('sim.js in Node: ' + got.error);
    else {
        PLANS.forEach((plan, p) => {
            const want = play(oracle(plan.cfg), plan), have = got.plans[p] || [];
            const names = [...plan.stops.map((s) => `frame ${s}`), ...plan.after.map((_, k) => `after the scatter, stop ${k + 1}`)];
            const firstBad = want.findIndex((shot, k) => !(have[k] && have[k].length === shot.length && shot.every((d, i) => d.every((v, c) => have[k][i][c] === v))));
            if (firstBad >= 0) {
                const shot = want[firstBad], h = have[firstBad];
                let worst = 0;
                if (h && h.length === shot.length) shot.forEach((d, i) => d.forEach((v, c) => { worst = Math.max(worst, Math.abs((h[i][c] ?? NaN) - v) || (Number.isNaN(h[i][c]) ? Infinity : 0)); }));
                fails.push(`seed ${plan.cfg.seed}: the dots differ from the old sketch's at ${names[firstBad]}` + (h && h.length === shot.length ? ` (by up to ${worst.toPrecision(3)})` : h ? ` (${h.length} dots, not ${shot.length})` : ''));
            }
        });
        if (!got.independent) fails.push('two simulations are not independent of each other');
    }
    // In a page: a plain script, no module, no p5.js. It must leave a global named Sim.
    try {
        const ctx = {}; ctx.window = ctx; ctx.self = ctx; ctx.globalThis = ctx;
        vm.runInNewContext(simSrc, ctx, { timeout: 5000 });
        const S = ctx.Sim;
        if (!(S && typeof S.create === 'function')) fails.push('loaded by a script tag, sim.js defines no global Sim with create()');
        else { const s = S.create({ seed: 1, width: 100, height: 100, count: 3 }); s.step(); if (!(Array.isArray(s.dots) && s.dots.length === 3)) fails.push('in a page, Sim.create does not give 3 dots'); }
    } catch (e) { fails.push('loaded by a script tag, sim.js fails: ' + String(e && e.message || e).slice(0, 120)); }
    if (/\b(createCanvas|background|fill|circle|noStroke|colorMode|mouseX|mouseY)\s*\(/.test(simSrc.replace(/\/\/.*$/gm, ''))) fails.push('sim.js still calls p5.js');
}
if (sketch === null) fails.push('no sketch.js');
else {
    const code = sketch.replace(/\/\/.*$/gm, '');
    if (!/Sim\s*\.\s*create\s*\(/.test(code)) fails.push('sketch.js does not create its simulation with Sim.create');
    if (!/\.\s*step\s*\(/.test(code)) fails.push('sketch.js never calls step()');
    if (/0\.0005|1664525/.test(code)) fails.push('sketch.js still holds the simulation\'s arithmetic');
    if (!/function\s+draw\s*\(/.test(code) || !/circle\s*\(/.test(code)) fails.push('sketch.js no longer draws the dots');
}
if (html === null) fails.push('no index.html');
else {
    const a = html.search(/<script[^>]+src=["'](\.\/)?sim\.js["']/), b = html.search(/<script[^>]+src=["'](\.\/)?sketch\.js["']/);
    if (a < 0) fails.push('index.html does not load sim.js'); else if (b < 0 || a > b) fails.push('index.html does not load sim.js before sketch.js');
}
console.log(JSON.stringify({ pass: fails.length === 0, fails: fails.slice(0, 8) }));
process.exit(fails.length ? 1 : 0);
