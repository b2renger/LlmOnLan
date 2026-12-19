import bpy
bpy.ops.mesh.primitive_cube_add(size=0.5, location=(1, 0, 0))
bpy.context.active_object.name = "Leader"
bpy.ops.mesh.primitive_uv_sphere_add(radius=0.3, location=(0, 2, 0))
bpy.context.active_object.name = "Follower"
