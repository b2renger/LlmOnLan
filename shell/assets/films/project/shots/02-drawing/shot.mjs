import { both, breathe, mix } from '/lol-stage.mjs';
const arc = (p) => { const a = Math.PI / 2 + p * Math.PI * 2; return [0.5 + 0.21 * Math.cos(a), 0.44 + 0.3 * Math.sin(a)]; };
export default (k) => ({
  ground: '#d9c7a6', size: 'medium', to: 'medium', from: 'right', leave: 'in',
  words: [{ say: 'First, a drawing', on: 'wall', at: 1.2 }], see: 'sheet',
  things: (t) => {
    const p = Math.round(60 * both(t, -0.3, 2.3, 1.4)) / 60; const [x, y] = arc(p); const W = 0.95; const H = 0.66;
    return {
      sheet: { kind: 'box', at: [0, 0.78, 0], size: [W, H, 0.02], color: '#fbf6ea', matter: 'paper', print: (g, w, h) => {
        g.strokeStyle = '#262a4d'; g.lineWidth = h * 0.022; g.lineCap = 'round'; g.beginPath(); for (let i = 0; i <= 60 * p; i += 1) { const [u, v] = arc(i / 60); if (i) g.lineTo(u * w, v * h); else g.moveTo(u * w, v * h); } g.stroke();
        g.lineWidth = h * 0.008; g.beginPath(); g.moveTo(w * 0.5, h * 0.06); g.lineTo(w * 0.5, h * 0.94); g.moveTo(w * 0.14, h * 0.8); g.lineTo(w * 0.86, h * 0.8); g.stroke(); g.lineWidth = h * 0.022; g.beginPath(); g.moveTo(w * 0.32, h * 0.8); g.lineTo(w * 0.68, h * 0.8); g.stroke();
        g.fillStyle = '#ff6a48'; g.beginPath(); g.arc(w * 0.5, h * 0.44, h * 0.13 * Math.min(1, p * 1.4), 0, 7); g.fill(); } },
      pencil: { kind: 'figure', name: 'pencil', at: [mix(-W, W, x) + 0.01 * breathe(t * 3, 1), 0.78 + H - 2 * H * y, 0.08], high: 0.75, turn: [0, 0, -32], color: 'a' },
    };
  },
});
