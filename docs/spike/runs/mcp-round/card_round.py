"""The requests that need the graphics card (w1 to w6, w7 and w8 of requests.md: Blender, Twinmotion, Unreal), asked of two or three models, turn by turn.

    <the venv that has blender-mcp>/python card_round.py <work folder> check [model …]      opens no program: says what is missing
    <the venv that has blender-mcp>/python card_round.py <work folder> run   [model …]      KEY=<the farms' key>

A model is NAME=<address>/v1[=<its id there, `assistant` when it is not said>]; without one: Qwen4 and Muse on the two Sparks. A model served elsewhere, such as
Mistral 5 Nano:   Nano=http://<host>:<port>/v1=<id>   (KEY_NANO in the environment when its key is another one).
In the environment: TRIES (3). STEPS (200) and SECONDS (1200) end a try; the night before had 40 and 600, and a room of Muse took 745 s without one picture. APPS (blender,unreal,twinmotion). UNTIL=0600: nothing new from that hour on. LANES=<folder of lock.sh>: the lanes of a
shared farm (LANE_QWEN4, LANE_MUSE: their names; spark and spark2 when they are not said). A lane that somebody holds for more than 25 minutes ends the round: run it again.

To stop: make a file called `stop` in the work folder. In two seconds this closes the program that is open and what it started, and ends. Run it again
without that file and it goes on from the next part: a part is one program, one model, one try of each of its requests; `parts.json` holds what is done.
Two models follow each other on the same program, and which goes first changes. What came out: facts.txt in the work folder (windows_judge.py), then the pictures.
The scene of Twinmotion has a ground since 2027-01-01, in the evening: its w5 is not to be compared with the night's before.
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
import urllib.request
from pathlib import Path

HERE = Path(__file__).resolve().parent
PARTS = {"blender": ("blender.py", "w1,w2,w3", 19877), "unreal": ("unreal.py", "w7,w8", 18000), "twinmotion": ("twinmotion.py", "w4,w5,w6", 18100)}
SPARKS = ["Qwen4=http://10.10.16.84:4000/v1", "Muse=http://10.10.16.218:4000/v1"]
ROOM = 24      # GB of the card free before a part; nobody has measured what the three programs take, this is a guess on the safe side


def models(a):
    out = []
    for x in a or SPARKS:
        name, address, *more = x.split("=")
        out.append({"name": name, "gate": address.rstrip("/"), "id": more[0] if more else "assistant", "key": os.environ.get("KEY_" + name.upper(), os.environ.get("KEY", "")),
                    "lane": os.environ.get("LANE_" + name.upper(), {"Qwen4": "spark", "Muse": "spark2"}.get(name, ""))})
    return out


def card():
    """GB free on the card that has most, or -1."""
    r = subprocess.run(["nvidia-smi", "--query-gpu=memory.free", "--format=csv,noheader,nounits"], capture_output=True, text=True)
    return max([int(x) / 1024 for x in r.stdout.split() if x.isdigit()] or [-1])


def short(p):
    """Windows' short name of a folder: Twinmotion's cache wants a path under 120 characters."""
    b = ctypes.create_unicode_buffer(500)
    return b.value if ctypes.windll.kernel32.GetShortPathNameW(str(p), b, 500) else str(p)


def check(work, who, apps):
    """What is missing, in words."""
    bad = []
    if not shutil.which("node"):
        bad.append("node is not in the PATH")
    if "blender" in apps:
        import blender
        if not Path(blender.BLENDER).exists():
            bad.append("no Blender at %s (BLENDER_PATH)" % blender.BLENDER)
        if not Path(sys.executable).with_name("blender-mcp.exe").exists():
            bad.append("this Python has no blender-mcp beside it: use the venv of docs/spike/blender/README.md")
        if not list(Path(os.environ["APPDATA"]).glob("Blender Foundation/Blender/5.*/extensions/*/mcp")):
            bad.append("the MCP extension is not installed in Blender")
    if "unreal" in apps:
        import unreal
        if not (unreal.ENGINE / "Engine/Binaries/Win64/UnrealEditor.exe").exists():
            bad.append("no Unreal Editor at %s (UE_PATH)" % unreal.ENGINE)
        if "call_tool" not in unreal.words():
            bad.append("the words for the editor are not in the client's help")
    if "twinmotion" in apps:
        import twinmotion
        if not twinmotion.EXE.exists():
            bad.append("no Twinmotion at %s (TM_PATH)" % twinmotion.EXE)
        if len(short(work)) > 100:
            bad.append("the work folder's short name has %d characters, over 100: Twinmotion's cache does not take it" % len(short(work)))
    for a in apps:
        with socket.socket() as s:
            if not s.connect_ex(("127.0.0.1", PARTS[a][2])):
                bad.append("port %d is taken: a program of another run is still open?" % PARTS[a][2])
    for m in who:
        try:
            r = urllib.request.urlopen(urllib.request.Request(m["gate"] + "/models", headers={"authorization": "Bearer " + m["key"]}), timeout=10)
            ids = [x["id"] for x in json.loads(r.read())["data"]]
            if m["id"] not in ids:
                bad.append("%s: no model called %s there, but %s" % (m["name"], m["id"], ", ".join(ids[:8])))
        except (OSError, ValueError, KeyError) as e:
            bad.append("%s does not answer at %s: %s" % (m["name"], m["gate"], e))
    if card() < ROOM:
        bad.append("the card has %.0f GB free, under %d" % (card(), ROOM))
    return bad


def say(*a):
    print(time.strftime("%H:%M:%S"), *a, flush=True)


def part(work, app, m, log):
    """One program, one model, one try of each request. True when it came to its end."""
    script, jobs, _port = PARTS[app]
    env = {**os.environ, "KEY": m["key"], "MODEL": m["id"], "WORDS": "1", "STEPS": os.environ.get("STEPS", "200"), "SECONDS": os.environ.get("SECONDS", "1200"), "PYTHONDONTWRITEBYTECODE": "1", "PYTHONIOENCODING": "utf-8"}
    for k in ("NULLRHI", "UNTIL"):       # the hour is looked at here: the scripts take it for one of the same day
        env.pop(k, None)
    if os.environ.get("LANES") and m["lane"]:
        lock = (Path(os.environ["LANES"]) / "lock.sh").as_posix()
        env.update(TAKE='bash "%s" take %s card-round 1500' % (lock, m["lane"]), FREE='bash "%s" free %s card-round' % (lock, m["lane"]))
    p = subprocess.Popen([sys.executable, str(HERE / script), short(work), jobs, m["gate"]], env=env, stdout=log, stderr=subprocess.STDOUT)
    while p.poll() is None:
        if (work / "stop").exists():
            subprocess.run(["taskkill", "/PID", str(p.pid), "/T", "/F"], capture_output=True)      # the program it opened is its child, so are node and its server
            p.wait(30)
            if env.get("FREE"):
                subprocess.run([shutil.which("bash"), "-c", env["FREE"]], capture_output=True)
            say("stopped:", app, "is closed")
            return False
        time.sleep(2)
    return p.returncode == 0


def main():
    work, what, who = Path(sys.argv[1]).resolve(), sys.argv[2], models(sys.argv[3:])
    apps = os.environ.get("APPS", "blender,unreal,twinmotion").split(",")
    work.mkdir(parents=True, exist_ok=True)
    bad = check(work, who, apps)
    print("\n".join("MISSING: " + b for b in bad) or "all is there: %.0f GB of the card free; models: %s" % (card(), ", ".join("%s (%s)" % (m["name"], m["id"]) for m in who)), flush=True)
    if what != "run" or bad:
        return sys.exit(1 if bad else 0)
    file = work / "parts.json"
    done = json.loads(file.read_text(encoding="utf-8")) if file.exists() else {}
    runs = lambda: {d.name for d in work.iterdir() if re.fullmatch(r"w\d+-\d+", d.name)}
    for n in range(1, int(os.environ.get("TRIES", "3")) + 1):
        for i, app in enumerate(apps):
            for m in (who if (n + i) % 2 else who[::-1]):
                name = "%s %s %d" % (app, m["name"], n)
                if name in done:
                    continue
                if (work / "stop").exists() or "0000" <= os.environ.get("UNTIL", "9999") <= time.strftime("%H%M") < "1200":
                    return say("stopped before", name)
                if card() < ROOM:
                    return say("the card has %.0f GB free, under %d: stopped before" % (card(), ROOM), name)
                was, t0 = runs(), time.time()
                say(name)
                with open(work / "log.txt", "a", encoding="utf-8") as log:
                    good = part(work, app, m, log)
                new = sorted(runs() - was)
                if not good:
                    for d in new:                       # not counted: kept beside, under another name
                        (work / d).rename(work / ("cut-%s-%d" % (d, int(time.time()))))
                    return say("not finished, not counted:", name, "; see log.txt")
                done[name] = {"runs": new, "seconds": round(time.time() - t0)}
                file.write_text(json.dumps(done, indent=1), encoding="utf-8")
                say(name, "done in", done[name]["seconds"], "s:", *new)
    import windows_judge
    with open(work / "facts.txt", "w", encoding="utf-8") as f:
        for name, x in done.items():
            for d in x["runs"]:
                farm = json.loads((work / d / "run.json").read_text(encoding="utf-8")).get("farm")
                f.write("== %s: %s%s\n%s\n" % (name, d, "  THE FARM DID NOT ANSWER: not the model's miss" if farm else "", json.dumps(windows_judge.judge(work / d), ensure_ascii=False, indent=1)))
    say("all done:", work / "facts.txt")


if __name__ == "__main__":
    main()
