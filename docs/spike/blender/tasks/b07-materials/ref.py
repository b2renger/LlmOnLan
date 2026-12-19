import bpy
def mat(name, rgb):
    m = bpy.data.materials.new(name)
    m.diffuse_color = (*rgb, 1)
    if m.node_tree:
        for n in m.node_tree.nodes:
            if n.type == 'BSDF_PRINCIPLED':
                n.inputs['Base Color'].default_value = (*rgb, 1)
    return m
for name, rgb in [("Chair_Seat", (0.05, 0.1, 0.8)), ("Chair_Back", (0.05, 0.6, 0.1)), ("Chair_Legs", (0.12, 0.12, 0.12))]:
    o = bpy.data.objects[name]
    o.data.materials.clear()
    o.data.materials.append(mat(name + "_mat", rgb))
