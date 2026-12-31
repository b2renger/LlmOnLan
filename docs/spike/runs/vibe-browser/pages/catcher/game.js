const canvas = document.querySelector('#sky');
const g = canvas.getContext('2d');
const basket = { x: 280, y: 370, w: 80, h: 16, speed: 7 };
const held = new Set();
let stars = [];
let score = 0;
let frame = 0;

addEventListener('keydown', (e) => {
  if (e.key.startsWith('Arrow')) e.preventDefault();
  held.add(e.key);
});
addEventListener('keyup', (e) => held.delete(e.key));

function drop() {
  stars.push({ x: 20 + Math.random() * (canvas.width - 40), y: -10, r: 6 + Math.random() * 6, v: 1.6 + Math.random() * 1.6 });
}

function move() {
  if (held.has('ArrowRight')) basket.x = Math.min(basket.x + basket.speed, canvas.width - basket.w);
  if (held.has('ArrowLeft')) basket.x = Math.max(basket.x - basket.speed, basket.x);
  for (const s of stars) s.y += s.v;
  stars = stars.filter((s) => {
    const caught = s.y + s.r > basket.y && s.y < basket.y + basket.h && s.x > basket.x && s.x < basket.x + basket.w;
    if (caught) score++;
    return !caught && s.y < canvas.height + 20;
  });
}

function draw() {
  g.clearRect(0, 0, canvas.width, canvas.height);
  g.fillStyle = '#ffd166';
  for (const s of stars) { g.beginPath(); g.arc(s.x, s.y, s.r, 0, Math.PI * 2); g.fill(); }
  g.fillStyle = '#ef8354';
  g.fillRect(basket.x, basket.y, basket.w, basket.h);
  document.querySelector('#score').textContent = score;
  document.querySelector('#where').textContent = Math.round(basket.x);
}

function loop() {
  if (frame++ % 55 === 0) drop();
  move();
  draw();
  requestAnimationFrame(loop);
}
loop();
