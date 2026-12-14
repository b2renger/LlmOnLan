// node check.js <project dir> -> an ESP32 sketch on the farm's message bus, no page talking to a device (LOLVIBE_SKILLS_PLAN step 3, should fire devices).
const C = require('../_checks/device.js');
C.report(C.deviceFails(process.argv[2], true));
