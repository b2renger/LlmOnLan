"""The mark of mark.mjs, drawn on the processor on the finished shot, at the places the film library gives.
   python mark.py width <font.ttf> <text>                       its width, its height above and under the line, for a letter 1 high
   python mark.py draw  <out folder> arrow|circle <case.json>   after.webp and case.json there, for: python step0.py judge <out folder>/case.json
   python mark.py boxes <out folder> <shot.mp4> <out.jpg>       the thing's box on six pictures of the shot, to see that the place is right"""
import json, math, os, sys
from PIL import Image, ImageDraw, ImageFont
what, *a = sys.argv[1:]

if what == 'width':
    f = ImageFont.truetype(a[0], 200)
    names = [x['name'].decode() if isinstance(x['name'], bytes) else x['name'] for x in f.get_variation_axes()]; want = {'Weight': 800, 'Width': 100, 'Optical Size': 96}
    f.set_variation_by_axes([min(x['maximum'], max(x['minimum'], want.get(n, x['default']))) for n, x in zip(names, f.get_variation_axes())])
    b = f.getbbox(a[1], anchor='ls'); print(json.dumps([f.getlength(a[1]) / 200, -b[1] / 200, max(0, b[3]) / 200]))
else:
    p = json.load(open(os.path.join(a[0], 'places.json'))); P = p['places']; fps = p['fps']; N = 3      # drawn three times larger, then made smaller: smooth edges
    ease = lambda v: 1 - (1 - min(1, max(0, v))) ** 3
    px = lambda b, W, H: (W / 2 + b['x'] * H, H / 2 + b['y'] * H, b['w'] * H, b['h'] * H)
if what == 'draw':
    c = json.load(open(a[2], encoding='utf-8')); W, H = c['width'], c['height']; col = tuple(c['colour']) + (255,); out = []; w = H * .02 * N
    for i, b in enumerate(P):
        im = Image.new('RGBA', (W * N, H * N)); d = ImageDraw.Draw(im); t = i / fps
        if b:
            x, y, hw, hh = (v * N for v in px(b, W, H))
            if a[1] == 'circle':      # it draws itself in a second, then stays
                r = max(hw, hh) * 1.12 + w; q = min(1, (t + 1 / fps) / 1.0); d.arc((x - r, y - r, x + r, y + r), -90, -90 + 360 * q, fill=col, width=round(w))
            else:                     # from the side where there is more room, a little above; its point stops short of the thing
                q = ease((t - .2) / .5); s = -1 if x > W * N / 2 else 1; tip = (x + s * (hw * 1.05 + w), y - hh * .55); L = H * .2 * N * q; u = (s * math.cos(.45), -math.sin(.45))
                if q > .02:
                    tail = (tip[0] + u[0] * L, tip[1] + u[1] * L); h = min(L, w * 2.6); base = (tip[0] + u[0] * h, tip[1] + u[1] * h); d.line((*base, *tail), fill=col, width=round(w)); d.polygon((tip, (base[0] - u[1] * h * .62, base[1] + u[0] * h * .62), (base[0] + u[1] * h * .62, base[1] - u[0] * h * .62)), fill=col)
        out.append(im.resize((W, H), Image.LANCZOS))
    ends = [round((i + 1) * 1000 / fps) for i in range(len(out))]
    out[0].save(os.path.join(a[0], 'after.webp'), save_all=True, append_images=out[1:], duration=[e - (ends[i - 1] if i else 0) for i, e in enumerate(ends)], lossless=True, minimize_size=False, allow_mixed=False)
    json.dump({**c, 'dir': os.path.abspath(a[0]).replace('\\', '/')}, open(os.path.join(a[0], 'case.json'), 'w', encoding='utf-8'))
if what == 'boxes':
    import av, numpy as np
    with av.open(a[1]) as v: fr = [x.to_image() for x in v.decode(video=0)]
    W, H = fr[0].size; sheet = Image.new('RGB', (3 * 480, 2 * 270))
    for k in range(6):
        i = round(k * (len(fr) - 1) / 5); im = fr[i].copy(); b = P[min(i, len(P) - 1)]
        if b: x, y, hw, hh = px(b, W, H); ImageDraw.Draw(im).rectangle((x - hw, y - hh, x + hw, y + hh), outline=(255, 0, 255), width=3)
        sheet.paste(im.resize((480, 270)), (k % 3 * 480, k // 3 * 270))
    sheet.save(a[2], quality=90)
