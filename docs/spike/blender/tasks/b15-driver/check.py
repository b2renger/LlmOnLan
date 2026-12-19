lead, fol = obj("Leader"), obj("Follower")
if need(lead is not None and fol is not None, "Leader or Follower is gone"):
    ad = fol.animation_data
    need(ad is not None and any(d.data_path == "location" and d.array_index == 2 for d in ad.drivers), "Follower's Z location has no driver")
    scene = bpy.context.scene
    for x in (1.5, -2.0, 0.25):
        lead.location.x = x
        bpy.context.view_layer.update()
        scene.frame_set(scene.frame_current)
        z = fol.evaluated_get(bpy.context.evaluated_depsgraph_get()).matrix_world.translation.z
        if not need(near(z, 2 * x, 0.01), "with Leader at x = %s, Follower's z is %.3f, not %s" % (x, z, 2 * x)):
            break
    need(near(fol.matrix_world.translation.y, 2, 0.01), "Follower moved in Y")
result = {"pass": not fails, "fails": fails}
