// @ts-check
// A table that a person gives to a film of LOL Motion, read as they wrote it (MOTION_IDEAS_PLAN step 3). PURE: no page, no farm, no disk.
//
// The rows never go to the farm's model. What does is `tableLine`: the names of the columns, the kind of each, the number of rows, and nothing else.
// So nothing here says a cell in an error that somebody might log or send: what goes wrong is a code, a line and a column, and `cell` is for the
// person's own screen (ui/film-tables.mjs). What is kept, and where: src/main/tables.ts.
//
// A cell that can be read in two ways (1,234) is never settled in silence: `open` holds both readings, and the table is not whole before the person
// has said which one is right, unless another cell of the same column says it (12,5). An empty cell is empty, never zero.

export const MOST = Object.freeze({ bytes: 2e6, rows: 5000, columns: 40, name: 60, file: 120, tables: 20 });
export const KINDS = Object.freeze(['names', 'date', 'number', 'share']);
/** What stands after a number (or before it, for money). A closed list: a word taken from a cell is a row's content, and a unit goes to the film's page. */
const UNITS = ['%', '€', '$', '£', 'k€', 'M€', 'km/h', 'km²', 'm²', 'm³', 'km', 'cm', 'mm', 'm', 'kg', 'g', 't', 'min', 'h', 's', 'cl', 'L', 'l', '°C', '°F', '°', 'kWh', 'ha'];
const AFTER = new RegExp(`(?<=[\\d)]) ?(${[...UNITS].sort((a, b) => b.length - a.length).map((u) => u.replace(/[$]/g, '\\$&')).join('|')})$`);

/** @typedef {{name: string, kind: string, unit: string}} Column */
/** @typedef {{code: string, line: number, column?: string, cell?: string, unit?: string}} Told */
/** @typedef {{mark: string, line: number, column: string, cell: string, decimal: number, thousands: number, as: string, sure: boolean}} Open */

// ---- a file, as text ---------------------------------------------------------------------------------------------------------------

/** UTF-8 when it is; else what Excel writes: UTF-16 (“Unicode text”), Windows' letters, or those of an old Excel for Mac. `as` is said to the person when it is not sure.
 *  @param {Uint8Array} b @returns {{ok: true, text: string, as: string} | {ok: false, code: string}} */
export function decode(b) {
  const is = (/** @type {number[]} */ ...x) => x.every((v, i) => b[i] === v); const as = (/** @type {string} */ name, /** @type {any} */ o) => { const text = new TextDecoder(name, o).decode(b); return text.includes('\0') ? /** @type {any} */ ({ ok: false, code: 'E_BINARY' }) : { ok: true, text, as: name }; };
  if (b.length > MOST.bytes) return { ok: false, code: 'E_HEAVY' };
  if (is(0x50, 0x4b, 3, 4) || is(0xd0, 0xcf, 0x11, 0xe0)) return { ok: false, code: 'E_WORKBOOK' };
  if (is(0xff, 0xfe)) return as('utf-16le'); if (is(0xfe, 0xff)) return as('utf-16be');
  try { return as('utf-8', { fatal: true }); } catch { /* not UTF-8 */ }
  return as(b.some((v) => [0x81, 0x8d, 0x8f, 0x90, 0x9d].includes(v)) ? 'macintosh' : 'windows-1252');      // those five are no letter for Windows, and é, è, ê, ç, ù's neighbours for that Mac
}

// ---- its lines and its cells -------------------------------------------------------------------------------------------------------

/** One line, without the marks that nobody sees (Windows puts some around its dates). @param {string} x */
const clean = (x) => x.replace(/[\u200b\u200e\u200f\u202a-\u202e\u2066-\u2069\ufeff]/g, '').replace(/[\p{Cc}\p{Zl}\p{Zp}]+/gu, ' ').trim();
const SEPARATORS = ['\t', ';', ','];

/** @param {string} text @param {string} sep @param {number} line of its beginning @returns {{ok: true, lines: {line: number, cells: string[]}[]} | {ok: false, code: string, line: number}} */
function cut(text, sep, line) {
  const out = []; const n = text.length; let i = 0;
  const end = (/** @type {number} */ from) => { let e = from; while (e < n && text[e] !== sep && text[e] !== '\n') e += 1; return e; };
  while (i < n) {
    const start = line; const cells = [];
    for (;;) {
      let q = i; while (text[q] === ' ') q += 1;
      if (text[q] !== '"') { const e = end(i); cells.push(clean(text.slice(i, e))); i = e; } else {
        const from = line; let k = q + 1; let cell = ''; let closed = false; let lines = 0;
        while (k < n) { if (text[k] !== '"') { if (text[k] === '\n') lines += 1; cell += text[k]; k += 1; } else if (text[k + 1] === '"') { cell += '"'; k += 2; } else { closed = true; k += 1; break; } }
        if (!closed) return { ok: false, code: 'E_QUOTE', line: from };
        const e = end(k);
        // “Le Monde” du soir: words between quotes, and not a quoted cell. With a separator inside, nobody can tell.
        if (text.slice(k, e).trim()) { if (lines || cell.includes(sep)) return { ok: false, code: 'E_QUOTE', line: from }; cell = text.slice(i, e); }
        cells.push(clean(cell)); line += lines; i = e;
      }
      if (text[i] !== sep) break; i += 1;
    }
    i += 1; line += 1; out.push({ line: start, cells });
  }
  return { ok: true, lines: out };
}

/** What parts the cells: a tab before “;” before “,”, for a comma is in numbers and names too. @param {string} text @returns {string} */
function separatorOf(text) {
  const lines = text.replace(/"(?:[^"]|"")*"/g, 'q').split('\n').filter((l) => l.trim());
  return SEPARATORS.find((s) => lines.filter((l) => l.includes(s)).length * 2 > lines.length) || '';
}

// ---- a number ----------------------------------------------------------------------------------------------------------------------

/** What a cell is as a number, or null. `mark`: the one it was written with, and `how` it is used there: 'decimal', 'thousands', or 'open' when both can be, `v` being then the first and `other` the second.
 *  @param {string} cell @returns {{v: number, unit: string, marks: [string, string][], other?: number} | null} */
export function numberOf(cell) {
  let x = cell.replace(/[\u00a0\u202f\u2007\u2009]/g, ' ').trim(); let less = false; let unit = '';
  const held = /^\((.+)\)$/.exec(x); if (held) { less = true; x = held[1].trim(); }
  const after = AFTER.exec(x); if (after) { unit = after[1]; x = x.slice(0, after.index).trim(); const in_ = !less && /^\((.+)\)$/.exec(x); if (in_) { less = true; x = in_[1].trim(); } }
  const sign = /^([-+\u2212\u2013]) ?/.exec(x); if (sign) { if (less) return null; less = sign[1] !== '+'; x = x.slice(sign[0].length); }
  const money = !unit && /^([€$£]) ?/.exec(x); if (money) { unit = money[1]; x = x.slice(money[0].length); }
  const is = (/** @type {string} */ digits, /** @type {[string, string][]} */ marks = [], /** @type {string} */ other = '') => { const s = (/** @type {string} */ d) => { const v = Number(d); return v && less ? -v : v; }; return digits.replace(/\D/g, '').length > 15 ? null : { v: s(digits), unit, marks, ...(other ? { other: s(other) } : {}) }; };
  let m;
  if (/^(?:0|[1-9]\d*)$/.test(x)) return is(x);      // 06 12, 01000 and 007 are no numbers
  if ((m = /^([1-9]\d{0,2}(?:([ '\u2019])\d{3})(?:\2\d{3})*)(?:([.,])(\d+))?$/.exec(x))) return is(`${m[1].replace(/\D/g, '')}.${m[4] || 0}`, m[3] ? [[m[3], 'decimal']] : []);
  if ((m = /^([1-9]\d{0,2}(?:,\d{3})+)\.(\d+)$/.exec(x))) return is(`${m[1].replace(/\D/g, '')}.${m[2]}`, [[',', 'thousands'], ['.', 'decimal']]);
  if ((m = /^([1-9]\d{0,2}(?:\.\d{3})+),(\d+)$/.exec(x))) return is(`${m[1].replace(/\D/g, '')}.${m[2]}`, [['.', 'thousands'], [',', 'decimal']]);
  if ((m = /^[1-9]\d{0,2}(?:([.,])\d{3})(?:\1\d{3})+$/.exec(x))) return is(x.replace(/\D/g, ''), [[m[1], 'thousands']]);
  if ((m = /^([1-9]\d{0,2})([.,])(\d{3})$/.exec(x))) return is(`${m[1]}.${m[3]}`, [[m[2], 'open']], m[1] + m[3]);
  if ((m = /^(0|[1-9]\d*|)([.,])(\d+)$/.exec(x))) return is(`${m[1] || 0}.${m[3]}`, [[m[2], 'decimal']]);
  if ((m = /^(\d)(?:([.,])(\d+))?E([+-]\d{1,2})$/i.exec(x))) return is(`${m[1]}.${m[3] || 0}e${m[4]}`, m[2] ? [[m[2], 'decimal']] : []);
  return null;
}
/** Written where there is no number: empty, and said so. */
const NOTHING = /^(?:[-\u2013\u2014]+|n\/?a|#n\/a|nd|n\.d\.|nc|n\.c\.|\?|\.{2,3}|abs(?:\.|ente?)?|#\S+[!?])$/i;
const YEAR = /^(?:19|20)\d\d$/;
const MONTH = '(?:jan(?:v(?:ier)?|uary)?|f[ée]v(?:rier)?|feb(?:ruary)?|mar(?:s|ch)?|a(?:vr(?:il)?|pr(?:il)?)|mai|may|jui(?:n|l(?:let)?)|ju(?:ne?|ly?)|ao[uû]t|aug(?:ust)?|sept?(?:embre|ember)?|oct(?:obre|ober)?|nov(?:embre|ember)?|d[ée]c(?:embre|ember)?)\\.?';
const DATE = new RegExp(`^(?:(?:0?[1-9]|[12]\\d|3[01])[/.-](?:0?[1-9]|[12]\\d|3[01])(?:[/.-](?:\\d{4}|\\d\\d))?|\\d{4}[/.-](?:0?[1-9]|1[0-2])(?:[/.-](?:0?[1-9]|[12]\\d|3[01]))?(?:[T ]\\d\\d?:\\d\\d.*)?|(?:\\p{L}+\\.? )?(?:(?:1er|1st|2nd|3rd|\\d{1,2}(?:th)?)[ -])?${MONTH}[ -](?:(?:19|20)?\\d\\d)|(?:\\p{L}+\\.? )?(?:1er|\\d{1,2})[ -]${MONTH}|${MONTH} \\d{1,2}(?:st|nd|rd|th)?(?:,? (?:19|20)\\d\\d)?)$`, 'iu');
/** A date a person wrote, in French or in English, with the numbers of a day: 12/03/2026, 2026-03-12, 12 mars, March 12, 2026, janv. 2026. A month alone is a name. @param {string} x */
export const isDate = (x) => DATE.test(x.replace(/[\u00a0\u202f]/g, ' '));

// ---- the whole table ---------------------------------------------------------------------------------------------------------------

/** What the person said of it in the preview: whether the first line holds the names, the names, the kinds, and how a mark of the numbers is used.
 *  @typedef {{first?: boolean, names?: Record<number, string>, kinds?: Record<number, string>, marks?: Record<string, string>}} Said */
/** @param {string} text @param {Said} [said]
 *  @returns {{ok: false, code: string, line?: number, has?: number, want?: number, sep?: string} | {ok: true, first: boolean, columns: Column[], rows: (string|number|null)[][], lines: number[], raw: string[][], notes: Told[], wrong: Told[], open: Open[]}} */
export function readTable(text, said = {}) {
  let body = String(text || '').replace(/^\ufeff/, '').replace(/\r\n?/g, '\n'); let at = 1;
  const told = /^"?sep=(.)"?[;,\t]*\n/i.exec(body); if (told) { body = body.slice(told[0].length); at = 2; }      // the line that Excel reads for itself
  if (!body.trim()) return { ok: false, code: 'E_EMPTY' };
  const sep = (told && SEPARATORS.includes(told[1]) && told[1]) || separatorOf(body); if (!sep) return { ok: false, code: 'E_NO_CELLS' };
  const got = cut(body, sep, at); if (!got.ok) return got;
  /** @type {Told[]} */ const notes = []; const full = (/** @type {string[]} */ c) => c.reduce((n, x, i) => (x ? i + 1 : n), 0);
  const all = got.lines.filter((l) => full(l.cells)); while (all.length > 2 && full(all[0].cells) === 1 && (all[0].cells.length === 1 || (full(all[1].cells) > 1 && !all[1].cells.some((x) => numberOf(x) || isDate(x))))) { notes.push({ code: 'title', line: all[0].line, cell: all[0].cells[0] }); all.shift(); }      // a title over the table
  const wide = all[0].cells.length; if (wide > MOST.columns) return { ok: false, code: 'E_COLUMNS', line: all[0].line };
  const more = all.find((l) => full(l.cells) > wide); if (more) return { ok: false, code: 'E_CELLS', line: more.line, has: full(more.cells), want: wide, sep };
  for (const l of all) if (l.cells.length < wide) notes.push({ code: 'short', line: l.line });
  const kept = Array.from({ length: wide }, (_, i) => i).filter((i) => all.some((l) => l.cells[i])); if (kept.length < 2) return { ok: false, code: 'E_NO_CELLS' };
  const grid = all.map((l) => kept.map((i) => l.cells[i] || ''));

  // The first line: names, or already the table. A line that is no name goes to nobody, but one taken for names would.
  const type = (/** @type {string} */ x) => (!x || NOTHING.test(x) ? '' : numberOf(x) ? 'number' : isDate(x) ? 'date' : 'text');
  const votes = kept.map((_, i) => {
    const under = grid.slice(1).map((r) => type(r[i])).filter(Boolean); const most = ['number', 'date', 'text'].find((k) => under.filter((x) => x === k).length * 2 >= under.length); const top = type(grid[0][i]); if (!top || !under.length || most === 'text') return 0;
    return top !== most ? 1 : YEAR.test(grid[0][i]) && !grid.slice(1).every((r) => !r[i] || YEAR.test(r[i])) ? 1 : -1;      // Pays;2023;2024
  });
  const first = said.first === undefined ? !votes.some((v) => v < 0) : said.first; const rows = first ? grid.slice(1) : grid; const lines = all.map((l) => l.line).slice(first ? 1 : 0);
  if (!rows.length) return { ok: false, code: 'E_ONLY_NAMES' }; if (rows.length > MOST.rows) return { ok: false, code: 'E_ROWS', has: rows.length, want: MOST.rows };

  // A chart asks a column by its name: each is one line, and no two are the same.
  /** @type {string[]} */ const names = [];
  kept.forEach((_, i) => { const own = said.names && said.names[i] !== undefined ? said.names[i] : first ? grid[0][i] : ''; const base = clean(own).slice(0, MOST.name - 5).trim() || `Column ${i + 1}`; let name = base; for (let n = 2; names.includes(name); n += 1) name = `${base} (${n})`; names.push(name); });

  /** @type {Told[]} */ const wrong = []; /** @type {Open[]} */ const open = [];
  const read = kept.map((_, i) => rows.map((r) => (r[i] && !NOTHING.test(r[i]) ? numberOf(r[i]) : null)));
  const uses = (/** @type {(ReturnType<typeof numberOf>)[]} */ cells, /** @type {string} */ mark) => {
    const seen = new Set(cells.flatMap((c) => (c ? c.marks.map(([m, how]) => (how === 'open' ? '' : m === mark ? how : how === 'decimal' ? 'thousands' : 'decimal')) : []))); seen.delete(''); return seen.size === 1 ? [...seen][0] : '';      // the other mark says it too: 12.5 leaves the comma to the thousands
  };
  const columns = names.map((name, i) => {
    const cells = rows.map((r) => r[i]); const some = cells.filter((x) => x && !NOTHING.test(x)); const nums = read[i].filter(Boolean); const asked = said.kinds && said.kinds[i];
    const years = some.length > 0 && some.every((x) => YEAR.test(x)) && (/^(?:ann[ée]e|year|an|date|exercice|rentr[ée]e|promo)/i.test(name) || (i === 0 && kept.length > 1));
    let kind = asked && KINDS.includes(asked) ? asked : !some.length ? 'names' : years ? 'date' : nums.length && nums.length * 2 >= some.length ? 'number' : some.every(isDate) ? 'date' : 'names';
    if (kind !== 'number' && kind !== 'share') return { name, kind, unit: '' };
    const own = [...new Set(nums.map((c) => /** @type {any} */ (c).unit).filter(Boolean))]; let unit = own.sort((a, b) => nums.filter((c) => /** @type {any} */ (c).unit === b).length - nums.filter((c) => /** @type {any} */ (c).unit === a).length)[0] || '';
    if (!unit && (kind === 'share' || (!asked && /%/.test(name)))) unit = '%'; else if (own.length) cells.forEach((cell, r) => { const c = read[i][r]; if (c && c.unit !== unit && c.v !== 0) wrong.push({ code: 'unit', line: lines[r], column: name, cell, unit }); });
    kind = unit === '%' ? 'share' : 'number'; return { name, kind, unit };
  });
  const values = rows.map((r, n) => r.map((cell, i) => {
    const { name, kind } = columns[i]; if (!cell) return null; if (kind !== 'number' && kind !== 'share') return cell;
    if (NOTHING.test(cell)) { notes.push({ code: 'nothing', line: lines[n], column: name, cell }); return null; }
    const c = read[i][n]; if (!c) { wrong.push({ code: 'number', line: lines[n], column: name, cell }); return null; }
    if (c.other === undefined) return c.v;
    const mark = c.marks[0][0]; const sure = uses(read[i], mark); const as = sure || (said.marks && said.marks[mark]) || '';
    if (!sure) open.push({ mark, line: lines[n], column: name, cell, decimal: c.v, thousands: c.other, as, sure: false });
    return as === 'thousands' ? c.other : c.v;
  }));
  if (!columns.some((c) => c.kind === 'number' || c.kind === 'share')) wrong.push({ code: 'no-numbers', line: 0 });
  rows.forEach((r, n) => { if (/^(?:sous-)?(?:total|totaux|somme|ensemble|sum)\b/i.test(r.find(Boolean) || '')) notes.push({ code: 'total', line: lines[n], cell: r.find(Boolean) }); });
  return { ok: true, first, columns, rows: values, lines, raw: rows, notes, wrong, open };
}

/** Every word about it that goes to the farm's model: its number in the film, the names of its columns, the kind of each, the number of rows. Never the file's name, nor a unit, nor a cell.
 *  @param {{id: string, columns: Column[], rows: any[] | number}} table `rows`: them, or how many */
export function tableLine(table) {
  const n = Array.isArray(table.rows) ? table.rows.length : Number(table.rows) || 0;
  return `${table.id}: ${n} row${n === 1 ? '' : 's'}. Columns: ${table.columns.map((c) => `${JSON.stringify(c.name)} (${c.kind})`).join(', ')}.`;
}

/** The number of a new table: the one that a chart of the film asks for and this computer has not (a film that came from another one, a table taken out), when it has the columns of that chart; else a free one, that no chart names.
 *  @param {any} film its list, or null @param {string[]} have @param {Column[]} columns @returns {string} */
export function idFor(film, have, columns) {
  const names = columns.map((c) => c.name); const charts = ((film && film.shots) || []).map((/** @type {any} */ s) => s && s.chart).filter((/** @type {any} */ c) => c && /^table-[1-9]\d{0,2}$/.test(String(c.table))); const free = charts.filter((/** @type {any} */ c) => !have.includes(c.table));
  const lost = free.find((/** @type {any} */ c) => free.filter((/** @type {any} */ x) => x.table === c.table).every((/** @type {any} */ x) => [x.names, x.values].every((n) => !n || names.includes(n)))); if (lost) return lost.table;
  let n = 1; while (have.includes(`table-${n}`) || charts.some((/** @type {any} */ c) => c.table === `table-${n}`)) n += 1; return `table-${n}`;
}

// ---- a table pasted in a sentence ----------------------------------------------------------------------------------------------------

/** The lines of a text that are a table: tabs on two lines, “;” on three, or “,” on three when half of them hold a number. A poem, a list of things and a script are none.
 *  @param {string} text @param {Set<string>} [left] those that stay in it: they are passed over @returns {{start: number, end: number, text: string} | null} */
export function tableIn(text, left) {
  const t = firstIn(String(text || '')); return t && left && left.has(t.text) ? tableIn(`${text.slice(0, t.start)}${'.'.repeat(t.end - t.start)}${text.slice(t.end)}`, left) : t;
}
/** What is cut in two here leaves rows in the sentence, and the sentence goes to the farm's model: so a line with no figure (août 2025;; or août 2025, its “;” lost) is of the table, when a row of the same width follows.
 *  @param {string} src @returns {{start: number, end: number, text: string} | null} */
function firstIn(src) {
  /** @typedef {{from: number, to: number, line: string}} Line */ /** @type {Line[]} */ const lines = []; let from = 0;
  for (const line of src.split('\n')) { lines.push({ from, to: from + line.length, line }); from += line.length + 1; }
  const filled = (/** @type {string[]} */ c) => c.filter((x) => x.trim()).length; const figure = (/** @type {string[]} */ c) => c.some((x) => numberOf(clean(x)));
  for (const [sep, least] of /** @type {[string, number][]} */ ([['\t', 2], [';', 3], [',', 3]])) {
    const bare = (/** @type {Line} */ l) => l.line.replace(/"(?:[^"]|"")*"/g, 'q'); const split = (/** @type {Line} */ l) => bare(l).split(sep); const most = sep === '\t' ? 0 : 1;
    const sure = (/** @type {Line} */ l) => { const c = split(l); return c.length > 1 && filled(c) > most && !(sep === ',' && c.length === 2 && /\d,\d/.test(bare(l))); };      // alone, 1,5 kg is one number
    /** @type {Line[]} */ let run = []; /** @type {Line[]} */ let wait = [];
    for (const l of [...lines, null]) {
      const c = l ? split(l) : []; if (l && run.length && !filled(c)) continue; const wide = run.length ? split(run[0]).length : 0;
      const row = !!l && (sure(l) || (run.length > 0 && c.length > 1 && (filled(c) > most || c.length === wide)));
      if (l && run.length && (row ? !wait.length || (c.length === wide && (figure(c) || !figure(split(run[run.length - 1])))) : wait.length < 3 && l.line.length < 40 && !/[.!?:…]\s*$/.test(l.line))) { if (row) { run.push(...wait, l); wait = []; } else wait.push(l); continue; }      // names over new rows begin another table
      while (sep === ',' && run.length && filled(split(run[run.length - 1])) < 2 && !figure(split(run[run.length - 1]))) run.pop();      // “Merci,” under it
      if (run.filter(sure).length >= least && (sep !== ',' || run.filter((x) => figure(split(x))).length * 2 >= run.length)) { const start = run[0].from; const end = run[run.length - 1].to; return { start, end, text: src.slice(start, end) }; }
      run = l && sure(l) ? [l] : []; wait = [];
    }
  }
  return null;
}
/** The text without those lines. @param {string} text @param {{start: number, end: number}} t */
export const without = (text, t) => [text.slice(0, t.start).trimEnd(), text.slice(t.end).trimStart()].filter(Boolean).join('\n');
