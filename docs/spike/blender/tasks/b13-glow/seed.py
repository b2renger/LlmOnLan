import bpy
bpy.ops.mesh.primitive_cone_add(radius1=0.4, radius2=0.2, depth=0.5, location=(0, 0, 1.5))
o = bpy.context.active_object
o.name = "Lamp_Shade"
m = bpy.data.materials.new("Paper")
m.diffuse_color = (0.9, 0.9, 0.85, 1)
o.data.materials.append(m)
