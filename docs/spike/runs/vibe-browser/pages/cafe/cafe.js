const WEEK = {
  Monday: [['Lentils with roasted carrots', 'no meat'], ['Chicken, rice and lemon', 'meat'], ['Leek soup', 'no meat']],
  Tuesday: [['Pasta with tomatoes and basil', 'no meat'], ['Fish pie', 'fish'], ['Pea soup', 'no meat']],
  Wednesday: [['Vegetable curry', 'no meat'], ['Sausages and mashed potatoes', 'meat'], ['Onion soup', 'no meat']],
  Thursday: [['Mushroom risotto', 'no meat'], ['Beef stew', 'meat'], ['Tomato soup', 'no meat']],
  Friday: [['Omelette and salad', 'no meat'], ['Cod with beans', 'fish'], ['Pumpkin soup', 'no meat']],
};
const days = document.querySelector('#days'), plates = document.querySelector('#plates'), green = document.querySelector('#green');
let day = 'Monday';
function show() {
  document.querySelector('#day').textContent = day;
  plates.replaceChildren(...WEEK[day].filter(([, kind]) => !green.checked || kind === 'no meat').map(([name, kind]) => {
    const li = document.createElement('li'), s = document.createElement('span');
    li.append(name, s);
    s.textContent = kind === 'no meat' ? 'without meat or fish' : 'with ' + kind;
    return li;
  }));
  for (const b of days.children) b.setAttribute('aria-pressed', String(b.textContent === day));
}
for (const d of Object.keys(WEEK)) {
  const b = document.createElement('button');
  b.type = 'button'; b.textContent = d;
  b.addEventListener('click', () => { day = d; show(); });
  days.append(b);
}
green.addEventListener('change', show);
show();
// Steam behind the title: slow round clouds.
const c = document.querySelector('#steam'), x = c.getContext('2d');
(function draw(t) {
  x.clearRect(0, 0, c.width, c.height);
  for (let i = 0; i < 9; i++) { x.beginPath(); x.arc(40 + i * 66 + Math.sin(t / 1900 + i) * 14, 200 - ((t / 40 + i * 53) % 260), 26 + i % 3 * 9, 0, 7); x.fillStyle = 'rgba(255, 240, 220, 0.5)'; x.fill(); }
  requestAnimationFrame(draw);
})(0);
