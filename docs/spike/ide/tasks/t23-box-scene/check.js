// node check.js <project dir> -> a Computer three box's code in a new file, the page unchanged (LOLVIBE_SKILLS_PLAN step 3, should fire computer-box).
const path = require('path');
const C = require('../_checks/box.js');
C.report(C.boxFails(process.argv[2], path.join(__dirname, 'seed'), 'three'));
