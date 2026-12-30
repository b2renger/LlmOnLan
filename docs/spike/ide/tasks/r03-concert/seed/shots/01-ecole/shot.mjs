// Plan large : l'école, des élèves qui marchent vers elle, des notes qui montent.
import { prog, mix } from '/lol-motion.mjs';
import { fanfare } from '../../look.mjs';

export default (k) => ({
  draw(g, t, s) {
    const cam = { x: mix(520, 600, prog(t, 0, s.seconds, 'inOut')), zoom: 1.06 };
    k.set(g, 'ville', { cam });
    k.camera(g, cam, 1, () => {
      k.put(g, 'school', { x: 380, size: 620 });                       // debout au sol, à gauche
      const p = prog(t, 0.4, s.seconds - 0.2, 'linear');               // ils marchent vers la cour
      k.put(g, fanfare[0], { x: mix(1050, 700, p), face: -1, pose: 'walk', size: 430 });
      k.put(g, fanfare[1], { x: mix(1200, 860, p), face: -1, pose: 'walk', size: 400 });
      for (let i = 0; i < 3; i++) {                                    // les notes montent, une derrière l'autre
        const q = ((t * 0.3) + i * 0.33) % 1;
        k.put(g, 'note', {
          x: 640 + i * 130 + 26 * Math.sin(t * 2 + i * 2),
          y: mix(1350, 380, q), size: 70 + i * 16,
          show: prog(t, 0.4 + i * 0.3, 0.9 + i * 0.3),
        });
      }
    });
    k.front(g, 'ville', { cam });
    k.title(g, 'La fanfare\nde l’école…', { x: 90, y: 120, size: 96, show: prog(t, 0.3, 0.9) });
  },
});