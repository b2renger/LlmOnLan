"""Nine tries of Unreal with Nano, as it ships: relay_round's own `one` and judge, one model, one way.    python nano_round.py <work folder>"""
import json, os, sys, time
from pathlib import Path
sys.path.insert(0, os.environ["ROUND"])
import relay_round as r
r.FARM = {"Nano": os.environ.get("GATE", "http://10.10.16.218:4000/v1")}
work = Path(sys.argv[1]).resolve(); work.mkdir(parents=True, exist_ok=True); log = work / "order.json"
done = json.loads(log.read_text(encoding="utf-8")) if log.exists() else {}
todo = os.environ["TRIES"].split(",") if os.environ.get("TRIES") else ["%s-%d" % (w, n) for n in (1, 2, 3) for w in ("w7", "w9", "w10")]; lost = 0; told = 0
while True:
    left = [x for x in todo if x not in done]
    if not left: r.say("all done"); break
    if os.environ["UNTIL"] <= time.strftime("%H%M") < "1200": r.say("no new try from this hour on; left:", *left); break
    back = r.window()
    if not back:
        if time.time() - told > 300: r.say("waiting: whole-harness, a window's lane, or memory"); told = time.time()
        time.sleep(2); continue
    name = left[0]; at = time.strftime("%H:%M:%S"); r.say(name)
    try: came = r.one(work, name, "Nano", "plain")
    finally: back()
    if came != "done":
        n = 1
        while (work / ("%s-%s-%d" % (came, name, n))).exists(): n += 1
        (work / name).rename(work / ("%s-%s-%d" % (came, name, n))); r.say(name, "not counted, made again:", came); lost += 1
        if lost > 5: r.say("six tries lost: stopped"); sys.exit(1)
        continue
    done[name] = {"round": int(name[-1]), "model": "Nano", "way": "plain", "at": at}; log.write_text(json.dumps(done, indent=1), encoding="utf-8")
    j = r.windows_judge.judge(work / name); r.say(name, "GOOD" if j.get("good") else "not good", j.get("fails"), j["seconds"], "s", j["calls"], "calls", j["refused"], "refused", j.get("stopped", ""))
if done: r.table(work)
