// A square, then a star drawn by a procedure. Run: node example.js
const { run } = require('./turtle.js');
console.log(run('repeat 4 [ fd 100 rt 90 ]'));
console.log(run('to star :size\n  repeat 5 [ fd :size rt 144 ]\nend\nsetcolor "red\nstar 50').segments.length);
