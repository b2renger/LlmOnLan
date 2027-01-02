"""The farm's document reader on files made here: what a person reads must come out, in order, with its shape.

    <the farm's .extract venv python> -X utf8 -B farm/src/pysvc/check_extract.py

No server, no model, no port, and no file left behind. Run by farm/test/run.js. Every wrong thing is printed; PASS when none.
"""
import datetime
import io
import os
import sys
import tempfile
import time
import tracemalloc
import types

import docx
import openpyxl
import pptx
import pymupdf
from pptx.util import Inches

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import ocr_processor  # noqa: E402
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
    return [l for d in server._extract(b.getvalue(), name, "") for l in d["page_content"].split("\n") if l.strip()]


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

# ---- Word: what is printed and not in a plain run: a form's field, an insertion under review, a text box, a footnote, a tab
W = 'xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"'
run = lambda text: f'<w:r><w:t xml:space="preserve">{text}</w:t></w:r>'
d = docx.Document()
body = lambda xml: d.element.body.insert(len(d.element.body) - 1, docx.oxml.parse_xml(xml))
body(f'<w:sdt {W}><w:sdtPr><w:docPartObj><w:docPartGallery w:val="Table of Contents"/></w:docPartObj></w:sdtPr><w:sdtContent><w:p>{run("Sommaire")}</w:p></w:sdtContent></w:sdt>')
body(f'<w:sdt {W}><w:sdtPr/><w:sdtContent><w:p>{run("Atelier bois")}</w:p></w:sdtContent></w:sdt>')
body(f'<w:p {W}>{run("Référent :")}<w:r><w:tab/></w:r><w:sdt><w:sdtContent>{run("salle 12")}</w:sdtContent></w:sdt></w:p>')
body(f'<w:p {W}><w:pPr><w:tabs><w:tab w:val="left" w:pos="100"/></w:tabs></w:pPr>{run("Ouvert le ")}<w:del w:id="1" w:author="x"><w:r><w:delText>lundi</w:delText></w:r></w:del>'
     f'<w:ins w:id="2" w:author="x">{run("mardi")}</w:ins><w:r><w:footnoteReference w:id="5"/></w:r>{run(".")}</w:p>')
body(f'<w:p {W} xmlns:mc="http://schemas.openxmlformats.org/markup-compatibility/2006">{run("Sous le plan")}<w:r><mc:AlternateContent><mc:Choice Requires="wps"><w:drawing><w:txbxContent><w:p>{run("Sortie de secours")}</w:p>'
     f'</w:txbxContent></w:drawing></mc:Choice><mc:Fallback><w:pict><w:txbxContent><w:p>{run("Sortie de secours")}</w:p></w:txbxContent></w:pict></mc:Fallback></mc:AlternateContent></w:r></w:p>')
part = docx.opc.part.Part(docx.opc.packuri.PackURI("/word/footnotes.xml"), "application/vnd.openxmlformats-officedocument.wordprocessingml.footnotes+xml",
                          f'<w:footnotes {W}><w:footnote w:type="separator" w:id="0"><w:p/></w:footnote><w:footnote w:id="5"><w:p>{run("Sauf en août")}</w:p></w:footnote></w:footnotes>'.encode(), d.part.package)
d.part.relate_to(part, "http://schemas.openxmlformats.org/officeDocument/2006/relationships/footnotes")
check("Word: everything printed is read", read("form.docx", d.save),
      ["Atelier bois", "Référent : salle 12", "Ouvert le mardi (note : Sauf en août).", "Sous le plan", "Sortie de secours"])

# ---- Excel: the column names are found under a title, and repeated; a date has no midnight; a sheet with no names is left as it is
parts = lambda lines, head, row: ([l for l in lines if l.startswith("| " + row)], lines.count(head) > 1, max(map(len, "\n".join(lines).split(head))) < 1024)
x = openpyxl.Workbook()
x.active.title = "Entrées"
for row in [["Musées de la ville"], [], ["Musée", "Date", "Entrées"], *([f"salle {r}", datetime.datetime(2025, 1, 1), r] for r in range(1, 61))]:
    x.active.append(row)
got = read("sheet.xlsx", x.save)
check("Excel: the sheet, its title, then its columns", got[:5], ["# Entrées", "Musées de la ville", "| Musée | Date | Entrées |", "|---|---|---|", "| salle 1 | 2025-01-01 | 1 |"])
check("Excel: the column names are repeated, and every row is there once", parts(got, "| Musée | Date | Entrées |", "salle "),
      ([f"| salle {r} | 2025-01-01 | {r} |" for r in range(1, 61)], True, True))
x = openpyxl.Workbook()
for row in [[1, 2.5], [3, 4]]:
    x.active.append(row)
check("Excel: numbers alone name no column", read("numbers.xlsx", x.save), ["# Sheet", "1 | 2.5", "3 | 4"])

# ---- HTML: what a browser shows; and in every format a no-break space is a space (Open WebUI's cutter drops it: "350millions")
check("HTML: entities are the characters they stand for", read("page.html", lambda b: b.write("<p>Un&nbsp;outil&#39;s &gt; 3</p>".encode())), ["Un outil's > 3"])
check("HTML: headings are marked", [l.strip() for l in read("h.html", lambda b: b.write("<h1 class=a>Règlement <b>intérieur</b></h1><p>Voici</p><h3>\n Qui le vote ?</h3>Le conseil".encode()))],
      ["# Règlement intérieur", "Voici", "### Qui le vote ?", "Le conseil"])
check("a no-break space is a space", read("note.txt", lambda b: b.write("350\u00a0millions et 3\u202f300".encode())), ["350 millions et 3 300"])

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
check("PowerPoint: titles, groups, drawings and line breaks are read", read("deck.pptx", p.save),
      ["# Slide 1: Chercher une image", "Étape 1 : choisir ses mots", "Le contenu", "100 articles par mois", "Le droit", "Un embargo"])

# ---- PDF: a table drawn on the page is rows (whose cross is it?), on a page turned on its side too; a frame around a text is a text
f = pymupdf.open()
for turn in (0, 90):
    page = f.new_page()
    page.set_rotation(turn)
    at = page.derotation_matrix
    write = lambda x, y, text, font="helv": page.insert_text(pymupdf.Point(x, y) * at, text, fontname=font, rotate=turn)
    write(60, 60, "Épreuves par diplôme")
    for r, row in enumerate([("Épreuve", "Seconde", "Bac pro"), ("Projets", "X", ""), ("Mobilité", "", "X")]):
        for c, v in enumerate(row):
            page.draw_rect(pymupdf.Rect(60 + 100 * c, 80 + 20 * r, 160 + 100 * c, 100 + 20 * r) * at)
            write(64 + 100 * c, 94 + 20 * r, v, "helv" if r else "hebo")
    for r in range(3):
        for c in range(2):
            page.draw_rect(pymupdf.Rect(60 + 100 * c, 300 + 20 * r, 160 + 100 * c, 320 + 20 * r) * at)
    write(64, 314, "À rendre")
rows = ["Épreuves par diplôme", "| Épreuve | Seconde | Bac pro |", "|---|---|---|", "| Projets | X | – |", "| Mobilité | – | X |", "À rendre"]
check("PDF: a table is read as rows", read("table.pdf", lambda b: f.save(b)), ["[Page 1]", *rows, "[Page 2]", *rows])

# ---- PDF made with a layout program (six public ones, 2027-01-01: each of these was read wrong in one of them)
server.OCR_PDF_ENGINE = "text"   # a page with few words is a page with few words here: no model is asked
def page(draw):
    """One page: draw(boxes, write). boxes: the lines of a table, by its columns' and its rows' places; write: a text at a place."""
    f = pymupdf.open()
    p = f.new_page()
    draw(lambda xs, ys: [p.draw_rect(pymupdf.Rect(x, y, x2, y2)) for x, x2 in zip(xs, xs[1:]) for y, y2 in zip(ys, ys[1:])],
         lambda x, y, text, font="helv", size=11: p.insert_text((x, y), text, fontname=font, fontsize=size))
    return read("one.pdf", lambda b: f.save(b))


def calendar(boxes, write):
    boxes([40, 60, 160, 260, 360, 380], [80, 100, 120, 140])   # white columns on both sides; the corner is empty
    for r, row in enumerate([("", "Dernier jour", "Reprise"), ("Rentrée", "", "1er septembre"), ("Toussaint", "17 octobre", "2 novembre")]):
        for c, v in enumerate(row):
            write(64 + 100 * c, 94 + 20 * r, v)
check("PDF: an empty corner, and white columns beside the table", page(calendar),
      ["|  | Dernier jour | Reprise |", "|---|---|---|", "| Rentrée | – | 1er septembre |", "| Toussaint | 17 octobre | 2 novembre |"])


def merged(boxes, write):
    boxes([60, 160, 260, 360], [80, 100, 120]), boxes([60, 160, 360], [120, 140]), boxes([60, 160, 260, 360], [140, 160])   # the third row's two cells are one
    for r, row in enumerate([("", "CAP", "Bac pro"), ("Projets", "", "X"), ("Stage", "12 semaines", ""), ("Mobilité", "", "")]):
        for c, v in enumerate(row):
            write(64 + 100 * c, 94 + 20 * r, v)
check("PDF: an empty cell has a dash, the rest of a wide one has none", page(merged),
      ["|  | CAP | Bac pro |", "|---|---|---|", "| Projets | – | X |", "| Stage | 12 semaines |  |", "| Mobilité | – | – |"])


def one_line(boxes, write):
    boxes([60, 160, 260, 360], [80, 100, 120, 140])
    write(64, 94, "Licence"), write(164, 94, "998 000" + 20 * " " + "1 006 500")   # two cells in one line of the page
    write(64, 114, "Master"), write(164, 114, "621 400"), write(264, 114, "630 600")
    write(64, 134, "Doctorat"), write(164, 134, "53 400"), write(264, 134, "53 300")
check("PDF: a line over two cells is cut where they meet", page(one_line), ["Licence | 998 000 | 1 006 500", "Master | 621 400 | 630 600", "Doctorat | 53 400 | 53 300"])


def sentence(boxes, write):
    boxes([60, 160, 260], [80, 100, 120])
    write(64, 94, "Une phrase de la page qui va plus loin"), write(64, 114, "et sa suite qui va aussi plus loin")
check("PDF: a sentence over a frame is not cut", page(sentence), ["Une phrase de la page qui va plus loin", "et sa suite qui va aussi plus loin"])


def no_lines(boxes, write):
    boxes([200, 300, 400], [80, 120, 140])
    for r, row in enumerate([("avec RMI", "134 309", "9 157"), ("avec API", "10 827", "533"), ("Total", "145 136", "9 690")]):
        for c, v in enumerate(row):
            write(64 + 140 * c if c < 2 else 304, 94 + (15 * r if r < 2 else 40), v)
check("PDF: rows that no line shows are not one row", page(no_lines), ["avec RMI", "134 309", "9 157", "avec API", "10 827", "533", "Total", "145 136", "9 690"])


def books(boxes, write):
    boxes([60, 260, 460], [80, 160, 180])
    for n, v in enumerate(["Un long titre, éd. nouvelle,", "2004", "Un autre long titre, éd.,", "2007"]):
        write(64, 94 + 18 * n, v)
    write(264, 94, "Un film"), write(64, 174, "Un roman"), write(264, 174, "Un tableau")
check("PDF: a list of books, a year alone on its line, is a cell", page(books), ["Un long titre, éd. nouvelle, 2004 Un autre long titre, éd., 2007 | Un film", "Un roman | Un tableau"])


def two_lists(boxes, write):
    boxes([60, 260], [80, 110, 140, 170, 200]), boxes([260, 460], [80, 125, 155, 185, 200])
    for n, (x, y) in enumerate([(64, 94), (64, 124), (64, 154), (64, 184), (264, 94), (264, 139), (264, 169), (264, 196)]):
        write(x, y, f"Métier {n}")
check("PDF: two lists side by side are not a table", page(two_lists), [f"Métier {n}" for n in range(8)])


def raised(boxes, write):
    write(60, 60, "3 h 30"), write(60 + pymupdf.get_text_length("3 h 30", fontsize=11), 56, "1", size=6)
check("PDF: the call of a note is not a digit of the number before it", page(raised), ["3 h 30¹"])

f = pymupdf.open()
p = f.new_page()
for c in range(2):
    for r in range(2):
        p.draw_rect(pymupdf.Rect(60 + 100 * c, 80 + 20 * r, 160 + 100 * c, 100 + 20 * r))
        p.insert_text((64 + 100 * c, 94 + 20 * r), f"case {r}{c}")
p.insert_text((60, 200), "Une ligne")
last = p.get_contents()[-1]   # its end of line written twice, as a layout program does
f.update_stream(last, f.xref_stream(last).replace(b"BT", b"/Span <</ActualText (Une ligne\\n)>> BDC BT", 1).replace(b"ET", b"ET EMC", 1))
p.insert_text((60, 212), "et la suite")
check("PDF: a line cut by hand does not hide the page's tables", read("cut.pdf", lambda b: f.save(b)), ["case 00 | case 01", "case 10 | case 11", "Une ligne", "et la suite"])
check("a word cut at the end of a line is whole again", read("cut.txt", lambda b: b.write("un métho\u00addo\u00ad\nlogue univer\u00ad \nsitaire".encode())), ["un méthodologue universitaire"])

# ---- what a document may cost, and parts of a file that are not as they should be (the review of 2027-01-01). A ceiling is for a slow
# computer: on this one each takes some tenths of a second, and the reader before took 6 s to a minute.
def in_time(name, seconds, run):
    began = time.thread_time()
    out = run()
    check(f"{name}: in less than {seconds} s", time.thread_time() - began < seconds, True)
    return out


def drawn(text, *ops):
    """A page with these drawings and this text."""
    f = pymupdf.open()
    p = f.new_page(width=800, height=800)
    for x, y, t in text:
        p.insert_text((x, y), t, fontsize=7)
    new = f.get_new_xref()
    f.update_object(new, "<<>>")
    f.update_stream(new, "\n".join(ops).encode())
    f.xref_set_key(p.xref, "Contents", "[" + " ".join(f"{n} 0 R" for n in [*p.get_contents(), new]) + "]")
    return lambda: read("drawn.pdf", lambda b: b.write(f.tobytes()))

plan = [(60, 60, "Plan du quartier")]
houses = [f"{8 * x + y % 2} {8 * y + x % 2} m {8 * x + 4} {8 * y + 1} l {8 * x + 3} {8 * y + 4} l h f" for x in range(100) for y in range(100)]
squares = [" ".join(f"{13 * x} {20 * y} 6 9 re" for x in range(60) for y in range(40)) + " f"]
paper = [f"{4 * n} 0 m {4 * n} 800 l S 0 {4 * n} m 800 {4 * n} l S" for n in range(200)]
for name, ops in (("a map", houses), ("a façade", squares), ("graph paper", paper)):
    check(f"PDF: {name} keeps its text", in_time(f"PDF: {name}", 5, drawn(plan, *ops)), ["Plan du quartier"])
cells = [(r, c) for r in range(60) for c in range(12)]   # a real table, as full as they come: each cell with its own four lines
sides = [f"{10 + 65 * c} {10 + 13 * r} m {10 + 65 * c + x} {10 + 13 * r + y} l S {75 + 65 * c} {23 + 13 * r} m {75 + 65 * c - x} {23 + 13 * r - y} l S" for r, c in cells for x, y in ((65, 0), (0, 13))]
full = drawn([(14 + 65 * c, 20 + 13 * r, f"{r}.{c}") for r, c in cells], *sides)
check("PDF: a table of 720 cells is found", full(), [" | ".join(f"{r}.{c}" for c in range(12)) for r in range(60)])
was, server.TABLES_SECONDS = getattr(server, "TABLES_SECONDS", None), 0
check("PDF: once a document has had its time, its text is read without the tables", full(), [f"{r}.{c}" for r, c in cells])
server.TABLES_SECONDS = was

f = pymupdf.open()   # turned and cropped: what was cut off stays off the picture the model sees
p = f.new_page()
for c in range(4):
    p.draw_rect(pymupdf.Rect(60 + 100 * (c % 2), 80 + 20 * (c // 2), 160 + 100 * (c % 2), 100 + 20 * (c // 2)))
    p.insert_text((64 + 100 * (c % 2), 94 + 20 * (c // 2)), f"case {c}")
p.set_cropbox(pymupdf.Rect(20, 20, 500, 700))
p.set_rotation(90)
f = pymupdf.open("pdf", f.tobytes())
server._pdf_text(f[0])
check("PDF: a page turned and cropped stays cropped", tuple(f[0].cropbox), (20, 20, 500, 700))

columns = [f"Une colonne au nom long {n}" for n in range(30)]
text = in_time("a long sheet with long names", 5, lambda: server._sheet([columns, *([f"valeur {n}"] * 30 for n in range(20000))]))
parts = text.strip().split("\n\n")
check("a sheet with long names is in parts too, its names in each, twice its length at most",
      [len(parts) > 5000, all(p.startswith("| " + " | ".join(columns)) for p in parts), sum(p.count("\n") - 1 for p in parts)], [True, True, 20000])

wb = openpyxl.Workbook()
for r in range(1, 1001):
    wb.active.cell(r, 16384, "loin")
tracemalloc.start()
check("Excel: cells far on the right are read", read("far.xlsx", wb.save), ["# Sheet"] + ["loin"] * 1000)
check("Excel: and cost their own size", tracemalloc.get_traced_memory()[1] < 100e6, True)
tracemalloc.stop()

for tag in ("<h1>titre ", "<script>x ", "<h1 x ", "< "):
    in_time(f"HTML: 60,000 times {tag!r}", 5, lambda: server._strip_html(tag * 60000))
check("HTML: the titles, and no script", server._strip_html("<h1 class='a'>Un <b>titre</b></h1><script>if (a < b) h('<h2>non</h2>')</SCRIPT ><p>Le texte</p><h2>jamais fermé").split("\n"),
      ["# Un titre", " Le texte jamais fermé"])

for name, broken in (("an order that is not a number", data.replace('srcOrd="0"', 'srcOrd="Ma phrase"').encode()), ("empty", b""), ("outside the file", None)):
    p = pptx.Presentation()
    s = p.slides.add_slide(p.slide_layouts[5])
    s.shapes.title.text = "Le titre"
    kind = "http://schemas.openxmlformats.org/officeDocument/2006/relationships/diagramData"
    rid = s.part.relate_to("http://127.0.0.1:9/d.xml", kind, is_external=True) if broken is None else s.part.relate_to(pptx.opc.package.Part(
        pptx.opc.packuri.PackURI("/ppt/diagrams/data1.xml"), "application/vnd.openxmlformats-officedocument.drawingml.diagramData+xml", p.part.package, broken), kind)
    s.shapes._spTree.append(pptx.oxml.parse_xml(
        f'<p:graphicFrame xmlns:p="http://schemas.openxmlformats.org/presentationml/2006/main" {NS}><p:nvGraphicFramePr><p:cNvPr id="77" name="d"/><p:cNvGraphicFramePr/><p:nvPr/></p:nvGraphicFramePr>'
        f'<p:xfrm><a:off x="0" y="0"/><a:ext cx="9" cy="9"/></p:xfrm><a:graphic><a:graphicData uri="{DGM}"><dgm:relIds r:dm="{rid}"/></a:graphicData></a:graphic></p:graphicFrame>'))
    check(f"PowerPoint: a SmartArt with its data {name} costs that drawing only", read("broken.pptx", p.save), ["# Slide 1: Le titre"])

W = 'xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"'
para = lambda text: f"<w:p><w:r><w:t>{text}</w:t></w:r></w:p>"
cell = lambda inside: f"<w:tc><w:tcPr/>{inside}</w:tc>"
table = lambda *rows: f"<w:tbl><w:tblPr/><w:tblGrid><w:gridCol/><w:gridCol/></w:tblGrid>{''.join(rows)}</w:tbl>"
field = lambda inside, about="": f"<w:sdt><w:sdtPr>{about}</w:sdtPr><w:sdtContent>{inside}</w:sdtContent></w:sdt>"
contents = field(para("Article 1 ... 2"), '<w:docPartObj><w:docPartGallery w:val="Table of Contents"/></w:docPartObj>')
d = docx.Document()
for x in (field(contents + para("Article 1. Les absences"), "<w:group/>"),
          table("<w:tr>" + cell(para("Nom")) + field(cell(para("Réponse A"))) + "</w:tr>", field("<w:tr>" + cell(para("Prénom")) + cell(para("Réponse B")) + "</w:tr>")),
          table("<w:tr>" + cell(para("Emploi du temps") + table("<w:tr>" + cell(para("Lundi")) + cell(para("Atelier bois")) + "</w:tr>") + para("")) + "</w:tr>")):
    d.element.body.insert(len(d.element.body) - 1, docx.oxml.parse_xml(x.replace(">", f" {W}>", 1)))
check("Word: a document in one control with its table of contents, a form's cells and rows, a table in a cell", read("form.docx", d.save),
      ["Article 1. Les absences", "Nom | Réponse A", "Prénom | Réponse B", "Emploi du temps", "Lundi", "Atelier bois"])
call = docx.oxml.parse_xml(f'<w:p {W}><w:r><w:t>Un texte</w:t></w:r>' + '<w:r><w:footnoteReference w:id="2"/></w:r>' * 1000 + "</w:p>")
check("Word: a note called a thousand times is read once", server._word_text(call, {("footnote", "2"): "la note"}), "Un texte (note : la note)")


# ---- a scanned page's model: kept off the graphics card when its free room is for other programs (OCR_OFF_CARD), and only then
sent = []
ocr_processor.requests.post = lambda url, json, timeout: sent.append(json) or types.SimpleNamespace(raise_for_status=lambda: None, json=lambda: {"response": "lu"})
with tempfile.TemporaryDirectory() as tmp:
    scan = pymupdf.open()
    scan.new_page(width=40, height=40)
    scan.save(os.path.join(tmp, "a.pdf"))
    scan[0].get_pixmap().save(os.path.join(tmp, "a.png"))
    for off in (True, False):
        reader = ocr_processor.OCRProcessor(model_name="m", base_url="http://127.0.0.1:9", off_card=off)
        for name in ("a.pdf", "a.png"):
            reader.process_image(os.path.join(tmp, name), preprocess=False)
check("a scan's request, a PDF then a picture", [m.get("options") for m in sent], [{"num_gpu": 0}, {"num_gpu": 0}, None, None])

print(f"{len(wrong)} wrong" if wrong else "PASS")
sys.exit(bool(wrong))
