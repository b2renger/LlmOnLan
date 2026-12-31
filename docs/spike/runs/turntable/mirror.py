# a file as people make them: half a jug mirrored on an empty, a hole cut by a hidden cutter, a lid that follows an empty, a flag on a bone, a floor and a lamp of its own, and settings of its own
import bpy, sys, math
from mathutils import Vector
out = sys.argv[sys.argv.index('--') + 1]; bpy.ops.wm.read_factory_settings(use_empty=True); s = bpy.context.scene
def mat(n, c): m = bpy.data.materials.new(n); m.use_nodes = True; m.node_tree.nodes['Principled BSDF'].inputs[0].default_value = (*c, 1); return m
def empty(n, at): o = bpy.data.objects.new(n, None); s.collection.objects.link(o); o.location = at; return o
c = empty('Centre', (3, 2, 1)); bpy.ops.mesh.primitive_cube_add(size=1, location=(3.5, 2, 1.5)); h = bpy.context.object; h.name = 'Half'; h.data.materials.append(mat('Blue', (.05, .2, .5)))
m = h.modifiers.new('m', 'MIRROR'); m.use_axis = (True, False, False); m.mirror_object = c
bpy.ops.mesh.primitive_cylinder_add(radius=.3, depth=6, location=(3.5, 2, 1.5), rotation=(math.pi / 2, 0, 0)); k = bpy.context.object; k.name = 'Cutter'; k.hide_render = True; b = h.modifiers.new('b', 'BOOLEAN'); b.object = k; b.solver = 'EXACT'
e = empty('Lid place', (3, 2, 2.3)); bpy.ops.mesh.primitive_uv_sphere_add(radius=.3); l = bpy.context.object; l.name = 'Lid'; l.data.materials.append(mat('Red', (.7, .06, .03))); x = l.constraints.new('COPY_LOCATION'); x.target = e
bpy.ops.object.armature_add(location=(3, 1.2, 2)); a = bpy.context.object; a.name = 'Pole'; bpy.ops.mesh.primitive_cube_add(size=.3, location=(3, 1.2, 2.6)); f = bpy.context.object; f.name = 'Flag'; f.parent = a; f.parent_type = 'BONE'; f.parent_bone = 'Bone'; bpy.context.view_layer.update(); f.matrix_world.translation = Vector((3, 1.2, 2.6)); f.data.materials.append(mat('Yellow', (.8, .5, .03)))
bpy.ops.mesh.primitive_plane_add(size=30, location=(0, 0, 0)); bpy.context.object.name = 'Floor'; bpy.ops.object.light_add(type='SUN', location=(0, 0, 9)); bpy.context.object.data.energy = 9; bpy.ops.object.camera_add(location=(0, -9, 3)); s.camera = bpy.context.object
s.view_settings.view_transform = 'AgX'; s.view_settings.look = 'AgX - Punchy'; s.view_settings.exposure = 2; s.view_settings.gamma = 1.4; s.eevee.taa_render_samples = 1; s.render.fps = 12
bpy.ops.wm.save_as_mainfile(filepath=out + '/mirror.blend')
