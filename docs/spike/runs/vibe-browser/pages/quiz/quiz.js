const questions = [
  { ask: 'Which one has serifs?', answers: ['Garamond', 'Futura', 'Helvetica'], right: 0, why: 'Garamond is a serif face of the 16th century.' },
  { ask: 'Who drew Futura?', answers: ['Adrian Frutiger', 'Paul Renner', 'Eric Gill'], right: 1, why: 'Paul Renner drew it in 1927.' },
  { ask: 'What is kerning?', answers: ['The space between lines', 'The slope of the letters', 'The space between two letters'], right: 2, why: 'Kerning sets the space between one pair of letters.' },
];
const $ = (s) => document.querySelector(s);
let at = 0;
let score = 0;

function show() {
  const q = questions[at];
  $('#where').textContent = `Question ${at + 1} of ${questions.length}`;
  $('#ask').textContent = q.ask;
  $('#say').textContent = 'Choose one answer.';
  $('#next').textContent = at === questions.length - 1 ? 'See my score' : 'Next';
  $('#next').disabled = true;
  $('#answers').replaceChildren(...q.answers.map((text, i) => {
    const b = document.createElement('button');
    b.textContent = text;
    b.addEventListener('click', () => choose(i));
    return b;
  }));
}

function choose(i) {
  const q = questions[at];
  const buttons = [...$('#answers').children];
  buttons.forEach((b) => { b.disabled = true; });
  buttons[q.right].classList.add('right');
  if (i === q.right) score++; else buttons[i].classList.add('wrong');
  $('#say').textContent = `${i === q.right ? 'Yes.' : 'No.'} ${q.why}`;
  $('#next').disabled = false;
  $('#next').focus();
}

function end() {
  $('#where').textContent = 'The end';
  $('#ask').textContent = `${score} right of ${questions.length}`;
  $('#answers').replaceChildren();
  $('#say').textContent = score === questions.length ? 'All of them!' : 'Try once more?';
  $('#next').textContent = 'Start again';
}

$('#next').addEventListener('click', () => {
  at++;
  if (at < questions.length) show();
  else if (at === questions.length) end();
  else { at = 0; score = 0; show(); }
});
show();
