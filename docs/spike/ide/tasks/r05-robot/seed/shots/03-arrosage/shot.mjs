// Plan 3 — L'arrosage : gros plan, le robot penche son arrosoir bleu sur la plante.
import { prog, mix } from '/lol-motion.mjs';
import * as scenery from '../../look.mjs';

export default (k) => ({
  name: 'L\'arrosage',
  seconds: 4,
  draw(g, t) {
    const arrivee = prog(t, 0.2, 1.1);                           // il lève l'arrosoir
    const cam = { x: mix(1240, 1330, prog(t, 0, 3.6, 'inOut')), zoom: mix(1.25, 1.45, prog(t, 0, 3.6, 'inOut')) };
    k.camera(g, cam, 1, () => {
      g.save();
      g.translate(960, 872);                                     // le sol du balcon en y=808
      scenery.balconSec(k, g);
      // le robot, bras tendu vers l'anse de l'arrosoir
      const main = { x: mix(82, 68, arrivee), y: mix(-96, -280, arrivee) }; // la main va saisir l'anse
      g.save();
      g.translate(150, -64);
      scenery.robotSujet(k, g, { t, marche: 0, regard: 1, main });
      g.restore();
      // l'arrosoir penché au-dessus du pot (origine : bout du bec, au-dessus des feuilles)
      g.save();
      g.translate(415, -278);
      scenery.arrosoirVerse(k, g, { t });
      g.restore();
      g.restore();
    });
  },
});