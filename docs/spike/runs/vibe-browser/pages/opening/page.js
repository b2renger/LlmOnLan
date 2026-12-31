const works = [
  ['Rope, unmade', 'Ines Falk, textile'], ['A map of what floats', 'Tom Arrieta, print'], ['Salt clock', 'Jun Mori, object'],
  ['Three buoys', 'Lea Brandt, sculpture'], ['The harbour at 4 am', 'Sami Oduya, film'], ['Net', 'Clara Voss, light'],
  ['Driftwood type', 'Pavel Hrubin, letters'], ['Tin', 'Aya Benali, object'], ['A week of tides', 'Marc Dupin, print'],
  ['Low', 'Noor Haddad, sound'], ['Shell grammar', 'Eva Lindqvist, book'], ['The last gate', 'Oscar Reyes, photo'],
];
const list = document.querySelector('#list');
for (const [name, by] of works) {
  const li = document.createElement('li');
  const b = document.createElement('b'), s = document.createElement('span');
  b.textContent = name; s.textContent = by;
  li.append(b, s);
  list.append(li);
}
const place = document.querySelector('#place');
document.querySelector('#see').addEventListener('click', () => document.querySelector('#works').scrollIntoView());
document.querySelector('#book').addEventListener('click', () => place.showModal());
document.querySelector('#shut').addEventListener('click', () => place.close());
