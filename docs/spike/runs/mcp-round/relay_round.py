"""Three requests to the Unreal Editor (w7, w9, w10: none needs a picture), two models, with and without the relay that puts a tool's name right
(unreal_relay.mjs). Three rounds of twelve tries, one of each kind in a round. No graphics card: the editor is opened with -nullrhi.

    python relay_round.py run <work folder> [1,2,3]        KEY=<the farms' key>     the tries of these rounds that are not done yet
    python relay_round.py table <work folder>              the verdicts, the calls, the refusals, the seconds
    python relay_round.py order                            the order, fixed beforehand

QWEN and MUSE in the environment: the addresses of the two farms (.../v1). WORDS and NULLRHI are set here: both ways get the words of the client's help.
The two ways of one request to one model are next to each other in that model's order, and which goes first changes, so a slow hour falls on both. Nothing the model can read says
which way it is: the level is called after the request and the try. An editor for each try, in a project with no level of the tries before.
UNTIL=2145: no new try from that hour on. LANES=<folder of lock.sh and mem.sh>: the lanes of a computer that is shared; a try cut by `whole-harness` is set
aside (cut-...), said, and made again. So is a try in which the farm did not answer (farm-...).
"""
import ctypes
import json
import os
import shutil
import subprocess
import sys
import time
import urllib.request
from pathlib import Path

os.environ.update(WORDS="1", NULLRHI="1")
import unreal
import windows_judge

HERE = Path(__file__).resolve().parent
FARM = {"Qwen4": os.environ.get("QWEN", "http://10.10.16.84:4000/v1"), "Muse": os.environ.get("MUSE", "http://10.10.16.218:4000/v1")}
LANE = {"Qwen4": "sparkc", "Muse": "spark2b"}      # one request at a time in each; somebody else's may be beside it
PEOPLE, PAUSE = 4, 180      # above so many clients on Qwen4's farm its lane is given back; Muse's is left alone so long after each try: others wait for it
RELAY, STEPS, SECONDS = unreal.PORT + 1, 200, 900      # Open WebUI gives a model 1,024 steps; the seconds of a try end it here


def order():
    """(round, try, model, way), the same each time."""
    out, seen = [], {}
    for r in (1, 2, 3):
        pairs = [("Qwen4", "w7"), ("Muse", "w9"), ("Qwen4", "w10"), ("Muse", "w7"), ("Qwen4", "w9"), ("Muse", "w10")]
        for i, (model, w) in enumerate(pairs[2 * (r - 1):] + pairs[:2 * (r - 1)]):
            at = pairs.index((model, w))
            for way in (("plain", "relay") if (r + at) % 2 else ("relay", "plain")):
                seen[w] = seen.get(w, 0) + 1
                out.append((r, "%s-%d" % (w, seen[w]), model, way))
    return out


def lanes(*a):
    return subprocess.run([shutil.which("bash"), (Path(os.environ["LANES"]) / "lock.sh").as_posix(), *a], capture_output=True, text=True).returncode == 0


def held():
    return bool(os.environ.get("LANES")) and (Path(os.environ["LANES"]) / "locks/whole-harness").exists()


def say(*a):
    print(time.strftime("%H:%M:%S"), *a, flush=True)


def memory():
    """GB that Windows can still promise: what `mem.sh` reads, without a PowerShell each time."""
    b = (ctypes.c_ulonglong * 8)(64)                                    # MEMORYSTATUSEX: its length and the load in the first eight bytes, then seven sizes
    return b[4] / 2**30 if ctypes.windll.kernel32.GlobalMemoryStatusEx(b) else 99


def window():
    """A window's lane and the memory: gives what frees it, or None when there is no place now. An editor without a card is a light program (2.7 GB, half a core)."""
    if not os.environ.get("LANES"):
        return lambda: None
    if held() or memory() < 40 or not lanes("take", "window3", "apps-models", "0"):
        return None
    back = lambda: lanes("free", "window3", "apps-models")
    if held() or subprocess.run([shutil.which("bash"), (Path(os.environ["LANES"]) / "mem.sh").as_posix(), "40"], capture_output=True).returncode:
        back()
        return None
    return back


def one(work, name, model, way):
    """One try. What came of it: done, cut (somebody needed the computer), farm (it did not answer)."""
    d = work / name
    for f in (unreal.project(work) / "Content").glob("w*.umap"):
        f.unlink()
    ed = unreal.open_editor(work)
    relay = None
    try:
        unreal.before(work, d)
        unreal.task(work, d, RELAY if way == "relay" else unreal.PORT, STEPS, SECONDS)
        if way == "relay":
            relay = subprocess.Popen(["node", str(HERE / "unreal_relay.mjs"), str(RELAY), str(unreal.PORT)], stdout=open(d / "relay.log", "w", encoding="utf-8"), stderr=subprocess.STDOUT)
            time.sleep(1)
        t0 = time.time()
        p = subprocess.Popen(["node", str(HERE.parent / "mcp_stdio_check.mjs"), str(d / "task.json"), str(d), FARM[model]], stdout=open(d / "log.txt", "w", encoding="utf-8"))
        low = 0
        while p.poll() is None:
            low = low + 1 if os.environ.get("LANES") and memory() < 14 else 0
            if held() or low > 4 or ed.poll() is not None:              # under 14 GB for ten seconds: another program needs the memory
                say("whole-harness is held" if held() else "the editor stopped" if ed.poll() is not None else "under 14 GB of memory", "during", name)
                p.terminate()
                p.wait(20)
                if ed.poll() is None:
                    return "cut"
                (d / "run.json").write_text(json.dumps({"calls": [], "seconds": round(time.time() - t0), "error": "the editor stopped (the calls are in log.txt)", "waits": [], "tokens": {"out": 0}}), encoding="utf-8")
                return "done"                    # a try that stops the editor is a try, and not a good one
            time.sleep(2)
    finally:
        if ed.poll() is None:
            say("this editor:", subprocess.run(["powershell", "-NoProfile", "-Command", "$p = Get-Process -Id %d; '{0:n1} GB of memory at most, {1:n0} s of processor in {2:n0} s' -f ($p.PeakPagedMemorySize64/1GB), $p.CPU, ((Get-Date) - $p.StartTime).TotalSeconds" % ed.pid],
                                                capture_output=True, text=True).stdout.strip())
        for x in (relay, ed):
            if x and x.poll() is None:
                x.terminate()
                x.wait(60)
    rec = json.loads((d / "run.json").read_text(encoding="utf-8"))
    return "farm" if rec.get("farm") else "done"


def people():
    """How many clients Qwen4's farm sees (this one field is read); 99 when it does not say."""
    try:
        return int(json.loads(urllib.request.urlopen(FARM["Qwen4"].split("//")[1].split(":")[0].join(("http://", ":41997/lol/self")), timeout=5).read())["usage"]["clients"])
    except (OSError, ValueError, KeyError, TypeError):
        return 99


def run(work, rounds):
    """Each model's tries in their order. Qwen4 first, in whole pairs; from its fourth pair on, one try of Muse between two pairs."""
    log = work / "order.json"
    done = json.loads(log.read_text(encoding="utf-8")) if log.exists() else {}
    until, shared = os.environ.get("UNTIL", "9999"), bool(os.environ.get("LANES"))
    tries = [x for x in order() if x[0] in rounds]
    mine, told, away, left, last, lost = False, 0, 0, 0, "", 0
    try:
        while True:
            q, m = ([x for x in tries if x[2] == model and x[1] not in done] for model in FARM)
            if not q and not m:
                return say("all done")
            if time.strftime("%H%M") >= until:
                return say("no new try from this hour on; left:", *[x[1] for x in q + m])
            go = None
            if not held():
                half = len(q) % 2                                       # a pair is begun: its other half first
                short = until < "2400" and len(q) * 5 > (int(until[:2]) - time.localtime().tm_hour) * 60 + int(until[2:]) - time.localtime().tm_min
                muse = m and time.time() - left > PAUSE
                turn = muse and not (q and (half or len(q) > 12 or last != "Qwen4" or short))
                if turn and (not shared or lanes("take", LANE["Muse"], "apps-models", "0")):
                    go = m[0]
                if not go and q and time.time() > away:                 # Muse's lane held by somebody else: Qwen4 goes on
                    mine = mine or not shared or lanes("take", LANE["Qwen4"], "apps-models", "0")
                    n = people() if mine and shared else 0
                    if n > PEOPLE:
                        lanes("free", LANE["Qwen4"], "apps-models")
                        mine, away = False, time.time() + 600
                        say(n, "clients on Qwen4's farm: its lane is given back, looked at again in ten minutes")
                    elif mine:
                        go = q[0]
                if not go and muse and not turn and (not shared or lanes("take", LANE["Muse"], "apps-models", "0")):
                    go = m[0]
            back = go and window()
            if not back:
                if go and go[2] == "Muse" and shared:
                    lanes("free", LANE["Muse"], "apps-models")
                if time.time() - told > 300:
                    say("waiting:", "whole-harness" if held() else "a window's lane, or memory" if go else "a farm's lane")
                    told = time.time()
                time.sleep(2)
                continue
            r, name, model, way = go
            at = time.strftime("%H:%M:%S")
            say(name, model, way)
            try:
                came = one(work, name, model, way)
            finally:
                back()
                if model == "Muse" and shared:
                    lanes("free", LANE["Muse"], "apps-models")
                    left = time.time()
            if came != "done":
                n = 1
                while (work / ("%s-%s-%d" % (came, name, n))).exists():
                    n += 1
                (work / name).rename(work / ("%s-%s-%d" % (came, name, n)))
                say(name, "not counted, made again:", came)
                lost += came == "farm"
                if lost > 5:
                    return say("a farm did not answer six times: stopped")
                continue
            last = model
            done[name] = {"round": r, "model": model, "way": way, "at": at}
            log.write_text(json.dumps(done, indent=1), encoding="utf-8")
            j = windows_judge.judge(work / name)
            say(name, "GOOD" if j.get("good") else "not good", j.get("fails"), j["seconds"], "s", j["calls"], "calls", j["refused"], "refused", j.get("stopped", ""))
    finally:
        if mine and shared:
            lanes("free", LANE["Qwen4"], "apps-models")


def table(work):
    done = json.loads((work / "order.json").read_text(encoding="utf-8"))
    rows = {}
    for name, x in done.items():
        d = work / name
        j, rec = windows_judge.judge(d), json.loads((d / "run.json").read_text(encoding="utf-8"))
        said = subprocess.run(["node", str(HERE / "unreal_relay.mjs"), "--count", str(d)], capture_output=True, text=True, encoding="utf-8").stdout.splitlines()[0]
        c = json.loads(said[said.index("{"):])
        rows[name] = {**x, "good": bool(j.get("good")), "fails": j.get("fails"), "seconds": j["seconds"], "answered": rec.get("answer") is not None, "steps": len(rec["waits"]), "model's seconds": round(sum(rec["waits"])),
                      "tokens": rec["tokens"]["out"], **c, "put right by the relay": sum(1 for l in open(d / "relay.log", encoding="utf-8") if l.startswith("{")) if (d / "relay.log").exists() else 0}
    for name, x in rows.items():
        print(json.dumps({"try": name, **x}, ensure_ascii=False))
    print()
    mid = lambda v: sorted(v)[len(v) // 2] if len(v) % 2 else sum(sorted(v)[len(v) // 2 - 1:len(v) // 2 + 1]) / 2
    for model in FARM:
        for way in ("plain", "relay"):
            for w in ("w7", "w9", "w10", ""):
                g = [x for n, x in rows.items() if x["model"] == model and x["way"] == way and n.startswith(w + "-" if w else "w")]
                if g:
                    print("%-6s %-6s %-4s good %d of %d, answered %d; a try, middle: %s" % (model, way, w or "all", sum(x["good"] for x in g), len(g), sum(x["answered"] for x in g),
                          ", ".join("%s %g" % (k, mid([x[k] for x in g])) for k in ("seconds", "calls", "refused", "name", "arguments", "python", "picture", "put right by the relay"))))


if __name__ == "__main__":
    if sys.argv[1] == "order":
        for x in order():
            print(*x)
    elif sys.argv[1] == "table":
        table(Path(sys.argv[2]).resolve())
    else:
        run(Path(sys.argv[2]).resolve(), [int(x) for x in (sys.argv[3] if len(sys.argv) > 3 else "1,2,3").split(",")])
