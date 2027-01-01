// @ts-check
// Template — Count what is on the table (2027-01-01, docs/plans/COMPUTER_SENSES_PLAN.md step 5). DATA only. No farm.
// A Watch box names the things this computer's camera sees. A Code box counts them by name, in code written to be read by a
// beginner, and its table changes in a Text box about twice a second. A Code box remembers nothing from one run to the next,
// so the last minute, and the most seen at once, are the ▶ Live sketch's, which hears the same camera without a wire: a full
// square is there now, an empty one was there.
//
// People are never counted, here or there: it is a table. Both boxes hold an example until the camera is on.

const COUNT = String.raw`// What the camera sees at this moment: a list of things, each with its name.
const seen = inputs.in.length ? inputs.in[0].found : [];

// These are never counted. Change the list.
const leaveOut = ["person", "dining table"];

const count = {};
for (const thing of seen) {
  if (!thing.number) continue;    // seen for an instant only
  if (leaveOut.includes(thing.what)) continue;
  count[thing.what] = (count[thing.what] || 0) + 1;
}

// A table, with one line for each name.
const names = Object.keys(count).sort();
if (!names.length) return "Nothing I know. Put a cup down.";
const lines = names.map((name) => "| " + name + " | " + count[name] + " |");
return "| On the table now | How many |\n| --- | --- |\n" + lines.join("\n");`;

const SKETCH = [
  '// A Code box knows this instant only. This sketch remembers the last minute.',
  '// Press Live on this box, then Start on the Watch box: there is no wire between them.',
  "const leaveOut = ['person', 'dining table'];",
  "const COLOURS = { book: '#F2A541', bottle: '#2E86AB', 'cell phone': '#5C6BC0', cup: '#E4572E', keyboard: '#3B8E6E', laptop: '#1B998B', mouse: '#C94277', scissors: '#7A5BA8' };",
  "const OTHER = '#8A8FA3';",
  'const CORNER = 8;        // 20 makes circles',
  'const MINUTE = 60000;    // in thousandths of a second',
  '',
  '// Each change: when, and what was on the table after it.',
  'let steps = [];',
  'let since = {};          // for each name: since when the camera says something else',
  'let started = false;',
  '',
  "lol.on('watch', (e) => {",
  '  started = true;',
  '  if (e.ended) { steps.push({ at: millis(), count: {} }); since = {}; return; }',
  '',
  '  // The same count as in the Code box.',
  '  const seen = {};',
  '  for (const thing of e.found) {',
  '    if (!thing.number || leaveOut.includes(thing.what)) continue;',
  '    seen[thing.what] = (seen[thing.what] || 0) + 1;',
  '  }',
  '',
  '  // A change counts once it has lasted half a second: one bad picture is not a change.',
  '  const last = now(steps);',
  '  const next = { ...last };',
  '  for (const name of Object.keys({ ...seen, ...last, ...since })) {',
  '    const n = seen[name] || 0;',
  '    if (n === (last[name] || 0)) delete since[name];',
  '    else if (since[name] === undefined) since[name] = millis();',
  '    else if (millis() - since[name] > 500) { next[name] = n; delete since[name]; }',
  '  }',
  '  if (Object.keys(next).some((name) => next[name] !== last[name])) steps.push({ at: millis(), count: next });',
  '  while (steps.length > 1 && steps[1].at < millis() - MINUTE) steps.shift();    // older than a minute',
  '});',
  '',
  'function now(list) {',
  '  return list.length ? list[list.length - 1].count : {};',
  '}',
  '',
  '// The most seen at once, for each name.',
  'function mostOf(list) {',
  '  const most = {};',
  '  for (const step of list) {',
  '    for (const name in step.count) if (step.count[name] > (most[name] || 0)) most[name] = step.count[name];',
  '  }',
  '  return most;',
  '}',
  '',
  '// Before the camera: an example.',
  'const EXAMPLE = [',
  '  { at: 5000, count: { book: 1 } }, { at: 13000, count: { book: 1, cup: 2 } }, { at: 25000, count: { book: 1, cup: 4, scissors: 1 } },',
  '  { at: 41000, count: { cup: 4, scissors: 1 } }, { at: 50000, count: { cup: 2, scissors: 1 } },',
  '];',
  '',
  'function setup() {',
  '  createCanvas(1040, 480);',
  '}',
  '',
  'function draw() {',
  '  const list = started ? steps : EXAMPLE;',
  '  const count = now(list), most = mostOf(list);',
  '  const names = Object.keys(most).sort();    // always the same order, so that nothing jumps',
  '  background(251, 247, 239);',
  '  squares(names, count, most);',
  '  lastMinute(list, names, started ? millis() : MINUTE);',
  '}',
  '',
  'function say(words, x, y, size, colour, where = LEFT) {',
  '  noStroke(); fill(colour); textAlign(where, BASELINE); textSize(size); text(words, x, y);',
  '}',
  '',
  '// One line for each name. A full square is there now, an empty one was there in the last minute.',
  'function squares(names, count, most) {',
  '  textStyle(BOLD);',
  "  say(started ? 'On the table now' : 'For example', 36, 58, 30, '#22252E');",
  '  textStyle(NORMAL);',
  "  if (!names.length) say('Nothing I know. Put a cup down.', 36, 130, 22, '#6B6F7B');",
  '  names.slice(0, 6).forEach((name, row) => {',
  '    const y = 92 + row * 58;',
  "    say(name, 36, y + 29, 23, '#22252E');",
  '    for (let i = 0; i < min(most[name], 6); i++) {',
  '      const colour = COLOURS[name] || OTHER;',
  '      if (i < (count[name] || 0)) { noStroke(); fill(colour); } else { noFill(); stroke(colour); strokeWeight(2); }',
  '      rect(176 + i * 50, y + 1, 40, 40, CORNER);',
  '    }',
  '    textStyle(BOLD);',
  "    say(count[name] || 0, 524, y + 30, 26, '#22252E', RIGHT);",
  '    textStyle(NORMAL);',
  '  });',
  "  if (names.length > 6) say('and ' + (names.length - 6) + ' more names', 36, 458, 18, '#6B6F7B');",
  '}',
  '',
  '// The same things in time: each change is a step, each name has its colour.',
  'function lastMinute(list, names, time) {',
  '  const total = (count) => names.reduce((sum, name) => sum + (count[name] || 0), 0);',
  '  const top = max(5, ...list.map((step) => total(step.count)));',
  '  const x = (at) => map(at, time - MINUTE, time, 620, 1004, true);',
  '  const y = (n) => map(n, 0, top, 412, 100);',
  '  textStyle(BOLD);',
  "  say('The last minute', 590, 58, 30, '#22252E');",
  '  textStyle(NORMAL);',
  '  for (let n = 0; n <= top; n++) {',
  '    stroke(228, 221, 206); strokeWeight(1); line(620, y(n), 1004, y(n));',
  "    say(n, 606, y(n) + 6, 17, '#6B6F7B', RIGHT);",
  '  }',
  '  list.forEach((step, i) => {',
  '    const from = x(step.at), to = x(list[i + 1] ? list[i + 1].at : time);',
  '    let under = 0;',
  '    for (const name of names) {',
  '      const n = step.count[name] || 0;',
  '      noStroke(); fill(COLOURS[name] || OTHER); rect(from, y(under + n), to - from, y(under) - y(under + n));',
  '      under += n;',
  '    }',
  '  });',
  "  say('a minute ago', 620, 446, 17, '#6B6F7B');",
  "  say('now', 1004, 446, 17, '#6B6F7B', RIGHT);",
  '}',
].join('\n');

export default {
  id: 'count-on-a-table',
  title: 'Count what is on the table',
  subtitle: 'The camera names the things it sees, a few lines of code count them, and a drawing follows as you put them down.',
  needsFarm: 'no',
  generations: 0,
  doc: {
    lolgraph: 2,
    title: 'Count what is on the table',
    view: { x: 16, y: 8, zoom: 0.62 },
    parts: [
      { id: 't_title', type: 'title', x: 40, y: 16, w: 900, h: 100, settings: { text: 'Count what is on the table', size: 'l' } },
      { id: 't_sub', type: 'title', x: 40, y: 120, w: 1400, h: 74, settings: { text: 'The camera gives names, the code counts, the drawing remembers. No picture leaves this computer.', size: 's' } },
      {
        id: 't_change', type: 'sticky', x: 40, y: 770, w: 340, h: 306,
        settings: {
          colour: 'yellow',
          text: 'What to change first\n\n1. Point the camera at a table. Press ▶ Live on the big box, then ● Start on the Watch box.\n2. Put a cup down, then a book. Take one away: its square is empty now.\n3. In the Code box, write "book" in leaveOut: books are no longer counted. The sketch has the same list.\n4. Give the cups another colour, in the code of the sketch.',
        },
      },
      {
        id: 't_knows', type: 'sticky', x: 404, y: 770, w: 400, h: 306,
        settings: {
          colour: 'slate',
          text: 'What it knows\n\n80 everyday things, and nothing else. On a school table: cup, bottle, book, scissors, keyboard, mouse, laptop, cell phone, bowl, spoon, apple, banana, clock, vase.\n\nNot a pen, not a sheet of paper, not your model: it says nothing, or gives them another name.\n\nIt can be wrong. Count once yourself before you believe it.',
        },
      },
      {
        id: 't_next', type: 'sticky', x: 1252, y: 890, w: 326, h: 186,
        settings: { colour: 'green', text: 'Try next: a memory game. Everybody looks at the table, then closes their eyes. One person takes something away. What is missing? The empty square knows.' },
      },
      { id: 't_watch', type: 'watch', x: 40, y: 206, w: 340, h: 540, settings: { job: 'objects', mirror: false } },
      { id: 't_count', type: 'code', x: 404, y: 206, w: 400, h: 540, settings: { code: COUNT, about: 'Counts the things by name.', folded: false } },
      { id: 't_drawing', type: 'preview', x: 828, y: 206, w: 750, h: 660, settings: { mode: 'p5', source: SKETCH, w: 1040, h: 480, live: false, locked: false } },
      { id: 't_table', type: 'note', x: 828, y: 890, w: 400, h: 186, settings: { text: '| For example | How many |\n| --- | --- |\n| cup | 2 |\n| scissors | 1 |', locked: false } },
    ],
    wires: [
      { from: 't_watch', to: 't_count', port: 'in' },
      { from: 't_count', to: 't_table', port: 'in' },
    ],
  },
};
