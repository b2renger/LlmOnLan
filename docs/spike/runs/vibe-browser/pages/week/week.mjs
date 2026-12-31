import { SESSIONS, GROUPS } from './sessions.mjs';

const DAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday'];
const table = document.querySelector('#table'), groups = document.querySelector('.groups');
const row = (hour) => 2 + Math.round((hour - 9) * 2);
const clock = (h) => `${Math.floor(h)}:${h % 1 ? '30' : '00'}`;

function add(cls, text, col, from, to) {
  const el = document.createElement('div');
  el.className = cls;
  el.textContent = text;
  if (col) el.style.gridColumn = col;
  el.style.gridRow = to ? `${from} / ${to}` : from;
  table.append(el);
  return el;
}

function draw(group) {
  table.replaceChildren();
  DAYS.forEach((d, i) => add('day', d, i + 2, 1));
  for (let h = 9; h < 18; h++) { add('line', '', null, row(h)); add('hour', clock(h), null, row(h)); }
  for (const s of SESSIONS) {
    if (group !== 'everyone' && s.group !== group && s.group !== 'all') continue;
    const el = add('session ' + s.group, '', s.day + 1, row(s.from), row(s.to));
    const b = document.createElement('b'), t = document.createElement('span');
    b.textContent = s.name;
    t.textContent = `${clock(s.from)}–${clock(s.to)}, ${s.room}`;
    el.append(b, t);
  }
  for (const b of groups.children) b.setAttribute('aria-pressed', String(b.dataset.group === group));
}

for (const [key, name] of Object.entries(GROUPS)) {
  const b = document.createElement('button');
  b.type = 'button'; b.dataset.group = key; b.textContent = name;
  b.addEventListener('click', () => draw(key));
  groups.append(b);
}
draw('everyone');
