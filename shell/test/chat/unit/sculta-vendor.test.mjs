// shell/assets/sculta-0.6.0 (LOL_MOTION_PLAN step 7b): sculta's web engine for LOL Vibe's pages, and our solid.mjs.
//
// What these assertions protect:
//   - sculta's three files are upstream's, unmodified: each hashes to what sculta-3d@0.6.0's tarball holds (its sha512
//     equal to npm's dist.integrity, read 2026-12-30); nothing else hides in the folder (it is copied whole into a
//     person's project, and from there to the LAN and GitHub); the licence travels with it; the folder keeps its budget;
//   - the engine is WebAssembly with no import at all: it can reach neither the disk nor the network, whatever a
//     program written by a model asks;
//   - every program of the agent's guide (assets/skills/solid) builds, in the pieces it says, closed;
//   - solid.mjs says what is wrong: something floats, a wrong word at its line; and a hole stays a hole.
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import fs from 'node:fs';
import { registerHooks } from 'node:module';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const ASSETS = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', '..', '..', 'assets');
const DIR = path.join(ASSETS, 'sculta-0.6.0');
const THREE = path.join(ASSETS, 'three-r187');
const TARBALL = 'https://registry.npmjs.org/sculta-3d/-/sculta-3d-0.6.0.tgz';
const BUDGET_BYTES = 3.3 * 1024 * 1024;

/** One row per file: its sha256, and where it came from in the tarball (null: ours, free to change). */
const MANIFEST = [
  { file: 'LICENSE', sha256: '975e156b77c19283c36cc6ba576e31269ee5d3dcb79c3a8a2eb3aec6d9512675', from: 'package/LICENSE' },
  { file: 'README.md', sha256: null, from: null },
  { file: 'lib/edge.mjs', sha256: '0f79eba526c56752499ee632ff3d18a3949c7395691748521f999bfae6779fe9', from: 'package/lib/edge.mjs' },
  { file: 'solid.mjs', sha256: null, from: null },
  { file: 'wasm/sculta.wasm', sha256: 'b8188da772454b221d22920aca8aee7d3db8b52160c7cad7db439dd3d3265457', from: 'package/wasm/sculta.wasm' },
];

/** Every file under the folder, as 'a/b.js'. @param {string} d @param {string} pre @returns {string[]} */
const list = (d, pre = '') => fs.readdirSync(d).flatMap((n) => (fs.statSync(path.join(d, n)).isDirectory() ? list(path.join(d, n), `${pre}${n}/`) : [pre + n]));
const read = (/** @type {string} */ f) => fs.readFileSync(path.join(DIR, ...f.split('/')));

/** solid.mjs as a page loads it: the import map's two entries answered by the vendored three.js, the engine given its
 *  WebAssembly (Node's fetch takes no file: address). @returns {Promise<any>} */
async function loadSolid() {
  const hooks = registerHooks({
    resolve(spec, context, next) {
      if (spec === 'three') return next(pathToFileURL(path.join(THREE, 'three.module.js')).href, context);
      if (spec.startsWith('three/addons/')) return next(pathToFileURL(path.join(THREE, ...spec.slice(13).split('/'))).href, context);
      return next(spec, context);
    },
  });
  try {
    const { _setDefaultWasmModule } = await import(pathToFileURL(path.join(DIR, 'lib', 'edge.mjs')).href);
    _setDefaultWasmModule(new WebAssembly.Module(read('wasm/sculta.wasm')));
    return await import(pathToFileURL(path.join(DIR, 'solid.mjs')).href);
  } finally { hooks.deregister(); }
}
/** Run solid() with the page's console kept. @param {string} code @param {{ pieces?: number }} [opts] */
async function build(code, opts) {
  const { solid } = await loadSolid();
  const said = /** @type {string[]} */ ([]);
  const error = console.error;
  console.error = (m) => { said.push(String(m)); };
  try { return { ...(await solid(code, opts)), said }; } finally { console.error = error; }
}

/** How many ways go through the part `pot` (Euler: a cup 0, one that pours through its spout 1). @param {string} code */
async function waysThrough(code) {
  const { loadSculta } = await import(pathToFileURL(path.join(DIR, 'lib', 'edge.mjs')).href);
  const session = (await loadSculta(new WebAssembly.Module(read('wasm/sculta.wasm')))).createSession();
  session.eval(code, { strict: true });
  const { positions: p, indices } = session.exportIndexedTriangles({ part: 'pot' });
  const points = new Set(), edges = new Set(), at = (/** @type {number} */ i) => [0, 1, 2].map((c) => p[3 * i + c].toFixed(4)).join();
  let faces = 0;
  for (let i = 0; i < indices.length; i += 3) {
    const v = [at(indices[i]), at(indices[i + 1]), at(indices[i + 2])];
    if (new Set(v).size < 3) continue;
    faces++;
    v.forEach((a, k) => { points.add(a); edges.add([a, v[(k + 1) % 3]].sort().join(' ')); });
  }
  return 1 - (points.size - edges.size + faces) / 2;
}

export default (test) => {
  test(`sculta-0.6.0: the engine's files are upstream's, unmodified (${TARBALL}); nothing else but ours`, () => {
    assert.deepEqual(list(DIR).sort(), MANIFEST.map((r) => r.file).sort(), 'every file in the folder is a manifest row, and every row a file');
    for (const row of MANIFEST) {
      if (row.sha256) assert.equal(crypto.createHash('sha256').update(read(row.file)).digest('hex'), row.sha256, `${row.file} is ${row.from}, unmodified`);
      assert.ok(`vendor/sculta/${row.file}`.split('/').length <= 4, `vendor/sculta/${row.file} is deeper than a project path may be`);
    }
    assert.match(read('LICENSE').toString(), /^MIT License/);
    assert.match(read('README.md').toString(), /sculta-3d@0\.6\.0, MIT[\s\S]*serde_json/, 'the README names its source and what the engine holds');
    const bytes = MANIFEST.reduce((n, r) => n + read(r.file).length, 0);
    assert.ok(bytes <= BUDGET_BYTES, `${(bytes / 1048576).toFixed(2)} MB, over the 3.3 MB budget`);
  });

  test('sculta-0.6.0: the engine imports nothing, so it can reach neither the disk nor the network', () => {
    assert.deepEqual(WebAssembly.Module.imports(new WebAssembly.Module(read('wasm/sculta.wasm'))), []);
    const edge = read('lib/edge.mjs').toString();
    assert.doesNotMatch(edge, /\bfrom\s*['"]node:|\bimport\(\s*['"]node:/, 'the web build needs no Node');
    assert.deepEqual([...read('solid.mjs').toString().matchAll(/^import .* from '([^']+)';$/gm)].map((m) => m[1]),
      ['three', 'three/addons/controls/OrbitControls.js', 'three/addons/loaders/GLTFLoader.js', './lib/edge.mjs']);
    for (const f of ['lib/edge.mjs', 'solid.mjs']) assert.doesNotMatch(read(f).toString().replace(/\/\*[\s\S]*?\*\/|^\s*\/\/.*$/gm, ''), /\bfetch\s*\(\s*['"`]https?:|import\(\s*['"]https?:/, `${f} asks the internet for nothing`);
  });

  test('the guide "solid": every program in it builds, closed, in the pieces it says', async () => {
    const md = fs.readFileSync(path.join(ASSETS, 'skills', 'solid', 'SKILL.md'), 'utf8').replace(/\r\n/g, '\n');
    const page = (/await solid\(`\n([\s\S]*?)`\)/.exec(md) || [])[1];
    const programs = [page, ...[...md.matchAll(/```sculta\n([\s\S]*?)```/g)].map((m) => m[1])];
    assert.equal(programs.length, 4);
    for (const [i, code] of programs.entries()) {
      const made = await build(code, { pieces: i === 2 ? 2 : 1 });   // the box and its lid: `{ pieces: 2 }` under it
      assert.deepEqual(made.said, [], `program ${i + 1} has nothing wrong: ${made.problems}`);
      assert.ok(made.object.children.length && made.volume > 0);
    }
    assert.match(md, /\{ pieces: 2 \}/);
    // The twisted outline of the table: without a point's own brackets sculta says "unknown identifier 'i'" (a vase, 2026-12-30).
    const twist = (/`(loft\(\[\(z, \[\([^`]*range[^`]*)`/.exec(md) || [])[1];
    assert.ok(twist, 'the guide shows a loft made in a loop');
    assert.deepEqual((await build(`units("mm")\nv = ${twist} | shell(2)`)).said, []);
    // A spout made of `tube` alone is a full bar: a teapot that cannot pour, and nothing floats, so nothing is said (2026-12-30).
    assert.match(md, /_bore = tube\([^`]*`[^|]*its two ends 5 longer, then `\| add\(_spout\) \| cut\(_bore\)`/);
    const spout = 'units("mm")\n_spout = tube([(35, 0, 25), (60, 0, 35), (72, 0, 58)], r=7)\n_bore = tube([(30, 0, 23), (60, 0, 35), (74, 0, 63)], r=5)\n_body = cyl(40, 60, z0=0) | shell(3)\n';
    assert.equal(await waysThrough(`${spout}pot = _body | add(_spout)`), 0);
    // A teapot of Qwen4's (2026-12-30): its spout began inside a wall of 2 mm, and the bore came out beside it. In the hollow, one way.
    const round = (/** @type {string} */ from, /** @type {string} */ bore) => `units("mm")\n_spout = tube([${from}, (52, 0, 46), (57, 0, 62), (60, 0, 76)], r=5)\n_bore = tube([${bore}, ${from}, (52, 0, 46), (57, 0, 62), (60, 0, 76), (61, 0, 81)], r=2.5)\npot = revolve([(0, 0), (34, 0), (44, 12), (46, 26), (43, 42), (33, 56), (23, 66), (20, 72)], segs=64) | shell(2) | add(_spout) | cut(_bore)`;
    assert.deepEqual([await waysThrough(round('(44, 0, 30)', '(41.8, 0, 25.5)')), await waysThrough(round('(34, 0, 26)', '(29.8, 0, 23.3)'))], [2, 1]);
    assert.match(md, /Its first point is in the hollow, 8 or more before the wall/);
    assert.equal(await waysThrough(`${spout}pot = _body | add(_spout) | cut(_bore)`), 1);
    // A lid that touches its pot is one solid with it: four teapots of four could not be opened (2026-12-30).
    assert.match(md, /Any lid that comes off[^\n]*\{ pieces: 2 \}/);
    const lid = (/** @type {number} */ z) => `units("mm")\npot = cyl(40, 60, z0=0) | shell(3)\nlid = cyl(40, 4, z0=${z}) | add(cyl(36.7, 6, z0=${z - 5}))`;
    assert.deepEqual((await build(lid(60.3), { pieces: 2 })).said, []);
    assert.match((await build(lid(60), { pieces: 2 })).said.join(), /in 1 piece instead of 2: two parts that should be apart touch/);
    // sculta's sin and cos take radians (2026-12-30: the guide said degrees, and a gear's five holes landed on two others).
    const holes = programs[1].match(/cos\(([^)]*\)?)\)/);
    assert.match(String(holes && holes[1]), /^rad\(/);
    assert.match(md, /\.\/vendor\/three\/three\.module\.js[\s\S]*\.\/vendor\/sculta\/solid\.mjs/, 'the page it teaches names the addresses the Preview answers');
  });

  test('solid.mjs says what floats, and where; a hole stays a hole; a wrong word gives its line', async () => {
    const roof = await build('units("mm")\nwalls = box(80, 60, 30, z0=0)\nroof = box(84, 64, 10, z0=40)');
    assert.equal(roof.pieces, 2);
    assert.match(roof.said.join(), /in 2 separate pieces instead of 1: something floats.*loose: one from \(-40,-30,0\) to \(40,30,30\)|loose: one from \(-42,-32,40\) to \(42,32,50\)/);
    const stuck = await build('units("mm")\na = box(10, 10, 10)\nb = box(10, 10, 10, at=(9, 0, 0))', { pieces: 2 });
    assert.match(stuck.said.join(), /in 1 piece instead of 2/);
    // The inside of a closed box is a surface of its own, not a second piece.
    assert.deepEqual((await build('units("mm")\nb = box(20, 20, 20) | shell(2, open_top=false)')).said, []);
    // What cut the hole is no part: joined back in, the plate would be full again (2026-12-30).
    const plate = await build('units("mm")\npin = cyl(4, 20)\nplate = box(30, 30, 5) | cut(pin)');
    assert.ok(Math.abs(plate.volume - (30 * 30 * 5 - Math.PI * 16 * 5)) < 10, `the hole is empty: ${plate.volume}`);
    assert.equal(plate.object.children.length, 1);
    await assert.rejects(build('units("mm")\na = box(1, 1, 1)\nb = sphere(3, foo=2)'), /^Error: solid: line 3: .*foo/);
    await assert.rejects(build('units("mm")'), /^Error: solid: the program makes no part/);
  });
};
