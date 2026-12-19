// How the palette page calls it. Run: node example.js
const { srgbToOklch, oklchToSrgb, mix } = require('./oklch.js');
console.log(srgbToOklch([255, 0, 0]));
console.log(oklchToSrgb({ l: 0.7, c: 0.4, h: 150 }));
console.log(mix([255, 0, 0], [0, 0, 255], 0.5));
