from itertools import combinations
meshes = [o for o in bpy.context.scene.objects if o.type == 'MESH']


def centre(o):
    a, b = wbox(o)
    return (a + b) / 2


def ball(o):
    a, b = wbox(o)
    d = b - a
    whitish = not colours(o) or has_colour(o, lambda r, g, bl: min(r, g, bl) > 0.6)
    return min(d) > 0.05 and max(d) / min(d) < 1.25 and whitish


balls = sorted([o for o in meshes if ball(o)], key=lambda o: centre(o).z)
best = None
for tri in combinations(balls, 3):
    cs = [centre(o) for o in tri]
    sz = [(wbox(o)[1] - wbox(o)[0]).z for o in tri]
    if cs[0].z < cs[1].z < cs[2].z and sz[0] > sz[1] > sz[2] and all(math.hypot(c.x - cs[0].x, c.y - cs[0].y) < 0.25 * sz[0] for c in cs):
        best = (tri, cs, sz)
        break
if need(best is not None, "no three white balls stacked from the largest at the bottom to the smallest at the top"):
    tri, cs, sz = best
    need(math.hypot(cs[0].x, cs[0].y) < 0.5, "the snowman is not at the centre of the scene")
    head_c, head_r, head_top = cs[2], sz[2] / 2, wbox(tri[2])[1].z
    others = [o for o in meshes if o not in tri]
    need(any(has_colour(o, is_orange) and abs(centre(o).z - head_c.z) < head_r * 1.2 for o in others), "no orange nose at the height of the head")
    need(any(has_colour(o, is_black) and wbox(o)[1].z > head_top - 0.02 and centre(o).z > head_c.z for o in others), "no black hat on the head")
result = {"pass": not fails, "fails": fails}
