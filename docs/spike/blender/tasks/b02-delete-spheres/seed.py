import bpy
for kind, name, loc in [('S', 'Globe', (0, 0, 0.5)), ('C', 'Crate', (2, 0, 0.5)), ('S', 'Marble', (4, 0, 0.5)),
                        ('K', 'Pylon', (0, 2, 0.5)), ('S', 'Planet', (2, 2, 0.5)), ('C', 'Die', (4, 2, 0.5)),
                        ('K', 'Hat', (0, 4, 0.5)), ('S', 'Bead', (2, 4, 0.5)), ('C', 'Parcel', (4, 4, 0.5))]:
    if kind == 'S':
        bpy.ops.mesh.primitive_uv_sphere_add(radius=0.5, location=loc)
    elif kind == 'C':
        bpy.ops.mesh.primitive_cube_add(size=1, location=loc)
    else:
        bpy.ops.mesh.primitive_cone_add(radius1=0.5, depth=1, location=loc)
    bpy.context.active_object.name = name
bpy.ops.object.camera_add(location=(8, -8, 6))
bpy.context.active_object.name = "Camera"
bpy.ops.object.light_add(type='SUN', location=(0, 0, 10))
bpy.context.active_object.name = "Sun"
