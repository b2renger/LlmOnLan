// figure.mjs <out folder> [only]: a person made of soft capsules, drawn by plain arithmetic (sphere tracing): no window, no card,
// no photograph. Six poses of the game x two builds x two ways of being about 10 degrees off. PNG, 640 x 480.
import fs from 'node:fs'; import path from 'node:path'; import zlib from 'node:zlib'; import { pathToFileURL } from 'node:url';
const W = 640, H = 480; const rad = (a) => a * Math.PI / 180;
/** Ten degrees off, never the same way on two limbs in a row. */
const OFF = { a: [-10, 8, 10, -8, -8, 8], b: [9, -10, -9, 10, 8, -9] };
const BUILDS = {
  slim: { sh: 0.165, hip: 0.085, arm: 0.8, leg: 0.82, belly: 0.82, top: [176, 120, 40], low: [52, 60, 84], skin: [205, 158, 128], hair: [58, 40, 30], long: false },
  broad: { sh: 0.215, hip: 0.115, arm: 1.3, leg: 1.22, belly: 1.3, top: [70, 104, 92], low: [60, 54, 50], skin: [150, 105, 78], hair: [24, 20, 20], long: true },
};
export function body(build, limbs) {
  const B = BUILDS[build], P = [];      // [ax,ay,az, bx,by,bz, ra, rb, colour, flat]
  const cap = (a, b, ra, rb, c) => P.push([...a, ...b, ra, rb, c]);
  const dir = (side, a, long, z = 0) => [side * Math.sin(rad(a)) * long, -Math.cos(rad(a)) * long, z];
  const add = (p, q) => [p[0] + q[0], p[1] + q[1], p[2] + q[2]];
  const mix = (p, q, t) => p.map((v, i) => v + (q[i] - v) * t);
  // the trunk: shoulders, chest, waist, hips
  cap([-B.sh * 0.72, 1.40, 0], [B.sh * 0.72, 1.40, 0], 0.062, 0.062, B.top);
  for (const s of [-1, 1]) { cap([s * B.sh * 0.5, 1.34, 0.01], [s * B.hip * 0.72, 1.06, 0], 0.085 * B.belly, 0.082 * B.belly, B.top); cap([s * B.hip * 0.7, 1.02, 0], [s * B.hip * 0.8, 0.93, 0], 0.09 * B.belly, 0.088 * B.belly, B.low); }
  cap([0, 1.32, 0.02], [0, 1.09, 0.02], 0.09 * B.belly, 0.085 * B.belly, B.top); cap([-B.hip * 0.5, 0.985, 0.012], [B.hip * 0.5, 0.985, 0.012], 0.088 * B.belly, 0.088 * B.belly, B.low);
  // the neck and the head
  cap([0, 1.42, -0.005], [0, 1.54, 0.01], 0.052, 0.048, B.skin);
  cap([0, 1.60, 0.02], [0, 1.685, 0.01], 0.066, 0.083, B.skin);
  cap([0, 1.655, -0.03], [0, 1.72, -0.012], 0.084, 0.082, B.hair);
  cap([0, 1.635, 0.095], [0, 1.655, 0.088], 0.012, 0.008, B.skin);
  for (const s of [-1, 1]) {
    cap([s * 0.083, 1.63, 0], [s * 0.085, 1.66, 0], 0.014, 0.015, B.skin);
    cap([s * 0.031, 1.667, 0.082], [s * 0.032, 1.667, 0.082], 0.0125, 0.0125, [235, 232, 226]);
    cap([s * 0.031, 1.667, 0.0925], [s * 0.031, 1.667, 0.0925], 0.0068, 0.0068, [30, 22, 20]);
    cap([s * 0.018, 1.69, 0.088], [s * 0.045, 1.691, 0.08], 0.0048, 0.0042, B.hair);
  }
  cap([-0.02, 1.598, 0.083], [0.02, 1.598, 0.083], 0.0058, 0.0058, [150, 72, 66]);
  // the limbs: the person's left (limbs 0, 1, 4) is at the right of an ordinary camera's picture
  for (const [side, i, leg] of [[1, 0, 4], [-1, 2, 5]]) {
    const up = Math.max(0, Math.min(1, (limbs[i] - 60) / 120));      // a raised arm lifts its shoulder
    const s0 = [side * (B.sh - 0.02 * up), 1.395 + 0.045 * up, 0];
    const elbow = add(s0, dir(side, limbs[i], 0.285, 0.015)), wrist = add(elbow, dir(side, limbs[i + 1], 0.25, 0.03)), tip = add(wrist, dir(side, limbs[i + 1], 0.10, 0.005));
    const r = B.arm, sleeve = mix(s0, elbow, B.long ? 1 : 0.55);
    cap([side * B.sh * 0.7, 1.385, 0], s0, 0.06, 0.05 * r, B.top);
    cap(s0, sleeve, 0.052 * r, 0.047 * r, B.top);
    if (!B.long) cap(sleeve, elbow, 0.04 * r, 0.036 * r, B.skin);
    cap(elbow, B.long ? mix(elbow, wrist, 0.9) : wrist, (B.long ? 0.042 : 0.036) * r, (B.long ? 0.032 : 0.025) * r, B.long ? B.top : B.skin);
    const palm = mix(wrist, tip, 0.45); cap(wrist, palm, 0.024, 0.033, B.skin);
    const across = [Math.cos(rad(limbs[i + 1])) * side, Math.sin(rad(limbs[i + 1])), 0];
    for (const k of [-1.5, -0.5, 0.5, 1.5]) cap(add(palm, across.map((v) => v * 0.014 * k)), add(add(tip, dir(side, limbs[i + 1], 0.05)), across.map((v) => v * 0.02 * k)), 0.011, 0.008, B.skin);
    cap(palm, add(palm, [across[0] * -0.055 + dir(side, limbs[i + 1], 0.03)[0], across[1] * -0.055 + dir(side, limbs[i + 1], 0.03)[1], 0.01]), 0.013, 0.01, B.skin);
    const h0 = [side * B.hip, 0.93, 0], knee = add(h0, dir(side, limbs[leg], 0.43, 0.02)), ankle = add(knee, dir(side, limbs[leg], 0.42, -0.02)), q = B.leg;
    cap(h0, knee, 0.085 * q, 0.056 * q, B.low); cap(knee, ankle, 0.055 * q, 0.04 * q, B.low);
    cap(add(ankle, [0, -0.045, -0.03]), add(ankle, [side * 0.02, -0.055, 0.13]), 0.038, 0.033, [34, 32, 34]);
  }
  const low = Math.min(...P.map((q) => Math.min(q[1] - q[6], q[4] - q[7]))); for (const q of P) { q[1] -= low; q[4] -= low; }      // the lower foot is on the floor
  return P;
}
export function draw(P) {
  const n = P.length, D = P.map((p) => { const b = [p[3] - p[0], p[4] - p[1], p[5] - p[2]]; return [...b, 1 / Math.max(1e-9, b[0] ** 2 + b[1] ** 2 + b[2] ** 2)]; });
  let who = 0;
  const dist = (x, y, z) => {      // a soft union, so that a shoulder runs into an arm
    let d = 9, near = 9;
    for (let i = 0; i < n; i++) {
      const p = P[i], b = D[i], px = x - p[0], py = y - p[1], pz = z - p[2];
      let t = (px * b[0] + py * b[1] + pz * b[2]) * b[3]; t = t < 0 ? 0 : t > 1 ? 1 : t;
      const ex = px - t * b[0], ey = py - t * b[1], ez = pz - t * b[2], e = Math.sqrt(ex * ex + ey * ey + ez * ez) - (p[6] + (p[7] - p[6]) * t);
      if (e < near) { near = e; who = i; }
      const k = p[6] > 0.03 ? 0.022 : 0.004, h = Math.max(0, k - Math.abs(d - e)) / k; d = Math.min(d, e) - h * h * k * 0.25;
    }
    return d;
  };
  const eye = [0, 1.14, 3.95], L = [-0.48, 0.66, 0.58], out = Buffer.alloc(W * H * 3), f = 1.42;
  let seed = 7; const noise = () => { seed = (seed * 1103515245 + 12345) & 0x7fffffff; return seed / 0x7fffffff - 0.5; };
  for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) {
    const sum = [0, 0, 0];
    for (const [ox, oy] of [[0.25, 0.25], [0.75, 0.75]]) {
      const u = (i + ox - W / 2) / H, v = (H / 2 - j - oy) / H, l = Math.hypot(u, v, f), dx = u / l, dy = v / l, dz = -f / l;
      let t = 3.2, hit = -1;
      for (let s = 0; s < 70 && t < 4.8; s++) { const d = dist(eye[0] + dx * t, eye[1] + dy * t, eye[2] + dz * t); if (d < 0.0012) { hit = who; break; } t += d * 0.9; }
      let c;
      if (hit >= 0) {
        const x = eye[0] + dx * t, y = eye[1] + dy * t, z = eye[2] + dz * t, e = 0.0015, d0 = dist(x, y, z);
        let nx = dist(x + e, y, z) - d0, ny = dist(x, y + e, z) - d0, nz = dist(x, y, z + e) - d0; const m = Math.hypot(nx, ny, nz); nx /= m; ny /= m; nz /= m;
        let sh = 1; for (let s = 0.03; s < 0.5;) { const d = dist(x + L[0] * s, y + L[1] * s, z + L[2] * s); sh = Math.min(sh, 9 * d / s); if (d < 0.002) { sh = 0; break; } s += Math.max(0.012, d); }
        const lit = Math.max(0, nx * L[0] + ny * L[1] + nz * L[2]) * Math.max(0, sh), sky = 0.5 + 0.5 * ny, fill = Math.max(0, nx * 0.7 + nz * 0.5);
        const k = 0.34 + 0.16 * sky + 0.16 * fill + 0.72 * lit; c = P[hit][8].map((q) => q * k);
      } else {
        const floor = eye[1] + dy * (-eye[1] / dy);      // y = 0
        const tf = dy < 0 ? -eye[1] / dy : 99, zf = eye[2] + dz * tf, xf = dx * tf;
        if (floor < 1e-6 && zf > -0.9 && tf < 9) { const far = Math.hypot((xf - 0.12) / 0.5, (zf + 0.05) / 0.28); const k = 1 - 0.42 * Math.exp(-far * far); c = [150 * k, 132 * k, 112 * k]; }
        else { const k = 1 - 0.16 * Math.hypot(u, v) - 0.05 * u; c = [196 * k, 196 * k, 188 * k]; }
      }
      for (let q = 0; q < 3; q++) sum[q] += c[q] / 2;
    }
    for (let q = 0; q < 3; q++) out[(j * W + i) * 3 + q] = Math.max(0, Math.min(255, sum[q] + noise() * 5));
  }
  return out;
}
export function png(rgb) {
  const crcT = Array.from({ length: 256 }, (_, k) => { let c = k; for (let b = 0; b < 8; b++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; return c >>> 0; });
  const crc = (b) => { let c = 0xffffffff; for (const x of b) c = crcT[(c ^ x) & 255] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; };
  const chunk = (t, d) => { const b = Buffer.concat([Buffer.from(t), d]), l = Buffer.alloc(4), e = Buffer.alloc(4); l.writeUInt32BE(d.length); e.writeUInt32BE(crc(b)); return Buffer.concat([l, b, e]); };
  const raw = Buffer.alloc(H * (W * 3 + 1)); for (let j = 0; j < H; j++) rgb.copy(raw, j * (W * 3 + 1) + 1, j * W * 3, (j + 1) * W * 3);
  const head = Buffer.alloc(13); head.writeUInt32BE(W, 0); head.writeUInt32BE(H, 4); head[8] = 8; head[9] = 2;
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', head), chunk('IDAT', zlib.deflateSync(raw)), chunk('IEND', Buffer.alloc(0))]);
}
const [, , outDir, tpl, only] = process.argv;
const { default: T } = await import(pathToFileURL(tpl).href);
const { POSES } = new Function('lol', `${T.doc.parts.find((p) => p.id === 'g_game').settings.source}\nreturn { POSES };`)({ on() {} });
fs.mkdirSync(outDir, { recursive: true });
for (const [i, p] of POSES.entries()) for (const build of Object.keys(BUILDS)) for (const off of Object.keys(OFF)) {
  const name = `${i}-${build}-${off}`; if (only && !new RegExp(only).test(name)) continue;
  const limbs = [...p.limbs, 4, 4].slice(0, 6).map((a, k) => (k > 3 && p.limbs.length < 5 ? a : a + OFF[off][k])); const t0 = Date.now();
  fs.writeFileSync(path.join(outDir, `${name}.png`), png(draw(body(build, limbs)))); fs.writeFileSync(path.join(outDir, `${name}.json`), JSON.stringify({ pose: p.name, build, off, limbs }));
  console.log(name, p.name, limbs.join(','), `${Date.now() - t0} ms`);
}
