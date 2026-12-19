col = bpy.data.collections.get("Staircase")
need(col is not None, "no collection named Staircase")
angs = []
for n in range(16):
    o = obj("Step_%02d" % n)
    if not need(o is not None and o.type == 'MESH', "no mesh object named Step_%02d" % n):
        continue
    if col is not None:
        need(col in o.users_collection, "Step_%02d is not in the collection Staircase" % n)
    a, b = wbox(o)
    need(near(b.z, 0.2 * (n + 1), 0.012), "Step_%02d: its top is at %.3f, not %.3f" % (n, b.z, 0.2 * (n + 1)))
    dl = list(o.dimensions)
    dims = sorted(dl)
    need(near(dims[0], 0.05, 0.006) and near(dims[1], 0.3, 0.012) and near(dims[2], 1.2, 0.012),
         "Step_%02d: its size is %s, not 1.2 x 0.3 x 0.05" % (n, [round(v, 3) for v in dims]))
    c = sum((o.matrix_world @ Vector(v) for v in o.bound_box), Vector()) / 8
    rad = math.hypot(c.x, c.y)
    need(near(rad, 0.8, 0.035), "Step_%02d: its centre is %.3f m from the axis, not 0.8 (inner end at 0.2)" % (n, rad))
    k = max(range(3), key=lambda i: dl[i])
    axis = (o.matrix_world.to_3x3() @ Vector([1.0 if i == k else 0.0 for i in range(3)])).normalized()
    if rad > 1e-6:
        need(abs(axis.dot(Vector((c.x / rad, c.y / rad, 0)))) > 0.996, "Step_%02d: its long side does not lie along the radius" % n)
    angs.append(math.degrees(math.atan2(c.y, c.x)))
if len(angs) == 16:
    steps = [((angs[k + 1] - angs[k] + 180) % 360) - 180 for k in range(15)]
    need(all(near(abs(s), 22.5, 1.5) for s in steps) and (all(s > 0 for s in steps) or all(s < 0 for s in steps)),
         "consecutive steps are not turned 22.5 degrees around Z: %s" % [round(s, 1) for s in steps])
result = {"pass": not fails, "fails": fails}
