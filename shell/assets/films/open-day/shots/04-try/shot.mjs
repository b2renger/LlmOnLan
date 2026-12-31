import { prog, mix, box } from '/lol-motion.mjs';
export default (k) => ({
  draw(g, t, s) {
    const rise = (i) => prog(t, -0.35 + i * 0.28, 0.45 + i * 0.28, 'back'); const drift = mix(0, -46, prog(t, 0, s.seconds, 'linear'));
    const panel = (i, color, inside) => { g.save(); g.translate(0, mix(1150, 0, rise(i))); g.beginPath(); g.rect(i * 640, -60, 640, 1260); g.clip(); k.shape(g, box(i * 640, -60, 640, 1260), color, { flat: true }); inside(); g.restore(); };
    panel(0, 'a', () => k.put(g, 'person', { x: 306, y: 1390 + drift, size: 980, pose: 'wave', who: 4, top: 'white', legs: 'ink' }));
    panel(1, 'c', () => { k.put(g, 'person', { x: 850, y: 1390 + drift, size: 980, pose: 'hold', who: 11, top: 'b', legs: 'ink' }); k.put(g, 'camera', { x: 1100, y: 925 + drift, size: 240, turn: 0.05 * Math.sin(t * 2.4) }); });
    panel(2, 'b', () => k.put(g, 'person', { x: 1630, y: 1390 + drift, size: 980, pose: 'think', face: -1, who: 7, top: 'c', legs: 'ink' }));
    k.title(g, 'Look', { x: 320, y: 90, size: 160, width: 540, height: 200, align: 'center', color: 'white', show: prog(t, 0.45, 1.1) });
    k.title(g, 'Try', { x: 960, y: 90, size: 160, width: 540, height: 200, align: 'center', color: 'ink', show: prog(t, 0.75, 1.4) });
    k.title(g, 'Ask', { x: 1600, y: 90, size: 160, width: 540, height: 200, align: 'center', color: 'white', show: prog(t, 1.05, 1.7) });
  },
});
