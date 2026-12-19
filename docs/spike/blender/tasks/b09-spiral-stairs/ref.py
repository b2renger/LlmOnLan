import math
import bpy
col = bpy.data.collections.new("Staircase")
bpy.context.scene.collection.children.link(col)
for n in range(16):
    a = math.radians(22.5 * n)
    bpy.ops.mesh.primitive_cube_add(size=1, location=(0.8 * math.cos(a), 0.8 * math.sin(a), 0.2 * (n + 1) - 0.025),
                                    rotation=(0, 0, a), scale=(1.2, 0.3, 0.05))
    o = bpy.context.active_object
    o.name = "Step_%02d" % n
    for c in list(o.users_collection):
        c.objects.unlink(o)
    col.objects.link(o)
