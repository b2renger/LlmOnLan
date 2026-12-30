def points(name, frame):
    s = bpy.context.scene
    for f in range(1, frame + 1):
        s.frame_set(f)
    o = obj(name).evaluated_get(bpy.context.evaluated_depsgraph_get())
    return [o.matrix_world @ v.co for v in o.data.vertices]

# Baked, and by Physika: it writes its bake into Blender's own cache and signs it.
import sys
cloth = next((m for n, m in sys.modules.items() if n.endswith("physika.cloth")), None)
caches = [m.point_cache for m in (obj("Silk").modifiers if obj("Silk") else []) if m.type in ('CLOTH', 'SOFT_BODY')]
baked = any(c.is_baked for c in caches)
signed = bool(cloth) and any(cloth.bake_of(c) for c in caches)
if need(obj("Silk") is not None and obj("Ball") is not None, "Silk or Ball is gone"):
    p = points("Silk", 48)
    c = obj("Ball").matrix_world.translation
    low, inside = min(v.z for v in p), sum((v - c).length < 0.97 for v in p)
    need(low < 1.4, "the silk does not hang: its lowest point is at %.2f" % low)
    need(max(v.z for v in p) > 1.9, "the silk fell off the ball")
    need(inside <= len(p) * 0.01, "%d of %d points inside the ball" % (inside, len(p)))
    need(bpy.context.scene.frame_end == 48, "the animation ends at %d" % bpy.context.scene.frame_end)
need(baked, "nothing is baked")
need(signed or not baked, "baked by Blender, not by Physika")
result = {"pass": not fails, "fails": fails}
