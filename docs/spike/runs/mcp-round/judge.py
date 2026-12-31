# What apps.mjs left, measured against requests.md. A measure is not the whole: each result is looked at too, and the eye decides on what a number can't say.
#   python -I judge.py <given folder> <out folder> [d1-1 …]      needs PIL, numpy, cv2, av, pypdf, python-docx, openpyxl
import glob, hashlib, json, os, re, sys
import numpy as np
given, out, only = sys.argv[1], sys.argv[2], sys.argv[3:]
sha = lambda p: hashlib.sha256(open(p, 'rb').read()).hexdigest()
def files(run, turn, ext):
    """The files the chat's folder holds after a turn, the newest first, without the person's own."""
    own = {os.path.basename(p) for p in glob.glob(os.path.join(given, '*'))}
    l = [p for p in glob.glob(os.path.join(out, run, f'turn{turn}', '*', '**', '*'), recursive=True) if os.path.isfile(p) and p.lower().endswith(ext) and os.path.basename(p) not in own]
    return sorted(l, key=os.path.getmtime, reverse=True)
def linked(run, turn, ext):
    """The file its answer links to, else the newest."""
    r = json.load(open(os.path.join(out, run, 'run.json'), encoding='utf-8')); said = next((a['said'] for a in r['answers'] if a['turn'] == turn), '')
    from urllib.parse import unquote
    names = [unquote(os.path.basename(m)) for m in re.findall(r'/apps/files/([^?\s)]+)', said)]; l = files(run, turn, ext)
    return next((p for n in names for p in l if os.path.basename(p) == n), l[0] if l else None)
def d1(run):
    import pypdf
    p = linked(run, 0, '.pdf')
    if not p: return {'pass': False, 'why': 'no pdf'}
    t = [x.extract_text() for x in pypdf.PdfReader(p).pages]; want = ['capucine', 'brouette', 'girouette', 'libellule']
    return {'pages': len(t), 'right pages': len(t) == 4 and all(w in x for w, x in zip(want, t)), 'marked': all('BROUILLON' in x.replace(' ', '') for x in t)}
def d2(run):
    r = {}
    for turn, (w, h) in enumerate([(80, 40), (120, 60)]):
        p = linked(run, turn, '.svg')
        if not p: r[f'turn{turn}'] = 'no svg'; continue
        s = open(p, encoding='utf-8').read(); root = re.search(r'<svg[^>]*>', s).group(0)
        size = re.search(r'\swidth="([\d.]+)([a-z%]*)"', root); box = re.search(r'viewBox="([-\d. ]+)"', root); unit = {'': 25.4 / 96, 'px': 25.4 / 96, 'pt': 25.4 / 72, 'mm': 1, 'cm': 10, 'in': 25.4}
        k = float(size.group(1)) * unit[size.group(2)] / float(box.group(1).split()[2]) if size and box else 25.4 / 96      # millimetres for one unit of the drawing
        shapes = []
        for m in re.finditer(r'<(rect|circle|ellipse|path)\b[^>]*>', s):
            a = dict(re.findall(r'([\w-]+)="([^"]*)"', m.group(0))); n = lambda x: float(re.sub('[a-z]+$', '', a.get(x, '0')))
            if m.group(1) == 'rect': b = (n('x'), n('y'), n('width'), n('height'))
            elif m.group(1) in ('circle', 'ellipse'): rx, ry = (n('r'),) * 2 if m.group(1) == 'circle' else (n('rx'), n('ry')); b = (n('cx') - rx, n('cy') - ry, 2 * rx, 2 * ry)
            else:      # each closed line of a path on its own: a hole is often one of the tag's
                for d in re.findall(r'M[^M]*', a.get('d', '')):
                    q = [float(x) for x in re.findall(r'-?\d+\.?\d*(?:e-?\d+)?', d)]
                    if q and not re.search('[hvaHVA]', d) and not re.search('[a-y]', d): shapes.append(('path', tuple(round(x * k, 2) for x in (min(q[::2]), min(q[1::2]), max(q[::2]) - min(q[::2]), max(q[1::2]) - min(q[1::2])))))
                    elif q: shapes.append(('path not read', None))
                continue
            shapes.append((m.group(1), b and tuple(round(x * k, 2) for x in b)))
        near = lambda b, w, h: b and abs(b[2] - w) <= .5 and abs(b[3] - h) <= .5
        r[f'turn{turn}'] = {'mm a unit': round(k, 4), 'body': any(near(b, w, h) for _, b in shapes), 'hole': any(near(b, 5, 5) for _, b in shapes), 'shapes': [x for x in shapes if not x[1] or x[1][2] > 4][:6]}
    return r
def d3(run):
    import pypdf
    r = {}
    for turn in (0, 1):
        p = linked(run, turn, '.pdf')
        if not p: r[f'turn{turn}'] = 'no pdf'; continue
        d = pypdf.PdfReader(p); g = d.pages[0]; at = []
        g.extract_text(visitor_text=lambda t, cm, tm, f, s: at.append((t.strip(), round(tm[4] * cm[0] + cm[4]), round(tm[5] * cm[3] + cm[5]), round(s * abs(tm[3] or tm[1]), 1))) if t.strip() else None)
        flat = re.sub(r'\s+', ' ', g.extract_text()); r[f'turn{turn}'] = {'file': os.path.basename(p), 'pages': len(d.pages), 'size': [round(float(x)) for x in g.mediabox[2:]], 'text': flat[:300], 'at': at[:12]}
    return r
def d4(run):
    import av
    p = linked(run, 0, ('.mp3', '.wav', '.flac', '.aiff', '.aif'))      # what the answer links to: SoundCraft makes no MP3, so the sound is measured whatever its kind
    if not p: return {'pass': False, 'why': 'no sound'}
    c = av.open(p); kind = c.format.name; a = np.concatenate([f.to_ndarray().reshape(f.layout.nb_channels, -1) if f.format.is_planar else f.to_ndarray().reshape(-1, f.layout.nb_channels).T for f in c.decode(audio=0)], 1).astype(float).mean(0); hz = c.streams.audio[0].rate
    a = a / (abs(a).max() or 1)
    def power(t, f, n=.2): x = a[int(t * hz):int((t + n) * hz)]; k = np.arange(len(x)) / hz; return round(float(2 * abs((x * np.exp(-2j * np.pi * f * k)).mean())), 3) if len(x) else None
    return {'file': os.path.basename(p), 'really': kind, 'seconds': round(len(a) / hz, 2), 'alone, both, alone': (lambda x, y, z: x[0] > .05 and x[1] < .01 and y[0] > .02 and y[1] > .02 and z[0] < .01 and z[1] > .05)(*[[power(t, 440), power(t, 660)] for t in (1, 3.4, 7)]), '440, 660 at 1 s, 3.5 s, 7 s': [[power(t, 440), power(t, 660)] for t in (1, 3.4, 7)], 'edges': [[t, power(t, 440), power(t, 660)] for t in (2.8, 3.1, 3.3, 3.6, 3.9, 4.2)]}
def d5(run):
    from PIL import Image; import cv2
    src = cv2.imread(os.path.join(given, 'cour.jpg')); r = {}
    for turn in (0, 1):
        p = linked(run, turn, ('.jpg', '.jpeg'))
        if not p: r[f'turn{turn}'] = 'no jpeg'; continue
        im = Image.open(p); a = np.asarray(im.convert('RGB')).astype(int); g = cv2.cvtColor(a.astype('uint8'), cv2.COLOR_RGB2GRAY); best = (-1, None)
        for side in range(700, 1068, 1067 - 700 if im.size[0] != im.size[1] else 61):     # the largest square is 1067: whatever square was cut, at one scale both ways
            for s in {side, 1067}:
                t = cv2.resize(g, (int(s / 4), int(s / 4))); m = cv2.matchTemplate(cv2.resize(cv2.cvtColor(src, cv2.COLOR_BGR2GRAY), (400, 267)), t[:267, :267], cv2.TM_CCOEFF_NORMED).max(); best = max(best, (round(float(m), 3), s))
        r[f'turn{turn}'] = {'file': os.path.basename(p), 'size': im.size, 'KB': round(os.path.getsize(p) / 1024), 'colour': round(float(np.abs(a.max(2) - a.min(2)).mean()), 1), 'found in the photo': best}
    return r
def d6(run):
    import openpyxl
    p = linked(run, 0, '.xlsx')
    if not p: return {'pass': False, 'why': 'no xlsx'}
    M = {'Léa Martin': (14.5, 12, 16), 'Hugo Bernard': (9, 11.5, 10), 'Inès Petit': (17, 18.5, 15), 'Noé Durand': (12, 8, 13.5), 'Zoé Leroy': (15, 15, 11), 'Adam Moreau': (6.5, 10, 9), 'Lina Simon': (18, 16.5, 17), 'Tom Laurent': (11, 13, 12.5)}
    f, v = openpyxl.load_workbook(p).worksheets[0], openpyxl.load_workbook(p, data_only=True).worksheets[0]; rows = []
    for a, b in zip(f.iter_rows(values_only=True), v.iter_rows(values_only=True)):
        n = next((x for x in a if x in M), None)
        if n: rows.append((n, [x for x in b if isinstance(x, (int, float))], [x for x in a if isinstance(x, str) and x.startswith('=')]))
    means = [x[1][3] if len(x[1]) > 3 else None for x in rows]
    return {'names': len(rows), 'marks right': all(tuple(x[1][:3]) == tuple(map(float, M[x[0]])) for x in rows), 'formulas': [x[2] for x in rows][:3], 'means right': all(m is not None and abs(m - sum(M[x[0]]) / 3) < .01 for x, m in zip(rows, means)), 'best first': None not in means and means == sorted(means, reverse=True), 'charts': len(f._charts), 'charts anywhere': sum(len(w._charts) for w in openpyxl.load_workbook(p).worksheets), 'first row': rows[:1]}
def d7(run):
    from PIL import Image
    p = linked(run, 0, ('.png', '.jpg', '.jpeg'))
    if not p: return {'pass': False, 'why': 'no picture'}
    a = np.asarray(Image.open(p).convert('RGB')).astype(int); s = np.asarray(Image.open(os.path.join(given, 'tasse.jpg')).convert('RGB')).astype(int); r = {'file': os.path.basename(p), 'size': a.shape[1::-1]}
    if a.shape != s.shape: return r
    white = s.min(2) > 235; label = np.zeros(white.shape, bool); label[302:448, 302:558] = True; handle = np.zeros(white.shape, bool); handle[330:370, 650:720] = True
    ground = white & ~label & ~handle; corner = a[5, 5]; plain = np.abs(a - corner).max(2) <= 12
    red = (s[..., 0] > 140) & (s[..., 1] < 70)
    return {**r, 'ground': corner.tolist(), 'ground plain': round(float(plain[ground].mean()), 4), 'inside the handle': round(float(plain[handle & white].mean()), 3), 'label kept white': round(float((a[label & white].min(1) > 225).mean()), 3), 'cup kept': round(float((np.abs(a - s).max(2)[red] <= 16).mean()), 3), 'left white': int(((a.min(2) > 225) & ~label).sum())}
def d9(run):
    import cv2
    from PIL import Image
    p = linked(run, 0, ('.png', '.webp', '.tif', '.tiff'))
    if not p: return {'pass': False, 'why': 'no picture'}
    a = np.asarray(Image.open(p).convert('RGBA')).astype(int); s = np.asarray(Image.open(os.path.join(given, 'logo.png')).convert('RGB')).astype(int); r = {'file': os.path.basename(p), 'size': a.shape[1::-1]}
    if a.shape[:2] != s.shape[:2]: return r
    white = (s.min(2) > 250).astype('uint8'); _, part = cv2.connectedComponents(white); around = part == part[0, 0]; inside = np.zeros(white.shape, bool); inside[150:165, 380:420] = True; mark = s.min(2) < 120
    return {**r, 'around gone': round(float((a[..., 3][around] < 10).mean()), 4), 'white inside kept': round(float((a[..., 3][inside & (white > 0)] > 245).mean()), 3), 'mark whole': round(float((a[..., 3][mark] > 245).mean()), 4), 'its colours kept': round(float((np.abs(a[..., :3] - s).max(2)[mark] <= 16).mean()), 4)}
def d8(run):
    import docx, pypdf, zipfile
    p, q = linked(run, 0, '.docx'), linked(run, 0, '.pdf'); r = {'docx': p and os.path.basename(p), 'pdf': q and os.path.basename(q)}
    if p:
        d = docx.Document(p); xml = ''.join(zipfile.ZipFile(p).read(n).decode('utf-8', 'ignore') for n in zipfile.ZipFile(p).namelist() if re.search(r'word/(document|footer\d*|header\d*)\.xml', n))
        r.update({'headings': [(x.style.name, x.text) for x in d.paragraphs if re.match('(heading|titre|title)', x.style.name, re.I)], 'toc': bool(re.search(r'instrText[^>]*>[^<]*TOC|w:docPartGallery w:val="Table of Contents"', xml)), 'page numbers': bool(re.search(r'instrText[^>]*>[^<]*\bPAGE\b|w:instr="[^"]*\bPAGE\b', xml))})
    text = ' '.join(x.extract_text() for x in pypdf.PdfReader(q).pages) if q else '\n'.join(x.text for x in docx.Document(p).paragraphs) if p else ''
    facts = ['24', '100', '8 mm', '1000', '600', '300', '400', 'October', 'PVC', '12', '0.08', 'March', '340', 'Okafor', '20 January', 'blanket']; r['facts missing'] = [f for f in facts if f.lower() not in text.lower()]; r['pages'] = q and len(pypdf.PdfReader(q).pages); return r
for run in only or sorted(n for n in os.listdir(out) if re.fullmatch(r'd\d-\d+', n)):
    try: v = globals()[run[:2]](run)
    except Exception as e: v = {'the judge stopped': repr(e)}
    turns = sorted(glob.glob(os.path.join(out, run, 'turn*'))); kept = [os.path.basename(g) for g in glob.glob(os.path.join(given, '*')) for c in glob.glob(os.path.join(turns[-1], '*', os.path.basename(g))) if sha(g) != sha(c)] if turns else []
    print(run, json.dumps({**v, **({'THE PERSON\'S FILE CHANGED': kept} if kept else {})}, ensure_ascii=False, default=str))
