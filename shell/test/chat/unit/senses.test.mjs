// @ts-check
// What a Watch box downloads (src/main/senses.ts, docs/plans/COMPUTER_SENSES_PLAN.md): the pins, the sums and the one address,
// then the download itself against a file server of this test's own.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import crypto from 'node:crypto';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { EYE_FILES } from '../../../renderer/chat/graph/eye.mjs';

const SHELL = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', '..', '..');
const { createSenses, SENSES, SENSES_BASE } = createRequire(import.meta.url)(path.join(SHELL, 'build', 'main', 'senses.js'));
const sum = (/** @type {Buffer} */ b) => crypto.createHash('sha256').update(b).digest('hex');

/** @param {(name: string, fn: () => any) => void} test */
export default (test) => {
  // This list is a second copy ON PURPOSE. MediaPipe 1.0.0 and later send use figures to Google: a version that moves in
  // senses.ts must fail here, and be read about, before it is written here.
  // Only these may be left out of a version. Without the face's model its job says that it is not available
  // (k55-watch-says-what-went-wrong); without OpenCV its two jobs are not in the box's list.
  const FACE = 'face_landmarker.task', OPENCV = 'opencv-4.14.0.js', SPARE = [FACE, OPENCV];
  test('MediaPipe is 0.10.35, byte for byte, and so is every other file', () => {
    const pinned = /** @type {Record<string, string>} */ ({
      'mediapipe-0.10.35.cjs': '137566 7fba4f9807297e229371318df577e96fc9f1b3d93e79075e3798ade2fc790c9e',
      'mediapipe-0.10.35-wasm.js': '322044 e7fd9858e8e8f221d9b96eddc11f8e077f263e0b7bbd79d3cbe882b134274f8c',
      'mediapipe-0.10.35.wasm': '11153617 6a5c64584c2ab61c763b6e204afbdbc7ce1caf7f5216187322bca8df94f646bc',
      'pose_landmarker_lite.task': '5777746 59929e1d1ee95287735ddd833b19cf4ac46d29bc7afddbbf6753c459690d574a',
      'hand_landmarker.task': '7819105 fbc2a30080c3c557093b5ddfc334698132eb341044ccee322ccf8bcf3607cde1',
      'face_landmarker.task': '3758596 64184e229b263107bc2b804c6625db1341ff2bb731874b0bcc2fe6544e0bc9ff',
      'onnxruntime-web-1.31.1.mjs': '122491 c90275ffcd0e74e8929f527840ce9339399bfd45f11a74887e4b81a893907b70',
      'onnxruntime-web-1.31.1.wasm': '28747738 ca319e9539cd0f1e291cf56074760121eaf39650f5dbf84b6e52c07f4b2944ec',
      'LibreYOLO26n.onnx': '13712111 a2e0e72d6fe05326c1e897703a0a8e1fa2b21d052cc5434cef84924406db70c4',
      'opencv-4.14.0.js': '11059007 840050731ee0e3d8783f85226dae3e66a42ad8698d270b87072b6acdf69c2aca',
    });
    for (const name of SPARE) if (!SENSES[name]) delete pinned[name];
    assert.deepEqual(Object.fromEntries(Object.entries(SENSES).map(([n, f]) => [n, `${f.bytes} ${f.sha256}`])), pinned);
  });

  test('one address, our own release, with a tag that starts no build', () => {
    assert.match(SENSES_BASE, /^https:\/\/github\.com\/b2renger\/LlmOnLan\/releases\/download\/[^/]+\/$/);
    const tag = SENSES_BASE.split('/').at(-2);
    assert.doesNotMatch(tag, /^(v|farm-v)/);           // .github/workflows: `v*` and `farm-v*` build installers
    const source = fs.readFileSync(path.join(SHELL, 'src', 'main', 'senses.ts'), 'utf8');
    assert.equal(source.match(/https?:\/\//g)?.length, 1, 'one address in the file');
  });

  test('every file a job needs has a sum, and every file is some job\'s', () => {
    assert.deepEqual([...new Set(Object.values(EYE_FILES).flat())].filter((n) => !SPARE.includes(n) || SENSES[n]).sort(), Object.keys(SENSES).sort());
    assert.deepEqual(Object.entries(EYE_FILES).filter(([, names]) => names.includes(FACE)).map(([job]) => job), ['face'], 'no other job needs the face\'s model');
    assert.deepEqual(Object.entries(EYE_FILES).filter(([, names]) => names.includes(OPENCV)).map(([job]) => job), ['tags', 'picture'], 'no other job needs OpenCV');
  });

  test('no face "blendshapes" are asked for: they are what emotions are read from', () => {
    const eye = fs.readFileSync(path.join(SHELL, 'renderer', 'chat', 'sandbox', 'eye.js'), 'utf8').replace(/\/\/.*/g, '');
    assert.doesNotMatch(eye, /blendshape/i);
  });

  test('the download', async () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'lol-senses-'));
    const body = crypto.randomBytes(300_000);
    const files = { 'a.bin': { bytes: body.length, sha256: sum(body) }, 'b.bin': { bytes: body.length, sha256: sum(body) }, 'short.bin': { bytes: 10, sha256: sum(body) }, 'gone.bin': { bytes: 10, sha256: 'x' }, 'silent.bin': { bytes: body.length, sha256: sum(body) } };
    /** @type {string[]} */ const asked = [];
    const srv = http.createServer((q, r) => {
      const name = String(q.url).slice(1);
      asked.push(name);
      if (name === 'a.bin') { r.writeHead(302, { location: '/moved' }); r.end(); return; }     // a release's link leads elsewhere
      if (name === 'gone.bin') { r.writeHead(404); r.end(); return; }
      r.writeHead(200);
      if (name === 'silent.bin') { r.write(body.subarray(0, 1000)); return; }
      r.end(name === 'b.bin' ? Buffer.concat([body.subarray(1), Buffer.from('x')]) : body);
    });
    /** @type {any} */ let senses;
    const open = async () => {
      await new Promise((ok) => srv.listen(0, '127.0.0.1', () => ok(null)));
      senses = createSenses({ dir, fetch, files, base: `http://127.0.0.1:${/** @type {any} */ (srv.address()).port}/`, silenceMs: 300 });
    };
    const close = () => { srv.close(); srv.closeAllConnections(); fs.rmSync(dir, { recursive: true, force: true }); };
    await open();
    try {
      // downloads once, follows the link, says how far it is, then reads the disk
      {
        assert.equal(senses.missing(['a.bin', 'b.bin']), 600_000);
        for (const names of [['a.bin', 'nobody'], [3], 'a.bin']) assert.equal(senses.missing(names), null, 'a file this version is without');
        /** @type {number[]} */ const got = [];
        const [one, two] = await Promise.all([senses.read('a.bin', (/** @type {number} */ n) => got.push(n)), senses.read('a.bin', (/** @type {number} */ n) => got.push(n))]);
        assert.ok(one.ok && two.ok && body.equals(one.bytes));
        assert.equal(got.at(-1), 300_000);
        assert.deepEqual(asked, ['a.bin', 'moved']);
        assert.ok((await senses.read('a.bin')).ok);
        assert.equal(asked.length, 2);
        assert.equal(senses.missing(['a.bin']), 0);
        assert.deepEqual(fs.readdirSync(dir), ['a.bin'], 'no piece is left behind');
      }
      // a file changed on the disk is downloaded again, never used
      {
        fs.writeFileSync(path.join(dir, 'a.bin'), Buffer.alloc(300_000));
        const r = await senses.read('a.bin');
        assert.ok(r.ok && body.equals(r.bytes));
        assert.ok(body.equals(fs.readFileSync(path.join(dir, 'a.bin'))));
      }
      // another file, a longer one, none, silence, no server: each has its code and leaves nothing
      {
        assert.equal((await senses.read('b.bin')).code, 'E_SUM');
        assert.equal((await senses.read('short.bin')).code, 'E_SUM');
        assert.equal((await senses.read('gone.bin')).code, 'E_GONE');
        assert.equal((await senses.read('silent.bin')).code, 'E_NET');
        const off = createSenses({ dir, fetch, files, base: 'http://127.0.0.1:9/' });
        assert.equal((await off.read('b.bin')).code, 'E_NET');
        assert.deepEqual(fs.readdirSync(dir), ['a.bin']);
      }
      // a name that is not ours is never asked for
      {
        const n = asked.length;
        for (const name of ['../a.bin', 'constructor', '', null, 'http://elsewhere/']) assert.equal((await senses.read(name)).code, 'E_NAME');
        assert.equal(asked.length, n);
      }
    } finally { close(); }
  });
};
