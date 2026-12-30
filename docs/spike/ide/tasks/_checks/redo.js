// One shot of a film made again (LOL_MOTION_PLAN step 2): its file changed, and nothing else in the project did.
const fs = require('fs'); const path = require('path');
const walk = (d, r = '') => fs.readdirSync(d, { withFileTypes: true }).flatMap((e) => (e.name.startsWith('.') || e.name === 'project.json' ? [] : e.isDirectory() ? walk(path.join(d, e.name), `${r}${e.name}/`) : [`${r}${e.name}`]));
function run(dir, task, mine) {
    const seed = path.join(task, 'seed'); const read = (d, f) => { try { return fs.readFileSync(path.join(d, f), 'utf8').replace(/\r\n/g, '\n'); } catch { return null; } };
    const moved = [...new Set([...walk(seed), ...walk(dir)])].filter((f) => read(seed, f) !== read(dir, f));
    const why = [...(moved.includes(mine) ? [] : ['the shot did not change']), ...moved.filter((f) => f !== mine).map((f) => `${f} moved`)];
    console.log(JSON.stringify({ pass: !why.length, why, moved }));
}
module.exports = { run };
