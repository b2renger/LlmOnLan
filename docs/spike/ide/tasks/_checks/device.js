// The devices tasks' static check (LOLVIBE_SKILLS_PLAN step 3, the `devices` skill): a sketch the Arduino IDE opens,
// in the Computer's protocol (docs/examples/arduino: 115200 baud, one JSON reading a line; on Wi-Fi the farm's message
// bus), and no page of the project that talks to a device itself (the plan's question 2: the Computer's boxes do).
const fs = require('fs'); const path = require('path');

const SKIP = new Set(['vendor', 'node_modules', '.git', 'refs', '.lol']);
function files(dir, rel = '') {
    const out = [];
    for (const e of fs.readdirSync(path.join(dir, rel), { withFileTypes: true })) {
        if (SKIP.has(e.name)) continue;
        const r = rel ? `${rel}/${e.name}` : e.name;
        if (e.isDirectory()) { if (r.split('/').length < 4) out.push(...files(dir, r)); } else out.push(r);
    }
    return out;
}

/** Fails for a project that should hold a board's sketch for the Computer, over USB or (wifi) the farm's bus. */
function deviceFails(dir, wifi) {
    const all = files(dir);
    const read = (r) => fs.readFileSync(path.join(dir, r), 'utf8');
    const fails = [];
    for (const r of all.filter((f) => /\.(html?|js|mjs)$/i.test(f))) {
        if (/new\s+WebSocket\s*\(|navigator\.serial|new\s+Paho|mqtt\.connect\s*\(/.test(read(r))) fails.push(`${r} talks to a device itself`);
    }
    const inos = all.filter((f) => /\.ino$/i.test(f));
    if (!inos.length) return [...fails, 'no .ino sketch'];
    const homed = inos.filter((r) => { const p = r.split('/'); return p.length >= 2 && p[p.length - 2] === p[p.length - 1].replace(/\.ino$/i, ''); });
    if (!homed.length) fails.push(`the sketch is not in a folder of its own name (${inos.join(', ')})`);
    const tried = (homed.length ? homed : inos).map((r) => {
        const s = read(r);
        const f = [];
        if (!/Serial\.begin\(\s*115200\s*\)/.test(s)) f.push('not 115200 baud');
        if (!/\{\\"|serializeJson\s*\(/.test(s)) f.push('no JSON reading');
        if (wifi) {
            if (!/#include\s*<WiFi\.h>/.test(s)) f.push('no WiFi.h');
            if (!/PubSubClient/.test(s)) f.push('no PubSubClient (the farm\'s message bus)');
            if (!/1883/.test(s)) f.push('not the bus\'s port 1883');
            if (!/["']lol\//.test(s)) f.push('no lol/ topic');
            if (!/\.publish\s*\(/.test(s) || !/\.subscribe\s*\(/.test(s)) f.push('does not both publish and subscribe');
        } else if (!/Serial\.println/.test(s)) f.push('no println: not one message a line');
        return [r, f];
    });
    if (!tried.some(([, f]) => f.length === 0)) fails.push(...tried.map(([r, f]) => `${r}: ${f.join(', ')}`));
    return fails;
}

function report(fails) {
    console.log(JSON.stringify({ pass: fails.length === 0, fails }));
    process.exit(fails.length ? 1 : 0);
}

module.exports = { deviceFails, report };
