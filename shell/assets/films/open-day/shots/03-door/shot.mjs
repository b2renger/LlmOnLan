import { prog, mix } from '/lol-motion.mjs';
export default (k) => ({
  draw(g, t, s) {
    const go = prog(t, 0, s.seconds, 'inOut'); const cam = { x: mix(960, 1090, go), y: mix(540, 590, go), zoom: mix(1, 1.18, go) };
    k.set(g, 'cercle', { cam, x: 1340, color: 'c', ground: 'd' });
    k.camera(g, cam, 1, () => {
      k.put(g, 'school', { x: 1340, y: 1010, size: 820, color: 'white', front: 'a', window: 'b' });
      k.put(g, 'tree', { x: 1840, y: 1030, size: 420 });
      [[0, 300, 'b'], [1, 40, 'a'], [2, -260, 'c']].forEach(([i, from, top]) => {
        k.put(g, 'person', { x: from + Math.min(t, 9) * 235, y: 1040 + i * 14, size: 400 + i * 22, pose: 'walk', who: i + 2, top, legs: 'ink' });
      });
    });
    k.title(g, '10 am to 5 pm', { x: 110, y: 100, size: 170, width: 700, height: 420, show: prog(t, 0.3, 1.1) });
  },
});
