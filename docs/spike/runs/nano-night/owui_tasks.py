"""owui_tasks.py <open_webui folder> <base url> <out.json> [extra fields as JSON]
Open WebUI's background tasks (title, tags, follow-up questions, words for a web search), asked as it asks them: its own prompts, read from its config.py,
with what our client puts in TASK_MODEL_PARAMS (thinking off, 1,000 tokens), not streamed, two at once. Eight chats of one exchange, four in French.
Our client switches tags and follow-up questions off. Usable: it ended by itself, and Open WebUI's own reading (from the first { to the last }) finds the field."""
import json, re, sys, time, urllib.request
from concurrent.futures import ThreadPoolExecutor
from datetime import date
from pathlib import Path
V, BASE, OUT = Path(sys.argv[1]), sys.argv[2], sys.argv[3]; EXTRA = json.loads(sys.argv[4]) if len(sys.argv) > 4 else {}
SRC = (V / "config.py").read_text(encoding="utf-8")
T = {k: re.search(r'%s = """(.*?)"""' % n, SRC, re.S).group(1) for k, n in (("title", "DEFAULT_TITLE_GENERATION_PROMPT_TEMPLATE"), ("tags", "DEFAULT_TAGS_GENERATION_PROMPT_TEMPLATE"), ("follow_ups", "DEFAULT_FOLLOW_UP_GENERATION_PROMPT_TEMPLATE"), ("queries", "DEFAULT_QUERY_GENERATION_PROMPT_TEMPLATE"))}
CHATS = [
 ("Écris un texte de 120 mots, pour des étudiants en design, qui décrit une gare la nuit et ses matières.", "La gare, la nuit, devient une coque de verre et d'acier. Le sol en granit poli renvoie la lumière froide des néons ; les bancs de bois verni gardent la trace des corps. Sous la verrière, l'air sent le métal et la pluie. Un train au repos fait vibrer le quai, et son ronronnement se mêle aux pas rares. Regardez comme chaque matière parle : le béton absorbe, la tôle claque, le verre double les silhouettes. Les affiches, à demi décollées, montrent leurs couches de papier. Dessinez d'abord les contrastes, puis les joints, les vis, les coulures : c'est là que le lieu raconte son usage."),
 ("Explain the difference between CMYK and RGB for a poster I want to print.", "RGB mixes light: red, green and blue added together give white, which is how a screen works. CMYK mixes inks: cyan, magenta, yellow and black absorb light, so the sum gets darker. Some bright RGB colours, like neon green or electric blue, cannot be printed in CMYK and will look duller.\n\n1. Design with a CMYK preview on.\n2. Use the printer's ICC profile.\n3. Export as PDF/X with 3 mm of bleed.\n4. Ask for a proof before the full run."),
 ("Mon programme Arduino ne compile pas : 'ledPin' was not declared in this scope. Que faire ?", "Le compilateur ne connaît pas `ledPin` à l'endroit où tu l'utilises. Déclare la variable tout en haut, avant `setup()` :\n\n```cpp\nconst int ledPin = 13;\n\nvoid setup() { pinMode(ledPin, OUTPUT); }\nvoid loop() { digitalWrite(ledPin, HIGH); delay(500); digitalWrite(ledPin, LOW); delay(500); }\n```\n\nVérifie aussi la casse : `LedPin` et `ledPin` sont deux noms différents."),
 ("Plan a three-day workshop on chair design for 30 students.", "**Day 1, observe:** measure ten chairs, draw the sitting body at 1:5, choose a question.\n**Day 2, make:** cardboard models at full size, in teams of three; a test every two hours.\n**Day 3, show:** one joint in wood, a poster, five minutes for each team.\n\nMaterials: 60 sheets of double-wall cardboard, 10 cutting mats, glue, clamps. Plan two rooms: one noisy, one for drawing."),
 ("Quelles sont les dates des portes ouvertes des écoles d'art en France en 2027 ?", "Je n'ai pas de liste sûre pour 2027. Elles ont souvent lieu entre janvier et mars. Le mieux est de regarder le site de chaque école, ou celui du réseau des écoles supérieures d'art publiques, et de noter aussi les journées en ligne."),
 ("Write a short poem about a lighthouse in winter.", "The lamp still turns above the frozen stair,\na slow white arm that sweeps the salted air.\nNo ship tonight, no voice, no harbour bell,\nonly the sea rehearsing what to tell.\n\nAnd in the glass, a keeper made of light\nkeeps counting waves, and loses count, all night."),
 ("J'ai trois couleurs : #1F3A5F, #E8C547, #F4F1EA. Comment les utiliser pour une affiche ?", "- **Fond :** le crème #F4F1EA, calme, sur environ 60 % de la surface.\n- **Titre et textes :** le bleu #1F3A5F, très lisible sur le crème (un contraste d'environ 10 pour 1).\n- **Accent :** le jaune #E8C547, 10 % au plus : une forme, un chiffre, une flèche. Pas de texte fin en jaune sur crème, il disparaît."),
 ("Who won the last Compasso d'Oro for a lamp, and why?", "I am not certain of the most recent winners. The Compasso d'Oro is given by the ADI in Italy, and lamps have often been among its winners, for the clarity of the form and the way the light is controlled. The ADI's own site lists each edition with the jury's reasons."),
]
text = lambda ms: "\n".join("%s: %s" % (r, c) for r, c in ms)
def prompt(task, u, a):
    ms = [("USER", u)] if task == "queries" else [("USER", u), ("ASSISTANT", a)]   # the words for a search are asked before the answer
    return re.sub(r"\{\{MESSAGES:END:\d+\}\}", lambda _: text(ms), T[task]).replace("{{CURRENT_DATE}}", date.today().isoformat())
def ask(job):
    task, i = job; u, a = CHATS[i]; t = time.time()
    body = {"model": "assistant", "messages": [{"role": "user", "content": prompt(task, u, a)}], "stream": False, "chat_template_kwargs": {"enable_thinking": False}, "think": False, "max_tokens": 1000, **EXTRA}
    try:
        r = json.load(urllib.request.urlopen(urllib.request.Request(BASE + "/chat/completions", json.dumps(body).encode(), {"content-type": "application/json"}), timeout=180))
    except Exception as e:
        return {"task": task, "chat": i, "verdict": "no answer", "why": type(e).__name__ + " " + str(getattr(e, "code", ""))}
    c = r["choices"][0]; m = c["message"]; said = m.get("content") or ""; thought = m.get("reasoning_content") or m.get("reasoning") or ""
    try: got = json.loads(said[said.find("{"): said.rfind("}") + 1]).get(task)
    except Exception: got = None
    fine = isinstance(got, str) and bool(got.strip()) if task == "title" else isinstance(got, list) and (bool(got) or task == "queries")
    verdict = "usable" if fine and c["finish_reason"] == "stop" else "empty" if not said.strip() else "cut" if c["finish_reason"] == "length" else "not the JSON"
    return {"task": task, "chat": i, "verdict": verdict, "end": c["finish_reason"], "tokens": r["usage"]["completion_tokens"], "thought": len(thought), "seconds": round(time.time() - t, 1), "got": got, "said": said[:300]}
with ThreadPoolExecutor(2) as ex: rows = list(ex.map(ask, [(t, i) for t in T for i in range(8)]))
Path(OUT).write_text(json.dumps(rows, ensure_ascii=False, indent=1), encoding="utf-8")
for t in T:
    k = [r for r in rows if r["task"] == t]; n = {v: sum(r["verdict"] == v for r in k) for v in sorted({r["verdict"] for r in k})}
    print(t, n, "tokens", [r.get("tokens") for r in k], "thought letters", [r.get("thought") for r in k], "s", [r.get("seconds") for r in k]); print("   ", [r.get("got") for r in k] if t == "title" else [str(r.get("got"))[:60] for r in k][:3])
