# The farm's document reader on files made here: what a person reads in order must come out in order.
#   <the farm's .extract venv python> -X utf8 -B -I docs/spike/runs/extract_check.py farm/src/pysvc/server.py <empty work folder>
# Only the reading functions are taken from server.py: no server, no model, no port. PASS, or the first thing that is wrong.
import ast, os, sys, docx
keep = [n for n in ast.parse(open(sys.argv[1], encoding='utf-8').read()).body if isinstance(n, ast.FunctionDef) and n.name.startswith('_extract_')]
read = {}; exec(compile(ast.Module(keep, []), 'server.py', 'exec'), read)
f = os.path.join(sys.argv[2], 'order.docx'); d = docx.Document()
d.add_heading("Horaires", 1); d.add_paragraph("L'atelier ouvre selon ce tableau.")
t = d.add_table(rows=2, cols=2)
for r, row in enumerate([("Jour", "Ouverture"), ("Lundi", "9 h")]):
    for c, v in enumerate(row): t.cell(r, c).text = v
d.add_heading("Sécurité", 1); d.add_paragraph("Les lunettes sont obligatoires."); d.save(f)
got = [l.lstrip('# ') for l in read['_extract_docx'](f).split('\n') if l.strip()]
want = ["Horaires", "L'atelier ouvre selon ce tableau.", "Jour | Ouverture", "Lundi | 9 h", "Sécurité", "Les lunettes sont obligatoires."]
print("PASS" if got == want else f"FAIL Word: a table is not where the document has it\n  read: {got}"); sys.exit(got != want)
