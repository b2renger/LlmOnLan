import math
import bpy
s = bpy.context.scene
o = bpy.data.objects["Mover"]
s.frame_start = 1
s.frame_end = 48
s.render.fps = 24
o.location.x = 0
o.rotation_euler.z = 0
o.keyframe_insert("location", frame=1)
o.keyframe_insert("rotation_euler", frame=1)
o.location.x = 5
o.rotation_euler.z = math.tau
o.keyframe_insert("location", frame=48)
o.keyframe_insert("rotation_euler", frame=48)
