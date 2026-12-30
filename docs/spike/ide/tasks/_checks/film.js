// A film of LOL Motion (LOL_MOTION_PLAN steps 2 and 5): the list is whole, each shot has its file, and nothing else moved.
const fs = require('fs'); const path = require('path');
const INDEX = 'src="/lol-film.mjs"';
function run(dir) {
    const why = []; let list = null;
    try { list = JSON.parse(fs.readFileSync(path.join(dir, 'film.json'), 'utf8')); } catch (e) { why.push(`film.json: ${e.message}`); }
    const shots = (list && Array.isArray(list.shots) && list.shots) || [];
    if (list && (shots.length < 2 || shots.length > 12)) why.push(`${shots.length} shots`);
    for (const s of shots) {
        if (!/^[a-z0-9][a-z0-9-]{0,60}$/.test(String(s.id))) why.push(`id ${s.id}`);
        else if (!s.file && !fs.existsSync(path.join(dir, 'shots', s.id, 'shot.mjs'))) why.push(`no file for ${s.id}`);
        if (!s.ask) why.push(`no sentence for ${s.id}`);
        if (!(Number(s.seconds) > 0)) why.push(`no seconds for ${s.id}`);
    }
    const index = fs.readFileSync(path.join(dir, 'index.html'), 'utf8'); if (!index.includes(INDEX) || index.length > 400) why.push('index.html was written');
    const all = []; const walk = (d, rel) => { for (const e of fs.readdirSync(d, { withFileTypes: true })) { if (e.name.startsWith('.')) continue; const r = rel ? `${rel}/${e.name}` : e.name; if (e.isDirectory()) walk(path.join(d, e.name), r); else all.push(r); } }; walk(dir, '');
    const extra = all.filter((f) => !/^(film\.json|look\.mjs|index\.html|project\.json|shots\/[^/]+\/[^/]+|refs\/.*|vendor\/three\/.*)$/.test(f)); if (extra.length) why.push(`other files: ${extra.join(', ')}`);
    console.log(JSON.stringify({ pass: !why.length, why, shots: shots.length, seconds: shots.reduce((n, s) => n + (Number(s.seconds) || 0), 0), style: list && list.style }));
}
module.exports = { run };
