// The charts of a film as lines of its list (projects/charts.mjs, and their place in projects/film.mjs): what the agent may write there, and what it is told.
import assert from 'node:assert/strict';
import { firstChart, tidyChart, tidyCharts, isChart, hasChart, titleWords, aboutTables, KINDS, SHOWS } from '../../../renderer/chat/projects/charts.mjs';
import { fileOf, sourceOf, programOf, toDraw, drawnBy, guarded, chartsKept, withHands, stateOf, askShots, askFaults, momentsOf, readFilm, filmText, notedIn, heard } from '../../../renderer/chat/projects/film.mjs';
import { KINDS as DRAWN, SHOWS as SHOWN, FILLS } from '../../../assets/agent-page/lol-chart.mjs';

const table = { id: 'table-1', name: 'Visites.csv', rows: 24, columns: [{ name: 'Mois', kind: 'names' }, { name: 'Visiteurs', kind: 'number' }, { name: 'Part (%)', kind: 'share' }] };
const chart = { table: 'table-1', kind: 'bars', names: 'Mois', values: 'Visiteurs', title: 'Le plus fort : {top}' };
const film = (...shots) => ({ title: 'x', lang: 'fr', style: 'affiche', shots });
const one = { id: '01-a', name: 'A', seconds: 3, ask: 'une rue' }; const two = { id: '02-b', name: 'B', seconds: 5, ask: 'les visiteurs', chart };

export default async (test) => {
  await test('charts: the kinds, the numbers and the words are those that the page draws', () => {
    assert.deepEqual([...KINDS], DRAWN); assert.deepEqual([...SHOWS], SHOWN); const told = aboutTables([table]); for (const w of FILLS) assert.ok(told.includes(`{${w}}`), w); for (const w of [...KINDS, ...SHOWS]) assert.ok(told.includes(`"${w}"`), w);
  });
  await test('charts: a first chart, and columns put right by their exact names', () => {
    assert.deepEqual(firstChart(table), { table: 'table-1', kind: 'bars', names: 'Mois', values: 'Visiteurs', title: '' }); assert.equal(firstChart({ ...table, columns: [{ name: 'Jour', kind: 'date' }, { name: 'n', kind: 'number' }] }).kind, 'line');
    assert.equal(firstChart({ ...table, columns: [{ name: 'Mois', kind: 'names' }] }), undefined); assert.equal(firstChart(undefined), undefined);
    assert.equal(tidyChart(chart, [table]), chart, 'nothing to put right'); assert.deepEqual(tidyChart({ ...chart, names: 'mois', values: ' visiteurs' }, [table]), chart); assert.deepEqual(tidyChart({ kind: 'bars', title: '' }, [table]), firstChart(table));
    assert.equal(tidyChart({ ...chart, values: 'Entrées' }, [table]).values, 'Entrées', 'not a guess: the film says there is no such column'); assert.equal(tidyChart({ ...chart, table: 'table-7' }, [table]).table, 'table-7');
    const f = film(one, two); assert.equal(tidyCharts(f, [table]), f); assert.equal(tidyCharts(film(one, { ...two, chart: { ...chart, names: 'MOIS' } }), [table]).shots[1].chart.names, 'Mois'); assert.equal(titleWords(chart), 'Le plus fort :');
  });
  await test('charts: the agent is told the columns, and how a chart is written; nothing in a film without a table', () => {
    const told = aboutTables([table]); assert.match(told, /table-1: 24 rows\. Columns: "Mois" \(names\), "Visiteurs" \(number\), "Part \(%\)" \(share\)/); assert.doesNotMatch(told, /Visites\.csv|lol-table/); assert.ok(told.length < 2200, String(told.length)); assert.equal(aboutTables([]), ''); assert.equal(aboutTables([{ ...table, columns: [table.columns[0]] }]), '');
  });
  await test('charts: a chart is its line of the list, with no program: never to draw, never looked at', () => {
    const f = film(one, two); const paths = ['film.json', 'index.html', 'shots/01-a/shot.mjs']; assert.ok(isChart(two) && !isChart(one) && !isChart({ chart: 'x' }) && hasChart(f)); assert.ok(hasChart(film({ id: '03-c', maker: 'comfyq', comfyq: { card: 'x', table: 'table-1' } })) && !hasChart(film(one, { id: '03-c', maker: 'comfyq', comfyq: { card: 'x' } })), 'a card\'s clip made of a table shows it too'); assert.equal(fileOf(two), 'film.json'); assert.equal(sourceOf(two), 'film.json'); assert.equal(programOf(two), ''); assert.deepEqual(toDraw(f, ['film.json']), ['01-a']);
    assert.deepEqual(drawnBy(f, ['film.json']), ['01-a'], 'the look gets no picture of a chart'); assert.deepEqual(stateOf(two, paths, null, []), { state: 'made', why: '' }); assert.deepEqual(stateOf(two, paths, { state: 'made', why: 'Une ligne n\'a pas de nombre.' }, []), { state: 'made', why: 'Une ligne n\'a pas de nombre.' });
    assert.deepEqual(momentsOf([{ id: '01-a', name: 'A', start: 0, seconds: 3, state: 'made' }, { id: '02-b', name: 'B', start: 3, seconds: 5, state: 'made' }], drawnBy(f, ['film.json'])).flat().map((c) => c.id).filter((x) => x !== '01-a'), []);
    const r = readFilm(filmText(film({ ...two, maker: 'comfyq', file: 'clip-1.mp4' }))); assert.ok(r.ok && !r.film.shots[0].maker && !r.film.shots[0].file, 'a chart is no film of somebody\'s'); assert.deepEqual(notedIn(film({ ...two, notes: [{ at: 1, what: 'plus grand' }] })), ['02-b']);
    assert.equal(heard({ lolFilm: { still: { n: 1, at: 2, url: '', chart: true } } }).still.chart, true);
  });
  await test('charts: asked to change one, the agent writes its line and nothing else of the list', () => {
    const f = film(one, two); const said = askShots(f, ['02-b'], { change: 'en ligne', made: true }); assert.match(said, /shot 2 of 2, “B”, 5 seconds, a chart of the person's table .* in film\.json: les visiteurs/); assert.doesNotMatch(said, /shot\.mjs/);
    assert.ok(guarded(['film.json', 'index.html', 'shots/01-a/shot.mjs', 'shots/02-b/shot.mjs'], f, ['02-b']).includes('film.json')); assert.ok(!guarded(['film.json', 'shots/02-b/shot.mjs'], f, ['02-b']).includes('shots/02-b/shot.mjs'), 'it may become a drawing');
    const was = filmText(f); const line = { ...chart, kind: 'line' }; const now = filmText({ ...film({ ...one, ask: 'autre', chart }, { ...two, seconds: 9, chart: line }), style: 'neon' }); assert.equal(chartsKept(was, now, ['02-b']), filmText(film(one, { ...two, chart: line }))); assert.equal(chartsKept(was, now, []), was); assert.equal(chartsKept(was, 'not json', ['02-b']), was);
    assert.equal(chartsKept(was, filmText(film(one, { ...two, chart: undefined })), ['02-b']), filmText(film(one, { ...two, chart: undefined })), 'a drawing in its place'); assert.ok(chartsKept(filmText(film(one)), filmText(film({ ...one, chart })), ['01-a']).includes('"chart"'), 'a drawing that becomes a chart');
    assert.match(askFaults(f, [{ id: '02-b', what: 'the table has no column “x”.' }]), /“B”, in film\.json: the table has no column/);
  });
  await test('charts: a list written again without its chart has it back, unless the agent drew the shot', () => {
    const was = film(one, two); const lost = film(one, { ...two, chart: undefined }); assert.deepEqual(withHands(lost, ['film.json'], was, ['film.json']).shots[1].chart, chart); assert.equal(withHands(lost, ['film.json', 'shots/02-b/shot.mjs'], was, ['film.json']), lost);
    const clip = film({ ...one, maker: 'comfyq', file: 'clip-1.mp4' }); const now = film({ ...one, chart }); assert.equal(withHands(now, ['shots/01-a/clip-1.mp4'], clip, ['shots/01-a/clip-1.mp4']), now, 'a clip that became a chart stays one');
  });
};
