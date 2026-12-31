# blender -b --factory-startup --python-exit-code 3 -P chair.py -- <chaise.blend, or chaise.glb: the chair alone>
# The Blender file of tutorial 61's picture, in place of a person's own: a wooden chair in named parts, on a floor, with a lamp and a camera.
import bpy, sys
out = sys.argv[sys.argv.index('--') + 1]
for o in list(bpy.data.objects): bpy.data.objects.remove(o)      # the cube, the lamp and the camera of an empty Blender
link = bpy.context.scene.collection.objects.link

def paint(name, color):
    m = bpy.data.materials.new(name); m.use_nodes = True; m.diffuse_color = (*color, 1)
    b = next(n for n in m.node_tree.nodes if n.type == 'BSDF_PRINCIPLED'); b.inputs['Base Color'].default_value = (*color, 1); b.inputs['Roughness'].default_value = .5; return m

def block(name, size, foot, paint, parent=None):
    x, y, z = size[0] / 2, size[1] / 2, size[2]
    v = [(-x, -y, 0), (x, -y, 0), (x, y, 0), (-x, y, 0), (-x, -y, z), (x, -y, z), (x, y, z), (-x, y, z)]; f = [(3, 2, 1, 0), (4, 5, 6, 7), (0, 1, 5, 4), (1, 2, 6, 5), (2, 3, 7, 6), (3, 0, 4, 7)]
    if not z: v, f = v[:4], [(0, 1, 2, 3)]
    me = bpy.data.meshes.new(name); me.from_pydata(v, [], f); me.materials.append(paint); o = bpy.data.objects.new(name, me); o.location = foot; o.parent = parent; link(o); return o

wood = paint('Bois', (.42, .19, .07)); red = paint('Tissu', (.62, .06, .04)); grey = paint('Sol', (.55, .52, .47))
chair = bpy.data.objects.new('Chaise', None); link(chair)
seat = block('Assise', (.46, .46, .06), (0, 0, .44), red, chair)
block('Dossier', (.46, .05, .34), (0, .205, .62), red, chair)
for i, (x, y) in enumerate(((-.2, -.2), (.2, -.2), (-.2, .2), (.2, .2)), 1): block(f'Pied {i}', (.05, .05, .44 if y < 0 else .96), (x, y, 0), wood, chair)
block('Sol', (6, 6, 0), (0, 0, 0), grey)

lamp = bpy.data.objects.new('Lampe', bpy.data.lights.new('Lampe', 'AREA')); lamp.data.energy = 120; lamp.data.size = 1.5; lamp.location = (1.6, -1.8, 2.6); link(lamp)
eye = bpy.data.objects.new('Vue de face', bpy.data.cameras.new('Vue de face')); eye.location = (0, -3, 1); link(eye); bpy.context.scene.camera = eye
for o in (lamp, eye): c = o.constraints.new('TRACK_TO'); c.target = seat; c.track_axis = 'TRACK_NEGATIVE_Z'; c.up_axis = 'UP_Y'
if out.endswith('.glb'): bpy.data.objects.remove(bpy.data.objects['Sol']); bpy.ops.export_scene.gltf(filepath=out)
else: bpy.ops.wm.save_as_mainfile(filepath=out)
