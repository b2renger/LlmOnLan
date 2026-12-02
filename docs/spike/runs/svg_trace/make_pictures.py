# SVG_TRACE_PLAN step 0: the test pictures, all drawn for the test (no person, no pupil's work, no real brand), plus
# two of LlmOnLan's own: the app's icon (the logo) and the IDE spike's three.js desk render (an object, in place of a
# photo). The phone photo and the scan are simulated: a drawing warped in perspective on a table, and a page with a
# scanner's tilt, grey and noise. Deterministic (seeded).
#   python make_pictures.py <repo root> <out folder>
import math
import random
import shutil
import sys
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw, ImageFilter, ImageFont

REPO, OUT = Path(sys.argv[1]), Path(sys.argv[2])
OUT.mkdir(parents=True, exist_ok=True)
FONTS = Path("/usr/share/fonts/truetype/dejavu")
rng = random.Random(20261202)
np_rng = np.random.default_rng(20261202)


def font(size, bold=False, italic=False):
    style = ("Bold" if bold else "") + ("Oblique" if italic else "")
    return ImageFont.truetype(str(FONTS / f"DejaVuSans{'-' + style if style else ''}.ttf"), size)


def wobbly(d, pts, width, fill, amp=2.5, steps=12):
    """A hand-drawn line through pts: each segment split and nudged."""
    out = []
    for (x0, y0), (x1, y1) in zip(pts, pts[1:]):
        for i in range(steps):
            t = i / steps
            out.append((x0 + (x1 - x0) * t + rng.uniform(-amp, amp), y0 + (y1 - y0) * t + rng.uniform(-amp, amp)))
    out.append(pts[-1])
    d.line(out, fill=fill, width=width, joint="curve")


def arrow(d, a, b, fill, width=4, head=16):
    d.line([a, b], fill=fill, width=width)
    ang = math.atan2(b[1] - a[1], b[0] - a[0])
    p1 = (b[0] - head * math.cos(ang - 0.4), b[1] - head * math.sin(ang - 0.4))
    p2 = (b[0] - head * math.cos(ang + 0.4), b[1] - head * math.sin(ang + 0.4))
    d.polygon([b, p1, p2], fill=fill)


def centered(d, box, text, f, fill="black"):
    l, t, r, b = d.textbbox((0, 0), text, font=f)
    x0, y0, x1, y1 = box
    d.text(((x0 + x1 - (r - l)) / 2 - l, (y0 + y1 - (b - t)) / 2 - t), text, font=f, fill=fill)


def perspective_coeffs(src, dst):
    """Coefficients for Image.transform(PERSPECTIVE) mapping dst corners back to src corners."""
    m = []
    for (x, y), (u, v) in zip(dst, src):
        m.append([x, y, 1, 0, 0, 0, -u * x, -u * y])
        m.append([0, 0, 0, x, y, 1, -v * x, -v * y])
    return np.linalg.solve(np.array(m, float), np.array(src, float).reshape(8)).tolist()


def noise(img, sigma):
    a = np.asarray(img).astype(np.float32)
    a += np_rng.normal(0, sigma, a.shape)
    return Image.fromarray(np.clip(a, 0, 255).astype(np.uint8))


# 1. A phone photo of a hand drawing (simulated): marker on paper, the sheet tilted on a wooden table, uneven light.
W, H = 1600, 1200
paper = Image.new("RGB", (W, H), (246, 243, 234))
d = ImageDraw.Draw(paper)
ink, green, red, yellow = (35, 40, 60), (40, 120, 50), (190, 50, 40), (230, 170, 20)
wobbly(d, [(80, 1000), (1520, 990)], 6, green)                                        # the ground
wobbly(d, [(450, 1000), (450, 640), (900, 640), (900, 1000)], 7, ink)                  # the house
wobbly(d, [(410, 650), (675, 420), (940, 650), (410, 650)], 7, red)                    # the roof
wobbly(d, [(620, 1000), (620, 830), (720, 830), (720, 1000)], 6, ink)                  # the door
wobbly(d, [(500, 700), (590, 700), (590, 780), (500, 780), (500, 700)], 5, ink)        # a window
wobbly(d, [(545, 700), (545, 780)], 4, ink); wobbly(d, [(500, 740), (590, 740)], 4, ink)
wobbly(d, [(760, 700), (850, 700), (850, 780), (760, 780), (760, 700)], 5, ink)
wobbly(d, [(1200, 1000), (1200, 760)], 10, (110, 70, 30))                             # the tree
crown = [(1200 + 150 * math.cos(a) * (1 + 0.12 * math.sin(5 * a)), 640 + 130 * math.sin(a) * (1 + 0.12 * math.sin(5 * a)))
         for a in np.linspace(0, 2 * math.pi, 40)]
wobbly(d, crown, 7, green, amp=2, steps=3)
sun = [(250 + 80 * math.cos(a), 230 + 80 * math.sin(a)) for a in np.linspace(0, 2 * math.pi, 30)]
wobbly(d, sun, 7, yellow, amp=2, steps=3)
for a in np.linspace(0, 2 * math.pi, 10, endpoint=False):
    wobbly(d, [(250 + 105 * math.cos(a), 230 + 105 * math.sin(a)), (250 + 160 * math.cos(a), 230 + 160 * math.sin(a))], 6, yellow)
d.text((1000, 160), "Ma maison", font=font(80, italic=True), fill=ink)
paper = noise(paper.filter(ImageFilter.GaussianBlur(0.6)), 4)
table = Image.new("RGB", (2000, 1500), (120, 82, 50))
tn = noise(table, 10).filter(ImageFilter.GaussianBlur(1))
tn = Image.fromarray((np.asarray(tn).astype(np.float32) * (0.92 + 0.08 * np.sin(np.arange(1500) / 9.0))[:, None, None]).clip(0, 255).astype(np.uint8))
dst = [(260, 170), (1760, 250), (1690, 1330), (330, 1260)]
src = [(0, 0), (W, 0), (W, H), (0, H)]
warped = paper.transform((2000, 1500), Image.PERSPECTIVE, perspective_coeffs(src, dst), Image.BICUBIC)
mask = Image.new("L", (W, H), 255).transform((2000, 1500), Image.PERSPECTIVE, perspective_coeffs(src, dst), Image.BICUBIC)
tn.paste(warped, (0, 0), mask)
yy, xx = np.mgrid[0:1500, 0:2000]
light = 1.08 - 0.35 * (((xx - 700) / 2000) ** 2 + ((yy - 400) / 1500) ** 2)
photo = Image.fromarray((np.asarray(tn).astype(np.float32) * light[..., None]).clip(0, 255).astype(np.uint8))
noise(photo, 5).save(OUT / "1-hand-drawing-photo.jpg", quality=78)

# 2. The logo: LlmOnLan's own icon.
shutil.copy(REPO / "shell/assets/icon.png", OUT / "2-logo.png")

# 3. A bar chart.
img = Image.new("RGB", (1400, 900), "white")
d = ImageDraw.Draw(img)
d.text((80, 40), "Livres empruntés au CDI par mois", font=font(44, bold=True), fill=(30, 30, 30))
months = ["Sept.", "Oct.", "Nov.", "Déc.", "Janv.", "Févr."]
values = [42, 65, 58, 31, 74, 69]
x0, y0, x1, y1 = 160, 160, 1340, 760
for v in range(0, 81, 20):
    y = y1 - (y1 - y0) * v / 80
    d.line([(x0, y), (x1, y)], fill=(220, 220, 220), width=2)
    d.text((x0 - 20, y), str(v), font=font(26), fill=(80, 80, 80), anchor="rm")
d.line([(x0, y0), (x0, y1), (x1, y1)], fill=(60, 60, 60), width=3)
bw = (x1 - x0) / len(values)
for i, (m, v) in enumerate(zip(months, values)):
    bx = x0 + i * bw + bw * 0.18
    by = y1 - (y1 - y0) * v / 80
    d.rectangle([bx, by, bx + bw * 0.64, y1], fill=(46, 117, 182) if v != max(values) else (230, 120, 30))
    d.text((bx + bw * 0.32, by - 12), str(v), font=font(28, bold=True), fill=(30, 30, 30), anchor="mb")
    d.text((bx + bw * 0.32, y1 + 16), m, font=font(28), fill=(50, 50, 50), anchor="mt")
d.text((x0 - 120, (y0 + y1) / 2), "livres", font=font(28), fill=(80, 80, 80), anchor="mm")
img.save(OUT / "3-bar-chart.png")

# 4. A flow diagram.
img = Image.new("RGB", (1400, 1100), "white")
d = ImageDraw.Draw(img)
f = font(30)
blue, ink = (225, 236, 250), (40, 60, 90)
d.rounded_rectangle([550, 40, 850, 120], 40, fill=(210, 240, 215), outline=ink, width=3); centered(d, (550, 40, 850, 120), "Début", f)
d.rectangle([500, 190, 900, 280], fill=blue, outline=ink, width=3); centered(d, (500, 190, 900, 280), "Lire l'énoncé", f)
d.polygon([(700, 350), (900, 450), (700, 550), (500, 450)], fill=(255, 245, 210), outline=ink, width=3); centered(d, (500, 350, 900, 550), "J'ai compris ?", f)
d.rectangle([500, 630, 900, 720], fill=blue, outline=ink, width=3); centered(d, (500, 630, 900, 720), "Résoudre", f)
d.rectangle([1000, 405, 1360, 495], fill=(250, 225, 225), outline=ink, width=3); centered(d, (1000, 405, 1360, 495), "Demander de l'aide", f)
d.rectangle([500, 800, 900, 890], fill=blue, outline=ink, width=3); centered(d, (500, 800, 900, 890), "Vérifier le résultat", f)
d.rounded_rectangle([550, 970, 850, 1050], 40, fill=(210, 240, 215), outline=ink, width=3); centered(d, (550, 970, 850, 1050), "Fin", f)
for a, b in [((700, 120), (700, 188)), ((700, 280), (700, 348)), ((700, 550), (700, 628)), ((700, 720), (700, 798)), ((700, 890), (700, 968))]:
    arrow(d, a, b, ink)
arrow(d, (900, 450), (998, 450), ink)
d.line([(1180, 405), (1180, 235)], fill=ink, width=4); arrow(d, (1180, 235), (902, 235), ink)
d.text((720, 575), "oui", font=font(26, bold=True), fill=(30, 120, 50))
d.text((920, 410), "non", font=font(26, bold=True), fill=(180, 40, 40))
img.save(OUT / "4-flow-diagram.png")

# 5. A scanned worksheet (simulated): an A4 page at 150 dpi, tilted, grey, noisy, JPEG.
img = Image.new("L", (1240, 1754), 255)
d = ImageDraw.Draw(img)
d.text((100, 90), "Fiche d'exercices — Les fractions", font=font(48, bold=True), fill=0)
d.text((100, 180), "Nom : ______________________     Classe : ______     Date : __________", font=font(26), fill=0)
qs = ["1. Quelle fraction de chaque disque est coloriée ?", "2. Colorie les trois quarts du rectangle.",
      "3. Complète le tableau.", "4. Range ces fractions de la plus petite à la plus grande : 3/4, 1/2, 2/3."]
d.text((100, 280), qs[0], font=font(30), fill=0)
for i, (parts, filled) in enumerate([(4, 1), (3, 2), (8, 5)]):
    cx, cy, r = 260 + i * 360, 470, 110
    for k in range(parts):
        a0, a1 = -90 + 360 * k / parts, -90 + 360 * (k + 1) / parts
        d.pieslice([cx - r, cy - r, cx + r, cy + r], a0, a1, fill=150 if k < filled else 255, outline=0, width=3)
    d.text((cx - 40, cy + r + 30), "____", font=font(30), fill=0)
d.text((100, 700), qs[1], font=font(30), fill=0)
for k in range(4):
    d.rectangle([200 + k * 200, 770, 400 + k * 200, 900], outline=0, width=3)
d.text((100, 960), qs[2], font=font(30), fill=0)
rows = [["Fraction", "1/2", "1/4", "3/4"], ["En décimal", "0,5", "", ""], ["En pourcentage", "", "25 %", ""]]
for r_i, row in enumerate(rows):
    for c_i, cell in enumerate(row):
        x, y, w = 160 + (0 if c_i == 0 else 300 + (c_i - 1) * 200), 1030 + r_i * 80, 300 if c_i == 0 else 200
        d.rectangle([x, y, x + w, y + 80], outline=0, width=3)
        if cell:
            centered(d, (x, y, x + w, y + 80), cell, font(28, bold=(r_i == 0 or c_i == 0)), fill=0)
d.text((100, 1330), qs[3], font=font(30), fill=0)
for k in range(3):
    d.line([(140, 1440 + k * 70), (1100, 1440 + k * 70)], fill=110, width=2)
img = img.rotate(-0.8, resample=Image.BICUBIC, fillcolor=255, expand=False)
a = np.asarray(img).astype(np.float32) * 0.93 + 8
a = a + np.linspace(0, 10, img.width)[None, :]
img = noise(Image.fromarray(a.clip(0, 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(0.7)), 6)
img.save(OUT / "5-worksheet-scan.jpg", quality=70)

# 6. An object: the IDE spike's three.js desk render (docs/spike/ide/pictures/desk.png), in place of a photo.
shutil.copy(REPO / "docs/spike/ide/pictures/desk.png", OUT / "6-object-render.png")

# 7. A map, drawn for the test: a made-up town.
img = Image.new("RGB", (1400, 1000), (242, 238, 226))
d = ImageDraw.Draw(img)
d.polygon([(900, 120), (1250, 160), (1280, 420), (950, 450)], fill=(190, 225, 170))
d.text((1090, 290), "Parc", font=font(34, bold=True), fill=(40, 100, 40), anchor="mm")
river = [(0, 640), (200, 600), (420, 660), (640, 590), (860, 650), (1100, 620), (1400, 680)]
d.line(river, fill=(120, 170, 220), width=46, joint="curve")
d.text((180, 700), "La Rivière", font=font(28, italic=True), fill=(50, 90, 150))
for road in [[(0, 300), (1400, 330)], [(300, 0), (330, 1000)], [(760, 0), (700, 1000)], [(330, 820), (1400, 860)]]:
    d.line(road, fill=(150, 150, 150), width=34); d.line(road, fill=(255, 255, 255), width=26)
for (x, y, w, h, label) in [(400, 120, 220, 130, "École"), (420, 380, 180, 110, "Mairie"), (830, 900, 240, 80, "Gare"),
                            (90, 120, 150, 120, ""), (90, 380, 150, 140, ""), (1000, 700, 140, 100, "")]:
    d.rectangle([x, y, x + w, y + h], fill=(210, 160, 130) if label else (200, 195, 185), outline=(110, 80, 60), width=3)
    if label:
        centered(d, (x, y, x + w, y + h), label, font(28, bold=True), fill=(60, 30, 20))
cx, cy = 1290, 900
d.polygon([(cx, cy - 70), (cx - 22, cy), (cx + 22, cy)], fill=(40, 40, 40)); d.polygon([(cx, cy + 50), (cx - 22, cy), (cx + 22, cy)], fill=(200, 200, 200), outline=(40, 40, 40))
d.text((cx, cy - 78), "N", font=font(34, bold=True), fill=(40, 40, 40), anchor="mb")
d.line([(60, 940), (260, 940)], fill=(40, 40, 40), width=6); d.line([(60, 925), (60, 955)], fill=(40, 40, 40), width=4); d.line([(260, 925), (260, 955)], fill=(40, 40, 40), width=4)
d.text((160, 925), "200 m", font=font(26), fill=(40, 40, 40), anchor="mb")
img.save(OUT / "7-map.png")

# 8. A technical drawing: an L bracket, front and side views, dimensions, hidden lines, a title block.
img = Image.new("RGB", (1500, 1050), "white")
d = ImageDraw.Draw(img)
k = (20, 20, 20)
S = 6   # px per mm
ox, oy = 200, 200   # front view: 100 x 80 mm L, 10 mm thick
L = [(ox, oy), (ox + 10 * S, oy), (ox + 10 * S, oy + 70 * S), (ox + 100 * S, oy + 70 * S), (ox + 100 * S, oy + 80 * S), (ox, oy + 80 * S)]
d.line(L + [L[0]], fill=k, width=4)
for hx in (45, 80):   # two holes through the base, hidden in the front view
    for dx in (-4, 4):
        x = ox + (hx + dx) * S
        for y in range(oy + 70 * S, oy + 80 * S, 14):
            d.line([(x, y), (x, min(y + 8, oy + 80 * S))], fill=k, width=2)
    x = ox + hx * S
    for y in range(oy + 62 * S, oy + 88 * S, 26):
        d.line([(x, y), (x, y + 16)], fill=(200, 40, 40), width=2)
def dim_h(x0, x1, y, text):
    d.line([(x0, y), (x1, y)], fill=k, width=2); arrow(d, ((x0 + x1) / 2, y), (x0, y), k, 2, 14); arrow(d, ((x0 + x1) / 2, y), (x1, y), k, 2, 14)
    d.text(((x0 + x1) / 2, y - 6), text, font=font(26), fill=k, anchor="mb")
def dim_v(x, y0, y1, text):
    d.line([(x, y0), (x, y1)], fill=k, width=2); arrow(d, (x, (y0 + y1) / 2), (x, y0), k, 2, 14); arrow(d, (x, (y0 + y1) / 2), (x, y1), k, 2, 14)
    d.text((x - 10, (y0 + y1) / 2), text, font=font(26), fill=k, anchor="rm")
dim_h(ox, ox + 100 * S, oy + 80 * S + 60, "100")
dim_v(ox - 50, oy, oy + 80 * S, "80")
dim_h(ox, ox + 10 * S, oy - 30, "10")
dim_h(ox, ox + 45 * S, oy + 80 * S + 120, "45")
sx = 1050   # side view: 40 mm deep
d.rectangle([sx, oy, sx + 40 * S, oy + 80 * S], outline=k, width=4)
d.line([(sx, oy + 70 * S), (sx + 40 * S, oy + 70 * S)], fill=k, width=3)
dim_h(sx, sx + 40 * S, oy + 80 * S + 60, "40")
d.text((sx + 20 * S, oy - 30), "Vue de côté", font=font(26, italic=True), fill=k, anchor="mb")
d.text((ox + 50 * S, oy - 80), "Vue de face", font=font(26, italic=True), fill=k, anchor="mb")
d.text((ox + 62 * S, oy + 70 * S - 40), "2 trous Ø8", font=font(26), fill=k)
tb = (980, 860, 1460, 1010)
d.rectangle(tb, outline=k, width=3); d.line([(980, 910), (1460, 910)], fill=k, width=2); d.line([(1220, 910), (1220, 1010)], fill=k, width=2)
d.text((1000, 872), "Équerre de fixation", font=font(30, bold=True), fill=k)
d.text((1000, 925), "Matière : acier", font=font(24), fill=k); d.text((1000, 965), "Cotes en mm", font=font(24), fill=k)
d.text((1240, 925), "Échelle 1:1", font=font(24), fill=k); d.text((1240, 965), "Feuille 1/1", font=font(24), fill=k)
img.save(OUT / "8-technical-drawing.png")

for p in sorted(OUT.iterdir()):
    with Image.open(p) as im:
        print(p.name, im.size, im.mode, p.stat().st_size)
