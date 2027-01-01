"""The three requests asked of the real Twinmotion 2027.1 (w4, w5, w6 of requests.md), through its own MCP server and a farm's model.

    python twinmotion.py <work folder> [w4x3,w5x3,w6x3] [gate, default http://10.10.16.84:4000/v1]     KEY=<the farm's key>

Twinmotion starts with a home of its own in the work folder (not the person's settings, library or account: nobody is signed in) and on a
Windows desktop of its own (apart.py), so that no window or message of it comes on the screen. Its cache wants a path under 120 characters:
give a short work folder (Windows' short names do, `cygpath -d`). Its server is on port 18100.
Each try opens its own copy of one saved scene: a house, a path in front of it, a sculpture of 400,000 triangles (house() below).
After each answer: look-<turn>.json (things and their places, sky, statistics) and ours-<turn>.png.
"Sign In" and the library's downloads are refused to the model: an account is the person's.
"""
import base64
import json
import math
import os
import re
import shutil
import subprocess
import sys
import time
import urllib.request
from pathlib import Path

from apart import Apart

HERE = Path(__file__).resolve().parent
EXE = Path(os.environ.get("TM_PATH", Path(os.environ["USERPROFILE"]) / "Epic Games/Twinmotion2027.1")) / "Twinmotion/Binaries/Win64/TwinmotionCookedEditor-Win64-Shipping.exe"
URL = "http://127.0.0.1:18100/mcp"
ASK = {
    "w4": ["Mets ma maison en automne, en fin d'après-midi, et montre-moi une image."],
    "w5": ["Plant a row of five birches along the path, two metres apart.", "Remove the last two."],
    "w6": ["Combien de triangles dans ma scène, et qu'est-ce qui pèse le plus ?"],
}
NEVER = ["SignIn", "DownloadTemplate", "DownloadLibraryPack", "OpenProject", "NewProject"]
session = {}


def house(file):
    """A house of 8 by 6 m with a gable roof, a door and two windows, a path of 20 m in front of it, a sculpture, a ground of 50 by 50 m. OBJ, metres, Z up."""
    n, out = 0, []

    def add(name, pts, faces, mat):
        nonlocal n
        out.append("o %s\ng %s\nusemtl %s" % (name, name, mat))
        out.extend("v %.4f %.4f %.4f" % p for p in pts)
        out.extend("f " + " ".join(str(n + i + 1) for i in f) for f in faces)
        n += len(pts)

    def box(name, x0, y0, z0, x1, y1, z1, mat):
        add(name, [(x, y, z) for z in (z0, z1) for x, y in ((x0, y0), (x1, y0), (x1, y1), (x0, y1))], [(0, 3, 2, 1), (4, 5, 6, 7), (0, 1, 5, 4), (1, 2, 6, 5), (2, 3, 7, 6), (3, 0, 4, 7)], mat)
    box("Maison_murs", -4, -3, 0, 4, 3, 3, "crepi")
    add("Maison_toit", [(-4.4, -3.4, 2.9), (4.4, -3.4, 2.9), (4.4, 3.4, 2.9), (-4.4, 3.4, 2.9), (-4.4, 0, 5.2), (4.4, 0, 5.2)], [(0, 3, 2, 1), (0, 1, 5, 4), (2, 3, 4, 5), (1, 2, 5), (3, 0, 4)], "tuile")
    box("Maison_porte", -0.5, -3.06, 0, 0.5, -3, 2.1, "bois")
    box("Maison_fenetre_1", -3, -3.05, 1, -1.6, -3, 2.2, "verre")
    box("Maison_fenetre_2", 1.6, -3.05, 1, 3, -3, 2.2, "verre")
    box("Allee", -10, -7, 0, 10, -5.5, 0.04, "gravier")
    box("Terrain", -25, -25, -0.3, 25, 25, 0, "herbe")          # since 2027-01-01, in the evening: a plant needs a ground (w5 missed twice on that)
    a, b = 400, 500
    add("Sculpture", [(6.5 + r * math.sin(t) * math.cos(p), -1 + r * math.sin(t) * math.sin(p), 1 + 1.25 * r * math.cos(t)) for i in range(a + 1) for j in range(b)
                      for t, p in ((math.pi * i / a, 2 * math.pi * j / b),) for r in (0.7 + 0.08 * math.sin(6 * p) * math.sin(3 * t),)],
        [(i * b + j, (i + 1) * b + j, (i + 1) * b + (j + 1) % b, i * b + (j + 1) % b) for i in range(a) for j in range(b)], "bronze")
    file.write_text("mtllib maison.mtl\n" + "\n".join(out) + "\n")
    file.with_suffix(".mtl").write_text("\n".join("newmtl %s\nKd %s" % x for x in (("crepi", "0.85 0.8 0.7"), ("tuile", "0.55 0.2 0.12"), ("bois", "0.35 0.2 0.1"), ("verre", "0.3 0.45 0.55"), ("gravier", "0.6 0.57 0.5"), ("bronze", "0.45 0.3 0.15"), ("herbe", "0.25 0.4 0.15"))))


def post(method, params, note=False):
    r = urllib.request.urlopen(urllib.request.Request(URL, json.dumps({"jsonrpc": "2.0", "method": method, "params": params, **({} if note else {"id": 1})}).encode(),
                                                      {"content-type": "application/json", **session}), timeout=300)
    if r.headers.get("mcp-session-id"):
        session["mcp-session-id"] = r.headers["mcp-session-id"]
    t = r.read()
    return json.loads(t) if t else {}


def call(tool, **a):
    """One of Twinmotion's tools, asked by us."""
    if not session:
        post("initialize", {"protocolVersion": "2025-06-18", "capabilities": {}, "clientInfo": {"name": "LlmOnLan-look", "version": "1"}})
        post("notifications/initialized", {}, True)
    r = post("tools/call", {"name": "call_tool", "arguments": {"tool_name": tool, "arguments": a}})["result"]
    text = "".join(c["text"] for c in r["content"] if c["type"] == "text")
    if r.get("isError"):
        raise RuntimeError(tool + ": " + text[:800])
    pics = [c["data"] for c in r["content"] if c["type"] == "image"]
    return pics[0] if pics else json.loads(text)["returnValue"] if text.startswith("{") else text


def look(folder, turn):
    things, n = [], 0
    while n >= 0:
        p = call("ListSceneObjects", bRecursive=True, offset=n, limit=100)
        things, n = things + p["items"], p["nextOffset"]
    info = [x for i in range(0, len(things), 50) for x in call("GetResourceInfo", resourceGuids=[t["guid"] for t in things[i:i + 50]])["items"]]
    (folder / ("look-%s.json" % turn)).write_text(json.dumps({
        "things": {t["name"] + " " + t["guid"][:8]: {"type": t["type"], "at": t.get("locationMeters"), "turn": t.get("rotationDegrees"), "scale": t.get("scale"), "low": t.get("boundsMinMeters"), "high": t.get("boundsMaxMeters"), "seen": t.get("bVisible")} for t in info},
        "sky": {**call("GetEnvironment"), **{p["name"]: p["value"] for p in call("ListEnvironmentParameters", groups=["Weather"], bIncludeValues=True)["parameters"] if p["name"].startswith("Season")}}, "statistics": call("GetSceneStatistics"), "heaviest": [(m["objectNames"], m["renderedTriangles"], m["memoryMb"]) for m in call("ListMeshCosts", limit=5)["meshes"]]}, indent=1), encoding="utf-8")
    (folder / ("ours-%s.png" % turn)).write_bytes(base64.b64decode(call("CaptureView", maxWidth=1280, format="Png")))


def lane(which):
    """A farm shared with other tests: a command of yours before and after each request (TAKE, FREE in the environment)."""
    if os.environ.get(which):
        subprocess.run([shutil.which("bash"), "-c", os.environ[which]], check=which == "TAKE")


def main():
    if sys.argv[1] == "look":
        return look(Path(sys.argv[2]), sys.argv[3])
    work = Path(sys.argv[1])            # as it is given: a short name stays short
    jobs = [(m.group(1), int(m.group(2) or 1)) for m in (re.fullmatch(r"(w\d)(?:x(\d+))?", x) for x in (sys.argv[2] if len(sys.argv) > 2 else "w4,w5,w6").split(","))]
    gate = sys.argv[3] if len(sys.argv) > 3 else "http://10.10.16.84:4000/v1"
    for d in ("AppData/Local", "AppData/Roaming", "Documents", "Desktop", "Downloads", "Pictures", "Temp"):
        (work / d).mkdir(parents=True, exist_ok=True)
    env = {**os.environ, "USERPROFILE": str(work), "HOME": str(work), "TEMP": str(work / "Temp"), "TMP": str(work / "Temp"), "APPDATA": str(work / "AppData/Roaming"), "LOCALAPPDATA": str(work / "AppData/Local")}
    for k in ("KEY", "ELECTRON_RUN_AS_NODE"):
        env.pop(k, None)
    docs, t0 = (work / "Documents").as_posix(), time.time()
    tm = Apart("lolmw", [str(EXE), "-RenderOffScreen", "-nosplash", "-NoSound", "-ModelContextProtocolStartServer", "-ModelContextProtocolPort=18100"], work, env)
    print("Twinmotion %d starting" % tm.pid, flush=True)
    try:
        while True:
            if tm.poll() is not None or time.time() - t0 > 600:
                sys.exit("Twinmotion did not start: %s" % [w[2:] for w in tm.windows()])
            try:
                call("GetSceneStatistics")
                break
            except OSError:
                time.sleep(1)
        print("open in %.0f s" % (time.time() - t0), flush=True)
        if not (work / "Documents/maison.tm").exists():
            house(work / "Documents/maison.obj")
            call("ImportFile", filePath=docs + "/maison.obj", upAxis="ZUp", unitScale=100, collapse="KeepHierarchy")
            call("SetViewportCamera", locationMeters={"x": -9, "y": 15, "z": 4}, rotationDegrees={"pitch": -8, "yaw": -58, "roll": 0})
            call("SetTimeAndLocation", date="2026-07-01", timeOfDay="12:00")
            call("SaveProject", filePath=docs + "/maison.tm", bOverwrite=True)
        for name, times in jobs:
            for _ in range(times):
                if time.strftime("%H%M") >= os.environ.get("UNTIL", "9999"):      # no new try from this hour on (UNTIL=0540)
                    break
                n = 1
                while (work / ("%s-%d" % (name, n))).exists():
                    n += 1
                d = work / ("%s-%d" % (name, n))
                d.mkdir()
                shutil.copy(work / "Documents/maison.tm", work / ("Documents/maison-%s.tm" % d.name))
                call("OpenProject", filePath="%s/maison-%s.tm" % (docs, d.name))
                time.sleep(3)
                look(d, "before")
                print("==", d.name, flush=True)
                (d / "task.json").write_text(json.dumps({"server": URL, "never": NEVER, "ask": ASK[name], "steps": int(os.environ.get("STEPS", 40)), "seconds": int(os.environ.get("SECONDS", 600)), "max": 32768,
                                                         "between": [sys.executable, str(Path(__file__).resolve()), "look", str(d)]}, ensure_ascii=False), encoding="utf-8")
                lane("TAKE")
                subprocess.run(["node", str(HERE.parent / "mcp_stdio_check.mjs"), str(d / "task.json"), str(d), gate], stdout=open(d / "log.txt", "w", encoding="utf-8"))
                lane("FREE")
                if tm.poll() is not None:
                    sys.exit("Twinmotion stopped during " + d.name)
                call("SaveProject")                 # its own copy: a project with changes is not closed for another
                rec = json.loads((d / "run.json").read_text(encoding="utf-8"))
                print(json.dumps({"run": d.name, "seconds": rec["seconds"], "calls": len(rec["calls"]), "refused": sum(c["bad"] for c in rec["calls"]), "error": rec.get("error", "")}), flush=True)
    finally:
        tm.close()
        print("Twinmotion %d closed" % tm.pid, flush=True)


if __name__ == "__main__":
    main()
