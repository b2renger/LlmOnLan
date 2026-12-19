import bpy
bpy.ops.mesh.primitive_monkey_add(size=2, location=(3, -2, 1.5))
bpy.context.active_object.name = "Hero"
