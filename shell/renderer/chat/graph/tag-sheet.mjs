// @ts-check
// A sheet of twelve printed tags (docs/plans/TEACH_A_MODEL_PLAN.md step 1), for a Watch box that looks for them. PURE: a PDF as
// text, because a PDF is what a printer prints at its true size. Tags 1 to 12 of AprilTag's family 36h11, the one
// sandbox/eye.js reads; docs/spike/runs/teach reads this very sheet back with OpenCV.

/** 36 cells each, row after row from the top left one, 1 is white: read from OpenCV 4.14.0's own table. */
const CODES = ['92d18fe9b', '7089014bb', '193979e27', '44153d3d7', '35cd5b8cf', 'a10ba56a0', '2b874a608', 'b57fb8d44', '4e20b5a64', '61d897f2c', 'ab3469ffc', '594ca45c2'];
export const TAG_CM = 5;

/** The cells of tag `n` (1 to 12), its black edge included: eight rows of eight, true where it is black. @param {number} n @returns {boolean[][]} */
export function tagCells(n) {
  const bits = BigInt(`0x${CODES[n - 1]}`).toString(2).padStart(36, '0');
  return Array.from({ length: 8 }, (_, y) => Array.from({ length: 8 }, (_, x) => x < 1 || y < 1 || x > 6 || y > 6 || bits[(y - 1) * 6 + x - 1] === '0'));
}

/** An A4 page: three tags by four, each with its white edge and a thin line to cut along. @returns {string} the PDF's text, ASCII only */
export function tagSheet() {
  const CM = 72 / 2.54, WIDE = 21, TALL = 29.7, STEP = 6.5, LEFT = 0.75, TOP = 2.7, cell = TAG_CM / 8;
  const n = (/** @type {number} */ cm) => String(Math.round(cm * CM * 1000) / 1000);
  /** From the page's top left, in cm. @param {number} x @param {number} y @param {number} w @param {number} h */
  const box = (x, y, w, h) => `${n(x)} ${n(TALL - y - h)} ${n(w)} ${n(h)} re`;
  const say = (/** @type {number} */ x, /** @type {number} */ y, /** @type {number} */ size, /** @type {string} */ words) => `BT /F ${size} Tf ${n(x)} ${n(TALL - y)} Td (${words}) Tj ET`;
  const out = [
    '0 g', say(LEFT, 1, 11, 'Printed tags for a Watch box. Print at 100 %, not "fit to page", on paper that does not shine. Keep the white edge.'),
    box(LEFT, 1.35, 10, 0.06), 'f', say(LEFT, 1.85, 9, `This line is 10 cm long, and a black square ${TAG_CM} cm. If yours are not, write the size of your black square in the box.`),
  ];
  CODES.forEach((_, i) => {
    const x = LEFT + (i % 3) * STEP, y = TOP + Math.floor(i / 3) * STEP, left = x + (STEP - TAG_CM) / 2, top = y + 0.65;
    out.push('0.75 G 0.3 w', box(x, y, STEP, STEP), 'S 0 g');
    // A row's black cells as one piece each: two cells drawn apart show a white hair between them on some printers.
    tagCells(i + 1).forEach((row, r) => { for (let a = 0; a < 8; a++) { if (!row[a]) continue; let b = a; while (b < 7 && row[b + 1]) b++; out.push(box(left + a * cell, top + r * cell, (b - a + 1) * cell, cell)); a = b; } });
    out.push('f', say(x + 0.15, y + STEP - 0.12, 8, `tag ${i + 1}`));
  });
  const page = out.join('\n'), objects = [
    '<< /Type /Catalog /Pages 2 0 R >>', '<< /Type /Pages /Kids [3 0 R] /Count 1 >>',
    `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${n(WIDE)} ${n(TALL)}] /Contents 4 0 R /Resources << /Font << /F 5 0 R >> >> >>`,
    `<< /Length ${page.length} >>\nstream\n${page}\nendstream`, '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>',
  ];
  let pdf = '%PDF-1.4\n';
  const at = objects.map((o, i) => { const here = pdf.length; pdf += `${i + 1} 0 obj\n${o}\nendobj\n`; return here; }), end = pdf.length;
  return `${pdf}xref\n0 6\n0000000000 65535 f \n${at.map((a) => `${String(a).padStart(10, '0')} 00000 n \n`).join('')}trailer\n<< /Size 6 /Root 1 0 R >>\nstartxref\n${end}\n%%EOF\n`;
}
