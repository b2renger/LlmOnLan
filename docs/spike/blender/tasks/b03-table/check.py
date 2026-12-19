top = obj("Table_Top")
if need(top is not None and top.type == 'MESH', "no mesh object named Table_Top"):
    mn, mx = wbox(top)
    d = mx - mn
    need(near(max(d.x, d.y), 2, 0.03) and near(min(d.x, d.y), 1, 0.03), "the top is not 2 m by 1 m: %.3f x %.3f" % (d.x, d.y))
    need(near(d.z, 0.1, 0.015), "the top is not 0.1 m thick: %.3f" % d.z)
    need(near(mx.z, 0.8, 0.015), "the top's upper face is at z = %.3f, not 0.8" % mx.z)
    corners = [(x, y) for x in (mn.x, mx.x) for y in (mn.y, mx.y)]
    used = set()
    for i in range(1, 5):
        leg = obj("Table_Leg_%d" % i)
        if not need(leg is not None and leg.type == 'MESH', "no mesh object named Table_Leg_%d" % i):
            continue
        a, b = wbox(leg)
        e = b - a
        c = ((a.x + b.x) / 2, (a.y + b.y) / 2)
        need(near(e.x, 0.1, 0.015) and near(e.y, 0.1, 0.015), "Table_Leg_%d is not 0.1 m by 0.1 m" % i)
        need(near(a.z, 0, 0.015), "Table_Leg_%d does not stand on the ground (z = %.3f)" % (i, a.z))
        need(near(b.z, mn.z, 0.015), "Table_Leg_%d does not reach the underside of the top (%.3f, not %.3f)" % (i, b.z, mn.z))
        k = min(range(4), key=lambda j: math.dist(c, corners[j]))
        need(math.dist(c, corners[k]) <= 0.16, "Table_Leg_%d is not under a corner of the top" % i)
        need(mn.x - 0.01 <= a.x and b.x <= mx.x + 0.01 and mn.y - 0.01 <= a.y and b.y <= mx.y + 0.01,
             "Table_Leg_%d sticks out from under the top" % i)
        used.add(k)
        need(leg.parent == top, "Table_Leg_%d is not parented to Table_Top" % i)
    need(len(used) == 4, "the four legs are not under four different corners")
result = {"pass": not fails, "fails": fails}
