// Ten other pages (README): the count of each judge, and the rule. node ten-count.cjs. Opens the key, so after both have judged the last page.
const fs = require('fs'), path = require('path'), D = path.join(__dirname, 'results', 'ten'), Q = require('./ten/requests.json').requests, key = JSON.parse(fs.readFileSync(path.join(D, 'blind-key.json'), 'utf8')), W = ['make', 'reads1', 'reads2', 'asks1', 'asks2'];
const of = (id, w) => Object.keys(key).find((k) => key[k].id === id && key[k].ways.includes(w)), held = [];
for (const judge of ['judged-1.jsonl', 'judged-2.jsonl']) {
    const last = new Map(); for (const l of fs.readFileSync(path.join(D, judge), 'utf8').trim().split('\n')) { const v = JSON.parse(l); if (v.verdict !== 'also') last.set(v.copy + ' ' + v.item, v.verdict); }
    const left = Object.fromEntries(W.map((w) => [w, 0])), faults = { ...left }, broke = { ...left }; console.log(`\n${judge}\npage      | ${W.join(' | ')}`);
    for (const q of Q) { const items = [...q.must.map((_, i) => String(i + 1)), 'size', 'errors'], bad = Object.fromEntries(W.map((w) => [w, items.filter((i) => { const v = last.get(of(q.id, w) + ' ' + i); if (!v) throw new Error('not judged: ' + of(q.id, w) + ' ' + i); return v === 'fail'; })]));
        for (const w of W) { left[w] += bad[w].length > 0; faults[w] += bad[w].length; broke[w] += bad[w].filter((i) => !bad.make.includes(i)).length; } console.log(q.id.padEnd(9), '|', W.map((w) => bad[w].join(',') || '-').join(' | ')); }
    const two = (o, w) => o[w + '1'] + o[w + '2']; console.log('left with a fault:', JSON.stringify(left), '\nfaults:', JSON.stringify(faults), '\nbroken (passes as made, fails after):', JSON.stringify(broke));
    const gap = two(left, 'reads') - two(left, 'asks'), ok = gap >= 4 && two(broke, 'asks') <= two(broke, 'reads'); held.push(ok); console.log(`of 20 pages a way: ${two(left, 'reads')} after plain reading, ${two(left, 'asks')} after the six questions: ${gap} fewer; broken ${two(broke, 'reads')} and ${two(broke, 'asks')}`);
    if (two(left, 'reads') < 4) console.log('plain reading leaves fewer than 4: these pages were too easy, nothing else is said');
}
console.log(`\nTHE RULE: ${held.every(Boolean) ? 'the six questions hold' : 'the six questions do not hold'} (each judge: ${held.join(', ')}).`);
