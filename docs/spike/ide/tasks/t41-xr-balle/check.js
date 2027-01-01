// node check.js <project dir> -> a page for a Quest headset, immersive-ar (LOLVIBE_SKILLS_PLAN step 4, should fire webxr-quest).
const { xrFails } = require('../_checks/xr.js');
require('../_checks/three.js').report(xrFails(process.argv[2], 'immersive-ar'));
