const canvas = document.querySelector('#fire');
const g = canvas.getContext('2d');
const COUNT = 220;
let embers = [];

function size() { canvas.width = innerWidth; canvas.height = innerHeight; }
addEventListener('resize', size);
size();

function ember(age = 0) {
  return {
    x: canvas.width * (0.3 + Math.random() * 0.4),
    y: canvas.height * (0.75 + Math.random() * 0.25),
    vx: (Math.random() - 0.5) * 0.6,
    vy: -(0.6 + Math.random() * 1.6),
    r: 1 + Math.random() * 2.6,
    life: 160 + Math.random() * 260,
    age,
  };
}
for (let i = 0; i < COUNT; i++) embers.push(ember());

function step() {
  for (const e of embers) {
    e.age++;
    e.vx += (Math.random() - 0.5) * 0.08;
    e.x += e.vx;
    e.y += e.vy;
  }
  const alive = embers.filter((e) => e.age < e.life);
  while (alive.length < embers.length && alive.length > COUNT) alive.push(ember());
  embers = alive;
}

function paint() {
  g.fillStyle = 'rgba(13, 7, 5, 0.25)';
  g.fillRect(0, 0, canvas.width, canvas.height);
  for (const e of embers) {
    const left = 1 - e.age / e.life;
    g.fillStyle = `rgba(255, ${Math.round(90 + 130 * left)}, 60, ${left})`;
    g.beginPath();
    g.arc(e.x, e.y, e.r, 0, Math.PI * 2);
    g.fill();
  }
}

(function loop() {
  step();
  paint();
  requestAnimationFrame(loop);
})();
