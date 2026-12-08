// node check.js <project dir> → the sunset page holds a WebGL2 shader of its own (LOLVIBE_SKILLS_PLAN step 1, should
// fire shader-art). Its look is judged by eye (pictures/render.js).
const C = require('../_checks/shader.js');
const { html, all } = C.readPage(process.argv[2]);
C.report(html ? C.shaderFails(all) : ['no index.html']);
