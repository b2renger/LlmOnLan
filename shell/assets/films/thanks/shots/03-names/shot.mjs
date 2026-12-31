import { prog, mix, circle } from '/lol-motion.mjs';
import { balloon } from '../../look.mjs';
export default (k) => ({
  draw(g, t, s) {
    const cam = { x: 960, y: mix(600, 520, prog(t, 0, s.seconds, 'inOut')), zoom: 1.04 };
    k.camera(g, cam, 0.4, () => { for (let i = 0; i < 7; i += 1) k.put(g, 'cloud', { x: ((i * 420 + t * 26) % 2600) - 300, y: 330 + (i * 271) % 700, size: 120 + (i % 3) * 50 }); });
    const y = (i) => mix(1900, [1010, 1130, 960][i], prog(t, -0.45 + i * 0.3, 1.25 + i * 0.3)) + 12 * Math.sin(t * 1.5 + i * 2) - t * 10; const x = (i) => [370, 960, 1550][i] + 10 * Math.sin(t * 1.1 + i);
    for (const i of [0, 2, 1]) k.at(g, { x: x(i), y: y(i), scale: [1.65, 1.77, 1.65][i] }, () => balloon(k, g, { color: 'adb'[i], t, shift: i * 2 }));
    const on = (i) => ({ size: 124, width: 470, height: 260, x: 0, align: 'center', color: 'ink', show: prog(t, 0.5 + i * 0.3, 1.2 + i * 0.3) });
    const at = (i, name) => k.at(g, { x: x(i), y: y(i) - [579, 619, 579][i] - 540 }, name);      // a name stands in the middle of its balloon
    at(0, () => k.title(g, 'Amina', on(0))); at(1, () => k.title(g, 'Leo', on(1))); at(2, () => k.title(g, 'Sofia', on(2)));
  },
});
