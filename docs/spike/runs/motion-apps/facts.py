"""What LlmOnLan could tell the model after each change, without knowing what was asked: facts read in the pictures, never a verdict.
The model said "done" three times of the ten when it was not (the glow, the fade, the logo). Would a fact have said so, and stayed quiet on the others?
   python facts.py <case.json>…        after step0.mjs (or ready.mjs, rules.py): one line of facts for each"""
import json, os, sys
import cv2, numpy as np
from PIL import Image
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__))); from step0 import frames, lum

def film_facts(was, new, rate):
    n = min(len(was), len(new)); was, new = was[:n], new[:n]; out = [] if len(was) == len(new) else ['not the same length']
    d = np.abs(new.astype(np.int16) - was).max(3) > 12; each = d.mean((1, 2)); on = np.nonzero(each > .001)[0]      # 12: more than a second compression changes
    soft = float(np.abs(new[::5].astype(np.int16) - was[::5]).mean())
    if len(on) < 3: return out + ([f'a very fine change everywhere ({soft:.1f} of 255 on average)'] if soft > .4 else ['nothing changed'])
    out.append(f'changes from {on[0] / rate:.1f} s to {(on[-1] + 1) / rate:.1f} s, {each.max():{".1%" if each.max() < .02 else ".0%"}} of the picture at most')
    top = lambda f: float(np.percentile(lum(f), 99.5)); a, b = top(was[-1]), top(new[-1])
    if b < .6 * a: out.append(f'the last picture is darker: its lights are at {b:.0f} of 255, they were at {a:.0f}' + ('' if b > 6 else ' (black)'))
    white = lambda f: (f.min(3) >= 250).mean((1, 2)); w = float((white(new) - white(was)).max())
    if w > .004: out.append(f'{w:.1%} of the picture is now pure white')
    return out
def still_facts(im):
    a = np.asarray(im.convert('RGBA'))[..., 3]; h, w = a.shape; seen = a > 10
    if a.min() > 250: return ['nothing is transparent']
    half = ((a > 10) & (a < 245)); rim = cv2.dilate((~seen).astype(np.uint8), np.ones((7, 7))).astype(bool); inner = half & ~rim; out = [f'{(~seen).mean():.0%} of the picture is transparent']
    if inner.sum() > .02 * seen.sum(): out.append(f'{inner.sum() / seen.sum():.0%} of what is left is half see-through')
    n, lab, stat, _ = cv2.connectedComponentsWithStats((~seen).astype(np.uint8)); edge = set(np.concatenate([lab[0], lab[-1], lab[:, 0], lab[:, -1]])); holes = [i for i in range(1, n) if i not in edge and stat[i, cv2.CC_STAT_AREA] > 60]
    if holes: out.append(f'{len(holes)} hole(s) inside it, the largest {max(stat[i, cv2.CC_STAT_AREA] for i in holes) / seen.sum():.0%} of what is left')
    return out

if __name__ == '__main__':
    for f in sys.argv[1:]:
        c = json.load(open(f, encoding='utf-8')); at = lambda x: os.path.join(c['dir'], x)
        if c['app'] == 'photocraft': said = still_facts(Image.open(at('after.png')))
        elif c['app'] == 'effectcraft': (a, r, _), (b, *_) = frames(at('control.mp4')), frames(at('after.mp4')); said = film_facts(a, b, r)
        else: continue
        print(f"{c['id']}: {'; '.join(said)}")
