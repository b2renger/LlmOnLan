// G-code for the pen plotter: nearest end first, the pen kept down across polylines that touch.
const fmt = (v) => String(+(+v).toFixed(3));

function toGcode(polylines, options) {
    const { bed, feed, travel, penUp, penDown } = options;
    const left = polylines.filter((p) => Array.isArray(p) && p.length >= 2);
    for (const p of left) for (const [x, y] of p) if (!(x >= 0 && x <= bed.width && y >= 0 && y <= bed.height)) throw new RangeError(`the point ${x},${y} is outside the bed`);
    const out = ['G21', 'G90', penUp];
    let px = 0, py = 0, down = false;
    while (left.length) {
        let best = -1, bestD = Infinity, rev = false;
        left.forEach((p, i) => {
            const a = p[0], b = p[p.length - 1];
            const da = Math.hypot(a[0] - px, a[1] - py), db = Math.hypot(b[0] - px, b[1] - py);
            if (da < bestD) { best = i; bestD = da; rev = false; }
            if (db < bestD) { best = i; bestD = db; rev = true; }
        });
        const p = left.splice(best, 1)[0];
        const pts = rev ? [...p].reverse() : p;
        if (!(down && bestD < 0.001)) {
            if (down) out.push(penUp);
            out.push(`G0 X${fmt(pts[0][0])} Y${fmt(pts[0][1])} F${fmt(travel)}`, penDown);
            down = true;
        }
        for (const [x, y] of pts.slice(1)) out.push(`G1 X${fmt(x)} Y${fmt(y)} F${fmt(feed)}`);
        [px, py] = pts[pts.length - 1];
    }
    if (down) out.push(penUp);
    out.push(`G0 X0 Y0 F${fmt(travel)}`);
    return out.join('\n');
}

module.exports = { toGcode };
