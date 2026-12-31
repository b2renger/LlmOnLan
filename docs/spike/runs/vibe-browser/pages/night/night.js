const root = document.documentElement, look = document.querySelector('#look');
function set(night) {
  root.dataset.look = night ? 'night' : 'day';
  look.textContent = night ? 'Day' : 'Night';
  look.setAttribute('aria-pressed', String(night));
  localStorage.setItem('look', night ? 'night' : 'day');
}
set(localStorage.getItem('look') === 'night');
look.addEventListener('click', () => set(root.dataset.look !== 'night'));
document.querySelector('#ask').addEventListener('submit', (e) => {
  e.preventDefault();
  const q = document.querySelector('#q');
  document.querySelector('#said').textContent = `Thank you. We look for “${q.value.trim()}” and keep it at the desk.`;
  q.value = '';
});
