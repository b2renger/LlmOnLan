import { works } from './works.mjs';

const wall = document.querySelector('#wall');
const big = document.querySelector('#big');

function open(w) {
  big.querySelector('.sheet').style.background = w.tint;
  big.querySelector('p').textContent = `${w.title}, ${w.year}`;
  big.showModal();
}

function show(kind) {
  const list = kind === 'all' ? works : works.filter((w) => w.kinds.includes(kind));
  wall.replaceChildren(...list.map((w) => {
    const el = document.createElement('div');
    el.className = 'work';
    el.innerHTML = `<div class="sheet" style="background:${w.tint}"></div><p>${w.title}<br><small>${w.year}</small></p>`;
    el.addEventListener('click', () => open(w));
    return el;
  }));
}

for (const b of document.querySelectorAll('.filters button')) {
  b.addEventListener('click', () => {
    document.querySelectorAll('.filters button').forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
    show(b.dataset.kind);
  });
}
document.querySelector('#shut').addEventListener('click', () => big.close());
show('all');
