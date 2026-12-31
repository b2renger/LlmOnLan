// @ts-check
// MOTION_IDEAS_PLAN step 1 (projects/film-words.mjs): the words of a shot, read in its program and changed there by hand. What a person types
// is a text and never a part of the program; it stays when the agent draws the shot again; a word they took out is written nowhere; and the
// figures nobody gave are said only when that is sure.
import assert from 'node:assert/strict';
import { wordsIn, withWord, asWord, type, typedOf, typedNow, keepTyped, numbersOf, notGiven, invented } from '../../../renderer/chat/projects/film-words.mjs';
import { filmText, readFilm, setShot, atOnce, askFilm, askShots, askMend, askFaults, askRepair, askLook, askTold, ownWords, wroteFor, withHands, programOf } from '../../../renderer/chat/projects/film.mjs';

/** The words of a program, each with its kind. @param {string} src */
const seen = (src) => { const r = wordsIn(src); return r && [r.words.map((w) => [w.kind, w.text]), r.more]; };
/** A program whose words stand between those quotes. @param {string} q @param {string} [say] */
const shot = (q, say = 'BOUM !') => `import { prog } from '/lol-motion.mjs';\nexport default (k) => ({\n  draw(g, t, s) {\n    k.set(g, 'ville');\n    k.title(g, ${q}${say}${q}, { x: 110, show: prog(t, 0.4, 1.2) }); k.title(g, ${q}BOUM !${q}, { y: 80 });\n  },\n});\n`;
/** The program run for real, on a kit that only writes down what it is given. @param {string} src @returns {string[]} */
const run = (src) => { /** @type {string[]} */ const out = []; const kit = { set() {}, title: (/** @type {any} */ _g, /** @type {string} */ x) => { out.push(x); } }; new Function('prog', `${src.replace(/^import.*$/m, '').replace('export default', 'return')}`)(() => 1)(kit).draw({}, 1, {}); return out; };

export default (/** @type {any} */ test) => {
  test('words: those a shot shows are read in its program, by their place; what it works out is counted, and nothing else is taken', () => {
    assert.deepEqual(seen("draw(g, t) { k.set(g, 'ville'); k.put(g, 'bike', { x: 1 }); k.title(g, 'Samedi\\n18 avril', { y: 1 }); k.text(g, `à l'école`); k.text(g, `${n} vélos`, {}); k.title(g, on ? 'a' : 'b'); k.title(g, 'x' + y); k.title(g, 'x'.trim()); }"), [[['title', 'Samedi\n18 avril'], ['text', "à l'école"]], 4]);
    assert.deepEqual(seen("({ words: [{ say: 'il pleut', on: 'wall' }, { on: 'floor', 'say': \"l'eau\" }], things: () => ({ box: { kind: 'box', print: 'menu' }, art: { print: (g, w) => { g.fillText('vent', 1, 1); } }, sun: { name: 'sun' } }) })"), [[['say', 'il pleut'], ['say', "l'eau"], ['print', 'menu']], 1]);
    assert.deepEqual(seen("const l = w.letters('OUVERT', 1, { color: 'c' }); w.text('sign', 'BAR', 2); const r = await fetch(u); r.text(); r.text('x');"), [[['letters', 'OUVERT'], ['letters', 'BAR']], 0]);
    assert.deepEqual(seen("k.bars(g, [['Sept', 120], ['Oct', 95.5], ['Nov', n], ...more], { unit: ' km' }); k.bars(g, rows);"), [[['name', 'Sept'], ['number', '120'], ['name', 'Oct'], ['number', '95.5'], ['name', 'Nov']], 3]);
    // Comments, regular expressions, divisions, a text inside a text.
    assert.deepEqual(seen("// k.title(g, 'no')\n/* say: 'no' */ const a = t / 2, b = x.replace(/[/'\"]/g, '') / 2; k.title(g, 'yes', { size: a / b }); k.text(g, `${k.title(g, 'in')} ${{ a: `}` }.a}`)"), [[['title', 'yes']], 1]);
    assert.deepEqual([seen("k.title(g, 'yes'); const x = 'open"), seen('k.title(g, "yes"); /* open'), seen("k.title(g, 'yes', `${a`)"), seen('')], [null, null, null, [[], 0]], 'a file that is not read for sure gives no field');
    assert.deepEqual(seen("k.title(g, 'L\\'arr\\u00eat\\x21 \\u{1F6B2}'); k.title(g, '\\1'); k.title(g, String.raw`a\\n`)"), [[['title', "L'arrêt! 🚲"]], 2]);
  });

  test('words: what a person types is a text for the program, whatever it holds and whatever quotes it stands in; put back, the file is what it was', () => {
    const all = ["d'un \"mot\" `et` l’autre", 'C:\\new\\', '\\', '${k.title}', '$', '${', '`', "'", '"', '</script><script>alert(1)</script>', '<!-- x', 'a\u2028b\u2029c', '\u200fשלום\u202e abc', 'ligne 1\nligne 2', '👩‍🎨 été e\u0301', "'); k.title(g, 'x", '"); process.exit(1); ("', '`); fetch(`/x', '\u0000\u0007\ud800', 'é'.repeat(2000), ''];
    for (const q of ["'", '"', '`']) for (const typed of all) {
      const src = shot(q); const next = withWord(src, 0, 'BOUM !', typed); const name = `${q} ${JSON.stringify(typed).slice(0, 40)}`; if (next == null) throw new Error(`not written: ${name}`);
      assert.deepEqual(run(next), [typed, 'BOUM !'], name); assert.equal(withWord(next, 0, typed, 'BOUM !'), src, `${name}: put back`); assert.ok(!/<\/script|<!--|[\u200f\u2028\u202e]/i.test(next), name);
    }
    assert.deepEqual(run(/** @type {string} */ (withWord(shot("'"), 1, 'BOUM !', 'BAM !'))), ['BOUM !', 'BAM !'], 'the same word twice: the one of that field');
  });

  test('words: nothing is written when the word is not the one the person saw; one line where the library makes the rows; a bar takes a number', () => {
    assert.deepEqual([withWord(shot("'"), 0, 'BAM !', 'x'), withWord(shot("'"), 7, 'BOUM !', 'x'), withWord("k.title(g, 'a", 0, 'a', 'x')], [null, null, null]);
    assert.equal(withWord("x = { say: 'il pleut' }", 0, 'il pleut', 'il\r\n  neige'), "x = { say: 'il neige' }");
    const bars = "k.bars(g, [['Sept', 120], ['Oct', 95]], {})"; assert.equal(withWord(bars, 1, '120', ' 1 250,5 '), "k.bars(g, [['Sept', 1250.5], ['Oct', 95]], {})");
    assert.deepEqual(['', 'dix', '-4', '1e9', '0x10', '1); x('].map((x) => asWord({ kind: 'number' }, x)), [null, null, null, null, null, null]); assert.equal(asWord({ kind: 'number' }, '007'), '7');
  });

  test('typed: the shot’s line keeps the word a person typed and a mark of the one before, never that word; typed again as it was, nothing is kept', () => {
    /** @type {any} */ let s = { id: 'a', ask: 'x' }; const put = (/** @type {number} */ i, /** @type {string} */ was, /** @type {string} */ now) => { s = { ...s, ...type(s, i, was, now) }; };
    put(0, 'Lina Martin', 'Léna'); put(0, 'Léna', 'Une élève'); assert.deepEqual([typedOf(s).length, typedNow(s)], [1, ['Une élève']]); assert.match(typedOf(s)[0].of, /^[0-9a-f]{4}$/);
    const text = filmText({ shots: [s] }); assert.ok(!/Lina|Martin|Léna/.test(text), text); assert.deepEqual(typedOf(/** @type {any} */ (readFilm(text)).film.shots[0]), typedOf(s));
    put(0, 'Une élève', 'Lina Martin'); assert.equal(s.typed, undefined); put(1, 'fin', ''); assert.deepEqual([typedOf(s).length, typedNow(s)], [1, []], 'a word emptied: kept, and nothing to tell the agent');
    put(1, '', 'fin de\npartie'); put(1, 'fin de\npartie', 'fi\nn'); assert.deepEqual(typedNow(s), ['fi\nn']); s = {}; put(0, 'Portes ouvertes', 'Portes\nouvertes'); assert.deepEqual(typedNow(s), ['Portes\nouvertes'], 'only its lines: a change like another'); put(0, 'Portes\nouvertes', 'Portes'); put(0, 'Portes', 'Portes\nouvertes'); assert.deepEqual(typedNow(s), ['Portes\nouvertes']);
    assert.deepEqual(typedOf({ typed: [null, { of: 1, i: 0, now: 'x' }, { of: 'a', i: 'x', now: 'x' }, 'x'] }), []);
  });

  test('typed: when the agent draws the shot again, the person’s word stays or takes its place again; not when they have just asked for the first; and what is not sure is said, and left as it is', () => {
    const t = type({}, 0, 'BOUM !', 'Léna'); const typed = typedOf(t); const now = (/** @type {string} */ src, asked = '', l = typed) => { const r = keepTyped(src, l, asked); return [run(r.src), typedNow(r), r.back, r.gone]; };
    assert.deepEqual(now(shot("'", 'Léna')), [['Léna', 'BOUM !'], ['Léna'], [], []], 'still there');
    assert.deepEqual(now(shot('"')), [['Léna', 'BOUM !'], ['Léna'], ['Léna'], []], 'the first word again: theirs is put back, once');
    assert.deepEqual(now(shot("'"), 'Remets « Boum ! » en rouge'), [['BOUM !', 'BOUM !'], [], [], []], 'they asked for it');
    assert.deepEqual(now(shot("'"), 'Remplace BOUM ! par Léna, en rouge')[2], ['Léna']); assert.deepEqual(now(shot("'"), 'BOUM !s')[2], ['Léna'], 'a piece of another word is not that word');
    assert.deepEqual(now("export default (k) => ({ draw(g) { k.title(g, 'Autre'); } })"), [['Autre'], [], [], ['Léna']], 'neither is there');
    assert.deepEqual(keepTyped("k.title(g, 'open", typed), { src: "k.title(g, 'open", typed, back: [], gone: [] }, 'not read for sure: nothing is changed, nothing is forgotten');
    // Only its capitals were corrected, or its lines: the first word is not taken for theirs. A style's own capitals are.
    for (const [was, mine] of [['lina', 'Lina'], ['Portes ouvertes', 'Portes\nouvertes'], ['Portes\nouvertes', 'Portes ouvertes']]) { const l = typedOf(type({}, 0, was, mine)); assert.deepEqual([now(shot('`', was), '', l), now(shot('`', mine), '', l), now(shot('`', was), `écris ${was} en rouge`, l)[2]], [[[mine, 'BOUM !'], [mine], [mine], []], [[mine, 'BOUM !'], [mine], [], []], [mine]]); }
    assert.deepEqual(now(shot("'", 'LINA'), '', typedOf(type({}, 0, 'lina', 'Lina'))), [['LINA', 'BOUM !'], ['Lina'], [], []]);
    // The one of two that was changed, wherever the shot has it now; both of them; and one that was emptied.
    assert.deepEqual(now(shot("'"), '', typedOf(type({}, 1, 'BOUM !', 'BAM !')))[0], ['BOUM !', 'BAM !']); const two = type(t, 1, 'BOUM !', 'BAM !'); assert.deepEqual(now(shot("'"), '', typedOf(two))[0], ['Léna', 'BAM !']);
    assert.deepEqual(now(shot("'"), '', typedOf(type({}, 0, 'BOUM !', ''))), [['', 'BOUM !'], [], [], []]);
  });

  test('typed: a mark is too short to find a name from it, so two texts of a shot may have the same one: nothing is put back, and it is said', () => {
    /** @type {Map<string, string>} */ const marks = new Map(); /** @type {string[]} */ let pair = [];
    for (let n = 0; !pair.length; n += 1) { const of = typedOf(type({}, 0, `mot ${n}`, 'x'))[0].of; if (marks.has(of)) pair = [/** @type {string} */ (marks.get(of)), `mot ${n}`]; marks.set(of, `mot ${n}`); }
    const src = `k.title(g, '${pair[0]}'); k.title(g, '${pair[1]}')`; const r = keepTyped(src, typedOf(type({}, 0, pair[0], 'Léna'))); assert.deepEqual(r, { src, typed: [], back: [], gone: ['Léna'] });
  });

  test('figures: an hour, a date, a year, an amount that nobody wrote is said as it is on screen; what they wrote in another way, a step or a name is not', () => {
    const no = (/** @type {string} */ text, /** @type {string[]} */ ...wrote) => notGiven(text, numbersOf(wrote)); const welcome = "Souhaite la bienvenue aux nouveaux étudiants de l'école, en 12 secondes.";
    // The four films of our trials that gave one, and the recipe.
    assert.deepEqual(['8h30', 'la rentrée · 8 h 30', 'lundi · 8h30', 'Rentrée 2025 · Bienvenue', 'bienvenue'].map((x) => no(x, welcome)), [['8h30'], ['8 h 30'], ['8h30'], ['2025'], []]);
    assert.deepEqual(no('500 g de farine, 10 min à 220 °C', 'La recette du pain, en 15 secondes.'), ['500 g', '10 min', '220 °C']);
    assert.deepEqual([no('12–16 mai', 'du 12 au 16 mai'), no('16/05/2027', 'le 16 mai'), no('le 3 mai', 'un samedi'), no('May 7', 'one day'), no('1 200 élèves', '1200 élèves'), no('12,5 %', '12.5 %')], [[], ['16/05/2027'], ['3 mai'], ['May 7'], [], []]);
    for (const [screen, wrote] of [['20 h', 'at 8 pm'], ['8 pm', 'à 20 h'], ['20:00', 'huit heures du soir'], ['8 h 30', 'huit heures et demie'], ['18 h 45', 'dix-huit heures quarante-cinq'], ['99 bougies', 'quatre-vingt-dix-neuf bougies'], ['2026', 'deux mille vingt-six'], ['2026', 'two thousand and twenty-six'], ['250 élèves', 'deux cent cinquante élèves'], ['71', 'soixante et onze'], ['12 h', 'à midi'], ['14/07', 'le 14 juillet']]) assert.deepEqual(no(screen, wrote), [], `${screen} / ${wrote}`);
    for (const screen of ['1', 'étape 2', '3.', '1/3', 'en 3D', 'MP3', 'salle B204', 'le 1er jour', 'la 21e fois', 'CO2', 'H2O']) assert.deepEqual(no(screen, 'rien'), [], screen);
    const s = (/** @type {string} */ id, /** @type {string} */ src, /** @type {string[]} */ typed = []) => ({ id, words: /** @type {any} */ (wordsIn(src)).words, typed });
    assert.deepEqual(invented([s('a', "k.title(g, 'Bienvenue')"), s('b', "k.title(g, 'Lundi'); k.text(g, '8h30'); k.title(g, '8h30')"), s('c', "k.title(g, 'Rentrée 2025 · 9 h')", ['Rentrée 2025 · 9 h'])], [welcome]), [{ id: 'b', n: 2, i: 1, what: '8h30' }], 'where it is, once; a text the person typed is theirs, whole');
    assert.deepEqual(invented([s('a', "k.title(g, '9 h')"), s('b', "k.title(g, 'à 9 h')", ['à 9 h'])], []), [], 'and what they typed in one shot is given for the others');
  });

  test('typed: the agent is told whose words these are, at a redo and at each correction, and the look that they are right; ComfyQ is told nothing of them', () => {
    const film = { title: 'T', lang: 'fr', style: 'bd', shots: [{ id: '01-a', name: 'A', seconds: 3, ask: 'une fille', ...type({}, 0, 'Lina', 'Léna "la\ngrande"') }, { id: '02-b', name: 'B', seconds: 3, ask: 'un chien', maker: 'comfyq', ...type({}, 0, 'x', 'Rex') }] }; const its = '"Léna \\"la\\ngrande\\""';
    const redo = askShots(film, ['01-a'], { made: true }); assert.ok(redo.includes(`The person typed these words on the picture themselves, letter for letter: they stay, unless this message asks for others: ${its}`), redo);
    const mend = askMend(film, [{ id: '01-a', in: 1, what: 'cut' }]); const faults = askFaults(film, [{ id: '01-a', what: 'Plan « A » : coupé' }]); for (const x of [mend, faults]) assert.ok(x.includes(`The words the person typed in “A” stay letter for letter, make room for them: ${its}`), x);
    assert.ok(!askFaults(film, [{ id: '02-b', what: 'x' }]).includes('Léna') && !askMend({ ...film, shots: film.shots.map((x) => ({ ...x, typed: undefined })) }, [{ id: '01-a', in: 1, what: 'cut' }]).includes('typed'));
    assert.ok(askLook(film, [{ n: 1, id: '01-a', in: 1 }]).includes(`themselves, and they are right as they are: ${its}`)); for (const what of /** @type {const} */ (['picture', 'clip'])) for (const s of film.shots) assert.ok(!/Léna|Rex/.test(askTold(film, s, what)));
    const long = { shots: Array.from({ length: 9 }, (_, i) => ({ id: `0${i}-a`, ask: 'x', typed: Array.from({ length: 5 }, (_x, j) => ({ of: 'a', i: j, now: `${j}`.repeat(2000) })) })) }; assert.ok(atOnce(long, long.shots.map((s) => s.id)).length < 9, 'a message has room for them');
  });

  test('figures: what a person wrote is their subject, their messages without ours around them, their changes, their notes and the sentences they wrote again; when it is not known, nothing is said', () => {
    const film = { title: 'T', shots: [{ id: '01-a', name: 'A', seconds: 3, ask: 'à 8h30, l’agent', changes: ['plus grand'], notes: [{ at: 1, what: 'ici 3 vélos' }] }, { id: '02-b', name: 'B', seconds: 4, ask: 'le 12 mars', byHand: true }] }; const user = (/** @type {string} */ content) => ({ role: 'user', content }); const files = ['film.json', 'subject.md', 'shots/01-a/photo.png', 'refs/annotations/a.jpg'];
    // Each request of ours quotes the list, or says a length: none of it is the person's.
    const ours = [askShots(film, ['01-a'], { made: true }), askShots(film, ['01-a']), askShots(film, ['01-a', '02-b']), askShots({ shots: [film.shots[0]] }, ['01-a']), askShots({ shots: [film.shots[0], { ...film.shots[0], id: '03-c' }] }, ['01-a', '03-c']), askMend(film, [{ id: '01-a', in: 1, what: '9 h' }]), askFaults(film, [{ id: '01-a', what: '9 h' }]), askRepair(film, [{ id: '01-a', why: 'line 9' }])];
    assert.deepEqual(ours.map(ownWords), ours.map(() => '')); assert.equal(ownWords(askFilm('Un film sur l’eau.', 20)), 'Un film sur l’eau.'); assert.equal(ownWords('Make the title red.'), 'Make the title red.');
    assert.deepEqual(wroteFor(film, files, 'Bienvenue', [user(ours[0]), user('ajoute 2026'), { role: 'assistant', content: '9 h', told: [{ text: 'et 14 h' }] }]), ['Bienvenue', '', 'ajoute 2026', 'et 14 h', 'plus grand', 'ici 3 vélos', 'le 12 mars']);
    assert.deepEqual([wroteFor(film, files, '', [user('plus grand')]), wroteFor(film, [...files, 'refs/programme.pdf'], 'Bienvenue', []), wroteFor(film, [...files, 'horaires.png'], 'Bienvenue', [])], [null, null, null], 'a film from somebody else; a file they gave'); assert.ok(wroteFor(film, files, '', [user(askFilm('Bienvenue', 10))]), 'a film from before subject.md');
    // The agent writes the list again: a sentence it left as it was is still theirs.
    const again = { ...film, shots: film.shots.map(({ byHand, ...s }) => s) }; assert.deepEqual(/** @type {any[]} */ (withHands(again, files, film, files).shots).map((s) => s.byHand), [undefined, true]); assert.equal(withHands(setShot(again, '02-b', { ask: 'le 14 mars' }), files, film, files).shots[1].byHand, undefined);
    assert.deepEqual([{ id: 'a' }, { id: 'a', maker: '3d' }, { id: 'a', maker: 'blender', file: 'shot.mp4' }, { id: 'a', maker: 'comfyq' }, { id: 'a', file: 'x.mp4' }].map(programOf), ['shots/a/shot.mjs', 'shots/a/shot.mjs', '', '', '']);
  });
};
