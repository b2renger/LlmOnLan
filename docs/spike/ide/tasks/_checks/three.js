// The threejs tasks' static check (LOLVIBE_SKILLS_PLAN step 2): what a script can see of a three.js page written the
// skill's way. Whether it draws is the client's own page check (run.js IDE_PAGE_CHECK=1: errors, outside requests).
const fs = require('fs'); const path = require('path');
const { internet } = require('./shader.js');

/** The addons shell/assets/three-r187 holds; any other three/addons/ import cannot load. */
const ADDONS = ['controls/OrbitControls.js', 'controls/PointerLockControls.js', 'loaders/GLTFLoader.js', 'utils/BufferGeometryUtils.js', 'utils/SkeletonUtils.js'];

/** Fails for a page that should be a three.js scene from the project's own vendor/three. */
function threeFails(dir) {
    const read = (f) => { try { return fs.readFileSync(path.join(dir, f), 'utf8'); } catch { return ''; } };
    const html = read('index.html');
    if (!html) return ['no index.html'];
    const all = html + fs.readdirSync(dir).filter((f) => /\.(js|mjs)$/i.test(f)).map(read).join('\n');
    const fails = [];
    const map = html.match(/<script\s+type=["']importmap["'][^>]*>([\s\S]*?)<\/script>/i);
    let imports = null;
    try { imports = map ? JSON.parse(map[1]).imports : null; } catch { fails.push('an import map that is not JSON'); }
    if (!imports) fails.push('no import map');
    else {
        if (imports.three !== './vendor/three/three.module.js') fails.push(`"three" maps to ${JSON.stringify(imports.three)}, not ./vendor/three/three.module.js`);
        if (imports['three/addons/'] !== undefined && imports['three/addons/'] !== './vendor/three/') fails.push(`"three/addons/" maps to ${JSON.stringify(imports['three/addons/'])}`);
    }
    if (!/from\s+["']three["']/.test(all)) fails.push('nothing imported from "three"');
    for (const m of all.matchAll(/from\s+["']three\/addons\/([^"']+)["']/g)) if (!ADDONS.includes(m[1])) fails.push(`an addon the project does not hold: ${m[1]}`);
    if (/three\.min\.js|three\/examples\/jsm/.test(all)) fails.push('an old three.js path (three.min.js or examples/jsm)');
    if (internet(all)) fails.push('something is loaded from the internet');
    if (!/WebGLRenderer/.test(all)) fails.push('no WebGLRenderer');
    return fails;
}

function report(fails) {
    console.log(JSON.stringify({ pass: fails.length === 0, fails }));
    process.exit(fails.length ? 1 : 0);
}

module.exports = { threeFails, report, ADDONS };
