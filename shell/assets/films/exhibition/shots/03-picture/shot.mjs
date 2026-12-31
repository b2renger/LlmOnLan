import { spring, out } from '/lol-stage.mjs';
import { painting } from '../../look.mjs';
export default (k) => ({
  ground: '#c8553a', size: 'wide', to: 'medium', from: 'right', leave: 'right', set: 'plain',
  words: [{ say: 'Come closer', on: 'caption', at: 1.3 }],
  things: (t) => ({
    picture: { kind: 'box', at: [0.35, 1.2 + 0.9 * (1 - spring(t, -0.4, 0.9, 0.4)), -0.5], size: [1.15, 0.78, 0.05], turn: [0, 0, 5 * (1 - spring(t, 0.1, 1.2, 0.6))], color: '#efe4cf', matter: 'paper', print: painting },
    foot: { kind: 'box', at: [0.35, 0.2, -0.5], size: [0.85, 0.2 * out(t, -0.6, 0.3) + 0.002, 0.16], round: 0.02, color: 'white', matter: 'clay' },
    visitor: { kind: 'figure', name: 'person', at: [-1.75 + 0.75 * out(t, -0.3, 1.5), 0, 0.55], high: 1.5, pose: t < 1.1 ? 'walk' : 'think', top: 'b', legs: 'ink', who: 4 },
  }),
});
