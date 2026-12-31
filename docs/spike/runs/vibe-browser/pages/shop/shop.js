const pieces = [
  { id: 'bowl', name: 'Breakfast bowl', price: 24, tint: '#c9d6cf' },
  { id: 'mug', name: 'Tall mug', price: 18, tint: '#e3c9a8' },
  { id: 'plate', name: 'Dinner plate', price: 32, tint: '#b9c4d6' },
  { id: 'vase', name: 'Bottle vase', price: 46, tint: '#d8b4a6' },
];
const basket = new Map();
const grid = document.querySelector('#products');

function money(n) { return n + ' €'; }

function refresh() {
  let count = 0, total = 0;
  for (const [id, n] of basket) {
    const p = pieces.find((x) => x.id === id);
    count += n;
    total += n * p.price;
  }
  document.querySelector('#count').textContent = count;
  document.querySelector('#total').textContent = money(total);
}

function card(p) {
  const el = document.createElement('article');
  el.className = 'piece';
  el.innerHTML = `<div class="swatch" style="background:${p.tint}"></div>
    <h2>${p.name}</h2><p>${money(p.price)}</p>
    <button class="add" data-id="${p.id}">Add to basket</button>`;
  return el;
}

function show(list) {
  grid.replaceChildren(...list.map(card));
}

document.querySelectorAll('.add').forEach((b) => b.addEventListener('click', () => {
  basket.set(b.dataset.id, (basket.get(b.dataset.id) || 0) + 1);
  refresh();
}));

show(pieces);
refresh();
