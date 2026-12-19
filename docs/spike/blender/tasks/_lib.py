# Shared by every task's check.py (run.py puts this text before it). World-space measures, colours, and the fails list.
import math
import bpy
from mathutils import Vector

bpy.context.view_layer.update()
fails = []


def need(cond, msg):
    if not cond:
        fails.append(msg)
    return bool(cond)


def obj(name):
    return bpy.data.objects.get(name)


def wbox(o):
    """World-space bounding box of an object: (min, max)."""
    cs = [o.matrix_world @ Vector(c) for c in o.bound_box]
    return (Vector((min(c.x for c in cs), min(c.y for c in cs), min(c.z for c in cs))),
            Vector((max(c.x for c in cs), max(c.y for c in cs), max(c.z for c in cs))))


def near(a, b, tol):
    return abs(a - b) <= tol


def colours(o):
    """Every colour a person could mean by "the object's colour": each material's Principled base colour and its
    viewport colour."""
    out = []
    for s in o.material_slots:
        m = s.material
        if not m:
            continue
        if m.node_tree:
            for n in m.node_tree.nodes:
                if n.type == 'BSDF_PRINCIPLED':
                    c = n.inputs['Base Color'].default_value
                    out.append((c[0], c[1], c[2]))
        c = m.diffuse_color
        out.append((c[0], c[1], c[2]))
    return out


def has_colour(o, test):
    return any(test(r, g, b) for r, g, b in colours(o))


def is_red(r, g, b): return r > 0.55 and g < 0.3 and b < 0.3
def is_blue(r, g, b): return b > 0.45 and r < 0.35 and g < 0.5
def is_green(r, g, b): return g > 0.35 and r < 0.35 and b < 0.35
def is_dark_grey(r, g, b): return max(r, g, b) < 0.35 and max(r, g, b) - min(r, g, b) < 0.06
def is_orange(r, g, b): return r > 0.6 and 0.15 < g < 0.75 and b < 0.3 and r > g
def is_black(r, g, b): return max(r, g, b) < 0.12
