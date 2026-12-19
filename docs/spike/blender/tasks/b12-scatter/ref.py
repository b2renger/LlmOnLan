import bpy
ground, pebble = bpy.data.objects["Ground"], bpy.data.objects["Pebble"]
ng = bpy.data.node_groups.new("Scatter", 'GeometryNodeTree')
ng.interface.new_socket(name="Geometry", in_out='INPUT', socket_type='NodeSocketGeometry')
ng.interface.new_socket(name="Geometry", in_out='OUTPUT', socket_type='NodeSocketGeometry')
n_in = ng.nodes.new('NodeGroupInput')
n_out = ng.nodes.new('NodeGroupOutput')
dist = ng.nodes.new('GeometryNodeDistributePointsOnFaces')
dist.distribute_method = 'RANDOM'
dist.inputs['Density'].default_value = 2.0
info = ng.nodes.new('GeometryNodeObjectInfo')
info.inputs['Object'].default_value = pebble
inst = ng.nodes.new('GeometryNodeInstanceOnPoints')
join = ng.nodes.new('GeometryNodeJoinGeometry')
L = ng.links.new
L(n_in.outputs[0], dist.inputs['Mesh'])
L(dist.outputs['Points'], inst.inputs['Points'])
L(info.outputs['Geometry'], inst.inputs['Instance'])
L(n_in.outputs[0], join.inputs[0])
L(inst.outputs['Instances'], join.inputs[0])
L(join.outputs[0], n_out.inputs[0])
mod = ground.modifiers.new("Scatter", 'NODES')
mod.node_group = ng
