import { prog, mix, rand } from '/lol-motion.mjs';
import { goutte } from '../../look.mjs';

export default (k) => ({
  draw(g, t, s) {
    // la goutte court vers la droite, la caméra la suit de près
    const px = mix(560, 1360, prog(t, 0.2, 3.8, 'inOut'));
    const cam = { x: Math.max(870, Math.min(1050, px + 40)), zoom: 1.12 };
    const topY = 610;                                                    // la surface de la rivière
    k.set(g, 'paysage', { cam });
    k.camera(g, cam, 1, () => {
      // l'eau : une grande nappe bleue qui prend tout le bas du tableau
      k.shape(g, `M-700 ${topY} C -200 ${topY - 45} 300 ${topY + 50} 800 ${topY + 5} C 1300 ${topY - 40} 1900 ${topY + 55} 2700 ${topY} L2700 1700 L-700 1700 Z`, 'b');
      // les vagues dérivent avec le courant
      for (let i = 0; i < 5; i++) {
        const xw = -300 + ((rand(i) * 2400 + t * 90) % 2600);
        const y = topY + 90 + rand(i + 13) * 260;
        k.line(g, `M${xw} ${y} q 55 -20 110 0`, 'white', 7);
      }
      // la goutte flotte et oscille dans le courant
      k.put(g, goutte, {
        x: px,
        y: topY + 26 + Math.sin(t * 4) * 13,
        size: 120,
        turn: Math.sin(t * 3) * 0.12,
      });
    });
    k.front(g, 'paysage', { cam });
  },
});