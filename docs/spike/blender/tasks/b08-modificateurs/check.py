o = obj("Bloc")
if need(o is not None and o.type == 'MESH', "no mesh object named Bloc"):
    kinds = [m.type for m in o.modifiers]
    need(kinds == ['BEVEL', 'SUBSURF'], "the modifiers are %s, not a bevel then a subdivision surface" % kinds)
    bev = next((m for m in o.modifiers if m.type == 'BEVEL'), None)
    sub = next((m for m in o.modifiers if m.type == 'SUBSURF'), None)
    if bev:
        need(near(bev.width, 0.05, 0.002), "the bevel is %.3f m wide, not 0.05" % bev.width)
        need(bev.segments == 3, "the bevel has %d segments, not 3" % bev.segments)
    if sub:
        need(sub.levels == 2, "the subdivision's level is %d, not 2" % sub.levels)
    need(len(o.data.vertices) == 8, "the modifiers were applied: the mesh has %d vertices" % len(o.data.vertices))
result = {"pass": not fails, "fails": fails}
