// TEACH_A_MODEL_PLAN step 0: the films of film.mjs, looked at by the app's own text (shell/renderer/chat/sandbox/eye.js) in plain Node, against the truth.
//   node --stack-size=4000 docs/spike/runs/teach/score.mjs <opencv.js> <films folder> <seed> [film name parts] [art folder, for the posters]
// THE RULES, written before the films of seed 2 were drawn (seed 1 is for tuning):
//   a tag counts where it is whole (its white edge in the picture too, no hand on it) and closer than 1 m; every such picture counts, the blurred ones too;
//   "the middle" is the middle half of the picture, both ways; right there is 2 cm AND 5 degrees; the angle is the whole turn between the true and the found;
//   a flip is an angle off by more than 10 degrees whose mirror about the line of sight would have been nearer; it is counted apart;
//   false is a tag said that is not in the picture, or a picture said found that is not there;
//   a poster counts where its four corners are in the picture, up to a tilt of 50 degrees; right is its four corners within 5 points of a picture 640 wide;
//   the looker is told the true angle of view, never the lens's bend.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { openCv, W, H, FOV } from './film.mjs';

const here = path.dirname(fileURLToPath(import.meta.url)), eye = new Function(`${fs.readFileSync(path.join(here, '../../../../shell/renderer/chat/sandbox/eye.js'), 'utf8')}\nreturn { eyeTags, eyePicture: typeof eyePicture === 'function' ? eyePicture : null };`)();
const [opencv, dir, seed, names = '', art = ''] = process.argv.slice(2), cv = await openCv(opencv), FOCAL = W / 2 / Math.tan(FOV * Math.PI / 360), SIZE = 5;
const turnOf = (A, B) => Math.acos(Math.max(-1, Math.min(1, (A.reduce((s, a, i) => s + a * B[i], 0) - 1) / 2))) * 180 / Math.PI;
const part = (l, p) => { const s = [...l].sort((a, b) => a - b); return s.length ? s[Math.min(s.length - 1, Math.floor(s.length * p))] : NaN; };
const N = (x, d = 1) => (Number.isNaN(x) ? '-' : x.toFixed(d)).padStart(6), P = (a, b) => (b ? (100 * a / b).toFixed(1) : '-').padStart(6);
/** The film's pictures as grey Mats, one after the other. */
function* pictures(name) {
  const film = JSON.parse(fs.readFileSync(`${dir}/${name}.json`, 'utf8')), fd = fs.openSync(`${dir}/${name}.y4m`), size = W * H * 1.5 + 6, skip = fs.fstatSync(fd).size - size * film.frames.length, grey = new cv.Mat(H, W, cv.CV_8U);
  for (const [i, f] of film.frames.entries()) { fs.readSync(fd, grey.data, 0, W * H, skip + i * size + 6); yield { ...f, grey }; }
  grey.delete(); fs.closeSync(fd);
}
const list = fs.readdirSync(dir).filter((f) => f.endsWith(`-${seed}.json`)).map((f) => f.slice(0, -5)).filter((n) => !names || names.split(',').some((x) => n.startsWith(x))).sort();
const mirrored = (R, t) => { const d = Math.hypot(...t), z = t.map((n) => -n / d), n = [R[2], R[5], R[8]], k = n[0] * z[0] + n[1] * z[1] + n[2] * z[2], o = [0, 1, 2].map((i) => 2 * k * z[i] - n[i]); return Math.acos(Math.max(-1, Math.min(1, o[0] * n[0] + o[1] * n[1] + o[2] * n[2]))) * 180 / Math.PI; };

if (!art) {
  console.log(`TAGS, ${SIZE} cm, seed ${seed}\n${'film'.padEnd(16)}  counts  read % | over 1 m: read % | under a hand: read % | false | corners, points | middle: cm p50, p95 | degrees p50, p95 | right % | flips | ms p50, p95`);
  const all = { n: 0, got: 0, mid: 0, right: 0, flips: 0, wrong: 0, pictures: 0 };
  for (const name of list) {
    const look = eye.eyeTags(cv), c = { n: 0, got: 0, far: 0, farGot: 0, hid: 0, hidGot: 0, wrong: 0, mid: 0, right: 0, flips: 0 }, px = [], cm = [], deg = [], ms = [];
    for (const { at, truth, grey } of pictures(name)) {
      const t0 = performance.now(), seen = look(grey, FOCAL, at); ms.push(performance.now() - t0); all.pictures++;
      c.wrong += seen.filter((s) => !truth.some((q) => q.kind === 'tag' && q.id === s.id)).length;
      for (const q of truth) {
        if (q.kind !== 'tag') continue; const s = seen.find((x) => x.id === q.id);
        if (q.hidden) { c.hid++; c.hidGot += s ? 1 : 0; continue; } if (!q.whole) continue;
        if (q.cm >= 100) { c.far++; c.farGot += s ? 1 : 0; continue; }
        c.n++; if (!s) continue; c.got++; px.push(...s.corners.map((p, k) => Math.hypot(p[0] - q.corners[k][0], p[1] - q.corners[k][1])));
        if ([0, 1].some((k) => Math.abs(q.corners.reduce((a, p) => a + p[k], 0) / 4 / [W, H][k] - 0.5) > 0.25)) continue;
        const off = Math.hypot(...s.t.map((v, k) => v * SIZE - q.t[k])), turn = turnOf(s.R, q.R); c.mid++;
        if (turn > 10 && Math.abs(mirrored(s.R, s.t) - turn) < turn / 2) { c.flips++; continue; } cm.push(off); deg.push(turn); if (off <= 2 && turn <= 5) c.right++;
      }
    }
    console.log(`${name.padEnd(16)} ${String(c.n).padStart(6)} ${P(c.got, c.n)}  | ${String(c.far).padStart(5)} ${P(c.farGot, c.far)}    | ${String(c.hid).padStart(5)} ${P(c.hidGot, c.hid)}        | ${String(c.wrong).padStart(4)}  | ${N(part(px, 0.5), 2)} ${N(part(px, 0.95), 2)}  | ${N(part(cm, 0.5), 2)} ${N(part(cm, 0.95), 2)}       | ${N(part(deg, 0.5))} ${N(part(deg, 0.95))}    | ${P(c.right, c.mid)}  | ${String(c.flips).padStart(3)}   | ${N(part(ms, 0.5))} ${N(part(ms, 0.95))}`);
    for (const k of ['n', 'got', 'mid', 'right', 'flips', 'wrong']) all[k] += c[k];
  }
  console.log(`ALL: read ${P(all.got, all.n)} % of ${all.n} (bar 95); in the middle ${all.mid}, right ${P(all.right, all.mid)} % (2 cm and 5 degrees), flips ${(100 * all.flips / all.mid).toFixed(2)} in 100 (bar 1); false ${all.wrong} in ${all.pictures} pictures (bar 0)`);
}

/** A poster of art.mjs as a grey Mat. */
function poster(name) { const [w, h] = JSON.parse(fs.readFileSync(path.join(art, 'art.json'), 'utf8'))[name], m = cv.matFromArray(h, w, cv.CV_8UC4, fs.readFileSync(path.join(art, `${name}.rgba`))), g = new cv.Mat(); cv.cvtColor(m, g, cv.COLOR_RGBA2GRAY); m.delete(); return g; }
if (art) {
  const WIDE = Number(process.env.WIDE || 640), tall = Math.round(WIDE * H / W), small = new cv.Mat();
  console.log(`A PICTURE, looked for at ${WIDE} points wide, seed ${seed}\n${'the film'.padEnd(18)} ${'the picture'.padEnd(9)} counts to 50 degrees: found %, right % | over 50: found % | under a hand: found % | corners, points of 640: p50, p95 | false | ms p50, p95`);
  for (const given of (process.env.GIVEN || 'busy,letters').split(',')) {
    const all = { n: 0, got: 0, right: 0, wrong: 0, pictures: 0 };
    for (const name of list) {
      const eyes = eye.eyePicture(cv, poster(given)), c = { n: 0, got: 0, right: 0, far: 0, farGot: 0, hid: 0, hidGot: 0, wrong: 0 }, px = [], ms = []; let sure = 0;
      for (const { truth, grey } of pictures(name)) {
        const t0 = performance.now(); cv.resize(grey, small, new cv.Size(WIDE, tall), 0, 0, cv.INTER_AREA); const s = eyes.look(small); ms.push(performance.now() - t0); all.pictures++;
        const q = truth.find((x) => x.kind === 'poster' && x.id === given), off = s && q ? Math.max(...s.corners.map((p, k) => Math.hypot((p[0] + 0.5) / WIDE * W - 0.5 - q.corners[k][0], (p[1] + 0.5) / WIDE * W - 0.5 - q.corners[k][1]))) * 640 / W : NaN;
        if (s && (!q || off > 40)) { c.wrong++; sure = Math.max(sure, s.sure); continue; } if (!q) continue;
        if (q.hidden) { c.hid++; c.hidGot += s ? 1 : 0; if (s) px.push(off); continue; } if (!q.corners.every(([u, v]) => u > 0 && v > 0 && u < W && v < H)) continue;
        if (q.tilt > 50) { c.far++; c.farGot += s ? 1 : 0; continue; }
        c.n++; if (!s) continue; c.got++; px.push(off); if (off <= 5) c.right++;
      }
      console.log(`${name.padEnd(18)} ${given.padEnd(9)} ${String(c.n).padStart(6)} ${P(c.got, c.n)} ${P(c.right, c.n)}           | ${String(c.far).padStart(4)} ${P(c.farGot, c.far)}  | ${String(c.hid).padStart(4)} ${P(c.hidGot, c.hid)}        | ${N(part(px, 0.5), 2)} ${N(part(px, 0.95), 2)}                     | ${String(c.wrong).padStart(4)}${sure ? ` (looks alike ${sure.toFixed(2)})` : ''}  | ${N(part(ms, 0.5))} ${N(part(ms, 0.95))}`);
      for (const k of ['n', 'got', 'right', 'wrong']) all[k] += c[k];
    }
    console.log(`ALL, ${given}: found ${P(all.got, all.n)} %, and right ${P(all.right, all.n)} % of ${all.n} (bar 90); false ${all.wrong} in ${all.pictures} pictures (bar 0)\n`);
  }
}
