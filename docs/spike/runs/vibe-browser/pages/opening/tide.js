// The tide behind the title: five lines that rise and fall.
const canvas = document.querySelector('#tide');
const ctx = canvas.getContext('2d');
let w = 0, h = 0;
function fit() {
  const box = canvas.getBoundingClientRect(), d = Math.min(devicePixelRatio || 1, 2);
  w = box.width; h = box.height;
  canvas.width = Math.round(w * d); canvas.height = Math.round(h * d);
  ctx.setTransform(d, 0, 0, d, 0, 0);
}
addEventListener('resize', fit);
fit();
function draw(t) {
  ctx.clearRect(0, 0, w, h);
  for (let i = 0; i < 5; i++) {
    ctx.beginPath();
    for (let x = 0; x <= w; x += 8) {
      const y = h * (0.35 + i * 0.09) + Math.sin(x / 190 + t / 2600 + i) * 26 + Math.sin(x / 67 - t / 4100) * 9;
      if (x === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
    }
    ctx.strokeStyle = `rgba(158, 211, 217, ${0.75 - i * 0.12})`;
    ctx.lineWidth = 2;
    ctx.stroke();
  }
  requestAnimationFrame(draw);
}
requestAnimationFrame(draw);
