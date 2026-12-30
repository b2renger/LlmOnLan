import bpy, os, tempfile
import physika as v
s = bpy.context.scene
s.frame_end = 48
bpy.data.objects["Sol"].modifiers.new("Collision", 'COLLISION')
o = bpy.data.objects["Gelee"]
m = o.modifiers.new("Softbody", 'SOFT_BODY')
m.settings.use_goal = False
m.point_cache.frame_end = 48
bpy.ops.wm.save_as_mainfile(filepath=os.path.join(tempfile.mkdtemp(), "gelee.blend"))
r = v.bake_cloth(o)
result = {"ok": bool(r.get("ok"))}
