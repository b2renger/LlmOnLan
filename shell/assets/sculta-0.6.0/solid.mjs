// LlmOnLan's own file, beside sculta's (lib/, wasm/, unmodified). One call builds a solid object from a program in
// sculta's language, says in words what is wrong with it, and gives three.js something to show and a file to print.
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { loadSculta } from './lib/edge.mjs';

const ALL = 'all_parts_together';
const TYPES = { stl: 'model/stl', '3mf': 'model/3mf', step: 'model/step', obj: 'model/obj', glb: 'model/gltf-binary' };
const mm = (v) => String(Math.round(v * 10) / 10);

/** The separate pieces of a mesh, largest first: what holds together shares its corners. The inside of a closed hollow
 *  object is a surface of its own, turned inwards (its volume is negative): not a piece. */
function piecesOf({ positions, indices }) {
  const up = Array.from({ length: positions.length / 3 }, (_, i) => i);
  const root = (i) => { while (up[i] !== i) i = up[i] = up[up[i]]; return i; };
  for (let t = 0; t < indices.length; t += 3) { up[root(indices[t])] = root(indices[t + 1]); up[root(indices[t + 1])] = root(indices[t + 2]); }
  const boxes = new Map();
  for (let i = 0; i < up.length; i++) {
    const b = boxes.get(root(i)) || { volume: 0, min: [Infinity, Infinity, Infinity], max: [-Infinity, -Infinity, -Infinity] };
    for (let a = 0; a < 3; a++) { const v = positions[i * 3 + a]; b.min[a] = Math.min(b.min[a], v); b.max[a] = Math.max(b.max[a], v); }
    boxes.set(root(i), b);
  }
  const at = (i, a) => positions[indices[i] * 3 + a];
  for (let t = 0; t < indices.length; t += 3) {
    const [ax, ay, az, bx, by, bz, cx, cy, cz] = [0, 1, 2].flatMap((k) => [at(t + k, 0), at(t + k, 1), at(t + k, 2)]);
    boxes.get(root(indices[t])).volume += (ax * (by * cz - bz * cy) + ay * (bz * cx - bx * cz) + az * (bx * cy - by * cx)) / 6;
  }
  const size = (b) => (b.max[0] - b.min[0]) * (b.max[1] - b.min[1]) * (b.max[2] - b.min[2]);
  return [...boxes.values()].filter((b) => b.volume > 0).sort((a, b) => size(b) - size(a));
}

/**
 * Build `code`. `pieces`: how many separate pieces it should have (a box and its lid beside it: 2).
 * Throws with the line of the program when sculta refuses it. What is wrong with an object that was built goes to
 * `problems` and to the console as an error, so the check that follows a reply shows it.
 */
export async function solid(code, { pieces = 1 } = {}) {
  const engine = await loadSculta();
  const session = engine.createSession();
  try {
    const made = session.eval(code, { strict: true });
    // A part used up to make another (what cut a hole, a handle joined to its cup) is not an object of its own; sculta
    // would draw it again, and a hole would look filled.
    const used = new Set(session.syncStatus().consumed_helpers || []);
    const names = Object.keys(made.parts || {}).filter((n) => !used.has(n));
    if (!names.length) throw new Error('the program makes no part: name = box(…)');
    if (used.size) session.eval([...used].map((n) => `del("${n}")`).join('\n'), { strict: true });
    const glb = session.exportSceneBytes('glb');
    const whole = session.eval(`${ALL} = union([${names.join(', ')}])`, { strict: true }).parts[ALL];
    const files = Object.fromEntries(Object.keys(TYPES).filter((f) => f !== 'glb').map((f) => [f, session.exportBytes(f, { part: ALL })]));
    const problems = [];
    const found = piecesOf(session.exportIndexedTriangles({ part: ALL }));
    if (found.length !== pieces) {
      const loose = found.slice(pieces, pieces + 3).map((b) => `one from (${b.min.map(mm)}) to (${b.max.map(mm)})`);
      problems.push(found.length > pieces
        ? `the object is in ${found.length} separate pieces instead of ${pieces}: something floats. The largest goes from (${found[0].min.map(mm)}) to (${found[0].max.map(mm)}); loose: ${loose.join('; ')}${found.length > pieces + 3 ? '; and more' : ''}. Move each until it touches (x, y, z; a box sits on z with z0=)`
        : `the object is in ${found.length} piece${found.length > 1 ? 's' : ''} instead of ${pieces}: two parts that should be apart touch`);
    }
    if (!whole.watertight) problems.push('the surface has holes: it cannot be printed');
    for (const p of problems) console.error(`solid: ${p}`);
    const { scene: object } = await new GLTFLoader().parseAsync(glb.slice().buffer, '');
    object.traverse((o) => { if (o.isMesh) { o.castShadow = o.receiveShadow = true; } });
    /** Save as stl, 3mf, step, obj (every part joined, in the program's unit) or glb (the colours, in metres). */
    const save = (format = 'stl', name = 'object') => {
      const a = document.createElement('a');
      a.href = URL.createObjectURL(new Blob([format === 'glb' ? glb : files[format]], { type: TYPES[format] }));
      a.download = `${name}.${format}`;
      a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 10000);
    };
    return { object, size: whole.size, pieces: found.length, volume: whole.volume, problems, save };
  } catch (e) {
    throw new Error(`solid: ${e.message}`);
  } finally {
    session.free();
  }
}

/** What a metal or a glaze reflects: a pale room with a lamp and two windows. Without it a metal is black. */
function room(renderer) {
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0xb9b5ac);
  for (const [w, h, d, x, y, z, light] of [[8, 0.1, 8, 0, 9, 0, 9], [0.1, 6, 7, -9, 3, 2, 5], [7, 6, 0.1, 3, 3, -9, 3], [20, 0.1, 20, 0, -6, 0, 0.35]]) {
    const panel = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), new THREE.MeshBasicMaterial({ color: new THREE.Color(light, light, light) }));
    panel.position.set(x, y, z);
    scene.add(panel);
  }
  return new THREE.PMREMGenerator(renderer).fromScene(scene, 0.03).texture;
}

/**
 * Show one or several objects on the ground, lit, to turn with the mouse. Gives { scene, camera, renderer, controls,
 * show }: `show(objects)` puts others in their place (a slider that changes a size), under the same view.
 */
export function view(objects, { parent = document.body, background = 0xe9e6df, turn = true } = {}) {
  const renderer = new THREE.WebGLRenderer({ antialias: true });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  renderer.shadowMap.enabled = true;
  renderer.toneMapping = THREE.NeutralToneMapping;
  renderer.domElement.style.display = 'block';
  parent.append(renderer.domElement);
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(background);
  scene.environment = room(renderer);
  scene.environmentIntensity = 0.55;
  const held = new THREE.Group();
  scene.add(held);
  const show = (next) => {
    held.clear();
    held.position.set(0, 0, 0);
    for (const o of [next].flat()) held.add(o.object || o);
    const box = new THREE.Box3().setFromObject(held);
    const middle = box.getCenter(new THREE.Vector3());
    held.position.set(-middle.x, -box.min.y, -middle.z);
    return box;
  };
  const size = show(objects).getSize(new THREE.Vector3());
  const r = size.length() / 2;
  const camera = new THREE.PerspectiveCamera(35, 1, r / 50, r * 50);
  camera.position.set(r * 2.2, r * 1.9, r * 2.9);
  const controls = new OrbitControls(camera, renderer.domElement);
  controls.target.set(0, size.y / 2, 0);
  Object.assign(controls, { enableDamping: true, autoRotate: turn, autoRotateSpeed: 1.2, maxPolarAngle: Math.PI / 2 });
  scene.add(new THREE.HemisphereLight(0xffffff, 0x8c8577, 0.7));
  const sun = new THREE.DirectionalLight(0xffffff, 2.2);
  sun.position.set(r * 2, r * 4, r * 1.5);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  Object.assign(sun.shadow.camera, { left: -r * 2, right: r * 2, top: r * 2, bottom: -r * 2, near: r / 10, far: r * 10 });
  sun.shadow.normalBias = r / 200;
  scene.add(sun);
  const ground = new THREE.Mesh(new THREE.CircleGeometry(r * 20, 64), new THREE.ShadowMaterial({ opacity: 0.22 }));
  ground.rotation.x = -Math.PI / 2;
  ground.receiveShadow = true;
  scene.add(ground);
  const fit = () => {
    const w = parent === document.body ? innerWidth : parent.clientWidth;
    const h = parent === document.body ? innerHeight : parent.clientHeight || innerHeight;
    camera.aspect = w / h || 1;   // a Preview still opening is 0 px wide
    camera.updateProjectionMatrix();
    renderer.setSize(w, h);
  };
  fit();
  addEventListener('resize', fit);
  renderer.setAnimationLoop(() => { controls.update(); renderer.render(scene, camera); });
  return { scene, camera, renderer, controls, show };
}
