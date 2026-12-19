// A square and a diagonal, on an A4 bed. Run: node example.js
const { toGcode } = require('./plot.js');
const square = [[10, 10], [60, 10], [60, 60], [10, 60], [10, 10]];
const diagonal = [[60, 60], [100, 100]];
console.log(toGcode([diagonal, square], { bed: { width: 297, height: 210 }, feed: 1500, travel: 6000, penUp: 'M5', penDown: 'M3 S90' }));
