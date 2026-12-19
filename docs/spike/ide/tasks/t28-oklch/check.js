// node check.js <project dir> → oklch.js is right on known colours, round trips, colours outside sRGB and mixes.
// Hidden from the agent. The check holds its own OKLCH (below), which it first holds against three published values.
const { spawnSync } = require('child_process'); const fs = require('fs'); const path = require('path');
const dir = process.argv[2];
const toLinear = (v) => { v /= 255; return v <= 0.04045 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); };
const toGamma = (v) => (v <= 0.0031308 ? 12.92 * v : 1.055 * Math.pow(v, 1 / 2.4) - 0.055);

function srgbToOklch([r, g, b]) {
    const lr = toLinear(r), lg = toLinear(g), lb = toLinear(b);
    const l_ = Math.cbrt(0.4122214708 * lr + 0.5363325363 * lg + 0.0514459929 * lb);
    const m_ = Math.cbrt(0.2119034982 * lr + 0.6806995451 * lg + 0.1073969566 * lb);
    const s_ = Math.cbrt(0.0883024619 * lr + 0.2817188376 * lg + 0.6299787005 * lb);
    const L = 0.2104542553 * l_ + 0.7936177850 * m_ - 0.0040720468 * s_;
    const A = 1.9779984951 * l_ - 2.4285922050 * m_ + 0.4505937099 * s_;
    const B = 0.0259040371 * l_ + 0.7827717662 * m_ - 0.8086757660 * s_;
    const c = Math.hypot(A, B);
    if (c < 1e-4) return { l: L, c: 0, h: 0 };
    let h = Math.atan2(B, A) * 180 / Math.PI;
    if (h < 0) h += 360;
    if (h >= 360) h -= 360;
    return { l: L, c, h };
}

// Linear sRGB of an OKLCH colour, not clipped.
function linearOf(l, c, h) {
    const a = c * Math.cos(h * Math.PI / 180), b = c * Math.sin(h * Math.PI / 180);
    const l_ = l + 0.3963377774 * a + 0.2158037573 * b, m_ = l - 0.1055613458 * a - 0.0638541728 * b, s_ = l - 0.0894841775 * a - 1.2914855480 * b;
    const L = l_ * l_ * l_, M = m_ * m_ * m_, S = s_ * s_ * s_;
    return [4.0767416621 * L - 3.3077115913 * M + 0.2309699292 * S, -1.2684380046 * L + 2.6097574011 * M - 0.3413193965 * S, -0.0041960863 * L - 0.7034186147 * M + 1.7076147010 * S];
}
const fits = (lin) => lin.every((v) => v >= -1e-6 && v <= 1 + 1e-6);
const to8 = (lin) => lin.map((v) => Math.round(255 * toGamma(Math.min(1, Math.max(0, v)))));

function oklchToSrgb({ l, c, h }) {
    const lin = linearOf(l, c, h);
    if (fits(lin)) return { rgb: to8(lin), inGamut: true };
    let lo = 0, hi = c;
    while (hi - lo > 1e-5) {
        const mid = (lo + hi) / 2;
        if (fits(linearOf(l, mid, h))) lo = mid; else hi = mid;
    }
    return { rgb: to8(linearOf(l, lo, h)), inGamut: false };
}

function mix(a, b, t) {
    const x = srgbToOklch(a), y = srgbToOklch(b);
    if (x.c < 1e-4) x.h = y.h;
    if (y.c < 1e-4) y.h = x.h;
    let dh = y.h - x.h;
    if (dh > 180) dh -= 360;
    if (dh < -180) dh += 360;
    let h = x.h + dh * t;
    h = ((h % 360) + 360) % 360;
    return oklchToSrgb({ l: x.l + (y.l - x.l) * t, c: x.c + (y.c - x.c) * t, h }).rgb;
}

const KNOWN = [[[255, 0, 0], 0.627955, 0.257683, 29.2339], [[0, 255, 0], 0.866440, 0.294827, 142.4953], [[0, 0, 255], 0.452014, 0.313214, 264.0520]];
for (const [rgb, l, c, h] of KNOWN) {
    const o = srgbToOklch(rgb);
    if (Math.abs(o.l - l) > 2e-5 || Math.abs(o.c - c) > 2e-5 || Math.abs(o.h - h) > 2e-3) { console.log(JSON.stringify({ pass: false, fails: ['the check is wrong about ' + rgb] })); process.exit(2); }
}
let seed = 20261219;
const rnd = () => { seed = (seed * 1103515245 + 12345) % 2147483648; return seed / 2147483648; };
const colours = Array.from({ length: 60 }, () => [Math.floor(rnd() * 256), Math.floor(rnd() * 256), Math.floor(rnd() * 256)]);
const OUT = [{ l: 0.7, c: 0.4, h: 150 }, { l: 0.5, c: 0.35, h: 30 }, { l: 0.9, c: 0.3, h: 260 }, { l: 0.3, c: 0.3, h: 100 }, { l: 0.6, c: 0.37, h: 330 }, { l: 0.8, c: 0.32, h: 200 }];
const IN = [{ l: 0.7, c: 0.1, h: 200 }, { l: 0.5, c: 0.05, h: 20 }, { l: 0.85, c: 0.08, h: 110 }];
const hueA = oklchToSrgb({ l: 0.7, c: 0.12, h: 350 }).rgb, hueB = oklchToSrgb({ l: 0.7, c: 0.12, h: 10 }).rgb;
const MIX = [[[255, 0, 0], [0, 0, 255], 0.5], [[255, 255, 0], [0, 128, 255], 0.25], [[20, 200, 90], [240, 30, 200], 0.7], [[128, 128, 128], [255, 0, 0], 0.5], [[0, 0, 0], [0, 90, 255], 0.6], [hueA, hueB, 0.5], [[10, 20, 30], [10, 20, 30], 0.3]];
const circ = (a, b) => { const d = Math.abs(a - b) % 360; return d > 180 ? 360 - d : d; };

const fails = [];
const file = path.join(dir, 'oklch.js');
if (!fs.existsSync(file)) fails.push('no oklch.js');
else {
    const runner = 'const m=require(process.argv[1]);const q=JSON.parse(process.argv[2]);const t=(f)=>{try{return f()}catch(e){return {error:String(e&&e.message||e).slice(0,80)}}};console.log("\\n"+JSON.stringify({a:q.a.map((x)=>t(()=>m.srgbToOklch(x))),b:q.b.map((x)=>t(()=>m.oklchToSrgb(x))),c:q.c.map((x)=>t(()=>m.mix(x[0],x[1],x[2]))),r:q.r.map((x)=>t(()=>m.oklchToSrgb(m.srgbToOklch(x))))}))';
    const greys = [[255, 255, 255], [0, 0, 0], [128, 128, 128]];
    const ask = { a: [...KNOWN.map((k) => k[0]), ...greys, [255, 128, 0]], b: [...OUT, ...IN], c: MIX, r: colours };
    const r = spawnSync(process.execPath, ['-e', runner, file, JSON.stringify(ask)], { encoding: 'utf8', timeout: 20000 });
    let got = null;
    try { got = JSON.parse(String(r.stdout).trim().split('\n').pop()); } catch { /* below */ }
    if (!got || !got.a) fails.push('oklch.js did not run: ' + (String(r.stderr || r.error || '').split('\n').find((l) => /Error/.test(l)) || 'no output').slice(0, 160));
    else {
        const bad = (what, detail) => { if (fails.length < 7) fails.push(what + ': ' + JSON.stringify(detail).slice(0, 110)); else if (fails.length === 7) fails.push('…'); };
        ask.a.forEach((rgb, i) => {
            const g = got.a[i], w = srgbToOklch(rgb);
            const ok = g && typeof g.l === 'number' && Math.abs(g.l - w.l) <= 0.002 && Math.abs(g.c - w.c) <= 0.002 && (w.c === 0 ? g.h === 0 : circ(g.h, w.h) <= 0.3) && g.h >= 0 && g.h < 360;
            if (!ok) bad(`srgbToOklch(${rgb})`, g);
        });
        colours.forEach((rgb, i) => {
            const g = got.r[i];
            if (!(g && Array.isArray(g.rgb) && g.inGamut === true && g.rgb.every((v, k) => v === rgb[k]))) bad(`round trip of ${rgb}`, g);
        });
        OUT.forEach((o, i) => {
            const g = got.b[i];
            if (!(g && g.inGamut === false && Array.isArray(g.rgb) && g.rgb.every((v) => Number.isInteger(v) && v >= 0 && v <= 255))) return bad(`oklchToSrgb(${JSON.stringify(o)})`, g);
            const back = srgbToOklch(g.rgb), want = srgbToOklch(oklchToSrgb(o).rgb);
            if (Math.abs(back.l - o.l) > 0.012 || circ(back.h, o.h) > 2.5 || back.c < want.c - 0.012 || back.c > want.c + 0.008) bad(`outside sRGB ${JSON.stringify(o)}: got l ${back.l.toFixed(3)} c ${back.c.toFixed(3)} h ${back.h.toFixed(1)}, the largest chroma that fits is ${want.c.toFixed(3)}`, g.rgb);
        });
        IN.forEach((o, i) => {
            const g = got.b[OUT.length + i], w = oklchToSrgb(o).rgb;
            if (!(g && g.inGamut === true && Array.isArray(g.rgb) && g.rgb.every((v, k) => Math.abs(v - w[k]) <= 1))) bad(`oklchToSrgb(${JSON.stringify(o)}), which fits`, g);
        });
        MIX.forEach((m, i) => {
            const g = got.c[i], w = mix(m[0], m[1], m[2]);
            if (!(Array.isArray(g) && g.length === 3 && g.every((v, k) => Number.isInteger(v) && Math.abs(v - w[k]) <= 3))) bad(`mix(${JSON.stringify(m[0])}, ${JSON.stringify(m[1])}, ${m[2]}) should be near ${w}`, g);
        });
    }
}
console.log(JSON.stringify({ pass: fails.length === 0, fails }));
process.exit(fails.length ? 1 : 0);
