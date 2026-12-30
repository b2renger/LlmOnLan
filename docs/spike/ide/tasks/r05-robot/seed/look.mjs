// Ce que les plans partagent : le balcon, le pot, la plante, le robot, l'arrosoir.
// Tout est dessiné en pixels « réels » (canvas 1920×1080), pied ancré en 0, 0.
import { mix, rand, circle, box, poly } from '/lol-motion.mjs';

// Le balcon : dalle et garde-corps — 2400 de large, 306 de haut.
const structure = (k, g) => {
  k.shape(g, box(-1200, -64, 2400, 64, 24), 'white');              // la dalle
  for (let i = 0; i < 19; i++) {
    const x = -1152 + i * 128;
    k.shape(g, box(x - 10, -278, 20, 216, 10), 'white');           // les barreaux
  }
  k.shape(g, box(-1200, -306, 2400, 30, 15), 'white');             // la barre haute
};

// Le pot rouge, base en 0, 0 (haut de la terre vers -132).
export const potSujet = (k, g) => {
  k.shape(g, poly([[-42, -104], [42, -104], [30, 0], [-30, 0]]), 'a');
  k.shape(g, box(-52, -132, 104, 28, 14), 'a');
};

// La plante qui a oublié de boire : feuilles pendantes, ancrées en 0, 0.
export const planteSecSujet = (k, g) => {
  k.line(g, 'M0 -4 C 10 -58 52 -78 76 -50', 'd', 9);
  k.line(g, 'M0 -4 C -12 -62 -54 -70 -70 -30', 'd', 9);
  k.shape(g, circle(76, -50, 13), 'd');
  k.shape(g, circle(-70, -30, 11), 'd');
  k.shape(g, circle(4, -18, 9), 'd');
};

// La plante qui boit : p de 0 (pousse) à 1 (fleur épanouie), ancrée en 0, 0.
export const planteSujet = (k, g, o) => {
  const p = Math.max(0, Math.min(1, o && o.p !== undefined ? o.p : 1));
  const h = mix(50, 210, p);
  k.line(g, `M0 4 C -8 ${-h * 0.5}, 12 ${-h * 0.65}, 0 ${-h}`, 'd', 10);
  const ls = mix(0, 34, p);                                       // les feuilles
  if (ls > 2) {
    k.shape(g, circle(-28, -h * 0.52, ls), 'd');
    k.shape(g, circle(30, -h * 0.68, ls * 0.85), 'd');
  }
  const fs = mix(0, 46, Math.max(0, (p - 0.45) / 0.55));         // la fleur, plus tard
  if (fs > 2) {
    for (let i = 0; i < 6; i++) {
      const a = (i * Math.PI) / 3 + 0.26;
      k.shape(g, circle(Math.cos(a) * fs, -h + Math.sin(a) * fs * 0.85, fs * 0.55), 'a');
    }
    k.shape(g, circle(0, -h, fs * 0.52), 'c');
  }
};

// Le balcon complet et sa plante flétrie (o.px : où est le pot, 430 par défaut).
export const balconSec = (k, g, o) => {
  const px = o && o.px !== undefined ? o.px : 430;
  structure(k, g);
  g.save(); g.translate(px, -190); planteSecSujet(k, g); g.restore();
  g.save(); g.translate(px, -64); potSujet(k, g); g.restore();
};

// Le balcon complet avec la plante ; o.bloom : 0 à 1.
export const balconFleur = (k, g, o) => {
  const px = o && o.px !== undefined ? o.px : 430;
  structure(k, g);
  g.save(); g.translate(px, -190); planteSujet(k, g, { p: o && o.bloom !== undefined ? o.bloom : 1 }); g.restore();
  g.save(); g.translate(px, -64); potSujet(k, g); g.restore();
};

// Le petit robot jardinier en argile, pied ancré en 0, 0, environ 320 de haut.
// o.t : secondes (pour la marche) ; o.marche : 0 ou 1 ; o.regard : -1 à 1 ;
// o.main : { x, y } où va la main droite (pose d'arrosage), sinon elle pend.
export const robotSujet = (k, g, o) => {
  const t = (o && o.t) || 0;
  const marche = (o && o.marche) || 0;
  const regard = (o && o.regard) || 0;
  const main = (o && o.main) || { x: 82, y: -96 };
  const swing = Math.sin(t * 9) * 24 * marche;
  const bob = Math.abs(Math.sin(t * 9)) * 7 * marche;
  k.shape(g, box(-46 - swing * 0.5, -70, 34, 70, 16), 'ink');     // jambe gauche
  k.shape(g, box(12 + swing * 0.5, -70, 34, 70, 16), 'ink');      // jambe droite
  g.save(); g.translate(0, -bob);
  k.line(g, `M-52 -176 L-84 -104`, 'b', 20);                      // bras gauche
  k.shape(g, circle(-84, -100, 14), 'white');
  k.shape(g, box(-58, -196, 116, 132, 44), 'c');                  // le corps
  k.shape(g, box(-26, -172, 52, 52, 18), 'white');                // le panneau
  k.shape(g, circle(0, -146, 11), 'a');                           // le petit cœur lumineux
  k.line(g, `M52 -176 L${main.x} ${main.y}`, 'b', 20);            // bras droit
  k.shape(g, circle(main.x, main.y, 14), 'white');                // la main
  k.shape(g, box(-50, -282, 100, 86, 38), 'white');               // la tête
  k.shape(g, circle(-56, -240, 10), 'c');                         // les oreilles
  k.shape(g, circle(56, -240, 10), 'c');
  k.shape(g, circle(-19 + regard * 9, -242, 10), 'ink');          // les yeux
  k.shape(g, circle(19 + regard * 9, -242, 10), 'ink');
  k.line(g, 'M0 -282 L0 -314', 'ink', 8);                         // l'antenne
  k.shape(g, circle(0, -322, 12), 'a');
  g.restore();
};

// L'arrosoir bleu penché qui verse : origine au bout du bec, les gouttes tombent de là.
export const arrosoirVerse = (k, g, o) => {
  const t = (o && o.t) || 0;
  k.line(g, 'M-165 -105 C -218 -95 -218 -35 -165 -25', 'ink', 13);   // l'anse, côté gauche
  k.shape(g, box(-170, -140, 150, 130, 40), 'b');                     // le corps
  k.line(g, 'M-45 -75 L-4 -8', 'b', 24);                              // le bec
  for (let i = 0; i < 6; i++) {                                       // la pluie
    const ph = (t * 1.1 + rand(i)) % 1;
    k.shape(g, circle((rand(i + 5) - 0.5) * 26 + ph * 14, 8 + ph * 235, 11 - ph * 5), 'b');
  }
};

// Des étincelles contentes (origine : centre de la fleur). o.p : 0 à 1, o.t : secondes.
export const etincelles = (k, g, o) => {
  const p = (o && o.p) || 0;
  if (p <= 0.01) return;
  const t = (o && o.t) || 0;
  for (let i = 0; i < 8; i++) {
    const a = rand(i) * Math.PI * 2, r = mix(110, 195, rand(i + 9));
    const s = (7 + 9 * rand(i + 3)) * (0.55 + 0.45 * Math.sin(t * 4 + i * 1.7)) * p;
    if (s > 1) k.shape(g, circle(Math.cos(a) * r, -Math.abs(Math.sin(a)) * r * 0.8 - 20, s), 'c');
  }
};

// Le soleil bas du soir : disque doux en pixels monde (à dessiner derrière le balcon).
export const soleil = (k, g, o) => {
  const x = (o && o.x) || 500, y = (o && o.y) || 470, r = (o && o.r) || 165;
  k.shape(g, circle(x, y, r * 1.22), 'a');
  k.shape(g, circle(x, y, r), 'c');
};