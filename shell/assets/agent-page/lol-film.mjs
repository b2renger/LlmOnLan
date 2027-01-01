// lol-film.mjs — the page of a film made in LOL Motion (LOL_MOTION_PLAN steps 2 and 5; the motion skill).
//
// A film is a list, film.json, and one file a shot. The project's index.html is one line that loads this file, and nobody
// edits it. This file reads the list, loads each shot by itself, and gives them to lol-motion.mjs:
//
//   film.json            { "title", "lang", "width", "height", "style", "palette", "colors", "letters", "sound", "shots": [
//                          { "id": "01-depart", "name": "Le départ", "seconds": 4, "ask": "Lina part à vélo.", "file": "shot.mp4" } ] }
//                         "colors": { "ground", "ink", "a", "b", "c" }, each '#rrggbb', are a person's own, in the place of the palette (lol-colours.mjs);
//                         a line's "black": 0.5 ends its shot in black, in half a second, whoever made it; the shot's own file may say it too, and is heard first
//   shots/<id>/shot.mjs  export default (k) => ({ draw(g, t, s) { … } })        // k: the film's style. May be async
//                        or export default (k) => ({ things(t, seconds) { … }, words, ground … }): lol-stage.mjs places the camera and draws it
//   shots/<id>/<file>    or a film or a picture somebody made elsewhere, when the list names it: ComfyQ's too ("maker": "comfyq"), over whose
//                        pictures the camera goes slowly, and Blender's ("maker": "blender"); a card while they have made none
//   "words": "A title\nA line"  over that film or picture, whoever made it, the page writes these words in the film's style; a shot with a program or a
//                        chart has its own words, and this is not read there
//   "chart": { … }       or no file at all: a line with a chart is drawn from a table the person gave (lol-chart.mjs). The table is on this computer
//                        only, its rows go to nobody, and what is wrong with one is said with the names of its columns
//   shots/<id>/effect.mp4, over.webp   what a person made of the shot in EffectCraft (it takes the shot's place) and in AniCraft (it goes
//                        over it), when its line says "effect": true, "over": true. The shot under them is still made and made again
//
// A shot not made yet is a card with its sentence, and one that is broken is a card with what went wrong, said to the page
// check (console.error): the others play. The window that holds the page (ui/film-panel.mjs) hears what the film is made of, and
// may ask for a moment of it, or for small pictures of some moments on one sheet. Its words are only { lolMotion: { go: seconds } } and
// { lolMotion: { sheet: { n, first, times } } }, n being its own number for that sheet; { lolMotion: { shoot: { n, id, what } } }, one shot
// alone as an .mp4 ('film') or as pictures ('pictures'), for the program a person opens it in; and { lolMotion: { still: { n, by, at } } }, the film
// stopped where it is, or `by` pictures from the moment `at`, and that picture, for a person who marks it.

import { film, style, clip, picture, framesOf } from './lol-motion.mjs';
import { FIVE, readColors } from './lol-colours.mjs';
import { overPicture } from './lol-styles.mjs';
import { wordsOver } from './lol-shapes.mjs';

const FR = /^fr/i.test(document.documentElement.lang || '');
const ID = /^[a-z0-9][a-z0-9-]{0,60}$/;
const tell = (/** @type {any} */ m, /** @type {ArrayBuffer[]} */ given = []) => { if (parent !== window) parent.postMessage({ lolFilm: m }, '*', given); };   // the window is a file:// page: it has no origin to name
const say = (/** @type {string} */ s) => { setTimeout(console.error, 0, s); };                                // the page check hears it, with no line of this file

/** A card in place of a shot. @param {string} big @param {string} small @param {boolean} [wrong] */
const card = (big, small, wrong = false) => ({ still: true, enter: 'cut', draw(/** @type {any} */ g, /** @type {number} */ _t, /** @type {{width: number, height: number}} */ s) {
  const W = s.width; const H = s.height; const unit = Math.min(W, H);
  g.lolQuiet = true;                                                          // not words of the film: the check leaves them alone
  g.fillStyle = wrong ? '#3a1d1d' : '#20242e'; g.fillRect(0, 0, W, H);
  g.textAlign = 'center'; g.textBaseline = 'middle';
  /** @param {string} text @param {number} size @param {number} y @param {string} color */
  const lines = (text, size, y, color) => {
    g.font = `${size}px "Segoe UI", system-ui, sans-serif`; g.fillStyle = color;
    /** @type {string[]} */ const out = ['']; for (const w of text.slice(0, 600).split(/\s+/)) { const last = out[out.length - 1]; if (last && g.measureText(`${last} ${w}`).width > W * 0.8) out.push(w); else out[out.length - 1] = last ? `${last} ${w}` : w; }
    out.slice(0, 6).forEach((l, i) => g.fillText(l, W / 2, y + i * size * 1.3));
  };
  lines(big, unit * 0.075, H * 0.36, '#ffffff'); lines(small, unit * 0.042, H * 0.52, wrong ? '#ffc48a' : '#b9bfcd');
  g.lolQuiet = false;
} });

/** A film or a picture made elsewhere, cut to fill the picture. `goes`: the camera goes slowly over a picture, in (1) or out (-1). @param {string} at @param {any} s @param {number} [goes] */
async function brought(at, s, goes = 0) {
  const cover = (/** @type {any} */ g, /** @type {any} */ c, /** @type {any} */ o) => { const w = c.videoWidth || c.naturalWidth || c.width; const h = c.videoHeight || c.naturalHeight || c.height; const z = Math.max(o.width / w, o.height / h); g.drawImage(c, (o.width - w * z) / 2, (o.height - h * z) / 2, w * z, h * z); };
  if (/\.(png|jpe?g|webp|gif|svg)$/i.test(at)) { const p = await picture(at); const all = s.seconds || 3;
    return { still: true, seconds: all, draw: (/** @type {any} */ g, /** @type {number} */ t, /** @type {any} */ o) => { const far = Math.min(1, Math.max(0, t / all)); const z = goes ? 1.01 + 0.09 * (goes > 0 ? far : 1 - far) : 1; g.save(); g.translate(o.width / 2, o.height / 2); g.scale(z, z); g.translate(-o.width / 2, -o.height / 2); cover(g, p, o); g.restore(); } }; }
  const c = await clip(at); return { still: true, seconds: s.seconds || c.seconds, draw: async (/** @type {any} */ g, /** @type {number} */ t, /** @type {any} */ o) => cover(g, await c.at(Math.min(t, c.seconds - 0.001)), o) };
}

const LETTERS = ['bricolage', 'outfit', 'archivo', 'fraunces', 'instrument', 'young', 'syne', 'unbounded', 'anton', 'brush', 'gochi', 'patrick', 'courier', 'space', 'jetbrains'];
/** The letters "letters" names in the list: they come with LlmOnLan (lol-letters.LICENSE.txt), so the film is the same on every computer. A film with matter and light always has them, another one when they are asked. */
async function letters(name = 'bricolage') {
  if (!LETTERS.includes(name)) { say(`film.json: "letters": ${LETTERS.map((x) => `"${x}"`).join(FR ? ' ou ' : ' or ')}.`); name = 'bricolage'; }
  try { document.fonts.add(await new FontFace('LOL letters', `url(/lol-${name}.ttf)`, { weight: '400 800' }).load()); } catch { /* the computer's own letters */ }
}

/** An animated WebP with its transparency, the picture of any moment. @param {string} at */
async function drawing(at) {
  const r = await fetch(at); if (!r.ok) throw new Error(at); if (!('ImageDecoder' in window)) return apart(await r.arrayBuffer());
  const d = new (/** @type {any} */ (window)).ImageDecoder({ data: await r.arrayBuffer(), type: 'image/webp' }); await d.tracks.ready; await d.completed;
  const n = d.tracks.selectedTrack.frameCount; /** @type {number[]} */ const ends = []; let end = 0;
  for (let i = 0; i < n; i += 1) { const { image } = await d.decode({ frameIndex: i }); end += (image.duration || 0) / 1e6; ends.push(end); image.close(); }
  let last = -1; /** @type {any} */ let now = null;
  return { seconds: end, async at(/** @type {number} */ t) { const i = Math.max(0, ends.findIndex((e) => t < e - 1e-6)); const j = t >= end ? n - 1 : i; if (j !== last) { const { image } = await d.decode({ frameIndex: j }); if (now) now.close(); now = image; last = j; } return now; } };
}
/** The same, in a browser without ImageDecoder: its pictures are put one over the other, as the file says. One call at a time: the film asks so (lol-motion.mjs ▸ alone). ponytail: going back starts from the first one, some 15 thousandths of a second for 36 pictures of 320 × 180. @param {ArrayBuffer} data */
async function apart(data) {
  const { width, height, frames } = framesOf(data); const open = async (/** @type {any} */ bytes) => { const i = new Image(); i.src = URL.createObjectURL(new Blob([bytes], { type: 'image/webp' })); try { await i.decode(); } finally { URL.revokeObjectURL(i.src); } return i; };
  if (!frames.length) { const p = await open(data); return { seconds: 0, at: async () => p }; }
  await open(frames[0].file);      // a picture that does not open is said now, on the shot's line
  const c = document.createElement('canvas'); c.width = width; c.height = height; const g = /** @type {CanvasRenderingContext2D} */ (c.getContext('2d')); let end = 0; const ends = frames.map((f) => (end += f.ms / 1000)); let last = -1;
  return { seconds: end, async at(/** @type {number} */ t) {
    const now = ends.findIndex((e) => t < e - 1e-6); const j = now < 0 ? frames.length - 1 : now; if (j < last) last = -1;
    while (last < j) { const f = frames[last + 1]; const i = await open(f.file); const was = frames[last]; if (!was) g.clearRect(0, 0, width, height); else if (was.gone) g.clearRect(was.x, was.y, was.w, was.h); if (!f.mix) g.clearRect(f.x, f.y, f.w, f.h); g.drawImage(i, f.x, f.y); last += 1; }
    return c;
  } };
}

/** Lent to this page as it is opened, for a film with a table: what is read with it, before the program of a shot is loaded (src/main/studio.ts ▸ fileServer). '' on the network. */ const KEY = String((/** @type {any} */ (performance.getEntriesByType('navigation')[0])?.serverTiming || []).find((/** @type {any} */ x) => x.name === 'lol')?.description || ''); const TABLE = KEY ? `/lol-table/${KEY}/` : '/lol-table/';
/** Where a file of the film is, or null. One that was made of the person's table, by a card of ComfyQ, is known by its bytes, whatever its name and its line say now (src/main/tables.ts): LlmOnLan's server gives it at another address, to this file and to no program of a shot, and `own` says what may be said of it. @param {string} at @returns {Promise<{at: string, own?: () => string}|null>} */
const where = (at) => fetch(at, { method: 'HEAD' }).then((r) => (r.ok ? { at } : r.status === 403 ? { at: `${TABLE}${at}`, own: () => (FR ? 'un texte du graphique' : 'a text of the chart') } : null), () => null);

/** What a person made of this shot by hand, over what its maker drew. A file that does not open is said on the shot's line in the list (`why`: it is not the agent's to correct), and the shot plays without it. @param {any} s @param {string} name @returns {Promise<any>} */
async function byHand(s, name) {
  let why = '';
  /** @type {any} */ let own; const get = async (/** @type {string} */ file, /** @type {(at: string) => Promise<any>} */ open) => { const at = `shots/${s.id}/${file}`; try { const w = await where(at); if (w && w.own) own = w.own; return await open(w ? w.at : at); } catch (e) { why = FR ? `${file} ne s'ouvre pas : ${/** @type {any} */ (e).message}` : `${file} does not open: ${/** @type {any} */ (e).message}`; return null; } };
  const fx = s.effect === true ? await get('effect.mp4', clip) : null; const top = s.over === true ? await get('over.webp', drawing) : null;
  if (!fx && !top) return { why };
  return { why, ...(own ? { own } : {}), lasts: { ...(fx ? { effect: fx.seconds } : {}), ...(top ? { over: top.seconds } : {}) },
    hand: async (/** @type {any} */ g, /** @type {number} */ t, /** @type {any} */ o, /** @type {() => any} */ draw, /** @type {number} */ all) => {
      if (fx) g.drawImage(await fx.at(Math.min(t, fx.seconds - 0.001)), 0, 0, o.width, o.height); else await draw();
      if (!top || all < 2) return;
      for (let i = 0; i < 40; i += 1) g.restore();      // whatever the shot left behind: a camera, a mask
      g.globalAlpha = 1; g.drawImage(await top.at(t), 0, 0, o.width, o.height);
    } };
}

/** The words of a line over its picture or its clip (lol-styles.mjs ▸ overPicture), over all that was made by hand. What is too long for the picture, the check of the film says; too long for the
 * seconds, this says on the shot's line, to the person. @param {any} s the shot, made @param {any} k @param {number} width @param {number} height @param {boolean} first */
async function written(s, k, width, height, first) {
  const w = await overPicture(k, s.lettered, { width, height, seconds: s.seconds, from: first ? 0.1 : 0.5, paint: (/** @type {any} */ g, /** @type {number} */ t, /** @type {any} */ o) => (s.hand ? s.hand(g, t, o, () => s.draw(g, t, o), 2) : s.draw(g, t, o)) }); const n = Math.ceil(w.need * 2) / 2;
  const why = [s.why, w.long && s.own ? (FR ? 'Les mots sont trop longs pour l\'image.' : 'The words are too long for the picture.') : '',      // of a card made from a table the check says nothing
    s.seconds < w.need - 0.05 ? (FR ? `Il y a beaucoup à lire : ${n} s lui iraient mieux.` : `There is a lot to read: ${n} s would suit it better.`) : ''].filter(Boolean).join(' ');
  return { why, lettered: w.draw };
}

/** A chart of the list, from the person's table. What it has to say of the table is for the person (`why`, on the shot's line); only a mistake in its line of the list is the agent's to correct. @param {any} s @param {any} k @param {number} i @param {string} name @param {string} lang the film's */
async function charted(s, k, i, name, lang) {
  const { chartOf, received, chartShot } = await import('./lol-chart.mjs'); const seconds = Number(s.seconds) > 0 ? Number(s.seconds) : 5; const id = String(s.chart.table || ''); const own = () => (FR ? 'un texte du graphique' : 'a text of the chart');
  /** @type {any} */ let table = null; if (/^table-\d+$/.test(id)) try { const r = await fetch(`${TABLE}${id}.json?shot=${i}&lang=${lang}`); table = r.ok ? await r.json() : null; } catch { /* as if it were not there: an error would quote it */ }
  const none = (/** @type {string} */ said, /** @type {string} */ why) => ({ name, seconds, ...card(name, said), own, state: 'made', why });
  if (!table || (!table.drawn && (!Array.isArray(table.columns) || !Array.isArray(table.rows)))) return none(lang === 'fr' ? 'Le tableau de ce graphique n’est pas sur cet ordinateur.' : 'The table of this chart is not on this computer.', FR ? 'Son tableau n\'est pas sur cet ordinateur.' : 'Its table is not on this computer.');
  // `drawn`: this page is on the network, and gets what the chart shows.
  const d = table.drawn ? received(table.drawn, FR) : chartOf(s.chart, table, { lang, fr: FR, seconds }); if (d.broken) return { broken: d.broken }; if (d.nothing) return none(d.nothing, d.nothing);
  return { name, seconds, black: s.black, ...await chartShot(d, k, { first: !i }), state: 'made', why: d.notes.join(' ') };
}

/** The share never gives refs/ (studio.ts): opened from another computer, a film plays without the sounds that are there. */ const mute = (/** @type {any} */ x) => !isSecureContext && /^(\.\/)?refs\//.test(String((x && x.file) || x));
/** @param {any} line one line of the list @param {any} k the style @param {number} i @param {string} name @param {string} lang @param {() => any} ready it has what it plays of the film, but its program: wait for the others */
async function load(line, k, i, name, lang, ready) {
  // "file" is what somebody else made. An agent named its own program there, with its folder (2026-12-31), and the whole film stayed empty: that is no such file.
  const s = { ...line, file: String(line.file || '').replace(`shots/${line.id}/`, '').replace(/^(\.\/)?(shot\.mjs|scene\.py)$/, '') };
  const base = { name, seconds: Number(s.seconds) > 0 ? Number(s.seconds) : 0 };
  const its = s.chart ? 'film.json, "chart"' : `shots/${s.id}/${s.file || 'shot.mjs'}`; const wrong = (/** @type {string} */ why) => { say(FR ? `Plan « ${name} » (${its}) : ${why}` : `Shot “${name}” (${its}): ${why}`); return { ...base, seconds: base.seconds || 3, ...card(name, why, true), state: 'broken', why }; };
  if (!ID.test(String(s.id || ''))) return wrong(FR ? 'son "id" doit être en minuscules, chiffres et tirets.' : 'its "id" must be lower case letters, digits and hyphens.');
  if (s.chart && typeof s.chart === 'object') { /** @type {any} */ const c = await charted(s, k, i, name, lang).catch(() => { const why = FR ? 'Le graphique n\'a pas pu être dessiné.' : 'The chart could not be drawn.'; return { ...base, seconds: base.seconds || 5, ...card(name, why, true), own: () => '', state: 'made', why }; }); return c.broken ? wrong(c.broken) : c; }
  if (s.file && !/^[\w. -]{1,80}$/.test(String(s.file))) return wrong(FR ? 'son "file" est un nom de fichier, sans dossier.' : 'its "file" is a file name, with no folder.');
  const at = `shots/${s.id}/${s.file || 'shot.mjs'}`;
  const theirs = s.maker === 'comfyq' || s.maker === 'blender';
  const there = !theirs || s.file ? await where(at) : null;
  if (!there) return s.file ? wrong(FR ? 'ce fichier n\'est pas dans le projet.' : 'this file is not in the project.') : { ...base, seconds: base.seconds || 3, ...card(`${i + 1}. ${name}`, String(s.ask || (FR ? 'Pas encore fait.' : 'Not made yet.'))), state: 'todo' };
  try {
    const hand = await byHand(s, name);
    if (s.file) return { black: s.black, ...base, ...(there.own ? { own: there.own } : {}), ...(await brought(there.at, base, s.maker === 'comfyq' ? (i % 2 ? -1 : 1) : 0)), ...hand, state: 'made', lettered: wordsOver(s) };
    await ready(); const m = await import(new URL(there.at, document.baseURI).href);
    const made = typeof m.default === 'function' ? await m.default(k) : m.default;
    let shot = typeof made === 'function' ? { draw: made } : made; if (shot && mute(shot.sound)) shot = { ...shot, sound: undefined };
    if (!shot || (typeof shot.draw !== 'function' && !shot.things)) return wrong(FR ? 'il doit finir par : export default (k) => ({ draw(g, t, s) { … } })' : 'it must end with: export default (k) => ({ draw(g, t, s) { … } })');
    return { ...shot, black: shot.black ?? s.black, ...base, ...hand, seconds: base.seconds || Number(shot.seconds) || (shot.sound ? 0 : 3), state: 'made' };
  } catch (e) { return wrong(String((e && /** @type {any} */ (e).message) || e)); }
}

// 3D stopped for some minutes: LOL Motion says it, and nothing is said of the check, which would be sent to the agent; the film loads itself anew (lol-shapes.mjs ▸ rests).
const resting = () => !!(/** @type {any} */ (globalThis).lolRests); addEventListener('lol-rests', () => tell({ rests: true }));
async function start() {
  const r = await fetch('film.json'); if (!r.ok) throw new Error(FR ? 'film.json n\'est pas dans le projet.' : 'film.json is not in the project.');
  /** @type {any} */ let list; try { list = JSON.parse(await r.text()); } catch (e) { throw new Error(`film.json : ${/** @type {any} */ (e).message}`); }
  const rows = Array.isArray(list.shots) ? list.shots.filter((/** @type {any} */ s) => s && typeof s === 'object') : [];
  const own = readColors(list.colors); if (own.wrong) say(`film.json: "colors": "${own.wrong}"${own.is ? ` (${own.is})` : ''} ${FR ? "n'est pas une couleur" : 'is not a colour'}: ${FIVE.map((x) => `"${x}"`).join(', ')}, '#rrggbb'.`);
  let k; try { k = style(list.style || 'affiche', { palette: list.palette, letters: list.letters, colors: own.five || undefined }); } catch (e) { say(`film.json : ${/** @type {any} */ (e).message}`); k = style('affiche'); }
  const lang = String(list.lang || document.documentElement.lang || 'en').slice(0, 2).toLowerCase();
  // Two shots with one name are told apart by their number: what the check says names the shot.
  const names = rows.map((/** @type {any} */ s, /** @type {number} */ i) => String(s.name || `${i + 1}`)); const once = names.map((/** @type {string} */ n, /** @type {number} */ i) => (names.indexOf(n) === i ? n : `${n} (${i + 1})`));
  // No program is loaded before every shot has read what it plays of a table, and the key is given back: it would read it too, and draw it, or say it in an error, for the farm's model.
  let left = rows.length; /** @type {(v?: any) => void} */ let all = () => {}; const read = new Promise((r) => { all = r; }).then(() => KEY && fetch(`${TABLE}read`)).catch(() => null);
  const one = (/** @type {any} */ s, /** @type {number} */ i) => { let said = false; const ready = () => { if (!said) { said = true; left -= 1; if (!left) all(); } return KEY ? read : null; }; return load(s, k, i, once[i], lang, ready).finally(ready); };
  let shots = rows.length ? await Promise.all(rows.map(one)) : [{ name: '1', seconds: 3, ...card(String(list.title || 'Film'), FR ? 'La liste des plans est vide.' : 'The list of shots is empty.') }];
  const inside = location.hash === '#motion'; const width = Number(list.width) || 1920; const height = Number(list.height) || 1080;
  if (list.letters || list.style === 'matiere') await letters(list.letters);
  for (const s of shots) if (s.state === 'made' && s.lettered) Object.assign(s, await written(s, k, width, height, s === shots[0]));
  if (shots.some((/** @type {any} */ s) => s.things)) shots = (await import('./lol-stage.mjs')).stage(shots, { width, height, hex: k.hex, own: own.five ? { ground: k.hex('ground'), ink: k.hex('letters') } : null });
  const f = await film({ title: String(list.title || 'film'), style: k, width, height, shots, ...(list.sound ? { sound: [].concat(list.sound).filter((x) => !mute(x)) } : {}), bare: inside });
  if (parent === window) return;
  const of = f.shots.map((/** @type {any} */ s, /** @type {number} */ i) => ({ id: rows[i] ? String(rows[i].id) : '', name: s.name, start: s.start, seconds: s.seconds, state: shots[i].state || 'todo', why: shots[i].why || '', lasts: shots[i].lasts || {} }));
  tell({ shots: of, seconds: f.seconds, title: f.title, width: f.width, height: f.height });
  f.heard = (/** @type {number} */ t) => tell({ at: t });
  addEventListener('message', (e) => { const m = e.source === parent && e.data && e.data.lolMotion; if (m && typeof m.go === 'number') f.go(m.go);
    const w = m && m.sheet; if (w && Array.isArray(w.times)) f.tiles(w.times.slice(0, 12).map(Number), Number(w.first) || 1).then((/** @type {HTMLCanvasElement} */ c) => tell({ sheet: { n: w.n, url: c.toDataURL('image/jpeg', 0.85) } }), () => tell({ sheet: { n: w.n, url: '' } }));
    const p = m && m.still; if (p) f.still(Math.round(Number(p.by)) || 0, typeof p.at === 'number' ? p.at : undefined).then((/** @type {any} */ r) => tell({ still: { n: p.n, at: r ? r.at : 0, url: r ? r.url : '', ...(r && f.own(r.at) ? { chart: true } : {}) } }), () => tell({ still: { n: p.n, at: 0, url: '' } }));
    const one = m && m.shoot; const i = one ? of.findIndex((/** @type {any} */ s) => s.id === one.id) : -1;
    if (i >= 0) (one.what === 'pictures' ? f.pictures(i, 12) : f.make({ only: i }).then((/** @type {Blob} */ b) => [b])).then((/** @type {Blob[]} */ l) => Promise.all(l.map((b) => b.arrayBuffer()))).then((/** @type {ArrayBuffer[]} */ files) => tell({ shot: { n: one.n, files } }, files), (/** @type {any} */ e) => tell({ shot: { n: one.n, files: [], why: String((e && e.message) || e) } }));
  });
  const c = document.createElement('canvas'); c.width = 320; c.height = Math.round(320 * f.height / f.width); const cg = /** @type {any} */ (c.getContext('2d'));
  for (const s of of) { try { cg.drawImage(await f.at(s.start + s.seconds * 0.6), 0, 0, c.width, c.height); tell({ picture: { id: s.id, url: c.toDataURL('image/webp', 0.8) } }); } catch { /* the check says why */ } }
  await f.checked;
  if (!resting()) tell({ faults: f.faults.map(String), checked: true });
}
start().catch((e) => { say(String((e && e.message) || e)); const p = document.createElement('p'); p.textContent = String((e && e.message) || e); p.style.cssText = 'font:16px system-ui;padding:24px;color:#c33'; document.body.append(p); if (!resting()) tell({ faults: [String((e && e.message) || e)], checked: true }); });
