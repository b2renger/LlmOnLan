// tween.js: keyframe tracks and a looping timeline, for sketches and installations.
const EASE = {
    linear: (t) => t,
    inQuad: (t) => t * t,
    outQuad: (t) => t * (2 - t),
    inOutQuad: (t) => (t < 0.5 ? 2 * t * t : -1 + (4 - 2 * t) * t),
    inCubic: (t) => t * t * t,
    outCubic: (t) => 1 - Math.pow(1 - t, 3),
    inOutCubic: (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2),
    step: (t) => (t < 1 ? 0 : 1),
};

// A track is a list of keys { t, v, ease }, kept sorted by time. v is a number or an array of numbers (a position,
// a colour). A key's ease shapes the way INTO that key, from the key before it. Before its first key a track holds
// the first value; after its last key it holds the last one.
function track(keys) {
    if (!Array.isArray(keys) || keys.length === 0) throw new TypeError('a track needs at least one key');
    const ks = keys.map((k) => ({ t: +k.t, v: k.v, ease: k.ease || 'linear' })).sort((a, b) => a.t - b.t);
    for (const k of ks) if (!EASE[k.ease]) throw new RangeError('unknown ease ' + k.ease);
    const lerp = (a, b, u) => (Array.isArray(a) ? a.map((x, i) => x + (b[i] - x) * u) : a + (b - a) * u);
    // The index of the last key at or before `time`, by bisection: -1 before the first key.
    const indexAt = (time) => {
        let lo = 0, hi = ks.length - 1, found = -1;
        while (lo <= hi) {
            const mid = (lo + hi) >> 1;
            if (ks[mid].t <= time) { found = mid; lo = mid + 1; } else hi = mid - 1;
        }
        return found;
    };
    return {
        start: ks[0].t,
        end: ks[ks.length - 1].t,
        at(time) {
            const i = indexAt(time);
            if (i < 0) return ks[0].v;
            if (i >= ks.length - 1) return ks[ks.length - 1].v;
            const a = ks[i], b = ks[i + 1];
            const u = (time - a.t) / (b.t - a.t);
            return lerp(a.v, b.v, EASE[b.ease](u));
        },
    };
}

// A timeline plays named tracks together. duration: its length in seconds. loop: how many passes it plays (Infinity
// is allowed). yoyo: every second pass plays backwards. A track added with an offset starts that many seconds late.
function timeline({ duration, loop = 1, yoyo = false }) {
    if (!(duration > 0)) throw new RangeError('duration must be above 0');
    const tracks = [];
    const marks = [];   // { name, time }, on the timeline's own time (0..duration)
    // The timeline's own time (0..duration) for a time since the start, counting the passes and the yoyo.
    const local = (time) => {
        if (time <= 0) return 0;
        if (time >= duration * loop) {
            // After the last pass it rests where that pass ended: a forward pass ends at `duration`, a backward one at 0.
            return yoyo && loop % 2 === 0 ? 0 : duration;
        }
        const pass = Math.floor(time / duration);
        const t = time - pass * duration;
        return yoyo && pass % 2 === 1 ? duration - t : t;
    };
    return {
        duration,
        add(name, tr, { offset = 0 } = {}) { tracks.push({ name, tr, offset }); return this; },
        mark(name, time) { marks.push({ name, time }); marks.sort((a, b) => a.time - b.time); return this; },
        // Every track's value at a time since the start.
        at(time) {
            const t = local(time);
            const out = {};
            for (const { name, tr, offset } of tracks) out[name] = tr.at(t - offset);
            return out;
        },
        // The names of the marks passed between two times since the start (`from` excluded, `to` included), in the
        // order they are passed.
        passed(from, to) {
            const out = [];
            if (!(to > from)) return out;
            const first = Math.floor(Math.max(0, from) / duration), last = Math.floor(Math.min(to, duration * loop) / duration);
            for (let pass = first; pass <= last && pass < loop; pass++) {
                const back = yoyo && pass % 2 === 1;
                for (const m of back ? [...marks].reverse() : marks) {
                    const when = pass * duration + (back ? duration - m.time : m.time);
                    if (when > from && when <= to) out.push(m.name);
                }
            }
            return out;
        },
    };
}

module.exports = { EASE, track, timeline };
