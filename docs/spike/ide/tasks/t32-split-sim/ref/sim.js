// The murmuration's simulation, with no p5.js and no global state. In a page it defines Sim; in Node, require gives it.
(function (root) {
  function create({ seed = 42, width = 800, height = 600, count = 60 } = {}) {
    let s = seed;
    let frame = 0;
    const rand = () => {
      s = (s * 1664525 + 1013904223) % 4294967296;
      return s / 4294967296;
    };
    const dots = [];
    for (let i = 0; i < count; i++) {
      dots.push({ x: rand() * width, y: rand() * height, vx: rand() * 2 - 1, vy: rand() * 2 - 1, hue: rand() * 360 });
    }
    function step() {
      frame++;
      let gx = 0, gy = 0;
      if (frame % 120 === 0) {
        const a = rand() * Math.PI * 2;
        gx = Math.cos(a) * 1.5;
        gy = Math.sin(a) * 1.5;
      }
      // In place, one dot after the other, as the sketch always did: a dot sees the ones before it already moved.
      for (let i = 0; i < dots.length; i++) {
        const d = dots[i];
        let cx = 0, cy = 0, ax = 0, ay = 0, sx = 0, sy = 0, n = 0;
        for (let j = 0; j < dots.length; j++) {
          if (i === j) continue;
          const o = dots[j];
          const dx = o.x - d.x, dy = o.y - d.y;
          const dist = Math.sqrt(dx * dx + dy * dy);
          if (dist < 80) {
            cx += o.x; cy += o.y; ax += o.vx; ay += o.vy; n++;
            if (dist < 20 && dist > 0) { sx -= dx / dist; sy -= dy / dist; }
          }
        }
        if (n > 0) {
          d.vx += (cx / n - d.x) * 0.0005 + (ax / n - d.vx) * 0.05 + sx * 0.05;
          d.vy += (cy / n - d.y) * 0.0005 + (ay / n - d.vy) * 0.05 + sy * 0.05;
        }
        d.vx += gx;
        d.vy += gy;
        const sp = Math.sqrt(d.vx * d.vx + d.vy * d.vy);
        if (sp > 3) { d.vx = d.vx / sp * 3; d.vy = d.vy / sp * 3; }
        d.x += d.vx;
        d.y += d.vy;
        if (d.x < 0) d.x += width;
        if (d.x >= width) d.x -= width;
        if (d.y < 0) d.y += height;
        if (d.y >= height) d.y -= height;
        d.hue = (d.hue + sp * 0.5) % 360;
      }
    }
    function scatter() {
      for (const d of dots) {
        const a = rand() * Math.PI * 2;
        d.vx = Math.cos(a) * 3;
        d.vy = Math.sin(a) * 3;
      }
    }
    return { dots, step, scatter };
  }
  const Sim = { create };
  if (typeof module !== 'undefined' && module.exports) module.exports = Sim;
  else root.Sim = Sim;
})(typeof globalThis !== 'undefined' ? globalThis : this);
