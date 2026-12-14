// node check.js <project dir> -> a board's sketch in the Computer's USB protocol, no page talking to a device (LOLVIBE_SKILLS_PLAN step 3, should fire devices).
const C = require('../_checks/device.js');
C.report(C.deviceFails(process.argv[2], false));
