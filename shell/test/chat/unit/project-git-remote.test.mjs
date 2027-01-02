// @ts-check
// The IDE's push and pull (src/main/projectGit.ts) against a REAL git server on loopback — `git http-backend` behind a
// few lines of Node that demand the token as Basic auth, the way GitHub does — never GitHub itself. Skipped when this
// machine has no Git (the app itself never needs one: isomorphic-git).
import assert from 'node:assert/strict';
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import { spawn, spawnSync } from 'node:child_process';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const require = createRequire(import.meta.url);
const BUILD = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', '..', '..', 'build', 'main');
/** Every folder this file makes, removed by its last test (night n° 24: six runs had left hundreds in the temp folder). */
const tmpMade = [];
const tmp = (name) => { const d = fs.mkdtempSync(path.join(os.tmpdir(), `lol-remote-${name}-`)); tmpMade.push(d); return d; };
const HAS_GIT = spawnSync('git', ['--version']).status === 0;
const CRLF2 = Buffer.from([13, 10, 13, 10]);
const LF2 = Buffer.from([10, 10]);

/** Smart HTTP over `git http-backend` (CGI), with a token check. @param {string} root @param {string} token */
function gitServer(root, token) {
  const want = `Basic ${Buffer.from(`x-access-token:${token}`).toString('base64')}`;
  return http.createServer((req, res) => {
    if (req.headers.authorization !== want) { res.writeHead(401, { 'www-authenticate': 'Basic realm="test"' }).end(); return; }
    const u = new URL(req.url || '/', 'http://x');
    const child = spawn('git', ['http-backend'], {
      env: {
        ...process.env, GIT_PROJECT_ROOT: root, GIT_HTTP_EXPORT_ALL: '1', PATH_INFO: u.pathname, REQUEST_METHOD: req.method,
        QUERY_STRING: u.search.slice(1), CONTENT_TYPE: String(req.headers['content-type'] || ''), REMOTE_USER: 'tester', REMOTE_ADDR: '127.0.0.1',
      },
    });
    req.pipe(child.stdin);
    let head = Buffer.alloc(0);
    let started = false;
    child.stdout.on('data', (chunk) => {
      if (started) { res.write(chunk); return; }
      head = Buffer.concat([head, chunk]);
      let at = head.indexOf(CRLF2);
      let sep = 4;
      if (at < 0) { at = head.indexOf(LF2); sep = 2; }
      if (at < 0) return;
      /** @type {Record<string, string>} */ const headers = {};
      let status = 200;
      for (const line of head.subarray(0, at).toString('utf8').split(/\r?\n/)) {
        const i = line.indexOf(':');
        if (i < 0) continue;
        const k = line.slice(0, i).trim().toLowerCase();
        const v = line.slice(i + 1).trim();
        if (k === 'status') status = parseInt(v, 10); else headers[k] = v;
      }
      res.writeHead(status, headers);
      res.write(head.subarray(at + sep));
      started = true;
    });
    child.stdout.on('end', () => res.end());
  });
}

export default (test) => {
  /** @type {any} */ const G = require(path.join(BUILD, 'projectGit.js'));

  (HAS_GIT ? test : test.skip)('project git remote: push with the token, a wrong token refused; pull fast-forwards and refuses a split', async () => {
    const root = tmp('server');
    spawnSync('git', ['init', '--bare', '-b', 'main', path.join(root, 'site.git')]);
    const server = gitServer(root, 'good-token');
    await new Promise((r) => server.listen(0, '127.0.0.1', () => r(null)));
    const url = `http://127.0.0.1:${/** @type {any} */ (server.address()).port}/site.git`;
    try {
      const a = tmp('a');
      fs.writeFileSync(path.join(a, 'index.html'), '<h1>v1</h1>');
      await G.commitAll(a, 'Agent: v1', G.AGENT);
      await G.setRemote(a, url);
      assert.equal(await G.getRemote(a), url);
      await assert.rejects(G.push(a, 'wrong-token'), 'a wrong token is refused, never retried');
      await assert.rejects(G.push(a, null), 'no token, no push');
      await G.push(a, 'good-token');
      const onServer = spawnSync('git', ['--git-dir', path.join(root, 'site.git'), 'log', '--format=%s', 'main'], { encoding: 'utf8' }).stdout.trim();
      assert.equal(onServer, 'Agent: v1', 'the commit is on the server');

      // An empty project takes the remote's work.
      const b = tmp('b');
      await G.setRemote(b, url);
      await G.pull(b, 'good-token');
      assert.equal(fs.readFileSync(path.join(b, 'index.html'), 'utf8'), '<h1>v1</h1>');

      // A newer commit from `a` fast-forwards `b`; `b`'s own uncommitted edit is committed first, so the pull is a
      // split history and is refused — nothing is lost.
      fs.writeFileSync(path.join(a, 'index.html'), '<h1>v2</h1>');
      await G.commitAll(a, 'Agent: v2', G.AGENT);
      await G.push(a, 'good-token');
      await G.pull(b, 'good-token');
      assert.equal(fs.readFileSync(path.join(b, 'index.html'), 'utf8'), '<h1>v2</h1>', 'fast-forwarded');
      fs.writeFileSync(path.join(a, 'index.html'), '<h1>v3 from a</h1>');
      await G.push(a, 'good-token');   // push commits the edit first ("You: before pushing")
      fs.writeFileSync(path.join(b, 'index.html'), '<h1>my own edit in b</h1>');
      await assert.rejects(G.pull(b, 'good-token'), 'a split history is refused (fast-forward only)');
      assert.equal(fs.readFileSync(path.join(b, 'index.html'), 'utf8'), '<h1>my own edit in b</h1>', 'b keeps its edit');
      assert.equal((await G.history(b))[0].message, 'You: before pulling', 'and it is committed');
    } finally {
      server.close();
    }
  });

  // The branch moves before the files. A file changed while the network worked (in LOL Motion, in the Code tab, in the person's own editor) stopped the files there, and
  // the next version, made on the branch moved, put every old file over what had been pulled: undone here, and on the server at the next Push (2027-01-01).
  (HAS_GIT ? test : test.skip)('project git remote: a file changed while a pull works stops it, and the next version does not undo what the other person pushed', async () => {
    const root = tmp('server'); const bare = path.join(root, 'site.git'); spawnSync('git', ['init', '--bare', '-b', 'main', bare]);
    const server = gitServer(root, 'good-token'); await new Promise((r) => server.listen(0, '127.0.0.1', () => r(null)));
    const url = `http://127.0.0.1:${/** @type {any} */ (server.address()).port}/site.git`; const a = tmp('a'); const b = tmp('b');
    try {
      fs.writeFileSync(path.join(a, 'film.json'), 'v1'); fs.writeFileSync(path.join(a, 'shot.mjs'), 'v1'); await G.commitAll(a, 'v1'); await G.setRemote(a, url); await G.push(a, 'good-token');
      await G.setRemote(b, url); await G.pull(b, 'good-token');
      fs.writeFileSync(path.join(a, 'film.json'), 'theirs'); fs.writeFileSync(path.join(a, 'shot.mjs'), 'theirs'); await G.commitAll(a, 'theirs'); await G.push(a, 'good-token');
      fs.writeFileSync(path.join(b, 'film.json'), 'mine');      // after the version made before the pull (studio.ts makes that one, in its line), before the files come
      await assert.rejects(G.pull(b, 'good-token', false), (/** @type {any} */ e) => e.code === 'CheckoutConflictError');
      await G.commitAll(b, 'mine');
      const has = [fs.readFileSync(path.join(b, 'film.json'), 'utf8'), (await G.history(b)).map((/** @type {any} */ c) => c.message)];
      await G.push(b, 'good-token').catch(() => {});
      const there = spawnSync('git', ['--git-dir', bare, 'show', 'main:shot.mjs'], { encoding: 'utf8' }).stdout;
      assert.deepEqual([has, there], [['mine', ['mine', 'v1']], 'theirs'], 'their work is not under a version that undoes it, and the server still has it');
    } finally { server.close(); }
  });

  // A disk that fills up, or a name this system refuses, stops the files in the middle: some had come, the next version recorded that half as this person's own, and the next
  // Push took the missing ones off the server. And `scene 1: intro.md`, made on a Mac, came on Windows as a hidden part of a file `scene 1`: never seen, then recorded as deleted (2027-01-02).
  (HAS_GIT ? test : test.skip)('project git remote: a pull whose files stop in the middle brings none of them; a name that Windows refuses stops it before, in words', async () => {
    const root = tmp('server'); const bare = path.join(root, 'site.git'); spawnSync('git', ['init', '--bare', '-b', 'main', bare]);
    const server = gitServer(root, 'good-token'); await new Promise((r) => server.listen(0, '127.0.0.1', () => r(null)));
    const url = `http://127.0.0.1:${/** @type {any} */ (server.address()).port}/site.git`; const a = tmp('a'); const b = tmp('b'); const c = tmp('c');
    const all = (/** @type {string} */ dir) => Object.fromEntries(/** @type {string[]} */ (fs.readdirSync(dir, { recursive: true })).map(String).filter((n) => !/^\.git\b/.test(n) && fs.statSync(path.join(dir, n)).isFile()).sort().map((n) => [n.replaceAll('\\', '/'), fs.readFileSync(path.join(dir, n), 'utf8')]));
    const put = (/** @type {Record<string, string>} */ files) => { for (const [n, t] of Object.entries(files)) { fs.mkdirSync(path.dirname(path.join(a, n)), { recursive: true }); fs.writeFileSync(path.join(a, n), t); } };
    /** The disk is full for `d.txt` while `fn` runs. @param {() => Promise<void>} fn */
    const full = async (fn) => {
      const was = fs.promises.writeFile; fs.promises.writeFile = /** @type {any} */ (async (/** @type {any} */ f, /** @type {any[]} */ ...r) => { if (String(f).endsWith('d.txt')) throw Object.assign(new Error('ENOSPC: no space left on device, write'), { code: 'ENOSPC' }); return /** @type {any} */ (was)(f, ...r); });
      try { await fn(); } finally { fs.promises.writeFile = was; }
    };
    const said = (/** @type {any} */ e) => /disk is full/.test(e.message) && /Nothing was brought here/.test(e.message);
    try {
      await G.setRemote(a, url); put({ 'a.txt': 'old', 'd.txt': 'old', 'gone.txt': 'old' }); await G.push(a, 'good-token');
      await G.setRemote(b, url); await G.pull(b, 'good-token'); const was = all(b);
      put({ 'a.txt': 'theirs', 'd.txt': 'theirs', 'new/one.txt': 'theirs' }); fs.rmSync(path.join(a, 'gone.txt')); await G.push(a, 'good-token');
      await full(() => assert.rejects(G.pull(b, 'good-token'), said));
      assert.deepEqual(all(b), was, 'every file is as it was');
      assert.equal(await G.commitAll(b, 'You: a change'), null, 'no version of a half');
      // The first pull of a new project: none of it, and the project is still a new one.
      await G.setRemote(c, url); await full(() => assert.rejects(G.pull(c, 'good-token'), said));
      assert.deepEqual([all(c), (await G.history(c)).length], [{}, 0]);
      for (const d of [b, c]) { await G.pull(d, 'good-token'); assert.deepEqual(all(d), all(a), 'with room again, all of it comes'); }
      if (process.platform !== 'win32') return;
      const more = 'commit refs/heads/main\ncommitter T <t@example.org> 1700000000 +0000\ndata 4\nmore\nfrom refs/heads/main^0\nM 100644 inline a.txt\ndata 5\nnewer\nM 100644 inline "scene 1: intro.md"\ndata 2\nhi\n';
      const made = spawnSync('git', ['-c', 'core.protectNTFS=false', '--git-dir', bare, 'fast-import', '--quiet'], { input: more, encoding: 'utf8' }); assert.equal(made.status, 0, made.stderr);
      const before = all(b); const d = tmp('d'); await G.setRemote(d, url);
      for (const dir of [b, d]) await assert.rejects(G.pull(dir, 'good-token'), (/** @type {any} */ e) => e.message.startsWith('scene 1: intro.md') && /Windows/.test(e.message) && /Nothing was brought here/.test(e.message));
      assert.deepEqual([all(b), all(d), await G.commitAll(b, 'You: a change'), (await G.history(d)).length], [before, {}, null, 0]);
    } finally { server.close(); }
  });

  // The files of a Pull come one by one: one that another program held stayed old, the others were new, and the next version recorded that half as this person's own:
  // "both have changes the other lacks", for good (review, 2027-01-01).
  (HAS_GIT ? test : test.skip)('project git remote: a file that cannot be changed stops a pull before anything is written, and the next pull brings all of it', async () => {
    const root = tmp('server'); spawnSync('git', ['init', '--bare', '-b', 'main', path.join(root, 'site.git')]);
    const server = gitServer(root, 'good-token'); await new Promise((r) => server.listen(0, '127.0.0.1', () => r(null)));
    const url = `http://127.0.0.1:${/** @type {any} */ (server.address()).port}/site.git`; const a = tmp('a');
    /** Another program has the file open. Windows then refuses to write it or, by what that program allows, only to delete it. @param {string} file @param {string} share @returns {Promise<() => Promise<void>>} */
    const open = async (file, share) => {
      const ps = spawn('powershell', ['-NoProfile', '-Command', `$f=[IO.File]::Open('${file}','Open','Read','${share}'); 'held'; Start-Sleep 60`], { stdio: ['ignore', 'pipe', 'inherit'] });
      await new Promise((ok, no) => { ps.stdout.on('data', (d) => { if (String(d).includes('held')) ok(null); }); ps.once('exit', () => no(new Error('the file could not be held'))); });
      return () => new Promise((ok) => { ps.once('exit', () => ok()); ps.kill(); });
    };
    /** A file that may only be read: the same refusal to write, on a Mac too. @param {string} file */
    const shut = async (file) => { fs.chmodSync(file, 0o444); return async () => fs.chmodSync(file, 0o644); };
    /** @type {[string, (f: string) => Promise<() => Promise<void>>][]} */ const ways = [['b.txt', shut], ...(process.platform === 'win32' ? /** @type {any} */ ([['b.txt', (/** @type {string} */ f) => open(f, 'Read')], ['gone.txt', (/** @type {string} */ f) => open(f, 'ReadWrite')]]) : [])];
    const all = (/** @type {string} */ dir) => Object.fromEntries(fs.readdirSync(dir).filter((n) => n !== '.git').map((n) => [n, fs.readFileSync(path.join(dir, n), 'utf8')]));
    try {
      if (process.getuid && process.getuid() === 0) return;   // root writes everywhere: nothing here can be held
      await G.setRemote(a, url);
      for (const [i, [name, hold]] of ways.entries()) {
        for (const n of ['a.txt', 'away.txt', 'b.txt', 'c.txt', 'gone.txt']) fs.writeFileSync(path.join(a, n), `old ${i}`);
        await G.push(a, 'good-token'); const b = tmp('b'); await G.setRemote(b, url); await G.pull(b, 'good-token'); const was = all(b);
        for (const n of ['a.txt', 'b.txt', 'c.txt']) fs.writeFileSync(path.join(a, n), `theirs ${i}`);
        for (const n of ['away.txt', 'gone.txt']) fs.rmSync(path.join(a, n)); fs.writeFileSync(path.join(a, `new${i}.txt`), 'theirs'); await G.push(a, 'good-token');
        const free = await hold(path.join(b, name));
        try {
          await assert.rejects(G.pull(b, 'good-token'), (/** @type {any} */ e) => e.message.startsWith(`${name} `) && !e.message.includes(b), `${i}: it names the file, without the folder`);
          assert.deepEqual(all(b), was, `${i}: nothing was written`);
        } finally { await free(); }
        assert.equal(await G.commitAll(b, 'You: a change'), null, `${i}: no version of a half`);
        await G.pull(b, 'good-token'); assert.deepEqual(all(b), all(a), `${i}: let go, all of it comes`);
      }
      // Nothing to bring: a file held is nobody's business.
      const b = tmp('b'); await G.setRemote(b, url); await G.pull(b, 'good-token'); fs.writeFileSync(path.join(b, 'a.txt'), 'mine'); const free = await shut(path.join(b, 'a.txt'));
      await G.pull(b, 'good-token'); await free(); assert.equal(fs.readFileSync(path.join(b, 'a.txt'), 'utf8'), 'mine');
    } finally { server.close(); }
  }, { timeoutMs: 40000 });

  test('cleanup: the folders this file made', () => {
    const { removeTree } = require(path.join(BUILD, 'removeTree.js'));   // Electron's own rmSync stops at a link and at a read-only file
    for (const d of tmpMade.splice(0)) { try { removeTree(d); } catch { /* a file still held: left */ } }
  });
};
