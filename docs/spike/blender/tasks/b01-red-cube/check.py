o = obj("Podium")
if need(o is not None and o.type == 'MESH', "no mesh object named Podium"):
    mn, mx = wbox(o)
    d = mx - mn
    need(all(near(v, 2.0, 0.03) for v in d), "Podium is not 2 m wide on each side: %s" % [round(v, 3) for v in d])
    need(near(mn.z, 0.0, 0.03), "its bottom is at z = %.3f, not 0" % mn.z)
    need(near((mn.x + mx.x) / 2, 0, 0.03) and near((mn.y + mx.y) / 2, 0, 0.03), "it is not centred on the origin")
    need(has_colour(o, is_red), "no red material on it: %s" % [tuple(round(c, 2) for c in col) for col in colours(o)])
result = {"pass": not fails, "fails": fails}
