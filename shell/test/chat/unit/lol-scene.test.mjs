// assets/agent-page/lol-scene.mjs, the 3D shots of a film (LOL_MOTION_PLAN step 7a), with the three.js the client ships, in Node: no
// picture is drawn here (the harness's k51-d draws them). What these tests protect:
//   - the camera keeps the subject whole in the picture, from the first moment to the last, in the three shapes a film may have;
//   - what the check says of a shot that is wrong, and that it says nothing of one that is right;
//   - a moment is the same whatever was asked before it: the film plays, goes back and is made in any order;
//   - the skill's own example runs, and the skill names only words the library has.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const ASSETS = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', '..', '..', 'assets');
const skill = () => fs.readFileSync(path.join(ASSETS, 'skills', 'motion-3d', 'SKILL.md'), 'utf8').replace(/\r\n/g, '\n');
/** The small picture the check looks at, when nothing is drawn: two tones, so that it has nothing to say of the light. */
const twoTones = () => { const d = new Uint8ClampedArray(160 * 90 * 4).fill(120); d.fill(220, 0, d.length / 3); return d; };

export default (test) => {
  /** @type {any} */ let THREE = null; /** @type {any} */ let stage = null;
  const ready = async () => { if (!THREE) { THREE = await import(pathToFileURL(path.join(ASSETS, 'three-r187', 'three.module.js')).href); ({ stage } = await import('../../../assets/agent-page/lol-scene.mjs')); } };
  const scene = (/** @type {(w: any) => void} */ build, seconds = 4, aspect = 16 / 9, hex = null) => { const s = stage(THREE, seconds, aspect, hex); build(s.words); s.finish(); return s; };
  /** How far the things go on the picture, over the whole shot: 1 is its edge. */
  const reach = (/** @type {any} */ s, seconds = 4) => { let far = 0; const v = new THREE.Vector3(); for (let i = 0; i <= 30; i += 1) { s.pose(seconds * i / 30); s.camera.updateMatrixWorld(true); s.scene.traverse((/** @type {any} */ m) => { if (!m.isMesh || m.name === 'ground') return; const p = m.geometry.attributes.position; for (let j = 0; j < p.count; j += 1) { v.fromBufferAttribute(p, j).applyMatrix4(m.matrixWorld).project(s.camera); far = Math.max(far, Math.abs(v.x), Math.abs(v.y)); } }); } return far; };

  test('lol-scene: the camera keeps what falls whole in the picture, in a wide film, a square one and a phone’s', async () => {
    await ready();
    for (const aspect of [16 / 9, 1, 9 / 16]) {
      const s = scene((w) => { w.light('day'); w.ground('#88aa77'); const ball = w.ball('ball', 0.8, { color: '#dd3333' }); const tower = w.box('tower', [1, 1, 4], { foot: [2.4, 0, 0] }); w.drop(ball, 0.4, 2.6, 4); w.camera([ball, tower], 'three-quarter', { orbit: 20 }); }, 4, aspect);
      const far = reach(s); assert.ok(far <= 0.81 && far > 0.6, `${aspect}: as far as ${far} of the way to the edge`);
      assert.deepEqual(s.faults(twoTones), []);
    }
  });

  test('lol-scene: a moment is the same whatever was asked before it', async () => {
    await ready();
    const s = scene((w) => { const a = w.box('a', [1, 1, 1], {}); w.turn(a, [[0, 0], [4, 90]], 'sideways', 'base'); w.move(a, [[0, [0, 0, 0]], [4, [3, 0, 0]]]); w.camera([a]); });
    const at = (/** @type {number} */ t) => { s.pose(t); const m = s.scene.getObjectByName('a').children[0]; return JSON.stringify([m.matrixWorld.elements, s.camera.matrixWorld.elements]); };
    const once = at(1.5); at(4); at(0); assert.equal(at(1.5), once); assert.notEqual(at(2), once);
  });

  test('lol-scene: the check says what is wrong, in words, and what to do about it', async () => {
    await ready();
    const wrong = (/** @type {(w: any) => void} */ b) => scene(b).faults(twoTones).join(' | ');
    assert.match(wrong((w) => { w.ground(); const a = w.box('box', [1, 1, 2], { foot: [0, 0, 1] }); w.move(a, [[0, [0, 0, 1]], [4, [1, 0, 1]]]); w.camera([a]); }), /"box": placed at half its height/);
    assert.match(wrong((w) => { const wall = w.box('wall', [6, 0.2, 6], { foot: [0, -2, 0] }); const a = w.ball('ball', 0.5, {}); w.move(a, [[0, [0, 0, 0]], [4, [1, 0, 0]]]); w.camera([a], 'front'); assert.ok(wall); }), /“ball” is hidden behind “wall”/);
    assert.match(wrong((w) => { const a = w.box('pillar', [1, 1, 3], {}); assert.ok(a); w.fly([[0, [0, -6, 1], [0, 0, 1]], [4, [0, 6, 1], [0, 9, 1]]]); }), /the camera goes through “pillar”/);
    assert.match(wrong((w) => { w.box('box', [1, 1, 1], {}); }), /the scene has no camera: end with w\.camera/);
    assert.throws(() => scene((w) => { w.light('dusk'); }), /light\('dusk'\) does not exist: studio, day, sunrise or night/);
    assert.throws(() => scene((w) => { w.box('b', [1, 1, 1], { color: 'accent' }); }), /“accent” is not a colour: '#rrggbb', or a, b, c, d/);
    assert.throws(() => scene((w) => { w.camera([w.box('b', [1, 1, 1], {})], 'side'); }), /there is no view 'side': front/);
  });

  test('lol-scene: a colour is the film’s own when it has a name, else what is written', async () => {
    await ready();
    const s = scene((w) => { w.box('mine', [1, 1, 1], { color: 'a' }); w.box('its', [1, 1, 1], { color: '#112233' }); w.ground('ground'); w.light('studio', { sky: 'ground' }); w.camera([w.ball('b', 1, {})]); }, 4, 1, (/** @type {string} */ n) => ({ a: '#ff0000', ground: '#00ff00' }[n] || '#000000'));
    const of = (/** @type {string} */ n) => s.scene.getObjectByName(n).children[0].material.color.getHexString();
    assert.deepEqual([of('mine'), of('its'), s.scene.getObjectByName('ground').material.color.getHexString(), s.scene.background.getHexString()], ['ff0000', '112233', '00ff00', '00ff00']);
  });

  test('motion-3d: its example runs and has no fault, and it names only words the library has', async () => {
    await ready();
    const code = (/```js\n([\s\S]*?)```/.exec(skill()) || [])[1] || ''; const body = (/space\(\(w\) => \{[^\n]*\n([\s\S]*?)\n\}, \{ over/.exec(code) || [])[1] || '';
    assert.ok(body.includes("w.box('mast'"));
    const s = scene((w) => new Function('w', body)(w), 4, 16 / 9, (/** @type {string} */ n) => ({ a: '#d6533a', c: '#e7a534', ink: '#2c2a3c' }[n] || n)); assert.deepEqual(s.faults(twoTones), []); assert.ok(reach(s) <= 0.81);
    const has = Object.keys(stage(THREE, 4).words); const named = [...new Set([...skill().matchAll(/\bw\.(\w+)/g)].map((m) => m[1]))];
    assert.deepEqual(named.filter((n) => !has.includes(n)), []);
    assert.deepEqual(has.filter((n) => !named.includes(n) && n !== 'glow'), [], 'and every word it has is in the guide');
  });
};
