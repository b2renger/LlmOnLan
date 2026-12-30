// f02-eau, shot 3 again: that file and no other.
module.exports = require('../_checks/redo.js');
if (require.main === module) module.exports.run(process.argv[2], __dirname, 'shots/03-riviere/shot.mjs');
