// @ts-check
// PREVIEW_SIZES_PLAN (projects/preview-sizes.mjs): the six sizes the owner approved, the scale that fits one in the
// panel, Custom's bounds, and Annotate's sentence naming the screen it was seen at.
import assert from 'node:assert/strict';
import { SIZES, sizeOf, fitScale, side, SIDE_MIN, SIDE_MAX } from '../../../renderer/chat/projects/preview-sizes.mjs';
import { annotationMessage } from '../../../renderer/chat/projects/annotate.mjs';

export default (/** @type {any} */ test) => {
  test('preview sizes: Fit, the six the owner approved (2026-12-09), and Custom, in that order', () => {
    assert.deepEqual(SIZES.map((s) => s.id), ['fit', 'phone', 'tablet', 'laptop', 'projector', 'desktop', 'custom']);
    assert.deepEqual(sizeOf({ id: 'phone' }), { w: 390, h: 844 });
    assert.deepEqual(sizeOf({ id: 'tablet' }), { w: 820, h: 1180 });
    assert.deepEqual(sizeOf({ id: 'laptop' }), { w: 1366, h: 768 });
    assert.deepEqual(sizeOf({ id: 'projector' }), { w: 1280, h: 720 });
    assert.deepEqual(sizeOf({ id: 'desktop' }), { w: 1920, h: 1080 });
    assert.equal(sizeOf({ id: 'fit' }), null, 'Fit is the frame as it always was');
    assert.equal(sizeOf({ id: 'watch' }), null, 'an unknown choice falls back to Fit');
    assert.equal(sizeOf(null), null);
  });

  test('preview sizes: rotate swaps the sides; Custom keeps what was typed within 200–4000, else its default', () => {
    assert.deepEqual(sizeOf({ id: 'phone', turned: true }), { w: 844, h: 390 });
    assert.deepEqual(sizeOf({ id: 'custom', w: 600, h: 50 }), { w: 600, h: SIDE_MIN });
    assert.deepEqual(sizeOf({ id: 'custom', w: 99999, h: 700 }), { w: SIDE_MAX, h: 700 });
    assert.deepEqual(sizeOf({ id: 'custom' }), { w: 1024, h: 768 });
    assert.deepEqual(sizeOf({ id: 'custom', w: 'abc', h: '' }), { w: 1024, h: 768 }, 'not a number: the default');
    assert.equal(side('612.6', 1), 613);
  });

  test('preview sizes: a screen is scaled down to fit the panel, never up', () => {
    assert.equal(fitScale(390, 844, 800, 600), 600 / 844, 'a tall phone: its height decides');
    assert.equal(fitScale(1920, 1080, 960, 1000), 0.5, 'a wide desktop: its width decides');
    assert.equal(fitScale(390, 400, 1600, 900), 1, 'a small screen in a big panel stays at its own size');
    assert.equal(fitScale(390, 844, 0, 0), 1, 'a panel not laid out yet: no scale');
  });

  test('preview sizes: Annotate\'s sentence names the screen it was seen at, and only then', () => {
    const at = annotationMessage('the menu overlaps', 'refs/annotations/a.jpg', 'index.html', { w: 390, h: 844, name: 'Phone' });
    assert.match(at, /^the menu overlaps\n\nThe marked screenshot of the page is refs\/annotations\/a\.jpg;.*The page is index\.html\. It was seen at 390 × 844 \(Phone\)\.$/s);
    const fit = annotationMessage('', 'refs/annotations/a.jpg', 'index.html');
    assert.ok(!/seen at/.test(fit), 'Fit: no size named');
  });
};
