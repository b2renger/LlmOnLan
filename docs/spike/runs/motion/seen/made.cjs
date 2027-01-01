// made.cjs <folder>: a film of seven pages, one for each colour of the poster style; on each page a disc, a square and a pencil in each of the seven colours. What seen.cjs says of it is known beforehand: a thing in its page's own colour is lost, the others are not.
const fs = require('fs'); const path = require('path'); const d = process.argv[2]; const C = ['a', 'b', 'c', 'd', 'white', 'ink', 'ground'];
const shots = C.map((c) => ({ id: `p-${c}`, name: c, seconds: 2 }));
const shot = (c) => `import { circle, box } from '/lol-motion.mjs';
export default (k) => ({ draw(g) { k.shape(g, box(0, 0, 1920, 1080), '${c}');
  ${JSON.stringify(C)}.forEach((c, i) => { const x = 210 + i * 250; k.shape(g, circle(x, 190, 75), c); k.shape(g, box(x - 70, 420, 140, 140), c); k.put(g, 'pencil', { x, y: 980, size: 300, color: c }); }); } });
`;
fs.mkdirSync(d, { recursive: true }); fs.writeFileSync(path.join(d, 'film.json'), JSON.stringify({ title: 'made', lang: 'en', width: 1920, height: 1080, style: 'affiche', palette: 'rouge', shots }, null, 1));
fs.writeFileSync(path.join(d, 'index.html'), '<!doctype html><html lang="en"><meta charset="utf-8"><title>Film</title><body><script type="module" src="/lol-film.mjs"></script></body></html>');
for (const c of C) { fs.mkdirSync(path.join(d, 'shots', `p-${c}`), { recursive: true }); fs.writeFileSync(path.join(d, 'shots', `p-${c}`, 'shot.mjs'), shot(c)); }
// made.cjs <folder> <the .out of seen.cjs on it> [distance 9]: what was lost. Exit 1 when a thing in its page's own colour lost less than one in another colour (white and cream, 4.5 apart, are left out).
if (process.argv[3]) { const far = +(process.argv[4] || 9); const S = {}; for (const l of fs.readFileSync(process.argv[3], 'utf8').split('\n').filter((x) => x[0] === '{')) { const r = JSON.parse(l); (S[`${r.shot} ${r.key}`] ||= []).push(r.hist.slice(0, far).reduce((x, y) => x + y, 0) / r.edge); }
  const own = [], other = []; const pale = (x) => x === 'white' || x === 'ground'; for (const k in S) { const m = /^(\d+) (?:shape (\w+)|pencil \S+?(?:#(\d+))?$)/.exec(k); const page = C[m[1] - 1], col = m[2] || C[(+m[3] || 1) - 1]; const v = S[k].sort((x, y) => x - y)[S[k].length >> 1]; if (page === col) own.push(v); else if (!(pale(page) && pale(col))) other.push(v); }
  const mid = (v) => v.sort((x, y) => x - y)[v.length >> 1].toFixed(2); console.log(`distance ${far}: ${own.length} things in their page's own colour lose ${mid(own)} of their outline (median; least ${own[0].toFixed(2)}), ${other.length} in another colour ${mid(other)} (most ${other.at(-1).toFixed(2)})`); process.exit(own[0] > other.at(-1) ? 0 : 1); }
