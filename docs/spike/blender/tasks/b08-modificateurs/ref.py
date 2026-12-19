import bpy
o = bpy.data.objects["Bloc"]
b = o.modifiers.new("Bevel", 'BEVEL')
b.width = 0.05
b.segments = 3
s = o.modifiers.new("Subdivision", 'SUBSURF')
s.levels = 2
s.render_levels = 2
