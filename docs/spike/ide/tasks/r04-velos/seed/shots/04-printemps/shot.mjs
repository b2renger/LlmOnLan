import { prog, mix, rand } from '/lol-motion.mjs';
import { noha } from '../../look.mjs';

// Le printemps : les fleurs poussent, les vélos repartent pour l'école ; on a envie d'y revenir.
export default (k) => ({
  draw(g, t, s) {
    const cam = { x: mix(480, 560, prog(t, 0, 2.2, 'inOut')), zoom: mix(1.0, 1.07, prog(t, 0, 2.2, 'inOut')) };

    k.set(g, 'paysage', { cam });
    k.camera(g, cam, 1, () => {
      // L'école revient à droite ; des fleurs poussent un à un au premier plan.
      k.put(g, 'school', { x: 830, size: 460 });
      for (let i = 0; i < 5; i++) {
        k.put(g, 'flower', { x: 140 + i * 190, size: mix(70, 120, rand(i)), show: prog(t, 0.7 + i * 0.2, 1.3 + i * 0.2) });
      }
      // Les vélos repassent de gauche à droite et s'arrêtent devant l'école (ils restent, deux secondes, immobiles).
      for (let i = 0; i < 4; i++) {
        const place = prog(t, 0.3 + i * 0.25, 1.9, 'out');
        k.put(g, 'bike', { x: mix(-160 - i * 70, 540 + i * 110, place), size: 150 });
      }
      // Noha d'abord marchée, puis debout devant l'école à faire signe.
      k.put(g, noha, { x: mix(360, 620, prog(t, 0.4, 1.8, 'inOut')), size: 300, pose: t < 1.8 ? 'walk' : 'cheer' });
    });
    k.front(g, 'paysage', { cam });

    k.title(g, 'Au printemps,\nretour à vélo !', { x: 90, y: 80, size: 125, show: prog(t, 2.0, 2.6) });
  },
});