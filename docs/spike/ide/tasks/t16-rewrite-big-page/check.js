// node check.js <project dir> → t15 asked as a whole-file rewrite (the step that hit max-tokens for the owner); the owner's request of 2026-12-09 on a page as big as theirs (32 KB): a debug panel
// that can be hidden, with a control per shader constant, and nothing else of the page lost. Built to reproduce the
// coding agent's "max-tokens" stop on a whole-page rewrite (DEVLOG 2026-12-09); how it looks is judged by eye.
const C = require('../_checks/shader.js');
const { html, all } = C.readPage(process.argv[2]);
if (!html) C.report(['no index.html']);
const fails = C.shaderFails(all);
const cards = (html.match(/class="card"/g) || []).length;
if (cards < 24) fails.push(`${cards} of the 24 cards left`);
for (const t of ['Class trip gallery', 'Northern lights', 'Photos stay on the school']) if (!html.includes(t)) fails.push(`the text "${t}" is gone`);
const ranges = (all.match(/type\s*=\s*["']?range|\.type\s*=\s*["']range|['"]range['"]/g) || []).length;
if (ranges < 1) fails.push('no slider (input type range) in the page');
if (!/debug/i.test(all)) fails.push('no debug panel named in the page');
C.report(fails);
