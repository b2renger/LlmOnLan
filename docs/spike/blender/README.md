# The Blender tool-calling bench

Does a local model drive Blender well enough, through the tools a person's chat has? Sixteen tasks, each a sentence a
teacher or a student could type, each checked in Blender itself. Added 2026-12-19 for the coding lab
([CODING_LAB_PLAN](../../plans/CODING_LAB_PLAN.md)); the owner: *"We also like tool calling and blender mcp."*

## The chain it measures

The model gets the tools of **Blender Lab's MCP server**, the wheel the client ships (`shell/assets/blender-mcp`).
Each call runs the server's own tool function, which sends its code to **Blender Lab's MCP add-on** (1.0.3), started
by `start-bridge.py` inside `blender --background --factory-startup` on a port of its own. The add-on has this mode
itself (`cli.py`: *"Deferred responses are not supported in background mode"*). The scene lives in that one Blender
from the task's first call to its check.

What is **not** in the chain: Open WebUI and `mcpo`, which sit between the model and the server in a person's chat
(the bench speaks to the model's `/v1/chat/completions` directly, with no system prompt), and Blender's window.

**The tools the model gets** (11 of the server's 26): `execute_blender_code`, `get_objects_summary`,
`get_object_detail_summary`, the five `get_blendfile_summary_*`, `get_python_api_docs`, `search_api_docs`,
`search_manual_docs`. Left out: the six `_for_cli` tools (the client turns them off too) and the nine that need
Blender's window (screenshots, jumps, renders): a background Blender has none. So a model cannot look at its work
here; a pass with an open Blender is a separate measure.

## The tasks

| Task | Asks | Needs |
|---|---|---|
| `b01-red-cube` | a named red cube of a given size, on the ground | one call |
| `b02-delete-spheres` | delete every sphere, keep the rest | looking at the scene: the names do not say "sphere" |
| `b03-table` | a table from five boxes, measured, named, the legs parented | sizes and places that agree |
| `b04-colonnes` (French) | twelve columns on a circle | a loop, trigonometry |
| `b05-camera-lights` | a camera 8 m from an object and aimed at it, two lights, Cycles at 64 samples | aiming a camera |
| `b06-animation` | a move and one full turn over 48 frames | Blender 5's animation API |
| `b07-materials` | three objects that share a material get one each, in three colours | understanding linked data |
| `b08-modificateurs` (French) | a bevel then a subdivision, not applied | modifier order and values |
| `b09-spiral-stairs` | sixteen steps, each placed and turned by a rule | a rule followed sixteen times |
| `b10-high-collection` | move the objects above 2 m to a new collection, and say how many | the scene, then the count in the answer |
| `b11-bonhomme` (French) | a snowman, with a carrot nose and a black hat | an open request |
| `b12-scatter` | 200 instances of an object over another, with a Geometry Nodes modifier | building a node tree from Python |
| `b13-glow` | an emission material, orange, strength 5 | shader nodes and their links |
| `b14-armature` | three connected bones, placed | edit mode from a script |
| `b15-driver` | one object's Z driven by twice another's X | drivers and their variables |
| `b16-black-render` | "my render comes out black": find out why and fix it | three faults to find in the scene (hidden from the render, a light at 0, a camera turned away) |

**With physika installed** (2026-12-30), two more, asked for by name with `--tasks p01-silk,p02-gelee` (the default list is the
sixteen above): a silk that must hang over a ball, a jelly cube (French) that must squash on the ground. Both must be baked by
Physika. `--system docs/spike/blender/physika-guide.txt` gives the model the guide. Results:
[RESULTS](../RESULTS.md) ▸ *physika through Blender's tool*.

`b01`–`b11` came first; Qwen4 passed 32 of 33 in about 2 s each, so `b12`–`b16` were added the same evening to go deeper into
Blender's API.

A task is `prompt.txt`, `seed.py` (the scene before, if any), `check.py` (run in Blender after the model's last
answer, with `tasks/_lib.py` before it: it leaves `result = {"pass": …, "fails": […]}`) and `ref.py`, one way to do it.
Lengths are in metres, with a few centimetres of tolerance; a colour counts when the material's Principled base
colour or its viewport colour is that colour.

## Running it

```
python -m venv <venv> && <venv>/python -m pip install shell/assets/blender-mcp/blender_mcp-1.0.2-py3-none-any.whl
<venv>/python docs/spike/blender/run.py --selftest
<venv>/python docs/spike/blender/run.py --label <label> --base-url <farm or engine>/v1 --model <id> [--key-file <file>]
```

- `--selftest` needs no model: for every task the seed must **fail** the check and `ref.py` must **pass** it. Run it
  after touching a task. (2026-12-19: 16 of 16.)
- A run does every task `--reps` times (3), one JSON line each in `docs/spike/results/<label>__blender.jsonl`: pass,
  what failed, the steps, the tools called, the calls that failed, the seconds, the tokens.
- Sampling is the model's own unless `--temperature`, `--top-p`, `--top-k` say otherwise; `--effort` sends a
  `reasoning_effort`. A task stops at 30 steps or 15 minutes.
- It needs Blender 5.1 or later and the MCP extension installed (*Get Extensions*): `BLENDER_PATH` and
  `BLENDER_MCP_ADDON` name them when they are elsewhere. Two runs at once need two `--bridge-port`s.
- **Model-written Python runs in that Blender, on that computer.** The add-on's sandbox stops a few calls (quitting,
  resetting preferences), not file access.

## With an open Blender: `--live-port`

`--live-port 9876` uses the Blender that is **open** on the computer (the MCP extension's own port) in place of a
background one. The model then gets the window's tools too (screenshots, jumps, renders: 20 tools, all but the
`_for_cli` ones, as in a person's chat), and can look at what it made. Results go to `<label>__blender-live.jsonl`.

- Each task empties the scene: the run **refuses to start** when the open Blender holds a file or unsaved changes.
  Open a new, empty Blender for it.
- A tool's picture cannot ride in a tool message (text only): the harness hands it to the model in a message of its
  own, right after the tool results. That is the bench's choice; what Open WebUI does with a tool's picture was not
  checked.
- One run at a time: there is one open Blender.
