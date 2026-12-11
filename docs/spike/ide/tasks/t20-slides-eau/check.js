// node check.js <project dir> -> a slide deck in one index.html (the slides skill; should fire it).
const C = require('../_checks/slides.js');
C.report(C.slidesFails(process.argv[2]));
