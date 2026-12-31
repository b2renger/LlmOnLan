import { both } from '/lol-stage.mjs';
import { thing } from '../../look.mjs';
export default (k) => ({
  ground: '#1a1e3f', size: 'close', to: 'medium', from: 'front', set: 'disc',
  words: [{ say: 'Halo', on: 'floor', at: 0.9, color: 'white' }, { say: 'A project by Lina Martin', on: 'caption', at: 1.4 }],
  things: (t) => ({ thing: thing({ turn: -170 + 180 * both(t, -0.4, 3, 1.3), on: 0.9 }) }),
});
