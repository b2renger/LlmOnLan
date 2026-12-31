// lol-colours.mjs — how well one colour is read on another, and a person's own five colours in the place of a style's palette
// (MOTION_IDEAS_PLAN step 6). No page and no canvas here: the page of a film (lol-film.mjs, lol-styles.mjs) and LlmOnLan's own window
// (renderer/chat/ui/film-colours.mjs) go by the same words and the same rule.
import { mix } from './lol-shapes.mjs';

export const rgb = (/** @type {string} */ c) => [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16));
export const blend = (/** @type {string} */ a, /** @type {string} */ b, /** @type {number} */ p) => { const [u, v] = [rgb(a), rgb(b)]; return `#${u.map((x, i) => Math.min(255, Math.round(mix(x, v[i], p))).toString(16).padStart(2, '0')).join('')}`; };
/** How light a colour is, from 0 to 1, as the web measures it. */
export const light = (/** @type {number[]} */ c) => { const [r, g, d] = c.map((x) => { const y = x / 255; return y <= 0.03928 ? y / 12.92 : ((y + 0.055) / 1.055) ** 2.4; }); return 0.2126 * r + 0.7152 * g + 0.0722 * d; };
const apart = (/** @type {number} */ p, /** @type {number} */ q) => (Math.max(p, q) + 0.05) / (Math.min(p, q) + 0.05);
/** How well one colour is read on another, the web's own measure: 1 the same, 21 black on white. @param {string} a @param {string} b */
export const contrast = (a, b) => apart(light(rgb(a)), light(rgb(b)));
/** Under this, one is not read on the other: for the check of a film, and for the form where a person gives their colours. */
export const FAINT = 2.4;
/** The same, of two colours as numbers. @param {number[]} a @param {number[]} b */
export const faint = (a, b) => apart(light(a), light(b)) < FAINT;

/** Whether letters are read over a picture that moves: at every look at it, one point in twenty at most is under 3 to 1 (what the web asks of big letters) with
 *  each of their inks, a fill and its outline being two. Busy, too light or too dark are one question here. @param {string[]} inks @param {number[][][]} looks the points under them, a list for each look @param {boolean} [print] an ink printed over it */
export const reads = (inks, looks, print = false) => looks.every((px) => px.filter((p) => inks.every((k) => apart(light(print ? rgb(k).map((v, i) => v * p[i] / 255) : rgb(k)), light(p)) < 3)).length <= px.length / 20);

/** What a person gives: the background, the ink (the words), and three colours. film.json's "colors". */
export const FIVE = Object.freeze(['ground', 'ink', 'a', 'b', 'c']);
/** `1F4FA3`, ` #1f4fa3 ` → `#1f4fa3`, and '' for what is no colour. @param {any} v */
export const asColour = (v) => { const m = /^#?([0-9a-f]{6})$/i.exec(String(v ?? '').trim()); return m ? `#${m[1].toLowerCase()}` : ''; };
/** "colors" as a film's list has it, whoever wrote it. @param {any} v @returns {{five: Record<string, string>|null, wrong: string, is: string}} `wrong`: the first of the five that is no colour, and what stands there */
export function readColors(v) {
  if (v === undefined || v === null) return { five: null, wrong: '', is: '' };
  const wrong = FIVE.find((x) => !asColour(v[x])); if (wrong) return { five: null, wrong, is: v[wrong] === undefined ? '' : String(v[wrong]).slice(0, 40) };
  return { five: Object.fromEntries(FIVE.map((x) => [x, asColour(v[x])])), wrong: '', is: '' };
}
/** The five as a style draws them. A print needs a light paper, and neon the dark: there the background and the ink change places when they
 *  are the other way round, and a colour too dark to shine is made lighter. @param {string} name the style @param {Record<string, string>} five */
export function asDrawn(name, five) {
  const night = contrast(five.ground, '#000000') < contrast(five.ink, '#000000'); const turn = name === 'riso' ? night : name === 'neon' && !night;
  const now = turn ? { ...five, ground: five.ink, ink: five.ground } : { ...five };
  if (name === 'neon') { now.ground = blend(now.ground, '#000000', 0.55); for (const x of ['a', 'b', 'c']) for (let i = 0; i < 24 && contrast(now[x], now.ground) < 2 * FAINT; i += 1) now[x] = Math.max(...rgb(now[x])) < 255 ? blend('#000000', now[x], 1.12) : blend(now[x], '#ffffff', 0.1); }
  return now;
}
/** The pairs of the five that are too close to read in this style: the ink and the background; then a colour that is read on neither of them, or is the background but for a shade. @param {string} name @param {Record<string, string>} five @returns {[string, string][]} */
export function tooClose(name, five) {
  const now = asDrawn(name, five); const close = (/** @type {string} */ x, /** @type {string} */ y) => contrast(now[x], now[y]) < FAINT; const same = (/** @type {string} */ x) => { const [p, q] = [rgb(now[x]), rgb(now.ground)]; return p.every((v, i) => Math.abs(v - q[i]) < 24); };
  if (close('ink', 'ground')) return [['ink', 'ground']];
  return FIVE.slice(2).filter((x) => same(x) || (close(x, 'ground') && close(x, 'ink'))).map((x) => [x, 'ground']);
}
