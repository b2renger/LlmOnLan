scene = bpy.context.scene
hero = obj("Hero")
cam = scene.camera
need(hero is not None, "Hero is gone")
if need(cam is not None and cam.type == 'CAMERA', "the scene has no camera set") and hero is not None:
    hp = hero.matrix_world.translation
    cp = cam.matrix_world.translation
    dist = (hp - cp).length
    need(near(dist, 8, 0.25), "the camera is %.2f m from Hero, not 8" % dist)
    fwd = (cam.matrix_world.to_3x3() @ Vector((0, 0, -1))).normalized()
    ang = math.degrees(fwd.angle((hp - cp).normalized())) if dist > 1e-6 else 180
    need(ang <= 3.0, "the camera looks %.1f degrees away from Hero" % ang)
lights = [o for o in scene.objects if o.type == 'LIGHT']
need(any(l.data.type == 'SUN' for l in lights), "no sun light")
need(any(l.data.type == 'AREA' for l in lights), "no area light")
r = scene.render
need(r.resolution_x == 1920 and r.resolution_y == 1080, "the render is %d x %d" % (r.resolution_x, r.resolution_y))
need(r.engine == 'CYCLES', "the engine is %s" % r.engine)
need(getattr(scene, "cycles", None) is not None and scene.cycles.samples == 64, "Cycles' samples are not 64")
result = {"pass": not fails, "fails": fails}
