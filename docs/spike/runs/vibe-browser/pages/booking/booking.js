const answers = { name: '', group: '', day: '', need: '' };
let step = 0;

const screens = [
  () => `<label for="name">Your name</label><input id="name" data-key="name">
         <label for="group">Your group</label><input id="group" data-key="group">`,
  () => `<label for="day">Which day</label><input id="day" data-key="day" placeholder="Monday 12">
         <label for="need">What you need</label><textarea id="need" data-key="need" rows="3"></textarea>`,
  () => `<p><strong>${answers.name}</strong>, ${answers.group}</p><p>${answers.day}: ${answers.need || 'nothing special'}</p>`,
];

function keep() {
  document.querySelectorAll('[data-key]').forEach((el) => { answers[el.dataset.key] = el.value.trim(); });
}

function go(to) {
  keep();
  step = to;
  render();
}

function render() {
  const stage = document.querySelector('#stage');
  document.querySelectorAll('#steps li').forEach((li, i) => li.classList.toggle('on', i === step));
  if (step === 3) { stage.innerHTML = `<p role="status">Booked. See you on ${answers.day}.</p>`; return; }
  stage.innerHTML = screens[step]() + `<div class="row">
    ${step ? '<button class="plain" id="back">Back</button>' : '<span></span>'}
    <button id="next">${step === 2 ? 'Book it' : 'Next'}</button></div>`;
  document.querySelector('#next').onclick = () => go(step + 1);
  if (step) document.querySelector('#back').onclick = () => go(step - 1);
}
render();
