#!/usr/bin/env python3
"""The Blender tool-calling bench: a model drives a real, headless Blender through Blender Lab's MCP server.

The chain is the one a person's chat uses (docs/context/client.md, "Assistant tools"), without Open WebUI and mcpo
between: the model gets the MCP server's tools as OpenAI tools, each call goes to the server's own tool function
(the wheel the client ships, shell/assets/blender-mcp), which sends its code to Blender Lab's MCP add-on, started
here inside `blender --background` with factory settings (start-bridge.py). After the model's last answer, the
task's check.py runs in the same Blender and says whether the scene is what was asked.

    <venv>/python run.py --selftest                      # every task's seed, check and reference, no model
    <venv>/python run.py --label L --base-url http://127.0.0.1:4000/v1 --model assistant [--key-file F]
                         [--tasks b01-red-cube,...] [--reps 3] [--out results.jsonl]

The venv: Python 3.10+ with the client's wheel installed (`pip install shell/assets/blender-mcp/*.whl`, which
brings mcp < 2, docutils and pyyaml, as the client's own install does). Blender 5.1+ and the MCP extension
(Get Extensions, repository Blender Lab) must be on the computer: BLENDER_PATH and BLENDER_MCP_ADDON name them when
they are not where this script looks. Model-written Python runs in that Blender: use a computer you can spare.

What the model does not get: the server's `_for_cli` tools (the client turns them off too) and the tools that
need Blender's window (screenshots, jumps, renders), which a background Blender does not have.
"""
import argparse
import asyncio
import glob
import importlib
import json
import os
import pkgutil
import re
import socket
import subprocess
import sys
import tempfile
import time
import urllib.error
import urllib.request
from pathlib import Path

HERE = Path(__file__).resolve().parent
TASKS = HERE / "tasks"
HIDDEN = re.compile(r"(_for_cli$|^get_screenshot_|^jump_to_|^render_)")
# The add-on's sandbox refuses read_factory_settings (it would reset a person's preferences) and names this instead.
RESET = "import bpy\nbpy.ops.wm.read_homefile(use_empty=True, use_factory_startup=True)\nresult = {'objects': len(bpy.data.objects)}\n"
MAX_RESULT_CHARS = 20000


def find_blender():
    p = os.environ.get("BLENDER_PATH")
    if p:
        return p
    hits = sorted(glob.glob(r"C:\Program Files\Blender Foundation\Blender *\blender.exe"))
    return hits[-1] if hits else "blender"


def find_addon():
    p = os.environ.get("BLENDER_MCP_ADDON")
    if p:
        return p
    roots = [os.path.join(os.environ.get("APPDATA", ""), "Blender Foundation", "Blender"),
             os.path.expanduser("~/.config/blender"), os.path.expanduser("~/Library/Application Support/Blender")]
    for root in roots:
        hits = sorted(glob.glob(os.path.join(root, "*", "extensions", "*", "mcp", "cli.py")))
        if hits:
            return os.path.dirname(hits[-1])
    sys.exit("Blender Lab's MCP extension was not found: install it in Blender (Get Extensions), or set BLENDER_MCP_ADDON.")


def start_bridge(port, log_path):
    """A background Blender that runs the add-on's own server on 127.0.0.1:port. Returns the process."""
    log = open(log_path, "w", encoding="utf-8")
    proc = subprocess.Popen([find_blender(), "--background", "--factory-startup", "--python", str(HERE / "start-bridge.py"),
                             "--", find_addon(), str(port)], stdout=log, stderr=subprocess.STDOUT)
    t0 = time.time()
    while time.time() - t0 < 90:
        if proc.poll() is not None:
            sys.exit("Blender stopped at once: see " + str(log_path))
        try:
            with socket.create_connection(("127.0.0.1", port), timeout=1):
                return proc
        except OSError:
            time.sleep(0.5)
    proc.terminate()
    sys.exit("Blender's MCP server did not answer on port %d: see %s" % (port, log_path))


def load_server():
    """The server's tools, registered as blmcp.main() registers them."""
    from mcp.server.fastmcp import FastMCP
    import blmcp.tools as tools_pkg
    mcp = FastMCP("blender-mcp")
    for _imp, modname, _pkg in pkgutil.iter_modules(tools_pkg.__path__):
        if modname.endswith("_toolcode") or modname.startswith("_template_"):
            continue
        mod = importlib.import_module("blmcp.tools." + modname)
        if hasattr(mod, "register"):
            mod.register(mcp)
    return mcp


def in_blender(code):
    """Runs code in the bench's Blender, as a tool of the server would. Returns the add-on's reply."""
    from blmcp.tools_helpers.connection import send_code
    return send_code(code, strict_json=True)


def reset(task):
    r = in_blender(RESET)
    if r.get("status") != "ok":
        raise RuntimeError("reset failed: " + str(r)[:300])
    seed = task / "seed.py"
    if seed.exists():
        r = in_blender(seed.read_text(encoding="utf-8"))
        if r.get("status") != "ok":
            raise RuntimeError("seed failed: " + str(r)[:600])


def check(task):
    r = in_blender((TASKS / "_lib.py").read_text(encoding="utf-8") + "\n" + (task / "check.py").read_text(encoding="utf-8"))
    if r.get("status") != "ok" or not isinstance(r.get("result"), dict):
        return {"pass": False, "fails": ["the check itself failed: " + str(r.get("message") or r)[-400:]]}
    return r["result"]


def selftest(names):
    bad = 0
    for name in names:
        task = TASKS / name
        reset(task)
        before = check(task)
        reset(task)
        r = in_blender((task / "ref.py").read_text(encoding="utf-8"))
        after = check(task) if r.get("status") == "ok" else {"pass": False, "fails": ["ref.py failed: " + str(r.get("message"))[-400:]]}
        ok = (not before.get("pass")) and after.get("pass")
        bad += 0 if ok else 1
        print("%-22s seed %s, reference %s%s" % (name, "fails (right)" if not before.get("pass") else "PASSES (wrong)",
                                                  "passes" if after.get("pass") else "FAILS", "" if ok else "  <-- " + json.dumps(after.get("fails"))[:300]))
    return bad


def chat(base, key, body, timeout):
    req = urllib.request.Request(base.rstrip("/") + "/chat/completions", data=json.dumps(body).encode("utf-8"),
                                 headers={"content-type": "application/json", **({"authorization": "Bearer " + key} if key else {})})
    with urllib.request.urlopen(req, timeout=timeout) as r:
        return json.load(r)


def tool_result(res):
    """A tool's result as (text, pictures): pictures are (mime type, base64) pairs, from the screenshot tools."""
    content = res[0] if isinstance(res, tuple) else res
    blocks = content if isinstance(content, (list, tuple)) else [content]
    parts = [getattr(c, "text", None) for c in blocks]
    pictures = [(getattr(c, "mimeType", "image/png"), c.data) for c in blocks if getattr(c, "type", "") == "image" and getattr(c, "data", None)]
    text = "\n".join(p for p in parts if p)
    return (text or ("(a picture: it follows)" if pictures else str(res))), pictures


async def run_task(mcp, tools, allowed, name, rep, a, key):
    task = TASKS / name
    reset(task)
    prompt = (task / "prompt.txt").read_text(encoding="utf-8").strip()
    system = Path(a.system).read_text(encoding="utf-8").strip() if a.system else ""
    messages = ([{"role": "system", "content": system}] if system else []) + [{"role": "user", "content": prompt}]
    t0 = time.time()
    rec = {"label": a.label, "model": a.model, "task": name, "rep": rep, "end": "max-steps", "steps": 0, "calls": [],
           "failed_calls": 0, "completion_tokens": 0, "final": ""}
    sampling = {k: v for k, v in (("temperature", a.temperature), ("top_p", a.top_p), ("top_k", a.top_k)) if v is not None}
    for _step in range(a.max_steps):
        if time.time() - t0 > a.task_minutes * 60:
            rec["end"] = "timeout"
            break
        body = {"model": a.model, "messages": messages, "tools": tools, "max_tokens": a.max_tokens, **sampling}
        if a.effort:
            body["reasoning_effort"] = a.effort
        try:
            j = chat(a.base_url, key, body, a.request_timeout)
        except urllib.error.HTTPError as e:
            rec["end"], rec["error"] = "error", "HTTP %d %s" % (e.code, e.read()[:300].decode("utf-8", "replace"))
            break
        except Exception as e:  # a timeout, a closed connection
            rec["end"], rec["error"] = "error", repr(e)[:300]
            break
        rec["steps"] += 1
        usage = j.get("usage") or {}
        rec["completion_tokens"] += usage.get("completion_tokens") or 0
        rec["prompt_tokens_last"] = usage.get("prompt_tokens")
        m = (j.get("choices") or [{}])[0].get("message") or {}
        calls = m.get("tool_calls") or []
        messages.append({"role": "assistant", "content": m.get("content") or "", **({"tool_calls": calls} if calls else {})})
        if not calls:
            rec["end"], rec["final"] = "answer", (m.get("content") or "")
            break
        shown = []
        for n, c in enumerate(calls):
            fn = c.get("function") or {}
            tname = fn.get("name") or ""
            rec["calls"].append(tname)
            try:
                args = json.loads(fn.get("arguments") or "{}")
                if tname not in allowed:
                    text = "Error: there is no tool named %s" % tname
                else:
                    text, pictures = tool_result(await mcp.call_tool(tname, args))
                    shown += [(tname, mime, data) for mime, data in pictures]
            except json.JSONDecodeError as e:
                text = "Error: the tool's arguments are not valid JSON (%s)" % e
            except Exception as e:  # the server's own refusal of the arguments, or Blender gone
                text = "Error: %s" % str(e)[:1500]
            if text.startswith("Error") or re.search(r'"status":\s*"error"', text[:400]):
                rec["failed_calls"] += 1
            messages.append({"role": "tool", "tool_call_id": c.get("id") or "call_%d_%d" % (rec["steps"], n), "content": text[:MAX_RESULT_CHARS]})
        # A tool message holds text only: a tool's pictures follow in a message of their own (the bench's own choice).
        if shown:
            rec["pictures"] = rec.get("pictures", 0) + len(shown)
            messages.append({"role": "user", "content": [{"type": "text", "text": "The picture(s) returned by %s:" % ", ".join(sorted({t for t, _m, _d in shown}))}]
                             + [{"type": "image_url", "image_url": {"url": "data:%s;base64,%s" % (mime, data)}} for _t, mime, data in shown]})
    rec["wall_s"] = round(time.time() - t0, 1)
    res = check(task)
    fails = list(res.get("fails") or [])
    want = res.get("answer_contains")
    if want and not re.search(r"(?<!\d)%s(?!\d)" % re.escape(str(want)), rec["final"]):
        fails.append("the answer does not say %s" % want)
    rec["pass"], rec["fails"] = (not fails) and bool(res.get("pass")), fails
    rec["final"] = rec["final"][:300]
    return rec


async def main():
    p = argparse.ArgumentParser(description="The Blender tool-calling bench (see the top of this file).")
    p.add_argument("--selftest", action="store_true", help="check every task's seed, check and reference; no model")
    p.add_argument("--label", default="blender-bench")
    p.add_argument("--base-url", help="the model's OpenAI-compatible /v1")
    p.add_argument("--model")
    p.add_argument("--key-file", help="a file that holds the API key, if the server wants one")
    p.add_argument("--tasks", default="", help="names under tasks/, comma-separated (default: the b tasks; the p ones need the Physika add-on)")
    p.add_argument("--reps", type=int, default=3)
    p.add_argument("--out", default="", help="results file, one JSON line a run (default: results/<label>__blender.jsonl beside the spike's results)")
    p.add_argument("--bridge-port", type=int, default=19876)
    p.add_argument("--live-port", type=int, default=0, help="use the Blender that is OPEN on this computer (its MCP add-on's port, 9876 by default "
                   "in Blender) instead of a background one: the window's tools are given too, and each task empties its scene")
    p.add_argument("--max-steps", type=int, default=30)
    p.add_argument("--max-tokens", type=int, default=16384)
    p.add_argument("--task-minutes", type=float, default=15)
    p.add_argument("--request-timeout", type=float, default=900)
    p.add_argument("--temperature", type=float)
    p.add_argument("--top-p", type=float)
    p.add_argument("--top-k", type=int)
    p.add_argument("--effort", default="", help="reasoning_effort to send (default: none, the model's own)")
    p.add_argument("--system", default="", help="a text file given to the model as its system prompt (a guide, to measure what it changes)")
    a = p.parse_args()
    names = [t for t in a.tasks.split(",") if t] or sorted(d.name for d in TASKS.iterdir() if d.is_dir() and d.name.startswith("b"))
    os.environ["BLENDER_MCP_HOST"], os.environ["BLENDER_MCP_PORT"] = "127.0.0.1", str(a.live_port or a.bridge_port)
    out = Path(a.out) if a.out else HERE.parent / "results" / ("%s__blender%s.jsonl" % (a.label, "-live" if a.live_port else ""))
    proc = None
    if a.live_port:
        # A person's own Blender: never empty a scene that holds work.
        r = in_blender("import bpy\nresult = {'file': bpy.data.filepath, 'dirty': bpy.data.is_dirty}")
        if r.get("status") != "ok":
            sys.exit("no Blender with the MCP add-on answers on port %d: %s" % (a.live_port, str(r)[:200]))
        if r["result"]["file"] or r["result"]["dirty"]:
            sys.exit("the open Blender holds a file or unsaved changes: not touched. Open a new, empty Blender for the bench.")
    else:
        # Blender's own output is a log: in the temp folder, never beside the results.
        proc = start_bridge(a.bridge_port, Path(tempfile.gettempdir()) / ("lol-blender-bench-%d.log" % a.bridge_port))
    try:
        if a.selftest:
            bad = selftest(names)
            print("selftest: %d of %d tasks wrong" % (bad, len(names)) if bad else "selftest: %d tasks, all right" % len(names))
            return 1 if bad else 0
        if not a.base_url or not a.model:
            p.error("--base-url and --model are needed")
        key = Path(a.key_file).read_text(encoding="utf-8").strip() if a.key_file else ""
        mcp = load_server()
        hidden = re.compile(r"_for_cli$") if a.live_port else HIDDEN
        listed = [t for t in await mcp.list_tools() if not hidden.search(t.name)]
        tools = [{"type": "function", "function": {"name": t.name, "description": (t.description or "").strip(), "parameters": t.inputSchema}} for t in listed]
        allowed = {t.name for t in listed}
        recs = []
        for rep in range(1, a.reps + 1):
            for name in names:
                rec = await run_task(mcp, tools, allowed, name, rep, a, key)
                recs.append(rec)
                with open(out, "a", encoding="utf-8") as f:
                    f.write(json.dumps(rec, ensure_ascii=False) + "\n")
                print("%s rep %d: %s in %.0f s, %d steps, %d calls (%d failed)%s" % (
                    name, rep, "PASS" if rec["pass"] else "fail", rec["wall_s"], rec["steps"], len(rec["calls"]), rec["failed_calls"],
                    "" if rec["pass"] else "  " + "; ".join(rec["fails"])[:200] + (" [%s]" % rec["end"] if rec["end"] != "answer" else "")), flush=True)
        by = {}
        for r in recs:
            by.setdefault(r["task"], []).append(r)
        walls = sorted(r["wall_s"] for r in recs)
        print("== %s: %d/%d passed, median %.0f s a task, %d tool calls, %d failed -> %s" % (
            a.label, sum(r["pass"] for r in recs), len(recs), walls[len(walls) // 2], sum(len(r["calls"]) for r in recs),
            sum(r["failed_calls"] for r in recs), out))
        print("   " + " | ".join("%s %d/%d" % (t.split("-")[0], sum(r["pass"] for r in rs), len(rs)) for t, rs in sorted(by.items())))
        return 0
    finally:
        if proc:
            proc.terminate()
        elif a.live_port:
            # Leave the person's Blender as a new one opens: the start-up scene, nothing unsaved (so the next run may start).
            try:
                in_blender("import bpy\nbpy.ops.wm.read_homefile(use_factory_startup=True)\nresult = {}")
            except Exception:
                pass


if __name__ == "__main__":
    sys.exit(asyncio.run(main()))
