// node check.js <project dir> → the farm's own tests, as they were at the fix, on the project's farm/ (see _checks/repo.js).
require('../_checks/repo.js').check(__dirname, process.argv[2]);
