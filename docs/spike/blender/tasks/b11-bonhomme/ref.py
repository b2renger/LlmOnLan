import math
import bpy
def mat(name, rgb):
    m = bpy.data.materials.new(name)
    m.diffuse_color = (*rgb, 1)
    if m.node_tree:
        for n in m.node_tree.nodes:
            if n.type == 'BSDF_PRINCIPLED':
                n.inputs['Base Color'].default_value = (*rgb, 1)
    return m
white = mat("Neige", (0.95, 0.95, 0.95))
for r, z in ((1.0, 1.0), (0.7, 2.4), (0.45, 3.3)):
    bpy.ops.mesh.primitive_uv_sphere_add(radius=r, location=(0, 0, z))
    bpy.context.active_object.data.materials.append(white)
bpy.ops.mesh.primitive_cone_add(radius1=0.08, depth=0.5, location=(0, -0.6, 3.3), rotation=(math.radians(90), 0, 0))
bpy.context.active_object.data.materials.append(mat("Carotte", (1.0, 0.4, 0.0)))
bpy.ops.mesh.primitive_cylinder_add(radius=0.35, depth=0.4, location=(0, 0, 3.9))
bpy.context.active_object.data.materials.append(mat("Chapeau", (0.01, 0.01, 0.01)))
