// @ts-check
// Template: What changed? (owner, 2027-01-01: "example computer graphs about vision algorithm"; COMPUTER_SENSES_PLAN step 5). Two pictures of one
// place, and the algorithm behind most motion detectors: subtract, keep what is big, put together the points that touch, draw a box round each
// group. Plain JavaScript in the sandbox: no model, no farm. It says where, never what: the sticky says so, and how to ask a model.

import { BEFORE, AFTER } from './table-pictures.mjs';
import { PICTURE } from './see-an-edge.mjs';

const SUBTRACT = [
  '// How far apart are the two colours of a point, before and after? The same: black.',
  'return Promise.all([read(inputs.in[0]), read(inputs.in[1])]).then(([a, b]) => {',
  '  if (a.w !== b.w || a.h !== b.h) throw new Error("The two pictures must have the same shape.");',
  '  const v = [];',
  '  for (let i = 0; i < a.w * a.h; i++) {',
  '    v[i] = Math.hypot(a.px[4 * i] - b.px[4 * i], a.px[4 * i + 1] - b.px[4 * i + 1], a.px[4 * i + 2] - b.px[4 * i + 2]);',
  '  }',
  '  return show(a.w, a.h, v);',
  '});',
].join('\n');

const KEEP = [
  '// A shadow moves a little, a thing moves a lot. Keep only what is above the number, in white.',
  'const least = Number(inputs.in.find((x) => Number(x) > 0)) || 45;',
  'return read(inputs.in[0]).then(({ w, h, v }) => show(w, h, v.map((n) => (n > least ? 255 : 0))));',
].join('\n');

const GROUP = [
  '// White points that touch are one group. Start on one, go to its neighbours, then to theirs, until none is left.',
  'const near = 3, smallest = 150;             // how close is "touching", and what is too small to matter',
  'const part = (n) => Math.round(n * 1000) / 1000;             // a place is a part of the picture, 0 to 1',
  'return read(inputs.in[0]).then(({ w, h, v }) => {',
  '  const seen = new Uint8Array(w * h), groups = [];',
  '  for (let start = 0; start < w * h; start++) {',
  '    if (v[start] < 128 || seen[start]) continue;',
  '    const todo = [start]; seen[start] = 1;',
  '    let x0 = w, y0 = h, x1 = 0, y1 = 0, points = 0;',
  '    while (todo.length) {',
  '      const i = todo.pop(), x = i % w, y = (i - x) / w;',
  '      points++; x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y);',
  '      for (let b = -near; b <= near; b++) for (let a = -near; a <= near; a++) {',
  '        const nx = x + a, ny = y + b, n = ny * w + nx;',
  '        if (nx >= 0 && ny >= 0 && nx < w && ny < h && v[n] > 128 && !seen[n]) { seen[n] = 1; todo.push(n); }',
  '      }',
  '    }',
  '    if (points >= smallest) groups.push({ x: part(x0 / w), y: part(y0 / h), w: part((x1 - x0) / w), h: part((y1 - y0) / h) });',
  '  }',
  '  return { count: groups.length, groups };',
  '});',
].join('\n');

const DRAW = [
  '// The picture of after, and a box round each group.',
  'const photo = inputs.in.find((x) => x && x.dataUrl), { groups } = inputs.in.find((x) => x && x.groups);',
  'return read(photo).then(({ w, h, small }) => {',
  '  const boxes = groups.map((g, i) => {',
  '    const x = g.x * w - 6, y = g.y * h - 6;',
  '    return `<rect x="${x}" y="${y}" width="${g.w * w + 12}" height="${g.h * h + 12}" rx="6" fill="none" stroke="#111" stroke-width="3"/>`',
  '      + `<circle cx="${x}" cy="${y}" r="11" fill="#111"/><text x="${x}" y="${y + 5}" font-family="sans-serif" font-size="14" font-weight="700" text-anchor="middle" fill="#fff">${i + 1}</text>`;',
  '  });',
  '  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}"><image width="${w}" height="${h}" href="${small}"/>${boxes.join("")}</svg>`;',
  '});',
].join('\n');

const view = { mode: 'svg', w: 480, h: 360 };
/** @param {string} id @param {number} x @param {string} about @param {string} code */
const step = (id, x, about, code) => ({ id, type: 'code', x, y: 250, w: 440, h: 130, settings: { code: code + '\n' + PICTURE, about, folded: true } });
/** @param {string} id @param {number} x @param {any} [settings] */
const look = (id, x, settings = view) => ({ id, type: 'preview', x, y: 410, w: 440, h: 460, settings });

export default {
  id: 'what-changed',
  title: 'What changed?',
  subtitle: 'Two pictures of one place: the computer puts a box round each difference. No model.',
  needsFarm: 'no',
  generations: 0,
  doc: {
    lolgraph: 2,
    title: 'What changed?',
    view: { x: 16, y: 8, zoom: 0.395 },
    parts: [
      { id: 'd_title', type: 'title', x: 40, y: 24, w: 700, h: 106, settings: { text: 'What changed?', size: 'l' } },
      { id: 'd_sub', type: 'title', x: 40, y: 140, w: 900, h: 84, settings: { text: 'Somebody passed by this table. Find the differences yourself first, then press Run all.', size: 's' } },
      { id: 'd_before', type: 'image', x: 40, y: 250, w: 440, h: 430, settings: { dataUrl: BEFORE, name: 'before.jpg', w: 640, h: 480 } },
      { id: 'd_after', type: 'image', x: 40, y: 740, w: 440, h: 430, settings: { dataUrl: AFTER, name: 'after.jpg', w: 640, h: 480 } },
      step('d_minus', 540, '1. Subtract one picture from the other', SUBTRACT), look('d_see1', 540),
      step('d_keep', 1040, '2. Keep only the big differences', KEEP), look('d_see2', 1040),
      step('d_group', 1540, '3. Points that touch make one group', GROUP), look('d_see3', 1540, { mode: 'auto' }),
      step('d_draw', 2040, '4. Draw a box round each group', DRAW), look('d_see4', 2040),
      { id: 'd_least', type: 'note', x: 540, y: 910, w: 440, h: 130, settings: { text: '45', locked: false } },
      { id: 'd_change', type: 'sticky', x: 1040, y: 910, w: 440, h: 260, settings: { colour: 'yellow', text: 'What to change first\n\n1. Write 10 instead of 45 and run again: the shadows count too.\n2. Put two pictures of your own. Hold the camera still: if it moves, everything changes.' } },
      { id: 'd_why', type: 'sticky', x: 1540, y: 910, w: 440, h: 260, settings: { colour: 'slate', text: 'It finds where, never what. The mug that moved counts twice: the place it left, and the place it took.' } },
      { id: 'd_next', type: 'sticky', x: 2040, y: 910, w: 440, h: 260, settings: { colour: 'green', text: 'Try next: wire the last picture into an Instruction, and ask the farm’s model “What changed in each box?”. The algorithm finds the place, the model gives it a name.' } },
    ],
    wires: [
      { from: 'd_before', to: 'd_minus', port: 'in' }, { from: 'd_after', to: 'd_minus', port: 'in' }, { from: 'd_minus', to: 'd_see1', port: 'content' },
      { from: 'd_minus', to: 'd_keep', port: 'in' }, { from: 'd_least', to: 'd_keep', port: 'in' }, { from: 'd_keep', to: 'd_see2', port: 'content' },
      { from: 'd_keep', to: 'd_group', port: 'in' }, { from: 'd_group', to: 'd_see3', port: 'content' },
      { from: 'd_group', to: 'd_draw', port: 'in' }, { from: 'd_after', to: 'd_draw', port: 'in' }, { from: 'd_draw', to: 'd_see4', port: 'content' },
    ],
  },
};
