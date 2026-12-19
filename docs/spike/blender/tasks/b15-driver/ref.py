import bpy
lead, fol = bpy.data.objects["Leader"], bpy.data.objects["Follower"]
fc = fol.driver_add("location", 2)
d = fc.driver
d.type = 'SCRIPTED'
v = d.variables.new()
v.name = "x"
v.type = 'TRANSFORMS'
v.targets[0].id = lead
v.targets[0].transform_type = 'LOC_X'
v.targets[0].transform_space = 'WORLD_SPACE'
d.expression = "2 * x"
