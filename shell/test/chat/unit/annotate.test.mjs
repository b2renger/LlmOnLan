// @ts-check
// VIBE_ANNOTATE step 2 (projects/annotate.mjs): the marks, how they are drawn, the picture's name and the message.
import assert from 'node:assert/strict';
import { drawMarks, isMark, placesOf, annotationName, annotationMessage, MARK_COLOR } from '../../../renderer/chat/projects/annotate.mjs';

/** A 2D context that records what it is asked to draw. */
function recorder() {
  /** @type {any[]} */ const calls = [];
  const ctx = /** @type {any} */ ({ calls });
  for (const k of ['beginPath', 'rect', 'ellipse', 'moveTo', 'lineTo', 'stroke']) ctx[k] = (/** @type {any[]} */ ...a) => calls.push([k, ...a.map((v) => (typeof v === 'number' ? Math.round(v * 10) / 10 : v))]);
  return ctx;
}

export default (/** @type {any} */ test) => {
  test('annotate: each tool draws its shape in the one red, from where the drag started to where it ended', () => {
    const ctx = recorder();
    drawMarks(ctx, [
      { tool: 'rect', points: [{ x: 120, y: 80 }, { x: 20, y: 20 }] },
      { tool: 'circle', points: [{ x: 0, y: 0 }, { x: 40, y: 20 }] },
      { tool: 'arrow', points: [{ x: 0, y: 0 }, { x: 100, y: 0 }] },
      { tool: 'free', points: [{ x: 1, y: 1 }, { x: 2, y: 3 }, { x: 4, y: 4 }] },
    ]);
    assert.equal(ctx.strokeStyle, MARK_COLOR);
    assert.equal(ctx.lineWidth, 3);
    const shapes = ctx.calls.filter((/** @type {any[]} */ c) => c[0] !== 'beginPath');
    assert.deepEqual(shapes[0], ['rect', 20, 20, 100, 60], 'a rectangle dragged up-left is the same rectangle');
    assert.deepEqual(shapes[2], ['ellipse', 20, 10, 20, 10, 0, 0, 6.3], 'a circle fits the dragged box');
    // The arrow: its shaft, then a head of two strokes back from the tip.
    assert.deepEqual(shapes.slice(4, 6), [['moveTo', 0, 0], ['lineTo', 100, 0]]);
    const head = shapes.slice(6, 10);
    assert.deepEqual(head.map((/** @type {any[]} */ c) => c[0]), ['moveTo', 'lineTo', 'moveTo', 'lineTo']);
    assert.ok(head[1][1] < 100 && head[3][1] < 100 && head[1][2] === -head[3][2], `the head points back, both sides: ${JSON.stringify(head)}`);
    assert.deepEqual(shapes.slice(11, 14), [['moveTo', 1, 1], ['lineTo', 2, 3], ['lineTo', 4, 4]], 'a free line goes through every point');
    assert.equal(ctx.calls.filter((/** @type {any[]} */ c) => c[0] === 'stroke').length, 4, 'one stroke a mark');
  });

  test('annotate: a click without a drag is no mark; a drag is', () => {
    assert.equal(isMark({ tool: 'rect', points: [{ x: 5, y: 5 }] }), false);
    /** @param {any} tool @param {number[]} p */ const mark = (tool, ...p) => ({ tool, points: [{ x: p[0], y: p[1] }, { x: p[2], y: p[3] }] });
    assert.equal(placesOf([], 900, 600), ''); assert.equal(placesOf([mark('rect', 100, 400, 250, 590)], 900, 600), 'bottom left'); assert.equal(placesOf([mark('circle', 400, 250, 500, 350)], 900, 600), 'middle');
    assert.equal(placesOf([mark('arrow', 100, 500, 899, 5), mark('rect', 880, 200, 900, 400), mark('rect', 880, 210, 900, 390)], 900, 600), 'top right and right', 'an arrow is where it points; a place is said once');
    assert.equal(isMark({ tool: 'rect', points: [{ x: 5, y: 5 }, { x: 6, y: 6 }] }), false, 'a 1-pixel jitter');
    assert.equal(isMark({ tool: 'arrow', points: [{ x: 5, y: 5 }, { x: 40, y: 5 }] }), true);
    assert.equal(isMark({ tool: 'free', points: [{ x: 5, y: 5 }, { x: 6, y: 5 }, { x: 6, y: 6 }] }), true, 'a little scribble counts');
  });

  test('annotate: the picture is named by the local date and time under refs/annotations/, never over one there', () => {
    const now = new Date(2026, 11, 1, 3, 9, 7);
    assert.equal(annotationName(now, []), 'refs/annotations/20261201-030907.jpg');
    assert.equal(annotationName(now, ['refs/annotations/20261201-030907.jpg']), 'refs/annotations/20261201-030907-2.jpg', 'two sent in one second');
  });

  test('annotate: the message is the comment, then the sentence naming the picture and the page', () => {
    assert.equal(annotationMessage('  make this blue ', 'refs/annotations/x.jpg', 'index.html'),
      'make this blue\n\nThe marked screenshot of the page is refs/annotations/x.jpg; the red marks show what to change; read it with read_image. The page is index.html.');
    assert.match(annotationMessage('', 'refs/annotations/x.jpg', 'about.html'), /^The marked screenshot of the page is refs\/annotations\/x\.jpg; .* The page is about\.html\.$/, 'no comment: the sentence alone');
  });
};
