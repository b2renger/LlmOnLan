---
name: motion-matter
description: >
  The shots of a LOL Motion film in MATTER AND LIGHT: solid things in clay, lacquer, glass and metal, lit as in a studio, with a camera
  that places itself and letters that stand on the ground. Use when film.json says "style": "matiere", or when a shot is asked "with
  matter and light". En français : le style Matière et lumière d'un film, des objets en volume, une lumière de studio. Read the motion
  skill first: it holds the film's files. Not for the other styles, nor for a line that says "maker": "3d" (motion-3d).
license: MIT
---

# Shots with matter and light

LlmOnLan's own skill. It replaces parts 4 and 5 of the `motion` skill, and what a shot's file holds. You say **what is in the picture and
what must be seen**. The library places the camera, sets the words where they can be read, lights the ground, and links each shot
to the next. **Never compute a camera, a text size or a margin.**

## 1. Think the film out first

The ONE idea in a sentence. Then the CARRIER: one thing that crosses the whole film and becomes each thing in turn. Then one line a shot:
what we see happen (cause, then effect), what it makes us feel, its word.
- Every shot shows ONE event a person can tell in a sentence (*the seed cracks and a stem pushes out*). A thing that only stands there
  or turns is not an event. That sentence is the `ask` of its line in `film.json`.
- Show the real thing the film is about, and a child names it at once: a `figure` (part 5), by its name when it has one, else drawn by
  you: never boxes and balls that stand for it. Forms are for what moves by parts, melts, pours, breaks, and for places. A thing seen
  in several shots is written once, in `look.mjs`.
- What a shot is about is already in the picture when it starts: it comes from the shot before, it does not appear out of nothing.
- One or two words a shot, in the language of the request. The film ends on what must be remembered. A shot lasts 2.4 to 4 seconds.

## 2. The files

`look.mjs`, what several shots share:

```js
import { around } from '/lol-stage.mjs';
export const POT = [{ kind: 'cone', at: [0, 0.35, 0], size: [0.34, 0.35, 0.48], round: 0.03, color: 'a', matter: 'clay' }];
export const stem = (h) => ({ kind: 'tube', at: [0, 0.7 + h, 0], size: [0.035, h, 0.035], color: 'd', matter: 'clay' });
export const petals = (p) => around(7, { kind: 'ball', at: [0, 0.3 * p, 0], size: [0.13 * p + 0.001, 0.24 * p + 0.001, 0.05], color: 'c', matter: 'clay' }, { at: [0, 1.75, 0.02] });
```

`shots/02-fleur/shot.mjs`, one shot:

```js
import { spring, breathe } from '/lol-stage.mjs';  // the verbs this shot uses
import { POT, stem, petals } from '../../look.mjs';
export default (k) => ({
  ground: '#12324a', size: 'close', to: 'medium', from: 'front', leave: 'up',
  words: [{ say: 'elle s’ouvre', on: 'floor', at: 1 }, { say: 'au jardin · le mercredi', on: 'caption', at: 1.6 }],
  things: (t) => ({
    pot: POT, stem: stem(0.5),
    flower: [...petals(spring(t, 0.3, 1, 0.45)), { kind: 'ball', at: [0, 1.75, 0.08], size: [0.13, 0.13, 0.08], color: '#6b4a34' }],
  }),
});
```

`film.json` may name its `"letters"`: plain, `bricolage` (without it) `outfit` `archivo`; a tale, a book, a museum, `fraunces` `instrument` `young`;
one or two big words, `syne` `unbounded` `anton`; by hand, `brush` `gochi` `patrick`; typed, `courier` `space` `jetbrains`. No other typeface.

`things(t, seconds)` gives **everything that is there at the second `t`** of the shot, from `t` alone: any moment may be asked, in any
order. No `Math.random()`, no variable that grows. A turn, a size, a place is always a number.

## 3. A shot

- `ground`: `'day'` (light), `'night'` (black: chrome, glass and lamps shine) or a colour, for the floor and the wall. Two shots in a
  row never have the same. The library builds the place round the thing (a window's light, a large disc or an arch behind it, in the
  film's colours). `set`: `'window'`, `'disc'`, `'arch'`, `'plain'`, only if a shot needs one.
- `size`: `'macro'` (a detail fills it), `'close'`, `'medium'`, `'wide'`; `to`: the size at the end when the camera goes nearer or away.
  `from`: `'front'`, `'left'`, `'right'`, `'left side'`, with `low`, `high` or `above`. `side`: `'left'` or `'right'` only when you
  must decide where the thing stands: without it the library finds the place where the thing is largest and the word whole. `see: 'flower'`
  or `['pot', 'flower']`: what the camera holds when `things` has more; without it, everything, so one small thing far away makes all
  the others small. What the shot is about is a third of the picture high at least; one `'wide'` a film is enough. `follow: true`: the camera goes with a thing that travels.
- `leave`: `'up'`, `'down'`, `'left'`, `'right'`, `'in'`, `'out'`: how the picture goes to the next shot, which arrives with the same
  movement. Choose the way the thing itself is moving at that moment. Every shot but the last has one.
- `words`: `say` one to three words; `on: 'wall'` (huge, behind), `on: 'floor'` (solid letters, standing: one or two short words; `color`,
  `matter: 'chrome'`), `on: 'caption'` (a small line below: a place, an hour). `at`: the second when it comes, 0.8 or later: the event
  first, then its word. Until then the thing alone fills the picture, and the camera draws back to make room for the word. Its size, its place
  and its colour are chosen for you.
- `more: (t) => ({ … })` if you need it: `lamp: [x, y, z, strength]` with `lampColor`; `bloom` 0.3 to 1. Beside `ground`, not in `more`: `mirror: 0.4`, a floor that reflects.

## 4. Movement: every verb gives a number for `t`

`out(t, from, to)` 0 to 1, fast then slow: what arrives. `into(t, from, to)` slow then fast: what leaves. `both(t, from, to)`: slow, fast,
slow. `spring(t, from, seconds, bounce)` 0 to 1, a little past it, then still: what opens, lands, turns. `wind(t, from, to)` goes back a
little, then 1: a jump, a throw. `fall(t, from, height)` gives `{ y, tall, hit }`: the height of its foot, its stretch, the moment it
touched the ground (0 before). `squash([a, b, c], tall)` keeps its volume. `breathe(t, n)` about -1 to 1: what stands still is alive,
times 0.01 to 0.05, or a few degrees. `mix(a, b, p)`.
- Before a big movement, a small one the other way. What is attached follows a little later: `spring(t - 0.12, …)`. Things arrive in 0.3
  to 0.6 s, 0.08 s apart.

## 5. Forms, in metres: y is up, the ground is y = 0, the camera is towards +z

`{ kind, at: [x, y, z], size: [a, b, c], turn: [degrees x, y, z], color, matter, round, meld, glow }`, 20 at most in a shot, 8 different figures, 6 different prints. `matter`:
`'lacquer'` `'chrome'` `'brushed'` `'glass'` `'water'` `'clay'` `'rubber'` `'paper'`. `at` is the CENTRE: a box half as high as `b` stands on the ground
at `y = b`.
- `ball` [half width, half height, half depth]. `box` the same; `round` softens its edges, `corner` rounds its outline, `bend` curves it.
  `tube` [radius, half length, radius], upright, turn it. `disc` [radius, half thickness, radius], flat on the ground; `turn: [90, 0, 0]`
  faces us. `cone` [radius at the foot, half height, radius at the top]. `ring` [radius, 0, thickness], faces us.
- `color`: the film's own, `'a'` red or coral, `'b'` blue, `'c'` yellow, `'d'` green, `'ink'`, `'white'`, `'ground'`; a thing its colour makes
  known (a leaf, bread, a brick) takes a `'#rrggbb'`.
- `print: 'menu'` on a box writes on its front, set for you. For a drawing, `print: (g, w, h) => { … }` paints it on the box's colour (a canvas of w x h; by `g` alone: no second canvas, no `Path2D`).
- `figure`: a known thing, whole, with its volume and its colours, for one form: `{ kind: 'figure', name: 'bike', at: [x, 0, z], high: 1.2 }`.
  Its `at` is its FOOT, `high` its height; `middle: true` when `at` is its centre (what spins). `color` for its main colour, `turn: [0, 25, 0]`
  shows its thickness. Names: person (no face, the gesture says it: `pose`: stand, walk, wave, point, think, cheer, sit, type, hold; `top`, `legs`: colours;
  `who: 1`, `2`…: somebody else, one each; `face: -1`: looks left; `'walk'` with an `at` that moves: the feet hold the ground; `'sit'` and `'type'` bring
  their own seat: no chair, or `seat: false` on something you made), cat, bird, fish,
  tree, plant, flower, mountain, cloud, sun, moon, drop, house, school, building, lamp, bulb, desk, chair, shelf, board, book, pencil,
  palette, laptop, computer, phone, camera, robot, gear, loupe, lock, flask, globe, clock, calendar, envelope, bubble, chart, pin, star,
  heart, trophy, note, mug, bread, ball, bike, bus, car, boat, plane, rocket.
- Any other thing: a figure that you draw, `{ kind: 'figure', draw: [['M-90 -60 C-90 -130 90 -130 90 -60 Z', '#d8432f'], ['M0 -60 L0 60 C0 85 -30 85 -30 62', '#2a2730', 8]], at, high }`
  (an umbrella): SVG paths from the back to the front, y down, each with its colour, and a width when it is a stroke; the library gives the
  volume. 3 to 12 paths, its true outline first, then the details by which it is known. What moves by itself is another figure. Known
  figures live by themselves (somebody waves, a bird beats its wings, a gear turns): you move them from place to place.
- `glow: 2`: a lamp, an eye: it lights what stands round it by itself. `meld: 0.1` to `0.4`: melts into its neighbours like a drop.
- What stands in `'glass'`, or behind it, is seen through it: a bulb and its thread, a machine and its wheels. Not a glass behind a glass.
- `group(forms, { at, turn, tall, size })` moves a whole thing, round its own 0, 0, 0: build a thing round 0, then place it. What turns on
  top of a mast is a group placed `at` the top of the mast.
- `around(n, form, { at, turn, axis: 'z' })`: n times the same part round a middle (petals, blades, spokes, teeth), described pointing up
  from it; `turn` makes them all go round, `at` is where that middle is.
- `melt(formsA, formsB, p)`: one thing becomes another, p from 0 to 1, in half a second.

## 6. When you have written it

LlmOnLan draws the film and tells you what cannot be read, what is cut, what is hidden: correct those shots and nothing else. You have not
seen it: say what you wrote, not how it looks.
