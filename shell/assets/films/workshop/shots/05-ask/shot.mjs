import { prog, mix, poly } from '/lol-motion.mjs';
import { chief, other, burst, full } from '../../look.mjs';
export default (k) => ({
  draw(g, t, s) {
    full(k, g, 'b'); burst(k, g, 960, 900, 620, 'c', t);
    const cam = { x: mix(960, 990, prog(t, 0, s.seconds, 'inOut')), y: 540, zoom: mix(1.08, 1, prog(t, 0, s.seconds, 'inOut')) };
    const up = (i) => mix(900, 0, prog(t, -0.3 + i * 0.16, 0.45 + i * 0.16, 'back')); const jump = (i) => -Math.abs(Math.sin(t * 5 + i)) * 26;
    k.camera(g, cam, 1, () => {
      k.put(g, 'person', { who: 12, top: 'white', legs: 'ink', x: 330, y: 1290 + up(1) + jump(1), size: 720, pose: 'cheer' }); k.put(g, 'person', { who: 5, top: 'c', legs: 'ink', x: 1640, y: 1290 + up(2) + jump(2), size: 720, pose: 'cheer' });
      k.put(g, other, { x: 760, y: 1400 + up(3), size: 820, pose: 'wave' }); k.put(g, chief, { x: 1180, y: 1440 + up(0), size: 860, pose: 'stand' });
      const p = prog(t, 0.7, 1.1, 'back'); k.at(g, { x: 1180, y: 430, show: p }, () => k.shape(g, 'M-560 -360 L560 -360 C610 -360 620 -340 620 -300 L620 -60 C620 -20 610 0 560 0 L80 0 L10 64 L-20 0 L-560 0 C-610 0 -620 -20 -620 -60 L-620 -300 C-620 -340 -610 -360 -560 -360 Z', 'white'));
    });
    k.at(g, { y: 249 - 540 }, () => k.title(g, 'Any doubt? Ask!', { x: 1160, size: 165, width: 1050, height: 270, align: 'center', color: 'a', show: prog(t, 0.95, 1.5) }));
  },
});
