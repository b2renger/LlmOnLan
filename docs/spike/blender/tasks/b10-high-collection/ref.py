import bpy
high = bpy.data.collections.new("High")
bpy.context.scene.collection.children.link(high)
for o in list(bpy.data.objects):
    if o.location.z > 2:
        for c in list(o.users_collection):
            c.objects.unlink(o)
        high.objects.link(o)
