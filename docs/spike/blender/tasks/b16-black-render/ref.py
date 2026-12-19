import bpy
statue, lamp, cam = bpy.data.objects["Statue"], bpy.data.objects["Key_Light"], bpy.data.objects["Shot_Camera"]
statue.hide_render = False
lamp.data.energy = 1000
cam.rotation_euler = (statue.location - cam.location).to_track_quat('-Z', 'Y').to_euler()
