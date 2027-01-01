# A shot that starts from the person's own Blender file. LlmOnLan keeps a copy of it in the film's folder (bring.py makes it, src/main/ownBlend.ts
# keeps it); shot.py opens that copy in place of an empty scene, and runs this after lol3d.py, in the same names: the words of lol3d.py then
# work on the person's things too, and there are four more: theirs(), foot(), hide() and through().
import functools, os, struct, unicodedata
_SHAPES = {'MESH', 'CURVE', 'CURVES', 'SURFACE', 'FONT', 'META', 'POINTCLOUD', 'VOLUME', 'GREASEPENCIL'}
_HELD = {}; _LAMPS = []; _OWN = set(); _ID = 'lol_id'
def _slug(name): return re.sub('[^a-z0-9]+', '-', unicodedata.normalize('NFKD', str(name)).encode('ascii', 'ignore').decode().lower()).strip('-')[:40].strip('-') or 'thing'
def _host(path):
    """The computer that this path may lead to: '' for this one, and on a Mac or Linux, where a path names none. Windows and Blender do not read a path alike (Blender makes one
    of many slashes, and follows a .. above the share), so it is read both ways; '?', which no file is on, when the two differ, or when the name is not there: half a path."""
    way = path.replace('/', '\\')
    if os.name != 'nt' or not way.startswith(('\\\\', '\\??\\')): return ''
    parts = [x for x in way.split('\\') if x not in ('', '.')]; up = []
    for x in parts: up = up[:-1] if x == '..' else [*up, x]
    a, b = (next((x.lower() for x in l if x.upper() not in ('?', '??', 'UNC')), '?') for l in (parts, up)); return '?' if a != b else '' if a[1:] == ':' else a
def _here(file):
    """The computers whose files a file of theirs may use: this one, and its own, by the name it was picked under and by the one that name leads to."""
    return {'', _host(file), _host(os.path.realpath(file))} - {'?'}
# Of the paths a .blend holds, those that Blender never asks for: where it writes, where a thing came from, and words that are no path.
_QUIET = {'RenderData.pic', 'BakeData.filepath', 'NodeImageMultiFile.base_path', 'NodeImageMultiFileSocket.path', 'DynamicPaintSurface.image_output_path', 'ImagePackedFile.filepath', 'LibraryWeakReference.library_filepath',
    'FileGlobal.filename', 'FileGlobal.filepath', 'FileSelectParams.dir', 'FileSelectParams.file', 'FileSelectParams.renamefile', 'MStringProperty.s', 'TextVars.text', 'bNodeSocketValueString.value'}
_LAST = {'StripElem.name', 'StripElem.filename', 'PointCache.name'}      # the end of a path whose folder is kept elsewhere: no .. there, which would lead out of it
def _blocks(d):
    """What a .blend is made of: its bytes, unpacked, its blocks (code, struct, old address, how many, where), and for a struct its paths and what says that they are packed: (name, where, a pointer or not), then its size."""
    if d[:4] == b'(\xb5/\xfd': import zstandard; d = zstandard.ZstdDecompressor().stream_reader(d, read_across_frames=True).read()      # ponytail: whole in memory, as Blender itself takes it
    elif d[:2] == b'\x1f\x8b': import gzip; d = gzip.decompress(d)
    if d[:7] != b'BLENDER': raise ValueError(d[:7])
    new = d[7:9] == b'17'; P = 4 if d[7:8] == b'_' else 8; E = '>' if d[8:9] == b'V' else '<'; get = lambda p, k, c: struct.unpack_from(f'{E}{k}{c}', d, p)
    head = struct.Struct(E + ('4siQqq' if new else '4siIii' if P == 4 else '4siQii')); p = 17 if new else 12; blocks = []; code = b''
    while code != b'ENDB':
        code, a, old, b, n = head.unpack_from(d, p); p += head.size; size, kind = (b, a) if new else (a, b)
        if size < 0 or p + size > len(d): raise ValueError(code)
        blocks.append((code, kind, old, n, p, size)); p += size
    p = base = next(b[4] for b in blocks if b[0] == b'DNA1') + 4; up = lambda p: p + (base - p) % 4; lists = []      # the file says itself how each struct is laid out
    for _ in 'names', 'types':
        k = get(p + 4, 1, 'i')[0]; p += 8; lists.append([])
        for _ in range(k): e = d.index(b'\0', p); lists[-1].append(d[p:e].decode('latin-1')); p = e + 1
        p = up(p)
    names, types = lists; sizes = dict(zip(types, get(p + 4, len(types), 'h'))); p = up(p + 4 + 2 * len(types)); k = get(p + 4, 1, 'i')[0]; p += 8; made = {}
    for _ in range(k): t, m = get(p, 2, 'h'); f = get(p + 4, 2 * m, 'h'); made[types[t]] = [(types[u], names[n]) for u, n in zip(f[::2], f[1::2])]; p += 4 + 4 * m
    kinds = list(made)
    def paths(t, at=0):
        for u, n in made[t]:
            k = math.prod(int(x) for x in re.findall(r'\[(\d+)\]', n)); size = P if '*' in n else sizes[u]; name = f"{t}.{n.split('[')[0]}"
            if n in ('*packedfile', 'packedfiles') or u == 'char' and re.search(r'^\*\w*(directory|filepath)$', n): yield name, at, True
            elif '*' in n: pass
            elif name == 'Image.source': yield name, at, None
            elif u in ('char', 'uchar', 'int8_t') and (k >= 80 or name in _LAST) and name not in _QUIET and t != 'ID': yield name, at, False
            elif u in made:
                for i in range(k): yield from paths(u, at + i * size)
            at += size * k
    return d, blocks, functools.cache(lambda kind: (list(paths(kinds[kind])), sizes[kinds[kind]]) if kind else ([], 0)), lambda p: get(p, 1, 'I' if P == 4 else 'Q')[0]      # struct 0: plain bytes
def _elsewhere(file):
    """Why a .blend is not opened: what it looks for on another computer than its own, read before Blender opens it. Blender asks for some of it while it opens, and only to ask
    whether a file is there, Windows signs the person in on that computer. It holds for what Blender writes: a file forged byte by byte can do worse, to Blender itself."""
    here = _here(file); root = os.environ.get('SystemRoot', 'C:')[:2] + '\\'; seen = set(); short = lambda n: re.split(r'[\\/]', n.rstrip('\\/'))[-1] or 'a file'
    def look(d, home, lib):
        d, blocks, plan, pointer = _blocks(d); at = {b[2]: b for b in blocks if b[0] == b'DATA'}; text = lambda p: os.fsdecode(d[p:p + 1024].split(b'\0')[0]); lib = lib and f' (in its library {lib})'
        for i, (code, kind, _old, n, start, _size) in enumerate(blocks):
            fields, step = plan(kind)
            for q in range(start, start + n * step, step) if fields else ():
                film = any(far is None and d[q + o] + d[q + o + 1] in (2, 3) for _f, o, far in fields)      # pictures in a row, or a film: Blender packs neither, and plays it from its path whatever is packed
                packed = 0 if film else next((x for f, o, _p in fields if 'packedfile' in f for x in [pointer(q + o)] if x), 0)
                for f, o, far in fields:
                    if far is None: continue
                    if far: o = 'packedfile' not in f and pointer(q + o) in at and at[pointer(q + o)][4]      # a path of any length is kept beside
                    if o is False: continue
                    name = text(o if far else q + o); path = f'{home}\\{name[2:]}' if name[:2] == '//' else os.path.join(root, name); away = not {_host(path), name[:2] != '//' and _host(name) or ''} <= here or f in _LAST and '..' in re.split(r'[\\/]', name)      # as Blender puts them together
                    if code == b'LI\0\0':      # another .blend: Blender opens it when something of it is used here, and then it is as this one
                        if next(b[0] for b in blocks[i + 1:] if b[0] != b'DATA') != b'ID\0\0' or os.path.normcase(path) in seen: continue
                        seen.add(os.path.normcase(path)); why = ''
                        try:
                            if packed: p, size = at[pointer(at[packed][4] + 8)][4:]; why = look(d[p:p + size], os.path.dirname(path), short(name))
                            elif not away and os.path.isfile(path): why = look(open(path, 'rb').read(), os.path.dirname(path), short(name))
                        except Exception as e: print('NOT READ', repr(e)[:200], flush=True); why = f'its library "{short(name)}" cannot be read: in Blender, Object ▸ Relations ▸ Make Local ▸ All puts it in the file'
                        if why: return why
                    if away and not packed:
                        way = 'Object ▸ Relations ▸ Make Local ▸ All puts it in the file' if code == b'LI\0\0' else 'File ▸ External Data ▸ Pack Resources puts it in the file' if not film and any('packedfile' in x[0] for x in fields) else 'choose a copy of it on this computer'
                        return f'it looks for "{short(name)}" on another computer{lib}, and that is not followed: in Blender, {way}'
                    if f == 'CacheFile.filepath' and re.search(r'(?i)\.usd[acz]?$', name): return f'it plays "{short(name)}"{lib}, and a USD file can look for others on another computer: in Blender, apply its Mesh Sequence Cache modifier'
                    if re.search(r'(?i)\.m3u8?$', name) and not packed: return f'it plays "{short(name)}"{lib}, a list of other files, which can be on another computer: in Blender, choose the film or the sound itself'      # ffmpeg follows it by this name alone
        return f'it has an Import node{lib}, which reads other files while it is drawn: in Blender, apply that modifier' if b'GeometryNodeImport' in d else ''      # its path may be made of pieces: it cannot be read here
    try: data = open(file, 'rb').read()
    except OSError as e: return f'it could not be read: {e.strerror}'
    try: return look(data, os.path.dirname(file), '')
    except Exception as e: print('NOT READ', repr(e)[:200], flush=True); return 'it is broken, or not a Blender file'      # and never opened to see: Blender opens some files that Python cannot unpack
def _open(path):
    """The file as a shot may use it. None of its own programs runs, nothing in it writes a file or reads one of this disk, and what is seen is what is drawn.
    Done each time, not only on the copy we made: a film can come from somebody else. Gives what was put aside: its programs, and the names of the files it looks for."""
    why = os.name == 'nt' and _elsewhere(path)
    if why: raise RuntimeError(why)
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
    out = []; to = lambda p: '//not-here/' + re.split(r'[\\/]', p)[-1]; bpy.data.file_path_foreach(lambda _i, p, _m: out.append(to(p)[11:]))
    bpy.data.file_path_foreach(lambda _i, p, _m: to(p), flags=set()); return sorted({x for x in out if x})      # the packed ones too: a film that says it is packed is still played from its path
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
