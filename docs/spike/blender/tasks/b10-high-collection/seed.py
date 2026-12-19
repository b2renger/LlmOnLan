import bpy
cols = []
for name in ("Props", "Set", "Extras"):
    c = bpy.data.collections.new(name)
    bpy.context.scene.collection.children.link(c)
    cols.append(c)
seed = 12345
def rnd():
    global seed
    seed = (seed * 1103515245 + 12345) % 2147483648
    return seed / 2147483648
for i in range(1, 25):
    x, y, z = rnd() * 12 - 6, rnd() * 12 - 6, rnd() * 4
    if abs(z - 2) < 0.15:
        z += 0.4
    kind = i % 3
    if kind == 0:
        bpy.ops.mesh.primitive_cube_add(size=0.5, location=(x, y, z))
    elif kind == 1:
        bpy.ops.mesh.primitive_uv_sphere_add(radius=0.3, location=(x, y, z))
    else:
        bpy.ops.mesh.primitive_cone_add(radius1=0.3, depth=0.6, location=(x, y, z))
    o = bpy.context.active_object
    o.name = "Item_%02d" % i
    for c in list(o.users_collection):
        c.objects.unlink(o)
    cols[i % 3].objects.link(o)
