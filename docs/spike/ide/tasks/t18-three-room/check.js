// node check.js <project dir> -> a three.js page from the project's own vendor/three (LOLVIBE_SKILLS_PLAN step 2, should fire threejs).
const C = require('../_checks/three.js');
C.report(C.threeFails(process.argv[2]));
