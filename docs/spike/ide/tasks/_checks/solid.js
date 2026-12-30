// The ten solid objects (s01 to s10, LOL_MOTION_PLAN step 7b): did the agent take the guide's road? Whether the object is
// right is seen: the page check says what floats (IDE_FIX_ONCE=1), a person looks at the picture.
const fs = require('fs'), path = require('path');
module.exports = (dir) => {
    const files = fs.readdirSync(dir).filter((f) => /\.(html|js|mjs)$/.test(f));
    const text = files.map((f) => fs.readFileSync(path.join(dir, f), 'utf8')).join('\n');
    const uses = /vendor\/sculta\/solid\.mjs/.test(text), outside = /https?:\/\/(cdn|unpkg|esm|cdnjs)/.test(text);
    console.log(JSON.stringify({ pass: files.includes('index.html') && uses && !outside, uses, outside, saves: /\.save\(/.test(text), files }));
};
