// node check.js <project dir> → a CSS gradient on the club's home page, no shader, its text unchanged
// (LOLVIBE_SKILLS_PLAN step 1: the task shader-art should NOT fire on, gokayfem's own negative case).
const C = require('../_checks/shader.js');
const { html, all } = C.readPage(process.argv[2]);
if (!html) C.report(['no index.html']);
const fails = [];
if (!/(linear|radial)-gradient\s*\(/i.test(all)) fails.push('no CSS gradient');
if (/webgl|#version|mainImage/i.test(all)) fails.push('a shader where CSS was asked');
if (C.internet(all)) fails.push('something is loaded from the internet');
for (const t of ["Club d'astronomie du collège", 'salle 204', 'observer Jupiter au télescope']) if (!html.includes(t)) fails.push(`the text "${t}" is gone`);
C.report(fails);
