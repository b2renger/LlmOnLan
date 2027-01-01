# A table seen from above and aside, twice: as it was, and after somebody passed. Ours, rendered on the processor.
import bpy, math, sys, os
out = sys.argv[sys.argv.index('--') + 1]
bpy.ops.wm.read_factory_settings(use_empty=True)
S = bpy.context.scene; S.render.engine = 'CYCLES'; S.cycles.device = 'CPU'; S.cycles.samples = 64; S.cycles.use_denoising = True; S.render.threads_mode = 'FIXED'; S.render.threads = 12
S.render.resolution_x, S.render.resolution_y = 960, 720; S.view_settings.view_transform = 'AgX'
def mat(name, rgb, rough=0.5, metal=0.0):
    m = bpy.data.materials.new(name); m.use_nodes = True; b = m.node_tree.nodes['Principled BSDF']; b.inputs['Base Color'].default_value = (*rgb, 1); b.inputs['Roughness'].default_value = rough; b.inputs['Metallic'].default_value = metal; return m
def give(o, m, smooth=True):
    o.data.materials.append(m)
    if smooth:
        for p in o.data.polygons: p.use_smooth = True
    return o
def soft(p):      # a curve through the points
    q = []
    for i in range(len(p) - 1):
        a, b, c, d = p[max(0, i - 1)], p[i], p[i + 1], p[min(len(p) - 1, i + 2)]
        for k in range(8):
            t = k / 8; q.append(tuple(max(0, 0.5 * (2 * b[j] + (c[j] - a[j]) * t + (2 * a[j] - 5 * b[j] + 4 * c[j] - d[j]) * t * t + (3 * b[j] - a[j] - 3 * c[j] + d[j]) * t ** 3)) for j in (0, 1)))
    return q + [p[-1]]
def lathe(name, pts, m, steps=64):
    v, f = [], []; n = len(pts)
    for i in range(steps):
        a = 2 * math.pi * i / steps
        for r, z in pts: v.append((r * math.cos(a), r * math.sin(a), z))
    for i in range(steps):
        for j in range(n - 1): a, b = i * n + j, ((i + 1) % steps) * n + j; f.append((a, b, b + 1, a + 1))
    me = bpy.data.meshes.new(name); me.from_pydata(v, [], f); me.update(); o = bpy.data.objects.new(name, me); S.collection.objects.link(o); return give(o, m)
def box(name, size, at, rot, m, bevel=0.01):
    bpy.ops.mesh.primitive_cube_add(size=1, location=at, rotation=(0, 0, rot)); o = bpy.context.object; o.name = name; o.scale = size; bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
    b = o.modifiers.new('b', 'BEVEL'); b.width = bevel; b.segments = 3; o.data.materials.append(m); return o
# the table and its light
box('table', (6, 6, 0.1), (0, 0, -0.05), 0, mat('wood', (0.72, 0.60, 0.45), 0.6))
w = bpy.data.worlds.new('w'); S.world = w; w.use_nodes = True; w.node_tree.nodes['Background'].inputs[0].default_value = (0.85, 0.9, 1, 1); w.node_tree.nodes['Background'].inputs[1].default_value = 0.45
l = bpy.data.lights.new('key', 'AREA'); l.energy = 190; l.size = 1.6; l.color = (1, 0.93, 0.82); lo = bpy.data.objects.new('key', l); lo.location = (-2.2, -1.2, 3.2); lo.rotation_euler = (math.radians(28), math.radians(-32), 0); S.collection.objects.link(lo)
c = bpy.data.cameras.new('c'); c.lens = 52; co = bpy.data.objects.new('c', c); co.location = (0, -3.6, 3.1); co.rotation_euler = (math.radians(50), 0, 0); S.collection.objects.link(co); S.camera = co
red, blue, cream, green, orange, dark, paper = mat('red', (0.62, 0.07, 0.04), 0.25), mat('blue', (0.03, 0.13, 0.36), 0.35), mat('cream', (0.85, 0.80, 0.68), 0.45), mat('green', (0.05, 0.22, 0.13), 0.3), mat('orange', (0.86, 0.28, 0.02), 0.5), mat('dark', (0.02, 0.02, 0.025), 0.4), mat('paper', (0.9, 0.89, 0.85), 0.8)
def mug(at, rot, m):
    o = lathe('mug', [(0, 0), (0.17, 0), (0.19, 0.02), (0.19, 0.40), (0.175, 0.41), (0.165, 0.40), (0.165, 0.05), (0, 0.05)], m); o.location = at
    bpy.ops.mesh.primitive_torus_add(major_radius=0.115, minor_radius=0.027, rotation=(math.radians(90), 0, 0)); h = bpy.context.object; give(h, m); h.parent = o; h.location = (0.285, 0, 0.21); o.rotation_euler = (0, 0, rot); return o
def fruit(at, r=0.16):
    bpy.ops.mesh.primitive_uv_sphere_add(segments=48, ring_count=24, radius=r, location=(at[0], at[1], r * 0.96)); o = bpy.context.object; o.scale = (1, 1, 0.95); give(o, orange); return o
def pen(at, rot, m):
    bpy.ops.mesh.primitive_cylinder_add(radius=0.022, depth=0.72, location=(at[0], at[1], 0.022), rotation=(math.radians(90), 0, rot)); o = bpy.context.object; give(o, m); return o
vase = lathe('vase', [(0, 0)] + soft([(0.14, 0), (0.22, 0.12), (0.24, 0.26), (0.17, 0.46), (0.085, 0.62), (0.08, 0.72), (0.12, 0.80)]) + [(0.10, 0.80), (0.06, 0.72), (0.06, 0.6), (0, 0.5)], green); vase.location = (-0.95, 0.55, 0)
book1 = box('book1', (0.95, 0.66, 0.11), (0.72, 0.62, 0.055), 0.28, blue); book2 = box('book2', (0.78, 0.54, 0.09), (0.70, 0.64, 0.156), 0.06, cream)
sheet = box('sheet', (0.72, 1.0, 0.004), (-0.28, -0.42, 0.003), 0.16, paper, 0.001)
m1 = mug((0.66, -0.42, 0), 0.5, red); f1 = fruit((-0.98, -0.22)); f2 = fruit((-0.62, 0.16), 0.14); p1 = pen((-0.20, -0.40), 0.5, dark)
def shoot(name): S.render.filepath = os.path.join(out, name + '.png'); bpy.ops.render.render(write_still=True); print('WROTE', name)
shoot('before')
m1.location = (-0.10, 0.74, 0); m1.rotation_euler = (0, 0, -2.3)       # the mug is moved, far from its old place
f2.hide_render = True                                                    # a fruit is gone
pen((0.62, -1.06), 1.25, red)                                             # a red pen is new
shoot('after')
