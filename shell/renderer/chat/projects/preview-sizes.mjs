// @ts-check
// PREVIEW_SIZES_PLAN (approved by the owner 2026-12-09 10:50, "the six"): the project's Preview at a screen's size. The
// frame gets that size in CSS pixels, so the page's media queries, `innerWidth` and a canvas's size are that screen's;
// it is scaled down to fit the panel, never up. Pixel density, touch and the browser's name are not emulated: those are
// the browser's own device mode (Open in browser). PURE: no DOM here; ui/project-panel.mjs applies it.

/** Fit (today's frame), the six sizes of the plan, and Custom. */
export const SIZES = Object.freeze([
  { id: 'fit', w: 0, h: 0 },
  { id: 'phone', w: 390, h: 844 },
  { id: 'tablet', w: 820, h: 1180 },
  { id: 'laptop', w: 1366, h: 768 },
  { id: 'projector', w: 1280, h: 720 },
  { id: 'desktop', w: 1920, h: 1080 },
  { id: 'custom', w: 1024, h: 768 },
]);

export const SIDE_MIN = 200;
export const SIDE_MAX = 4000;

/** PURE: a side a person typed, as a whole number of pixels within bounds; `fallback` for what is not a number.
 * @param {any} n @param {number} fallback @returns {number} */
export function side(n, fallback) {
  const v = Math.round(Number(n));
  if (n === '' || n == null || !Number.isFinite(v)) return fallback;
  return Math.min(SIDE_MAX, Math.max(SIDE_MIN, v));
}

/**
 * PURE: the size a choice shows, or null for Fit (and for anything unknown, which falls back to it).
 * @param {{id: string, w?: any, h?: any, turned?: boolean}|null|undefined} choice
 * @returns {{w: number, h: number}|null}
 */
export function sizeOf(choice) {
  const preset = choice ? SIZES.find((s) => s.id === choice.id) : null;
  if (!preset || preset.id === 'fit') return null;
  const w = preset.id === 'custom' ? side(choice && choice.w, preset.w) : preset.w;
  const h = preset.id === 'custom' ? side(choice && choice.h, preset.h) : preset.h;
  return choice && choice.turned ? { w: h, h: w } : { w, h };
}

/** PURE: the scale that fits w × h in the box: never above 1 (a small screen is shown at its size, not blown up).
 * @param {number} w @param {number} h @param {number} boxW @param {number} boxH @returns {number} */
export function fitScale(w, h, boxW, boxH) {
  if (!(w > 0 && h > 0 && boxW > 0 && boxH > 0)) return 1;
  return Math.min(1, boxW / w, boxH / h);
}
