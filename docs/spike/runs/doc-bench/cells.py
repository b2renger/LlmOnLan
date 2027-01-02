"""An empty cell of a table: left empty, or marked with a dash? cells.py <doc-bench dir> <work> <farm url>
The real table (the crosses of the note's annex 7, the whole note in the system message, its eight rows asked five times each)
and three made ones (ten rows of eight columns, crosses at random, each row asked once). With `2` at the end, the second test: ten times each, five larger made tables, by rows and by columns."""
import sys, os, random, re, json, concurrent.futures, threading; sys.path.insert(0, sys.argv[1]); import bench
from bench import *
work, url = sys.argv[2], sys.argv[3]; ns = owui(work); TWO = sys.argv[4:5] == ["2"]; path = os.path.join(work, "cells2.json" if TWO else "cells.json"); have = load(path, {}); lock = threading.Lock()
mark = lambda t: re.sub(r"(?<=\|) {2}(?=\|)", " – ", t)
COLS = {"4ème/3ème": r"4 ?[èe]me ?/ ?3 ?[èe]me", "CAP agricole": r"CAP", "Seconde GT": r"seconde ?GT|2nde GT", "Bac Pro": r"bac(calauréat)? ?pro", "Bac STAV": r"STAV", "Bac S": r"bac(calauréat)? ?(général )?(série )?S\b"}
REAL = {"Hippologie/Equitation": "2345", "Pratiques professionnelles et projets": "234", "Pratiques physiques et sportives": "12345", "Pratiques sociales et culturelles": "12345", "UF « Mobilité »": "3", "UF « Engagement citoyen »": "1345", "Section européenne": "345", "Section sportive de l’EA": "2345"}
ASK = " Réponds seulement par les noms de ces colonnes, séparés par des points-virgules, rien d'autre."
jobs = []; texts = load(os.path.join(work, "lay1", "texts.json"))
names = list(COLS)
for v, f in (("empty", lambda t: t), ("dash", mark)):
    t = {"facul": [f(p) for p in texts["facul"]]}; s = system(ns, t, ["facul"])
    for row, want in REAL.items():
        for r in range(10 if TWO else 5): jobs.append((f"real/{v}/{row}/{r}", [{"role": "system", "content": s}, {"role": "user", "content": f"Dans le tableau de l'annexe 7, quelles colonnes (niveaux ou diplômes) ont une croix sur la ligne « {row} » ?" + ASK}], sorted(names[int(c)] for c in want)))
rnd = random.Random(11 if TWO else 7); heads = ["Dessin", "Volume", "Couleur", "Gravure", "Photo", "Vidéo", "Son", "Textile", "Bois", "Métal"][:10 if TWO else 8]; lines = ["Atelier " + x for x in "Ambre Basalte Cobalt Dune Ecume Falaise Givre Houle Iris Jade Kaolin Lave".split()][:12 if TWO else 10]
for k in range(5 if TWO else 3):
    grid = [[rnd.random() < .45 for _ in heads] for _ in lines]
    for v in ("empty", "dash"):
        t = "\n".join(["| Atelier | " + " | ".join(heads) + " |", "|---" * (len(heads) + 1) + "|"] + ["| " + l + " | " + " | ".join("X" if c else "" for c in g) + " |" for l, g in zip(lines, grid)])
        t = t if v == "empty" else mark(mark(t))
        for l, g in zip(lines, grid): jobs.append((f"made/{v}/{k}/{l}", [{"role": "system", "content": "Voici un document :\n\n" + t}, {"role": "user", "content": f"Quelles colonnes ont une croix sur la ligne « {l} » ?" + ASK}], sorted(h for h, c in zip(heads, g) if c)))
        for n, h in enumerate(heads if TWO else []): jobs.append((f"down/{v}/{k}/{h}", [{"role": "system", "content": "Voici un document :\n\n" + t}, {"role": "user", "content": f"Quelles lignes ont une croix dans la colonne « {h} » ?" + ASK.replace("colonnes", "lignes")}], sorted(l for l, g in zip(lines, grid) if g[n])))
if "--show" in sys.argv: print(len(jobs)); print(jobs[0][1][0]["content"][-900:]); print(jobs[45][1][0]["content"][-2600:-1500]); print(jobs[95][1][0]["content"]); sys.exit()
def one(j):
    k, m, want = j
    if k in have: return
    a = chat(url, m)
    with lock: have[k] = {**a, "want": want}; save(path, have)
random.Random(3).shuffle(jobs); jobs = [j for j in jobs if j[0] not in have][:int(os.environ.get('CELLS', 999))]   # a batch: the Spark is shared
with concurrent.futures.ThreadPoolExecutor(2) as pool: list(pool.map(one, jobs))
def right(k, a):
    said = [x.strip(" .*\n").lower() for x in a["text"].split(";") if x.strip(" .*\n")]
    if not k.startswith("real"): return sorted(said) == sorted(w.lower() for w in a["want"])
    got = []
    for x in said: got += [n for n, r in COLS.items() if re.search(r, x, re.I)][:1] or ["?" + x]
    return sorted(got) == a["want"]
for kind in ("real", "made", "down"):
    for v in ("empty", "dash"):
        rows = {k: right(k, a) for k, a in have.items() if k.startswith(f"{kind}/{v}/")}; print(kind, v, sum(rows.values()), "of", len(rows), "| missed:", [(k.split("/", 2)[2], have[k]["text"][:110], "want", have[k]["want"]) for k, ok in rows.items() if not ok][:12])
