// @ts-check
// What was found in a picture: names and boxes (docs/plans/COMPUTER_SENSES_PLAN.md). PURE.
//
// One shape for two doors, so a sketch written for one works with the other: "Where is it?" (an Instruction the
// farm's model answers, graph/parts/creative.mjs) and Watch (graph/parts/watch.mjs, on this computer) both say
//
//   { count: 2, found: [{ what: 'cup', x: 0.12, y: 0.40, w: 0.10, h: 0.16 }, …] }
//
// x and y are the box's top left corner and w and h its size, as parts of the picture (0 to 1), so a sketch of any
// size multiplies by its own width and height.

/** What the MODEL is asked for. The sides are named because models disagree about the order of four bare numbers (Qwen
 * writes x first, Gemma y first), and whole numbers out of 1000 are how both were taught to point. An Instruction
 * holding exactly this text is the "Where is it?" preset. */
export const FOUND_SCHEMA = JSON.stringify({
  type: 'object',
  properties: {
    found: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          what: { type: 'string' },
          left: { type: 'integer' }, top: { type: 'integer' }, right: { type: 'integer' }, bottom: { type: 'integer' },
        },
        required: ['what', 'left', 'top', 'right', 'bottom'],
      },
    },
  },
  required: ['found'],
}, null, 2);

/** @typedef {{what: string, number?: number, x: number, y: number, w: number, h: number}} Found */

const part = (/** @type {number} */ n) => Math.min(1, Math.max(0, n));
/** Four decimals: a tenth of a pixel in a 1000-pixel picture, and a value a person can read. */
export const round4 = (/** @type {number} */ n) => Math.round(n * 10000) / 10000;

/** The model's answer as the shape above: sides out of 1000 become parts of the picture, a side written the wrong way round
 * is turned, and a box with no surface is dropped. @param {any} answer @returns {{count: number, found: Found[]}} */
export function foundOf(answer) {
  /** @type {Found[]} */ const found = [];
  for (const f of answer && Array.isArray(answer.found) ? answer.found : []) {
    const [l, t, r, b] = [f && f.left, f && f.top, f && f.right, f && f.bottom].map((n) => part(Number(n) / 1000));
    const box = { what: String((f && f.what) || '').trim(), x: round4(Math.min(l, r)), y: round4(Math.min(t, b)), w: round4(Math.abs(r - l)), h: round4(Math.abs(b - t)) };
    if (box.w > 0 && box.h > 0) found.push(box);
  }
  return { count: found.length, found };
}

/** The found things of a value's data, or null when it holds none (any other JSON). @param {any} data @returns {Found[]|null} */
export function foundIn(data) {
  const list = data && typeof data === 'object' && Array.isArray(data.found) ? data.found : null;
  return list && list.every((/** @type {any} */ f) => f && [f.x, f.y, f.w, f.h].every(Number.isFinite)) ? list : null;
}

/** Draws the boxes and their names over a picture already painted on `g`, `w` by `h` pixels.
 * @param {any} g a 2D canvas context @param {number} w @param {number} h @param {Found[]} found
 * @param {{line: string, ink: string}} colours the box and its name's ground, and the name */
export function drawFound(g, w, h, found, colours) {
  const size = Math.max(11, Math.round(Math.max(w, h) / 45));
  g.save();
  g.font = `600 ${size}px sans-serif`;
  g.textBaseline = 'top';
  for (const f of found) {
    const x = f.x * w, y = f.y * h;
    // Two lines, a light one under the coloured one, so a box shows on any picture.
    const line = Math.max(2, size / 6);
    for (const [colour, width] of /** @type {[string, number][]} */ ([[colours.ink, line * 2], [colours.line, line]])) {
      g.strokeStyle = colour;
      g.lineWidth = width;
      g.strokeRect(x, y, f.w * w, f.h * h);
    }
    const name = f.number ? `${f.what} ${f.number}` : f.what;
    if (!name) continue;
    const wide = g.measureText(name).width + size * 0.6, tall = size * 1.4;
    const top = y >= tall ? y - tall : y;                        // above the box, or inside it at the picture's top edge
    const left = Math.max(0, Math.min(x, w - wide));
    g.fillStyle = colours.line;
    g.fillRect(left, top, wide, tall);
    g.fillStyle = colours.ink;
    g.fillText(name, left + size * 0.3, top + size * 0.2);
  }
  g.restore();
}
