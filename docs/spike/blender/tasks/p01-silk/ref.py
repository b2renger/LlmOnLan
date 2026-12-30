import bpy, os, tempfile
import physika as v
s = bpy.context.scene
s.frame_end = 48
bpy.data.objects["Ball"].modifiers.new("Collision", 'COLLISION')
silk = bpy.data.objects["Silk"]
m = silk.modifiers.new("Cloth", 'CLOTH')
m.point_cache.frame_end = 48
bpy.ops.wm.save_as_mainfile(filepath=os.path.join(tempfile.mkdtemp(), "silk.blend"))
r = v.bake_cloth(silk)
result = {"ok": bool(r.get("ok"))}
