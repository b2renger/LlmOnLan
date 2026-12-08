// The shader tasks' static checks (LOLVIBE_SKILLS_PLAN step 1): what a script can see of a shader page. Its look, and
// whether it compiles, are judged by rendering it (pictures/render.js prints the page's console errors).
const fs = require('fs'); const path = require('path');

function readPage(dir) {
    const read = (f) => { try { return fs.readFileSync(path.join(dir, f), 'utf8'); } catch { return ''; } };
    const html = read('index.html');
    const all = html + fs.readdirSync(dir).filter((f) => /\.(js|mjs|glsl|frag|css)$/i.test(f)).map(read).join('\n');
    return { html, all };
}

/** Fails for a page that should hold a WebGL2 shader: GLSL ES 3.00, a mainImage, no sine hash, nothing from the web. */
function shaderFails(all) {
    const fails = [];
    if (!/#version 300 es/.test(all)) fails.push('no #version 300 es shader (WebGL2)');
    if (!/\bmainImage\s*\(/.test(all)) fails.push('no mainImage');
    if (/fract\s*\(\s*sin\s*\(/.test(all)) fails.push('a fract(sin(...)) hash');
    if (internet(all)) fails.push('something is loaded from the internet');
    return fails;
}

const internet = (s) => /https?:\/\//i.test(s.replace(/https?:\/\/www\.w3\.org[^"'\s]*/g, ''));

function report(fails) {
    console.log(JSON.stringify({ pass: fails.length === 0, fails }));
    process.exit(fails.length ? 1 : 0);
}

module.exports = { readPage, shaderFails, internet, report };
