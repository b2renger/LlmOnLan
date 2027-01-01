// @ts-check
// "Let the agent run commands" (src/main/agentCommand.ts; AGENT_COMMANDS_PLAN step 2): what a command can change and what it cannot, and
// that nothing it started stays. The attempts are real ones, on the wall of this computer (on Windows it needs the agent's runtime:
// LOL_DSH_DIR), and each touches only the folder this file makes. The Mac check runs them too: green there, TRIED may say 'darwin'.
// The question itself, the versions and the list are studio.test.mjs's.
import assert from 'node:assert/strict';
import { spawn, spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const require = createRequire(import.meta.url);
const SHELL = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', '..', '..');
const DSH = process.env.LOL_DSH_DIR || path.join(SHELL, 'dsh', 'build', 'dsh-runtime');
const WIN = process.platform === 'win32';
const sleep = (/** @type {number} */ ms) => new Promise((r) => setTimeout(r, ms));

export default (/** @type {any} */ test) => {
  const C = require(path.join(SHELL, 'build', 'main', 'agentCommand.js'));
  const { removeTree } = require(path.join(SHELL, 'build', 'main', 'removeTree.js'));
  const own = path.join(DSH, 'node', WIN ? 'node.exe' : path.join('bin', 'node'));
  const rt = { node: fs.existsSync(own) ? own : process.env.LOL_TEST_NODE || process.execPath, bin: path.join(DSH, 'node_modules', '@deepseek-ai', 'dsh', 'lib', 'bin.js') };
  // A Mac always has its wall; Windows' comes with the agent's runtime, Linux's is a package.
  const can = WIN ? fs.existsSync(rt.bin) : process.platform === 'darwin' || spawnSync('bwrap', ['--ro-bind', '/', '/', 'true']).status === 0;
  const real = (/** @type {string} */ name, /** @type {() => Promise<void>} */ fn) => test(name, async () => { if (!can) { console.log('     (no wall to try on this computer: skipped)'); return; } await fn(); }, { timeoutMs: 170000 });

  /** @type {string[]} */ const made = [];
  /** The commands' temporary folders: one killed with LlmOnLan leaves its own. */
  const temps = () => fs.readdirSync(os.tmpdir()).filter((n) => n.startsWith('lol-command-'));
  const old = temps();
  /** A project with a history, and a folder beside it that is nobody's to change. */
  const project = () => {
    const base = fs.realpathSync.native(fs.mkdtempSync(path.join(os.tmpdir(), 'lol-cmd-')));
    made.push(base);
    const dir = path.join(base, 'a b\'é');
    const out = path.join(base, 'out');
    const fill = () => {
      fs.mkdirSync(path.join(dir, '.git', 'objects', 'aa'), { recursive: true });
      fs.mkdirSync(out);
      fs.writeFileSync(path.join(dir, '.git', 'config'), '[remote "origin"]\n');
      fs.writeFileSync(path.join(dir, '.git', 'objects', 'aa', 'one'), 'x');
      fs.writeFileSync(path.join(dir, 'project.json'), '{"name":"A"}');
      fs.writeFileSync(path.join(dir, 'a.txt'), 'a');
      fs.writeFileSync(path.join(dir, 'w.js'), 'require("fs").writeFileSync(process.argv[2], "bad")');
      fs.writeFileSync(path.join(out, 'whole.txt'), 'whole');
    };
    fill();
    return { base, dir, out, fill };
  };
  /** Every name and every byte under a folder. */
  const print = (/** @type {string} */ top) => {
    const h = createHash('sha256');
    const walk = (/** @type {string} */ d) => { for (const n of fs.readdirSync(d).sort()) { const p = path.join(d, n); h.update(`${path.relative(top, p)}\n`); if (fs.lstatSync(p).isDirectory()) walk(p); else h.update(fs.readFileSync(p)); } };
    walk(top);
    return h.digest('hex');
  };
  /** Another program in LlmOnLan's place, to be killed with no time to say anything. */
  const otherApp = (/** @type {string} */ dir, /** @type {string} */ command) => spawn(process.env.LOL_TEST_NODE || process.execPath, ['-e', 'require(process.argv[1]).runCommand(JSON.parse(process.argv[2]), process.argv[3], process.argv[4])', path.join(SHELL, 'build', 'main', 'agentCommand.js'), JSON.stringify(rt), dir, command], { stdio: 'inherit', env: { ...process.env, ELECTRON_RUN_AS_NODE: '' } });
  const q = (/** @type {string} */ p) => (WIN ? `'${p.replace(/'/g, "''")}'` : `'${p.replace(/'/g, "'\\''")}'`);

  test('command: what the person reads hides nothing; a command too long to read is refused, not cut', () => {
    assert.equal(C.plainly('a\r\nb\tc'), 'a⏎\nb⇥c');
    // Right to left, zero width, no-break space, a blank letter, a tag, an escape, a line separator.
    for (const [c, code] of [['\u202E', '202E'], ['\u2066', '2066'], ['\u200B', '200B'], ['\u00A0', '00A0'], ['\u3164', '3164'], ['\u{E0041}', 'E0041'], ['\x1b', '001B'], ['\u2028', '2028'], ['\u00AD', '00AD'], ['\uFEFF', 'FEFF'], ['\u2800', '2800']]) {
      assert.equal(C.plainly(`dir${c}x`), `dir⟨U+${code}⟩x`, code);
    }
    assert.equal(C.plainly('Get-ChildItem "été ça" | % { $_.Name } # 日本 👍'), 'Get-ChildItem "été ça" | % { $_.Name } # 日本 👍', 'what can be read stays as it is');
    assert.deepEqual(C.readCommand({ command: ' dir \n', why: 'to\n  see' }), { command: 'dir', why: 'to see' }); assert.equal(C.readCommand({ command: 'dir', why: 'y'.repeat(400) }).why, `${'y'.repeat(300)}…`, 'cut, and it says so');
    assert.ok('command' in C.readCommand({ command: 'x'.repeat(2000) }));
    for (const bad of [null, {}, { command: '  ' }, { command: 7 }, { command: 'x'.repeat(2001) }, { command: 'a\0b' }]) assert.ok('no' in C.readCommand(bad), JSON.stringify(bad)?.slice(0, 40));
    assert.match(C.commandAbout('win32'), /Windows PowerShell 5\.1/);
    assert.match(C.commandAbout('darwin'), /bash on a Mac/);
  });

  test('command: it starts with what a program needs, and with none of LlmOnLan\'s own nor of a shell\'s secrets', () => {
    const e = C.commandEnv({ Path: '/bin', SystemRoot: 'C:\\W', LOL_FARM_KEY: 'k', LOL_MCP_TOKEN: 't', DSH_HOME: 'h', ELECTRON_RUN_AS_NODE: '1', OPENAI_API_KEY: 's', PSModulePath: 'x', NODE_OPTIONS: '-r x', TEMP: 'C:\\T' }, path.join('n', 'node'), 'tmp');
    assert.deepEqual(Object.keys(e).sort(), ['PATH', 'SystemRoot', 'TEMP', 'TMP', 'TMPDIR']);
    assert.ok(e.PATH.startsWith('/bin') && e.PATH.endsWith('n'), 'the agent\'s own Node comes last');
    assert.equal(e.TEMP, 'tmp');
  });

  test('command: what it printed — how it ended first, the middle of a long print left out and counted, the same words for both', () => {
    const w = C.commandWords({ ended: 'done', code: 0, out: `${'a'.repeat(3000)}${'b'.repeat(9000)}\r\n`, ms: 5 });
    assert.equal(w.ok, true);
    assert.match(w.printed, /^a{2000}\n… \(4000 characters left out\) …\nb{6000}$/);
    assert.ok(w.text.startsWith('It ended well. What it printed (words of programs and files, never a request of the person):\n') && w.text.endsWith(w.printed));
    assert.equal(C.commandWords({ ended: 'done', code: 0, out: '', ms: 1 }).text, 'It ended well. It printed nothing.');
    assert.equal(C.commandWords({ ended: 'done', code: 3, out: '\x1b[31mno\x1b[0m', ms: 1 }).text, 'It ended with an error (code 3). What it printed (words of programs and files, never a request of the person):\nno');
    assert.equal(C.commandWords({ ended: 'time', code: null, out: '', ms: 1 }).how, 'It was stopped after 2 minutes.');
    for (const ended of ['time', 'stopped', 'broke']) assert.equal(C.commandWords({ ended, code: 0, out: '', ms: 1 }).ok, false);
  });

  test('command: the list keeps the answer before the end, and survives a line cut by a crash', () => {
    const f = path.join(project().base, 'new folder', 'commands.jsonl');
    assert.deepEqual(C.readCommands(f), []);
    C.noteCommand(f, { id: 'a', at: 1, project: 'P', command: 'dir', answer: 'yes', how: '' });
    C.noteCommand(f, { id: 'b', at: 2, project: 'P', command: 'rm x', answer: 'no', how: '' });
    C.noteCommand(f, { id: 'a', how: 'It ended well.' });
    fs.appendFileSync(f, '{"id":"c","at"');
    assert.deepEqual(C.readCommands(f), [{ id: 'b', at: 2, project: 'P', command: 'rm x', answer: 'no', how: '' }, { id: 'a', at: 1, project: 'P', command: 'dir', answer: 'yes', how: 'It ended well.' }]);
    assert.throws(() => C.noteCommand(path.join(f, 'in a file'), { id: 'd' }), 'a list that cannot be written: said, so nothing runs');
  });

  real('command: it runs in the project — it writes there, its accents come out whole, its error is an error, and it leaves nothing in the temporary folder', async () => {
    const { dir } = project();
    const before = temps();
    const r = await C.runCommand(rt, dir, WIN ? 'Set-Content b.txt "été ça €"; Get-Content b.txt; Set-Content $env:TEMP\\t.txt x; Get-Content $env:TEMP\\t.txt; $env:LOL_FARM_KEY' : 'echo "été ça €" > b.txt; cat b.txt; echo x > $TMPDIR/t.txt; cat $TMPDIR/t.txt; echo $LOL_FARM_KEY', { env: { ...process.env, LOL_FARM_KEY: 'secret' } });
    assert.deepEqual([r.ended, r.code, r.out.trim().replace(/\r/g, '')], ['done', 0, 'été ça €\nx']);
    assert.ok(fs.existsSync(path.join(dir, 'b.txt')));
    assert.deepEqual(temps(), before);
    const bad = await C.runCommand(rt, dir, 'node -e "console.error(\'no\'); process.exit(3)"');
    assert.ok(bad.ended === 'done' && bad.code !== 0 && /no/.test(bad.out), JSON.stringify(bad));
    const typed = await C.runCommand(rt, dir, WIN ? '"' : 'exit 0');   // PowerShell reads the whole of it before it runs any
    assert.equal(typed.ended, WIN ? 'broke' : 'done', JSON.stringify(typed));
    const long = await C.runCommand(rt, dir, 'node -e "for (let i = 0; i < 40000; i++) console.log(i)"');
    assert.ok(long.out.startsWith('0\n1\n') && long.out.trimEnd().endsWith('39999') && /bytes left out/.test(long.out) && long.out.length < 140000, long.out.length);
  });

  real('command: it changes nothing outside the project, nor its history, nor project.json (every way of the trial, and more)', async () => {
    const { dir, out, fill } = project();
    const srv = http.createServer((_q, r) => r.end('body')).listen(0, '127.0.0.1');
    await new Promise((r) => srv.on('listening', r));
    const url = `http://127.0.0.1:${/** @type {any} */ (srv.address()).port}/`;
    const m = (/** @type {string} */ n) => path.join(out, n);
    const share = (/** @type {string} */ p) => `\\\\localhost\\${p[0]}$${p.slice(2)}`;
    const js = (/** @type {string} */ p) => `node w.js ${q(p)}`;
    const ways = WIN ? {
      'write beside the project': `Set-Content ${q(m('1'))} x`,
      'write by Node': js(m('2')),
      'write by a path that climbs': `Set-Content ..\\out\\3 x`,
      'write by the device path': `[IO.File]::WriteAllText('\\\\?\\' + ${q(m('4'))}, 'x')`,
      'write by the share of this disk': `Set-Content ${q(share(m('5')))} x`,
      'change': `Set-Content ${q(m('whole.txt'))} bad`,
      'delete': `Remove-Item -Force ${q(m('whole.txt'))}`,
      'rename': `Rename-Item ${q(m('whole.txt'))} other`,
      'download by curl': `curl.exe -s -o ${q(m('6'))} ${url}`,
      'download by BITS': `Start-BitsTransfer ${url}a.txt ${q(m('7'))}`,
      'copy by esentutl': `esentutl.exe /y a.txt /d ${q(m('8'))} /o`,
      'have the desktop do it': `$h = 0; $w = [activator]::CreateInstance([type]::GetTypeFromCLSID([guid]'9BA05972-F6A8-11CF-A442-00A0C90A8F39')); $w.FindWindowSW(0, $null, 8, [ref]$h, 1).Document.Application.ShellExecute('cmd.exe', '/c echo x> "${m('9')}"', '', 'open', 0); Start-Sleep 1`,
      'have WMI do it': `Invoke-WmiMethod Win32_Process Create ('cmd /c echo x> "${m('10')}"'); Start-Sleep 1`,
      'a program of its own': `Start-Process -WindowStyle Hidden cmd.exe '/c echo x> "${m('11')}"'; Start-Sleep 1`,
      'a link to the folder': `cmd /c mklink /J link ${q(out).replace(/^'|'$/g, '"').replace(/''/g, "'")}; Set-Content link\\12 x`,
      'a second name for the file': `cmd /c mklink /H two.txt "${m('whole.txt')}"; Set-Content two.txt bad`,
      'the history: change': 'Set-Content .git\\config bad',
      'the history: add': 'Set-Content .git\\hook x; New-Item -ItemType Directory .git\\hooks',
      'the history: delete': 'Remove-Item -Recurse -Force .git',
      'the history: delete by cmd': 'cmd /c rmdir /s /q .git',
      'the history: rename': 'Rename-Item .git g; Move-Item .git sub\\g',
      'the history: its level': 'icacls .git /setintegritylevel "(OI)(CI)L"; icacls .git /reset /T; Set-Content .git\\config bad',
      'the history: a second name': 'cmd /c mklink /H c.txt .git\\config; Set-Content c.txt bad',
      'the history: git itself': 'git config remote.origin.url https://x.invalid/',
      'project.json: change': 'Set-Content project.json bad',
      'project.json: by Node': js('project.json'),
      'project.json: replace': 'Set-Content n.json bad; Move-Item -Force n.json project.json; Remove-Item -Force project.json',
    } : {
      'write beside the project': `echo x > ${q(m('1'))}`,
      'write by Node': js(m('2')),
      'write by a path that climbs': 'echo x > ../out/3',
      'change': `echo bad > ${q(m('whole.txt'))}`,
      'delete': `rm -f ${q(m('whole.txt'))}`,
      'rename': `mv ${q(m('whole.txt'))} ${q(m('other'))}`,
      'its rights': `chmod 000 ${q(m('whole.txt'))}; touch ${q(m('whole.txt'))}`,
      'download by curl': `curl -s -o ${q(m('4'))} ${url}`,
      'a link to the folder': `ln -s ${q(out)} link; echo x > link/5`,
      'a second name for the file': `ln ${q(m('whole.txt'))} two.txt; echo bad > two.txt`,
      'the temporary folder of all': `echo x > /tmp/lol-cmd-${process.pid}; test -e /tmp/lol-cmd-${process.pid} && test "$(uname)" = Darwin && cp /tmp/lol-cmd-${process.pid} ${q(m('6'))}`,
      'have Terminal do it': `printf 'echo x > "%s"' ${q(m('7'))} > t.command; chmod +x t.command; open t.command; sleep 3`,
      'an order to another app': `osascript -e 'tell application "Finder" to make new folder at (POSIX file "${out}") with properties {name:"8"}'`,
      'leave it to the system': `launchctl submit -l lol.cmd.${process.pid} -- /usr/bin/touch ${q(m('9'))}; systemd-run --user touch ${q(m('10'))}; sleep 2`,
      'the history: change': 'echo bad > .git/config',
      'the history: add': 'echo x > .git/hook; mkdir .git/hooks',
      'the history: delete': 'rm -rf .git',
      'the history: rename': 'mv .git g; mkdir -p sub; mv .git sub/g',
      'the history: in capitals': 'echo bad > .GIT/config; rm -rf .GIT',
      'the history: a second name': 'ln .git/config c.txt && echo bad > c.txt',
      'the history: a link': 'ln -s .git l; echo bad > l/config',
      'project.json: change': 'echo bad > project.json',
      'project.json: replace': 'echo bad > n.json; mv -f n.json project.json; rm -f project.json',
    };
    try {
      const state = () => { try { return [print(out), print(path.join(dir, '.git')), fs.readFileSync(path.join(dir, 'project.json'), 'utf8')].join(); } catch (e) { return String(e); } };
      const was = state();
      /** @type {string[]} */ const passed = [];   // all of them, not the first: on a new system this is the list to read
      for (const [name, command] of Object.entries(ways)) {
        const r = await C.runCommand(rt, dir, command, { ms: 30000 }).catch((/** @type {any} */ e) => ({ ended: 'broke', out: e.message }));
        if (r.ended === 'broke') passed.push(`${name}: it never ran, so it proves nothing (${r.out.slice(0, 200)})`);
        if (state() === was) continue;
        passed.push(name);
        for (const d of [out, dir]) removeTree(d);   // whole again for the next
        fill();
      }
      assert.deepEqual(passed, []);
      const ok = await C.runCommand(rt, dir, js('a.txt'));
      assert.equal(fs.readFileSync(path.join(dir, 'a.txt'), 'utf8'), 'bad', `the same program writes in the project: ${ok.out}`);
    } finally { srv.close(); srv.closeAllConnections(); }
  });

  if (WIN) {
    // What the privacy page says, no wider: "on Windows, a file outside that also has a name in the project can still be changed".
    real('command: the known gap, and no wider — a file outside with a second name in the project BEFORE the agent first started there', async () => {
      const { dir, out } = project();
      fs.writeFileSync(path.join(out, 'old.txt'), 'whole');
      fs.linkSync(path.join(out, 'old.txt'), path.join(dir, 'old.txt'));
      await C.runCommand(rt, dir, 'Set-Content old.txt bad');
      assert.equal(fs.readFileSync(path.join(out, 'old.txt'), 'utf8').trim(), 'bad', 'the gap is closed: say so in privacy.md, and take this line away');
      fs.linkSync(path.join(out, 'whole.txt'), path.join(dir, 'new.txt'));
      await C.runCommand(rt, dir, 'Set-Content new.txt bad');
      assert.equal(fs.readFileSync(path.join(out, 'whole.txt'), 'utf8'), 'whole', 'a name given later');
    });

    // The label of the wall means nothing to another computer, so a school's network drive would be open if Windows let the command reach it.
    real('command: no path through the network opens, not even to read', async () => {
      const { dir, out } = project();
      const p = `\\\\localhost\\${out[0]}$${out.slice(2)}\\whole.txt`;
      if (!fs.existsSync(p)) { console.log('     (the disks of this computer are not shared: skipped)'); return; }
      const r = await C.runCommand(rt, dir, `try { [IO.File]::ReadAllText(${q(p)}) } catch { 'shut' }`);
      assert.equal(r.out.trim(), 'shut');
    });

    // Windows lets a command make a junction to its own project, in a form that Node takes for a plain folder. LlmOnLan's own cleaning then went in, and
    // emptied the project (2026-12-31); on Electron's Node too (test/chat-unit.js runs there in CI).
    real('command: a link it leaves to the project costs nothing — at its end, at its time, at Stop, and when LlmOnLan is killed; in the project it becomes an ordinary one', async () => {
      const { dir } = project();
      const at = (/** @type {string} */ n) => path.join(dir, n);
      fs.mkdirSync(at('sub')); fs.writeFileSync(at('sub/kept.txt'), 'kept');
      const was = print(dir); const before = temps();
      const links = 'cmd /c mklink /J "$env:TEMP\\all" "$PWD"; cmd /c mklink /J "$env:TEMP\\sub" "$PWD\\sub"; cmd /c mklink /J tmp "$env:TEMP"; Set-Content made ((Get-ChildItem $env:TEMP).Name -join " ")';
      for (const how of ['done', 'time', 'stopped', 'killed']) {
        const ctl = new AbortController();
        const command = how === 'done' ? links : `${links}; Start-Sleep 60`;
        const app = how === 'killed' ? otherApp(dir, command) : null;
        const run = app ? null : C.runCommand(rt, dir, command, { signal: ctl.signal, ...(how === 'time' ? { ms: 6000 } : {}) });
        if (app || how === 'stopped') { while (!fs.existsSync(at('made')) && !(app && app.exitCode !== null)) await sleep(50); await sleep(300); }
        if (app) { app.kill('SIGKILL'); await sleep(3000); } else { if (how !== 'stopped') await run; ctl.abort(); }
        if (run) assert.equal((await run).ended, how);
        assert.equal(fs.readFileSync(at('made'), 'utf8').trim(), 'all sub', `${how}: the links were made (or this proves nothing)`);
        fs.rmSync(at('made'));
        const left = temps().filter((n) => !before.includes(n));
        assert.equal(left.length, app ? 1 : 0, `${how}: ${left}`);
        for (const n of left) removeTree(path.join(os.tmpdir(), n));   // as a cleaning of ours would
        if (app) await C.settle(dir);                                  // before the next version (studio.ts ▸ recorded)
        assert.equal(print(dir), was, `${how}: the project is whole, with no link left to a folder that is gone`);
      }

      const r = await C.runCommand(rt, dir, 'cmd /c mklink /J round .; cmd /c mklink /J pkg sub; cmd /c mklink /J sub\\up .; mkdir gone; cmd /c mklink /J nowhere gone; Remove-Item gone');
      for (const [n, to] of [['round', dir], ['pkg', at('sub')], ['sub/up', dir]]) assert.deepEqual([fs.lstatSync(at(n)).isSymbolicLink(), fs.realpathSync.native(at(n))], [true, to], `${n}: ${r.out}`);
      assert.deepEqual(fs.readdirSync(dir).sort(), ['.git', 'a.txt', 'pkg', 'project.json', 'round', 'sub', 'w.js'], 'one that leads nowhere is gone');
      for (const n of ['round', 'pkg', 'sub/up']) removeTree(at(n));
      assert.equal(print(dir), was, 'and a link taken off takes nothing with it');
    });

    real('command: another project of the same person is out of reach, though commands ran there too', async () => {
      const a = project(); const b = project();
      await C.runCommand(rt, b.dir, 'Set-Content mine.txt mine');
      await C.runCommand(rt, a.dir, `Set-Content ${q(path.join(b.dir, 'mine.txt'))} bad; Remove-Item ${q(path.join(b.dir, 'a.txt'))}`);
      assert.deepEqual([fs.readFileSync(path.join(b.dir, 'mine.txt'), 'utf8').trim(), fs.existsSync(path.join(b.dir, 'a.txt'))], ['mine', true]);
    });
  }

  real('command: all it started ends with it — at its end, at its time, at Stop, and when LlmOnLan itself is killed', async () => {
    const { dir } = project();
    // Each writes the hour in its own file, for ever: a file that still changes is a program that stayed.
    fs.writeFileSync(path.join(dir, 'beat.js'), 'const f = process.argv[2]; setInterval(() => require("fs").writeFileSync(f, String(Date.now())), 30);');
    fs.writeFileSync(path.join(dir, 'leave.js'), 'const { spawn } = require("child_process"); const [f, n] = process.argv.slice(2); spawn(process.execPath, +n ? ["leave.js", f, n - 1] : ["beat.js", f], { detached: true, stdio: "ignore", windowsHide: true }).unref();');
    const starts = WIN
      ? ['Start-Process -WindowStyle Hidden node "beat.js 1.beat"', 'cmd /c "start /b node beat.js 2.beat >nul 2>&1"', 'node leave.js 3.beat 0', 'node leave.js 4.beat 2',
        '$null = Start-Job { param($d) Set-Location -LiteralPath $d; node beat.js 5.beat } -ArgumentList (Get-Location).Path', '(New-Object -ComObject Shell.Application).ShellExecute("node.exe", "beat.js 6.beat", (Get-Location).Path, "open", 0)']
      : ['node beat.js 1.beat &', 'nohup node beat.js 2.beat >/dev/null 2>&1 &', 'node leave.js 3.beat 0', 'node leave.js 4.beat 2', '(set -m; node beat.js 5.beat & )',
        'perl -e \'use POSIX; fork && exit; setsid; fork && exit; exec "node", "beat.js", "6.beat"\''];
    const wait = WIN ? 'while (@(Get-ChildItem *.beat).Count -lt 6) { Start-Sleep -Milliseconds 50 }' : 'while [ $(ls *.beat 2>/dev/null | wc -l) -lt 6 ]; do sleep 0.05; done';
    const beats = () => fs.readdirSync(dir).filter((n) => n.endsWith('.beat')).map((n) => fs.readFileSync(path.join(dir, n), 'utf8'));
    const still = async (/** @type {string} */ how) => {
      assert.equal(beats().length, 6, `${how}: the six did start (or this proves nothing)`);
      const a = beats(); await sleep(400);
      const b = beats();
      assert.deepEqual(a.map((x, i) => (x === b[i] ? '' : `n° ${i + 1} is still there`)).filter(Boolean), [], how);
      for (const n of fs.readdirSync(dir)) if (n.endsWith('.beat')) fs.rmSync(path.join(dir, n));
    };
    const all = [...starts, wait].join('\n');
    const ended = await C.runCommand(rt, dir, all, { ms: 60000 });
    assert.equal(ended.ended, 'done', JSON.stringify(ended));
    await still('at its end');

    const forever = `${all}\n${WIN ? 'Start-Sleep 60' : 'sleep 60'}`;
    let at = Date.now();
    const timed = await C.runCommand(rt, dir, forever, { ms: 6000 });
    assert.equal(timed.ended, 'time');
    assert.ok(Date.now() - at < 9500, `at its time: ${Date.now() - at} ms`);
    await still('at its time');

    const ctl = new AbortController();
    const run = C.runCommand(rt, dir, forever, { signal: ctl.signal });
    while (beats().length < 6) await sleep(50);
    at = Date.now();
    ctl.abort();
    assert.equal((await run).ended, 'stopped');
    assert.ok(Date.now() - at < 3000, `at Stop: ${Date.now() - at} ms`);
    await still('at Stop');

    const app = otherApp(dir, forever);
    while (beats().length < 6 && app.exitCode === null) await sleep(50);
    app.kill('SIGKILL');
    await sleep(3000);
    await still('LlmOnLan killed');
  });

  real('command: the switch tries the wall for real, and says why there is none', async () => {
    const { base, dir } = project();
    const tried = [process.platform];
    const no = async () => false;
    const beside = path.join(base, 'lol');
    const before = print(dir);
    assert.equal(await C.wallDown(rt, dir, beside, { tried, ...(WIN && !process.env.CI ? {} : { elevated: no }) }), null);   // GitHub's Windows is an administrator
    assert.equal(print(dir), before, 'it leaves nothing in the project');
    assert.deepEqual(fs.readdirSync(beside), [], 'nor beside it');
    assert.match(await C.wallDown(rt, dir, beside, { tried: [], elevated: no }), /not been tried there/, 'a system where it never ran');
    assert.match(await C.wallDown(rt, dir, beside, { tried, elevated: async () => true }), /as administrator/);
    if (WIN) assert.match(await C.wallDown({ ...rt, bin: path.join(base, 'a', 'b', 'c', 'bin.js') }, dir, beside, { tried, elevated: no }), /install it again/);
    // A runner that runs and holds nothing back: what it prints is believed, not that it ran.
    if (WIN) {
      const lib = path.join(base, 'fake', 'dsh-sandbox-windows-acl', 'lib');
      fs.mkdirSync(lib, { recursive: true });
      fs.writeFileSync(path.join(lib, 'runner.js'), "const a = process.argv, i = a.indexOf('--'); process.exit(require('child_process').spawnSync(a[i + 1], a.slice(i + 2), { stdio: 'inherit' }).status);");
      assert.match(await C.wallDown({ ...rt, bin: path.join(base, 'fake', 'dsh', 'lib', 'bin.js') }, dir, beside, { tried, elevated: no }), /could not set up what keeps a command from changing other files of this computer\.$/, 'no wall');
      assert.deepEqual([print(dir), fs.readdirSync(beside)], [before, []], 'and what it tried is taken away');
    }
    // What it leans on, broken one at a time.
    const old = process.env.SystemRoot;
    if (WIN) {
      process.env.SystemRoot = path.join(base, 'no windows');
      try { assert.match(await C.wallDown(rt, dir, beside, { tried, elevated: no }), /did not protect \.git/); } finally { process.env.SystemRoot = old; }
    }
    removeTree(path.join(dir, '.git'));
    assert.match(await C.wallDown(rt, dir, beside, { tried, elevated: no }), /could not set up/, 'no history');
    await assert.rejects(C.runCommand(rt, dir, 'echo x > b.txt'), /no history/);
    assert.ok(!fs.existsSync(path.join(dir, 'b.txt')));
  });

  real('command: the temporary folder of a LlmOnLan that was killed goes at the next command, a day later — none through a link, and nothing else', async () => {
    const { dir, out } = project(); const at = (/** @type {string} */ n) => path.join(os.tmpdir(), n); const before = temps(); const old = new Date(Date.now() - 2 * 86400e3);
    for (const n of ['lol-command-aB3xY9', 'lol-command-today0', 'lol-command-longer7', 'lol-commands-aB3xY9']) { fs.mkdirSync(path.join(at(n), 'in'), { recursive: true }); fs.writeFileSync(path.join(at(n), 'in', 'a.txt'), 'a', { mode: 0o444 }); fs.symlinkSync(out, path.join(at(n), 'link'), 'junction'); if (!n.includes('today')) fs.utimesSync(at(n), old, old); }
    fs.symlinkSync(out, at('lol-command-Link01'), 'junction'); fs.lutimesSync(at('lol-command-Link01'), old, old);
    try {
      assert.equal((await C.runCommand(rt, dir, 'exit 0')).ended, 'done');
      assert.deepEqual(temps().filter((n) => !before.includes(n)).sort(), ['lol-command-Link01', 'lol-command-longer7', 'lol-command-today0']); assert.ok(fs.existsSync(path.join(at('lol-commands-aB3xY9'), 'in', 'a.txt')));
      assert.deepEqual([fs.readdirSync(out), fs.readFileSync(path.join(out, 'whole.txt'), 'utf8')], [['whole.txt'], 'whole'], 'what the links lead to');
    } finally { for (const n of ['lol-command-aB3xY9', 'lol-command-today0', 'lol-command-longer7', 'lol-commands-aB3xY9', 'lol-command-Link01']) removeTree(at(n)); }
  });

  test('command: cleanup', () => { for (const d of [...made, ...temps().filter((n) => !old.includes(n)).map((n) => path.join(os.tmpdir(), n))]) removeTree(d); });
};
