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

  test('project git: what History would lose is named, by content and not by name', async () => {
    const dir = tmp('lost'); const put = (n, body) => fs.writeFileSync(path.join(dir, n), body);
    put('.gitignore', '*.key\n'); put('a.txt', 'A'); put('my.key', 'K'); await G.commitAll(dir, 'You: first', G.PERSON);
    put('copy.txt', 'A'); put('new.txt', 'N');
    assert.deepEqual(await G.notInHistory(dir, ['a.txt', 'copy.txt', 'new.txt', 'my.key']), ['new.txt', 'my.key']);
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
