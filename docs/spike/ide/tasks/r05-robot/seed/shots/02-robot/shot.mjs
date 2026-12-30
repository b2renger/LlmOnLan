// Plan 2 — Le robot passe : il traverse le balcon, s'arrête près du pot et le remarque.
import { prog, mix, circle, box } from '/lol-motion.mjs';
import * as scenery from '../../look.mjs';

export default (k) => ({
  name: 'Le robot passe',
  seconds: 4,
  draw(g, t) {
    const marche = Math.max(0, prog(t, 0.15, 0.5) - prog(t, 2.35, 2.7)); // il marche puis s'arrête
    const regard = prog(t, 2.6, 3.1);                            // il voit la plante
    const x = mix(-880, 150, prog(t, 0.15, 2.5, 'linear'));      // arrivée depuis la gauche
    const cam = { x: mix(960, 1120, prog(t, 0, 3.4, 'inOut')), zoom: 1.08 };
    k.camera(g, cam, 1, () => {
      g.save();
      g.translate(960, 872);                                     // le sol du balcon en y=808
      scenery.balconSec(k, g);
      g.save();
      g.translate(x, -64);
      scenery.robotSujet(k, g, { t, marche, regard });
      g.restore();
      // le petit « ! » de découverte au-dessus de sa tête
      const pop = prog(t, 2.9, 3.35, 'back');
      if (pop > 0.02) {
        g.save();
        g.translate(x + 100, -430);
        g.scale(pop, pop);
        k.shape(g, box(-8, -44, 16, 44, 8), 'a');
        k.shape(g, circle(0, 16, 9), 'a');
        g.restore();
      }
      g.restore();
    });
  },
});