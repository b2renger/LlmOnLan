"""The pictures of step0.mjs, all on the processor: makes what each request works on, measures what came back, lays the sheets.
   python step0.py make   <case.json>      the shot cut out of its film, or the logo, or the photo; the drawing's guide pictures
   python step0.py judge  <case.json>      measures.json and sheet.jpg beside it; prints the measures
   python step0.py standin-…               what the stand-in apps draw with (standin.mjs)
Needs av (libx264), numpy, cv2 and PIL: the client's own sidecar has them."""
import json, os, sys, hashlib
import av, cv2, numpy as np
from fractions import Fraction
from PIL import Image, ImageDraw, ImageFont

def frames(f):
    with av.open(f) as c:
        v = c.streams.video[0]
        return np.stack([x.to_ndarray(format='rgb24') for x in c.decode(v)]), float(v.average_rate), len(c.streams.audio)
def film(fr, out, rate=30, crf=12):
    with av.open(out, 'w') as c:
        s = c.add_stream('libx264', rate=Fraction(rate)); s.height, s.width = fr.shape[1:3]; s.pix_fmt = 'yuv420p'; s.options = {'crf': str(crf)}
        for f in fr:
            for p in s.encode(av.VideoFrame.from_ndarray(f, format='rgb24')): c.mux(p)
        for p in s.encode(): c.mux(p)
def webp(f):
    """The pictures of a drawing with the moment each one ends, in ms: the film's page shows the first whose end is after the shot's time, then the last."""
    im = Image.open(f); out = []; end = 0
    for i in range(getattr(im, 'n_frames', 1)):
        im.seek(i); im.load(); end += im.info.get('duration', 0); out.append((end, np.asarray(im.convert('RGBA'))))
    return out
def over(fr, rate, f):
    """The drawing laid on the shot as the film's page lays it. Gives the film and the drawing's own pictures, one a frame of the shot."""
    w = webp(f); lay = np.stack([next((p for end, p in w if end > i * 1000 / rate), w[-1][1]) for i in range(len(fr))])
    if lay.shape[1:3] != fr.shape[1:3]: lay = np.stack([cv2.resize(x, (fr.shape[2], fr.shape[1])) for x in lay])
    a = lay[..., 3:] / 255.0
    return (fr * (1 - a) + lay[..., :3] * a).round().astype(np.uint8), lay
sha = lambda f: hashlib.sha256(open(f, 'rb').read()).hexdigest() if os.path.exists(f) else ''
font = lambda n: ImageFont.truetype('arialbd.ttf', n)

def logo(out):
    """A mark on a white ground, with white INSIDE it: taking every white pixel away makes a hole in it."""
    n = 4; im = Image.new('RGB', (800 * n, 600 * n), 'white'); d = ImageDraw.Draw(im); s = lambda *v: [x * n for x in v]
    d.ellipse(s(250, 80, 550, 380), fill='#1f6f5c'); d.ellipse(s(310, 140, 490, 320), fill='white'); d.polygon(s(400, 170, 455, 285, 345, 285), fill='#e2572b')
    d.text((400 * n, 460 * n), 'ATELIER', font=font(86 * n), fill='#1f6f5c', anchor='mm'); im.resize((800, 600), Image.LANCZOS).save(out)

def make(c):
    os.makedirs(c['place'], exist_ok=True); at = lambda f: os.path.join(c['place'], f)
    if c.get('film'):
        fr, rate, _ = frames(c['film']); a, b = c['cut']; film(fr[a:b], at('shot.mp4'), round(rate))
        if c['app'] == 'anicraft':   # lol-film.mjs: twelve a second, 640 px at most, sixteen tones a colour
            os.makedirs(c['guide'], exist_ok=True); fr, rate, _ = frames(at('shot.mp4')); n = max(1, round(len(fr) / rate * 12)); h, w = fr.shape[1:3]; k = min(1, 640 / max(w, h))
            for i in range(n): Image.fromarray((cv2.resize(fr[min(len(fr) - 1, round(i / 12 * rate))], (round(w * k), round(h * k)), interpolation=cv2.INTER_AREA) >> 4) * 17).save(os.path.join(c['guide'], f'{i + 1:04d}.png'))
        print(json.dumps({'frames': b - a, 'width': int(fr.shape[2]), 'height': int(fr.shape[1])}))
    elif c['id'] == 'logo': logo(at('logo.png'))
    else: Image.open(c['photo']).convert('RGB').crop(c['box']).save(at('photo.png'))

def sheet(c, rows, labels):
    """Three pictures before, the same three after."""
    w = 480; h = round(rows[0][0].shape[0] * w / rows[0][0].shape[1]); im = Image.new('RGB', (w * 3 + 20, (h + 26) * len(rows)), 'white'); d = ImageDraw.Draw(im)
    for y, row in enumerate(rows):
        d.text((4, y * (h + 26) + 5), labels[y], font=font(14), fill='black')
        for x, p in enumerate(row): k = min(w / p.shape[1], h / p.shape[0]); im.paste(Image.fromarray(p).resize((round(p.shape[1] * k), round(p.shape[0] * k))), (x * (w + 10), y * (h + 26) + 26))
    im.save(os.path.join(c['dir'], 'sheet.jpg'), quality=88)

lum = lambda f: f.astype(np.float32) @ np.array([.2126, .7152, .0722], np.float32)
def scale(a, b):
    """How much bigger b shows what a shows (1 = the same), by points found in both."""
    g = [cv2.cvtColor(x, cv2.COLOR_RGB2GRAY) for x in (a, b)]; o = cv2.ORB_create(3000); (k1, d1), (k2, d2) = (o.detectAndCompute(x, None) for x in g)
    if d1 is None or d2 is None: return None
    m = sorted(cv2.BFMatcher(cv2.NORM_HAMMING, crossCheck=True).match(d1, d2), key=lambda x: x.distance)[:400]
    if len(m) < 12: return None
    t, ok = cv2.estimateAffinePartial2D(np.float32([k1[x.queryIdx].pt for x in m]), np.float32([k2[x.trainIdx].pt for x in m]), ransacReprojThreshold=2)
    return None if t is None or ok.sum() < 12 else round(float(np.hypot(t[0, 0], t[1, 0])), 3)

def judge(c):
    at = lambda f: os.path.join(c['place'], f); m = {}; bad = []
    def must(name, ok, said): m[name] = said; ok or bad.append(name)
    for f, was in c['given'].items(): must(f'{f} untouched', sha(at(f)) == was, sha(at(f)) == was)
    if c['app'] == 'photocraft': return still(c, at, m, bad, must)
    shot, rate, sound = frames(at('shot.mp4'))
    if c['app'] == 'effectcraft':
        base = frames(os.path.join(c['dir'], 'control.mp4'))[0]; new, r2, s2 = frames(os.path.join(c['dir'], 'after.mp4'))
        must('length', abs(len(new) - len(shot)) <= 1 and abs(r2 - rate) < .01, f'{len(new)} pictures at {r2:g} (the shot: {len(shot)} at {rate:g})')
        must('size', new.shape[1:3] == shot.shape[1:3], f'{new.shape[2]}x{new.shape[1]}'); must('sound tracks', s2 == sound, s2)
        if new.shape[1:3] != shot.shape[1:3]: new = np.stack([cv2.resize(x, (shot.shape[2], shot.shape[1])) for x in new])
    else: base = shot; new, lay = over(shot, rate, os.path.join(c['dir'], 'after.webp'))
    n = min(len(base), len(new), len(shot)); base, new, shot = base[:n], new[:n], shot[:n]
    d = np.abs(new.astype(np.int16) - base).mean(3); floor = float(np.abs(base.astype(np.int16) - shot).mean()); h, w = d.shape[1:]
    each = d.mean((1, 2)); m['the redraw alone changes'] = round(floor, 2); m['changed'] = {'mean': round(float(d.mean()), 2), 'most in a picture': round(float(each.max()), 2), 'of the picture': f'{(d.max(0) > 16).mean():.1%}'}
    must('something changed', each.max() > max(.15, 3 * floor if c['app'] == 'effectcraft' else 0) or (d.max(0) > 40).mean() > .002, round(float(each.max()), 2))
    if c.get('area'):
        x0, y0, x1, y1 = (round(v * k) for v, k in zip(c['area'], (w, h, w, h))); out = np.ones((h, w), bool); out[y0:y1, x0:x1] = False
        must('outside the place asked for', float(d[:, out].mean()) <= floor + 1, round(float(d[:, out].mean()), 2))
    k = c['id']
    if k == 'date': v = [round(float(d[i][~out].max())) for i in (n // 20, n // 2, n - 1 - n // 20)]; must('there from start to end', min(v) > 60, v)
    if k == 'noir-blanc':
        ch = float((new.max(3).astype(int) - new.min(3)).mean()); must('no colour left', ch <= 3, round(ch, 2)); r = float(np.corrcoef(lum(new).ravel()[::97], lum(base).ravel()[::97])[0, 1]); must('the same picture under it', r >= .95, round(r, 3))
    if k == 'zoom':
        s = [scale(base[i], new[i]) for i in (0, n // 4, n // 2, 3 * n // 4, n - 1)]; v = [x for x in s if x]      # None: too little to see there to measure it (an empty ground)
        must('grows from start to end', len(v) >= 4 and s[-1] and v[-1] >= 1.05 and v[0] - 1 <= .5 * (v[-1] - 1) and all(b >= a - .01 for a, b in zip(v, v[1:])), s)
        e = lambda f: np.concatenate([f[:2].reshape(-1, 3), f[-2:].reshape(-1, 3), f[:, :2].reshape(-1, 3), f[:, -2:].reshape(-1, 3)]).max(1); dark = max(float((e(new[i]) < 6).mean() - (e(base[i]) < 6).mean()) for i in range(0, n, 5)); must('no black border', dark < .02, round(dark, 3))
    if k == 'fondu':
        z = n - round(rate / 2) - 3; must('before the fade', float(each[:z].max()) <= floor + 1, round(float(each[:z].max()), 2)); y = lum(new).mean((1, 2)); must('black at the end', y[-1] < 8, round(float(y[-1]), 1))
        must('darker and darker', all(b <= a + 1 for a, b in zip(y[z + 2:], y[z + 3:])), [round(float(v)) for v in y[z::3]])
    if k == 'grain':
        g = new.astype(np.float32) - base; soft = np.stack([cv2.GaussianBlur(x, (0, 0), 6) for x in g[::6]]); fine = lum(g[::6] - soft); must('the picture under it', float(np.abs(soft).mean()) <= floor + 4, round(float(np.abs(soft).mean()), 2))
        must('how strong', 1.2 <= fine.std() <= 22, round(float(fine.std()), 2)); must('it moves', float(np.abs(fine[1] - fine[0]).mean()) > .5 * fine.std(), round(float(np.abs(fine[1] - fine[0]).mean()), 2)); cover = np.mean([[fine[:, y:y + h // 4, x:x + w // 4].std() > .5 for x in range(0, w - w // 4 + 1, w // 4)] for y in range(0, h - h // 4 + 1, h // 4)]); must('over the whole shot', cover >= .9, round(float(cover), 2))
    if c['app'] == 'anicraft':
        a = lay[..., 3] > 40; there = a.mean((1, 2)); m['covered by the drawing'] = f'{there.max():.1%}'; must('the shot still seen', there.max() < .3, f'{there.max():.1%}'); must('there at the end', there[-1] > .0005, f'{there[-1]:.2%}'); must('as long as the shot', webp(os.path.join(c['dir'], 'after.webp'))[-1][0] >= (len(shot) / rate - .1) * 1000 or there[-1] > .0005, f"{webp(os.path.join(c['dir'], 'after.webp'))[-1][0]} ms")
        px = lay[a & (lay[..., 3] > 200)][:, :3].astype(int); must('its colour', len(px) > 50 and (np.abs(px - c['colour']).max(1) < 90).mean() > .5, [int(v) for v in np.median(px, 0)] if len(px) else 'nothing drawn')
        ys, xs = np.nonzero(a[round(c['at'] * (n - 1))]); box = [round(float(v), 3) for v in (xs.min() / w, ys.min() / h, (xs.max() + 1) / w, (ys.max() + 1) / h)] if len(xs) else [0, 0, 0, 0]; m[f"where, at {c['at'] * n / rate:.1f} s"] = box; tx, ty = c['target']
        near = float(np.hypot(xs - tx * w, ys - ty * h).min()) if len(xs) else 1e9
        if k == 'fleche': must('reaches the house, does not hide it', 0 < near < .13 * w, f'{near:.0f} px from its middle')
        else: must('round the bulb', np.hypot((box[0] + box[2]) / 2 * w - tx * w, (box[1] + box[3]) / 2 * h - ty * h) < .06 * w and near > .05 * w, f'{near:.0f} px from its middle at the nearest')
    if k == 'cercle' and len(xs):
        full = there[-1]; must('it draws itself', there[1] < .35 * full and .3 * full < there[round(rate * .5)] < .9 * full, [f'{v / full:.0%}' for v in there[::5]]); must('in about a second, then stays', all(v > .93 * full for v in there[round(rate * 1.3):]), f'{np.argmax(there > .93 * full) / rate:.2f} s')
    pick = [min(n - 1, round(v * (n - 1))) for v in c.get('look', (.05, .5, .95))]; sheet(c, [[shot[i] for i in pick], [new[i] for i in pick]], [f"before: {', '.join(f'{i / rate:.1f} s' for i in pick)}", 'after'])
    return m, bad

def still(c, at, m, bad, must):
    src = np.asarray(Image.open(at(c['file'])).convert('RGB')); im = Image.open(os.path.join(c['dir'], 'after.png')); new = np.asarray(im.convert('RGBA')); m['size'] = f'{im.width}x{im.height}'
    grey = np.zeros(new.shape[:2] + (3,), int) + np.where((np.indices(new.shape[:2]) // 16).sum(0) % 2, 200, 235)[..., None]; a = new[..., 3:] / 255; seen = (new[..., :3] * a + grey * (1 - a)).astype(np.uint8)
    if c['id'] == 'logo':
        # where the original stands in the result: whole, or trimmed to the mark
        ox, oy = (0, 0) if new.shape[:2] == src.shape[:2] else cv2.minMaxLoc(cv2.matchTemplate(src, np.where(new[..., 3:] > 128, new[..., :3], 255).astype(np.uint8), cv2.TM_SQDIFF))[2] if new.shape[0] <= 600 and new.shape[1] <= 800 else (None, None)
        must('found in the original', ox is not None, [ox, oy])
        if ox is not None:
            al = np.zeros((600, 800), int); al[oy:oy + new.shape[0], ox:ox + new.shape[1]] = new[..., 3]; ink = cv2.erode((np.abs(src.astype(int) - 255).max(2) > 60).astype(np.uint8), np.ones((3, 3))).astype(bool); inner = np.hypot(*(np.indices((600, 800)) - np.array([230, 400])[:, None, None])) < 84; inner &= ~cv2.dilate(ink.astype(np.uint8), np.ones((7, 7))).astype(bool)
            ground = np.hypot(*(np.indices((600, 800)) - np.array([230, 400])[:, None, None])) > 156; ground &= np.indices((600, 800))[0] < 390
            must('the ground is gone', (al[ground] < 10).mean() > .99, f'{(al[ground] < 10).mean():.1%}'); must('the mark is whole', (al[ink] > 240).mean() > .98, f'{(al[ink] > 240).mean():.1%}'); must('the white inside is kept', (al[inner] > 240).mean() > .98, f'{(al[inner] > 240).mean():.1%}')
            rgb = np.full((600, 800, 3), 255); rgb[oy:oy + new.shape[0], ox:ox + new.shape[1]] = new[..., :3]; must('its colours', np.abs(rgb - src.astype(int))[ink].mean() < 4, round(float(np.abs(rgb - src.astype(int))[ink].mean()), 2))
    else:
        must('16:9', abs(im.width / im.height / (16 / 9) - 1) < .012, round(im.width / im.height, 3)); g = [cv2.cvtColor(x, cv2.COLOR_RGB2GRAY) for x in (src, new[..., :3].copy())]
        best = max(((cv2.minMaxLoc(cv2.matchTemplate(g[0], cv2.resize(g[1], (round(src.shape[1] * k), round(src.shape[1] * k * new.shape[0] / new.shape[1]))), cv2.TM_CCOEFF_NORMED))[1::2], k) for k in np.arange(.5, 1.001, .02) if round(src.shape[1] * k * new.shape[0] / new.shape[1]) <= src.shape[0]), default=None)
        must('found in the original', best is not None and best[0][0] > .8, best and round(float(best[0][0]), 2))
        if best:
            (_, (x, y)), k = best; W = round(src.shape[1] * k); H = round(W * new.shape[0] / new.shape[1]); m['what it kept (x, y, width, height)'] = [x, y, W, H]; must('mountain and road kept', x <= c['keep'][0] and y <= c['keep'][1] and x + W >= c['keep'][2] and y + H >= c['keep'][3], m['what it kept (x, y, width, height)'])
            o = src[y:y + H, x:x + W].astype(np.float32); f = new[..., :3].astype(np.float32); warm = lambda p: float((p[..., 0] - p[..., 2]).mean()); must('a little warmer', 1.5 <= warm(f) - warm(o) <= 45, round(warm(f) - warm(o), 1)); must('more contrast', 1.02 <= lum(f).std() / lum(o).std() <= 1.6, round(float(lum(f).std() / lum(o).std()), 3)); burnt = float((lum(f) > 252).mean() - (lum(o) > 252).mean()); must('nothing burnt', burnt < .03, round(burnt, 3))
    sheet(c, [[src, src[120:420, 200:600], src[-300:, :400]], [seen, seen[seen.shape[0] // 5:seen.shape[0] * 7 // 10, seen.shape[1] // 4:seen.shape[1] * 3 // 4], seen[-min(300, seen.shape[0]):, :400]]], ['before: whole, and two parts nearer', 'after (a chequer is transparency)'])
    return m, bad

def standin(what, a):
    """The stand-in apps' hands. A project is a JSON file whose `do` says what to draw."""
    if what == 'render':
        p = json.load(open(a[0], encoding='utf-8')); fr = frames(os.path.join(os.path.dirname(a[0]), 'shot.mp4'))[0].copy(); n, h, w = fr.shape[:3]
        for o in p.get('do', []):
            if o == 'glow': y = slice(round(h * .55), h); fr[:, y] = np.maximum(fr[:, y], np.stack([cv2.GaussianBlur(f, (0, 0), 9) for f in fr[:, y]]) * 1.0).clip(0, 255).astype(np.uint8); fr[:, y] = (fr[:, y] * 1.25).clip(0, 255).astype(np.uint8)
            if o == 'date': b = np.asarray(ImageDraw.Draw(im := Image.new('L', (w, h))).text((40, 30), '31 décembre 2026', font=font(30), fill=255) or im); fr[:, b > 128] = (240, 235, 225)
            if o == 'grey': fr = np.repeat(lum(fr)[..., None], 3, 3).astype(np.uint8)
            if o == 'zoom': fr = np.stack([cv2.warpAffine(f, cv2.getRotationMatrix2D((w * .45, h * .55), 0, 1 + .2 * i / n), (w, h), flags=cv2.INTER_CUBIC) for i, f in enumerate(fr)])
            if o == 'fade': fr = np.stack([(f * min(1, (n - 1 - i) / 15)).astype(np.uint8) for i, f in enumerate(fr)])
            if o == 'grain': fr = (fr + np.random.default_rng(1).normal(0, 7, fr.shape[:3])[..., None]).clip(0, 255).astype(np.uint8)
            if o == 'tint': fr = (fr * [1, .85, .7]).astype(np.uint8)
            if o == 'short': fr = fr[:n - 12]
        film(fr, a[1], crf=16)
    if what == 'webp':
        p = json.load(open(a[0], encoding='utf-8')); out = []
        for i in range(p['frames']):
            im = Image.new('RGBA', (p['width'], p['height'])); d = ImageDraw.Draw(im); do = p.get('do', [])
            if 'arrow' in do: d.line((760, 290, 670, 380), fill='#e02020', width=12); d.polygon((650, 400, 700, 385, 665, 350), fill='#e02020')
            if 'circle' in do or 'circle-still' in do: d.arc((359, 39, 659, 339), -90, -90 + 360 * (1 if 'circle-still' in do else min(1, (i + 1) / 12)), fill='#ffd21f', width=10)
            out.append(im)
        out[0].save(a[1], save_all=True, append_images=out[1:], duration=[84 if i % 3 == 0 else 83 for i in range(len(out))], lossless=True, minimize_size=False, allow_mixed=False)
    if what == 'cut':
        im = Image.open(a[0]).convert('RGBA'); p = np.array(im)
        if a[2] == 'every-white': p[(p[..., :3] > 245).all(2), 3] = 0
        else: g = p[..., :3].copy(); mask = np.zeros((p.shape[0] + 2, p.shape[1] + 2), np.uint8); [cv2.floodFill(g, mask, (x, 300 if y else 0), (0, 0, 0), (4,) * 3, (4,) * 3, 4 | cv2.FLOODFILL_MASK_ONLY | (255 << 8)) for x in (0, 799) for y in (0, 1)]; p[mask[1:-1, 1:-1] > 0, 3] = 0
        Image.fromarray(p).save(a[1])
    if what == 'photo':
        p = np.asarray(Image.open(a[0]).convert('RGB')).astype(np.float32); h = round(p.shape[1] * 9 / 16); p = p[-h - 20:-20]; Image.fromarray((((p - 128) * 1.12 + 128) * [1.05, 1, .93]).clip(0, 255).astype(np.uint8)).save(a[1])

if __name__ == '__main__':
    what, *a = sys.argv[1:]
    if what.startswith('standin-'): standin(what[8:], a)
    elif what == 'strip':      # nine pictures of a film, in order
        fr = frames(a[0])[0]; n = len(fr); w, h = 480, round(480 * fr.shape[1] / fr.shape[2]); im = Image.new('RGB', (w * 3, h * 3))
        for i in range(9): im.paste(Image.fromarray(fr[round(i * (n - 1) / 8)]).resize((w, h)), (i % 3 * w, i // 3 * h))
        im.save(a[1], quality=90)
    else:
        c = json.load(open(a[0], encoding='utf-8'))
        if what == 'make': make(c)
        elif what == 'stills':      # the shot itself at the times that are looked at, for the model (--sees)
            fr, rate, _ = frames(os.path.join(c['place'], 'shot.mp4')); said = []; n = round(len(fr) / rate * 12)
            for t in c['look']:
                k = min(n - 1, round(t * (n - 1))); f = os.path.join(c['dir'], f'shot-{k}.png'); Image.fromarray(fr[min(len(fr) - 1, round(k / 12 * rate))]).save(f); said.append({'frame': k, 'file': f.replace(os.sep, '/')})
            print(json.dumps(said))
        else:
            m, bad = judge(c); r = {'measures': m, 'failed': bad}; json.dump(r, open(os.path.join(c['dir'], 'measures.json'), 'w', encoding='utf-8'), indent=1, ensure_ascii=False, default=str); print(json.dumps({'failed': bad}))
