const KEY = 'before-the-show';
const list = document.querySelector('#list');
const what = document.querySelector('#what');
const addButton = document.querySelector('#add button');
let tasks = JSON.parse(localStorage.getItem(KEY) || '[]');

function save() { localStorage.setItem(KEY, JSON.stringify(tasks)); }

function render() {
  list.replaceChildren(...tasks.map((t, i) => {
    const li = document.createElement('li');
    li.classList.toggle('done', t.done);
    const box = document.createElement('input');
    box.type = 'checkbox';
    box.id = `t${i}`;
    box.checked = t.done;
    box.addEventListener('change', () => { t.done = box.checked; save(); render(); });
    const label = document.createElement('label');
    label.htmlFor = box.id;
    label.textContent = t.text;
    const out = document.createElement('button');
    out.textContent = 'Remove';
    out.setAttribute('aria-label', `Remove ${t.text}`);
    out.addEventListener('click', () => { tasks = tasks.filter((x) => x !== t); save(); render(); });
    li.append(box, label, out);
    return li;
  }));
  const left = tasks.filter((t) => !t.done).length;
  document.querySelector('#left').textContent = tasks.length ? `${left} left of ${tasks.length}` : 'Nothing to do yet.';
}

what.addEventListener('input', () => { addButton.disabled = !what.value.trim(); });
document.querySelector('#add').addEventListener('submit', (e) => {
  e.preventDefault();
  const text = what.value.trim();
  if (!text) return;
  tasks.push({ text, done: false });
  what.value = '';
  addButton.disabled = true;
  save();
  render();
  what.focus();
});
render();
