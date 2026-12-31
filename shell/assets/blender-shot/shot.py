# blender -b --factory-startup --python-exit-code 3 -P shot.py -- <folder>
# One shot of a film made in Blender, without a window (src/main/blenderShots.ts). The folder holds scene.py (the agent's: it makes the
# things, the light and the camera), lol3d.py (the words it is written with; theirs.py for a shot that starts from the person's own file)
# and job.json (the film's size and colours, the shot's length). The size, the length and the way of drawing are set here, after it, so a shot always fits its film. Then the check looks:
# with "strict", what it finds is said and nothing is drawn. The film is out.mp4; what happened, one line: SHOT {…}.
import bpy, json, os, sys
here = os.path.abspath(sys.argv[sys.argv.index('--') + 1]); at = lambda f: os.path.join(here, f); read = lambda f: open(at(f), encoding='utf-8').read()
job = json.loads(read('job.json')); W, H, FPS, seconds = job['width'], job['height'], job['fps'], job['seconds']
def said(**o): print('SHOT ' + json.dumps(o), flush=True)
def engine():
    """The computer's graphics card; `cpu`: a few rough rays on two threads of the processor, for the tests."""
    s = bpy.context.scene
    if not job.get('cpu'): s.render.engine = 'BLENDER_EEVEE'; return
    s.render.engine = 'CYCLES'; s.cycles.device = 'CPU'; s.cycles.samples = 2; s.cycles.use_denoising = False; s.cycles.max_bounces = 2; s.render.threads_mode = 'FIXED'; s.render.threads = 2
theirs = job.get('theirs')      # the copy of the person's own file that this shot starts from; else an empty scene
names = {'__name__': '__main__', 'SECONDS': seconds, 'FPS': FPS, 'LAST': max(2, round(seconds * FPS)), 'W': W, 'H': H, 'COLOURS': job.get('colours') or {}, 'engine': engine}
for f in ('lol3d.py', 'theirs.py') if theirs else ('lol3d.py',): exec(compile(read(f), f, 'exec'), names)
if theirs:
    try: names['_open'](theirs); names['_shut'](); FPS = names['FPS'] = names['_rate'](FPS); names['LAST'] = max(2, round(seconds * FPS))
    except RuntimeError as e: said(closed=str(e).strip().splitlines()[-1]); sys.exit(4)
else: bpy.ops.wm.read_factory_settings(use_empty=True)
s = bpy.context.scene; r = s.render
def sized():
    r.resolution_x, r.resolution_y, r.resolution_percentage, r.fps, r.fps_base = W, H, 100, FPS, 1.0
    s.frame_start, s.frame_end, s.frame_step = 1, max(2, round(seconds * FPS)), 1
sized()
code = read('scene.py')
# The program has the words, not what they are made with: no module but bpy and math, nor the ones that open a file or write one. And its names are
# its own: the W or the SECONDS it writes are not those a word reads, so a tower called H moves no camera.
own = {k: v for k, v in names.items() if k in ('bpy', 'math') or not (isinstance(v, type(os)) or k in ('_open', '_shut', '_blocks', '_elsewhere', 'look_for_faults'))}
try: exec(compile(code, 'scene.py', 'exec'), own)
except Exception as e:
    import inspect, traceback
    tb = traceback.extract_tb(e.__traceback__); mine = [x for x in tb if x.filename == 'scene.py']; inside = [x.name for x in tb if x.filename in ('lol3d.py', 'theirs.py') and not x.name.startswith('_') and x.name in names]; f = names.get(inside[0]) if inside else None
    n = mine[-1].lineno if mine else getattr(e, 'lineno', 0) or 0
    said(error=f'{type(e).__name__}: {e}, line {n} of scene.py: {code.splitlines()[n - 1].strip() if n else ""}' + (f'. The function is {inside[0]}{inspect.signature(f)}' if f else '')); sys.exit(4)
s = bpy.context.scene; r = s.render; sized(); engine()
r.image_settings.file_format = 'JPEG'
def keyed(o): return bool(o.animation_data and (o.animation_data.action or o.animation_data.drivers)) or bool(o.data and getattr(o.data, 'animation_data', None))
faults = [w for w, wrong in (('the scene has no camera: end with camera([…]) or fly([…])', not s.camera), ('the scene has no thing', not any(o.type == 'MESH' for o in s.objects)),
    ('the scene has no light: light(\'studio\')', not any(o.type == 'LIGHT' for o in s.objects) and not s.world), ('nothing moves: no key on any thing nor on the camera', not any(keyed(o) for o in s.objects))) if wrong]
if faults: said(error='; '.join(faults)); sys.exit(4)
faults, _tones = names['look_for_faults'](here)
said(faults=faults, frames=s.frame_end)
if faults and job.get('strict'): sys.exit(4)
sized(); engine()
if hasattr(r.image_settings, 'media_type'): r.image_settings.media_type = 'VIDEO'
r.image_settings.file_format = 'FFMPEG'; v = r.ffmpeg; v.format, v.codec, v.constant_rate_factor, v.ffmpeg_preset, v.gopsize, v.audio_codec = 'MPEG4', 'H264', 'HIGH', 'GOOD', 12, 'NONE'
r.use_file_extension = False; r.filepath = at('out.mp4')
bpy.ops.render.render(animation=True)
