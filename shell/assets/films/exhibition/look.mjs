export const chrome = (x, y = 0.3, r = 0.3, z = 0) => ({ kind: 'ball', at: [x, y, z], size: [r, r, r], matter: 'chrome' });
/** A plinth and the height of its top. */
export const plinth = (x, h, z = 0) => ({ kind: 'box', at: [x, h / 2, z], size: [0.3, Math.max(0.002, h / 2), 0.3], round: 0.02, color: 'white', matter: 'clay' });
/** The picture on the wall: shapes only, no word. */
export const painting = (g, w, h) => {
  g.fillStyle = '#efe4cf'; g.fillRect(0, 0, w, h); g.fillStyle = '#e4502e'; g.beginPath(); g.arc(w * 0.36, h * 0.42, h * 0.27, 0, 7); g.fill();
  g.fillStyle = '#2a6f93'; g.fillRect(w * 0.5, h * 0.18, w * 0.3, h * 0.52); g.fillStyle = '#f0b32f'; g.beginPath(); g.moveTo(w * 0.12, h * 0.9); g.lineTo(w * 0.52, h * 0.9); g.lineTo(w * 0.32, h * 0.56); g.fill();
  g.strokeStyle = '#16130f'; g.lineWidth = h * 0.02; g.beginPath(); g.moveTo(w * 0.08, h * 0.16); g.bezierCurveTo(w * 0.4, h * 0.05, w * 0.5, h * 0.95, w * 0.92, h * 0.78); g.stroke();
};
