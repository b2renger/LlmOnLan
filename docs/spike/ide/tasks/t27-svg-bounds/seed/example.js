// How the plotter script calls it. Run: node example.js
const { pathBounds } = require('./pathbounds.js');
for (const d of ['M10 10 L50 30', 'M0 0 C0 100 100 100 100 0', 'M0 0 A5 5 0 0 1 10 0']) {
    console.log(d, '->', JSON.stringify(pathBounds(d)));
}
