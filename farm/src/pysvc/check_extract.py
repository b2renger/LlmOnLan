"""The farm's document reader on files made here: what a person reads must come out, in order, with its shape.

    <the farm's .extract venv python> -X utf8 -B farm/src/pysvc/check_extract.py

No server, no model, no port, and no file left behind. Run by farm/test/run.js. Every wrong thing is printed; PASS when none.
"""
import io
import os
import sys

import docx
import openpyxl
import pptx
from pptx.util import Inches

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import server  # noqa: E402

wrong = []


def check(what, got, want):
    if got != want:
        wrong.append(what)
        print(f"FAIL {what}\n  read: {got!r}\n  want: {want!r}")


def read(name, save):
    """The lines the reader gives for a file made by `save`."""
    b = io.BytesIO()
    save(b)
    return [l for l in server._extract(b.getvalue(), name, "")[0]["page_content"].split("\n") if l.strip()]


# ---- Word: a table stays where it is
d = docx.Document()
d.add_heading("Horaires", 1)
d.add_paragraph("L'atelier ouvre selon ce tableau.")
t = d.add_table(rows=2, cols=2)
for r, row in enumerate([("Jour", "Ouverture"), ("Lundi", "9 h")]):
    for c, v in enumerate(row):
        t.cell(r, c).text = v
d.add_heading("Sécurité", 1)
d.add_paragraph("Les lunettes sont obligatoires.")
check("Word: a table is where the document has it", [l.lstrip("# ") for l in read("order.docx", d.save)],
      ["Horaires", "L'atelier ouvre selon ce tableau.", "Jour | Ouverture", "Lundi | 9 h", "Sécurité", "Les lunettes sont obligatoires."])

# ---- PowerPoint: shapes in a group, a SmartArt drawing (its text is in a part of its own, in the order of its tree), a line break
p = pptx.Presentation()
s = p.slides.add_slide(p.slide_layouts[5])
s.shapes.title.text = "Chercher\vune image"
inner = s.shapes.add_group_shape().shapes.add_group_shape()
inner.shapes.add_textbox(0, 0, Inches(1), Inches(1)).text_frame.text = "Étape 1 : choisir ses mots"
DGM = "http://schemas.openxmlformats.org/drawingml/2006/diagram"
NS = f'xmlns:dgm="{DGM}" xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"'
point = lambda i, text: f'<dgm:pt modelId="{i}"><dgm:t><a:p><a:r><a:t>{text}</a:t></a:r></a:p></dgm:t></dgm:pt>'
link = lambda a, b, n, kind='type="parOf"': f'<dgm:cxn modelId="9{a}{b}" {kind} srcId="{a}" destId="{b}" srcOrd="{n}" destOrd="0"/>'
data = (f'<dgm:dataModel {NS}><dgm:ptLst><dgm:pt modelId="0" type="doc"/>{point(1, "Le contenu")}{point(2, "Le droit")}{point(3, "Un embargo")}'
        f'{point(4, "100 articles par mois")}</dgm:ptLst><dgm:cxnLst>{link(0, 2, 1)}{link(0, 1, 0)}{link(1, 4, 0)}{link(2, 3, 0)}'
        + link(1, 3, 0, 'type="presOf"') + "</dgm:cxnLst></dgm:dataModel>")
part = pptx.opc.package.Part(pptx.opc.packuri.PackURI("/ppt/diagrams/data1.xml"), "application/vnd.openxmlformats-officedocument.drawingml.diagramData+xml", p.part.package, data.encode())
rid = s.part.relate_to(part, "http://schemas.openxmlformats.org/officeDocument/2006/relationships/diagramData")
s.shapes._spTree.append(pptx.oxml.parse_xml(
    f'<p:graphicFrame xmlns:p="http://schemas.openxmlformats.org/presentationml/2006/main" {NS}><p:nvGraphicFramePr><p:cNvPr id="77" name="d"/><p:cNvGraphicFramePr/><p:nvPr/></p:nvGraphicFramePr>'
    f'<p:xfrm><a:off x="0" y="0"/><a:ext cx="9" cy="9"/></p:xfrm><a:graphic><a:graphicData uri="{DGM}"><dgm:relIds r:dm="{rid}"/></a:graphicData></a:graphic></p:graphicFrame>'))
check("PowerPoint: groups, drawings and line breaks are read", read("deck.pptx", p.save)[1:],
      ["Chercher une image", "Étape 1 : choisir ses mots", "Le contenu", "100 articles par mois", "Le droit", "Un embargo"])

print(f"{len(wrong)} wrong" if wrong else "PASS")
sys.exit(bool(wrong))
