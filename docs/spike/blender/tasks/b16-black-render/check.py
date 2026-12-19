scene = bpy.context.scene
statue, lamp, cam = obj("Statue"), obj("Key_Light"), obj("Shot_Camera")
need(statue is not None and statue.type == 'MESH' and len(statue.data.vertices) > 400, "Statue was replaced or deleted")
need(obj("Floor") is not None, "Floor is gone")
if statue is not None:
    need(not statue.hide_render, "Statue is still hidden from the render")
    need(not statue.hide_viewport and statue.visible_get(), "Statue is hidden")
lights = [o for o in scene.objects if o.type == 'LIGHT' and not o.hide_render and o.data.energy > 0]
need(len(lights) >= 1, "no light gives any light")
need(lamp is not None, "Key_Light was deleted")
c = scene.camera
if need(c is not None and c.type == 'CAMERA', "the scene has no camera") and statue is not None:
    need(cam is not None, "Shot_Camera was deleted")
    target = statue.matrix_world.translation
    cp = c.matrix_world.translation
    fwd = (c.matrix_world.to_3x3() @ Vector((0, 0, -1))).normalized()
    ang = math.degrees(fwd.angle((target - cp).normalized())) if (target - cp).length > 1e-6 else 180
    need(ang <= 12, "the camera looks %.0f degrees away from Statue" % ang)
result = {"pass": not fails, "fails": fails}
