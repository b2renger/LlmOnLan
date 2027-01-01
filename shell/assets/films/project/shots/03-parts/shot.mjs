import { spring } from '/lol-stage.mjs';
import { thing } from '../../look.mjs';
export default (k) => ({
  ground: '#1f5b63', size: 'wide', to: 'medium', from: 'left', leave: 'left',
  words: [{ say: 'Three parts, nothing glued', on: 'caption', at: 1.2 }],
  things: (t) => ({ thing: thing({ on: 0, foot: 0, ring: 1 - spring(t, 0.15, 0.9, 0.35), light: 1 - spring(t, 0.75, 0.9, 0.3), spin: 200 * (1 - spring(t, 0.15, 1.3, 0.1)), turn: 18 }) }),
});
