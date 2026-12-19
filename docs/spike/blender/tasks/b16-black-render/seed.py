import math
import bpy
bpy.ops.mesh.primitive_monkey_add(size=2, location=(0, 0, 1))
statue = bpy.context.active_object
statue.name = "Statue"
statue.hide_render = True
bpy.ops.object.light_add(type='POINT', location=(3, -3, 4))
lamp = bpy.context.active_object
lamp.name = "Key_Light"
lamp.data.energy = 0
bpy.ops.object.camera_add(location=(0, -8, 1), rotation=(math.radians(90), 0, math.radians(180)))
cam = bpy.context.active_object
cam.name = "Shot_Camera"
bpy.context.scene.camera = cam
bpy.ops.mesh.primitive_plane_add(size=20, location=(0, 0, 0))
bpy.context.active_object.name = "Floor"
