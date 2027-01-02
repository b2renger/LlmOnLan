// @ts-check
// The tool `files` of the coding agent (AGENT_COMMANDS_PLAN step 1), src/main/agentFiles.ts alone, on real folders: each act,
// each refusal, a film, a name with accents, a long list, and that what is deleted comes back from History. This file's checks
// are the only wall (neither dsh's sandbox nor the fence sees the tool). The turn around it, and the real dsh: studio.test.mjs.
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const SHELL = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', '..', '..');
const BUILD = path.join(SHELL, 'build', 'main');
const WIN = process.platform === 'win32';
/** The folders this file makes, and its links: a link is taken off before its folder (on Electron, rmSync follows a junction). */
/** @type {string[]} */ const tmpMade = []; /** @type {string[]} */ const links = [];

export default (/** @type {any} */ test) => {
  const built = path.join(BUILD, 'agentFiles.js');
  test('agent-files: build/main/agentFiles.js is current', () => {
    assert.ok(fs.existsSync(built) && fs.statSync(built).mtimeMs >= fs.statSync(path.join(SHELL, 'src', 'main', 'agentFiles.ts')).mtimeMs, 'older than agentFiles.ts: npm --prefix shell run build');
  });
  const require = createRequire(import.meta.url);
  /** @type {any} */ const F = require(built);
  /** @type {any} */ const G = require(path.join(BUILD, 'projectGit.js'));
  /** @type {any} */ const S = require(path.join(BUILD, 'studio.js'));

  /** A project with these files, and a first version of it. @param {Record<string, string|Buffer>} files */
  async function project(files, kept = true) {
    const top = fs.realpathSync.native(fs.mkdtempSync(path.join(os.tmpdir(), 'lol-files-'))); tmpMade.push(top);
    const dir = path.join(top, 'p'); fs.mkdirSync(dir);
    const at = (/** @type {string} */ rel) => path.join(dir, ...rel.split('/'));
    const put = (/** @type {string} */ rel, /** @type {string|Buffer} */ body) => { fs.mkdirSync(path.dirname(at(rel)), { recursive: true }); fs.writeFileSync(at(rel), body); };
    for (const [rel, body] of Object.entries(files)) put(rel, body);
    if (kept) await G.commitAll(dir, 'You: before this reply', G.PERSON);
    const act = (/** @type {any} */ a, more = {}) => F.agentFiles(dir, a, { rel: (/** @type {string} */ p) => S.relPath(p, dir), not: '', stopped: () => false, ...more });
    const ok = async (/** @type {any} */ a) => { const r = await act(a); assert.equal(r.ok, true, `${JSON.stringify(a)}: ${r.text}`); return r.text; };
    /** Refused, in these words, on one line (the step log shows the first), and nothing moved. */
    const no = async (/** @type {any} */ a, /** @type {RegExp} */ why, more = {}) => {
      const before = names(); const r = await act(a, more);
      assert.equal(r.ok, false, `${JSON.stringify(a)}: ${r.text}`); assert.match(r.text, why, JSON.stringify(a)); assert.ok(!r.text.includes('\n'));
      assert.deepEqual(names(), before, `${JSON.stringify(a)} changed something`);
    };
    /** Every file and folder, but .git. */
    const names = () => { const out = /** @type {string[]} */ ([]); const walk = (/** @type {string} */ d, /** @type {string} */ r) => { for (const n of fs.readdirSync(d).sort()) { if (n === '.git') continue; const s = fs.lstatSync(path.join(d, n)); out.push(r + n + (s.isDirectory() ? '/' : '')); if (s.isDirectory()) walk(path.join(d, n), `${r}${n}/`); } }; walk(dir, ''); return out; };
    return { top, dir, at, put, act, ok, no, names };
  }

  // The one thing that comes from outside the project: the finished page of a skill, longer than its SKILL.md may be (webxr-quest's hands.html).
  test('agent-files: copy takes the page a skill brings, and nothing else of the skills\' folder', async () => {
    const p = await project({ 'a.txt': 'a' }); const skills = path.join(p.top, 'skills'); const more = { skills };
    fs.mkdirSync(path.join(skills, 'one', 'more'), { recursive: true }); fs.writeFileSync(path.join(p.top, 'private.html'), 'PRIVATE');
    for (const [rel, body] of [['one/SKILL.md', '# One'], ['one/page.html', '<p>é</p>'], ['one/more/deep.html', 'deep'], ['loose.html', 'loose']]) fs.writeFileSync(path.join(skills, rel), body);
    fs.symlinkSync(p.top, path.join(skills, 'linked'), 'junction'); links.push(path.join(skills, 'linked'));
    const asked = { action: 'copy', path: 'skill:one/page.html', to: 'index.html' };
    const r = await p.act(asked, more); assert.deepEqual(r, { ok: true, text: 'Copied skill:one/page.html to index.html (9 B).' });
    assert.equal(fs.readFileSync(p.at('index.html'), 'utf8'), '<p>é</p>');
    await p.no(asked, /index\.html is taken, and nothing is written over/, more);   // never over what the person has
    for (const named of ['skill:one/SKILL.md', 'skill:one/more/deep.html', 'skill:one/../loose.html', 'skill:../private.html', 'skill:linked/private.html', 'skill:two/page.html', 'skill:one', 'skill:', path.join(skills, 'one', 'page.html')]) {
      await p.no({ ...asked, path: named, to: 'b.html' }, /no skill brings .*: take the name that the skill gives\.|only files inside this project/, more);
    }
    await p.no({ ...asked, to: '../out.html' }, /only files inside this project/, more); await p.no({ ...asked, to: '.git/x.html' }, /history/, more);
    await p.no({ ...asked, to: 'c.html' }, /planning/, { ...more, not: 'planning: nothing is changed.' });
    for (const action of ['move', 'delete', 'list']) await p.no({ action, path: 'skill:one/page.html', to: 'd.html' }, /./, more);
    await p.no({ ...asked, to: 'e.html' }, /no skill brings/);   // a caller that gives no skills' folder
    // And as the app has it: the skill's own sentence, on the skills that come with LlmOnLan.
    const ours = { skills: path.join(SHELL, 'assets', 'skills') }; const named = (fs.readFileSync(path.join(ours.skills, 'webxr-quest', 'SKILL.md'), 'utf8').match(/`(skill:[^`]+)`/) || [])[1];
    assert.equal((await p.act({ action: 'copy', path: named, to: 'quest/' }, ours)).ok, true); assert.ok(fs.existsSync(p.at('quest/hands.html')));
  });

  test('agent-files: list, a folder, move, rename, copy, delete', async () => {
    const p = await project({ 'index.html': '<p>x</p>', 'a.jpg': 'A', 'b.jpg': 'BB', 'notes/one.txt': '1', 'project.json': '{}' });
    const all = await p.ok({ action: 'list' });
    assert.match(all, /^The project: 4 files, 12 B\.\n/);
    assert.match(all, /^a\.jpg {2}1 B {2}\d{4}-\d\d-\d\d \d\d:\d\d$/m);
    assert.match(all, /^notes\/ {2}\(1 file, 1 B\)$/m); assert.match(all, /^notes\/one\.txt {2}1 B/m);
    assert.ok(!all.includes('.git') && !all.includes('project.json'), `as the person's own list: ${all}`);
    assert.match(await p.ok({ action: 'list', path: 'notes' }), /^notes\/: 1 file, 1 B\.\nnotes\/one\.txt/);
    assert.match(await p.ok({ action: 'list', path: p.at('notes') }), /^notes\/: 1 file/, 'by its whole path too');
    assert.match(await p.ok({ action: 'list', path: p.dir }), /^The project: 4 files/);
    assert.match(await p.ok({ action: 'list', path: 'a.jpg' }), /^a\.jpg {2}1 B/);

    assert.equal(await p.ok({ action: 'folder', path: 'photos' }), 'Made the folder photos.');
    assert.equal(await p.ok({ action: 'folder', path: 'photos' }), 'The folder photos is already there.');
    assert.equal(await p.ok({ action: 'move', path: 'a.jpg', to: 'photos/01-a.jpg' }), 'Moved a.jpg to photos/01-a.jpg.');
    assert.equal(await p.ok({ action: 'move', path: 'b.jpg', to: 'photos' }), 'Moved b.jpg to photos/b.jpg.', 'into a folder that is there');
    assert.equal(await p.ok({ action: 'copy', path: 'photos/b.jpg', to: 'small/thumbs/' }), 'Copied photos/b.jpg to small/thumbs/b.jpg.', 'into one that the "/" makes');
    assert.equal(await p.ok({ action: 'copy', path: 'photos', to: 'old photos' }), 'Copied photos to old photos.');
    assert.equal(await p.ok({ action: 'move', path: './notes', to: 'texts' }), 'Moved notes to texts.');
    assert.equal(await p.ok({ action: 'delete', path: 'small' }), 'Deleted small (1 file, 2 B). The person finds it again in History.');
    assert.equal(await p.ok({ action: 'delete', path: 'index.html' }), 'Deleted index.html. The person finds it again in History.');
    fs.mkdirSync(p.at('empty')); assert.equal(await p.ok({ action: 'delete', path: 'empty' }), 'Deleted empty, an empty folder.');
    assert.deepEqual(p.names(), ['old photos/', 'old photos/01-a.jpg', 'old photos/b.jpg', 'photos/', 'photos/01-a.jpg', 'photos/b.jpg', 'project.json', 'texts/', 'texts/one.txt']);
    assert.equal(fs.readFileSync(p.at('photos/01-a.jpg'), 'utf8'), 'A');
  });

  test('agent-files: only inside the project, and never .git, project.json or a Blender file', async () => {
    const p = await project({ 'a.txt': 'a', 'project.json': '{}', 'sub/scene.blend': 'B', 'sub/x.txt': 'x' });
    fs.writeFileSync(path.join(p.top, 'secret.txt'), 'secret');
    for (const out of ['../secret.txt', 'sub/../../secret.txt', '..\\secret.txt', path.join(p.top, 'secret.txt'), '/etc/hosts', 'D:\\x\\a.txt', '\\\\server\\share\\a.txt', 'C:a.txt', '~/../../x/../..']) {
      if (!WIN && out.includes('\\')) continue;   // a name like another on a Mac
      await p.no({ action: 'list', path: out }, /only files inside this project|no .* here/);
      await p.no({ action: 'delete', path: out }, /only files inside this project|no .* here/);
      await p.no({ action: 'copy', path: out, to: 'got.txt' }, /only files inside this project|no .* here/);
      await p.no({ action: 'move', path: 'a.txt', to: out }, /only files inside this project|cannot be a name/);
    }
    assert.equal(fs.readFileSync(path.join(p.top, 'secret.txt'), 'utf8'), 'secret');
    for (const mine of ['.git', '.git/config', '.GIT/HEAD', 'project.json', 'Project.json']) {
      if (!WIN && /GIT|P/.test(mine)) continue;
      await p.no({ action: 'delete', path: mine }, /history \(\.git\)/); await p.no({ action: 'move', path: mine, to: 'x' }, /history \(\.git\)/); await p.no({ action: 'copy', path: mine, to: 'x' }, /history \(\.git\)/);
    }
    await p.no({ action: 'list', path: '.git' }, /history/); await p.no({ action: 'copy', path: 'a.txt', to: '.git/hooks/pre-commit' }, /history/); await p.no({ action: 'folder', path: '.git/x' }, /history/);
    if (WIN) await p.no({ action: 'delete', path: 'GIT~1' }, /history|no GIT~1 here/);   // the short name, where the disk keeps them
    await p.no({ action: 'delete', path: 'sub/scene.blend' }, /Blender file/); await p.no({ action: 'move', path: 'sub', to: 'other' }, /it holds sub\/scene\.blend/); await p.no({ action: 'delete', path: 'sub' }, /it holds sub\/scene\.blend/);
    await p.no({ action: 'copy', path: 'a.txt', to: 'b.blend' }, /Blender file/);
    // The project itself, a word that is no act, nothing where something is needed.
    for (const path of ['', '.', p.dir]) await p.no({ action: 'delete', path }, /give the path/);
    await p.no({ action: 'move', path: 'a.txt' }, /say where/); await p.no({ action: 'format', path: 'a.txt' }, /give an action/); await p.no(null, /give an action/); await p.no({ action: 'constructor' }, /give an action/);
    await p.no({ action: 'delete', path: 'none.txt' }, /no none\.txt here/);
  });

  test('agent-files: a link is not followed, moved or deleted, nor the folder that holds one', async () => {
    const p = await project({ 'a.txt': 'a', 'work/x.txt': 'x' });
    const out = path.join(p.top, 'out'); fs.mkdirSync(out); fs.writeFileSync(path.join(out, 'secret.txt'), 'secret');
    for (const at of [p.at('link'), p.at('work/link')]) { fs.symlinkSync(out, at, 'junction'); links.push(at); }
    for (const path of ['link', 'link/secret.txt']) for (const a of [{ action: 'delete', path }, { action: 'copy', path, to: 'got' }, { action: 'move', path, to: 'got' }, { action: 'list', path }]) await p.no(a, /a link to another place/);
    for (const to of ['link/a.txt', 'link/', 'link']) await p.no({ action: 'move', path: 'a.txt', to }, /a link to another place/);
    for (const a of [{ action: 'delete', path: 'work' }, { action: 'move', path: 'work', to: 'w' }, { action: 'copy', path: 'work', to: 'w' }]) await p.no(a, /it holds work\/link: a link/);
    const seen = await p.ok({ action: 'list' });
    assert.match(seen, /^link {2}\(a link, not followed\)$/m); assert.ok(!seen.includes('secret'), seen);
    assert.deepEqual(fs.readdirSync(out), ['secret.txt']);
  });

  test('agent-files: no name taken is written over, nothing goes inside itself, and a name works on Windows and on a Mac', async () => {
    const p = await project({ 'a.txt': 'a', 'b.txt': 'b', 'one/x.txt': 'x', 'two/one/y.txt': 'y' });
    for (const action of ['move', 'copy']) {
      await p.no({ action, path: 'a.txt', to: 'b.txt' }, /b\.txt is taken/);
      await p.no({ action, path: 'one', to: 'two' }, /two\/one is taken/);
      await p.no({ action, path: 'one', to: 'one/inside' }, /inside one itself/);
      await p.no({ action, path: 'a.txt', to: 'b.txt/a.txt' }, /a file stands where a folder is needed|taken/);
    }
    await p.no({ action: 'folder', path: 'b.txt' }, /taken/);
    for (const to of ['con.txt', 'a?.txt', 'a.txt.', 'x|y.txt', '.hidden', 'n'.repeat(70) + '.txt', Array(14).fill('d').join('/')]) await p.no({ action: 'move', path: 'a.txt', to }, /cannot be a name here|not a name/);
    assert.equal(fs.readFileSync(p.at('b.txt'), 'utf8'), 'b');
    // A kind of file LOL Vibe does not open itself may be arranged like the others.
    p.put('model.glb', 'G'); await p.ok({ action: 'move', path: 'model.glb', to: 'models/chair.glb' });
  });

  test('agent-files: A.JPG becomes a.jpg, and Go back gives A.JPG with its picture', async () => {
    const p = await project({ 'A.JPG': 'picture' });
    const before = (await G.history(p.dir))[0].oid;
    await p.ok({ action: 'move', path: 'A.JPG', to: 'a.jpg' });
    assert.deepEqual(p.names(), ['a.jpg']);
    await G.commitAll(p.dir, 'Agent: small letters', G.AGENT); await G.restore(p.dir, before);
    assert.equal(fs.readFileSync(p.at('A.JPG'), 'utf8'), 'picture');
  });

  test('agent-files: a name with accents, in either of its two spellings', async () => {
    const mac = 'e\u0301te\u0301.jpg'; const typed = '\u00e9t\u00e9.jpg';
    const p = await project({ [`photos/${mac}`]: 'E' });
    assert.ok((await p.ok({ action: 'list', path: 'photos' })).normalize('NFC').includes(typed));
    p.put('other.jpg', 'O'); await p.no({ action: 'move', path: 'other.jpg', to: `photos/${typed}` }, /taken/);
    await p.ok({ action: 'move', path: `photos/${typed}`, to: 'photos/\u00e0 la plage \u2014 1.jpg' });
    assert.equal(fs.readFileSync(p.at('photos/\u00e0 la plage \u2014 1.jpg'), 'utf8'), 'E');
  });

  test('agent-files: a long list says what it leaves out, and is short', async () => {
    const files = /** @type {Record<string, string>} */ ({}); for (let i = 0; i < 150; i++) { files[`photos/p${i}.jpg`] = 'x'; files[`node_modules/m${i}/i.js`] = 'x'; files[`.venv/m${i}.py`] = 'x'; } for (let i = 0; i < 230; i++) files[`t${String(i).padStart(3, '0')}.txt`] = 'x';
    const p = await project(files, false);
    const top = await p.ok({ action: 'list' });
    assert.match(top, /^photos\/ {2}\(150 files, 150 B\)$/m); for (const d of ['node_modules', '\\.venv']) assert.match(top, new RegExp(`^${d}/ {2}\\(not listed: a command brings it back\\)$`, 'm'));
    assert.ok(!top.includes('photos/p1.jpg'), 'a folder is counted, not listed'); assert.match(top, /list one of its folders/); assert.match(top, /And 33 more here/);
    assert.ok(top.split('\n').length <= 204, `${top.split('\n').length} lines`);
    assert.match(await p.ok({ action: 'list', path: 'photos' }), /photos\/p149\.jpg/);
  });

  test('agent-files: only what History holds is deleted, and it comes back', async () => {
    const p = await project({ '.gitignore': 'private/\n*.key\n', 'photo.jpg': 'P', 'private/diary.txt': 'D', 'my.key': 'K' });
    const start = (await G.history(p.dir))[0].oid;
    for (const path of ['private', 'private/diary.txt', 'my.key']) {
      await p.no({ action: 'delete', path }, /not kept in History/);
      // Under another name it would enter History, then a Push; and Go back would take it away without giving the first one back.
      for (const action of ['move', 'copy']) await p.no({ action, path, to: 'elsewhere' }, /kept out of History/);
    }
    // Without its .gitignore, all of them would enter the next version.
    await p.no({ action: 'delete', path: '.gitignore' }, /\.gitignore stays where it is/); await p.no({ action: 'move', path: '.gitignore', to: 'ignored.txt' }, /\.gitignore stays where it is/);
    // Made in this reply: no version has it yet, so one is made first.
    p.put('draft/new.txt', 'N'); p.put('photo.jpg', 'P, retouched');
    await p.ok({ action: 'delete', path: 'draft' }); await p.ok({ action: 'delete', path: 'photo.jpg' });
    const log = await G.history(p.dir); assert.equal(log[0].message, 'Agent: before deleting draft', 'one version for both: the second was in it');
    await G.commitAll(p.dir, 'Agent: tidy', G.AGENT);
    await G.restore(p.dir, log[0].oid);
    assert.equal(fs.readFileSync(p.at('photo.jpg'), 'utf8'), 'P, retouched'); assert.equal(fs.readFileSync(p.at('draft/new.txt'), 'utf8'), 'N');
    await G.restore(p.dir, start); assert.equal(fs.readFileSync(p.at('photo.jpg'), 'utf8'), 'P');
    assert.equal(fs.readFileSync(p.at('private/diary.txt'), 'utf8'), 'D', 'never touched');
  });

  test('agent-files: what stays on this computer only is neither deleted, moved nor copied, whatever .gitignore says and even when an older version has it', async () => {
    const film = { 'film.json': '{}', 'index.html': 'x', '.gitignore': 'shots/one/shot.mp4\n', 'shots/one/shot.mp4': 'V' };
    for (const files of [film, {}]) {      // a film, and a project that is none
      const p = await project({ ...files, 'refs/blender/scene-1.md': 'LIST', 'refs/blender/other.md': 'O' });
      for (const action of ['copy', 'move', 'delete']) for (const path of ['refs/blender/scene-1.md', 'refs/blender', 'refs']) await p.no({ action, path, to: 'elsewhere' }, /kept out of History|not kept in History|the film keeps/);
      if (files === film) await p.no({ action: 'copy', path: 'shots/one', to: 'elsewhere' }, /shots\/one\/shot\.mp4 is kept out of History/);
      // A version of an older LlmOnLan has the list: Go back leaves it as it is, so it would not give it back.
      const git = require('isomorphic-git'); await git.add({ fs, dir: p.dir, filepath: 'refs/blender/scene-1.md' }); await git.commit({ fs, dir: p.dir, message: 'old', author: G.PERSON });
      await p.no({ action: 'delete', path: 'refs/blender/scene-1.md' }, /not kept in History|the film keeps/); await p.no({ action: 'copy', path: 'refs/blender/scene-1.md', to: 'mine.md' }, /kept out of History/);
      p.put('copy.md', 'LIST'); await p.ok({ action: 'delete', path: 'copy.md' }); assert.equal((await G.history(p.dir))[0].message, 'Agent: before deleting copy.md', 'the list does not count as its copy');
    }
    const p = await project({ 'a.txt': 'a' }); p.put('models/chair.blend.0a1b2c3d.tmp', 'half'); await p.no({ action: 'copy', path: 'models', to: 'm' }, /it holds models\/chair\.blend\.0a1b2c3d\.tmp: a Blender file/);
  });

  test('agent-files: a version that left a held file out does not count as having it; nor is anything deleted that no version can take', async () => {
    const p = await project({ 'a.txt': 'a', 'b.txt': 'b', '.gitignore': 'private/\n', 'private/x': 'X' }); const start = (await G.history(p.dir))[0].oid;
    const was = fs.readFileSync; const hold = (/** @type {string} */ rel) => { /** @type {any} */ (fs).readFileSync = (/** @type {any} */ f, /** @type {any[]} */ ...o) => { if (path.resolve(String(f)) === p.at(rel)) throw Object.assign(new Error('EBUSY'), { code: 'EBUSY' }); return was(f, ...o); }; };
    p.put('a.txt', 'an hour by hand'); p.put('b.txt', 'too');
    try {
      hold('a.txt'); assert.ok(await G.commitAll(p.dir, 'You: before this reply', G.PERSON)); await p.no({ action: 'delete', path: 'a.txt' }, /a program holds this file/);
      hold('.gitignore'); await p.no({ action: 'move', path: 'private', to: 'open' }, /a program holds this file/);      // unread, it would name nothing
    } finally { fs.readFileSync = was; }
    // A merge begun with git: no version can be made, so what changed since the last one stays. What that one has may go.
    fs.writeFileSync(p.at('.git/MERGE_HEAD'), `${start}\n`); await p.no({ action: 'delete', path: 'a.txt' }, /not kept in History/); fs.rmSync(p.at('.git/MERGE_HEAD'));
    await p.ok({ action: 'delete', path: 'a.txt' }); const [last] = await G.history(p.dir); assert.equal(last.message, 'Agent: before deleting a.txt');
    await G.restore(p.dir, last.oid); assert.equal(fs.readFileSync(p.at('a.txt'), 'utf8'), 'an hour by hand');
  });

  test('agent-files: a reply that may change nothing lists, and does nothing else; nor does one the person stopped', async () => {
    const p = await project({ 'a.txt': 'a' });
    for (const more of [{ not: 'planning: nothing is changed.' }, { stopped: () => true }]) {
      for (const a of [{ action: 'folder', path: 'x' }, { action: 'move', path: 'a.txt', to: 'b.txt' }, { action: 'copy', path: 'a.txt', to: 'b.txt' }, { action: 'delete', path: 'a.txt' }]) await p.no(a, /planning: nothing is changed|stopped by the person/, more);
      assert.equal((await p.act({ action: 'list' }, more)).ok, true);
    }
  });

  test('agent-files: in a film its texts, its shots and what they name stay; the rest may be arranged, and a picture copied out', async () => {
    const p = await project({
      'film.json': JSON.stringify({ shots: [{ id: 'one', from: 'refs/logo.png' }] }), 'index.html': 'x', 'look.mjs': 'export const font = "refs/été.ttf";', 'subject.md': 's',
      'shots/one/shot.mjs': 'image("refs/chair%20red.png")', 'shots/one/scene.py': 'import bpy', 'shots/one/start.png': 'S',
      'refs/logo.png': 'L', 'refs/été.ttf': 'T', 'refs/chair red.png': 'C', 'refs/unused.png': 'U', 'refs/annotations/a.png': 'N', 'sounds/one.mp3': 'M', 'my.py': 'print(1)',
    });
    for (const path of ['film.json', 'index.html', 'look.mjs', 'subject.md', 'shots', 'shots/one', 'shots/one/start.png', 'refs/annotations/a.png']) for (const a of [{ action: 'delete', path }, { action: 'move', path, to: 'away' }]) await p.no(a, /the film keeps/);
    await p.no({ action: 'delete', path: 'refs' }, /it holds refs\/annotations/);
    await p.no({ action: 'move', path: 'refs/logo.png', to: 'logo.png' }, /the film uses it \(film\.json names it\)/); await p.no({ action: 'delete', path: 'refs/été.ttf' }, /look\.mjs names it/); await p.no({ action: 'delete', path: 'refs/chair red.png' }, /shots\/one\/shot\.mjs names it/);
    // A program put into a shot would pass for one our agent wrote.
    for (const action of ['copy', 'move']) await p.no({ action, path: 'my.py', to: 'shots/two/scene.py' }, /the film keeps/);
    await p.no({ action: 'folder', path: 'shots/two' }, /the film keeps/);
    await p.ok({ action: 'copy', path: 'shots/one/start.png', to: 'refs/start.png' }); await p.ok({ action: 'move', path: 'refs/unused.png', to: 'refs/old/unused.png' }); await p.ok({ action: 'delete', path: 'sounds' });
    // The same names in a project that is no film are files like the others.
    const web = await project({ 'index.html': 'x', 'shots/a.png': 'a' }); await web.ok({ action: 'move', path: 'shots', to: 'pictures' }); await web.ok({ action: 'move', path: 'index.html', to: 'old.html' });
  });

  test('agent-files: a file that a program holds stays, and it is said; a read-only one is a file like the others (Windows)', async () => {
    if (!WIN) return;   // a Mac renames and deletes a file that is open
    const p = await project({ 'a.txt': 'a' });
    const holder = spawn('powershell.exe', ['-NoProfile', '-Command', `$f = [IO.File]::Open('${p.at('a.txt')}', 'Open', 'Read', 'None'); 'held'; $null = [Console]::In.ReadLine(); $f.Close()`], { windowsHide: true });
    const gone = new Promise((r) => holder.on('exit', r));
    try {
      await new Promise((r, no) => { holder.stdout.once('data', r); gone.then(() => no(new Error('the holder did not start'))); });
      await p.no({ action: 'move', path: 'a.txt', to: 'b.txt' }, /a program holds this file/); await p.no({ action: 'delete', path: 'a.txt' }, /a program holds this file/);
    } finally { holder.stdin.end('\n'); await gone; }
    fs.chmodSync(p.at('a.txt'), 0o444);
    await p.ok({ action: 'move', path: 'a.txt', to: 'b.txt' }); await p.ok({ action: 'delete', path: 'b.txt' });
    assert.deepEqual(p.names(), []);
  });

  test('agent-files: how the step log names an act', () => {
    const say = (/** @type {any} */ a) => { const s = F.filesStep(a, (/** @type {string} */ p) => S.relPath(p, path.join(os.tmpdir(), 'p'))); return `${s.name} ${s.target}`.trim(); };
    assert.equal(say({ action: 'list' }), 'list the project'); assert.equal(say({ action: 'list', path: 'photos' }), 'list photos');
    assert.equal(say({ action: 'move', path: path.join(os.tmpdir(), 'p', 'a.jpg'), to: './photos/a.jpg' }), 'move a.jpg → photos/a.jpg'); assert.equal(say({ action: 'copy', path: 'a', to: 'b' }), 'copy a → b');
    assert.equal(say({ action: 'delete', path: 'a', to: 'b' }), 'delete a'); assert.equal(say({ action: 'folder', path: 'x' }), 'make folder x');
    assert.equal(say({}), 'files'); assert.equal(say(null), 'files'); assert.equal(say({ action: 'toString', path: 3 }), 'files');
  });

  test('agent-files: the folders of these tests are gone', () => {
    for (const l of links) try { fs.unlinkSync(l); } catch { fs.rmdirSync(l); }
    for (const d of tmpMade) require(path.join(BUILD, 'removeTree.js')).removeTree(d);
    assert.ok(tmpMade.every((d) => !fs.existsSync(d)));
  });
};
