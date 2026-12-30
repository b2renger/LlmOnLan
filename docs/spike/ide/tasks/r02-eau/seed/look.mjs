// Ce qui revient dans tous les plans : la goutte, une larme bleue de la palette.
// Dessinée debout sur 0, hauts 300 : k.put la met à l'échelle avec size.
export const goutte = (k, g) => {
  k.shape(g, 'M0 -300 C70 -192 120 -162 120 -120 A120 120 0 1 1 -120 -120 C-120 -162 -70 -192 0 -300 Z', 'b');
};