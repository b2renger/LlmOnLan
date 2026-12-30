import { box, circle } from '/lol-motion.mjs';

// Ce que partagent plusieurs plans : les trois musiciens de la fanfare
// (mêmes personnes aux plans 1, 2 et 4) et leur grand tambour.

export const fanfare = [
  { hair: 'court', top: 'a', legs: 'b', skin: 'skin1' },
  { hair: 'long', top: 'b', legs: 'ink', skin: 'skin2' },
  { hair: 'chignon', top: 'c', legs: 'a', skin: 'skin0' },
];

// Le grand tambour de la fanfare, debout sur (0, 0), environ 310 de haut.
export const tambour = (k, g) => {
  k.shape(g, box(-140, -250, 280, 250, 26), 'a');   // le caisson rouge
  k.shape(g, circle(0, -125, 62), 'white');         // la médaille blanche
  k.line(g, 'M-140 -40 L140 -40', 'ink', 10);       // l'anneau du bas
};