a = obj("Arm")
if need(a is not None and a.type == 'ARMATURE', "no armature object named Arm"):
    if bpy.context.object and bpy.context.object.mode != 'OBJECT':
        bpy.ops.object.mode_set(mode='OBJECT')
    bones = a.data.bones
    need(len(bones) == 3, "the armature has %d bones, not 3" % len(bones))
    want = [("Upper", 0.0, 1.0, None), ("Lower", 1.0, 2.0, "Upper"), ("Hand", 2.0, 2.5, "Lower")]
    for name, z0, z1, parent in want:
        b = bones.get(name)
        if not need(b is not None, "no bone named %s" % name):
            continue
        h = a.matrix_world @ b.head_local
        t = a.matrix_world @ b.tail_local
        need(near(h.x, 0, 0.01) and near(h.y, 0, 0.01) and near(h.z, z0, 0.01), "%s starts at %s, not (0, 0, %s)" % (name, [round(v, 3) for v in h], z0))
        need(near(t.x, 0, 0.01) and near(t.y, 0, 0.01) and near(t.z, z1, 0.01), "%s ends at %s, not (0, 0, %s)" % (name, [round(v, 3) for v in t], z1))
        if parent:
            need(b.parent is not None and b.parent.name == parent, "%s is not the child of %s" % (name, parent))
            need(b.use_connect, "%s is not connected to its parent" % name)
        else:
            need(b.parent is None, "%s has a parent" % name)
result = {"pass": not fails, "fails": fails}
