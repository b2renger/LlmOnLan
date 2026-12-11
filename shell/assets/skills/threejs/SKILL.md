---
name: threejs
description: >
  3D scenes in a page with three.js r187: objects, lights and shadows, a solar system, a room, a turning model, a small
  3D game, orbit or first-person controls, a glTF model from the project. Use when the user asks for 3D, a 3D scene,
  three.js, or 3D objects to turn with the mouse, and before changing a page that already imports three.js. En
  français : une scène 3D, des objets en 3D, un système solaire, une pièce en 3D, un modèle 3D, three.js, ou une page
  qui utilise déjà three.js à modifier. Not for CSS 3D transforms, a 2D canvas or a p5 sketch, nor a shader background.
license: MIT
---

# three.js scenes

Adapted from three.js's own instructions for language models (`docs/llms.txt` at r187, MIT) and from CloudAI-X
`threejs-skills` (`threejs-fundamentals`, MIT): its first scene and its list of mistakes, cut to what this project's
pages need. Everything runs in the Preview and on a closed network: nothing from the internet.

## Where three.js is: read this first

This project serves three.js r187 itself. **Never a CDN, never npm, never a build step.** Every page starts with this
import map, before any module script, exactly:

```html
<script type="importmap">
{ "imports": { "three": "./vendor/three/three.module.js", "three/addons/": "./vendor/three/" } }
</script>
```

- `import * as THREE from "three";` then the addons that exist here, and only these:
  `three/addons/controls/OrbitControls.js`, `three/addons/controls/PointerLockControls.js`,
  `three/addons/loaders/GLTFLoader.js`, `three/addons/utils/BufferGeometryUtils.js`,
  `three/addons/utils/SkeletonUtils.js`.
- No TextGeometry or FontLoader, no TransformControls, no post-processing, no WebGPURenderer or TSL: build what is
  missing from the core (geometries, groups, materials, lights).
- `vendor/three/` appears in the project by itself the first time the Preview opens the page. **Never create, read,
  edit, list or search it**: it is 2 MB of library and reading it fills your memory. Never write those files yourself.
- The paths are relative to the page: `index.html` at the project's root uses `./vendor/three/`; a page in a
  subfolder uses `../vendor/three/`.

## A first scene

```html
<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Scene</title>
<style>html, body { margin: 0; height: 100%; overflow: hidden; } canvas { display: block; }</style>
<script type="importmap">
{ "imports": { "three": "./vendor/three/three.module.js", "three/addons/": "./vendor/three/" } }
</script>
</head>
<body>
<script type="module">
import * as THREE from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";

const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
renderer.setSize(innerWidth, innerHeight);
document.body.appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x111318);
const camera = new THREE.PerspectiveCamera(60, innerWidth / innerHeight, 0.1, 1000);
camera.position.set(0, 2, 6);

const controls = new OrbitControls(camera, renderer.domElement);
controls.enableDamping = true;

scene.add(new THREE.HemisphereLight(0xffffff, 0x445566, 1.5));
const sun = new THREE.DirectionalLight(0xffffff, 2);
sun.position.set(3, 5, 4);
scene.add(sun);

const box = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshStandardMaterial({ color: 0x3a86ff }));
scene.add(box);

const timer = new THREE.Timer();
timer.connect(document);
renderer.setAnimationLoop(() => {
  timer.update();
  box.rotation.y += timer.getDelta();
  controls.update();
  renderer.render(scene, camera);
});

addEventListener("resize", () => {
  camera.aspect = innerWidth / innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(innerWidth, innerHeight);
});
</script>
</body>
</html>
```

## Rules

1. **The loop:** `renderer.setAnimationLoop(fn)`, never your own `requestAnimationFrame`. Time from `THREE.Timer`:
   `timer.update()` first in each frame, then `timer.getDelta()` or `timer.getElapsed()` (seconds).
2. **Light:** `MeshStandardMaterial` is black without light. Always a `HemisphereLight` or `AmbientLight` plus a
   `DirectionalLight`. Light units are physical: a `PointLight` or `SpotLight` a few metres away needs an intensity
   around 20 to 200; `MeshBasicMaterial` ignores light (for glowing things: a sun, a screen).
3. **The size:** fill the window and follow `resize` (above). The Preview may show the page at a phone's, a tablet's
   or a projector's size.
4. **Shadows:** `renderer.shadowMap.enabled = true`, `light.castShadow = true`, then `castShadow` and `receiveShadow`
   on the meshes; the default `PCFShadowMap` is already soft.
5. **Colours:** leave `renderer.outputColorSpace` alone (sRGB is the default). A colour texture needs
   `texture.colorSpace = THREE.SRGBColorSpace`.
6. **Picking with the mouse:** a `Raycaster` with coordinates from the canvas's own rectangle:
   `x = (e.clientX - r.left) / r.width * 2 - 1`, `y = -(e.clientY - r.top) / r.height * 2 + 1`.
7. **First person:** `PointerLockControls` locks the mouse only from a click (`controls.lock()` in a click handler);
   show a "click to play" message until `lock` fires; move with the keyboard in the loop.
8. **Models:** `GLTFLoader` only for a `.glb` or `.gltf` file that is in the project (the person added it); never a
   URL from the internet. Without a file, build the object from boxes, spheres, cylinders, cones and `Group`s.
9. **Text in the scene:** no fonts here. Draw the text on a 2D canvas and use it as a `THREE.CanvasTexture` on a plane
   or a `Sprite`, or put HTML over the canvas.
10. **School laptops:** pixel ratio capped at 2, as above; many copies of one object: `InstancedMesh`; one geometry and
    one material shared by many meshes; modest segment counts (a sphere: 32 by 16).
11. **Many planets, wheels, arms:** put each moving part in a `Group` and turn the group; a child turns with its
    parent (a moon in its planet's group).

## Mistakes to avoid

- `<script src=".../three.min.js">` → the import map above and `type="module"`: the old builds were removed in r161.
- An addon imported from three's old examples path → `three/addons/...`: only `three/addons/` is mapped.
- `new THREE.Clock()` → `new THREE.Timer()`: Clock is deprecated since r183 and warns.
- `THREE.PCFSoftShadowMap` → leave the default `PCFShadowMap`: the soft one was removed.
- `renderer.outputEncoding`, `THREE.sRGBEncoding`, `physicallyCorrectLights`, `useLegacyLights`: gone; delete the line.
- `mesh.layers.set(1)` → `mesh.layers.enable(1)`: `set` takes the mesh off layer 0, where the camera looks.
- A panorama as `scene.background` without `texture.mapping = THREE.EquirectangularReflectionMapping`: it draws flat.
- Removing an object: also `geometry.dispose()`, `material.dispose()` and each texture's `dispose()`.

## When you finish

Say in a few lines what the scene shows, how to move in it (drag to turn, wheel to zoom, keys), and which constants
change its look: colours, sizes, speeds, light.
