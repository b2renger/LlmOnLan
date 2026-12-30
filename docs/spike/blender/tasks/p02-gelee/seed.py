import bpy
import addon_utils
addon_utils.enable("bl_ext.user_default.physika", default_set=False)
bpy.ops.mesh.primitive_plane_add(size=10, location=(0, 0, 0))
bpy.context.active_object.name = "Sol"
bpy.ops.mesh.primitive_cube_add(size=1, location=(0, 0, 1.5))
o = bpy.context.active_object
o.name = "Gelee"
bpy.ops.object.mode_set(mode='EDIT')
bpy.ops.mesh.subdivide(number_cuts=9)
bpy.ops.object.mode_set(mode='OBJECT')
