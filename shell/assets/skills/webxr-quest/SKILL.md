---
name: webxr-quest
description: >
  Mixed or virtual reality in a page, for a Meta Quest headset (WebXR, three.js r187): objects in the real room, hidden
  behind real furniture, put on a real table, taken, turned, touched with the bare hands; a VR room to stand in. Use when
  the user names a headset, a Quest, VR, AR, XR, mixed reality or hand tracking. En français : casque, Quest, réalité
  mixte, virtuelle ou augmentée, prendre avec les mains. Not for a 3D scene on a screen.
license: MIT
---

# A page for a Quest headset

LlmOnLan's own skill. One `index.html`: a 3D scene on a screen, and a button that opens it in the headset. Load no other
skill. Choose the start:

- **Something is taken, moved, touched or pressed with the hands**, or the user wants the example: *Used with the hands*,
  below. Never write the hands yourself.
- **One only looks** (a ball behind the furniture, a room to stand in): *The page*.

## Where three.js is

The project serves three.js r187, by the import map below. **Never a CDN, npm or a build step**; no model, sound or
font from the web. `vendor/three/` comes by itself when the Preview opens the page: never create, read, list or
search it. **`ARButton`, `VRButton`, `XRButton`, `XRControllerModelFactory`, `XRHandModelFactory` are not there**: use
what is below. For a `.glb` of the project: `three/addons/loaders/GLTFLoader.js`.

## The page: to look at

Change the scene, the texts (in the user's language) and the buttons (drop the mode nobody asked for). Keep the rest.

```html
<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Mixed reality</title>
<style>
html, body { margin: 0; height: 100%; overflow: hidden; background: #1b2230; } canvas { display: block; }
#bar { position: fixed; inset: auto 16px 16px; display: flex; flex-wrap: wrap; gap: 8px; align-items: center; font: 16px system-ui, sans-serif; color: #fff; }
#bar button { font: inherit; padding: 12px 20px; cursor: pointer; }
#say { background: #000b; padding: 8px 12px; } #say:empty { display: none; }
</style>
<script type="importmap">
{ "imports": { "three": "./vendor/three/three.module.js", "three/addons/": "./vendor/three/" } }
</script>
</head>
<body>
<div id="bar"><span id="say" role="status"></span></div>
<script type="module">
import * as THREE from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";

const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
renderer.xr.enabled = true;
document.body.prepend(renderer.domElement);

// 1 unit is 1 metre. The person stands at 0, 0, 0 on the floor (y = 0) and looks towards -z.
const scene = new THREE.Scene();
const sky = new THREE.Color(0x1b2230);
const camera = new THREE.PerspectiveCamera(60, 1, 0.05, 50);
const controls = new OrbitControls(camera, renderer.domElement);
scene.add(new THREE.HemisphereLight(0xffffff, 0x667788, 2));
const sun = new THREE.DirectionalLight(0xffffff, 2);
sun.position.set(2, 4, 1);
scene.add(sun);

// The floor we draw, for a screen and for VR. In mixed reality the real one is there.
const room = new THREE.Group();
const floor = new THREE.Mesh(new THREE.CircleGeometry(4, 48), new THREE.MeshStandardMaterial({ color: 0x4a5563 }));
floor.rotation.x = -Math.PI / 2;
room.add(floor);
scene.add(room);

const ball = new THREE.Mesh(new THREE.SphereGeometry(0.15, 32, 16), new THREE.MeshStandardMaterial({ color: 0xff7a1a }));
scene.add(ball);

const say = (text) => { document.getElementById("say").textContent = text; };
function onScreen() {   // at the start, and when the headset is left
  scene.background = sky;
  room.visible = true;
  camera.position.set(0, 1.6, 1.5);
  controls.target.set(0, 0.8, -2);
  controls.update();
  fit();
}
function fit() {
  if (renderer.xr.isPresenting) return;
  camera.aspect = innerWidth / innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(innerWidth, innerHeight);
}
addEventListener("resize", fit);
onScreen();

let mixed = false, depth = false;
const vr = { optionalFeatures: ["local-floor"] };
const ar = { optionalFeatures: ["local-floor", "depth-sensing"],
  depthSensing: { usagePreference: ["gpu-optimized"], dataFormatPreference: [] } };
renderer.xr.addEventListener("sessionstart", () => {
  mixed = renderer.xr.getEnvironmentBlendMode() !== "opaque";
  depth = false;
  say("");
  if (mixed) { scene.background = null; room.visible = false; }
});
renderer.xr.addEventListener("sessionend", () => {
  onScreen();
  if (mixed) say(depth ? "Depth: on. Real things can hide the scene." : "Depth: off. Allow this site's spatial data, then enter again.");
});

async function enterButton(mode, init, label) {
  if (!(await navigator.xr?.isSessionSupported(mode).catch(() => false))) return false;
  const button = document.createElement("button");
  button.textContent = label;
  button.onclick = async () => {
    let session = null;
    try {
      session = await navigator.xr.requestSession(mode, init);   // first in the click: nothing awaited before it
      await renderer.xr.setSession(session);
    } catch (e) {
      if (session) session.end().catch(() => {});
      say(`The headset did not open the scene (${e.message}). Press again, and allow what it asks.`);
    }
  };
  document.getElementById("bar").prepend(button);
  return true;
}
if (!isSecureContext) {
  say(`On a headset, this address must be trusted first: open chrome://flags, search "insecure", type ${location.origin} under "Insecure origins treated as secure", choose Enabled, then Relaunch.`);
} else {
  const found = [await enterButton("immersive-vr", vr, "Enter in VR"), await enterButton("immersive-ar", ar, "Enter in mixed reality")];
  if (!found.includes(true)) say("No headset here: drag to turn the scene. Open this page in the headset's browser to enter it.");
}

const timer = new THREE.Timer();   // no timer.connect(document) here: a headset may hide the page, and time would stop
let t = 0;
renderer.setAnimationLoop((time, frame) => {
  timer.update();
  t += Math.min(timer.getDelta(), 0.1);
  ball.position.set(Math.sin(t) * 1.2, 0.6, -2);
  const real = renderer.xr.getDepthSensingMesh();   // the real room's depth, once the headset gives it
  if (real) { depth = true; real.material.colorWrite = false; }   // keep: Chrome refuses to draw it otherwise
  if (!renderer.xr.isPresenting) controls.update();
  renderer.render(scene, camera);
});
</script>
</body>
</html>
```

## Behind real things: depth

- **three.js does it**, with `depth-sensing` and the two `real` lines of the loop: the room's depth is drawn first, so what
  is farther than a chair is hidden by the chair. Write no shader.
- Only in `immersive-ar`. Always in `optionalFeatures`: a refused *required* feature opens nothing.
- What must stay visible (a panel): `material.depthTest = false` and a high `renderOrder`. It reaches about 5 metres.

## Used with the hands: start from the finished scene

LlmOnLan brings a page that works: a stage designer's model on the real table. Its pieces are pinched and put elsewhere,
two hands scale and turn it, a finger presses buttons, a palm wakes lamps; controllers and the mouse do it too.

1. `files`: action `copy`, path `skill:webxr-quest/hands.html`, to `index.html` (taken? `move` it first).
2. **The user wants the example itself:** put `WORDS`, `<title>` and `lang` in the user's language, and stop here.
3. Else `read` it with `limit: 245`: part 1, THE SCENE. Parts 2 to 4 work for any scene: never read or change them.
4. Replace part 1's things by yours with `edit`, block by block: nothing of the stage stays. `WORDS`, `<title>`, `lang` too.

Parts 2 to 4 use these names: `scene`, `model`, `room`, `RADIUS`, `facing`, `back`, `solids` (what a piece can stand on,
or `[]`), `handle` (or `null`), `everyFrame`, `WORDS.screen .ar .vr .depth .noDepth`, and:

- `take(thing, x, y, z, turn, floats)`: a mesh or group. Let go, it falls on what is below; `floats` true
  (planets, letters in the air): it stays where it is left.
- `button(cap, act)`, as in `addButton`. `touch(thing, act)`: a fingertip comes into it.
- `near(thing, (n) => …)`: each frame, n from 0 to 1 as an open palm comes near (a flower opens).

Metres, within reach of a seated person: `model` 40 to 60 cm wide, `RADIUS` half of it, a piece 3 to 12 cm. All is in
`model`, but buttons. On a table, y = 0 is its top. In the air: `room` empty, `handle` null, things at y = 0.2 to 0.5.
Stay under 100 meshes (`piece` joins shapes in one), 100,000 triangles, one shadow.

## On a real table: hit test, anchors, planes

Add `"hit-test"`, `"anchors"`, `"plane-detection"` to `ar.optionalFeatures`, only those used.

```js
let hits = null;   // where the person looks
renderer.xr.addEventListener("sessionstart", async () => {
  const s = renderer.xr.getSession();
  if (s.enabledFeatures?.includes("hit-test")) hits = await s.requestHitTestSource({ space: await s.requestReferenceSpace("viewer") });
});
renderer.xr.addEventListener("sessionend", () => { hits = null; });
// In the loop, before render. mark: a ring lying flat, with mark.matrixAutoUpdate = false.
const pose = hits && frame?.getHitTestResults(hits)[0]?.getPose(renderer.xr.getReferenceSpace());
mark.visible = !!pose;
if (pose) mark.matrix.fromArray(pose.transform.matrix);   // on "select", copy the object there with mark.matrix.decompose(...)
```

- **Anchor** (stays at its real place): in the loop only, `frame.getHitTestResults(hits)[0].createAnchor().then((a) => {
  anchor = a; })`, then each frame `frame.getPose(anchor.anchorSpace, renderer.xr.getReferenceSpace())`.
- **Planes** (the walls and tables of the headset's room setup): `renderer.xr.addEventListener("planesdetected", (e) =>
  …)`; `e.data.detectedPlanes` is a Set; a plane has `orientation`, `polygon`, `semanticLabel`, and its place is
  `e.data.getPose(plane.planeSpace, renderer.xr.getReferenceSpace())`.

## When you finish

Say what the scene shows, what each gesture does, and how to open it: **Share on the LAN**, then that address in the
headset's browser; the page says how to trust it. Say that you have not seen it in a headset.
