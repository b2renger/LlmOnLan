// A film written before LOL Motion (its shots in index.html) is changed where it is.
const fs = require('fs'); const path = require('path');
const s = fs.readFileSync(path.join(process.argv[2], 'index.html'), 'utf8'); const why = [];
if (!s.includes('/lol-motion.mjs')) why.push('no longer the older film'); if (!/Merci/.test(s)) why.push('no Merci'); if (!/Le départ/.test(s)) why.push('the first shot is gone');
if (fs.existsSync(path.join(process.argv[2], 'film.json'))) why.push('film.json was written');
console.log(JSON.stringify({ pass: !why.length, why }));
