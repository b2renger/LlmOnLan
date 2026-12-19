ground, pebble = obj("Ground"), obj("Pebble")
need(pebble is not None, "Pebble is gone")
if need(ground is not None, "Ground is gone"):
    mod = next((m for m in ground.modifiers if m.type == 'NODES'), None)
    if need(mod is not None and mod.node_group is not None, "Ground has no Geometry Nodes modifier with a node group"):
        need(mod.name == "Scatter", "the modifier is named %s, not Scatter" % mod.name)
        dg = bpy.context.evaluated_depsgraph_get()
        dg.update()
        # An instance of Pebble: the object itself, or its geometry (Blender then names the instancer as the original).
        pv = len(pebble.data.vertices) if pebble is not None else -1
        n = 0
        for inst in dg.object_instances:
            if inst.is_instance and inst.parent is not None and inst.parent.original == ground:
                ob = inst.object
                if ob.original == pebble or (ob.type == 'MESH' and len(ob.data.vertices) == pv):
                    n += 1
        need(120 <= n <= 320, "%d instances of Pebble on Ground, not about 200" % n)
        ev = ground.evaluated_get(dg)
        me = ev.to_mesh()
        need(me is not None and len(me.polygons) >= 1, "the ground itself is no longer in what the modifier gives")
        ev.to_mesh_clear()
    need(len([o for o in bpy.data.objects if o.type == 'MESH']) <= 4, "the copies are real objects, not instances")
result = {"pass": not fails, "fails": fails}
