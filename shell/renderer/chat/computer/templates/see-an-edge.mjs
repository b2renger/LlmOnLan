// @ts-check
// Template: See an edge (owner, 2027-01-01: "example computer graphs about vision algorithm"; COMPUTER_SENSES_PLAN step 5). The oldest
// algorithm of computer vision, one step a box, and the picture after each step: grey, soften, compare the neighbours (Sobel, 1968), keep what
// is strong. Plain JavaScript in the sandbox: no model, no farm, nothing leaves the computer. Each box hands its picture to the next one as
// the SVG that its Preview shows, so a Preview can be taken away without breaking the chain.

import { BEFORE } from './table-pictures.mjs';

/** The end of every box that works on a picture: read one, show one. 480 points on the longest side: quick, and under 1 MB. */
export const PICTURE = [
  '',
  '// ---- the same in every box: a picture in, a picture out ----',
  'function read(from) {',
  '  const url = typeof from === "string" ? (/href="([^"]+)"/.exec(from) || [])[1] : from && from.dataUrl;',
  '  if (!url) throw new Error("No picture arrived here.");',
  '  const img = new Image(); img.src = url;',
  '  return img.decode().then(() => {',
  '    const k = Math.min(1, 480 / Math.max(img.width, img.height));',
  '    const w = Math.round(img.width * k), h = Math.round(img.height * k);',
  '    const g = Object.assign(document.createElement("canvas"), { width: w, height: h }).getContext("2d");',
  '    g.drawImage(img, 0, 0, w, h);',
  '    const px = g.getImageData(0, 0, w, h).data;               // red, green, blue, opacity, 0 to 255, point after point',
  '    return { w, h, px, v: Array.from({ length: w * h }, (_, i) => px[4 * i]), small: g.canvas.toDataURL("image/jpeg", 0.9) };',
  '  });',
  '}',
  'function show(w, h, v) {                                        // v: one number for each point, 0 black, 255 white',
  '  const c = Object.assign(document.createElement("canvas"), { width: w, height: h }), g = c.getContext("2d"), d = g.createImageData(w, h);',
  '  v.forEach((n, i) => { d.data[4 * i] = d.data[4 * i + 1] = d.data[4 * i + 2] = n; d.data[4 * i + 3] = 255; });',
  '  g.putImageData(d, 0, 0);',
  '  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}"><image width="${w}" height="${h}" href="${c.toDataURL("image/png")}"/></svg>`;',
  '}',
].join('\n');

const GREY = [
  '// A point of a picture is three numbers: red, green and blue.',
  '// Make one of them: how light the point is. Our eye sees green best, so green counts most.',
  'return read(inputs.in[0]).then(({ w, h, px }) => {',
  '  const v = [];',
  '  for (let i = 0; i < w * h; i++) {',
  '    v[i] = 0.30 * px[4 * i] + 0.59 * px[4 * i + 1] + 0.11 * px[4 * i + 2];',
  '  }',
  '  return show(w, h, v);',
  '});',
].join('\n');

const SOFTEN = [
  '// Each point becomes the mean of itself and its eight neighbours.',
  '// The grain goes, the big shapes stay. Try 0 times, then 10.',
  'const times = 2;',
  'return read(inputs.in[0]).then(({ w, h, v }) => {',
  '  for (let n = 0; n < times; n++) {',
  '    const was = v.slice();',
  '    for (let y = 1; y < h - 1; y++) for (let x = 1; x < w - 1; x++) {',
  '      let sum = 0;',
  '      for (let b = -1; b <= 1; b++) for (let a = -1; a <= 1; a++) sum += was[(y + b) * w + x + a];',
  '      v[y * w + x] = sum / 9;',
  '    }',
  '  }',
  '  return show(w, h, v);',
  '});',
].join('\n');

const COMPARE = [
  '// An edge is a place where the light jumps. At each point, compare its right with its left,',
  '// then what is under it with what is above. No jump: black. A big jump: white.',
  'return read(inputs.in[0]).then(({ w, h, v }) => {',
  '  const at = (x, y) => v[y * w + x];',
  '  const out = new Array(w * h).fill(0);',
  '  for (let y = 1; y < h - 1; y++) for (let x = 1; x < w - 1; x++) {',
  '    const across = at(x + 1, y - 1) + 2 * at(x + 1, y) + at(x + 1, y + 1)',
  '                 - at(x - 1, y - 1) - 2 * at(x - 1, y) - at(x - 1, y + 1);',
  '    const down   = at(x - 1, y + 1) + 2 * at(x, y + 1) + at(x + 1, y + 1)',
  '                 - at(x - 1, y - 1) - 2 * at(x, y - 1) - at(x + 1, y - 1);',
  '    out[y * w + x] = Math.hypot(across, down);',
  '  }',
  '  return show(w, h, out);',
  '});',
].join('\n');

const DECIDE = [
  '// Yes or no: a jump bigger than the number is a line, in black. All the rest is paper.',
  'const least = Number(inputs.in.find((x) => Number(x) > 0)) || 40;',
  'return read(inputs.in[0]).then(({ w, h, v }) => show(w, h, v.map((n) => (n > least ? 25 : 248))));',
].join('\n');

const view = { mode: 'svg', w: 480, h: 360 };
/** @param {string} id @param {number} x @param {string} about @param {string} code */
const step = (id, x, about, code) => ({ id, type: 'code', x, y: 250, w: 440, h: 130, settings: { code: code + '\n' + PICTURE, about, folded: true } });
/** @param {string} id @param {number} x */
const look = (id, x) => ({ id, type: 'preview', x, y: 410, w: 440, h: 460, settings: view });

export default {
  id: 'see-an-edge',
  title: 'See an edge',
  subtitle: 'How a computer finds the outline of things, in four steps you can read. No model.',
  needsFarm: 'no',
  generations: 0,
  doc: {
    lolgraph: 2,
    title: 'See an edge',
    view: { x: 16, y: 8, zoom: 0.395 },
    parts: [
      { id: 'v_title', type: 'title', x: 40, y: 24, w: 700, h: 106, settings: { text: 'See an edge', size: 'l' } },
      { id: 'v_sub', type: 'title', x: 40, y: 140, w: 900, h: 84, settings: { text: 'A computer has no idea what a mug is. It sees numbers, and looks for the places where they jump.', size: 's' } },
      { id: 'v_photo', type: 'image', x: 40, y: 250, w: 440, h: 430, settings: { dataUrl: BEFORE, name: 'table.jpg', w: 640, h: 480 } },
      step('v_grey', 540, '1. Grey: one number for each point', GREY), look('v_see1', 540),
      step('v_soft', 1040, '2. Soften: the mean of the neighbours', SOFTEN), look('v_see2', 1040),
      step('v_jump', 1540, '3. Compare: where does the light jump?', COMPARE), look('v_see3', 1540),
      step('v_line', 2040, '4. Decide: which jumps are a line?', DECIDE), look('v_see4', 2040),
      { id: 'v_least', type: 'note', x: 1540, y: 910, w: 440, h: 130, settings: { text: '40', locked: false } },
      { id: 'v_change', type: 'sticky', x: 40, y: 910, w: 440, h: 230, settings: { colour: 'yellow', text: 'What to change first\n\n1. Press Run all: it works on this computer, with no model.\n2. Write 15 instead of 40, then 120, and run again: too many lines, then too few.\n3. Drop your own photo on the Image box.' } },
      { id: 'v_why', type: 'sticky', x: 540, y: 910, w: 440, h: 180, settings: { colour: 'slate', text: 'Each box holds its code: press “Show the code”. The part that matters is at the top, and it is short.' } },
      { id: 'v_next', type: 'sticky', x: 1040, y: 910, w: 440, h: 180, settings: { colour: 'green', text: 'Try next: in step 2, soften 0 times, then 10. What happens to the lines? Then open the template “What changed?”.' } },
    ],
    wires: [
      { from: 'v_photo', to: 'v_grey', port: 'in' }, { from: 'v_grey', to: 'v_see1', port: 'content' },
      { from: 'v_grey', to: 'v_soft', port: 'in' }, { from: 'v_soft', to: 'v_see2', port: 'content' },
      { from: 'v_soft', to: 'v_jump', port: 'in' }, { from: 'v_jump', to: 'v_see3', port: 'content' },
      { from: 'v_jump', to: 'v_line', port: 'in' }, { from: 'v_least', to: 'v_line', port: 'in' }, { from: 'v_line', to: 'v_see4', port: 'content' },
    ],
  },
};
