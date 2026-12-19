// Murmuration: dots that flock, for the hall's projection. p5.js. Click to scatter them.
let dots = [];
let seed = 42;
let frame = 0;
const N = 60;

// Our own random, so that the piece plays the same every evening.
function rand() {
  seed = (seed * 1664525 + 1013904223) % 4294967296;
  return seed / 4294967296;
}

function setup() {
  createCanvas(800, 600);
  colorMode(HSB, 360, 100, 100);
  noStroke();
  for (let i = 0; i < N; i++) {
    dots.push({ x: rand() * width, y: rand() * height, vx: rand() * 2 - 1, vy: rand() * 2 - 1, hue: rand() * 360 });
  }
}

function draw() {
  background(0, 0, 4);
  frame++;
  // Every 120 frames a gust of wind pushes everyone the same way.
  let gx = 0, gy = 0;
  if (frame % 120 === 0) {
    const a = rand() * Math.PI * 2;
    gx = Math.cos(a) * 1.5;
    gy = Math.sin(a) * 1.5;
  }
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
    fill(d.hue, 80, 100);
    circle(d.x, d.y, 6);
  }
}

function mousePressed() {
  for (const d of dots) {
    const a = rand() * Math.PI * 2;
    d.vx = Math.cos(a) * 3;
    d.vy = Math.sin(a) * 3;
  }
}
