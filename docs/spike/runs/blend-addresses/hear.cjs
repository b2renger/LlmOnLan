// Who is asked for a file while a .blend is taken into a film (bring.py), and while a shot is drawn from it (shot.py), run as the client runs them. make.py made the files: each looks
// for something at \\?\GLOBALROOT\Device\NamedPipe\lolt-<name>, and this script holds these pipes. So nothing is sent to another computer, and whoever only asks if a file is there is heard.
//   node docs/spike/runs/blend-addresses/hear.cjs <blender> <folder of make.py> <bring|shot> [kind,kind…] [another kit folder, to hear an older version]
// Not heard: a name with a folder in it (a pipe's name has none): the strip's and the point cache's files.
const net = require('net'); const fs = require('fs'); const os = require('os'); const path = require('path'); const { spawn } = require('child_process');
const [blender, blends, how, kinds, kit = path.resolve(__dirname, '..', '..', '..', '..', 'shell', 'assets', 'blender-shot')] = process.argv.slice(2); if (!how) { console.log('usage: node hear.cjs <blender> <folder> <bring|shot> [kinds] [kit]'); process.exit(2); }
const FINE = ['clean', 'output', 'text', 'inside', 'movie', 'libpacked', 'embedded', 'weak', 'near', 'gone']; let heard = [];
for (const n of ['library.blend', 'image.png', 'unused.png', 'world.hdr', 'sound.wav', 'font.ttf', 'volume.vdb', 'alembic.abc', 'usdref.usda', 'meshcache.mdd', 'ocean', 'nodes.obj', 'computed.obj', 'bake', 'ies.ies', 'clip.mp4', 'output', 'text.py', 'packed.png', 'movie.mp4', 'libpacked.blend', 'embedded.blend', '']) net.createServer((c) => { heard.push(n || '(folder)'); c.on('error', () => {}); c.end(); setTimeout(() => c.destroy(), 30); }).on('error', (e) => console.log('NO PIPE', n, e.code)).listen(`\\\\.\\pipe\\lolt-${n}`);
const run = (dir) => new Promise((done) => { const p = spawn(blender, ['-b', '--factory-startup', '--disable-autoexec', '--offline-mode', '--python-exit-code', '3', '-P', path.join(dir, `${how}.py`), '--', dir], { windowsHide: true }); let o = ''; for (const s of [p.stdout, p.stderr]) s.on('data', (d) => { o += d; }); p.on('close', (code) => done({ code, o })); });
(async () => {
    await new Promise((r) => setTimeout(r, 400)); let wrong = 0; const list = kinds ? kinds.split(',') : fs.readdirSync(blends).flatMap((f) => /^far-(.*)\.blend$/.exec(f)?.[1] || []);
    for (const k of list) {
        const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'lolt-hear-')); for (const f of ['bring.py', 'lol3d.py', 'theirs.py', 'shot.py']) fs.copyFileSync(path.join(kit, f), path.join(dir, f)); fs.writeFileSync(path.join(dir, 'scene.py'), "light('studio'); camera([theirs()], 'three-quarter', orbit=20)");
        fs.writeFileSync(path.join(dir, 'job.json'), JSON.stringify({ theirs: path.resolve(blends, `far-${k}.blend`), most: 0, width: 64, height: 36, fps: 2, seconds: 1, cpu: true, colours: {} })); heard = [];
        const r = await run(dir); await new Promise((x) => setTimeout(x, 60)); fs.rmSync(dir, { recursive: true, force: true }); const j = JSON.parse(/^SHOT (.*)$/m.exec(r.o)?.[1] || '{}'); const taken = r.code === 0; const ok = !heard.length && taken === FINE.includes(k); wrong += ok ? 0 : 1;
        console.log(`${ok ? 'ok   ' : 'WRONG'} ${how} ${k.padEnd(10)} | asked: ${[...new Set(heard)].map((n) => `${n} x${heard.filter((x) => x === n).length}`).join(', ') || 'nobody'} | ${taken ? `taken${j.missing?.length ? `, missing ${j.missing}` : ''}` : j.error || j.closed || `exit ${r.code}`}`);
    }
    console.log(`${list.length} files, ${wrong} wrong`); process.exit(wrong ? 1 : 0);
})();
