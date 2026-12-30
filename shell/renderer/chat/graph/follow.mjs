// @ts-check
// "The same one again" (docs/plans/COMPUTER_SENSES_PLAN.md step 3): the objects a Watch box sees, each with a number it keeps:
// cup 1, cup 2. PURE: one follower lives from ● Start to ■ Stop, in memory, and nothing of it is saved.
//
// Position first: the thing nearest to where it was a moment ago is the same one. A thing that was away and comes back is
// known by its colours (32 numbers, sandbox/eye.js), when they are close enough.
// A PERSON has no colours, so is followed by position only: out of the picture for a moment, and the next one is a new number.
//
// What this loses, and says so in the box's help: two things of the same colours can take each other's number, a thing
// turned to a side of another colour is a new one, and so is one that comes back in another light.
// ponytail: colours, not a likeness model (DINOv2 is not approved for download); it would go in `alike` below.

/** @typedef {import('./watch.mjs').Seen & {colours?: number[]|null}} Thing */
/** `long`: for how many ms it was seen; `rest`: the place it has not left since `since`; `settled`: it has stayed there for STILL_MS.
 * @typedef {{what: string, number: number, box: Thing, colours: number[]|null, seen: number, long: number, rest: Thing, since: number, settled: boolean, at: number}} Track */

/** Out of the picture for this long, a thing has gone: something in its place is not it because of the place. */
const GONE_MS = 1500;
// All in time, never in pictures: a graphics card gives fifty a second, a processor four.
/** Pictures before a thing gets a number, whatever their speed: a thing seen once is often a mistake of the model. */
const SURE = 3;
/** …and how long it stays where it is, so that its colours are its own and not those of the hand that holds it. */
const STILL_MS = 350;
/** A thing that never stops moving gets its number anyway. */
const LATE_MS = 2200;
/** Colours in common, 0 to 1: at least this much to be known again… */
const SAME = 0.6;
/** …and less than this, near the same place, is another thing. Lower, because a hand that holds a thing changes its colours. */
const OTHER = 0.5;

/** How much of their colours two things share, 0 to 1. @param {number[]} a @param {number[]} b */
export const alike = (a, b) => a.reduce((sum, v, i) => sum + Math.min(v, b[i] || 0), 0);

/** How far apart two boxes are, in sizes of the thing. @param {Thing} a @param {Thing} b */
const apart = (a, b) => Math.hypot(a.x + a.w / 2 - b.x - b.w / 2, a.y + a.h / 2 - b.y - b.h / 2) / Math.max(0.02, (a.w + a.h + b.w + b.h) / 4);

/** @returns {(list: Thing[], now: number) => Thing[]} gives each thing its `number`, once it has one; `now` in ms */
export function createFollower() {
  /** @type {Track[]} */ const tracks = [];
  /** @type {Map<string, number>} */ const last = new Map();
  return (list, now) => {
    // 1. Where it was: the nearest pairs first, of one name, and of two that are as near the one of its colours. The
    // longer ago it was seen, the further it may be.
    /** @type {[number, Track, Thing][]} */ const pairs = [];
    for (const t of tracks) {
      if (now - t.at > GONE_MS) continue;
      const far = Math.min(3, 1 + 2 * (now - t.at) / 1000);
      for (const f of list) {
        const d = f.what === t.what ? apart(t.box, f) : Infinity;
        const same = t.colours && f.colours ? alike(t.colours, f.colours) : 1;
        if (d < far && same >= OTHER) pairs.push([d + 1 - same, t, f]);
      }
    }
    pairs.sort((a, b) => a[0] - b[0]);
    /** @type {Map<Thing, Track>} */ const is = new Map();
    const taken = new Set();
    for (const [, t, f] of pairs) {
      if (is.has(f) || taken.has(t)) continue;
      if (apart(t.rest, f) >= 0.1) Object.assign(t, { rest: f, since: now, settled: false });
      const down = !t.settled && now - t.since >= STILL_MS;
      // Put down again: its colours are its own now. Not the same ones? Then the hands changed one thing for another.
      if (down && t.number && t.colours && f.colours && alike(t.colours, f.colours) < SAME) { t.at = -Infinity; continue; }
      is.set(f, t);
      taken.add(t);
      t.settled = t.settled || down;
      // Its colours are those it has when nobody holds it, and follow the light slowly: a fifth of the way in 200 ms.
      const old = 0.8 ** ((now - t.at) / 200);
      if (f.colours && (!t.colours || (down && !t.number))) t.colours = f.colours;
      else if (f.colours && t.colours && t.settled) t.colours = t.colours.map((v, i) => v * old + /** @type {number[]} */ (f.colours)[i] * (1 - old));
      t.long += Math.min(300, now - t.at);
      t.box = f;
      t.at = now;
      t.seen++;
    }
    for (const f of list) {
      if (is.has(f)) continue;
      const t = { what: f.what, number: 0, box: f, colours: f.colours || null, seen: 1, long: 0, rest: f, since: now, settled: false, at: now };
      tracks.push(t);
      is.set(f, t);
      taken.add(t);
    }
    // 2. A thing with no number yet, seen well enough: one that was away, or a new one.
    for (const t of tracks.filter((x) => !x.number && taken.has(x) && x.seen >= SURE && (x.settled || x.long >= LATE_MS))) {
      const away = tracks.filter((x) => x.number && !taken.has(x) && x.what === t.what && x.colours && t.colours)
        .map((x) => /** @type {[number, Track]} */ ([alike(/** @type {number[]} */ (x.colours), /** @type {number[]} */ (t.colours)), x]))
        .sort((a, b) => b[0] - a[0])[0];
      if (away && away[0] >= SAME) { t.number = away[1].number; tracks.splice(tracks.indexOf(away[1]), 1); continue; }
      last.set(t.what, (last.get(t.what) || 0) + 1);
      t.number = /** @type {number} */ (last.get(t.what));
    }
    // 3. Forgotten: what never had a number, and any person who left. A thing is remembered until Stop.
    for (let i = tracks.length - 1; i >= 0; i--) if (now - tracks[i].at > GONE_MS && (!tracks[i].number || !tracks[i].colours)) tracks.splice(i, 1);
    return list.map((f) => { const n = /** @type {Track} */ (is.get(f)).number; return n ? { ...f, number: n } : f; });
  };
}
