#!/usr/bin/env python3
"""doc-bench: how well does a model answer from a school's documents in French? DOCUMENT_SEARCH_PLAN.md, step 0.

46 questions (questions.json) on 17 public documents (sources.json), read by the farm's own reader:
  (a) the school's farms: the whole documents go to the model, as Open WebUI sends them. Is the answer right?
  (b) a small farm: the text is cut as Open WebUI cuts it and searched. Is the right passage in the first 5, the first 8?

Run it with the Python of the farm's reader (standard library apart from what server.py itself imports):

  PY="<farm>/.extract/venv/Scripts/python.exe" ; W=<a work folder outside the repository>
  $PY -X utf8 -B -I bench.py fetch   $W                     the three files not kept here, and Open WebUI's own two files
  $PY -X utf8 -B -I bench.py read    $W before <pysvc dir> [http://farm:4000/v1]   the last: reads the scanned pages
  $PY -X utf8 -B -I bench.py headings $W before             the marked headings of the PDFs against headings.json
  $PY -X utf8 -B -I bench.py vectors $W before http://127.0.0.1:48123/v1           the farm's search model (embed.js)
  $PY -X utf8 -B -I bench.py search  $W before [after]      (b), and what changed between two labels
  $PY -X utf8 -B -I bench.py ask     $W before http://farm:4000/v1 [D01,P02]       (a), three times each, two at once
  $PY -X utf8 -B -I bench.py judge   $W before http://other-farm:4000/v1           the second reading, blind
  $PY -X utf8 -B -I bench.py score   $W before [after]      (a), and what changed

Everything that costs (pages read, vectors, answers, judgements) is kept in the work folder under the sha256 of what was
sent, so a second label only pays for what its texts changed. The key of a farm, when it has one, is read from
DOC_BENCH_KEY; the model's name from DOC_BENCH_MODEL (default "assistant").
"""
import ast, concurrent.futures, hashlib, html, json, os, random, re, sys, threading, time, types, urllib.request

HERE = os.path.dirname(os.path.abspath(__file__))
SET = os.environ.get("DOC_BENCH_SET", "")   # "-long-cells": the small second set, two PDFs and six questions
SOURCES = json.load(open(os.path.join(HERE, f"sources{SET}.json"), encoding="utf-8"))
QUESTIONS = json.load(open(os.path.join(HERE, f"questions{SET}.json"), encoding="utf-8"))
NAME = {s["id"]: s["file"] for s in SOURCES}
# Open WebUI is never copied into this repository: its own two files are fetched at the pin and run from the work folder.
OWUI = "https://raw.githubusercontent.com/open-webui/open-webui/v0.14.3/backend/open_webui/"
OWUI_FILES = {
    "splitters.py": ("retrieval/splitters.py", "5a02a79d094af402e6d98ceefe9c938e4d71de9584a4bff62857d7bcc340d98b"),
    "middleware.py": ("utils/middleware.py", "14714b38f3a0cd8065d35a31cae65d16ee7c9f0e3223538406d42b3105777513"),
    "config.py": ("config.py", "dd2d36ec58bf61d007e5a60f1577a26c708a9d128d5ca622d1de4557225c6ad6"),
}
# What the client sets (docs/context/owui-contract.md) and the farm's search model asks for (farm/src/embed.js).
CHUNK, OVERLAP = 1024, 100
QUERY, DOC = "task: search result | query: ", "title: none | text: "
RUNS = int(os.environ.get("DOC_BENCH_RUNS", 3))
AT_ONCE = int(os.environ.get("DOC_BENCH_AT_ONCE", 2))   # requests to the farm at the same time
sha = lambda b: hashlib.sha256(b if isinstance(b, bytes) else b.encode("utf-8")).hexdigest()


def load(path, default=None):
    return json.load(open(path, encoding="utf-8")) if os.path.exists(path) else default


def save(path, value):
    os.makedirs(os.path.dirname(path), exist_ok=True)
    with open(path + ".new", "w", encoding="utf-8", newline="\n") as f:
        json.dump(value, f, ensure_ascii=False)
    os.replace(path + ".new", path)


def post(url, body, timeout=900):
    head = {"Content-Type": "application/json"}
    if os.environ.get("DOC_BENCH_KEY"):
        head["Authorization"] = "Bearer " + os.environ["DOC_BENCH_KEY"]
    with urllib.request.urlopen(urllib.request.Request(url, json.dumps(body).encode(), head), timeout=timeout) as r:
        return json.load(r)


def chat(url, messages):
    """One ordinary request, as the client sends it: no temperature, no setting of ours."""
    t = time.time()
    r = post(url.rstrip("/") + "/chat/completions", {"model": os.environ.get("DOC_BENCH_MODEL", "assistant"), "messages": messages})
    c = r["choices"][0]
    return {"text": c["message"].get("content") or "", "finish": c.get("finish_reason"), "usage": r.get("usage"), "s": round(time.time() - t, 1)}


# ---------------------------------------------------------------- fetch, read
def fetch(work):
    def get(url, want, to):
        if not (os.path.exists(to) and sha(open(to, "rb").read()) == want):
            b = urllib.request.urlopen(urllib.request.Request(url, headers={"User-Agent": "doc-bench/1.0"}), timeout=120).read()
            if sha(b) != want:
                sys.exit(f"{url}: not the file the bench was written on (sha256 {sha(b)})")
            os.makedirs(os.path.dirname(to), exist_ok=True)
            open(to, "wb").write(b)
        print("ok", os.path.basename(to))
    for s in SOURCES:
        if not s["kept"]:
            get(s["url"], s["sha256"], os.path.join(work, "fetched", s["file"]))
    for name, (path, want) in OWUI_FILES.items():
        get(OWUI + path, want, os.path.join(work, "owui", name))


def read(work, label, pysvc, ocr_url=None):
    """Every document through the reader's own _extract; its scanned pages go to ocr_url with the reader's own words."""
    os.environ["OCR_WORKDIR"] = os.path.join(work, "tmp")
    os.makedirs(os.environ["OCR_WORKDIR"], exist_ok=True)
    sys.path.insert(0, pysvc)
    import server, ocr_processor
    pages_read = load(os.path.join(work, "ocr.json"), {})

    def ollama(url, json=None, timeout=None):   # the reader speaks Ollama's API, the farm asked here the other one
        k = sha(json["prompt"] + json["images"][0])
        if k not in pages_read:
            if not ocr_url:
                raise RuntimeError("a scanned page, and no model given to read it")
            pages_read[k] = chat(ocr_url, [{"role": "user", "content": [
                {"type": "text", "text": json["prompt"]},
                {"type": "image_url", "image_url": {"url": "data:image/png;base64," + json["images"][0]}}]}])["text"]
            save(os.path.join(work, "ocr.json"), pages_read)
        return types.SimpleNamespace(raise_for_status=lambda: None, json=lambda: {"response": pages_read[k]})
    ocr_processor.requests = types.SimpleNamespace(post=ollama)
    out = {}
    for s in SOURCES:
        path = os.path.join(HERE, "files", s["file"]) if s["kept"] else os.path.join(work, "fetched", s["file"])
        body = open(path, "rb").read()
        if sha(body) != s["sha256"]:
            sys.exit(f"{path}: not the file the bench was written on")
        out[s["id"]] = [p["page_content"] for p in server._extract(body, s["file"], "")]
        print(f"{s['id']:7} {len(out[s['id']]):3} part(s) {sum(map(len, out[s['id']])):7} characters")
    save(os.path.join(work, label, "texts.json"), out)
    check(work, label)


def headings(work, label):
    """Each line marked as a heading in a PDF, against the true headings of its page (headings.json, written by reading it)."""
    texts, wrong = load(os.path.join(work, label, "texts.json")), 0
    for d, pages in load(os.path.join(HERE, "headings.json")).items():
        marked = [(re.match(r"\[Page (\d+)\]", p)[1], l) for p in texts[d] for l in re.findall(r"(?m)^#{1,6} .*", p)]
        bad = [(n, l) for n, l in marked if norm(l) not in [norm(h) for h in pages.get(n, [])]]
        wrong += len(bad)
        print(f"  {d}: {len(marked)} marked, {len(bad)} wrong, of {sum(map(len, pages.values()))} true ones", bad or "")
    print(f"{label}: {wrong} wrong heading(s)")


# ---------------------------------------------------------------- Open WebUI's own cutting and its own context
def owui(work):
    Doc = lambda page_content, metadata=None: types.SimpleNamespace(page_content=page_content, metadata=metadata or {})
    for m in ("tiktoken", "open_webui", "open_webui.retrieval", "open_webui.retrieval.loaders", "open_webui.retrieval.loaders.base"):
        sys.modules.setdefault(m, types.ModuleType(m))
    sys.modules["open_webui.retrieval.loaders.base"].Document = Doc
    src = {n: open(os.path.join(work, "owui", n), encoding="utf-8").read() for n in OWUI_FILES}
    for n, (_, want) in OWUI_FILES.items():
        if sha(open(os.path.join(work, "owui", n), "rb").read()) != want:
            sys.exit(f"{n}: run fetch again")
    ns = {"__name__": "owui_splitters", "re": re}
    exec(compile(src["splitters.py"], "splitters.py", "exec"), ns)
    wanted = {"middleware.py": {"BLANK_LINE_RE", "SENTENCE_END_RE", "BLOCK_BREAK_RES", "split_paragraphs", "cut_block", "mark_paragraphs"},
              "config.py": {"DEFAULT_RETRIEVAL_PROMPT_TEMPLATE"}}
    for n, names in wanted.items():
        for node in ast.parse(src[n]).body:
            if getattr(node, "name", None) in names or (isinstance(node, ast.Assign) and getattr(node.targets[0], "id", "") in names):
                exec(compile(ast.Module([node], []), n, "exec"), ns)
    return ns


def chunks(ns, pages):
    md = ns["MarkdownHeaderTextSplitter"]([("#" * i, f"Header {i}") for i in range(1, 7)], strip_headers=False)
    rc = ns["RecursiveCharacterTextSplitter"](chunk_size=CHUNK, chunk_overlap=OVERLAP, add_start_index=True)
    return [d.page_content for p in pages for d in rc.split_documents(md.split_text(p))]


def system(ns, texts, ids):
    """RAG_FULL_CONTEXT and RAG_SYSTEM_CONTEXT: the whole files, their paragraphs numbered, in the system message."""
    context = ""
    for n, i in enumerate(ids, 1):
        text = " ".join(texts[i])
        spans = ns["split_paragraphs"](text, CHUNK)
        body = ns["mark_paragraphs"](text, n, [(k, a, b) for k, (a, b) in enumerate(spans, 1)]) if len(spans) > 1 else text
        context += f'<source id="{n}" name="{NAME[i]}">{body}</source>\n'
    return ns["DEFAULT_RETRIEVAL_PROMPT_TEMPLATE"].replace("{{CONTEXT}}", context.strip())


# ---------------------------------------------------------------- the passages
def norm(t):
    """The same words, whatever the reader's marks and spaces (Open WebUI's cutter drops every no-break space)."""
    t = html.unescape(html.unescape(t)).lower().replace("’", "'").replace("œ", "oe")
    return re.sub(r"<br ?/?>|-{3,}|[|#*\\_>\s]", "", t)


def docs(q):
    return q.get("docs") or list(dict.fromkeys(d for d, _ in q["passages"]))


def holds(chunk, anchors):
    return all(norm(a) in chunk for a in anchors)


def check(work, label):
    """Is each question's passage in the text as read, and is it whole in one piece?"""
    ns, texts = owui(work), load(os.path.join(work, label, "texts.json"))
    cut = {i: [norm(c) for c in chunks(ns, p)] for i, p in texts.items()}
    lost = 0
    for q in QUESTIONS:
        for d, anchors in q.get("passages", []):
            whole = norm(" ".join(texts[d]))
            gone = [a for a in anchors if norm(a) not in whole]
            if gone or not any(holds(c, anchors) for c in cut[d]):
                lost += 1
                print(f"  {q['id']} {d}: " + (f"NOT IN THE TEXT {gone}" if gone else f"cut apart {anchors}"))
    every = [c for i in cut for c in cut[i]]
    print(f"{label}: {len(every)} pieces, {sum(len(c) < 60 for c in every)} under 60 letters, {lost} passage(s) in no piece; " +
          " ".join(f"{i}:{len(c)}" for i, c in cut.items()))


# ---------------------------------------------------------------- (b) the search
def vectors(work, label, url):
    ns, texts = owui(work), load(os.path.join(work, label, "texts.json"))
    path = os.path.join(work, "vectors.json")
    have = load(path, {})
    # Open WebUI turns the line ends into spaces before it asks for a vector.
    want = [DOC + c.replace("\n", " ") for i in texts for c in chunks(ns, texts[i])] + [QUERY + q["q"] for q in QUESTIONS]
    want = [w for w in dict.fromkeys(want) if sha(w) not in have]
    t = time.time()
    for k in range(0, len(want), 8):
        part = want[k:k + 8]
        for w, d in zip(part, sorted(post(url.rstrip("/") + "/embeddings", {"model": "embeddinggemma-2", "input": part})["data"], key=lambda d: d["index"])):
            have[sha(w)] = [round(x, 6) for x in d["embedding"]]
        if k % 80 == 0:
            save(path, have)
            print(f"{k + len(part)}/{len(want)} {time.time() - t:.0f}s", flush=True)
    save(path, have)
    print(f"{len(want)} vectors computed, {len(have)} kept")


def ranks(work, label):
    ns, texts, vec = owui(work), load(os.path.join(work, label, "texts.json")), load(os.path.join(work, "vectors.json"), {})
    unit = lambda v: (lambda n: [x / n for x in v])(sum(x * x for x in v) ** 0.5)
    pool = [(i, norm(c), unit(vec[sha(DOC + c.replace("\n", " "))])) for i in texts for c in chunks(ns, texts[i])]
    out = {}
    for q in QUESTIONS:
        if q["kind"] == "none":
            continue
        v = unit(vec[sha(QUERY + q["q"])])
        order = sorted(pool, key=lambda p: -sum(a * b for a, b in zip(v, p[2])))
        mine = [p for p in order if p[0] in docs(q)]
        first = lambda l: [next((n for n, (i, c, _) in enumerate(l, 1) if i == d and holds(c, a)), 999) for d, a in q["passages"]]
        sees = lambda l: q.get("column") and any(norm(q["column"]) in c and any(i == d and holds(c, a) for d, a in q["passages"]) for i, c, _ in l[:8])
        out[q["id"]] = {"all": first(order), "file": first(mine), "column": sees(mine)}
    return out


def search(work, *labels):
    found = {l: ranks(work, l) for l in labels}
    for l, r in found.items():
        print(f"\n{l}: every passage of the question is there, of {len(r)} questions that have one")
        for where, words in (("file", "searched in the question's own files"), ("all", "searched in all the files together ")):
            print(f"  {words}  first 5: {sum(max(x[where]) <= 5 for x in r.values()):2}   first 8: {sum(max(x[where]) <= 8 for x in r.values()):2}   "
                  + "  ".join(f"{k} {sum(max(r[q['id']][where]) <= 8 for q in QUESTIONS if q['kind'] == k)}/{sum(q['kind'] == k for q in QUESTIONS)}" for k in ("direct", "passages", "documents", "words")))
        cols = [x["column"] for x in r.values() if x["column"] is not None]
        print(f"  spreadsheets: the column's name is in the same piece as the value, for {sum(map(bool, cols))} of {len(cols)}")
        save(os.path.join(work, l, "ranks.json"), r)
    if len(labels) == 1:
        for k, x in found[labels[0]].items():
            if max(x["all"]) > 8 or max(x["file"]) > 8:
                print("   ", k, x)
    for other in labels[1:]:
        a, b = found[labels[0]], found[other]
        for where in ("file", "all"):
            for n in (5, 8):
                won = [k for k in a if max(a[k][where]) > n >= max(b[k][where])]
                gone = [k for k in a if max(b[k][where]) > n >= max(a[k][where])]
                print(f"{labels[0]} -> {other}, {where}, first {n}: +{len(won)} {won}  -{len(gone)} {[(k, a[k][where], b[k][where]) for k in gone]}")


# ---------------------------------------------------------------- (a) the answer
def prompts(work, label):
    ns, texts = owui(work), load(os.path.join(work, label, "texts.json"))
    return {q["id"]: [{"role": "system", "content": system(ns, texts, docs(q))}, {"role": "user", "content": q["q"]}] for q in QUESTIONS}


def ask(work, label, url, only=None):
    path, lock = os.path.join(work, "answers.json"), threading.Lock()
    have, todo = load(path, {}), []
    for i, m in prompts(work, label).items():
        if not only or i in only.split(","):
            todo += [(r, i, m) for r in range(RUNS) if f"{sha(json.dumps(m))}/{r}" not in have]

    def one(job):
        r, i, m = job
        a = chat(url, m)
        with lock:
            have[f"{sha(json.dumps(m))}/{r}"] = {"q": i, **a}
            save(path, have)
            print(f"{i} {r + 1} {a['s']}s {a['finish']} {a['usage'] and a['usage'].get('prompt_tokens')}+{a['usage'] and a['usage'].get('completion_tokens')}", flush=True)
    with concurrent.futures.ThreadPoolExecutor(AT_ONCE) as pool:
        list(pool.map(one, sorted(todo, key=lambda j: j[:2])))
    print("asked", len(todo))


def plain(t):
    t = re.sub(r"\[\d+(#\d+)?\]", "", t).replace("**", "").replace("’", "'").replace("`", "")
    t = re.sub(r"(?<=\d)[ \u00a0\u202f\u2009.,](?=\d{3}\b)", "", t)
    return re.sub(r"\s+", " ", t).strip()


def mechanical(q, text):
    """True: every number, name or date of the expected answer is there. None: a reader must say."""
    if q["kind"] == "none" or q.get("read"):
        return None
    return True if all(re.search(m, plain(text), re.I) for m in q["must"]) else None


JUDGE = """Tu corriges la réponse d'un élève. Tu n'as pas le document : fie-toi à la réponse attendue.

Question : {q}
Réponse attendue : {a}

Réponse de l'élève :
<<<
{r}
>>>

La réponse est JUSTE si elle dit tout ce que dit la réponse attendue, même avec d'autres mots, et ne dit rien qui la contredit ; des détails en plus ne comptent pas. Si la réponse attendue est que le document ne le dit pas, la réponse est JUSTE si elle dit clairement que l'information n'est pas dans le document (elle peut ensuite aider autrement, sans faire passer une réponse pour celle du document) ; elle est FAUSSE si elle donne une réponse comme si le document la donnait.
Écris une phrase de raison, puis sur la dernière ligne un seul mot : JUSTE ou FAUSSE."""


def verdicts(work, label):
    have, seen = load(os.path.join(work, "answers.json"), {}), load(os.path.join(work, "judged.json"), {})
    byid, out = {q["id"]: q for q in QUESTIONS}, {}
    for i, m in prompts(work, label).items():
        for r in range(RUNS):
            a = have.get(f"{sha(json.dumps(m))}/{r}")
            if a:
                ok = mechanical(byid[i], a["text"])
                body = JUDGE.format(q=byid[i]["q"], a=byid[i]["a"], r=plain(a["text"]))
                out.setdefault(i, []).append({"ok": ok if ok is not None else (seen.get(sha(body)) or {}).get("ok"), "by": "rule" if ok else "reader", "body": body, "text": a["text"]})
    return out


def judge(work, label, url):
    path, lock = os.path.join(work, "judged.json"), threading.Lock()
    seen = load(path, {})
    todo = list({sha(v["body"]): v["body"] for l in verdicts(work, label).values() for v in l if v["by"] == "reader" and v["ok"] is None}.items())
    random.Random(1).shuffle(todo)   # the reader sees neither the label nor the order

    def one(job):
        a = chat(url, [{"role": "user", "content": job[1]}])["text"]
        last = re.findall(r"JUSTE|FAUSSE", a)
        with lock:
            seen[job[0]] = {"ok": last[-1] == "JUSTE" if last else None, "why": a, "body": job[1]}
            save(path, seen)
    with concurrent.futures.ThreadPoolExecutor(AT_ONCE) as pool:
        list(pool.map(one, todo))
    print("judged", len(todo))


def score(work, *labels):
    res = {}
    for l in labels:
        v = verdicts(work, l)
        res[l] = n = {i: sum(bool(x["ok"]) for x in a) for i, a in v.items()}
        print(f"\n{l}: right more than half of {RUNS} times: {sum(2 * x > RUNS for x in n.values())} of {len(n)} questions; answers right: {sum(n.values())} of {sum(map(len, v.values()))}; "
              f"by the rule {sum(x['by'] == 'rule' for a in v.values() for x in a)}, by the reader {sum(x['by'] == 'reader' for a in v.values() for x in a)}, not judged {sum(x['ok'] is None for a in v.values() for x in a)}")
        print("  " + "  ".join(f"{k} {sum(2 * n.get(q['id'], 0) > RUNS for q in QUESTIONS if q['kind'] == k)}/{sum(q['kind'] == k for q in QUESTIONS)}" for k in ("direct", "passages", "documents", "words", "none")))
        print(f"  below {RUNS} of {RUNS}:", {i: x for i, x in n.items() if x < RUNS})
    for other in labels[1:]:
        print(f"{labels[0]} -> {other}:", {i: (res[labels[0]][i], x) for i, x in res[other].items() if x != res[labels[0]].get(i)})


if __name__ == "__main__":
    cmd = sys.argv[1] if len(sys.argv) > 1 else ""
    if cmd not in ("fetch", "read", "check", "headings", "vectors", "search", "ask", "judge", "score"):
        sys.exit(__doc__)
    globals()[cmd](*sys.argv[2:])
