import math
import bpy
for i in range(12):
    a = math.tau * i / 12
    bpy.ops.mesh.primitive_cylinder_add(radius=0.3, depth=3, location=(5 * math.cos(a), 5 * math.sin(a), 1.5))
    bpy.context.active_object.name = "Colonne_%02d" % (i + 1)
