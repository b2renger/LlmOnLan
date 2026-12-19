angs = []
for i in range(1, 13):
    o = obj("Colonne_%02d" % i)
    if not need(o is not None and o.type == 'MESH', "no mesh object named Colonne_%02d" % i):
        continue
    a, b = wbox(o)
    c = ((a.x + b.x) / 2, (a.y + b.y) / 2)
    need(near(a.z, 0, 0.03) and near(b.z, 3, 0.03), "Colonne_%02d goes from z = %.2f to %.2f, not 0 to 3" % (i, a.z, b.z))
    need(near(b.x - a.x, 0.6, 0.04) and near(b.y - a.y, 0.6, 0.04), "Colonne_%02d is not 0.6 m across" % i)
    need(near(math.hypot(*c), 5, 0.04), "Colonne_%02d is %.2f m from the origin, not 5" % (i, math.hypot(*c)))
    angs.append(math.degrees(math.atan2(c[1], c[0])) % 360)
if len(angs) == 12:
    angs.sort()
    gaps = [(angs[(k + 1) % 12] - angs[k]) % 360 for k in range(12)]
    need(all(near(g, 30, 1.0) for g in gaps), "the columns are not evenly spread on the circle: gaps %s" % [round(g, 1) for g in gaps])
result = {"pass": not fails, "fails": fails}
