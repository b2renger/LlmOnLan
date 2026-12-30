---
name: computer-box
description: >
  Turn a page, a three.js scene or a p5 sketch into a box of LlmOnLan's Computer (its node graph), or build a small
  graph of Computer boxes: a scene fed by a Receive or a Code box, a result sent by a Send box. Use when the user asks
  for something to work in the Computer, as a Computer box, a Preview box or a graph. En français : dans le Computer,
  une boîte du Computer, un graphe, des nœuds. Not for a page that only runs in the project's Preview.
license: MIT
---

# A Computer box

LlmOnLan's own skill. The Computer is the app's node graph: boxes joined by arrows. A **Preview box** draws code in a
sandbox that is not the project's Preview, so a project's page does not run there as it is. This skill says what to
change, and how to place the result in a graph.

## What the box's sandbox has

- **What its kind needs, and no more:** in a `three` box, three.js r160 as the global `THREE`; in a `p5` box, p5.js in global
  mode. **d3** 7.9 is there in any box whose code names `d3.`. There is no physics library: write the few lines it takes.
- **No `import`, no import map, no `vendor/` folder, no network, no files.** A texture, a model, a font, a sound or
  JSON from the project cannot load: everything the scene needs is in its code.
- **No three.js add-on:** no loaders, no `TextGeometry`, no `EffectComposer`, no other controls. `OrbitControls`
  is replaced by `lol.orbit(camera)`: in a box set to **Live**, drag turns, the wheel zooms and a right-drag pans.
- **The box's own size:** `window.innerWidth` × `window.innerHeight` are the box's (400 × 300 by default).
- **One script:** plain JavaScript for a `three` or `p5` box, never HTML around it.

## A three.js page → a `three` box

1. Remove the import map, every `import` line, `vendor/three/` and every add-on; write `THREE.` before each class.
2. Replace `new OrbitControls(camera, renderer.domElement)` with `lol.orbit(camera);` right after the camera.
3. Size from `window.innerWidth` and `window.innerHeight`; no resize handler is needed.
4. Run at the top level (no `onload`), render once, then animate with `requestAnimationFrame`.
5. A picture or a texture from a file becomes a colour, a `THREE.CanvasTexture` drawn with a 2D canvas, or simple
   geometry. Text on screen: draw it on a canvas and use it as a `CanvasTexture`.
6. `MeshStandardMaterial` needs light: an `AmbientLight` and a `DirectionalLight`.

The shape that always draws:

```js
const W = window.innerWidth, H = window.innerHeight;
const scene = new THREE.Scene();
scene.background = new THREE.Color(0x10213a);
const camera = new THREE.PerspectiveCamera(50, W / H, 0.1, 100);
camera.position.set(0, 1.5, 6);
camera.lookAt(0, 0, 0);
lol.orbit(camera);
const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setSize(W, H);
document.body.appendChild(renderer.domElement);
scene.add(new THREE.AmbientLight(0xffffff, 0.5));
const sun = new THREE.DirectionalLight(0xffffff, 1.5);
sun.position.set(3, 4, 5);
scene.add(sun);
const planet = new THREE.Mesh(new THREE.SphereGeometry(1, 32, 16), new THREE.MeshStandardMaterial({ color: 0x4f8cff }));
scene.add(planet);
const moon = new THREE.Mesh(new THREE.SphereGeometry(0.25, 16, 8), new THREE.MeshStandardMaterial({ color: 0xdddddd }));
scene.add(moon);
let t = 0;
function animate() {
  requestAnimationFrame(animate);
  t += 0.01;
  planet.rotation.y += 0.01;
  moon.position.set(Math.cos(t) * 2.2, 0.3, Math.sin(t) * 2.2);
  renderer.render(scene, camera);
}
renderer.render(scene, camera);
animate();
```

## Other pages

- **A p5 sketch → a `p5` box:** global mode with `setup()` and `draw()`, `createCanvas(windowWidth, windowHeight)`;
  no `loadImage` or `loadFont` of a file.
- **Markup → an `svg` box** (one `<svg>` with a `viewBox`), or an **`html` box**: a fragment, its CSS in one `<style>`,
  no link to a file or the internet. It is drawn as a picture: its `<script>`s run only when the person sets the box
  **Live**. What moves belongs in `p5` or `three`.
- **A sum, a sort, a choice → a `code` box:** the body of `(inputs) => value`. `inputs.in` is an array, one entry per
  arrow in arrival order; end with `return`.

## Data from other boxes

A Preview box draws its own code until something arrives on its **content** arrow; then it draws what arrived, as
code. So to show a number from another box (a board's reading from a **Receive** box, a count), put a `code` box
between them: it reads the value and returns the scene's whole code with the number written in.

```js
const r = inputs.in.find((v) => v && typeof v === 'object') || {};
const h = Math.max(0.1, Math.min(4, Number(r.light) / 256 || 0.1));
return 'const W = window.innerWidth, H = window.innerHeight;\n' +
  'const scene = new THREE.Scene();\n' +
  'const camera = new THREE.PerspectiveCamera(50, W / H, 0.1, 100); camera.position.set(0, 2, 6); lol.orbit(camera);\n' +
  'const renderer = new THREE.WebGLRenderer({ antialias: true }); renderer.setSize(W, H); document.body.appendChild(renderer.domElement);\n' +
  'scene.add(new THREE.AmbientLight(0xffffff, 0.6)); const l = new THREE.DirectionalLight(0xffffff, 1.2); l.position.set(2, 4, 3); scene.add(l);\n' +
  'const bar = new THREE.Mesh(new THREE.BoxGeometry(1, ' + h + ', 1), new THREE.MeshStandardMaterial({ color: 0xffc145 }));\n' +
  'bar.position.y = ' + (h / 2) + '; scene.add(bar); renderer.render(scene, camera);\n';
```

Wire it into a `three` box (a Preview box that reads three.js), which draws it. A board sends `{"light": 512}` as one JSON line; the Receive
box hands it on as data.

## Placing it in the Computer

**When you have the `mcp__computer__*` tools** (the person switched on *Use the Computer*):

1. `new_graph` with a title, or `list_graphs` then `open_graph`.
2. `add_box` with `type` from `list_box_types`: `three`, `p5`, `svg`, `html`, `markdown` (Preview boxes; settings
   `{"source": "<the code>"}`), `code` (`{"code": "<the body>", "about": "<what it does, in words>"}`), `note`
   (`{"text": "…"}`), `receive`, `send`. It returns the box's id.
3. `connect_boxes` with `from`, `to` and `port`: a Preview's input is `content`, a Code box's is `in`, a Send box's
   is `in`.
4. `run_graph`: how the run `ended`, and each box's state, value and error (`read_graph` later, when it says it still runs). Fix with `set_box`,
   `remove_box` or `remove_arrow` (each arrow has its id in `read_graph`), and run again.

What only a person does, so say it in your answer: choose the USB board of a Receive or a Send box (the tool leaves
it "for a person"), arm the outputs (a Send box is a dry run until then), and run a graph that came from a file. While
the outputs are armed, no tool may change or run a graph: tell the person.

**Without those tools:** write the box's code in a file of the project, such as `computer/scene.js`, and tell the
person: in the Computer, **＋ ▸ three.js scene** (or *p5.js sketch*), then **Edit code** on the box, and paste it.
For a graph, list the boxes and arrows in your answer, and say that with **⋯ ▸ Use the Computer** on (the
project's panel) you can build it in the Computer.

## Before you finish

- No `import`, no `vendor/`, no add-on, no URL, no file read in the box's code.
- `THREE.` before every class; `lol.orbit(camera)` instead of OrbitControls; the size from `window`.
- The project's own page is unchanged unless the person asked: the box's code is a second file.
