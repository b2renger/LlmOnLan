// @ts-check
// The IDE's project history (src/main/projectGit.ts; owner, 2026-09-28: isomorphic-git): a commit only when something
// changed; the log newest first; a commit's changes file by file (text or "binary"); going back = a NEW commit that
// makes the tracked files what they were, leaving a never-committed file alone; and the projects API never lists or
// counts the .git folder.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const require = createRequire(import.meta.url);
const BUILD = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', '..', '..', 'build', 'main');
/** Every folder this file makes, removed by its last test (night n° 24: six runs had left hundreds in the temp folder). */
const tmpMade = [];
const tmp = (name) => { const d = fs.mkdtempSync(path.join(os.tmpdir(), `lol-git-${name}-`)); tmpMade.push(d); return d; };

export default (test) => {
  /** @type {any} */ const G = require(path.join(BUILD, 'projectGit.js'));

  test('project git: commits only a change, logs newest first, and says what each commit changed', async () => {
    const dir = tmp('log');
    fs.writeFileSync(path.join(dir, 'index.html'), '<h1>one</h1>\n');
    fs.writeFileSync(path.join(dir, 'old.txt'), 'bye\n');
    const first = await G.commitAll(dir, 'Agent: make a page', G.AGENT);
    assert.match(first, G.OID_RE);
    assert.equal(await G.commitAll(dir, 'nothing', G.PERSON), null, 'no change, no commit');

    fs.writeFileSync(path.join(dir, 'index.html'), '<h1>two</h1>\n');
    fs.rmSync(path.join(dir, 'old.txt'));
    fs.mkdirSync(path.join(dir, 'src'));
    fs.writeFileSync(path.join(dir, 'src', 'app.js'), 'console.log(1)\n');
    fs.writeFileSync(path.join(dir, 'pic.png'), Buffer.from([137, 80, 78, 71, 0, 0, 1]));
    const second = await G.commitAll(dir, 'You:   edit\n index.html', G.PERSON);
    assert.match(second, G.OID_RE);

    const log = await G.history(dir);
    assert.deepEqual(log.map((c) => c.message), ['You: edit index.html', 'Agent: make a page'], 'newest first, one line');
    assert.deepEqual(log.map((c) => c.author), ['You', 'LOL Vibe agent']);
    assert.ok(log[0].time > Date.now() - 60000);

    const files = await G.changes(dir, second);
    assert.deepEqual(files.map((f) => f.path), ['index.html', 'old.txt', 'pic.png', 'src/app.js']);
    assert.deepEqual(files[0], { path: 'index.html', before: '<h1>one</h1>\n', after: '<h1>two</h1>\n', binary: false });
    assert.deepEqual(files[1], { path: 'old.txt', before: 'bye\n', after: null, binary: false });
    assert.deepEqual(files[2], { path: 'pic.png', before: null, after: null, binary: true });
    assert.equal(files[3].before, null);
    assert.deepEqual((await G.changes(dir, first)).map((f) => f.path), ['index.html', 'old.txt'], 'the first commit adds everything');
    assert.deepEqual(await G.history(tmp('empty')), [], 'no repository yet: no history');
  });

  test('project git: many new files are one version, every one in it, and git\'s list is not written again for each', async () => {
    const dir = tmp('many'); const names = Array.from({ length: 130 }, (_, i) => `dist/f${String(i).padStart(3, '0')}.js`);
    fs.mkdirSync(path.join(dir, 'dist')); for (const n of names) fs.writeFileSync(path.join(dir, n), n);
    const real = fs.promises.writeFile; let lists = 0;
    fs.promises.writeFile = /** @type {any} */ ((/** @type {any[]} */ ...a) => { if (/[\\/]\.git[\\/]index$/.test(String(a[0]))) lists += 1; return /** @type {any} */ (real)(...a); });
    let oid; try { oid = await G.commitAll(dir, 'a build'); } finally { fs.promises.writeFile = real; }
    assert.deepEqual((await G.changes(dir, oid)).map((f) => [f.path, f.after]), names.map((n) => [n, n]));
    assert.ok(lists > 0 && lists < 10, `git's list was written ${lists} times`);
  });

  test('project git: a save in the middle of a commit does not lose the commit, and its temporary file is never in it', async () => {
    const dir = tmp('save');
    for (let i = 0; i < 12; i++) fs.writeFileSync(path.join(dir, `a${i}.txt`), 'x\n');
    let going = true; let n = 0;
    const saves = (async () => {     // what projects.ts does at each save: name.<random>.tmp, then a rename
      while (going) { const t = path.join(dir, `film.json.${(n + 1e11).toString(36)}.tmp`); await fs.promises.writeFile(t, `{"n":${n++}}`); for (;;) { try { await fs.promises.rename(t, path.join(dir, 'film.json')); break; } catch { await new Promise((r) => setTimeout(r, 5)); } } }
    })();
    fs.writeFileSync(path.join(dir, 'notes.abcdef.tmp'), 'a person\'s own\n');
    const made = [];
    try { for (let i = 0; i < 25; i++) { fs.writeFileSync(path.join(dir, 'b.txt'), `${i}\n`); made.push(await G.commitAll(dir, `v${i}`)); } } finally { going = false; await saves; }
    assert.equal(made.filter(Boolean).length, 25);
    const seen = []; for (const oid of made) seen.push(...(await G.changes(dir, oid)).map((f) => f.path).filter((f) => f.endsWith('.tmp')));
    assert.deepEqual(seen, ['notes.abcdef.tmp'], 'a file of a person\'s with a name close to it is a file like the others');
  });

  test('project git: going back is a new commit — tracked files as they were, a never-committed file untouched', async () => {
    const dir = tmp('back');
    fs.writeFileSync(path.join(dir, 'a.txt'), 'A1');
    fs.writeFileSync(path.join(dir, 'gone.txt'), 'G');
    const v1 = await G.commitAll(dir, 'Agent: first', G.AGENT);
    fs.writeFileSync(path.join(dir, 'a.txt'), 'A2');
    fs.rmSync(path.join(dir, 'gone.txt'));
    fs.writeFileSync(path.join(dir, 'new.txt'), 'N');
    await G.commitAll(dir, 'Agent: second', G.AGENT);
    fs.writeFileSync(path.join(dir, 'scratch.txt'), 'not committed');

    const back = await G.restore(dir, v1);
    assert.match(back, G.OID_RE);
    assert.equal(fs.readFileSync(path.join(dir, 'a.txt'), 'utf8'), 'A1');
    assert.equal(fs.readFileSync(path.join(dir, 'gone.txt'), 'utf8'), 'G', 'a deleted file comes back');
    assert.equal(fs.existsSync(path.join(dir, 'new.txt')), false, 'a later file goes');
    const log = await G.history(dir);
    assert.deepEqual(log.map((c) => c.message), ['Back to: Agent: first', 'You: before going back', 'Agent: second', 'Agent: first'], 'nothing is rewritten: the reply is still in the history');
    assert.deepEqual((await G.changes(dir, log[1].oid)).map((f) => f.path), ['scratch.txt'], 'what was in no version is in one now');
    assert.equal(fs.readFileSync(path.join(dir, 'scratch.txt'), 'utf8'), 'not committed', 'never deleted');
    assert.equal(await G.restore(dir, log[0].oid), null, 'already there: no commit');
  });

  test('project git: a file changed and not recorded yet is in the history before going back writes over it', async () => {
    const dir = tmp('kept'); const file = path.join(dir, 'effect.ecproj');
    fs.writeFileSync(file, 'the agent\'s'); const v1 = await G.commitAll(dir, 'Agent: first', G.AGENT);
    fs.writeFileSync(file, 'an hour by hand');
    assert.equal(await G.restore(dir, v1), await G.history(dir).then((l) => l[0].oid)); assert.equal(fs.readFileSync(file, 'utf8'), 'the agent\'s');
    const mine = (await G.history(dir)).find((c) => c.message === 'You: before going back');
    await G.restore(dir, mine.oid); assert.equal(fs.readFileSync(file, 'utf8'), 'an hour by hand', 'and it comes back');
  });

  test('project git: going back after a file changed only its capitals keeps it (one file on Windows and on a Mac)', async () => {
    const dir = tmp('case'); const names = () => fs.readdirSync(dir).filter((n) => n !== '.git');
    fs.writeFileSync(path.join(dir, 'A.JPG'), 'picture'); const v1 = await G.commitAll(dir, 'You: first', G.PERSON);
    fs.renameSync(path.join(dir, 'A.JPG'), path.join(dir, 'a.jpg')); await G.commitAll(dir, 'Agent: small letters', G.AGENT);
    await G.restore(dir, v1); assert.deepEqual(names(), ['A.JPG']); assert.equal(fs.readFileSync(path.join(dir, 'A.JPG'), 'utf8'), 'picture');
  });

  test('project git: a link in the project is in no version and stops none; nothing is written or taken away through one', async () => {
    const dir = tmp('link'); const away = tmp('away'); const at = (n) => path.join(dir, n); fs.writeFileSync(path.join(away, 'a.txt'), 'not of the project');
    fs.mkdirSync(at('build')); fs.writeFileSync(at('build/a.txt'), 'A1'); fs.writeFileSync(at('b.txt'), 'B1'); const v1 = await G.commitAll(dir, 'Agent: first', G.AGENT);
    fs.symlinkSync(away, at('latest'), 'junction'); fs.writeFileSync(at('b.txt'), 'B2');
    const v2 = await G.commitAll(dir, 'Agent: second', G.AGENT, '', true); assert.deepEqual((await G.changes(dir, v2)).map((f) => f.path), ['b.txt']);
    await G.restore(dir, v1); assert.equal(fs.readFileSync(at('b.txt'), 'utf8'), 'B1', 'a link that no version speaks of is in nobody\'s way');
    // A folder that was there, a link now: what it leads to is neither written nor taken away, the other files come back, and the link is named.
    const went = async (/** @type {string} */ oid) => { /** @type {Set<string>} */ const left = new Set(); await G.restore(dir, oid, left); return [...left]; };
    fs.rmSync(at('build'), { recursive: true }); fs.symlinkSync(away, at('build'), 'junction'); fs.writeFileSync(at('b.txt'), 'B3');
    assert.deepEqual(await went(v1), ['build']); assert.equal(fs.readFileSync(at('b.txt'), 'utf8'), 'B1');
    assert.deepEqual([fs.readdirSync(away), fs.readFileSync(path.join(away, 'a.txt'), 'utf8'), fs.lstatSync(at('build')).isSymbolicLink()], [['a.txt'], 'not of the project', true]);
    fs.unlinkSync(at('build')); fs.unlinkSync(at('latest'));
    fs.symlinkSync(path.join(away, 'never there'), at('broken'), 'junction'); await G.restore(dir, v1); assert.equal(fs.readFileSync(at('build/a.txt'), 'utf8'), 'A1'); fs.unlinkSync(at('broken'));
    // A link to a file: the other place's file keeps its words (going back wrote the link's own path in it).
    try { fs.rmSync(at('b.txt')); fs.symlinkSync(path.join(away, 'a.txt'), at('b.txt'), 'file'); } catch (e) { console.log(`     (no link to a file on this computer: ${e.code})`); return; }
    assert.deepEqual(await went(v1), ['b.txt']); assert.equal(fs.readFileSync(path.join(away, 'a.txt'), 'utf8'), 'not of the project');
  });

  test('project git: a project that holds a link to a file goes back: its other files do, and the link stays as it is', async () => {
    const dir = tmp('with-link'); const away = tmp('its-place'); const at = (/** @type {string} */ n) => path.join(dir, n); const there = path.join(away, 'a.txt'); fs.writeFileSync(there, 'not of the project');
    const back = async (/** @type {string} */ oid) => { fs.writeFileSync(at('b.txt'), 'later'); /** @type {Set<string>} */ const left = new Set(); await G.restore(dir, oid, left); assert.equal(fs.readFileSync(there, 'utf8'), 'not of the project'); return [fs.readFileSync(at('b.txt'), 'utf8'), ...left]; };
    fs.writeFileSync(at('b.txt'), 'B0'); const v0 = await G.commitAll(dir, 'You: no link yet', G.PERSON);
    try { fs.symlinkSync(there, at('l.txt'), 'file'); } catch (e) { console.log(`     (no link to a file on this computer: ${e.code})`); return; }
    fs.writeFileSync(at('b.txt'), 'B1'); const v1 = await G.commitAll(dir, 'Agent: with the link', G.AGENT); const isLink = () => fs.lstatSync(at('l.txt')).isSymbolicLink();
    assert.deepEqual(await back(v1), ['B1'], 'the link is as it was: nothing to say'); assert.ok(isLink());
    assert.deepEqual(await back(v0), ['B0', 'l.txt'], 'a link made since stays, and is named'); assert.ok(isLink());
    // The link is gone, or a file of the person's is in its place: its address was written there as if it were a text.
    fs.unlinkSync(at('l.txt')); assert.deepEqual(await back(v1), ['B1', 'l.txt']); assert.equal(fs.existsSync(at('l.txt')), false);
    fs.writeFileSync(at('l.txt'), 'mine'); assert.deepEqual(await back(v1), ['B1', 'l.txt']); assert.equal(fs.readFileSync(at('l.txt'), 'utf8'), 'mine');
  });

  test('project git: a link to a file that did not change makes no version; one that leads elsewhere does', async () => {
    const dir = tmp('same-link'); const away = tmp('linked'); const at = path.join(dir, 'l.txt'); for (const n of ['a.txt', 'b.txt']) fs.writeFileSync(path.join(away, n), n);
    try { fs.symlinkSync(path.join(away, 'a.txt'), at, 'file'); } catch (e) { console.log(`     (no link to a file on this computer: ${e.code})`); return; }
    const v1 = await G.commitAll(dir, 'Agent: a link', G.AGENT); assert.match(v1, G.OID_RE);
    assert.equal(await G.commitAll(dir, 'Agent: an answer only', G.AGENT), null, 'nothing changed: the same link');
    fs.writeFileSync(path.join(away, 'a.txt'), 'the other place changed'); assert.equal(await G.commitAll(dir, 'Agent: an answer only', G.AGENT), null, 'what it leads to is not the project\'s');
    fs.unlinkSync(at); fs.symlinkSync(path.join(away, 'b.txt'), at, 'file'); assert.match(await G.commitAll(dir, 'Agent: another place', G.AGENT), G.OID_RE);
  });

  test('project git: what History would lose is named, by content and not by name', async () => {
    const dir = tmp('lost'); const put = (n, body) => fs.writeFileSync(path.join(dir, n), body);
    put('.gitignore', '*.key\n'); put('a.txt', 'A'); put('my.key', 'K'); await G.commitAll(dir, 'You: first', G.PERSON);
    put('copy.txt', 'A'); put('new.txt', 'N');
    assert.deepEqual(await G.notInHistory(dir, ['a.txt', 'copy.txt', 'new.txt', 'my.key']), ['new.txt', 'my.key']);
  });

  /** `file` is held by another program while `fn` runs, as Windows says it: no read of it answers. */
  const held = async (file, fn) => {
    const was = [fs.readFileSync, fs.promises.readFile]; const busy = (f) => { if (path.resolve(String(f)) === path.resolve(file)) throw Object.assign(new Error(`EBUSY: resource busy or locked, open '${f}'`), { code: 'EBUSY' }); };
    fs.readFileSync = (f, ...o) => { busy(f); return was[0](f, ...o); }; fs.promises.readFile = async (f, ...o) => { busy(f); return was[1].call(fs.promises, f, ...o); };
    try { return await fn(); } finally { [fs.readFileSync, fs.promises.readFile] = was; }
  };
  const names = async (dir, oid) => (await G.changes(dir, oid)).map((f) => f.path);

  test('project git: a file that another program holds waits for the next version, and the rest is recorded; going back and a Push stop whole before anything is written', async () => {
    const dir = tmp('held'); const at = (n) => path.join(dir, n); fs.writeFileSync(at('film.json'), '1'); fs.writeFileSync(at('effect.ecproj'), 'one'); const v1 = await G.commitAll(dir, 'Agent: first', G.AGENT);
    for (const name of ['effect.ecproj', 'new.ecproj']) {      // one the history follows, and one it has never seen
      fs.writeFileSync(at(name), `an hour by hand in ${name}`); fs.writeFileSync(at('film.json'), `by hand beside ${name}`);
      await held(at(name), async () => {
        await assert.rejects(G.restore(dir, v1), /EBUSY/); await assert.rejects(G.push(dir, null), /EBUSY/); assert.equal(fs.readFileSync(at('film.json'), 'utf8'), `by hand beside ${name}`, 'nothing was written');
        assert.deepEqual(await names(dir, await G.commitAll(dir, 'You: before this reply', G.PERSON, 'project.json')), ['film.json']); assert.equal(await G.commitAll(dir, 'You: before this reply'), null);
      });
      assert.deepEqual(await names(dir, await G.commitAll(dir, 'Agent: next', G.AGENT)), [name], 'let go: it is in the next one');
    }
    fs.writeFileSync(at('.gitignore'), 'shots/01/shot.mp4\n'); fs.mkdirSync(at('shots/01'), { recursive: true }); fs.writeFileSync(at('shots/01/shot.mp4'), 'FILM');
    await held(at('.gitignore'), () => assert.rejects(G.commitAll(dir, 'x'), /EBUSY/, 'its lines unread, the films would go in'));
    // One in a folder of the project, as a private list beside a page's data: git's own listing says nothing of it, and takes the file.
    fs.mkdirSync(at('data/old'), { recursive: true }); fs.writeFileSync(at('data/.gitignore'), 'class.csv\n'); fs.writeFileSync(at('data/old/class.csv'), 'names'); fs.writeFileSync(at('data/b.txt'), 'b');
    await held(at('data/.gitignore'), () => assert.rejects(G.commitAll(dir, 'x'), /EBUSY/, 'a file that it names would go in'));
    const kept = await names(dir, await G.commitAll(dir, 'You: data')); assert.ok(kept.includes('data/b.txt') && !kept.includes('data/old/class.csv'), String(kept));
    await held(at('data/.gitignore'), () => assert.rejects(G.leftOut(dir, ['data/old/class.csv']), /EBUSY/));
  });

  test('project git: what LlmOnLan leaves out of the history stays out, and on the disk, back to before its line was in .gitignore and forward again', async () => {
    const dir = tmp('ours'); const put = (n, t) => { fs.mkdirSync(path.dirname(path.join(dir, n)), { recursive: true }); fs.writeFileSync(path.join(dir, n), t); }; const drawn = { 'shots/01/shot.mp4': 'FILM', 'shots/01/effect.mp4': 'FILM 2', 'refs/annotations/a.jpg': 'NOTE' };
    const there = () => { for (const [n, t] of Object.entries(drawn)) assert.equal(fs.existsSync(path.join(dir, n)) && fs.readFileSync(path.join(dir, n), 'utf8'), t, n); };
    put('film.json', '{}'); const v1 = await G.commitAll(dir, 'Agent: the list', G.AGENT);
    put('.gitignore', 'mine/\nshots/01/shot.mp4\nshots/*/effect.mp4\nrefs/annotations/\n'); put('shots/01/scene.py', 'x'); for (const [n, t] of Object.entries(drawn)) put(n, t); const v2 = await G.commitAll(dir, 'Agent: a shot', G.AGENT);
    assert.deepEqual(await names(dir, await G.restore(dir, v1)), ['.gitignore', 'shots/01/scene.py']); there(); assert.equal(fs.readFileSync(path.join(dir, '.gitignore'), 'utf8'), 'shots/01/shot.mp4\nshots/*/effect.mp4\nrefs/annotations/\n', 'our lines stay, theirs go back');
    assert.deepEqual(await names(dir, await G.restore(dir, v2)), ['.gitignore', 'shots/01/scene.py']); there();
    // A history that an older LlmOnLan has filled so: they leave it, and stay on the disk.
    fs.rmSync(path.join(dir, '.gitignore')); assert.deepEqual(await names(dir, await G.commitAll(dir, 'Back to: Agent: the list')), ['.gitignore', ...Object.keys(drawn)].sort());
    assert.deepEqual(await names(dir, await G.restore(dir, v2)), ['.gitignore', ...Object.keys(drawn)].sort()); there(); put('shots/01/shot.mp4', drawn['shots/01/shot.mp4'] = 'drawn again'); assert.equal(await G.commitAll(dir, 'You: before this reply'), null, 'and nothing of them comes back');
  });

  // What a Push sends is what the versions hold. A Mac often writes é as two signs in the name of a file; typed in .gitignore it is one.
  test('project git: a file that .gitignore names is in no version, in either way of writing an accent', async () => {
    const [one, two] = ['NFC', 'NFD'].map((form) => 'élèves.csv'.normalize(form));
    for (const line of [one, two]) for (const name of [one, two]) {
      const first = async (rules) => { const dir = tmp('accent'); for (const [n, t] of [['.gitignore', rules], [name, 'x'], ['other.csv', 'x']]) fs.writeFileSync(path.join(dir, n), t); const has = await names(dir, await G.commitAll(dir, 'Agent: first', G.AGENT)); assert.equal(await G.commitAll(dir, 'You: nothing new'), null); return has; };
      assert.deepEqual(await first(`${line}\n`), ['.gitignore', 'other.csv']);
      assert.deepEqual(await first(`*.csv\n!${line}\n`), ['.gitignore', name], 'an exception lets it in');
    }
  });

  test('project git: no version while a merge the person began with git is not finished; Go back says why, and writes nothing', async () => {
    const dir = tmp('merge'); const f = path.join(dir, 'index.html'); fs.writeFileSync(f, 'one'); const v1 = await G.commitAll(dir, 'Agent: first', G.AGENT); const open = path.join(dir, '.git', 'MERGE_HEAD');
    fs.writeFileSync(open, `${v1}\n`); fs.writeFileSync(f, '<<<<<<< HEAD\nours\n=======\nside\n>>>>>>> side\n'); assert.equal(await G.commitAll(dir, 'You: before this reply'), null);
    for (const go of [() => G.restore(dir, v1), () => G.push(dir, null), () => G.pull(dir, null)]) await assert.rejects(go, /a merge begun with git .* is not finished/); assert.deepEqual([(await G.history(dir)).length, fs.readFileSync(f, 'utf8').slice(0, 7)], [1, '<<<<<<<']);
    fs.rmSync(open); assert.match(await G.commitAll(dir, 'You: a save'), G.OID_RE);
  });

  test('project git: the projects API never lists or counts the .git folder', async () => {
    const { createProjectsApi } = require(path.join(BUILD, 'projects.js'));
    const root = tmp('api');
    const api = createProjectsApi({ rootDir: root, shellApi: { showItemInFolder() {}, openPath: async () => '' } });
    const made = await api.create({ name: 'hist', kind: 'dom' });
    assert.equal(made.ok, true);
    const dir = path.join(root, made.project.id);
    fs.writeFileSync(path.join(dir, 'index.html'), '<p>x</p>');
    await G.commitAll(dir, 'Agent: x', G.AGENT);
    assert.ok(fs.existsSync(path.join(dir, '.git')));
    const listed = await api.listFiles(made.project.id);
    assert.equal(listed.ok, true);
    assert.equal(listed.files.some((f) => f.path.startsWith('.git')), false, 'no .git entry');
    assert.ok(listed.files.some((f) => f.path === 'index.html'));
  });

  test('cleanup: the folders this file made', () => {
    const { removeTree } = require(path.join(BUILD, 'removeTree.js'));   // Electron's own rmSync stops at a link and at a read-only file
    for (const d of tmpMade.splice(0)) { try { removeTree(d); } catch { /* a file still held: left */ } }
  });
};
