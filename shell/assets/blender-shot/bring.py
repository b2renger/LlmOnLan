# blender -b --factory-startup --disable-autoexec --python-exit-code 3 -P bring.py -- <folder>
# The film's own copy of a Blender file or a 3D model (.glb, .gltf, .obj) the person picked (src/main/ownBlend.ts): read once where it is, and never
# written. What it links to and the pictures it uses go into the copy, its programs do not; so the copy needs nothing else, and the shot can be drawn
# again any day. A model is read into an empty scene, by the importers that come with Blender: from there on it is a Blender file like another.
# What happened, one line: SHOT {…}: `heavy`, its weight, when it is over job.most and nobody has said yes (nothing is written then); else
# what the person is told (missing, programs, drivers) and the list the agent gets (things, cameras, lamps…).
import bpy, codecs, json, mmap, os, re, sys, time, urllib.parse
here = os.path.abspath(sys.argv[sys.argv.index('--') + 1]); at = lambda f: os.path.join(here, f); read = lambda f: open(at(f), encoding='utf-8').read(); job = json.loads(read('job.json')); FPS = 30
def said(**o): print('SHOT ' + json.dumps(o), flush=True)
def leave(**o): said(**o); sys.exit(4)
def not_followed(p): leave(error=f'it looks for "{short(p)}" on another computer, and that is not followed: put it beside the model')
N = {'__name__': '__main__', 'SECONDS': 1, 'FPS': FPS, 'LAST': FPS, 'W': 16, 'H': 9, 'COLOURS': {}}
for f in ('lol3d.py', 'theirs.py'): exec(compile(read(f), f, 'exec'), N)
file = job['theirs']; short = lambda p: p.replace('\\', '/').split('/')[-1]; size_of = lambda l: sum(os.path.getsize(p) for p in set(l) if os.path.isfile(p)); too = lambda w: job.get('most') and w > job['most']
def needs():
    """The files a model names, read as text before Blender looks for them: (those of this computer, those of another one). Only to ask whether a file of
    another computer is there, Windows signs in on it: a model from anywhere would choose who hears of this person."""
    near, away = [file], []; home = os.path.dirname(file); here = N['_here'](file)
    def one(name, to=home, keep=True):
        p = os.path.join(to, name); far = not {N['_host'](p), N['_host'](name)} <= here
        if far or keep and name: (away if far else near).append(p)
        return not far
    if kind == '.obj':
        # Its importer reads the .mtl that the word mtllib names, and the one of the model's own name unasked. There it drops quotes, takes a control character or a letter of an accent for a space, and
        # reads past a + or a number too large. So every place where such an address can start counts; only a line that is a remark does not.
        joins = rb'\\([\0-\x09\x0b-\x20\x80-\xff]*)\n'      # the end of a line that goes on in the next
        def words(path, past=b''):
            if not os.path.getsize(path): return
            with open(path, 'rb') as f, mmap.mmap(f.fileno(), 0, access=mmap.ACCESS_READ) as d:
                to = os.path.dirname(path); starts = [(rb'(?:^|[\0-\x20"])' + past + rb'(?=([\\/]"*[\\/]["\\/]*[^\\/\s"]))', True)]
                if past and N['_host'](to): starts.append((rb'(\."*\."*[\\/])[^\n]*', False))      # a file of a server: enough .. lead to another one
                # A second look at a .mtl, without its NULs and with the lines that go on put together: an address in UTF-16, or cut in two. Blender follows none of these (heard); they only add to what is refused.
                for t, more in ((d, True), *([(re.sub(rb'\0|' + joins, b'', d[:]), False)] if past else [])):
                    for start, keep in starts:
                        for m in re.finditer(start, t):
                            a = t.rfind(b'\n', 0, m.start(1)) + 1; b = t.find(b'\n', a)
                            if t[a:a + 1] != b'#': one(t[m.start(1):b if b > 0 else len(t)].decode('utf-8', 'replace').replace('"', '').strip(), to, keep and more)
                for m in () if past else re.finditer(rb'mtllib((?:[^\n]*' + joins + rb')*[^\n]*)', d):
                    l = re.sub(joins, rb' \1 ', m[1])[1:].strip(b' \t\r\n').strip(b'"').split(b'\0')[0].lstrip(b'\\/')
                    if len(l) > 500 or l.decode('utf-8', 'ignore').encode() != l: leave(error='the name of its .mtl cannot be read. Give the .mtl a short name without accents, and write the same in the .obj')      # Blender makes another name of it
                    yield l.decode()
        for l in dict.fromkeys([*words(file), short(file)[:-4] + '.mtl']):
            if one(l, keep=False) and os.path.isfile(os.path.join(home, l)): near.append(os.path.join(home, l)); [*words(near[-1], rb'[\x80-\xff+\d.eE"-]*')]
    else:
        with open(file, 'rb') as f: d = f.read(20); f.seek(0); g = json.loads(f.read(20 + int.from_bytes(d[12:16], 'little'))[20:] if d[:4] == b'glTF' else f.read())
        for x in [*g.get('images', []), *g.get('buffers', [])]:
            if x.get('uri') and not x['uri'].startswith('data:'): one(urllib.parse.unquote(x['uri']))
    return near, away
codecs.register_error('old', lambda e: (e.object[e.start:e.end].decode('cp1252', 'replace'), e.end))
def old_names():
    """An old program writes a picture's name in Windows-1252. Blender keeps those bytes, finds no file, and Python cannot read them: the name is given as it was meant, and looked for there and beside the model, as Blender does."""
    for i in bpy.data.images:
        try: i.filepath
        except UnicodeDecodeError as e:
            p = e.object.decode('utf-8', 'old')
            if N['_host'](p) not in N['_here'](file): not_followed(p)
            i.filepath = next((q for q in (p, os.path.join(os.path.dirname(file), short(p))) if os.path.isfile(q)), p)
def plaster(o):
    """A thing without a colour is drawn in the colours it was scanned with, when it has some, else in a pale plaster."""
    N['_paint'](o, '#d8d4cb', rough=.6); had = o.data.color_attributes.active_color
    if had: t = o.data.materials[0].node_tree; v = t.nodes.new('ShaderNodeVertexColor'); v.layer_name = had.name; t.links.new(v.outputs[0], next(n for n in t.nodes if n.type == 'BSDF_PRINCIPLED').inputs['Base Color'])
kind = os.path.splitext(file)[1].lower(); sides = [file]
try:
    if kind == '.blend': programs, drivers = N['_open'](file)
    else:
        try: sides, away = needs()
        except OSError as e: leave(error=f'{short(e.filename or file)} could not be read: {e.strerror}')
        except (ValueError, TypeError, AttributeError) as e: leave(error=f'it is broken, or not a model: {e}')
        if away: not_followed(away[0])
        if too(size_of(sides)): leave(heavy=size_of(sides))
        bpy.ops.wm.read_factory_settings(use_empty=True); bpy.context.scene.render.fps = FPS
        if kind == '.obj': bpy.ops.wm.obj_import(filepath=file); old_names()
        else: bpy.ops.import_scene.gltf(filepath=file, disable_bone_shape=True)
        [plaster(o) for o in bpy.context.scene.objects if o.type == 'MESH' and not any(m.material for m in o.material_slots)]; programs, drivers = N['_clean']()
        if not any(True for _ in N['_seenBy']()): leave(error='there is no thing in it to draw')
except RuntimeError as e: leave(error=str(e).strip().splitlines()[-1])
s = bpy.context.scene; outside = lambda: {p for p in bpy.utils.blend_paths(absolute=True, packed=False, local=False) if N['_host'](p) in N['_here'](file)}; weight = size_of([*sides, *outside()])
if too(weight): leave(heavy=weight)
lost = {short(i.library.filepath) for i in bpy.data.user_map() if i.library and i.is_missing}
if bpy.data.libraries:
    bpy.ops.object.make_local(type='ALL')
    for i in [i for i in bpy.data.user_map() if getattr(i, 'is_linked_packed', False)]: i.make_local()      # what is kept inside the file with its library's name stays linked without this
linked = {i.library for i in bpy.data.user_map() if i.library}
lost |= {short(l.filepath) for l in linked}; bpy.data.batch_remove([l for l in bpy.data.libraries if l not in linked])
try: bpy.ops.file.pack_all()
except RuntimeError: pass      # it stops at none of them, and says the last one that is not there: they are counted below
lost |= set(N['_shut']()) | {short(p) for p in sides if not os.path.isfile(p)}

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
s.frame_set(1); by = {o.name: o for o in objects}; idOf = lambda n: by[n][N['_ID']]; rate = N['_rate'](FPS); when = lambda n: {'moves': [round((f - 1) / rate, 1) for f in moves[n]]} if n in moves else {}
tops = sorted((n for n in first if n in by and top[n] == n), key=lambda n: -big(n)); things = []
for n in tops[:40]:
    parts = sorted((o.name for o in by[n].children_recursive if o.name in first and o.name in by), key=lambda p: -big(p))
    things.append({'id': idOf(n), 'name': n, 'size': size(first[n]), **when(n), **({'parts': [{'id': idOf(p), 'name': p, 'size': size(first[p]), **when(p)} for p in parts[:12]], 'more': max(0, len(parts) - 12)} if parts else {})})
sky = bool(s.world and s.world.node_tree and any(n.type in ('TEX_ENVIRONMENT', 'TEX_SKY') for n in s.world.node_tree.nodes))
groups = [{'id': N['_slug'](c.name), 'name': c.name, 'n': n} for c in s.collection.children_recursive for n in [sum(o.name in first for o in c.all_objects)] if n > 1][:12]
bpy.ops.wm.save_as_mainfile(filepath=at('out.blend'), copy=True, compress=True, relative_remap=False)
said(missing=sorted(lost), programs=programs, drivers=drivers, weight=weight, things=things, more=max(0, len(tops) - 40), groups=groups, model=kind != '.blend', lamps=len(N['_LAMPS']), sky=sky,
    cameras=[{'id': o[N['_ID']], 'name': o.name, **({'on': True} if o == s.camera else {}), **({'moves': True} if o.animation_data or o.parent else {})} for o in objects if o.type == 'CAMERA'][:12])
