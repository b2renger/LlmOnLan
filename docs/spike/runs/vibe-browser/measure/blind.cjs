// The pages of these requests under random names, for the judge: node blind.cjs <request …>. Copies that are byte for byte the same are one folder. The key is written beside, closed until all are judged.
const fs = require('fs'), path = require('path'), crypto = require('crypto');
const ROWS = process.env.TRIAL_ROWS || path.join(__dirname, 'results'), KEY = path.join(ROWS, 'blind-key.json'), OUT = path.join(ROWS, 'blind');
const key = fs.existsSync(KEY) ? JSON.parse(fs.readFileSync(KEY, 'utf8')) : {};
const files = (d) => fs.readdirSync(d, { recursive: true, withFileTypes: true }).filter((e) => e.isFile()).map((e) => path.relative(d, path.join(e.parentPath, e.name)).split(path.sep).join('/')).sort();
const hash = (dir) => { const h = crypto.createHash('sha256'); for (const f of files(dir)) h.update(f + '\0').update(fs.readFileSync(path.join(dir, f))); return h.digest('hex'); };
for (const id of process.argv.slice(2)) {
    const ways = (process.env.TRIAL_WAYS || 'make reads tries').split(' '), at = (w) => path.join(ROWS, 'pages', id, w);
    if (!ways.every((w) => fs.existsSync(at(w)))) { console.log(id, 'not complete: left out'); continue; }
    if (Object.values(key).some((k) => k.id === id)) { console.log(id, 'already there'); continue; }
    const by = new Map();
    for (const w of ways) { const d = hash(at(w)); by.set(d, [...(by.get(d) || []), w]); }
    // The second run (TRIAL_FIRST=<the first one's results>): a copy the same byte for byte as one judged there takes its verdicts.
    const old = new Map(); if (process.env.TRIAL_FIRST) for (const c of fs.readdirSync(path.join(process.env.TRIAL_FIRST, 'blind')).filter((d) => d.replace(/-[0-9a-f]{4}$/, '') === id)) old.set(hash(path.join(process.env.TRIAL_FIRST, 'blind', c)), c);
    for (const [d, w] of by) { const name = `${id}-${crypto.randomBytes(2).toString('hex')}`; if (old.has(d)) { key[name] = { id, ways: w, as: old.get(d) }; continue; } fs.cpSync(at(w[0]), path.join(OUT, name), { recursive: true }); const now = new Date(); fs.readdirSync(path.join(OUT, name), { recursive: true }).forEach((f) => fs.utimesSync(path.join(OUT, name, f), now, now)); key[name] = { id, ways: w }; }
    console.log(id, 'ready');
}
fs.writeFileSync(KEY, JSON.stringify(key));
