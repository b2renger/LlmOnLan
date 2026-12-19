import bpy
arm = bpy.data.armatures.new("Arm")
a = bpy.data.objects.new("Arm", arm)
bpy.context.scene.collection.objects.link(a)
bpy.context.view_layer.objects.active = a
bpy.ops.object.mode_set(mode='EDIT')
prev = None
for name, z0, z1 in (("Upper", 0, 1), ("Lower", 1, 2), ("Hand", 2, 2.5)):
    b = arm.edit_bones.new(name)
    b.head = (0, 0, z0)
    b.tail = (0, 0, z1)
    if prev is not None:
        b.parent = prev
        b.use_connect = True
    prev = b
bpy.ops.object.mode_set(mode='OBJECT')
