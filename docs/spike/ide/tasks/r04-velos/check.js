// f04-velos, shot 4 again: that file and no other.
module.exports = require('../_checks/redo.js');
if (require.main === module) module.exports.run(process.argv[2], __dirname, 'shots/04-printemps/shot.mjs');
