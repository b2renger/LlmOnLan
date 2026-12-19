// A note, then a clock tick in the middle of a second note sent with running status. Run: node example.js
const { createParser } = require('./midi.js');
const parser = createParser((m) => console.log(JSON.stringify(m)));
parser.push([0x90, 0x3c, 0x64, 0x3e]);
parser.push(new Uint8Array([0xf8, 0x50]));
