"""
lol-extract — an Open WebUI "External Document Loader" for the LlmOnLan farm.

One shared document-extraction service on the farm box. Each client's OWUI is
configured (by the shell's config-bridge, from the beacon) with:

    CONTENT_EXTRACTION_ENGINE = external
    EXTERNAL_DOCUMENT_LOADER_URL = http://<farm>:<port>
    EXTERNAL_DOCUMENT_LOADER_API_KEY = <key>

so on every uploaded file OWUI does (verified against open-webui v0.10.2,
backend/open_webui/retrieval/loaders/external_document.py):

    PUT  {URL}/process        body = raw file bytes
    headers: Content-Type: <mime>, Authorization: Bearer <key>, X-Filename: <urlquoted name>

and expects back a JSON list of {"page_content": str, "metadata": {...}} (one per
page). This is the ONLY way an external service ever receives an uploaded file in
OWUI 0.10.2 — external OpenAPI *tool servers* never get the bytes — so both the
"searchable scanned docs (RAG)" and the "vision-model OCR transcript" goals funnel
through this single engine, which routes internally:

  • images + scanned / image-only PDF pages  -> Ollama-OCR (a vision model on the
    farm's LOCAL Ollama /api/generate) -> structured markdown.
  • born-digital PDFs / docx / plaintext / html -> fast local text extraction.
  • (optional, OCR_DOCLING=1) Docling in-process for richer office/table fidelity.

Env (set by farm/src/extract.js spawnExtract):
  EXTRACT_API_KEY  bearer token OWUI must send (matches the beacon-advertised key)
  EXTRACT_PORT     bind port (informational; uvicorn is launched with --port)
  OCR_MODEL        vision model tag for Ollama-OCR (e.g. gemma4:12b)
  OCR_OLLAMA_URL   the local Ollama NATIVE generate endpoint (…:11434/api/generate)
  OCR_OFF_CARD     1: the model stays in the computer's memory (num_gpu 0), the card's free room is for other programs
  OCR_FORMAT       markdown|text|json|structured|key_value|table (default markdown)
  OCR_PDF_ENGINE   auto|vision|text (default auto: per page — a substantial text
                   layer is used as-is, a page without one is vision-OCR'd, and a
                   text page that ALSO carries big raster images gets a HYBRID
                   text+vision pass so figures/diagrams aren't silently dropped)
  OCR_PREPROCESS   "1" to enable Ollama-OCR's cv2 binarization (default off — a raw
                   image usually reads better on a vision LLM)
  OCR_DOCLING      "1" to route non-image docs through Docling (must be installed)
  OCR_CONCURRENCY  vision calls to Ollama at once (default 1; the rest WAIT their turn) —
                   not set by extract.js: inherited from the farm's own environment
"""

import asyncio
import html
import os
import re
import hmac
import time
import shutil
import tempfile
import threading
import urllib.parse

import pymupdf
from fastapi import FastAPI, Request, HTTPException
from starlette.concurrency import run_in_threadpool

from ocr_processor import OCRProcessor

# ---- config from env (set once by extract.js spawnExtract) ------------------
KEY = os.environ.get("EXTRACT_API_KEY", "")
OCR_MODEL = os.environ.get("OCR_MODEL", "llama3.2-vision:11b")
OCR_OLLAMA_URL = os.environ.get("OCR_OLLAMA_URL", "http://127.0.0.1:11434/api/generate")
OCR_FORMAT = os.environ.get("OCR_FORMAT", "markdown")
OCR_PDF_ENGINE = os.environ.get("OCR_PDF_ENGINE", "auto")   # auto | vision | text
OCR_PREPROCESS = os.environ.get("OCR_PREPROCESS", "0") == "1"
OCR_DOCLING = os.environ.get("OCR_DOCLING", "0") == "1"
# Read timeout (seconds) for the Ollama call — a non-stream vision generate sends
# nothing until done, so this bounds total per-page generation before we give up and
# free the worker (a stalled Ollama would otherwise hold a threadpool token forever).
OCR_HTTP_TIMEOUT = int(os.environ.get("OCR_HTTP_TIMEOUT", "600"))

# One upload and one PDF have caps, so one document cannot hold the shared GPU for an hour (plans ▸ Next 2; the owner's
# numbers, 2026-11-13): past MAX_PAGES the rest of a PDF is not read and a last page says so; past MAX_BYTES the upload
# is refused (413) before or while it is read, as speech to text does with its 25 MB.
MAX_PAGES = max(1, int(os.environ.get("OCR_MAX_PAGES", "200")))
MAX_BYTES = max(1, int(os.environ.get("OCR_MAX_MB", "100"))) * 1024 * 1024

OCR = OCRProcessor(model_name=OCR_MODEL, base_url=OCR_OLLAMA_URL, request_timeout=(10, OCR_HTTP_TIMEOUT), off_card=os.environ.get("OCR_OFF_CARD") == "1")

# The vision calls are the GPU work, and they bypass the seat gate: thirty people dropping
# scans at a workshop would otherwise stack thirty vision generations on the card the chat
# engine serves from (multi-user plan 0.4). So they take turns. A page WAITS for its turn,
# never a 429 (in OWUI a refusal is a failed upload, and its loader sets no timeout); waiters
# are woken oldest first. Text-layer pages and office files never touch it.
# ponytail: a waiting page holds one of the threadpool's 40 threads; past ~40 queued scans a
# text upload waits for a thread too. A real queue outside the threadpool if that ever bites.
OCR_CONCURRENCY = max(1, int(os.environ.get("OCR_CONCURRENCY", "1")))
_vision_turn = threading.BoundedSemaphore(OCR_CONCURRENCY)
_tables_turn = threading.Lock()   # an older pymupdf keeps the page it searches for tables in globals, and two documents can be read at once

IMAGE_EXTS = {".png", ".jpg", ".jpeg", ".webp", ".tif", ".tiff", ".bmp", ".gif"}
TEXT_EXTS = {".txt", ".md", ".markdown", ".csv", ".tsv", ".log", ".rst"}
HTML_EXTS = {".html", ".htm"}
# Content-Type → extension fallback when X-Filename carries no usable suffix.
CT_EXT = {
    "image/png": ".png", "image/jpeg": ".jpg", "image/webp": ".webp",
    "image/tiff": ".tiff", "image/bmp": ".bmp", "image/gif": ".gif",
    "application/pdf": ".pdf",
    "text/plain": ".txt", "text/markdown": ".md", "text/csv": ".csv",
    "text/html": ".html",
    "application/vnd.openxmlformats-officedocument.wordprocessingml.document": ".docx",
    "application/vnd.openxmlformats-officedocument.presentationml.presentation": ".pptx",
    "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet": ".xlsx",
}

app = FastAPI(title="lol-extract", docs_url=None, redoc_url=None)

_docling_conv = None


def _docling_converter():
    """Lazily build (and cache) a Docling converter — importing docling pulls a
    heavy tree, so we only touch it when OCR_DOCLING is on and a doc arrives."""
    global _docling_conv
    if _docling_conv is None:
        from docling.document_converter import DocumentConverter
        _docling_conv = DocumentConverter()
    return _docling_conv


# Open WebUI's cutter drops every character that does not print, and a no-break space is one: "350 millions" was searched as "350millions".
_SPACES = dict.fromkeys((0xA0, 0x2007, 0x2009, 0x202F), " ")


def _page(content, page, source, engine):
    # A soft hyphen is where a word was cut at the end of a line (a layout program writes one): the word is made whole.
    return {"page_content": re.sub(r"\u00ad\s*", "", content or "").translate(_SPACES), "metadata": {"page": page, "source": source, "engine": engine}}


def _ext(filename, content_type):
    ext = os.path.splitext(filename or "")[1].lower()
    if ext:
        return ext
    return CT_EXT.get((content_type or "").split(";")[0].strip().lower(), "")


def _read_text(path):
    with open(path, "rb") as f:
        return f.read().decode("utf-8", errors="replace")


def _elements(s, names, write):
    """s with each element of these names as write(name, what is inside) gives it. One pass: a tag opened a thousand times
    and never closed is looked for once, not a thousand times to the end of the page."""
    marks = [(*m.span(), m[1], m[2].lower()) for m in re.finditer(rf"(?i)<(/?)({names})\b[^<>]*>", s)]
    last = {name: start for start, _, closing, name in marks if closing}
    out, at, opened = [], 0, None
    for start, end, closing, name in marks:
        if opened is None and not closing and last.get(name, -1) > start:
            opened = start, end, name
        elif opened and closing and name == opened[2]:
            out += [s[at:opened[0]], write(name, s[opened[1]:start])]
            at, opened = end, None
    return "".join([*out, s[at:]])


def _no_tags(s):
    end = s.rfind(">") + 1   # after it no tag is closed
    return re.sub(r"<[^>]+>", " ", s[:end]) + s[end:]


def _strip_html(s):
    s = _elements(s, "script|style", lambda name, inside: " ")
    s = _elements(s, "h[1-6]", lambda name, inside: f"\n\n{'#' * int(name[1])} {' '.join(_no_tags(inside).split())}\n")
    s = html.unescape(_no_tags(s)).replace("\xa0", " ")
    s = re.sub(r"[ \t]{2,}", " ", s)
    return s.strip()


def _or_nothing(what, read, nothing):
    """A part of a file that is not as it should be costs that part, never the document. The log gets the fault's type: its words can be the person's."""
    try:
        return read()
    except Exception as e:
        print(f"{what} could not be read ({type(e).__name__}); the rest is kept", flush=True)
        return nothing


def _word_tag(e):
    return e.tag.rsplit("}", 1)[-1] if isinstance(e.tag, str) else ""


def _word_text(el, notes):
    """What is printed in a paragraph, whatever wraps it: a link, a form's field, an insertion under review (python-docx
    gives the plain runs and the links only). A note is read at its call; a text box is read apart (_word_boxes)."""
    out = ""
    for e in el:
        tag = _word_tag(e)
        if tag == "t":
            out += e.text or ""
        elif tag in ("tab", "br", "cr"):
            out += " " if tag == "tab" else "\n"
        elif tag == "noBreakHyphen":
            out += "-"
        elif tag in ("footnoteReference", "endnoteReference"):
            note = notes.pop((tag[:-9], e.get(e.tag.rsplit("}", 1)[0] + "}id")), "")   # once: a file can call one note a thousand times
            out += f" (note : {note})" if note else ""
        elif tag not in ("pPr", "rPr", "sdtPr", "moveFrom", "txbxContent", "Fallback"):
            out += _word_text(e, notes)
    return out


def _word_boxes(el):
    """The text boxes anchored in a paragraph. Word writes each one twice, the second time (Fallback) for old programs."""
    for e in el:
        tag = _word_tag(e)
        if tag == "txbxContent":
            yield e
        elif tag != "Fallback":
            yield from _word_boxes(e)


def _word_blocks(el):
    """The paragraphs and the tables in the order of the page: a table stays under the sentence that introduces it."""
    for e in el:
        tag = _word_tag(e)
        if tag in ("p", "tbl"):
            yield tag, e
            for box in _word_boxes(e) if tag == "p" else ():
                yield from _word_blocks(box)
        # A table of contents repeats the headings with the numbers of pages that are not in the text: left out (the control that
        # says it is one, not one that holds a whole document and its table of contents).
        elif tag in ("sdt", "sdtContent", "ins", "customXml") and not any(
                _word_tag(g) == "docPartGallery" and "Table of Contents" in g.attrib.values()
                for own in e if _word_tag(own) == "sdtPr" for g in own.iter()):
            yield from _word_blocks(e)


def _word_cells(table):
    """A cell or a row that is itself a form's field is put back in its place: python-docx doesn't see it."""
    for e in reversed(list(table.iter())):
        if _word_tag(e) == "sdtContent" and any(_word_tag(x) in ("tc", "tr") for x in e):
            field = e.getparent()
            for x in list(e):
                field.addprevious(x)
            field.getparent().remove(field)


def _word_lines(el):
    """The paragraphs of a cell, those of a table inside it too."""
    for tag, e in _word_blocks(el):
        if tag == "p":
            yield e
        else:
            for row in e:
                for cell in row:
                    yield from _word_lines(cell)


def _word_notes(part):
    """{("footnote" or "endnote", id): text}, from their own parts of the file."""
    from lxml import etree
    out = {}
    for rel in part.rels.values():
        kind = rel.reltype.rsplit("/", 1)[-1]
        if kind in ("footnotes", "endnotes") and not rel.is_external:
            for n in etree.fromstring(rel.target_part.blob, etree.XMLParser(resolve_entities=False)):
                if _word_tag(n) == kind[:-1]:
                    text = " ".join(_word_text(n, {}).split())
                    out[kind[:-1], n.get(n.tag.rsplit("}", 1)[0] + "}id")] = text
    return out


def _extract_docx(path):
    import docx  # python-docx
    d = docx.Document(path)
    notes = _or_nothing("the notes of a Word file", lambda: _word_notes(d.part), {})
    parts = []
    for tag, e in _word_blocks(d.element.body):
        if tag == "p":
            parts.append(_word_text(e, notes).strip())
            continue
        _word_cells(e)
        for row in docx.table.Table(e, d).rows:
            cells = ["\n".join(filter(None, (_word_text(x, notes).strip() for x in _word_lines(c._tc)))) for c in row.cells]
            if any(cells):
                parts.append(" | ".join(cells))
    return "\n".join(filter(None, parts))


def _smartart(blob):
    """The text of a SmartArt drawing, in the order of its tree (its own part of the file, not the slide's)."""
    from lxml import etree
    dgm, a = "{http://schemas.openxmlformats.org/drawingml/2006/diagram}", "{http://schemas.openxmlformats.org/drawingml/2006/main}"
    root = etree.fromstring(blob, etree.XMLParser(resolve_entities=False))
    points = {p.get("modelId"): p for p in root.iter(dgm + "pt")}
    under = {}
    for c in root.iter(dgm + "cxn"):
        if c.get("type", "parOf") == "parOf":
            under.setdefault(c.get("srcId"), []).append((int(c.get("srcOrd", 0)), c.get("destId")))
    lines, todo = [], [i for i, p in points.items() if p.get("type") == "doc"]
    while todo:
        i = todo.pop()
        if i in points:
            lines += ["".join(t.text or "" for t in p.iter(a + "t")).strip() for p in points.pop(i).iter(a + "p")]
        todo += [d for _, d in sorted(under.pop(i, []), reverse=True)]
    return [t for t in lines if t]


def _shape_lines(shapes):
    """What a slide says, shape by shape: inside the groups too, and in its SmartArt."""
    for shape in shapes:
        if hasattr(shape, "shapes"):   # a group
            yield from _shape_lines(shape.shapes)
            continue
        if shape.has_text_frame:
            for para in shape.text_frame.paragraphs:
                # A line break inside a paragraph is a space; a field (the slide's number, the date) is left out.
                yield " ".join("".join(x if isinstance(x, str) else " " for x in para._p.xpath("a:r/a:t/text() | a:br")).split())
        if shape.has_table:
            for row in shape.table.rows:
                cells = [c.text.strip() for c in row.cells]
                yield " | ".join(cells) if any(cells) else ""
        for e in shape._element.iter("{http://schemas.openxmlformats.org/drawingml/2006/diagram}relIds"):
            rid = e.get("{http://schemas.openxmlformats.org/officeDocument/2006/relationships}dm")
            if rid in shape.part.rels:
                yield from _or_nothing("a SmartArt", lambda: _smartart(shape.part.related_part(rid).blob), [])


def _extract_pptx(path):
    from pptx import Presentation  # python-pptx
    prs = Presentation(path)
    slides = []
    for i, slide in enumerate(prs.slides, 1):
        title = slide.shapes.title
        name = " ".join(_shape_lines([title])).strip() if title is not None else ""
        rest = [s for s in slide.shapes if title is None or s._element is not title._element]
        slides.append("\n".join([f"# Slide {i}" + (f": {name}" if name else ""), *filter(None, _shape_lines(rest))]))
    return "\n\n".join(slides)


# Open WebUI cuts a text into pieces of 1,024 characters for its search: a longer sheet is given in parts that each fit in one.
SHEET_PART = 900


def _sheet(rows, n=None):
    """A sheet's rows as lines. When its columns have names (row n, when it is known) it is a Markdown table, the names said again at the head of each part."""
    cells = [["" if v is None else str(v).removesuffix(" 00:00:00").strip() for v in r] for r in rows]   # a date is stored with a midnight
    full = [sum(map(bool, r)) for r in cells]
    wide = max((i + 1 for r in cells for i, c in enumerate(r) if c), default=0)
    # The names: the first line about as full as the fullest (a title above has one cell), mostly words, none said again in its column.
    if n is None:
        n = next((i for i, f in enumerate(full[:10]) if f > 1 and f >= 0.7 * max(full)), None)
    if n is None or n + 1 == len(rows) or 2 * sum(isinstance(v, str) for v in rows[n]) <= full[n] \
            or any(a and a == b for r in cells[n + 1:] for a, b in zip(cells[n], r)):
        return "\n".join(" | ".join(r[:wide]) for r in cells)
    line = lambda r: "| " + " | ".join(c.replace("|", "\\|").replace("\n", "<br>") for c in r[:wide]) + " |"
    head = line(cells[n]) + "\n" + "|---" * wide + "|"
    parts, size = [[head]], len(head)
    for row in map(line, cells[n + 1:]):
        # Long names are said again less often: they never take more than half of the text.
        if size + len(row) > max(SHEET_PART, 2 * len(head)) and len(parts[-1]) > 1:
            parts.append([head])
            size = len(head)
        parts[-1].append(row)
        size += len(row) + 1
    return "\n".join([*(" | ".join(filter(None, r)) for r in cells[:n]), "", "\n\n".join(map("\n".join, parts))])


def _extract_xlsx(path):
    import openpyxl
    wb = openpyxl.load_workbook(path, read_only=True, data_only=True)
    parts = []
    for ws in wb.worksheets:
        parts.append(f"# {ws.title}")
        # Only the cells with something in them, and the columns that have one: a cell far on the right (Excel has 16,384 columns) costs itself.
        rows = [r for r in ({i: v for i, v in enumerate(r) if v is not None and str(v).strip()} for r in ws.iter_rows(values_only=True)) if r]
        used = sorted({i for r in rows for i in r})
        if len(used) * len(rows) > max(1_000_000, 20 * sum(map(len, rows))):   # almost all blanks: they aren't written
            parts.append("\n".join(" | ".join(str(v).strip() for v in r.values()) for r in rows))
        else:
            parts.append(_sheet([[r.get(i) for i in used] for r in rows]))
    wb.close()
    return "\n".join(parts)


def _ocr_image(path):
    """Run a vision-model OCR pass. Ollama-OCR never raises — it returns an
    'Error processing image: …' string — so surface that as a 502 (Ollama down /
    model missing) rather than silently ingesting the error text."""
    with _vision_turn:
        res = OCR.process_image(path, format_type=OCR_FORMAT, preprocess=OCR_PREPROCESS)
    if isinstance(res, str) and res.startswith("Error processing image:"):
        raise HTTPException(status_code=502, detail=res)
    return res


# `auto` PDF routing: a page with fewer text-layer chars than this is treated as
# scanned (vision OCR); a page above it that still carries big raster images gets a
# HYBRID pass (text layer + vision) so figures/diagrams aren't silently dropped —
# the failure mode that plain "text layer wins" had on design docs/slides.
PDF_MIN_TEXT_CHARS = 32
PDF_HYBRID_IMG_COVERAGE = 0.2   # ≥20% of the page area under raster images → hybrid


def _image_coverage(page):
    """Fraction of the page area covered by raster images (0..1). Vector-drawn
    charts aren't images and don't count — force OCR_PDF_ENGINE=vision for those."""
    try:
        area = page.rect.get_area()
        if not area:
            return 0.0
        covered = sum((pymupdf.Rect(im["bbox"]) & page.rect).get_area()
                      for im in page.get_image_info())
        return min(1.0, covered / area)
    except Exception:
        return 0.0


def _render_page(page, workdir, i):
    pix = page.get_pixmap(matrix=pymupdf.Matrix(2, 2))  # ~144 DPI
    png = os.path.join(workdir, f"page{i}.png")
    pix.save(png)
    return png


os.environ.setdefault("PYMUPDF_SUGGEST_LAYOUT_ANALYZER", "0")   # its advertisement for another package, at the first table searched


_RAISED = str.maketrans("0123456789+-−–", "⁰¹²³⁴⁵⁶⁷⁸⁹⁺⁻⁻⁻")


def _raise(s):
    """A raised number keeps its height: "3 h 30¹", the call of a note, was read "3 h 301"."""
    raised = s["flags"] & pymupdf.TEXT_FONT_SUPERSCRIPT and re.fullmatch(r"[\d,+−–-]+\s*", s["text"])
    return s["text"].translate(_RAISED) if raised else s["text"]


# A page is searched for its tables when its drawings have at most this many strokes along the page, and crossings between them: the
# search compares each with every other. Within the limits a real page took 2.5 s at most (a table of 72 rows and 40 columns), one made
# to be slow 4.4 s; above them a map of 10,000 houses took 11 s, 2,400 small squares 6 s. Measured on 88 public PDFs (1,391 pages, 2027-01-01):
# at most 599 and 1,325, 748 where there is a table. Lost: a table on a page that is also such a drawing; its text is kept, line by line.
STROKES, CROSSINGS = 2000, 3000
DRAWING_BYTES = 1_000_000   # a page longer than this isn't even counted (the longest real one: 428,448; 500,000 houses take 2 s and 744 MB to list)
PAGE_CHARS = 30_000         # nor searched one with more text than this (the fullest real one: 7,388): each character is listed for the search
TABLES_SECONDS = 60         # the reading of one document, tables and all: 200 pages like the slowest real one (0.25 s) take 50 s; the pages after it are read without


def _is_drawing(page):
    """Is this page too much of a drawing (a map, a façade, graph paper) to be searched for tables?"""
    doc = page.parent
    if sum(len(doc.xref_stream(x) or b"") for x in {*page.get_contents(), *(x[0] for x in doc.get_page_xobjects(page.number))}) > DRAWING_BYTES:
        return True
    strokes, down, across = 0, {}, {}   # by the line they are on, 3 points wide as in the search
    for p in page.get_cdrawings():
        along = False
        for kind, *at in p.get("items", ()):
            if kind == "re":
                x0, y0, x1, y1 = at[0]
                sides = ((x0, y0), (x1, y0)), ((x1, y0), (x1, y1)), ((x1, y1), (x0, y1)), ((x0, y1), (x0, y0))
            elif kind == "qu":
                ul, ur, ll, lr = at[0]
                sides = (ul, ur), (ur, lr), (lr, ll), (ll, ul)
            else:
                sides = (at,) if kind == "l" else ()
            for (x0, y0), (x1, y1) in sides:
                for lines, a, b, c, d in ((down, x0, x1, y0, y1), (across, y0, y1, x0, x1)):
                    if abs(a - b) <= 3:
                        along = True
                        lines.setdefault(round(a / 3), []).append((min(c, d), max(c, d)))
        strokes += not along   # a shape with none costs the search as much as one
    for lines in (down, across):
        for at, pieces in lines.items():   # the pieces of one stroke are one
            whole = []
            for a, b in sorted(pieces):
                if whole and a <= whole[-1][1] + 3:
                    whole[-1][1] = max(b, whole[-1][1])
                else:
                    whole.append([a, b])
            lines[at] = whole
            strokes += len(whole)
    return strokes > STROKES or CROSSINGS < sum(
        top - 3 <= 3 * y <= bottom + 3 and left - 3 <= 3 * x <= right + 3
        for x, tall in down.items() for top, bottom in tall for y, wide in across.items() for left, right in wide)


def _cut(line, cells):
    """A line of the page that runs over several cells, cut where they meet. Only where its words stand clearly further apart
    than inside the cells: in a sentence that runs over a frame they don't, and it stays whole."""
    _, _, y, height, text, bold, words = line
    at = [next((i for i, c in enumerate(cells) if c[0] <= (x0 + x1) / 2 <= c[2]), None) for x0, x1, _ in words]
    gaps = [(b[0] - a[1], i != j) for a, b, i, j in zip(words, words[1:], at, at[1:])]
    if None in at or "".join(w for _, _, w in words) != "".join(text.split()) \
            or min((g for g, over in gaps if over), default=0) < 1.5 * max((g for g, over in gaps if not over), default=height / 4):
        return [line]
    parts = []
    for (x0, x1, w), i, before in zip(words, at, [None, *at]):
        if i != before:
            parts.append((x0, x1, y, height, w, bold, ()))
        else:
            parts[-1] = (parts[-1][0], x1, y, height, parts[-1][4] + " " + w, bold, ())
    return parts


def _table(t, lines):
    """The page's lines with this table's put together as rows, its cells made of those lines: nothing is lost. None when it isn't
    a table, and its text stays as it is."""
    left, top, right, bottom = t.bbox
    rows = [[[] for _ in row.cells] for row in t.rows]
    cells = [(r, i, c) for r, row in enumerate(t.rows) for i, c in enumerate(row.cells) if c]
    levels = {}   # the cells at a height
    out, first = [], None
    for l in lines:
        x0, x1, y = l[:3]
        if not (left <= (x0 + x1) / 2 <= right and top <= y <= bottom):
            out.append(l)
            continue
        if first is None:
            first = len(out)
            out.append(None)
        if y not in levels:
            levels[y] = [(r, i, c) for r, i, c in cells if c[1] <= y < c[3]]
        level = levels[y]
        home = lambda p: [rows[r][i] for r, i, c in level if c[0] - 3 < p[0] and p[1] < c[2] + 3]
        for p in [l] if home(l) else _cut(l, [c for _, _, c in level]):
            if len(home(p)) != 1:   # a sentence of the page runs over two cells
                return None
            home(p)[0].append(p)
    number = lambda l: bool(re.fullmatch(r"[-–−+\s]*\d[\d\s.,%]*", l[4]))
    if any(len(c) > 1 and all(map(number, c)) for row in rows for c in row):   # rows that no line shows
        return None
    said = [[" ".join(" ".join(l[4] for l in c).split()) for c in row] for row in rows]
    used = [i for i, c in enumerate(zip(*said)) if any(c)]   # the others are the white beside a coloured table
    said = [[r[i] for i in used] for r in said if any(r)]
    # A frame around a text: one column, or mostly empty.
    if min(len(said), len(used)) < 2 or 2 * sum(bool(c) for r in said for c in r) < t.row_count * (used[-1] + 1 - used[0]):
        return None
    # Two lists side by side: each has its own lines, out of step with the other's.
    begins = [[bool(row.cells[i]) for i in used] for row in t.rows]
    if len(used) == 2 and sum(sorted(pair) == [[False, True], [True, False]] for pair in zip(begins, begins[1:])) > 2:
        return None
    # The names of the columns are short, and in bold or around an empty corner. Any other first line is a row like the next.
    bold = all(l[5] for c in next(filter(any, rows)) for l in c) and any(map(str.isalpha, "".join(said[0])))
    names = all(len(c) < 100 for c in said[0]) and (bold or not said[0][0] and all(said[0][1:]))
    if names:   # an empty cell says so: between two bars, a model counts them wrong. One merged with its neighbour, or with the page before, stays empty.
        there = [[bool(row.cells[i]) for i in used] for row, c in zip(t.rows, rows) if any(c)]
        said[1:] = [[c or "–" * b for c, b in zip(*r)] for r in zip(said[1:], there[1:])]
    table = _sheet(said, 0).strip() if names else "\n".join(map(" | ".join, said))
    out[first] = (left, right, top, 0, f"\n{table}\n", False, ())
    return out


def _pdf_text(page, search=True):
    """A page's text, each table drawn on it written as rows."""
    text = page.get_text("text").strip()
    written = lambda l, span=lambda s: s["text"]: "".join(map(span, l["spans"])).rstrip("\n")   # a line cut by hand in a layout program ends twice
    raw = [((b["number"], n), l) for b in page.get_text("dict", flags=pymupdf.TEXTFLAGS_TEXT)["blocks"] for n, l in enumerate(b.get("lines", [])) if written(l)]
    if "\n".join(written(l) for _, l in raw).strip() != text:   # a script (Arabic) whose lines lose a sign here
        return text
    turn, tables, words = page.rotation_matrix, [], {}
    try:
        # A page both turned and cropped is not searched: the search undoes the crop, and the picture of the page would show what was cut off.
        if search and 0 < len(text) <= PAGE_CHARS and not (page.rotation and page.cropbox != page.mediabox) and not _is_drawing(page):
            with _tables_turn:
                tables = [t for t in page.find_tables().tables if t.row_count > 1 < t.col_count]
        for x0, y0, x1, y1, word, block, line, _ in page.get_text("words", flags=pymupdf.TEXTFLAGS_TEXT) if tables else ():
            box = pymupdf.Rect(x0, y0, x1, y1) * turn
            words.setdefault((block, line), []).append((box.x0, box.x1, word))
    except Exception as e:   # costs the page its tables, never the document its text
        print(f"page {page.number + 1}: the search for tables failed ({type(e).__name__}); its text is kept", flush=True)
    lines = []
    for key, l in raw:
        box = pymupdf.Rect(l["bbox"]) * turn
        lines.append((box.x0, box.x1, (box.y0 + box.y1) / 2, box.height, written(l, _raise),
                      all(s["flags"] & pymupdf.TEXT_FONT_BOLD for s in l["spans"] if s["text"].strip()), words.get(key, ())))
    for t in tables:
        lines = _or_nothing("a table", lambda: _table(t, lines), None) or lines
    return "\n".join(l[4] for l in lines).strip()


def _extract_pdf(src, filename, workdir, stop=None):
    """Per page: the embedded text layer when it's substantial (born-digital),
    vision OCR when it isn't (scanned), and BOTH when a real text layer coexists
    with large images (the text alone would drop the figures). OCR_PDF_ENGINE
    forces text-only or vision-only. `stop` (a threading.Event) is set when the
    client has gone: the next page is not read, so one abandoned PDF stops
    holding the shared GPU (plans ▸ Next 2)."""
    doc = pymupdf.open(src)
    out, spent = [], 0
    try:
        # Multi-page docs get a "[Page N]" header on every page's content: it makes
        # per-page coverage VISIBLE in OWUI's extracted-text preview, and it lets a
        # page-targeted question ("what's on page 5?") actually retrieve that page's
        # chunks — page numbers otherwise exist only in metadata RAG can't match on.
        multi = doc.page_count > 1
        label = (lambda i, c: f"[Page {i + 1}]\n{c}") if multi else (lambda i, c: c)
        for i in range(min(doc.page_count, MAX_PAGES)):
            if stop is not None and stop.is_set():
                print(f"document: the client left; stopped after {i} of {doc.page_count} page(s)", flush=True)
                raise HTTPException(status_code=499, detail="The client closed the request; extraction stopped.")
            page = doc[i]
            # thread_time: this document's own work, not its wait for another's
            began, search = time.thread_time(), spent < TABLES_SECONDS
            text = _pdf_text(page, search)
            spent += time.thread_time() - began
            if search and spent >= TABLES_SECONDS:
                print(f"document: its tables took {TABLES_SECONDS} s to look for; the pages after page {i + 1} are read without", flush=True)
            if OCR_PDF_ENGINE == "text":
                mode = "text"
            elif OCR_PDF_ENGINE == "vision":
                mode = "vision"
            elif len(text) < PDF_MIN_TEXT_CHARS:   # auto: no real text layer → scanned
                mode = "vision"
            elif _image_coverage(page) >= PDF_HYBRID_IMG_COVERAGE:
                mode = "hybrid"
            else:
                mode = "text"
            if mode == "vision":
                out.append(_page(label(i, _ocr_image(_render_page(page, workdir, i))), i + 1, filename, "vision"))
            elif mode == "hybrid":
                # A vision failure here only loses the figure text — keep the page's
                # text layer rather than failing the whole document.
                try:
                    ocr = _ocr_image(_render_page(page, workdir, i))
                    out.append(_page(label(i, f"{text}\n\n[Page image content]\n{ocr}"), i + 1, filename, "text+vision"))
                except HTTPException as e:
                    print(f"page {i + 1}: hybrid vision pass failed ({e.detail}); kept the text layer", flush=True)
                    out.append(_page(label(i, text), i + 1, filename, "text"))
            else:
                out.append(_page(label(i, text), i + 1, filename, "text"))
        if doc.page_count > MAX_PAGES:
            print(f"document: {doc.page_count} pages; read the first {MAX_PAGES}", flush=True)
            out.append(_page(f"[Pages {MAX_PAGES + 1} to {doc.page_count} were not read: the farm reads at most "
                             f"{MAX_PAGES} pages of one PDF. Split the file to ask about the rest.]",
                             MAX_PAGES + 1, filename, "text"))
    finally:
        doc.close()
    return out or [_page("", 1, filename, "text")]


def _extract(body, filename, content_type, stop=None):
    ext = _ext(filename, content_type)
    # The farm's own folder, emptied at every start and stop (extract.js clearWork): the finally below never runs
    # when the service is killed mid-document.
    workdir = tempfile.mkdtemp(prefix="lolocr_", dir=os.environ.get("OCR_WORKDIR") or None)
    src = os.path.join(workdir, "input" + (ext or ".bin"))
    try:
        with open(src, "wb") as f:
            f.write(body)
        # Images always go to the vision model — that's the point of OCR here.
        if ext in IMAGE_EXTS:
            return [_page(_ocr_image(src), 1, filename, "vision")]
        # Everything else: Docling (if enabled) for the best office/table fidelity,
        # else our light extractors. Docling failure falls through to the light path.
        if OCR_DOCLING:
            try:
                conv = _docling_converter()
                md = conv.convert(src).document.export_to_markdown()
                return [_page(md, 1, filename, "docling")]
            except HTTPException:
                raise
            except Exception as e:  # noqa: BLE001 — degrade gracefully to light path
                print(f"[extract] docling failed ({e}); falling back to light extraction", flush=True)
        if ext == ".pdf":
            return _extract_pdf(src, filename, workdir, stop)
        if ext == ".docx":
            return [_page(_extract_docx(src), 1, filename, "text")]
        if ext == ".pptx":
            return [_page(_extract_pptx(src), 1, filename, "text")]
        if ext == ".xlsx":
            return [_page(_extract_xlsx(src), 1, filename, "text")]
        if ext in TEXT_EXTS:
            return [_page(_read_text(src), 1, filename, "text")]
        if ext in HTML_EXTS:
            return [_page(_strip_html(_read_text(src)), 1, filename, "text")]
        # Legacy binary office (.doc/.ppt/.xls) + odt/epub/rtf aren't in the light
        # path; enabling ocr.docling routes them through Docling above instead of 415.
        raise HTTPException(
            status_code=415,
            detail=f'Unsupported file type "{ext or content_type}". Images + PDFs are OCR\'d; '
                   f"docx/pptx/xlsx/text extract natively; enable ocr.docling for other office formats.",
        )
    finally:
        shutil.rmtree(workdir, ignore_errors=True)


def _check_auth(authorization):
    if not KEY:
        raise HTTPException(status_code=500, detail="OCR service misconfigured: no API key set.")
    if not hmac.compare_digest(authorization or "", f"Bearer {KEY}"):
        raise HTTPException(status_code=401, detail="Unauthorized")


@app.get("/health")
async def health():
    return {"status": "ok", "model": OCR_MODEL, "docling": OCR_DOCLING}


@app.put("/process")
async def process(request: Request):
    _check_auth(request.headers.get("authorization", ""))
    too_big = HTTPException(status_code=413, detail=f"at most {MAX_BYTES // (1024 * 1024)} MB per document")
    try:
        declared = int(request.headers.get("content-length") or 0)
    except ValueError:
        declared = 0
    if declared > MAX_BYTES:
        raise too_big
    body = bytearray()
    async for chunk in request.stream():   # a chunked upload declares no length: counted as it comes
        body += chunk
        if len(body) > MAX_BYTES:
            raise too_big
    body = bytes(body)
    if not body:
        raise HTTPException(status_code=400, detail="Empty request body.")
    filename = urllib.parse.unquote(request.headers.get("x-filename", "") or "upload")
    content_type = request.headers.get("content-type", "")
    # OCR / extraction is blocking (HTTP to Ollama, cv2, pymupdf) — run it off the
    # event loop so concurrent uploads don't serialize on the single async worker.
    t0 = time.monotonic()
    # Watch for the client leaving while the pages are read (a closed upload, a client that timed out): the PDF loop
    # checks `stop` before each page. ponytail: checked between pages, so the page being read finishes (one vision
    # call).
    stop = threading.Event()

    async def watch():
        while not stop.is_set():
            if await request.is_disconnected():
                stop.set()
                return
            await asyncio.sleep(1)

    watcher = asyncio.create_task(watch())
    try:
        pages = await run_in_threadpool(_extract, body, filename, content_type, stop)
    finally:
        watcher.cancel()
    # One summary line per document in the farm log ([extract] prefix added by the
    # supervisor) — the operator's proof that OWUI is routed here at all, and the
    # first thing to read when an extraction "missed" content: it shows how each
    # page was handled (text layer / vision OCR / hybrid). Counts only: never the
    # file's name, which is the person's (ECOSYSTEM_PLAN §2.3.1).
    engines = {}
    chars = 0
    for p in pages:
        engines[p["metadata"].get("engine", "?")] = engines.get(p["metadata"].get("engine", "?"), 0) + 1
        chars += len(p.get("page_content") or "")
    summary = " + ".join(f"{n} {e}" for e, n in sorted(engines.items()))
    print(f"document: {len(pages)} page(s) → {summary} · {chars} chars · {time.monotonic() - t0:.1f}s", flush=True)
    return pages


if __name__ == "__main__":
    import uvicorn
    uvicorn.run(app, host="0.0.0.0", port=int(os.environ.get("EXTRACT_PORT", "8890")))
