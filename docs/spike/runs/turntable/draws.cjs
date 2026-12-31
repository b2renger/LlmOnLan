// Four models drawn as the client draws a shot, with the words of before and with `turntable`, timed (MOTION_IDEAS_PLAN step 2). What a processor cannot tell:
// how it looks and how long it takes with EEVEE, the engine the shots use, which needs a graphics card.
//
//   node docs/spike/runs/turntable/draws.cjs <models> <blender> <out> [eevee,eevee-plain,cycles] [seconds] [name,name…]
//
// <models>: as for ten_sentences.cjs. For each model and each way: out.mp4, four stills f0..f3.png (a quarter of a turn apart), seam-a.png and seam-b.png (the first picture,
// and the one that would come after the last), then one line: the seconds of the whole film. `eevee-plain`: without ray tracing. `cycles`: the slower, more exact engine, on the
// card (OPTIX, else CUDA, METAL…). `cpu`: Cycles on 8 threads, in small, to try the script.
const fs = require('fs'); const path = require('path'); const { spawnSync } = require('child_process'); const KIT = path.resolve(__dirname, '..', '..', '..', '..', 'shell', 'assets', 'blender-shot');
const [models, blender, out, ways = 'eevee,eevee-plain,cycles', secs = '6', names = 'chair.blend,vase.glb,bare.obj,lamp.glb'] = process.argv.slice(2); if (!out) { console.log('usage: node draws.cjs <models> <blender> <out> [ways] [seconds] [names]'); process.exit(2); }
const WORDS = { before: "light('studio')\nground('ground')\ncamera([theirs()], 'three-quarter', orbit=360)\n", turntable: 'turntable(theirs())\n' };
const STILLS = `
import time
if hasattr(r.image_settings, 'media_type'): r.image_settings.media_type = 'IMAGE'
r.image_settings.file_format = 'PNG'; r.use_file_extension = True
for name, f in [(f'f{i}', 1 + s.frame_end * i // 4) for i in range(4)] + [('seam-a', 1), ('seam-b', s.frame_end + 1)]: s.frame_set(f); r.filepath = at(name + '.png'); bpy.ops.render.render(write_still=True)
t = bpy.data.objects.get('turntable')
if t:
    a = []
    for f in range(1, s.frame_end + 2): s.frame_set(f); a.append(t.rotation_euler.z)
    d = [abs(q - p) * 57.29578 for p, q in zip(a, a[1:])]; print('TURN', round(min(d), 3), round(max(d), 3), flush=True)      # degrees from a picture to the next, the seam too: one speed is twice the same
sized(); engine(); WAY
if hasattr(r.image_settings, 'media_type'): r.image_settings.media_type = 'VIDEO'
r.image_settings.file_format = 'FFMPEG'; v = r.ffmpeg; v.format, v.codec, v.constant_rate_factor, v.audio_codec = 'MPEG4', 'H264', 'HIGH', 'NONE'; r.use_file_extension = False; r.filepath = at('out.mp4'); t0 = time.time()
bpy.ops.render.render(animation=True); print('TIME', round(time.time() - t0, 1), s.frame_end, r.engine, flush=True)
`;
const CARD = `
p = bpy.context.preferences.addons['cycles'].preferences
for k in ('OPTIX', 'CUDA', 'METAL', 'HIP', 'ONEAPI'):
    try: p.compute_device_type = k; p.get_devices(); break
    except TypeError: pass
for d in p.devices: d.use = d.type != 'CPU'
print('CARD', p.compute_device_type, [d.name for d in p.devices if d.use], flush=True)
`;
const cycles = (dev, n) => `s.render.engine = 'CYCLES'; s.cycles.device = '${dev}'; s.cycles.samples = ${n}; s.cycles.use_denoising = True; s.cycles.max_bounces = 6; r.threads = 8`;
const WAY = { eevee: 'pass', 'eevee-plain': 's.eevee.use_raytracing = False', cycles: cycles('GPU', 64), cpu: cycles('CPU', 24) };
for (const name of names.split(',')) for (const [words, scene] of Object.entries(WORDS)) for (const way of ways.split(',')) {
    if (words === 'before' && way === 'eevee-plain') continue;      // it has no ray tracing already
    const dir = path.resolve(out, `${name}-${words}-${way}`); fs.rmSync(dir, { recursive: true, force: true }); fs.mkdirSync(dir, { recursive: true }); for (const f of ['lol3d.py', 'theirs.py']) fs.copyFileSync(path.join(KIT, f), path.join(dir, f)); fs.writeFileSync(path.join(dir, 'scene.py'), scene);
    const [head] = fs.readFileSync(path.join(KIT, 'shot.py'), 'utf8').split(/^if hasattr\(r\.image_settings/m); fs.writeFileSync(path.join(dir, 'shot.py'), `${head}${way === 'cycles' ? CARD : ''}\n${WAY[way]}\n${STILLS.replace('WAY', WAY[way])}`); const small = way === 'cpu';
    fs.writeFileSync(path.join(dir, 'job.json'), JSON.stringify({ width: small ? 640 : 1280, height: small ? 360 : 720, fps: 30, seconds: Number(secs), strict: false, theirs: path.resolve(models, `${name}.blend`), colours: { ground: '#efe9de', ink: '#16130f', a: '#e4502e', b: '#2a6f93', c: '#f0b32f' }, ...(small ? { cpu: true } : {}) }));
    const r = spawnSync(blender, ['-b', '--factory-startup', '--disable-autoexec', '--offline-mode', '--python-exit-code', '3', '-P', path.join(dir, 'shot.py'), '--', dir], { encoding: 'utf8', windowsHide: true, maxBuffer: 1e9 }); const said = r.stdout.split(/\r?\n/).filter((l) => /^(TIME|SHOT|CARD|TURN) /.test(l)); fs.writeFileSync(path.join(dir, 'log.txt'), r.stdout + r.stderr);
    console.log(`${name} | ${words} | ${way} | ${said.join(' | ') || `exit ${r.status}`}`);
}
