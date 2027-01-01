// @ts-check
// Template — Count what is on the table (2027-01-01, docs/plans/COMPUTER_SENSES_PLAN.md step 5). DATA only. No farm.
// A Watch box names the things this computer's camera sees; a Code box counts them by name, in code written to be read by a
// beginner; a second one draws a square for each, as an SVG a Preview shows at no cost, twice a second. A Code box
// remembers nothing from one run to the next, so the change over the last minute and the most seen at once are a ▶ Live
// sketch's, which hears the same camera without a wire.
//
// People are never counted, here or there: it is a table. EXAMPLE is what DRAW makes of { book: 1, cup: 3, scissors: 2 }
// under another title (computer-vision-graphs.test.mjs holds the two together): the picture before any camera.

const COUNT = String.raw`// What the camera sees at this moment: a list of things, each with its name.
const seen = inputs.in.length ? inputs.in[0].found : [];

// These are never counted: change the list.
const leaveOut = ["person", "dining table"];

const count = {};
for (const thing of seen) {
  if (!thing.number) continue;    // seen for an instant only: often a mistake
  if (leaveOut.includes(thing.what)) continue;
  count[thing.what] = (count[thing.what] || 0) + 1;
}
return count;    // for example { book: 1, cup: 3 }`;

const DRAW = String.raw`// One line for each name, one square for each thing. Every number comes from the box before this one.
const title = "On the table now";
const round = 7;    // 18 makes circles
const colours = { book: "#F2A541", bottle: "#2E86AB", "cell phone": "#5C6BC0", cup: "#E4572E", keyboard: "#3B8E6E", laptop: "#1B998B", mouse: "#C94277", scissors: "#7A5BA8" };
const other = "#8A8FA3";

const count = inputs.in[0] || {};
const names = Object.keys(count).sort();    // always the same order, so that nothing jumps
const total = names.reduce((sum, name) => sum + count[name], 0);
const text = (x, y, size, weight, colour, words) => '<text x="' + x + '" y="' + y + '" font-size="' + size + '" font-weight="' + weight + '" fill="' + colour + '">' + words + "</text>";

let drawing = text(32, 54, 28, 700, "#22252E", title) + text(590, 54, 28, 700, "#22252E", total);
if (!names.length) drawing += text(32, 200, 22, 400, "#6B6F7B", "Nothing I know. Put a cup down.");
names.slice(0, 7).forEach((name, row) => {
  const y = 88 + row * 48;
  drawing += text(32, y + 25, 21, 400, "#22252E", name);
  for (let i = 0; i < Math.min(count[name], 9); i++) {
    drawing += '<rect x="' + (190 + i * 43) + '" y="' + y + '" width="36" height="36" rx="' + round + '" fill="' + (colours[name] || other) + '"/>';
  }
  drawing += text(590, y + 26, 22, 700, "#22252E", count[name]);
});
if (names.length > 7) drawing += text(32, 434, 16, 400, "#6B6F7B", "and " + (names.length - 7) + " more names");
return '<svg xmlns="http://www.w3.org/2000/svg" width="640" height="440" viewBox="0 0 640 440" font-family="Inter, system-ui, sans-serif"><rect width="640" height="440" fill="#FBF7EF"/>' + drawing + "</svg>";`;

const EXAMPLE = '<svg xmlns="http://www.w3.org/2000/svg" width="640" height="440" viewBox="0 0 640 440" font-family="Inter, system-ui, sans-serif"><rect width="640" height="440" fill="#FBF7EF"/><text x="32" y="54" font-size="28" font-weight="700" fill="#22252E">On the table, for example</text><text x="590" y="54" font-size="28" font-weight="700" fill="#22252E">6</text><text x="32" y="113" font-size="21" font-weight="400" fill="#22252E">book</text><rect x="190" y="88" width="36" height="36" rx="7" fill="#F2A541"/><text x="590" y="114" font-size="22" font-weight="700" fill="#22252E">1</text><text x="32" y="161" font-size="21" font-weight="400" fill="#22252E">cup</text><rect x="190" y="136" width="36" height="36" rx="7" fill="#E4572E"/><rect x="233" y="136" width="36" height="36" rx="7" fill="#E4572E"/><rect x="276" y="136" width="36" height="36" rx="7" fill="#E4572E"/><text x="590" y="162" font-size="22" font-weight="700" fill="#22252E">3</text><text x="32" y="209" font-size="21" font-weight="400" fill="#22252E">scissors</text><rect x="190" y="184" width="36" height="36" rx="7" fill="#7A5BA8"/><rect x="233" y="184" width="36" height="36" rx="7" fill="#7A5BA8"/><text x="590" y="210" font-size="22" font-weight="700" fill="#22252E">2</text></svg>';

const MINUTE = [
  '// A Code box forgets: it knows this instant only. This sketch remembers.',
  '// Press Live on this box, then Start on the Watch box: no wire between them.',
  "const leaveOut = ['person', 'dining table'];",
  'const MINUTE = 60000;    // in thousandths of a second',
  '',
  'let steps = [];      // each change: when, and how many things were there after it',
  'let now = 0;         // how many things are there',
  'let most = 0;        // the most seen at once',
  'let maybe = 0;       // what the last picture says…',
  'let since = 0;       // …and since when',
  'let started = false;',
  '',
  "lol.on('watch', (e) => {",
  '  started = true;',
  '  const seen = e.found.filter((thing) => thing.number && !leaveOut.includes(thing.what)).length;',
  '  if (seen !== maybe) { maybe = seen; since = millis(); }',
  '  // A change counts once it has lasted half a second: one bad picture is not a change.',
  '  if (now !== maybe && (e.ended || millis() - since > 500)) {',
  '    now = maybe;',
  '    most = max(most, now);',
  '    steps.push({ at: millis(), n: now });',
  '    while (steps.length > 1 && steps[1].at < millis() - MINUTE) steps.shift();',
  '  }',
  '});',
  '',
  'function setup() {',
  '  createCanvas(640, 400);',
  '}',
  '',
  'function draw() {',
  '  background(251, 247, 239);',
  '  if (started) chart(steps, now, most, millis(), \'The last minute\');',
  '  else chart([{ at: 6000, n: 1 }, { at: 14000, n: 3 }, { at: 27000, n: 5 }, { at: 44000, n: 2 }, { at: 51000, n: 3 }], 3, 5, MINUTE, \'The last minute, for example\');',
  '}',
  '',
  'function chart(list, last, top, time, title) {',
  '  const x = (at) => map(at, time - MINUTE, time, 56, 480, true);',
  '  const y = (n) => map(n, 0, max(5, top + 1), 340, 90);',
  '  noStroke(); fill(34, 37, 46); textStyle(BOLD); textAlign(LEFT, BASELINE); textSize(28);',
  '  text(title, 32, 54);',
  '',
  '  // a line for each number, then the steps',
  '  textStyle(NORMAL); textSize(15); textAlign(RIGHT, CENTER);',
  '  for (let n = 0; n <= max(5, top); n++) {',
  '    stroke(228, 221, 206); strokeWeight(1); line(56, y(n), 480, y(n));',
  '    noStroke(); fill(107, 111, 123); text(n, 44, y(n));',
  '  }',
  '  fill(46, 134, 171);',
  '  list.forEach((s, i) => {',
  '    const end = list[i + 1] ? list[i + 1].at : time;',
  '    rect(x(s.at), y(s.n), x(end) - x(s.at), y(0) - y(s.n));',
  '  });',
  '',
  '  // the most at once: a line that only goes up',
  '  stroke(228, 87, 46); strokeWeight(3); drawingContext.setLineDash([8, 8]);',
  '  line(56, y(top), 480, y(top));',
  '  drawingContext.setLineDash([]); noStroke();',
  '',
  '  fill(107, 111, 123); textAlign(LEFT, BASELINE); text(\'a minute ago\', 56, 370);',
  '  textAlign(RIGHT, BASELINE); text(\'now\', 480, 370);',
  '  textAlign(LEFT, BASELINE);',
  '  textSize(17); fill(228, 87, 46); text(\'most at once\', 510, 104);',
  '  fill(46, 134, 171); text(\'now\', 510, 224);',
  '  textStyle(BOLD); textSize(64);',
  '  fill(228, 87, 46); text(top, 508, 166);',
  '  fill(46, 134, 171); text(last, 508, 286);',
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
    view: { x: 16, y: 8, zoom: 0.55 },
    parts: [
      { id: 't_title', type: 'title', x: 40, y: 20, w: 1100, h: 100, settings: { text: 'Count what is on the table', size: 'l' } },
      { id: 't_sub', type: 'title', x: 40, y: 126, w: 1660, h: 74, settings: { text: 'The camera gives names, the code counts, the drawing follows. Everything stays on this computer.', size: 's' } },
      {
        id: 't_change', type: 'sticky', x: 40, y: 220, w: 310, h: 470,
        settings: {
          colour: 'yellow',
          text: 'What to change first\n\n1. Point the camera at a table. Press ● Start on the Watch box.\n2. Put a cup down, then a book. Take one away. The squares follow.\n3. Press ▶ Live on the last box: it remembers the last minute, and the most at once.\n4. In the code, write "book" in leaveOut: books are no longer counted.',
        },
      },
      {
        id: 't_knows', type: 'sticky', x: 40, y: 714, w: 310, h: 500,
        settings: {
          colour: 'slate',
          text: 'What it knows\n\n80 everyday things, by their names in English, and nothing else. On a school table: cup, bottle, book, scissors, keyboard, mouse, laptop, cell phone, bowl, spoon, apple, banana, clock, vase.\n\nNot a pen, not a sheet of paper, not your model: it says nothing, or gives them another name.\n\nIt can be wrong. Count once yourself before you believe it.',
        },
      },
      { id: 't_watch', type: 'watch', x: 390, y: 220, w: 360, h: 470, settings: { job: 'objects', mirror: false } },
      {
        id: 't_next', type: 'sticky', x: 390, y: 714, w: 360, h: 230,
        settings: { colour: 'green', text: 'Try next: open the code of the box that draws, and give round the value 18: the squares become circles. Then choose the colour of the cups.' },
      },
      { id: 't_count', type: 'code', x: 790, y: 220, w: 430, h: 470, settings: { code: COUNT, about: 'Counts the things by name.', folded: false } },
      { id: 't_draw', type: 'code', x: 790, y: 714, w: 430, h: 130, settings: { code: DRAW, about: 'Draws one square for each thing.', folded: true } },
      { id: 't_chart', type: 'preview', x: 1260, y: 220, w: 500, h: 470, settings: { mode: 'svg', source: EXAMPLE, locked: false } },
      { id: 't_minute', type: 'preview', x: 1260, y: 714, w: 500, h: 500, settings: { mode: 'p5', source: MINUTE, w: 640, h: 400, live: false, locked: false } },
    ],
    wires: [
      { from: 't_watch', to: 't_count', port: 'in' },
      { from: 't_count', to: 't_draw', port: 'in' },
      { from: 't_draw', to: 't_chart', port: 'content' },
    ],
  },
};
