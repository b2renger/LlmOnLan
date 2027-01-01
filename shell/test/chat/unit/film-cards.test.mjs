// @ts-check
// The form of a ready-made card of ComfyQ, for a shot of a film (projects/film-cards.mjs), over three real guides (test/fixtures/comfyq-ready-cards.json).
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { MOST_CARD, formOf, fits, faceOf, valuesOf, lostOf, dropLost, first, toSend, cardSchema, askCard, readFilled, giveCard, filledFor, fillIn, writeField, findCard, cardsLine } from '../../../renderer/chat/projects/film-cards.mjs';
import { readFilm, filmText, cardOf, withHands } from '../../../renderer/chat/projects/film.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url)); const { list, guides } = JSON.parse(fs.readFileSync(path.join(HERE, '..', '..', 'fixtures', 'comfyq-ready-cards.json'), 'utf8'));
const guide = (/** @type {string} */ has) => { const g = Object.values(guides).find((/** @type {any} */ x) => x.card.includes(has)); assert.ok(g, has); return structuredClone(g); };
const TITLE = guide('words_in_motion'); const CHART = guide('chart_from_table'); const CAMERA = guide('camera_move'); const GIVES = { width: 1080, height: 1920, seconds: 4, colours: { ground: '#101820', ink: '#fff4e0', accent: '#ff6a4d' }, face: 'JetBrains Mono' };
const said = (/** @type {any} */ g, /** @type {any} */ c = {}, gives = GIVES) => Object.fromEntries([...valuesOf(formOf(g), c, gives)].map(([k, v]) => [k, v.value]));
const roles = (/** @type {any} */ g) => Object.fromEntries(formOf(g).fields.filter((f) => f.role).map((f) => [f.key, f.role]));

export default (/** @type {any} */ test) => {
  test('film cards: a guide becomes a form: what each input is for is its role when the card says one, else its key and its label', () => {
    assert.deepEqual(roles(TITLE), { prompt: 'words', each: 'each', hold: 'more', shape: 'size', ground: 'color-ground', ink: 'color-ink', accent: 'color-accent', font: 'typeface' });
    assert.deepEqual(roles(CHART), { prompt: 'words', table: 'table', shape: 'size', seconds: 'seconds', ground: 'color-ground', ink: 'color-ink', accent: 'color-accent', font: 'typeface' }); assert.deepEqual(roles(CAMERA), { seconds: 'seconds', shape: 'size' });
    // A card with other keys that says its roles: they decide, and a key that looks like another one does not.
    const own = { inputs: [{ key: 'a', label: 'Teinte', type: 'text', default: '#000000', role: 'color-ink' }, { key: 'ground', label: 'Papier', type: 'text', default: '#ffffff', role: 'color-accent' }, { key: 't', label: 'Durée', type: 'number', default: 3, role: 'seconds' }, { key: 'd', label: 'Données', type: 'text', default: 'a;b', role: 'table' }, { key: 'x', label: 'X', type: 'text', role: 'a role of next year' }] };
    assert.deepEqual(roles(own), { a: 'color-ink', ground: 'color-accent', t: 'seconds', d: 'table' }); assert.deepEqual(said(own, {}), { a: GIVES.colours.ink, ground: GIVES.colours.accent, t: 4, d: '', x: '' });
    const f = formOf(TITLE).fields; assert.deepEqual(f.find((x) => x.key === 'style')?.options[1], { value: 'build up (The lines stay and make a poster)', label: 'The lines stay and make a poster' }); assert.equal(f.find((x) => x.key === 'flip')?.type, 'switch');
    // What is not for a person, or cannot be read, is left out; a file that a film has not closes the card, a table that would show on the queue too.
    assert.deepEqual(formOf({ inputs: [{ key: 'seed', type: 'number', seed: true, default: 1 }, { key: 'cam', type: 'camera' }, { key: '__proto__', type: 'text' }, { key: 'a b', type: 'text' }, null, 'x', { key: 'extra', type: 'video', file: true, required: false }] }), { fields: [], no: '' });
    assert.equal(formOf({ inputs: [{ key: 'v', type: 'video', file: true, required: true }] }).no, 'file'); assert.equal(formOf({ inputs: [{ key: 'table', label: 'Your table', type: 'text', isThePrompt: true, role: 'table' }] }).no, 'shown'); for (const x of [null, {}, { inputs: 'no' }]) assert.deepEqual(formOf(x), { fields: [], no: '' });
  });

  test('film cards: the film gives its size, its length, its colours and its letters when the card has them; what the person wrote is over that', () => {
    const v = said(TITLE, { fields: { prompt: 'Un\nDeux\n\nTrois' } }); assert.equal(v.shape, 'tall 1080 x 1920 (Tall, for a phone, 1080 × 1920)'); assert.deepEqual([v.ground, v.ink, v.accent, v.font], [GIVES.colours.ground, GIVES.colours.ink, GIVES.colours.accent, 'JetBrains Mono']);
    assert.deepEqual([v.each, v.hold], [1, 1], 'four seconds: one more at the end, three lines of one second'); assert.equal(said(TITLE, { fields: { prompt: 'Un' } }, { ...GIVES, seconds: 60 }).each, 20, 'no more than the card takes');
    assert.equal(said(TITLE, {}, { ...GIVES, face: 'Fraunces' }).font, 'Inter', 'a typeface the card has not: its own'); const by = valuesOf(formOf(TITLE), {}, { ...GIVES, face: 'Fraunces' }).get('font'); assert.equal(by && by.by, 'card');
    assert.equal(said(CHART, {}, { ...GIVES, seconds: 3.4 }).seconds, 4, 'on the card’s steps, and never shorter than the shot'); assert.equal(said(CAMERA, {}, { ...GIVES, seconds: 1 }).seconds, 2); assert.equal(said(CAMERA, {}, { ...GIVES, width: 1920, height: 1080 }).shape, 'wide 1920 x 1080 (Wide, 1920 × 1080)');
    const mine = { fields: { ground: '#000000', shape: 'square 1080 x 1080 (Square, 1080 × 1080)', each: 2.5, font: 'Nunito' } }; const m = said(TITLE, mine); assert.deepEqual([m.ground, m.shape, m.each, m.font], ['#000000', mine.fields.shape, 2.5, 'Nunito']);
    // The table of a card opens on somebody else's figures: never shown, never sent.
    assert.equal(said(CHART).table, ''); assert.ok(!/Scenography/.test(JSON.stringify(formOf(CHART)))); assert.equal(faceOf({ style: 'papier' }), ''); assert.ok(faceOf({ style: 'papier', letters: 'space' }) !== undefined);
  });

  test('film cards: few fields are seen at once: the words, the table, a picture that is needed, and what is no longer as the card has it', () => {
    const seen = (/** @type {any} */ g, /** @type {any} */ c) => { const f = formOf(g); const v = valuesOf(f, c, GIVES); return f.fields.filter((x) => first(x, /** @type {any} */ (v.get(x.key)))).map((x) => x.key); };
    assert.deepEqual(seen(TITLE, {}), ['prompt']); assert.deepEqual(seen(TITLE, { fields: { style: 'typed (Typed on a keyboard)', ground: '#000000' } }), ['prompt', 'style']); assert.deepEqual(seen(CHART, {}), ['prompt', 'table']); assert.deepEqual(seen(CAMERA, {}), ['source_image']);
  });

  test('film cards: what is sent is what the form shows: a file and a table apart, what is empty and needed named, 40 settings and 4,000 characters at most', () => {
    const f = formOf(CHART); const c = { fields: { prompt: 'Visiteurs' }, table: 'table-1' }; const out = toSend(f, valuesOf(f, c, GIVES)); const v = said(CHART, c);
    assert.deepEqual([out.missing, out.long, out.table, out.files], [[], [], { key: 'table', id: 'table-1' }, {}]); assert.ok(!('table' in out.settings)); for (const [k, x] of Object.entries(out.settings)) assert.equal(x, v[k], k); assert.deepEqual(Object.keys(v).filter((k) => !(k in out.settings)), ['table', 'unit', 'source'], 'what is empty here and in the card is not sent');
    assert.deepEqual(toSend(f, valuesOf(f, {}, GIVES)).missing, ['Title (leave empty for none)', 'Your table: the first line names the columns']); const p = formOf(CAMERA); assert.deepEqual(toSend(p, valuesOf(p, {}, GIVES)).missing, ['Your picture']); assert.deepEqual(toSend(p, valuesOf(p, { files: { source_image: 'refs/a.png' } }, GIVES)).files, { source_image: 'refs/a.png' });
    const t = formOf(TITLE); assert.deepEqual(toSend(t, valuesOf(t, { fields: { prompt: 'x'.repeat(MOST_CARD.text) } }, GIVES)).long, []); assert.deepEqual(toSend(t, valuesOf(t, { fields: { prompt: 'x'.repeat(MOST_CARD.text + 1) } }, GIVES)).long, [t.fields[0].label]);
    // A text the person emptied, where the card has a sample of its own: empty is sent, so that nobody's sample is drawn.
    const s = formOf({ inputs: [{ key: 'names', label: 'Names', type: 'text', default: 'Ada\nAlan' }] }); assert.deepEqual(toSend(s, valuesOf(s, { fields: { names: '' } }, GIVES)).settings, { names: '' });
    const many = formOf({ inputs: Array.from({ length: 50 }, (_, i) => ({ key: `n${i}`, label: `N ${i}`, type: 'number', default: i })) }); const kept = toSend(many, valuesOf(many, { fields: { n3: 77, n49: 88 } }, GIVES)).settings; assert.equal(Object.keys(kept).length, MOST_CARD.settings); assert.deepEqual([kept.n3, kept.n49], [77, 88], 'what is as the card has it stays out first');
  });

  test('film cards: a card that lost an input, or a choice, says which; the rest is kept', () => {
    const c = { card: 'x', fields: { prompt: 'Un', hold: 0.5, font: 'Inter', style: 'slam (Each line lands)' }, files: { logo: 'refs/l.png' } }; const less = structuredClone(TITLE); less.inputs = less.inputs.filter((/** @type {any} */ i) => i.key !== 'hold'); less.inputs.find((/** @type {any} */ i) => i.key === 'font').choices = ['Montserrat']; less.inputs.find((/** @type {any} */ i) => i.key === 'font').default = 'Montserrat';
    const lost = lostOf(formOf(less), c); assert.deepEqual(lost, [{ key: 'hold', value: '0.5' }, { key: 'font', value: 'Inter' }, { key: 'logo', value: 'refs/l.png' }]); assert.deepEqual(dropLost({ comfyq: c }, lost).comfyq, { card: 'x', fields: { prompt: 'Un', style: 'slam (Each line lands)' }, files: {} }); assert.deepEqual(lostOf(formOf(TITLE), { fields: c.fields }), []);
  });

  test('film cards: a value is taken as the field can take it: on its steps, within its bounds, one of its choices', () => {
    const f = Object.fromEntries(formOf(TITLE).fields.map((x) => [x.key, x])); assert.deepEqual([fits(f.each, 1.26), fits(f.each, '0.1'), fits(f.each, 99), fits(f.each, ''), fits(f.each, 'x'), fits(f.each, true)], [1.3, 0.3, 20, null, null, null]); assert.deepEqual([fits(f.flip, true), fits(f.flip, 'yes')], [true, null]);
    assert.deepEqual([fits(f.style, 'typed'), fits(f.style, 'Letter by letter'), fits(f.style, 'explode'), fits(f.style, '')], ['typed (Typed on a keyboard)', 'letter by letter (Letter by letter)', null, null]); assert.deepEqual([fits(f.ground, '#ABCDEF'), fits(f.ground, 'red')], ['#ABCDEF', null]);
  });

  test('film cards: the farm’s model fills the words and the choices only; no row of a table is in its question; what it writes where nothing was asked is not kept', () => {
    const film = { title: 'Le musée', shots: [{ id: 'a', name: 'Titre', seconds: 4, ask: 'Le titre « Le musée ».' }, { id: 'b', name: 'Chiffres', seconds: 5, ask: 'Le graphique des visiteurs.', maker: 'comfyq', changes: ['en bleu'] }] }; const f = formOf(CHART);
    assert.deepEqual(Object.keys(cardSchema(f).properties), ['prompt', 'chart', 'unit', 'source', 'numbers']); const q = askCard(film, film.shots[1], { title: CHART.title, about: CHART.about }, f); assert.match(q, /number 2, lasts 5 seconds: Le graphique des visiteurs\./); assert.match(q, /en bleu/); assert.match(q, /you do not see it/); assert.ok(!/Scenography|#1a1a1a|Typeface/.test(q));
    assert.deepEqual(readFilled(f, { prompt: ' Les visiteurs ', chart: 'columns', unit: '', numbers: 'auto (Work it out)', table: 'a;b', ground: '#000000', other: 1 }), { prompt: 'Les visiteurs', chart: 'columns (Columns)' }); for (const x of [null, 'x', 3, []]) assert.deepEqual(readFilled(f, x), {});
    const s = { id: 'b', ask: 'Un.', maker: 'comfyq', comfyq: { card: 'c', title: 'T', fields: { prompt: 'vieux', ground: '#000000' }, table: 'table-1' } }; const n = { ...s, ...fillIn(s, f, { chart: 'rows (Rows)' }, 'Un.') }; assert.deepEqual(n.comfyq, { card: 'c', title: 'T', of: 'Un.', fields: { ground: '#000000', chart: 'rows (Rows)' }, table: 'table-1' }, 'a colour they chose and their table stay'); assert.equal(filledFor(n), true); assert.equal(filledFor({ ...n, ask: 'Deux.' }), false);
  });

  test('film cards: the line in film.json: given, corrected, taken back; a line that an agent wrote in another way is read as the same; a film of today is the same text', () => {
    const s = { id: 'a', maker: 'comfyq', comfyq: { from: 'picture-1.png', picture: { of: 'x', text: 'y' }, card: 'old', title: 'Old', fields: { a: 1 }, files: { b: 'c' }, table: 't', of: 'z' } }; assert.deepEqual(giveCard(s, { card: 'new', title: 'New' }).comfyq, { from: 'picture-1.png', picture: { of: 'x', text: 'y' }, card: 'new', title: 'New' }); assert.equal(cardOf({ ...s, ...giveCard(s, null) }), '');
    const [words, table, picture] = [formOf(CHART).fields[0], formOf(CHART).fields[1], formOf(CAMERA).fields[0]]; const a = { comfyq: { card: 'c' } }; assert.deepEqual(writeField(a, words, 'Un'), { comfyq: { card: 'c', fields: { prompt: 'Un' } } }); assert.deepEqual(writeField(writeField(a, words, 'Un'), words, undefined), { comfyq: { card: 'c', fields: {} } }); assert.equal(writeField(a, table, 'table-2').comfyq.table, 'table-2'); assert.deepEqual(writeField(a, picture, 'refs/a.png').comfyq.files, { source_image: 'refs/a.png' });
    const line = (/** @type {any} */ x) => { const r = /** @type {any} */ (readFilm(JSON.stringify({ title: 'T', shots: [{ id: '01-a', maker: 'comfyq', ...x }] }))); return cardOf(r.film.shots[0]); }; for (const x of [{ comfyq: 'c' }, { card: 'c' }, { comfyq: { card: 'c' } }, { comfyq: { title: 'c' } }, { card: { id: 'c' } }]) assert.equal(line(x), 'c', JSON.stringify(x)); assert.equal(line({}), ''); assert.equal(line({ comfyq: { picture: { of: 'x', text: 'y' } } }), '');
    const today = filmText({ title: 'Lina', lang: 'en', width: 1920, height: 1080, style: 'papier', palette: 'mer', shots: [{ id: '01-a', name: 'A', seconds: 2, ask: 'x', maker: 'comfyq', file: 'clip-1.mp4', comfyq: { from: 'picture-2.png', picture: { of: 'x', text: 'y' }, clip: { of: 'x', text: 'z' } } }, { id: '02-b', name: 'B', seconds: 2, ask: 'y' }, { id: '03-c', maker: 'blender', file: 'shot.mp4', blender: { as: '1' } }] }); assert.equal(filmText(/** @type {any} */ (readFilm(today)).film), today);
    // The agent writes the list again: the form of the same card is the person's; another card starts anew.
    const was = { shots: [{ id: '01-a', maker: 'comfyq', comfyq: { card: 'c', of: 'x', fields: { prompt: 'Corrigé' }, table: 'table-1' } }] }; const wrote = (/** @type {any} */ c) => withHands({ shots: [{ id: '01-a', maker: 'comfyq', comfyq: c }] }, [], was, []).shots[0].comfyq; assert.deepEqual(wrote({ card: 'c' }), was.shots[0].comfyq); assert.deepEqual(wrote({ card: 'd' }), { card: 'd' });
    // Not filled in yet, so with no `of`; or called by its title: their table and their picture stay all the same.
    const early = { shots: [{ id: '01-a', maker: 'comfyq', comfyq: { card: 'moving_rows@m1', title: 'Moving rows', files: { image: 'refs/a.png' }, table: 'table-1' } }] }; for (const card of ['moving_rows', 'Moving rows', 'moving_rows@m2']) assert.deepEqual(withHands({ shots: [{ id: '01-a', maker: 'comfyq', comfyq: { card } }] }, [], early, []).shots[0].comfyq, early.shots[0].comfyq, card);
    const full = { shots: [{ id: '01-a', maker: 'comfyq', comfyq: { card: 'c', of: 'y', fields: { prompt: 'Nouveau' }, table: 'table-2' } }] }; assert.equal(withHands(full, [], was, []), full, 'a form that is whole is not touched');
  });

  test('film cards: a card is found by its id, with or without its machine, or by the title an agent wrote; what the agent is told has no word that books', () => {
    const cards = list.map((/** @type {any} */ c) => ({ ...c, card: c.card.split('@')[0] })); const id = cards[0].card; for (const x of [id, `${id}@other`, cards[0].title, cards[0].title.toUpperCase()]) assert.equal(findCard(cards, x)?.card, id, x); assert.equal(findCard(cards, 'no such card'), null); assert.equal(findCard(cards, ''), null); assert.equal(findCard([], id), null);
    const l = cardsLine(cards); for (const c of cards) assert.ok(l.includes(JSON.stringify(c.card))); assert.match(l, /The person corrects its form and books it themselves/); assert.equal(cardsLine([]), '');
  });

  test('film cards: no card is known by its name, anywhere in what we wrote', () => {
    const ROOT = path.join(HERE, '..', '..', '..'); const ours = ['src/main/shotJobs.ts', 'src/main/comfyqShots.ts', 'renderer/chat/projects/film-cards.mjs', 'renderer/chat/projects/film.mjs', 'renderer/chat/ui/film-panel.mjs', 'renderer/chat/strings/film.en.mjs'];
    for (const f of ours) { const t = fs.readFileSync(path.join(ROOT, f), 'utf8'); assert.ok(!/code2video/i.test(t), f); for (const c of list) assert.ok(!t.includes(c.card.split('@')[0]) && !t.includes(c.title), `${f}: ${c.title}`); }
  });
};
