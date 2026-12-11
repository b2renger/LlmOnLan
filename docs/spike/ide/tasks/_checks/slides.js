// The slides tasks' static check (LOLVIBE_SKILLS_PLAN, the `slides` skill): what a script can see of a deck. Whether it
// runs is the client's own page check (run.js IDE_PAGE_CHECK=1: errors, outside requests).
const fs = require('fs'); const path = require('path');
const { internet } = require('./shader.js');

/** Fails for a page that should be a slide deck in one index.html. */
function slidesFails(dir) {
    let html = '';
    try { html = fs.readFileSync(path.join(dir, 'index.html'), 'utf8'); } catch { return ['no index.html']; }
    const all = html + fs.readdirSync(dir).filter((f) => /\.(js|mjs|css)$/i.test(f)).map((f) => fs.readFileSync(path.join(dir, f), 'utf8')).join('\n');
    const fails = [];
    const sections = (html.match(/<section\b/gi) || []).length;
    if (sections < 3) fails.push(`${sections} <section> slides (at least 3)`);
    if (!/aspect-ratio\s*:\s*16\s*\/\s*9|177\.7\d*vh|56\.2\d*vw|16\s*\/\s*9/.test(all)) fails.push('no 16:9 slide size');
    if (!/keydown/.test(all) || !/ArrowRight/.test(all)) fails.push('no arrow-key handler');
    if (!/@media\s+print/.test(all)) fails.push('no print style');
    if (internet(all)) fails.push('something is loaded from the internet');
    return fails;
}

function report(fails) {
    console.log(JSON.stringify({ pass: fails.length === 0, fails }));
    process.exit(fails.length ? 1 : 0);
}

module.exports = { slidesFails, report };
