// How a sketch uses the library. Run: node demo.js
const { track, timeline } = require('./tween.js');
const x = track([{ t: 0, v: 0 }, { t: 1, v: 100, ease: 'outCubic' }, { t: 2, v: 50 }]);
const colour = track([{ t: 0, v: [255, 0, 0] }, { t: 2, v: [0, 0, 255], ease: 'inOutQuad' }]);
const tl = timeline({ duration: 3, loop: 2, yoyo: true }).add('x', x).add('colour', colour, { offset: 0.5 }).mark('half', 1.5);
for (const time of [0, 0.5, 1, 2, 3, 4.5, 6, 7]) console.log(time, JSON.stringify(tl.at(time)));
console.log(tl.passed(0, 6));
