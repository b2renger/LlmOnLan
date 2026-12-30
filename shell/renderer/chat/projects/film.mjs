// @ts-check
// A film of LOL Motion, as data (LOL_MOTION_PLAN steps 2 and 5). PURE: no page, no farm, no disk.
//
// A film is a project folder of kind 'film': film.json (the list of shots), look.mjs (what several shots share),
// shots/<id>/shot.mjs (one file a shot), and an index.html of one line that loads assets/agent-page/lol-film.mjs, which
// nobody edits. ui/film-panel.mjs shows and changes the list; the coding agent writes the shots (skills/motion, part 8).

/** The styles of lol-styles.mjs and their palettes, the first one being the default (test/chat/unit/film.test.mjs holds them together). */
export const STYLES = Object.freeze({
  affiche: ['rouge', 'nuit'], papier: ['terre', 'mer'], riso: ['rose', 'menthe'], carnet: ['encre', 'tableau'],
  argile: ['bonbon', 'menthe'], bd: ['pop', 'nuit'], neon: ['ville', 'foret'],
});
/** @type {Readonly<Record<string, [number, number]>>} */
export const FORMATS = Object.freeze({ wide: [1920, 1080], tall: [1080, 1920], square: [1080, 1080] });
export const LENGTHS = Object.freeze([10, 20, 30, 45, 60]);
export const MAX_SHOTS = 40;
const ID = /^[a-z0-9][a-z0-9-]{0,60}$/;

/** The page of every film: the same line for all of them. @param {string} lang */
export const indexHtml = (lang) => `<!doctype html><html lang="${/^[a-z]{2}$/.test(lang) ? lang : 'en'}"><meta charset="utf-8"><title>Film</title><body><script type="module" src="/lol-film.mjs"></script></body></html>\n`;

/** film.json as written: the head, then one line a shot, so a change of one shot is a change of one line. @param {any} film */
export function filmText(film) {
  const { shots, ...head } = film;
  const top = JSON.stringify(head).slice(1, -1);
  return `{ ${top}${top ? ', ' : ''}"shots": [${shots.length ? `\n${shots.map((/** @type {any} */ s) => `  ${JSON.stringify(s)}`).join(',\n')}\n` : ''}] }\n`;
}

/** @param {string} text @returns {{ok: true, film: any} | {ok: false, why: string}} */
export function readFilm(text) {
  try {
    const j = JSON.parse(text);
    if (!j || typeof j !== 'object' || Array.isArray(j)) return { ok: false, why: 'not a film' };
    // Kept as it is but for the lines that are not shots: what this file does not know, it does not lose.
    return { ok: true, film: { ...j, shots: Array.isArray(j.shots) ? j.shots.filter((/** @type {any} */ s) => s && typeof s === 'object' && ID.test(String(s.id))) : [] } };
  } catch (e) { return { ok: false, why: String(/** @type {any} */ (e).message || e) }; }
}

/** @param {{lang?: string, format?: string, style?: string, palette?: string}} o */
export function newFilm(o) {
  const [width, height] = FORMATS[o.format || ''] || FORMATS.wide;
  const style = Object.prototype.hasOwnProperty.call(STYLES, o.style || '') ? String(o.style) : 'affiche';
  const palettes = /** @type {any} */ (STYLES)[style];
  return { title: '', lang: /^[a-z]{2}$/.test(o.lang || '') ? o.lang : 'en', width, height, style, palette: palettes.includes(o.palette) ? o.palette : palettes[0], shots: [] };
}

/** The file of a shot: the agent's, or the one a person brought. @param {any} s */
export const fileOf = (s) => `shots/${s.id}/${s.file || 'shot.mjs'}`;

/** @param {any} film @param {string} id @param {{name?: string, ask?: string, seconds?: number}} patch */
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

// ---- what the agent is asked, in words the person reads in the chat --------------------------------------------------------

/** @param {string} about @param {number} seconds */
export const askFilm = (about, seconds) => `${about}\n\n(A new film of LOL Motion, about ${seconds} seconds. film.json is ready, with the format and the style I chose: write the list and every shot.)`;

/** One shot or several, made or made again. @param {any} film @param {string[]} ids @param {{change?: string, made?: boolean}} [o] */
export function askShots(film, ids, o = {}) {
  const rows = film.shots.map((/** @type {any} */ s, /** @type {number} */ i) => ({ ...s, n: i + 1 })).filter((/** @type {any} */ s) => ids.includes(s.id));
  const line = (/** @type {any} */ s) => `shot ${s.n} of ${film.shots.length}, “${s.name || s.id}”, ${Number(s.seconds) || 3} seconds, in ${fileOf(s)}: ${s.ask || s.name || s.id}`;
  const head = rows.length > 1 ? `Make these ${rows.length} shots of the film, and write no other file:` : `${o.made ? 'Redo' : 'Make'} one shot of the film, and write no other file:`;
  return `${head}\n${rows.map((/** @type {any} */ s) => `- ${line(s)}`).join('\n')}${o.change ? `\nWhat to change: ${o.change}` : ''}`;
}

/** What is not the agent's to touch while it makes those shots: every text of the film but their files. @param {string[]} paths @param {any} film @param {string[]} ids */
export function guarded(paths, film, ids) {
  const mine = new Set(film.shots.filter((/** @type {any} */ s) => ids.includes(s.id)).map(fileOf));
  return paths.filter((p) => (p === 'film.json' || p === 'look.mjs' || /^shots\/[^/]+\/[^/]+\.mjs$/.test(p)) && !mine.has(p));
}

// ---- what the page says of itself (lol-film.mjs, another origin: nothing of it is taken as it comes) ------------------------

/** @param {any} data a message's data @returns {{shots?: any[], seconds?: number, picture?: {id: string, url: string}, at?: number, faults?: string[], checked?: boolean} | null} */
export function heard(data) {
  const m = data && typeof data === 'object' && data.lolFilm;
  if (!m || typeof m !== 'object') return null;
  const text = (/** @type {any} */ v) => String(v == null ? '' : v).slice(0, 400);
  /** @type {any} */ const out = {};
  if (Array.isArray(m.shots)) out.shots = m.shots.slice(0, MAX_SHOTS * 2).map((/** @type {any} */ s) => ({ id: text(s && s.id), name: text(s && s.name), start: Number(s && s.start) || 0, seconds: Number(s && s.seconds) || 0, state: ['made', 'broken'].includes(s && s.state) ? s.state : 'todo', why: text(s && s.why) }));
  if (m.picture && ID.test(String(m.picture.id)) && /^data:image\/(webp|png|jpeg);base64,[A-Za-z0-9+/=]+$/.test(String(m.picture.url)) && m.picture.url.length < 400000) out.picture = { id: String(m.picture.id), url: String(m.picture.url) };
  if (Number.isFinite(m.at)) out.at = m.at;
  if (Array.isArray(m.faults)) out.faults = m.faults.slice(0, 40).map(text);
  if (m.checked === true) out.checked = true;
  if (Number.isFinite(m.seconds)) out.seconds = m.seconds;
  return out;
}

/** A shot's state in the list. @param {any} s the list's line @param {string[]} paths @param {any} said the page's line, or null @param {string[]} faults */
export function stateOf(s, paths, said, faults) {
  if (!paths.includes(fileOf(s))) return { state: 'todo', why: '' };
  if (said && said.state === 'broken') return { state: 'broken', why: said.why };
  // lol-motion.mjs names the shot first: “Plan « name »” or “Shot “name””. The words of a title come in the same quotes.
  const f = said && said.name ? faults.map((x) => x.replace(/\s+/g, ' ')).find((x) => x.startsWith(`Shot “${said.name}”`) || x.startsWith(`Plan « ${said.name} »`)) : '';
  return f ? { state: 'fault', why: f } : { state: 'made', why: '' };
}
