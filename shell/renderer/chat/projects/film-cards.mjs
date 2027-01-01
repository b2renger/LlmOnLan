// @ts-check
// A shot of a film made by a ready-made card of ComfyQ (MOTION_IDEAS_PLAN step 5): a title in movement, a chart from a table, a camera move
// in a picture. PURE: no page, no farm, no disk. The panel (ui/film-panel.mjs) draws the form, src/main/comfyqShots.ts books what it shows.
//
// No card is known here by its name. What a card takes is read from its own guide, given by ComfyQ, and the film gives what it can by an
// input's `role` (the contract at the end of the plan). No card says a role yet (2026-12-31): then the input's key and its label say it.
//
// The shot's line keeps only what the farm's model or the person wrote: "comfyq": { "card", "title", "of": the sentence it was filled from,
// "fields": { key: value }, "files": { key: "shots/02-b/picture-1.png" }, "table": "table-1" }. The film's own part is worked out each time.
import { askOf, brief, since, TYPEFACES } from './film.mjs';

/** As src/main/shotJobs.ts has them (MOST_CARD): a form over that is not sent. */
export const MOST_CARD = Object.freeze({ settings: 40, text: 4000, table: 50000 });
/** @typedef {{key: string, label: string, type: 'text'|'number'|'choice'|'switch'|'colour'|'picture'|'table', role: string, value: any, prompt: boolean, needed: boolean, options: {value: string, label: string}[], min?: number, max?: number, step?: number}} Field `value`: the card's own; `needed`: it cannot be booked without */
/** A picture that a card may be given, as src/main/shotJobs.ts has it (OURS): what is offered here is taken there. */
export const PICTURE = /^(?:shots\/[a-z0-9][a-z0-9-]{0,60}|refs(?!\/annotations\/)(?:\/[^\\/:*?"<>|~\0-\x1f.][^\\/:*?"<>|~\0-\x1f]{0,100}(?<![. ]))*)\/[^\\/:*?"<>|~\0-\x1f.][^\\/:*?"<>|~\0-\x1f]{0,100}\.(png|jpe?g|webp)$/i;
/** @typedef {{fields: Field[], no: ''|'file'|'shown'}} Form `no`: why a film cannot use this card: it needs another kind of file, or it would show the table on its queue */
/** @typedef {{width: number, height: number, seconds: number, colours: {ground: string, ink: string, accent: string}, face: string}} Gives what the film gives */

const HEX = /^#[0-9a-f]{6}$/i;
const ROLES = ['words', 'table', 'color-ground', 'color-ink', 'color-accent', 'typeface', 'size', 'seconds', 'fps'];
const sides = (/** @type {string} */ v) => { const m = /(\d{3,5})\s*[x×]\s*(\d{3,5})/.exec(v) || /^(\d{1,2}):(\d{1,2})\b/.exec(v); return m ? [Number(m[1]), Number(m[2])] : null; };
/** What an input is for, when its card does not say: by its key, then by its label. `each`: a time for each line or each picture, `more`: a time added at the end. @param {any} i @param {string} type @param {string[]} choices */
function guess(i, type, choices) {
  const key = String(i.key); const label = String(i.label || '');
  if (type === 'choice') return choices.filter(sides).length > 1 ? 'size' : /^(?:font|typeface)$/i.test(key) || /^(?:typeface|font)\b/i.test(label) ? 'typeface' : '';
  if (type === 'number') return /^(?:length|duration)\b/i.test(label) ? 'seconds' : /^seconds for each\b/i.test(label) ? 'each' : /^extra seconds\b/i.test(label) ? 'more' : /\bfps\b|\b(?:pictures|frames|images) (?:a|per) second\b/i.test(label) ? 'fps' : '';
  if (type === 'colour') return key === 'ground' || /^background\b/i.test(label) ? 'color-ground' : key === 'ink' || /^colou?r of the (?:words|letters|text)\b/i.test(label) ? 'color-ink' : key === 'accent' ? 'color-accent' : '';
  return i.isThePrompt ? 'words' : /\btable\b/i.test(`${key} ${label}`) ? 'table' : '';
}
/** One input of a guide; null: nothing for a person to fill in (a seed, a camera left to its default, a file the card can do without). @param {any} i @returns {Field|null} */
function fieldOf(i) {
  const type_ = String(i.type || ''); const key = String(i.key); const label = String(i.label || key).replace(/\s+/g, ' ').trim().slice(0, 160); const said = ROLES.includes(i.role) ? i.role : '';
  const base = { key, label, role: said, prompt: !!i.isThePrompt, needed: false, options: [], value: '' };
  if (i.file) return type_ === 'picture' ? { ...base, type: 'picture', needed: i.required !== false } : null;
  if (i.leaveDefault || i.seed) return null;
  if (type_ === 'number') return { ...base, type: 'number', role: said || guess(i, 'number', []), value: Number(i.default) || 0, ...(Number.isFinite(i.min) ? { min: i.min } : {}), ...(Number.isFinite(i.max) ? { max: i.max } : {}), ...(Number.isFinite(i.step) && i.step > 0 ? { step: i.step } : {}) };
  if (type_ === 'on/off') return { ...base, type: 'switch', value: i.default === true };
  if (Array.isArray(i.choices) && i.choices.length) {
    // "slam (Each line lands)" is a value and its words, "16:9 (Widescreen)" a value alone: the default is a whole one, or not. ComfyQ takes back what its guide wrote.
    const all = i.choices.map(String); const own = String(i.default); const whole = all.includes(own);
    return { ...base, type: 'choice', role: said || guess(i, 'choice', all), options: all.map((/** @type {string} */ v) => ({ value: v, label: (!whole && (/^.+? \((.+)\)$/.exec(v) || [])[1]) || v })), value: whole ? own : all.find((/** @type {string} */ v) => v.startsWith(`${own} (`)) || all[0] };
  }
  if (type_ !== 'text') return null;
  const own = typeof i.default === 'string' ? i.default : ''; const colour = HEX.test(own) || /^color-/.test(said); const role = said || guess(i, colour ? 'colour' : 'text', []);
  // A table opens on somebody else's figures: they are never shown as the person's, and never sent.
  if (role === 'table') return { ...base, type: 'table', role, needed: true };
  return { ...base, type: colour ? 'colour' : 'text', role, value: own, needed: base.prompt && !i.optional };
}
/** A card's guide as a form. @param {any} guide @returns {Form} */
export function formOf(guide) {
  const inputs = (Array.isArray(guide && guide.inputs) ? guide.inputs : []).filter((/** @type {any} */ i) => i && typeof i === 'object' && /^[\w.-]{1,80}$/.test(String(i.key)) && i.key !== '__proto__');
  const fields = /** @type {Field[]} */ (inputs.map(fieldOf).filter(Boolean));
  return { fields, no: inputs.some((/** @type {any} */ i) => i.file && i.required !== false && i.type !== 'picture') ? 'file' : fields.some((f) => f.type === 'table' && f.prompt) ? 'shown' : '' };
}

/** A number as ComfyQ would take it: on its steps, within its bounds; `up`: the next step, never the one before. @param {Field} f @param {number} v @param {(x: number) => number} [turn] */
function onStep(f, v, turn = Math.round) { const from = f.min || 0; const s = f.step || 0; const n = s ? Math.round((from + turn((v - from) / s) * s) * 1e6) / 1e6 : v; return Math.min(f.max ?? Infinity, Math.max(f.min ?? -Infinity, n)); }
/** What was kept, when this field can still take it; else null. @param {Field} f @param {any} v */
export function fits(f, v) {
  if (f.type === 'number') return Number.isFinite(Number(v)) && v !== '' && v !== null && typeof v !== 'boolean' ? onStep(f, Number(v)) : null;
  if (f.type === 'switch') return typeof v === 'boolean' ? v : null;
  if (f.type === 'choice') return (f.options.find((o) => o.value === v) || f.options.find((o) => typeof v === 'string' && v && (o.label === v || o.value.startsWith(`${v} (`))) || { value: null }).value;
  if (f.type === 'colour') return HEX.test(String(v)) ? String(v) : null;
  return typeof v === 'string' ? v : null;
}
/** The typeface a film shows its words in, by its maker's name; '' for a style's own, which has no such name. @param {any} film */
export const faceOf = (film) => { const all = /** @type {Record<string, string>} */ (Object.assign({}, ...Object.values(TYPEFACES))); return all[film.letters] || (film.style === 'matiere' ? all.bricolage : ''); };

/** What each field holds now: what was kept, else what the film gives, else the card's own. @param {Form} form @param {any} c the line's "comfyq" @param {Gives} gives @returns {Map<string, {value: any, by: 'kept'|'film'|'card'}>} */
export function valuesOf(form, c, gives) {
  const kept = (c && c.fields) || {}; const files = (c && c.files) || {}; /** @type {Map<string, {value: any, by: 'kept'|'film'|'card'}>} */ const out = new Map();
  /** @param {Field} f */
  const film = (f) => {
    if (f.role === 'size') { const want = gives.width / gives.height; const far = (/** @type {string} */ v) => { const s = sides(v); return s ? Math.abs(Math.log(s[0] / s[1] / want)) + (s[0] === gives.width ? 0 : 1e-6) : Infinity; }; const best = [...f.options].sort((a, b) => far(a.value) - far(b.value))[0]; return best && far(best.value) < Infinity ? best.value : null; }
    if (f.role === 'seconds') return f.type === 'number' ? onStep(f, gives.seconds, (x) => Math.ceil(x - 1e-6)) : null;
    if (f.role === 'fps') return f.type === 'number' ? onStep(f, 30) : fits(f, '30');
    if (f.role === 'typeface') return gives.face ? fits(f, gives.face) : null;
    if (f.type === 'colour' && f.role.startsWith('color-')) return fits(f, gives.colours[/** @type {'ground'} */ (f.role.slice(6))]);
    return null;
  };
  for (const f of form.fields) {
    if (f.type === 'table') { out.set(f.key, { value: (c && typeof c.table === 'string' && c.table) || '', by: 'kept' }); continue; }
    const mine = f.type === 'picture' ? fits(f, files[f.key]) : Object.hasOwn(kept, f.key) ? fits(f, kept[f.key]) : null; const its = mine == null ? film(f) : null;
    out.set(f.key, mine != null ? { value: mine, by: 'kept' } : its != null ? { value: its, by: 'film' } : { value: f.value, by: 'card' });
  }
  // A card without a length of its own ("seconds for each line"): the shot's, shared between its lines, or its pictures. Never over the shot, whose end would not be seen.
  for (const f of form.fields.filter((x) => x.role === 'each' && x.type === 'number' && !Object.hasOwn(kept, x.key))) {
    const words = form.fields.find((x) => x.prompt); const lines = words ? String((out.get(words.key) || {}).value).split('\n').filter((x) => x.trim()).length : 0; const shown = form.fields.filter((x) => x.type === 'picture' && (out.get(x.key) || {}).value).length;
    const more = form.fields.filter((x) => x.role === 'more').reduce((n, x) => n + Number((out.get(x.key) || {}).value || 0), 0); out.set(f.key, { value: onStep(f, (gives.seconds - more) / Math.max(1, /\bline/i.test(f.label) ? lines : shown || lines), (x) => Math.floor(x + 1e-6)), by: 'film' });
  }
  return out;
}
/** What was kept and has no place in the card any more: a field that is gone, or a choice it does not offer. @param {Form} form @param {any} c @returns {{key: string, value: string}[]} */
export function lostOf(form, c) {
  const at = new Map(form.fields.map((f) => [f.key, f])); const gone = (/** @type {[string, any]} */ [k, v]) => { const f = at.get(k); return !f || (f.type !== 'number' && fits(f, v) == null); };
  return [...Object.entries((c && c.fields) || {}), ...Object.entries((c && c.files) || {})].filter(gone).map(([key, v]) => ({ key, value: String(v).replace(/\s+/g, ' ').slice(0, 80) }));
}
/** The fields to see at once: the words, the table, the pictures, and what is no longer as the card has it. The others are under *More*: what the film gives, what stays as it is. @param {Field} f @param {{value: any, by: string}} v */
export const first = (f, v) => f.prompt || f.type === 'table' || (f.type === 'picture' && (f.needed || !!v.value)) || (f.type === 'text' && !!f.value) || (!f.role && v.by === 'kept' && v.value !== f.value);

/** What goes to ComfyQ: what the form shows, and what is wrong with it. @param {Form} form @param {Map<string, {value: any}>} values
 *  @returns {{settings: Record<string, any>, files: Record<string, string>, table?: {key: string, id: string}, missing: string[], long: string[]}} */
export function toSend(form, values) {
  /** @type {any} */ const out = { settings: {}, files: {}, missing: [], long: [] }; const same = /** @type {string[]} */ ([]);
  for (const f of form.fields) {
    const v = (values.get(f.key) || { value: f.value }).value; const empty = typeof v === 'string' && !v.trim(); if (f.needed && empty) out.missing.push(f.label);
    if (f.type === 'picture') { if (v) out.files[f.key] = v; } else if (f.type === 'table') { if (v) out.table = { key: f.key, id: v }; }
    else if (!empty || f.value) { out.settings[f.key] = v; if (v === f.value) same.push(f.key); if (typeof v === 'string' && v.length > MOST_CARD.text) out.long.push(f.label); }
  }
  while (Object.keys(out.settings).length > MOST_CARD.settings && same.length) delete out.settings[/** @type {string} */ (same.pop())];      // as the card has it: ComfyQ puts it there by itself
  return out;
}

// ---- filled in once, by the farm's model, from the shot's sentence ----------------------------------------------------------------

/** What the model may fill: words, choices and switches that the film does not give. A table is the person's, and not one word of it is told. @param {Form} form */
const askable = (form) => form.fields.filter((f) => (f.type === 'text' || f.type === 'choice' || f.type === 'switch') && (!f.role || f.role === 'words'));
/** @param {Form} form */
export const cardSchema = (form) => { const l = askable(form); return { type: 'object', properties: Object.fromEntries(l.map((f) => [f.key, f.type === 'switch' ? { type: 'boolean' } : f.type === 'choice' ? { type: 'string', enum: f.options.map((o) => o.value) } : { type: 'string' }])), required: l.map((f) => f.key), additionalProperties: false }; };
/** @param {any} film @param {any} s @param {{title: string, about?: string}} card @param {Form} form */
export function askCard(film, s, card, form) {
  const table = form.fields.some((f) => f.type === 'table'); const line = (/** @type {Field} */ f) => `- ${f.key}: ${f.label}. ${f.type === 'choice' ? `One of: ${f.options.map((o) => JSON.stringify(o.value)).join(', ')}. When the sentence does not say: ${JSON.stringify(f.value)}` : f.type === 'switch' ? `true only when the sentence asks for it, else ${f.value}` : f.value ? `An example of another film: ${JSON.stringify(brief(f.value, 300))}` : f.needed ? 'Never empty: words from the sentence, or a short title for what the shot shows' : '"" when the sentence does not give it'}`;
  return `A short film${film.title ? `, “${film.title}”` : ''}, shot by shot:\n${film.shots.map((/** @type {any} */ o, /** @type {number} */ i) => `${i + 1}. ${brief(o.ask, 300) || o.name || o.id}`).join('\n')}

The shot to make now, number ${film.shots.findIndex((/** @type {any} */ o) => o.id === s.id) + 1}, lasts ${Number(s.seconds) || 3} seconds: ${s.ask || s.name || s.id}${since(s)}

A machine makes it from a form. What it makes: “${card.title}”.${card.about ? `\n${brief(card.about, 2500)}` : ''}

Fill in the form from the shot's sentence. Its fields:
${askable(form).map(line).join('\n')}

- Go through the fields one by one. For each choice, look in the sentence for the words that decide it (how it moves, which kind, which way, where): then take that choice, not the one for a sentence that does not say.
- What is read on screen is in the language of the shot's sentence, with its accents, short enough to be read in ${Number(s.seconds) || 3} seconds. English only where a field asks for it.
- Words the sentence gives between quotes (« », “ ”, " ") are what is read: copy them letter for letter, and add none. What tells a movement or a place on the screen is a choice above, never words to read. No name, no date, no hour and no figure that the sentence does not give.${table ? '\n- The person gives the table themselves: you do not see it, so say nothing of its figures.' : ''}

The sentence again: ${brief(askOf(s), 1200)}

Answer in JSON, every field by its name.`;
}
/** The model's answer, as the fields can take it; what is as the card has it is not kept. @param {Form} form @param {any} value @returns {Record<string, any>} */
export function readFilled(form, value) {
  /** @type {Record<string, any>} */ const out = {}; if (!value || typeof value !== 'object') return out;
  for (const f of askable(form)) { if (!Object.hasOwn(value, f.key)) continue; const raw = value[f.key]; const v = fits(f, f.type === 'text' && typeof raw === 'string' ? raw.trim().slice(0, MOST_CARD.text) : raw); if (v != null && v !== f.value) out[f.key] = v; }
  return out;
}

// ---- the card in the shot's line ------------------------------------------------------------------------------------------------

const without = (/** @type {any} */ c) => { const { card, title, of, fields, files, table, ...rest } = c || {}; return rest; };
/** The shot is given to this card, or to none: ComfyQ then makes a picture, then a movement. What was drawn, and what ComfyQ made before, stay. @param {any} s @param {{card: string, title: string}|null} card */
export const giveCard = (s, card) => ({ comfyq: { ...without(s.comfyq), ...(card ? { card: card.card, title: card.title } : {}) } });
/** Whether the form was filled from the sentence of now. @param {any} s */
export const filledFor = (s) => !!s.comfyq && s.comfyq.of === askOf(s);
/** What the model wrote takes the place of what stood in those fields; a colour, a size or a picture that the person chose stays. @param {any} s @param {Form} form @param {Record<string, any>} fields @param {string} of the sentence it was asked for */
export const fillIn = (s, form, fields, of) => { const its = askable(form).map((f) => f.key); return { comfyq: { ...s.comfyq, of, fields: { ...Object.fromEntries(Object.entries((s.comfyq || {}).fields || {}).filter(([k]) => !its.includes(k))), ...fields } } }; };
/** Without what the card has no place for any more. @param {any} s @param {{key: string}[]} lost */
export const dropLost = (s, lost) => { const rest = (/** @type {any} */ o) => Object.fromEntries(Object.entries(o || {}).filter(([k]) => !lost.some((l) => l.key === k))); return { comfyq: { ...s.comfyq, fields: rest((s.comfyq || {}).fields), files: rest((s.comfyq || {}).files) } }; };
/** One field, written by the person; `undefined` and '' for a picture or a table: none. @param {any} s @param {Field} f @param {any} value */
export function writeField(s, f, value) {
  const c = s.comfyq || {}; if (f.type === 'table') return { comfyq: { ...c, table: value || undefined } };
  const where = f.type === 'picture' ? 'files' : 'fields'; const { [f.key]: _was, ...rest } = c[where] || {};
  return { comfyq: { ...c, [where]: value === undefined || (where === 'files' && !value) ? rest : { ...rest, [f.key]: value } } };
}
/** The card a line names, among those served now: by its id, or by its title, as the agent may have written it. @param {any[]} cards @param {string} said */
export function findCard(cards, said) {
  const plain = (/** @type {any} */ v) => String(v || '').split('@')[0].toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim(); const x = plain(said); if (!x) return null;
  return cards.find((c) => c.card === said) || cards.find((c) => plain(c.card) === x || plain(c.title) === x) || null;
}
/** What the agent is told of the cards, when the person's own words name ComfyQ: after their message, and in no text of the chat (projects/film.mjs ▸ wantsComfyq reads those). @param {any[]} cards */
export const cardsLine = (cards) => (cards.length ? `(ComfyQ's ready-made cards now, each makes a whole shot by itself:\n${cards.map((c) => `- ${JSON.stringify(c.title)}: ${brief(c.does, 160)} Its id: ${JSON.stringify(c.card)}`).join('\n')}\nOnly for a shot the person wants made by one of them, write in its line of film.json: "maker": "comfyq", "comfyq": { "card": "the id" }, and nothing else for it: no file, no field of the card. The person corrects its form and books it themselves. A plain picture or clip by ComfyQ has no "card".)` : '');
