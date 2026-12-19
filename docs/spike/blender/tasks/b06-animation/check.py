scene = bpy.context.scene
o = obj("Mover")
if need(o is not None, "Mover is gone"):
    need(scene.frame_end == 48, "the scene ends at frame %d" % scene.frame_end)
    need(scene.render.fps == 24 and near(scene.render.fps_base, 1.0, 1e-6), "the scene is not at 24 frames per second")
    xs = {}
    total = 0.0
    prev = None
    for f in range(1, 49):
        scene.frame_set(f)
        mw = o.matrix_world.copy()
        xs[f] = mw.translation.x
        ax = mw.to_3x3() @ Vector((1, 0, 0))
        a = math.atan2(ax.y, ax.x)
        if prev is not None:
            d = a - prev
            while d > math.pi:
                d -= 2 * math.pi
            while d < -math.pi:
                d += 2 * math.pi
            total += d
        prev = a
    scene.frame_set(1)
    need(near(xs[1], 0, 0.02), "at frame 1 x = %.3f, not 0" % xs[1])
    need(near(xs[48], 5, 0.02), "at frame 48 x = %.3f, not 5" % xs[48])
    need(0.3 < xs[24] < 4.7, "x does not move between the two frames (x = %.3f at frame 24)" % xs[24])
    need(near(abs(total), 2 * math.pi, 0.12), "it turns %.1f degrees around Z over the 48 frames, not 360" % math.degrees(total))
result = {"pass": not fails, "fails": fails}
