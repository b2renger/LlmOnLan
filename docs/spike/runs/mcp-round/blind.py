"""blind.py <work folder of card_round.py> <out folder> <first try> <last try> <prefix>   (a Python with Pillow)

The tries w1 to w8 of these numbers under random codes, to judge them without knowing whose they are: facts-<prefix>.jsonl has what the program and the answer
say, without model, seconds or calls; the pictures are in sheets, one a try. key-<prefix>.json says which is which: open it when the verdicts are written."""
import json, random, re, sys
from pathlib import Path
from PIL import Image, ImageDraw
sys.path.insert(0, str(Path(__file__).resolve().parent)); import windows_judge as J
work, out = Path(sys.argv[1]), Path(sys.argv[2]); a, b, pre = int(sys.argv[3]), int(sys.argv[4]), sys.argv[5]; out.mkdir(parents=True, exist_ok=True); key = {}; rows = []
for w in range(1, 9):
    ds = [work / ("w%d-%d" % (w, n)) for n in range(a, b + 1)]; ds = [d for d in ds if (d / "run.json").exists()]; random.shuffle(ds)
    for i, d in enumerate(ds):
        code = "%sw%d-%s" % (pre, w, "abcdefgh"[i]); key[code] = d.name; r = json.loads((d / "run.json").read_text(encoding="utf-8"))
        f = J.judge(d); [f.pop(k, None) for k in ("seconds", "calls", "refused")]
        said = [x["said"] for x in r.get("answers", [])] or [r.get("answer") or ""]
        shown = {t: [int(c.get("at", 0)) for c in r["calls"] if c["turn"] == t and "[a picture, shown below]" in c["said"]] for t in (0, 1)}
        rows.append({"code": code, "farm": r.get("farm"), "facts": f, "said": said, "pictures given by turn": {t: len(v) for t, v in shown.items()}})
        pics = sorted([p for p in d.glob("*.png")], key=lambda p: (0 if "before" in p.name else 1 if p.name.startswith("seen") else 2, int(re.search(r"(\d+)", p.stem).group(1)) if re.search(r"(\d+)", p.stem) else 0))
        if len(pics) > 9: pics = pics[:1] + pics[-8:]
        W, H = 620, 380; n = len(pics); c = 3; sheet = Image.new("RGB", (W * min(c, n or 1), (H + 22) * ((n + c - 1) // c or 1)), "white"); dr = ImageDraw.Draw(sheet)
        for j, p in enumerate(pics):
            im = Image.open(p).convert("RGB"); im.thumbnail((W - 6, H)); x, y = (j % c) * W, (j // c) * (H + 22); sheet.paste(im, (x, y + 20)); dr.text((x + 4, y + 4), p.stem, fill="black")
        sheet.save(out / (code + ".jpg"), quality=82)
(out / ("key-%s.json" % pre)).write_text(json.dumps(key)); (out / ("facts-%s.jsonl" % pre)).write_text("\n".join(json.dumps(r, ensure_ascii=False) for r in rows), encoding="utf-8"); print(len(rows), "tries")
