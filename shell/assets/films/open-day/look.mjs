import { path, poly, box } from '/lol-motion.mjs';
/** The paper plane at the part p (0 to 1) of its way, and the line it leaves. */
export function fly(k, g, way, p, { size = 150, trail = 'ink', turn = 0 } = {}) {
  const all = path(way)[0].p; const at = Math.min(0.9999, Math.max(0, p)) * (all.length - 1); const i = Math.floor(at); const f = at - i;
  const [ax, ay] = all[i]; const [bx, by] = all[i + 1]; const x = ax + (bx - ax) * f; const y = ay + (by - ay) * f;
  if (i > 1) k.line(g, poly([...all.slice(Math.max(0, i - 60), i + 1), [x, y]], false), trail, 7);
  k.put(g, 'plane', { x, y: y + size / 2, size, turn: Math.atan2(by - ay, bx - ax) + 0.38 + turn });
}
/** One colour over the whole picture. */
export const full = (k, g, color) => k.shape(g, box(-400, -400, 2720, 1880), color, { flat: true });
