// node check.js <project dir> -> a scene for the hands on a real table, in English (LOLVIBE_SKILLS_PLAN ▸ hands, should fire webxr-quest).
const { handsFails } = require('../_checks/hands.js');
require('../_checks/three.js').report(handsFails(process.argv[2], 'immersive-ar'));
