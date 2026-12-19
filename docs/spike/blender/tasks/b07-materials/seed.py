import bpy
wood = bpy.data.materials.new("Wood")
wood.diffuse_color = (0.4, 0.2, 0.1, 1)
if wood.node_tree:
    for n in wood.node_tree.nodes:
        if n.type == 'BSDF_PRINCIPLED':
            n.inputs['Base Color'].default_value = (0.4, 0.2, 0.1, 1)
for name, loc, scale in [("Chair_Seat", (0, 0, 0.45), (0.5, 0.5, 0.06)), ("Chair_Back", (0, 0.22, 0.8), (0.5, 0.06, 0.6)),
                         ("Chair_Legs", (0, 0, 0.21), (0.44, 0.44, 0.42))]:
    bpy.ops.mesh.primitive_cube_add(size=1, location=loc, scale=scale)
    o = bpy.context.active_object
    o.name = name
    o.data.materials.append(wood)
