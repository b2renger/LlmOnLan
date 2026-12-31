# What a film's shot needs and a model gets wrong when it writes it by hand: things that stand on their base, a turn about
# an edge, a light that shows, and a camera that holds its subject from the first picture to the last. shot.py runs it
# before the agent's scene.py, in the same names; look_for_faults() is the check by code, whose words go back to the agent.
# From docs/spike/runs/motion/lol3d.py, where it was measured. shot.py gives SECONDS, FPS, LAST, W, H, COLOURS and engine().
import bpy, math, os, re
from mathutils import Vector, Matrix
from bpy_extras.anim_utils import action_get_channelbag_for_slot
from bpy_extras.object_utils import world_to_camera_view
_S = {'subject': [], 'fly': False, 'ground': None}
_HOW = {'smooth': 'BEZIER', 'straight': 'LINEAR', 'jump': 'CONSTANT'}
def _up(): bpy.context.view_layer.update()
def _f(t): return max(1, min(LAST, round(1 + t * FPS)))
def _link(o): bpy.context.scene.collection.objects.link(o); return o
def _rgb(c):
    if isinstance(c, str):
        c = COLOURS.get(c, c)
        if not re.fullmatch('#[0-9a-fA-F]{6}', c): raise ValueError(f"'{c}' is not a colour: '#rrggbb', or 'a', 'b', 'c', 'd', 'ink', 'white', 'ground', the film's own")
        c = c.lstrip('#'); v = [int(c[i:i + 2], 16) / 255 for i in (0, 2, 4)]
        return tuple(x / 12.92 if x <= .04045 else ((x + .055) / 1.055) ** 2.4 for x in v)
    return tuple(c)[:3]
def _paint(ob, color, rough=.55, metal=0.0, glow=0.0, clear=0.0):
    m = bpy.data.materials.new(ob.name); m.use_nodes = True; c = (*_rgb(color), 1); m.diffuse_color = c
    b = next(n for n in m.node_tree.nodes if n.type == 'BSDF_PRINCIPLED')
    b.inputs['Base Color'].default_value = c; b.inputs['Roughness'].default_value = rough; b.inputs['Metallic'].default_value = metal
    b.inputs['Emission Color'].default_value = c; b.inputs['Emission Strength'].default_value = glow; b.inputs['Alpha'].default_value = 1 - clear
    ob.data.materials.clear(); ob.data.materials.append(m)
def _handle(name, at):
    h = _link(bpy.data.objects.new(name, None)); h.empty_display_size = .1; h.location = at; _up(); return h
def _hang(child, parent):
    w = child.matrix_world.copy(); child.parent = parent; child.matrix_parent_inverse = parent.matrix_world.inverted(); child.matrix_world = w; _up()
def _shape(name, verts, faces, foot=(0, 0, 0), color='#cccccc', smooth=False, **m):
    me = bpy.data.meshes.new(name); me.from_pydata([tuple(v) for v in verts], [], faces); me.validate(); me.update()
    if smooth: me.shade_smooth()
    o = _link(bpy.data.objects.new(name + ' mesh', me)); _paint(o, color, **m); h = _handle(name, foot); o.parent = h; _up(); h['tall'] = float(max((v[2] for v in verts), default=0)); return h
def box(name, size, foot=(0, 0, 0), color='#cccccc', **m):
    x, y, z = size[0] / 2, size[1] / 2, size[2]
    v = [(-x, -y, 0), (x, -y, 0), (x, y, 0), (-x, y, 0), (-x, -y, z), (x, -y, z), (x, y, z), (-x, y, z)]
    return _shape(name, v, [(3, 2, 1, 0), (4, 5, 6, 7), (0, 1, 5, 4), (1, 2, 6, 5), (2, 3, 7, 6), (3, 0, 4, 7)], foot, color, **m)
def lathe(name, profile, foot=(0, 0, 0), color='#cccccc', sides=64, smooth=True, **m):
    v, f = [], []; n = len(profile)
    for i in range(sides):
        a = 2 * math.pi * i / sides; v += [(r * math.cos(a), r * math.sin(a), z) for r, z in profile]
    for i in range(sides):
        j = (i + 1) % sides; f += [(i * n + k, j * n + k, j * n + k + 1, i * n + k + 1) for k in range(n - 1)]
    return _shape(name, v, f, foot, color, smooth=smooth, **m)
def extrude(name, outline, height, foot=(0, 0, 0), color='#cccccc', **m):
    n = len(outline); area = sum(outline[i][0] * outline[(i + 1) % n][1] - outline[(i + 1) % n][0] * outline[i][1] for i in range(n)); o = list(outline) if area > 0 else list(outline)[::-1]
    return _shape(name, [(x, y, z) for z in (0, height) for x, y in o], [tuple(range(n))[::-1], tuple(range(n, 2 * n))] + [(i, (i + 1) % n, (i + 1) % n + n, i + n) for i in range(n)], foot, color, **m)
def cylinder(name, radius, height, foot=(0, 0, 0), color='#cccccc', top=None, **m):
    top = radius if top is None else top
    return lathe(name, [(0, 0), (radius, 0), (top, height), (0, height)], foot, color, smooth=False, **m)
def ball(name, radius, foot=(0, 0, 0), color='#cccccc', **m):
    return lathe(name, [(radius * math.sin(math.pi * k / 24), radius - radius * math.cos(math.pi * k / 24)) for k in range(25)], foot, color, **m)
def rod(name, a, b, radius, color, end=None, **m):
    a, b = Vector(a), Vector(b); h = cylinder(name, radius, (b - a).length, (0, 0, 0), color, top=end, **m); o = h.children[0]
    o.data.transform((b - a).to_track_quat('Z', 'Y').to_matrix().to_4x4()); h.location = a; _up(); return h
# The computer's own bold letters, as lol3d.js: the J of Blender's own font hangs under its line, so on the ground it reads as an I.
_BOLD = next((p for p in ('C:/Windows/Fonts/segoeuib.ttf', '/System/Library/Fonts/Supplemental/Arial Bold.ttf') if os.path.exists(p)), None)
def _letters_of(c):
    if _BOLD: c.font = bpy.data.fonts.load(_BOLD, check_existing=True)
    return c
def _word(s):
    c = _letters_of(bpy.data.curves.new('t', 'FONT')); c.body = s; c.size = 1; c.extrude = 0; t = _link(bpy.data.objects.new('t', c)); _up()
    me = bpy.data.meshes.new_from_object(t.evaluated_get(bpy.context.evaluated_depsgraph_get())); xs = [v.co.x for v in me.vertices]; bpy.data.meshes.remove(me); bpy.data.objects.remove(t)
    return (min(xs), max(xs)) if xs else (0, 0)
def text(name, word, height, foot=(0, 0, 0), color='#cccccc', depth=None, **m):
    k = height / .7; depth = height * .25 if depth is None else depth; c = _letters_of(bpy.data.curves.new(name, 'FONT')); c.body = word; c.size = k; c.extrude = depth / 2; c.bevel_depth = height * .012
    t = _link(bpy.data.objects.new(name + ' text', c)); _up(); me = bpy.data.meshes.new_from_object(t.evaluated_get(bpy.context.evaluated_depsgraph_get())); bpy.data.objects.remove(t)
    xs = [v.co.x for v in me.vertices]; me.transform(Matrix.Rotation(math.pi / 2, 4, 'X') @ Matrix.Translation((-(min(xs) + max(xs)) / 2, 0, 0)))
    o = _link(bpy.data.objects.new(name + ' mesh', me)); _paint(o, color, **m); h = _handle(name, foot); o.parent = h; _up(); return h
def letters(word, height, foot=(0, 0, 0), color='#cccccc', depth=None, **m):
    k = height / .7; lo, hi = _word(word); out = []
    for i, ch in enumerate(word):
        if ch == ' ': continue
        a, b = _word(ch); right = _word(word[:i + 1])[1]; x = (right - (b - a) / 2 - (lo + hi) / 2) * k
        out.append(text(f'{ch}{i + 1}', ch, height, (foot[0] + x, foot[1], foot[2]), color, depth, **m))
    return out
def adopt(ob, color=None, at=None, **m):
    if ob.name not in bpy.context.scene.collection.all_objects: _link(ob)
    if color is not None: _paint(ob, color, **m)
    _up(); h = _handle(ob.name + ' h', at or ob.matrix_world.translation.copy()); _hang(ob, h); return h
def group(name, parts, foot=(0, 0, 0)):
    """foot is a place of the parts (a hinge, a nail), or, when they were made round the origin and foot is away from them, where they are to stand."""
    parts = [q for p in parts for q in (p if isinstance(p, (list, tuple)) else [p])]; _up(); c = _corners(parts); home = False
    if c: b = [(min(p[i] for p in c), max(p[i] for p in c)) for i in (0, 1)]; b = [(lo - (hi - lo) / 4, hi + (hi - lo) / 4) for lo, hi in b]; home = all(lo <= 0 <= hi for lo, hi in b) and any(not lo <= foot[i] <= hi for i, (lo, hi) in enumerate(b))
    h = _handle(name, (0, 0, 0) if home else foot)
    for p in parts: _hang(p, h)
    h.location = foot; _up(); return h
def ground(color='#8d8d92', z=0.0):
    o = box('ground', (400, 400, .1), (0, 0, z - .1), color, rough=.9); _S['ground'] = o; return o
def _put(o, what, f, how):
    """A key at this picture, and how the thing goes from it to the next. Blender's own setting for new keys is the window's: a key put by a program is always eased."""
    o.keyframe_insert(data_path=what, frame=f); d = o.id_data; a = d.animation_data; path = what if o == d else o.path_from_id(what)
    for c in action_get_channelbag_for_slot(a.action, a.action_slot).fcurves:
        if c.data_path == path:
            for k in c.keyframe_points:
                if k.co[0] == f: k.interpolation = _HOW[how]
def _key(o, what, t, how): _put(o, what, _f(t), how)
def move(ob, keys, how='smooth'):
    if len(keys) == 1:
        if keys[0][0] <= 0 and not ob.animation_data: ob.location = keys[0][1]; _up(); return ob
        keys = [(0, ob.location.copy()), *keys]
    for t, at in keys: ob.location = at; _key(ob, 'location', t, how)
    return ob
def size(ob, keys, how='smooth'):
    for t, s in keys: ob.scale = [max(1e-4, x) for x in ((s, s, s) if isinstance(s, (int, float)) else s)]; _key(ob, 'scale', t, how)
    return ob
def appear(ob, t, over=.3): return size(ob, [(0, 0), (t, 0), (t + over, 1)])
_WAYS = {'around': 'Z', 'sideways': 'Y', 'forward': 'X', 'X': 'X', 'Y': 'Y', 'Z': 'Z'}
def turn(ob, keys, way='around', about='middle', how='smooth'):
    if way not in _WAYS: raise ValueError(f"the way is 'around', 'sideways' or 'forward', not {way!r}")
    axis = _WAYS[way]
    bpy.context.scene.frame_set(1); ob.scale = (1, 1, 1); _up()
    if about == 'base': p = ob.matrix_world.translation.copy()
    elif about == 'middle': c = _seen([ob], 5) or [ob.matrix_world.translation.copy()]; p = Vector([(min(q[i] for q in c) + max(q[i] for q in c)) / 2 for i in range(3)]); ob.scale = (1, 1, 1); _up()
    else: p = Vector(about)
    pv = _handle(ob.name + ' turn', p); kids = [k for k in ob.children]; _hang(pv, ob)
    for k in kids: _hang(k, pv)
    if len(keys) == 1: keys = [(0, 0), keys[0]] if keys[0][0] + .6 > SECONDS else [(keys[0][0], 0), (keys[0][0] + .6, keys[0][1])]   # one key near the end: it turns until then
    i = 'XYZ'.index(axis); base = pv.rotation_euler.copy()
    for t, d in keys: r = base.copy(); r[i] += math.radians(d); pv.rotation_euler = r; _key(pv, 'rotation_euler', t, how)
    return ob
def hop(ob, points, start, end, height=.4):
    n = len(points) - 1; first, last_f = _f(start), _f(end)
    for f in range(first, last_f + 1):
        u = (f - first) / max(1, last_f - first) * n; i = min(n - 1, int(u)); v = u - i; a, b = Vector(points[i]), Vector(points[i + 1])
        top = max(a.z, b.z) + height - a.z; dz = b.z - a.z; r = math.sqrt(max(1e-6, top)); d = math.sqrt(max(1e-6, top - dz)); tt = v * (r + d)
        p = a.lerp(b, v); p.z = a.z + top - (tt - r) ** 2; ob.location = p; _key(ob, 'location', (f - 1) / FPS, 'straight')
    return ob
def drop(ob, start, end, height=3.0, rebound=.25, *more):
    a = ob.location.copy()
    if isinstance(start, (tuple, list, Vector)): a, start, end, height, rebound = Vector(start), end, height, rebound if rebound > .5 else 3.0, .25
    f0, f1 = _f(start), _f(end); w = [1, 2 * math.sqrt(rebound), 2 * rebound]; tot = sum(w)
    for f in range(f0, f1 + 1):
        u = (f - f0) / max(1, f1 - f0) * tot
        z = height * (1 - u * u) if u <= 1 else height * rebound * (1 - ((u - 1) / w[1] * 2 - 1) ** 2) if u <= 1 + w[1] else height * rebound ** 2 * (1 - ((u - 1 - w[1]) / w[2] * 2 - 1) ** 2)
        ob.location = a + Vector((0, 0, max(0, z))); _key(ob, 'location', (f - 1) / FPS, 'straight')
    return ob
def light(kind='studio'):
    P = {'studio': ('#e9ebef', .55, '#ffffff', 2.6, (50, 0, 35)), 'day': ('#a9cdf2', .8, '#fff3df', 4, (45, 0, 40)), 'sunrise': ('#f3c4a4', .55, '#ffb072', 4, (76, 0, 60)), 'night': ('#0a1330', 1.0, '#8fa8ff', .7, (50, 0, 40))}
    sky, k, sun, e, rot = P[kind]; w = bpy.data.worlds.new('sky'); w.use_nodes = True; bpy.context.scene.world = w; w.color = _rgb(sky)
    b = next(n for n in w.node_tree.nodes if n.type == 'BACKGROUND'); b.inputs[0].default_value = (*_rgb(sky), 1); b.inputs[1].default_value = k
    l = bpy.data.lights.new('sun', 'SUN'); l.energy = e; l.color = _rgb(sun); l.angle = .05; o = _link(bpy.data.objects.new('sun', l)); o.rotation_euler = [math.radians(x) for x in rot]; return o
def lamp(name, at, toward=None, color='#ffe2b0', power=1.0, cone=60):
    l = bpy.data.lights.new(name, 'SPOT' if toward else 'POINT'); o = _link(bpy.data.objects.new(name, l)); o.location = at; l.color = _rgb(color); l.shadow_soft_size = .05
    if toward: v = Vector(toward) - Vector(at); o.rotation_euler = v.to_track_quat('-Z', 'Y').to_euler(); l.spot_size = math.radians(cone); l.spot_blend = .4; l.energy = 160 * power * v.length ** 2
    else: l.energy = 120 * power
    o['full'] = l.energy; _up(); return o
def glow(ob, strength=4):
    for o in _meshes([ob]): next(n for n in o.data.materials[0].node_tree.nodes if n.type == 'BSDF_PRINCIPLED').inputs['Emission Strength'].default_value = strength
    return ob
def dim(ob, keys, how='smooth'):
    if ob.type == 'LIGHT':
        for t, v in keys: ob.data.energy = ob['full'] * v; _key(ob.data, 'energy', t, how)
    else:
        for o in _meshes([ob]):
            s = next(n for n in o.data.materials[0].node_tree.nodes if n.type == 'BSDF_PRINCIPLED').inputs['Emission Strength']; full = s.default_value or 4
            for t, v in keys: s.default_value = full * v; _key(s, 'default_value', t, how)
    return ob
def _meshes(obs): return [o for h in obs for o in ([h] if h.type == 'MESH' else []) + [c for c in h.children_recursive if c.type == 'MESH']]
def _corners(obs): return [o.matrix_world @ Vector(c) for o in _meshes(obs) for c in o.bound_box if max(abs(x) for x in o.matrix_world.to_scale()) > .01]
def _seen(subject, n=20):
    s = bpy.context.scene; pts = []
    for i in range(n): s.frame_set(round(1 + (LAST - 1) * i / (n - 1))); pts += _corners(subject)
    s.frame_set(1); return pts
_VIEWS = {'front': (0, 14), 'three-quarter': (35, 25), 'left-three-quarter': (-35, 25), 'right': (90, 8), 'left': (-90, 8), 'back': (180, 8), 'above': (0, 60), 'top': (0, 89), 'low': (20, -2)}
def _cam(lens):
    c = bpy.data.cameras.new('camera'); c.lens = lens; c.clip_end = 2000; c.clip_start = .01; o = _link(bpy.data.objects.new('camera', c)); bpy.context.scene.camera = o; return o
def camera(subject, view='three-quarter', fill=.8, orbit=0, push=None, slide=0, lens=40):
    subject = list(subject) if isinstance(subject, (list, tuple)) else [subject]; _S['subject'] = subject; _up(); pts = _seen(subject); az, el = _VIEWS[view] if isinstance(view, str) else view
    lo, hi = (Vector([f(p[i] for p in pts) for i in range(3)]) for f in (min, max)); c = (lo + hi) / 2; tx = 18 / lens * fill * W / max(W, H); ty = 18 / lens * fill * H / max(W, H)
    def axes(a): a, e = math.radians(a), math.radians(el); f = Vector((-math.sin(a) * math.cos(e), math.cos(a) * math.cos(e), -math.sin(e))); r = Vector((math.cos(a), math.sin(a), 0)); return r, r.cross(f), f
    def far(a, c): r, u, f = axes(a); return max(max(abs((p - c).dot(r)) / tx, abs((p - c).dot(u)) / ty) - (p - c).dot(f) for p in pts)
    if not orbit:
        r, u, f = axes(az)
        for _ in range(6):
            d = far(az, c); xs = [(p - c).dot(r) / (d + (p - c).dot(f)) for p in pts]; ys = [(p - c).dot(u) / (d + (p - c).dot(f)) for p in pts]; c = c + r * (max(xs) + min(xs)) / 2 * d + u * (max(ys) + min(ys)) / 2 * d
    elif abs(el) < 80:
        for _ in range(4):
            d = max(far(az + orbit * k / 16, c) for k in range(17)); ys = [(p - c).dot(u) / (d + (p - c).dot(f)) for k in range(17) for _r, u, f in [axes(az + orbit * k / 16)] for p in pts]; c = c + Vector((0, 0, (max(ys) + min(ys)) / 2 * d / math.cos(math.radians(el))))
    d = max(far(az + orbit * k / 16, c) for k in range(17)); rig = _handle('camera rig', c); o = _cam(lens); o.parent = rig; e = math.radians(el)
    way = Vector((0, -math.cos(e), math.sin(e))); o.location = way * d; o.rotation_euler = (-way).to_track_quat('-Z', 'Y').to_euler(); rig.rotation_euler = (0, 0, math.radians(az))
    g = _S['ground']
    if g and el < 0: o.location.z = max(o.location.z, .05 - c.z + g.location.z + .1)
    if orbit:
        for t, a in ((0, az), (SECONDS, az + orbit)): rig.rotation_euler = (0, 0, math.radians(a)); _key(rig, 'rotation_euler', t, 'straight')
    if push:
        for t, k in ((0, push[0]), (SECONDS, push[1])): o.location = way * d * k; _key(o, 'location', t, 'smooth')
    if slide:
        r = axes(az)[0]; w = d * 18 / lens * W / max(W, H) * slide
        for t, k in ((0, -1), (SECONDS, 1)): rig.location = c + r * w * k; _key(rig, 'location', t, 'straight')
    _S['free'] = bool(push or slide); return o
def fly(keys, how='smooth', lens=30):
    o = _cam(lens); e = _handle('camera target', keys[0][2]); k = o.constraints.new('TRACK_TO'); k.target = e; k.track_axis = 'TRACK_NEGATIVE_Z'; k.up_axis = 'UP_Y'; _S['fly'] = True
    for t, eye, toward in keys: o.location = eye; _key(o, 'location', t, how); e.location = toward; _key(e, 'location', t, how)
    return o
_AXES = {'Z': (0, 0, 1), '-Z': (0, 0, -1), 'Y': (0, 1, 0), '-Y': (0, -1, 0), 'X': (1, 0, 0), '-X': (-1, 0, 0)}
def turntable(*things, up='Z', turn=360, start=-30, ground='ground', view=None, fill=.62, lens=70):
    """A thing shown for itself: it stands on a ground that rises behind it, in the soft light of a studio, and turns once at one speed before a still
    camera that holds it whole. Its last picture leads to its first. What is not given is not shown. up: which side of it is its top, when it lies."""
    if up not in _AXES: raise ValueError(f"up is one of {', '.join(_AXES)}, the side of the thing that is its top, not {up!r}")
    s = bpy.context.scene; obs = [q for p in things for q in (p if isinstance(p, (list, tuple)) else [p])]; _up()
    if not obs: raise ValueError('turntable(thing): give it what turns')
    kept = {o.name for h in obs for o in (h, *h.children_recursive)} | {o.name for o in _meshes(obs)}
    for o in s.objects:
        if o.name not in kept and o.type != 'CAMERA': o.hide_render = o.hide_viewport = True
    # Whatever its size, a screw or a house, it is made one step wide: the light, the ground and the camera are then the same for all.
    way = Vector(_AXES[up]).rotation_difference(Vector((0, 0, 1))).to_matrix().to_4x4(); c = [way @ p for p in _seen(obs, 5)]
    if not c: raise ValueError('there is nothing to see in what turns')
    lo, hi = (Vector([f(p[i] for p in c) for i in range(3)]) for f in (min, max)); wide = max(math.hypot(hi.x - lo.x, hi.y - lo.y), hi.z - lo.z) or 1
    whole = [o for o in s.objects if not o.parent and o.type != 'CAMERA']; held = _handle('turntable held', (0, 0, 0)); table = _handle('turntable', (0, 0, 0)); held.parent = table
    for o in whole: o.parent = held; o.matrix_parent_inverse = Matrix.Identity(4)      # all of it, seen or not: a mirror, a skeleton or a cutter that stayed behind would pull the thing apart
    held.matrix_basis = Matrix.Scale(1 / wide, 4) @ Matrix.Translation((-(lo.x + hi.x) / 2, -(lo.y + hi.y) / 2, -lo.z)) @ way
    for f, a in ((1, start), (LAST + 1, start + turn)): table.rotation_euler = (0, 0, math.radians(a)); _put(table, 'rotation_euler', f, 'straight')      # the picture after the last is the first one
    s.frame_set(1); far, r, n = 4.5, 2.5, 24; back = [(-14, 0), *((far - r + r * math.sin(math.pi / 2 * i / n), r - r * math.cos(math.pi / 2 * i / n)) for i in range(n + 1)), (far, 16)]
    g = _shape('ground', [(x, y, z + .1) for y, z in back for x in (-20, 20)], [(2 * i, 2 * i + 1, 2 * i + 3, 2 * i + 2) for i in range(len(back) - 1)], (0, 0, -.1), ground, smooth=True, rough=.8); _S['ground'] = g
    # The room: bright above and dim around, which is what a shiny thing shows; then three wide soft lamps.
    w = bpy.data.worlds.new('studio'); w.use_nodes = True; s.world = w; t = w.node_tree; b = next(x for x in t.nodes if x.type == 'BACKGROUND'); m = {k: t.nodes.new('ShaderNode' + k) for k in ('TexCoord', 'SeparateXYZ', 'ValToRGB')}
    t.links.new(m['TexCoord'].outputs['Generated'], m['SeparateXYZ'].inputs[0]); t.links.new(m['SeparateXYZ'].outputs['Z'], m['ValToRGB'].inputs[0]); t.links.new(m['ValToRGB'].outputs[0], b.inputs[0]); b.inputs[1].default_value = .45
    for e, v in zip(m['ValToRGB'].color_ramp.elements, ((0, .3), (.7, 1.6))): e.position, e.color = v[0], (v[1], v[1], v[1], 1)
    for name, at, size, watts in (('key', (-4, -5, 5.5), (2.2, 2.2), 550), ('fill', (4.6, -4, 2.2), (1.6, 4), 75), ('rim', (1.2, 2, 3.2), (3.2, .8), 60)):
        l = bpy.data.lights.new(name, 'AREA'); l.shape = 'RECTANGLE'; l.size, l.size_y = size; l.energy = watts; o = _link(bpy.data.objects.new(name, l)); o.location = at; o.rotation_euler = (Vector((0, 0, .4)) - Vector(at)).to_track_quat('-Z', 'Y').to_euler()
    s.display_settings.display_device = 'sRGB'; v = s.view_settings; v.view_transform = 'Khronos PBR Neutral'; v.look = 'None'; v.exposure, v.gamma, v.use_curve_mapping, v.use_white_balance = 0, 1, False, False      # made to show products: a colour stays the one it was given, whatever the file asked for
    e = s.eevee; e.taa_render_samples, e.use_shadows, e.use_raytracing, e.ray_tracing_method, e.use_fast_gi = 64, True, True, 'SCREEN', True
    camera(obs, view or (0, 14 + 22 * max(0, 1 - 4 * (hi.z - lo.z) / wide)), fill=fill, lens=lens); return table      # what is flat, a plate or a coin, is seen from higher
def report():
    """What is odd in the shot, in words, and nothing when nothing is: a model told of what is right changes it."""
    s = bpy.context.scene; g = _S['ground']; gz = g.location.z + .1 if g else None; things = [o for o in s.objects if o.parent is None and _meshes([o]) and o is not g]; N = 7; was = {}; out = []
    for i in range(N):
        s.frame_set(round(1 + (LAST - 1) * i / (N - 1) * .97)); _up()
        for h in things: was.setdefault(h.name, []).append(_corners([h]))
    ends = {k: [tuple([m([p[i] for p in c]) for i in range(3)] for m in (min, max)) for c in (v[0], v[-1]) if c] for k, v in was.items()}
    still = [k for k, v in was.items() if all(len(c) == len(v[0]) and all((p - q).length < 1e-3 for p, q in zip(c, v[0])) for c in v)]; flies = []
    for h in things:
        v = ends[h.name]
        if not v: out.append(f'"{h.name}" is never to be seen'); continue
        lo, hi = v[0]; others = [w[0] for k, w in ends.items() if k != h.name and w]
        if gz is not None and gz - lo[2] > .15 * (hi[2] - lo[2]) and gz - lo[2] > .02: out.append(f'"{h.name}" goes {gz - lo[2]:.2f} under the ground')
        elif h.name in still and gz is not None and lo[2] - gz > .03 and not any(all(a[i] <= hi[i] + .03 and b[i] >= lo[i] - .03 for i in range(3)) for a, b in others): flies.append(h.name)
    if flies: out.append(', '.join(f'"{k}"' for k in flies[:6]) + ' hang' + ('s' if len(flies) == 1 else '') + ' in the air, still, touching nothing')
    if len(still) == len(things): out.append('no thing moves, only the camera' if s.camera.animation_data or (s.camera.parent and s.camera.parent.animation_data) else 'nothing moves')
    elif still and len(still) <= 4 and len(things) - len(still) > 1: out.append(', '.join(f'"{k}"' for k in still) + ' never move' + ('s' if len(still) == 1 else ''))
    s.frame_set(1); return '\n'.join(out)
def _blocked(s, dg, a, b):
    """What stands between a and b, glass not counted."""
    for _ in range(8):
        d = (b - a).length
        if d < .002: return None
        w = (b - a).normalized(); hit, at, *_r, ob, _m = s.ray_cast(dg, a, w, distance=d + .001)
        if not hit: return None
        m = ob.data.materials[0] if getattr(ob.data, 'materials', None) else None; n = next((n for n in m.node_tree.nodes if n.type == 'BSDF_PRINCIPLED'), None) if m and m.use_nodes else None
        if not n or n.inputs['Alpha'].default_value >= .7: return ob
        a = at + w * .001
def look_for_faults(out):
    """What a person would see at once, in words the model can act on."""
    s = bpy.context.scene; cam = s.camera; bad = []; n = 9; frames = [round(1 + (LAST - 1) * i / (n - 1)) for i in range(n)]; when = lambda f: f'{(f - 1) / FPS:.1f} s'
    subj = _S['subject'] or [o for o in s.objects if o.parent is None and _meshes([o]) and o is not _S['ground']]; gone, hidden, small, prev = {}, {}, [], None; AX, AY = [], []
    for f in frames:
        s.frame_set(f); dg = bpy.context.evaluated_depsgraph_get(); eye = cam.matrix_world.translation.copy(); shown = 0; X, Y = [], []
        if prev is not None and (eye - prev).length > .01:
            hit, *_r, ob, _m = s.ray_cast(dg, prev, (eye - prev).normalized(), distance=(eye - prev).length)
            if hit: bad.append(f'the camera goes through "{ob.name}" just before {when(f)}')
        prev = eye
        for h in subj:
            c = _corners([h])
            if not c: continue
            v = [world_to_camera_view(s, cam, p) for p in c]; ins = sum(0 <= p.x <= 1 and 0 <= p.y <= 1 and p.z > 0 for p in v) / len(v); shown += ins > 0
            front = [p for p in v if p.z > 0]
            if front: X += [min(1, max(0, p.x)) for p in front]; Y += [min(1, max(0, p.y)) for p in front]
            if ins < .6: gone.setdefault(h.name, []).append(f)
            else:
                mid = sum(c, Vector()) / len(c); own = {o.name for o in _meshes([h])}; seen = False
                for p in [mid] + [mid.lerp(q, .8) for q in c]:
                    ob = _blocked(s, dg, eye, p)
                    if not ob or ob.name in own: seen = True; break
                if not seen: hidden.setdefault(h.name, []).append((f, ob.name if ob else ''))
        AX += X; AY += Y; small.append((f, max(max(X) - min(X), max(Y) - min(Y)) if shown and X else 0))
    if not _S['fly'] and not _S.get('free'):
        for k, v in list(gone.items())[:4]: bad.append(f'"{k}" is out of the picture at {", ".join(when(f) for f in v[:5])}')
    if not _S['fly']:
        for k, v in list(hidden.items())[:3]:
            if len(v) > n // 2: bad.append(f'"{k}" is hidden behind "{v[0][1]}" most of the time: look from another side (front sees a row along X whole, right sees a row along Y whole)')
    s.frame_set(1); _up(); all_ = {o.name: _corners([o]) for o in s.objects if o.get('tall') is not None and o is not _S['ground']}
    half = [k for k, c in all_.items() if _S['ground'] and c and (h := s.objects[k])['tall'] > .05 and abs((z := min(p.z for p in c)) - h['tall'] / 2 - (gz := _S['ground'].location.z + .1)) < .02 * h['tall']
        and not any(j != k and d and (abs((up := max(p.z for p in d)) - z) < .03 or min(p.z for p in d) - gz < .03 and up >= z) and all(min(p[i] for p in c) <= max(p[i] for p in d) and max(p[i] for p in c) >= min(p[i] for p in d) for i in (0, 1)) for j, d in all_.items())]
    if half: bad.append(', '.join(f'"{k}"' for k in half[:5]) + ': placed at half its height, so it hangs above the ground. foot is the middle of the UNDERSIDE, where the thing stands: not its centre')
    none = [f for f, w in small if not w]; big = max(max(AX) - min(AX), max(AY) - min(AY)) if AX else 0
    if len(none) > 2: bad.append(f'nothing of the subject is in the picture at {", ".join(when(f) for f in none)}')
    elif big < .25: bad.append(f'the subject is small: {big * 100:.0f} % of the picture at most')
    r = s.render; keep = (r.engine, r.resolution_percentage, r.filepath); engine(); r.resolution_percentage = 15; tones = []
    for f in (1, (1 + LAST) // 2, LAST):
        s.frame_set(f); r.filepath = os.path.join(out, 'tone.jpg'); bpy.ops.render.render(write_still=True); im = bpy.data.images.load(r.filepath); px = im.pixels[:]; bpy.data.images.remove(im)
        q = [px[i:i + 3] for i in range(0, len(px), 4)]; mid = [sorted(x)[len(q) // 2] for x in zip(*q)]; l = sorted(.21 * x[0] + .72 * x[1] + .07 * x[2] for x in q)
        tones.append((f, l[len(l) // 2], l[int(len(l) * .995)], sum(max(abs(x[i] - mid[i]) for i in range(3)) > .12 for x in q) / len(q)))
    r.engine, r.resolution_percentage, r.filepath = keep
    if tones[-1][2] < .15: bad.append('the last picture is black: more light')
    elif all(x[3] < .008 for x in tones): bad.append('everything has the same tone, the subject cannot be told from what is behind it: change a colour or the light')
    elif all(x[1] > .97 for x in tones): bad.append('the pictures are burnt white: less light')
    s.frame_set(1); return bad, [[round(x, 3) for x in t] for t in tones]
