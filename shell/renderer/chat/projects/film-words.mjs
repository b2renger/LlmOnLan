// @ts-check
// The words a film shows, in fields (MOTION_IDEAS_PLAN step 1). PURE: no page, no farm, no disk.
//
// A shot declares nothing for this. Its program, shots/<id>/shot.mjs, is read as text and never run: what stands between quotes where the
// guides say that words go (k.title, k.text, `say`, `print`, w.text, w.letters, k.bars) is a word a person can change, and it is known by its
// place in the file. What the program works out (`${n} bikes`) stays with the agent. A file this reader is not sure of has no field at all.

import { hash } from '../core/ids.mjs';

// ---- the reader ---------------------------------------------------------------------------------------------------------------

/** @typedef {{kind: string, at: number, end: number, q: string, text: string}} Word `q`: its quotes, or '' for a number; `text`: what is on screen */
/** @typedef {{t: 'word'|'name'|'number'|'sign'|'other', v: string, at: number, end: number, text?: string}} Token */

const TOKEN = /\s+|\/\/[^\n\r\u2028\u2029]*|\/\*[\s\S]*?\*\/|'(?:[^'\\\n\r]|\\(?:\r\n|[\s\S]))*'|"(?:[^"\\\n\r]|\\(?:\r\n|[\s\S]))*"|[\p{L}$_][\p{L}\p{M}\p{N}$_]*|\d[\w.]*|=>|[^\s'"]/yu;
const REGEX = /\/(?:[^/\\[\n\r]|\\[^\n\r]|\[(?:[^\]\\\n\r]|\\[^\n\r])*\])+\/[a-z]*/y;
/** After one of these, a `/` begins a regular expression; after any other name, a number or a closed bracket, it divides. */
const BEFORE = /^(?:return|typeof|case|in|of|delete|void|throw|new|do|else|await|yield)$/;
const ESCAPES = /** @type {Record<string, string>} */ ({ n: '\n', t: '\t', r: '\r', b: '\b', f: '\f', v: '\v', 0: '\0' });

/** What a text between quotes says; null when that is not sure. @param {string} body */
function said(body) {
  let sure = true;
  const text = body.replace(/\\(?:u\{([0-9a-f]{1,6})\}|u([0-9a-f]{4})|x([0-9a-f]{2})|(\r\n|[\s\S]))/gi, (_all, long, four, two, one) => {
    const code = parseInt(long || four || two || '', 16);
    if (code <= 0x10ffff) return String.fromCodePoint(code);
    if (!one || /[1-9ux]/.test(one)) { sure = false; return ''; }
    return /^[\n\r\u2028\u2029]/.test(one) ? '' : ESCAPES[one] ?? one;
  });
  return sure ? text : null;
}

/** A program in pieces, without its spaces and its comments; null when one of them does not end. @param {string} src @param {number} [from] @param {boolean} [inside] up to the `}` that ends a `${` @returns {{list: Token[], end: number}|null} */
function pieces(src, from = 0, inside = false) {
  /** @type {Token[]} */ const list = []; let i = from; let open = 0;
  while (i < src.length) {
    const last = list[list.length - 1]; const c = src[i];
    if (c === '`') {
      let j = i + 1; let whole = true;
      while (src[j] !== '`') {
        if (j >= src.length) return null;
        if (src[j] === '\\') j += 2;
        else if (src[j] === '$' && src[j + 1] === '{') { const p = pieces(src, j + 2, true); if (!p) return null; whole = false; j = p.end + 1; } else j += 1;
      }
      // One that a name stands before (String.raw`…`) says what that name makes of it.
      const text = whole && !(last && (last.t === 'name' || /^[)\]]$/.test(last.v))) ? said(src.slice(i + 1, j).replace(/\r\n?/g, '\n')) : null;
      list.push({ t: text == null ? 'other' : 'word', v: '`', at: i, end: j + 1, ...(text == null ? {} : { text }) }); i = j + 1; continue;
    }
    if (c === '/' && !/^\/[/*]/.test(src.slice(i, i + 2)) && (!last || (last.t === 'sign' ? !/^[)\]}]$/.test(last.v) : last.t === 'name' && BEFORE.test(last.v)))) {
      REGEX.lastIndex = i; const r = REGEX.exec(src); if (!r) return null;
      list.push({ t: 'other', v: '/', at: i, end: i + r[0].length }); i += r[0].length; continue;
    }
    TOKEN.lastIndex = i; const m = TOKEN.exec(src); if (!m) return null;      // a quote that is not closed on its line
    const v = m[0]; const at = i; i += v.length;
    if (/^\s/.test(v) || /^\/[/*]/.test(v)) continue;
    if (v === '/' && src[i] === '*') return null;                             // a comment without an end
    if (/^['"]/.test(v)) { const text = said(v.slice(1, -1)); list.push({ t: text == null ? 'other' : 'word', v: v[0], at, end: i, ...(text == null ? {} : { text }) }); continue; }
    if (/^\d/.test(v)) { list.push({ t: 'number', v, at, end: i }); continue; }
    if (/^[\p{L}$_]/u.test(v)) { list.push({ t: 'name', v, at, end: i }); continue; }
    if (inside && v === '{') open += 1;
    if (inside && v === '}') { if (!open) return { list, end: at }; open -= 1; }
    list.push({ t: 'sign', v, at, end: i });
  }
  return inside ? null : { list, end: i };
}

/** The words of a shot's program, in the order of the file, and how many it works out by itself; null when the program is not read for sure. @param {string} src @returns {{words: Word[], more: number}|null} */
export function wordsIn(src) {
  const p = pieces(String(src)); if (!p) return null;
  const T = p.list; const is = (/** @type {number} */ n, /** @type {string} */ v) => !!T[n] && T[n].t === 'sign' && T[n].v === v;
  /** From piece `n`, up to the comma or the bracket that ends it. */
  const upTo = (/** @type {number} */ n) => { let deep = 0; let j = n; for (; j < T.length; j += 1) { if (T[j].t !== 'sign') continue; if (/^[([{]$/.test(T[j].v)) deep += 1; else if (/^[)\]}]$/.test(T[j].v)) { if (!deep) break; deep -= 1; } else if (T[j].v === ',' && !deep) break; } return j; };
  /** @type {Word[]} */ const words = []; let more = 0;
  const take = (/** @type {string} */ kind, /** @type {number} */ a, /** @type {number} */ b) => {
    const x = T[a]; const n = kind === 'number';
    if (b === a + 1 && (n ? x.t === 'number' && /^\d+(?:\.\d+)?$/.test(x.v) : x.t === 'word')) words.push({ kind, at: x.at, end: x.end, q: n ? '' : x.v, text: n ? x.v : String(x.text) });
    else more += 1;
  };
  T.forEach((x, n) => {
    if (x.t === 'name' && is(n - 1, '.') && is(n + 1, '(') && /^(?:title|text|letters|bars|(?:fill|stroke)Text)$/.test(x.v)) {
      const a = n + 2; const b = upTo(a); if (a >= b) return;
      if (/T/.test(x.v)) { more += 1; return; }                               // drawn by hand on a thing, its outline often apart: a change would leave one of the two
      if (x.v === 'letters') { take('letters', a, b); return; }
      if (!is(b, ',')) return;                                                // one argument: another program's own `text`
      const c = b + 1; const d = upTo(c); if (c >= d) return;
      if (x.v !== 'bars') { take(x.v === 'text' && T[a].t === 'word' ? 'letters' : x.v, c, d); return; }      // w.text(name, 'WORD', …): solid letters
      if (!is(c, '[') || !is(d - 1, ']')) { more += 1; return; }
      for (let j = c + 1; j < d - 1; j = upTo(j) + 1) { const e = upTo(j); const mid = is(j, '[') ? upTo(j + 1) : j; if (!is(mid, ',')) { more += 1; continue; } take('name', j + 1, mid); take('number', mid + 1, is(e - 2, ',') ? e - 2 : e - 1); }
    } else if ((x.t === 'name' ? x.v : x.t === 'word' ? x.text : '') === 'say' && (is(n - 1, '{') || is(n - 1, ','))) {
      if (is(n + 1, ':')) take('say', n + 2, upTo(n + 2)); else if (x.t === 'name' && (is(n + 1, ',') || is(n + 1, '}'))) more += 1;
    } else if (x.t === 'name' && x.v === 'print' && is(n + 1, ':') && (is(n - 1, '{') || is(n - 1, ',')) && T[n + 2] && T[n + 2].t === 'word') take('print', n + 2, upTo(n + 2));      // else a painter
  });
  return { words: words.sort((a, b) => a.at - b.at), more };
}

// ---- the writer ---------------------------------------------------------------------------------------------------------------

/** The most a person may type in one field, in characters. */
export const MOST_WORD = 2000;
/** Those words may have more than one line; the others are set by the library, in rows it chooses. */
const ROWS = /^(?:title|text)$/; export const oneLine = (/** @type {{kind: string}} */ w) => !ROWS.test(w.kind);

/** A text as it stands between those quotes: JSON's own escapes, so whatever it holds is a text for the program, and never a part of it. The marks that turn the direction of a line are written out, for an eye and for the agent. @param {string} text @param {string} q */
function quoted(text, q) {
  const x = JSON.stringify(text).slice(1, -1).replace(/\\([\s\S])/g, (all, c) => (c === '"' ? '"' : c === 'n' && q === '`' ? '\n' : all));
  return q + x.replace(q === '`' ? /`|\$(?=\{)/g : q === "'" ? /'/g : /"/g, '\\$&').replace(/<(\/script|!--)/gi, '<\\$1')
    .replace(/[\u061c\u200e\u200f\u2028-\u202e\u2066-\u2069]/g, (c) => `\\u${c.charCodeAt(0).toString(16).padStart(4, '0')}`) + q;
}
/** What a person typed, as that word takes it; null: a chart's bar takes a number, from zero. @param {{kind: string}} w @param {string} typed @returns {string|null} */
export function asWord(w, typed) {
  const text = String(typed).replace(/\r\n?/g, '\n');
  if (w.kind !== 'number') return ROWS.test(w.kind) ? text : text.replace(/\s*\n\s*/g, ' ');
  const n = text.replace(/\s/g, '').replace(',', '.'); return /^\d{1,15}(?:\.\d{1,9})?$/.test(n) ? String(Number(n)) : null;
}
/** The program with its word `i` changed, in its place; null when that word is not `was` any more, or when anything else would change. @param {string} src @param {number} i @param {string} was @param {string} now @returns {string|null} */
export function withWord(src, i, was, now) {
  const a = wordsIn(src); const w = a && a.words[i]; if (!a || !w || w.text !== was) return null;
  const text = asWord(w, now); if (text == null) return null;
  const next = src.slice(0, w.at) + (w.q ? quoted(text, w.q) : text) + src.slice(w.end); const b = wordsIn(next);
  return b && b.more === a.more && b.words.length === a.words.length && b.words.every((x, j) => x.kind === a.words[j].kind && x.text === (j === i ? text : a.words[j].text)) ? next : null;
}

// ---- the words a person typed, through what the agent does next ------------------------------------------------------------------
// They stand in the shot's line of film.json while they are on screen: "typed": [{ "of": "9f2c", "i": 0, "now": "Léna" }]. `of` is a mark of
// the word that was there first, not the word, and too short to guess it from: a film that is shared gives its list to whoever opens it, and
// a name taken out is taken out.

const flat = (/** @type {any} */ v) => String(v).normalize('NFC').replace(/\s+/g, ' ').trim(); const low = (/** @type {any} */ v) => flat(v).toLowerCase();
const markOf = (/** @type {string} */ v) => hash(flat(v)).slice(0, 4);
/** @typedef {{of: string, i: number, now: string}} Typed */
/** @param {any} s a line of the list @returns {Typed[]} */
export const typedOf = (s) => (s && Array.isArray(s.typed) ? s.typed : []).filter((/** @type {any} */ x) => x && typeof x.of === 'string' && Number.isInteger(x.i) && typeof x.now === 'string');
/** The words of a shot that are the person's, to say to the agent: not a text they emptied. @param {any} s @returns {string[]} */
export const typedNow = (s) => [...new Set(typedOf(s).map((x) => x.now.trim()).filter(Boolean))];
const near = (/** @type {any[]} */ l, /** @type {number} */ i) => l.sort((a, b) => Math.abs(a.i - i) - Math.abs(b.i - i))[0];

/** That word is the person's from now on; or it is the first one again, and no more theirs (the mark says nothing of its lines, so one with lines of its own stays theirs). @param {any} s @param {number} i @param {string} was @param {string} now @returns {{typed: Typed[]|undefined}} */
export function type(s, i, was, now) {
  const all = typedOf(s); const old = near(all.filter((x) => x.now === was), i); const of = old ? old.of : markOf(was);
  const left = all.filter((x) => x !== old); const next = old && of === markOf(now) && !now.includes('\n') ? left : [...left, { of, i, now }];
  return { typed: next.length ? next : undefined };
}
/** Whether a person's own words name that text: whole, not a piece of another word. @param {string} words @param {string} text */
const names = (words, text) => { const w = low(words); const x = low(text); if (!x) return false; for (let k = w.indexOf(x); k >= 0; k = w.indexOf(x, k + 1)) if (!/[\p{L}\p{N}]$/u.test(w.slice(0, k)) && !/^[\p{L}\p{N}]/u.test(w.slice(k + x.length))) return true; return false; };

/** After the agent has written a shot again: each word the person typed is there still; or the first one is back, and theirs takes its place, unless they have just asked for the first (`asked`); or that is not sure, nothing is changed, and it is said (`gone`).
 *  @param {string} src @param {Typed[]} typed @param {string} [asked] @returns {{src: string, typed: Typed[], back: string[], gone: string[]}} */
export function keepTyped(src, typed, asked = '') {
  const a = wordsIn(src); /** @type {string[]} */ const back = []; /** @type {string[]} */ const gone = [];
  if (!a) return { src, typed, back, gone };
  const free = a.words.map((w, i) => ({ i, text: w.text })); /** @type {Typed[]} */ const kept = []; let next = src;
  const take = (/** @type {any} */ w) => { if (w) free.splice(free.indexOf(w), 1); return w; };
  // In a style's own capitals it is theirs still; when it is the first word in its own capitals, or on its own lines, it is not.
  const lost = typed.filter((x) => {
    const w = x.now && take(near(free.filter((f) => f.text === x.now), x.i) || near(free.filter((f) => low(f.text) === low(x.now) && markOf(f.text) !== x.of), x.i));
    if (w) kept.push({ ...x, i: w.i }); return !w;
  });
  for (const x of lost) {
    const like = free.filter((f) => markOf(f.text) === x.of); const w = new Set(like.map((f) => flat(f.text))).size === 1 ? take(near(like, x.i)) : null;      // two texts with one mark: which one is not known
    if (!w) { if (x.now) gone.push(x.now); else kept.push(x); continue; }
    if (names(asked, w.text) && !names(asked, x.now)) continue;
    const put = withWord(next, w.i, w.text, x.now); if (put == null) { gone.push(x.now); continue; }
    next = put; kept.push({ ...x, i: w.i }); if (x.now) back.push(x.now);
  }
  return { src: next, typed: kept.sort((x, y) => x.i - y.i), back, gone };
}

// ---- the figures nobody gave -------------------------------------------------------------------------------------------------------
// An hour, a date, a year, an amount that is on screen and that the person wrote nowhere. Said to them, never to the agent, which would
// only invent another. Only what is sure: no name, no small number alone (a step, a rank), and in what they wrote a number counts in
// figures or in letters, in French or in English.

const VALUE = new Map(('zéro zero minuit midnight:0 un une one:1 deux two:2 trois three:3 quatre four:4 cinq five:5 six:6 sept seven:7 huit eight:8 neuf nine:9 dix ten dizaine:10 onze eleven:11 douze twelve midi noon douzaine dozen:12 '
  + 'treize thirteen:13 quatorze fourteen:14 quinze fifteen quart quarter quinzaine:15 seize sixteen:16 seventeen:17 eighteen:18 nineteen:19 vingt vingts twenty vingtaine:20 trente thirty demi demie half trentaine:30 '
  + 'quarante forty:40 cinquante fifty:50 soixante sixty:60 septante seventy:70 huitante octante eighty:80 nonante ninety:90 cent cents hundred centaine:100 mille thousand:1000')
  .split(/(?<=:\d+) /).flatMap((x) => { const [w, n] = x.split(':'); return w.split(' ').map((y) => /** @type {[string, number]} */ ([y, Number(n)])); }));
const MONTHS = [['janvier', 'january', 'jan'], ['février', 'fevrier', 'february', 'feb'], ['mars', 'march'], ['avril', 'april'], ['mai', 'may'], ['juin', 'june'], ['juillet', 'july'], ['août', 'aout', 'august'], ['septembre', 'september', 'sept'], ['octobre', 'october'], ['novembre', 'november'], ['décembre', 'decembre', 'december']];
const MONTH = MONTHS.flat().sort((a, b) => b.length - a.length).join('|');
const GROUPED = "\\d{1,3}(?:[ \\u00a0\\u202f.,’']\\d{3})+(?!\\d)";
const plainly = (/** @type {string} */ n) => String(Number(/^\d{1,3}(?:\D\d{3})+$/.test(n) ? n.replace(/\D/g, '') : n.replace(',', '.')));

/** Every number in what a person wrote. @param {string[]} texts @returns {Set<string>} */
export function numbersOf(texts) {
  /** @type {Set<string>} */ const out = new Set();
  for (const raw of texts) {
    const x = String(raw).normalize('NFC').toLowerCase();
    for (const n of [...(x.match(new RegExp(GROUPED, 'g')) || []), ...(x.match(/\d+[.,]\d+/g) || []), ...(x.match(/\d+/g) || [])]) out.add(plainly(n));
    MONTHS.forEach((l, i) => { if (new RegExp(`(?<!\\p{L})(?:${l.join('|')})(?!\\p{L})`, 'u').test(x)) out.add(String(i + 1)); });
    let all = 0; let sum = 0; let on = false; const end = () => { if (on) out.add(String(all + sum)); all = 0; sum = 0; on = false; };
    for (const w of x.split(/[^\p{L}]+/u)) {
      const v = VALUE.get(w); if (v === undefined) { if (!/^(?:et|and)?$/.test(w)) end(); continue; }
      out.add(String(v)); on = true;
      if (v === 1000) { all += (sum || 1) * 1000; sum = 0; } else if (v === 100 || (v === 20 && sum === 4)) sum = (sum || 1) * v; else sum += v;
    }
    end();
  }
  return out;
}

const HOUR = '(?<h>[01]?\\d|2[0-4])(?:\\s?(?:h|heures?|hours?)(?:\\s?(?<m>[0-5]\\d))?|:(?<mm>[0-5]\\d))(?![\\p{L}\\p{N}])';
const DATE = '(?<d>[0-3]?\\d)[/.](?<mo>[01]?\\d)[/.](?<y>(?:19|20)?\\d\\d)(?![\\p{L}\\p{N}])';
const NUMBER = `(?<n>${GROUPED}|\\d+(?:[.,]\\d+)?)(?<u>\\s?(?:%|‰|°\\s?[cf]?|€|\\$|£|[ap]\\.?m\\.?|euros?|km/h|km|cm|mm|m²|m|kg|mg|g|cl|ml|l|min|ans|(?:${MONTH})))?(?![\\p{L}\\p{N}])`;
const FIGURE = new RegExp(`(?<![\\p{L}\\p{N}.,/:-])(?:${DATE}|${HOUR}|(?<before>(?:${MONTH})\\s)?${NUMBER})`, 'giu');

/** The figures of a text on screen that are not among those numbers, as they are written there. @param {string} text @param {Set<string>} given @returns {string[]} */
export function notGiven(text, given) {
  const out = []; const has = (/** @type {any} */ n) => given.has(String(Number(n)));
  for (const f of flat(text).matchAll(FIGURE)) {
    const g = /** @type {Record<string, string|undefined>} */ (f.groups); let ok = true;
    if (g.h) { const m = g.m || g.mm; const h = Number(g.h); ok = (has(h) || has(h + 12) || has(h - 12)) && (!m || Number(m) === 0 || has(m)); }
    else if (g.d) ok = has(g.d) && has(g.mo) && (has(g.y) || has(`20${g.y}`));
    else if (g.n) { const n = plainly(g.n); ok = given.has(n) || (/^\s?p/i.test(g.u || '') && has(Number(n) + 12)) || (!g.u && !g.before && Number(n) <= 12); }
    if (!ok) out.push(f[0].trim());
  }
  return [...new Set(out)];
}
/** What is on screen and in nothing the person wrote. @param {{id: string, words: Word[], typed: string[]}[]} shots in the order of the film @param {string[]} wrote @returns {{id: string, n: number, i: number, what: string}[]} */
export function invented(shots, wrote) {
  const given = numbersOf([...wrote, ...shots.flatMap((s) => s.typed)]);
  return shots.flatMap((s, k) => { /** @type {string[]} */ const seen = []; return s.words.flatMap((w, i) => notGiven(w.text, given).filter((x) => !seen.includes(low(x)) && seen.push(low(x))).map((what) => ({ id: s.id, n: k + 1, i, what }))); });
}
