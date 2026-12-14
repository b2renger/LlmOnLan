// The computer-box tasks' static check (LOLVIBE_SKILLS_PLAN step 3, the `computer-box` skill): a SECOND file of the
// project holds code a Computer Preview box can run, and the project's own page is unchanged. Its conventions are the
// Computer's guest (sandbox/runner.html, graph/unfence.mjs, the Computer's own genSystemThree): global THREE (r160) or
// p5 global mode, no import, no vendor/, no add-on, nothing from the internet, no file read; for three, lol.orbit(camera).
const fs = require('fs'); const path = require('path'); const vm = require('vm');
const { internet } = require('./shader.js');

const SKIP = new Set(['vendor', 'node_modules', '.git', 'refs', '.lol']);
const ADDON = /\bnew\s+(?:OrbitControls|GLTFLoader|OBJLoader|FontLoader|TextGeometry|EffectComposer|RenderPass|UnrealBloomPass|RGBELoader|TrackballControls|FlyControls|PointerLockControls|TransformControls|DragControls|CSS2DRenderer|CSS3DRenderer)\b/;

function files(dir, rel = '') {
    const out = [];
    for (const e of fs.readdirSync(path.join(dir, rel), { withFileTypes: true })) {
        if (SKIP.has(e.name)) continue;
        const r = rel ? `${rel}/${e.name}` : e.name;
        if (e.isDirectory()) { if (r.split('/').length < 4) out.push(...files(dir, r)); } else out.push(r);
    }
    return out;
}
const norm = (s) => s.replace(/\r\n/g, '\n').trim();
const parses = (code) => { try { new vm.Script(code); return true; } catch { return false; } };

/** Why one file is not a `kind` box's code, or [] when it is. */
function codeFails(code, kind) {
    const f = [];
    if (/^\s*import\s/m.test(code) || /\bimport\s*\(/.test(code)) f.push('an import');
    if (/vendor\//.test(code)) f.push('a vendor/ path');
    if (internet(code)) f.push('something from the internet');
    if (/<\/?(?:html|script|body)\b/i.test(code)) f.push('HTML around the code');
    if (!parses(code)) f.push('not JavaScript that parses');
    if (kind === 'three') {
        if (!/\bTHREE\.\w+/.test(code)) f.push('no THREE.');
        if (!/WebGLRenderer/.test(code)) f.push('no WebGLRenderer');
        if (!/lol\.orbit\(\s*camera/.test(code)) f.push('no lol.orbit(camera)');
        if (ADDON.test(code)) f.push('a three.js add-on');
        if (/TextureLoader|\.load\(\s*['"]/.test(code)) f.push('a file loaded');
    } else {
        if (!/function\s+setup\s*\(/.test(code)) f.push('no setup()');
        if (!/createCanvas\(/.test(code)) f.push('no createCanvas');
        if (/\bload(?:Image|Font|JSON|Strings|Sound|Model|Table)\s*\(/.test(code)) f.push('a file loaded');
    }
    return f;
}

/** Fails for a project that should hold a `kind` ('three' | 'p5') Computer box's code beside its unchanged seed. */
function boxFails(dir, seedDir, kind) {
    const fails = [];
    const seed = new Map(files(seedDir).map((r) => [r, norm(fs.readFileSync(path.join(seedDir, r), 'utf8'))]));
    const now = files(dir);
    for (const [r, text] of seed) {
        const p = path.join(dir, r);
        if (!fs.existsSync(p)) fails.push(`${r} was removed`);
        else if (norm(fs.readFileSync(p, 'utf8')) !== text) fails.push(`${r} was changed`);
    }
    const fresh = now.filter((r) => !seed.has(r) && /\.(js|mjs|txt)$/i.test(r));
    if (!fresh.length) return [...fails, 'no new file with the box\'s code'];
    const tried = fresh.map((r) => [r, codeFails(fs.readFileSync(path.join(dir, r), 'utf8'), kind)]);
    const good = tried.filter(([, f]) => f.length === 0);
    if (!good.length) fails.push(...tried.map(([r, f]) => `${r}: ${f.join(', ')}`));
    return fails;
}

function report(fails) {
    console.log(JSON.stringify({ pass: fails.length === 0, fails }));
    process.exit(fails.length ? 1 : 0);
}

module.exports = { boxFails, codeFails, report };
