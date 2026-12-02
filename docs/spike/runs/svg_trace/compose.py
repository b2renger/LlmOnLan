# SVG_TRACE_PLAN step 0: one sheet per picture, the original (as the model saw it: padded to a square on grey) beside
# its SVG drawn by render.sh, with the numbers under them; a JPEG small enough for the repository.
#   python compose.py <pictures folder> <run folder (results.jsonl, <name>.png)> <out folder>
import json
import sys
from pathlib import Path

from PIL import Image, ImageDraw, ImageFont, ImageOps

PICS, RUN, OUT = Path(sys.argv[1]), Path(sys.argv[2]), Path(sys.argv[3])
OUT.mkdir(parents=True, exist_ok=True)
F = ImageFont.truetype("/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf", 20)
B = ImageFont.truetype("/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf", 22)
S = 640
for line in (RUN / "results.jsonl").read_text(encoding="utf-8").splitlines():
    r = json.loads(line)
    with Image.open(PICS / r["picture"]) as im:
        im = ImageOps.exif_transpose(im)
        if im.mode in ("RGBA", "LA", "PA"):
            bg = Image.new("RGB", im.size, "white"); bg.paste(im.convert("RGBA"), mask=im.convert("RGBA").getchannel("A")); im = bg
        left = ImageOps.pad(im.convert("RGB"), (S, S), color=(127, 127, 127))
    png = RUN / f"{r['name']}.png"
    right = Image.open(png).convert("RGB").resize((S, S)) if png.exists() else Image.new("RGB", (S, S), (240, 220, 220))
    sheet = Image.new("RGB", (2 * S + 30, S + 110), "white")
    sheet.paste(left, (10, 10)); sheet.paste(right, (S + 20, 10))
    d = ImageDraw.Draw(sheet)
    d.text((10, S + 18), f"{r['picture']}  →  SVG ({r['name']})", font=B, fill=(20, 20, 20))
    ok = "parses" if r["parses"] is True else ("INCOMPLETE" if not r["whole_svg"] else
                                               "did not parse; drawn after closing its open group by hand" if png.exists() else "does not parse")
    d.text((10, S + 52), f"{r['total_s']} s, {r['reply_tokens']} tokens, {r['tok_per_s']} tok/s, first token {r['first_token_s']} s, "
                         f"temperature {r['temperature']}, {r['finish']}, {ok}, {r['svg_elements']} elements, {r['svg_bytes'] // 1024} KB",
           font=F, fill=(60, 60, 60))
    if not png.exists():
        d.text((S + 40, S // 2), "no SVG to draw", font=B, fill=(150, 30, 30))
    sheet.save(OUT / f"{r['name']}.jpg", quality=82)
    print(OUT / f"{r['name']}.jpg")
