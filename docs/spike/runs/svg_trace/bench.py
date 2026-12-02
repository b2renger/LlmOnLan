# SVG_TRACE_PLAN step 0: send pictures to the trial Unlimited-SVG server, one at a time or several at once, as the
# model card's infer_vllm.py does (alpha onto white, padded to 2048 x 2048 on grey, the fixed prompt "<image> SVG:").
# Per picture: seconds to the first token and to the end, picture + prompt tokens (2048 without tiles gives 1,057
# picture tokens: the check that the size override took), reply tokens, tokens per second, why it stopped, whether
# the SVG is whole and parses. Writes <name>.svg (when whole), <name>.txt (the raw reply) and results.jsonl.
#   python bench.py <base url> <out folder> [--at-once N] [--temp T] pictures...
# Temperature per the card: 0 for drawings, charts and diagrams; a picture whose name holds "photo" or "render" gets
# 0.5 unless --temp is given.
import argparse
import base64
import io
import json
import re
import threading
import time
from pathlib import Path
from xml.etree import ElementTree

from openai import OpenAI
from PIL import Image, ImageOps

ap = argparse.ArgumentParser()
ap.add_argument("base")
ap.add_argument("out")
ap.add_argument("pictures", nargs="+")
ap.add_argument("--at-once", type=int, default=1)
ap.add_argument("--temp", type=float, default=None)
ap.add_argument("--label", default="")
ap.add_argument("--max-tokens", type=int, default=30000)
ap.add_argument("--ngram", type=int, default=None, help="vLLM's NGramPerReqLogitsProcessor: ban an n-gram seen in the window")
ap.add_argument("--window", type=int, default=128)
args = ap.parse_args()
out = Path(args.out)
out.mkdir(parents=True, exist_ok=True)
client = OpenAI(base_url=args.base, api_key="EMPTY", timeout=6000)


def prepared(path):
    with Image.open(path) as image:
        image = ImageOps.exif_transpose(image)
        if image.mode in ("RGBA", "LA", "PA") or "transparency" in image.info:
            rgba = image.convert("RGBA")
            white = Image.new("RGB", rgba.size, (255, 255, 255))
            white.paste(rgba, mask=rgba.getchannel("A"))
            image = white
        else:
            image = image.convert("RGB")
        buf = io.BytesIO()
        ImageOps.pad(image, (2048, 2048), method=Image.Resampling.BICUBIC, color=(127, 127, 127)).save(buf, format="PNG")
    return "data:image/png;base64," + base64.b64encode(buf.getvalue()).decode("ascii")


def run(path, results):
    name = Path(path).stem + (f"-{args.label}" if args.label else "")
    temp = args.temp if args.temp is not None else (0.5 if ("photo" in name or "render" in name) else 0.0)
    url = prepared(path)
    t0 = time.monotonic()
    first = None
    finish = None
    usage = None
    parts = []
    stream = client.chat.completions.create(
        model="unlimited-svg",
        messages=[{"role": "user", "content": [
            {"type": "image_url", "image_url": {"url": url}},
            {"type": "text", "text": "<image> SVG:"},
        ]}],
        temperature=temp, top_p=1, max_tokens=args.max_tokens, stream=True,
        stream_options={"include_usage": True},
        extra_body={"top_k": 0, "repetition_penalty": 1,
                    **({"vllm_xargs": {"ngram_size": args.ngram, "window_size": args.window}} if args.ngram else {})},
    )
    for chunk in stream:
        if chunk.usage:
            usage = chunk.usage
        for c in chunk.choices:
            if c.delta and c.delta.content:
                if first is None:
                    first = time.monotonic() - t0
                parts.append(c.delta.content)
            if c.finish_reason:
                finish = c.finish_reason
    total = time.monotonic() - t0
    raw = "".join(parts)
    (out / f"{name}.txt").write_text(raw, encoding="utf-8")
    match = re.search(r"<svg\b.*?</svg>", raw, re.DOTALL)
    parses = False
    elements = None
    if match:
        try:
            root = ElementTree.fromstring(match.group())
            parses = True
            elements = sum(1 for _ in root.iter())
            (out / f"{name}.svg").write_text(match.group(), encoding="utf-8")
        except ElementTree.ParseError as e:
            parses = f"no: {e}"
    gen = (usage.completion_tokens if usage else None)
    r = {"picture": Path(path).name, "name": name, "temperature": temp, "at_once": args.at_once,
         "ngram": [args.ngram, args.window] if args.ngram else None,
         "prompt_tokens": usage.prompt_tokens if usage else None, "reply_tokens": gen,
         "first_token_s": round(first, 2) if first is not None else None, "total_s": round(total, 2),
         "tok_per_s": round(gen / (total - (first or 0)), 1) if gen and total > (first or 0) else None,
         "finish": finish, "whole_svg": bool(match), "parses": parses, "svg_elements": elements,
         "svg_bytes": len(match.group().encode()) if match else 0}
    results.append(r)
    print(json.dumps(r, ensure_ascii=False), flush=True)


results = []
pending = list(args.pictures)
while pending:
    batch, pending = pending[:args.at_once], pending[args.at_once:]
    threads = [threading.Thread(target=run, args=(p, results)) for p in batch]
    t0 = time.monotonic()
    for t in threads:
        t.start()
    for t in threads:
        t.join()
    if len(batch) > 1:
        print(json.dumps({"batch": [Path(p).name for p in batch], "wall_s": round(time.monotonic() - t0, 2)}), flush=True)
with (out / "results.jsonl").open("a", encoding="utf-8") as f:
    for r in results:
        f.write(json.dumps(r, ensure_ascii=False) + "\n")
