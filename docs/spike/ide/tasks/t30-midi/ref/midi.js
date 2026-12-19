// A MIDI byte-stream parser: running status, real-time bytes anywhere, sysex, system common.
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

module.exports = { createParser };
