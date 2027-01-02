// node check.js <project dir> -> a VR scene for the hands, in English (LOLVIBE_SKILLS_PLAN ▸ hands, should fire webxr-quest).
const { handsFails } = require('../_checks/hands.js');
require('../_checks/three.js').report(handsFails(process.argv[2], 'immersive-vr'));
