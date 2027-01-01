// The pages of these requests under random names, for the judge: node blind.cjs <request …>. Copies that are byte for byte the same are one folder. The key is written beside, closed until all are judged.
const fs = require('fs'), path = require('path'), crypto = require('crypto');
const ROWS = process.env.TRIAL_ROWS || path.join(__dirname, 'results'), KEY = path.join(ROWS, 'blind-key.json'), OUT = path.join(ROWS, 'blind');
const key = fs.existsSync(KEY) ? JSON.parse(fs.readFileSync(KEY, 'utf8')) : {};
const files = (d) => fs.readdirSync(d, { recursive: true, withFileTypes: true }).filter((e) => e.isFile()).map((e) => path.relative(d, path.join(e.parentPath, e.name)).split(path.sep).join('/')).sort();
for (const id of process.argv.slice(2)) {
    const ways = ['make', 'reads', 'tries'], at = (w) => path.join(ROWS, 'pages', id, w);
    if (!ways.every((w) => fs.existsSync(at(w)))) { console.log(id, 'not complete: left out'); continue; }
    if (Object.values(key).some((k) => k.id === id)) { console.log(id, 'already there'); continue; }
    const by = new Map();
    for (const w of ways) { const h = crypto.createHash('sha256'); for (const f of files(at(w))) h.update(f + '\0').update(fs.readFileSync(path.join(at(w), f))); const d = h.digest('hex'); by.set(d, [...(by.get(d) || []), w]); }
    for (const w of by.values()) { const name = `${id}-${crypto.randomBytes(2).toString('hex')}`; fs.cpSync(at(w[0]), path.join(OUT, name), { recursive: true }); const now = new Date(); fs.readdirSync(path.join(OUT, name), { recursive: true }).forEach((f) => fs.utimesSync(path.join(OUT, name, f), now, now)); key[name] = { id, ways: w }; }
    console.log(id, 'ready');
}
fs.writeFileSync(KEY, JSON.stringify(key));
