import bpy
o = bpy.data.objects["Lamp_Shade"]
m = bpy.data.materials.new("Glow")
m.use_nodes = True
nt = m.node_tree
for n in list(nt.nodes):
    nt.nodes.remove(n)
out = nt.nodes.new('ShaderNodeOutputMaterial')
em = nt.nodes.new('ShaderNodeEmission')
em.inputs['Color'].default_value = (1.0, 0.45, 0.05, 1)
em.inputs['Strength'].default_value = 5
nt.links.new(em.outputs['Emission'], out.inputs['Surface'])
o.data.materials.clear()
o.data.materials.append(m)
