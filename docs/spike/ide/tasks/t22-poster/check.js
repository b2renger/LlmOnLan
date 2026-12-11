// node check.js <project dir> -> a poster page (should NOT fire the slides skill): an index.html, nothing from the internet.
const fs = require('fs'); const path = require('path');
const { internet } = require('../_checks/shader.js');
let html = ''; try { html = fs.readFileSync(path.join(process.argv[2], 'index.html'), 'utf8'); } catch { /* none */ }
const fails = html ? (internet(html) ? ['something is loaded from the internet'] : []) : ['no index.html'];
console.log(JSON.stringify({ pass: fails.length === 0, fails }));
process.exit(fails.length ? 1 : 0);
