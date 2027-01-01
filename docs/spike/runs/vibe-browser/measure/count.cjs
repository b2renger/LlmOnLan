// Opens the key and counts: node count.cjs. Only requests whose copies are all judged, each thing of its list with a verdict.
const fs = require('fs'), path = require('path');
const ROWS = process.env.TRIAL_ROWS || path.join(__dirname, 'results'), lines = (f) => fs.existsSync(path.join(ROWS, f)) ? fs.readFileSync(path.join(ROWS, f), 'utf8').trim().split('\n').map((l) => JSON.parse(l)) : [];
const Q = JSON.parse(fs.readFileSync(process.env.TRIAL_REQUESTS || path.join(__dirname, 'requests.json'), 'utf8')).requests, key = JSON.parse(fs.readFileSync(path.join(ROWS, 'blind-key.json'), 'utf8'));
const runs = lines('runs.jsonl').filter((r) => r.ok), last = new Map(); for (const v of lines('judged.jsonl')) last.set(v.copy + ' ' + v.item, v);
const WAYS = ['make', 'reads', 'tries'], total = Object.fromEntries(WAYS.map((w) => [w, { pages: 0, left: [], faults: 0, s: [], steps: [], acts: [] }])), story = { fixed: { reads: [], tries: [] }, broke: { reads: [], tries: [] } };
// Not settled: no verdict, one that waits for a look, or a judge that stopped. `node judge.cjs say …` settles it by hand (the last line counts).
const open = (c, i) => { const v = last.get(c + ' ' + i); return !v || !['pass', 'fail', 'not tried'].includes(v.verdict) || /^the script stopped/.test(v.evidence); };
let pages = 0;
for (const q of Q) {
    const copies = Object.entries(key).filter(([, k]) => k.id === q.id); if (!copies.length) continue;
    const items = [...q.must.map((_, i) => String(i + 1)), 'size', 'errors'], missing = copies.flatMap(([c]) => items.filter((i) => open(c, i)).map((i) => c + ' ' + i));
    if (missing.length) { console.log(q.id, 'not judged yet:', missing.join(', ')); continue; }
    pages++; const of = Object.fromEntries(WAYS.map((w) => [w, copies.find(([, k]) => k.ways.includes(w))[0]])), bad = {};
    for (const w of WAYS) {
        bad[w] = items.filter((i) => last.get(of[w] + ' ' + i).verdict === 'fail'); const t = total[w], r = runs.filter((x) => x.page === q.id && x.arm === w).pop();
        t.pages++; if (bad[w].length) t.left.push(q.id); t.faults += bad[w].length; t.s.push(r.s); t.steps.push(r.steps); t.acts.push(r.acts);
    }
    const no = items.filter((i) => WAYS.some((w) => last.get(of[w] + ' ' + i).verdict === 'not tried'));
    console.log(`${q.id.padEnd(9)} ${WAYS.map((w) => `${w}: ${bad[w].join(',') || '-'}${w !== 'make' && of[w] === of.make ? ' (unchanged)' : ''}`).join(' | ')}${no.length ? ' | not tried: ' + no.join(',') : ''}`);
    for (const w of ['reads', 'tries']) for (const i of items) { const a = bad.make.includes(i), b = bad[w].includes(i); if (a && !b) story.fixed[w].push(`${q.id} ${i}: ${last.get(of.make + ' ' + i).evidence}`); if (!a && b) story.broke[w].push(`${q.id} ${i}: ${last.get(of[w] + ' ' + i).evidence}`); }
}
const mid = (a) => [...a].sort((x, y) => x - y)[Math.floor(a.length / 2)];
console.log(`\n${pages} pages of 20 judged in the three ways`);
for (const w of WAYS) { const t = total[w]; if (t.pages) console.log(`${w.padEnd(6)} left with a fault: ${t.left.length} (${t.left.join(', ')}); faults ${t.faults}; seconds, middle ${mid(t.s)} (${Math.min(...t.s)} to ${Math.max(...t.s)}); steps, middle ${mid(t.steps)}; acts in the window, middle ${mid(t.acts)}`); }
for (const [what, by] of Object.entries(story)) for (const w of ['reads', 'tries']) console.log(`\n${w} ${what}: ${by[w].length}`, ...by[w].map((x) => '\n  ' + x));
const only = story.fixed.tries.filter((x) => !story.fixed.reads.some((y) => y.split(':')[0] === x.split(':')[0])); console.log(`\nonly the window: ${only.length}`, ...only.map((x) => '\n  ' + x));
const gap = total.reads.left.length - total.tries.left.length;
console.log(pages < 20 ? `\nThe rule asks for twenty pages: not applied (so far ${gap} fewer pages left with a fault by the window).` : `\nTHE RULE: ${gap} fewer pages left with a fault than after reading: ${gap >= 4 ? 'build the window' : 'do not build it'}.`);
