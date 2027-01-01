# .blend files that look for something on "another computer", each in one way that Blender itself can write; and some that only seem to.
#   blender -b --factory-startup -P make.py -- <folder> [kind…]      -> <folder>/far-<kind>.blend ; then node hear.cjs
# No computer is asked: the address is \\?\GLOBALROOT\Device\NamedPipe\lolt-<name>, a pipe of this one. It starts as \\host\share does, and Blender keeps it as it is
# (it makes \\pipe\x of \\.\pipe\x, and that would be a computer). hear.cjs listens there: it hears whoever asks if the file is there.
import bpy, os, sys, wave
d, *kinds = sys.argv[sys.argv.index('--') + 1:]; d = os.path.abspath(d); os.makedirs(d, exist_ok=True); far = lambda n: '\\\\?\\GLOBALROOT\\Device\\NamedPipe\\lolt-' + n; at = lambda n: os.path.join(d, n)
def base():
    bpy.ops.wm.read_factory_settings(use_empty=True); bpy.ops.mesh.primitive_cube_add(); o = bpy.context.object; m = bpy.data.materials.new('m'); m.use_nodes = True; o.data.materials.append(m); return o, m
def save(name, **k): bpy.ops.wm.save_as_mainfile(filepath=at(name), compress=True, **k)
def lib(name='lib.blend', picture=False):
    if picture or not os.path.exists(at(name)):
        o, m = base(); o.name = 'Theirs'
        if picture: image(m, 'px.png', at('px.png'))
        save(name)
    return at(name)
def link(p, name='Theirs', **k):
    with bpy.data.libraries.load(p, **{'link': True, 'relative': True, **k}) as (_a, b): b.objects = [name]
    bpy.context.scene.collection.objects.link(b.objects[0])
def image(m, name, path):
    im = bpy.data.images.new(name, 4, 4); im.source = 'FILE'; im.filepath_raw = path; t = m.node_tree.nodes.new('ShaderNodeTexImage'); t.image = im; m.node_tree.links.new(t.outputs[0], m.node_tree.nodes['Principled BSDF'].inputs[0]); return im
def packed(m, name): im = image(m, name, at('px.png')); im.reload(); im.pack(); return im
def nodes(o, path):
    g = bpy.data.node_groups.new('g', 'GeometryNodeTree'); g.interface.new_socket('G', in_out='OUTPUT', socket_type='NodeSocketGeometry'); out = g.nodes.new('NodeGroupOutput'); i = g.nodes.new('GeometryNodeImportOBJ')
    if path: i.inputs[0].default_value = path
    else:      # in two pieces, that a node puts together
        j = g.nodes.new('GeometryNodeStringJoin'); a, b = (g.nodes.new('FunctionNodeInputString') for _ in 'ab'); a.string = '\\'; b.string = far('computed.obj')[1:]
        for x in (b, a): g.links.new(x.outputs[0], j.inputs[1])
        g.links.new(j.outputs[0], i.inputs[0])
    r = g.nodes.new('GeometryNodeRealizeInstances'); g.links.new(i.outputs[0], r.inputs[0]); g.links.new(r.outputs[0], out.inputs[0]); o.modifiers.new('n', 'NODES').node_group = g; return g, i, r, out
def add(name, data): o = bpy.data.objects.new(name, data); bpy.context.scene.collection.objects.link(o); return o
USD = '#usda 1.0\n(\n defaultPrim = "A"\n)\ndef Xform "A"%s\n{\n def Mesh "B"\n {\n  int[] faceVertexCounts = [3]\n  int[] faceVertexIndices = [0, 1, 2]\n  point3f[] points.timeSamples = { 1: [(0,0,0),(1,0,0),(0,1,0)], 5: [(0,0,1),(1,0,0),(0,1,0)] }\n }\n}\n'
def library(o, m, s): p = lib(); base(); link(p); bpy.data.libraries[0].filepath = far('library.blend')
def inner(o, m, s): make('image'); base(); link(at('far-image.blend'), 'Cube')
def picture(o, m, s): image(m, 'i', far('image.png'))
def unused(o, m, s): image(m, 'u', far('unused.png')).use_fake_user = True; o.data.materials.clear()
def world(o, m, s): w = bpy.data.worlds.new('w'); s.world = w; w.use_nodes = True; t = w.node_tree.nodes.new('ShaderNodeTexEnvironment'); t.image = image(m, 'w', far('world.hdr')); w.node_tree.links.new(t.outputs[0], w.node_tree.nodes['Background'].inputs[0])
def sound(o, m, s):
    with wave.open(at('a.wav'), 'wb') as w: w.setparams((1, 2, 8000, 0, 'NONE', ''))
    x = bpy.data.speakers.new('x'); add('x', x); x.sound = bpy.data.sounds.load(at('a.wav')); x.sound.filepath = far('sound.wav')
def font(o, m, s): c = bpy.data.curves.new('t', 'FONT'); c.body = 'abc'; add('t', c); c.font = bpy.data.fonts.load(os.path.join(bpy.utils.system_resource('DATAFILES'), 'fonts', 'Inter.woff2')); c.font.filepath = far('font.ttf')
def volume(o, m, s): v = bpy.data.volumes.new('v'); v.filepath = far('volume.vdb'); add('v', v)
def alembic(o, m, s): bpy.ops.wm.alembic_export(filepath=at('a.abc')); bpy.ops.wm.alembic_import(filepath=at('a.abc'), always_add_cache_reader=True); bpy.data.cache_files[0].filepath = far('alembic.abc')
def usd(o, m, s):      # the .usda is on this disk, and names another one that is not
    open(at('a.usda'), 'w').write(USD % ''); bpy.ops.wm.usd_import(filepath=at('a.usda')); open(at('a.usda'), 'w').write(USD % (' (\n prepend references = @' + far('usdref.usda') + '@</C>\n)'))
def meshcache(o, m, s): o.modifiers.new('c', 'MESH_CACHE').filepath = far('meshcache.mdd')
def ocean(o, m, s): o.modifiers.new('c', 'OCEAN').filepath = far('ocean')
def importnode(o, m, s): nodes(o, far('nodes.obj'))
def computed(o, m, s): nodes(o, None)
def bake(o, m, s):
    g, i, r, out = nodes(o, at('none.obj')); b = g.nodes.new('GeometryNodeBake'); g.links.new(r.outputs[0], b.inputs[0]); g.links.new(b.outputs[0], out.inputs[0]); x = o.modifiers[0].bakes[0]; x.use_custom_path = True; x.directory = far('bake'); x.bake_target = 'DISK'; g.nodes.remove(i)
def ies(o, m, s): l = bpy.data.lights.new('l', 'POINT'); l.use_nodes = True; t = l.node_tree.nodes.new('ShaderNodeTexIES'); t.mode = 'EXTERNAL'; t.filepath = far('ies.ies'); add('l', l)
def clip(o, m, s): c = bpy.data.movieclips.load(at('px.png')); c.use_fake_user = True; c.filepath = far('clip.mp4')
def strip(o, m, s): x = s.sequence_editor_create().strips.new_image('i', at('px.png'), 1, 1); x.directory = far('')
def pointcache(o, m, s): bpy.ops.object.modifier_add(type='CLOTH'); c = o.modifiers[0].point_cache; c.use_external = True; c.filepath = far('')
# The same address, or half of one, written as Blender reads it and as our first check did not (review, 2027-01-01).
def slashes(o, m, s): image(m, 'i', '\\\\' + far('slashes.png'))
def dots(o, m, s): image(m, 'i', '\\\\127.0.0.1\\share\\..\\..\\' + far('dots.png')[2:])      # Blender takes the name out before it opens the file; and it is this computer's
def halves(o, m, s): x = s.sequence_editor_create().strips.new_image('i', at('px.png'), 1, 1); x.directory = '\\\\'; x.elements[0].filename = far('halves.png')[2:]
def rawcache(o, m, s): bpy.ops.object.modifier_add(type='CLOTH'); c = o.modifiers[0].point_cache; c.use_external = True; c.index = -1; c.name = 'lolt-rawcache'; c.filepath = '\\??' + far('')[3:-5]
def shown(m, name, file, source='MOVIE'): im = packed(m, name); im.source = source; im.filepath_raw = file; return im
def displace(o, m, s): t = bpy.data.textures.new('t', 'IMAGE'); t.image = shown(m, 'd', far('displace.mp4')); o.modifiers.new('d', 'DISPLACE').texture = t      # packed, and played as the file is taken in
def row(o, m, s): t = bpy.data.textures.new('t', 'IMAGE'); t.image = shown(m, 'd', far('row0001.png'), 'SEQUENCE'); o.modifiers.new('d', 'DISPLACE').texture = t; t.image_user.frame_duration = 9
def imagenode(o, m, s):
    g = bpy.data.node_groups.new('g', 'GeometryNodeTree'); [g.interface.new_socket('G', in_out=x, socket_type='NodeSocketGeometry') for x in ('INPUT', 'OUTPUT')]; a, b, p, t = (g.nodes.new(n) for n in ('NodeGroupInput', 'NodeGroupOutput', 'GeometryNodeSetPosition', 'GeometryNodeImageTexture'))
    t.inputs['Image'].default_value = shown(m, 'n', far('imagenode.mp4')); g.links.new(a.outputs[0], p.inputs[0]); g.links.new(t.outputs[0], p.inputs['Offset']); g.links.new(p.outputs[0], b.inputs[0]); o.modifiers.new('n', 'NODES').node_group = g
def playlist(name, first='#EXTM3U\n#EXT-X-VERSION:3\n#EXT-X-TARGETDURATION:2\n#EXT-X-MEDIA-SEQUENCE:0\n#EXTINF:2,\n'):      # a film of this disk that is a list of others: Blender follows it by its name, .m3u8 or .m3u, and by no other (heard with .mp4, .hls, .mpd, .ffconcat, .sdp too)
    p = far(name); ways = [p, p.replace('\\', '/'), 'file:' + p, 'file:' + p.replace('\\', '/'), '\\\\127.0.0.1\\pipe\\lolt-' + name]; open(at(name + '.m3u8'), 'w').write(first + '\n#EXTINF:2,\n'.join(w + str(i) + '.ts' for i, w in enumerate(ways)) + '\n#EXT-X-ENDLIST\n'); return at(name + '.m3u8')
def listclip(o, m, s): p = playlist('listclip'); c = bpy.data.movieclips.load(at('px.png')); c.use_fake_user = True; c.filepath = p
def listfilm(o, m, s): t = bpy.data.textures.new('t', 'IMAGE'); im = image(m, 'l', playlist('listfilm')); im.source = 'MOVIE'; t.image = im; o.modifiers.new('d', 'DISPLACE').texture = t
def listsound(o, m, s): sound(o, m, s); bpy.data.sounds[0].filepath = playlist('listsound')
# Taken: nothing of these is asked for, or it is on this disk.
def clean(o, m, s): pass
def output(o, m, s): s.render.filepath = far('output'); g = s.compositing_node_group = bpy.data.node_groups.new('c', 'CompositorNodeTree'); g.nodes.new('CompositorNodeOutputFile').directory = far('output')
def text(o, m, s): open(at('a.txt'), 'w').write('a'); bpy.data.texts.load(at('a.txt')).filepath = far('text.py')
def inside(o, m, s): packed(m, 'p').filepath_raw = far('packed.png')
def movie(o, m, s): im = packed(m, 'm'); im.source = 'MOVIE'; im.filepath_raw = far('movie.mp4')      # packed, and a film: Blender plays it from its path
def libpacked(o, m, s): p = lib(); base(); save('far-libpacked.blend'); link(p); bpy.ops.file.pack_libraries(); bpy.data.libraries[0].filepath = far('libpacked.blend')
def embedded(o, m, s):      # linked and packed, as Blender 5 does it: a library that nothing is read from any more
    p = lib(); base(); link(p, pack=True)
    for l in bpy.data.libraries: l.filepath = far('embedded.blend')
def weak(o, m, s): p = lib(); base(); link(p, link=False)
def near(o, m, s): p = lib('near-lib.blend', True); base(); save('far-near.blend'); link(p)
def gone(o, m, s): p = lib('gone-lib.blend', True); base(); save('far-gone.blend'); link(p); os.remove(p)
KINDS = {f.__name__: f for f in (library, inner, picture, unused, world, sound, font, volume, alembic, usd, meshcache, ocean, importnode, computed, bake, ies, clip, strip, pointcache, clean, output, text, inside, movie, libpacked, embedded, weak, near, gone, slashes, dots, halves, rawcache, displace, row, imagenode, listclip, listfilm, listsound)}; KINDS['image'] = KINDS.pop('picture')
# 3D models: their materials' file, or what names it, in the ways that Blender's importers read (io/wavefront_obj, io_scene_gltf2 of 5.1).
MODELS = {'plus': 'map_Kd -bm +%s', 'number': 'map_Kd -bm 1e999%s', 'accent': 'map_Kd é%s', 'four': 'map_Kd \\\\%s', 'root': 'mtllib /%s', 'feed': '\fmtllib %s', 'nul': 'mtllib %s\0.txt', 'goeson': 'mtllib \\ \t\n%s', 'plain': 'map_Kd %s', 'own': 'map_Kd px.png'}
def model(k):
    line = MODELS[k]; a = far(k + '.png'); open(at(f'{k}-c.mtl'), 'wb').write(('newmtl a\n' + (line.replace('%s', a) if 'map_' in line else 'map_Kd ' + a) + '\n').encode())
    open(at(f'far-{k}.obj'), 'wb').write(((line % f'{k}-c.mtl' if 'mtllib' in line else f'mtllib {k}-c.mtl') + '\nv 0 0 0\nv 1 0 0\nv 0 1 0\nusemtl a\nf 1 2 3\n').encode()); print('MADE', k, flush=True)
def glb(o, m, s):
    import json; image(m, 'i', at('px.png')); bpy.ops.export_scene.gltf(filepath=at('far-glb.gltf'), export_format='GLTF_SEPARATE'); g = json.load(open(at('far-glb.gltf'))); g['images'][0]['uri'] = '\\\\' + far('glb.png'); json.dump(g, open(at('far-glb.gltf'), 'w'))
def make(k):
    if k in MODELS: return model(k)
    o, m = base(); (glb if k == 'glb' else KINDS[k])(o, m, bpy.context.scene); k == 'glb' or save(f'far-{k}.blend'); print('MADE', k, flush=True)
im = bpy.data.images.new('p', 4, 4); im.filepath_raw = at('px.png'); im.file_format = 'PNG'; im.save()
for k in [k for k in kinds if k != 'gzip'] or (() if kinds else [*KINDS, *MODELS, 'glb']):
    try: make(k)
    except Exception as e: print('NOT MADE', k, type(e).__name__, str(e).strip()[:200])
if not kinds or 'gzip' in kinds:      # packed as Blender 2 did it, with a letter too many: Python does not unpack it, and Blender opens it
    import gzip, zstandard; make('image'); raw = zstandard.ZstdDecompressor().stream_reader(open(at('far-image.blend'), 'rb'), read_across_frames=True).read(); open(at('far-gzip.blend'), 'wb').write(gzip.compress(raw) + b'x'); print('MADE gzip')
