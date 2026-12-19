import bpy
bpy.ops.mesh.primitive_plane_add(size=10, location=(0, 0, 0))
bpy.context.active_object.name = "Ground"
bpy.ops.mesh.primitive_ico_sphere_add(radius=0.1, subdivisions=1, location=(8, 8, 0.1))
bpy.context.active_object.name = "Pebble"
