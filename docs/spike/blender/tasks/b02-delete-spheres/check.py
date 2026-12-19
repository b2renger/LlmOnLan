for n in ("Globe", "Marble", "Planet", "Bead"):
    need(obj(n) is None, "the sphere %s is still there" % n)
for n in ("Crate", "Die", "Parcel", "Pylon", "Hat", "Camera", "Sun"):
    need(obj(n) is not None, "%s was deleted and is not a sphere" % n)
result = {"pass": not fails, "fails": fails}
