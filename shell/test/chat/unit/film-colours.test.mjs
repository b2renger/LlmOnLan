// @ts-check
// A person's own colours in a film (MOTION_IDEAS_PLAN step 6): read from the list, refused in a sentence, turned into each style's own palette, and
// what of the film's data follows them. How it looks is judged by eye (docs/DEVLOG.md, 2026-12-31); the form by real clicks is k63.
import assert from 'node:assert/strict';
import { STYLES, STYLE_NAMES, style } from '../../../assets/agent-page/lol-styles.mjs';
import { FAINT, FIVE, asColour, asDrawn, contrast, readColors, tooClose } from '../../../assets/agent-page/lol-colours.mjs';
import { askFilm, askShots, askTold, baseKey, drawnAs, filmText, newFilm, ownColours, readFilm, ownWords } from '../../../renderer/chat/projects/film.mjs';
import { fiveOf, saidOf, wrongIn } from '../../../renderer/chat/ui/film-colours.mjs';

const DAY = { ground: '#f3f6f4', ink: '#14213d', a: '#d7263d', b: '#1b7f79', c: '#f4a300' };
const NIGHT = { ground: '#1a2a4f', ink: '#f6efe0', a: '#ff7a59', b: '#7cc6d6', c: '#f3c94b' };
const shot = { id: '01-a', name: 'A', seconds: 2, ask: 'A door opens.' };

export default (/** @type {any} */ test) => {
  test('own colours: read from the list, whoever wrote it; one that is no colour is named, and then none is used', () => {
    assert.deepEqual([asColour(' 1F4FA3 '), asColour('#1f4fa3'), asColour('#abc'), asColour('blue'), asColour(undefined), asColour('#1f4fa3;x')], ['#1f4fa3', '#1f4fa3', '', '', '', '']);
    assert.deepEqual(readColors({ ...DAY, a: '#D7263D', more: 1 }), { five: DAY, wrong: '', is: '' });
    assert.deepEqual([readColors(undefined), readColors(null)].map((r) => [r.five, r.wrong]), [[null, ''], [null, '']], 'a film from before has none, and nothing is wrong');
    assert.deepEqual([{ ...DAY, b: 'teal' }, { ground: '#ffffff' }, 'red', 7, []].map((v) => { const r = readColors(v); return [r.five, r.wrong, r.is]; }), [[null, 'b', 'teal'], [null, 'ink', ''], [null, 'ground', ''], [null, 'ground', ''], [null, 'ground', '']]);
    assert.match(wrongIn({ colors: { ...DAY, b: 'teal' } }), /Colour 2: teal\)\. The film has the colours of its style/); assert.deepEqual([wrongIn({ colors: DAY }), wrongIn({}), wrongIn(null)], ['', '', '']);
  });

  test('own colours: every style draws with them, and with nothing left of its palette but the skin of its people', () => {
    for (const name of STYLE_NAMES) for (const five of [DAY, NIGHT]) {
      const now = asDrawn(name, five); const k = style(name, { palette: 'nuit', colors: five }); const say = `${name} ${five.ground}`;
      assert.deepEqual([k.hex('ground'), k.hex('letters')], [now.ground, name === 'riso' ? k.hex('q1') : now.ink], say);
      if (name !== 'riso') assert.deepEqual(['a', 'b', 'c'].map(k.hex), [now.a, now.b, now.c], say);
      else assert.deepEqual([k.colors.inks, k.colors.a, k.colors.b, k.colors.c], [{ p: five.a, q: now.ink, y: five.c, r: five.b }, 'p1', 'r1', 'y1'], 'a print: each colour is an ink');
      for (const r of ['a', 'b', 'c', 'd', 'ink', 'white', 'ground', 'letters', 'line', 'pale']) assert.match(k.hex(r), /^#[0-9a-f]{6}$/, `${say} ${r}`);      // what Blender, matter and light and the 3D are given
      assert.ok(contrast(k.hex('letters'), k.hex('ground')) > 4.5, `${say}: its words are read`);
      const old = Object.values(/** @type {any} */ (STYLES)[name].palettes).flatMap((p) => [p.ground, p.ink, p.a, p.b, p.c, p.d, p.line, p.letters, p.pale, p.ground2]); assert.deepEqual(['ground', 'ink', 'a', 'b', 'c', 'd', 'line', 'letters', 'pale'].map(k.hex).filter((x) => old.includes(x)), [], say);
    }
    assert.deepEqual([asDrawn('riso', NIGHT).ground, asDrawn('riso', DAY).ground, asDrawn('papier', NIGHT).ground], [NIGHT.ink, DAY.ground, NIGHT.ground], 'a print needs a light paper');
    for (const five of [DAY, NIGHT]) { const n = asDrawn('neon', five); assert.ok(contrast(n.ground, '#000000') < 1.5); for (const x of ['a', 'b', 'c']) assert.ok(contrast(n[x], n.ground) >= 2 * FAINT, `neon ${x}`); }
    assert.equal(style('affiche', { palette: 'rouge' }).hex('a'), '#e4362b', 'a film without any is drawn as before');
  });

  test('own colours: a pair too close to read is named; the styles\' own palettes are silent', async () => {
    for (const name of STYLE_NAMES) for (const p of Object.keys(/** @type {any} */ (STYLES)[name].palettes)) { const five = await fiveOf(name, p); assert.deepEqual([FIVE.every((x) => asColour(five[x]) === five[x]), tooClose(name, five)], [true, []], `${name} ${p}`); }
    assert.deepEqual(tooClose('affiche', { ...DAY, ink: '#c9d2cf' }), [['ink', 'ground']]); assert.deepEqual(tooClose('affiche', { ...DAY, a: DAY.ground }), [['a', 'ground']]); assert.deepEqual([tooClose('affiche', { ...DAY, a: '#f3f6f5' }), tooClose('affiche', { ...DAY, c: '#fff27a' }), ...STYLE_NAMES.flatMap((n) => [tooClose(n, DAY), tooClose(n, NIGHT)])].map((x) => x.length), [1, 0, ...STYLE_NAMES.flatMap(() => [0, 0])], 'the background but for a shade; a light yellow on a light background is a colour like the palettes have');
    assert.deepEqual(tooClose('papier', { ground: '#777777', ink: '#000000', a: '#444444', b: '#ffffff', c: '#f4a300' }), [['a', 'ground']], 'read neither on the background nor on the ink');
    assert.deepEqual(saidOf('affiche', { ...DAY, ink: '#c9d2cf' }), ['Ink and background are too close: the words will be hard to read.']); assert.deepEqual(saidOf('affiche', DAY), []);
    assert.match(saidOf('affiche', { ...DAY, c: DAY.ground })[0], /^Colour 3 and the background are too close/); assert.match(saidOf('neon', DAY)[0], /^Neon shines in the dark/); assert.match(saidOf('riso', NIGHT)[0], /light paper/); assert.deepEqual(saidOf('riso', DAY), []);
  });

  test('own colours: the film keeps them; a film without any is written, asked for and drawn as before', () => {
    const plain = newFilm({ lang: 'fr', style: 'papier' }); const film = { ...newFilm({ lang: 'fr', style: 'papier', colors: DAY }), shots: [shot] }; const none = { ...plain, shots: [shot] };
    assert.equal('colors' in plain, false); const back = /** @type {any} */ (readFilm(filmText(film))).film; assert.deepEqual([back.colors, back.palette, ownColours(back)], [DAY, 'terre', DAY]);
    assert.equal(filmText({ ...film, colors: undefined }), filmText(none), 'a palette chosen again takes them out');
    assert.equal(drawnAs(none, shot), '1920x1080 papier/terre 2'); assert.notEqual(drawnAs(film, shot), drawnAs(none, shot)); assert.notEqual(drawnAs(film, shot), drawnAs({ ...film, colors: NIGHT }, shot)); assert.equal(drawnAs({ ...film, colors: { a: 'x' } }, shot), drawnAs(none, shot));
    assert.equal(new Set([baseKey(none, shot, ['x']), baseKey(film, shot, ['x']), baseKey({ ...film, colors: NIGHT }, shot, ['x'])]).size, 3);
    // The agent: told that they stay, and that a letter is a role. The words are ours, not the person's.
    assert.equal(askFilm('A door.', 20), askFilm('A door.', 20, none)); const asked = askFilm('A door.', 20, film); assert.match(asked, /"colors" in film\.json stays there as it is.*'a' is #d7263d/); assert.equal(ownWords(asked), 'A door.');
    assert.doesNotMatch(askShots(none, ['01-a']), /colors/); assert.match(askShots(film, ['01-a']), /The colours are the person's.*'ground' is #f3f6f4/); assert.equal(ownWords(askShots(film, ['01-a'])), '');
    assert.match(askTold(film, shot, 'picture'), /#d7263d, #1b7f79 and #f4a300 on a ground of #f3f6f4, with #14213d for what is dark/); assert.match(askTold(none, shot, 'picture'), /terracotta/);
  });
};
