// The exact bounding box of an SVG path: lines by their ends, curves by the roots of their derivatives, arcs by the
// angles where the ellipse is horizontal or vertical.
function parse(d) {
    const segs = [];
    const n = d.length;
    let i = 0, cmd = null;
    let cx = 0, cy = 0, sx = 0, sy = 0;        // the current point, the subpath's start
    let lcx = null, lcy = null, lqx = null, lqy = null;   // the last cubic and quadratic control points
    const ws = () => { while (i < n && /[\s,]/.test(d[i])) i++; };
    const num = () => {
        ws();
        const m = /^[+-]?(?:\d+\.?\d*|\.\d+)(?:[eE][+-]?\d+)?/.exec(d.slice(i, i + 40));
        if (!m) throw new SyntaxError('a number was expected at ' + i);
        i += m[0].length;
        return parseFloat(m[0]);
    };
    const flag = () => {
        ws();
        const c = d[i];
        if (c !== '0' && c !== '1') throw new SyntaxError('an arc flag was expected at ' + i);
        i++;
        return c === '1';
    };
    for (;;) {
        ws();
        if (i >= n) break;
        if (/[a-zA-Z]/.test(d[i])) cmd = d[i++];
        else if (cmd === null || cmd === 'Z' || cmd === 'z') throw new SyntaxError('a command was expected at ' + i);
        else if (cmd === 'M') cmd = 'L';
        else if (cmd === 'm') cmd = 'l';
        const rel = cmd === cmd.toLowerCase();
        const ox = rel ? cx : 0, oy = rel ? cy : 0;
        const up = cmd.toUpperCase();
        let keepC = false, keepQ = false;
        if (up === 'Z') {
            segs.push({ t: 'L', p: [cx, cy, sx, sy] });
            cx = sx; cy = sy;
        } else if (up === 'M') {
            cx = ox + num(); cy = oy + num();
            sx = cx; sy = cy;
        } else if (up === 'L') {
            const x = ox + num(), y = oy + num();
            segs.push({ t: 'L', p: [cx, cy, x, y] });
            cx = x; cy = y;
        } else if (up === 'H') {
            const x = ox + num();
            segs.push({ t: 'L', p: [cx, cy, x, cy] });
            cx = x;
        } else if (up === 'V') {
            const y = oy + num();
            segs.push({ t: 'L', p: [cx, cy, cx, y] });
            cy = y;
        } else if (up === 'C' || up === 'S') {
            let x1, y1;
            if (up === 'C') { x1 = ox + num(); y1 = oy + num(); } else if (lcx === null) { x1 = cx; y1 = cy; } else { x1 = 2 * cx - lcx; y1 = 2 * cy - lcy; }
            const x2 = ox + num(), y2 = oy + num(), x = ox + num(), y = oy + num();
            segs.push({ t: 'C', p: [cx, cy, x1, y1, x2, y2, x, y] });
            lcx = x2; lcy = y2; keepC = true;
            cx = x; cy = y;
        } else if (up === 'Q' || up === 'T') {
            let x1, y1;
            if (up === 'Q') { x1 = ox + num(); y1 = oy + num(); } else if (lqx === null) { x1 = cx; y1 = cy; } else { x1 = 2 * cx - lqx; y1 = 2 * cy - lqy; }
            const x = ox + num(), y = oy + num();
            segs.push({ t: 'Q', p: [cx, cy, x1, y1, x, y] });
            lqx = x1; lqy = y1; keepQ = true;
            cx = x; cy = y;
        } else if (up === 'A') {
            const rx = num(), ry = num(), rot = num(), fa = flag(), fs = flag(), x = ox + num(), y = oy + num();
            segs.push({ t: 'A', p: [cx, cy, rx, ry, rot, fa, fs, x, y] });
            cx = x; cy = y;
        } else throw new SyntaxError('unknown command ' + cmd);
        if (!keepC) { lcx = null; lcy = null; }
        if (!keepQ) { lqx = null; lqy = null; }
    }
    return segs;
}

// An arc from its ends to its centre (SVG 1.1, appendix F.6.5). Null when it is a straight line or nothing.
function arcCentre(x1, y1, rx, ry, rotDeg, fa, fs, x2, y2) {
    if (x1 === x2 && y1 === y2) return { none: true };
    rx = Math.abs(rx); ry = Math.abs(ry);
    if (rx === 0 || ry === 0) return null;
    const phi = rotDeg * Math.PI / 180, cos = Math.cos(phi), sin = Math.sin(phi);
    const dx = (x1 - x2) / 2, dy = (y1 - y2) / 2;
    const xp = cos * dx + sin * dy, yp = -sin * dx + cos * dy;
    const lam = (xp * xp) / (rx * rx) + (yp * yp) / (ry * ry);
    if (lam > 1) { const s = Math.sqrt(lam); rx *= s; ry *= s; }
    const num = rx * rx * ry * ry - rx * rx * yp * yp - ry * ry * xp * xp;
    const den = rx * rx * yp * yp + ry * ry * xp * xp;
    const co = (fa !== fs ? 1 : -1) * Math.sqrt(Math.max(0, num / den));
    const cxp = co * rx * yp / ry, cyp = -co * ry * xp / rx;
    const cx = cos * cxp - sin * cyp + (x1 + x2) / 2, cy = sin * cxp + cos * cyp + (y1 + y2) / 2;
    const ang = (ux, uy, vx, vy) => Math.atan2(ux * vy - uy * vx, ux * vx + uy * vy);
    const t1 = ang(1, 0, (xp - cxp) / rx, (yp - cyp) / ry);
    let dt = ang((xp - cxp) / rx, (yp - cyp) / ry, (-xp - cxp) / rx, (-yp - cyp) / ry);
    if (!fs && dt > 0) dt -= 2 * Math.PI;
    if (fs && dt < 0) dt += 2 * Math.PI;
    return { cx, cy, rx, ry, cos, sin, t1, dt };
}

function pathBounds(d) {
    const segs = parse(String(d));
    let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
    const add = (x, y) => { if (x < minX) minX = x; if (x > maxX) maxX = x; if (y < minY) minY = y; if (y > maxY) maxY = y; };
    for (const s of segs) {
        const p = s.p;
        if (s.t === 'L') { add(p[0], p[1]); add(p[2], p[3]); }
        else if (s.t === 'Q') {
            add(p[0], p[1]); add(p[4], p[5]);
            for (const k of [0, 1]) {
                const den = p[k] - 2 * p[2 + k] + p[4 + k];
                if (den !== 0) {
                    const t = (p[k] - p[2 + k]) / den;
                    if (t > 0 && t < 1) { const u = 1 - t; add(u * u * p[0] + 2 * u * t * p[2] + t * t * p[4], u * u * p[1] + 2 * u * t * p[3] + t * t * p[5]); }
                }
            }
        } else if (s.t === 'C') {
            add(p[0], p[1]); add(p[6], p[7]);
            const at = (t) => { const u = 1 - t; add(u * u * u * p[0] + 3 * u * u * t * p[2] + 3 * u * t * t * p[4] + t * t * t * p[6], u * u * u * p[1] + 3 * u * u * t * p[3] + 3 * u * t * t * p[5] + t * t * t * p[7]); };
            for (const k of [0, 1]) {
                const a = -p[k] + 3 * p[2 + k] - 3 * p[4 + k] + p[6 + k], b = 2 * (p[k] - 2 * p[2 + k] + p[4 + k]), c = p[2 + k] - p[k];
                if (Math.abs(a) < 1e-12) { if (b !== 0) { const t = -c / b; if (t > 0 && t < 1) at(t); } }
                else {
                    const disc = b * b - 4 * a * c;
                    if (disc >= 0) for (const t of [(-b + Math.sqrt(disc)) / (2 * a), (-b - Math.sqrt(disc)) / (2 * a)]) if (t > 0 && t < 1) at(t);
                }
            }
        } else {
            const c = arcCentre(...p);
            if (c && c.none) continue;
            add(p[0], p[1]); add(p[7], p[8]);
            if (!c) continue;
            const pt = (t) => add(c.cx + c.rx * Math.cos(t) * c.cos - c.ry * Math.sin(t) * c.sin, c.cy + c.rx * Math.cos(t) * c.sin + c.ry * Math.sin(t) * c.cos);
            const lo = Math.min(c.t1, c.t1 + c.dt), hi = Math.max(c.t1, c.t1 + c.dt);
            for (const base of [Math.atan2(-c.ry * c.sin, c.rx * c.cos), Math.atan2(c.ry * c.cos, c.rx * c.sin)]) {
                for (let t = base + Math.ceil((lo - base) / Math.PI) * Math.PI; t <= hi; t += Math.PI) pt(t);
            }
        }
    }
    return minX === Infinity ? null : { minX, minY, maxX, maxY };
}

module.exports = { pathBounds };
