import { prog, mix } from '/lol-motion.mjs';

// Décembre : gros plan sur un vélo seul ; la rue est vide, il n'en reste que 31.
export default (k) => ({
  draw(g, t, s) {
    const cam = { x: mix(560, 620, prog(t, 0, s.seconds, 'inOut')), zoom: mix(1.0, 1.2, prog(t, 0, s.seconds, 'inOut')) };

    k.set(g, 'ville', { cam });
    k.camera(g, cam, 1, () => {
      // Le vélo seul, immense, un peu à droite : c'est lui qui porte le plan.
      k.put(g, 'bike', { x: 680, y: 1300, size: 780 });
      // Un élève s'éloigne tout petit vers la gauche, il tourne le dos.
      k.put(g, 'person', { who: 5, x: mix(900, 320, prog(t, 0.4, 3.1, 'linear')), size: 170, pose: 'walk', face: -1 });
    });
    k.front(g, 'ville', { cam });

    k.title(g, 'Décembre.\nPlus que 31.', { x: 90, y: 80, size: 120, show: prog(t, 0.4, 1.1) });
  },
});