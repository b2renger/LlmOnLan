import { prog, mix, circle } from '/lol-motion.mjs';
import { full } from '../../look.mjs';
export default (k) => ({
  draw(g, t, s) {
    const cam = { x: mix(640, 1500, prog(t, 0, s.seconds, 'inOut')), y: 560, zoom: 1.08 }; full(k, g, 'b');
    k.camera(g, cam, 0.35, () => { for (let i = 0; i < 9; i += 1) k.shape(g, circle(i * 300 - 200, 250 + 90 * Math.sin(i * 2.1), 60 + 30 * (i % 3)), 'white', { soft: 0.25 }); });
    k.camera(g, cam, 0.7, () => k.shape(g, circle(1000, 1800, 1700, 1000), 'd')); k.camera(g, cam, 1, () => {
      ['wave', 'stand', 'cheer', 'wave', 'hold', 'cheer', 'wave'].forEach((pose, i) => k.put(g, 'person', { who: i * 1.9 + 1, top: ['a', 'c', 'white', 'c', 'a', 'white', 'c'][i], legs: 'ink', x: 220 + i * 285, y: 985 + (i % 2) * 30, size: 600 - (i % 3) * 34, pose, face: i > 3 ? -1 : 1, show: prog(t, -0.6 + i * 0.18, 0.1 + i * 0.18) }));
      k.at(g, { x: 220 + 4 * 285 - 150, y: 730, scale: 0.8, show: prog(t, 0.6, 1.1) }, () => k.shape(g, 'M0 110 C-150 10 -140 -110 -62 -110 C-26 -110 -6 -86 0 -66 C6 -86 26 -110 62 -110 C140 -110 150 10 0 110 Z', 'a'));
    });
    k.title(g, 'to everyone who helped', { x: 960, y: 90, size: 150, width: 1660, height: 230, align: 'center', color: 'ink', show: prog(t, 0.4, 1.3) });
  },
});
