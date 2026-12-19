import bpy
from mathutils import Vector
scene = bpy.context.scene
hero = bpy.data.objects["Hero"]
cam = bpy.data.objects.new("Cam", bpy.data.cameras.new("Cam"))
scene.collection.objects.link(cam)
cam.location = hero.location + Vector((1, -1, 0.5)).normalized() * 8
cam.rotation_euler = (hero.location - cam.location).to_track_quat('-Z', 'Y').to_euler()
scene.camera = cam
bpy.ops.object.light_add(type='SUN', location=(0, 0, 10))
bpy.ops.object.light_add(type='AREA', location=(5, -6, 6))
scene.render.resolution_x = 1920
scene.render.resolution_y = 1080
scene.render.engine = 'CYCLES'
scene.cycles.samples = 64
