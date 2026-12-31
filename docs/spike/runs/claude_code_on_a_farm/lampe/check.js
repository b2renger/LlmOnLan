// The sketch is compiled (g++ in WSL) against a small stand-in for Arduino.h and played: presses that bounce, a long press, the pot at 0, half and full.
const fs = require('fs'), path = require('path'); const { spawnSync } = require('child_process'); const dir = process.argv[2]; const f = path.join(dir, 'lampe/lampe.ino');
if (!fs.existsSync(f)) { console.log(JSON.stringify({ pass: false, fails: 'no lampe/lampe.ino' })); process.exit(1); }
const t = path.join(dir, '..', path.basename(dir) + '-build'); fs.mkdirSync(t, { recursive: true }); for (const x of ['Arduino.h', 'main.cpp']) fs.copyFileSync(path.join(__dirname, x), path.join(t, x));
const src = fs.readFileSync(f, 'utf8'); const protos = [...src.matchAll(/^(?!\s*(?:else|return))\s*((?:void|int|bool|boolean|byte|float|long|unsigned long|uint8_t)\s+\w+\s*\([^;{)]*\))\s*\{/gm)].map((m) => m[1] + ';').filter((p) => !/=/.test(p)).join('\n');
fs.writeFileSync(path.join(t, 'sketch.inc'), protos + '\n' + src.replace(/#include\s*<Arduino\.h>/, '')); const w = t.replace(/\\/g, '/').replace(/^([A-Za-z]):/, (_, d) => '/mnt/' + d.toLowerCase());
const c = spawnSync('wsl.exe', ['--exec', 'g++', '-std=c++17', '-w', '-o', `${w}/a.out`, `${w}/main.cpp`], { encoding: 'utf8', env: { ...process.env, MSYS_NO_PATHCONV: '1' } });
if (c.status) { console.log(JSON.stringify({ pass: false, fails: 'does not compile: ' + c.stderr.slice(0, 400) })); process.exit(1); }
const r = spawnSync('wsl.exe', ['--exec', `${w}/a.out`], { encoding: 'utf8' }); const j = JSON.parse(r.stdout.trim().split('\n').pop()); j.wiring = fs.existsSync(path.join(dir, 'CABLAGE.md')); if (!j.wiring) { j.pass = false; j.fails += '; no CABLAGE.md'; } console.log(JSON.stringify(j));
