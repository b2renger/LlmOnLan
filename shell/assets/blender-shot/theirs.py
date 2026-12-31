# A shot that starts from the person's own Blender file. LlmOnLan keeps a copy of it in the film's folder (bring.py makes it, src/main/ownBlend.ts
# keeps it); shot.py opens that copy in place of an empty scene, and runs this after lol3d.py, in the same names: the words of lol3d.py then
# work on the person's things too, and there are four more: theirs(), foot(), hide() and through().
import functools, unicodedata
_SHAPES = {'MESH', 'CURVE', 'CURVES', 'SURFACE', 'FONT', 'META', 'POINTCLOUD', 'VOLUME', 'GREASEPENCIL'}
_HELD = {}; _LAMPS = []; _OWN = set(); _ID = 'lol_id'
def _slug(name): return re.sub('[^a-z0-9]+', '-', unicodedata.normalize('NFKD', str(name)).encode('ascii', 'ignore').decode().lower()).strip('-')[:40].strip('-') or 'thing'
def _open(path):
    """The file as a shot may use it. None of its own programs runs, nothing in it writes a file or reads one of this disk, and what is seen is what is drawn.
    Done each time, not only on the copy we made: a film can come from somebody else. Gives what was put aside: its programs, and the names of the files it looks for."""
    bpy.ops.wm.open_mainfile(filepath=path, load_ui=False, use_scripts=False); return _clean()
def _clean():
    s = bpy.context.scene; r = s.render; _up()
    asks = [t.name for t in bpy.data.texts if t.use_module]
    for t in list(bpy.data.texts): bpy.data.texts.remove(t)
    drivers = sum(d.driver.type == 'SCRIPTED' and not d.driver.is_valid for i in bpy.data.user_map() for x in (i, getattr(i, 'node_tree', None)) if x and getattr(x, 'animation_data', None) for d in x.animation_data.drivers)
    s.timeline_markers.clear()      # a marker may call another camera
    r.use_compositing = r.use_sequencer = r.use_stamp = r.use_border = r.use_multiview = r.film_transparent = False; r.frame_map_old = r.frame_map_new = 100; r.pixel_aspect_x = r.pixel_aspect_y = 1
    for o in s.objects: o.hide_viewport = o.hide_render
    for c in s.collection.children_recursive: c.hide_viewport = c.hide_render
    def seen(l):
        l.hide_viewport = False
        for k in l.children: seen(k)
    seen(bpy.context.view_layer.layer_collection)
    for o in bpy.context.view_layer.objects:
        if o.hide_get(): o.hide_set(False)
    s.frame_set(1); _up(); _LAMPS[:] = [o.name for o in s.objects if o.type == 'LIGHT']; _OWN.update(o.name for o in s.objects); return asks, drivers
def _rate(ours):
    """Pictures a second: ours, but the file's own when something in it moves by itself, which would go faster or slower at another."""
    r = bpy.context.scene.render; own = round(r.fps / r.fps_base); return own if bpy.data.actions and 0 < own <= 60 else ours
def _shut():
    """What is still outside the file is not looked for: a drawing never depends on another file of this disk, nor asks for one on another computer."""
    out = []; bpy.data.file_path_foreach(lambda _i, p, _m: (out.append(re.split(r'[\\/]', p)[-1]), '//not-here/' + out[-1])[1]); return sorted({x for x in out if x})
def _seenBy(names=None):
    """Every thing drawn now, by the object it belongs to (a copy by an empty or by geometry nodes belongs to what makes it): its shape's object, and its eight corners."""
    for i in bpy.context.evaluated_depsgraph_get().object_instances:
        if not i.show_self or i.object.type not in _SHAPES: continue
        of = (i.parent if i.is_instance else i.object).original.name
        if names is not None and of not in names: continue
        b = i.object.bound_box
        if any(tuple(p) != tuple(b[0]) for p in b): yield of, i.object.original, [i.matrix_world @ Vector(p) for p in b]
def _under(obs): return {o.name for h in obs if h.name not in _HELD or max(abs(x) for x in h.scale) > .01 for o in (h, *h.children_recursive)}
def _meshes(obs): return list({o.name: o for _n, o, _c in _seenBy(_under(obs))}.values())
def _corners(obs):
    c = [p for _n, _o, b in _seenBy(_under(obs)) for p in b]; return c if len(c) <= 512 else _box(c)
def _box(c): lo, hi = ([f(p[i] for p in c) for i in range(3)] for f in (min, max)); return [Vector((x, y, z)) for x in (lo[0], hi[0]) for y in (lo[1], hi[1]) for z in (lo[2], hi[2])]
def _base(c): b = _box(c); return Vector(((b[0].x + b[-1].x) / 2, (b[0].y + b[-1].y) / 2, b[0].z))
def _tops():
    """The file's own things that hang on nothing but a handle of ours: never the ground nor what the shot has made."""
    return [o for o in bpy.context.scene.objects if o.name in _OWN and (o.parent is None or o.parent.name in _HELD)]
def _root(o): return _root(o.parent) if o.parent else o
def _whole(o):
    """A body moved by a skeleton is held with its skeleton: alone, it would be moved twice, or left behind."""
    rig = next((m.object for m in o.modifiers if m.type == 'ARMATURE' and m.object), None) if hasattr(o, 'modifiers') else None
    return [o] if not rig else [rig] if o in rig.children_recursive else [o, rig]
def _hold(obs, name):
    """A handle where these things stand, put between them and what they were hung on: what already moves them goes on."""
    c = _corners(obs); at = _base(c) if c else obs[0].matrix_world.translation.copy(); h = bpy.data.objects.new(name, None); _link(h); h.empty_display_size = .1; one = obs[0] if len(obs) == 1 else None; p = one and one.parent
    if p:
        inv = one.matrix_parent_inverse.copy(); was = one.matrix_world @ (inv @ one.matrix_basis).inverted() if one.parent_type != 'OBJECT' else p.matrix_world.copy()
        h.parent = p; h.parent_type = one.parent_type if one.parent_type in ('OBJECT', 'BONE') else 'OBJECT'; h.parent_bone = one.parent_bone; h.matrix_parent_inverse = was.inverted(); h.location = at
        one.parent = h; one.parent_type = 'OBJECT'; one.matrix_parent_inverse = Matrix.Translation(at).inverted() @ was @ inv
    else:
        h.location = at; back = Matrix.Translation(at).inverted()
        for o in obs:
            if o.parent: w = o.matrix_world.copy(); o.parent = h; o.matrix_parent_inverse = back; o.matrix_world = w
            else: o.parent = h; o.matrix_parent_inverse = back
    _up(); _HELD[h.name] = h; return h
def theirs(name=None):
    """A thing of the person's file, by the word the list gives it: held by its foot, moved and turned as any other. Without a word, all of them."""
    s = bpy.context.scene; key = _slug(name) if name is not None else ''; had = _HELD.get('/' + key)
    if had: return had
    if name is None: obs = [o for o in dict.fromkeys(map(_root, _tops())) if _corners([o])]      # what is held already comes by its handle, with its movement
    else:
        ob = next((o for o in s.objects if o.get(_ID) == key), None) or next((o for o in s.objects if o.name not in _HELD and _slug(o.name) == key), None); obs = _whole(ob) if ob else []
        if not ob:
            c = next((c for c in s.collection.children_recursive if _slug(c.name) == key), None); obs = [o for o in c.all_objects if not o.parent or o.parent.name not in c.all_objects] if c else []
    if not obs: raise ValueError(f"there is no '{name}' in the person's file. It has: {', '.join(str(o.get(_ID) or _slug(o.name)) for o in _tops()[:20])}" if name is not None else "the person's file has no thing to show")
    o = obs[0]
    if len(obs) == 1 and o.type in ('LIGHT', 'CAMERA'):
        if o.type == 'LIGHT' and 'full' not in o: o['full'] = o.data.energy
        return o
    h = _HELD['/' + key] = _hold(obs, key or 'their scene'); return h
def foot(ob): _up(); return tuple(round(x, 4) for x in ob.matrix_world.translation)
def hide(ob):
    for o in (ob, *ob.children_recursive): o.hide_render = o.hide_viewport = True
    _up(); return ob
def through(name):
    o = theirs(name)
    if o.type != 'CAMERA': raise ValueError(f"'{name}' is no camera of the person's file")
    bpy.context.scene.camera = o; _S['fly'] = True; return o
# The words of lol3d.py, where the person's scene asks for more: its own light goes out when another is asked for, a camera sees as far as the scene is wide, and what is wrong with what the file's own camera shows is not the camera's place.
def _over(name, more):
    was = globals()[name]
    @functools.wraps(was)
    def f(*a, **k): return more(was, *a, **k)
    globals()[name] = f
def _new_light(was, *a, **k):
    for n in _LAMPS:
        o = bpy.data.objects.get(n)
        if o: o.hide_render = o.hide_viewport = True
    return was(*a, **k)
def _far(was, *a, **k):
    o = was(*a, **k); c = [p for _n, _o, b in _seenBy() for p in b]; wide = (_box(c)[-1] - _box(c)[0]).length if c else 1; o.data.clip_start = min(.01, max(1e-4, wide / 1000)); o.data.clip_end = max(2000, wide * 20); return o
def _look(was, *a, **k):
    s = bpy.context.scene; its = not _S['subject']
    if its: _S['fly'] = True; _S['subject'] = [o for o in s.objects if o.parent is None and o.type != 'CAMERA' and o.name not in _HELD][:1]
    bad, tones = was(*a, **k); return [b for b in bad if not (its and b.startswith(('nothing of the subject', 'the subject is small')))], tones      # nobody said what it looks at
_over('light', _new_light); _over('camera', _far); _over('fly', _far); _over('look_for_faults', _look)
