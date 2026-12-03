# The Computer's Image box intake, approximated (shell/renderer/chat/computer/intake.mjs): long edge at most 1536 px,
# a white matte under it, JPEG at quality 0.85 (Pillow's encoder, not Chromium's). For the tracer's real run: the same
# drawing as an Image box hands it on, beside the original step 0 measured.
import sys, os
from PIL import Image
src, dst = sys.argv[1], sys.argv[2]
for name in sys.argv[3:]:
    im = Image.open(os.path.join(src, name))
    im.load()
    w, h = im.size
    k = min(1.0, 1536 / max(w, h))
    if k < 1: im = im.resize((round(w * k), round(h * k)), Image.LANCZOS)
    rgba = im.convert('RGBA')
    bg = Image.new('RGB', rgba.size, (255, 255, 255)); bg.paste(rgba, mask=rgba.split()[3])
    out = os.path.join(dst, os.path.splitext(name)[0] + '-intake.jpg')
    bg.save(out, 'JPEG', quality=85)
    print(name, (w, h), '->', bg.size, os.path.getsize(out), 'bytes')
