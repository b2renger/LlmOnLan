// @ts-check
// LOL_MOTION_PLAN steps 2 and 5 (projects/film.mjs): the list of shots as data. The styles the window offers are the
// drawing kit's own; a change of one shot moves one line; what the agent is asked names one file; every other file of the
// film is kept aside meanwhile; and nothing the film's page says is taken as it comes.
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { STYLES as DRAWN } from '../../../assets/agent-page/lol-styles.mjs';
import { staysHere, STYLES, LETTERS, FORMATS, indexHtml, filmText, readFilm, newFilm, filmLanguage, fileOf, setShot, moveShot, dropShot, addShot, askFilm, askRepair, askShots, guarded, heard, stateOf, momentsOf, askLook, readLook, askMend, askFaults, drawnBy, faultsOf, LOOK_SCHEMA, withHands, baseKey, handLength, toDraw, takesOf, keptPicture, showTake, toldOf, tellIt, askTold, LOOK_WORDS, MOST, atOnce, onlyDraws, keepChanges, wantsComfyq, notesOf, notedIn, followed, withoutNotes } from '../../../renderer/chat/projects/film.mjs';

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

  test('film: the typefaces offered are the files that come with the kit, and those its page knows', () => {
    const kit = new URL('../../../assets/agent-page/', import.meta.url);
    assert.deepEqual(readdirSync(kit).filter((f) => f.endsWith('.ttf')).sort(), LETTERS.map((n) => `lol-${n}.ttf`).sort());
    assert.deepEqual(/const LETTERS = (\[[^\]]+\])/.exec(readFileSync(new URL('lol-film.mjs', kit), 'utf8'))?.[1].match(/\w+/g), [...LETTERS]);
  });

  // Found by the films' bench, 2027-01-01: the app's page always says en-US (main sets Chromium's language for Open WebUI), so on a French computer
  // every film began in English, and the ready-made ones opened in English.
  test('film: a film starts in the computer’s own language, not in the page’s', () => {
    const page = { navigator: { language: 'en-US' } }; const src = (/** @type {string} */ rel) => readFileSync(new URL(`../../../${rel}`, import.meta.url), 'utf8');
    assert.deepEqual([filmLanguage({ ...page, lol: { language: 'fr-FR' } }), filmLanguage({ ...page, lol: { language: '' } }), filmLanguage({ navigator: { language: 'fr-CA' } }), filmLanguage(null)], ['fr', 'en', 'fr', 'en']);
    assert.match(src('src/main/index.ts'), /additionalArguments: \[`--lol-language=\$\{app\.getPreferredSystemLanguages\(\)/); assert.match(src('src/preload/index.ts'), /language: \(process\.argv\.find/);
    for (const rel of ['ui/film-panel.mjs', 'ui/film-ready.mjs', 'projects/film-ready.mjs']) assert.ok(!/navigator\.language/.test(src(`renderer/chat/${rel}`)), rel);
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
    // "file" is what somebody else made: the shot's own program named there is none, and its folder is not part of a name.
    const files = (/** @type {string[]} */ ...l) => /** @type {any} */ (readFilm(JSON.stringify({ shots: l.map((file) => ({ id: '01-a', file, ask: 'x' })) }))).film.shots;
    assert.deepEqual(files('shots/01-a/shot.mjs', 'shot.mjs', './shot.mjs', 'scene.py'), Array(4).fill({ id: '01-a', ask: 'x' }));
    assert.deepEqual(files('shots/01-a/clip.mp4', 'clip.mp4', 'shots/02-b/clip.mp4').map((/** @type {any} */ x) => x.file), ['clip.mp4', 'clip.mp4', 'shots/02-b/clip.mp4']);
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
    assert.match(one, /^Redo one shot of the film, and write no other file:\n- shot 2 of 3, “Le pont”, 3 seconds, in shots\/02-pont\/shot\.mjs: Elle passe le pont\.\nWhat to change: plus de vent\nfilm\.json already says all this/);
    assert.match(askShots(setShot(film, '02-pont', { maker: '3d' }), ['01-depart', '02-pont']), /\n- shot 1 of 3, “[^”]*”, [\d.]+ seconds, in shots\/[^\n]*\n- shot 2 of 3, “[^”]*”, [\d.]+ seconds, in 3D \(the motion-3d skill\), in shots\/02-pont\/shot\.mjs/);
    assert.ok(!filmText(setShot(setShot(film, '02-pont', { maker: '3d' }), '02-pont', { maker: undefined })).includes('maker'), 'drawn again: the line says nothing');
    // The style of matter and light has a skill of its own: each shot the agent draws names it, and a shot by other hands does not.
    const lit = { ...setShot(film, '02-pont', { maker: '3d' }), style: 'matiere' }; assert.match(askShots(lit, ['01-depart', '02-pont']), /\n- shot 1 of 3, [^\n]*with matter and light \(the motion-matter skill\), [^\n]*\n- shot 2 of 3, [^\n]*in 3D \(the motion-3d skill\), /); assert.doesNotMatch(askShots(film, ['01-depart']), /motion-matter/);
    assert.match(askShots(film, ['01-depart']), /^Make one shot/); assert.match(askShots(film, ['01-depart', '02-pont']), /^Make these 2 shots[^\n]*\n- shot 1[^\n]*\n- shot 2[^\n]*\nfilm\.json already [^\n]+\nAnswer in French\.$/);
    assert.match(askFilm('Un film sur l’eau', 20), /^Un film sur l’eau\n\n.*about 20 seconds unless I said another length.*the language of my words/);
  });

  test('film: while one shot is made, every other text of the film is kept aside; a new file is not', () => {
    assert.deepEqual(guarded(paths, film, ['02-pont']), ['film.json', 'look.mjs', 'shots/01-depart/shot.mjs']);
    // the list is put back after such a request, so the skill does not ask for a line in it then: it knows the request by these words
    const only = 'write no other file'; assert.ok(askShots(film, ['02-pont']).includes(only)); const skill = readFileSync(new URL('../../../assets/skills/motion-3d/SKILL.md', import.meta.url), 'utf8').replace(/\s+/g, ' '); assert.match(skill, new RegExp(`a request that says to ${only}[^.;]*: no \`theirs\``));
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

  // ---- the look: the farm's model sees small pictures of the film
  const said = (/** @type {number[]} */ seconds) => { let start = 0; return seconds.map((s, i) => { const r = { id: `${String(i + 1).padStart(2, '0')}-x`, name: `n${i + 1}`, start, seconds: s, state: 'made' }; start += s; return r; }); };
  test('look: two pictures a shot on one sheet of twelve at most, one a shot when there are many, never in the passage from the shot before', () => {
    for (const [seconds, pictures, sheets] of /** @type {[number[], number, number][]} */ ([[[4], 9, 1], [[4, 4, 4, 4, 4], 10, 1], [[2, 9, 3, 3], 9, 1], [[3, 1, 0.5], 9, 1], [Array(8).fill(2), 12, 1], [Array(12).fill(2), 12, 1], [Array(20).fill(2), 20, 2], [Array(40).fill(2), 36, 3]])) {
      const all = said(seconds); const got = momentsOf(all); const flat = got.flat();
      assert.deepEqual([flat.length, got.length], [pictures, sheets], JSON.stringify(seconds)); assert.deepEqual(flat.map((c) => c.n), flat.map((_, i) => i + 1), 'numbered through');
      for (const c of flat) { const s = /** @type {any} */ (all.find((x) => x.id === c.id)); assert.ok(c.at >= s.start + Math.min(0.8, s.seconds * 0.9) && c.at < s.start + s.seconds, JSON.stringify([c, s])); }
      if (seconds.length <= 12) for (const s of all) assert.ok(flat.some((c) => c.id === s.id), 'every shot is seen');
    }
    assert.equal(momentsOf(said([2, 9, 3, 3])).flat().filter((c) => c.id === '02-x').length, 4, 'a long shot is looked at more often');
    assert.deepEqual(momentsOf([{ ...said([3])[0], state: 'todo' }]), [], 'a card is not a picture of the film'); assert.ok(momentsOf(said([3, 3]), ['02-x']).flat().every((c) => c.id === '02-x'));
  });

  test('look: the model is told what each picture must show, and nothing of its answer is taken as it comes', () => {
    const cells = momentsOf(film.shots.map((s, i) => ({ id: s.id, name: s.name, start: i * 4, seconds: s.seconds, state: 'made' }))).flat();
    const words = askLook(film, cells); assert.match(words, /- shot 1 of 3, “Le départ” \(pictures 1, 2, 3\): Lina part à vélo\./); assert.match(words, /in French/); assert.match(words, /say nothing about movement/); assert.match(words, /Not a fault: .*an end in black that was asked for and is not seen/, 'the sheets are drawn without it (lol-motion.mjs, hands)');
    assert.match(askLook({ ...film, lang: 'en' }, cells), /the language “en”/);
    assert.match(askLook(film, [{ n: 1, id: '02-pont', in: 1 }]), /its pictures:\n- shot 2 of 3, “Le pont” \(picture 1\)/, 'a shot looked at alone keeps its number in the film: “in shot 3” is said by the person of that one');
    assert.deepEqual(readLook({ faults: [{ picture: 4, what: '  Elle  flotte.\n' }, { picture: 99, what: 'x' }, { picture: 'a' }, null, { picture: 1, what: '' }] }, cells), [{ id: cells[3].id, in: cells[3].in, what: 'Elle flotte.' }]);
    assert.deepEqual([readLook(null, cells), readLook({ faults: 'no' }, cells)], [[], []]); assert.ok(LOOK_SCHEMA.properties.faults.maxItems <= 8);
  });

  test('look: the agent is asked for the shots at fault by their files, and nothing else', () => {
    const text = askMend(film, [{ id: '02-pont', in: 1.2, what: 'Le pont flotte.' }, { id: 'gone', in: 1, what: 'x' }]);
    assert.match(text, /^The farm's model looked at small pictures of the film\. Correct these shots, change nothing else in them, and write no other file:\n- shot 2 of 3, “Le pont”, in shots\/02-pont\/shot\.mjs, 1\.2 s after it starts: Le pont flotte\.\nLeave a shot/);
    assert.deepEqual(faultsOf({ name: 'Le pont' }, ['Plan « Le pont » : a', 'Shot “Le pont”: b', 'Plan « Le départ » : « Le pont »']), ['Plan « Le pont » : a', 'Shot “Le pont”: b']);
  });

  test('film: our own messages are in English, and ask for an answer in the language of the film', () => {
    const of = (/** @type {string} */ lang) => ({ lang, title: '', width: 1920, height: 1080, style: 'papier', shots: [{ id: '01-a', name: 'A', ask: 'Une porte', seconds: 3 }] });
    const all = (/** @type {any} */ film) => [askShots(film, ['01-a'], { made: true, change: 'plus grand' }), askMend(film, [{ id: '01-a', in: 1, what: 'x' }]), askFaults(film, [{ id: '01-a', what: 'x' }]), askRepair(film, [{ id: '01-a', why: 'x' }])];
    for (const x of all(of('fr'))) assert.match(x, /\nAnswer in French\.$/); for (const x of all(of('de'))) assert.match(x, /\nAnswer in the language “de”\.$/); for (const x of [...all(of('en')), ...all(of(''))]) assert.doesNotMatch(x, /Answer in/);
    assert.match(askFilm('Une porte', 20, of('fr')), /write there the language of my words, and answer me in it\./);
  });
  test('changes: what a person asked to change is kept in the shot\'s line, in order, and wins over the sentence for the agent, the look and the correction', () => {
    const one = setShot(film, '02-pont', /** @type {any} */ (keepChanges(['En gros plan sur\n son visage. ', 'Il neige.', 'En gros plan sur son visage.', ' ']))); const s = one.shots[1];
    assert.deepEqual(s.changes, ['Il neige.', 'En gros plan sur son visage.'], 'one a line, the same one once, at its last place'); assert.deepEqual(readFilm(filmText(one)), { ok: true, film: one });
    const cells = [{ n: 1, id: '01-depart', in: 1 }, { n: 2, id: '02-pont', in: 1 }];
    assert.match(askLook(one, cells, ['Plus de neige.']), /- shot 2 of 3, “Le pont” \(picture 2\): [^\n]+\n  Then the person asked for this, each line newer and stronger than what is above it:\n  - Il neige\.\n  - En gros plan sur son visage\.\nThe person's last words to whoever drew it, the newest and strongest of all:\n- Plus de neige\.\n\nA fault/);
    assert.ok(!/person asked for this|last words/.test(askLook(film, cells)), 'nothing asked, nothing said');
    const redo = askShots(one, ['02-pont'], { made: true }); assert.match(redo, /\n  - Il neige\.\n  - En gros plan sur son visage\.\nfilm\.json already [^\n]+\nAnswer in French\.$/, 'a redo without words keeps to them');
    const more = askShots(one, ['02-pont'], { made: true, change: 'En gros plan  sur son visage.' }); assert.match(more, /it:\n  - Il neige\.\nWhat to change: En gros plan {2}sur son visage\.\nfilm\.json already [^\n]+\nAnswer in French\.$/, 'the new one is said once');
    assert.match(askMend(one, [{ id: '02-pont', in: 1, what: 'x' }, { id: '02-pont', in: 2, what: 'y' }]), /: y\nWhat the person asked to change in “Le pont” stays:\n- Il neige\.\n- En gros plan sur son visage\.\nLeave a shot/);
    const long = keepChanges(['a'.repeat(15000), 'b'.repeat(15000), 'c']).changes; assert.deepEqual((long || []).map((x) => x[0]), ['b', 'c'], 'the oldest go'); assert.equal(keepChanges([' ']).changes, undefined);
    // The agent wrote the list again: the person's words come back, and are not touched by hand's own way in.
    assert.deepEqual(withHands(film, paths, one, paths).shots[1].changes, s.changes); assert.equal(withHands(film, paths, one).shots[1].changes, undefined);
  });

  test('look: only the shots a turn drew again are looked at; all of them when what they share changed', () => {
    assert.deepEqual(drawnBy(film, ['shots\\02-pont\\shot.mjs', 'refs/x.png']), ['02-pont']); assert.deepEqual(drawnBy(film, ['C:/p/shots/01-depart/shot.mjs']), ['01-depart']);
    // The third shot is a film somebody brought: it has no text of the agent's, so there is nothing in it to correct.
    for (const all of ['look.mjs', 'film.json']) assert.deepEqual(drawnBy(film, [all]), film.shots.filter((/** @type {any} */ s) => !s.file).map((/** @type {any} */ s) => s.id));
    assert.ok(film.shots.some((/** @type {any} */ s) => s.file)); assert.deepEqual(drawnBy(film, ['notes.md']), []);
    assert.match(askMend(setShot(film, '02-pont', { maker: '3d' }), [{ id: '02-pont', in: 1, what: 'x' }]), /, in 3D \(the motion-3d skill\), in shots\/02-pont\/shot\.mjs, 1 s after/);
  });

  test('hand: a work found in the folder is put in the list, a person\'s “without it” stays, and the list is not written for nothing', () => {
    const there = [...paths, 'shots/01-depart/effect.mp4', 'shots/02-pont/over.webp', 'shots/02-pont/drawing.anicraft'];
    assert.equal(withHands(film, paths), film);
    const one = withHands(film, there); assert.deepEqual(one.shots.map((/** @type {any} */ s) => [s.effect, s.over]), [[true, undefined], [undefined, true], [undefined, undefined]]);
    assert.equal(withHands(one, there), one); assert.equal(one.shots[1].camera, 'low');
    const off = setShot(one, '01-depart', /** @type {any} */ ({ effect: false })); assert.equal(withHands(off, there), off);
    // The agent wrote the list again and knows nothing of the works.
    assert.deepEqual(withHands(film, there, off).shots.map((/** @type {any} */ s) => [s.effect, s.over]), [[false, undefined], [undefined, true], [undefined, undefined]]);
  });

  test('hand: a shot is given again to EffectCraft when its drawing, its length or the film\'s style changed, and not for a word of the list', () => {
    const [s] = film.shots; const k = baseKey(film, s, ['a', 'b']);
    assert.equal(baseKey(film, { ...s, name: 'x', ask: 'y', effect: true }, ['a', 'b']), k);
    for (const o of [baseKey(film, s, ['a2', 'b']), baseKey(film, s, ['a', 'b2']), baseKey(film, { ...s, seconds: 5 }, ['a', 'b']), baseKey({ ...film, palette: 'x' }, s, ['a', 'b']), baseKey({ ...film, width: 1080 }, s, ['a', 'b']), baseKey({ ...film, letters: 'syne' }, s, ['a', 'b'])]) assert.notEqual(o, k);
  });

  test('hand: a work shorter or longer than its shot is said, one switched off is not', () => {
    const said = { seconds: 4, lasts: { effect: 3, over: 4.05 } };
    assert.deepEqual(handLength({ effect: true, over: true }, said), { app: 'effectcraft', is: 3, shot: 4 });
    assert.equal(handLength({ effect: false, over: true }, said), null); assert.equal(handLength({ effect: true }, null), null);
    assert.deepEqual(stateOf(film.shots[0], paths, { name: 'Le départ', state: 'made', why: 'effect.mp4 does not open: x' }, []), { state: 'made', why: 'effect.mp4 does not open: x' });
  });

  test('hand: what the page gives of one shot is a film or pictures, or nothing', () => {
    const mp4 = new Uint8Array(200); mp4.set([0, 0, 0, 24, 0x66, 0x74, 0x79, 0x70]); const png = new Uint8Array(40); png.set([0x89, 0x50, 0x4e, 0x47, 13, 10, 26, 10]);
    const files = (/** @type {any} */ l) => heard({ lolFilm: { shot: { n: 1, files: l } } })?.shot?.files.length;
    assert.deepEqual([files([mp4.buffer]), files([png.buffer, png.buffer]), files([png.buffer, new ArrayBuffer(30)]), files(['x']), files('x'), files([])], [1, 2, 0, 0, 0, 0]);
    assert.deepEqual(heard({ lolFilm: { shots: [{ id: 'a', lasts: { effect: 3, over: 'x', other: 2 } }] } })?.shots?.[0].lasts, { effect: 3, over: 0 });
  });

  test('comfyq: what it made for a shot, in order; the picture a clip starts on is the one kept; its text is good for one sentence', () => {
    const there = ['shots/02-pont/clip-1.mp4', 'shots/02-pont/picture-10.png', 'shots/02-pont/picture-2.jpg', 'shots/02-pont/picture-2.mp4.tmp', 'shots/02-pont/refs/picture-3.png', 'shots/01-depart/picture-1.png'];
    assert.deepEqual(takesOf(there, '02-pont').map((x) => x.file), ['picture-2.jpg', 'picture-10.png', 'clip-1.mp4']); assert.deepEqual(takesOf([], '02-pont'), []);
    const s = film.shots[1]; assert.equal(keptPicture(s, there), 'picture-10.png'); const one = { ...s, ...showTake(s, 'picture-2.jpg') }; assert.equal(keptPicture(one, there), 'picture-2.jpg');
    assert.equal(keptPicture({ ...one, ...showTake(one, 'clip-1.mp4') }, there), 'picture-2.jpg', 'the clip shown, its picture is still the one kept'); assert.equal(keptPicture(s, []), '');
    const told = { ...one, ...tellIt(one, 'picture', 'A bridge.') }; assert.equal(told.comfyq.from, 'picture-2.jpg'); assert.equal(toldOf(told, 'picture'), 'A bridge.'); assert.equal(toldOf({ ...told, ask: 'other' }, 'picture'), ''); assert.equal(toldOf(told, 'clip'), '');
    assert.equal(toldOf({ ...told, comfyq: { picture: { of: told.ask, text: { a: 1 } } } }, 'picture'), '', 'a list is anybody\'s file');
  });

  test('comfyq: such a shot is to make until it shows something, and never the agent\'s to draw or to correct', () => {
    const his = setShot(film, '02-pont', { maker: 'comfyq' }); const s = his.shots[1]; const mjs = [...paths, 'shots/02-pont/shot.mjs'];
    assert.equal(stateOf(s, mjs, null, []).state, 'todo', 'an older drawing is not what it shows'); assert.equal(stateOf({ ...s, file: 'picture-1.png' }, [...paths, 'shots/02-pont/picture-1.png'], null, []).state, 'made');
    assert.ok(!toDraw(his, []).includes('02-pont')); assert.ok(toDraw(film, []).includes('02-pont')); assert.ok(!drawnBy(his, ['film.json']).includes('02-pont'));
  });

  test('comfyq: the agent writes the list again without it: it is still ComfyQ\'s, unless the agent has just drawn it; a file that is gone is not named', () => {
    const line = { maker: 'comfyq', file: 'picture-1.png', comfyq: { from: 'picture-1.png' } }; const was = { ...film, shots: film.shots.map((/** @type {any} */ s) => (s.id === '02-pont' ? { ...s, ...line } : s)) };
    const pic = 'shots/02-pont/picture-1.png'; const old = paths.filter((p) => p !== 'shots/02-pont/shot.mjs'); const had = [...old, pic]; const of = (/** @type {any} */ f) => { const { maker, file, comfyq } = f.shots[1]; return { maker, file, comfyq }; };
    assert.deepEqual(of(withHands(film, had, was, had)), line); assert.deepEqual(of(withHands(film, [...had, 'shots/02-pont/shot.mjs'], was, had)), { maker: undefined, file: undefined, comfyq: undefined });
    assert.deepEqual(of(withHands(film, had, was)), { maker: undefined, file: undefined, comfyq: undefined }, 'not after a turn: the person took it off');
    assert.deepEqual(of(withHands(was, old, was, old)), { ...line, file: undefined });
  });

  test('comfyq: its model is told the film\'s look and the words of its other shots, what was written before, and what may move', () => {
    for (const [style, all] of Object.entries(STYLES)) for (const p of ['is', ...all]) assert.ok(LOOK_WORDS[style][p], `${style} ${p}`);
    let f = { ...film, style: 'papier', palette: 'mer' }; f = setShot(f, '01-depart', /** @type {any} */ ({ maker: 'comfyq', ...tellIt(f.shots[0], 'picture', 'Lina has short red hair.') }));
    const words = askTold(f, f.shots[1], 'picture'); assert.match(words, /^A short film, “[^”]+”, shot by shot:\n1\. Lina part à vélo\./); assert.match(words, /layers of cut paper.*, a deep teal ground/); assert.match(words, /- Lina has short red hair\./); assert.doesNotMatch(words, /written before/);
    const again = askTold(f, { ...f.shots[0], ask: 'Lina part à pied.' }, 'picture'); assert.match(again, /for the sentence “Lina part à vélo\.”: Lina has short red hair\./); assert.doesNotMatch(again, /Other shots/);
    const clip = askTold(f, { ...f.shots[0], seconds: 3.5 }, 'clip'); assert.match(clip, /continues it for 4 seconds\. The picture was made from these words: Lina has short red hair\./); assert.match(clip, /Do not describe again/);
  });

  test('blender: a program that only draws runs by itself; one that names a file, the network, another module or a way round waits for a yes', () => {
    for (const ok of ["light('day'); ball('open book', 2, color='c')", 'import math\nfrom math import sin, cos\nimport bpy, mathutils\nx = sin(SECONDS)', 'from mathutils import Vector  # a point', 'import random as r', "ball('loaded', 1); saved = 2", "bpy.ops.mesh.primitive_torus_add(location=(0, 0, 1)); adopt(bpy.context.object, 'a')"]) assert.ok(onlyDraws(ok), ok);
    for (const no of ['import os', 'import math, os', 'x = 1; import os', 'if x: import os', 'from urllib.request import urlopen', "open('C:/x')", 'exec ("1")', '().__class__', "bpy.ops.wm.save_as_mainfile(check=True)", "img.filepath = 'x'", "bpy.data.libraries.load('x')", "tex.image = bpy.data.images.load('C:/x.png')", 'f = bpy.data.fonts.load', "img.filepath_raw = 'x'", "img.save()", "bpy.ops.clip.open(directory='x')", 'bpy.app.driver_namespace', '  import socket', 'from . import x', "getattr(bpy, 'ap' + 'p')", 'import importlib']) assert.ok(!onlyDraws(no), no);
  });

  test('blender: no way round by another name, another spelling or a string whose end is hidden; what is only said, in a comment or in letters, stops nothing', () => {
    for (const no of ["os.startfile('C:/x.exe')", 'from lol3d import os as q\nq.system(1)', "bpy.data.path_resolve('texts').new('x').from_string('import os')", "bpy.context.path_resolve('blend_data')", 'bpy.types.WM_OT_url_open.execute(a, None)', 'T = bpy.types', "bpy.ops.mesh.primitive_cube_add(**{'filepath': 'C:/x'})", "bpy.ops.object.bake(type='COMBINED')", "re.enum.sys.modules['os'].system('x')", 'import random\nrandom._os.system(1)', 'from random import _os as o', 'f = open\nf(1)', '[open][0](1)', "import functools, bpy\nfunctools.reduce(getattr, ('data', 'images', 'lo' + 'ad'), bpy)", 'import bpy as b\nb.ops.wm.url_open()', 'import bpy.ops as o', 'from bpy import ops', 'x = bpy', 'o = bpy.ops\no.image.open()',
      "t = bpy.data.texts.new('a')", 't.as_module()', "d.cache_directory = 'x'", 'bpy.ops.render.render(write_still=True)', "s.strips.new_image('a', 'C:/x.png', 1, 1)", "(bpy.data.images.  # the picture\n  load('C:/x.png'))", "bpy.data.images.\\\nload('C:/x.png')", "im.unpack(method='WRITE_LOCAL')", "nodes.new('GeometryNodeImportText')", "o.driver_add('location', 0)", 'bpy.context.window_manager.clipboard', "curve.driver.expression = 'x'", 'bpy.ops.object.volume_import(files=[1])',
      '\fimport os', 'import\fos', '# a\rimport os', 'ｏｓ.system(1)', 'ｏpen(1)', 'match random:\n  case object(_os=o): o.system(1)', 'match i:\n  case(object(load=f)): f(1)', '(x for x in y).gi_frame.f_back', "('{0._' + '_globals_' + '_}').format(box)", 'f"{d["#"]}"; import os', "f'''{d['''#''']}'''; import os", "__import__('os')", 'import numpy as np\nnp.load(1)', 'import numpy as np\nn = np\nn.load(1)', "import numpy as np\nnp.zeros(3).tofile('C:/x')", 'from numpy import load']) assert.ok(!onlyDraws(no), no);
    for (const ok of ["# the door is open (30 degrees), as in ____ libraries\nbox('door', 1)", "text('sign', 'open (24 h)', 1)", "x = 1  # note: import nothing", '\"\"\"\nimport the crate first, then the mast\n\"\"\"\nbox("a", 1)', "text('t', 'l\\'école # 3', 1)  # d'accord", "f'{n:02d} {d[\"a\"]}'", 'from math import (\n    sin,\n    cos,\n)', 'import numpy as np\nfor a in np.linspace(0, 1, 5): ball(f"b{a}", .1, foot=(np.cos(a), 0, 0))', "hand.data.transform(__import__('mathutils').Matrix.Translation((0, 0, 1)))", "def main():\n    box('a', 1)\nif __name__ == '__main__': main()",
      'import bmesh\nbm = bmesh.new(); bmesh.ops.create_cube(bm, size=1); bm.to_mesh(me)', "bpy.context.preferences.edit.keyframe_new_interpolation_type = 'LINEAR'", 'crane.load = 2; opened = True; door(open=30)', "texts = ['A', 'B']; timers = 3; expression = 'smile'"]) assert.ok(onlyDraws(ok), ok);
  });

  test('long texts: forty shots of 20,000 characters go in messages the agent takes, each shot whole; the other shots, the look and ComfyQ get the beginning only', () => {
    const long = `Lina entre. ${'Elle regarde par la fenêtre. '.repeat(700)}`.slice(0, MOST.shot); const f = { ...film, shots: Array.from({ length: 40 }, (_, i) => ({ id: `${String(i + 1).padStart(2, '0')}-plan`, name: `Plan ${i + 1}`, seconds: 3, ask: long })) };
    assert.equal(askFilm('x'.repeat(MOST.about), 20).slice(0, MOST.about), 'x'.repeat(MOST.about)); assert.ok(askFilm('x'.repeat(MOST.about), 20).length < 100000);
    let left = f.shots.map((s) => s.id); let turns = 0;
    while (left.length) { const now = atOnce(f, left); const words = askShots(f, now); assert.ok(now.length && words.length < 100000, `${now.length} shots, ${words.length}`); assert.equal(words.split(long).length - 1, now.length, 'each one whole'); left = left.filter((id) => !now.includes(id)); turns += 1; }
    assert.equal(turns, 20); assert.ok(askShots(f, ['03-plan'], { change: long, made: true }).length < 100000);
    assert.deepEqual(atOnce(film, ['01-depart', '02-pont', '03-mer']), ['01-depart', '02-pont', '03-mer']); assert.equal(atOnce({ ...f, shots: f.shots.map((s) => ({ ...s, ask: 'Une phrase. '.repeat(60) })) }, f.shots.map((s) => s.id)).length, 40, 'forty shots of a few lines, in one message');
    assert.ok(askLook(f, f.shots.map((s, i) => ({ n: i + 1, id: s.id, in: 1 }))).length < 25000); assert.ok(askTold(f, f.shots[1], 'picture').length < 40000); assert.ok(askTold(f, f.shots[1], 'picture').includes(`The shot to make now, number 2: ${long}`));
    const told = setShot(f, '02-plan', /** @type {any} */ (tellIt(f.shots[1], 'picture', 'Lina by a window.'))).shots[1]; assert.equal(toldOf(told, 'picture'), 'Lina by a window.'); assert.ok(told.comfyq.picture.of.length < 700, 'the sentence is not in the list a second time'); assert.equal(toldOf({ ...told, ask: `${long.slice(0, -1)}!` }, 'picture'), '', 'and its last word counts');
    assert.equal(/** @type {any} */ (readFilm(filmText(f))).film.shots[39].ask, long);
  });

  test('long texts: a sentence the agent gives back with its end cut off is the person\'s again; one it wrote anew, or shortened at the person\'s word, is the new one', () => {
    const long = 'Lina entre et regarde par la fenêtre. '.repeat(100).trim(); const was = { ...film, shots: film.shots.map((s, i) => (i ? s : { ...s, ask: long })) }; const back = (/** @type {string} */ ask, /** @type {string[]|null} */ had = paths) => withHands({ ...was, shots: was.shots.map((s, i) => (i ? s : { ...s, ask })) }, paths, was, had || undefined).shots[0].ask;
    for (const cut of [long.slice(0, 1930), `${long.slice(0, 1930)}... (line truncated to 2000 chars)`, `${long.slice(0, 1500)}…`]) assert.equal(back(cut), long);
    for (const ask of ['Lina entre.', `${long} Elle sourit.`, long.replace('Lina', 'Marie').slice(0, 1930)]) assert.equal(back(ask), ask); assert.equal(back(long.slice(0, 1930), null), long.slice(0, 1930), 'the person\'s own change, not after a turn');
  });

  test('notes: a person’s notes on a shot go to the agent with their moment and their picture, then stay as what they asked; one the agent did not follow stays a note', () => {
    const pic = (/** @type {number} */ n) => `refs/annotations/20261231-02400${n}.jpg`;
    const noted = { ...film, shots: film.shots.map((/** @type {any} */ s, /** @type {number} */ i) => (i === 1 ? { ...s, notes: [{ at: 0.4, what: 'the bike is too small', where: 'bottom left', picture: pic(1) }, { at: 1.2, what: 'she\nlooks away', picture: pic(2) }, { at: 'x', what: 'no moment' }, { at: 1, what: ' ' }] } : s)) };
    const two = notesOf(noted.shots[1]); assert.deepEqual(two.map((n) => [n.at, n.what]), [[0.4, 'the bike is too small'], [1.2, 'she looks away']]);
    assert.deepEqual(notesOf({ notes: [{ at: 1, what: 'x', picture: '../../secret.jpg' }, { at: 1, what: 'y', picture: 'refs/annotations/../../a.jpg' }, { at: 1, what: 'z', picture: 'refs/annotations/a.png' }] }).map((n) => n.picture), [undefined, undefined, undefined], 'a list from somebody else names no file elsewhere');
    assert.deepEqual(notedIn(noted), ['02-pont']); assert.deepEqual([notedIn({ shots: [{ id: 'a', file: 'mine.mp4', notes: two }] }), notedIn({ shots: [{ id: 'a', maker: 'comfyq', notes: two }] }), notedIn({ shots: [{ id: 'a', maker: 'blender', file: 'shot.mp4', notes: two }] })], [[], [], ['a']]);

    const msg = askShots(noted, ['02-pont'], { made: true, pictures: [pic(1), pic(2)] });
    assert.match(msg, /^Correct this shot of the film: do what the person's notes say, change nothing else in it, and write no other file:\n- shot 2 of 3/);
    assert.match(msg, /open it with read_image, the red marks show where\. The second is where they stopped the film to point at it, not when a change begins: [^\n]*:\n  - seen at 0\.4 s, bottom left, refs\/annotations\/20261231-024001\.jpg: the bike is too small\n  - seen at 1\.2 s, refs\/annotations\/20261231-024002\.jpg: she looks away\nfilm\.json already [^\n]+\nAnswer in French\.$/);
    const blind = askShots(noted, ['02-pont'], { made: true, pictures: [] }); assert.ok(/- seen at 0\.4 s, bottom left: the bike is too small/.test(blind) && !/refs|read_image|red marks/.test(blind), blind);
    assert.match(askShots(noted, ['02-pont'], { made: true, change: 'by night' }), /^Redo one shot[\s\S]*the bike is too small[\s\S]*What to change: by night\nfilm\.json already [^\n]+\nAnswer in French\.$/, 'a redo tells them too');

    const after = followed(noted, [{ ...two[0], id: '02-pont' }]);
    assert.deepEqual([after.shots[1].changes, notesOf(after.shots[1]).map((n) => n.what), after.shots[0]], [['Seen at 0.4 s, bottom left: the bike is too small'], ['she looks away'], film.shots[0]]);
    const all = followed(noted, two.map((n) => ({ ...n, id: '02-pont' }))); assert.equal('notes' in JSON.parse(filmText(all).split('\n')[2].replace(/,$/, '')), false, 'none left: the line has no notes');
    // An agent that writes the list again loses no note, and does not bring back one that was followed.
    const lost = { ...film, shots: film.shots.map((/** @type {any} */ s) => ({ ...s })) }; assert.deepEqual(notesOf(withHands(lost, [], noted, []).shots[1]).length, 2); assert.equal(withHands(all, [], noted, []), all);
    assert.deepEqual(withoutNotes(noted.shots[1], [two[1]]).notes, [two[0]]); assert.equal(withoutNotes(noted.shots[1], two).notes, undefined);
  });

  test('notes: what a person asked since is told to ComfyQ, and what was written before it is written again', () => {
    const s = { id: '01-a', name: 'Sea', ask: 'A beach.', seconds: 3, maker: 'comfyq', ...tellIt({ ask: 'A beach.' }, 'picture', 'Cut paper. A beach.') }; assert.equal(toldOf(s, 'picture'), 'Cut paper. A beach.');
    const now = followed({ shots: [{ ...s, notes: [{ at: 1, what: 'no people' }] }] }, [{ id: '01-a', at: 1, what: 'no people', picture: undefined }]).shots[0];
    assert.equal(toldOf(now, 'picture'), ''); const q = askTold({ ...film, shots: [now] }, now, 'picture'); assert.match(q, /number 1: A beach\.\n  Then the person asked for this[\s\S]*Seen at 1 s: no people[\s\S]*What was written before[\s\S]*Cut paper\. A beach\./);
    assert.equal(toldOf({ ...now, ...tellIt(now, 'picture', 'New.') }, 'picture'), 'New.');
  });

  test('share: what of a film another computer does not get: the shots that use refs/, by the look too, and its music', async () => {
    const shot = (/** @type {string} */ id, more = {}) => ({ id, name: `Plan ${id}`, seconds: 2, ask: 'x', ...more }); const files = /** @type {Record<string, string>} */ ({ 'look.mjs': "export const ink = '#111'; // nothing of refs/ here", 'shots/a/shot.mjs': "const p = await picture('refs/logo.png', { cut: true });", 'shots/b/shot.mjs': "// the photo of refs/ is not used\nexport default () => ({ draw() {} });", 'shots/c/shot.mjs': 'const v = { sound: "./refs/voix-1.wav" };', 'shots/d/shot.mjs': "picture('refs/old.png')", 'shots/e/scene.py': "'refs/x.png'" });
    const read = async (/** @type {string} */ at) => files[at] || ''; const film = { shots: [shot('a'), shot('b', { over: true }), shot('c'), shot('d', { file: 'clip-1.mp4', maker: 'comfyq' }), shot('e', { maker: 'blender', blender: { from: 'refs/blender/scene-1.md' } }), shot('f', { chart: { table: 'table-1' } })] };
    assert.deepEqual(await staysHere(film, read), { shots: ['Plan a', 'Plan c'], sound: false });
    assert.equal((await staysHere({ ...film, sound: { file: 'refs/musique.mp3', volume: 0.2 } }, read)).sound, true); assert.equal((await staysHere({ ...film, sound: ['sounds/a.mp3', 'refs/b.mp3'] }, read)).sound, true); assert.equal((await staysHere({ ...film, sound: 'sounds/a.mp3' }, read)).sound, false);
    files['look.mjs'] = 'export const logo = await picture(`refs/logo.png`);'; assert.deepEqual((await staysHere(film, read)).shots, ['Plan a', 'Plan b', 'Plan c'], 'the look is in every shot that is drawn here');
    assert.deepEqual(await staysHere({ shots: [] }, read), { shots: [], sound: false });
  });

  test('notes: the picture of a moment is taken from the page as a JPEG only', () => {
    const still = (/** @type {any} */ x) => heard({ lolFilm: { still: x } }); const url = 'data:image/jpeg;base64,/9j/4AAQ';
    assert.deepEqual(/** @type {any} */ (still({ n: 1, at: 1.4, url })).still, { n: 1, at: 1.4, url }); assert.equal(/** @type {any} */ (still({ n: 1, at: 1.4, url: 'http://10.0.0.1/a.jpg' })).still.url, ''); assert.equal('still' in /** @type {any} */ (still({ n: 1, at: 'x', url })), false);
  });

  test('ComfyQ is asked for by the person only: their words since the agent last changed a file, what they told it meanwhile, and no text of the film', () => {
    const user = (/** @type {string} */ content) => ({ role: 'user', content }); const agent = (/** @type {any} */ o = {}) => ({ role: 'assistant', content: 'I give shot 2 to ComfyQ.', ...o });
    assert.equal(wantsComfyq([user('Un film avec ComfyQ'), agent({ created: ['film.json'] })]), true, 'this message, and the reply that wrote the list');
    assert.equal(wantsComfyq([user('Un film'), agent({ created: ['film.json'] })]), false, 'the agent named it, not the person');
    assert.equal(wantsComfyq([user('by comfy q, please'), agent(), user('yes'), agent({ changes: [{ path: 'film.json' }] })]), true, 'asked, answered with a question, then yes');
    assert.equal(wantsComfyq([user('Un film avec ComfyQ'), agent({ created: ['film.json'] }), user('Un autre plan'), agent({ changes: [{ path: 'film.json' }] })]), false, 'what was asked before the last change is over');
    assert.equal(wantsComfyq([user('Un autre plan'), agent({ told: [{ text: 'fait par ComfyQ' }], changes: [{ path: 'film.json' }] })]), true, 'told while it worked');
    assert.equal(wantsComfyq([]), false);
  });

  test('the page\'s own faults go back to the agent, each with its shot and its file, without the shot\'s name twice', () => {
    const film = { lang: 'fr', shots: [{ id: '01-a', name: 'La mer' }, { id: '02-b', name: 'Le nuage' }] };
    const text = askFaults(film, [{ id: '02-b', what: 'Plan « Le nuage » : « le nuage » se lit 0.0 s.' }, { id: '01-a', what: 'Shot “La mer” (shots/01-a/shot.mjs): x is not a function' }, { id: '09-z', what: 'gone' }]);
    assert.match(text, /^The film checked itself as it played\. Correct these shots, change nothing else in them, and write no other file:\n/);
    assert.deepEqual(text.split('\n').slice(1), ['- shot 2 of 2, “Le nuage”, in shots/02-b/shot.mjs: « le nuage » se lit 0.0 s.', '- shot 1 of 2, “La mer”, in shots/01-a/shot.mjs: x is not a function', 'Answer in French.']);
  });

  test('look: the sheet the page sends is a JPEG of a sensible size, or nothing', () => {
    assert.deepEqual(heard({ lolFilm: { sheet: { n: 0, url: 'data:image/jpeg;base64,AAAA' } } })?.sheet, { n: 0, url: 'data:image/jpeg;base64,AAAA' });
    for (const url of ['data:image/svg+xml;base64,AAAA', 'https://example.org/x.jpg', `data:image/jpeg;base64,${'A'.repeat(3000001)}`]) assert.equal(heard({ lolFilm: { sheet: { n: 0, url } } })?.sheet, undefined);
  });
};
