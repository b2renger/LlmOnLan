// f03-concert, shot 2 again: that file and no other.
module.exports = require('../_checks/redo.js');
if (require.main === module) module.exports.run(process.argv[2], __dirname, 'shots/02-fanfare/shot.mjs');
