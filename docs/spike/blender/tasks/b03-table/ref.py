import bpy
bpy.ops.mesh.primitive_cube_add(size=1, location=(0, 0, 0.75), scale=(2, 1, 0.1))
top = bpy.context.active_object
top.name = "Table_Top"
bpy.context.view_layer.update()
i = 0
for sx in (-1, 1):
    for sy in (-1, 1):
        i += 1
        bpy.ops.mesh.primitive_cube_add(size=1, location=(sx * 0.95, sy * 0.45, 0.35), scale=(0.1, 0.1, 0.7))
        leg = bpy.context.active_object
        leg.name = "Table_Leg_%d" % i
        leg.parent = top
        leg.matrix_parent_inverse = top.matrix_world.inverted()
