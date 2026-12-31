// @ts-check
// The ready-made films a person starts from (MOTION_IDEAS_PLAN step 7). PURE: who calls gives the way to read a file.
//
// Each is an ordinary film of ours, assets/films/<id>/: film.json, shots/<id>/shot.mjs, look.mjs when it has one, in English; card.webp, its small
// picture (test/docs-pictures/ready-films.cjs draws it); and fr.json, its French words. They are put in the shots by the very function behind the
// fields "Words on screen", so a film that opens in French is the proof that the fields alone change it to other words.
import { wordsIn, withWord } from './film-words.mjs';
import { indexHtml, filmText, readFilm } from './film.mjs';

/** In the order of the row. */
export const READY = Object.freeze(['open-day', 'exhibition', 'project', 'recipe', 'workshop', 'thanks']);

/** A shot's program with these words in the place of its own, in the order of the file; it throws when one has no place. @param {string} src @param {string[]} words */
export function withWords(src, words) {
  const own = wordsIn(src); if (!own || own.more || own.words.length !== words.length) throw new Error(`${own ? own.words.length : 'no'} words, and ${words.length} given`);
  return own.words.reduce((s, w, i) => { const next = withWord(s, i, w.text, words[i]); if (next == null) throw new Error(`“${w.text}” does not take “${words[i]}”`); return next; }, src);
}

/** The files of a film, ready to write in a project: in French on a French computer, in English on any other.
 *  @param {string} id @param {string} lang @param {(rel: string) => Promise<string>} read a file of assets/films @returns {Promise<{title: string, files: Map<string, string>}>} */
export async function readyFilm(id, lang, read) {
  const got = readFilm(await read(`${id}/film.json`)); if (!got.ok) throw new Error(got.why);
  const fr = lang === 'fr' ? JSON.parse(await read(`${id}/fr.json`)) : null; const film = { ...got.film, lang: fr ? 'fr' : 'en', ...(fr ? { title: fr.title } : {}) };
  /** @type {Map<string, string>} */ const files = new Map([['index.html', indexHtml(film.lang)]]);
  if (film.look) { files.set('look.mjs', await read(`${id}/look.mjs`)); delete film.look; }
  film.shots = await Promise.all(film.shots.map(async (/** @type {any} */ s) => {
    const { words, ...line } = fr ? fr.shots[s.id] : { words: null }; const src = await read(`${id}/shots/${s.id}/shot.mjs`);
    files.set(`shots/${s.id}/shot.mjs`, words ? withWords(src, words) : src); return { ...s, ...line };
  }));
  files.set('film.json', filmText(film)); return { title: film.title, files };
}
