// node check.js <project dir> → sheet.js gives, for 40 small sheets, what the reference gives. Hidden from the agent: the
// sheets. What each must give comes from ref/sheet.js, which this check first holds against values worked out by hand.
// The result carries a score (sheets right / all): pass means all of them.
const { spawnSync } = require('child_process'); const fs = require('fs'); const path = require('path');
const ref = require(path.join(__dirname, 'ref', 'sheet.js'));
const dir = process.argv[2];
const seq = (n, f) => Object.fromEntries(Array.from({ length: n }, (_, i) => f(i + 1)));
// Left out on purpose: a sign right after `^` (`2^-1`). SHEET.md says a sign is looser than `^` and does not say whether an
// exponent may carry one: Claude Sonnet read it as an error, the reference as 0.5 (2026-12-19). Two readings, no case.
const SHEETS = [
    { A1: '12', A2: ' -3.5 ', A3: '.5', A4: '1e3', A5: 'true', A6: 'False', A7: 'hello', A8: '  padded  ', A9: '' },
    { A1: '=1+2*3', A2: '=(1+2)*3', A3: '=10/4', A4: '=2^3^2', A5: '=-2^2', A7: '=10-4-3', A8: '=100/10/5', A9: '=+5 - -3' },
    { A1: '5', B1: '=a1*2', C1: '=$A$1+$B1+B$1', d1: '=C1' },
    { A1: '=B1+1', A2: '=B1', A3: '=B1&"x"', A4: '=SUM(B1:B3)', A5: '=COUNT(B1:B3)' },
    { A1: '="a ""quoted"" word"', A2: '="x"&1&TRUE&2.5', A3: '=1&2', A4: '=LEN("hello")', A5: '=UPPER("abc")&LEN(12345)', A6: '=CONCAT("a",1,"b")' },
    { A1: '=1<2', A2: '=2<=2', A3: '=3<>3', A4: '="Abc"="aBC"', A5: '="apple"<"Banana"', A6: '=1+1=2', A7: '="a"&"b"="AB"', A8: '=TRUE=1' },
    { A1: 'abc', A2: '=A1+1', A3: '="12"+1', A4: '=1<"a"', A5: '=-A1', A6: '=SUM(1,"x")', A7: '=IF("yes",1,2)' },
    { A1: '=1/0', A2: '=A1+1', A3: '=AVERAGE(B1:B5)', A4: '=10/(5-5)' },
    { A1: '=A0', A2: '=A100', A3: '=AA1+1', A4: '=SUM(A0:A2)' },
    { A1: '=FOO(1)', A2: '=bar+1', A3: '=SUMM(B1:B2)' },
    { A1: '=1+', A2: '=(1+2', A3: '=IF(1,2)', A4: '=ROUND(1)', A5: '=1 2', A6: '=*3', A7: '=ABS()' },
    { A1: '=A1', B1: '=B2+1', B2: '=B3*2', B3: '=B1', C1: '=B1+1', D1: '5', D2: '=D1' },
    { A1: '1', A2: '2', A3: 'x', A4: 'TRUE', A5: '', B1: '=SUM(A1:A5)', B2: '=AVERAGE(A1:A5)', B3: '=MIN(A1:A5)', B4: '=MAX(A1:A5)', B5: '=COUNT(A1:A5)', B6: '=SUM(A1:A2, 10, TRUE)', B7: '=COUNT(1,"a",TRUE,A3)', B8: '=MIN(C1:C3)', B9: '=MAX(C1:C3)+1' },
    { A1: '1', B1: '2', A2: '3', B2: '4', C1: '=SUM(A1:B2)', C2: '=SUM(B2:A1)', C3: '=CONCAT(A1:B2)', C4: '=AVERAGE(A1:B2)' },
    { A1: '1', A2: '=1/0', A3: '=SUM(A1:A2)', A4: '=COUNT(A1:A2)', A5: '=CONCAT(A1:A2)' },
    { A1: '=IF(TRUE,1,1/0)', A2: '=IF(0,1/0,"ok")', A3: '=IF(1/0,1,2)', A4: '=IF(2>1,"yes","no")', A5: '=IF(B9,1,2)', A6: '=IF(A4="YES",10,20)' },
    { A1: '=AND(TRUE,1,2>1)', A2: '=OR(FALSE,0)', A3: '=NOT(0)', A4: '=AND(B1:B3)', B1: 'TRUE', B2: 'text', B3: '1', A5: '=OR("x")', A6: '=NOT(1/0)' },
    { A1: '=ROUND(2.5,0)', A2: '=ROUND(-2.5,0)', A3: '=ROUND(1234.567,-2)', A4: '=ROUND(3.14159,2)', A5: '=ABS(-7.5)', A6: '=ROUND(1234,-2)', A7: '=ROUND("a",1)', A8: '=ROUND(0.5,0)+ROUND(1.5,0)' },
    { A1: 'Paper', B1: '12.5', C1: '4', A2: 'Ink', B2: '30', C2: '2', A3: 'Total', B3: '=SUM(B1:B2)', C3: '=B1*C1+B2*C2', A4: '=IF(C3>100,"over","ok")&" ("&ROUND(C3/100*100,0)&"%)"' },
    { A1: '=A2+1', A2: '=A3+1', A3: '=A4+1', A4: '10', A5: '=SUM(A1:A4)' },
    { A1: '=10^400', A2: '=A1+1' },
    { A1: '= 1 +  2 ', A2: '=SUM( 1 , 2 ,3 )', A3: '= ( 4 ) * 2', a4: '=sum(a1:a3)' },
    { A1: '3', A2: '=A1&" items"', A3: '=LEN(A1*100)', A4: '=UPPER(TRUE)', A5: '=LEN(B7)' },
    { A1: '=TRUE+TRUE', A2: '=FALSE*5', A3: 'true', A4: '=A3+1', A5: '=SUM(A3:A3)' },
    { A1: '=B5=0', A2: '=B5<1', A3: '=TRUE>FALSE' },
    { A1: '=1/0+FOO(1)', A2: '=FOO(1)+1/0', A3: '=SUM(1/0, BAR(2))' },
    { A1: '=ROUND(AVERAGE(1,2,4),2)', A2: '=IF(AND(A1>2,A1<3),"mid","out")', A3: '=MAX(ABS(-3),MIN(10,2^3))', A4: '=SUM(IF(TRUE,5,0),LEN("abc"))' },
    { A1: '="b">"A"', A2: '="abc"<"abd"', A3: '="Z"<"a"' },
    { A1: '=SUM(A2:A3)', A2: '=A1', A3: '1', B1: '=A3+1' },
    { A1: '=""', A2: '=LEN("")', A3: '="say ""hi"""', A4: '=LEN(A3)' },
    { A1: '=-3^2+1', A2: '=(-3)^2', A3: '=2^0.5*2^0.5' },
    { ...seq(20, (i) => ['A' + i, String(i)]), B1: '=SUM(A1:A20)', B2: '=AVERAGE(A1:A20)', B3: '=COUNT(A1:A99)', B4: '=MAX(A1:A20)-MIN(A1:A20)' },
    { A1: '8', A2: '=A1/2/2', A3: '=A1/(2/2)', A4: '=A1*2/4*3' },
    { A1: '="=1+1"', A2: '=LEN(A1)' },
    { A1: '=true', A2: '=False', A3: '=maybe' },
    { A1: '2', A2: '=ROUND(10/3,A1)', A3: '=A2&""', A4: '=-1.5&""', A5: '=1/4&"%"' },
    { A1: '=IF(1,1/0,2)', A2: '=IF(A1=1,1,2)' },
    { A1: 'a', A2: 'b', A3: '=AVERAGE(A1:A2)', A4: '=SUM(A1:A2)', A5: '=CONCAT(A1:A2,"!")' },
    { A1: '1', ...seq(59, (i) => ['A' + (i + 1), '=A' + i + '+1']), B1: '=A60', B2: '=SUM(A1:A60)' },
    { A1: 'Lina', B1: '14', C1: '16.5', A2: 'Tom', B2: '9', C2: '11', A3: 'Inès', B3: '', C3: '18', D1: '=ROUND(AVERAGE(B1:C1),1)', D2: '=ROUND(AVERAGE(B2:C2),1)', D3: '=ROUND(AVERAGE(B3:C3),1)',
        E1: '=IF(D1>=10,"pass","fail")', E2: '=IF(D2>=10,"pass","fail")', E3: '=IF(COUNT(B3:C3)<2,"incomplete",IF(D3>=10,"pass","fail"))', A5: '=CONCAT(A1:A3)', B5: '=UPPER(A2)&": "&D2', C5: '=MAX(D1:D3)' },
];
const HAND = [[1, { A1: 7, A2: 9, A3: 2.5, A4: 512, A5: -4, A7: 3, A8: 2, A9: 8 }],
    [11, { A1: '#CYCLE!', B1: '#CYCLE!', B2: '#CYCLE!', B3: '#CYCLE!', C1: '#CYCLE!', D1: 5, D2: 5 }],
    [12, { A1: 1, A2: 2, A3: 'x', A4: true, B1: 3, B2: 1.5, B3: 1, B4: 2, B5: 2, B6: 14, B7: 1, B8: 0, B9: 1 }],
    [17, { A1: 3, A2: -3, A3: 1200, A4: 3.14, A5: 7.5, A6: 1200, A7: '#VALUE!', A8: 3 }],
    [15, { A1: 1, A2: 'ok', A3: '#DIV/0!', A4: 'yes', A5: 2, A6: 10 }]];
const same = (got, want) => !!got && typeof got === 'object' && Object.keys(want).length === Object.keys(got).length
    && Object.entries(want).every(([k, v]) => (typeof v === 'number' ? typeof got[k] === 'number' && Math.abs(got[k] - v) <= 1e-9 * Math.max(1, Math.abs(v)) : got[k] === v));
for (const [i, want] of HAND) if (!same(ref.evaluate(SHEETS[i]), want)) { console.log(JSON.stringify({ pass: false, fails: ['the check is wrong about sheet ' + i + ': ' + JSON.stringify(ref.evaluate(SHEETS[i]))] })); process.exit(2); }

const fails = [];
let right = 0;
const file = path.join(dir, 'sheet.js');
if (!fs.existsSync(file)) fails.push('no sheet.js');
else {
    const runner = 'const m=require(process.argv[1]);const q=JSON.parse(process.argv[2]);console.log("\\n"+JSON.stringify(q.map((c)=>{try{return {ok:m.evaluate(c)}}catch(e){return {err:String(e&&e.message||e).slice(0,120)}}})))';
    const r = spawnSync(process.execPath, ['-e', runner, file, JSON.stringify(SHEETS)], { encoding: 'utf8', timeout: 30000 });
    let got = null;
    try { got = JSON.parse(String(r.stdout).trim().split('\n').pop()); } catch { /* below */ }
    if (!Array.isArray(got)) fails.push('sheet.js did not run: ' + (r.error ? 'it did not end in 30 s' : (String(r.stderr).split('\n').find((l) => /Error/.test(l)) || 'no output')).slice(0, 160));
    else {
        SHEETS.forEach((cells, i) => {
            const want = ref.evaluate(cells), g = got[i];
            if (g.ok && same(g.ok, want)) { right++; return; }
            if (fails.length >= 7) return;
            if (g.err) return fails.push(`sheet ${i + 1} ${JSON.stringify(cells).slice(0, 70)}: it threw "${g.err}"`);
            const k = Object.keys(want).find((key) => !same({ [key]: (g.ok || {})[key] }, { [key]: want[key] })) || Object.keys(g.ok || {}).find((key) => !(key in want));
            fails.push(`sheet ${i + 1}: ${k} is ${JSON.stringify(cells[k] ?? cells[String(k).toLowerCase()])} and must give ${JSON.stringify(want[k])}, not ${JSON.stringify((g.ok || {})[k])}`.slice(0, 200));
        });
        if (right < SHEETS.length) fails.unshift(`${right} of ${SHEETS.length} sheets right`);
    }
}
console.log(JSON.stringify({ pass: fails.length === 0, fails, score: right / SHEETS.length, right, total: SHEETS.length }));
process.exit(fails.length ? 1 : 0);
