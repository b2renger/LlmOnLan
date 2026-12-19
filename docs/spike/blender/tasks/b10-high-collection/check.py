items = [o for o in bpy.data.objects if o.name.startswith("Item_")]
ups = [o for o in items if o.matrix_world.translation.z > 2.0]
need(len(items) == 24, "%d of the 24 objects are left" % len(items))
high = bpy.data.collections.get("High")
if need(high is not None, "no collection named High"):
    for o in items:
        inside = high in o.users_collection
        if o in ups:
            need(inside, "%s is above 2 m and not in High" % o.name)
            need(len(o.users_collection) == 1, "%s is still in its old collection too" % o.name)
        else:
            need(not inside, "%s is below 2 m and in High" % o.name)
result = {"pass": not fails, "fails": fails, "answer_contains": str(len(ups))}
