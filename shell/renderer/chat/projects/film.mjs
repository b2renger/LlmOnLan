// @ts-check
// A film of LOL Motion, as data (LOL_MOTION_PLAN steps 2 and 5). PURE: no page, no farm, no disk.
//
// A film is a project folder of kind 'film': film.json (the list of shots), look.mjs (what several shots share),
// shots/<id>/shot.mjs (one file a shot), and an index.html of one line that loads assets/agent-page/lol-film.mjs, which
// nobody edits. ui/film-panel.mjs shows and changes the list; the coding agent writes the shots (skills/motion).

import { hash } from '../core/ids.mjs';
import { typedNow } from './film-words.mjs';
import { isChart } from './charts.mjs';
import { FIVE, readColors } from '../../../assets/agent-page/lol-colours.mjs';
import { wordsOver } from '../../../assets/agent-page/lol-shapes.mjs';

/** The styles of lol-styles.mjs and their palettes, the first one being the default (test/chat/unit/film.test.mjs holds them together). */
export const STYLES = Object.freeze({
  affiche: ['rouge', 'nuit'], papier: ['terre', 'mer'], riso: ['rose', 'menthe'], carnet: ['encre', 'tableau'],
  argile: ['bonbon', 'menthe'], bd: ['pop', 'nuit'], neon: ['ville', 'foret'], matiere: ['studio', 'soir'],
});
/** The typefaces that come with LlmOnLan, three of each kind (the owner, 2026-12-31): assets/agent-page/lol-<name>.ttf, and the name its maker gave it. film.json's "letters"; without it, a style's own, which is the first one for matter and light. */
export const TYPEFACES = Object.freeze({
  plain: { bricolage: 'Bricolage Grotesque', outfit: 'Outfit', archivo: 'Archivo' },
  serif: { fraunces: 'Fraunces', instrument: 'Instrument Serif', young: 'Young Serif' },
  big: { syne: 'Syne', unbounded: 'Unbounded', anton: 'Anton' },
  hand: { brush: 'Caveat Brush', gochi: 'Gochi Hand', patrick: 'Patrick Hand' },
  typed: { courier: 'Courier Prime', space: 'Space Mono', jetbrains: 'JetBrains Mono' },
});
export const LETTERS = Object.freeze(Object.values(TYPEFACES).flatMap((kind) => Object.keys(kind)));
/** @type {Readonly<Record<string, [number, number]>>} */
export const FORMATS = Object.freeze({ wide: [1920, 1080], tall: [1080, 1920], square: [1080, 1080] });
export const LENGTHS = Object.freeze([10, 20, 30, 45, 60]);
export const MAX_SHOTS = 40;
/** Who makes a shot, when it is not the agent's drawing: its line's "maker". '3d': the agent too, with the words of lol-scene.mjs (skills/motion-3d). 'blender': the agent writes scene.py, and the person's Blender draws it (below). 'comfyq': a machine of the school (below). */
export const MAKERS = Object.freeze(['3d', 'blender', 'comfyq']);
const ID = /^[a-z0-9][a-z0-9-]{0,60}$/;

/** The page of every film: the same line for all of them. @param {string} lang */
export const indexHtml = (lang) => `<!doctype html><html lang="${/^[a-z]{2}$/.test(lang) ? lang : 'en'}"><meta charset="utf-8"><title>Film</title><body><script type="module" src="/lol-film.mjs"></script></body></html>\n`;

/** film.json as written: the head, then one line a shot, so a change of one shot is a change of one line. @param {any} film */
export function filmText(film) {
  const { shots, ...head } = film;
  const top = JSON.stringify(head).slice(1, -1);
  return `{ ${top}${top ? ', ' : ''}"shots": [${shots.length ? `\n${shots.map((/** @type {any} */ s) => `  ${JSON.stringify(s)}`).join(',\n')}\n` : ''}] }\n`;
}

/** "file" is what somebody else made. The shot's own program named there by the agent is no such file, and its folder is not part of a name: the page reads it the same way (lol-film.mjs). @param {any} s */
function ownFile(s) {
  if (isChart(s)) { const { file: _file, maker: _maker, ...rest } = s; return s.file || s.maker ? rest : s; }      // a chart is drawn by LlmOnLan, whatever else its line still says
  if (typeof s.file !== 'string') return s;
  const file = s.file.replace(`shots/${s.id}/`, '').replace(/^(\.\/)?(shot\.mjs|scene\.py)$/, ''); if (file === s.file) return s;
  const { file: _was, ...rest } = s; return file ? { ...rest, file } : rest;
}
/** The ready-made card of ComfyQ that a shot is given to, as its line says it: an id, or the title an agent wrote; '' when ComfyQ makes a picture, then a movement. Read wide on purpose: a line with any trace of a card is never booked by itself. @param {any} s @returns {string} */
export const cardOf = (s) => (s.maker === 'comfyq' ? namedBy(s.comfyq) || namedBy(s.card) : '');
/** @param {any} v @returns {string} */
function namedBy(v) { return typeof v === 'string' ? v.trim() : v && typeof v === 'object' ? namedBy(v.card || v.title || v.id || v.name) : v ? String(v) : ''; }
/** A card that the agent wrote in another place of the line than its own. @param {any} s */
function ownCard(s) { const card = cardOf(s); if (!card || (s.comfyq && s.comfyq.card === card)) return s; const { card: _was, ...rest } = s; return { ...rest, comfyq: { ...(typeof s.comfyq === 'object' ? s.comfyq : {}), card } }; }
/** @param {string} text @returns {{ok: true, film: any} | {ok: false, why: string}} */
export function readFilm(text) {
  try {
    const j = JSON.parse(text);
    if (!j || typeof j !== 'object' || Array.isArray(j)) return { ok: false, why: 'not a film' };
    // Kept as it is but for the lines that are not shots: what this file does not know, it does not lose.
    return { ok: true, film: { ...j, shots: Array.isArray(j.shots) ? j.shots.filter((/** @type {any} */ s) => s && typeof s === 'object' && ID.test(String(s.id))).map(ownFile).map(ownCard) : [] } };
  } catch (e) { return { ok: false, why: String(/** @type {any} */ (e).message || e) }; }
}

/** What of a film another computer does not get when it is shared on the network: the share never gives refs/ (studio.ts).
 * @param {any} film @param {(at: string) => Promise<string>} read @returns {Promise<{shots: string[], sound: boolean}>} */
export async function staysHere(film, read) {
  const refs = /['"`(](?:\.\/)?refs\/(?!blender\/)/; const name = (/** @type {any} */ s) => String(s.name || s.id); const drawn = film.shots.filter((/** @type {any} */ s) => !s.file && !isChart(s) && !['blender', 'comfyq'].includes(s.maker));
  const look = refs.test(await read('look.mjs')); const own = await Promise.all(drawn.map(async (/** @type {any} */ s) => look || refs.test(await read(`shots/${s.id}/shot.mjs`))));
  return { shots: drawn.filter((/** @type {any} */ _s, /** @type {number} */ i) => own[i]).map(name), sound: refs.test(JSON.stringify(film.sound || '')) };
}

/** A person's own five colours (MOTION_IDEAS_PLAN step 6), in the place of the palette, or null. The palette's name stays in the list beside them. @param {any} film */
export const ownColours = (film) => readColors(film && film.colors).five;
/** They are part of what a shot was drawn for. @param {any} film */ const ownMark = (film) => Object.values(ownColours(film) || {}).join('');
/** What the agent must know of them: the letters are roles, and `a` may be green. @param {any} film @param {string} whose */
const ownSaid = (film, whose) => { const own = ownColours(film); return own ? ` The colours are ${whose}: "colors" in film.json stays there as it is, and the shots use them by their roles, never by their code: ${FIVE.map((x) => `'${x}' is ${own[x]}`).join(', ')}, and 'd' is made from 'b'.` : ''; };

/** @param {{lang?: string, format?: string, style?: string, palette?: string, colors?: Record<string, string>|null}} o */
export function newFilm(o) {
  const [width, height] = FORMATS[o.format || ''] || FORMATS.wide;
  const style = Object.prototype.hasOwnProperty.call(STYLES, o.style || '') ? String(o.style) : 'affiche';
  const palettes = /** @type {any} */ (STYLES)[style];
  return { title: '', lang: /^[a-z]{2}$/.test(o.lang || '') ? o.lang : 'en', width, height, style, palette: palettes.includes(o.palette) ? o.palette : palettes[0], ...(o.colors ? { colors: o.colors } : {}), shots: [] };
}

/** The file of a shot: the agent's, or the one a person brought; a chart is its line of the list, and no file. @param {any} s */
export const fileOf = (s) => (isChart(s) ? 'film.json' : `shots/${s.id}/${s.file || 'shot.mjs'}`);
/** What the agent writes for a shot: Blender's program, or the shot's own file. @param {any} s */
export const sourceOf = (s) => (s.maker === 'blender' ? `shots/${s.id}/scene.py` : fileOf(s));
/** The person's own Blender scene that a shot starts from: the list of what is in it (src/main/ownBlend.ts), or '' for an empty scene. @param {any} s @returns {string} */
export const ownScene = (s) => { const from = s.maker === 'blender' && s.blender && s.blender.from; return /^refs\/blender\/scene-\d{1,3}\.md$/.test(String(from)) ? from : ''; };

/** The program that draws what a shot shows, and holds its words (film-words.mjs); '' when somebody made a file of it, or Blender. @param {any} s */
export const programOf = (s) => (isChart(s) || s.file || THEIRS.includes(s.maker) ? '' : `shots/${s.id}/shot.mjs`);

/** @param {any} film @param {string} id @param {{name?: string, ask?: string, seconds?: number, maker?: string}} patch */
export function setShot(film, id, patch) {
  return { ...film, shots: film.shots.map((/** @type {any} */ s) => (s.id === id ? { ...s, ...patch } : s)) };
}
/** @param {any} film @param {string} id @param {number} by −1 earlier, 1 later */
export function moveShot(film, id, by) {
  const shots = film.shots.slice(); const i = shots.findIndex((/** @type {any} */ s) => s.id === id); const to = i + by;
  if (i < 0 || to < 0 || to >= shots.length) return film;
  shots.splice(to, 0, shots.splice(i, 1)[0]);
  return { ...film, shots };
}
/** Out of the list only: the shot's file stays in the folder. @param {any} film @param {string} id */
export const dropShot = (film, id) => ({ ...film, shots: film.shots.filter((/** @type {any} */ s) => s.id !== id) });

/** A new line after the last one. Its id is new for the list AND for the folder: a shot taken off the list left its file there.
 *  @param {any} film @param {{name: string, ask: string, seconds: number}} o @param {string[]} [paths] the project's files */
export function addShot(film, o, paths = []) {
  const used = [...film.shots.map((/** @type {any} */ s) => String(s.id)), ...paths.map((p) => (/^shots\/([^/]+)\//.exec(p) || [])[1] || '')];
  const n = Math.max(0, ...used.map((id) => Number((/^(\d+)/.exec(id) || [])[1] || 0))) + 1;
  const word = o.name.toLowerCase().normalize('NFKD').replace(/\p{M}/gu, '').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 24).replace(/-+$/, '');
  const id = `${String(n).padStart(2, '0')}-${word || 'shot'}`;
  return { film: { ...film, shots: [...film.shots, { id, name: o.name, seconds: o.seconds, ask: o.ask }] }, id };
}

/** The language a film starts in: the computer's own. Chromium's is always English in the app, for Open WebUI (main, `lang`).
 *  @param {any} win @returns {string} */
export const filmLanguage = (win) => String((win && win.lol && win.lol.language) || (win && win.navigator && win.navigator.language) || 'en').slice(0, 2).toLowerCase();

// ---- what the agent is asked, in words the person reads in the chat --------------------------------------------------------

/** The language of the film's words, which are the person's. @param {any} film */
const tongue = (film) => (/^fr/.test(film.lang || '') ? 'French' : `the language “${film.lang || 'en'}”`);
/** The end of what LlmOnLan itself sends the agent: these messages are in English, and it went on answering in English to a person who writes in French. Nothing for a film in English. @param {any} film */
const answerIn = (film) => (!film.lang || /^en/.test(film.lang) ? '' : `\nAnswer in ${tongue(film)}.`);
/** @param {string} about @param {number} seconds @param {any} [film] its list, as it begins */
export const askFilm = (about, seconds, film) => `${about}\n\n(A new film of LOL Motion, about ${seconds} seconds unless I said another length. film.json is ready, with the format and the style I chose; its "lang" is this computer's: write there the language of my words, and answer me in it. Write the list and every shot. subject.md keeps these same words for later: leave it alone.${ownSaid(film, 'mine')})`;

const how = (/** @type {any} */ s, /** @type {any} */ film) => (isChart(s) ? 'a chart of the person\'s table (only the "chart" of its line is yours, and there is no program to write), ' : !s.maker && film.style === 'matiere' ? 'with matter and light (the motion-matter skill), ' : s.maker === '3d' ? 'in 3D (the motion-3d skill), ' : s.maker === 'blender' ? (ownScene(s) ? `in Blender, starting from the person's own scene (read ${ownScene(s)} first: what is in it and how to use it; then the motion-3d skill, its part on Blender), ` : 'in Blender (the motion-3d skill, its part on Blender), ') : '');
/** The shots that wait for the agent: not a chart, nor one that ComfyQ makes, nor one whose film somebody brought. @param {any} film @param {string[]} paths @returns {string[]} */
export const toDraw = (film, paths) => film.shots.filter((/** @type {any} */ s) => !s.file && s.maker !== 'comfyq' && !paths.includes(sourceOf(s))).map((/** @type {any} */ s) => s.id);

/** What a person may write, in characters: a film's subject; a shot's sentence, or what to change in it. The agent's message takes 100,000 (src/main/index.ts), with what stands around them. */
export const MOST = Object.freeze({ about: 60000, shot: 20000 });
/** The first of these shots, as many as their sentences leave room for in one message: the others are still to make, at another press. @param {any} film @param {string[]} ids @returns {string[]} */
export function atOnce(film, ids) {
  let room = MOST.about; const out = [];
  for (const id of ids) { const s = film.shots.find((/** @type {any} */ x) => x.id === id) || {}; room -= String(s.ask || '').length + changesOf(s).join('').length + typedNow(s).join('').length + notesOf(s).map((n) => n.what).join('').length + 200; if (out.length && room < 0) break; out.push(id); }
  return out;
}
/** A long sentence of a shot where only its beginning is needed. @param {any} v @param {number} most */
export const brief = (v, most) => { const x = String(v || ''); return x.length > most ? `${x.slice(0, most)}…` : x; };
/** A person's long sentence, come back from the agent with its end cut off: a coding agent reads long lines in part, and wrote the list again. @param {any} now @param {any} was */
const cutShort = (now, was) => { const k = String(now || '').replace(/\s*(?:…|\.\.\.)?\s*(?:\(line truncated[^)]*\))?\s*$/, ''); return k.length >= 1000 && k.length < String(was || '').length && String(was).startsWith(k); };

/** What a person asked to change in a shot, kept in its line of the list ("changes"), in order: each one is newer than the shot's sentence and wins over it. @param {any} s @returns {string[]} */
export const changesOf = (s) => (Array.isArray(s.changes) ? s.changes.filter((/** @type {any} */ x) => typeof x === 'string' && x.trim()) : []);
/** These changes, one a line; the oldest go when all of them are longer than a shot's own sentence may be. @param {string[]} list @returns {{changes: string[]|undefined}} */
export function keepChanges(list) {
  const out = []; let room = MOST.shot;
  for (const x of [...new Set(list.map((x) => x.replace(/\s+/g, ' ').trim()).filter(Boolean).reverse())]) { room -= x.length; if (room < 0) break; out.unshift(x); }
  return { changes: out.length ? out : undefined };
}
/** Said after a shot's sentence, to the agent and to the look. @param {any} s @param {string} [but] the one that is said apart @param {number} [most] */
export const since = (s, but = '', most = MOST.shot) => { const l = changesOf(s).filter((x) => x !== but); return l.length ? `\n  Then the person asked for this, each line newer and stronger than what is above it:\n${l.map((x) => `  - ${brief(x, most)}`).join('\n')}` : ''; };

// ---- the words a person typed on the film's pictures (film-words.mjs, MOTION_IDEAS_PLAN step 1) ------------------------------------

/** Those of a shot, said to who writes it or looks at it. Never to ComfyQ: `since` is for it too, and this is not in it. @param {any} s @param {string} then @param {number} [most] */
const typedBy = (s, then, most = MOST.shot) => { const l = typedNow(s); return l.length ? `\n  The person typed these words on the picture themselves${then}: ${l.map((x) => JSON.stringify(brief(x, most))).join(', ')}` : ''; };
/** The same, for the shots to correct. @param {any} film @param {{id: string}[]} found */
const typedIn = (film, found) => film.shots.filter((/** @type {any} */ s) => found.some((f) => f.id === s.id) && typedNow(s).length).map((/** @type {any} */ s) => `The words the person typed in “${s.name || s.id}” stay letter for letter, make room for them: ${typedNow(s).map((x) => JSON.stringify(x)).join(', ')}\n`).join('');

// ---- the words the film writes over a picture or a clip (MOTION_IDEAS_PLAN step 8) ------------------------------------------------
// "words" in the shot's line: a person types them in the panel, and the film's page writes them (lol-styles.mjs ▸ overPicture). Nobody is asked anything.

/** In characters: a title and a line or two. */ export const MOST_OVER = 200;
/** Whether a shot takes such words: a picture or a clip, somebody's own or by ComfyQ or Blender, made or still to make. A shot with a program has its own words, and so has a chart: what its line holds waits there, in case it is made elsewhere again. @param {any} s */
export const takesWords = (s) => !isChart(s) && (!!s.file || THEIRS.includes(s.maker));
/** To the agent, beside a message about a film that has such a shot, and only then: the guides do not say it. @param {any} film */
export function aboutOver(film) {
  const l = film.shots.filter(takesWords).map((/** @type {any} */ s) => `“${s.id}”`); if (!l.length) return '';
  return `(In film.json, the picture of ${l.length > 1 ? 'these shots' : 'this shot'} is a file: ${l.slice(0, 12).join(', ')}. When the person wants words on one, write "words": "A title\\nA smaller line" in its line of film.json: the film writes them over it, at the bottom left, in its style. "words": "" takes them off. Leave those that are there as they are, unless the person asks. Never do it for a shot with a program: its own words are in it.)`;
}
/** A shot's words after the agent wrote the list: theirs again when it left them out ("" is no oversight), and marked as the person's own only while they are the same. @param {any} n its line now @param {any} b as the turn began */
function wordsKept(n, b) {
  const words = n.words === undefined ? b.words : n.words; const wordsByHand = words === b.words ? b.wordsByHand : undefined;
  return !takesWords(n) || (words === n.words && wordsByHand === n.wordsByHand) ? n : { ...n, words, wordsByHand };
}
/** For who makes the scene under them. @param {any} s */
const overIt = (s) => (s.maker === 'blender' && wordsOver(s) ? `\n  LlmOnLan writes these words over it, at the bottom left: ${JSON.stringify(wordsOver(s))}. Draw no letters for them, and keep that corner calm` : '');

/** A request the panel wrote: it quotes the list, which is the agent's. */ const OURS = /^(?:Correct (?:this shot|these \d+ shots) of the film: do what|(?:Make these \d+ shots|(?:Redo|Make) one shot) of the film, and write|The farm's model looked at small pictures|The film checked itself as it played|Blender did not draw this)/;
const BEGUN = /\n\n\(A new film of LOL Motion, about [\s\S]*$/;
/** What a message of the film's chat holds of the person's own words. @param {any} text */
export const ownWords = (text) => (OURS.test(String(text || '')) ? '' : String(text || '').replace(BEGUN, ''));
/** All that a person wrote for a film: its subject, their messages, their changes and notes, the sentences they wrote again. Null when that is not known: what the film is about is nowhere, or they gave it a file, where a date or an hour may be. @param {any} film @param {string[]} paths @param {string} subject @param {any[]} chat @returns {string[]|null} */
export function wroteFor(film, paths, subject, chat) {
  if (paths.some((p) => /\.(?:pdf|docx?|odt|rtf|txt|csv|tsv|xlsx?|ods|pptx?|odp|png|jpe?g|webp|gif|svg)$/i.test(p) && !/^(?:shots|vendor|refs\/(?:annotations|blender))\//.test(p))) return null;
  if (!subject.trim() && !chat.some((m) => m.role === 'user' && BEGUN.test(String(m.content || '')))) return null;
  return [subject, ...chat.flatMap((m) => (m.role === 'user' ? [ownWords(m.content)] : (m.told || []).map((/** @type {any} */ x) => String((x && x.text) || '')))),
    ...film.shots.flatMap((/** @type {any} */ s) => [...changesOf(s), ...notesOf(s).map((n) => n.what), ...(s.byHand === true ? [String(s.ask || '')] : []), ...(s.wordsByHand === true ? [wordsOver(s)] : [])])];
}

// ---- a person's notes on the film's pictures (FILM_CRAFT_PLAN step 1) -----------------------------------------------------------
// They stand in the shot's line until the agent has corrected it: "notes": [{ "at": 1.4, "what": "the door is too small", "where": "bottom left", "picture": "refs/annotations/….jpg" }],
// `at` in seconds from the shot's start, the picture being the film at that moment with the person's marks on it, `where` their place in words (annotate.mjs ▸ placesOf): it stays when the picture is gone, so "a chair here" keeps its meaning.

/** @typedef {{at: number, what: string, where?: string, picture?: string}} Note */
/** @param {any} s @returns {Note[]} */
export const notesOf = (s) => (Array.isArray(s.notes) ? s.notes : []).filter((/** @type {any} */ n) => n && typeof n.what === 'string' && n.what.trim() && Number.isFinite(n.at)).map((/** @type {any} */ n) => ({ at: n.at, what: n.what.replace(/\s+/g, ' ').trim(), ...(/^(?:(?:top|bottom|left|right|middle|and) ?)+$/.test(String(n.where)) ? { where: String(n.where) } : {}), ...(/^refs\/annotations\/[\w-][\w.-]{0,80}\.jpg$/.test(String(n.picture)) ? { picture: String(n.picture) } : {}) }));
/** What a note becomes among the shot's changes: when the shot was corrected, or at once for a shot that ComfyQ makes. @param {Note} n */
export const noteLine = (n) => `Seen at ${n.at} s${n.where ? `, ${n.where}` : ''}: ${n.what}`;
const isNote = (/** @type {Note} */ a, /** @type {Note} */ b) => a.at === b.at && a.what === b.what && a.picture === b.picture;
/** The notes a shot has left. @param {any} s @param {Note[]} gone @returns {{notes: Note[]|undefined}} */
export function withoutNotes(s, gone) { const left = notesOf(s).filter((n) => !gone.some((g) => isNote(g, n))); return { notes: left.length ? left : undefined }; }
/** The shots with a note the agent can work from: not a film that somebody brought, nor ComfyQ's. @param {any} film @returns {string[]} */
export const notedIn = (film) => film.shots.filter((/** @type {any} */ s) => notesOf(s).length && s.maker !== 'comfyq' && (!s.file || s.maker)).map((/** @type {any} */ s) => s.id);
/** Those notes were followed: each is now a line of what the person asked for that shot. @param {any} film @param {(Note & {id: string})[]} done */
export const followed = (film, done) => ({ ...film, shots: film.shots.map((/** @type {any} */ s) => { const mine = notesOf(s).filter((n) => done.some((d) => d.id === s.id && isNote(d, n))); return mine.length ? { ...s, ...withoutNotes(s, mine), ...keepChanges([...changesOf(s), ...mine.map(noteLine)]) } : s; }) });
/** @param {any} s @param {string[]} pictures the marked pictures the agent may open: none when its model sees no picture */
const noted = (s, pictures) => { const l = notesOf(s); const has = (/** @type {Note} */ n) => !!n.picture && pictures.includes(n.picture); return l.length ? `\n  The person's notes on it${l.some(has) ? ', each with a picture of the film at that moment: open it with read_image, the red marks show where' : ''}. The second is where they stopped the film to point at it, not when a change begins: what they ask holds for the whole shot, unless their words are about that moment:\n${l.map((n) => `  - seen at ${n.at} s${n.where ? `, ${n.where}` : ''}${has(n) ? `, ${n.picture}` : ''}: ${n.what}`).join('\n')}` : ''; };

/** One shot or several, made or made again. @param {any} film @param {string[]} ids @param {{change?: string, made?: boolean, pictures?: string[]}} [o] */
export function askShots(film, ids, o = {}) {
  const rows = film.shots.map((/** @type {any} */ s, /** @type {number} */ i) => ({ ...s, n: i + 1 })).filter((/** @type {any} */ s) => ids.includes(s.id));
  const line = (/** @type {any} */ s) => `shot ${s.n} of ${film.shots.length}, “${s.name || s.id}”, ${Number(s.seconds) || 3} seconds, ${how(s, film)}in ${sourceOf(s)}: ${s.ask || s.name || s.id}${since(s, o.change && keepChanges([o.change]).changes?.[0])}${typedBy(s, ', letter for letter: they stay, unless this message asks for others')}${overIt(s)}${noted(s, o.pictures || [])}`;
  const head = !o.change && rows.every((/** @type {any} */ s) => notesOf(s).length) ? `Correct ${rows.length > 1 ? `these ${rows.length} shots` : 'this shot'} of the film: do what the person's notes say, change nothing else in ${rows.length > 1 ? 'them' : 'it'}, and write no other file:` : rows.length > 1 ? `Make these ${rows.length} shots of the film, and write no other file:` : `${o.made ? 'Redo' : 'Make'} one shot of the film, and write no other file:`;
  return `${head}\n${rows.map((/** @type {any} */ s) => `- ${line(s)}`).join('\n')}${o.change ? `\nWhat to change: ${o.change}` : ''}\nfilm.json already says all this: LlmOnLan has just written it, and what you read in it before is old.${ownSaid(film, "the person's")}${answerIn(film)}`;
}

/** What is not the agent's to touch while it makes those shots: every text of the film but their files, the person's own subject (subject.md) among them. @param {string[]} paths @param {any} film @param {string[]} ids */
export function guarded(paths, film, ids) {
  const mine = new Set(film.shots.filter((/** @type {any} */ s) => ids.includes(s.id)).map((/** @type {any} */ s) => (isChart(s) ? `shots/${s.id}/shot.mjs` : sourceOf(s))));
  return paths.filter((p) => (['film.json', 'look.mjs', 'subject.md'].includes(p) || /^shots\/[^/]+\/[^/]+\.(mjs|py)$/.test(p) || /^refs\/blender\/[^/]+\.md$/.test(p)) && !mine.has(p));
}

/** To the agent, beside its next message, and only when something was put back. It went on with a change that was not there any more, and the same fault came again (a film of 2027-01-01: two corrections, 733 s, the picture still wrong). @param {string[]} files */
export const aboutBack = (files) => `(LlmOnLan put back what you changed beside the shots you were asked for: ${files.join(', ')}. It is as it was before, and your change is not in the film: read it again. When a request is for some shots only, correct what comes from there in the shot's own file: draw over it or around it, and copy a part of it only when that cannot do.)`;

/** The list as it was before the turn, with the "chart" the agent gave to the shots it was asked for: the one thing of the list it may write there. @param {string} was @param {string} now @param {string[]} ids @returns {string} */
export function chartsKept(was, now, ids) {
  const a = readFilm(was); const b = readFilm(now); if (!a.ok || !b.ok) return was; let film = a.film;
  for (const s of b.film.shots) { const old = film.shots.find((/** @type {any} */ x) => x.id === s.id); if (old && ids.includes(s.id) && JSON.stringify(old.chart) !== JSON.stringify(s.chart)) film = setShot(film, s.id, /** @type {any} */ ({ chart: isChart(s) ? s.chart : undefined })); }
  return film === a.film ? was : filmText(film);
}

/** What the look found, asked of the agent: those shots, and only what is wrong in them. @param {any} film @param {{id: string, in: number, what: string}[]} found */
export function askMend(film, found) {
  const at = (/** @type {string} */ id) => film.shots.findIndex((/** @type {any} */ s) => s.id === id);
  const lines = found.filter((f) => at(f.id) >= 0).map((f) => `- shot ${at(f.id) + 1} of ${film.shots.length}, “${film.shots[at(f.id)].name || f.id}”, ${how(film.shots[at(f.id)], film)}in ${sourceOf(film.shots[at(f.id)])}, ${f.in} s after it starts: ${f.what}`);
  const asked = [...new Set(found.map((f) => f.id))].filter((id) => at(id) >= 0 && changesOf(film.shots[at(id)]).length).map((id) => `What the person asked to change in “${film.shots[at(id)].name || id}” stays:\n${changesOf(film.shots[at(id)]).map((x) => `- ${x}`).join('\n')}\n`).join('');
  return `The farm's model looked at small pictures of the film. Correct these shots, change nothing else in them, and write no other file:\n${lines.join('\n')}\n${asked}${typedIn(film, found)}Leave a shot as it is when what is said of it is not a mistake.${answerIn(film)}`;
}

/** What the film's own page found in the shots just drawn, to the agent that wrote them: it is certain, and no picture is needed for it. @param {any} film @param {{id: string, what: string}[]} found */
export function askFaults(film, found) {
  const at = (/** @type {string} */ id) => film.shots.findIndex((/** @type {any} */ s) => s.id === id);
  const lines = found.filter((f) => at(f.id) >= 0).map((f) => { const s = film.shots[at(f.id)]; return `- shot ${at(f.id) + 1} of ${film.shots.length}, “${s.name || f.id}”, in ${sourceOf(s)}: ${f.what.replace(/^(Shot “.*?”|Plan « .*? »)\s*(\([^)]*\))?\s*:\s*/, '')}`; });
  const typed = typedIn(film, found); return `The film checked itself as it played. Correct these shots, change nothing else in them, and write no other file:\n${lines.join('\n')}${typed ? `\n${typed.trimEnd()}` : ''}${answerIn(film)}`;
}

/** The shots a turn drew again, from the files it changed: all of them when what they share changed. Not one that is a film of its maker's (`file`), nor ComfyQ's: it has no text to correct; nor a chart, whose picture shows the person's table. @param {any} film @param {string[]} files */
export function drawnBy(film, files) {
  const at = files.map((f) => f.replace(/\\/g, '/')); const ids = film.shots.filter((/** @type {any} */ s) => !isChart(s) && (s.maker === 'blender' || (!s.file && s.maker !== 'comfyq'))).map((/** @type {any} */ s) => s.id);
  if (at.some((f) => /(^|\/)(film\.json|look\.mjs)$/.test(f))) return ids;
  return ids.filter((/** @type {string} */ id) => at.some((f) => f.includes(`shots/${id}/`)));
}

// ---- the work done by hand (LOL_MOTION_PLAN step 4) -------------------------------------------------------------------------
// A person opens a shot in EffectCraft or AniCraft; src/main/handWork.ts keeps the files. The list says "effect": true, "over": true.

/** @type {Readonly<Record<string, {key: 'effect'|'over', gives: string, work: string}>>} */
export const HANDS = Object.freeze({ effectcraft: { key: 'effect', gives: 'effect.mp4', work: 'effect.ecproj' }, anicraft: { key: 'over', gives: 'over.webp', work: 'drawing.anicraft' } });

/** The makers whose film is a file they give, named by the line: until then the shot is to make. */
const THEIRS = ['comfyq', 'blender'];
/** The name of a card as an agent writes it: by its id, with or without its machine, or by its title. @param {any} v */
export const plainCard = (v) => String(v || '').split('@')[0].toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
const sameCard = (/** @type {any} */ b, /** @type {any} */ n) => { const x = plainCard(cardOf(n)); return !!x && !!b.comfyq && !!n.comfyq && !!cardOf(b) && [cardOf(b), b.comfyq.title].some((v) => plainCard(v) === x); };
/** The list with what the folder holds of a work done by hand: the agent may have written the list again without it. `false`, a person's own choice, stays, from the list that was there before (`was`) too.
 *  A shot of ComfyQ's or Blender's keeps its maker, its film and its texts in the same way, after a turn of the agent's (`had`: the files there were before it), unless the agent has drawn it: its shot.mjs is new. @param {any} film @param {string[]} paths @param {any} [was] @param {string[]} [had] */
export function withHands(film, paths, was, had) {
  let moved = false; const before = new Map(((was && was.shots) || []).map((/** @type {any} */ s) => [s.id, s]));
  const shots = film.shots.map((/** @type {any} */ s) => { let n = s; const b = before.get(s.id); const drawn = `shots/${s.id}/shot.mjs`;
    if (had && b && !isChart(s) && THEIRS.includes(b.maker) && (s.maker === b.maker || (!s.maker && (had.includes(drawn) || !paths.includes(drawn))))) for (const k of ['maker', 'file', b.maker]) if (b[k] && !n[k]) { n = { ...n, [k]: b[k] }; moved = true; }
    if (had && isChart(b) && !isChart(n) && (had.includes(drawn) || !paths.includes(drawn))) { n = { ...n, chart: b.chart }; moved = true; }      // the list written again without it, and no program in its place
    if (had && b && sameCard(b, n) && ['of', 'fields', 'files', 'table'].some((k) => b.comfyq[k] && !n.comfyq[k])) { n = { ...n, comfyq: { ...b.comfyq, ...n.comfyq, card: b.comfyq.card, ...(b.comfyq.of && !n.comfyq.of ? { of: b.comfyq.of, fields: b.comfyq.fields } : {}) } }; moved = true; }      // what they put in its form, their table too
    if (had && b && n.blender && !ownScene(n) && ownScene({ ...b, maker: n.maker })) { n = { ...n, blender: { ...n.blender, from: b.blender.from } }; moved = true; }
    if (had && b && cutShort(s.ask, b.ask)) { n = { ...n, ask: b.ask }; moved = true; }
    if (had && b && b.byHand && !n.byHand && n.ask === b.ask) { n = { ...n, byHand: true }; moved = true; }
    if (had && b) { const w = wordsKept(n, b); if (w !== n) { n = w; moved = true; } }
    if (had && b && !n.changes && b.changes) { n = { ...n, changes: b.changes }; moved = true; }
    const lost = had && b && !n.notes ? notesOf(b).filter((x) => !changesOf(n).includes(noteLine(x))) : []; if (lost.length) { n = { ...n, notes: lost }; moved = true; }
    if (THEIRS.includes(n.maker) && n.file && !paths.includes(fileOf(n))) { const { file, ...rest } = n; n = rest; moved = true; }
    for (const h of Object.values(HANDS)) if (typeof s[h.key] !== 'boolean' && paths.includes(`shots/${s.id}/${h.gives}`)) { n = { ...n, [h.key]: (before.get(s.id) || {})[h.key] !== false }; moved = true; } return n; });
  return moved ? { ...film, shots } : film;
}

// ---- a shot drawn by Blender (LOL_MOTION_PLAN step 7) --------------------------------------------------------------------------
// The agent writes shots/<id>/scene.py; src/main/blenderShots.ts has the person's Blender draw it into shot.mp4. The line says so once it is
// there: "maker": "blender", "file": "shot.mp4", "blender": { "as": what of the film it was drawn for }. A shot that starts from the person's own
// Blender file says so there too: "from": "refs/blender/scene-1.md", the list of what is in the film's copy of it (src/main/ownBlend.ts).

/** Blender's film is for this size, these colours and this length: another film, or another length, and it is to draw again. @param {any} film @param {any} s */
export const drawnAs = (film, s) => `${film.width}x${film.height} ${film.style}/${film.palette}${ownMark(film)} ${Number(s.seconds) || 3}`;
/** @param {string[]} files what a turn changed @returns {string[]} the shots whose program is among them */
export const scenesOf = (files) => [...new Set(files.map((f) => (/(?:^|\/)shots\/([^/]+)\/scene\.py$/.exec(f.replace(/\\/g, '/')) || [])[1]).filter(Boolean))];
/** An f-string whose end is sure: what its braces hold has no brace, no `#`, and no quote but whole ones. */ const PLAIN_F = /^(?:[^{}]|\{\{|\}\}|\{(?:[^{}"'\\#\n]|'[^'"{}\\#\n]*'|"[^'"{}\\#\n]*")+\})*$/;
/** A program as Python reads it: no comment, its joined lines joined, its letters in their plain form (Python takes a wide or a slanted `os` for `os`). Twice: with what its strings say, and without, but for an f-string, which holds code.
 *  Null when the end of a string is not sure: what looks like a comment there may be a part of the program. @param {string} text @returns {[string, string]|null} */
function asPython(text) {
  const src = text.replace(/\r\n?/g, '\n'); let sure = true;
  const read = (/** @type {boolean} */ said) => src.replace(/#[^\n]*|(?<!\w)(\w*)(?:("""|''')((?:\\[\s\S]|(?!\2)[^\\])*)\2|(["'])((?:\\[\s\S]|(?!\4)[^\\\n])*)\4)|["']/g, (all, kind, _long, long, _short, short) => {
    if (all[0] === '#') return ''; const f = /^(?:[ft]r?|r[ft])$/i.test(kind);
    if (kind === undefined || (f && !PLAIN_F.test(long ?? short))) sure = false; return said || f ? all : `${kind}''`;
  }).replace(/\\\n/g, ' ').normalize('NFKC');
  const both = /** @type {[string, string]} */ ([read(true), read(false)]); return sure ? both : null;
}
/** What a program may import, and in no other way. */ const NAME = '[A-Za-z]\\w*(?:\\s+as\\s+[A-Za-z]\\w*)?'; const KNOWN = '(?:bmesh|math|cmath|random|mathutils|itertools|functools|colorsys)(?:\\.[A-Za-z]\\w*)*'; const ONE = `(?:bpy|(?:${KNOWN}|numpy)(?:[ \\t]+as[ \\t]+[A-Za-z]\\w*)?)`;
const IMPORT = new RegExp(`(^|[;:])\\s*(?:import[ \\t]+${ONE}(?:[ \\t]*,[ \\t]*${ONE})*|from[ \\t]+${KNOWN}[ \\t]+import[ \\t]*(?:\\*|${NAME}(?:[ \\t]*,[ \\t]*${NAME})*|\\(\\s*${NAME}(?:\\s*,\\s*${NAME})*\\s*,?\\s*\\)))[ \\t]*(?=;|\\n|$)`, 'gm');
/** The numbers of numpy: it also reads and writes files. */ const NUMBERS = /^\s*\.\s*(?:array|asarray|zeros|ones|full|eye|arange|linspace|meshgrid|sin|cos|tan|arcsin|arccos|arctan|arctan2|hypot|sqrt|exp|log|power|abs|sign|min|max|minimum|maximum|clip|floor|ceil|round|interp|pi|e|radians|degrees|deg2rad|rad2deg|dot|cross|sum|mean|cumsum|diff|where|concatenate|stack|vstack|hstack|column_stack|float32|float64|int32|int64|linalg\s*\.\s*(?:norm|inv|det)|random\s*\.\s*(?:seed|rand|randn|randint|random|uniform|normal|choice|default_rng))\b/;
/** What no drawing needs: the names that open, run or look a thing up by its name, also when they are only handed over; what reads or writes a file, holds a program, runs one later, or knows the person's clipboard; an attribute that begins with `_`, or that a string names; a frame of the
 *  program that runs this one; a `case`, which takes an attribute without a point; `bpy` under another name, or its ways to the disk and to other programs (Blender's own classes among them: some run a text or open an address); an operator that is not one of making and moving things. */
const NOT_DRAWN = [/(?<![\w.])(?:open|exec|eval|compile|globals|locals|vars|getattr|setattr|delattr|input|breakpoint)\b(?!\s*=[^=])/, /\b(?:open|exec|eval|compile)\s*\(/, /\b_?(?:os|sys)\s*\./, /\bfilepath|directory\b|\bsave_mode\b|\bfiles\s*=/, /\.\s*(?:libraries|handlers|timers|texts|drivers|driver_add|expression|clipboard|base_path)\b/,
  /\.\s*(?:_|(?:(?:load|save|read|write|dump|unpack|export|debug)(?:_\w+)?|\w+_export|tofile|as_module|from_string|path_resolve|bl_rna\w*|rna_type|format|format_map|new_image|new_movie|new_sound)\b(?!\s*=[^=]))/, /\b(?:gi|cr|ag|tb)_\w|\bf_(?:back|globals|locals|builtins)\b/, /^\s*case\b(?!\s*(?:[-+*/]?=|[.,:]))/m, /\bbpy\b(?!\s*\.\s*(?:context|data|ops)\b)/,
  /\bbpy\s*\.\s*ops\b(?!\s*\.\s*(?:mesh|object|curve|curves|surface|transform|armature|pose|constraint|mball|lattice|rigidbody|particle|uv|anim|graph)\s*\.\s*(?!\w*(?:save|load|open|import|export|file|image|volume|bake))\w)/];
/** A program that only draws, as the skill asks: no file, no network, no other module, nothing that hides one. Blender would run any of it, with the person's rights, so what does not look so waits for a person's yes even when
 *  the agent wrote it: a film somebody sent may have told the agent what to write. This reads words, it is no wall: the wall is that nothing runs while Preferences ▸ Blender is off. @param {string} text */
export function onlyDraws(text) {
  const read = asPython(text); if (!read) return false; const code = read[1].replace(IMPORT, '$1');
  if (/\bimport\b/.test(code) || /__|OutputFile|NodeImport|NodeScript|(["'])(?:\w*filepath\w*|\w*directory|save_mode|libraries|handlers|timers)\1/.test(read[0].replace(/\b__import__\((["'])math(?:utils)?\1\)|\b__(?:name|main)__\b/g, ''))) return false;
  const arrays = new Set([...read[1].matchAll(/\bnumpy\b(?:\s+as\s+(\w+))?/g)].flatMap((m) => ['numpy', m[1] || 'numpy']));
  return !NOT_DRAWN.some((x) => x.test(code)) && [...arrays].every((a) => code.split(new RegExp(`\\b${a}\\b`)).slice(1).every((after) => NUMBERS.test(after)));
}
/** The times what Blender's check found goes back to the agent, before the shot is drawn as it is. */
export const MENDS = 2;
/** What Blender said of programs it could not run, or whose shot its check stopped, asked of the agent. @param {any} film @param {{id: string, why: string}[]} found */
export function askRepair(film, found) {
  const at = (/** @type {string} */ id) => film.shots.findIndex((/** @type {any} */ s) => s.id === id);
  const lines = found.filter((f) => at(f.id) >= 0).map((f) => { const s = film.shots[at(f.id)]; return `- shot ${at(f.id) + 1} of ${film.shots.length}, “${s.name || f.id}”, in ${sourceOf(s)}${ownScene(s) ? ` (it starts from the person's own scene: ${ownScene(s)})` : ''}:\n${f.why.split('\n').map((l) => `  ${l}`).join('\n')}`; });
  return `Blender did not draw this. Correct what it says, in these files only, with the motion-3d skill (its part on Blender), and change nothing else:\n${lines.join('\n')}${answerIn(film)}`;
}

// ---- a shot made by ComfyQ (LOL_MOTION_PLAN step 6) ---------------------------------------------------------------------------
// A picture first, then a clip that starts on the picture kept. src/main/shotJobs.ts books and follows the job: at a person's press, or, for a
// shot's first picture only, by itself when their own words named ComfyQ (wantsComfyq),
// and puts what comes beside the others: picture-1.png, picture-2.png, clip-1.mp4. The line says which one the film shows, what ComfyQ was
// told, and for which sentence (a ready-made card, "card", has a form in place of these: film-cards.mjs): "maker": "comfyq", "file": "clip-1.mp4", "comfyq": { "from": "picture-2.png", "picture": { "of", "text" }, "clip": { "of", "text" } }.

const TAKE = /^(picture|clip)-(\d{1,3})\.(png|jpg|webp|mp4|webm)$/;
/** What ComfyQ made for a shot, in order: its pictures, then its clips. @param {string[]} paths @param {string} id @returns {{file: string, what: 'picture'|'clip', n: number}[]} */
export const takesOf = (paths, id) => paths.filter((p) => p.startsWith(`shots/${id}/`)).map((p) => p.slice(`shots/${id}/`.length)).map((file) => { const m = TAKE.exec(file); return m && { file, what: /** @type {'picture'|'clip'} */ (m[1]), n: Number(m[2]) }; }).filter((x) => !!x).map((x) => /** @type {any} */ (x)).sort((a, b) => (a.what === b.what ? a.n - b.n : a.what === 'picture' ? -1 : 1));
/** The picture a clip of this shot starts on: the one kept, or the last one. @param {any} s @param {string[]} paths @returns {string} */
export function keptPicture(s, paths) { const all = takesOf(paths, s.id).filter((x) => x.what === 'picture').map((x) => x.file); const from = (s.comfyq || {}).from; return all.includes(s.file) ? s.file : all.includes(from) ? from : all[all.length - 1] || ''; }
/** The shot shows this take; a picture shown is the picture kept. @param {any} s @param {string} file */
export const showTake = (s, file) => ({ maker: 'comfyq', file: file || undefined, comfyq: { ...(s.comfyq || {}), ...(file.startsWith('picture-') ? { from: file } : {}) } });
/** The sentence, as the words written for it name it: a long one by its beginning and its mark, not a second time in the list. @param {any} s */
export const askOf = (s) => { const x = [String(s.ask || ''), ...changesOf(s)].join('\n'); return x.length > 600 ? `${brief(x, 600)} ${hash(x)}` : x; };
/** What ComfyQ is told of this shot, when it was written for the sentence it has now. @param {any} s @param {'picture'|'clip'} what @returns {string} */
export function toldOf(s, what) { const x = (s.comfyq || {})[what]; return x && x.of === askOf(s) && typeof x.text === 'string' ? x.text.slice(0, 4000).trim() : ''; }
/** @param {any} s @param {'picture'|'clip'} what @param {string} text */
export const tellIt = (s, what, text) => ({ comfyq: { ...(s.comfyq || {}), [what]: { of: askOf(s), text } } });

/** A style and its colours, in words an image model knows. @type {Readonly<Record<string, Record<string, string>>>} */
export const LOOK_WORDS = Object.freeze({
  affiche: { is: 'a flat travel poster: big simple shapes, few colours, a fine print grain', rouge: 'red, deep blue and yellow on cream paper', nuit: 'a night blue ground with coral, pale blue and yellow' },
  papier: { is: 'layers of cut paper, with torn edges and the small shadow of each sheet', terre: 'terracotta, petrol blue and ochre on sand', mer: 'a deep teal ground with coral, pale sea green and warm yellow' },
  riso: { is: 'a two-ink risograph print on rough paper, with grain and a slight shift between the inks', rose: 'pink and blue inks with a touch of yellow, on cream', menthe: 'orange and navy inks with a touch of mint green, on cream' },
  carnet: { is: 'a page of a sketchbook, drawn by hand', encre: 'dark blue ink lines and light washes of orange, blue and yellow, on white paper', tableau: 'white and pastel chalk on a dark green blackboard' },
  argile: { is: 'clay figures on a small clay set, as in a stop-motion film, in soft studio light', bonbon: 'salmon pink, light blue and yellow on pale pink', menthe: 'orange, sea blue and yellow on pale mint green' },
  bd: { is: 'a comic strip panel: thick black outlines, flat colours, printed dots', pop: 'red, bright blue and yellow on pale yellow', nuit: 'a royal blue night with red, light blue, yellow and violet' },
  matiere: { is: 'a small studio set photographed close: solid coloured objects of clay, lacquer, glass and metal on a plain coloured ground, soft light and long shadows', studio: 'vermilion, blue, warm yellow and green on a pale warm ground', soir: 'coral, violet blue, amber and sea green on a dusk blue ground' },
  neon: { is: 'glowing neon lines in the dark', ville: 'pink, cyan and violet light on a night blue ground', foret: 'mint green, orange and blue light on a dark green ground' },
});

export const TOLD_SCHEMA = Object.freeze({ type: 'object', properties: { text: { type: 'string' } }, required: ['text'], additionalProperties: false });
/** Whether the person asked for ComfyQ: in what they wrote since the agent last changed a file, this turn's message and what they told it meanwhile included. No text of ours around their words names it. @param {any[]} path the chat, up to and with the agent's reply */
export function wantsComfyq(path) {
  for (let i = path.length - 1; i >= 0; i -= 1) {
    const m = path[i]; if (m.role !== 'user' && i < path.length - 1 && ((m.changes || []).length || (m.created || []).length)) return false;
    if ((m.role === 'user' ? [m.content] : (m.told || []).map((/** @type {any} */ x) => x.text)).some((/** @type {any} */ w) => /comfy\s?q/i.test(String(w || '')))) return true;
  }
  return false;
}
/** What the farm's model is asked, to write what ComfyQ is told. The rules are those of ComfyQ's guides for FLUX.3 and LTX 2.5. @param {any} film @param {any} s @param {'picture'|'clip'} what */
export function askTold(film, s, what) {
  const look = LOOK_WORDS[film.style] || LOOK_WORDS.affiche; const kin = film.shots.filter((/** @type {any} */ o) => o.id !== s.id && o.comfyq && toldOf(o, 'picture')).slice(-3); const old = (s.comfyq || {})[what];
  const own = ownColours(film); const colours = own ? `in the person's own colours, each called by its name in words, never by its code: ${own.a}, ${own.b} and ${own.c} on a ground of ${own.ground}, with ${own.ink} for what is ${own.ink < own.ground ? 'dark' : 'light'}` : look[film.palette] || '';
  const head = `A short film${film.title ? `, “${film.title}”` : ''}, shot by shot:\n${film.shots.map((/** @type {any} */ o, /** @type {number} */ i) => `${i + 1}. ${brief(o.ask, 300) || o.name || o.id}`).join('\n')}\n\nThe shot to make now, number ${film.shots.findIndex((/** @type {any} */ o) => o.id === s.id) + 1}: ${s.ask || s.name || s.id}${since(s)}\n\n`;
  const again = old && old.text ? `\n\nWhat was written before, for the sentence “${old.of}”: ${old.text}\nKeep from it all that the sentence of now, and what the person asked since, do not change.` : '';
  const end = '\n\nAnswer in JSON: {"text": "…"}.';
  if (what === 'clip') return `${head}A video model gets one picture of this shot and continues it for ${Math.max(1, Math.ceil(Number(s.seconds) || 3))} seconds. The picture was made from these words: ${toldOf(s, 'picture') || s.ask || s.name}\n\nWrite what the video model is told. In English, one paragraph of 30 to 80 words, in the present tense: what moves, in the order it happens, calm enough for that length; then what the camera does. Do not describe again what the picture shows. No cut, nobody new, no words on the picture.${again}${end}`;
  return `${head}Write what an image model is told to make one still picture of this shot. In English, one paragraph of 40 to 90 words, whole sentences. Begin with the medium, which is the look of the whole film: ${look.is}, ${colours}. Then who or what is there and what they do, where they stand in the picture, the place, the light, and where the camera is. Say what is there, never what is not. No words and no letters in the picture, unless the shot's sentence asks for them: then in "quotes".${kin.length ? `\n\nOther shots of this film were made from these words. The same person, place or thing is described in the same words here:\n${kin.map((/** @type {any} */ o) => `- ${toldOf(o, 'picture')}`).join('\n')}` : ''}${again}${end}`;
}

/** What a shot's own pictures come from: when it changes, its film is made again for the program that holds it. @param {any} film @param {any} s @param {string[]} texts of its file and of look.mjs */
export const baseKey = (film, s, texts) => hash(JSON.stringify([film.width, film.height, film.style, film.palette, film.lang, Number(s.seconds) || 0, s.file || '', ...(film.letters ? [film.letters] : []), ...(ownColours(film) ? [ownMark(film)] : []), ...texts]));

/** A work that does not last as long as its shot. @param {any} s @param {any} said the page's line @returns {{app: string, is: number, shot: number} | null} */
export function handLength(s, said) {
  const lasts = (said && said.lasts) || {}; const shot = Number(said && said.seconds) || 0;
  for (const [app, h] of Object.entries(HANDS)) if (s[h.key] === true && lasts[h.key] > 0 && shot && Math.abs(lasts[h.key] - shot) > 0.15) return { app, is: Math.round(lasts[h.key] * 10) / 10, shot: Math.round(shot * 10) / 10 };
  return null;
}

// ---- what the page says of itself (lol-film.mjs, another origin: nothing of it is taken as it comes) ------------------------

/** @param {any} data a message's data @returns {{shots?: any[], seconds?: number, picture?: {id: string, url: string}, sheet?: {n: number, url: string}, still?: {n: number, at: number, url: string, chart?: boolean}, shot?: {n: number, files: ArrayBuffer[], why: string}, at?: number, faults?: string[], checked?: boolean, rests?: boolean} | null} */
export function heard(data) {
  const m = data && typeof data === 'object' && data.lolFilm;
  if (!m || typeof m !== 'object') return null;
  const text = (/** @type {any} */ v) => String(v == null ? '' : v).slice(0, 400);
  /** @type {any} */ const out = {};
  if (Array.isArray(m.shots)) out.shots = m.shots.slice(0, MAX_SHOTS * 2).map((/** @type {any} */ s) => ({ id: text(s && s.id), name: text(s && s.name), start: Number(s && s.start) || 0, seconds: Number(s && s.seconds) || 0, state: ['made', 'broken'].includes(s && s.state) ? s.state : 'todo', why: text(s && s.why), lasts: { effect: Number(s && s.lasts && s.lasts.effect) || 0, over: Number(s && s.lasts && s.lasts.over) || 0 } }));
  if (m.picture && ID.test(String(m.picture.id)) && /^data:image\/(webp|png|jpeg);base64,[A-Za-z0-9+/=]+$/.test(String(m.picture.url)) && m.picture.url.length < 400000) out.picture = { id: String(m.picture.id), url: String(m.picture.url) };
  if (m.sheet && Number.isInteger(m.sheet.n) && /^data:image\/jpeg;base64,[A-Za-z0-9+/=]+$/.test(String(m.sheet.url)) && m.sheet.url.length < 3000000) out.sheet = { n: m.sheet.n, url: String(m.sheet.url) };
  if (m.still && Number.isInteger(m.still.n) && Number.isFinite(m.still.at)) out.still = { n: m.still.n, at: m.still.at, ...(m.still.chart === true ? { chart: true } : {}), url: /^data:image\/jpeg;base64,[A-Za-z0-9+/=]+$/.test(String(m.still.url)) && m.still.url.length < 8000000 ? String(m.still.url) : '' };
  // One shot as an .mp4, or as PNG pictures: files, by their first bytes.
  if (m.shot && Number.isInteger(m.shot.n)) {
    const files = Array.isArray(m.shot.files) ? m.shot.files.slice(0, 720) : []; const kind = (/** @type {any} */ b) => { if (!(b instanceof ArrayBuffer) || b.byteLength < 24) return ''; const d = new DataView(b); return d.getUint32(0) === 0x89504e47 ? 'png' : d.getUint32(4) === 0x66747970 ? 'mp4' : ''; };
    out.shot = { n: m.shot.n, files: files.length && files.every(kind) ? files : [], why: text(m.shot.why) };
  }
  if (Number.isFinite(m.at)) out.at = m.at;
  if (m.rests === true) out.rests = true;
  if (Array.isArray(m.faults)) out.faults = m.faults.slice(0, 40).map(text);
  if (m.checked === true) out.checked = true;
  if (Number.isFinite(m.seconds)) out.seconds = m.seconds;
  return out;
}

/** A shot's state in the list. @param {any} s the list's line @param {string[]} paths @param {any} said the page's line, or null @param {string[]} faults */
export function stateOf(s, paths, said, faults) {
  if (!paths.includes(fileOf(s)) || (THEIRS.includes(s.maker) && !s.file)) return { state: 'todo', why: '' };
  if (said && said.state === 'broken') return { state: 'broken', why: said.why };
  const [f] = faultsOf(said, faults);
  return f ? { state: 'fault', why: f } : { state: 'made', why: (said && said.why) || '' };      // made, and a work done by hand on it does not open
}
/** What the film's own check says of one shot. lol-motion.mjs names it first: “Plan « name »” or “Shot “name””; the words of a title come in the same quotes. @param {any} said @param {string[]} faults */
export const faultsOf = (said, faults) => (said && said.name ? faults.map((x) => x.replace(/\s+/g, ' ')).filter((x) => x.startsWith(`Shot “${said.name}”`) || x.startsWith(`Plan « ${said.name} »`)) : []);

// ---- the look (2026-12-30): the farm's model sees small pictures of the film, and says what is wrong in them ------

/** A look is at most this many pictures, twelve on a sheet; and a film is looked at, then corrected, twice at most. */
const LOOK_MOST = 36; const LOOK_SHEET = 12;
export const LOOKS = 2;

/** The first moment of a shot that is all its own: the passage from the shot before lasts 0.8 s, or the whole of a shorter shot (lol-motion.mjs ▸ fade). @param {number} seconds */
export const settled = (seconds) => Math.min(0.9, seconds * 0.9);
/** The moments the look is shown, in sheets: two pictures a shot when they fit on one sheet, one when there are many shots, never during the passage from the shot before.
 *  @param {{id: string, name: string, start: number, seconds: number, state: string}[]} shots what the page said @param {string[]} [ids] those shots only
 *  @returns {{n: number, id: string, name: string, at: number, in: number}[][]} */
export function momentsOf(shots, ids) {
  const all = shots.filter((s) => s.state === 'made' && s.seconds > 0 && (!ids || !ids.length || ids.includes(s.id))).slice(0, LOOK_MOST);
  const many = all.map(() => 1);
  for (let left = Math.min(LOOK_SHEET, Math.max(9, all.length * 2)) - all.length; all.length && left > 0; left -= 1) { const i = many.reduce((best, n, j) => (all[j].seconds / n > all[best].seconds / many[best] + 1e-9 ? j : best), 0); many[i] += 1; }
  const cells = all.flatMap((s, i) => { const lead = settled(s.seconds); return Array.from({ length: many[i] }, (_, j) => { const t = lead + (s.seconds - lead) * (j + 0.5) / many[i]; return { n: 0, id: s.id, name: s.name, at: Math.round((s.start + t) * 100) / 100, in: Math.round(t * 10) / 10 }; }); }).map((c, i) => ({ ...c, n: i + 1 }));
  return Array.from({ length: Math.ceil(cells.length / LOOK_SHEET) }, (_, p) => cells.slice(p * LOOK_SHEET, (p + 1) * LOOK_SHEET));
}

export const LOOK_SCHEMA = Object.freeze({ type: 'object', properties: { faults: { type: 'array', maxItems: 8, items: { type: 'object', properties: { picture: { type: 'integer' }, what: { type: 'string' } }, required: ['picture', 'what'], additionalProperties: false } } }, required: ['faults'], additionalProperties: false });

/** What the farm's model is asked with the sheets. @param {any} film @param {{n: number, id: string, in: number}[]} cells @param {string[]} [said] what the person wrote in the chat for these pictures: it is in no line of the list */
export function askLook(film, cells, said = []) {
  const of = film.shots.map((/** @type {any} */ s, /** @type {number} */ i) => ({ s, n: i + 1, ns: cells.filter((c) => c.id === s.id).map((c) => c.n) })).filter((/** @type {any} */ x) => x.ns.length); const room = Math.max(300, Math.floor(16000 / of.length));
  return `These small pictures are moments of a short animated film, in order, each with its number in its top left corner. Whoever drew the film has never seen it. Look at every picture, one after the other, as a strict art director, and list what is WRONG in it, so that it can be drawn again.

The film: ${film.title || 'no title'}. Its shots, what each must show, and its pictures:
${of.map((/** @type {any} */ x) => `- shot ${x.n} of ${film.shots.length}, “${x.s.name || x.s.id}” (picture${x.ns.length > 1 ? 's' : ''} ${x.ns.join(', ')}): ${brief(x.s.ask, room) || x.s.name || x.s.id}${since(x.s, '', 600)}${typedBy(x.s, ', and they are right as they are', 600)}${takesWords(x.s) && wordsOver(x.s) ? '\n  Its words are written over it afterwards, at the bottom left: they are not in these pictures, and that is no fault' : ''}`).join('\n')}${said.length ? `\nThe person's last words to whoever drew it, the newest and strongest of all:\n${said.map((x) => `- ${brief(x, 2000)}`).join('\n')}` : ''}

A fault is something a person who watches the film would find wrong at once:
- something or somebody the shot must show, after what the person asked since, is not there, is something else, or is far too small to be noticed;
- a body or a thing in a wrong place: sitting on nothing, floating, sunk in the ground, one person inside another, a hand through a face, an object not touching what it should touch;
- somebody's head or the main subject cut by the edge, or hidden behind something;
- words that are hard to read on what is behind them, or that cover a face or the subject;
- a shape nobody could recognise, or parts of one thing that do not hold together.

Not a fault: the style, the colours, the simple flat drawing, something moving out of the picture, words of which some letters are missing or small (they arrive and leave letter by letter), two pictures of one shot that look alike, an end in black that was asked for and is not seen (it comes after these pictures). These are still pictures: say nothing about movement, rhythm or time. Do not propose improvements. When you are not sure, leave it out. Most pictures have no fault.

Answer in JSON: {"faults": [{"picture": number, "what": "one short sentence in ${tongue(film)}: which thing, what is wrong with it, and what it should be"}]}. One line for each fault, the worst first, the same fault only once a shot, 8 lines at most. If nothing is wrong: {"faults": []}.`;
}

/** The faults as the panel and the agent take them, by shot. @param {any} value the model's answer @param {{n: number, id: string, in: number}[]} cells @returns {{id: string, in: number, what: string}[]} */
export function readLook(value, cells) {
  const list = value && Array.isArray(value.faults) ? value.faults : [];
  return list.map((/** @type {any} */ f) => ({ c: cells.find((c) => c.n === Number(f && f.picture)), what: String((f && f.what) || '').replace(/\s+/g, ' ').trim().slice(0, 300) })).filter((/** @type {any} */ f) => f.c && f.what).slice(0, 8).map((/** @type {any} */ f) => ({ id: f.c.id, in: f.c.in, what: f.what }));
}
