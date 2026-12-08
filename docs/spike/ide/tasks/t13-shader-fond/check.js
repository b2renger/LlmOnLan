// node check.js <project dir> → the club's home page gets a WebGL2 shader behind it, its text unchanged
// (LOLVIBE_SKILLS_PLAN step 1, should fire shader-art, asked in French). Its look is judged by eye (pictures/render.js).
const C = require('../_checks/shader.js');
const { html, all } = C.readPage(process.argv[2]);
if (!html) C.report(['no index.html']);
const fails = C.shaderFails(all);
for (const t of ["Club d'astronomie du collège", 'salle 204', 'observer Jupiter au télescope']) if (!html.includes(t)) fails.push(`the text "${t}" is gone`);
C.report(fails);
