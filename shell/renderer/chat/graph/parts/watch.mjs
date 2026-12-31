// @ts-check
// Watch (docs/plans/COMPUTER_SENSES_PLAN.md): the camera, looked at on this computer. A person presses ● Start; the box
// gets its model (downloaded once, by src/main/senses.ts), opens the camera, and says what it sees until ■ Stop:
//   - to whatever Preview is ▶ Live, at every picture (`lol.on('watch', …)`, the door Converse's events go through);
//   - to the boxes wired after it, about twice a second, as a value (graph/watch.mjs has the shape).
//
// CONSENT. The camera opens only on a person's press on this box's face: nothing in the graph, no run, no Trigger and no
// tool can open it (run() below hands on what is being seen, and never starts anything). It closes at ■ Stop, when the
// Computer is left, the window hidden, the graph changed, the box deleted, and at any error. The pictures go from the
// camera to a closed page of this app (graph/eye.mjs) and are dropped as soon as they are drawn: none is stored, logged or
// put in the graph. The person's side of that promise is written in docs/context/privacy.md.
//
// The loop is `watch(deps)`, with the camera, the eye and the clock passed in, so test/chat/unit/watch.test.mjs drives it
// in Node.

import { valueOf } from '../values.mjs';
import { partFail, pickerRow, setPicked, foundColours } from './common.mjs';
import { checkField } from './fields.mjs';
import { openCamera } from './capture.mjs';
import { liveFace } from './converse.mjs';
import { mayFire } from './trigger.mjs';
import { openEye, EYE_FILES } from '../eye.mjs';
import { createFollower } from '../follow.mjs';
import { WATCH_JOBS, namedOf, valueOfSeen, eventOfSeen, drawSeen } from '../watch.mjs';
import { downstream, thinksFor } from '../topo.mjs';
import { sensesDoor } from '../../projects/bridge.mjs';
import { EV } from '../../core/events.mjs';
import { t } from '../../core/i18n.mjs';
import '../../strings/parts-watch.en.mjs';

/** @typedef {import('../../core/types.mjs').PartSpec} PartSpec */
/** @typedef {import('../watch.mjs').Seen} Seen */
/** @typedef {{state: 'off'|'getting'|'starting'|'on'|'error', camera: boolean, percent: number, count: number, perSec: number, by: string, why: string, note: string}} Snap */

/** The eye is given a picture this wide: more than any of the models looks at (640 at most). */
const LOOK_WIDTH = 640;
/** Between two values for the graph, from the end of one run to the start of the next: also what lets the graph be saved
 * in between (computer/docstore.mjs waits for 500 quiet ms). */
export const FEED_MS = 600;
/** …and when a box after this one asks the farm or the web, as a Trigger would. */
export const ASK_GAP_SEC = 10;
export const ASK_PER_HOUR = 60;
/** The boxes that do, besides the ones that ask a model (`thinks`). */
const ASKS = ['classify', 'trace', 'speak', 'fetch', 'opendata'];
/** Under this many pictures a second, the box says the computer is slow at it. */
const SLOW = 8;

const JOB_KEY = { hands: 'parts.watchJobHands', body: 'parts.watchJobBody', face: 'parts.watchJobFace', objects: 'parts.watchJobObjects' };
const FILE_KEY = { E_NET: 'parts.errWatchOffline', E_GONE: 'parts.errWatchGone', E_NAME: 'parts.errWatchGone', E_SUM: 'parts.errWatchSum', E_DISK: 'parts.errWatchDisk' };
const CAMERA_KEY = { refused: 'parts.errWatchRefused', 'no-device': 'parts.errWatchNoCamera' };
const mbOf = (/** @type {number} */ bytes) => Math.max(1, Math.round(bytes / 1e6));

/** The settings, whatever a file says. @param {any} s @returns {{job: string, mirror: boolean}} */
const read = (s) => ({ job: WATCH_JOBS.includes(s && s.job) ? s.job : 'hands', mirror: !(s && s.mirror === false) });

/**
 * From a press to the end, whatever ends it. Every outside thing is a dependency. The camera is opened LAST, when all the
 * rest is ready, and `signal` closes it at once.
 * @param {{
 *   signal: AbortSignal,
 *   files: (onPercent: (n: number) => void) => Promise<Uint8Array[]>,
 *   eye: () => {load(files: Uint8Array[]): Promise<any>, see(frame: any, at: number): Promise<any>, close(): void},
 *   camera: () => Promise<{next(): Promise<any|null>, close(): void}>,
 *   seen: (raw: any, frame: any) => number,
 *   change: (patch: Partial<Snap>) => void,
 *   now: () => number,
 * }} o
 * @returns {Promise<string>} why it ended, as a sentence for the person; '' for a Stop
 */
export async function watch(o) {
  const gone = () => o.signal.aborted;
  /** @type {any} */ let eye = null;
  /** @type {any} */ let cam = null;
  // A Stop does not wait for the picture being looked at: the eye goes now (the camera's own signal closes the camera).
  const drop = () => { if (eye) eye.close(); };
  o.signal.addEventListener('abort', drop, { once: true });
  try {
    o.change({ state: 'getting', percent: 0 });
    const files = await o.files((percent) => { if (!gone()) o.change({ percent }); });
    if (gone()) return '';
    o.change({ state: 'starting' });
    eye = o.eye();
    const loaded = await eye.load(files);
    if (gone()) return '';
    if (loaded.asked && loaded.asked.length) return t('parts.errWatchAsked');
    if (loaded.error) return t('parts.errWatchLoad', { why: loaded.error });
    // Refused by the graphics card, it works on the processor, slower: `why` is said on the box, never lost.
    o.change({ by: loaded.on, why: loaded.why || '' });
    cam = await o.camera();
    if (gone()) return '';
    o.change({ camera: true });
    let at = 0;
    let last = o.now();
    let gap = 0;
    while (!gone()) {
      const frame = await cam.next();
      if (gone() || !frame) { if (frame) frame.close(); return ''; }
      // The models want a clock that only goes forward, in whole milliseconds; a film that starts again does not turn it back.
      at = Math.max(at + 1, Math.round(o.now()));
      const r = await eye.see(frame, at);
      if (gone()) { frame.close(); return ''; }
      if (r.asked && r.asked.length) { frame.close(); return t('parts.errWatchAsked'); }
      if (r.error) { frame.close(); return r.timeout ? t('parts.errWatchLate') : t('parts.errWatchSee', { why: r.error }); }
      const count = o.seen(r.seen, frame);
      frame.close();
      const time = o.now();
      gap = gap ? gap * 0.9 + (time - last) * 0.1 : time - last;
      last = time;
      o.change({ state: 'on', count, perSec: Math.round(1000 / Math.max(1, gap)) });
    }
    return '';
  } catch (e) {
    const code = /** @type {any} */ (e).code;
    if (gone()) return '';
    if (code === 'refused' || code === 'no-device') return t(CAMERA_KEY[/** @type {'refused'|'no-device'} */ (code)]);
    return code === 'files' ? String(/** @type {any} */ (e).message) : t('parts.errWatchSee', { why: String((e && /** @type {any} */ (e).message) || e) });
  } finally {
    o.signal.removeEventListener('abort', drop);
    if (cam) cam.close();
    if (eye) eye.close();
  }
}

// ---- the one session: a computer has one camera to look at -----------------------------------------------------------

/** @type {{id: string, docId: string, stop: () => void, value: any, snap: Snap}|null} */ let on = null;
/** What each box last said, so a box redrawn says it again: numbers and a sentence, never a picture. @type {Map<string, Snap>} */
const snaps = new Map();
/** @type {Map<string, Set<(snap: Snap, draw?: (g: any, w: number, h: number) => void, size?: any) => void>>} */ const faces = new Map();
const OFF = /** @type {Snap} */ (Object.freeze({ state: 'off', camera: false, percent: 0, count: 0, perSec: 0, by: '', why: '', note: '' }));

/** Stop whatever is being watched. */
export const stopWatching = () => { if (on) on.stop(); };

/** @param {string} job @param {(n: number) => void} onPercent @returns {Promise<Uint8Array[]>} */
async function filesFor(job, onPercent) {
  const door = sensesDoor();
  const bad = (/** @type {string} */ message) => Object.assign(new Error(message), { code: 'files' });
  if (!door) throw bad(t('parts.errWatchNoDoor'));
  const names = /** @type {any} */ (EYE_FILES)[job];
  const all = await door.missing(names);
  if (all === null) throw bad(t('parts.watchNotHere', { job: t(/** @type {any} */ (JOB_KEY)[job]) }));
  /** @type {Map<string, number>} */ const got = new Map();
  heard = (name, n) => { got.set(name, n); onPercent(Math.min(99, Math.floor(([...got.values()].reduce((a, b) => a + b, 0) / Math.max(1, all)) * 100))); };
  if (!listening) { listening = true; door.onProgress((name, n) => heard(name, n)); }
  /** @type {Uint8Array[]} */ const out = [];
  for (const name of names) {
    const r = await door.read(name);
    if (!r.ok) throw bad(t(/** @type {any} */ (FILE_KEY)[r.code] || FILE_KEY.E_DISK, { mb: mbOf(all), name, why: r.message || r.code }));
    out.push(r.bytes);
  }
  return out;
}
/** The door has one listener for the page's life; what it does follows the download in hand. */
let listening = false;
/** @type {(name: string, n: number) => void} */ let heard = () => {};

/** The camera as the loop wants it: one new picture at a time, small, or null once it is closed. @param {AbortSignal} signal
 * @param {() => void} onEnded */
async function cameraOf(signal, onEnded) {
  const video = document.createElement('video');
  const cam = await openCamera(video, { signal, onEnded });
  // `fresh`: the camera has shown a picture since the last one taken. One that came while the model was busy is taken at once:
  // waiting for the next would halve the speed of a model a little slower than the camera. (currentTime moves between two pictures too.)
  let fresh = false;
  let wake = () => {};
  const shown = () => { fresh = true; wake(); if (!signal.aborted) video.requestVideoFrameCallback(shown); };
  video.requestVideoFrameCallback(shown);
  signal.addEventListener('abort', () => wake(), { once: true });
  return {
    close: cam.close,
    async next() {
      if (!fresh && !signal.aborted) await new Promise((r) => { wake = () => r(null); });
      fresh = false;
      return signal.aborted ? null : createImageBitmap(video, { resizeWidth: Math.min(LOOK_WIDTH, video.videoWidth) });
    },
  };
}

/** ● Start, from the box's own button and nowhere else. @param {any} app @param {string} id */
function start(app, id) {
  stopWatching();
  const session = app.host.session;
  const docId = session.docId();
  const partNow = () => session.doc().parts.find((/** @type {any} */ p) => p.id === id);
  const { job } = read(partNow().settings);
  const ac = new AbortController();
  const mine = { id, docId, stop: () => end(''), value: /** @type {any} */ (null), snap: /** @type {Snap} */ ({ ...OFF }) };
  on = mine;
  const say = (/** @type {Partial<Snap>} */ patch, /** @type {any} */ draw, /** @type {any} */ size) => {
    Object.assign(mine.snap, patch);
    snaps.set(id, { ...mine.snap });
    for (const paint of faces.get(id) || []) paint(mine.snap, draw, size);
  };
  // What closes it besides ■ Stop and an error.
  const offs = [
    app.bus.on(EV.COMPUTER_SHOWN, (/** @type {any} */ p) => { if (p && p.shown === false) mine.stop(); }),
    app.bus.on(EV.VISIBLE, (/** @type {any} */ p) => { if (p && p.pageVisible === false) mine.stop(); }),
    session.on(() => { if (session.docId() !== docId || !partNow()) mine.stop(); }),
  ];
  const tell = (/** @type {any} */ ev) => { const face = liveFace(app); if (face) face.send(ev); };
  const feed = feeder(app, id, () => mine.value);
  /** The end, at once, whatever the loop is waiting for: the camera and the eye close on the signal. @param {string} note */
  function end(note) {
    if (on !== mine) return;
    on = null;
    ac.abort();
    for (const off of offs) off();
    tell({ type: 'watch', job, count: 0, width: 0, height: 0, found: [], ended: true });
    say({ ...OFF, state: note ? 'error' : 'off', note });
  }
  // What it knows of the objects is in here, and goes with it at Stop.
  const follow = createFollower();
  const cpu = !!(/** @type {any} */ (window).__lolChatTestFlags || {}).eyeOnCpu;
  void watch({
    signal: ac.signal,
    files: (onPercent) => filesFor(job, onPercent),
    eye: () => { const eye = openEye({ cpu, onEnded: () => end(t('parts.errWatchEnded')) }); return { load: (files) => eye.load(job, files), see: eye.see, close: eye.close }; },
    camera: () => cameraOf(ac.signal, () => end(t('parts.errWatchUnplugged'))),
    seen: (raw, frame) => {
      const named = namedOf(job, raw, read(partNow().settings));
      const list = job === 'objects' ? follow(named, performance.now()) : named;
      const size = { width: frame.width, height: frame.height };
      mine.value = valueOfSeen(job, list);
      tell(eventOfSeen(job, list, size));
      const { mirror } = read(partNow().settings);
      say({}, (/** @type {any} */ g, /** @type {number} */ w, /** @type {number} */ h) => {
        g.save();
        if (mirror) { g.translate(w, 0); g.scale(-1, 1); }
        g.drawImage(frame, 0, 0, w, h);
        g.restore();
        drawSeen(g, w, h, job, list, foundColours(g.canvas));
      }, size);
      void feed();
      return list.length;
    },
    change: (patch) => { if (!ac.signal.aborted) say(patch); },
    now: () => performance.now(),
  }).then(end);
}

/** The boxes after this one, one run at a time, the latest thing seen each time. One that asks the farm or the web makes it
 * slow and counted, as a Trigger's runs are. @param {any} app @param {string} id @param {() => any} latest */
function feeder(app, id, latest) {
  const { session, debug } = app.host;
  let busy = false;
  let closed = false;
  let last = -Infinity;
  let sent = '';
  /** @type {number[]} */ const runs = [];
  return async () => {
    if (busy || closed || performance.now() - last < FEED_MS) return;
    const text = JSON.stringify(latest());
    if (text === sent) return;
    const asks = asksAfter(session, id);
    if (asks && !mayFire({ armed: true, shown: true, now: Date.now(), runs, gapSec: ASK_GAP_SEC, perHour: ASK_PER_HOUR }).go) return;
    busy = true;
    if (asks) runs.push(Date.now());
    const report = await debug.run({ mode: 'from', seeds: [id], live: !asks });
    if (report === null) closed = true;              // the person said no to this graph's first run: not asked again
    else if (!report.busy) sent = text;
    last = performance.now();
    busy = false;
  };
}

/** Does a box after this one ask the farm or the web? @param {any} session @param {string} id */
function asksAfter(session, id) {
  const doc = session.doc();
  return downstream(doc, [id]).some((to) => { const p = doc.parts.find((/** @type {any} */ x) => x.id === to); return ASKS.includes(p.type) || thinksFor(session.specs.get(p.type), p); });
}

// ---- the box ----------------------------------------------------------------------------------------------------------

/** @type {PartSpec} */
export const watchPart = /** @type {any} */ ({
  type: 'watch',
  order: 275,
  label: t('parts.watchLabel'),
  thinks: false,
  // Run all never runs it: what it sees comes by itself while the camera is on, and stays as it was when it is off.
  manual: true,
  size: { w: 340, h: 480 },
  minH: 200,
  inputs: [],
  output: 'json',
  defaults: () => ({ job: 'hands', mirror: true }),

  // The face is Converse's (css/computer-converse.css): a dot and a state, the device in red while it is open, two buttons.
  render(host, part, ctx) {
    const id = String(part.id);
    const app = ctx && ctx.app;
    const session = app && app.host && app.host.session;
    let live = part;
    let destroyed = false;
    /** @param {string} tag @param {string} cls @param {string} [text] */
    const make = (tag, cls, text) => { const e = document.createElement(tag); e.className = cls; if (text) e.textContent = text; return /** @type {any} */ (e); };
    const stateText = make('span', 'graph-converse-state');
    stateText.setAttribute('role', 'status');
    const camera = make('span', 'graph-converse-mic', t('parts.watchCameraOn'));
    camera.title = t('parts.watchCameraOnHint');
    const dot = make('i', 'graph-converse-dot');
    dot.setAttribute('aria-hidden', 'true');
    const head = make('div', 'graph-converse-head');
    head.append(dot, stateText, camera);
    /** @param {string} cls @param {string} label @param {string} hint @param {() => void} fn */
    const button = (cls, label, hint, fn) => {
      const b = make('button', `graph-part-control ${cls}`, label);
      b.type = 'button';
      b.title = hint;
      // A person's own press: a script of the page cannot open the camera by clicking for them.
      b.addEventListener('click', (/** @type {any} */ e) => { if (e.isTrusted && session) fn(); });
      return b;
    };
    const startBtn = button('graph-converse-start', t('parts.watchStart'), t('parts.watchStartHint'), () => start(app, id));
    const stopBtn = button('graph-converse-end', t('parts.watchStop'), t('parts.watchStopHint'), stopWatching);
    const buttons = make('div', 'graph-converse-buttons');
    buttons.append(startBtn, stopBtn);
    const picture = make('canvas', 'graph-watch-picture');
    picture.setAttribute('role', 'img');
    picture.setAttribute('aria-label', t('parts.watchPicture'));
    const note = make('p', 'graph-converse-note');
    const about = make('p', 'graph-converse-noface');
    const jobPick = pickerRow(t('parts.watchJob'), WATCH_JOBS.map((j) => ({ value: j, label: t(/** @type {any} */ (JOB_KEY)[j]) })), read(part.settings).job, (v) => { ctx.update({ job: v }); ctx.commit(t('parts.watchJob')); void first(); });
    const jobSelect = /** @type {HTMLSelectElement} */ (jobPick.querySelector('select'));
    const mirror = checkField(t('parts.watchMirror'), read(part.settings).mirror, (yes) => { ctx.update({ mirror: yes }); ctx.commit(t('parts.watchMirror')); });
    mirror.node.title = t('parts.watchMirrorHint');
    const wrap = make('div', 'graph-converse graph-watch');
    wrap.append(head, buttons, note, picture, jobPick, mirror.node, about);
    host.classList.add('graph-converse-host');
    host.replaceChildren(wrap);

    /** What the first Start will download, said before it is pressed; null: this version is without this job's model. */
    let toGet = /** @type {number|null} */ (0);
    async function first() {
      const door = sensesDoor();
      toGet = door ? await door.missing(/** @type {any} */ (EYE_FILES)[read(live.settings).job]) : 0;
      paint(snaps.get(id) || OFF);
    }

    /** @param {Snap} s @param {(g: any, w: number, h: number) => void} [draw] @param {{width: number, height: number}} [size] */
    function paint(s, draw, size) {
      if (destroyed) return;
      const going = s.state === 'getting' || s.state === 'starting' || s.state === 'on';
      if (draw && size) {
        if (picture.width !== size.width || picture.height !== size.height) { picture.width = size.width; picture.height = size.height; }
        draw(picture.getContext('2d'), size.width, size.height);
      }
      if (s.state !== 'on' && picture.width) picture.width = picture.height = 0;      // the last picture goes with the camera
      picture.hidden = s.state !== 'on';
      host.dataset.voice = s.state === 'on' ? 'listening' : going ? 'transcribing' : s.state === 'error' ? 'error' : 'idle';
      // Where it runs, 'gpu' or 'cpu', for whoever looks at a slow one (and k56).
      if (s.camera) host.dataset.watching = s.by; else delete host.dataset.watching;
      const n = { n: s.count, perSec: s.perSec };
      const line = s.state === 'getting' ? t('parts.watchStateGetting', { n: s.percent })
        : s.state === 'starting' ? t('parts.watchStateStarting')
          : s.state === 'on' ? (s.count === 0 ? t('parts.watchStateOnNone', n) : s.count === 1 ? t('parts.watchStateOnOne', n) : t('parts.watchStateOn', n))
            : s.state === 'error' ? t('parts.watchStateError') : t('parts.watchStateOff');
      if (stateText.textContent !== line) stateText.textContent = line;
      stateText.title = !s.camera ? '' : s.by === 'gpu' ? t('parts.watchOnCard') : [t('parts.watchOnProcessor'), s.why && t('parts.watchNoCardWhy', { why: s.why })].filter(Boolean).join(' ');
      camera.hidden = !s.camera;
      startBtn.hidden = going;
      startBtn.disabled = toGet === null;
      stopBtn.hidden = !going;
      jobSelect.disabled = going;
      note.textContent = s.note || (s.state === 'on' && s.perSec < SLOW ? [t('parts.watchSlow', { perSec: s.perSec }), s.why && t('parts.watchNoCard')].filter(Boolean).join(' ') : '');
      note.hidden = !note.textContent;
      about.textContent = toGet === null ? t('parts.watchNotHere', { job: t(/** @type {any} */ (JOB_KEY)[read(live.settings).job]) }) : [!going && toGet ? t('parts.watchFirst', { mb: mbOf(toGet) }) : '',
        session && asksAfter(session, id) ? t('parts.watchAsks', { gap: ASK_GAP_SEC, perHour: ASK_PER_HOUR }) : going ? '' : t('parts.watchLive')].filter(Boolean).join(' ');
    }

    if (!faces.has(id)) faces.set(id, new Set());
    /** @type {any} */ (faces.get(id)).add(paint);
    paint(snaps.get(id) || OFF);
    void first();
    return {
      update(next) {
        const was = read(live.settings).job;
        live = next || live;
        if (read(live.settings).job !== was) void first();
        setPicked(jobSelect, read(live.settings).job);
        mirror.update(read(live.settings).mirror);
        paint(snaps.get(id) || OFF);
      },
      destroy() {
        destroyed = true;
        /** @type {any} */ (faces.get(id)).delete(paint);
        host.classList.remove('graph-converse-host');
        delete host.dataset.voice;
        delete host.dataset.watching;
        host.replaceChildren();
      },
    };
  },

  async run(input) {
    if (!on || on.id !== String(input.part.id)) throw partFail(t('parts.errWatchNoPress'), 'part');
    if (!on.value) throw partFail(t('parts.errWatchNothingYet'), 'empty');
    return valueOf('json', on.value);
  },
});
