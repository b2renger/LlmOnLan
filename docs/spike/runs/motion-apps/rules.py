"""Two of the changes the model failed, as a rule on the pictures themselves: no app, no model. Does the RULE hold on the two cases of the ten?
   python rules.py glow <case.json> <new folder>    a soft light round a title: only what has the letters' own colour shines, wherever it moves
   python rules.py cut  <case.json> <new folder>    the ground of a logo taken away from its edges only: what is closed inside stays
What a call would give is at the top of each: for the glow, a box round the title and one moment when it is there (the model says them on a picture)."""
import json, os, sys
import cv2, numpy as np
from PIL import Image
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__))); from step0 import frames, film

what, case, new = sys.argv[1:]; c = json.load(open(case, encoding='utf-8')); os.makedirs(new, exist_ok=True); c['dir'] = os.path.abspath(new).replace('\\', '/')
if what == 'glow':
    box, moment = (.2, .62, .8, .98), .66
    fr, rate, _ = frames(os.path.join(c['place'], 'shot.mp4')); n, h, w = fr.shape[:3]; x0, y0, x1, y1 = (round(v * k) for v, k in zip(box, (w, h, w, h)))
    lab = lambda f: cv2.cvtColor(f.astype(np.float32) / 255, cv2.COLOR_RGB2LAB); p = lab(fr[round(moment * (n - 1))])[y0:y1, x0:x1].reshape(-1, 3)
    away = p[np.abs(p - np.median(p, 0)).sum(1) > 25]; tone = np.median(away, 0)          # the ground is most of the box; the letters are most of the rest
    out = []
    for f in fr:
        d = lab(f) - tone; like = np.clip(1.6 - np.hypot(d[..., 1], d[..., 2]) / 14, 0, 1) * np.clip(1.6 - np.abs(d[..., 0]) / 30, 0, 1); like = cv2.GaussianBlur(cv2.erode(like, np.ones((3, 3))), (0, 0), 1)[..., None]
        light = f.astype(np.float32) * like; halo = sum(k * cv2.GaussianBlur(light, (0, 0), h * r) for r, k in ((.008, .35), (.022, .45), (.05, .5)))
        out.append((255 - (255 - f) * (1 - halo.clip(0, 255) / 255)).clip(0, 255).round().astype(np.uint8))      # light over light never burns to white
    film(np.stack(out), os.path.join(new, 'after.mp4'), round(rate)); film(fr, os.path.join(new, 'control.mp4'), round(rate)); print('the letters are', [round(float(v)) for v in tone], 'in Lab')
else:
    im = np.asarray(Image.open(os.path.join(c['place'], c['file'])).convert('RGB')); h, w = im.shape[:2]; ground = np.median(np.concatenate([im[0], im[-1], im[:, 0], im[:, -1]]), 0); far = np.abs(im.astype(float) - ground).max(2)
    near = np.pad((far < 60).astype(np.uint8), 1, constant_values=1); cv2.floodFill(near, None, (0, 0), 2); out = near[1:-1, 1:-1] == 2          # from the edges only
    rim = cv2.dilate(out.astype(np.uint8), np.ones((5, 5))).astype(bool); ink = cv2.erode(1 - out.astype(np.uint8), np.ones((5, 5))).astype(bool)
    y, x = np.indices((h, w)); _, lab_ = cv2.distanceTransformWithLabels((~ink).astype(np.uint8), cv2.DIST_L2, 5, labelType=cv2.DIST_LABEL_PIXEL); at = np.zeros((lab_.max() + 1, 2), int); at[lab_[ink]] = np.stack([y[ink], x[ink]], 1); own = im[at[lab_][..., 0], at[lab_][..., 1]].astype(float)      # the colour of the mark nearest to each point
    a = np.where(rim | out, np.clip((np.abs(im - ground)).sum(2) / np.maximum(np.abs(own - ground).sum(2), 1), 0, 1), 1.0); a[out & ~cv2.dilate((~out).astype(np.uint8), np.ones((3, 3))).astype(bool)] = 0
    rgb = np.where((rim & (a < 1))[..., None], own, im); Image.fromarray(np.dstack([rgb, a * 255]).round().astype(np.uint8)).save(os.path.join(new, 'after.png'))
json.dump(c, open(os.path.join(new, 'case.json'), 'w', encoding='utf-8'))
