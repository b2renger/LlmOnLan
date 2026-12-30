# blender -b --factory-startup --python-exit-code 3 -P shot.py -- <scene.py> <out folder> <build|draft|final> <seconds> [width height fps]
# One shot of a film. The model's scene.py makes the objects, the camera and the light; the size, the length and the
# way of drawing are set here, after it, so a shot always fits its film. build: run it and look for what is missing.
import bpy, json, os, sys, time
a = sys.argv[sys.argv.index('--') + 1:]
src, out, how, seconds = a[0], a[1], a[2], float(a[3])
W, H, FPS = (int(x) for x in (a[4:7] or (1280, 720, 25)))
out = os.path.abspath(out); os.makedirs(out, exist_ok=True)
bpy.ops.wm.read_factory_settings(use_empty=True)
s = bpy.context.scene
s.render.fps, s.frame_start, s.frame_end = FPS, 1, round(seconds * FPS)
t0 = time.time()
# LOL3D=1: the scene is written with lol3d.py's words, and looked at by its check.
names = {'__name__': '__main__', 'SECONDS': seconds, 'FPS': FPS, 'LAST': s.frame_end}
kit = os.environ.get('LOL3D') and os.path.join(os.path.dirname(os.path.abspath(__file__)), 'lol3d.py')
if kit: exec(compile(open(kit, encoding='utf-8').read(), 'lol3d.py', 'exec'), names)
code = open(src, encoding='utf-8').read()
try: exec(compile(code, 'scene.py', 'exec'), names)
except Exception as e:
    if not kit: raise
    import inspect, traceback; tb = traceback.extract_tb(e.__traceback__); at = [x for x in tb if x.filename == 'scene.py']; inside = [x.name for x in tb if x.filename == 'lol3d.py' and not x.name.startswith('_')]; f = names.get(inside[0]) if inside else None
    n = at[-1].lineno if at else getattr(e, 'lineno', 0) or 0
    print('SHOT ' + json.dumps({'faults': [f'{type(e).__name__}: {e}, at line {n} of your program: {code.splitlines()[n - 1].strip() if n else ""}' + (f'. The function is {inside[0]}{inspect.signature(f)}' if f else '')]})); sys.exit(4)
s = bpy.context.scene
r = s.render
r.resolution_x, r.resolution_y, r.resolution_percentage, r.fps, r.fps_base = W, H, 100, FPS, 1.0
s.frame_start, s.frame_end, s.frame_step = 1, round(seconds * FPS), 1
r.image_settings.file_format = 'JPEG'; r.image_settings.quality = 92
faults = []
if not s.camera: faults.append('the scene has no active camera (bpy.context.scene.camera)')
if not any(o.type == 'MESH' for o in s.objects): faults.append('the scene has no mesh')
if not any(o.type == 'LIGHT' for o in s.objects) and not s.world: faults.append('the scene has no light and no world')
def keyed(o): return bool(o.animation_data and (o.animation_data.action or o.animation_data.drivers)) or bool(o.data and getattr(o.data, 'animation_data', None))
moving = [o.name for o in s.objects if keyed(o)]
if not moving: faults.append('nothing is animated: no keyframe on any object or on the camera')
built = time.time() - t0
tones = None
if how == 'build':
    if kit and not faults:
        faults, tones = names['look_for_faults'](out)
        with open(os.path.join(out, 'report.txt'), 'w', encoding='utf-8') as f: f.write(names['report']())
    bpy.ops.wm.save_as_mainfile(filepath=os.path.join(out, 'scene.blend'))
else:
    if how == 'draft':
        r.engine, r.resolution_percentage, s.frame_step = 'BLENDER_WORKBENCH', 50, 3
    else:
        r.engine = 'BLENDER_EEVEE'
    r.filepath = os.path.join(out, how + '_')
    t0 = time.time(); bpy.ops.render.render(animation=True); drawn = time.time() - t0
print('SHOT ' + json.dumps({'faults': faults, 'tones': tones, 'objects': len(s.objects), 'moving': moving[:8], 'built': round(built, 2), 'drawn': None if how == 'build' else round(drawn, 1)}))
if faults: sys.exit(4)
