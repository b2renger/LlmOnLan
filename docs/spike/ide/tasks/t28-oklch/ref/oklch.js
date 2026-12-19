// OKLCH for the colour tools: Björn Ottosson's OKLab matrices, sRGB's transfer curve, chroma lowered to fit.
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

module.exports = { srgbToOklch, oklchToSrgb, mix };
