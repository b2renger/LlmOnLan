import { fall, squash, out } from '/lol-stage.mjs';
export default (k) => ({
  ground: 'night', mirror: 0.3, size: 'close', to: 'medium', from: 'left low', leave: 'right',
  words: [{ say: 'It starts with an idea', on: 'wall', at: 1, glow: 1.2 }],
  things: (t) => { const f = fall(t, -0.25, 1.5); const [a, b, c] = squash([0.23, 0.23, 0.23], f.tall); return { others: [-1.15, -0.58, 0.58, 1.15].map((x, i) => ({ kind: 'ball', at: [x, 0.2, 0], size: [0.2, 0.2, 0.2], color: ['#4a4f73', '#3b4064', '#454a6c', '#51567c'][i], matter: 'clay' })), light: { kind: 'ball', at: [0, f.y + b, 0], size: [a, b, c], color: '#ffe2ae', matter: 'clay', glow: 1.3 + 0.9 * out(t, 0.4, 1.2) } }; },
});
