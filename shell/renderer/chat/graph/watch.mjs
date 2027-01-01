// @ts-check
// What a Watch box saw, as names, boxes and points (docs/plans/COMPUTER_SENSES_PLAN.md). PURE: no camera, no model, no
// clock. sandbox/eye.js gives bare numbers; here they become the shape of graph/found.mjs, with points added:
//
//   { job: 'hands', count: 1, found: [{ what: 'hand', side: 'left', x, y, w, h, points: { index_finger_tip: { x, y }, … } }] }
//
// Every number is a part of the picture, 0 to 1. The points carry MediaPipe's own names, in small letters: its
// documentation, and any model that writes code, already knows them. "left" is the person's own left, in a mirror too. A
// hand's `side` is the model's guess: the first pictures of a hand can say the other one.

import { round4, drawFound } from './found.mjs';

/** @typedef {import('./found.mjs').Found & {side?: string, points?: Record<string, {x: number, y: number}>, dots?: number[][], turn?: number, nod?: number, swing?: number, cm?: {x: number, y: number, away: number}}} Seen */

export const WATCH_JOBS = Object.freeze(['hands', 'body', 'face', 'objects', 'tags', 'picture']);
/** What a tag's or a picture's own corners are called, in eye.js's order. */
const CORNERS = ['top_left', 'top_right', 'bottom_right', 'bottom_left'];

const BODY = 'nose left_eye_inner left_eye left_eye_outer right_eye_inner right_eye right_eye_outer left_ear right_ear mouth_left mouth_right left_shoulder right_shoulder left_elbow right_elbow left_wrist right_wrist left_pinky right_pinky left_index right_index left_thumb right_thumb left_hip right_hip left_knee right_knee left_ankle right_ankle left_heel right_heel left_foot_index right_foot_index'.split(' ');
const HAND = 'wrist thumb_cmc thumb_mcp thumb_ip thumb_tip index_finger_mcp index_finger_pip index_finger_dip index_finger_tip middle_finger_mcp middle_finger_pip middle_finger_dip middle_finger_tip ring_finger_mcp ring_finger_pip ring_finger_dip ring_finger_tip pinky_mcp pinky_pip pinky_dip pinky_tip'.split(' ');
/** Nine of the face's 478 points have a name a person can use. The mesh itself goes to the Live sketch only (`dots`). */
const FACE = { nose_tip: 1, forehead: 10, chin: 152, left_eye: 473, right_eye: 468, mouth_top: 13, mouth_bottom: 14, mouth_left: 291, mouth_right: 61 };
/** What each job finds, and which of its points have a name. @type {Record<string, {what: string, names: [string, number][]}>} */
const POINTS = {
  body: { what: 'person', names: BODY.map((n, i) => [n, i]) },
  hands: { what: 'hand', names: HAND.map((n, i) => [n, i]) },
  face: { what: 'face', names: Object.entries(FACE) },
};
/** Bones, as pairs of point numbers: only for the drawing on the box. */
const pairs = (/** @type {string} */ s) => s.split(' ').map((p) => p.split('-').map(Number));
const BONES = {
  body: pairs('11-12 11-13 13-15 12-14 14-16 11-23 12-24 23-24 23-25 25-27 24-26 26-28 27-31 28-32'),
  hands: pairs('0-1 1-2 2-3 3-4 0-5 5-6 6-7 7-8 5-9 9-10 10-11 11-12 9-13 13-14 14-15 15-16 13-17 0-17 17-18 18-19 19-20'),
};
/** The 80 everyday things of the COCO set, in the model's order. */
export const THINGS = Object.freeze('person,bicycle,car,motorcycle,airplane,bus,train,truck,boat,traffic light,fire hydrant,stop sign,parking meter,bench,bird,cat,dog,horse,sheep,cow,elephant,bear,zebra,giraffe,backpack,umbrella,handbag,tie,suitcase,frisbee,skis,snowboard,sports ball,kite,baseball bat,baseball glove,skateboard,surfboard,tennis racket,bottle,wine glass,cup,fork,knife,spoon,bowl,banana,apple,sandwich,orange,broccoli,carrot,hot dog,pizza,donut,cake,chair,couch,potted plant,bed,dining table,toilet,tv,laptop,mouse,remote,keyboard,cell phone,microwave,oven,toaster,sink,refrigerator,book,clock,vase,scissors,teddy bear,hair drier,toothbrush'.split(','));

/**
 * The eye's bare answer, named. A point outside the picture, or a body's point the model does not see, has no name in
 * the answer: a sketch tests for it rather than follow a guess.
 * @param {string} job @param {any} seen eye.js's `seen` @param {{mirror?: boolean, size?: number}} [o] `mirror`: as in a mirror;
 *   `size`: a printed tag's black square, in cm
 * @returns {Seen[]}
 */
export function namedOf(job, seen, o = {}) {
  const flip = (/** @type {number} */ x) => (o.mirror ? 1 - x : x);
  const boxed = (/** @type {number} */ l, /** @type {number} */ t, /** @type {number} */ r, /** @type {number} */ b) => {
    const [x1, x2] = [flip(l), flip(r)].sort((p, q) => p - q).map((n) => Math.min(1, Math.max(0, n)));
    const [y1, y2] = [t, b].map((n) => Math.min(1, Math.max(0, n)));
    return { x: round4(x1), y: round4(y1), w: round4(x2 - x1), h: round4(y2 - y1) };
  };
  const list = Array.isArray(seen) ? seen : [];
  if (job === 'objects') return list.map((f) => /** @type {any} */ ({ what: THINGS[f.c] || 'thing', ...boxed(f.box[0], f.box[1], f.box[2], f.box[3]), score: f.score, colours: f.colours }));
  if (job === 'tags' || job === 'picture') return list.map((f) => {
    const xs = f.corners.map((/** @type {number[]} */ p) => p[0]), ys = f.corners.map((/** @type {number[]} */ p) => p[1]);
    return /** @type {any} */ ({
      ...(job === 'tags' ? { what: 'tag', number: f.id } : { what: 'picture' }),
      ...boxed(Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)),
      points: Object.fromEntries(CORNERS.map((name, i) => [name, { x: round4(flip(xs[i])), y: round4(ys[i]) }])),
      ...anglesOf(f.R, !!o.mirror),
      ...(job === 'tags' ? { cm: { x: round1(f.t[0] * (o.size || 5) * (o.mirror ? -1 : 1)), y: round1(f.t[1] * (o.size || 5)), away: round1(f.t[2] * (o.size || 5)) } } : {}),
    });
  });
  const kind = POINTS[job];
  if (!kind) return [];
  return list.map((f) => {
    const inside = (/** @type {any} */ p) => p && p[0] >= 0 && p[0] <= 1 && p[1] >= 0 && p[1] <= 1 && (p[2] === undefined || p[2] >= 0.5);
    const kept = f.points.filter(inside);
    const xs = kept.map((/** @type {any} */ p) => p[0]), ys = kept.map((/** @type {any} */ p) => p[1]);
    /** @type {Record<string, {x: number, y: number}>} */ const points = {};
    for (const [name, i] of kind.names) if (inside(f.points[i])) points[name] = { x: round4(flip(f.points[i][0])), y: round4(f.points[i][1]) };
    return {
      what: kind.what,
      ...(f.side ? { side: String(f.side).toLowerCase() } : {}),
      ...(kept.length ? boxed(Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)) : { x: 0, y: 0, w: 0, h: 0 }),
      points,
      dots: f.points.map((/** @type {any} */ p) => (inside(p) ? [round4(flip(p[0])), p[1]] : null)),
    };
  }).filter((f) => f.w > 0 && f.h > 0);
}

const round1 = (/** @type {number} */ n) => Math.round(n * 10) / 10 + 0;      // + 0: never "-0"
/**
 * How a flat thing is turned, in degrees, 0 0 0 when it is upright and faces the camera: `turn` on itself, as the hands of
 * a clock go; `nod`, its top away from the camera; `swing`, its right side away. In three.js, with the camera at 0 0 0:
 * rotation.set(-nod, swing, -turn, 'YXZ'), in radians.
 * @param {number[]} R eye.js's eyePose: x right, y down, z away @param {boolean} mirror */
export function anglesOf(R, mirror) {
  // The same turn with y up and z towards the camera, as three.js has it; in a mirror, what goes left goes right.
  const s = mirror ? -1 : 1, deg = 180 / Math.PI, m = [R[0], R[1] * s, R[2] * s, -R[3] * s, -R[4], -R[5], -R[6] * s, -R[7], -R[8]];
  const nod = Math.asin(Math.max(-1, Math.min(1, m[5])));
  return { turn: round1(-Math.atan2(m[3], m[4]) * deg), nod: round1(nod * deg), swing: round1(Math.atan2(m[2], m[8]) * deg) };
}

/** What goes into the graph: everything but the face's mesh and what the tracker compares. @param {string} job @param {Seen[]} list */
export const valueOfSeen = (job, list) => ({
  job, count: list.length, found: list.map(({ what, side, number, x, y, w, h, points, turn, nod, swing, cm }) => ({
    what, ...(side ? { side } : {}), ...(number !== undefined ? { number } : {}), x, y, w, h, ...(points ? { points } : {}),
    ...(turn !== undefined ? { turn, nod, swing } : {}), ...(cm ? { cm } : {}),
  })),
});

/** What a ▶ Live sketch hears many times a second, by `lol.on('watch', …)`: the same, with every point in `dots` (null where
 * one is not seen) and the picture's shape. @param {string} job @param {Seen[]} list @param {{width: number, height: number}} size */
export const eventOfSeen = (job, list, size) => ({
  type: 'watch', job, count: list.length, width: size.width, height: size.height,
  found: valueOfSeen(job, list).found.map((f, i) => (list[i].dots ? { ...f, dots: list[i].dots } : f)),
});

/** Draws what was seen over the picture already painted on `g`. @param {any} g @param {number} w @param {number} h
 * @param {string} job @param {Seen[]} list @param {{line: string, ink: string}} colours */
export function drawSeen(g, w, h, job, list, colours) {
  if (job === 'objects') { drawFound(g, w, h, list, colours); return; }
  const thick = Math.max(2, w / 200);
  if (job === 'tags' || job === 'picture') {
    const size = Math.max(11, Math.round(Math.max(w, h) / 30));
    g.save();
    g.lineJoin = 'round';
    g.font = `600 ${size}px sans-serif`;
    g.textBaseline = 'top';
    for (const f of list) {
      const c = CORNERS.map((name) => { const p = /** @type {any} */ (f.points)[name]; return [p.x * w, p.y * h]; }), mid = [0, 1].map((i) => c.reduce((a, p) => a + p[i], 0) / 4);
      // Its edge, and a line from its middle through its top: where "up" is.
      for (const [colour, width] of /** @type {[string, number][]} */ ([[colours.ink, thick * 2], [colours.line, thick]])) {
        g.strokeStyle = colour;
        g.lineWidth = width;
        g.beginPath();
        c.forEach((p, i) => (i ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1])));
        g.closePath();
        g.moveTo(mid[0], mid[1]);
        g.lineTo((c[0][0] + c[1][0]) / 2 * 1.3 - mid[0] * 0.3, (c[0][1] + c[1][1]) / 2 * 1.3 - mid[1] * 0.3);
        g.stroke();
      }
      const name = f.cm ? `${f.what} ${f.number} · ${Math.round(f.cm.away)} cm` : f.what, wide = g.measureText(name).width + size * 0.6, x = Math.max(0, Math.min(f.x * w, w - wide)), y = Math.min(h - size * 1.4, (f.y + f.h) * h + thick * 2);
      g.fillStyle = colours.line;
      g.fillRect(x, y, wide, size * 1.4);
      g.fillStyle = colours.ink;
      g.fillText(name, x + size * 0.3, y + size * 0.2);
    }
    g.restore();
    return;
  }
  const at = (/** @type {number[]} */ p) => /** @type {[number, number]} */ ([p[0] * w, p[1] * h]);
  g.save();
  g.lineCap = 'round';
  for (const f of list) {
    const dots = f.dots || [];
    // Twice: a light line under the coloured one, so it shows on any picture.
    for (const [colour, width] of /** @type {[string, number][]} */ ([[colours.ink, thick * 2], [colours.line, thick]])) {
      g.strokeStyle = colour;
      g.fillStyle = colour;
      g.lineWidth = width;
      g.beginPath();
      for (const [a, b] of (/** @type {any} */ (BONES))[job] || []) if (dots[a] && dots[b]) { g.moveTo(...at(dots[a])); g.lineTo(...at(dots[b])); }
      g.stroke();
      const size = job === 'face' ? width / 2.5 : width;
      for (const p of dots) if (p) { const [x, y] = at(p); g.beginPath(); g.arc(x, y, size, 0, 7); g.fill(); }
    }
  }
  g.restore();
}
