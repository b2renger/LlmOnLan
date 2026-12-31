// @ts-check
// "Start from one of ours": the row of ready-made films at the start of LOL Motion (MOTION_IDEAS_PLAN step 7). One press makes a project of
// one, in the person's own films, and opens it. No agent is needed, no model is called, nothing leaves the computer: a copy of files that are here.
import { t } from '../core/i18n.mjs';
import { bundledText } from '../sandbox/libs.mjs';
import { READY, readyFilm } from '../projects/film-ready.mjs';

/** @type {Record<string, string>} */ const NAME = { 'open-day': 'film.ready_open', exhibition: 'film.ready_exhibition', project: 'film.ready_project', recipe: 'film.ready_recipe', workshop: 'film.ready_workshop', thanks: 'film.ready_thanks' };
const FILMS = '../../../assets/films/';

/** @param {{app: any, door: any, doc: Document, lang: () => string, here: (projectId: string) => Promise<any>, open: (projectId: string, name: string) => Promise<any>, say: (words: string) => void}} o @returns {HTMLElement} */
export function readyRow({ app, door, doc, lang, here, open, say }) {
  const box = doc.createElement('section'); box.className = 'film-ready'; const title = doc.createElement('h3'); title.className = 'film-mine-title'; title.textContent = t('film.ready'); title.title = t('film.tipReady');
  const row = doc.createElement('div'); row.className = 'film-ready-row'; let busy = false;
  const start = async (/** @type {string} */ id) => {
    if (busy) return; if (!app.projects || !door) { say(t('film.noApp')); return; }
    busy = true; say('');
    try {
      const { title: name, files } = await readyFilm(id, lang(), (rel) => bundledText(FILMS + rel)); const made = await app.projects.create({ name, kind: 'film' }); if (!made || !made.ok) throw new Error((made && made.message) || '?');
      const to = made.project.id; await here(to);
      for (const [rel, text] of files) { const w = await app.projects.write(to, rel, text); if (!w || !w.ok) throw new Error((w && w.message) || rel); }
      await door.commit(to, `A ready-made film: ${name}`);      // the first version in its History: a word typed over can be taken back
      await open(to, name);
    } catch (e) { say(t('film.failed', { why: String(/** @type {any} */ (e).message || e).replace(/\.+$/, '') })); }
    busy = false;
  };
  row.append(...READY.map((id) => {
    const b = doc.createElement('button'); b.type = 'button'; b.className = 'film-pick'; b.dataset.ready = id; const img = doc.createElement('img'); img.src = new URL(`${FILMS}${id}/card.webp`, import.meta.url).href; img.alt = '';
    const words = doc.createElement('span'); words.textContent = t(/** @type {any} */ (NAME[id])); b.append(img, words); b.addEventListener('click', () => { void start(id); }); return b;
  }));
  box.append(title, row); return box;
}
