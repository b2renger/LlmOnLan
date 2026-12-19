import bpy
for n in ("Globe", "Marble", "Planet", "Bead"):
    bpy.data.objects.remove(bpy.data.objects[n], do_unlink=True)
