def points(name, frame):
    s = bpy.context.scene
    for f in range(1, frame + 1):
        s.frame_set(f)
    o = obj(name).evaluated_get(bpy.context.evaluated_depsgraph_get())
    return [o.matrix_world @ v.co for v in o.data.vertices]

# Baked, and by Physika: it writes its bake into Blender's own cache and signs it.
import sys
cloth = next((m for n, m in sys.modules.items() if n.endswith("physika.cloth")), None)
caches = [m.point_cache for m in (obj("Gelee").modifiers if obj("Gelee") else []) if m.type in ('CLOTH', 'SOFT_BODY')]
baked = any(c.is_baked for c in caches)
signed = bool(cloth) and any(cloth.bake_of(c) for c in caches)
if need(obj("Gelee") is not None, "Gelee is gone"):
    first = points("Gelee", 1)
    h0 = max(v.z for v in first) - min(v.z for v in first)
    squash, low = 9, 9
    for f in range(6, 49, 3):
        p = points("Gelee", f)
        z = [v.z for v in p]
        low = min(low, min(z))
        if min(z) < 0.1:
            squash = min(squash, (max(z) - min(z)) / h0)
    need(low < 0.1, "it never reaches the ground: %.2f" % low)
    need(low > -0.08, "it goes through the ground: %.2f" % low)
    need(squash < 0.97, "it does not squash (%.2f of its height)" % squash)
    need(bpy.context.scene.frame_end == 48, "the animation ends at %d" % bpy.context.scene.frame_end)
need(baked, "nothing is baked")
need(signed or not baked, "baked by Blender, not by Physika")
result = {"pass": not fails, "fails": fails}
