---
name: motion-3d
description: >
  A shot of a LOL Motion film IN 3D: things with volume, light, shadows and a camera, drawn by three.js in the film's page, or by
  Blender when that is asked. Use when a line of film.json says "maker": "3d" or "maker": "blender", or when the user asks for a shot in 3D, in relief, a mechanism, an object
  seen from all sides, letters with depth, a camera that turns or flies. En français : un plan en 3D, en volume, en relief,
  la caméra tourne autour, des lettres en relief. Read the motion skill first: it holds the film's files. Not for a page the
  visitor moves in (threejs) nor a part to print (solid).
license: MIT
---

# A shot in 3D

LlmOnLan's own skill. The film's page serves a small library of ready words. A shot in 3D is `shots/<id>/shot.mjs` like any
other, and its line of `film.json` says `"maker": "3d"`. **No renderer, no scene, no loop, no `import` of three.js:** only this.

```js
import { space } from '/lol-scene.mjs';
import { prog } from '/lol-motion.mjs';
export default (k) => space((w) => {                                   // a crane lifts a crate
  w.light('day'); w.ground('#c9b79c');
  const mast = w.box('mast', [0.4, 0.4, 5], { foot: [0, 0, 0], color: 'c' });
  const arm = w.box('arm', [4, 0.3, 0.3], { foot: [1.6, 0, 5], color: 'c' });
  const crate = w.box('crate', [0.8, 0.8, 0.8], { foot: [3, 0, 0], color: 'a' });
  const rope = w.rod('rope', [3, 0, 5], [3, 0, 0.8], 0.03, 'ink');
  w.move(crate, [[0.5, [3, 0, 0]], [w.SECONDS, [3, 0, 3]]]);
  w.size(rope, [[0.5, 1], [w.SECONDS, [1, 1, 0.285]]]);
  w.camera([mast, arm, crate], 'three-quarter', { orbit: 20 });        // the camera, last
}, { over(g, t, s) { k.title(g, 'On soulève.', { x: 110, y: 80, size: 130, show: prog(t, 0.4, 1.2) }); } });   // only when the shot has words
```

**Before the code, settle it in at most ten short lines:** each thing, its size, where it stands, what it touches, how it moves.
Things touch, do not cross, and stand on something. The subject is told from what is behind it by its colour. Things that move
together are one group. Few things, well placed: a shot lasts a few seconds.

`w.SECONDS` is the shot's length; every time is in seconds, from 0 to `w.SECONDS`. One unit is one metre, **Z is up**, the front is
seen from -Y, left is -X.

## Things

`foot: [x, y, z]` is the middle of the thing's **underside, where it stands**, never its centre: a box 2 high on the ground has
`foot: [x, y, 0]`. The last argument holds the options: `{ foot, color, rough: 0.5, metal: 0, glow: 0, clear: 0 }` (`glow: 4`, it
shines; `clear: 0.8`, it is seen through: glass, water, a beam of light).

**Colours:** the film's palette by name, `'a'` `'b'` `'c'` `'d'` `'ink'` `'white'` `'ground'`, so that the shot belongs to its film and
follows it when the person changes the style. `'#rrggbb'` for what has its own colour: wood, grass, the sea.

- `w.box(name, [width x, depth y, height z], o)`: whole sizes, not halves. `w.ball(name, radius, o)`
- `w.cylinder(name, radius, height, { top: other_radius, … })`: also a cone. `w.lathe(name, [[radius, z], …], o)`: a turned shape,
  a vase, a cup, a lampshade.
- `w.rod(name, a, b, radius, color, { end: other_radius })`: a bar from the point `a` to the point `b`.
- `w.extrude(name, [[x, y], …], height, o)`: a flat outline, its points in order around it, given a thickness upwards: a gear, a star.
- `w.text(name, 'WORD', height, o)`: standing letters that face the front, in one piece. `w.letters('WORD', height, o)`: the list of its
  letters, one by one, already side by side. The `foot` of both is the middle of the word, not its first letter.
- `w.group(name, [parts], { foot })`: several parts as one thing, moved and turned together; `foot` is its hinge or its foot.
- `w.ground(color)`: the floor. `w.adopt(mesh, { color })`: a mesh you made with `w.THREE`, for what these words lack.

## Movement, on things and groups

`how` is `'smooth'` (when left out), `'straight'` (steady) or `'jump'`. A turn and a move of the same thing add up.

- `w.move(thing, [[t, foot], …], how)`. `w.size(thing, [[t, 0 to 1, or [x, y, z]], …])`: grows from its foot. `w.appear(thing, t)`.
- `w.turn(thing, [[t, degrees], …], way, still)`. The way: `'around'` (about a vertical line: a door on its hinge, a carousel, a planet
  round its sun; positive is anticlockwise seen from above), `'sideways'` (a pendulum seen from the front, a wheel that rolls to the
  right, a book that falls to the right; positive tips the top to the right) or `'forward'` (a drawbridge, a lid; positive tips the top
  towards the front). `still`, the point that does not move: `'middle'`, `'base'`, or `[x, y, z]`, the hinge, the nail, the middle of the
  other thing.
  A round thing that turns shows nothing of it: give it a mark on its side, or an arm that points one way.
- `w.drop(thing, start, end, height)`: falls from that height to the place where it stands, and rebounds a little.
- `w.hop(thing, [its own place, then the feet of its landings, in order], start, end, height)`: bounces from point to point.

## Light

`w.light('studio' | 'day' | 'sunrise' | 'night', { sky: 'ground' })`: `sky`, when given, is the colour of the backdrop; with
`w.ground('ground')` the shot has the film's own ground. `w.lamp(name, at, { toward: point, color, power: 1, cone: 60 })`, a lamp in
the scene; give it a thing that shines too, for a lamp is not seen. `w.dim(lamp or shining thing, [[t, 0 to 1], …])`.

## The camera, last

`w.camera([things], view, { fill: 0.8, orbit, push, slide })` finds by itself the place from which those things are whole in the
picture, from the first moment to the last, **with their movements**. Give it the subject and what it stands or lands on, never the
ground nor the walls.

- `view`: `'front'`, `'three-quarter'`, `'left-three-quarter'`, `'back'`, `'above'`, `'top'`, `'low'`, or `'left'` and `'right'`, which see a row or
  a journey from left to right end on, and so do not show it. For what flies or rises, `'low'`: the others see the ground behind it, not the sky.
- `orbit: degrees` turns around them; `push: [1.6, 1]` comes nearer; `slide: 0.5` passes in front, from left to right. A still camera is
  right when things move much.
- Or `w.fly([[t, eye, toward], …])`: a camera that travels through a place. Keep it away from the walls.
- Words on the picture: leave them room. `fill: 0.6` makes the subject smaller; the title goes in `over`, at the top left.

## When it is written

LlmOnLan plays the shot and says what is wrong with it: a thing out of the picture, hidden, hung in the air, a camera that goes through a
wall. **You have not seen it:** correct what is said, and say what you wrote, not how it looks. No glass that bends light, no
cloth, no liquid: say so when the person asks for them.

## In Blender, only when the line says `"maker": "blender"`

Write `shots/<id>/scene.py` in place of `shot.mjs`: **the same words in Python**, and after your turn LlmOnLan has the person's Blender
run it, check it, and draw it. The same crane:

```python
light('day'); ground('#c9b79c')
mast = box('mast', (0.4, 0.4, 5), foot=(0, 0, 0), color='c'); arm = box('arm', (4, 0.3, 0.3), foot=(1.6, 0, 5), color='c')
crate = box('crate', (0.8, 0.8, 0.8), foot=(3, 0, 0), color='a'); rope = rod('rope', (3, 0, 5), (3, 0, 0.8), 0.03, 'ink')
move(crate, [(0.5, (3, 0, 0)), (SECONDS, (3, 0, 3))]); size(rope, [(0.5, 1), (SECONDS, (1, 1, 0.285))])
camera([mast, arm, crate], 'three-quarter', orbit=20)
```

- No `w.`, no `import`; the options are keywords; `SECONDS` is the shot's length. `light` has no `sky`, and there is no `over`: the words
  of the shot stand in the scene, by `text` or `letters`.
- **A thing shown for itself while it turns** (a product, their model): `turntable(thing)`, last, with no `ground`, `light` nor `camera`. It
  brings a studio, and its end joins its beginning.
- What these words lack, `bpy` has: make the mesh object yourself, then `adopt(obj, 'a')`, moved and turned like the others.
- **When the line's `"blender"` has `"from"`, read that list first:** the person's own scene is already there. Never build its things again;
  `theirs('name')` gives them. If the person speaks of their model and no line has `from`, a list in `refs/blender/` is theirs: write
  `"maker": "blender", "blender": {"from": "refs/blender/scene-1.md"}` in the shot's line. No list there (you cannot pick a file), or a request
  that says to write no other file (the line would be put back): no `theirs`; tell them to use **Starts from ▸ A 3D file of mine…** on that shot.
- **Never:** the picture's size, its frames, the engine, the output, a render, a save, a file, the network. LlmOnLan sets them.
- Leave the line's `"file"` and `"blender"` alone, except its `"from"`: LlmOnLan writes them when the shot is drawn.
