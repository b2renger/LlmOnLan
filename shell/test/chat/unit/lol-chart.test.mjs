// lol-chart.mjs: what a chart of LOL Motion shows is in the table, or worked out from it. The numbers here are counted by hand.
import assert from 'node:assert/strict';
import { chartOf, chartShot, aliasOf, sent, received, flatChart, moment, momentsOf, writer, FILLS } from '../../../assets/agent-page/lol-chart.mjs';

const NB = '\u00a0';
const table = (rows, kind = 'names', unit = '', num = unit === '%' ? 'share' : 'number') => ({ id: 'table-1', name: '', columns: [{ name: 'Mois', kind, unit: '' }, { name: 'Visiteurs', kind: num, unit }], rows });
const line = (o = {}) => ({ table: 'table-1', kind: 'bars', names: 'Mois', values: 'Visiteurs', title: '', ...o });
const fr = { lang: 'fr', fr: true };
const year = [['janvier', 212], ['février', null], ['mars', 1204], ['avril', 380]];

export default async (test) => {
  await test('a chart: its words in braces are filled from the table, as the film\'s language writes them; an empty cell counts for nothing', () => {
    const d = chartOf(line({ title: 'Le plus fort : {top}, {max}. Le moins : {low}, {min}. {total} en tout, {mean} par mois, sur {count} ; de {first} à { Last }' }), table(year), fr);
    assert.equal(d.title, `Le plus fort : mars, 1${NB}204. Le moins : janvier, 212. 1${NB}796 en tout, 598,7 par mois, sur 3 ; de janvier à avril`);
    assert.deepEqual(d.rows.map((r) => r.v), [212, null, 1204, 380], 'the table\'s order, and the hole stays a hole'); assert.deepEqual([...d.focus], [2]); assert.equal(d.lo, 0); assert.equal(d.hi, 1204);
    assert.match(d.notes.join(' '), /Une ligne n'a pas de nombre/); assert.equal(d.under, 'Visiteurs');
    assert.equal(chartOf(line({ title: '{max} in {top}' }), table(year), { lang: 'en' }).title, '1,204 in mars');
    for (const w of FILLS) assert.ok(!/[{}]|undefined|NaN|null/.test(chartOf(line({ title: `{${w}}` }), table(year), fr).title), w);
  });
  await test('a chart: what is wrong in its line is said with the columns\' names, and never a cell', () => {
    const t = table(year); const b = (o) => chartOf(line(o), t, { lang: 'fr' }).broken;
    assert.match(b({ kind: 'pie' }), /"bars", "line" or "number"/); assert.match(b({ values: 'visiteurs' }), /no column “visiteurs”\. Its columns: “Mois”, “Visiteurs”/); assert.match(b({ values: 'Mois' }), /holds no numbers\. Those that do: “Visiteurs”/); assert.match(b({ names: '' }), /no column/); assert.match(b({ title: 'Le {best}' }), /does not know \{best\}/); assert.match(b({ show: 'all' }), /"show"/);
    for (const o of [{ kind: 'pie' }, { values: 'x' }, { values: 'Mois' }, { names: 'x' }, { title: '{x}' }]) assert.doesNotMatch(b(o), /janvier|mars|1204|212/);
    assert.match(chartOf(line(), table([['a', null], ['b', null]]), {}).nothing, /no number at all/);
    assert.match(chartOf(line({ title: 'Le record de mars' }), t, fr).notes.join(' '), /nomme une ligne du tableau/); assert.doesNotMatch(chartOf(line({ title: 'Une marsouine' }), t, fr).notes.join(' '), /nomme une ligne/);
  });
  await test('a chart: one number, its row and its share; the total and the mean are no row\'s', () => {
    const n = (o, t = table(year)) => chartOf(line({ kind: 'number', ...o }), t, fr);
    assert.deepEqual(n({}).figure, { text: `1${NB}204`, of: 'mars' }); assert.deepEqual(n({ show: 'min' }).figure, { text: '212', of: 'janvier' }); assert.deepEqual(n({ show: 'last' }).figure, { text: '380', of: 'avril' });
    assert.deepEqual(n({ show: 'total' }).figure, { text: `1${NB}796`, of: 'au total' }); assert.equal(n({ show: 'total' }).focus.size, 0); assert.deepEqual(n({ title: 'En tout : {total}' }).figure.of, 'au total', 'the title says which one'); assert.deepEqual(n({ show: 'mean' }).figure, { text: '598,7', of: 'en moyenne' });
    assert.deepEqual(n({ names: undefined }).figure, { text: `1${NB}204`, of: '' });
    const one = chartOf(line(), table([['a', null], ['b', 7]]), fr); assert.equal(one.kind, 'number', 'one bar alone says nothing'); assert.equal(one.figure.text, '7'); assert.match(one.notes.join(' '), /Une seule ligne/);
  });
  await test('a chart: bars start at zero; a negative one goes the other way; equal ones have no best', () => {
    let d = chartOf(line(), table([['a', -4], ['b', 6], ['c', 0]]), fr); assert.deepEqual([d.lo, d.hi], [-4, 6]); assert.equal(d.write(-4), '−4'); assert.equal(d.write(0), '0');
    d = chartOf(line(), table([['a', -4], ['b', -6]]), fr); assert.deepEqual([d.lo, d.hi], [-6, 0]); assert.deepEqual([...d.focus], [0]);
    d = chartOf(line(), table([['a', 0], ['b', 0]]), fr); assert.deepEqual([d.lo, d.hi], [0, 1]); assert.equal(d.focus.size, 0);
    d = chartOf(line({ title: '{top}' }), table([['a', 5], ['b', 5], ['c', 1]]), fr); assert.equal(d.title, 'a et b'); assert.equal(d.focus.size, 2);
    d = chartOf(line({ title: '{top}' }), table([['a', 5], ['b', 5], ['c', 5], ['d', 5], ['e', 1]]), fr); assert.equal(d.title, `4${NB}à égalité`); assert.equal(d.focus.size, 0);
    d = chartOf(line({ title: 'Le plus petit : {low}' }), table(year), fr); assert.deepEqual([...d.focus], [0], 'the eye goes to the one the title speaks of');
  });
  await test('a chart: too many names keeps the ten largest and says so, on the picture and to the person; dates stay in order', () => {
    const many = Array.from({ length: 24 }, (_, i) => [`ville ${i}`, i === 5 ? null : i * 10]); const d = chartOf(line({ title: '{total}' }), table(many), fr);
    assert.deepEqual(d.rows.map((r) => r.v), [230, 220, 210, 200, 190, 180, 170, 160, 150, 140]); assert.equal(d.under, 'Visiteurs · les 10 plus grandes valeurs, sur 24'); assert.match(d.notes.join(' '), /24 lignes, trop pour être lues/); assert.equal(d.title, `2${NB}710`, 'the total is the table\'s, not the ten\'s');
    assert.ok(chartOf(line({ title: '{low}' }), table(many), fr).rows.some((r) => r.v === 0), 'the one the title names is there');
    const days = (n) => Array.from({ length: n }, (_, i) => [new Date(Date.UTC(2026, 0, 1 + i)).toISOString().slice(0, 10), i]);
    assert.equal(chartOf(line(), table(days(24), 'date'), fr).rows.length, 24); const long = chartOf(line(), table(days(200), 'date'), fr); assert.equal(long.kind, 'line'); assert.equal(long.rows.length, 200); assert.match(long.notes.join(' '), /200 dates/);
    assert.equal(chartOf(line({ kind: 'line' }), table(many), fr).rows.length, 24, 'a line has room for all');
  });
  await test('a chart: the row of a total is not one more bar', () => {
    const d = chartOf(line({ title: '{top} : {max}' }), table([['a', 5], ['b', 7], ['Total', 12]]), fr); assert.equal(d.title, 'b : 7'); assert.equal(d.rows.length, 2); assert.match(d.notes.join(' '), /ligne du total/);
    assert.equal(chartOf(line(), table([['Total Energies', 5], ['b', 7], ['c', 9]]), fr).rows.length, 3, 'a name that begins so and is no sum stays');
  });
  await test('a chart: dates in order, months alone as the table has them', () => {
    const d = chartOf(line({ kind: 'line', title: '{first} – {last}' }), table([['12/03/2026', 1], ['1/02/2026', 2], ['25/12/2025', 3]], 'date'), fr); assert.equal(d.title, '25/12/2025 – 12/03/2026'); assert.match(d.notes.join(' '), /remises/); assert.ok(d.dated);
    assert.deepEqual(chartOf(line({ kind: 'line' }), table([['septembre', 1], ['octobre', 2], ['janvier', 3]]), fr).rows.map((r) => r.v), [1, 2, 3], 'a school year');
    assert.match(chartOf(line({ kind: 'line' }), table([['12/03/2026', 1], ['printemps', 2]], 'date'), fr).notes.join(' '), /ordre du tableau est gardé/);
    const day = (y, m, x = 1) => Date.UTC(y, m - 1, x); for (const [s, t] of [['2026-03-12', day(2026, 3, 12)], ['12/03/2026', day(2026, 3, 12)], ['12 mars 2026', day(2026, 3, 12)], ['jeudi 12 mars 2026', day(2026, 3, 12)], ['1er août 2026', day(2026, 8)], ['March 12, 2026', day(2026, 3, 12)], ['févr. 2026', day(2026, 2)], ['03/2026', day(2026, 3)], ['2026', day(2026, 1)], ['T3 2026', day(2026, 7)], ['2026 Q2', day(2026, 4)]]) assert.equal(moment(s), t, s);
    for (const s of ['mars', '12 mars', '31/02/2026', 'lundi', '12/34', 'v2.0']) assert.ok(Number.isNaN(moment(s)), s);
    assert.deepEqual(momentsOf(['01/31/2026', '02/28/2026']), [day(2026, 1, 31), day(2026, 2, 28)], 'the month first when only that is a date'); assert.deepEqual(momentsOf(['01/02/2026', '01/03/2026', '01/04/2026'].map((x) => x)), [day(2026, 2), day(2026, 3), day(2026, 4)]); assert.deepEqual(momentsOf(['01/02/2026', '01/05/2026', '02/01/2026']), [day(2026, 1, 2), day(2026, 1, 5), day(2026, 2, 1)], 'the way that is in order');
  });
  await test('a chart: a date written for a machine is read as a person says it, its year when there are several', () => {
    const d = chartOf(line({ title: '{top}' }), table([['2026-09-08', 5], ['2026-09-01', 3], ['2026-10-01', 4]], 'date'), fr); assert.deepEqual(d.rows.map((r) => r.name), ['1er septembre', '8 septembre', '1er octobre']); assert.equal(d.title, '8 septembre');
    assert.deepEqual(chartOf(line(), table([['2025-12-31', 5], ['2026-01-02', 3]], 'date'), { lang: 'en' }).rows.map((r) => r.name), ['31 December 2025', '2 January 2026']); assert.deepEqual(chartOf(line(), table([['2025-11', 5], ['2025-12', 3]], 'date'), fr).rows.map((r) => r.name), ['novembre 2025', 'décembre 2025']);
    assert.deepEqual(chartOf(line(), table([['08/09/2026', 5], ['09/09/2026', 3]], 'date'), fr).rows.map((r) => r.name), ['08/09/2026', '09/09/2026'], 'what a person wrote stays');
  });
  await test('a chart: a line that would be flat leaves zero, and the picture says it', () => {
    let d = chartOf(line({ kind: 'line' }), table([['a', 1000], ['b', 1010], ['c', 1005]]), fr); assert.ok(d.cropped && d.lo > 990); assert.match(d.under, /ne part pas de zéro/);
    d = chartOf(line({ kind: 'line' }), table([['a', 10], ['b', 1010]]), fr); assert.equal(d.lo, 0); assert.ok(!d.cropped); d = chartOf(line(), table([['a', 1000], ['b', 1010]]), fr); assert.equal(d.lo, 0, 'never for bars');
  });
  await test('a chart: the big figure is read on its ground in every style and every palette', async () => {
    const { style, STYLES } = await import('../../../assets/agent-page/lol-styles.mjs'); const { contrast } = await import('../../../assets/agent-page/lol-colours.mjs'); const { figureIn } = await import('../../../assets/agent-page/lol-chart.mjs'); let n = 0;
    for (const [name, s] of Object.entries(STYLES)) for (const palette of Object.keys(s.palettes)) { const c = style(name, { palette }).colors; const ink = figureIn(c).color ? c.a : c.letters; if (![ink, c.ground].every((x) => /^#/.test(x))) continue; n += 1; assert.ok(contrast(ink, c.ground) >= 2.6, `${name} ${palette}: ${contrast(ink, c.ground).toFixed(2)}`); }
    assert.ok(n >= 12, String(n)); assert.deepEqual(figureIn(style('carnet', { palette: 'encre' }).colors), {});
  });
  await test('a chart: figures as a person writes them', () => {
    assert.equal(writer([12.5, 7], 'fr', '%')(12.5), `12,5${NB}%`); assert.equal(writer([12.5, 7], 'en', '%')(12.5), '12.5%'); assert.equal(writer([3], 'en', '€')(3), '€3'); assert.equal(writer([3], 'fr', '€')(3), `3${NB}€`); assert.equal(writer([1234.5678], 'fr')(1234.5678), `1${NB}234,57`); assert.equal(writer([0.00042, 0.5], 'en')(0.00042), '0.00042');
    assert.equal(writer([12345678, 900000], 'fr')(12345678), `12,3${NB}M`); assert.equal(writer([0.1 + 0.2, 1], 'en')(0.1 + 0.2), '0.3'); assert.equal(writer([-0.001, 5], 'en')(-0.001), '−0.001'); assert.equal(writer([1e-9, 5e6], 'en')(5e6), '5,000,000');
  });
  await test('a chart on another computer: drawn as it is here, from what it draws and nothing else of the table', () => {
    /** All that a chart asks a style to draw, at three moments. */ const drawn = (d) => {
      const calls = []; const box = (x, o) => ({ left: o.x, right: o.x + x.length * o.size * 0.5, top: o.y, bottom: o.y + o.size * 1.2, size: o.size }); const note = (what) => (g, x, ...o) => { calls.push([what, x, ...o]); return typeof x === 'string' ? box(x, o[0]) : undefined; };
      const k = { name: 'affiche', colors: { a: '#aa0000', ground: '#ffffff', letters: '#000000' }, hex: () => '#336699', title: note('title'), text: note('text'), shape: note('shape'), line: note('line') }; const g = { save() {}, restore() {}, beginPath() {}, rect() {}, clip() {} };
      const draw = flatChart(d, k); for (const t of [0.9, 1.8, 4.9]) draw(g, t, { seconds: 5, width: 1920, height: 1080 }); return JSON.parse(JSON.stringify(calls));
    };
    const flat = (l, out = []) => { for (const x of Array.isArray(l) ? l : l && typeof l === 'object' ? Object.values(l) : [l]) if (x && typeof x === 'object') flat(x, out); else out.push(x); return out; };
    /** The same drawing, to so many pixels. */ const same = (there, here, px, why) => { const [a, b] = [there, here].map((d) => flat(drawn(d))); assert.equal(a.length, b.length, why); a.forEach((x, i) => { if (typeof x === 'number') assert.ok(Math.abs(x - b[i]) <= px, `${why}: ${x} ${b[i]}`); else assert.equal(x, b[i], why); }); };
    const over = (d) => { const j = JSON.stringify(sent(d)); return { j, d: received(JSON.parse(j), true) }; }; const many = Array.from({ length: 30 }, (_, i) => [`NAME-${i}`, 1000 + (i * 617) % 911 + i / 8]); const days = Array.from({ length: 30 }, (_, i) => [`2026-09-${String(i + 1).padStart(2, '0')}`, i === 4 ? null : 40 + (i * 7) % 23]);
    for (const [o, t] of [[{ title: 'Le plus fort : {top}' }, table(year)], [{}, table(many)], [{ title: 'Le moins : {low}, sur {count}' }, table(many)], [{}, table([...many, ['NAME-LOW', -87.25]])], [{}, table(days, 'date')], [{ kind: 'line' }, table(days, 'date')], [{ kind: 'line', title: '{last}' }, table([['a', 1000], ['b', 1010], ['c', 1005]])], [{}, table([['a', -4], ['b', 6], ['c', 0]])]]) {
      const here = chartOf(line(o), t, fr); const there = over(here); same(there.d, here, t.rows.at(-1)[0] === 'NAME-LOW' ? 2 : 0, `${JSON.stringify(o)}, ${t.rows.length} rows`); assert.equal(there.d.write(here.rows[0].v), here.write(here.rows[0].v));
    }
    // Cut to its largest: the others are not sent, nor how many decimals they have, nor the lowest one.
    const cut = over(chartOf(line(), table([...many, ['NAME-LOW', -87.25]]), fr)); assert.equal(cut.d.rows.length, 10); assert.equal((cut.j.match(/NAME-/g) || []).length, 10); assert.doesNotMatch(cut.j, /NAME-LOW|87[.,]25/); assert.match(cut.d.under, /les 10 plus grandes valeurs, sur 31/);
    const sum = over(chartOf(line(), table([['a', 3], ['b', 4], ['TOTAL', 7]]), fr)); assert.doesNotMatch(sum.j, /TOTAL|7/, 'the row of the total is not drawn'); assert.deepEqual(over(chartOf(line(), table([['a', null]]), fr)).d, { nothing: chartOf(line(), table([['a', null]]), fr).nothing }); assert.equal(sent(chartOf(line({ values: 'x' }), table(year), fr)), null);
    // A big number: itself, the row it is of, and the strip under it, as high to a pixel or two; no other name, no other figure.
    for (const show of ['max', 'min', 'mean', 'total', 'last']) for (const t of [table(many), table([['NAME-0', -4.5], ['NAME-1', 6.25], ['NAME-2', null]]), table([['NAME-0', -4.5], ['NAME-1', -6.25]]), table(Array.from({ length: 50 }, (_, i) => [`NAME-${i}`, 1000 + i * 3.5]))]) {
      const here = chartOf(line({ kind: 'number', show }), t, fr); const { j, d } = over(here); assert.ok((j.match(/NAME-/g) || []).length <= 1, j.slice(0, 300)); for (const [, v] of t.rows) assert.ok(v === null || !j.includes(String(v)), `${show}: ${v}`);
      same(d, here, 2, show);
    }
  });
  await test('a chart: the figure pointed at never stands on the line, on the ground nor on another name', () => {
    /** What is drawn at the end: the line's corners, and where the figure stands. */ const end = (rows, title, W, H) => {
      const d = chartOf(line({ kind: 'line', title }), table(rows), fr); const lines = []; const texts = []; const box = (x, o) => ({ left: o.x, right: o.x + x.length * o.size * 0.5, top: o.y, bottom: o.y + o.size * 1.2, size: o.size });
      const k = { name: 'affiche', colors: { a: '#aa0000', ground: '#ffffff', letters: '#000000' }, hex: () => '#336699', title: (g, x, o) => box(x, o), text: (g, x, o) => { if (o.show > 0) texts.push([x, o]); return box(x, o); }, shape() {}, line: (g, s) => { lines.push(s[0].p); } };
      flatChart(d, k)({ save() {}, restore() {}, beginPath() {}, rect() {}, clip() {} }, 4.9, { seconds: 5, width: W, height: H }); const r = d.rows.find((x) => d.focus.has(x.i));
      return { curve: lines.filter((l) => l.length > 2), lines, all: texts, said: texts.filter(([x, o]) => o.align === 'center' && (x === d.write(r.v) || x === r.name) && o.y < H * 0.85) };
    };
    const months = [1312, 1300, 1400, null, 1600, 1800, 1450, 1500, 1620, 1580, 1400, 900, 1950, 2876, 2500, 1987].map((v, i) => [`mois ${i + 1}`, v]); const climb = [3, 5, 4, 9, 14, 20, 26, 31].map((v, i) => [`${i}`, v]);
    for (const [rows, title] of [[months, 'Jusqu’à {last}'], [climb, 'Depuis {first}'], [[...climb].reverse(), 'Jusqu’à {last}'], [months, 'Le plus fort : {top}'], [months, 'Le plus faible : {low}'], [[['a', 1000], ['b', 1012], ['c', 1005], ['d', 1009]], 'Le moins : {low}'], [[['a', 3], ['b', -6], ['c', 5], ['d', 2]], 'Le moins : {low}']]) for (const [W, H] of [[1920, 1080], [1080, 1920]]) {
      const { curve, lines, all, said } = end(rows, title, W, H); assert.ok(curve.length && said.length, title); const u = Math.min(W, H) / 1080;
      for (const [x, o] of said) { const half = x.length * o.size * 0.25; for (const l of curve) for (let i = 1; i < l.length; i += 1) for (let j = 0; j <= 20; j += 1) { const [px, py] = [0, 1].map((n) => l[i - 1][n] + (l[i][n] - l[i - 1][n]) * j / 20); assert.ok(!(px > o.x - half && px < o.x + half && py > o.y && py < o.y + o.size * 1.1), `${title} ${W}x${H}: the line goes through “${x}”`); } assert.ok(o.y > 0, 'in the picture');
        const box = ([y, p]) => { const w = y.length * p.size * 0.5; const l = p.align === 'center' ? p.x - w / 2 : p.align === 'right' ? p.x - w : p.x; return [l, p.y, l + w, p.y + p.size]; }; const a = box([x, o]);
        for (const other of all) { if (other[1] === o) continue; const b = box(other); assert.ok(a[2] <= b[0] || b[2] <= a[0] || a[3] <= b[1] || b[3] <= a[1], `${title} ${W}x${H}: “${x}” is over “${other[0]}”`); }
        for (const l of lines) if (l.length === 2 && l[0][1] === l[1][1]) assert.ok(l[0][1] >= a[3] || l[0][1] <= a[1], `${title} ${W}x${H}: “${x}” is on the ground`); }
      if (title.includes('{last}') && rows === months) assert.ok(lines.some((l) => l.length === 2 && Math.abs(l[0][0] - l[1][0]) < 1 && l[1][1] < l[0][1] - 30 * u), 'a thread from the point up to its figure');
    }
  });
  await test('a chart: what the film\'s check quotes holds no cell, a name nor a figure', () => {
    const d = chartOf(line({ title: 'Le mois le plus fort : {top}' }), table(year), {}); const as = aliasOf(d); assert.equal(as('Le mois le plus fort : mars'), 'Le mois le plus fort : {top}'); assert.equal(as('plus fort : mars'), 'Le mois le plus fort : {top}', 'one of its lines');
    for (const s of ['janvier', 'mars', 'avril', `1${NB}204`, '1 204', '212', 'jan…ier', 'Visiteurs']) assert.doesNotMatch(as(s), /jan|mars|avril|1.?204|212/, s); assert.match(as('mars'), /^label \d+ of the chart$/); assert.equal(as('mars'), as('mars'));
  });
  await test('a chart that cannot be drawn: never the words of the error, which may quote a cell; but a window without 3D says what to do (GitHub\'s Intel Mac, 2027-01-01)', async () => {
    const d = chartOf(line(), table(year), { lang: 'en' }); const box = (/** @type {any} */ _g, /** @type {string} */ x, /** @type {any} */ o) => ({ left: o.x, right: o.x + x.length * o.size * 0.5, top: o.y, bottom: o.y + o.size * 1.2, size: o.size }); const g = { save() {}, restore() {}, beginPath() {}, rect() {}, clip() {} };
    const k = (/** @type {string} */ name) => ({ name, colors: { a: '#aa0000', ground: '#ffffff', letters: '#000000' }, hex: () => '#336699', title: box, text: box, shape() { throw new Error('cannot draw “mars”'); }, line() {} }); const T = { seconds: 5, width: 1920, height: 1080 };
    const flat = await chartShot(d, k('affiche')); assert.throws(() => flat.draw(g, 4, T), (/** @type {any} */ e) => e.message === 'the chart could not be drawn.');
    const was = /** @type {any} */ (globalThis).document; /** @type {any} */ (globalThis).document = { documentElement: { lang: 'en' }, createElement: () => ({ addEventListener() {}, getContext: () => null }) };
    try { const solid = await chartShot(d, k('matiere')); assert.throws(() => solid.draw(g, 4, T), /WebGL 2\): take another style/); } finally { /** @type {any} */ (globalThis).document = was; }
  });
};
