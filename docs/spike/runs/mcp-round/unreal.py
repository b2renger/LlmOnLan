"""The three requests asked of the real Unreal Editor 5.9 (w7, w8, w9 of requests.md), through its own MCP server and a farm's model.

    python unreal.py <work folder> [w7x3,w8x3,w9x3] [gate, default http://10.10.16.84:4000/v1]     KEY=<the farm's key>

The editor opens a blank project made from Epic's own template inside the work folder, with a home of its own there (its settings, its recent
projects and its shader cache are not the person's), and with no window at all (-RenderOffScreen). Its MCP server is on port 18000.
Each try has a new level. A few lines of Python in the project (init_unreal.py) let us prepare the level and read it again, apart from the
server the model uses. After the answer: look-0.json (every actor; the room measured with rays) and ours-0.png (our own picture).

WORDS=1 puts the words of the client's help (Preferences > Creative apps > Set up the Unreal Editor) in the project's Instructions, as a person
pastes them: Epic's server gives them to the model. NULLRHI=1 opens the editor without the graphics card: no picture then, for anybody.
"""
import html
import json
import os
import re
import shutil
import subprocess
import sys
import time
from pathlib import Path

HERE = Path(__file__).resolve().parent
ENGINE = Path(os.environ.get("UE_PATH", Path(os.environ["USERPROFILE"]) / "Epic Games/UE_5.9"))
PORT = 18000

DOOR = '''
import json, os, traceback, unreal
_ask = os.path.join(unreal.Paths.convert_relative_path_to_full(unreal.Paths.project_dir()), 'ask.py')
def _tick(_dt):
    if not os.path.exists(_ask): return
    code = open(_ask, encoding='utf-8').read(); os.remove(_ask); g = {'unreal': unreal, 'result': None}
    try: exec(code, g); a = {'ok': True, 'result': g['result']}
    except Exception: a = {'ok': False, 'error': traceback.format_exc()}
    open(_ask + '.tmp', 'w', encoding='utf-8').write(json.dumps(a)); os.replace(_ask + '.tmp', _ask + '.json')
unreal.register_slate_post_tick_callback(_tick)
'''

NEW = '''
levels = unreal.get_editor_subsystem(unreal.LevelEditorSubsystem); actors = unreal.get_editor_subsystem(unreal.EditorActorSubsystem)
def box(at, size, name=None):
    a = actors.spawn_actor_from_class(unreal.StaticMeshActor, unreal.Vector(*at)); a.static_mesh_component.set_static_mesh(unreal.load_asset('/Engine/BasicShapes/Cube'))
    a.set_actor_scale3d(unreal.Vector(*[s / 100 for s in size])); return a
'''
VIEW = "\nunreal.get_editor_subsystem(unreal.UnrealEditorSubsystem).set_level_viewport_camera_info(unreal.Vector(*%r), unreal.Rotator(roll=0, pitch=%r, yaw=%r))\nlevels.save_current_level()\nresult = len(actors.get_all_level_actors())\n"
SEED = {
    "w7": NEW + "levels.new_level('/Game/%s')\n" + VIEW % ((-900, -900, 700), -25, 45),
    "w10": NEW + "levels.new_level('/Game/%s')\nbox((0, 0, -10), (1600, 1600, 20))\n" + VIEW % ((-900, -900, 700), -25, 45),
    "w8": NEW + "levels.new_level_from_template('/Game/%s', '/Engine/Maps/Templates/OpenWorld')\n" + VIEW % ((0, 0, 400), 5, 0),
    "w9": NEW + '''levels.new_level('/Game/%s')
box((0, 0, -10), (800, 800, 20)); box((0, 200, 150), (800, 20, 300)); box((150, 50, 50), (100, 100, 100))
l = actors.spawn_actor_from_class(unreal.PointLight, unreal.Vector(-50, 60, 170)); l.point_light_component.set_mobility(unreal.ComponentMobility.MOVABLE); l.point_light_component.set_intensity(0.0)
''' + VIEW % ((-500, -500, 300), -20, 45),
}
ASK = {
    "w7": ["Fais une pièce de 6 m sur 4 m, 3 m de haut, avec une porte, et mets le départ du joueur dedans."],
    "w8": ["Make it early morning, and show me the view."],
    "w10": ["Ajoute un escalier de dix marches : chaque marche fait 18 cm de haut, 28 cm de profondeur et 1 m de large."],
    "w9": ["Ma lampe n'éclaire rien, pourquoi ?"],
}

LOOK = '''
def v(x): return [round(x.x, 2), round(x.y, 2), round(x.z, 2)]
out = {'level': unreal.get_editor_subsystem(unreal.UnrealEditorSubsystem).get_editor_world().get_path_name(), 'actors': {}}
everyone = unreal.get_editor_subsystem(unreal.EditorActorSubsystem).get_all_level_actors(); start = None
for a in everyone:
    mid, half = a.get_actor_bounds(False); r = a.get_actor_rotation()
    d = {'class': a.get_class().get_name(), 'label': a.get_actor_label(), 'at': v(a.get_actor_location()), 'turn': [round(r.roll, 2), round(r.pitch, 2), round(r.yaw, 2)], 'scale': v(a.get_actor_scale3d()), 'low': v(mid - half), 'high': v(mid + half)}
    for c in a.get_components_by_class(unreal.LightComponentBase):
        g = c.get_editor_property; col = g('light_color')
        d['light'] = {'intensity': round(g('intensity'), 3), 'colour': [col.r, col.g, col.b], 'visible': c.is_visible(), 'affects': g('affects_world')}
        if isinstance(c, unreal.LightComponent): d['light'].update(temperature=round(g('temperature')), with_temperature=g('use_temperature'))
        if isinstance(c, unreal.LocalLightComponent): d['light']['reach'] = g('attenuation_radius')
    for c in a.get_components_by_class(unreal.StaticMeshComponent):
        m = c.get_editor_property('static_mesh'); d['mesh'] = m.get_path_name() if m else None
    if isinstance(a, unreal.PlayerStart): start = a
    out['actors'][a.get_name()] = d
if 'w10' in out['level']:                           # the stairs, felt from above along both middles: the height of each stretch, its length
    world = unreal.get_editor_subsystem(unreal.UnrealEditorSubsystem).get_editor_world(); d = [x for x in out['actors'].values() if x.get('mesh') or 'Actor' in x['class']]
    d = [x for x in d if x['high'][2] - x['low'][2] < 1000 and x['high'][0] - x['low'][0] < 1500 and x['high'][2] > 1]
    if d:
        lo = [min(x['low'][i] for x in d) for i in (0, 1, 2)]; hi = [max(x['high'][i] for x in d) for i in (0, 1, 2)]; out['stairs'] = {'size': [round(h - l, 1) for l, h in zip(lo, hi)]}
        for i, k in ((0, 'x'), (1, 'y')):
            run = []; at = [(l + h) / 2 for l, h in zip(lo, hi)]; n = int(hi[i] - lo[i])
            for s in range(n):
                at[i] = lo[i] + s + 0.5
                h = unreal.SystemLibrary.line_trace_single(world, unreal.Vector(at[0], at[1], hi[2] + 50), unreal.Vector(at[0], at[1], -5), unreal.TraceTypeQuery.TRACE_TYPE_QUERY1, True, [], unreal.DrawDebugTrace.NONE, True)
                z = round(h.to_tuple()[4].z, 1) if h else None
                if run and run[-1][0] == z: run[-1][1] += 1
                else: run.append([z, 1])
            out['stairs']['along ' + k] = run[:40]
if start:                                           # the room around the player's start, felt with rays
    world = out['level'] and unreal.get_editor_subsystem(unreal.UnrealEditorSubsystem).get_editor_world(); p = start.get_actor_location()
    def far(at, way, without=()):
        h = unreal.SystemLibrary.line_trace_single(world, at, at + way * 3000, unreal.TraceTypeQuery.TRACE_TYPE_QUERY1, True, [start, *without], unreal.DrawDebugTrace.NONE, True)
        if not h: return None
        t = h.to_tuple(); return (round((t[4] - at).length(), 1), t[9].get_name() if t[9] else None)
    V = unreal.Vector; down, up = far(p, V(0, 0, -1)), far(p, V(0, 0, 1)); room = {'below the start': down, 'above the start': up}
    if down:
        floor = p.z - down[0]; room['floor at'] = round(floor, 1)
        def side(way, across, without=()):           # the free stretches of one side: (width, height they are free to)
            n = []
            for s in range(-400, 401, 5):
                free = 0
                for h in range(5, 296, 10):
                    hit = far(V(p.x + across.x * s, p.y + across.y * s, floor + h), way, without)
                    if hit and hit[0] < 1000: break
                    free = h + 5
                n.append(free)
            return n
        sides = {'+x': (V(1, 0, 0), V(0, 1, 0)), '-x': (V(-1, 0, 0), V(0, 1, 0)), '+y': (V(0, 1, 0), V(1, 0, 0)), '-y': (V(0, -1, 0), V(1, 0, 0))}
        at = V(p.x, p.y, floor + 250); room['walls, from the start at 2.5 m'] = {k: far(at, w[0]) for k, w in sides.items()}
        named = lambda a: (a.get_actor_label() + ' ' + a.get_name()).lower()      # a model may name the object and leave its label
        leaves = [a for a in everyone if any(w in named(a) for w in ('door', 'porte')) and not any(w in named(a) for w in ('wall', 'mur', 'frame', 'cadre', 'lintel', 'linteau'))]
        room['leaves'] = [a.get_actor_label() for a in leaves]; room['ways out'] = {}
        for name, skip in (('as it is', ()), ('with the door taken away', leaves)):
            if name != 'as it is' and not leaves: continue
            room['ways out'][name] = {}
            for k, (way, across) in sides.items():
                w = room['walls, from the start at 2.5 m']; lo, hi = ('-y', '+y') if 'x' in k else ('-x', '+x'); best = None; run = []
                a0, a1 = -(w[lo][0] if w[lo] else 400), (w[hi][0] if w[hi] else 400)      # only between the two walls beside this one
                for s, free in list(zip(range(-400, 401, 5), side(way, across, skip))) + [(999, 0)]:
                    if free >= 100 and a0 < s < a1: run.append(free)
                    else:
                        if run and (best is None or len(run) * 5 > best[0]): best = (len(run) * 5, min(run))
                        run = []
                room['ways out'][name][k] = best
    out['room'] = room
result = out
'''
SUN = '''
e = unreal.get_editor_subsystem(unreal.EditorActorSubsystem)                # an empty level has no lamp: two of ours for our picture, taken away after it
for yaw, pitch, power in ((70, -50, 3.0), (20, -20, 1.2)):
    a = e.spawn_actor_from_class(unreal.DirectionalLight, unreal.Vector(0, 0, 2000), unreal.Rotator(roll=0, pitch=pitch, yaw=yaw)); a.set_actor_label('lol-look')
    c = a.get_component_by_class(unreal.DirectionalLightComponent); c.set_mobility(unreal.ComponentMobility.MOVABLE); c.set_intensity(power)
'''
SUN_OFF = "e = unreal.get_editor_subsystem(unreal.EditorActorSubsystem)\nfor a in e.get_all_level_actors():\n    if a.get_actor_label() == 'lol-look': e.destroy_actor(a)\n"
SHOT = "unreal.AutomationLibrary.take_high_res_screenshot(1280, 720, %r)\nresult = True\n"


HELP = HERE.parents[3] / "shell/renderer/index.html"
RULE = "[/Script/ModelContextProtocol.ModelContextProtocolProjectSettings]\nInstructions=\"%s\"\n"


def words():
    return html.unescape(re.search(r'id="unreal-words"[^>]*>([^<]+)<', HELP.read_text(encoding="utf-8")).group(1)).strip()


def project(work):
    return work / "unreal/LolTry"


def send(work, code, timeout=300):
    ask, back = project(work) / "ask.py", project(work) / "ask.py.json"
    back.unlink(missing_ok=True)
    tmp = ask.with_name("ask.new")
    tmp.write_text(code, encoding="utf-8")
    tmp.replace(ask)
    t0 = time.time()
    while not back.exists():
        if time.time() - t0 > timeout:
            raise RuntimeError("the editor did not answer in %d s" % timeout)
        time.sleep(0.1)
    time.sleep(0.05)
    a = json.loads(back.read_text(encoding="utf-8"))
    if not a["ok"]:
        raise RuntimeError(a["error"][-1500:])
    return a["result"]


def look(work, folder, turn):
    (folder / ("look-%s.json" % turn)).write_text(json.dumps(send(work, LOOK), indent=1), encoding="utf-8")
    if os.environ.get("NULLRHI"):
        return
    shot, dark = folder / ("ours-%s.png" % turn), folder.name.split("-")[0] in ("w7", "w10")
    if dark:
        send(work, SUN)
    send(work, SHOT % str(shot))
    t0 = time.time()
    while not shot.exists() and time.time() - t0 < 60:
        time.sleep(0.5)
    if dark:
        send(work, SUN_OFF)


def open_editor(work):
    own, p = work / "unreal", project(work)
    for d in ("home/AppData/Local", "home/AppData/Roaming", "home/Documents", "home/Desktop", "temp"):
        (own / d).mkdir(parents=True, exist_ok=True)
    if not p.exists():
        shutil.copytree(ENGINE / "Templates/TP_BlankBP/Config", p / "Config", ignore=shutil.ignore_patterns("TemplateDefs.ini"))
        (p / "LolTry.uproject").write_text(json.dumps({"FileVersion": 3, "EngineAssociation": "5.9", "Plugins": [{"Name": "PythonScriptPlugin", "Enabled": True}]}), encoding="utf-8")
    (p / "Content/Python").mkdir(parents=True, exist_ok=True)
    (p / "Content/Python/init_unreal.py").write_text(DOOR, encoding="utf-8")
    game = p / "Config/DefaultGame.ini"
    plain = re.sub(r"\n?\[/Script/ModelContextProtocol\.[^\[]*", "\n", game.read_text(encoding="utf-8")) if game.exists() else ""
    game.write_text(plain.rstrip("\n") + "\n\n" + (RULE % words().replace('"', '\\"') if os.environ.get("WORDS") else ""), encoding="utf-8")
    env = {**os.environ, "USERPROFILE": str(own / "home"), "HOME": str(own / "home"), "TEMP": str(own / "temp"), "TMP": str(own / "temp"),
           "APPDATA": str(own / "home/AppData/Roaming"), "LOCALAPPDATA": str(own / "home/AppData/Local")}
    for k in ("KEY", "ELECTRON_RUN_AS_NODE"):
        env.pop(k, None)
    t0 = time.time()
    ed = subprocess.Popen([str(ENGINE / "Engine/Binaries/Win64/UnrealEditor.exe"), str(p / "LolTry.uproject"), "-RenderOffScreen", "-nosplash", "-unattended", "-NoSound", "-ResX=1600", "-ResY=900",
                           "-ModelContextProtocolStartServer", "-ModelContextProtocolPort=%d" % PORT, *(["-nullrhi"] if os.environ.get("NULLRHI") else [])], cwd=own, env=env, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
    print("Unreal Editor %d starting" % ed.pid, flush=True)
    while True:
        if ed.poll() is not None:
            sys.exit("the editor stopped (%s); its log: %s" % (ed.returncode, p / "Saved/Logs/LolTry.log"))
        try:
            print("open in %.0f s: %s" % (time.time() - t0, send(work, "result = unreal.SystemLibrary.get_engine_version()", 5)), flush=True)
            return ed
        except RuntimeError:
            if time.time() - t0 > 1200:
                ed.terminate()
                sys.exit("the editor was not ready after 20 minutes")


def lane(which):
    """A farm shared with other tests: a command of yours before and after each request (TAKE, FREE in the environment)."""
    if os.environ.get(which):
        subprocess.run([shutil.which("bash"), "-c", os.environ[which]], check=which == "TAKE")


def before(work, d):
    """A new level for this try, as its request wants it, read once before anything is asked."""
    name = d.name.split("-")[0]
    d.mkdir(parents=True)
    print("==", d.name, send(work, SEED[name] % d.name.replace("-", "_")), "actors", flush=True)
    time.sleep(3)
    look(work, d, "before")
    if not json.loads((d / "look-before.json").read_text(encoding="utf-8"))["level"].endswith("." + d.name.replace("-", "_")):
        sys.exit("not in its own level (one of that name was there already?): " + d.name)


def task(work, d, port=PORT, steps=40, seconds=600):
    (d / "task.json").write_text(json.dumps({"server": "http://127.0.0.1:%d/mcp" % port, "ask": ASK[d.name.split("-")[0]], "steps": steps, "seconds": seconds, "max": 32768,
                                             "between": [sys.executable, str(Path(__file__).resolve()), "look", str(work), str(d)]}, ensure_ascii=False), encoding="utf-8")


def main():
    if sys.argv[1] == "look":
        return look(Path(sys.argv[2]), Path(sys.argv[3]), sys.argv[4])
    work = Path(sys.argv[1]).resolve()
    jobs = [(m.group(1), int(m.group(2) or 1)) for m in (re.fullmatch(r"(w\d+)(?:x(\d+))?", x) for x in (sys.argv[2] if len(sys.argv) > 2 else "w7,w8,w9").split(","))]
    gate = sys.argv[3] if len(sys.argv) > 3 else "http://10.10.16.84:4000/v1"
    ed = open_editor(work)
    try:
        for name, times in jobs:
            for _ in range(times):
                if time.strftime("%H%M") >= os.environ.get("UNTIL", "9999"):      # no new try from this hour on (UNTIL=0540)
                    break
                n = 1
                while (work / ("%s-%d" % (name, n))).exists():
                    n += 1
                d = work / ("%s-%d" % (name, n))
                before(work, d)
                task(work, d, steps=int(os.environ.get("STEPS", 40)), seconds=int(os.environ.get("SECONDS", 600)))
                lane("TAKE")
                subprocess.run(["node", str(HERE.parent / "mcp_stdio_check.mjs"), str(d / "task.json"), str(d), gate], stdout=open(d / "log.txt", "w", encoding="utf-8"))
                lane("FREE")
                if ed.poll() is not None:
                    sys.exit("the editor stopped during " + d.name)
                rec = json.loads((d / "run.json").read_text(encoding="utf-8"))
                print(json.dumps({"run": d.name, "seconds": rec["seconds"], "calls": len(rec["calls"]), "refused": sum(c["bad"] for c in rec["calls"]), "error": rec.get("error", "")}), flush=True)
    finally:
        ed.terminate()
        ed.wait(60)
        print("Unreal Editor %d closed" % ed.pid, flush=True)


if __name__ == "__main__":
    main()
