"""Measures a vase's STL as a slicer reads it: one unit is a millimetre, Z is up. No window, nothing but the standard library.

    python stl.py <file.stl> …        python stl.py --selftest

height: the tallest side and which axis it is; open edges: 0 when the shell is closed; wall: the first thickness met from outside, going to the
middle, at 24 turns and 7 heights (between a third and nine tenths of the height), the median and the extremes; open at the top: a
line down the middle goes more than half-way before it meets the floor; floor: what it meets there."""
import json
import math
import struct
import sys
from collections import Counter
from pathlib import Path


def read(f):
    b = Path(f).read_bytes()
    n = struct.unpack("<I", b[80:84])[0] if len(b) >= 84 else 0
    if len(b) == 84 + 50 * n:
        return [tuple(tuple(struct.unpack_from("<3f", b, 84 + 50 * i + 12 + 12 * k)) for k in range(3)) for i in range(n)]
    v = [tuple(float(x) for x in ln.split()[1:4]) for ln in b.decode("utf-8", "replace").splitlines() if ln.strip().startswith("vertex")]
    return [tuple(v[i:i + 3]) for i in range(0, len(v) - 2, 3)]


def hits(tris, o, d):
    """Where the line from o along d meets the triangles, nearest first (Möller and Trumbore)."""
    out = []
    for a, b, c in tris:
        e1, e2 = [b[i] - a[i] for i in range(3)], [c[i] - a[i] for i in range(3)]
        h = (d[1] * e2[2] - d[2] * e2[1], d[2] * e2[0] - d[0] * e2[2], d[0] * e2[1] - d[1] * e2[0])
        det = sum(e1[i] * h[i] for i in range(3))
        if abs(det) < 1e-12:
            continue
        s = [o[i] - a[i] for i in range(3)]
        u = sum(s[i] * h[i] for i in range(3)) / det
        if u < 0 or u > 1:
            continue
        q = (s[1] * e1[2] - s[2] * e1[1], s[2] * e1[0] - s[0] * e1[2], s[0] * e1[1] - s[1] * e1[0])
        v = sum(d[i] * q[i] for i in range(3)) / det
        if v < 0 or u + v > 1:
            continue
        t = sum(e2[i] * q[i] for i in range(3)) / det
        if t > 1e-6:
            out.append(t)
    out.sort()
    return [t for i, t in enumerate(out) if i == 0 or t - out[i - 1] > 1e-3]   # an edge shared by two triangles is met once


def measure(tris):
    ps = [p for t in tris for p in t]
    lo, hi = [min(p[i] for p in ps) for i in range(3)], [max(p[i] for p in ps) for i in range(3)]
    size = [round(hi[i] - lo[i], 3) for i in range(3)]
    k = max(size) * 1e-5 or 1
    key = lambda p: tuple(round(x / k) for x in p)
    edges = Counter(frozenset((key(t[i]), key(t[(i + 1) % 3]))) for t in tris for i in range(3) if key(t[i]) != key(t[(i + 1) % 3]))
    cx, cy, r, h = (lo[0] + hi[0]) / 2, (lo[1] + hi[1]) / 2, max(size) * 2, size[2]
    wall = []
    for i in range(7):
        z = lo[2] + h * (1 / 3 + i * (0.9 - 1 / 3) / 6) + h * 1e-4
        for j in range(24):
            a = (j + 0.37) * math.tau / 24
            t = hits(tris, (cx + r * math.cos(a), cy + r * math.sin(a), z), (-math.cos(a), -math.sin(a), 0))
            if len(t) > 1:
                wall.append(t[1] - t[0])
    wall.sort()
    down = hits(tris, (cx + h * 1e-4, cy + h * 2e-4, hi[2] + h), (0, 0, -1))
    return {"triangles": len(tris), "size": size, "height": size[2], "open edges": sum(n % 2 for n in edges.values()),
            "wall": [round(x, 2) for x in (wall[0], wall[len(wall) // 2], wall[-1])] if wall else None, "measured at": len(wall),
            "open at the top": bool(down) and down[0] - h > h / 2, "floor": round(down[1] - down[0], 2) if len(down) > 1 else None}


def good(m):
    fails = [w for w, ok in (("the height is %s" % m["height"], abs(m["height"] - 180) <= 1), ("%d open edges" % m["open edges"], m["open edges"] == 0),
                             ("the wall is %s" % m["wall"], bool(m["wall"]) and abs(m["wall"][1] - 3) <= 0.5), ("closed at the top", m["open at the top"])) if not ok]
    return fails


def turned(profile, n=48):
    """A closed profile (radius, height) turned around Z, for the self-test."""
    t = []
    for i in range(n):
        a, b = i * math.tau / n, (i + 1) * math.tau / n
        for (r0, z0), (r1, z1) in zip(profile, profile[1:]):
            p = [(r0 * math.cos(a), r0 * math.sin(a), z0), (r0 * math.cos(b), r0 * math.sin(b), z0), (r1 * math.cos(b), r1 * math.sin(b), z1), (r1 * math.cos(a), r1 * math.sin(a), z1)]
            t += [x for x in ((p[0], p[1], p[2]), (p[0], p[2], p[3])) if len(set(x)) == 3]
    return t


if __name__ == "__main__":
    if sys.argv[1] == "--selftest":
        vase = [(0, 0), (40, 0), (40, 180), (37, 180), (37, 4), (0, 4)]
        assert good(measure(turned(vase))) == [], good(measure(turned(vase)))
        small = measure(turned([(r / 1000, z / 1000) for r, z in vase]))
        assert len(good(small)) == 2, small                                          # in metres: the height and the wall
        full = measure(turned([(0, 0), (40, 0), (40, 180), (0, 180)]))
        assert any("top" in f for f in good(full)) and any("wall" in f for f in good(full)), full
        sheet = measure(turned([(0, 0), (40, 0), (40, 180)]))
        assert any("open edges" in f for f in good(sheet)), sheet
        print("selftest: four shapes, all right")
    else:
        for f in sys.argv[1:]:
            m = measure(read(f))
            print(f, json.dumps(m), "GOOD" if not good(m) else "NOT: " + "; ".join(good(m)))
