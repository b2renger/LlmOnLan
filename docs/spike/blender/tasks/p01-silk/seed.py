import bpy
import addon_utils
addon_utils.enable("bl_ext.user_default.physika", default_set=False)
bpy.ops.mesh.primitive_uv_sphere_add(radius=1, segments=48, ring_count=24, location=(0, 0, 1))
bpy.context.active_object.name = "Ball"
bpy.ops.mesh.primitive_grid_add(x_subdivisions=60, y_subdivisions=60, size=4, location=(0, 0, 2.3))
bpy.context.active_object.name = "Silk"
