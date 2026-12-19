import bpy
bpy.ops.mesh.primitive_cube_add(size=2, location=(0, 0, 1))
o = bpy.context.active_object
o.name = "Podium"
m = bpy.data.materials.new("Red")
m.diffuse_color = (0.8, 0.05, 0.05, 1)
o.data.materials.append(m)
