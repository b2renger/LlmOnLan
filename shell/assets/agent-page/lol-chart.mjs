// lol-chart.mjs — a chart in a film of LOL Motion, drawn from the table a person gave (MOTION_IDEAS_PLAN step 4).
//
// A chart is a line of film.json, and no program: "chart": { "table": "table-1", "kind": "bars" | "line" | "number", "names": a column,
// "values": a column of numbers, "title": "Le mois le plus fort : {top}" }. lol-film.mjs reads the table (/lol-table/<id>.json, this computer
// only) and gives it here. A figure on the picture is a cell of the table, or is worked out from its cells in `chartOf`; no figure is
// shown on its way to another one. An empty cell is empty: no bar, a hole in a line, and it counts for nothing.
//
// THE ROWS NEVER GO TO THE FARM'S MODEL. What this file says in words (`why`, for the agent; `notes`, for the person; `alias`, for what the
// film's check quotes) names the columns, and never a cell.

import { poly, circle, clamp, mix } from './lol-shapes.mjs';
import { contrast } from './lol-colours.mjs';

/** @typedef {CanvasRenderingContext2D} G */
/** @typedef {{i: number, name: string, v: number|null, t?: number}} Row */
export const KINDS = ['bars', 'line', 'number'];
/** What a title may hold in braces: names of rows, then figures. */ export const FILLS = ['top', 'low', 'first', 'last', 'max', 'min', 'total', 'mean', 'count'];
/** The figure a chart of kind "number" shows, its line's "show". */ export const SHOWS = ['max', 'min', 'total', 'mean', 'last'];
/** With more names than this, the bars are those of the largest values. */ const MOST = 12; const LARGEST = 10; /** Dates stay in order: thin bars up to this many, then a line. */ const THIN = 60;

const NB = '\u00a0';
const flat = (/** @type {any} */ s) => String(s ?? '').normalize('NFD').replace(/\p{M}/gu, '').replace(/\s+/g, ' ').trim().toLowerCase();

// ---- dates, to put them in order ------------------------------------------------------------------------------------------------

const MONTHS = ['janvier janv january jan', 'fevrier fevr fev february feb', 'mars march mar', 'avril avr april apr', 'mai may', 'juin june jun', 'juillet juil july jul', 'aout august aug', 'septembre sept september sep', 'octobre october oct', 'novembre november nov', 'decembre december dec'].map((x) => x.split(' '));
const month = (/** @type {string} */ w) => MONTHS.findIndex((l) => l.includes(w)) + 1;
/** @param {string|number} y @param {string|number} m @param {string|number} [d] @param {any} [h] @param {any} [n] */
const utc = (y, m, d = 1, h = 0, n = 0) => { const year = Number(y) < 100 ? 2000 + Number(y) : Number(y); const t = new Date(Date.UTC(year, Number(m) - 1, Number(d), Number(h || 0), Number(n || 0))); return t.getUTCMonth() === Number(m) - 1 && t.getUTCDate() === Number(d) ? t.getTime() : NaN; };
/** A date with its year, as a person writes one; NaN for anything else: a month alone has no year, and its table's order is the right one. @param {string} text @param {boolean} dayFirst 12/03 is March */
export function moment(text, dayFirst = true) {
  const s = flat(text).replace(/\b1er\b/, '1').replace(/^(?:lundi|mardi|mercredi|jeudi|vendredi|samedi|dimanche|[a-z]+day),? /, ''); /** @type {RegExpExecArray|null} */ let m;
  if ((m = /^(\d{4})$/.exec(s))) return utc(m[1], 1);
  if ((m = /^(\d{4})[-/.](\d{1,2})(?:[-/.](\d{1,2}))?(?:[ t](\d{1,2})[:h](\d{2})(?::\d{2}(?:\.\d+)?)?z?)?$/.exec(s))) return utc(m[1], m[2], m[3] || 1, m[4], m[5]);
  if ((m = /^(\d{1,2})[-/.](\d{1,2})[-/.](\d{4}|\d{2})(?:[ t](\d{1,2})[:h](\d{2})(?::\d{2})?)?$/.exec(s))) return dayFirst ? utc(m[3], m[2], m[1], m[4], m[5]) : utc(m[3], m[1], m[2], m[4], m[5]);
  if ((m = /^(\d{1,2})[-/.](\d{4})$/.exec(s))) return utc(m[2], m[1]);
  if ((m = /^(\d{1,2})[ -]([a-z]+)\.?[ -](\d{4}|\d{2})$/.exec(s))) return month(m[2]) ? utc(m[3], month(m[2]), m[1]) : NaN;
  if ((m = /^([a-z]+)\.? (\d{1,2})(?:st|nd|rd|th)?,? (\d{4})$/.exec(s))) return month(m[1]) ? utc(m[3], month(m[1]), m[2]) : NaN;
  if ((m = /^([a-z]+)\.?[ -](\d{4}|\d{2})$/.exec(s))) return month(m[1]) ? utc(m[2], month(m[1])) : NaN;
  if ((m = /^[tq]([1-4])[ /-]?(\d{4})$/.exec(s))) return utc(m[2], Number(m[1]) * 3 - 2);
  if ((m = /^(\d{4})[ /-]?[tq]([1-4])$/.exec(s))) return utc(m[1], Number(m[2]) * 3 - 2);
  return NaN;
}
/** The moments of those names when every one is a date, else null. 03/04: the day first, unless only the other way is possible, or only the other way is in order. @param {string[]} names @returns {number[]|null} */
export function momentsOf(names) {
  if (names.length < 2) return null;
  const order = (/** @type {number[]} */ l) => l.every((t, i) => !i || t >= l[i - 1]) || l.every((t, i) => !i || t <= l[i - 1]);
  const ways = [true, false].map((first) => names.map((n) => moment(n, first))).filter((l) => l.every(Number.isFinite)); const good = ways.filter(order);
  return ways.length ? (good.length === 1 ? good[0] : ways[0]) : null;
}

// ---- figures, as they are written --------------------------------------------------------------------------------------------------

/** How this column's figures are written: as many decimals as its cells have, two at most unless a small one would become 0; the largest amounts shortened (12,3 M). @param {number[]} all @param {string} lang @param {string} unit */
export function writer(all, lang, unit = '') {
  const least = Math.min(...all.map(Math.abs).filter((v) => v > 0), Infinity); const decimals = Math.max(0, ...all.map((v) => (/[.](\d+)$/.exec(String(Number(v.toFixed(9)))) || ['', ''])[1].length));
  const digits = decimals <= 2 ? decimals : Math.min(decimals, Math.max(2, least < 1 ? 1 - Math.floor(Math.log10(least)) : 0)); const huge = all.some((v) => Math.abs(v) >= 1e7); const u = String(unit || '').trim();
  /** @param {number} v @param {number} [more] decimals of its own: a mean */
  const write = (v, more = 0) => {
    const o = huge && Math.abs(v) >= 1e6 ? { notation: /** @type {const} */ ('compact'), maximumSignificantDigits: 3 } : { maximumFractionDigits: Math.min(9, digits + more) }; const n = Math.abs(v); let s;
    try { s = new Intl.NumberFormat(lang === 'en' ? 'en-GB' : lang, o).format(n); } catch { s = new Intl.NumberFormat('en-GB', o).format(n); }
    s = s.replace(/\s/g, NB); const sign = v < 0 && /[1-9]/.test(s) ? '−' : '';
    if (!u) return sign + s; if (lang === 'en' && /^[$£€¥]$/.test(u)) return `${sign}${u}${s}`; return `${sign}${s}${lang === 'en' && u === '%' ? '' : NB}${u}`;
  };
  return Object.assign(write, { digits });
}

/** What stands on the picture beside the table's own words, in the film's language; nothing in a language this file does not know. */
const HERE = /** @type {Record<string, any>} */ ({
  fr: { and: 'et', part: (/** @type {number} */ n, /** @type {number} */ of) => `les ${n} plus grandes valeurs, sur ${of}`, cropped: 'l’échelle ne part pas de zéro', total: 'au total', mean: 'en moyenne', tie: (/** @type {number} */ n) => `${n}${NB}à égalité` },
  en: { and: 'and', part: (/** @type {number} */ n, /** @type {number} */ of) => `the ${n} largest of ${of}`, cropped: 'the scale does not start at zero', total: 'in total', mean: 'on average', tie: (/** @type {number} */ n) => `${n} tied` },
}); const ELSE = { and: '+', part: (/** @type {number} */ n, /** @type {number} */ of) => `${n} / ${of}`, cropped: '', total: '', mean: '', tie: (/** @type {number} */ n) => `= ${n}` };

/** What goes wrong or is worth a word, in the language of the page: the columns are named, never a cell. @param {boolean} fr */
const SAYS = (fr) => (fr ? {
  kind: `"kind" d'un graphique : "bars", "line" ou "number".`, show: `"show" d'un graphique : ${SHOWS.map((x) => `"${x}"`).join(', ')}.`,
  none: (/** @type {string} */ c, /** @type {string} */ l) => `le tableau n'a pas de colonne « ${c} ». Ses colonnes : ${l}.`, words: (/** @type {string} */ c, /** @type {string} */ l) => `la colonne « ${c} » ne contient pas de nombres. Celles qui en ont : ${l || 'aucune'}.`,
  fill: (/** @type {string} */ w) => `le titre du graphique ne connaît pas {${w}}. Entre accolades : ${FILLS.join(', ')}.`, empty: 'Cette colonne du tableau n\'a aucun nombre : rien à dessiner.',
  part: (/** @type {number} */ n, /** @type {number} */ of) => `${of} lignes, trop pour être lues : le graphique montre les ${n} plus grandes valeurs, et l'image le dit.`, holes: (/** @type {number} */ n) => (n > 1 ? `${n} lignes n'ont pas de nombre : elles restent vides, et ne comptent pas pour zéro.` : 'Une ligne n\'a pas de nombre : elle reste vide, et ne compte pas pour zéro.'),
  sorted: 'Les dates n\'étaient pas dans l\'ordre : elles y sont remises.', unread: 'Certaines dates n\'ont pas pu être lues : l\'ordre du tableau est gardé.', long: (/** @type {number} */ n) => `${n} dates, trop pour des barres : le graphique est une ligne.`, one: 'Une seule ligne avec un nombre : le graphique montre ce nombre.',
  twins: 'Une date est là plusieurs fois : chacune de ses lignes est dessinée.', sum: 'La ligne du total n\'est pas dessinée avec les autres.', told: 'Le titre nomme une ligne du tableau. Le titre est lu par le modèle de la ferme : écris plutôt {top}, {low}, {first} ou {last}.', short: (/** @type {number} */ s) => `Il y a beaucoup à lire : ${s} s lui iraient mieux.`,
  label: (/** @type {number} */ n) => `étiquette ${n} du graphique`, figure: (/** @type {number} */ n) => `nombre ${n} du graphique`, text: 'un texte du graphique', under: 'la ligne sous le titre du graphique', stops: 'le graphique n\'a pas pu être dessiné.',
} : {
  kind: 'a chart\'s "kind": "bars", "line" or "number".', show: `a chart's "show": ${SHOWS.map((x) => `"${x}"`).join(', ')}.`,
  none: (/** @type {string} */ c, /** @type {string} */ l) => `the table has no column “${c}”. Its columns: ${l}.`, words: (/** @type {string} */ c, /** @type {string} */ l) => `the column “${c}” holds no numbers. Those that do: ${l || 'none'}.`,
  fill: (/** @type {string} */ w) => `the title of a chart does not know {${w}}. In braces: ${FILLS.join(', ')}.`, empty: 'This column of the table has no number at all: there is nothing to draw.',
  part: (/** @type {number} */ n, /** @type {number} */ of) => `${of} rows, too many to read: the chart shows the ${n} largest values, and the picture says so.`, holes: (/** @type {number} */ n) => (n > 1 ? `${n} rows have no number: they stay empty, and do not count as zero.` : 'One row has no number: it stays empty, and does not count as zero.'),
  sorted: 'The dates were out of order: the chart puts them in order.', unread: 'Some dates could not be read: the table\'s own order is kept.', long: (/** @type {number} */ n) => `${n} dates, too many for bars: the chart is a line.`, one: 'Only one row has a number: the chart shows that number.',
  twins: 'A date is there several times: each of its rows is drawn.', sum: 'The row of the total is not drawn with the others.', told: 'The title names a row of the table. The farm\'s model reads the title: write {top}, {low}, {first} or {last} instead.', short: (/** @type {number} */ s) => `There is a lot to read: ${s} s would suit it better.`,
  label: (/** @type {number} */ n) => `label ${n} of the chart`, figure: (/** @type {number} */ n) => `figure ${n} of the chart`, text: 'a text of the chart', under: 'the line under the chart\'s title', stops: 'the chart could not be drawn.',
});

/** 2026-09-08 is for a machine: on the picture it is 8 septembre, with its year when there are several. */
const ISO = /^\d{4}-\d\d(?:-\d\d)?$/; const said = (/** @type {Row[]} */ rows, /** @type {string} */ lang) => {
  const years = new Set(rows.map((r) => r.name.slice(0, 4))).size > 1; for (const r of rows) { const day = r.name.length > 7; r.name = new Intl.DateTimeFormat(lang === 'en' ? 'en-GB' : lang, { timeZone: 'UTC', month: 'long', ...(day ? { day: 'numeric' } : {}), ...(years || !day ? { year: 'numeric' } : {}) }).format(r.t).replace(/^1 /, lang === 'fr' ? '1er ' : '1 '); }
};

// ---- from the table to what is drawn ----------------------------------------------------------------------------------------------------

const holds = (/** @type {any} */ c) => c.kind === 'number' || c.kind === 'share';

/**
 * What a chart shows, all worked out here: PURE, no page. `broken` is a mistake of its line in film.json, for who wrote it; `nothing` is the table's.
 * @param {any} chart @param {any} table @param {{lang?: string, fr?: boolean, seconds?: number}} [o] lang: the film's; fr: the page speaks French
 * @returns {any}
 */
export function chartOf(chart, table, o = {}) {
  const lang = /^[a-z]{2}$/.test(String(o.lang)) ? String(o.lang) : 'en'; const say = SAYS(!!o.fr); const here = HERE[lang] || ELSE; const cols = /** @type {any[]} */ (table.columns); const list = (/** @type {any[]} */ l) => l.map((c) => `“${c.name}”`).join(', ');
  if (!KINDS.includes(chart.kind)) return { broken: say.kind };
  if (chart.show !== undefined && !SHOWS.includes(chart.show)) return { broken: say.show };
  // The exact names: the film's server leaves out the cells of a column that no chart names (tables.ts). LOL Motion puts right a name that only differs by a capital (projects/charts.mjs).
  const column = (/** @type {any} */ name) => cols.findIndex((c) => c.name === name); const vi = column(chart.values); if (vi < 0) return { broken: say.none(String(chart.values || ''), list(cols)) };
  if (!holds(cols[vi])) return { broken: say.words(cols[vi].name, list(cols.filter(holds))) };
  const ni = column(chart.names); if (ni < 0 && (chart.names || chart.kind !== 'number')) return { broken: say.none(String(chart.names || ''), list(cols)) };
  const raw = String(chart.title || '').replace(/\s+/g, ' ').trim().slice(0, 200); const asked = [...raw.matchAll(/\{\s*([\p{L}\w-]*)\s*\}/gu)].map((m) => m[1].toLowerCase()); const odd = asked.find((w) => !FILLS.includes(w)); if (odd !== undefined) return { broken: say.fill(odd.slice(0, 30)) };

  const named = (/** @type {any} */ c) => ( c === null || c === undefined || String(c).trim() === '' ? '–' : typeof c === 'number' ? String(c).replace('.', lang === 'fr' ? ',' : '.') : String(c).replace(/\s+/g, ' ').trim());
  /** @type {Row[]} */ let rows = table.rows.map((/** @type {any[]} */ r, /** @type {number} */ i) => ({ i, name: named(r[ni]), v: typeof r[vi] === 'number' && Number.isFinite(r[vi]) ? r[vi] : null })); const notes = [];
  // The total of a table is not one more of its rows: beside it, every bar is a small one, and it would be the largest.
  const sum = rows.findIndex((r) => r.v !== null && /^(?:grand |sous-)?tota(?:l|ux)\b|^(?:ensemble|somme|sum)$/.test(flat(r.name)));
  if (sum >= 0 && rows.length > 2) { const others = rows.reduce((n, r, i) => n + (i === sum ? 0 : r.v || 0), 0); if (Math.abs(others - /** @type {number} */ (rows[sum].v)) <= Math.abs(others) * 0.01 + 1e-9) { rows = rows.filter((_, i) => i !== sum); notes.push(say.sum); } }
  const times = ni < 0 ? null : momentsOf(rows.map((r) => r.name)); if (times) { rows.forEach((r, i) => { r.t = times[i]; }); const was = rows; rows = [...rows].sort((a, b) => /** @type {number} */ (a.t) - /** @type {number} */ (b.t)); if (rows.some((r, i) => r !== was[i])) notes.push(say.sorted); if (new Set(times).size < times.length) notes.push(say.twins); if (rows.every((r) => ISO.test(r.name))) said(rows, lang); }
  else if (ni >= 0 && cols[ni].kind === 'date' && rows.some((r) => Number.isFinite(moment(r.name)))) notes.push(say.unread);
  const has = /** @type {{i: number, name: string, v: number}[]} */ (rows.filter((r) => r.v !== null)); if (!has.length) return { nothing: say.empty };
  if (has.length < rows.length) notes.push(say.holes(rows.length - has.length));

  const all = has.map((r) => r.v); const max = Math.max(...all); const min = Math.min(...all); const write = writer(all, lang, cols[vi].unit || (cols[vi].kind === 'share' ? '%' : ''));
  const total = Number(all.reduce((a, b) => a + b, 0).toFixed(Math.max(write.digits, 0))); const mean = all.reduce((a, b) => a + b, 0) / all.length;
  const brief = (/** @type {string} */ s, most = 48) => (s.length > most ? `${s.slice(0, most - 1).trimEnd()}…` : s);
  const join = (/** @type {{name: string}[]} */ l) => { const n = [...new Set(l.map((r) => brief(r.name)))]; return n.length > 3 ? here.tie(l.length) : n.length > 1 ? `${n.slice(0, -1).join(', ')} ${here.and} ${n[n.length - 1]}` : n[0]; };
  const tops = has.filter((r) => r.v === max); const lows = has.filter((r) => r.v === min); /** @type {Record<string, string>} */ const fills = { top: join(tops), low: join(lows), first: brief(has[0].name), last: brief(has[has.length - 1].name), max: write(max), min: write(min), total: write(total), mean: write(mean, 1), count: writer([all.length], lang)(all.length) };
  const title = raw.replace(/\{\s*([\p{L}\w-]*)\s*\}/gu, (_, w) => fills[w.toLowerCase()]);
  if (raw && ni >= 0 && rows.some((r) => { const w = flat(r.name); return w.length > 2 && ` ${flat(raw.replace(/\{[^}]*\}/g, '|'))} `.replace(/[^\p{L}\p{N}]+/gu, ' ').includes(` ${w.replace(/[^\p{L}\p{N}]+/gu, ' ').trim()} `); })) notes.push(say.told);

  let kind = chart.kind; if (kind !== 'number' && has.length === 1) { kind = 'number'; notes.push(say.one); } if (kind === 'bars' && times && rows.length > THIN) { kind = 'line'; notes.push(say.long(rows.length)); }
  // The one the eye goes to: the one the title speaks of, else the largest. Many at the same height: none.
  const show = chart.show || ['total', 'mean', 'min', 'last'].find((x) => asked.includes(x)) || 'max'; const about = kind === 'number' ? ({ max: 'top', min: 'low', last: 'last' })[/** @type {string} */ (show)] || '' : ['top', 'max', 'low', 'min', 'last', 'first'].find((x) => asked.includes(x)) || 'top';
  const pointed = /top|max/.test(about) ? tops : /low|min/.test(about) ? lows : about === 'last' ? [has[has.length - 1]] : about === 'first' ? [has[0]] : []; const focus = new Set(pointed.length > 3 || (pointed.length === has.length && has.length > 1) ? [] : pointed.map((r) => r.i));
  let shown = rows; let part = ''; if (kind === 'bars' && !times && rows.length > MOST) { shown = [...has].sort((a, b) => b.v - a.v || a.i - b.i).slice(0, LARGEST); for (const r of has) if (focus.has(r.i) && !shown.includes(r)) shown[shown.length - 1] = r; if (shown.length < rows.length) { part = here.part(shown.length, rows.length); notes.push(say.part(shown.length, rows.length)); } }
  const figure = kind === 'number' ? { text: { max: fills.max, min: fills.min, total: fills.total, mean: fills.mean, last: write(has[has.length - 1].v) }[/** @type {string} */ (show)] || fills.max, of: show === 'total' ? here.total : show === 'mean' ? here.mean : ni < 0 ? '' : show === 'last' ? fills.last : show === 'min' ? fills.low : fills.top } : null;
  // Bars are lengths: from zero, always. A line may leave zero when it would be flat, and the picture says it.
  let lo = Math.min(0, min); let hi = Math.max(0, max); let cropped = false; if (kind === 'line' && max > min && (min > 0 || max < 0) && max - min < 0.25 * Math.max(Math.abs(max), Math.abs(min))) { lo = min - (max - min) * 0.35; hi = max + (max - min) * 0.1; cropped = true; } if (hi === lo) hi = 1;
  const read = kind === 'bars' ? Math.min(shown.length, times && shown.length > MOST ? 4 : 99) : 3; const need = Math.round((2.4 + 0.25 * read + 0.25 * title.split(' ').length) * 2) / 2; if (o.seconds && o.seconds < need - 0.6) notes.push(say.short(need));
  return { kind, title, raw, under: [cols[vi].name, part, cropped ? here.cropped : ''].filter(Boolean).join(' · '), column: cols[vi].name, rows: shown, all: rows, focus, dated: !!times, lo, hi, cropped, write, figure, show, notes, say, lang, facts: { max, min, total, mean, count: all.length } };
}

/** What a chart draws and no more, as another computer on the network gets it (src/main/tables.ts ▸ page): its rows after the cut, each figure as it is written. Under a big number, the
 *  strip keeps how high each row stands, to a part in 250 of it, without its name or its figure. Null when the line is wrong. @param {any} d what chartOf gives */
export function sent(d) {
  if (d.broken) return null; if (d.nothing) return { nothing: true };
  const number = d.kind === 'number'; const lo = Math.min(0, d.facts.min); const span = (Math.max(0, d.facts.max) || (lo < 0 ? 0 : 1)) - lo; const part = (/** @type {number|null} */ v) => (v === null ? null : Math.round(v / span * 250));
  const list = number ? d.all : d.rows; const hidden = d.kind === 'bars' && d.lo < 0 && !d.rows.some((/** @type {Row} */ r) => r.v === d.lo);      // the lowest of the table is not drawn, and the bars leave room for it
  return { kind: d.kind, title: d.title, raw: d.raw, under: d.under, figure: d.figure, dated: d.dated, cropped: d.cropped, lang: d.lang, lo: number ? part(lo) : hidden ? /** @type {number} */ (part(d.lo)) / 250 * span : d.lo, hi: number ? part(span + lo) : d.hi, focus: list.flatMap((/** @type {Row} */ r, /** @type {number} */ i) => (d.focus.has(r.i) ? [i] : [])),
    facts: number ? { min: part(lo), max: part(span + lo) } : d.kind === 'line' ? { min: d.facts.min, max: d.facts.max } : {}, rows: list.map((/** @type {Row} */ r, /** @type {number} */ i) => (number ? { i, name: '', v: part(r.v) } : { i, name: r.name, v: r.v, t: r.t, text: r.v === null ? '' : d.write(r.v) })) };
}
/** What `chartShot` draws there, from what was sent. @param {any} j @param {boolean} fr the page speaks French */
export function received(j, fr) {
  const say = SAYS(fr); if (j.nothing) return { nothing: say.empty }; const said = new Map(j.rows.map((/** @type {any} */ r) => [r.v, r.text]));
  return { ...j, all: j.rows, focus: new Set(j.focus), write: (/** @type {number} */ v) => said.get(v), notes: [], say };
}

/** What the film's check quotes in place of a text of the chart: never a cell. One it does not know is “a text of the chart”. @param {any} d */
export function aliasOf(d) {
  /** @type {Map<string, string>} */ const told = new Map(); const tidy = (/** @type {string} */ s) => s.replace(/\s+/g, ' ').trim(); let n = 0;
  if (d.title) told.set(tidy(d.title), d.raw); told.set(tidy(d.under), d.say.under); const names = new Set(d.all.map((/** @type {Row} */ r) => tidy(r.name)));
  return (/** @type {string} */ s) => { const x = tidy(s); let is = told.get(x); if (!is) { if (d.title && tidy(d.title).includes(x) && !names.has(x)) is = d.raw; else { n += 1; is = names.has(x) ? d.say.label(n) : /\d/.test(x) ? d.say.figure(n) : d.say.text; } told.set(x, /** @type {string} */ (is)); } return is; };
}

/** The colour of the big figure: the accent, or that of the letters where the accent can hardly be read on its ground (a pencil's peach on cream: 2.4). @param {any} c the style's colours */
export const figureIn = (c) => (/^#/.test(c.a) && /^#/.test(c.ground) && contrast(c.a, c.ground) < 2.6 ? {} : { color: 'a' });
/** The shot of a chart, for lol-film.mjs. An error in a drawing would quote what it was drawing: it is said in our words, but for the two that are ours already (no 3D in this window, or stopped for some minutes: what to do about it). @param {any} d @param {any} k @param {{first?: boolean}} [o] */
export async function chartShot(d, k, o = {}) {
  const draw = flatChart(d, k, { ...o, solid: k.name === 'matiere' ? await Promise.all([import('./lol-stage.mjs'), import('./lol-matter.mjs')]).then(([a, b]) => solidOf(a, b)) : null });
  return { own: aliasOf(d), draw: (/** @type {G} */ g, /** @type {number} */ t, /** @type {any} */ s) => { try { draw(g, t, s); } catch (e) { throw /** @type {any} */ (e)?.ours ? e : new Error(d.say.stops); } } };
}

// ---- what is drawn --------------------------------------------------------------------------------------------------------------------

const out = (/** @type {number} */ x) => 1 - (1 - clamp(x)) ** 4; const both = (/** @type {number} */ x) => { const p = clamp(x); return p * p * (3 - 2 * p); };
/** Some points of a very long line: of each stretch, its first, its lowest, its highest and its last. The shape and its peaks are the table's. @param {Row[]} run */
function fewer(run) { if (run.length <= 400) return run; const step = run.length / 100; /** @type {Row[]} */ const l = []; for (let a = 0; a < 100; a += 1) { const s = run.slice(Math.floor(a * step), Math.floor((a + 1) * step)); const by = [...s].sort((x, y) => /** @type {number} */ (x.v) - /** @type {number} */ (y.v)); l.push(...s.filter((r) => r === s[0] || r === by[0] || r === by[by.length - 1] || r === s[s.length - 1])); } return l; }
/** A bar whose end is round and whose foot is flat. `way`: the side it grows to. */
function bar(/** @type {number} */ x, /** @type {number} */ y, /** @type {number} */ w, /** @type {number} */ h, /** @type {number} */ r, /** @type {'up'|'down'|'left'|'right'} */ way) {
  const c = (/** @type {number} */ cx, /** @type {number} */ cy, /** @type {number} */ a) => Array.from({ length: 7 }, (_, i) => [cx + q * Math.cos((a + i * 15) * Math.PI / 180), cy + q * Math.sin((a + i * 15) * Math.PI / 180)]); const q = Math.max(0.01, Math.min(r, w / 2, h / 2)); const X = x + w; const Y = y + h;
  return poly(way === 'up' ? [...c(x + q, y + q, 180), ...c(X - q, y + q, 270), [X, Y], [x, Y]] : way === 'down' ? [[x, y], [X, y], ...c(X - q, Y - q, 0), ...c(x + q, Y - q, 90)] : way === 'right' ? [[x, y], ...c(X - q, y + q, 270), ...c(X - q, Y - q, 0), [x, Y]] : [...c(x + q, y + q, 180), [X, y], [X, Y], ...c(x + q, Y - q, 90)]);
}

/** The colours of a chart in a style: what waits, and what matters. */
function coloursOf(/** @type {any} */ k) {
  if (k.name === 'riso') return { quiet: 'q.3', wash: 'q.18', line: 'q1', best: 'p1' }; if (k.name === 'neon') return { quiet: 'd', wash: 'd', line: 'b', best: 'a' };
  const on = (/** @type {string} */ c, /** @type {number} */ p) => { const [a, b] = [k.hex('ground'), k.hex(c)].map((h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16))); return `#${a.map((v, i) => Math.round(mix(v, b[i], p)).toString(16).padStart(2, '0')).join('')}`; };
  return { quiet: on('b', k.name === 'carnet' ? 1 : 0.62), wash: on('b', 0.3), line: 'b', best: 'a' };
}

/**
 * The shot of a chart. `first`: no shot before it, so no passage to wait for. `solid`: in matter and light, what draws its forms (solidOf);
 * the words are the same, in the same places.
 * @param {any} d what chartOf gives @param {any} style the style @param {{first?: boolean, solid?: any}} [o]
 */
export function flatChart(d, style, o = {}) {
  /** @type {any} */ let plan = null; const C = coloursOf(style); const { write } = d; const k = o.solid ? { ...style, shape() {}, line() {} } : style;
  return (/** @type {G} */ g, /** @type {number} */ t, /** @type {{seconds: number, width: number, height: number}} */ s) => {
    const W = s.width; const H = s.height; const u = Math.min(W, H) / 1080; const least = Math.max(H / 43, 27 * u);
    if (!plan || plan.W !== W || plan.H !== H) plan = layout(g, W, H, u, least);
    const P = plan; const begin = o.first ? 0.1 : 0.5; /** Everything is in its place at 58 % of the shot, and stays. */ const pace = clamp((s.seconds * 0.58 - begin) / 2.5, 0.4, 1); const at = (/** @type {number} */ x) => begin + x * pace; const p = (/** @type {number} */ from, /** @type {number} */ to) => clamp((t - at(from)) / (at(to) - at(from)));
    if (o.solid) o.solid(g, { t, d, k: style, C, P, p, u });
    if (d.title) k.title(g, d.title, { ...P.title, show: p(0, 0.75) }); k.text(g, d.under, { ...P.under, show: p(0.3, 0.8) });
    (d.kind === 'bars' ? drawBars : d.kind === 'line' ? drawLine : drawNumber)(g, P, p, u);
  };

  function layout(/** @type {G} */ g, /** @type {number} */ W, /** @type {number} */ H, /** @type {number} */ u, /** @type {number} */ least) {
    const x0 = W * 0.07; const x1 = W * 0.93; /** How wide a text is at size 100. */ const wide = (/** @type {string} */ x) => { const b = k.text(g, x, { x: 0, y: 0, size: 100, width: 1e6, show: 0 }); return Math.max(1, b.right - b.left); };
    const big = d.kind === 'number' ? 62 * u : 92 * u; let top = H * 0.075; /** @type {any} */ let title = null;
    if (d.title) { for (const z of [1, 0.86, 0.74, 0.62, 0.52, 0.44]) { const b = k.title(g, d.title, { x: x0, y: top, size: big * z, width: x1 - x0, show: 0 }); title = { x: x0, y: top, size: big * z, width: x1 - x0 }; if (b.bottom - b.top <= big * z * (H > W ? 3.6 : 2.4)) break; } const b = k.title(g, d.title, { ...title, show: 0 }); top = b.bottom + 14 * u; }
    const small = Math.max(least, 42 * u); const fit = Math.min(1, (x1 - x0) / (wide(d.under) * small / 100)); const under = { x: x0, y: top, size: Math.max(least, small * fit), width: x1 - x0 }; if (small * fit < least) under.size = small; const down = k.text(g, d.under, { ...under, show: 0 }).bottom;
    return { W, H, title, under, wide, least, x0, x1, y0: down + 50 * u, y1: H * 0.93, .../** @type {any} */ ({ bars: barsPlan, line: linePlan, number: numberPlan })[d.kind](wide, x0, x1, down + 50 * u, H * 0.93, u, least, W, H, g) };
  }
  /** A name as long as its room: a little smaller, then cut in its middle, so that two names with one beginning stay two. */
  function cut(/** @type {(x: string) => number} */ wide, /** @type {string} */ name, /** @type {number} */ room, /** @type {number} */ size) { if (wide(name) * size / 100 <= room) return name; let n = name.length; for (; n > 4; n -= 1) { const s = `${name.slice(0, Math.ceil(n * 0.6)).trimEnd()}…${name.slice(name.length - Math.floor(n * 0.4) + 1).trimStart()}`; if (wide(s) * size / 100 <= room) return s; } return `${name.slice(0, 3)}…`; }

  /** A name on `n` lines at most, as narrow as its words allow. */
  function apart(/** @type {(x: string) => number} */ wide, /** @type {string} */ name, /** @type {number} */ n) {
    const w = name.split(' '); if (n < 2 || w.length < 2) return [name]; const fill = (/** @type {number} */ most) => w.reduce((/** @type {string[]} */ l, x) => { const j = l.length ? `${l[l.length - 1]} ${x}` : x; if (l.length && wide(j) > most) l.push(x); else l[Math.max(0, l.length - 1)] = j; return l; }, []);
    return w.flatMap((_, i) => w.slice(i).map((_x, j) => wide(w.slice(i, i + j + 1).join(' ')))).sort((a, b) => a - b).map(fill).find((l) => l.length <= n) || [name];
  }

  function barsPlan(/** @type {(x: string) => number} */ wide, /** @type {number} */ x0, /** @type {number} */ x1, /** @type {number} */ y0, /** @type {number} */ y1, /** @type {number} */ u, /** @type {number} */ least, /** @type {number} */ W) {
    const n = d.rows.length; const names = d.rows.map((/** @type {Row} */ r) => r.name); const values = d.rows.map((/** @type {Row} */ r) => (r.v === null ? '–' : write(r.v))); const longest = Math.max(...names.map(wide)); const widest = Math.max(...values.map(wide)); const thin = n > MOST;
    const slot = (x1 - x0) / n; const size = Math.min(46 * u, slot * 0.92 / longest * 100, slot * 1.02 / widest * 100);
    if (thin || size >= least * 1.35) {      // standing, in the table's order
      const z = thin ? Math.max(least, 34 * u) : size; const up = z * (thin ? 2.1 : 2); const low = z * 1.7; const deep = d.lo < 0 ? z * 1.5 : 0; const bottom = y1 - low; const zero = y0 + up + (bottom - deep - y0 - up) * (d.hi / (d.hi - d.lo));
      return { stand: true, thin, z, slot, zero, unit: (bottom - deep - y0 - up) / (d.hi - d.lo), bottom, names, values, thick: Math.min(slot * (thin ? 0.72 : 0.62), 150 * u) };
    }
    const pitch = Math.min((y1 - y0) / n, 150 * u); let z = clamp(pitch * 0.58, least, 44 * u); const most = (x1 - x0) * (W > 1.2 * y1 ? 0.36 : 0.42); let lines = names.map((/** @type {string} */ x) => [x]); const all = () => Math.max(...lines.flat().map(wide));
    // Names longer than their room: on several lines, all in one size, when the rows are far enough apart for it; what is still too long is cut.
    if (longest * z / 100 > most && pitch / 2.6 >= least) { z = Math.min(z, pitch / 2.6); const n = Math.min(3, Math.floor(pitch / z / 1.28)); lines = names.map((/** @type {string} */ x) => [1, 2, 3].slice(0, n).map((q) => apart(wide, x, q)).find((l) => Math.max(...l.map(wide)) * z / 100 <= most) || apart(wide, x, n)); z = clamp(z, least, Math.max(least, most * 100 / all())); }
    const room = Math.min(most, all() * z / 100); const side = widest * z * 1.25 / 100 + 26 * u; const left = x0 + room + 26 * u + (d.lo < 0 ? side : 0);
    return { stand: false, thin: false, z, pitch, room, names: lines.map((/** @type {string[]} */ l) => l.map((x) => cut(wide, x, room, z))), values, unit: (x1 - side - left) / (d.hi - d.lo), zero: left + (x1 - side - left) * (-d.lo / (d.hi - d.lo)), thick: Math.min(pitch * 0.62, 74 * u), top: y0 + Math.max(0, (y1 - y0 - pitch * n) / 3) };
  }
  function drawBars(/** @type {G} */ g, /** @type {any} */ P, /** @type {(a: number, b: number) => number} */ p, /** @type {number} */ u) {
    const n = d.rows.length; const round = (k.name === 'argile' ? 22 : k.name === 'papier' || k.name === 'neon' ? 5 : 8) * u; const gap = Math.min(0.12, 0.9 / n);
    d.rows.forEach((/** @type {Row} */ r, /** @type {number} */ i) => {
      const come = out(p(0.45 + i * gap, 1.15 + i * gap)); const best = d.focus.has(r.i); const lit = best ? both(p(1.95, 2.35)) : 0; const long = r.v === null ? 0 : Math.abs(r.v) * P.unit * come; const less = r.v !== null && r.v < 0;
      const mid = P.stand ? P.x0 + P.slot * (i + 0.5) : P.top + P.pitch * (i + 0.5); const half = P.thick / 2;
      const [x, y, w, h] = P.stand ? [mid - half, less ? P.zero : P.zero - long, P.thick, long] : [less ? P.zero - long : P.zero, mid - half, long, P.thick]; const shape = bar(x, y, w, h, round, P.stand ? (less ? 'down' : 'up') : less ? 'left' : 'right');
      if (long > 1.5) { if (lit < 1) k.shape(g, shape, C.quiet, { seed: i + 1, depth: 0.7 }); if (lit > 0) { g.save(); if (lit < 1) { g.beginPath(); if (P.stand) g.rect(x - 60, less ? y - 60 : y + h * (1 - lit) - (lit > 0.98 ? 60 : 0), w + 120, h * lit + 120); else g.rect(less ? x + w * (1 - lit) : x - 60, y - 60, w * lit + 60, h + 120); g.clip(); } k.shape(g, shape, C.best, { seed: i + 1, depth: 0.7 }); g.restore(); } }
      const value = p(1 + i * gap, 1.3 + i * gap); const small = Math.max(P.z * 0.86, Math.min(P.z, P.least)); const z = best ? mix(small, P.z * 1.22, lit) : small; /** The top of a solid bar that is under the eye is seen: its figure stands behind it. */ const over = o.solid ? Math.max(0, P.zero - long - P.H / 2) * 0.06 : 0;
      if (P.stand) {
        const ends = P.thin && !(best || i === 0 || i === n - 1); if (!ends && !(P.thin && !best && [...d.focus].some((f) => Math.abs(d.rows.findIndex((/** @type {Row} */ q) => q.i === f) - i) * P.slot < P.z * 5))) { const w1 = P.thin ? P.z * 7 : P.slot * 1.3; const tx = clamp(mid, P.x0 + (P.thin ? P.wide(P.names[i]) * P.z / 200 : 0), P.x1 - (P.thin ? P.wide(P.names[i]) * P.z / 200 : 0)); k.text(g, P.names[i], { x: tx, y: P.bottom + P.z * 0.45, size: P.z, align: 'center', width: w1, show: value }); }
        if (!P.thin || best) k.text(g, P.values[i], { x: mid, y: less ? P.zero + long + P.z * 0.36 : P.zero - long - z * 1.32 - P.z * 0.1 - over, size: z, align: 'center', width: P.slot * 1.5 + (P.thin ? P.z * 7 : 0), show: value });
      } else {
        P.names[i].forEach((/** @type {string} */ x, /** @type {number} */ j, /** @type {string[]} */ l) => k.text(g, x, { x: P.x0 + P.room, y: mid - P.z * (0.6 * l.length - 1.2 * j), size: P.z, align: 'right', width: P.room * 1.05, show: p(0.35 + i * gap, 0.7 + i * gap) }));
        k.text(g, P.values[i], { x: less ? P.zero - long - 20 * u : P.zero + long + 20 * u, y: mid - z * 0.6, size: z, align: less ? 'right' : 'left', width: P.W, show: value });
      }
    });
    const base = p(0.25, 0.7); if (base > 0) k.line(g, P.stand ? poly([[P.x0, P.zero], [P.x1, P.zero]], false) : poly([[P.zero, P.top], [P.zero, P.top + P.pitch * n]], false), 'letters', 5 * u, { show: base, seed: 90 });
  }

  /** The line's own room: its two ends have their figure beside them, its best point over it. */
  function linePlan(/** @type {(x: string) => number} */ wide, /** @type {number} */ x0, /** @type {number} */ x1, /** @type {number} */ y0, /** @type {number} */ y1, /** @type {number} */ u, /** @type {number} */ least) {
    const z = Math.max(least, 42 * u); const has = d.rows.filter((/** @type {Row} */ r) => r.v !== null); const [first, last] = [has[0], has[has.length - 1]]; const n = d.rows.length; const beside = (/** @type {Row} */ r) => (d.focus.has(r.i) ? 0 : wide(write(r.v)) * z * 0.95 / 100 + 30 * u); const a = x0 + Math.max(beside(first), 14 * u); const b = x1 - Math.max(beside(last), 14 * u);
    const up = z * 3.3; const down = z * 1.9; const top = y0 + up; const bottom = y1 - down - (d.lo < 0 ? z * 1.4 : 0); const at = d.dated && d.rows[n - 1].t > d.rows[0].t ? (/** @type {Row} */ r) => (/** @type {number} */ (r.t) - d.rows[0].t) / (d.rows[n - 1].t - d.rows[0].t) : (/** @type {Row} */ r) => d.rows.indexOf(r) / Math.max(1, n - 1);
    const X = (/** @type {Row} */ r) => mix(a, b, at(r)); const Y = (/** @type {number} */ v) => bottom - (v - d.lo) / (d.hi - d.lo) * (bottom - top); const runs = /** @type {Row[][]} */ ([[]]); for (const r of d.rows) if (r.v === null) runs.push([]); else runs[runs.length - 1].push(r);
    // The names under the line: all of them when they can be read, else the first and the last.
    const step = n > 1 ? Math.min(...d.rows.slice(1).map((/** @type {Row} */ r, /** @type {number} */ i) => X(r) - X(d.rows[i]))) : 1e9; const longest = Math.max(...d.rows.map((/** @type {Row} */ r) => wide(r.name))); const every = n <= 14 && longest * z * 0.9 / 100 < step * 0.94;
    const lines = runs.filter((r) => r.length).map(fewer);
    /** Where the figure of a row that matters stands: over its point, and over the line beside it, as wide as the figure is. Under it when the row is the lowest, and there is room between it and the ground. */
    const spot = (/** @type {Row} */ r) => {
      const x = X(r); const y = Y(/** @type {number} */ (r.v)); const big = z * 1.55; const ends = y + 30 * u + big * 1.22 + (every ? 0 : z * 0.95); const floor = d.cropped || d.lo < 0 ? y1 - z * 1.25 : Y(0); const low = r.v === d.facts.min && d.facts.min < d.facts.max && ends < floor - 6 * u; const half = Math.max(wide(write(r.v)) * big, wide(r.name) * (every ? 0 : z * 0.9)) / 200; const tx = clamp(x, x0 + half, x1 - half); let top = y;
      const [l, e] = [tx - half - 10 * u, tx + half + 10 * u]; for (const run of lines) run.forEach((q, i) => { const s = run[Math.min(i + 1, run.length - 1)]; const [m, n] = [X(q), X(s)]; if (n < l || m > e) return; for (const c of [Math.max(m, l), Math.min(n, e)]) top = Math.min(top, mix(Y(/** @type {number} */ (q.v)), Y(/** @type {number} */ (s.v)), n > m ? (c - m) / (n - m) : 0)); });
      const at2 = low ? y + 30 * u : top - big * 1.24 - 24 * u; return { x, y, low, big, tx, y2: at2, ends, up: !low && y - top > 30 * u ? at2 + big * 1.2 : null };
    };
    return { spot, z, a, b, X, Y, bottom, foot: y1 - z * 1.25, runs: lines, first, last, every, zero: d.cropped ? null : Y(0), dots: n <= 24 };
  }
  function drawLine(/** @type {G} */ g, /** @type {any} */ P, /** @type {(a: number, b: number) => number} */ p, /** @type {number} */ u) {
    const go = both(p(0.5, 1.95)); const pen = mix(P.a - 20 * u, P.b + 95 * u, go); const { X, Y, z } = P; const seen = (/** @type {number} */ x) => clamp((pen - x) / (26 * u));
    g.save(); g.beginPath(); g.rect(-50, -50, pen + 50, P.H + 100); g.clip();
    P.runs.forEach((/** @type {Row[]} */ run, /** @type {number} */ i) => {
      const line = run.map((r) => [X(r), Y(/** @type {number} */ (r.v))]); if (run.length < 2) return;
      if (P.zero !== null && k.name !== 'neon') k.shape(g, poly([[line[0][0], P.zero], ...line, [line[line.length - 1][0], P.zero]]), C.wash, { flat: true, bare: true, depth: 0.5, seed: 20 + i });
      k.line(g, poly(line, false), C.line, 11 * u, { seed: 40 + i });
    }); g.restore();
    if (P.zero !== null) k.line(g, poly([[P.x0, P.zero], [P.x1, P.zero]], false), 'letters', 5 * u, { show: p(0.25, 0.7), seed: 90 });
    for (const run of P.runs) for (const r of run) if ((P.dots || run.length === 1) && seen(X(r)) > 0) k.shape(g, circle(X(r), Y(/** @type {number} */ (r.v)), (run.length === 1 ? 13 : 10) * u * seen(X(r))), C.line, { flat: true, seed: 60 });
    if (go > 0 && go < 1) { const run = P.runs.find((/** @type {Row[]} */ l) => X(l[0]) <= pen && X(l[l.length - 1]) >= pen); if (run) { const j = run.findIndex((/** @type {Row} */ r) => X(r) >= pen); const [q, r] = [run[Math.max(0, j - 1)], run[j]]; const w = X(r) - X(q); k.shape(g, circle(pen, mix(Y(q.v), Y(r.v), w > 0 ? (pen - X(q)) / w : 1), 15 * u), C.line, { flat: true, seed: 61 }); } }
    const name = (/** @type {Row} */ r, /** @type {string} */ align) => k.text(g, r.name, { x: align === 'left' ? Math.min(X(r), P.x1) - 14 * u : align === 'right' ? X(r) + 14 * u : X(r), y: P.foot, size: z * 0.9, align, width: P.every ? P.W : (P.x1 - P.x0) * 0.46, show: clamp((pen - X(r)) / (90 * u)) });
    if (P.every) for (const r of d.rows) name(r, 'center'); else { name(d.rows[0], 'left'); name(d.rows[d.rows.length - 1], 'right'); }
    for (const [r, align, x] of /** @type {[Row, string, number][]} */ ([[P.first, 'right', X(P.first) - 28 * u], [P.last, 'left', X(P.last) + 28 * u]])) if (!d.focus.has(r.i) && (r !== P.last || P.last !== P.first)) k.text(g, write(r.v), { x, y: Y(/** @type {number} */ (r.v)) - z * 0.58, size: z * 0.95, align, width: P.W, show: clamp((pen - X(r)) / (90 * u)) });
    // The one that matters, last: its thread to the ground, its point, its figure, its name.
    const lit = both(p(1.95, 2.35)); if (lit > 0) d.rows.filter((/** @type {Row} */ r) => d.focus.has(r.i)).forEach((/** @type {Row} */ r, /** @type {number} */ i, /** @type {Row[]} */ all) => {
      const { x, y, low, big, tx, y2, up, ends } = P.spot(r); const from = low ? ends + 6 * u : y; if (P.zero !== null && (low ? P.zero - from : Math.abs(P.zero - y)) > 30 * u) k.line(g, poly([[x, from], [x, P.zero]], false), C.best, 5 * u, { show: lit, seed: 70 });
      k.shape(g, circle(x, y, 19 * u * lit), C.best, { seed: 71 + i }); if (all.length > 1 && i && Math.abs(x - X(all[i - 1])) < z * 6) return;
      if (up !== null) k.line(g, poly([[x, y], [x, up]], false), C.best, 5 * u, { show: lit, seed: 80 }); k.text(g, write(r.v), { x: tx, y: y2, size: big, align: 'center', width: P.W, show: p(2.05, 2.5) });
      if (!P.every) k.text(g, r.name, { x: tx, y: low ? y2 + big * 1.22 : y2 - z * 1.15, size: z * 0.9, align: 'center', width: P.W * 0.6, show: p(2.05, 2.5) });
    });
  }

  function numberPlan(/** @type {(x: string) => number} */ wide, /** @type {number} */ x0, /** @type {number} */ x1, /** @type {number} */ y0, /** @type {number} */ y1, /** @type {number} */ u, /** @type {number} */ least, /** @type {number} */ W, /** @type {number} */ H, /** @type {G} */ g) {
    void wide; void W; const few = d.all.length > 1; const strip = few ? Math.min((y1 - y0) * 0.27, 260 * u) : 0; const z = Math.max(least, 58 * u); const room = x1 - x0; const high = k.title(g, d.figure.text, { x: x0, y: 0, size: Math.min((y1 - y0 - strip - z * 2.2) * 0.86, 460 * u, H * 0.42), width: room, show: 0 }).size; const all = high * 1.02 + (d.figure.of ? z * 1.5 : 0); const free = y1 - y0 - strip - (few ? z * 0.6 : 0);
    const n = d.all.length; const lo = Math.min(0, d.facts.min); const hi = Math.max(0, d.facts.max) || (lo < 0 ? 0 : 1); const slot = room / n; return { few, strip, z, high, y: y0 + Math.max(0, (free - all) * 0.4), slot, zero: y1 - strip * (-lo / (hi - lo)), unit: strip / (hi - lo), thick: Math.max(2, Math.min(slot * 0.68, 90 * u)) };
  }
  /** The figure, whose row it is, and all the rows, small, under it: where it stands among them. */
  function drawNumber(/** @type {G} */ g, /** @type {any} */ P, /** @type {(a: number, b: number) => number} */ p, /** @type {number} */ u) {
    const { z, high, y, zero, slot, thick } = P; const room = P.x1 - P.x0;
    if (!o.solid) k.title(g, d.figure.text, { x: P.x0, y, size: high, width: room * 1.01, ...(figureIn(k.colors)), show: p(0.55, 1.25) }); if (d.figure.of) k.text(g, d.figure.of, { x: P.x0 + 6 * u, y: y + high * 1.02 + z * 0.12, size: z, width: room, show: p(1.1, 1.6) });
    if (!P.few) return;
    const n = d.all.length;
    // So many that each is a hair: one outline for all of them, a gap where a cell is empty.
    const dense = n > 40; if (dense) { const come = out(p(1, 1.8)); for (let a = 0; a < n; a += 1) { if (d.all[a].v === null) continue; let b = a; while (b + 1 < n && d.all[b + 1].v !== null) b += 1; const tops = d.all.slice(a, b + 1).flatMap((/** @type {Row} */ r, /** @type {number} */ j) => [0, 1].map((e) => [P.x0 + slot * (a + j + e), zero - /** @type {number} */ (r.v) * P.unit * come])); if (come > 0.02) k.shape(g, poly([[P.x0 + slot * a, zero], ...tops, [P.x0 + slot * (b + 1), zero]]), C.quiet, { flat: true, seed: 3 + a }); a = b; } }
    d.all.forEach((/** @type {Row} */ r, /** @type {number} */ i) => { if (r.v === null || (dense && !(d.focus.has(r.i) && p(1.95, 2.2) > 0))) return; const come = out(p(1 + 0.7 * i / n, 1.5 + 0.7 * i / n)); const h = Math.abs(r.v) * P.unit * come; if (h < 1) return; const best = d.focus.has(r.i) && p(1.95, 2.2) > 0; const wide = dense ? Math.max(thick, 15 * u) : thick; k.shape(g, bar(P.x0 + slot * (i + 0.5) - wide / 2, r.v < 0 ? zero : zero - h, wide, h, 5 * u, r.v < 0 ? 'down' : 'up'), best ? C.best : C.quiet, { flat: n > 24, depth: 0.5, seed: i + 1 }); });
    k.line(g, poly([[P.x0, zero], [P.x1, zero]], false), 'letters', 4 * u, { show: p(0.9, 1.4), seed: 90 });
  }
}

// ---- in matter and light ----------------------------------------------------------------------------------------------------------------

/**
 * What draws the forms of a chart in matter and light. The camera looks straight at them and stands still, and the faces of all the forms are in one
 * plane parallel to the picture: a length there is the flat chart's, to the pixel, and what the light adds is only depth and shadow.
 * @param {any} stage lol-stage.mjs @param {any} matter lol-matter.mjs
 */
function solidOf(stage, { matter, lin }) {
  const HIGH = 3.2; const LENS = 2; /** The most bars that are each a form of their own: a picture holds 22. */ const OWN = 16; /** @type {any} */ let bare = null; const mine = `chart ${count += 1}`;
  return (/** @type {G} */ g, /** @type {any} */ { t, d, k, C, P, p, u }) => {
    const { W, H } = P; const m = HIGH / H; const lying = d.kind === 'bars' && !P.stand; const thick = P.thick || 60 * u; const deep = (lying ? 15 * u : d.kind === 'bars' && d.lo < 0 ? 44 * u : d.kind === 'number' ? 90 * u : d.kind === 'line' ? 105 * u : clamp(thick * 0.8, 40 * u, 130 * u)) * m;
    const floor = lying ? H * 0.97 : d.kind === 'number' ? P.y1 : d.kind === 'line' ? (P.zero === null || d.lo < 0 ? P.foot + P.z * 1.5 : P.zero) : d.lo < 0 ? P.bottom : P.zero;
    const at = (/** @type {number} */ x, /** @type {number} */ y, z = 0) => [(x - W / 2) * m, (floor - y) * m, z]; const ground = k.hex('ground'); const dark = Math.max(...lin(ground)) < 0.15; const dye = (/** @type {string} */ c) => lin(k.hex(c)); const lit = both(p(1.95, 2.35)); const glow = dark ? 0.9 : 0;
    /** @type {any[]} */ const forms = []; /** A solid rectangle whose face is this one. */ const block = (/** @type {number} */ x, /** @type {number} */ y, /** @type {number} */ w, /** @type {number} */ h, /** @type {any} */ more, z = deep) => { const r = Math.min(7 * u, w * 0.3, h * 0.3) * m; forms.push({ kind: 'box', at: at(x + w / 2, y + h / 2, -z / 2), size: [w / 2 * m, h / 2 * m, z / 2], round: r, matter: 'lacquer', rough: 0.22, ...more }); };
    /** Any outline as one solid: what `paint` fills, in the picture's own pixels, inside this rectangle. */
    const plate = (/** @type {string} */ id, /** @type {number[]} */ [x, y, w, h], /** @type {(g: G) => void} */ paint, /** @type {any} */ more, z = deep, back = 0) => {
      const s = Math.min(1000 / w, 240 / h); const cx = x + w / 2; const cy = y + h / 2; const half = 128 / s * m;
      const cell = stage.solidShape(`${mine} ${W} ${H} ${id}`, (/** @type {G} */ c) => { c.translate(512, 128); c.scale(s, s); c.translate(-cx, -cy); c.fillStyle = c.strokeStyle = '#fff'; c.lineJoin = c.lineCap = 'round'; paint(c); });
      forms.push({ kind: 'cut', cell, half: w * s / 256 + 0.05, up: h * s / 128, at: at(cx, cy, -z / 2 - back), size: [(w * s / 256 + 0.05) * half, half, z / 2], round: 3 * u * m, matter: 'lacquer', rough: 0.25, ...more });
    };
    /** The bars of these rows, painted. */ const bars = (/** @type {Row[]} */ rows, /** @type {(i: number) => number} */ mid, /** @type {number} */ wide, /** @type {number} */ zero, /** @type {number} */ unit) => (/** @type {G} */ c) => rows.forEach((r, i) => { if (r.v === null || d.focus.has(r.i)) return; const h = Math.max(1.5 * u, Math.abs(r.v) * unit); c.fillRect(mid(i) - wide / 2, r.v < 0 ? zero : zero - h, wide, h + (r.v < 0 ? 0 : 6 * u)); });
    const best = { rgb: dye(C.quiet).map((/** @type {number} */ v, /** @type {number} */ i) => mix(v, dye(C.best)[i], lit)), glow: glow * lit }; let sweep = 1; let from = 0;
    if (d.kind === 'bars') {
      const n = d.rows.length; const gap = Math.min(0.12, 0.9 / n); const alone = n <= OWN;
      d.rows.forEach((/** @type {Row} */ r, /** @type {number} */ i) => {
        if (r.v === null || !(alone || d.focus.has(r.i))) return; const long = Math.abs(r.v) * P.unit * out(p(0.45 + i * gap, 1.15 + i * gap)); if (long < 1) return; const less = r.v < 0; const half = P.thick / 2; const more = d.focus.has(r.i) ? best : { rgb: dye(C.quiet) };
        if (P.stand) block(P.x0 + P.slot * (i + 0.5) - half, less ? P.zero : P.zero - long, P.thick, long + (less || d.lo < 0 ? 0 : 12 * u), more); else block(less ? P.zero - long : P.zero, P.top + P.pitch * (i + 0.5) - half, long, P.thick, more);
      });
      if (!alone) { sweep = both(p(0.4, 1.7)); plate('bars', [P.x0, P.y0, P.x1 - P.x0, P.bottom + 6 * u - P.y0], bars(d.rows, (i) => P.x0 + P.slot * (i + 0.5), P.thick, P.zero, P.unit), { rgb: dye(C.quiet) }); }
      const base = p(0.25, 0.7); if (base > 0 && lying) block(P.zero - 4 * u, P.top, 8 * u, P.pitch * n * base, { rgb: dye('letters') }, deep * 1.15); else if (base > 0 && d.lo < 0) block(P.x0, P.zero - 3 * u, (P.x1 - P.x0) * base, 6 * u, { rgb: dye('letters') }, 14 * u * m);
    } else if (d.kind === 'line') {
      sweep = both(p(0.5, 1.95)); const top = P.y0; const low = Math.max(P.bottom, P.zero ?? 0) + 20 * u; const rect = [P.x0 - 20 * u, top, P.x1 - P.x0 + 40 * u, low - top]; const { X, Y } = P; const along = (/** @type {G} */ c, /** @type {Row[]} */ run) => run.forEach((r, i) => c[i ? 'lineTo' : 'moveTo'](X(r), Y(/** @type {number} */ (r.v))));
      plate('line', rect, (c) => { c.lineWidth = 15 * u; for (const run of P.runs) { c.beginPath(); along(c, run); c.stroke(); if (P.dots || run.length === 1) for (const r of run) { c.beginPath(); c.arc(X(r), Y(/** @type {number} */ (r.v)), 15 * u, 0, 7); c.fill(); } } }, { rgb: dye(C.line) }, 34 * u * m);
      if (P.zero !== null) plate('under', rect, (c) => { for (const run of P.runs) { if (run.length < 2) continue; c.beginPath(); along(c, run); c.lineTo(X(run[run.length - 1]), P.zero); c.lineTo(X(run[0]), P.zero); c.closePath(); c.fill(); if (d.lo >= 0) c.fillRect(X(run[0]), P.zero - 1, X(run[run.length - 1]) - X(run[0]), 20 * u); } }, { rgb: dye(C.wash), matter: 'clay', rough: 0.6 }, 90 * u * m, 12 * u * m);
      if (d.lo < 0) block(P.x0, P.zero - 3 * u, P.x1 - P.x0, 6 * u, { rgb: dye('letters') }, 14 * u * m);
      if (lit > 0) d.rows.filter((/** @type {Row} */ r) => d.focus.has(r.i)).forEach((/** @type {Row} */ r) => { if (forms.length > 18) return; const x = X(r); const y = Y(/** @type {number} */ (r.v)); forms.push({ kind: 'ball', at: at(x, y), size: 25 * u * m * lit, matter: 'lacquer', rgb: dye(C.best), glow: glow * lit }); const spot = P.spot(r); const end = P.zero === null ? y : mix(y, P.zero, lit); const from = spot.low ? spot.ends + 6 * u : mix(y, spot.up ?? y, lit); if (spot.low ? end - from > 30 * u : Math.abs(end - from) > 60 * u) { forms.push({ kind: 'tube', at: at(x, (from + end) / 2, 0.01), size: [4 * u * m, Math.abs(end - from) / 2 * m, 4 * u * m], matter: 'lacquer', rgb: dye(C.best), glow: glow * lit }); } });
    } else {
      const said = d.figure.text; const wide = stage.measure(said, 800, 0.05).w; const size = Math.min(P.high, (P.x1 - P.x0) / wide); const come = out(p(0.55, 1.35)); if (come > 0) plate('figure', [P.x0, P.y, wide * size, P.high * 1.1], (c) => stage.line(c, said, P.x0 + wide * size / 2, P.y + P.high * 0.82, size, 800, 0.05), { rgb: dye('a'), glow: glow * 0.8 }, deep, (1 - come) * deep * 1.3);      // out of the wall
      if (P.few) { if (d.facts.min < 0) block(P.x0, P.zero - 2 * u, (P.x1 - P.x0) * p(0.9, 1.4), 4 * u, { rgb: dye('letters') }, 48 * u * m); sweep = both(p(1, 2)); from = P.y1 - P.strip - 20 * u; plate('strip', [P.x0, from, P.x1 - P.x0, P.y1 + 8 * u - from], bars(d.all, (i) => P.x0 + P.slot * (i + 0.5), P.thick, P.zero, P.unit), { rgb: dye(C.quiet) }, 40 * u * m); d.all.forEach((/** @type {Row} */ r, /** @type {number} */ i) => { if (r.v !== null && d.focus.has(r.i) && forms.length < 20) { const h = Math.abs(r.v) * P.unit; if (h >= 1) block(P.x0 + P.slot * (i + 0.5) - P.thick / 2, r.v < 0 ? P.zero : P.zero - h, P.thick, h + (r.v < 0 || d.facts.min < 0 ? 0 : 8 * u), best, 44 * u * m); } }); }
    }
    const wall = d.lo >= 0 && (P.stand || (d.kind === 'line' && P.zero !== null)) ? -deep - 0.75 : -deep - 0.03; const eye = at(W / 2, H / 2, HIGH * LENS); const o = { t, studio: stage.studioOf(ground), wall: { name: '', z: wall, high: 3, ink: 0 }, eye, target: [eye[0], eye[1], 0], lens: LENS, open: 0, pool: [0, eye[1] * 0.4, 0, 5.5], edge: 0.28 };
    if (sweep < 1 && (!bare || bare.width !== W || bare.height !== H)) { bare = document.createElement('canvas'); bare.width = W; bare.height = H; matter(bare.getContext('2d'), { ...o, forms: [] }); }
    matter(g, { ...o, forms, ...stage.lampOf(forms, dark) });
    if (sweep < 1) { const c = document.createElement('canvas'); c.width = W; c.height = H; const f = /** @type {G} */ (c.getContext('2d')); const x = mix(P.x0 - 160 * u, P.x1 + 30 * u, sweep); const fade = f.createLinearGradient(x, 0, x + 130 * u, 0); fade.addColorStop(0, 'rgba(0,0,0,0)'); fade.addColorStop(1, '#000'); f.fillStyle = fade; f.fillRect(0, from, W, H - from); f.globalCompositeOperation = 'source-in'; f.drawImage(bare, 0, 0); g.save(); g.setTransform(1, 0, 0, 1, 0, 0); g.drawImage(c, 0, 0); g.restore(); }
  };
}
let count = 0;
