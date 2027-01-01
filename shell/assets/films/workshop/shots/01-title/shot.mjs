import { prog, mix } from '/lol-motion.mjs';
import { chief, burst, full, shake } from '../../look.mjs';
export default (k) => ({
  draw(g, t, s) {
    full(k, g, 'c'); burst(k, g, 1450, 560, 420, 'white', t);
    const cam = { x: 960 + shake(t, 0.55), y: 540 + shake(t, 0.62), zoom: mix(1.1, 1, prog(t, 0, 0.8)) };
    k.camera(g, cam, 1, () => {
      k.put(g, 'gear', { x: 1470, y: 1010, size: 940, color: 'b', t: t * 1.5 }); k.put(g, 'gear', { x: 1905, y: 520, size: 460, color: 'a', t: -t * 3 });
      k.put(g, chief, { x: 1420, y: mix(2100, 1360, prog(t, 0.15, 0.7, 'back')), size: 900, pose: 'point', face: -1 });
    });
    k.title(g, 'Workshop\nrules', { x: 100, y: 170, size: 330, width: 830, height: 640, color: 'white', show: prog(t, 0.35, 1.1) });
  },
});
