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

/** @typedef {import('./found.mjs').Found & {side?: string, points?: Record<string, {x: number, y: number}>, dots?: number[][]}} Seen */

export const WATCH_JOBS = Object.freeze(['hands', 'body', 'face', 'objects']);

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
 * @param {string} job @param {any} seen eye.js's `seen` @param {{mirror?: boolean}} [o] `mirror`: as in a mirror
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

/** What goes into the graph: everything but the face's mesh and what the tracker compares. @param {string} job @param {Seen[]} list */
export const valueOfSeen = (job, list) => ({
  job, count: list.length, found: list.map(({ what, side, number, x, y, w, h, points }) => ({ what, ...(side ? { side } : {}), ...(number ? { number } : {}), x, y, w, h, ...(points ? { points } : {}) })),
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
