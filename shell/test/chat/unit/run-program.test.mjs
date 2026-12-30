// @ts-check
// "Let the agent run its code" (VIBE_RUN_PLAN step 2), the pure half of src/main/runProgram.ts: which files are handed over,
// what the agent may ask, what it is told, and what the window's answer is taken for. The window itself, its walls and the
// small part of Node in it: the harness's k54-run-its-code.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const SHELL = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', '..', '..');

export default (/** @type {any} */ test) => {
  const built = path.join(SHELL, 'build', 'main', 'runProgram.js');
  test('run-program: build/main/runProgram.js is current', () => {
    assert.ok(fs.existsSync(built) && fs.statSync(built).mtimeMs >= fs.statSync(path.join(SHELL, 'src', 'main', 'runProgram.ts')).mtimeMs, 'older than runProgram.ts: npm --prefix shell run build');
  });
  /** @type {any} */ const P = createRequire(import.meta.url)(built);

  test('run-program: the project\'s text files are handed over; a link, .git, node_modules never; a picture is only named', () => {
    const top = fs.mkdtempSync(path.join(os.tmpdir(), 'lol-run-')); const dir = path.join(top, 'p'); const out = path.join(top, 'out');
    try {
      fs.mkdirSync(path.join(dir, 'src'), { recursive: true }); fs.mkdirSync(path.join(dir, '.git')); fs.mkdirSync(path.join(dir, 'node_modules', 'x'), { recursive: true }); fs.mkdirSync(out);
      fs.writeFileSync(path.join(dir, 'a.js'), 'é'); fs.writeFileSync(path.join(dir, 'src', 'b.json'), '{}'); fs.writeFileSync(path.join(dir, '.git', 'config'), 'token'); fs.writeFileSync(path.join(dir, 'node_modules', 'x', 'i.js'), '');
      fs.writeFileSync(path.join(dir, 'p.png'), Buffer.from([0x89, 0x50, 0xff, 0x00])); fs.writeFileSync(path.join(dir, 'big.csv'), Buffer.alloc(1024 * 1024 + 1, 65)); fs.writeFileSync(path.join(out, 'secret.txt'), 'secret');
      fs.symlinkSync(out, path.join(dir, 'link'), 'junction');
      const h = P.projectFiles(dir);
      assert.deepEqual({ ...h.files }, { 'a.js': 'é', 'src/b.json': '{}' });
      assert.deepEqual(h.others.sort(), ['big.csv', 'p.png']);
      assert.deepEqual(P.projectFiles(path.join(top, 'none')), { files: Object.create(null), others: [] }, 'a folder that is gone');
    } finally { try { fs.unlinkSync(path.join(dir, 'link')); } catch { /* not made */ } fs.rmSync(top, { recursive: true, force: true }); }
  });

  test('run-program: what the agent asks becomes what follows node, or a sentence', () => {
    const argv = (/** @type {any} */ a) => P.runArgv(a, (/** @type {string} */ p) => p.replace('C:\\proj\\', ''));
    assert.deepEqual(argv({ file: 'src/a.js', args: ['1', 2] }), ['src/a.js', '1', '2']);
    assert.deepEqual(argv({ file: './a.mjs' }), ['a.mjs']);
    assert.deepEqual(argv({ file: 'C:\\proj\\src\\a.js' }), ['src/a.js'], 'a full path of the project');
    assert.deepEqual(argv({ tests: true }), ['--test']);
    assert.deepEqual(argv({ tests: true, file: 'a.test.js' }), ['--test', 'a.test.js']);
    assert.deepEqual(argv({ code: 'console.log(1)', file: '', tests: false }), ['-e', 'console.log(1)'], 'a model often fills in what it does not use');
    for (const f of ['../a.js', 'src/../../a.js', '/etc/a.js', 'D:\\x\\a.js']) assert.match(argv({ file: f }).why, /Only a file of this project/, f);
    assert.match(argv({ file: 'index.html' }).why, /only JavaScript is/);
    assert.match(argv({ file: 'a.py' }).why, /only JavaScript is/);
    for (const x of [undefined, null, 'a', {}, { file: 7 }, { code: ' ' }]) assert.match(argv(x).why, /Nothing to run/);
    assert.match(argv({ code: 'x'.repeat(100001) }).why, /too long/);
  });

  test('run-program: the window\'s answer is words from a program nobody checked: every type and size is made here', () => {
    const good = P.readAnswer(JSON.stringify({ ended: 'done', out: 'a', err: '', end: JSON.stringify({ code: 0, pass: 2, fail: 0, wrote: ['x.txt'] }) }));
    assert.deepEqual(good, { ended: 'done', code: 0, out: 'a', err: '', wrote: ['x.txt'], tests: { pass: 2, fail: 0 } });
    const none = { ended: 'broke', code: 1, out: '', err: '', wrote: [], tests: { pass: 0, fail: 0 } };
    for (const x of [undefined, null, 4, {}, 'not json', '[]', '"x"', 'null', 'x'.repeat(5_000_000)]) assert.deepEqual(P.readAnswer(x), none);
    const odd = P.readAnswer(JSON.stringify({ ended: 'done', out: { a: 1 }, err: ['x'], end: JSON.stringify({ code: 'no', pass: -1, fail: '3', wrote: [1, 'y'.repeat(999), null] }) }));
    assert.deepEqual(odd, { ended: 'done', code: 1, out: '', err: '', wrote: ['y'.repeat(200)], tests: { pass: 0, fail: 0 } }, 'no exit code is not a good end');
    assert.equal(P.readAnswer(JSON.stringify({ ended: 'done', out: 'x'.repeat(200000), end: '{"code":0}' })).out.length, P.RUN_WORDS);
  });

  test('run-program: what the agent is told, whatever the end', () => {
    const r = { ended: 'done', code: 0, out: '', err: '', wrote: [], tests: { pass: 0, fail: 0 } };
    assert.deepEqual(P.runWords({ ...r, out: '4\n' }), { ok: true, text: '4' });
    assert.deepEqual(P.runWords(r), { ok: true, text: '(It ended well and printed nothing.)' });
    assert.match(P.runWords({ ...r, wrote: ['a.txt'] }).text, /It wrote a\.txt\. A run keeps no file/);
    assert.deepEqual(P.runWords({ ...r, code: 1, out: 'a\n', err: 'Uncaught Error: b\n' }), { ok: false, text: 'The program ended with code 1.\na\nUncaught Error: b' });
    assert.match(P.runWords({ ...r, ended: 'time', code: 1, out: 'half' }).text, /stopped after 10 seconds[\s\S]*half/);
    assert.match(P.runWords({ ...r, ended: 'memory', code: 1 }).text, /more than 600 MB/);
    for (const ended of ['time', 'memory', 'stopped', 'broke']) assert.equal(P.runWords({ ...r, ended, code: 1 }).ok, false, ended);
    const long = P.runWords({ ...r, out: `start${'x'.repeat(50000)}the end` });
    assert.ok(long.text.length < 4200 && long.text.startsWith('start') && long.text.endsWith('the end') && /characters left out/.test(long.text), 'cut in the middle: a test\'s summary is at the end');
  });
};
