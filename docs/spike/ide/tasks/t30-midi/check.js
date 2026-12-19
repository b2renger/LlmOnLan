// node check.js <project dir> → midi.js reports the right messages for 22 byte streams, each given whole, a byte at a
// time and cut at random. Hidden from the agent. The check's own parser (below) is first held against six streams whose
// messages are written out by hand.
const { spawnSync } = require('child_process'); const fs = require('fs'); const path = require('path');
const dir = process.argv[2];
const REALTIME = { 0xf8: 'clock', 0xfa: 'start', 0xfb: 'continue', 0xfc: 'stop', 0xfe: 'activeSensing', 0xff: 'reset' };
const NEED = { 0x80: 2, 0x90: 2, 0xa0: 2, 0xb0: 2, 0xc0: 1, 0xd0: 1, 0xe0: 2 };

function createParser(onMessage) {
    let status = 0;        // the status the next data bytes belong to (0: none)
    let data = [];
    let sysex = null;      // the bytes of an open sysex
    const channelMessage = (st, d) => {
        const channel = (st & 0x0f) + 1;
        switch (st & 0xf0) {
            case 0x80: return { type: 'noteOff', channel, note: d[0], velocity: d[1] };
            case 0x90: return d[1] === 0 ? { type: 'noteOff', channel, note: d[0], velocity: 0 } : { type: 'noteOn', channel, note: d[0], velocity: d[1] };
            case 0xa0: return { type: 'polyAftertouch', channel, note: d[0], pressure: d[1] };
            case 0xb0: return { type: 'controlChange', channel, controller: d[0], value: d[1] };
            case 0xc0: return { type: 'programChange', channel, program: d[0] };
            case 0xd0: return { type: 'channelAftertouch', channel, pressure: d[0] };
            default: return { type: 'pitchBend', channel, value: (d[0] | (d[1] << 7)) - 8192 };
        }
    };
    const byte = (b) => {
        if (b >= 0xf8) { if (REALTIME[b]) onMessage({ type: REALTIME[b] }); return; }
        if (b >= 0x80) {
            const open = sysex;
            sysex = null; data = []; status = 0;
            if (b === 0xf0) sysex = [];
            else if (b === 0xf7) { if (open) onMessage({ type: 'sysex', data: open }); }
            else if (b === 0xf6) onMessage({ type: 'tuneRequest' });
            else if (b === 0xf1 || b === 0xf2 || b === 0xf3) status = b;
            else if (b < 0xf0) status = b;
            return;
        }
        if (sysex) { sysex.push(b); return; }
        if (!status) return;
        data.push(b);
        if (status >= 0xf0) {
            if (status === 0xf2 && data.length < 2) return;
            onMessage(status === 0xf1 ? { type: 'mtc', value: data[0] } : status === 0xf2 ? { type: 'songPosition', value: data[0] | (data[1] << 7) } : { type: 'songSelect', value: data[0] });
            status = 0; data = [];
        } else if (data.length === NEED[status & 0xf0]) {
            onMessage(channelMessage(status, data));
            data = [];
        }
    };
    return { push(bytes) { for (let i = 0; i < bytes.length; i++) byte(bytes[i]); } };
}

const H = (s) => s.split(' ').map((x) => parseInt(x, 16));
const STREAMS = ['90 3C 64', '90 3C 64 3E 50 40 00', '81 3C 40', 'B0 07 7F C5 0A D3 33', 'E0 00 40 E0 7F 7F E1 00 00', '90 3C F8 64',
    'F0 7E 7F 06 01 F7', 'F0 01 02 F8 03 F7', 'F0 01 02 90 3C 64', '90 3C 64 F1 05 3E 50', 'F2 10 20 F3 07 F6', '3C 64 90', '90 3C 80 3C 40',
    'F9 FD FA FB FC FE FF', 'B1 40 7F 40 00 A2 3C 20', '90 3C 64 F7 3E 50', 'F0 F7', 'C0 05 06 07', 'F0 01 F0 02 F7', '90 3C 64 F0 01 F7 3E 50',
    '90 3C 64 3E F8 50', '9F 00 7F F4 01 02 EF 01 00 F5 8F 7F 00 FE 7E 01'].map(H);
const BY_HAND = [
    [0, [{ type: 'noteOn', channel: 1, note: 60, velocity: 100 }]],
    [1, [{ type: 'noteOn', channel: 1, note: 60, velocity: 100 }, { type: 'noteOn', channel: 1, note: 62, velocity: 80 }, { type: 'noteOff', channel: 1, note: 64, velocity: 0 }]],
    [5, [{ type: 'clock' }, { type: 'noteOn', channel: 1, note: 60, velocity: 100 }]],
    [9, [{ type: 'noteOn', channel: 1, note: 60, velocity: 100 }, { type: 'mtc', value: 5 }]],
    [10, [{ type: 'songPosition', value: 4112 }, { type: 'songSelect', value: 7 }, { type: 'tuneRequest' }]],
    [4, [{ type: 'pitchBend', channel: 1, value: 0 }, { type: 'pitchBend', channel: 1, value: 8191 }, { type: 'pitchBend', channel: 2, value: -8192 }]],
];
const parseAll = (chunks) => { const out = []; const p = createParser((m) => out.push(m)); for (const c of chunks) p.push(c); return out; };
const covers = (got, want) => Array.isArray(got) && got.length === want.length && want.every((w, i) => got[i] && Object.keys(w).every((k) => JSON.stringify(got[i][k]) === JSON.stringify(w[k])));
for (const [i, want] of BY_HAND) if (!covers(parseAll([STREAMS[i]]), want)) { console.log(JSON.stringify({ pass: false, fails: ['the check is wrong about stream ' + i] })); process.exit(2); }
let seed = 7;
const rnd = () => { seed = (seed * 1103515245 + 12345) % 2147483648; return seed / 2147483648; };
const cut = (bytes) => { const out = []; let i = 0; while (i < bytes.length) { const n = 1 + Math.floor(rnd() * 3); out.push(bytes.slice(i, i + n)); i += n; } return out; };
const feeds = [];
STREAMS.forEach((s, i) => { feeds.push({ i, how: 'whole', chunks: [s] }, { i, how: 'a byte at a time', chunks: s.map((b) => [b]) }, { i, how: 'cut at random', chunks: cut(s) }); });
feeds.push({ i: 1, how: 'as a Uint8Array', chunks: [STREAMS[1]], typed: true });

const fails = [];
const file = path.join(dir, 'midi.js');
if (!fs.existsSync(file)) fails.push('no midi.js');
else {
    const runner = 'const m=require(process.argv[1]);const q=JSON.parse(process.argv[2]);console.log("\\n"+JSON.stringify(q.map((f)=>{try{const out=[];const p=m.createParser((x)=>out.push(x));for(const c of f.chunks)p.push(f.typed?new Uint8Array(c):c);return out}catch(e){return {error:String(e&&e.message||e).slice(0,120)}}})))';
    const r = spawnSync(process.execPath, ['-e', runner, file, JSON.stringify(feeds)], { encoding: 'utf8', timeout: 20000 });
    let got = null;
    try { got = JSON.parse(String(r.stdout).trim().split('\n').pop()); } catch { /* below */ }
    if (!Array.isArray(got)) fails.push('midi.js did not run: ' + (String(r.stderr || r.error || '').split('\n').find((l) => /Error/.test(l)) || 'no output').slice(0, 160));
    else {
        const wrong = new Set();
        feeds.forEach((f, k) => {
            const want = parseAll([STREAMS[f.i]]);
            if (covers(got[k], want)) return;
            if (!wrong.has(f.i) && fails.length < 5) fails.push(`${STREAMS[f.i].map((b) => b.toString(16).toUpperCase().padStart(2, '0')).join(' ')} (${f.how}): ${JSON.stringify(got[k]).slice(0, 150)}, not ${JSON.stringify(want).slice(0, 150)}`);
            wrong.add(f.i);
        });
        if (wrong.size) fails.unshift(`${STREAMS.length - wrong.size} of ${STREAMS.length} streams right`);
    }
}
console.log(JSON.stringify({ pass: fails.length === 0, fails }));
process.exit(fails.length ? 1 : 0);
