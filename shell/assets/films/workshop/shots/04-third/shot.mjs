import { prog, mix } from '/lol-motion.mjs';
import { full, medal, shake } from '../../look.mjs';
export default (k) => ({
  draw(g, t, s) {
    full(k, g, 'd'); const stop = 1.5; const turned = t < stop ? t * 3.4 : stop * 3.4 + 0.07 * Math.sin((t - stop) * 26) * Math.max(0, 1 - (t - stop) * 2);
    const cam = { x: mix(1120, 960, prog(t, 0, 1.2)) + (t < stop ? 5 * Math.sin(t * 60) : 0) + shake(t, stop, 26), y: 540 + shake(t, stop + 0.03, 18), zoom: mix(1.16, 1, prog(t, 0, 1.4)) + 0.05 * prog(t, 1.5, s.seconds, 'linear') };
    k.camera(g, cam, 1, () => { k.put(g, 'gear', { x: 1700, y: 1150, size: 1100, color: 'b', t: turned }); k.put(g, 'gear', { x: 1150, y: 330, size: 520, color: 'c', t: -turned * 2 + 0.2 }); });
    medal(k, g, 310, 330, t, 'a');
    k.title(g, '3', { x: 310, y: 185, size: 290, width: 300, align: 'center', color: 'white', show: prog(t, 0.2, 0.5) });
    k.title(g, 'Hands off\nwhen it turns', { x: 100, y: 600, size: 165, width: 900, height: 400, show: prog(t, 0.9, 1.4) });
  },
});
