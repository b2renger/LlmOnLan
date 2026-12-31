import { box, path, circle } from '/lol-motion.mjs';
export const HEART = 'M0 110 C-150 10 -140 -110 -62 -110 C-26 -110 -6 -86 0 -66 C6 -86 26 -110 62 -110 C140 -110 150 10 0 110 Z';
export const full = (k, g, color) => k.shape(g, box(-600, -600, 3120, 2280), color, { flat: true });
/** An envelope whose flap turns up as `open` goes from 0 to 1; what comes out of it is drawn between its two halves. */
export const envelope = (k, g, o) => {
  const u = Math.min(1, Math.max(0, o.open || 0)); const flap = 150 - 300 * u; const back = () => k.shape(g, box(-240, -300, 480, 300, 26), 'c');
  back(); if (u > 0.5) k.shape(g, path(`M-232 -290 C-216 -300 216 -300 232 -290 L20 ${-300 + flap} C8 ${-308 + flap} -8 ${-308 + flap} -20 ${-300 + flap} Z`), 'c', { depth: 0.6 });
  if (o.inside) o.inside();
  k.shape(g, path('M-240 -274 L-14 -120 C-6 -114 6 -114 14 -120 L240 -274 L240 -26 C240 -8 232 0 214 0 L-214 0 C-232 0 -240 -8 -240 -26 Z'), 'white', { depth: 0.8 });
  if (u <= 0.5) k.shape(g, path(`M-232 -290 C-216 -300 216 -300 232 -290 L20 ${-300 + flap} C8 ${-292 + flap} -8 ${-292 + flap} -20 ${-300 + flap} Z`), 'a', { depth: 0.6 });
};
envelope.h = 300; envelope.w = 480;
/** A balloon and its string: 520 high with it; a name is written on it. */
export const balloon = (k, g, o) => { const w = Math.sin((o.t || 0) * 1.7 + (o.shift || 0)) * 18; k.line(g, path(`M0 -170 C${w} -110 ${-w} -60 ${w} 0`), 'ink', 7); k.shape(g, path('M-22 -166 L22 -166 L0 -196 Z'), o.color); k.shape(g, circle(0, -350, 176, 170), o.color, { depth: 1.4 }); };
balloon.h = 520; balloon.w = 340;
