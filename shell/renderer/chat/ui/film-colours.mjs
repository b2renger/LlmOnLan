// @ts-check
// A person's own colours in a film (MOTION_IDEAS_PLAN step 6): the last line of LOL Motion's lists of colours, and the form it opens.
// Five colours: the background, the ink, three more. The film keeps them as "colors" in film.json, and its page draws with them
// (assets/agent-page/lol-colours.mjs, whose rule says here too what is too close to read). Nothing is asked of the agent.
import { t } from '../core/i18n.mjs';
import { FIVE, asColour, asDrawn, readColors, tooClose } from '../../../assets/agent-page/lol-colours.mjs';
import '../strings/film-colours.en.mjs';

/** The lines of the list that are no palette: the film's own colours, and the one that opens the form. */ export const OWN = 'own'; export const EDIT = 'own-edit';
/** The last ones used on this computer, in LlmOnLan's own data. */ const LAST = 'film:colours';
/** @type {Record<string, string>} */ const NAME = { ground: 'filmcol.ground', ink: 'filmcol.ink', a: 'filmcol.a', b: 'filmcol.b', c: 'filmcol.c' };
const nameOf = (/** @type {string} */ x) => t(/** @type {any} */ (NAME[x]));

/** @param {boolean} own the film has its own colours now @returns {[string, string][]} what the list of colours ends with */
export const ownLines = (own) => (own ? [[OWN, t('filmcol.now')], [EDIT, t('filmcol.again')]] : [[EDIT, t('filmcol.choose')]]);
/** What is wrong with the colours in a film's list, in a sentence, or ''. @param {any} film */
export function wrongIn(film) { const r = readColors(film && film.colors); return r.wrong ? t('filmcol.inFile', { name: nameOf(r.wrong), is: r.is || '–' }) : ''; }
/** The five colours of a style's palette. Its ink is the one of its words. @param {string} name @param {string} palette @returns {Promise<Record<string, string>>} */
export async function fiveOf(name, palette) { const { style } = await import('../../../assets/agent-page/lol-styles.mjs'); const { hex } = style(name, { palette }); return { ground: hex('ground'), ink: hex('letters'), a: hex('a'), b: hex('b'), c: hex('c') }; }
/** What the form says of five colours in this style, before they are used. @param {string} style @param {Record<string, string>} five @returns {string[]} */
export function saidOf(style, five) {
  const now = asDrawn(style, five); const moved = FIVE.some((x) => now[x] !== five[x]);
  return [...tooClose(style, five).map(([x]) => (x === 'ink' ? t('filmcol.tooCloseInk') : t('filmcol.tooClose', { name: nameOf(x) }))), ...(moved ? [style === 'neon' ? t('filmcol.neon') : t('filmcol.riso')] : [])];
}

/** The form, closed. @param {Document} doc @param {any} app @param {{style: () => string, use?: (five: Record<string, string>) => Promise<boolean>, left: () => void}} o `style`: the film's; `use`: at its button (without it there is none: the form is read by `value`); `left`: it was closed by the person */
export function coloursForm(doc, app, o) {
  /** @param {string} tag @param {string} cls @param {string} [text] @returns {any} */
  const make = (tag, cls, text) => { const e = doc.createElement(tag); e.className = cls; if (text) e.textContent = text; return e; };
  const button = (/** @type {string} */ label, /** @type {string} */ cls, /** @type {() => void} */ fn, tip = '') => { const b = make('button', `chat-proj-btn ${cls}`, label); b.type = 'button'; b.title = tip; b.addEventListener('click', fn); return b; };
  const el = make('div', 'film-own'); el.hidden = true; el.setAttribute('role', 'group'); el.setAttribute('aria-label', t('filmcol.title'));
  const says = make('p', 'chat-proj-note film-own-says'); says.setAttribute('role', 'status');
  /** @type {Record<string, {pick: any, code: any}>} */ const at = {};
  const row = make('div', 'film-own-row');
  for (const x of FIVE) {
    const pick = make('input', 'film-own-pick'); pick.type = 'color'; pick.setAttribute('aria-label', t('filmcol.pick', { name: nameOf(x) }));
    const code = make('input', 'film-in film-own-code'); code.type = 'text'; code.spellcheck = false; code.maxLength = 40; code.dataset.of = x; code.setAttribute('aria-label', t('filmcol.code', { name: nameOf(x) }));
    pick.addEventListener('input', () => { code.value = pick.value; tell(); });
    code.addEventListener('input', () => { const v = asColour(code.value); if (v) pick.value = v; tell(); });
    code.addEventListener('change', () => { code.value = asColour(code.value) || code.value; tell(x); });
    code.addEventListener('keydown', (/** @type {KeyboardEvent} */ e) => { if (e.key !== 'Enter') return; e.preventDefault(); code.value = asColour(code.value) || code.value; if (o.use) void use(); else tell(x); });      // not the start of a new film
    at[x] = { pick, code }; const both = make('span', 'film-own-both'); both.append(pick, code); const cell = make('div', 'film-field'); cell.append(make('span', '', nameOf(x)), both); row.append(cell);
  }
  const go = button(t('filmcol.use'), 'film-own-use btn-accent', () => { void use(); }, t('filmcol.tipUse')); go.hidden = !o.use;
  const last = button(t('filmcol.last'), 'film-own-last', () => { void app.repo.kvGet(LAST, null).then((/** @type {any} */ v) => { const { five } = readColors(v); if (five) fill(five); }); }, t('filmcol.tipLast')); last.hidden = true;      // until the store says that there are some (lastToo)
  const acts = make('div', 'film-acts'); acts.append(go, last, button(t('filmcol.cancel'), 'film-own-cancel', () => leave()));
  el.append(row, says, acts); el.addEventListener('keydown', (/** @type {KeyboardEvent} */ e) => { if (e.key === 'Escape') { e.stopPropagation(); leave(); } });
  const leave = () => { el.hidden = true; o.left(); };
  const written = () => Object.fromEntries(FIVE.map((x) => [x, asColour(at[x].code.value)]));
  const fill = (/** @type {Record<string, string>} */ five) => { for (const x of FIVE) { at[x].code.value = five[x]; at[x].pick.value = five[x]; } tell(); };
  /** What is said under them. A colour half typed is not refused yet: `wrong`, the field that was left. */
  function tell(wrong = '') {
    const five = written(); for (const x of FIVE) if (five[x] || x === wrong) at[x].code.setAttribute('aria-invalid', String(!five[x]));
    const no = FIVE.filter((x) => !five[x] && at[x].code.getAttribute('aria-invalid') === 'true');
    const lines = no.length ? no.map((x) => { const is = at[x].code.value.trim(); return is ? t('filmcol.notColour', { name: nameOf(x), is }) : t('filmcol.noColour', { name: nameOf(x) }); }) : FIVE.every((x) => five[x]) ? saidOf(o.style(), five) : [];
    says.textContent = lines.join(' ');
  }
  /** The five, or null with the first that is no colour under the cursor. */
  function value() {
    const five = written(); const wrong = FIVE.filter((x) => !five[x]); if (!wrong.length) { void app.repo.kvSet(LAST, five); return five; }
    for (const x of wrong) at[x].code.setAttribute('aria-invalid', 'true'); tell(wrong[0]); at[wrong[0]].code.focus(); return null;
  }
  const lastToo = async () => { last.hidden = !readColors(await app.repo.kvGet(LAST, null)).five; };
  async function use() { const five = !go.disabled && value(); if (five && o.use && await o.use(five)) el.hidden = true; }
  return {
    el, go, value, tell,
    get open() { return !el.hidden; },
    /** @param {Record<string, string>} five */
    async show(five) { el.hidden = false; for (const x of FIVE) at[x].code.removeAttribute('aria-invalid'); fill(five); await lastToo(); at.ground.code.focus(); at.ground.code.select(); },
    close() { el.hidden = true; },
    /** As it stands, half typed included, and open again as it stood: the panel it is in goes when the person looks elsewhere. */
    now: () => (el.hidden ? null : Object.fromEntries(FIVE.map((x) => [x, String(at[x].code.value)]))),
    /** @param {Record<string, string>} codes */ again(codes) { el.hidden = false; void lastToo(); for (const x of FIVE) { at[x].code.value = codes[x]; at[x].pick.value = asColour(codes[x]) || '#000000'; } tell(); },
  };
}
