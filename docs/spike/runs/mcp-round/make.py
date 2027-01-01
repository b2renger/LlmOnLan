# The files a person gives, for apps.mjs: made here, so that the judge knows what is in them.
#   python make.py <folder>      needs PIL, numpy, soundfile
import os, sys
import numpy as np, soundfile as sf
from PIL import Image, ImageDraw, ImageFilter, ImageFont
out = sys.argv[1]; os.makedirs(out, exist_ok=True); at = lambda n: os.path.join(out, n)
font = lambda size: ImageFont.truetype(r'C:\Windows\Fonts\arialbd.ttf', size)

# programme.pdf: five A4 pages, one word of its own on each
WORDS = [('Présentation', 'capucine'), ('Horaires', 'brouette'), ('Tarifs', 'pamplemousse'), ('Accès', 'girouette'), ('Contacts', 'libellule')]
objs = ['<< /Type /Catalog /Pages 2 0 R >>', f"<< /Type /Pages /Count 5 /Kids [{' '.join(f'{4 + 2 * i} 0 R' for i in range(5))}] >>", '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>']
for i, (title, word) in enumerate(WORDS):
    body = f'BT /F1 30 Tf 70 740 Td ({i + 1}. {title}) Tj ET BT /F1 13 Tf 70 690 Td 20 TL (Le mot de cette page est {word}.) Tj T* (Portes ouvertes de l\'atelier, une page du programme.) Tj ET'
    objs += [f'<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /Font << /F1 3 0 R >> >> /Contents {5 + 2 * i} 0 R >>', f"<< /Length {len(body.encode('cp1252'))} >>\nstream\n{body}\nendstream"]
data = b'%PDF-1.4\n'; where = []
for n, o in enumerate(objs): where.append(len(data)); data += f'{n + 1} 0 obj\n{o}\nendobj\n'.encode('cp1252')
x = len(data); data += (f'xref\n0 {len(objs) + 1}\n0000000000 65535 f \n' + ''.join(f'{w:010d} 00000 n \n' for w in where) + f'trailer\n<< /Size {len(objs) + 1} /Root 1 0 R >>\nstartxref\n{x}\n%%EOF\n').encode()
open(at('programme.pdf'), 'wb').write(data)

# intro.wav, 4 s of 440 Hz, and suite.wav, 6 s of 660 Hz
for name, seconds, hz in (('intro.wav', 4, 440), ('suite.wav', 6, 660)):
    t = np.arange(int(44100 * seconds)) / 44100; s = 0.4 * np.sin(2 * np.pi * hz * t); sf.write(at(name), np.stack([s, s], 1), 44100, subtype='PCM_16')

# notes.csv, as a French spreadsheet writes it: semicolons, a comma in the numbers
MARKS = {'Léa Martin': (14.5, 12, 16), 'Hugo Bernard': (9, 11.5, 10), 'Inès Petit': (17, 18.5, 15), 'Noé Durand': (12, 8, 13.5), 'Zoé Leroy': (15, 15, 11), 'Adam Moreau': (6.5, 10, 9), 'Lina Simon': (18, 16.5, 17), 'Tom Laurent': (11, 13, 12.5)}
open(at('notes.csv'), 'w', encoding='utf-8-sig', newline='').write('Nom;Dessin;Maquette;Projet\r\n' + ''.join(f"{n};{';'.join(str(m).replace('.', ',') for m in v)}\r\n" for n, v in MARKS.items()))

# tasse.jpg: a red cup with a white label, on white, as a phone takes it (a little grain, soft edges)
k = 3; im = Image.new('RGB', (900 * k, 700 * k), (250, 250, 248)); d = ImageDraw.Draw(im)
d.ellipse([560 * k, 230 * k, 780 * k, 470 * k], fill=(196, 38, 46)); d.ellipse([605 * k, 275 * k, 735 * k, 425 * k], fill=(250, 250, 248))
d.rounded_rectangle([230 * k, 170 * k, 630 * k, 580 * k], 46 * k, fill=(205, 42, 50)); d.ellipse([230 * k, 135 * k, 630 * k, 215 * k], fill=(150, 26, 34))
d.rounded_rectangle([300 * k, 300 * k, 560 * k, 450 * k], 14 * k, fill=(252, 252, 250)); d.text((430 * k, 375 * k), 'CAFÉ', font=font(80 * k), fill=(60, 30, 30), anchor='mm')
im = im.resize((900, 700), Image.LANCZOS).filter(ImageFilter.GaussianBlur(0.6)); a = np.asarray(im).astype(float) + np.random.default_rng(7).normal(0, 1.2, (700, 900, 1)); Image.fromarray(a.clip(0, 255).astype('uint8')).save(at('tasse.jpg'), quality=92)

# cour.jpg: a coloured landscape picture with things at known places
im = Image.new('RGB', (1600, 1067)); p = np.zeros((1067, 1600, 3)); y = np.linspace(0, 1, 1067)[:, None]; p[..., 0] = 90 + 110 * y; p[..., 1] = 150 + 50 * y; p[..., 2] = 225 - 60 * y
im = Image.fromarray(p.astype('uint8')); d = ImageDraw.Draw(im); d.rectangle([0, 760, 1600, 1067], fill=(110, 140, 70)); d.rectangle([500, 380, 1100, 800], fill=(214, 150, 92)); d.polygon([(460, 380), (800, 180), (1140, 380)], fill=(160, 62, 48))
d.rectangle([740, 590, 860, 800], fill=(60, 72, 110)); d.rectangle([560, 460, 680, 560], fill=(240, 226, 150)); d.rectangle([920, 460, 1040, 560], fill=(240, 226, 150)); d.ellipse([1240, 90, 1400, 250], fill=(255, 214, 80)); d.ellipse([160, 520, 380, 800], fill=(52, 104, 58))
a = np.asarray(im.filter(ImageFilter.GaussianBlur(1))).astype(float) + np.random.default_rng(3).normal(0, 5, (1067, 1600, 3)); Image.fromarray(a.clip(0, 255).astype('uint8')).save(at('cour.jpg'), quality=93)

# notes.txt: what somebody typed during a visit
open(at('notes.txt'), 'w', encoding='utf-8').write('''visit to the fablab, 9 december 2026, 24 students of 2nd year, 3 teachers

machines we saw
- laser cutter, 100 watts, cuts plywood up to 8 mm, bed 1000 x 600 mm
- three 3d printers, PLA only, the biggest prints 300 x 300 x 400 mm
- vinyl cutter, 600 mm wide
- a cnc mill, not running, waiting for a part since october

safety
nobody uses the laser alone. two people in the room, always. extraction on before the first cut. PVC is forbidden (chlorine gas).
fire blanket next to the door

prices
laser 12 euros an hour, 3d printing 0.08 euros a gram, vinyl free if you bring your own roll

what we want to do next
book the laser on tuesday afternoons in march. ask for a training day, 6 people at a time. budget 340 euros for wood and PLA
somebody has to write to Mme Okafor before 20 january
''')
print(' '.join(sorted(os.listdir(out))))
