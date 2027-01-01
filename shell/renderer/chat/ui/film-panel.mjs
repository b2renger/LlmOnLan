// @ts-check
// LOL Motion (LOL_MOTION_PLAN steps 2, 3 and 5): a film as a list of shots, each one a file the coding agent draws.
//
// LOL Motion is LOL Vibe's surface laid out otherwise (css/film.css, body[data-view="motion"]): this panel on the left, the
// chat with the agent on the right, the list of chats away. A film is a project of kind 'film' and a chat bound to it, so
// its files, its history, its skills and its page check are the Project panel's own. app.js switches the view and says so
// (lol:view); each of the two views keeps its own last chat (main.mjs).
//
// The film plays in the page the client serves (sandbox/host.mjs servedFrame), which says what it is made of by messages
// (projects/film.mjs heard); this panel asks it only for a moment of the film.
import { SLOTS } from '../core/registry.mjs';
import { EV } from '../core/events.mjs';
import { KV_KEYS } from '../core/types.mjs';
import { t } from '../core/i18n.mjs';
import { getDoor, seesPictures } from '../projects/agent.mjs';
import { pickEditor } from '../projects/models.mjs';
import { titleFrom } from '../app/controller.mjs';
import { servedFrame, servedTalk } from '../sandbox/host.mjs';
import { installRow } from './agent-install.mjs';
import { readyRow } from './film-ready.mjs';
import { STYLES, TYPEFACES, LETTERS, FORMATS, LENGTHS, indexHtml, filmText, readFilm, newFilm, filmLanguage, MOST, atOnce, setShot, moveShot, dropShot, addShot, askFilm, askShots, askMend, askFaults, aboutBack, faultsOf, askLook, readLook, momentsOf, settled, drawnBy, LOOKS, LOOK_SCHEMA, guarded, heard, stateOf, fileOf, HANDS, MAKERS, withHands, baseKey, handLength, toDraw, takesOf, keptPicture, showTake, cardOf, askOf, toldOf, tellIt, askTold, TOLD_SCHEMA, sourceOf, scenesOf, drawnAs, askRepair, onlyDraws, MENDS, changesOf, keepChanges, wantsComfyq, notesOf, noteLine, withoutNotes, notedIn, followed, ownScene, programOf, ownWords, wroteFor, chartsKept, ownColours, MOST_OVER, takesWords, aboutOver } from '../projects/film.mjs';
import { OWN, EDIT, ownLines, coloursForm, fiveOf, wrongIn } from './film-colours.mjs';
import { wordsIn, oneLine, asWord, withWord, type, typedOf, typedNow, keepTyped, invented, MOST_WORD } from '../projects/film-words.mjs';
import { MOST_CARD, PICTURE, formOf, fits, faceOf, valuesOf, lostOf, dropLost, first as upFront, toSend, cardSchema, askCard, readFilled, giveCard, filledFor, fillIn, writeField, findCard, cardsLine } from '../projects/film-cards.mjs';
import { KINDS, SHOWS, isChart, holdsNumbers, firstChart, tidyCharts, titleWords, aboutTables } from '../projects/charts.mjs';
import { wordsOver } from '../../../assets/agent-page/lol-shapes.mjs';
import { createLayer, drawMarks, annotationName, placesOf } from '../projects/annotate.mjs';
import { handDoor, shotsDoor, tablesOf, writeByHand, lastByHand, ending, lastEnding } from '../projects/bridge.mjs';
import { createTables, tableLabel, install as installTables } from './film-tables.mjs';
import '../strings/film.en.mjs';

// t() takes a literal or a same-file literal map (lint rule 5).
/** @type {Record<string, string>} */ const APP_NAME = { effectcraft: 'EffectCraft', anicraft: 'AniCraft' };
/** @type {Record<string, string>} */ const OPEN_TIP = { effectcraft: 'film.tipEffect', anicraft: 'film.tipOver' };
/** @type {Record<string, string>} */ const WITH = { effectcraft: 'film.withEffect', anicraft: 'film.withOver' };
/** @type {Record<string, string>} */ const MAKER_NAME = { '': 'film.maker_draw', '3d': 'film.maker_3d', blender: 'film.maker_blender', comfyq: 'film.maker_comfyq', chart: 'film.maker_chart' };
/** @type {Record<string, string>} */ const CHART_KIND = { bars: 'film.chart_bars', line: 'film.chart_line', number: 'film.chart_number' };
/** @type {Record<string, string>} */ const CHART_SHOW = { max: 'film.chart_max', min: 'film.chart_min', total: 'film.chart_total', mean: 'film.chart_mean', last: 'film.chart_last' };
/** @type {Record<string, string>} */ const TAKE_NAME = { picture: 'film.cqTakePicture', clip: 'film.cqTakeClip' };
/** @type {Record<string, string>} */ const TOLD_NAME = { picture: 'film.cqToldPicture', clip: 'film.cqToldClip' };
/** @type {Record<string, string>} */ const COST = { picture: 'film.cqCostPicture', clip: 'film.cqCostClip' };
/** @type {Record<string, string>} */ const NOT_BOOKED = { E_BUSY: 'film.cqBusy', E_SILENT: 'film.cqSilent', E_LEFT: 'film.cqLeft' };
/** Why a ready-made card was not booked: nothing was sent. @type {Record<string, string>} */ const NOT_SENT = { E_LOST: 'film.cdLost', E_NOCARD: 'film.cdNoCard', E_NOTABLE: 'film.cdTableGone', E_LONGTABLE: 'film.cdTableLong', E_NOPICTURE: 'film.cdPictureGone', E_SHOWN: 'film.cdShown' };
/** @type {Record<string, string>} */ const NOT_DRAWN = { E_PROGRAM: 'film.blProgram', E_FAULTS: 'film.blFaults', E_LATE: 'film.blLate', E_CLOSED: 'film.blClosed', E_BUSY: 'film.blBusy', E_NOCOPY: 'film.blNoCopy', E_THEIRS: 'film.blTheirs' };
/** @type {Record<string, string>} */ const HAND_HELD = { E_NETWORK: 'film.handNetwork', E_OUTSIDE: 'film.handOutside', E_LINK: 'film.handLink' };
/** Why a work is not drawn or opened: a sentence of ours, or the program's own words. @param {any} m @param {string} app_ */
const heldWhy = (m, app_) => { const says = String((m && (m.why || m.message)) || '?'); return m && HAND_HELD[m.code] ? t(/** @type {any} */ (HAND_HELD[m.code]), { app: APP_NAME[app_], why: says }) : says; };
/** @type {Record<string, string>} */ const HAND_STATE = { opening: 'film.handOpening', open: 'film.handOpen', drawing: 'film.handDrawing' };
// The ONE subscription to main's events about work done by hand (the preload's has no unsubscribe).
/** @type {any} */ let hand = null; /** @type {Set<(m: any) => void>} */ const handHears = new Set();
// The same for the shots ComfyQ and Blender make.
/** @type {any} */ let shots = null; /** @type {Set<(m: any) => void>} */ const shotsHear = new Set();
/** @type {Record<string, string>} */ const STYLE_NAME = { affiche: 'film.style_affiche', papier: 'film.style_papier', riso: 'film.style_riso', carnet: 'film.style_carnet', argile: 'film.style_argile', bd: 'film.style_bd', neon: 'film.style_neon', matiere: 'film.style_matiere' };
/** @type {Record<string, string>} */ const PALETTE_NAME = { rouge: 'film.pal_rouge', nuit: 'film.pal_nuit', terre: 'film.pal_terre', mer: 'film.pal_mer', rose: 'film.pal_rose', menthe: 'film.pal_menthe', encre: 'film.pal_encre', tableau: 'film.pal_tableau', bonbon: 'film.pal_bonbon', pop: 'film.pal_pop', ville: 'film.pal_ville', foret: 'film.pal_foret', studio: 'film.pal_studio', soir: 'film.pal_soir' };
/** @type {Record<string, string>} */ const KIND_NAME = { plain: 'film.letters_plain', serif: 'film.letters_serif', big: 'film.letters_big', hand: 'film.letters_hand', typed: 'film.letters_typed' };
/** @type {Record<string, string>} */ const FORMAT_NAME = { wide: 'film.format_wide', tall: 'film.format_tall', square: 'film.format_square' };
/** @type {Record<string, string>} */ const STATE_NAME = { todo: 'film.state_todo', made: 'film.state_made', fault: 'film.state_fault', broken: 'film.state_broken', busy: 'film.state_busy' };
/** @type {Record<string, string>} */ const IDEAS = { water: 'film.idea1', concert: 'film.idea2', robot: 'film.idea3' };
/** While the agent draws, the film is shown again as its shots arrive, no more often than this. */
const RELOAD_MS = 9000;
/** The longest wait for a page: its small pictures, and the film of one shot, which it draws picture by picture. */ const SHEET_MS = 20000; const SHOOT_MS = 300000;
/** The long side of a marked picture, as the Computer's own pictures have it. */ const NOTE_EDGE = 1536;

const inMotion = () => document.body.dataset.view === 'motion';
const cover = (/** @type {string} */ id) => `film:cover:${id}`;

// A turn asked by this panel: what the agent must leave alone, as it was, by chat. Kept here, not in the panel, which may be
// closed before the turn ends.
/** @type {Map<string, {projectId: string, files: Map<string, string>, ids: string[], notes?: any[], change?: string}>} `notes`: those of the shots asked for; `change`: what the person wrote */ const guards = new Map();
/** Who hears that a request leaves, or never left. Out of the panel, as `guards`: *Make the film* opens the film in a panel made anew. @type {Set<(id: string, on: boolean) => void>} */ const workHears = new Set(); /** The person's requests being written. */ let asking = 0;
/** @type {Map<string, string>} what was put back, by project, until the next turn */ const backNote = new Map(); /** @type {Map<string, string[]>} its files, by chat, until the agent is told */ const backs = new Map();
/** Films the farm's model has still to look at, by chat: the shots that were asked for (none: any), the files the agent changed, and how many looks are left. Set at the end of a turn that drew something, spent by the panel when the film has played.
 *  What the person wrote for it is in the list (a shot's sentence, its changes), but for the chat: `by` is their message there, `told` their sentences while the agent worked.
 *  `mend`: how many more times the page's own faults go back to the agent. @type {Map<string, {ids: string[], files: string[], left: number, mend: number, by?: string, told: string[]}>} */ const owed = new Map();
/** Chats whose turn under way corrects what was found: it does not start the counts again. The looks left; the look that waits for this correction; how many times each of Blender's shots was given back.
 *  `again`: the look waits even when the agent changes nothing. @type {Map<string, {left: number, mend?: number, again?: boolean, ids?: string[], files?: string[], by?: string, told?: string[], tries?: Map<string, number>}>} */ const mending = new Map();
// Blender runs a shot's program (shots/<id>/scene.py) with all the rights of the person. So one runs only when this LlmOnLan's own agent has
// just written it, or at a press; and one that was not written here (a film from somebody else, a program changed by another way)
// never without a yes. What was allowed is kept word for word, in LlmOnLan's data and not in the film's folder.
const sceneKey = (/** @type {string} */ projectId, /** @type {string} */ id) => `film-scene:${projectId}:${id}`;
/** Written there when *Make the film* begins a film here, or at the yes of a person: never in the film's folder, which somebody may have sent. Its texts tell the agent what to write, so without this mark even the agent's own program asks. @param {string} projectId */
const hereKey = (projectId) => `film-here:${projectId}`;
/** As a turn of LOL Motion begins: the shots of its film whose program was not allowed. The agent may change such a one: it stays somebody else's. @type {Map<string, Promise<Set<string>|null>>} */ const strangers = new Map();
// ComfyQ's machines are the whole school's. The agent may give shots to it in the list; the first picture of such a shot is booked without a press only when the person's own words asked for ComfyQ. A clip never is.
/** As a turn of LOL Motion begins: the shots its film already gives to ComfyQ. @type {Map<string, Promise<string[]|null>>} */ const hadComfyq = new Map();
/** The shots whose picture the agent asked for, by chat. The panel books them, one at a time; one that fails, is refused or stopped, a stopped agent, or a ComfyQ that is gone, empties the line. @type {Map<string, string[]>} */ const toBook = new Map();
/** As a turn begins, by chat: the shots of its film with words a person typed. The agent may write the list again without them. @type {Map<string, Promise<any[]|null>>} */ const typedThen = new Map();
/** As a turn begins, by chat: the film's list, with the person's own colours, charts and cards, and its files. The agent may write it again without them. @type {Map<string, Promise<{film: any, paths: string[]}|null>>} */ const listThen = new Map();
/** Blender's shots to draw, by film. @type {Map<string, Map<string, {n: number, asked: boolean}>>} */ const inLine = new Map();

/** The film a person was preparing when the panel went: the workbench takes it away ten seconds after they look elsewhere. Its tables: ui/film-tables.mjs. */
const begun = { about: '', style: 'affiche', format: 'wide', length: '20', palette: '', own: /** @type {Record<string, string>|null} */ (null) };

/** @param {any} app */
export function install(app) {
  installTables(app);
  app.registry.add(SLOTS.WORKBENCH_PANELS, {
    id: 'film',
    order: 90,          // after the others: Ctrl+1 stays the Project panel's
    label: t('film.label'),
    icon: 'M4 5h16v14H4z M8 5v14 M16 5v14 M4 9.7h4 M4 14.3h4 M16 9.7h4 M16 14.3h4',
    defaultWidth: 'split',
    available: () => inMotion(),      // in LOL Vibe a film is a project like another: its chat opens the Project panel
    create: (/** @type {HTMLElement} */ host, /** @type {any} */ a) => createPanel(host, a || app),
  });

  /** A film as a turn finds it: read once what the reply before it wrote over is put back, or a message sent at that instant begins without the person's own, and nobody gives them back after it. @type {<T>(read: () => Promise<T>) => Promise<T>} */ const begins = (read) => Promise.resolve(lastEnding()).then(read);
  app.bus.on(EV.STREAM_START, (/** @type {any} */ p) => { const id = p && p.message && p.message.threadId; if (id && inMotion()) { strangers.set(id, begins(() => unknownScenes(app, id)).catch(() => null)); hadComfyq.set(id, begins(() => listOf(app, id)).then((l) => l && l.film.shots.filter((/** @type {any} */ s) => s.maker === 'comfyq').map((/** @type {any} */ s) => s.id)).catch(() => null)); if (p.first) p.first.push(strangers.get(id), hadComfyq.get(id)); } });
  app.bus.on(EV.STREAM_START, (/** @type {any} */ p) => { const id = p && p.message && p.message.threadId; if (!id) return; const l = begins(() => withTyped(app, id)).catch(() => null); typedThen.set(id, l); if (p.first) p.first.push(l); const was = begins(() => listOf(app, id)).catch(() => null); listThen.set(id, was); if (p.first) p.first.push(was); });
  app.bus.on(EV.STREAM_START, (/** @type {any} */ p) => { const m = p && p.message; if (m && m.threadId && inMotion() && p.first && p.also) p.first.push(tellCards(app, m, p.also).catch(() => {})); });
  app.bus.on(EV.STREAM_START, (/** @type {any} */ p) => { const m = p && p.message; if (m && m.threadId && p.first && p.also) p.first.push(tellTables(app, m, p.also).catch(() => {}), begins(() => tellOver(app, m, p.also)).catch(() => {})); });      // in LOL Vibe too: a film is a project there
  app.bus.on(EV.STREAM_START, (/** @type {any} */ p) => { const id = p && p.message && p.message.threadId; if (id && p.first && p.also) p.first.push(begins(async () => { const l = backs.get(id); if (l) p.also.push(aboutBack(l)); backs.delete(id); })); });
  app.bus.on(EV.STREAM_END, (/** @type {any} */ p) => {
    const m = p && p.message; const id = m && m.threadId; if (!id) return; const typed = typedThen.get(id); typedThen.delete(id); const list = listThen.get(id); listThen.delete(id);
    const g = guards.get(id); const was = mending.get(id) || { left: LOOKS }; const strange = strangers.get(id); guards.delete(id); mending.delete(id); owed.delete(id); strangers.delete(id);
    const files = m.status === 'done' && !m.planning ? [...(m.changes || []).map((/** @type {any} */ c) => String(c.path)), ...(m.created || []).map(String)] : [];
    const ids = g ? g.ids : [];
    if (files.length || (was.again && m.status === 'done')) owed.set(id, { mend: was.mend == null ? LOOKS : was.mend, ids: !was.ids ? ids : was.ids.length && ids.length ? [...new Set([...was.ids, ...ids])] : [], files: [...(was.files || []), ...files], left: was.left, by: g ? was.by : m.parentId, told: [...(was.told || []), ...(m.told || []).filter((/** @type {any} */ x) => x.heard).map((/** @type {any} */ x) => x.text)] });
    const scenes = scenesOf(files).filter((s) => !ids.length || ids.includes(s));
    const had = hadComfyq.get(id); hadComfyq.delete(id); if (m.status !== 'done') toBook.delete(id);
    const gives = !!had && !ids.length && files.some((f) => /(^|[\\/])film\.json$/.test(f));
    if (!g && !scenes.length && !gives && !typed) return;
    void ending((async () => { if (g) await putBack(app, g, id); if (g && g.notes && files.length) await follow(app, g, files); if (scenes.length && strange) await written(app, id, scenes, await strange, was.tries); if (gives) await given(app, m, await had); if (typed) await keepWords(app, m, await typed, g); if (list) await keepOwn(app, m, await list); })());
  });

  // The view changed (app.js): LOL Motion opens on its last film, LOL Vibe on its last chat.
  let ours = inMotion();      // whose chat is open: LOL Motion's, or LOL Vibe's. The other tabs change nothing to it
  document.addEventListener('lol:view', (e) => {
    const { view, was } = /** @type {any} */ (e).detail || {};
    if (view === was || !app.repo || !app.controller) return;
    const back = view === 'chat' && ours;
    if (view === 'motion' || view === 'chat') ours = view === 'motion';
    if (view === 'motion') void enter(app);
    else if (back) void app.repo.kvGet(KV_KEYS.lastThreadId, null).then((/** @type {any} */ id) => { if (!inMotion()) return app.controller.selectThread(id || null); });
  });
  if (inMotion()) queueMicrotask(() => void enter(app));       // the app opened on LOL Motion: app.js spoke before this file was there
  // In LOL Motion there is always a film on the left, or the start of one.
  if (app.work) app.work.on((/** @type {any} */ s) => { if (inMotion() && !s.panel) queueMicrotask(() => { if (inMotion() && !app.work.current()) app.work.open('film'); }); });
}

/** @param {any} app */
async function enter(app) {
  const id = await app.repo.kvGet(KV_KEYS.motionThreadId, null);
  const th = id ? await app.repo.getThread(id) : null;
  if (!inMotion()) return;
  await app.controller.selectThread(th ? th.id : null);
  if (inMotion() && app.work) app.work.open('film');
}

/** @param {any} app @param {string} threadId @returns {Promise<string>} the film of a chat, once what the person has just changed in it is written: what a turn begins on, and gives back at its end, is what they see */
async function filmOf(app, threadId) { const now = app.controller.current().thread; const th = now && now.id === threadId ? now : await app.repo.getThread(threadId); const of = (th && th.studio && th.studio.projectId) || ''; await lastByHand(of); return of; }
/** @param {any} app @param {string} threadId @returns {Promise<{film: any, paths: string[]}|null>} */
async function listOf(app, threadId) {
  const of = await filmOf(app, threadId); if (!of) return null;
  const f = await app.projects.read(of, 'film.json'); const got = f && f.ok ? readFilm(f.text) : null; if (!got || !got.ok) return null;
  const r = await app.projects.listFiles(of); return { film: got.film, paths: r && r.ok ? r.files.map((/** @type {any} */ x) => x.path) : [] };
}
/** The shots the agent has just given to ComfyQ, because the person asked for it: their first picture is in line. @param {any} app @param {any} m the agent's reply @param {string[]|null} had */
async function given(app, m, had) {
  const now = had && await listOf(app, m.threadId); if (!had || !now || !wantsComfyq([...await app.repo.getPath(m.threadId, m.parentId), m])) return;
  const ids = now.film.shots.filter((/** @type {any} */ s) => s.maker === 'comfyq' && !cardOf(s) && !had.includes(s.id) && !keptPicture(s, now.paths)).map((/** @type {any} */ s) => s.id);
  if (ids.length) toBook.set(m.threadId, [...(toBook.get(m.threadId) || []).filter((x) => !ids.includes(x)), ...ids]);
}
/** Whether the farm has a ComfyQ. @param {any} app */
const farmComfyq = (app) => { const c = app.farm && app.farm.get ? app.farm.get() : null; return !!(c && c.comfyq && c.comfyq.models > 0); };
/** The ready-made cards of ComfyQ, named to the agent only when the person's own words name ComfyQ. It may give a shot to one; it never books. A ComfyQ that is slow to answer does not hold the message. @param {any} app @param {any} m the reply that begins @param {string[]} also */
async function tellCards(app, m, also) {
  const its = shots || shotsDoor(); if (!its || !farmComfyq(app) || !await filmOf(app, m.threadId) || !wantsComfyq([...await app.repo.getPath(m.threadId, m.parentId), m])) return;
  const r = await Promise.race([its.cards(), new Promise((k) => setTimeout(k, 4000, null))]); const words = r && r.ok ? cardsLine((r.cards && r.cards.made) || []) : ''; if (words) also.push(words);
}
/** The tables of the film, as their columns, and how a chart of one is written: never a row. @param {any} app @param {any} m the reply that begins @param {string[]} also */
async function tellTables(app, m, also) { const of = await filmOf(app, m.threadId); const words = of ? aboutTables(await tablesOf(of)) : ''; if (words) also.push(words); }
/** That a picture or a clip of the film can carry words, when it has one; not beside a request of the panel, which is for its shots alone. @param {any} app @param {any} m the reply that begins @param {string[]} also */
async function tellOver(app, m, also) { const l = guards.has(m.threadId) ? null : await onlyList(app, await filmOf(app, m.threadId)); const words = l ? aboutOver(l) : ''; if (words) also.push(words); }
/** @param {any} app @param {string} threadId */
async function unknownScenes(app, threadId) {
  const of = await filmOf(app, threadId); if (!of) return null;
  const r = await app.projects.listFiles(of); const out = new Set();
  for (const s of scenesOf(r && r.ok ? r.files.map((/** @type {any} */ f) => f.path) : [])) { const f = await app.projects.read(of, `shots/${s}/scene.py`); if (!f || !f.ok || await app.repo.kvGet(sceneKey(of, s), null) !== f.text) out.add(s); }
  return out;
}
/** What the agent has just written for Blender is allowed, and in line when the film was begun here. @param {any} app @param {string} threadId @param {string[]} scenes @param {Set<string>|null} strange @param {Map<string, number>} [tries] */
async function written(app, threadId, scenes, strange, tries) {
  const of = await filmOf(app, threadId); if (!of || !strange) return;
  const line = inLine.get(of) || new Map(); inLine.set(of, line); const here = await app.repo.kvGet(hereKey(of), false);
  for (const s of scenes) { if (strange.has(s)) continue; const f = await app.projects.read(of, `shots/${s}/scene.py`); if (!f || !f.ok || !onlyDraws(f.text)) continue; await app.repo.kvSet(sceneKey(of, s), f.text); if (here) line.set(s, { n: (tries && tries.get(s)) || 0, asked: false }); }
}

/** The other files of the film, as they were before the turn; of the list, the charts it was asked for stay as it wrote them. @param {any} app @param {{projectId: string, files: Map<string, string>, ids: string[]}} g @param {string} id its chat */
async function putBack(app, g, id) {
  const moved = [];
  for (const [rel, old] of g.files) {
    const r = await app.projects.read(g.projectId, rel); const was = rel === 'film.json' && r && r.ok ? chartsKept(old, r.text, g.ids) : old;
    if (r && r.ok && r.text === was) continue;
    const w = await app.projects.write(g.projectId, rel, was);
    const now = was !== old && readFilm(r.text); if (w && w.ok && !(now && now.ok && filmText(now.film) === was)) moved.push(rel);      // only written otherwise: nothing was put back
  }
  if (!moved.length) return;
  backNote.set(g.projectId, t('film.putBack', { files: moved.join(', ') })); backs.set(id, moved);
  const door = getDoor();
  if (door) await door.commit(g.projectId, `Put back: ${moved.join(', ')}`);
}

/** The notes of the shots the agent has just drawn again are followed: each goes among the shot's changes, and its picture out of the folder. The others stay, for the next press. @param {any} app @param {{projectId: string, notes?: any[]}} g @param {string[]} files */
async function follow(app, g, files) {
  const at = files.map((f) => f.replace(/\\/g, '/')); const done = (g.notes || []).filter((n) => at.some((f) => f.endsWith(n.source))); if (!done.length) return;
  const f = await app.projects.read(g.projectId, 'film.json'); const got = f && f.ok ? readFilm(f.text) : null; if (!got || !got.ok) return;
  const w = await app.projects.write(g.projectId, 'film.json', filmText(followed(got.film, done))); if (!w || !w.ok) return;
  for (const n of done) if (n.picture) await app.projects.remove(g.projectId, n.picture);
  const door = getDoor(); if (door) await door.commit(g.projectId, 'film.json');
}

// ---- the words a person typed on the pictures, through the agent's turns (projects/film-words.mjs) -------------------------------------
/** The shots of a chat's film that have such words; null when the chat has no film. @param {any} app @param {string} threadId @returns {Promise<any[]|null>} */
async function withTyped(app, threadId) { const l = await onlyList(app, await filmOf(app, threadId)); return l && l.shots.filter((/** @type {any} */ s) => typedOf(s).length); }
/** @param {any} app @param {string} of */
async function onlyList(app, of) { const f = of && await app.projects.read(of, 'film.json'); const got = f && f.ok ? readFilm(f.text) : null; return got && got.ok ? got.film : null; }
/** Once the agent has finished: a word of theirs that it wrote over has its place again, in a version of its own of the film's History; one whose place is not known any more is said under the film. @param {any} app @param {any} m the agent's reply @param {any[]|null} typed as the turn began @param {any} g what the panel asked, if it did */
async function keepWords(app, m, typed, g) {
  if (!typed) return; const of = await filmOf(app, m.threadId); if (!g) backNote.delete(of);      // said of the turn before
  const was = typed.length ? await onlyList(app, of) : null; if (!was) return;
  const asked = g ? [g.change || '', ...(g.notes || []).map((/** @type {any} */ n) => n.what)] : [...(await app.repo.getPath(m.threadId, m.parentId)).slice(-1).filter((/** @type {any} */ x) => x.role === 'user').map((/** @type {any} */ x) => ownWords(x.content)), ...(m.told || []).map((/** @type {any} */ x) => String(x.text || ''))];
  let now = was; const back = []; const gone = []; const files = [];
  for (const { id, typed: had } of typed.map((s) => ({ id: s.id, typed: typedOf(s) }))) {
    const s = now.shots.find((/** @type {any} */ x) => x.id === id); if (!s) continue; const rel = programOf(s); const r = rel && await app.projects.read(of, rel); let keep = had;
    if (r && r.ok) {
      const k = keepTyped(r.text, had, asked.join('\n')); const w = k.src === r.text ? { ok: true } : await app.projects.write(of, rel, k.src); if (!w || !w.ok) continue;
      keep = k.typed; back.push(...k.back); gone.push(...k.gone); if (k.src !== r.text) files.push(rel);
    }
    if (JSON.stringify(typedOf(s)) !== JSON.stringify(keep)) now = setShot(now, id, /** @type {any} */ ({ typed: keep.length ? keep : undefined }));
  }
  if (now !== was) { const w = await app.projects.write(of, 'film.json', filmText(now)); if (w && w.ok) files.push('film.json'); }
  const door = getDoor(); if (files.length && door) await door.commit(of, `${back.length ? 'Put back the words typed by hand' : 'Words typed by hand'}: ${files.join(', ')}`);
  const words = (/** @type {string[]} */ l) => l.map((x) => `“${x.replace(/\s+/g, ' ').trim().slice(0, 60)}”`).join(', ');
  const say = [g ? backNote.get(of) : '', back.length ? t('film.wordsBack', { words: words(back) }) : '', gone.length ? t('film.wordsGone', { words: words(gone) }) : ''].filter(Boolean); if (say.length) backNote.set(of, say.join(' '));
}

/** What the person set, when the agent wrote the list again without it, wherever they are by now: their charts, the forms of the cards, their notes (withHands), and their own colours. It took another palette of the same style: that is what it was asked, and the colours go. @param {any} app @param {any} m the agent's reply @param {{film: any, paths: string[]}|null} was as the turn began */
async function keepOwn(app, m, was) {
  const l = was && await listOf(app, m.threadId); if (!was || !l) return; const of = await filmOf(app, m.threadId); const had = was.film; const own = ownColours(had);
  let now = withHands(l.film, l.paths, had, was.paths); if (own && !ownColours(now) && (now.style !== had.style || now.palette === had.palette)) now = { ...now, colors: own };
  if (now === l.film) return; const w = await app.projects.write(of, 'film.json', filmText(now)); const door = getDoor(); if (w && w.ok && door) await door.commit(of, 'film.json');
}

/** @param {HTMLElement} host @param {any} app */
function createPanel(host, app) {
  const doc = host.ownerDocument || document;
  const win = /** @type {Window} */ (doc.defaultView);
  const door = getDoor();
  if (!hand) { hand = handDoor(); if (hand) hand.onEvent((/** @type {any} */ m) => { for (const f of handHears) f(m); }); }
  if (!shots) { shots = shotsDoor(); if (shots) shots.onEvent((/** @type {any} */ m) => { for (const f of shotsHear) f(m); }); }
  /** @param {string} tag @param {string} [cls] @param {string} [text] @returns {any} */
  const make = (tag, cls, text) => { const e = doc.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
  /** @param {string} label @param {string} cls @param {() => void} fn @param {string} [tip] @returns {HTMLButtonElement} */
  const button = (label, cls, fn, tip) => { const b = make('button', `chat-proj-btn ${cls}`, label); b.type = 'button'; if (tip) b.title = tip; b.addEventListener('click', fn); return b; };
  /** @param {string} label @param {Array<[string, string]>} options @param {string} cls @returns {HTMLSelectElement} */
  const choice = (label, options, cls) => { const s = make('select', `film-select ${cls}`); s.setAttribute('aria-label', label); s.append(...options.map(([v, words]) => { const o = make('option', '', words); o.value = v; return o; })); return s; };

  let projectId = ''; let serveUrl = ''; let epoch = 0; let visible = false; let busy = false; /** The requests that left: one that leaves while the reply before it is being read keeps the panel at work. */ let turns = 0; /** The one whose reply has ended: its list is being read, and the farm's tick has nothing to do there. */ let over = -1; let picked = '';
  /** @type {any} */ let film = null; let filmWhy = '';
  /** @type {any} */ let thread = null;
  /** @type {string[]} */ let paths = [];
  /** @type {HTMLIFrameElement|null} */ let frame = null; let reloads = 0; let mountedAt = 0;
  /** What the page said: its shots by id, and what it found. @type {Map<string, any>} */ let said = new Map();
  /** @type {string[]} */ let faults = []; let checked = false; /** The film's page waits for the computer's 3D (lol-shapes.mjs ▸ rests): it is not checked, and nothing is asked of the agent. */ let rests = false;
  /** @type {Map<string, string>} */ const pictures = new Map();
  /** The fields of the picked shot, written down. @type {any} */ let kept = null;
  /** @type {Map<string, {li: HTMLElement, img: HTMLImageElement, state: HTMLElement, why: HTMLElement, keep: any}>} */ let rows = new Map();

  const root = make('div', 'film');
  host.replaceChildren(root);
  let noAgent = false;
  const agent = installRow(doc, door, (missing) => { noAgent = missing; go.textContent = missing ? t('film.makeInstall') : t('film.make'); go.title = missing ? t('film.tipInstall') : t('film.tipMake'); });

  /** The tables a person gives to the film, and the offer to make one of the lines pasted in a field (ui/film-tables.mjs). */ const filmTables = createTables(app, doc, () => projectId, () => { chartTables(); if (shots) void seeTables(); });

  // ---- the start ------------------------------------------------------------------------------------------------------------
  const home = make('div', 'film-home');
  const form = make('form', 'film-new');
  /** A box as tall as what is in it (film.css), and the line under it that says when that is more than it takes: nothing is cut off, and nothing too long is sent. Nor the lines of a table, before the person has said what to do with them.
   *  @param {string} cls @param {number} most @returns {{box: any, note: HTMLElement, fits: () => boolean}} */
  const roomy = (cls, most) => {
    const box = make('textarea', cls); const note = make('p', 'chat-proj-note film-long'); note.hidden = true; note.setAttribute('role', 'status'); const offer = filmTables.offer(box, note);
    const fits = () => { const n = box.value.trim().length; note.hidden = n <= most; note.textContent = n > most ? t('film.tooLong', { n: n.toLocaleString('en'), most: most.toLocaleString('en') }) : ''; return !offer.holds() && n <= most; };
    box.addEventListener('input', fits); return { box, note, fits };
  };
  const { box: about, note: aboutLong, fits: aboutFits } = roomy('film-about', MOST.about); about.placeholder = t('film.aboutPlaceholder'); about.setAttribute('aria-label', t('film.aboutLabel'));
  const ideas = make('p', 'film-ideas chat-proj-note', t('film.ideas'));
  ideas.append(...Object.keys(IDEAS).map((k) => { const words = t(/** @type {any} */ (IDEAS[k])); return button(words, 'film-idea', () => { about.value = words; aboutFits(); about.focus(); }); }));
  let { style, format } = begun; about.value = begun.about;
  const colours = choice(t('film.colours'), [], 'film-colours');
  const paintColours = (/** @type {HTMLSelectElement} */ s, /** @type {string} */ of, /** @type {string} */ now) => { s.replaceChildren(...[...(/** @type {any} */ (STYLES)[of] || []).map((/** @type {string} */ p) => [p, t(/** @type {any} */ (PALETTE_NAME[p]))]), ...ownLines(now === OWN)].map(([v, words]) => { const o = make('option', '', words); o.value = v; return o; })); if (now) s.value = now; };
  // Your colours…, for a film to make: its list has them from the start. The palette it had is what Cancel goes back to.
  let paletteThen = begun.palette; const newOwn = coloursForm(doc, app, { style: () => style, left: () => { paintColours(colours, style, paletteThen); colours.focus(); } });
  colours.addEventListener('change', async () => { if (colours.value !== EDIT) { if (colours.value !== OWN) { newOwn.close(); paletteThen = colours.value; paintColours(colours, style, paletteThen); } return; } const from = await fiveOf(style, paletteThen); paintColours(colours, style, OWN); void newOwn.show(from); });
  /** Buttons of which one is pressed. @param {string} label @param {string[]} ids @param {(id: string) => any[]} inside @param {(id: string) => void} pick @param {string} now @param {string} cls */
  const group = (label, ids, inside, pick, now, cls) => {
    const g = make('div', cls); g.setAttribute('role', 'group'); g.setAttribute('aria-label', label);
    const all = ids.map((id) => { const b = make('button', 'film-pick'); b.type = 'button'; b.dataset.id = id; b.append(...inside(id)); b.setAttribute('aria-pressed', String(id === now)); b.addEventListener('click', () => { for (const x of all) x.setAttribute('aria-pressed', String(x === b)); pick(id); }); return b; });
    g.append(...all); return g;
  };
  const styles = group(t('film.style'), Object.keys(STYLES), (id) => { const img = make('img'); img.src = new URL(`../../assets/motion/${id}.webp`, import.meta.url).href; img.alt = ''; return [img, make('span', '', t(/** @type {any} */ (STYLE_NAME[id])))]; }, (id) => { style = id; paletteThen = ''; paintColours(colours, id, newOwn.open ? OWN : ''); if (newOwn.open) newOwn.tell(); }, style, 'film-styles');
  const formats = group(t('film.format'), Object.keys(FORMATS), (id) => [make('span', `film-shape is-${id}`), make('span', '', t(/** @type {any} */ (FORMAT_NAME[id])))], (id) => { format = id; }, format, 'film-formats');
  const length = choice(t('film.length'), LENGTHS.map((n) => [String(n), t('film.seconds', { n })]), 'film-length'); length.value = begun.length;
  paintColours(colours, style, begun.own ? OWN : begun.palette); if (begun.own) newOwn.again(begun.own);
  const go = make('button', 'btn-accent film-make', t('film.make')); go.type = 'submit'; go.title = t('film.tipMake');
  const line = make('div', 'film-line');
  const field = (/** @type {string} */ words, /** @type {HTMLElement[]} */ ...el) => { const l = make('label', 'film-field'); l.append(make('span', '', words), ...el); return l; };
  line.append(formats, field(t('film.colours'), colours), field(t('film.length'), length), go);
  const homeNote = make('p', 'chat-proj-note film-note'); homeNote.setAttribute('role', 'status');
  form.append(make('h2', 'film-title', t('film.homeTitle')), make('p', 'chat-proj-note', t('film.homeBody')), about, aboutLong, ideas, filmTables.el, styles, line, newOwn.el, homeNote);
  const mineTitle = make('h3', 'film-mine-title', t('film.films')); const mine = make('div', 'film-mine');
  // The ready-made films, between the form and the person's own films (ui/film-ready.mjs).
  const ready = readyRow({ app, door, doc, lang: () => filmLanguage(win), here: (id) => app.repo.kvSet(hereKey(id), true), open: (id, name) => openFilm(id, name), say: (words) => { homeNote.textContent = words; } });
  home.append(form, ready, mineTitle, mine);

  // ---- a film ---------------------------------------------------------------------------------------------------------------
  const main = make('div', 'film-main');
  const bar = make('div', 'film-bar');
  const nameEl = make('strong', 'film-name'); const count = make('span', 'chat-proj-note film-count');
  const styleSel = choice(t('film.style'), Object.keys(STYLES).map((id) => [id, t(/** @type {any} */ (STYLE_NAME[id]))]), 'film-style-now'); styleSel.title = t('film.tipStyle');
  const colourSel = choice(t('film.colours'), [], 'film-colour-now'); colourSel.title = t('film.tipStyle');
  const letterSel = choice(t('film.letters'), [['', t('film.letters_own')]], 'film-letters-now'); letterSel.title = t('film.tipLetters');
  for (const [kind, faces] of Object.entries(TYPEFACES)) { const group = make('optgroup'); group.label = t(/** @type {any} */ (KIND_NAME[kind])); for (const [id, name] of Object.entries(faces)) { const o = make('option', '', name); o.value = id; group.append(o); } letterSel.append(group); }
  bar.append(button(t('film.other'), 'film-back', () => { void toHome(); }, t('film.tipOther')), nameEl, count, styleSel, colourSel, letterSel, button(t('film.folder'), 'film-folder', () => { if (projectId) void app.projects.reveal(projectId); }, t('film.tipFolder')));
  const list = make('ol', 'film-list');
  const rest = button('', 'film-rest', () => { if (film) void ask(atOnce(film, toDraw(film, paths))); });
  const add = button(t('film.add'), 'film-add', () => { void addOne(); });
  const fix = button('', 'film-fix btn-accent', () => { if (film) void ask(atOnce(film, notedIn(film))); }, t('film.tipFix')); const blind = make('p', 'chat-proj-note film-blind', t('film.noteBlind'));
  const side = make('div', 'film-side'); const foot = make('div', 'film-foot'); foot.append(rest, fix, add, blind); rest.hidden = fix.hidden = blind.hidden = true;      // until there is a list: they have no words yet
  const note = make('p', 'chat-proj-note film-note'); note.setAttribute('role', 'status');
  const stopLook = button(t('film.lookStop'), 'film-look-stop', () => { if (thread) owed.delete(thread.id); endLook(); }, t('film.tipLookStop')); stopLook.hidden = true;
  side.append(list, foot);
  const stage = make('div', 'film-stage'); const frameBox = make('div', 'film-frame'); const noteRow = make('div', 'film-note-row');
  const annotate = button(t('film.annotate'), 'film-annotate', () => { void stop(0); }, t('film.tipAnnotate'));
  const noteBox = make('div', 'film-noting'); noteBox.hidden = true; const both = make('div', 'film-screen'); both.append(frameBox, noteBox);
  noteRow.append(note, stopLook, annotate); stage.append(both, noteRow);
  const body = make('div', 'film-body'); body.append(side, stage);
  // Your colours…, for the film on screen: drawn again at once, and nothing asked of the agent.
  const inOwn = coloursForm(doc, app, { style: () => (film && film.style) || 'affiche', use: async (five) => !!film && await save({ ...film, colors: five }, true), left: () => { if (film) paint(); colourSel.focus(); } });
  main.append(bar, inOwn.el, body);
  root.append(home, main);

  // ---- the films --------------------------------------------------------------------------------------------------------------
  async function paintHome() {
    const at = epoch;
    void agent.check();
    if (!door) homeNote.textContent = t('film.noApp');
    const r = app.projects ? await app.projects.list() : null;
    const films = (r && r.ok ? r.projects : []).filter((/** @type {any} */ p) => p.kind === 'film' && !p.hidden).sort((/** @type {any} */ a, /** @type {any} */ b) => b.updatedAt - a.updatedAt);
    const cards = await Promise.all(films.map(async (/** @type {any} */ p) => {
      const b = button('', 'film-card', () => { void openFilm(p.id, p.name); });
      const src = await app.repo.kvGet(cover(p.id), null);
      if (typeof src === 'string' && src.startsWith('data:image/')) { const img = make('img'); img.src = src; img.alt = ''; b.append(img); } else b.append(make('span', 'film-nocover'));
      b.append(make('span', 'film-card-name', p.name));
      return b;
    }));
    if (at !== epoch) return;
    mine.replaceChildren(...cards); mineTitle.hidden = !cards.length;
  }
  async function toHome() { await app.controller.selectThread(null); if (app.work) app.work.open('film'); }

  /** The film's own chat, or a new one bound to it. @param {string} id @param {string} [name] */
  async function openFilm(id, name) {
    const its = (await app.repo.listThreads()).filter((/** @type {any} */ x) => x.studio && x.studio.projectId === id);
    const th = its.find((/** @type {any} */ x) => x.headId) || its[0];      // New chat, pressed in LOL Vibe while the film's chat is there, leaves an empty one of the same project
    if (th) { await app.controller.selectThread(th.id); app.work.open('film'); return th; }
    const fresh = app.controller.newThread(name ? { title: name, titleSource: 'user' } : {});
    app.work.open('film'); app.work.setStudio({ projectId: id });
    // A film's chat starts on a model that is good at edits, when the farm has one (as the Project panel does).
    const caps = app.farm && app.farm.get ? app.farm.get() : null; const now = (app.picker && app.picker.value && app.picker.value()) || (caps && caps.defaultModel) || '';
    const next = caps ? pickEditor(now, caps.models || [], false) : now;
    if (next && next !== now && app.picker && app.picker.set) app.picker.set(next, { byUser: true });
    return fresh;
  }

  form.addEventListener('submit', async (/** @type {Event} */ ev) => {
    ev.preventDefault();
    const words = about.value.trim();
    if (!words || !aboutFits()) { about.focus(); return; }
    const colors = newOwn.open ? newOwn.value() : null; if (newOwn.open && !colors) return;
    if (!app.projects || !door) { homeNote.textContent = t('film.noApp'); return; }
    if (app.controller.isStreaming()) { homeNote.textContent = t('film.elsewhere'); return; }      // said before the download, and looked at again after it
    go.disabled = true; homeNote.textContent = '';
    // No agent on this computer yet: this button says so, the download shows beside it, then the film goes on (owner, 2026-12-31).
    if (await agent.check() && !(await agent.run())) { go.disabled = false; return; }
    if (home.hidden || app.controller.isStreaming()) { homeNote.textContent = home.hidden ? '' : t('film.elsewhere'); go.disabled = false; return; }
    try {
      const name = titleFrom(words) || t('film.label');
      const made = await app.projects.create({ name, kind: 'film' });
      if (!made || !made.ok) throw new Error((made && made.message) || '?');
      const id = made.project.id; const settled = await filmTables.settle(id); await app.repo.kvSet(hereKey(id), true); const lang = filmLanguage(win);
      // Their words whole, for them and for an agent that starts again: its recap has the beginning only (agent.mjs buildRecap).
      const list = newFilm({ lang, format, style, palette: colors ? paletteThen : colours.value, colors });
      const files = new Map([['index.html', indexHtml(lang)], ['subject.md', `${words}\n`]]);
      for (const [rel, text] of [...files, ['film.json', filmText(list)]]) { const w = await app.projects.write(id, rel, text); if (!w || !w.ok) throw new Error((w && w.message) || rel); }
      settled(); Object.assign(begun, { about: '', own: null }); newOwn.close(); paintColours(colours, style, list.palette); about.value = '';
      asking += 1; try { const th = await openFilm(id, name); leave(th.id, askFilm(words, Number(length.value), list), { projectId: id, files, ids: [] }); } finally { asking -= 1; }
    } catch (e) { homeNote.textContent = t('film.failed', { why: String(/** @type {any} */ (e).message || e).replace(/\.+$/, '') }); }
    go.disabled = false;
  });

  // ---- the list ----------------------------------------------------------------------------------------------------------------
  const total = () => film.shots.reduce((/** @type {number} */ n, /** @type {any} */ s) => n + (Number(s.seconds) || 0), 0);
  function paint() {
    home.hidden = !!projectId; main.hidden = !projectId;
    if (projectId && filmTables.el.parentNode !== side) side.append(filmTables.el); else if (!projectId && filmTables.el.parentNode !== form) form.insertBefore(filmTables.el, styles);      // only when it is elsewhere: put again at the same place, a press under way is lost
    if (projectId) main.prepend(agent.el); else form.insertBefore(agent.el, homeNote);      // where the person looks: beside Make the film, or over the film
    if (app.root) app.root.classList.toggle('is-film-start', !projectId);      // no film: no chat beside it either (css/film.css)
    if (!projectId) return;
    nameEl.textContent = nameEl.title = (film && film.title) || projectName;
    count.textContent = film && film.shots.length ? t('film.shots', { n: film.shots.length, s: Math.round(total() * 10) / 10 }) : '';
    if (film) { styleSel.value = film.style in STYLES ? film.style : 'affiche'; paintColours(colourSel, styleSel.value, ownColours(film) ? OWN : film.palette); letterSel.value = LETTERS.includes(film.letters) ? film.letters : ''; }
    for (const el of [styleSel, colourSel, letterSel, add, rest, inOwn.go]) /** @type {any} */ (el).disabled = busy || !film;
    if (!film) { list.replaceChildren(); rows = new Map(); say(filmWhy); return; }
    rows = new Map();
    list.replaceChildren(...film.shots.map(shotRow));
    if (!film.shots.length) list.append(make('li', 'chat-proj-note film-none', t('film.shotsNone')));
    paintStates();
  }
  let projectName = '';
  const say = (/** @type {string} */ words) => { note.textContent = words; };

  /** @param {any} s @param {number} i */
  function shotRow(s, i) {
    const li = make('li', 'film-shot'); li.classList.toggle('is-picked', s.id === picked);
    const head = button('', 'film-shot-head', () => { pick(s.id); });
    head.setAttribute('aria-expanded', String(s.id === picked));
    const img = make('img', 'film-thumb'); img.alt = ''; img.style.aspectRatio = `${Number(film.width) || 16} / ${Number(film.height) || 9}`; const have = pictures.get(s.id); if (have) img.src = have;
    const words = make('span', 'film-shot-words'); const state = make('span', 'film-state');
    const small = make('span', 'film-shot-small'); small.append(make('span', '', t('film.seconds', { n: Number(s.seconds) || 0 })), state);
    words.append(make('span', 'film-shot-name', `${i + 1}. ${s.name || s.id}`), small);
    head.append(img, words); li.append(head);
    const why = make('p', 'film-why'); why.hidden = true; const notes = notesOf(s).length ? [notesUnder(s, notesOf(s))] : [];
    if (s.id === picked) li.append(...notes, editor(s, i), why); else li.append(make('p', 'film-ask-line', s.ask || ''), why, ...notes);
    rows.set(s.id, { li, img, state, why, keep: s.id === picked ? kept : null });
    return li;
  }

  /** The picked shot's fields. Each one is saved when it is left. @param {any} s @param {number} i */
  function editor(s, i) {
    const box = make('div', 'film-edit');
    const name = make('input', 'film-in'); name.value = s.name || ''; name.maxLength = 60;
    const secs = make('input', 'film-in film-secs'); secs.type = 'number'; secs.min = '0.5'; secs.max = '60'; secs.step = '0.5'; secs.value = String(Number(s.seconds) || 3);
    const { box: what, note: whatLong, fits: whatFits } = roomy('film-in film-ask', MOST.shot); what.value = s.ask || '';
    const { box: change, note: changeLong, fits: changeFits } = roomy('film-in film-change', MOST.shot); change.placeholder = t('film.changePlaceholder');
    const own = isChart(s); const there = paths.includes(sourceOf(s)); const brought = !!s.file && !s.maker; const theirs = s.maker === 'comfyq'; const blend = s.maker === 'blender';
    const by = choice(t('film.maker'), ['', ...MAKERS, 'chart'].filter((m) => (m === 'chart' ? own || heads.some(firstChart) : m === 'comfyq' ? theirs || (shots && hasComfyq()) : m === 'blender' ? blend || (bl.on && bl.here) : true)).map((m) => [m, t(/** @type {any} */ (MAKER_NAME[m]))]), 'film-in film-maker'); by.value = own ? 'chart' : MAKERS.includes(s.maker) ? s.maker : ''; const made = by.value; by.title = t('film.tipMaker');
    const now = () => ({ name: name.value.trim() || s.name || s.id, ask: what.value.trim(), seconds: Math.min(60, Math.max(0.5, Number(secs.value) || 3)), maker: brought ? s.maker : by.value === 'chart' ? undefined : by.value || undefined, ...(what.value.trim() !== (s.ask || '') ? { byHand: true } : {}) });      // a sentence they wrote again is theirs, and not the agent's any more (film.mjs ▸ wroteFor)
    /** To ComfyQ, on the last thing it made for this shot; or away from it, or from Blender: their files stay in the folder. A shot.mp4 found there is not taken for Blender's: it may be the one EffectCraft was given. */
    const moved = () => (brought || by.value === made ? {} : { blender: undefined, chart: by.value === 'chart' ? firstChart(heads.find(firstChart)) : undefined, ...(by.value === 'comfyq' ? showTake(s, (takesOf(paths, s.id).pop() || { file: '' }).file) : { file: undefined }) });
    const keep = () => { if (!whatFits()) return Promise.resolve(false); const m = moved(); const n = { ...now(), ...m }; const other = Object.keys(m).length > 0; if (n.name === s.name && n.ask === (s.ask || '') && n.seconds === s.seconds && !other) return Promise.resolve(true); const longer = n.seconds !== s.seconds; Object.assign(s, n); return save(setShot(film, s.id, n), longer || other, !other); };
    kept = keep; for (const el of [name, secs, what, by]) el.addEventListener('change', () => { void keep().then(() => { if (cardOf(s) && picked === s.id) again(s.id); }); });
    const redo = button(notesOf(s).length ? t('film.fix1') : there ? t('film.redo') : t('film.makeShot'), 'film-redo', () => { if (!changeFits()) { change.focus(); return; } const words = change.value.trim(); void keep().then((ok) => { if (ok) void ask([s.id], words); }); }, there ? t('film.tipRedo') : '');
    if (own) redo.title = t('film.tipRedoChart'); redo.classList.add('btn-accent'); redo.hidden = brought || theirs;
    const early = button('↑', 'film-up', () => { void save(moveShot(film, s.id, -1), true); }, t('film.up')); early.setAttribute('aria-label', t('film.up')); early.disabled = i === 0;
    const late = button('↓', 'film-down', () => { void save(moveShot(film, s.id, 1), true); }, t('film.down')); late.setAttribute('aria-label', t('film.down')); late.disabled = i === film.shots.length - 1;
    const drop = button(t('film.drop'), 'film-drop', () => { void app.dialogs.confirm({ title: t('film.dropTitle', { name: s.name || s.id }), body: t('film.dropBody'), ok: t('film.dropOk') }).then((/** @type {boolean} */ yes) => { if (yes) { picked = ''; void save(dropShot(film, s.id), true); } }); });
    const two = make('div', 'film-two'); two.append(field(t('film.name'), name), field(t('film.secondsLabel'), secs));
    const acts = make('div', 'film-acts'); acts.append(redo, early, late, drop);
    const changeField = field(t('film.change'), change, changeLong); changeField.hidden = !there || brought || theirs;
    const { box: since, note: sinceLong, fits: sinceFits } = roomy('film-in film-changes', MOST.shot); since.value = changesOf(s).join('\n'); since.title = t('film.tipChanges');
    since.addEventListener('change', () => { if (!sinceFits()) return; const now = film.shots.find((/** @type {any} */ x) => x.id === s.id); if (now) void save(setShot(film, s.id, /** @type {any} */ (keepChanges(since.value.split('\n')))), false, true); });
    const sinceField = field(t('film.changes'), since, sinceLong); sinceField.hidden = !since.value || brought;
    const byField = field(t('film.maker'), by); byField.hidden = brought;
    box.append(two, field(t('film.ask'), what, whatLong), wordsBox(s), byField, sinceField, changeField, ...(theirs ? [byComfyq(s, keep)] : blend ? [byBlender(s)] : []), acts); if (own) byField.after(chartBox(s));
    if (hand && !own && (blend ? !!s.file : there)) box.append(byHand(s));
    if (busy) for (const el of box.querySelectorAll('input,textarea,select,button')) /** @type {any} */ (el).disabled = !el.classList.contains('film-cq-stop');
    return box;
  }

  // ---- the words of a shot, in fields (MOTION_IDEAS_PLAN step 1): a change is one text of its program, at its place, and the film is loaded again. Nothing is asked of the agent -------
  /** What the program of each drawn shot shows, read each time the film is loaded; null: no program. @type {Map<string, {words: any[], more: number}|null>} */ let texts = new Map(); let reads = 0;
  /** The shots whose words were changed by hand since a person last asked the agent for something: what the check finds there now is said to the person, and is not sent to the agent by itself, nor after a correction of another shot. @type {Set<string>} */ const byHandNow = new Set();
  /** The shot the film stops on once it is loaded again. */ let stopOn = '';
  /** What is on screen and in nothing they wrote: under the film, for them alone. */ const unsaid = make('p', 'chat-proj-note film-unsaid'); unsaid.hidden = true; stage.append(unsaid);
  /** Where most words are whole: they come first, and some leave before the end. @param {string} id */
  const showWords = (id) => { const s = said.get(id); if (s && frame) servedTalk(frame).say({ lolMotion: { go: s.start + s.seconds * 0.75 } }); };
  async function seeWords() {
    if (!film || busy) return; reads += 1; const mine = reads; const of = projectId; const list_ = film; const files = paths;
    const got = await Promise.all(list_.shots.map(async (/** @type {any} */ s) => { const rel = programOf(s); const r = rel && files.includes(rel) ? await app.projects.read(of, rel) : null; return /** @type {[string, any]} */ ([s.id, r && r.ok ? wordsIn(r.text) || { words: [], more: 1 } : null]); }));
    const subject = files.includes('subject.md') ? await app.projects.read(of, 'subject.md') : null; const wrote = wroteFor(list_, files, (subject && subject.ok && subject.text) || '', thread ? await app.repo.getPath(thread.id) : []);
    if (mine !== reads || of !== projectId || busy) return;
    texts = new Map(got); againWords();
    const l = wrote ? invented(list_.shots.map((/** @type {any} */ s) => ({ id: s.id, words: isChart(s) || takesWords(s) ? /** @type {any} */ ([{ text: isChart(s) ? titleWords(s.chart) : wordsOver(s) }]) : (texts.get(s.id) || { words: [] }).words, typed: typedNow(s) })), wrote) : [];
    unsaid.replaceChildren(make('span', '', t('film.unsaid')), ...l.slice(0, 8).map((x) => button(t('film.unsaidOne', { what: x.what, n: x.n }), 'film-unsaid-one', () => { if (picked !== x.id) pick(x.id); showWords(x.id); const row = rows.get(x.id); const el = row && row.li.querySelectorAll('.film-word')[x.i]; if (el) /** @type {any} */ (el).focus(); }, t('film.tipUnsaid')))); unsaid.hidden = !l.length;
  }
  /** Those fields again, and only them: what a person is writing stays. */
  function againWords() {
    const row = rows.get(picked); const old = row && row.li.querySelector('.film-words'); const s = film && film.shots.find((/** @type {any} */ x) => x.id === picked); if (!old || !s) return;
    const now = texts.get(picked); const a = doc.activeElement; const all = /** @type {any[]} */ ([...old.querySelectorAll('.film-word')]); if (takesWords(s) && all.includes(a)) return;
    if (now && all.includes(a) && all.length === now.words.length) all.forEach((el, i) => { if (el !== a) el.value = now.words[i].text; }); else old.replaceWith(wordsBox(s));
  }
  /** @param {any} s */
  function wordsBox(s) {
    const box = make('div', 'film-words'); const now = texts.get(s.id); const tell = (/** @type {string} */ words) => box.append(make('p', 'chat-proj-note', words));
    if (takesWords(s)) {
      const { box: el, note: long, fits } = roomy('film-in film-word', MOST_OVER); el.rows = 1; el.value = wordsOver(s); el.placeholder = t('film.overPlaceholder'); el.title = t('film.tipWordsOver'); el.disabled = busy; el.setAttribute('aria-label', t('film.words'));
      el.addEventListener('change', () => { if (fits()) void typeOver(s.id, el.value.trim()); }); box.append(make('span', 'film-label', t('film.words')), el, long);
      if (s.maker === 'blender' ? paths.includes(sourceOf(s)) : !cardOf(s)) tell(s.maker === 'blender' ? t('film.wordsBlender') : t('film.wordsFile'));      // a card has its own words in its form
    }
    else if (now) {
      if (now.words.length) box.append(make('span', 'film-label', t('film.words')));
      now.words.forEach((w, i) => {
        const number = w.kind === 'number'; const { box: el, note: long, fits } = number ? { box: make('input', 'film-in film-word is-number'), note: make('p', 'chat-proj-note film-long'), fits: () => true } : roomy(`film-in film-word${w.kind === 'name' ? ' is-name' : ''}`, MOST_WORD);
        if (number) { el.inputMode = 'decimal'; long.hidden = true; long.setAttribute('role', 'status'); } else el.rows = 1;
        if (!number && oneLine(w)) el.addEventListener('keydown', (/** @type {KeyboardEvent} */ e) => { if (e.key === 'Enter' && !e.isComposing) { e.preventDefault(); el.blur(); } });
        el.value = w.text; el.title = t('film.tipWords'); el.disabled = busy; el.setAttribute('aria-label', t('film.wordOf', { n: i + 1 }));
        el.addEventListener('change', () => { if (fits()) void typeWord(s.id, i, el, long); }); box.append(el, long);
      });
      if (s.effect === true && now.words.length) tell(t('film.wordsEffect')); if (now.more) tell(now.words.length ? t('film.wordsMore') : t('film.wordsAway')); else if (!now.words.length) tell(t('film.wordsNone'));
    }
    box.hidden = !box.childElementCount; return box;
  }
  /** The words over a picture or a clip: a line of the list, and the film is loaded again. @param {string} id @param {string} words */
  async function typeOver(id, words) {
    const s = film && film.shots.find((/** @type {any} */ x) => x.id === id); if (!s || busy || words === wordsOver(s)) return;
    byHandNow.add(id); stopOn = id; backNote.delete(projectId); await save(setShot(film, id, /** @type {any} */ ({ words: words || undefined, wordsByHand: words ? true : undefined })), true, true);
  }
  /** @param {string} id @param {number} i @param {any} el its field @param {HTMLElement} why the line under it */
  async function typeWord(id, i, el, why) {
    const s = film && film.shots.find((/** @type {any} */ x) => x.id === id); const w = (texts.get(id) || { words: [] }).words[i]; if (!s || !w || busy) return;
    const of = projectId; const rel = programOf(s); const was = w.text; const now = asWord(w, el.value.trim()); const tell = (/** @type {string} */ words) => { why.textContent = words; why.hidden = !words; }; tell(now == null ? t('film.wordNumber') : '');
    if (now == null || now === was.trim()) return;
    let no = ''; const write = async () => {
      const r = await app.projects.read(of, rel); const next = r && r.ok ? withWord(r.text, i, was, now) : null; if (next == null) { no = t('film.wordMoved'); return { ok: false }; }
      const x = await app.projects.write(of, rel, next); if (x && x.ok) w.text = now; else no = t('film.wordNotKept', { why: String((x && x.message) || '?') }); return x;
    };
    byHandNow.add(id); stopOn = id; backNote.delete(of); if (await save(setShot(film, id, /** @type {any} */ (type(s, i, was, now))), true, true, { write, name: `Words on screen: ${rel}` })) return;
    stopOn = ''; if (projectId !== of) return; await seeWords();      // the fields are new ones: what is in the file, with the reason under it
    const row = rows.get(id); const line_ = row && /** @type {any} */ (row.li.querySelectorAll('.film-words .film-long')[i]); if (line_) { line_.textContent = no || t('film.wordNotKept', { why: 'film.json' }); line_.hidden = false; }
  }

  // ---- a chart of the person's table (MOTION_IDEAS_PLAN step 4): its menus and its title, each saved when it is changed; nothing is asked of the agent -------
  /** The film's tables, as their columns. @type {import('../projects/charts.mjs').Table[]} */ let heads = [];
  /** A table came, or went: the menus of the open shot know it at once, and the charts are drawn again. Only those parts of its fields: what a person is writing beside them is kept nowhere else. */
  function chartTables() {
    const l = filmTables.shown(); if (!projectId || !film || JSON.stringify(l) === JSON.stringify(heads)) return; heads = l;
    const row = rows.get(picked); const s = film.shots.find((/** @type {any} */ x) => x.id === picked); const old = row && row.li.querySelector('.film-chart'); if (old && s && isChart(s)) old.replaceWith(chartBox(s));
    const by = row && /** @type {HTMLSelectElement|null} */ (row.li.querySelector('.film-maker')); const its = by && by.querySelector('option[value="chart"]'); const has = isChart(s) || heads.some(firstChart);
    if (by && its && !has) its.remove(); else if (by && !its && has) by.append(new Option(t('film.maker_chart'), 'chart'));
    if (frame && film.shots.some(isChart)) mount();
  }
  /** @param {any} s */
  function chartBox(s) {
    const box = make('div', 'film-chart'); const c = s.chart; const table = heads.find((x) => x.id === c.table); const columns = table ? table.columns : [];
    const set = (/** @type {any} */ patch, /** @type {boolean} */ quiet) => { const now = film && film.shots.find((/** @type {any} */ x) => x.id === s.id); if (!now) return; stopOn = s.id; void save(setShot(film, s.id, /** @type {any} */ ({ chart: { ...now.chart, ...patch } })), true, quiet); };
    const menu = (/** @type {string} */ words, /** @type {string} */ cls, /** @type {Array<[string, string]>} */ options, /** @type {any} */ now, /** @type {(v: string) => any} */ patch, quiet = true) => {
      const all = options.some(([v]) => v === now) ? options : [.../** @type {Array<[string, string]>} */ ([[String(now || ''), String(now || '–')]]), ...options]; const el = choice(words, all, `film-in ${cls}`); el.value = String(now || ''); el.addEventListener('change', () => { set(patch(el.value), quiet); }); const f = field(words, el); box.append(f); return f; };
    if (!table || heads.length > 1) menu(t('film.chartTable'), 'film-chart-table', [...(table ? [] : /** @type {Array<[string, string]>} */ ([[c.table, t('film.chartAway', { id: c.table })]])), ...heads.filter(firstChart).map((x) => /** @type {[string, string]} */ ([x.id, x.name || x.id]))], c.table, (v) => { const first = firstChart(heads.find((x) => x.id === v)); return { table: v, names: first && first.names, values: first && first.values }; }, false);
    const show = () => { showField.hidden = kind() !== 'number'; }; const kind = () => (film.shots.find((/** @type {any} */ x) => x.id === s.id) || s).chart.kind;
    menu(t('film.chartKind'), 'film-chart-kind', KINDS.map((k) => [k, t(/** @type {any} */ (CHART_KIND[k]))]), c.kind, (v) => ({ kind: v })).addEventListener('change', show);
    const showField = menu(t('film.chartShow'), 'film-chart-show', SHOWS.map((k) => [k, t(/** @type {any} */ (CHART_SHOW[k]))]), c.show || 'max', (v) => ({ show: v }));
    menu(t('film.chartNames'), 'film-chart-names', columns.map((x) => [x.name, x.name]), c.names, (v) => ({ names: v }));
    menu(t('film.chartValues'), 'film-chart-values', columns.filter(holdsNumbers).map((x) => [x.name, x.name]), c.values, (v) => ({ values: v })); show();
    const title = make('input', 'film-in film-word film-chart-title'); title.value = c.title || ''; title.maxLength = 160; title.title = t('film.tipChartTitle'); title.addEventListener('change', () => { set({ title: title.value.trim() }, true); });
    const wide = field(t('film.chartTitle'), title, make('p', 'chat-proj-note', t('film.chartHint'))); wide.classList.add('is-wide'); box.append(wide); return box;
  }

  // ---- a shot made by ComfyQ (LOL_MOTION_PLAN step 6): a picture, then a clip that starts on it. Booked at a press here, but for the first picture the person asked the agent for -------
  const hasComfyq = () => farmComfyq(app);
  /** Whether the farm had it at its last word: a film may be open before the farm is found. */ let could = hasComfyq();
  /** A shot's job, as main says it, or what comes before it. @type {Map<string, any>} */ const jobs = new Map();
  /** What a picture and a clip cost now, by ComfyQ's own list. @type {{at: number, cards: any, why: string}} */ let costs = { at: 0, cards: null, why: '' };
  const COSTS_MS = 30000;
  async function price() {
    if (!shots || !hasComfyq() || app.now() - costs.at < COSTS_MS) return;
    costs = { ...costs, at: app.now() }; const had = JSON.stringify(madeNow());
    const r = await shots.cards(); costs = { at: app.now(), cards: r && r.ok ? r.cards : null, why: r && r.ok ? '' : String((r && r.message) || '?') };
    if (!film) return; const s = film.shots.find((/** @type {any} */ x) => x.id === picked); if (s && (cardOf(s) || had !== JSON.stringify(madeNow()))) { again(picked); return; }
    for (const [id, row] of rows) { const el = id === picked && row.li.querySelector('.film-cost'); if (el) el.textContent = costWords(film.shots.find((/** @type {any} */ x) => x.id === id)); }
  }
  /** @param {any} s */
  function costWords(s) {
    if (!shots || !hasComfyq()) return t('film.cqNone');
    if (costs.why) return t('film.cqAway', { why: costs.why }); if (!costs.cards) return '';
    return ['picture', ...(keptPicture(s, paths) ? ['clip'] : [])].map((what) => { const c = costs.cards[what]; return c ? t(/** @type {any} */ (COST[what]), { typical: c.typical || '?', queue: c.queue || '?' }) : ''; }).filter(Boolean).join(' ');
  }
  /** @param {any} s @param {() => Promise<any>} keep its fields, written down */
  function byComfyq(s, keep) {
    const box = make('div', 'film-comfyq'); const card = cardOf(s); const what_ = whatMakes(s); if (what_) box.append(what_); const takes = takesOf(paths, s.id); const from = keptPicture(s, paths); const job = jobs.get(s.id); const works = (!!job && job.state !== 'failed') || lined(s.id); const can = !!shots && hasComfyq() && !busy;
    if (takes.length) {
      const one = choice(t('film.cqShown'), takes.map((x) => [x.file, t(/** @type {any} */ (TAKE_NAME[x.what]), { n: x.n })]), 'film-in film-take'); one.value = s.file || ''; one.title = t('film.tipTake'); one.disabled = busy;
      one.addEventListener('change', () => { void save(setShot(film, s.id, /** @type {any} */ (showTake(film.shots.find((/** @type {any} */ x) => x.id === s.id) || s, one.value))), true); }); box.append(field(t('film.cqShown'), one));
    }
    if (card) { box.append(...byCard(s, keep)); void price(); return box; }
    for (const what of /** @type {('picture'|'clip')[]} */ (['picture', 'clip'])) {
      const words = toldOf(s, what); if (!words) continue;
      const { box: told, note: toldLong, fits: toldFits } = roomy(`film-in film-told-${what}`, 4000); told.value = words; told.title = t('film.tipTold'); told.disabled = busy;
      told.addEventListener('change', () => { if (!toldFits()) return; const text = told.value.trim(); const now = film.shots.find((/** @type {any} */ x) => x.id === s.id); if (text && now) void save(setShot(film, s.id, /** @type {any} */ (tellIt(now, what, text))), false, true); });
      box.append(field(t(/** @type {any} */ (TOLD_NAME[what])), told, toldLong));
    }
    const line = make('div', 'film-acts');
    const go = (/** @type {'picture'|'clip'} */ what) => { void keep().then((ok) => { if (ok) void book(s.id, what); }); };
    if (works) line.append(button(t('film.cqStop'), 'film-cq-stop', () => { if (thread) toBook.delete(thread.id); void unbook(s.id); }, t('film.tipCqStop')));
    else {
      const p = button(from ? t('film.cqAgain') : t('film.cqPicture'), 'film-cq-picture', () => go('picture'), t('film.tipCqPicture')); p.disabled = !can; line.append(p); if (!from) p.classList.add('btn-accent');
      if (from) { const c = button(takes.some((x) => x.what === 'clip') ? t('film.cqClipAgain') : t('film.cqClip'), 'film-cq-clip btn-accent', () => go('clip'), t('film.tipCqClip')); c.disabled = !can; line.append(c); }
    }
    box.append(line, make('p', 'chat-proj-note film-cost', costWords(s))); void price();
    return box;
  }
  /** ComfyQ's or Blender's part of the shot's fields, drawn again alone: what a person is writing beside it stays. @param {string} id */
  function again(id) {
    paintStates(); const row = rows.get(id); const old = row && row.li.querySelector('.film-comfyq, .film-blender'); const s = film && film.shots.find((/** @type {any} */ x) => x.id === id); if (!old || !row.keep || !s) return;
    if (s.maker === 'blender') { old.replaceWith(byBlender(s)); return; } if (s.maker !== 'comfyq') return;
    const a = /** @type {any} */ (doc.activeElement); const next = byComfyq(s, row.keep); const mine = a && old.contains(a) && (a.tagName === 'TEXTAREA' || a.dataset.key) ? a : null; old.replaceWith(next);
    const same = mine && next.querySelector(mine.dataset.key ? `[data-key="${mine.dataset.key}"]` : `.${mine.className.split(' ').pop()}`); if (same) { same.value = mine.value; same.focus(); }
  }
  /** The jobs that were asked for by the agent, and are not over. @type {Set<string>} */ const agents = new Set();
  const lined = (/** @type {string} */ id) => !!thread && (toBook.get(thread.id) || []).includes(id);
  /** One of the agent's that failed: nothing else is asked for by itself. @param {string} id */
  const lost = (id) => { if (agents.delete(id) && thread) toBook.delete(thread.id); };
  const jobSaid = (/** @type {string} */ id, /** @type {any} */ job) => { if (job) jobs.set(id, job); else { jobs.delete(id); agents.delete(id); } if (job && job.state === 'failed') lost(id); again(id); };
  /** The next picture the agent asked for, when nothing else is under way. */ let booking = false;
  async function bookNext() {
    const id = thread && thread.id; const line = id && toBook.get(id); if (!line || booking) return;
    if (!hasComfyq()) { toBook.delete(id); again(picked); return; }
    if (busy || looking || !visible || !app.state.pageVisible || !film || !shots || owed.has(id) || app.controller.isStreaming() || !app.gov.canStart('foreground') || [...jobs.values()].some((j) => j.maker !== 'blender' && j.state !== 'failed')) return;
    const next = /** @type {string} */ (line.shift()); if (!line.length) toBook.delete(id);
    const s = film.shots.find((/** @type {any} */ x) => x.id === next); if (!s || s.maker !== 'comfyq' || cardOf(s) || keptPicture(s, paths)) { await bookNext(); return; }
    booking = true; agents.add(next); try { await book(next, 'picture', true); } finally { booking = false; }
  }
  /** What ComfyQ is told, by the farm's model when nobody has written it for the sentence of now; then the booking. @param {string} id @param {'picture'|'clip'} what @param {boolean} [byAgent] */
  async function book(id, what, byAgent) {
    const of = projectId; const shot = () => film && film.shots.find((/** @type {any} */ x) => x.id === id); const mine = () => projectId === of && !!shot();
    let s = shot(); if (!s || cardOf(s) || busy || (jobs.has(id) && jobs.get(id).state !== 'failed')) return;      // a ready-made card is booked by its own form only (bookCard)
    const left = notesOf(s).map((n) => ({ ...n, id })); if (left.length) { if (!await save(followed(film, left), false)) return; for (const n of left) if (n.picture) void app.projects.remove(of, n.picture); s = shot(); if (!s) return; }      // what they wrote on its pictures is what ComfyQ is told now
    void shots.took(of, id);      // the one that failed has been read
    let words = toldOf(s, what); const ctl = new AbortController();
    if (!words) {
      jobSaid(id, { state: 'writing', what, ctl });
      const r = await app.ask.json({ task: 'film-comfyq', prompt: askTold(film, s, what), schema: TOLD_SCHEMA, maxTokens: 700, model: (app.picker && app.picker.value && app.picker.value()) || null, signal: ctl.signal, cache: false });
      if (!mine() || ctl.signal.aborted) return;
      words = r && r.ok ? String((r.value && r.value.text) || '').replace(/\s+/g, ' ').trim().slice(0, 4000) : '';
      if (!words) { jobSaid(id, { state: 'failed', what, why: String((r && r.error && r.error.message) || '?'), code: 'E_WORDS' }); return; }
      // The sentence changed while the model wrote: what it wrote is for another one, and the press is still theirs.
      if ((shot().ask || '') !== (s.ask || '')) { jobs.delete(id); await book(id, what, byAgent); return; }
      if (!await save(setShot(film, id, /** @type {any} */ (tellIt(shot(), what, words))), false, true)) { jobSaid(id, null); return; }
    }
    const now = shot(); const from = keptPicture(now, paths);
    jobSaid(id, { state: 'booking', what });
    await goes(of, id, what, { what, prompt: words, film: shapeOf(now), ...(what === 'clip' ? { from } : {}) }, byAgent);
  }
  const shapeOf = (/** @type {any} */ s) => ({ width: Number(film.width) || 1920, height: Number(film.height) || 1080, seconds: Number(s.seconds) || 3 });
  /** The booking, and what main says of it. @param {string} of @param {string} id @param {string} what @param {any} ask_ @param {boolean} [byAgent] */
  async function goes(of, id, what, ask_, byAgent) {
    const r = await shots.make(of, id, 'comfyq', ask_);
    costs.at = 0; if (projectId !== of || (jobs.get(id) || {}).maker) return;      // main has said more of it since, or it is another maker's shot by now
    if (r && r.code === 'E_STOPPED') jobSaid(id, null);
    else if (r && r.code === 'E_BUSY' && byAgent && thread) { toBook.set(thread.id, [id, ...(toBook.get(thread.id) || [])]); jobSaid(id, null); }      // another film's: asked again at the farm's next tick
    else if (!r || !r.ok) jobSaid(id, { state: 'failed', what, why: String((r && r.message) || '?'), code: r && r.code });
    else if ((jobs.get(id) || {}).state === 'booking') jobSaid(id, { state: 'waiting', what });
  }
  // ---- a shot made by a ready-made card of ComfyQ (MOTION_IDEAS_PLAN step 5): its form, filled in once by the farm's model, corrected by the person, booked at their press only -------
  /** @returns {any[]} */ const madeNow = () => (costs.cards && costs.cards.made) || [];
  /** The cards' forms, by card, read once in this panel, and again when ComfyQ refuses one. `here`: ComfyQ gave it now; if not it is the one kept on this computer. @type {Map<string, any>} */ const guides = new Map();
  /** Shots whose *More* is open. @type {Set<string>} */ const unfolded = new Set();
  /** Shots whose form the model has filled in or tried to, with the card. @type {Set<string>} */ const tried = new Set();
  /** What is said beside *Book*, by shot. @type {Map<string, string>} */ const said_ = new Map();
  /** The film's tables. @type {{id: string, name: string}[]} */ let tables = [];
  /** The styles of the films, for their colours. @type {any} */ let styled = null;
  /** The card's id, without a machine's name: an agent may have written its title. @param {any} s */
  const cardId = (s) => { const c = findCard(madeNow(), cardOf(s)); return c ? c.card : cardOf(s).split('@')[0]; };
  /** @param {any} s @returns {string} */ const cardName = (s) => (findCard(madeNow(), cardOf(s)) || {}).title || (s.comfyq || {}).title || cardOf(s);
  /** @param {string} id @param {string[]} keys */ const labelsOf = (id, keys) => { const s = film && film.shots.find((/** @type {any} */ x) => x.id === id); const g = s && guides.get(cardId(s)); return keys.map((k) => `“${(g && g.labels[k]) || k}”`).join(', '); };
  /** What the film gives to a form. @param {any} s */
  const givesOf = (s) => { const kit = styled(film.style in STYLES ? film.style : 'affiche', { palette: film.palette, colors: ownColours(film) || undefined }); return { ...shapeOf(s), colours: { ground: kit.hex('ground'), ink: kit.hex('letters'), accent: kit.hex('a') }, face: faceOf(film) }; };
  /** A picture, then a movement; or one of the cards. Null: there is no card to choose. @param {any} s */
  function whatMakes(s) {
    const made = madeNow(); const now = cardOf(s) && cardId(s); if (!made.length && !now) return null; const job = jobs.get(s.id);
    const one = choice(t('film.cdWhat'), [['', t('film.cdTwo')], ...made.map((c) => /** @type {[string, string]} */ ([c.card, c.title])), ...(now && !made.some((c) => c.card === now) ? [/** @type {[string, string]} */ ([now, cardName(s)])] : [])], 'film-in film-cd-what'); one.value = now; one.title = t('film.tipCdWhat'); one.disabled = busy || (!!job && job.state !== 'failed');
    one.addEventListener('change', () => { const x = film.shots.find((/** @type {any} */ y) => y.id === s.id); said_.delete(s.id); if (job) { void shots.took(projectId, s.id); jobs.delete(s.id); } if (x) void save(setShot(film, s.id, /** @type {any} */ (giveCard(x, made.find((c) => c.card === one.value) || null))), false); });
    return field(t('film.cdWhat'), one);
  }
  /** @param {string} id a card @param {boolean} [fresh] read it again */
  async function seeGuide(id, fresh) {
    const had = guides.get(id); if (had && (had.asking || !fresh)) return; guides.set(id, { labels: {}, ...had, asking: true });
    const kept = had && had.form ? had : await app.repo.kvGet(`film-card:${id}`, null); const r = await shots.guide(id).catch((/** @type {any} */ e) => ({ ok: false, message: String(e.message || e) }));
    styled = styled || (await import('../../../assets/agent-page/lol-styles.mjs')).style; const guide = r && r.ok ? r.guide : (kept && kept.guide) || null; const form = guide && formOf(guide);
    const labels = { ...((kept && kept.labels) || {}), ...(form ? Object.fromEntries(form.fields.map((f) => [f.key, f.label])) : {}) }; guides.set(id, { guide, form, labels, here: !!(r && r.ok), why: r && r.ok ? '' : String((r && r.message) || '?'), code: r && r.code });
    if (r && r.ok) void app.repo.kvSet(`film-card:${id}`, { guide, labels });      // its names of today: what a card lost is told by them, and a shot opened without ComfyQ shows what was written
    again(picked);
  }
  async function seeTables() { const of = projectId; const l = await shots.tables(of); if (of !== projectId || !Array.isArray(l) || JSON.stringify(l) === JSON.stringify(tables)) return; tables = l; again(picked); }
  /** The film's own pictures, by the words a person knows them by: this shot's first, then the others', then those given in the chat. @param {any} s @returns {[string, string][]} */
  function picturesOf(s) {
    const own = (/** @type {any} */ x) => takesOf(paths, x.id).filter((y) => y.what === 'picture').map((y) => /** @type {[string, string]} */ ([`shots/${x.id}/${y.file}`, x.id === s.id ? t('film.cdThisShot', { n: y.n }) : t('film.cdThatShot', { shot: x.name || x.id, n: y.n })]));
    return [...own(s), ...film.shots.filter((/** @type {any} */ x) => x.id !== s.id).flatMap(own), ...paths.filter((p) => p.startsWith('refs/') && PICTURE.test(p)).map((p) => /** @type {[string, string]} */ ([p, p.slice(5)]))];
  }
  /** One field of a form: what it shows, and what is read in it. @param {any} s @param {any} f @param {boolean} off @returns {{el: any, row: HTMLElement, show: (v: any) => void, read: () => any, was?: any}} */
  function cardField(s, f, off) {
    /** @type {HTMLElement[]} */ let under_ = [];
    /** @type {any} */ let el; const list_ = f.type === 'picture' ? picturesOf(s) : f.type === 'table' ? tables.map((x) => /** @type {[string, string]} */ ([x.id, tableLabel(x)])) : f.options.map((/** @type {any} */ o) => [o.value, o.label]);
    if (f.type === 'text') { const r = roomy('film-in film-cd-text', MOST_CARD.text); el = r.box; el.rows = 1; under_ = [r.note]; } else if (['choice', 'picture', 'table'].includes(f.type)) el = choice(f.label, f.type === 'choice' ? list_ : [['', f.needed ? t('film.cdChoose') : t('film.cdNone')], ...list_], 'film-in film-cd-one');
    else { el = make('input', f.type === 'switch' ? '' : `film-in film-cd-${f.type}`); el.type = f.type === 'switch' ? 'checkbox' : f.type === 'colour' ? 'color' : 'number'; if (f.type === 'number') for (const k of ['min', 'max', 'step']) if (f[k] !== undefined) el[k] = String(f[k]); }
    el.dataset.key = f.key; el.disabled = off; const pic = f.type === 'picture' ? make('img', 'film-cd-pic') : null; if (pic) { pic.alt = ''; under_.push(pic); }
    if (f.type === 'picture' && !list_.length) under_.push(make('p', 'chat-proj-note', t('film.cdNoPicture'))); if (f.type === 'table') under_.push(make('p', 'chat-proj-note', list_.length ? t('film.cdTableGoes') : t('film.cdNoTable')));
    const show = (/** @type {any} */ v) => {
      if (f.type === 'switch') { el.checked = v === true; return; } const x = String(v ?? ''); if (el.tagName === 'SELECT' && x && ![...el.children].some((o) => o.value === x)) { const o = make('option', '', x); o.value = x; el.append(o); }
      el.value = x; if (pic) seePicture(pic, x);
    };
    const row = f.type === 'switch' ? make('label', 'film-with') : field(f.label, el, ...under_); if (f.type === 'switch') row.append(el, make('span', '', f.label));
    return { el, row, show, read: () => (f.type === 'switch' ? el.checked : f.type === 'number' ? (el.value === '' ? undefined : Number(el.value)) : el.value) };
  }
  /** The form of a shot's card, and its button. @param {any} s @param {() => Promise<any>} keep the shot's own fields, written down @returns {HTMLElement[]} */
  function byCard(s, keep) {
    const tell = (/** @type {string} */ words, cls = '') => make('p', `chat-proj-note${cls}`, words); const id = cardId(s); const made = findCard(madeNow(), id); const c = s.comfyq || {}; const job = jobs.get(s.id); const works = !!job && job.state !== 'failed'; const stop_ = button(t('film.cqStop'), 'film-cq-stop', () => { void unbook(s.id); }, t('film.tipCqStop'));
    const away = !shots || !hasComfyq() ? t('film.cqNone') : costs.why ? t('film.cqAway', { why: costs.why }) : ''; if (shots && (costs.cards || away)) void seeGuide(id); const g = guides.get(id);
    const look_ = button(t('film.cdRetry'), 'film-cd-retry', () => { costs.at = 0; void price(); void seeGuide(id, true); }); const gone = away || (made && g && g.why && g.code !== 'E_NOCARD' ? t('film.cqAway', { why: g.why }) : t('film.cdGone', { card: cardName(s) }));
    if (!g || !g.form) return [tell(!g || g.asking ? t('film.cdLooking') : gone), ...(works ? [stop_] : g && !g.asking ? [look_] : [])];
    const form = /** @type {import('../projects/film-cards.mjs').Form} */ (g.form); const here = !!made && g.here && !away; const no = form.no === 'shown' ? t('film.cdShown') : form.no ? t('film.cdNeeds') : ''; const fixed = busy || (works && ['writing', 'booking'].includes(job.state));
    const now = () => film.shots.find((/** @type {any} */ x) => x.id === s.id) || s; const values = (/** @type {any} */ x) => valuesOf(form, x.comfyq, givesOf(x)); const v = values(s);
    if (here && !no && !works && !busy && !c.of && !tried.has(`${s.id} ${id}`) && app.gov.canStart('foreground')) { tried.add(`${s.id} ${id}`); queueMicrotask(() => { void fillCard(s.id); }); }
    const why = tell(said_.get(s.id) || '', ' film-cd-says film-cd-warn'); why.setAttribute('role', 'status'); why.hidden = !why.textContent;
    /** @type {Map<any, ReturnType<typeof cardField>>} */ const all = new Map(); const front = make('div', 'film-cd-fields'); const more = make('details', 'film-cd-more'); more.append(make('summary', '', t('film.cdMore'))); more.open = unfolded.has(s.id); more.addEventListener('toggle', () => { if (more.open) unfolded.add(s.id); else unfolded.delete(s.id); });
    const showAll = (/** @type {Map<string, any>} */ x) => { for (const [f, e] of all) { e.show((x.get(f.key) || {}).value); e.was = e.read(); } };
    /** What the fields say, in the film's list: what is as the film or the card has it is not kept. */
    const commit = () => {
      let x = now(); let any = false; let drawn_ = false; if (busy) return;
      for (const [f, e] of all) {
        const said1 = e.read(); if (said1 === e.was) continue; any = true; drawn_ = drawn_ || f.type === 'picture'; const own = { ...x, ...writeField(x, f, undefined) }; const its = (values(own).get(f.key) || {}).value; const v1 = said1 === undefined ? null : fits(f, said1);
        x = v1 == null || String(v1).toLowerCase() === String(its).toLowerCase() ? own : { ...x, ...writeField(x, f, v1) };
      }
      if (!any) return; said_.delete(s.id); why.hidden = true; void save(setShot(film, s.id, /** @type {any} */ ({ comfyq: { ...x.comfyq, card: id, title: cardName(s) } })), false, true); showAll(values(now())); if (drawn_) again(s.id);
    };
    for (const f of form.fields) { const e = cardField(s, f, fixed); all.set(f, e); for (const on of ['change', 'blur']) e.el.addEventListener(on, commit); (upFront(f, /** @type {any} */ (v.get(f.key))) ? front : more).append(e.row); } showAll(v); if (form.fields.some((f) => f.type === 'table')) void seeTables();
    const by = (/** @type {string} */ role) => form.fields.some((f) => (f.role === role || (role === 'color' && f.role.startsWith('color-'))) && (v.get(f.key) || {}).by === 'film');
    const gives = [by('size') ? `${film.width} × ${film.height}` : '', by('seconds') || by('each') ? t('film.seconds', { n: Number(s.seconds) || 3 }) : '', by('color') ? t('film.cdColours') : '', by('typeface') ? t('film.cdLetters') : ''].filter(Boolean); const ownFace = form.fields.some((f) => f.role === 'typeface' && (v.get(f.key) || {}).by === 'card');
    const lost_ = lostOf(form, c); const out = []; const does = String(g.guide.does || g.guide.about || ''); if (does) { const p = tell(does, ' film-cd-does'); p.title = String(g.guide.about || does).slice(0, 600); out.push(p); }
    if (lost_.length && !(job && job.code === 'E_LOST')) out.push(tell(t('film.cdLostWas', { fields: lost_.map((x) => `“${g.labels[x.key] || x.key}”${form.fields.some((f) => f.key === x.key) ? ` (${x.value})` : ''}`).join(', ') }), ' film-cd-warn'));
    out.push(front); if (more.childElementCount > 1) out.push(more); if (gives.length || ownFace) out.push(tell([gives.length ? t('film.cdGives', { what: gives.join(', ') }) : '', ownFace ? t('film.cdOwnLetters') : ''].filter(Boolean).join(' ')));
    const line = make('div', 'film-acts'); const stale = !!c.of && !filledFor(s); if (stale && !works) out.push(tell(t('film.cdStale')));
    if (works) line.append(stop_);
    else {
      const b = button(takesOf(paths, s.id).length ? t('film.cdBookAgain') : t('film.cdBook'), 'film-cd-book btn-accent', () => { commit(); void keep().then((ok) => { if (ok) void bookCard(s.id); }); }, t('film.tipCdBook')); b.disabled = !here || !!no || busy; line.append(b);
      if (Object.keys(cardSchema(form).properties).length) { const f = button(c.of ? t('film.cdRefill') : t('film.cdFill'), 'film-cd-fill', () => { commit(); void keep().then((ok) => { if (ok) void fillCard(s.id); }); }, t('film.tipCdFill')); f.disabled = !here || !!no || busy; line.append(f); } if (!here && !g.asking) line.append(look_);
    }
    const cost = tell(no || (!here ? (g.asking ? t('film.cdLooking') : gone) : t('film.cdCost', { typical: made.typical || '?', queue: made.queue || '?' })), ' film-cost'); return [...out, why, line, cost];
  }
  /** The form, by the farm's model, from the shot's sentence: once by itself, then at a press. What fails leaves the form as the card has it. @param {string} id */
  async function fillCard(id) {
    const of = projectId; const shot = () => film && film.shots.find((/** @type {any} */ x) => x.id === id); const s = shot(); const card = s && cardId(s); const g = card && guides.get(card); if (!s || !g || !g.form || busy || (jobs.has(id) && jobs.get(id).state !== 'failed')) return;
    if (jobs.has(id)) void shots.took(of, id); tried.add(`${id} ${card}`); said_.delete(id); const schema = cardSchema(g.form); const about_ = { title: cardName(s), about: g.guide.about }; const asked_ = askOf(s); const ctl = new AbortController(); const mine = () => projectId === of && !!shot() && cardId(shot()) === card;
    if (!Object.keys(schema.properties).length) return; jobSaid(id, { state: 'writing', what: 'card', ctl });
    const r = await app.ask.json({ task: 'film-card', prompt: askCard(film, s, about_, g.form), schema, maxTokens: 2000, model: chatModel() || null, signal: ctl.signal, cache: false }); if (!mine() || ctl.signal.aborted) return; jobs.delete(id);
    if (!r || !r.ok) said_.set(id, t('film.cdNotFilled', { why: String((r && r.error && r.error.message) || '?').replace(/\.+$/, '') })); else await save(setShot(film, id, /** @type {any} */ ({ comfyq: { ...fillIn(shot(), g.form, readFilled(g.form, r.value), asked_).comfyq, card, title: cardName(shot()) } })), false, true);
    if (projectId === of) again(id);
  }
  /** What the form shows, to ComfyQ. The only place that books a card: at a press on *Book*. @param {string} id */
  async function bookCard(id) {
    const of = projectId; let s = film && film.shots.find((/** @type {any} */ x) => x.id === id); const card = s && cardId(s); const g = card && guides.get(card); if (!s || !g || !g.form || !g.here || g.form.no || busy || (jobs.has(id) && jobs.get(id).state !== 'failed')) return;
    const gone = lostOf(g.form, s.comfyq); if (gone.length) { if (!await save(setShot(film, id, /** @type {any} */ (dropLost(s, gone))), false, true)) return; s = film.shots.find((/** @type {any} */ x) => x.id === id) || s; }
    const out = toSend(g.form, valuesOf(g.form, s.comfyq, givesOf(s))); const names = (/** @type {string[]} */ l) => l.map((x) => `“${x}”`).join(', ');
    said_.set(id, [out.missing.length ? t('film.cdMissing', { fields: names(out.missing) }) : '', out.long.length ? t('film.cdTooLong', { fields: names(out.long), most: MOST_CARD.text.toLocaleString('en') }) : ''].filter(Boolean).join(' ')); if (said_.get(id)) { again(id); return; }
    void shots.took(of, id); jobSaid(id, { state: 'booking', what: g.guide.what }); await goes(of, id, g.guide.what, { what: g.guide.what, film: shapeOf(s), card: { id: card, settings: out.settings, files: out.files, ...(out.table ? { table: out.table } : {}) } });
    if (projectId === of && (jobs.get(id) || {}).state === 'failed') void seeGuide(card, true);      // the card is not what the form shows any more, perhaps
  }
  /** @param {string} id */
  async function unbook(id) {
    const j = jobs.get(id); if (j && j.ctl) { j.ctl.abort(); jobSaid(id, null); return; }
    const of = projectId; const r = await shots.stop(of, id); if (of !== projectId) return;
    jobSaid(id, r && r.ok ? null : { state: 'failed', why: String((r && r.message) || '?'), code: 'E_LEFT' });
  }
  /** The words of a job that no line can show, under the film. @param {string} words */
  const under = (words) => { backNote.set(projectId, words); paintStates(); };
  /** A job whose shot has another maker by now, or is off the list: no line shows it and no Stop reaches it, so it is stopped here; one that failed is let go, for the line is the new maker's (what may still run on ComfyQ is said under the film). Not while the agent writes the list. */
  function astray() {
    if (busy || !film) return; const of = projectId;
    for (const [id, j] of jobs) {
      const s = film.shots.find((/** @type {any} */ x) => x.id === id); if (j.state === 'made' || (s && s.maker === (j.maker || 'comfyq'))) continue;
      if (j.state === 'failed') { if (NOT_BOOKED[j.code]) under(jobWords(j)); void shots.took(of, id); jobSaid(id, null); continue; }
      if (j.ctl) j.ctl.abort(); jobSaid(id, null);
      if (!j.ctl) void shots.stop(of, id).then((/** @type {any} */ r) => { if (projectId === of && !(r && r.ok)) under(t('film.cqLeft', { why: String((r && r.message) || '?') })); });
    }
  }
  /** What came is put in the film: when the list is the panel's, and once. @type {Promise<void>|null} */ let landing = null;
  const landed = () => { astray(); landing = landing || land().finally(() => { landing = null; }); return landing; };
  async function land() {
    const of = projectId;
    for (const [id, j] of jobs) {      // one that comes meanwhile too
      if (j.state !== 'made' || !j.file) continue; if (busy || !film || projectId !== of) return;
      if (!paths.includes(`shots/${id}/${j.file}`)) await refresh(); if (busy || !film || projectId !== of) return;
      const s = film.shots.find((/** @type {any} */ x) => x.id === id);
      // Its maker is another one by now, or the shot is off the list: the file is in the folder, and the film stays as it is.
      if (s && s.maker === j.maker) {
        const how = hows.get(id); if (j.maker === 'blender') { if (j.why) flaws.set(id, j.why); else flaws.delete(id); await app.repo.kvSet(`film-base:${of}:${id}`, ''); }      // shot.mp4 is Blender's now, not the page's
        if (!await save(setShot(film, id, /** @type {any} */ (j.maker === 'blender' ? { file: j.file, blender: how || ownScene(s) ? { ...(ownScene(s) ? { from: ownScene(s) } : {}), ...(how ? { as: how.as } : {}) } : undefined } : showTake(s, j.file))), true, true)) return;
      }
      void shots.took(of, id); jobSaid(id, null);
    }
  }
  const onJob = (/** @type {any} */ m) => {
    if (!m || m.projectId !== projectId || !film) return;
    const its = film.shots.find((/** @type {any} */ x) => x.id === m.shotId); if (m.state === 'failed' && (!its || its.maker !== m.maker)) { if (NOT_BOOKED[m.code]) under(jobWords(m)); return; }      // stopped for another maker: its line is the other one's
    jobSaid(m.shotId, m); astray(); if (m.state === 'made') void landed().then(drain).then(bookNext);
    if (m.maker !== 'blender' || m.state !== 'failed') return;
    const how = hows.get(m.shotId); if (how && !how.asked && how.n < MENDS && (m.code === 'E_FAULTS' || m.code === 'E_PROGRAM')) wrong.set(m.shotId, { why: m.why, n: how.n });
    void drain();
  };
  shotsHear.add(onJob);
  /** The line under a shot, while ComfyQ or Blender works for it. @param {any} j */
  function jobWords(j) {
    if (j.maker === 'blender' && j.state !== 'made') return j.state === 'failed' ? t(/** @type {any} */ (NOT_DRAWN[j.code] || 'film.blFailed'), { why: j.why || '?' }) : j.of ? t('film.blRunning', { n: j.done || 0, of: j.of }) : t('film.blStarting');
    if (j.state === 'writing') return j.what === 'card' ? t('film.cdFilling') : t('film.cqWriting'); if (j.state === 'booking') return t('film.cqBooking'); if (j.state === 'made') return t('film.cqMade');
    if (j.state === 'failed') return j.code && (NOT_BOOKED[j.code] || NOT_SENT[j.code]) ? t(/** @type {any} */ (NOT_BOOKED[j.code] || NOT_SENT[j.code]), { why: j.code === 'E_LOST' ? labelsOf(([...jobs].find(([, x]) => x === j) || [''])[0], String(j.why).split(', ')) : j.why }) : j.code === 'E_WORDS' ? t('film.cqNoWords', { why: j.why }) : t('film.cqFailed', { why: j.why || '?' });
    if (j.state === 'running') return j.typical ? t('film.cqRunning', { typical: j.typical }) : t('film.cqRunningNow');
    return j.why ? t('film.cqLost', { why: j.why }) : j.ahead ? t('film.cqWaiting', { n: j.ahead, start: j.start || '?' }) : t('film.cqNext');
  }

  // ---- a shot drawn by Blender (LOL_MOTION_PLAN step 7): the agent writes its program, the person's Blender draws it, without a window -------
  /** Preferences ▸ Blender, and the program on this computer. */ let bl = { on: false, here: false };
  /** The shots Blender drew or tried in this panel: for what, how many times they were given back to the agent, and whether a person asked. @type {Map<string, {n: number, asked: boolean, as: string}>} */ const hows = new Map();
  /** What the agent has still to correct. @type {Map<string, {why: string, n: number}>} */ const wrong = new Map();
  /** What Blender's check still found in a shot that was drawn all the same. @type {Map<string, string>} */ const flaws = new Map();
  const waits = (/** @type {string} */ id) => !!(inLine.get(projectId) || new Map()).has(id);
  const canBlend = () => !!shots && bl.on && bl.here;
  /** Something of Blender's is not over: the farm's model does not look at the film yet. */
  const blends = () => canBlend() && (wrong.size > 0 || drawing || !!(inLine.get(projectId) || new Map()).size || [...jobs.values()].some((j) => j.maker === 'blender' && j.state !== 'failed'));
  async function seeBlender() {
    if (!shots) return; const r = await shots.blender(); const next = { on: !!(r && r.on), here: !!(r && r.here) }; if (next.on === bl.on && next.here === bl.here) return;
    bl = next; const a = /** @type {any} */ (doc.activeElement); if (a && list.contains(a) && a.tagName !== 'BUTTON') again(picked); else if (film) paint();
    void drain();
  }
  /** @param {any} s */
  function byBlender(s) {
    const box = make('div', 'film-blender'); const line = make('div', 'film-acts'); const job = jobs.get(s.id); box.append(...startsFrom(s, (!!job && job.state !== 'failed') || waits(s.id)));
    if ((job && job.state !== 'failed') || waits(s.id)) line.append(button(t('film.cqStop'), 'film-cq-stop', () => { (inLine.get(projectId) || new Map()).delete(s.id); void unbook(s.id); }, t('film.tipBlStop')));
    else if (paths.includes(sourceOf(s))) { const b = button(s.file ? t('film.blAgain') : t('film.blDraw'), 'film-bl-draw', () => { const l = inLine.get(projectId) || new Map(); inLine.set(projectId, l); l.set(s.id, { n: 0, asked: true }); again(s.id); void drain(); }, t('film.tipBlDraw')); b.disabled = !canBlend() || busy; line.append(b); }
    if (line.childElementCount) box.append(line);
    return box;
  }
  /** The film's copies of the person's own Blender files (src/main/ownBlend.ts), and the shot for which one is being picked. @type {any[]} */ let scenes = []; /** @type {{of: string, id: string, had?: boolean}|null} */ let picking = null;
  /** Why a file was not taken, by shot. @type {Map<string, string>} */ const notTaken = new Map();
  const seeScenes = async () => { const of = projectId; const l = shots && of ? await shots.scenes(of) : []; if (of === projectId) scenes = Array.isArray(l) ? l : []; };
  /** What a shot starts from: an empty scene, or a Blender file of the person's. @param {any} s @param {boolean} drawn it is being drawn now @returns {HTMLElement[]} */
  function startsFrom(s, drawn) {
    const own = ownScene(s); const of = scenes.find((x) => x.from === own); const twice = (/** @type {any} */ x) => scenes.filter((y) => y.name === x.name).length > 1;
    const one = choice(t('film.blFrom'), [['', t('film.blEmpty')], ...scenes.map((x) => /** @type {[string, string]} */ ([x.from, twice(x) ? `${x.name} (${x.from.replace(/^.*-|\.md$/g, '')})` : x.name])), ...(own && !of ? [/** @type {[string, string]} */ ([own, own.replace(/^.*\/|\.md$/g, '')])] : [])], 'film-in film-bl-from'); one.value = own; one.title = t('film.tipBlFrom'); one.disabled = busy || drawn || !!picking;
    one.addEventListener('change', () => { void startFrom(s.id, one.value); });
    const line = make('div', 'film-acts'); const mine = !!picking && picking.of === projectId && picking.id === s.id;
    if (mine && !picking.had) line.append(button(t('film.cqStop'), 'film-cq-stop film-bl-nopick', () => { void shots.sceneStop(projectId); }, t('film.tipBlPickStop')));
    else { const b = button(t('film.blPick'), 'film-bl-pick', () => { void pickFile(s.id, false); }, t('film.tipBlPick')); b.disabled = !canBlend() || busy || drawn || !!picking; line.append(b); }
    const lost = (of && of.missing) || []; const runs = of ? [...of.programs, ...(of.drivers ? [t('film.blDrivers', { n: of.drivers })] : [])] : []; const some = (/** @type {string[]} */ l) => (l.length > 4 ? t('film.blOthers', { files: l.slice(0, 4).join(', '), n: l.length - 4 }) : l.join(', '));
    const words = mine ? [picking.had ? t('film.blPickWaits') : t('film.blPicking')] : [notTaken.get(s.id) || '', lost.length ? t('film.blLost', { files: some(lost) }) : '', runs.length ? t('film.blPrograms', { what: some(runs) }) : '']; const say_ = make('p', 'chat-proj-note film-bl-says', words.filter(Boolean).join(' ')); say_.setAttribute('role', 'status'); say_.hidden = !say_.textContent;
    return [field(t('film.blFrom'), one), line, say_];
  }
  /** Another start: what was drawn and written was for the one before. The program goes out of the folder, and stays in the film's history. @param {string} id @param {string} from */
  async function startFrom(id, from) {
    const of = projectId; const s = film && film.shots.find((/** @type {any} */ x) => x.id === id); if (!s || s.maker !== 'blender' || busy || ownScene(s) === from) return;
    const at = sourceOf(s); const a = /** @type {any} */ (doc.activeElement); const typing = !!a && list.contains(a) && ['TEXTAREA', 'INPUT'].includes(a.tagName);
    hows.delete(id); wrong.delete(id); flaws.delete(id); (inLine.get(of) || new Map()).delete(id); if (jobs.has(id)) { void shots.took(of, id); jobs.delete(id); }
    if (!await save(setShot(film, id, /** @type {any} */ ({ blender: from ? { from } : undefined, file: undefined })), true, typing)) return;
    if (paths.includes(at)) { await app.projects.remove(of, at); if (door) void door.commit(of, at); if (projectId === of) await refresh(); }
    if (projectId === of) { if (typing) again(id); else paint(); }
  }
  /** A file of the person's: main opens the window, Blender makes the copy. The film's list is written once the agent has finished, if it has begun meanwhile. @param {string} id @param {boolean} yes to a heavy one */
  async function pickFile(id, yes) {
    const of = projectId; if (picking || !canBlend()) return; const me = picking = { of, id, had: false }; notTaken.delete(id); again(id);
    const r = await shots.scene(of, yes).catch((/** @type {any} */ e) => ({ ok: false, code: 'E_IO', message: String(e.message || e) }));
    if (r && r.ok && projectId === of) { await seeScenes(); if (projectId === of) await refresh(); if (busy) { me.had = true; again(id); while (busy && projectId === of) await new Promise((k) => setTimeout(k, 250)); } }
    picking = null; if (projectId !== of || !film) { again(picked); return; }      // the copy is in its own film: the list there offers it
    if (r && r.ok) {
      // The same file again, as it is today: the shots drawn from the copy of before say so.
      if (r.again) await save({ ...film, shots: film.shots.map((/** @type {any} */ x) => (ownScene(x) === r.from && x.file ? { ...x, blender: { from: r.from, as: 'older' } } : x)) }, false, true);
      await startFrom(id, r.from);
    } else if (r && r.code === 'E_HEAVY') {
      const size = Number(r.message) >= 1e9 ? `${(Number(r.message) / 1e9).toFixed(1)} GB` : `${Math.round(Number(r.message) / 1e6)} MB`; again(id);
      if (await app.dialogs.confirm({ title: t('film.blHeavyTitle', { name: r.name, size }), body: t('film.blHeavyBody'), ok: t('film.blHeavyOk') })) { if (projectId === of) { await pickFile(id, true); return; } }
      void shots.sceneStop(of);
    } else if (!r || !['E_CANCEL', 'E_STOPPED'].includes(r.code)) notTaken.set(id, !r ? t('film.blNotTaken', { why: '?' }) : r.code === 'E_KIND' ? t('film.blNotBlend', { name: r.message }) : r.code === 'E_BLENDER' ? t('film.blNotRead', { name: r.name, why: r.message }) : r.code === 'E_BUSY' ? t('film.blPickBusy') : t('film.blNotTaken', { why: r.message || r.code }));
    again(id); void drain();
  }
  /** Blender draws the shots in line, one after the other; then what it could not draw goes to the agent. */ let drawing = false;
  async function drain() {
    const of = projectId; const line = inLine.get(of) || new Map();
    if (drawing || busy || picking || !film || !of || !canBlend() || (!line.size && !wrong.size) || [...jobs.values()].some((j) => j.maker === 'blender' && j.state !== 'failed')) return;
    drawing = true;
    try { for (const [id, how] of line) { line.delete(id); const s = film.shots.find((/** @type {any} */ x) => x.id === id); if (s && s.maker === 'blender' && await render(s, how, line)) return; if (projectId !== of || busy || !film) return; again(id); } } finally { drawing = false; if (projectId === of) paintStates(); }
    const found = [...wrong].filter(([id]) => film.shots.some((/** @type {any} */ x) => x.id === id && x.maker === 'blender')).map(([id, w]) => ({ id, ...w }));
    if (!found.length) { wrong.clear(); void look(); return; }
    const due = thread && owed.get(thread.id);
    if (!await ask(found.map((f) => f.id), '', { text: askRepair(film, found), then: { left: due ? due.left : LOOKS, mend: due ? due.mend : LOOKS, ids: due ? due.ids : found.map((f) => f.id), files: due ? due.files : [], by: due && due.by, told: due ? due.told : [], tries: new Map(found.map((f) => [f.id, f.n + 1])) } })) return;
    wrong.clear(); for (const f of found) { void shots.took(of, f.id); jobSaid(f.id, null); }
  }
  /** One shot, by Blender. @param {any} s @param {{n: number, asked: boolean}} how @param {Map<string, any>} line @returns {Promise<boolean>} Blender has it, or another film's shot, or it waits */
  async function render(s, how, line) {
    const of = projectId; const id = s.id; const here = () => projectId === of && !busy && !!film; const later = () => { line.set(id, how); return true; };      // the agent has begun meanwhile, or another film is open: back in line
    const f = await app.projects.read(of, sourceOf(s)); if (!here()) return later(); if (!f || !f.ok) return false;
    const begun = await app.repo.kvGet(hereKey(of), false);
    if (!begun || await app.repo.kvGet(sceneKey(of, id), null) !== f.text) {
      if (!how.asked || !await app.dialogs.confirm({ title: t('film.blTrustTitle', { name: s.name || id }), body: begun ? t('film.blTrustBody') : t('film.blFilmBody'), ok: t('film.blTrustOk'), danger: true, focus: 'cancel' })) return false;
      await app.repo.kvSet(sceneKey(of, id), f.text); await app.repo.kvSet(hereKey(of), true);
    }
    const { style: styled } = await import('../../../assets/agent-page/lol-styles.mjs'); if (!here()) return later();
    const kit = styled(film.style in STYLES ? film.style : 'affiche', { palette: film.palette, colors: ownColours(film) || undefined }); const now = film.shots.find((/** @type {any} */ x) => x.id === id) || s;
    hows.set(id, { ...how, as: drawnAs(film, now) }); wrong.delete(id); jobSaid(id, { state: 'booking', what: 'film', maker: 'blender' });
    const r = await shots.make(of, id, 'blender', { what: 'film', prompt: f.text, film: { width: Number(film.width) || 1920, height: Number(film.height) || 1080, seconds: Number(now.seconds) || 3 }, ...(ownScene(now) ? { theirs: ownScene(now) } : {}), colours: Object.fromEntries(['a', 'b', 'c', 'd', 'ink', 'white', 'ground'].map((c) => [c, kit.hex(c)])), strict: !how.asked && how.n < MENDS });
    if (projectId !== of) return true;
    if (r && r.ok) { if ((jobs.get(id) || {}).state === 'booking') jobSaid(id, { state: 'running', what: 'film', maker: 'blender' }); return true; }
    if (r && r.code === 'E_STOPPED') { jobSaid(id, null); return false; }
    if (r && r.code === 'E_BUSY') { line.set(id, how); jobSaid(id, null); return true; }      // another film's: asked again at the farm's next tick
    jobSaid(id, { state: 'failed', what: 'film', maker: 'blender', code: r && r.code, why: String((r && r.message) || '?') }); return false;
  }

  // ---- a shot changed by hand, in EffectCraft or AniCraft (LOL_MOTION_PLAN step 4) ---------------------------------------------
  /** The two programs, as main finds them on this computer. @type {any[]} */ let apps = [];
  if (hand) void hand.apps().then((/** @type {any[]} */ l) => { apps = Array.isArray(l) ? l : []; paint(); }, () => {});
  /** What goes on with a shot's work: opening, being drawn, or what went wrong. @type {Map<string, {app: string, state: string, why: string}>} */ const work = new Map();
  /** The programs' buttons, and a switch for each work there is. @param {any} s */
  function byHand(s) {
    const box = make('div', 'film-hand'); const line = make('div', 'film-acts'); line.append(make('span', 'film-label', t('film.openIn')));
    for (const a of apps) {
      const b = button(a.name, `film-open-${a.id}`, () => { void openIn(s, a.id); }, a.here ? t(/** @type {any} */ (OPEN_TIP[a.id])) : a.needs || t('film.notHere', { app: a.name }));
      b.disabled = !a.here || (work.get(s.id) || {}).state === 'opening'; line.append(b);
      if (!a.here && a.page) { const get = make('a', 'film-get', t('film.getApp', { app: a.name })); get.href = a.page; get.target = '_blank'; get.rel = 'noreferrer'; line.append(get); }
    }
    box.append(line);
    for (const a of apps) {
      const h = HANDS[a.id]; if (!h || typeof s[h.key] !== 'boolean') continue;
      const l = make('label', 'film-with'); const c = make('input', ''); c.type = 'checkbox'; c.checked = s[h.key]; c.dataset.app = a.id;
      c.addEventListener('change', () => { void save(setShot(film, s.id, /** @type {any} */ ({ [h.key]: c.checked })), true); });
      l.append(c, make('span', '', t(/** @type {any} */ (WITH[a.id])))); box.append(l);
    }
    return box;
  }
  /** The page draws one shot alone: a film of it, or its pictures. */
  let asked = 0; /** @type {Map<number, (r: {files: ArrayBuffer[], why: string}) => void>} */ const drawn = new Map();
  const shoot = (/** @type {string} */ id, /** @type {'film'|'pictures'} */ what) => new Promise((/** @type {(r: {files: ArrayBuffer[], why: string}) => void} */ done) => { if (!frame) { done({ files: [], why: t('film.handNoPage') }); return; } asked += 1; const n = asked; drawn.set(n, done); win.setTimeout(() => { if (drawn.delete(n)) done({ files: [], why: t('film.handNoPage') }); }, SHOOT_MS); servedTalk(frame).say({ lolMotion: { shoot: { n: asked, id, what } } }); });
  /** The film of a shot, for the program that holds it: made again when what it is drawn from has changed. @param {any} s @returns {Promise<string>} what went wrong */
  async function base(s) {
    if (s.file === 'shot.mp4') return '';                  // its maker made a film already
    const id = projectId; const texts = [];
    for (const f of [...(s.file ? [] : [fileOf(s)]), 'look.mjs']) { const r = paths.includes(f) ? await app.projects.read(id, f) : null; texts.push(r && r.ok ? r.text : ''); }
    const key = baseKey(film, s, texts); const kv = `film-base:${id}:${s.id}`;
    if (paths.includes(`shots/${s.id}/shot.mp4`) && await app.repo.kvGet(kv, null) === key) return '';
    const r = await shoot(s.id, 'film'); if (!r.files.length) return r.why || '?';
    const w = await hand.base(id, s.id, r.files[0]); if (!w || !w.ok) return heldWhy(w, 'effectcraft');
    await app.repo.kvSet(kv, key); return '';
  }
  /** @param {any} s @param {string} app_ */
  async function openIn(s, app_) {
    const id = projectId; const told = (/** @type {string} */ state, why = '') => { if (id !== projectId) return; if (state) work.set(s.id, { app: app_, state, why }); else work.delete(s.id); paint(); };
    if (busy || !film) return;
    told('opening');
    const why = app_ === 'effectcraft' ? await base(s) : ''; const pictures = why || app_ !== 'anicraft' ? { files: [], why } : await shoot(s.id, 'pictures');
    if (why || (app_ === 'anicraft' && !pictures.files.length)) { told('failed', why || pictures.why || '?'); return; }
    const said1 = said.get(s.id); const r = await hand.open(id, s.id, app_, { width: film.width, height: film.height, seconds: (said1 && said1.seconds) || Number(s.seconds) || 3 }, pictures.files);
    if (r && r.ok) told('open'); else told(r && r.code === 'E_OPEN' ? 'open' : 'failed', heldWhy(r, app_));
  }
  /** After the film has played: a shot that a program holds, and that was made again, is given to it again. */
  async function rebase() {
    if (!hand || busy || !film) return; const at = epoch; const page = frame;
    for (const s of film.shots) if (!isChart(s) && paths.includes(`shots/${s.id}/${HANDS.effectcraft.work}`) && (said.get(s.id) || {}).state === 'made') { const why = await base(s); if (at !== epoch || frame !== page) return; if (why) { work.set(s.id, { app: 'effectcraft', state: 'failed', why }); paintStates(); } }
  }
  const onHand = (/** @type {any} */ m) => {
    if (!m || m.projectId !== projectId || !film) return;
    if (m.state === 'drawing') { work.set(m.shotId, { app: m.app, state: 'drawing', why: '' }); paintStates(); return; }
    if (m.state === 'failed') { work.set(m.shotId, { app: m.app, state: 'failed', why: heldWhy(m, m.app) }); paintStates(); return; }
    if (m.state === 'closed') { if ((work.get(m.shotId) || {}).state === 'open') { work.delete(m.shotId); paintStates(); } return; }
    work.delete(m.shotId); void refresh().then(() => { if (!busy) { paint(); mount(); } });
  };
  handHears.add(onHand);

  // ---- a person's notes (FILM_CRAFT_PLAN step 1): the film stops, they mark its picture and write what to change; the note stands under its shot until the agent has followed it
  /** The note being written: over the film, which may be loaded again under it. @type {{id: string, at: number, moment: number, img: HTMLImageElement, box: HTMLElement, where: HTMLElement, why: HTMLElement, marks: any[], layer: any, chart?: boolean}|null} */ let noting = null;
  /** The picture the page was asked for. @type {{n: number, done: (s: any) => void}|null} */ let waited = null; let stills = 0;
  /** The film's own picture, where it is or `by` pictures further. @param {number} by */
  async function stop(by) {
    if (waited || !film || !frame || (!noting && busy)) return;
    const from = noting ? noting.moment : undefined; const page = frame;
    const s = await new Promise((done) => { stills += 1; waited = { n: stills, done }; win.setTimeout(done, SHEET_MS, null); servedTalk(page).say({ lolMotion: { still: { n: stills, by, ...(from === undefined ? {} : { at: from }) } } }); }); waited = null;
    const on = s && s.url && film ? [...said.values()].filter((x) => x.start <= s.at + 1e-6).pop() : null;
    if (!on || !visible) { if (!noting) say(t('film.noteNoPicture')); return; }
    if (!noting) {
      const img = make('img', 'film-still'); img.alt = ''; const box = make('div', 'film-still-box'); box.append(img); box.style.setProperty('--shape', String((Number(film.width) || 16) / (Number(film.height) || 9)));
      const where = make('strong', 'film-note-at'); where.setAttribute('role', 'status'); const why = make('span', 'film-note-why'); const bar_ = make('div', 'film-note-bar'); const steps = make('div', 'film-acts');
      const step = (/** @type {string} */ sign, /** @type {string} */ words, /** @type {number} */ n) => { const b = button(sign, n < 0 ? 'film-note-before' : 'film-note-after', () => { void stop(n); }, words); b.setAttribute('aria-label', words); return b; };
      steps.append(step('◀', t('film.noteBefore'), -1), step('▶', t('film.noteAfter'), 1), where, why); bar_.append(steps);
      const held = make('div', 'film-still-room'); held.append(box); noteBox.replaceChildren(held, bar_); noteBox.hidden = false;
      /** @type {any[]} */ const marks = []; const layer = createLayer(doc, box, bar_, { marks, words: { comment: t('film.notePlaceholder'), send: t('film.noteKeep') }, onSend: (words) => { void keepNote(words); }, onClose: closeNote });
      noting = { id: '', at: 0, moment: 0, img, box, where, why, marks, layer };
    }
    noting.img.src = s.url; noting.chart = s.chart; noting.moment = s.at; noting.id = on.id; noting.at = Math.round((s.at - on.start) * 100) / 100; paintNote(); paintStates();
  }
  function closeNote() { if (!noting) return; const n = noting; noting = null; n.layer.destroy(); noteBox.hidden = true; noteBox.replaceChildren(); paintStates(); }
  noteBox.addEventListener('keydown', (/** @type {KeyboardEvent} */ e) => { const by = e.key === 'ArrowLeft' ? -1 : e.key === 'ArrowRight' ? 1 : 0; const at = /** @type {any} */ (e.target); if (!by || (at.tagName === 'TEXTAREA' && at.value)) return; e.preventDefault(); void stop(by); });
  /** Which shot, at what moment, and why this one cannot be noted. */
  function paintNote() {
    if (!noting || !film) return; const i = film.shots.findIndex((/** @type {any} */ x) => x.id === /** @type {any} */ (noting).id); const s = film.shots[i];
    noting.where.textContent = s ? t('film.noteWhere', { n: i + 1, name: s.name || s.id, s: noting.at }) : '';
    const why = !s || stateOf(s, paths, null, []).state === 'todo' ? t('film.noteToMake') : s.file && !s.maker ? t('film.noteBrought') : busy ? t('film.noteBusy') : '';
    noting.why.textContent = why; noting.layer.send.disabled = !!why;
  }
  /** @param {string} words */
  async function keepNote(words) {
    const n = noting; const what = words.replace(/\s+/g, ' ').trim(); if (!n || !film || busy || await app.filmTables.stops(n.layer.comment) || noting !== n) return; if (!what) { n.layer.comment.focus(); return; }
    if (what.length > MOST.shot) { n.why.textContent = t('film.tooLong', { n: what.length.toLocaleString('en'), most: MOST.shot.toLocaleString('en') }); return; }
    const of = projectId; const s = film.shots.find((/** @type {any} */ x) => x.id === n.id); if (!s) return; n.layer.busy(true);
    const c = make('canvas'); const k = Math.min(1, NOTE_EDGE / Math.max(n.img.naturalWidth, n.img.naturalHeight)); c.width = Math.round(n.img.naturalWidth * k); c.height = Math.round(n.img.naturalHeight * k);
    const g = c.getContext('2d'); g.drawImage(n.img, 0, 0, c.width, c.height); g.scale(c.width / n.box.clientWidth, c.height / n.box.clientHeight); drawMarks(g, n.marks); const where = placesOf(n.marks, n.box.clientWidth, n.box.clientHeight); const seen = !!n.chart || isChart(s); const picture = seen ? '' : annotationName(new Date(), paths);      // a picture where a chart is seen would show the person's table to the model: the words and the place are enough
    const w = seen ? { ok: true } : await aside(of, picture, c.toDataURL('image/jpeg', 0.85)); if (projectId !== of || noting !== n) return;
    if (!w.ok) { n.layer.busy(false); n.why.textContent = t('film.noteFailed', { why: String(w.message || '?').replace(/\.+$/, '') }); return; }
    if (picture) paths.push(picture); const now = film && film.shots.find((/** @type {any} */ x) => x.id === s.id); const ok = !!now && await save(setShot(film, s.id, /** @type {any} */ ({ notes: [...notesOf(now), { at: n.at, what, ...(where ? { where } : {}), ...(picture ? { picture } : {}) }] })), false);
    if (!ok && picture) void app.projects.remove(of, picture); if (noting !== n) return; if (!ok) { n.layer.busy(false); paintNote(); return; }
    closeNote(); if (seen) say(t('film.noteChart')); else if (s.maker === 'comfyq') say(cardOf(s) ? t('film.cdNote') : t('film.noteComfyq'));
  }
  /** A marked picture, in the film's folder but not in its saved versions: it goes when the note is followed. @param {string} of @param {string} rel @param {string} url @returns {Promise<{ok: boolean, message?: string}>} */
  async function aside(of, rel, url) {
    const had = await app.projects.read(of, '.gitignore'); const text = had && had.ok ? had.text : ''; const line_ = 'refs/annotations/';
    if (!text.split(/\r?\n/).includes(line_)) { const w = await app.projects.write(of, '.gitignore', `${text}${text && !text.endsWith('\n') ? '\n' : ''}${line_}\n`); if (!w || !w.ok) return w || { ok: false }; }
    return await app.projects.writeBinary(of, rel, url.replace(/^data:[^,]*,/, '')) || { ok: false };
  }
  /** The marked pictures, read once. @type {Map<string, string>} */ const shown = new Map();
  /** @param {HTMLImageElement} img @param {string} rel a picture of the film's folder, or none */
  function seePicture(img, rel) {
    const of = projectId; img.hidden = !rel || !paths.includes(rel); if (img.hidden) return; img.dataset.rel = rel; if (shown.has(rel)) { img.src = /** @type {string} */ (shown.get(rel)); return; }
    void app.projects.readBinary(of, rel).then((/** @type {any} */ r) => { if (!r || !r.ok || projectId !== of) return; const url = `data:image/jpeg;base64,${r.base64}`; shown.set(rel, url); if (img.dataset.rel === rel) img.src = url; });
  }
  /** @param {any} s @param {any[]} notes */
  function notesUnder(s, notes) {
    const ul = make('ul', 'film-notes'); const of = projectId;
    for (const n of notes) {
      const li = make('li', 'film-note-line'); const img = make('img', 'film-note-pic'); img.alt = ''; img.hidden = !n.picture || !paths.includes(n.picture);
      if (!img.hidden) seePicture(img, n.picture);
      const off = button('×', 'film-note-off', () => { const now = film && film.shots.find((/** @type {any} */ x) => x.id === s.id); if (now) void save(setShot(film, s.id, /** @type {any} */ (withoutNotes(now, [n]))), false).then((ok) => { if (ok && n.picture) void app.projects.remove(of, n.picture); }); }, t('film.noteOff')); off.setAttribute('aria-label', t('film.noteOff')); off.disabled = busy;
      const words = make('span', 'film-note-what'); words.append(make('b', '', t('film.seconds', { n: n.at })), ` ${n.what}`); li.append(img, words, off); ul.append(li);
    }
    return ul;
  }

  function pick(/** @type {string} */ id) {
    picked = picked === id ? '' : id;
    const s = said.get(id);
    if (picked && s && frame) servedTalk(frame).say({ lolMotion: { go: s.start + (film && film.shots.some((/** @type {any} */ x) => x.id === id && isChart(x)) ? s.seconds * 0.75 : Math.max(settled(s.seconds), Math.min(s.seconds * 0.4, 1.5))) } });
    paint();
  }

  function paintStates() {
    if (!film) return;
    const g = thread ? guards.get(thread.id) : null; const missing = toDraw(film, paths).length;
    for (const s of film.shots) {
      const row = rows.get(s.id); if (!row) continue;
      let { state, why } = stateOf(s, paths, said.get(s.id) || null, faults);
      const theirs = s.maker === 'comfyq'; const blend = s.maker === 'blender'; const job = theirs || blend ? jobs.get(s.id) : null; const next = !job && (blend ? canBlend() && waits(s.id) : theirs && lined(s.id)); const calm = job ? job.state !== 'failed' : blend ? !why && !flaws.has(s.id) : next || (!!cardOf(s) && !s.file);
      if (busy && !theirs && ((g && g.ids.includes(s.id)) || (state === 'todo' && !(g && g.ids.length)))) { state = 'busy'; why = ''; }
      if (next || (job && job.state !== 'failed')) state = 'busy';
      if (blend && !why && !busy) why = next ? t('film.blNext') : !s.file ? (ownScene(s) && !paths.includes(ownScene(s).replace(/md$/, 'blend')) ? t('film.blNoCopy') : paths.includes(sourceOf(s)) ? (!bl.here ? t('film.blMissing') : !bl.on ? t('film.blOff') : t('film.blReady')) : '') : flaws.has(s.id) ? t('film.blFlaws', { why: flaws.get(s.id) || '' }) : s.blender && s.blender.as && s.blender.as !== drawnAs(film, s) ? t('film.blStale') : '';
      const card = cardOf(s); if (theirs && next) why = t('film.cqLined'); else if (card && !why && !s.file && !job && s.id !== picked) why = t('film.cdWaits', { card: cardName(s) });
      row.state.textContent = t(/** @type {any} */ (STATE_NAME[state])); row.state.dataset.state = state;
      const w = work.get(s.id); const long = handLength(s, said.get(s.id)); const app_ = w ? APP_NAME[w.app] : '';
      if (w) why = w.state === 'failed' ? t('film.handFailed', { app: app_, why: w.why }) : t(/** @type {any} */ (HAND_STATE[w.state]), { app: app_ });
      else if (!why && long) why = t('film.handLength', { app: APP_NAME[long.app], is: long.is, shot: long.shot });
      if (job) why = jobWords(job);
      row.why.textContent = why; row.why.hidden = !why; row.why.classList.toggle('is-calm', w && !job ? w.state !== 'failed' : calm);
    }
    rest.hidden = !missing || busy; rest.textContent = missing === 1 ? t('film.makeRest1') : t('film.makeRest', { n: missing });
    const due = notedIn(film); fix.hidden = !due.length || busy; fix.textContent = due.length === 1 ? t('film.fix1') : t('film.fix', { n: due.length }); blind.hidden = fix.hidden || seesPictures(app.farm, chatModel());
    stopLook.hidden = !looking; annotate.disabled = busy || !frame || !!noting; paintNote();
    if (busy) say(t('film.busy'));
    else say([refused, rests ? t('film.rests') : '', wrongIn(film), backNote.get(projectId) || '', looking ? t('film.looking') : lookNote].filter(Boolean).join(' '));      // what the page found, it says itself, under the film
  }

  /** The list, written down: the next write, a message to the agent and a panel that opens wait for it (projects/bridge.mjs). @param {any} next @param {boolean} shown the film looks otherwise: play it again @param {boolean} [quiet] the fields on screen stay as they are @param {{write: () => Promise<any>, name: string}} [word] a word of a shot's program, written before the list and in the same version */
  async function save(next, shown, quiet, word) {
    if (busy || !projectId || next === film) return next === film;
    const was = film; film = next;
    const id = projectId;
    const mine = writeByHand(id, async () => { const one = word ? await word.write() : null; return one && !one.ok ? one : app.projects.write(id, 'film.json', filmText(next)); });
    const w = await mine;
    if (word && !(w && w.ok)) { if (film === next) film = was; return false; }
    if (!w || !w.ok) { say(t('film.failed', { why: String((w && w.message) || '') })); return false; }
    if (door) void door.commit(projectId, word ? word.name : 'film.json');
    if (!quiet) paint(); else count.textContent = t('film.shots', { n: film.shots.length, s: Math.round(total() * 10) / 10 });
    if (shown) mount();
    astray(); return true;
  }
  async function addOne() {
    if (!film) return;
    const r = addShot(film, { name: t('film.addName'), ask: t('film.addAsk'), seconds: 3 }, paths);
    picked = r.id;
    if (await save(r.film, true)) { const li = rows.get(r.id); const area = li && li.li.querySelector('textarea'); if (area) { /** @type {any} */ (area).select(); area.focus(); } }
  }

  /** The chat's model, which writes the film. */
  const chatModel = () => { const caps = app.farm && app.farm.get ? app.farm.get() : null; return (app.picker && app.picker.value && app.picker.value()) || (caps && caps.defaultModel) || ''; };
  /** Those shots, by the agent; every other file of the film is kept aside, and put back if it moves. @param {string[]} ids @param {string} [change] @param {{text: string, then: {left: number, ids?: string[], files?: string[], by?: string, told?: string[], tries?: Map<string, number>}}} [found] what the look or Blender found, in place of the panel's own request, and what is left after it @returns {Promise<boolean>} asked */
  /** Why the last press was refused: on screen until the agent is free (the farm's tick), whatever the film's page says meanwhile. */ let refused = '';
  /** The requests the person made with the panel: one that the film was preparing by itself gives way to them. */ let wished = 0;
  /** A request on its way to the agent: the panel is at work from now, not from the first word. @param {string} id its chat @param {string} text @param {any} guard */
  function leave(id, text, guard) {
    guards.set(id, guard); const tell = (/** @type {boolean} */ on) => { for (const f of [...workHears]) f(id, on); }; tell(true);
    void Promise.resolve(app.controller.send({ threadId: id, text })).catch(() => {}).then(() => { if (guards.get(id) !== guard || app.controller.isStreaming()) return; guards.delete(id); tell(false); });
  }
  const onWork = (/** @type {string} */ id, /** @type {boolean} */ on) => { if (thread && thread.id === id) { if (on) turns += 1; busy = on; paint(); } }; workHears.add(onWork);
  /** @type {(ids: string[], change?: string, found?: any) => Promise<boolean>} */ const ask = async (...a) => { if (a[2]) return askNow(...a); asking += 1; try { return await askNow(...a); } finally { asking -= 1; } };
  async function askNow(/** @type {string[]} */ ids, /** @type {string} */ change = '', /** @type {any} */ found = undefined) {
    if (!film || !thread || !ids.length) return false;
    // A turn goes on when another film or LOL Vibe is opened, and the farm answers this computer one at a time: a press refused for that says so. Not one pressed as the last reply is being put away: it waits for its place, as a message does.
    if (app.controller.isStreaming() || (app.gov && !app.gov.canStart('foreground') && !app.controller.isEnding())) { if (!found) { refused = app.controller.isStreaming() ? t('film.elsewhere') : (app.gov.holdNote && app.gov.holdNote()) || t('ask.busy'); paintStates(); } return false; }
    if (noAgent) { say(t('project.notInstalled')); return false; }      // the row over the film has the button
    if (!found) wished += 1; const wish = wished;
    await lastByHand(projectId); if (!film) return false;
    const its = change && film.shots.find((/** @type {any} */ x) => x.id === ids[0]);
    if (its && !await save(setShot(film, its.id, /** @type {any} */ (keepChanges([...changesOf(its), change]))), false, true)) return false;      // kept with the shot: the look reads it, and so does the next redo
    /** @type {Map<string, string>} */ const files = new Map(); let then = film;
    do {      // read again when the list changed meanwhile: what a person sets until the request leaves is theirs, and is not put back after it
      then = film; await lastByHand(projectId); files.clear(); const page = await app.projects.read(projectId, 'index.html');
      files.set('index.html', page && page.ok && page.text.includes('/lol-film.mjs') ? page.text : indexHtml(then.lang));
      for (const rel of guarded(paths, then, ids)) { const r = await app.projects.read(projectId, rel); if (r && r.ok) files.set(rel, r.text); }
    } while (film && film !== then);
    if (!film || busy || wish !== wished || !thread || app.controller.isStreaming()) return false;      // another request left while this one was being written
    const id = thread.id; const guard = { projectId, files, ids, change: found ? '' : change || '', notes: found ? [] : film.shots.filter((/** @type {any} */ x) => ids.includes(x.id)).flatMap((/** @type {any} */ x) => notesOf(x).map((n) => ({ ...n, id: x.id, source: sourceOf(x) }))) };
    backNote.delete(projectId); refused = ''; if (found) mending.set(id, found.then);
    const one = ids.length === 1 && film.shots.find((/** @type {any} */ x) => x.id === ids[0]); const made = !!one && paths.includes(sourceOf(one));
    const text = found ? found.text : askShots(film, ids, { change, made, pictures: seesPictures(app.farm, chatModel()) ? paths : [] });
    leave(id, text, guard); return true;
  }

  styleSel.addEventListener('change', () => { if (film) void save({ ...film, style: styleSel.value, palette: /** @type {any} */ (STYLES)[styleSel.value][0] }, true).then(() => { if (inOwn.open) inOwn.tell(); }); });      // a person's own colours stay
  colourSel.addEventListener('change', async () => {
    if (!film || colourSel.value === OWN) return; const v = colourSel.value; if (v !== EDIT) { inOwn.close(); void save({ ...film, palette: v, colors: undefined }, true); return; }
    const mine = ownColours(film); const from = mine || await fiveOf(film.style in STYLES ? film.style : 'affiche', film.palette); if (!film) return; paintColours(colourSel, styleSel.value, mine ? OWN : film.palette); void inOwn.show(from);
  });
  letterSel.addEventListener('change', () => { if (film) void save({ ...film, letters: letterSel.value || undefined }, true); });

  // ---- the film, playing --------------------------------------------------------------------------------------------------------
  function unmount() { endLook(); if (waited) waited.done(null); for (const f of drawn.values()) f({ files: [], why: t('film.handNoPage') }); drawn.clear(); if (frame) { frame.remove(); frame = null; } said = new Map(); faults = []; checked = false; rests = false; }
  function mount() {
    unmount(); void seeWords();
    if (!visible || !serveUrl || !film || !film.shots.length || !paths.includes('index.html')) { paintStates(); return; }
    reloads += 1; mountedAt = app.now();
    frame = servedFrame(doc, `${serveUrl}index.html?r=${reloads}#motion`, t('film.preview'));
    frame.className = 'film-page';
    frameBox.replaceChildren(frame);
    paintStates();
  }
  const onMessage = (/** @type {MessageEvent} */ e) => {
    if (!frame || !servedTalk(frame).from(e)) return;
    const m = heard(e.data); if (!m) return;
    if (m.shots) { said = new Map(m.shots.map((s) => [s.id, s])); paintStates(); if (stopOn) { showWords(stopOn); stopOn = ''; } }
    if (m.picture) {
      pictures.set(m.picture.id, m.picture.url); const row = rows.get(m.picture.id); if (row) row.img.src = m.picture.url;
      if (film && film.shots[0] && film.shots[0].id === m.picture.id) void app.repo.kvSet(cover(projectId), m.picture.url);
    }
    if (m.at != null) for (const [id, row] of rows) { const s = said.get(id); row.li.classList.toggle('is-now', !!s && m.at >= s.start && m.at < s.start + s.seconds); }
    if (m.rests) { rests = true; checked = false; paintStates(); }
    if (m.checked) { checked = true; rests = false; faults = m.faults || []; paintStates(); void look(); void rebase(); }
    if (m.shot) { const f = drawn.get(m.shot.n); drawn.delete(m.shot.n); if (f) f(m.shot); }
    if (m.sheet && looking) looking.sheet(m.sheet);
    if (m.still && waited && waited.n === m.still.n) waited.done(m.still);
  };
  win.addEventListener('message', onMessage);

  // ---- the look: small pictures of the shots the agent has just drawn go to the farm's model, which says what is wrong in them, and the
  // agent corrects those shots. LOOKS times at most, in LOL Motion only, and never for a model that sees no pictures.
  /** @type {{ctl: AbortController, sheet: (s: {n: number, url: string}) => void}|null} */ let looking = null; let lookNote = '';
  function endLook() { if (!looking) return; const l = looking; looking = null; l.ctl.abort(); l.sheet({ n: -1, url: '' }); paintStates(); }
  async function look() {
    const due = thread && owed.get(thread.id);
    if (!due || looking || busy || blends() || !visible || !checked || !frame || !film || !inMotion() || !app.ask || !app.state.pageVisible) return;
    const id = thread.id; const at = epoch; const of = film; const page = frame;
    const model = chatModel();
    const ids = drawnBy(of, due.files).filter((/** @type {string} */ s) => (!due.ids.length || due.ids.includes(s)) && !byHandNow.has(s));
    // First what the page found by itself: the agent corrects it before any picture is looked at, LOOKS times at most.
    const wrote = due.files.some((/** @type {string} */ f) => /(^|[\\/])film\.json$/.test(f)); const charts = of.shots.filter((/** @type {any} */ s) => wrote && isChart(s) && (!due.ids.length || due.ids.includes(s.id))).map((/** @type {any} */ s) => s.id);      // of a chart, only a mistake in its line
    const worded = of.shots.filter((/** @type {any} */ s) => takesWords(s) && wordsOver(s)).map((/** @type {any} */ s) => s.id);      // what the page finds on them is about the words over them, and those are not in the scene the agent writes
    const faulty = [...said.values()].filter((s) => ids.includes(s.id) || (s.state === 'broken' && charts.includes(s.id))).flatMap((s) => (s.state === 'broken' ? [String(s.why || '')] : worded.includes(s.id) ? [] : faultsOf(s, faults)).map((what) => ({ id: s.id, what })));      // a shot that stopped with an error says it itself
    if (faulty.length && due.mend > 0) {
      if (!app.gov.canStart('background')) return;       // every seat is taken: asked at the farm's next tick
      owed.delete(id);
      const went = await ask([...new Set(faulty.map((f) => f.id))], '', { text: askFaults(of, faulty), then: { left: due.left, mend: due.mend - 1, again: true, ids: due.ids, files: due.files, by: due.by, told: due.told, tries: new Map([...hows].map(([k, h]) => [k, h.n])) } });
      if (!went && !owed.has(id)) owed.set(id, due);
      return;
    }
    if (!due.left || !seesPictures(app.farm, model)) { owed.delete(id); lookNote = due.left ? '' : t('film.lookTwice'); paintStates(); return; }
    const sheets = ids.length ? momentsOf([...said.values()], ids) : [];
    if (!sheets.length) { owed.delete(id); return; }
    if (!app.gov.canStart('background')) return;       // every seat is taken: nothing is drawn, and it asks again at the farm's next tick
    lookNote = '';
    /** @type {(s: {n: number, url: string}) => void} */ let got = () => {};
    const mine = looking = { ctl: new AbortController(), sheet: (/** @type {{n: number, url: string}} */ s) => got(s) };
    paintStates();
    /** @type {string[]} */ const images = [];
    for (const [i, cells] of sheets.entries()) {
      // A page that never answers (it crashed, or its lol-film.mjs is an older one): no look, and no message.
      const url = await new Promise((done) => { win.setTimeout(done, SHEET_MS, ''); got = (s) => { if (s.n === i || s.n === -1) done(s.url); }; servedTalk(page).say({ lolMotion: { sheet: { n: i, first: cells[0].n, times: cells.map((c) => c.at) } } }); });
      if (looking !== mine) return;
      if (!url) break;
      images.push(url);
    }
    const cells = sheets.flat(); const chat = due.by ? (await app.repo.getPath(id, due.by)).pop() : null; if (looking !== mine) return;
    // It thinks first: a minute or two. Without, three remarks in four were wrong, on good films too (eleven films judged by eye, 2026-12-30).
    const r = images.length === sheets.length ? await app.ask.json({ task: 'film-look', prompt: askLook(of, cells, [...(chat && chat.role === 'user' ? [chat.content] : []), ...due.told]), images, schema: LOOK_SCHEMA, think: true, maxTokens: 16384, model: model || null, signal: mine.ctl.signal, priority: 'background', cache: false }) : null;
    if (looking !== mine) return;
    looking = null;
    if (r && !r.ok && r.error && r.error.kind === 'busy') { paintStates(); return; }       // no free seat, or the window is away: asked again at the farm's next tick
    owed.delete(id);
    const found = r && r.ok ? readLook(r.value, cells) : null;
    if (found && !found.length) lookNote = t('film.lookFine');
    paintStates();
    if (!found || !found.length || at !== epoch || busy || app.controller.isStreaming()) return;
    await ask(ids.filter((/** @type {string} */ s) => found.some((f) => f.id === s)), '', { text: askMend(film, found), then: { left: due.left - 1, mend: due.mend, by: due.by, told: due.told, tries: new Map([...hows].map(([k, h]) => [k, h.n])) } });
  }

  /** The list as it was when the agent's turn began: it is read again in the middle of the turn, without the person's choices on what was done by hand. @type {any} */ let before = null; /** @type {string[]} the files of that moment */ let hadFiles = [];
  /** The folder as it is now. @returns {Promise<boolean>} a file came or went */
  async function refresh() {
    /** A work done by hand that is new in the folder is written in the list in memory, whichever way this ends. */
    const works = async () => { if (film && !busy) { const h = tidyCharts(withHands(film, paths, before || was, before ? hadFiles : undefined), heads); before = null; if (h !== film) await save(h, false); } };
    const at = epoch; if (lastEnding()) { await lastEnding(); if (at !== epoch) return false; }
    const was = film; const id = projectId; const wrote = lastByHand(id); if (wrote && !film) say(t('project.working')); await wrote;      // Go back and Pull too, which bring files and take some away
    const r = await app.projects.listFiles(id); const l = await tablesOf(id);
    if (at !== epoch) return false; heads = l;
    const next = r && r.ok ? r.files.map((/** @type {any} */ f) => f.path) : [];
    const moved = next.length !== paths.length || next.some((/** @type {string} */ p) => !paths.includes(p));
    paths = next;
    const f = await app.projects.read(id, 'film.json');
    if (at !== epoch) return false;
    if (lastByHand(id) !== wrote) { paintStates(); await works(); return moved; }      // changed by hand meanwhile: the list in memory is the newer one
    const got = f && f.ok ? readFilm(f.text) : { ok: false, why: String((f && f.message) || '') };
    const same = got.ok && film && filmText(/** @type {any} */ (got).film) === filmText(film);
    // A list half written, while the agent writes it: the last good one stays on screen.
    if (got.ok) film = /** @type {any} */ (got).film; else if (!busy) { film = null; filmWhy = t('film.badList', { why: /** @type {any} */ (got).why }); }
    if (!same) paint(); else paintStates();
    await works();
    return moved || !same;
  }

  /** @param {any} ctx */
  async function load(ctx) {
    epoch += 1; const at = epoch;
    const own = ctx && ctx.thread; thread = own || (app.controller.current().thread) || null;
    const id = (ctx && ctx.studio && ctx.studio.projectId) || (own && own.studio && own.studio.projectId) || '';
    if (id !== projectId) { unmount(); closeNote(); inOwn.close(); shown.clear(); projectId = id; film = null; before = null; filmWhy = ''; paths = []; picked = ''; lookNote = ''; refused = ''; work.clear(); jobs.clear(); agents.clear(); hows.clear(); wrong.clear(); flaws.clear(); notTaken.clear(); scenes = []; serveUrl = ''; pictures.clear(); rows = new Map(); texts = new Map(); byHandNow.clear(); stopOn = ''; unsaid.hidden = true; unfolded.clear(); tried.clear(); said_.clear(); tables = []; }
    if (projectId) {
      const meta = await app.projects.meta(projectId);
      if (at !== epoch) return;
      projectName = meta && meta.ok ? meta.project.name : '';
      if (!meta || !meta.ok || meta.project.kind !== 'film') { projectId = ''; homeNote.textContent = meta && !meta.ok ? t('film.gone') : t('film.notFilm'); }
    }
    if (hand) void hand.watch(visible ? projectId : ''); void filmTables.paint();
    if (!projectId) { unmount(); paint(); await paintHome(); return; }
    void agent.check();
    const back = lastEnding(); if (back) { if (!film) say(t('project.working')); await back; if (at !== epoch) return; }      // opened as a reply ends: until the person's own is put back the list is the agent's, and theirs to change only after
    busy = app.controller.isStreaming() && (!!thread && guards.has(thread.id) || busy);
    if (door) { const s = await door.serve(projectId); if (at !== epoch) return; serveUrl = s && s.ok ? s.url : ''; }
    await refresh();
    if (at !== epoch) return;
    await seeScenes(); if (at !== epoch) return;
    if (shots) { const l = await shots.of(projectId); if (at !== epoch) return; for (const [k, j] of [...jobs]) if (!['writing', 'booking'].includes(j.state)) jobs.delete(k); for (const j of Array.isArray(l) ? l : []) { jobs.set(j.shotId, j); if (j.state === 'failed') lost(j.shotId); } }
    paint(); mount(); void seeBlender(); void landed().then(drain).then(bookNext);
  }

  /** While the agent works, at the farm's tick (every 4 s): the list fills as its files arrive. */
  let came = false;
  async function watch() {
    if (!visible || !busy || !projectId || over === turns) return;
    came = (await refresh()) || came;
    if (came && busy && over !== turns && visible && app.now() - mountedAt > RELOAD_MS) { came = false; mount(); }
  }
  const mineNow = (/** @type {any} */ p) => !!(p && p.message && thread && p.message.threadId === thread.id && projectId);
  const offs = [
    app.bus.on(EV.STREAM_START, (/** @type {any} */ p) => { if (!mineNow(p)) return; if (!mending.has(thread.id)) byHandNow.clear(); unsaid.hidden = true; endLook(); lookNote = ''; if (!before) { before = film; hadFiles = paths; } turns += 1; busy = true; came = false; paint(); }),
    app.bus.on(EV.FARM_TICK, () => { if (refused && !app.controller.isStreaming() && (!app.gov || app.gov.canStart('foreground'))) { refused = ''; paintStates(); } void watch(); void look().then(bookNext); if (visible && projectId) void seeBlender().then(drain); if (hasComfyq() !== could) { could = hasComfyq(); guides.clear(); if (picked) again(picked); } }),
    app.bus.on(EV.STREAM_END, async (/** @type {any} */ p) => {
      if (!mineNow(p)) return;
      const id = thread.id; const turn = over = turns; await lastEnding();
      if (!thread || thread.id !== id) return;
      unmount();      // with the page of before the reply goes what it said: read at the farm's tick in the moment before the new one, it sent back a mistake already corrected, and a new one never
      if (p.message.status !== 'done') for (const [k, j] of [...jobs]) if (agents.has(k) && j.state === 'waiting') void unbook(k);      // a stopped agent leaves nothing in ComfyQ's line
      // At work until the agent's list is read: free with the one of before, whatever is written then (a shot that lands) could put it back over the agent's.
      await refresh().catch(() => false); if (!thread || thread.id !== id) return; if (turn === turns) busy = false;
      await refresh(); paint(); mount(); void landed().then(drain).then(bookNext);
    }),
  ];

  return {
    show(/** @type {any} */ ctx) { visible = true; void load(ctx); },
    hide() { visible = false; unmount(); if (hand) void hand.watch(''); },
    onThread(/** @type {any} */ ctx) { void load(ctx); },
    destroy() { Object.assign(begun, { about: about.value, style, format, length: length.value, palette: newOwn.open ? paletteThen : colours.value, own: newOwn.now() }); visible = false; epoch += 1; busy = false; unmount(); closeNote(); handHears.delete(onHand); shotsHear.delete(onJob); workHears.delete(onWork); if (hand) void hand.watch(''); win.removeEventListener('message', onMessage); for (const off of offs) if (typeof off === 'function') off(); agent.off(); filmTables.off(); if (app.root) app.root.classList.remove('is-film-start'); host.replaceChildren(); },
    debug: { state: () => ({ says: note.textContent, tables: filmTables.shown(), projectId, picked, busy: busy || asking > 0, checked, rests, faults: faults.slice(), paths: paths.slice(), film, states: [...rows].map(([id, r]) => [id, r.state.dataset.state]), pictures: [...pictures.keys()], reloads, back: backNote.get(projectId) || '', looking: !!looking, look: lookNote, noting: noting && { id: noting.id, at: noting.at }, work: [...work].map(([id, w]) => [id, w.app, w.state, w.why]), jobs: [...jobs].map(([id, j]) => [id, j.state, j.what, j.file || j.why || '']), apps, owed: thread ? owed.get(thread.id) || null : null }) },
  };
}
