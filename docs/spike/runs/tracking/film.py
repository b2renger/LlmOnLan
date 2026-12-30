# A test film whose object's true position is known in every frame (docs/research/TRACKING_6DOF_2026-12-30.md).
#   blender --background --factory-startup --python film.py -- <plain | file.glb> <out folder> [frames]
# Writes <out>/f/0001.png …, <out>/object.stl for "plain", and <out>/truth.json: K, and for each frame R and t of the object's own file
# in the camera's space (OpenCV: x right, y down, z forward), in millimetres. 30 pictures a second: still, turned slowly, thrown about, half hidden by a "hand".
import json, math, os, random, sys
import bpy
from mathutils import Matrix, Vector, Euler

what, out = sys.argv[sys.argv.index('--') + 1:][:2]; N = int((sys.argv[sys.argv.index('--') + 1:] + ['150'])[2])
os.makedirs(out + '/f', exist_ok=True); random.seed(7)
bpy.ops.wm.read_factory_settings(use_empty=True); sc = bpy.context.scene; W, H = 1280, 720; FOV = math.radians(60)

def mat(name, colour, rough=0.6, noise=0):
    m = bpy.data.materials.new(name); m.use_nodes = True; nt = m.node_tree; b = nt.nodes['Principled BSDF']; b.inputs['Roughness'].default_value = rough; b.inputs['Base Color'].default_value = (*colour, 1)
    if noise:
        n = nt.nodes.new('ShaderNodeTexNoise'); n.inputs['Scale'].default_value = noise; n.inputs['Detail'].default_value = 8; r = nt.nodes.new('ShaderNodeValToRGB')
        r.color_ramp.elements[0].color = (*[c * 0.45 for c in colour], 1); r.color_ramp.elements[1].color = (*colour, 1); r.color_ramp.elements[0].position = .35; r.color_ramp.elements[1].position = .65
        nt.links.new(n.outputs['Fac'], r.inputs['Fac']); nt.links.new(r.outputs['Color'], b.inputs['Base Color'])
    return m

# The object, its mesh in metres; C takes the file's millimetres to it.
if what == 'plain':   # one colour, as printed: a monkey's head with a square foot, 80 mm wide, no symmetry front to back
    bpy.ops.mesh.primitive_monkey_add(size=0.06); a = bpy.context.object; a.modifiers.new('s', 'SUBSURF').levels = 2; bpy.ops.object.modifier_apply(modifier='s')
    bpy.ops.mesh.primitive_cube_add(size=1, location=(0.012, 0, -0.035)); c = bpy.context.object; c.scale = (0.05, 0.03, 0.012); bpy.ops.object.transform_apply(location=True, scale=True, rotation=True)
    a.select_set(True); bpy.context.view_layer.objects.active = a; bpy.ops.object.join(); ob = a; ob.data.materials.clear(); ob.data.materials.append(mat('print', (0.55, 0.56, 0.58), 0.75))
    bpy.ops.wm.stl_export(filepath=out + '/object.stl', export_selected_objects=True, global_scale=1000.0, forward_axis='Y', up_axis='Z'); C = Matrix.Scale(0.001, 4)
else:                 # a glTF file is y-up; Blender's importer turns it to z-up
    bpy.ops.import_scene.gltf(filepath=what); ms = [o for o in bpy.context.selected_objects if o.type == 'MESH']; bpy.ops.object.select_all(action='DESELECT')
    for o in ms:
        w = o.matrix_world.copy(); o.parent = None; o.matrix_world = w; o.select_set(True)
    bpy.context.view_layer.objects.active = ms[0]
    if len(ms) > 1: bpy.ops.object.join()
    ob = bpy.context.view_layer.objects.active; bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
    big = max(ob.dimensions); s = 0.001 if big > 5 else 1.0   # this library's files are in millimetres
    ob.data.transform(Matrix.Scale(s, 4)); C = Matrix.Scale(s, 4) @ Matrix(((1, 0, 0, 0), (0, 0, -1, 0), (0, 1, 0, 0), (0, 0, 0, 1)))
bpy.context.view_layer.update(); size = max(ob.dimensions); print('SIZE mm', [round(d * 1000, 1) for d in ob.dimensions])

# A table with things on it, a wall, two lights.
bpy.ops.mesh.primitive_plane_add(size=4, location=(0, 0, -0.13)); bpy.context.object.data.materials.append(mat('table', (0.52, 0.33, 0.18), 0.5, 14))
bpy.ops.mesh.primitive_plane_add(size=4, location=(0, 0.9, 0.5), rotation=(math.pi / 2, 0, 0)); bpy.context.object.data.materials.append(mat('wall', (0.62, 0.66, 0.6), 0.9, 5))
for i in range(14):
    (bpy.ops.mesh.primitive_cube_add if i % 2 else bpy.ops.mesh.primitive_cylinder_add)(location=(random.uniform(-.6, .6), random.uniform(.25, .7), -0.09), rotation=(0, 0, random.uniform(0, 3)))
    bpy.context.object.scale = [random.uniform(.02, .05) for _ in range(3)]; bpy.context.object.data.materials.append(mat(f'm{i}', [random.uniform(.1, .8) for _ in range(3)], .4))
for loc, e, sz in (((0.8, -0.8, 1.2), 25, .6), ((-1, -0.4, 0.8), 9, 1.2)):
    l = bpy.data.lights.new('a', 'AREA'); l.energy = e; l.size = sz; o = bpy.data.objects.new('a', l); sc.collection.objects.link(o); o.location = loc; o.rotation_euler = (Vector((0, 0, 0)) - Vector(loc)).to_track_quat('-Z', 'Y').to_euler()
sc.world = bpy.data.worlds.new('w'); sc.world.use_nodes = True; sc.world.node_tree.nodes['Background'].inputs[0].default_value = (.6, .7, .8, 1); sc.world.node_tree.nodes['Background'].inputs[1].default_value = .35
cam = bpy.data.objects.new('cam', bpy.data.cameras.new('cam')); sc.collection.objects.link(cam); cam.data.angle = FOV; cam.location = (0, -0.42, 0.06); cam.rotation_euler = (math.radians(84), 0, 0); sc.camera = cam
# The "hand": skin-coloured, passing in front.
bpy.ops.mesh.primitive_uv_sphere_add(radius=0.5); hand = bpy.context.object; hand.scale = (0.055, 0.03, 0.10); hand.data.materials.append(mat('skin', (0.75, 0.48, 0.36), .5, 40))

ob.rotation_mode = 'QUATERNION'; q = Euler((0, 0, math.radians(25))).to_quaternion(); step = math.radians
for f in range(N):
    u = f / N; x = y = z = 0.0
    if u < .2: dq = Euler((0, 0, 0))
    elif u < .55: dq = Euler((step(1.6), step(1.0), step(3.2))); x = .06 * math.sin((u - .2) * 14); z = .03 * math.sin((u - .2) * 22)      # about 110 degrees a second
    elif u < .72: dq = Euler((step(6), step(-4), step(12))); x = .06 * math.sin(.35 * 14) + .10 * math.sin((u - .55) * 37); z = .03 * math.sin(.35 * 22) + .04 * math.sin((u - .55) * 55)   # about 420 a second
    else: dq = Euler((step(.8), 0, step(1.5))); x = .06 * math.sin(.35 * 14) + .10 * math.sin(.17 * 37); z = .03 * math.sin(.35 * 22) + .04 * math.sin(.17 * 55)
    q = dq.to_quaternion() @ q; ob.location = (x, y + .05 * math.sin(u * 9), z); ob.rotation_quaternion = q
    ob.keyframe_insert('location', frame=f + 1); ob.keyframe_insert('rotation_quaternion', frame=f + 1)
    hx = ob.location.x + (.25 - (u - .75) / .2 * .5 if .75 <= u <= .95 else 9); hand.location = (hx, -.09, ob.location.z - .03); hand.keyframe_insert('location', frame=f + 1)
sc.frame_start, sc.frame_end = 1, N; r = sc.render; r.resolution_x, r.resolution_y, r.fps = W, H, 30; r.engine = 'BLENDER_EEVEE'; sc.eevee.taa_render_samples = 24
r.use_motion_blur = True; r.motion_blur_shutter = 0.35; r.motion_blur_position = 'CENTER'; r.image_settings.file_format = 'PNG'; r.filepath = out + '/f/'
fx = W / (2 * math.tan(FOV / 2)); truth = {'K': [[fx, 0, W / 2], [0, fx, H / 2], [0, 0, 1]], 'size_mm': size * 1000, 'frames': []}
for f in range(1, N + 1):
    sc.frame_set(f); M = Matrix.Diagonal((1, -1, -1, 1)) @ cam.matrix_world.inverted() @ ob.matrix_world @ C; k = M.to_scale()[0]
    truth['frames'].append({'R': [[v / k for v in row[:3]] for row in M.to_3x3()], 't': [v * 1000 for v in M.to_translation()], 'hand': .75 <= (f - 1) / N <= .95})
json.dump(truth, open(out + '/truth.json', 'w')); bpy.ops.render.render(animation=True); print('DONE', N)
