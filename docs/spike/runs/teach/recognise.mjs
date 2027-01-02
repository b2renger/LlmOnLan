// TEACH_A_MODEL_PLAN step 3, the measure: how many pictures are enough, and how often a SURE answer is wrong. Plain Node, on what embed.mjs wrote.
//   node docs/spike/runs/teach/recognise.mjs <folder of set 1> [folder of set 2]
// THE RULES, written before set 2 was drawn:
//   a name's likeness is that of its nearest taught picture (the cosine of the two lists of numbers); the answer is the name with the greatest;
//   it is SURE when that likeness is at least LEAST and beats the second name's by at least GAP. Both are chosen on set 1, for at most 2 wrong in 100 sure, and never touched on set 2;
//   wrong, among the sure, is another name, and any name at all given to a thing that was never taught;
//   each number is over 40 draws of which pictures were taught.
import fs from 'node:fs';
const load = (dir) => { const marks = JSON.parse(fs.readFileSync(`${dir}/marks.json`, 'utf8')); return JSON.parse(fs.readFileSync(`${dir}/things.json`, 'utf8')).map((t) => ({ ...t, m: Float32Array.from(marks[t.file]) })); };
const like = (a, b) => { let s = 0; for (let i = 0; i < a.length; i++) s += a[i] * b[i]; return s; };
const COUNTS = [1, 3, 5, 10, 20], DRAWS = 40;

/** Every new picture against `n` taught ones a name: [its true name or null, the answer, its likeness, the gap to the second, where it was taken]. */
function answers(list, n) {
  let s = 99 + n; const r = () => { s = (s * 16807) % 2147483647; return s / 2147483647; }, names = [...new Set(list.filter((t) => t.taught).map((t) => t.name))], out = [];
  const fresh = list.filter((t) => t.kind !== 'teach'), pool = Object.fromEntries(names.map((k) => [k, list.filter((t) => t.kind === 'teach' && t.name === k)]));
  for (const t of fresh) t.to ||= Object.fromEntries(names.map((k) => [k, pool[k].map((p) => like(p.m, t.m))]));
  for (let d = 0; d < (n === 20 ? 1 : DRAWS); d++) {
    const pick = Object.fromEntries(names.map((k) => [k, pool[k].map((_, i) => [r(), i]).sort((a, b) => a[0] - b[0]).slice(0, n).map((x) => x[1])]));
    for (const t of fresh) { const l = names.map((k) => [k, Math.max(...pick[k].map((i) => t.to[k][i]))]).sort((a, b) => b[1] - a[1]); out.push([t.taught ? t.name : null, l[0][0], l[0][1], l[0][1] - l[1][1], t.kind]); }
  }
  return out;
}
function judge(list, least, gap) {
  const known = list.filter((a) => a[0]), never = list.filter((a) => !a[0]), sure = (a) => a[2] >= least && a[3] >= gap, s = list.filter(sure), p = (a, b) => (b ? 100 * a / b : 0);
  return { right: p(known.filter((a) => a[0] === a[1]).length, known.length), sure: p(known.filter(sure).length, known.length), wrong: p(s.filter((a) => a[0] !== a[1]).length, s.length), never: p(never.filter(sure).length, never.length) };
}
const sets = process.argv.slice(2).map(load), table = (name, list, where) => {
  console.log(`\n${name}`); console.log('pictures a name | right, if it must answer | says it is sure | wrong, of the sure | sure of a thing never taught');
  for (const n of COUNTS) { const a = answers(list, n).filter((x) => !where || x[4] === where), j = judge(a, ...LINES[n]); console.log(`${String(n).padStart(15)} | ${j.right.toFixed(1).padStart(24)} | ${j.sure.toFixed(1).padStart(15)} | ${j.wrong.toFixed(1).padStart(18)} | ${j.never.toFixed(1).padStart(28)}`); }
};
// The lines: on set 1, the pair that says "sure" most often with at most 2 wrong in 100 of them.
const LINES = {};
for (const n of COUNTS) {
  const a = answers(sets[0], n); let best = [1, 1], most = -1;
  for (let least = 0.3; least < 1; least += 0.02) for (let gap = 0; gap < 0.4; gap += 0.01) { const j = judge(a, least, gap); if (j.wrong <= 2 && j.sure > most) { most = j.sure; best = [least, gap]; } }
  LINES[n] = best;
}
console.log('LEAST and GAP, from set 1:', Object.entries(LINES).map(([n, l]) => `${n}: ${l.map((x) => x.toFixed(2)).join(' ')}`).join(' | '));
table('SET 1, which the lines were chosen on', sets[0]);
if (sets[1]) { table('SET 2, never looked at before', sets[1]); table('SET 2, in the place where it was taught', sets[1], 'here'); table('SET 2, at another table, in another light', sets[1], 'away'); }
if (sets[1]) { const a = answers(sets[1], 10).filter((x) => x[0] && x[0] !== x[1]), c = {}; for (const x of a) c[`${x[0]} taken for ${x[1]}`] = (c[`${x[0]} taken for ${x[1]}`] || 0) + 1; console.log('\nmost confused, 10 pictures a name:', Object.entries(c).sort((p, q) => q[1] - p[1]).slice(0, 6).map(([k, n]) => `${k} ${(100 * n / a.length).toFixed(0)} %`).join(', ')); }
