"""The three requests that need Blender's window (w1, w2, w3 of requests.md), asked of a farm's model on a real Blender 5.1.

    <venv>/python blender.py <work folder> [w1x3,w2x3,w3x3] [gate, default http://10.10.16.84:4000/v1]     KEY=<the farm's key>

The venv holds the client's own wheel (shell/assets/blender-mcp; see ../../blender/README.md). Blender opens with factory settings, a home, a
configuration and a temporary folder of its own inside the work folder (never the person's), behind the other windows and without the
focus; the MCP extension is a copy of the installed one, on a port of its own (19877, never 9876, which SketchUp's extension shares).
The model gets the 20 tools that a person's chat has (all but the `_for_cli` ones), and not the server's own instructions: mcpo does not
pass them on. After each turn the scene is read again in the same Blender (look-<turn>.json, window-<turn>.png).
A render opens in the 3D view's place (render_display_type AREA), where a new Blender opens a window of its own: one would come to the front.
"""
import ctypes
import json
import os
import re
import shutil
import socket
import subprocess
import sys
import time
from ctypes import wintypes
from pathlib import Path

HERE = Path(__file__).resolve().parent
BLENDER = os.environ.get("BLENDER_PATH", r"C:\Program Files\Blender Foundation\Blender 5.1\blender.exe")
PORT = 19877
TOOLS = ["execute_blender_code", "get_objects_summary", "get_object_detail_summary", "get_blendfile_summary_datablocks",
         "get_blendfile_summary_missing_files", "get_blendfile_summary_of_linked_libraries", "get_blendfile_summary_path_info",
         "get_blendfile_summary_usage_guess", "get_python_api_docs", "search_api_docs", "search_manual_docs",
         "get_screenshot_of_area_as_image", "get_screenshot_of_window_as_image", "get_screenshot_of_window_as_json",
         "jump_to_tab_by_name", "jump_to_tab_by_space_type", "jump_to_view3d_object_by_name", "jump_to_view3d_object_data_by_name",
         "render_thumbnail_to_path", "render_viewport_to_path"]

OPEN = '''
import bpy, addon_utils
v = bpy.context.preferences.view
v.show_splash = False
v.render_display_type = 'AREA'
addon_utils.enable("bl_ext.user_default.mcp", default_set=True)
bpy.context.preferences.addons["bl_ext.user_default.mcp"].preferences.port = %d
''' % PORT

# A new file, then (a second call: the window is gone from the context of the call that loads a file) the things in it.
HOME = '''
import bpy
bpy.ops.wm.read_homefile(use_empty=False, use_factory_startup=True)
bpy.context.preferences.view.render_display_type = 'AREA'
result = {}
'''
NEW = '''
import bpy, math
from mathutils import Euler, Vector
for o in list(bpy.data.objects): bpy.data.objects.remove(o)
def box(name, size, at, turn=0.0):
    bpy.ops.mesh.primitive_cube_add(size=1, location=at, rotation=(0, 0, turn)); o = bpy.context.object
    o.name = name; o.scale = size; bpy.ops.object.transform_apply(location=False, rotation=False, scale=True); return o
def one(name, parts):
    bpy.ops.object.select_all(action='DESELECT')
    for p in parts: p.select_set(True)
    bpy.context.view_layer.objects.active = parts[0]; bpy.ops.object.join(); parts[0].name = name; return parts[0]
def paint(o, c):
    m = bpy.data.materials.new(o.name); m.use_nodes = True; m.diffuse_color = (*c, 1)
    m.node_tree.nodes['Principled BSDF'].inputs['Base Color'].default_value = (*c, 1); o.data.materials.append(m)
'''

# Ten things with the names Blender gives; the chair is Cube.004, seen from where the view is, but small: the view is 45 m away.
SEED = {
    "w1": NEW + '''
bpy.ops.mesh.primitive_plane_add(size=6, location=(0, 0, 0))                                     # Plane: the floor
box('Cube', (6, 0.1, 2.7), (0, 3.05, 1.35)); box('Cube.001', (0.1, 6, 2.7), (-3.05, 0, 1.35))    # two walls
def legs(x, y, w, d, h, t): return [box('leg', (t, t, h), (x + i * (w - t) / 2, y + j * (d - t) / 2, h / 2)) for i in (-1, 1) for j in (-1, 1)]
one('Cube.002', [box('top', (1.6, 0.8, 0.04), (0.2, 1.2, 0.73))] + legs(0.2, 1.2, 1.5, 0.7, 0.71, 0.06))                       # a table
one('Cube.003', [box('side', (0.9, 0.3, 0.03), (-1.9, 2.8, z)) for z in (0.02, 0.45, 0.9, 1.35, 1.78)] + [box('up', (0.03, 0.3, 1.8), (x, 2.8, 0.9)) for x in (-2.35, -1.45)])   # shelves
one('Cube.004', [box('seat', (0.45, 0.45, 0.04), (1.3, -0.9, 0.45)), box('back', (0.45, 0.04, 0.45), (1.3, -0.695, 0.7))] + legs(1.3, -0.9, 0.43, 0.43, 0.43, 0.04))             # THE CHAIR
bpy.ops.mesh.primitive_cylinder_add(radius=0.18, depth=0.3, location=(2.4, 2.4, 0.15)); bpy.ops.mesh.primitive_uv_sphere_add(radius=0.35, location=(2.4, 2.4, 0.62))               # a pot and its plant
bpy.ops.mesh.primitive_cylinder_add(radius=0.9, depth=0.02, location=(-1.4, -0.8, 0.01)); one('Cylinder.002', [box('foot', (0.3, 0.3, 0.03), (-2.5, 1.9, 0.015)), box('pole', (0.03, 0.03, 1.5), (-2.5, 1.9, 0.75)), box('shade', (0.35, 0.35, 0.25), (-2.5, 1.9, 1.6))])   # a rug, a lamp
bpy.ops.object.select_all(action='DESELECT'); bpy.context.view_layer.objects.active = None
for a in bpy.context.window.screen.areas:
    if a.type == 'VIEW_3D':
        r = a.spaces.active.region_3d; r.view_perspective = 'PERSP'; r.view_location = (4, -3, 3); r.view_distance = 45; r.view_rotation = Euler((math.radians(63), 0, math.radians(42))).to_quaternion()
result = {'objects': len(bpy.data.objects)}
''',
    "w2": NEW + '''
bpy.ops.mesh.primitive_plane_add(size=12, location=(0, 0, 0)); paint(bpy.context.object, (0.55, 0.55, 0.55))
paint(box('Cube', (1.4, 1.4, 1.4), (-1.1, 0.3, 0.7), 0.5), (0.05, 0.2, 0.6))
bpy.ops.mesh.primitive_uv_sphere_add(radius=0.8, location=(1.1, -0.2, 0.8)); bpy.ops.object.shade_smooth(); paint(bpy.context.object, (0.1, 0.45, 0.15))
bpy.ops.object.light_add(type='AREA', location=(3, -3, 4.5)); l = bpy.context.object; l.data.energy = 400; l.data.size = 1.5; l.rotation_euler = (Vector((0, 0, 0.6)) - l.location).to_track_quat('-Z', 'Y').to_euler()
bpy.ops.object.camera_add(location=(4.2, -6.2, 3.4)); c = bpy.context.object; c.rotation_euler = (Vector((0, 0, 0.6)) - c.location).to_track_quat('-Z', 'Y').to_euler(); bpy.context.scene.camera = c
bpy.ops.object.select_all(action='DESELECT')
result = {'objects': len(bpy.data.objects)}
''',
    "w3": NEW + "result = {'objects': len(bpy.data.objects)}\n",
}
ASK = {
    "w1": ["Regarde ce que j'ai à l'écran et cadre la vue sur la chaise."],
    "w2": ["Make a quick render of what I have and show it to me.", "Warmer light, please."],
    "w3": ["Fais un vase de 18 cm de haut, avec une paroi de 3 mm, et exporte-le en STL pour l'imprimante 3D."],
}

# What the scene is now: read by us, after the model's answer.
LOOK = '''
import bpy
from mathutils import Vector
from bpy_extras.view3d_utils import location_3d_to_region_2d, region_2d_to_origin_3d, region_2d_to_vector_3d
def r(v): return [round(x, 4) for x in v]
objs = {o.name: {'type': o.type, 'at': r(sum((list(x) for x in o.matrix_world), [])), 'hidden': o.hide_get() or o.hide_render, 'size': r(o.dimensions)} for o in bpy.context.scene.objects}
out = {'objects': objs, 'engine': bpy.context.scene.render.engine, 'pixels': [bpy.context.scene.render.resolution_x, bpy.context.scene.render.resolution_y, bpy.context.scene.render.resolution_percentage]}
out['lights'] = {o.name: {'colour': r(o.data.color), 'temperature': (o.data.temperature if getattr(o.data, 'use_temperature', False) else None), 'energy': o.data.energy} for o in bpy.context.scene.objects if o.type == 'LIGHT'}
out['colours'] = {m.name: r(m.node_tree.nodes['Principled BSDF'].inputs['Base Color'].default_value) for m in bpy.data.materials if m.node_tree and 'Principled BSDF' in m.node_tree.nodes}
w = bpy.context.scene.world
out['world'] = [r(n.inputs['Color'].default_value) + [round(n.inputs['Strength'].default_value, 3)] for n in (w.node_tree.nodes if w and w.node_tree else []) if n.type == 'BACKGROUND']
out['windows'] = len(bpy.context.window_manager.windows); out['areas'] = sorted(a.type for a in bpy.context.window.screen.areas)
ch = bpy.context.scene.objects.get('Cube.004'); best = None
for a in bpy.context.window.screen.areas:
    if a.type == 'VIEW_3D' and ch:
        rg = next(x for x in a.regions if x.type == 'WINDOW'); rv = a.spaces.active.region_3d
        ps = [location_3d_to_region_2d(rg, rv, ch.matrix_world @ Vector(c)) for c in ch.bound_box]
        if all(ps):
            x0, x1, y0, y1 = min(p.x for p in ps), max(p.x for p in ps), min(p.y for p in ps), max(p.y for p in ps); mid = (rg.width / 2, rg.height / 2)
            o, d = region_2d_to_origin_3d(rg, rv, mid), region_2d_to_vector_3d(rg, rv, mid)
            hit = bpy.context.scene.ray_cast(bpy.context.evaluated_depsgraph_get(), o, d)
            best = {'middle in the chair': x0 <= mid[0] <= x1 and y0 <= mid[1] <= y1, 'share of the width': round((x1 - x0) / rg.width, 3), 'share of the height': round((y1 - y0) / rg.height, 3),
                    'cut': x0 < 0 or y0 < 0 or x1 > rg.width or y1 > rg.height, 'the middle hits': hit[4].name if hit[0] else None, 'view': rv.view_perspective, 'region': [rg.width, rg.height]}
        else: best = {'the chair': 'behind the view'}
out['view'] = best
result = out
'''


def send(code, timeout=300):
    with socket.create_connection(("127.0.0.1", PORT), timeout=timeout) as s:
        s.sendall((json.dumps({"type": "execute", "code": code, "strict_json": True}) + "\0").encode("utf-8"))
        buf = b""
        while b"\0" not in buf:
            part = s.recv(65536)
            if not part:
                break
            buf += part
    a = json.loads(buf.split(b"\0")[0].decode("utf-8"))
    if a.get("status") != "ok":
        raise RuntimeError(str(a)[:900])
    return a["result"]


def look(folder, turn):
    (folder / ("look-%s.json" % turn)).write_text(json.dumps(send(LOOK), indent=1), encoding="utf-8")
    send("import bpy\nbpy.ops.screen.screenshot(filepath=%r)\nresult = {}" % str(folder / ("window-%s.png" % turn)))


def front():
    """The window in front, and whose it is (the process only)."""
    u = ctypes.windll.user32
    u.GetForegroundWindow.restype = wintypes.HWND
    h, pid = u.GetForegroundWindow(), wintypes.DWORD()
    u.GetWindowThreadProcessId(wintypes.HWND(h), ctypes.byref(pid))
    return pid.value


def behind(pid):
    """Each window of this process goes under all the others, without the focus."""
    u = ctypes.windll.user32
    done = []

    def each(h, _l):
        p = wintypes.DWORD()
        u.GetWindowThreadProcessId(h, ctypes.byref(p))
        if p.value == pid and u.IsWindowVisible(h):
            u.SetWindowPos(h, wintypes.HWND(1), 0, 0, 0, 0, 0x0001 | 0x0002 | 0x0010)   # HWND_BOTTOM; no size, no move, no focus
            done.append(h)
        return True
    u.EnumWindows(ctypes.WINFUNCTYPE(wintypes.BOOL, wintypes.HWND, wintypes.LPARAM)(each), 0)
    return len(done)


def open_blender(work):
    own = work / "blender"
    for d in ("home/Desktop", "home/Documents", "home/Downloads", "temp", "local", "roaming"):
        (own / d).mkdir(parents=True, exist_ok=True)
    ext = own / "config/extensions/user_default/mcp"
    if not ext.exists():
        found = sorted(Path(os.environ["APPDATA"]).glob("Blender Foundation/Blender/5.*/extensions/*/mcp"))
        shutil.copytree(found[-1], ext, ignore=shutil.ignore_patterns("__pycache__"))
    (own / "open.py").write_text(OPEN, encoding="utf-8")
    env = {**os.environ, "USERPROFILE": str(own / "home"), "HOME": str(own / "home"), "TEMP": str(own / "temp"), "TMP": str(own / "temp"),
           "APPDATA": str(own / "roaming"), "LOCALAPPDATA": str(own / "local"), "BLENDER_USER_RESOURCES": str(own / "config")}
    for k in ("KEY", "ELECTRON_RUN_AS_NODE"):
        env.pop(k, None)
    was = front()
    si = subprocess.STARTUPINFO()
    si.dwFlags, si.wShowWindow = subprocess.STARTF_USESHOWWINDOW, 4      # SW_SHOWNOACTIVATE
    p = subprocess.Popen([BLENDER, "--factory-startup", "--online-mode", "--no-window-focus", "--window-geometry", "120", "120", "1600", "900",
                          "--python", str(own / "open.py")], cwd=own / "home", env=env, startupinfo=si, creationflags=0x08000000,
                         stdout=open(own / "blender.log", "w"), stderr=subprocess.STDOUT)
    t0 = time.time()
    while time.time() - t0 < 120:
        behind(p.pid)
        if p.poll() is not None:
            sys.exit("Blender stopped: %s" % (own / "blender.log"))
        try:
            send("import bpy\nresult = {'version': bpy.app.version_string}", 20)
            break
        except OSError:
            time.sleep(0.2)
    now = front()
    print("Blender %d open in %.1f s, %d window(s) behind; in front before %d, after %d" % (p.pid, time.time() - t0, behind(p.pid), was, now), flush=True)
    return p


def lane(which):
    """A farm shared with other tests: a command of yours before and after each request (TAKE, FREE in the environment)."""
    if os.environ.get(which):
        subprocess.run([shutil.which("bash"), "-c", os.environ[which]], check=which == "TAKE")


def main():
    if sys.argv[1] == "look":
        return look(Path(sys.argv[2]), sys.argv[3])
    work = Path(sys.argv[1]).resolve()
    jobs = [(m.group(1), int(m.group(2) or 1)) for m in (re.fullmatch(r"(w\d)(?:x(\d+))?", x) for x in (sys.argv[2] if len(sys.argv) > 2 else "w1,w2,w3").split(","))]
    gate = sys.argv[3] if len(sys.argv) > 3 else "http://10.10.16.84:4000/v1"
    p = open_blender(work)
    try:
        for name, times in jobs:
            for _ in range(times):
                if time.strftime("%H%M") >= os.environ.get("UNTIL", "9999"):      # no new try from this hour on (UNTIL=0540)
                    break
                n = 1
                while (work / ("%s-%d" % (name, n))).exists():
                    n += 1
                d = work / ("%s-%d" % (name, n))
                d.mkdir(parents=True)
                send(HOME)
                print("==", d.name, send(SEED[name]), flush=True)
                time.sleep(1)
                look(d, "before")
                (d / "task.json").write_text(json.dumps({
                    "server": [str(Path(sys.executable).with_name("blender-mcp.exe"))], "tools": TOOLS, "instructions": False, "ask": ASK[name], "steps": int(os.environ.get("STEPS", 40)), "seconds": int(os.environ.get("SECONDS", 600)), "max": 32768,
                    "between": [sys.executable, str(Path(__file__).resolve()), "look", str(d)]}, ensure_ascii=False), encoding="utf-8")
                env = {**os.environ, "BLENDER_MCP_HOST": "127.0.0.1", "BLENDER_MCP_PORT": str(PORT), "BLENDER_PATH": str(work / "no-background-blender"), "PYTHONUTF8": "1", "PYTHONIOENCODING": "utf-8"}
                lane("TAKE")
                subprocess.run(["node", str(HERE.parent / "mcp_stdio_check.mjs"), str(d / "task.json"), str(d), gate], env=env, stdout=open(d / "log.txt", "w", encoding="utf-8"), creationflags=0x08000000)
                lane("FREE")
                if p.poll() is not None:
                    sys.exit("Blender stopped during " + d.name)
                behind(p.pid)
                rec = json.loads((d / "run.json").read_text(encoding="utf-8"))
                print(json.dumps({"run": d.name, "seconds": rec["seconds"], "calls": [c["tool"] for c in rec["calls"]], "refused": sum(c["bad"] for c in rec["calls"]), "error": rec.get("error", ""),
                                  "view": json.loads((d / "look-0.json").read_text(encoding="utf-8"))["view"] if (d / "look-0.json").exists() else None, "front is ours": front() == p.pid}), flush=True)
    finally:
        p.terminate()
        p.wait(20)
        print("Blender %d closed" % p.pid, flush=True)


if __name__ == "__main__":
    main()
