// shell/assets/three-r187 (LOLVIBE_SKILLS_PLAN step 2): three.js r187 for LOL Vibe's pages, checked like lint rule 14.
//
// What these assertions protect:
//   - every vendored byte is upstream's, unmodified: each file hashes to what three@0.187.0's tarball holds (its sha512
//     equal to npm's dist.integrity, read 2026-12-11), so "unmodified" is checked, not claimed;
//   - nothing else hides in the folder (it is copied whole into a person's project, and from there to the LAN and GitHub);
//   - the MIT licence travels with it, and the folder stays under its budget;
//   - the files only import one another or 'three', so the page's two import-map entries are enough, and none reaches
//     the internet (the privacy boundary: XRControllerModelFactory was left out for its CDN).
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const DIR = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', '..', '..', 'assets', 'three-r187');
const TARBALL = 'https://registry.npmjs.org/three/-/three-0.187.0.tgz';
const BUDGET_BYTES = 2.5 * 1024 * 1024;

/** One row per file: where it is here, its sha256, and where it came from in the tarball (null: ours). */
const MANIFEST = [
  { file: 'three.module.js', sha256: '104f56145899722094556490d787aae0617cc2fc3382f31df02d724ea1aee341', from: 'package/build/three.module.js' },
  { file: 'three.core.js', sha256: '613e370f76638fdef83926642bf256dc9615684922de1ce1f63a8583e5d78578', from: 'package/build/three.core.js' },
  { file: 'controls/OrbitControls.js', sha256: 'e7fca2fe9e7670a828af9b28084669a5909445b7f36f1f26cee9bf8f2961c32c', from: 'package/examples/jsm/controls/OrbitControls.js' },
  { file: 'controls/PointerLockControls.js', sha256: '40d58db8018b85038939d4d8bff7112d4b8a0ad0367b37ae6f969eeee4310c25', from: 'package/examples/jsm/controls/PointerLockControls.js' },
  { file: 'loaders/GLTFLoader.js', sha256: '532ac726e120039acbcd6cf54328c57acbf7b438176afaa6951257126d11bff1', from: 'package/examples/jsm/loaders/GLTFLoader.js' },
  { file: 'utils/BufferGeometryUtils.js', sha256: '7bda2a8ba836b2bcf67cb938d4b9e1bb5d1b1bc616817103ed858c0b58296ce7', from: 'package/examples/jsm/utils/BufferGeometryUtils.js' },
  { file: 'utils/SkeletonUtils.js', sha256: 'b1632a703206c3d830de9fcbe515696770d04b71a15ee6b50afa6d2c3298c86f', from: 'package/examples/jsm/utils/SkeletonUtils.js' },
  { file: 'LICENSE', sha256: '8b378ebe60e2fe500158cb0ac71cb5e8b7d92953c2abcc63a0eb90499653b5bc', from: 'package/LICENSE' },
  { file: 'README.md', sha256: '067650b619cdad4cd2d28a5c14ecd2bfc6dc1845f3d5534f96443d8208dee42d', from: null },
];

/** Every file under the folder, as 'a/b.js'. @param {string} d @param {string} pre @returns {string[]} */
const list = (d, pre = '') => fs.readdirSync(d).flatMap((n) => (fs.statSync(path.join(d, n)).isDirectory() ? list(path.join(d, n), `${pre}${n}/`) : [pre + n]));

/** The module specifiers of a file's own import/export statements (not the examples in its doc comments). */
const specifiers = (/** @type {string} */ text) => [...text.matchAll(/^(?:import|export)\b[^'"]*?from\s*['"]([^'"]+)['"]|^\}\s*from\s*['"]([^'"]+)['"]/gm)].map((m) => m[1] || m[2]);

export default (test) => {
  test(`three-r187: every file is upstream's, unmodified (${TARBALL}), or one of ours; nothing else`, () => {
    const here = list(DIR).sort();
    assert.deepEqual(here, MANIFEST.map((r) => r.file).sort(), 'every file in the folder is a manifest row, and every row a file');
    for (const row of MANIFEST) {
      const sha = crypto.createHash('sha256').update(fs.readFileSync(path.join(DIR, ...row.file.split('/')))).digest('hex');
      assert.equal(sha, row.sha256, `${row.file} ${row.from ? `is ${row.from}, unmodified` : 'changed: update its row in the same edit'}`);
      // In a project it is vendor/three/<file>; a project path has at most 4 segments (projectsPath.ts MAX_DEPTH), and the
      // Preview answers 404 past it: why the addons sit in vendor/three/controls/, not vendor/three/addons/controls/.
      assert.ok(`vendor/three/${row.file}`.split('/').length <= 4, `vendor/three/${row.file} is deeper than a project path may be`);
    }
  });

  test('three-r187: the MIT licence travels with it, and the folder stays under 2.5 MB', () => {
    assert.match(fs.readFileSync(path.join(DIR, 'LICENSE'), 'utf8'), /^The MIT License\n\nCopyright © 2010-2026 three\.js authors/);
    const bytes = list(DIR).reduce((n, f) => n + fs.statSync(path.join(DIR, ...f.split('/'))).size, 0);
    assert.ok(bytes <= BUDGET_BYTES, `${(bytes / 1048576).toFixed(2)} MB, over the 2.5 MB budget`);
    assert.match(fs.readFileSync(path.join(DIR, 'README.md'), 'utf8'), /"three": "\.\/vendor\/three\/three\.module\.js"`, `"three\/addons\/": "\.\/vendor\/three\/"/, 'the README names the import map the skill teaches');
  });

  test('three-r187: the files import only one another or "three": the page\'s import map is enough, and nothing reaches the internet', () => {
    for (const f of list(DIR).filter((x) => x.endsWith('.js'))) {
      const text = fs.readFileSync(path.join(DIR, ...f.split('/')), 'utf8');
      const specs = specifiers(text);
      if (f === 'three.module.js') assert.deepEqual([...new Set(specs)], ['./three.core.js'], 'the module imports the core beside it');
      for (const s of specs) {
        if (s === 'three') continue;
        assert.ok(s.startsWith('./') || s.startsWith('../'), `${f} imports ${s}: only "three" or a file beside it`);
        const target = path.posix.join(path.posix.dirname(f), s);
        assert.ok(fs.existsSync(path.join(DIR, ...target.split('/'))), `${f} imports ${s}, which the folder holds`);
      }
      assert.doesNotMatch(text.replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, ''), /\bfetch\s*\(\s*['"`]https?:/, `${f} fetches nothing from the internet by itself`);
    }
  });
};
