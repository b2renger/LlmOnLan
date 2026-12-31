import { box, circle, path, poly, prog } from '/lol-motion.mjs';
export const chief = { who: 3, top: 'a', legs: 'b', skin: 'skin1', hairColor: 'hair0' };
export const other = { who: 8, top: 'd', legs: 'ink', skin: 'skin3', hairColor: 'hair0' };
export const full = (k, g, color) => k.shape(g, box(-400, -400, 2720, 1880), color, { flat: true, bare: true });
/** Lines of speed round a point. */
export const burst = (k, g, x, y, r, color, t) => { for (let i = 0; i < 22; i += 1) { const a = i * Math.PI / 11 + 0.05; const w = 0.05 + 0.03 * ((i * 7) % 3); const near = r * (1 + 0.12 * ((i * 5) % 4) + 0.03 * Math.sin(t * 14 + i)); k.shape(g, poly([[x + Math.cos(a) * near, y + Math.sin(a) * near], [x + Math.cos(a - w) * 2400, y + Math.sin(a - w) * 2400], [x + Math.cos(a + w) * 2400, y + Math.sin(a + w) * 2400]]), color, { flat: true, bare: true }); } };
/** The number of a rule: a disc that slams down. */
export const medal = (k, g, x, y, t, color) => { const p = prog(t, 0.1, 0.4, 'back'); if (p > 0) k.at(g, { x, y, scale: 1 + (1 - Math.min(1, p)) * 1.6, turn: -0.12, show: 1 }, () => { k.shape(g, circle(0, 0, 190), color); }); };
/** Safety glasses, on the middle of a head: one band and two round lenses. */
export const glasses = (k, g) => { k.shape(g, box(-90, -8, 180, 26, 12), 'ink'); for (const s of [-1, 1]) { k.shape(g, box(s * 41 - 38, -26, 76, 62, 28), 'b'); k.line(g, poly([[s * 41 - 14, 16], [s * 41 + 10, -10]], false), 'white', 9); } };
/** Long hair, tied high: the tail goes behind the head, its tie over it. */
export const tail = (k, g, w) => k.shape(g, path(`M20 -92 C70 -170 176 -140 ${186 + w * 0.5} -20 C${190 + w} 40 ${180 + w} 84 ${192 + w} 128 C${130 + w} 122 ${104 + w} 76 ${112 + w * 0.5} 20 C112 -30 90 -50 40 -56 Z`), 'hair0');
export const tie = (k, g) => { g.save(); g.translate(56, -92); g.rotate(0.6); k.shape(g, box(-17, -34, 34, 68, 13), 'a'); g.restore(); };
/** Somebody jumps at the moment `at`, and lands: 0 to 1 and back. */
export const hop = (t, at) => { const u = (t - at) / 0.4; return u < 0 || u > 1 ? 0 : 4 * u * (1 - u); };
/** The picture jumps when something lands at the moment `at`. */
export const shake = (t, at, much = 16) => { const u = t - at; return u < 0 || u > 0.45 ? 0 : Math.sin(u * 70) * much * (1 - u / 0.45); };
