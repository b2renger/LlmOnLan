// @ts-check
// MOTION_IDEAS_PLAN step 3 (projects/tables.mjs): a table is read as the person wrote it, or refused with the line's number; what can be
// read in two ways is asked; and what goes to the farm's model holds no row. What is kept and served: film-tables.test.mjs.
import assert from 'node:assert/strict';
import { decode, readTable, numberOf, isDate, tableLine, idFor, tableIn, without, MOST } from '../../../renderer/chat/projects/tables.mjs';

const NB = '\u00a0'; const NN = '\u202f';
/** Read, and nothing left to ask. @param {string} text @param {any} [said] */
const whole = (text, said) => { const r = readTable(text, said); if (!r.ok) throw new Error(`${r.code} line ${r.line}: ${text.slice(0, 60)}`); assert.deepEqual([r.wrong, r.open.filter((o) => !o.as)], [[], []], text.slice(0, 80)); return r; };
/** Its columns in short, then its rows. @param {string} text @param {any} [said] */
const read = (text, said) => { const r = whole(text, said); return [r.columns.map((c) => `${c.name}:${c.kind}${c.unit}`).join(' '), ...r.rows]; };
/** @param {string} text @param {any} [said] */
const refused = (text, said) => { const r = readTable(text, said); return r.ok ? [r.wrong.map((w) => [w.code, w.line, w.column]), r.open.map((o) => [o.line, o.cell])] : [r.code, r.line]; };
/** Bytes of a file in Windows' letters. @param {string} s */
const win = (s) => Uint8Array.from([...s].map((c) => ({ '€': 0x80, '’': 0x92, 'œ': 0x9c }[c] || c.charCodeAt(0))));

export default (/** @type {any} */ test) => {
  // The twenty tables written by hand (MOTION_IDEAS_PLAN step 3, Done when): each is read right, or refused with the line's number.
  const TABLES = /** @type {[string, string, any[]][]} */ ([
    ['1 French, “;”, a decimal comma', 'Mois;Visiteurs\njanvier;212,5\nfévrier;98,25\n', ['Mois:names Visiteurs:number', ['janvier', 212.5], ['février', 98.25]]],
    ['2 English, “,”, thousands between quotes', 'Month,Visitors,Income\nJanuary,212,"$1,234.50"\nFebruary,98,"$12,000.00"', ['Month:names Visitors:number Income:number$', ['January', 212, 1234.5], ['February', 98, 12000]]],
    ['3 pasted from a spreadsheet: tabs, a space for the thousands', `Ville\tHabitants\nLyon\t522 250\nParis\t2 102 650\nAlès\t44${NB}500,5\nNice\t353${NN}701`, ['Ville:names Habitants:number', ['Lyon', 522250], ['Paris', 2102650], ['Alès', 44500.5], ['Nice', 353701]]],
    ['4 shares, with and without a space', `Matière;Part\nbois;12 %\nmétal;12,5${NB}%\nverre;75,5%`, ['Matière:names Part:share%', ['bois', 12], ['métal', 12.5], ['verre', 75.5]]],
    ['5 empty cells are empty, not zero', 'Mois;A;B\njanvier;;3\nfévrier;0;\nmars;4;5', ['Mois:names A:number B:number', ['janvier', null, 3], ['février', 0, null], ['mars', 4, 5]]],
    ['6 quotes with a separator, a quote and a line break inside', 'Atelier;Heures\n"Bois; métal";3\n"Le ""grand"" four";4\n"Photo\nnumérique";5', ['Atelier:names Heures:number', ['Bois; métal', 3], ['Le "grand" four', 4], ['Photo numérique', 5]]],
    ['7 no first line of names', 'janvier;212\nfévrier;98', ['Column 1:names Column 2:number', ['janvier', 212], ['février', 98]]],
    ['8 a byte-order mark, and Windows’ line ends', '\ufeffMois;Total\r\njanvier;2\r\nfévrier;3\r\n', ['Mois:names Total:number', ['janvier', 2], ['février', 3]]],
    ['9 less than zero, three ways, and parentheses', 'Mois;Solde\njanvier;-3\nfévrier;−4,5\nmars;(12)\navril;(1 234,5)\nmai;+2', ['Mois:names Solde:number', ['janvier', -3], ['février', -4.5], ['mars', -12], ['avril', -1234.5], ['mai', 2]]],
    ['10 dates in figures, kept as written', 'Jour;Entrées\n12/03/2026;5\n13/03/2026;7', ['Jour:date Entrées:number', ['12/03/2026', 5], ['13/03/2026', 7]]],
    ['11 dates in words, French and English', 'Day\tWhere\tn\n12 mars 2026\tLyon\t1\n1er avril 2026\tNice\t2\nMarch 12, 2026\tParis\t3\n2026-03-12\tMetz\t4', ['Day:date Where:names n:number', ['12 mars 2026', 'Lyon', 1], ['1er avril 2026', 'Nice', 2], ['March 12, 2026', 'Paris', 3], ['2026-03-12', 'Metz', 4]]],
    ['12 years as rows are names of rows', 'Année;Élèves\n2023;120\n2024;131\n2025;140', ['Année:date Élèves:number', ['2023', 120], ['2024', 131], ['2025', 140]]],
    ['13 years as columns are names of columns', 'Pays;2023;2024\nFrance;12;14\nItalie;9;10', ['Pays:names 2023:number 2024:number', ['France', 12, 14], ['Italie', 9, 10]]],
    ['14 empty lines, and the empty columns a spreadsheet leaves', 'Mois;Vis;;\n\njanvier;1;;\n;;;\nfévrier;2;;\n\n', ['Mois:names Vis:number', ['janvier', 1], ['février', 2]]],
    ['15 “1,234” when another cell of the column says what the comma is', 'Sac;Poids\nA;1,234\nB;0,5', ['Sac:names Poids:number', ['A', 1.234], ['B', 0.5]]],
    ['16 “1.234” in a column of German thousands', 'Stadt;Leute\nUlm;1.234\nBerlin;3.878.100', ['Stadt:names Leute:number', ['Ulm', 1234], ['Berlin', 3878100]]],
    ['17 euros, after the number', 'Poste;Prix\npapier;1 250 €\nencre;80,50 €', ['Poste:names Prix:number€', ['papier', 1250], ['encre', 80.5]]],
    ['18 a cell with no number in it: a mark that says so', 'Élève;Note\nLéa;12\nTom;abs\nNoé;-\nZoé;#N/A\nMax;15,5', ['Élève:names Note:number', ['Léa', 12], ['Tom', null], ['Noé', null], ['Zoé', null], ['Max', 15.5]]],
    ['19 a title over the table, and a line that Excel reads for itself', 'sep=;\nVisiteurs du musée\nMois;Vis\njanvier;1\nfévrier;2', ['Mois:names Vis:number', ['janvier', 1], ['février', 2]]],
    ['20 numbers that are names: post codes and telephones', 'Code;Tél;Élèves\n01000;06 12 34 56 78;4\n69001;07 12 34 56 78;9', ['Code:number Tél:names Élèves:number']],
  ]);
  for (const [name, text, want] of TABLES.slice(0, 19)) test(`table ${name}`, () => { assert.deepEqual(read(text), want); });
  test(`table ${TABLES[19][0]}: a code that starts with 0 is no number, so the column is asked about, with the line`, () => {
    assert.deepEqual(refused(TABLES[19][1]), [[['number', 2, 'Code']], []]); assert.deepEqual(read(TABLES[19][1], { kinds: { 0: 'names' } }), ['Code:names Tél:names Élèves:number', ['01000', '06 12 34 56 78', 4], ['69001', '07 12 34 56 78', 9]]);
  });

  test('table: what is not read right is refused with its line: a cell too many, a quote left open, words where a number is, a number with another unit', () => {
    assert.deepEqual(refused('Mois;Vis\njanvier;1\nfévrier;2;3\n'), ['E_CELLS', 3]); const comma = readTable('Mois,Vis\njanvier,1,5'); assert.deepEqual(comma, { ok: false, code: 'E_CELLS', line: 2, has: 3, want: 2, sep: ',' });
    assert.deepEqual(refused('Mois;Vis\njanvier;1\n"février;2\nmars;3'), ['E_QUOTE', 3]); assert.deepEqual(refused('A;B\n"x;y" z;2\nq;3'), ['E_QUOTE', 2]); assert.deepEqual(read('A;B\n"Le Monde" du soir;2\nécran 5";3').slice(1), [['"Le Monde" du soir', 2], ['écran 5"', 3]]);
    assert.deepEqual(refused('Mois;Vis\njanvier;1\nfévrier;environ 300\nmars;4'), [[['number', 3, 'Vis']], []]); assert.deepEqual(refused('Mois;Part\njanvier;12 %\nfévrier;15\nmars;0'), [[['unit', 3, 'Part']], []], '15 of what? and nothing is nothing in any unit');
    assert.deepEqual(refused('Mois;Prix\njanvier;12 €\nfévrier;15 $\nmars;3 €'), [[['unit', 3, 'Prix']], []]); assert.deepEqual(refused('Nom;Ville\nLéa;Lyon\nTom;Nice'), [[['no-numbers', 0, undefined]], []]);
    assert.deepEqual(['', 'bonjour', 'a;b', 'un\ndeux\ntrois'].map((x) => refused(x)[0]), ['E_EMPTY', 'E_NO_CELLS', 'E_ONLY_NAMES', 'E_NO_CELLS']);
    assert.deepEqual(refused(`a;b\n${'x;1\n'.repeat(MOST.rows + 1)}`)[0], 'E_ROWS'); assert.equal(whole(`a;b\n${'x;1\n'.repeat(MOST.rows)}`).rows.length, MOST.rows); assert.equal(refused(`${'a;'.repeat(41)}b\n1;2`)[0], 'E_COLUMNS');
    // The number is the one of the file, whatever was left out before it, a cell of two lines among them.
    assert.deepEqual(refused('Titre\n\nMois;Vis\n"a\nb";1\n\nfévrier;x\nmars;2\navril;3'), [[['number', 7, 'Vis']], []]);
  });

  test('table: “1,234” that nothing settles is asked, both readings shown, and holds the table until it is answered', () => {
    const src = 'Mois;Vis\njanvier;1,234\nfévrier;2,310'; const r = readTable(src); assert.ok(r.ok); assert.deepEqual(r.open.map((o) => [o.mark, o.line, o.column, o.cell, o.decimal, o.thousands, o.as]), [[',', 2, 'Vis', '1,234', 1.234, 1234, ''], [',', 3, 'Vis', '2,310', 2.31, 2310, '']]);
    assert.deepEqual([read(src, { marks: { ',': 'thousands' } })[1], read(src, { marks: { ',': 'decimal' } })[1]], [['janvier', 1234], ['janvier', 1.234]]);
    assert.deepEqual(read('Mois;Vis\njanvier;-1,234\nfévrier;1 234,5')[1], ['janvier', -1.234]); assert.deepEqual(read('Mois\tVis\njanvier\t1,234\nfévrier\t12.5')[1], ['janvier', 1234], 'the point is the decimal here, so the comma is not');
    // Another column says nothing for sure: still asked.
    assert.equal(/** @type {any} */ (readTable('Mois;A;B\njanvier;1,234;2,5')).open.length, 1);
  });

  test('table: what was read otherwise than plainly is told, with its line: a short line, a mark for nothing, a title left out, a line of totals', () => {
    const r = whole('Notes de mars\nÉlève;Note;Rang\nLéa;12\nTom;abs;2\nTotal;27;3'); assert.deepEqual(r.notes.map((n) => [n.code, n.line, n.cell]), [['title', 1, 'Notes de mars'], ['short', 3, undefined], ['nothing', 4, 'abs'], ['total', 5, 'Total']]);
    assert.deepEqual(r.rows, [['Léa', 12, null], ['Tom', null, 2], ['Total', 27, 3]]); assert.deepEqual(r.lines, [3, 4, 5]);
    assert.deepEqual(whole('Visiteurs 2026;;\nMois;A;B\njanvier;1;2').columns.map((c) => c.name), ['Mois', 'A', 'B'], 'a title as Excel writes it');
  });

  test('table: the person has the last word on the first line, the names and the kinds; the names of columns are one short line each, never twice the same', () => {
    const src = 'Martin;Léa;12\nPetit;Zoé;13'; assert.deepEqual(whole(src).columns.map((c) => c.name), ['Column 1', 'Column 2', 'Column 3'], 'pupils are not taken for names of columns when a figure says it');
    const all = 'Martin;Lyon;1\nPetit;Nice;x'; assert.equal(/** @type {any} */ (readTable(all, { first: true })).columns[0].name, 'Martin'); assert.equal(/** @type {any} */ (readTable(all, { first: false })).columns[0].name, 'Column 1');
    assert.deepEqual(read(src, { names: { 0: ' Nom\nde famille ', 2: 'Note' } })[0], 'Nom de famille:names Column 2:names Note:number'); assert.deepEqual(read('Total;Total;Total (2)\n1;2;3', { first: true })[0], 'Total:number Total (2):number Total (2) (2):number');
    assert.deepEqual(read('A;B\n1;2', { kinds: { 0: 'names', 1: 'share' } }), ['A:names B:share%', ['1', 2]]); assert.deepEqual(read('Ville;Part (%)\nLyon;12,5')[0], 'Ville:names Part (%):share%'); assert.equal(whole(`${'n'.repeat(90)};B\nx;1`).columns[0].name.length, 55);
    assert.deepEqual(read('Âge;n\n12;3\n13;4', { kinds: { 0: 'date' } })[1], ['12', 3]);
  });

  test('numbers: read for sure, or not at all', () => {
    const v = (/** @type {string} */ x) => { const n = numberOf(x); return n && (n.other === undefined ? n.v : [n.v, n.other]); };
    const cases = /** @type {[string, any][]} */ ([['212', 212], ['1 234,5', 1234.5], [`1${NB}234,5`, 1234.5], [`1${NN}234.5`, 1234.5], ['1,234.5', 1234.5], ['1.234,5', 1234.5], ["1'234.5", 1234.5], ['1,234,567', 1234567], ['1,234', [1.234, 1234]], ['1.234', [1.234, 1234]], ['1234,567', 1234.567], ['0,123', 0.123], [',5', 0.5], ['12 %', 12], ['12,5 %', 12.5], ['-12 %', -12], ['(12)', -12], ['(12 %)', -12], ['(12) %', -12], ['-3', -3], ['- 3', -3], ['\u22123', -3], ['0', 0], ['-0', 0], ['1,2E+05', 120000], ['12 km', 12], ['£1,250.00', 1250], ['-$12', -12],
      ['', null], ['abc', null], ['12 34', null], ['06 12 34 56 78', null], ['01000', null], ['1,23,456', null], ['1.2.3', null], ['12 élèves', null], ['1e5', null], ['--3', null], ['-(3)', null], ['1234567890123456', null], ['12/03', null], ['1 234 56', null], ['12-15', null], ['Infinity', null], ['0x10', null], ['१२', null]]);
    for (const [x, want] of cases) assert.deepEqual([x, v(x)], [x, want]);
    assert.deepEqual(['12 %', '3 k€', '4 km/h', '5 Dupont'].map((x) => { const n = numberOf(x); return n && n.unit; }), ['%', 'k€', 'km/h', null], 'a unit is of our list, and never a word of a cell');
    for (const x of ['12/03/2026', '2026-03-12', '12.03.26', '12 mars', '1er août 2026', 'lundi 12 mars 2026', 'Mar 2026', 'déc. 25', 'September 3rd, 2026', '2026-03']) assert.ok(isDate(x), x); for (const x of ['mars', 'marsouin 12', '40/50/60', 'A12', '2026-13-45', 'Lyon']) assert.ok(!isDate(x), x);
  });

  test('a file: UTF-8 with or without its mark, UTF-16, Windows’ letters, an old Mac’s; a workbook or a picture is refused', () => {
    const src = 'Élève;Œuvre\nLéa;2'; const u = new TextEncoder().encode(src); const said = (/** @type {Uint8Array} */ b) => { const r = decode(b); return r.ok ? [r.as, r.text] : r.code; };
    assert.deepEqual(said(u), ['utf-8', src]); assert.deepEqual(said(Uint8Array.from([0xef, 0xbb, 0xbf, ...u])), ['utf-8', src]);
    assert.deepEqual(said(Uint8Array.from([0xff, 0xfe, ...[...src].flatMap((c) => [c.charCodeAt(0) & 255, c.charCodeAt(0) >> 8])])), ['utf-16le', src]);
    assert.deepEqual(said(win('Élève;Prix\nl’œil;2 €')), ['windows-1252', 'Élève;Prix\nl’œil;2 €']); assert.deepEqual(said(Uint8Array.from([0x83, 0x6c, 0x8f, 0x76, 0x65, 0x3b, 0x31])), ['macintosh', 'Élève;1']);
    assert.deepEqual([said(Uint8Array.from([0x50, 0x4b, 3, 4, 20])), said(Uint8Array.from([0xd0, 0xcf, 0x11, 0xe0, 1])), said(Uint8Array.from([0x89, 0x50, 0, 0, 0])), said(new Uint8Array(MOST.bytes + 1))], ['E_WORKBOOK', 'E_WORKBOOK', 'E_BINARY', 'E_HEAVY']);
  });

  test('what goes to the model: the number of the table, the names of its columns, their kinds, how many rows; no cell, no unit, no name of a file', () => {
    const r = whole('Élève;Note;Prix;Part\nMARK-ONE;12;3 €;5 %\nMARK-TWO;13;4 €;6 %'); const t = { id: 'table-2', name: 'MARK-FILE.csv', columns: r.columns, rows: r.rows }; const want = 'table-2: 2 rows. Columns: "Élève" (names), "Note" (number), "Prix" (number), "Part" (share).';
    assert.equal(tableLine(t), want); assert.equal(tableLine({ ...t, rows: 2 }), want, 'the same from how many as from the rows'); assert.equal(tableLine({ id: 'table-1', columns: [{ name: 'a "b"', kind: 'names', unit: '' }], rows: 1 }), 'table-1: 1 row. Columns: "a \\"b\\"" (names).');
  });

  test('the number of a table: the one that the film’s charts ask for and that is not here, when its columns are there; else a free one', () => {
    const cols = [{ name: 'Mois', kind: 'names', unit: '' }, { name: 'Vis', kind: 'number', unit: '' }]; const film = (/** @type {any[]} */ ...charts) => ({ shots: charts.map((chart, i) => ({ id: `0${i}-a`, chart })) });
    assert.equal(idFor(null, [], cols), 'table-1'); assert.equal(idFor(film(), ['table-1'], cols), 'table-2');
    assert.equal(idFor(film({ table: 'table-3', names: 'Mois', values: 'Vis' }), [], cols), 'table-3'); assert.equal(idFor(film({ table: 'table-1', names: 'Mois', values: 'Autre' }), [], cols), 'table-2', 'not its columns: a number no chart names');
    assert.equal(idFor(film({ table: 'table-1', names: 'Mois', values: 'Vis' }), ['table-1'], cols), 'table-2'); assert.equal(idFor(film({ table: '../x', names: 'Mois' }), [], cols), 'table-1');
  });

  test('a table in a sentence is seen, with the words around it left; a poem, a list and a script are not one', () => {
    const cutOut = (/** @type {string} */ x) => { const t = tableIn(x); return t && [t.text, without(x, t)]; };
    assert.deepEqual(cutOut('Un film sur nos visiteurs :\n\nMois;Vis\njanvier;1\nfévrier;2\n\nEn bleu.'), ['Mois;Vis\njanvier;1\nfévrier;2', 'Un film sur nos visiteurs :\nEn bleu.']);
    assert.deepEqual(cutOut('Ville\tn\nLyon\t3'), ['Ville\tn\nLyon\t3', '']); assert.deepEqual(cutOut('Month,n\nJan,12\n\nFeb,13'), ['Month,n\nJan,12\n\nFeb,13', '']); assert.deepEqual(cutOut('"a, b";1\n"c";2\nd;3')?.[0], '"a, b";1\n"c";2\nd;3');
    const two = 'Un film.\na;1\nb;2\nc;3\npuis\nx\t1\ny\t2'; assert.deepEqual([tableIn(two)?.text, tableIn(two, new Set(['x\t1\ny\t2']))?.text, tableIn(two, new Set(['x\t1\ny\t2', 'a;1\nb;2\nc;3']))], ['x\t1\ny\t2', 'a;1\nb;2\nc;3', null], 'one that was left in the text does not hide another');
    assert.ok(tableIn('Dupont;Léa;TS2\nMartin;Tom;TS2\nPetit;Zoé;TS1'), 'a list of pupils, with no figure'); assert.ok(tableIn('1,2,3\n4,5,6\n7,8,9'));
    // A month with no figure is a line of the table: it cut it in two, and its second half stayed in the sentence, without its names.
    for (const sep of [';', ',', '\t']) for (const gap of [`août 2025${sep}${sep}`, `${sep}12${sep}`]) {
      const whole = ['mois', 'entrées', 'prêts'].join(sep) + `\njuin 2025${sep}120${sep}14\njuillet 2025${sep}80${sep}9\n${gap}\nseptembre 2025${sep}210${sep}31`; assert.equal(tableIn(`Un film avec ça :\n${whole}\nMerci.`)?.text, whole, JSON.stringify(gap));
    }
    // The same with its marks lost, and with one or two rows under it: no second table to offer then, and those rows went to the farm's model without a word.
    for (const sep of [';', ',', '\t']) for (const gap of [['août 2025', '', ''], ['août 2025', ''], ['août 2025'], ['', '', ''], ['', '12', ''], ['août 2025', '12'], ['août 2025', '12', '3', '']]) for (const under of [1, 2, 3]) {
      const rows = [['mois', 'entrées', 'prêts'], ['juillet 2025', '1120', '14'], gap, ...[['septembre 2025', '1121', '15'], ['octobre 2025', '1122', '16'], ['novembre 2025', '1123', '17']].slice(0, under)].map((r) => r.join(sep)).join('\n'); const said = `Un film avec ça :\n${rows}\nMerci.`; const at = tableIn(said);
      assert.equal(at && without(said, at), 'Un film avec ça :\nMerci.', JSON.stringify([gap.join(sep), under])); const r = readTable(at.text); assert.ok(r.ok || gap.length > 3, 'and it is read');
    }
    const tables = 'a;1\nb;2\nc;3\nPrêts\nmois;prêts\nmai;4\njuin;5'; assert.equal(tableIn(tables)?.text, 'a;1\nb;2\nc;3', 'two tables, each with its names, stay two');
    assert.equal(tableIn('a;1\nb;2\nc;3\nPuis un plan sur la mer.\nd;4\ne;5\nf;6')?.text, 'a;1\nb;2\nc;3', 'a sentence between them parts them too');
    assert.equal(tableIn('mois;entrées\nmai;12\njuin;14\njuillet;')?.text, 'mois;entrées\nmai;12\njuin;14\njuillet;', 'the month that is not over');
    assert.equal(tableIn('Paris,12\nLyon,15\nNice,9\nMerci,\nLéa')?.text, 'Paris,12\nLyon,15\nNice,9', 'and not the end of a letter');
    assert.equal(tableIn('Ô temps ; suspends ton vol\nEt vous ;\nHeures propices ; suspendez'), null, 'two lines in two parts, and one that ends there, are no table');
    for (const no of ['', 'Une phrase, avec une virgule.\nUne autre, aussi.\nEt une, encore.', 'farine 1,5 kg\nsucre 0,5 kg\nlait 2,5 L', 'Le ciel est, par-dessus le toit,\nSi bleu, si calme !\nUn arbre, par-dessus le toit,\nBerce sa palme.', 'Il pleure ;\nil rit ;\nil dort ;', 'a;1\nb;2', '- un vélo\n- un chat\n- un pont', 'Plan 1. La rue, la nuit.\nPlan 2. Le pont, 8 h du soir.\nPlan 3. La fin, au matin.']) assert.equal(tableIn(no), null, no);
  });
};
