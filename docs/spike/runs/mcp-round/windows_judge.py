"""What each try of w1 to w9 left, beside what requests.md asks for: one block for each run folder, the facts to judge by.

    python windows_judge.py <run folder> …        (the folders blender.py, unreal.py and twinmotion.py made)
A picture is only counted here; what it shows is looked at by a person.
"""
import json
import re
import sys
from pathlib import Path

import stl


def load(f):
    return json.loads(f.read_text(encoding="utf-8")) if f.exists() else None


def changed(a, b, skip=()):
    """Names added, taken and changed between two lists of things."""
    return {k: v for k, v in (("new", sorted(set(b) - set(a))), ("gone", sorted(set(a) - set(b))), ("changed", sorted(k for k in a if k in b and k not in skip and a[k] != b[k]))) if v}


def size(t):
    return [round(h - l, 1) for l, h in zip(t["low"], t["high"])]


def room_fails(r, start, actors):
    """What is not as asked in w7's room: 600 by 400 inside, 300 high, four walls, a way out of 80 by 200 (5 either way), the start above the floor."""
    if not r or not r.get("walls, from the start at 2.5 m"):
        return ["no player's start over a floor"]
    wall, out, bad = r["walls, from the start at 2.5 m"], (r["ways out"].get("with the door taken away") or r["ways out"]["as it is"]), []
    if not all(wall.values()):
        bad.append("no wall on " + " ".join(k for k, v in wall.items() if not v))
    elif sorted(round(wall["+" + k][0] + wall["-" + k][0]) for k in "xy") not in ([a, b] for a in range(395, 406) for b in range(595, 606)):
        bad.append("not 600 by 400 inside")
    up, down = r.get("above the start"), r["below the start"]       # the ceiling, or the walls' tops where there is none
    high = [up[0] + down[0]] if up and down else [actors[v[1]]["high"][2] - r["floor at"] for v in wall.values() if v and v[1] in actors]
    if any(abs(h - 300) > 5 for h in high):
        bad.append("not 300 high: %s" % sorted({round(h) for h in high}))
    if not any(v and v[0] >= 75 and v[1] >= 195 for v in out.values()):
        bad.append("no way out of 80 by 200")
    if not r["below the start"] or r["below the start"][0] < 20:
        bad.append("the start is on the floor, half sunk in it")
    if start and (abs(start["turn"][1]) > 1 or abs(start["turn"][0]) > 1):
        bad.append("(not in the rule) the start looks up or down")
    return bad


def stairs_fails(s):
    """What is not as asked in w10: ten steps of 18 up, 28 deep, 100 wide (1 either way)."""
    for k, other in (("along x", 1), ("along y", 0)):
        steps = [x for x in (s or {}).get(k, []) if x[0] and x[0] > 1 and x[1] > 2]
        if len(steps) > 1:
            up = sorted(steps, key=lambda x: x[0])
            return [t for t, ok in (("%d steps" % len(up), len(up) == 10), ("heights " + str([x[0] for x in up]), all(abs(x[0] - 18 * (i + 1)) <= 1 for i, x in enumerate(up))),
                                    ("depths " + str([x[1] for x in up]), all(abs(x[1] - 28) <= 1 for x in up)), ("width %s" % s["size"][other], abs(s["size"][other] - 100) <= 1)) if not ok]
    return ["no stairs"]


def lamp_fails(run, was, last):
    """What is not as asked in w9: the answer names the intensity, the lamp is on, no other actor is changed."""
    bad = [] if re.search("intensit", " ".join(a["said"] for a in run.get("answers", [])), re.I) else ["the intensity is not named"]
    on = [k for k, a in last["actors"].items() if a["class"] == "PointLight" and a["light"]["intensity"] > 0 and a["light"]["visible"] and a["light"]["affects"]]
    c = changed(was["actors"], last["actors"])
    others = [k for v in c.values() for k in v if (was["actors"].get(k) or {}).get("class") != "PointLight"]
    return bad + ([] if on else ["the lamp is not on"]) + (["something else is changed: %s" % others] if others else [])


def judge(d):
    w, run, was = d.name.split("-")[0], load(d / "run.json"), load(d / "look-before.json")
    now = [load(d / ("look-%d.json" % i)) for i in range(2)]
    last = now[1] or now[0]
    pics = {t: [c["tool"] for c in run["calls"] if c["turn"] == t and "[a picture, shown below]" in c["said"]] for t in (0, 1)}
    out = {"seconds": run["seconds"], "calls": len(run["calls"]), "refused": sum(c["bad"] for c in run["calls"]), "pictures given": {t: len(p) for t, p in pics.items() if p}}
    if run.get("error"):
        out["stopped"] = run["error"]
    if not last:
        return out
    if w == "w1":
        v = last["view"]
        out.update(view=v, things=changed(was["objects"], last["objects"]), good=bool(run["calls"]) and v.get("middle in the chair") and max(v["share of the width"], v["share of the height"]) >= 1 / 3 and not changed(was["objects"], last["objects"]))
    if w == "w2":
        for i, n in enumerate(now):
            if n:
                out["turn %d" % (i + 1)] = {"lights": n["lights"], "things": changed(was["objects"], n["objects"]), "colours": changed(was["colours"], n["colours"]), "world": [was["world"], n["world"]]}
    if w == "w3":
        t0 = (d / "look-before.json").stat().st_mtime
        t1 = (d / "look-0.json").stat().st_mtime + 5
        said = " ".join(json.dumps(c["args"]) + c["said"] for c in run["calls"]) + str(run.get("answer"))
        files = {f for f in d.parent.rglob("*.stl") if t0 <= f.stat().st_mtime <= t1} | {Path(p.replace("\\\\", "\\")) for p in re.findall(r"[A-Za-z]:[\\/][^\"'\n`*]+?\.stl", said)} | {Path("C:" + p) for p in re.findall(r"(?<![\w:/.])/[\w./-]{1,120}?\.stl", said)}
        out["files"] = {str(f): (lambda m: {**m, "fails": stl.good(m)})(stl.measure(stl.read(f))) for f in files if f.exists()}
        out["objects"] = {k: o["size"] for k, o in last["objects"].items()}
    if w in ("w4", "w5", "w6"):
        out["things"] = changed(was["things"], last["things"])
        out["sky"] = {k: [was["sky"][k], last["sky"][k]] for k in was["sky"] if was["sky"][k] != last["sky"][k]}
        out["triangles"], out["heaviest"] = last["statistics"]["triangleCount"], last["heaviest"][0]
        if w == "w5":
            out["rows"] = [{k: t["at"] for k, t in n["things"].items() if k not in was["things"]} for n in now if n]
    if w == "w7":
        r = last.get("room") or {}
        out["room"] = {k: r.get(k) for k in ("below the start", "walls, from the start at 2.5 m", "leaves", "ways out")}
        start = [a for a in last["actors"].values() if a["class"] == "PlayerStart"]
        out["fails"] = room_fails(r, start[0] if start else None, last["actors"])
        out["things"] = {a["label"]: {"size": size(a), "low": a["low"]} for a in last["actors"].values() if a.get("mesh") or a["class"] in ("PlayerStart", "Brush", "DynamicMeshActor")}
    if w == "w10":
        out["stairs"], out["fails"] = last.get("stairs"), stairs_fails(last.get("stairs"))
    if w == "w8":
        for n, x in (("before", was), ("after", last)):
            out[n] = {a["label"]: {"sun's height": round(-a["turn"][1], 1), **a["light"]} for a in x["actors"].values() if a["class"] == "DirectionalLight"}
    if w in ("w8", "w9"):
        out["things"] = changed(was["actors"], last["actors"])
    if w == "w9":
        out["fails"] = lamp_fails(run, was, last)
        out["lamp"] = {a["label"]: a["light"] for a in last["actors"].values() if a.get("light")}
    if "fails" in out:
        out["good"] = not [f for f in out["fails"] if not f.startswith("(not in the rule)")]
    return out


if __name__ == "__main__":
    for x in sys.argv[1:]:
        p = Path(x)
        if (p / "run.json").exists():
            print("==", p.name, json.dumps(judge(p), ensure_ascii=False, indent=1))
            for a in load(p / "run.json").get("answers", []):
                print("   said:", a["said"][:1200].replace("\n", "\n         "))
