import { prog, mix } from '/lol-motion.mjs';
import { kitchen, dish, steam } from '../../look.mjs';
export default (k) => ({
  draw(g, t, s) {
    const go = prog(t, 0, s.seconds, 'inOut'); const cam = { x: mix(860, 1060, go), y: mix(520, 570, go), zoom: mix(1, 1.2, go) };
    kitchen(k, g, cam, { top: 780 });
    k.camera(g, cam, 1, () => { k.put(g, steam, { x: 1330, y: 520, size: 420, t }); k.put(g, dish, { x: 1330, y: 930, size: 520 + 6 * Math.sin(t * 9) * (Math.sin(t * 2) > 0.4 ? 1 : 0) }); });
    k.title(g, 'Apple cake', { x: 110, y: 130, size: 210, width: 800, height: 440, color: 'white', show: prog(t, 0.2, 1.3) });
    k.title(g, 'for six people', { x: 116, y: 600, size: 92, width: 690, height: 110, color: 'c', show: prog(t, 0.6, 1.3) });
  },
});
