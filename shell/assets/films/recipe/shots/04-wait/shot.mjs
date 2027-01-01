import { prog, mix, box, circle } from '/lol-motion.mjs';
import { dial, steam } from '../../look.mjs';
export default (k) => ({
  draw(g, t, s) {
    const go = prog(t, 0, s.seconds, 'inOut'); const cam = { x: mix(960, 940, go), y: 540, zoom: mix(1.12, 1, go), turn: mix(0.03, 0, go) };
    k.camera(g, cam, 0.4, () => { k.shape(g, box(-600, -600, 3200, 2400), 'ink', { flat: true, depth: 0 }); for (let i = 0; i < 16; i += 1) k.shape(g, circle(i * 150 - 200, i % 2 ? 90 + 40 * (i % 3) : 960 + 40 * (i % 3), 18), 'c', { depth: 0.3 }); });
    k.camera(g, cam, 1, () => { k.put(g, dial, { x: 560, y: 1000 + 5 * Math.sin(t * 5), size: 900, p: prog(t, 0.1, 2.5, 'inOut') }); });
    k.title(g, '35 minutes', { x: 1110, y: 250, size: 190, width: 700, height: 420, color: 'white', show: prog(t, 0.4, 1.4) });
    k.title(g, 'at 180 °C', { x: 1116, y: 720, size: 120, width: 700, height: 260, color: 'c', show: prog(t, 1, 1.8) });
  },
});
