# blender -b --factory-startup --disable-autoexec --python-exit-code 3 -P bring.py -- <folder>
# The film's own copy of a Blender file the person picked (src/main/ownBlend.ts): read once where it is, and never written. What it links to and
# the pictures it uses go into the copy, its programs do not; so the copy needs nothing else, and the shot can be drawn again any day.
# What happened, one line: SHOT {…}: `heavy`, its weight, when it is over job.most and nobody has said yes (nothing is written then); else
# what the person is told (missing, programs, drivers) and the list the agent gets (things, cameras, lamps…).
import bpy, json, os, sys, time
here = os.path.abspath(sys.argv[sys.argv.index('--') + 1]); at = lambda f: os.path.join(here, f); read = lambda f: open(at(f), encoding='utf-8').read(); job = json.loads(read('job.json')); FPS = 25
def said(**o): print('SHOT ' + json.dumps(o), flush=True)
def leave(**o): said(**o); sys.exit(4)
N = {'__name__': '__main__', 'SECONDS': 1, 'FPS': FPS, 'LAST': FPS, 'W': 16, 'H': 9, 'COLOURS': {}}
for f in ('lol3d.py', 'theirs.py'): exec(compile(read(f), f, 'exec'), N)
try: programs, drivers = N['_open'](job['theirs'])
except RuntimeError as e: leave(error=str(e).strip().splitlines()[-1])
s = bpy.context.scene; outside = lambda: set(bpy.utils.blend_paths(absolute=True, packed=False, local=False)); short = lambda p: p.replace('\\', '/').split('/')[-1]
weight = sum(os.path.getsize(p) for p in {job['theirs'], *outside()} if os.path.isfile(p))
if job.get('most') and weight > job['most']: leave(heavy=weight)
lost = {short(l.filepath) for l in bpy.data.libraries if not os.path.isfile(bpy.path.abspath(l.filepath))}
if bpy.data.libraries: bpy.ops.object.make_local(type='ALL')
linked = {i.library for i in bpy.data.user_map() if i.library}
for l in list(bpy.data.libraries):
    if l in linked: lost.add(short(l.filepath))
    else: bpy.data.libraries.remove(l)
try: bpy.ops.file.pack_all()
except RuntimeError: pass      # it stops at none of them, and says the last one that is not there: they are counted below
lost |= set(N['_shut']())

# ---- the list: a name for each thing that a program can write, its size, what moves
ids = set(); objects = list(s.objects)
for o in objects:
    k = n = N['_slug'](o.name); i = 1
    while k in ids: i += 1; k = f'{n}-{i}'
    ids.add(k); o[N['_ID']] = k
top = {}
for o in objects:
    t = o
    while t.parent: t = t.parent
    top[o.name] = t.name
def boxes():
    out = {}
    for of, _o, c in N['_seenBy']():
        for n in {of, top.get(of, of)}: out.setdefault(n, []).extend(c)
    return {n: N['_box'](c) for n, c in out.items()}
size = lambda b: [float(f'{b[-1][i] - b[0][i]:.3g}') for i in range(3)]; big = lambda n: max(size(first[n]))
first = was = boxes(); end = max(2, s.frame_end); begun = time.time(); moves = {}; before = 1
for f in sorted({round(1 + (end - 1) * i / 12) for i in range(1, 13)}):
    if time.time() - begun > 60: break      # a heavy scene: what moves is then said from what was seen
    s.frame_set(f); now = boxes()
    for n, b in now.items():
        a = was.get(n)
        if a is None or max((p - q).length for p, q in zip(a, b)) > 1e-3 * max(1e-6, max((b[-1] - b[0]).length, .001)): moves[n] = [moves.get(n, [before])[0], f]
    was = now; before = f
s.frame_set(1); by = {o.name: o for o in objects}; idOf = lambda n: by[n][N['_ID']]; when = lambda n: {'moves': [round((f - 1) / FPS, 1) for f in moves[n]]} if n in moves else {}
tops = sorted((n for n in first if n in by and top[n] == n), key=lambda n: -big(n)); things = []
for n in tops[:40]:
    parts = sorted((o.name for o in by[n].children_recursive if o.name in first and o.name in by), key=lambda p: -big(p))
    things.append({'id': idOf(n), 'name': n, 'size': size(first[n]), **when(n), **({'parts': [{'id': idOf(p), 'name': p, 'size': size(first[p]), **when(p)} for p in parts[:12]], 'more': max(0, len(parts) - 12)} if parts else {})})
sky = bool(s.world and s.world.node_tree and any(n.type in ('TEX_ENVIRONMENT', 'TEX_SKY') for n in s.world.node_tree.nodes))
groups = [{'id': N['_slug'](c.name), 'name': c.name, 'n': n} for c in s.collection.children_recursive for n in [sum(o.name in first for o in c.all_objects)] if n > 1][:12]
bpy.ops.wm.save_as_mainfile(filepath=at('out.blend'), copy=True, compress=True, relative_remap=False)
said(missing=sorted(lost), programs=programs, drivers=drivers, weight=weight, things=things, more=max(0, len(tops) - 40), groups=groups, lamps=len(N['_LAMPS']), sky=sky,
    cameras=[{'id': o[N['_ID']], 'name': o.name, **({'on': True} if o == s.camera else {}), **({'moves': True} if o.animation_data or o.parent else {})} for o in objects if o.type == 'CAMERA'][:12])
