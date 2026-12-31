import { box, circle, path, poly } from '/lol-motion.mjs';
/** The table and its cloth, and the wall behind. */
export function kitchen(k, g, cam, { wall = 'b', top = 800 } = {}) {
  k.camera(g, cam, 0.4, () => { k.shape(g, box(-600, -400, 3200, 1500), wall, { flat: true, depth: 0 }); for (let i = 0; i < 12; i += 1) k.shape(g, box(-500 + i * 270, -400, 90, 1500), 'd', { flat: true, depth: 0.2 }); });
  k.camera(g, cam, 1, () => { k.shape(g, box(-700, top, 3400, 900), 'white', { depth: 1.4 }); for (let i = 0; i < 9; i += 1) k.shape(g, box(-600 + i * 380, top + 40, 170, 900), 'a', { flat: true, depth: 0.15 }); });
}
/** Steam that rises and thins out, from its foot. */
export const steam = (k, g, o) => { for (const [i, x] of [-90, 0, 90].entries()) { const u = ((o.t * 0.32 + i * 0.33) % 1); const y = -u * 230; g.save(); g.globalAlpha *= Math.sin(u * Math.PI) * 0.85; k.line(g, path(`M${x} ${y} C${x + 46} ${y - 50} ${x - 46} ${y - 100} ${x} ${y - 150}`), 'white', 20); g.restore(); } };
steam.h = 380; steam.w = 320;
/** The dish, its cover raised by `up` pixels; under it, what was cooked. */
export const dish = (k, g, o) => {
  const up = o.up || 0;
  k.shape(g, path('M-300 -30 L300 -30 L230 0 L-230 0 Z'), 'ink');
  if (up > 0) { k.shape(g, path('M-190 -30 C-200 -150 -110 -190 0 -190 C110 -190 200 -150 190 -30 Z'), 'c'); for (const x of [-90, 0, 90]) k.line(g, path(`M${x - 24} -90 C${x - 14} -128 ${x + 6} -146 ${x + 26} -158`), 'white', 12); for (const s of [-1, 1]) k.shape(g, path(`M${s * 150} -40 C${s * 170} -110 ${s * 250} -120 ${s * 272} -104 C${s * 262} -60 ${s * 210} -30 ${s * 150} -40 Z`), 'd'); }
  g.save(); g.translate(up * 1.1, -up); g.rotate(up * 0.0014);
  k.shape(g, path('M-250 -34 C-250 -230 -130 -310 0 -310 C130 -310 250 -230 250 -34 Z'), 'a', { depth: 1.5 }); k.line(g, path('M-180 -90 C-176 -190 -120 -240 -60 -256'), 'white', 16); k.shape(g, circle(0, -330, 34), 'c');
  g.restore();
};
dish.h = 364; dish.w = 600;
/** A jar with its label, full of one colour. */
export const jar = (k, g, o) => {
  k.shape(g, box(-120, -330, 240, 330, 34), 'white'); k.shape(g, box(-102, -40 - 230 * (o.full ?? 1), 204, 24 + 230 * (o.full ?? 1), 22), o.color || 'c', { depth: 0.2, flat: true });
  k.shape(g, box(-132, -366, 264, 52, 14), 'ink'); k.shape(g, box(-124, -190, 248, 130, 8), 'white', { depth: 0.8 });
};
jar.h = 366; jar.w = 268;
/** A bowl seen from the front, its far edge apart: what is in it goes between the two. */
export const bowlBack = (k, g) => { k.shape(g, circle(0, -290, 300, 62), 'ink'); k.shape(g, circle(0, -282, 276, 48), 'c', { depth: 0.2, flat: true }); };
export const bowl = (k, g) => { k.shape(g, path('M-300 -290 C-290 -90 -170 0 0 0 C170 0 290 -90 300 -290 C200 -222 -200 -222 -300 -290 Z'), 'a', { depth: 1.6 }); k.line(g, path('M-230 -170 C-120 -120 120 -120 230 -170'), 'white', 16); };
bowlBack.h = bowl.h = 352; bowlBack.w = bowl.w = 600;
/** The hand of a dial, and the part of it that is done, 0 to 1. */
export const dial = (k, g, o) => {
  k.shape(g, circle(0, -300, 300), 'a', { depth: 1.6 }); k.shape(g, circle(0, -300, 250), 'white', { depth: 0.4 }); const at = o.p * Math.PI * 2 * (35 / 60); const arc = [[0, -300]];
  for (let i = 0; i <= 40; i += 1) { const a = at * i / 40; arc.push([Math.sin(a) * 215, -300 - Math.cos(a) * 215]); } if (o.p > 0.01) k.shape(g, poly(arc), 'c', { depth: 0.3, flat: true });
  for (let i = 0; i < 12; i += 1) { const a = i * Math.PI / 6; k.line(g, poly([[Math.sin(a) * 206, -300 - Math.cos(a) * 206], [Math.sin(a) * 232, -300 - Math.cos(a) * 232]], false), 'ink', 10); }
  k.line(g, poly([[0, -300], [Math.sin(at) * 190, -300 - Math.cos(at) * 190]], false), 'ink', 18); k.shape(g, circle(0, -300, 24), 'ink');
};
dial.h = 600; dial.w = 600;
