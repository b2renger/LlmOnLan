---
name: solid
description: >
  A SOLID OBJECT in 3D, exact, to look at, to print or to machine: a part, a stand, a hook, a gear, a box with its lid, a
  vase, a cup, a key ring with a word, a piece of furniture; saved as .stl, .3mf, .step or .glb. Use when the user asks
  for an object to print in 3D, an STL, a part with sizes in millimetres, a mechanical piece, or a model to open in
  Blender, Rhino or a slicer. En français : une pièce à imprimer en 3D, un fichier STL, un objet, un support, un
  engrenage, un boîtier avec son couvercle, un vase, un porte-clés. Not for a 3D world, a game or an animation (threejs).
license: MIT
---

# A solid object

LlmOnLan's own page around sculta (MIT), an engine that builds closed solids from a short program. Its language is
described here from sculta's own guide. Everything is served by this project: nothing from the internet.

## The page: copy it, change the program

```html
<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>A cup</title>
<style>
  body { margin: 0; overflow: hidden; font: 15px system-ui, sans-serif; color: #2b2a27; }
  #bar { position: fixed; left: 20px; bottom: 20px; display: flex; gap: 8px; align-items: center; }
  button { font: inherit; padding: 9px 14px; border: 0; border-radius: 8px; background: #2b2a27; color: #fff; cursor: pointer; }
</style>
<script type="importmap">
{ "imports": { "three": "./vendor/three/three.module.js", "three/addons/": "./vendor/three/" } }
</script>
</head>
<body>
<div id="bar"><button data-save="stl">Save STL</button><button data-save="3mf">Save 3MF</button><span id="size"></span></div>
<script type="module">
import { solid, view } from "./vendor/sculta/solid.mjs";

const made = await solid(`
units("mm")
_handle = tube([(36, 0, 20), (62, 0, 26), (62, 0, 62), (36, 0, 70)], r=5)
cup = cyl(40, 90, z0=0, segs=64) | shell(3) | add(_handle) | mat("glaze", color=(0.16, 0.35, 0.62), roughness=0.3)
`);

view(made);
document.querySelector("#size").textContent = made.size.map((v) => Math.round(v)).join(" × ") + " mm";
for (const b of document.querySelectorAll("[data-save]")) b.onclick = () => made.save(b.dataset.save, "cup");
</script>
</body>
</html>
```

- **Copy these lines as they are in `index.html`, `made` included, whatever the object is.** What changes: the program between the backquotes, the title, and the name given to `made.save`.
- `solid(program, { pieces })` builds it. `pieces` is how many separate pieces it should have: 1, or 2 for a box and its
  lid beside it. It returns `object` (a three.js group, in metres, y up), `size` ([x, y, z] in your unit), `problems`,
  and `save("stl" | "3mf" | "step" | "obj" | "glb", name)`.
- `const shown = view(made)`, or `view([a, b], { background: 0x20242b, turn: false })`, shows it: ground, light, shadow,
  mouse. Once per page. It returns `{ scene, camera, renderer, controls, show }` to add to.
- `vendor/` appears by itself. **Never create, read, edit or list it.** Never a CDN, never npm.
- A slider that changes a size: put the number in the program with `${width}`, build again on the slider's `change`, then
  `shown.show(made)`.

## Where things are: the mistake to avoid

**z is up. A shape is CENTRED on `at` (0,0,0 if absent), so `box(60, 40, 10)` goes from z = -5 to z = 5.**

- `z0=` is the height of its bottom: `box(60, 40, 10, z0=0)` stands on the ground, `z0=10` stands on that one. **Write
  `z0=` on every box, cyl and cone that stands or is stacked.** `at=(x, y, z)` moves the centre; use one or the other.
- Every part must touch the next one: the same height exactly, or 0.2 mm inside. A handle's two ends go **into** the
  wall. If something floats, `solid()` writes an error that says which piece, from where to where.
- Work the heights out first, in names: `seat_z = 440`, `leg_h = seat_z - 20`.

## The language

One line, one part: `name = shape(…) | operation(…) | operation(…)`. Numbers, `+ - * /`, `sin cos sqrt pi min max`,
`#` comments, `legs = union([leg(x, y) for (x, y) in [(0, 0), (90, 0)]])` for several copies (a list alone is not a part), `def leg(x, y) = box(30, 30, 420, at=(x, y, 210))`. **A name that starts with
`_` is a helper and is not shown**; every other name is a part of the object. `rot` takes degrees; **`sin` and `cos` take radians:
write `cos(rad(72 * i))`.**

| Shapes | |
|---|---|
| `box(sx, sy, sz)` `cyl(r, h, segs=32, axis=z)` `cone(r0, r1, h)` `pipe(r_out, r_in, h)` | centred; `z0=` for the bottom |
| `sphere(r)` `ellipsoid(rx, ry, rz)` `capsule(r, h)` `torus(R, r)` | `cyl(r, h, segs=6)` is a hexagon |
| `gear(teeth, module=2, h=8, bore=5)` | outer radius: `module * (teeth + 2) / 2` |
| `extrude2d([(x, y), …], d0=0, d1=5, plane="xy")` | a flat outline made thick; `plane="xz"` for a profile seen from the front |
| `revolve([(r, z), …], segs=64)` | a turned shape: a vase, a bottle, a knob |
| `loft([(z, [(x, y), …]), …])` | from one outline to the next, as many points in each: `loft([(z, [(30*cos(rad(60*i + z)), 30*sin(rad(60*i + z))) for i in range(6)]) for z in range(0, 91, 10)])` twists. **A point has its own brackets, also in a list** |
| `tube([(x, y, z), …], r=4)` | a round bar along points, **full**: a handle, a hook. A spout or a tap that must pour has a hole: `_bore = tube([…], r=2.5)` on the same points, its two ends 5 longer, then `| add(_spout) | cut(_bore)` on the body. **Its first point is in the hollow, 8 or more before the wall:** a bar that starts inside the wall leaves a hole beside it |
| `thread(r_minor, r_major, pitch, turns)` `text3d("WORD", height=8, depth=2)` | the word is centred, its bottom at z = 0 |

| Operations, after a bar | |
|---|---|
| `add(b)` `cut(b)` `intersect(b)` | `cut(_hole, at=[(x, y, z), …])` cuts it at several places |
| `shell(3)` | hollow, 3 thick, open at the top; `shell(3, open_top=false)` closed |
| `bevel(vertical, 2, segs=4)` | rounded edges: `vertical`, `top_rim`, `bottom_rim`, `sharp`, `all` |
| `move(x, y, z)` `rot(rx, ry, rz)` `scale(sx, sy, sz)` `mirror(x)` | |
| `radial(6, r=20)` `array(5, (12, 0, 0))` | copies around z, copies in a row |
| `mat("oak", color=(0.7, 0.5, 0.3), metallic=0, roughness=0.6)` | colours from 0 to 1 |

## Three that are right

```sculta
units("mm")
_hole = cyl(5, 20)
gear = gear(24, module=2.5, h=8, bore=6) | cut(_hole, at=[(17*cos(rad(72*i)), 17*sin(rad(72*i)), 0) for i in range(5)]) | mat("steel", color=(0.62, 0.65, 0.7), metallic=0.9, roughness=0.35)
```

```sculta
units("mm")
wall = 2
_lip = cyl(30 - wall - 0.3, 6, z0=0, segs=64) | shell(2)
box_ = cyl(30, 40, z0=0, segs=64) | shell(wall) | mat("body", color=(0.9, 0.55, 0.2))
lid = cyl(30, 4, z0=0, segs=64, at=(75, 0, 2)) | add(_lip | move(75, 0, 3.8)) | mat("lid", color=(0.2, 0.3, 0.35))
```

A box and its lid beside it: `solid(program, { pieces: 2 })`. The lip is 0.3 mm smaller than the hole, or it would not fit.
**Any lid that comes off (a teapot, a jar) is a second piece too: `{ pieces: 2 }`.** Shown on its pot, it sits 0.3 mm above the rim: touching it, the two print as one solid that never opens.

```sculta
units("mm")
plate = box(70, 22, 3, z0=0) | bevel(vertical, 4, segs=6) | cut(cyl(3, 10, at=(-29, 0, 0))) | mat("plate", color=(0.12, 0.14, 0.18))
word = text3d("ATELIER", height=8, depth=2) | move(4, 0, 2.8) | mat("word", color=(1, 0.8, 0.2))
```

## To print it

- Walls of 1.6 mm at least; 0.3 mm between two parts that slide into each other; a flat face on the ground.
- Overhangs of more than 45° need supports: tilt or thicken, or say it.
- Say the real size in millimetres. A phone stand is about 80 × 90 × 100 mm, a cup 80 × 90, a chair 450 × 450 × 850.

## Before you finish

Read your numbers once more: does each part touch the next, at which height? Then say in a few lines: what it is, its
size, which numbers to change, and which button saves it for the printer. Say *check it in your slicer before printing*.
