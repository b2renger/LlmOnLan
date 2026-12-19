want = [("Chair_Seat", is_blue, "blue"), ("Chair_Back", is_green, "green"), ("Chair_Legs", is_dark_grey, "dark grey")]
mats = []
for name, test, word in want:
    o = obj(name)
    if not need(o is not None, "%s is gone" % name):
        continue
    ms = [s.material for s in o.material_slots if s.material]
    if need(ms, "%s has no material" % name):
        mats.append(ms[0])
        need(has_colour(o, test), "%s is not %s: %s" % (name, word, [tuple(round(c, 2) for c in col) for col in colours(o)]))
need(len(mats) == 3 and len({m.name for m in mats}) == 3, "the three objects do not have three different materials")
result = {"pass": not fails, "fails": fails}
