// @ts-check
// LOL_MOTION_PLAN steps 2 and 5 (projects/film.mjs): the list of shots as data. The styles the window offers are the
// drawing kit's own; a change of one shot moves one line; what the agent is asked names one file; every other file of the
// film is kept aside meanwhile; and nothing the film's page says is taken as it comes.
import assert from 'node:assert/strict';
import { STYLES as DRAWN } from '../../../assets/agent-page/lol-styles.mjs';
import { STYLES, FORMATS, indexHtml, filmText, readFilm, newFilm, fileOf, setShot, moveShot, dropShot, addShot, askFilm, askShots, guarded, heard, stateOf } from '../../../renderer/chat/projects/film.mjs';

const film = { title: 'Lina', lang: 'fr', width: 1920, height: 1080, style: 'papier', palette: 'mer', later: { kept: 1 }, shots: [
  { id: '01-depart', name: 'Le départ', seconds: 4, ask: 'Lina part à vélo.' },
  { id: '02-pont', name: 'Le pont', seconds: 3, ask: 'Elle passe le pont.', camera: 'low' },
  { id: '03-mer', name: 'La mer', seconds: 5, ask: 'La mer.', file: 'mer.mp4' },
] };
const paths = ['film.json', 'index.html', 'look.mjs', 'shots/01-depart/shot.mjs', 'shots/02-pont/shot.mjs', 'shots/03-mer/mer.mp4', 'assets/lina.png'];

export default (/** @type {any} */ test) => {
  test('film: the styles and the palettes offered are those the kit draws, in its order', () => {
    assert.deepEqual(Object.entries(STYLES).map(([k, p]) => [k, [...p]]), Object.entries(DRAWN).map(([k, s]) => [k, Object.keys(/** @type {any} */ (s).palettes)]));
  });

  test('film: a new film takes what was chosen, and only what exists', () => {
    assert.deepEqual(newFilm({ lang: 'fr', format: 'tall', style: 'bd', palette: 'nuit' }), { title: '', lang: 'fr', width: 1080, height: 1920, style: 'bd', palette: 'nuit', shots: [] });
    assert.deepEqual(newFilm({ lang: '<b>', format: 'x', style: 'constructor', palette: 'x' }), { title: '', lang: 'en', width: FORMATS.wide[0], height: FORMATS.wide[1], style: 'affiche', palette: 'rouge', shots: [] });
    assert.match(indexHtml('fr'), /<html lang="fr">.*src="\/lol-film\.mjs"/); assert.match(indexHtml('"><script>'), /lang="en"/);
  });

  test('film: written and read back whole, one line a shot, so a change of one shot is a change of one line', () => {
    const text = filmText(film);
    const back = readFilm(text); assert.ok(back.ok); assert.deepEqual(/** @type {any} */ (back).film, film, 'what this file does not know, it does not lose');
    const next = filmText(setShot(film, '02-pont', { seconds: 6 }));
    const moved = text.split('\n').filter((l, i) => l !== next.split('\n')[i]); assert.equal(moved.length, 1); assert.match(moved[0], /02-pont/);
    assert.deepEqual(JSON.parse(filmText(newFilm({}))).shots, []);
  });

  test('film: a file that is not a film says so, and a line that is not a shot is left out', () => {
    assert.equal(readFilm('{ "shots": [').ok, false); assert.equal(readFilm('[]').ok, false); assert.equal(readFilm('null').ok, false);
    assert.deepEqual(/** @type {any} */ (readFilm('{"shots":[null,3,{"id":"../x"},{"id":"A B"},{"id":"01-a"}]}')).film.shots, [{ id: '01-a' }]);
    assert.deepEqual(/** @type {any} */ (readFilm('{"title":"x"}')).film.shots, []);
  });

  test('film: earlier, later, off the list; the first and the last stay in it', () => {
    const ids = (/** @type {any} */ f) => f.shots.map((/** @type {any} */ s) => s.id.slice(0, 2)).join(' ');
    assert.equal(ids(moveShot(film, '02-pont', -1)), '02 01 03'); assert.equal(ids(moveShot(film, '02-pont', 1)), '01 03 02');
    assert.equal(moveShot(film, '01-depart', -1), film); assert.equal(moveShot(film, '03-mer', 1), film); assert.equal(moveShot(film, 'none', 1), film);
    assert.equal(ids(dropShot(film, '02-pont')), '01 03'); assert.equal(ids(film), '01 02 03', 'the list given is not changed');
  });

  test('film: a new shot never takes the folder of one taken off the list', () => {
    const r = addShot(dropShot(film, '03-mer'), { name: 'Été à la plage !', ask: 'x', seconds: 3 }, paths);
    assert.equal(r.id, '04-ete-a-la-plage'); assert.equal(r.film.shots.length, 3);
    assert.equal(addShot(newFilm({}), { name: '春', ask: '', seconds: 3 }).id, '01-shot');
  });

  test('film: the agent is asked for one shot by its file, or for the ones that are missing', () => {
    const one = askShots(film, ['02-pont'], { change: 'plus de vent', made: true });
    assert.match(one, /^Redo one shot of the film, and write no other file:\n- shot 2 of 3, “Le pont”, 3 seconds, in shots\/02-pont\/shot\.mjs: Elle passe le pont\.\nWhat to change: plus de vent$/);
    assert.match(askShots(film, ['01-depart']), /^Make one shot/); assert.match(askShots(film, ['01-depart', '02-pont']), /^Make these 2 shots[^\n]*\n- shot 1[^\n]*\n- shot 2[^\n]*$/);
    assert.match(askFilm('Un film sur l’eau', 20), /^Un film sur l’eau\n\n.*about 20 seconds/);
  });

  test('film: while one shot is made, every other text of the film is kept aside; a new file is not', () => {
    assert.deepEqual(guarded(paths, film, ['02-pont']), ['film.json', 'look.mjs', 'shots/01-depart/shot.mjs']);
    assert.equal(fileOf(film.shots[2]), 'shots/03-mer/mer.mp4');
  });

  test('film: nothing the page says is taken as it comes', () => {
    assert.equal(heard(null), null); assert.equal(heard('x'), null); assert.equal(heard({ lolFilm: 'x' }), null); assert.equal(heard({ other: {} }), null);
    const bad = heard({ lolFilm: { shots: [{ id: {}, name: 'x'.repeat(900), start: 'a', seconds: Infinity, state: 'evil' }, null], picture: { id: '01-a', url: 'https://example.org/x.png' }, at: 'now', faults: [{ a: 1 }], checked: 'yes' } });
    assert.ok(bad && bad.shots); assert.equal(bad.shots[0].name.length, 400); assert.equal(bad.shots[0].state, 'todo'); assert.equal(bad.shots[0].start, 0);
    assert.equal(bad.picture, undefined); assert.equal(bad.at, undefined); assert.equal(bad.checked, undefined); assert.equal(typeof (/** @type {any} */ (bad.faults))[0], 'string');
    assert.equal(heard({ lolFilm: { picture: { id: '01-a', url: 'data:image/svg+xml;base64,AAAA' } } })?.picture, undefined, 'a drawing that can hold a program is not a thumbnail');
    assert.deepEqual(heard({ lolFilm: { picture: { id: '01-a', url: 'data:image/webp;base64,AAAA' } } })?.picture, { id: '01-a', url: 'data:image/webp;base64,AAAA' });
  });

  test('film: a shot is missing, broken, at fault or made, from the files and from what the page found', () => {
    const s = film.shots[1]; const said = { name: 'Le pont', state: 'made' };
    assert.equal(stateOf(s, ['film.json'], said, []).state, 'todo', 'the files say it first');
    assert.deepEqual(stateOf(s, paths, { name: 'Le pont', state: 'broken', why: 'k is not defined' }, []), { state: 'broken', why: 'k is not defined' });
    assert.equal(stateOf(s, paths, said, ['Plan « Le pont » : le titre est trop pâle']).state, 'fault');
    assert.equal(stateOf(s, paths, said, ['Plan « Le départ » : « Le pont » est trop pâle']).state, 'made', 'the name of a shot is the first one said');
    assert.equal(stateOf(s, paths, null, ['Shot “Le pont”: x']).state, 'made', 'the page has said nothing yet');
  });
};
