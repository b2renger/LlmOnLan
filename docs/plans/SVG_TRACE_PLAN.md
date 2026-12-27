# SVG_TRACE_PLAN: a picture redrawn as an editable SVG, on the farm (Baidu's Unlimited-SVG)

**Status: step 0 approved by the owner, 2026-12-02** ("1 yes by day if no clients"; its home: "2 computer"), **and done
the same day** (14:55–15:03, [RESULTS](../spike/RESULTS.md#unlimited-svg-a-picture-redrawn-as-svg-rtx-pro-6000-beside-the-live-farm-2026-12-02)).
**Steps 1–4 approved 2026-12-02 (15:59, "1 yes") and built the same day** (DEVLOG 16:48; HUMAN_TESTS A36), released in v0.2.25 and
farm-v0.0.59. The `privacy.md` line approved as written, and the gate's start check keeps the farm's safety margin too
(both 18:01, "2 yes", "3 yes"). **The whole run on the PRO 6000, 2026-12-03** (10:28–10:31, by day, a trial root, the
Farm app closed; DEVLOG): ready in 61 s, six drawings in 1.5–1.8 s, a photo in 17 s, a Stop mid-photo freeing vLLM's
slot within 2 s, the instance's log free of pictures and SVGs, nothing left in WSL after a hard kill. Not done yet: a
lesson step (a lesson cannot rely on a plugin that is off by default; the box's `?` example teaches it). Proposed 2026-12-02 (by day), from the owner's question in the chat (09:47): "Could
we include https://huggingface.co/baidu/Unlimited-SVG somewhere as a tool to owui or computer ?". Size: step 0 **S**
(a trial, no product change); steps 1–4 **M** (a farm plugin and a Computer box).

## What it is

Read on 2026-12-02 from the model card and Hugging Face's API (`/api/models/baidu/Unlimited-SVG`); run the same day
(step 0, below).

- **A picture in, an SVG out.** It redraws one picture (a drawing, a logo, a chart, a diagram, a photo) as one
  structured, editable SVG. The prompt is fixed (`<image> SVG:`). It does not draw from a description: the Computer's
  Instruction box already does that with the farm's model (its "Write a p5.js/three.js/SVG/HTML" preset).
- **Small and fast on paper.** 3.34 B parameters in BF16 (6.7 GB of weights, one file), a mixture of experts with about
  0.5 B active per token, built on DeepSeek-OCR (`deepseek_vl_v2`, `trust_remote_code`).
- **MIT licence.** Released 2026-12-01; the repository was created 2026-11-25.
- **Long answers:** "a complete SVG for a complex image often exceeds 10,000 tokens". The examples allow 30,000, with
  `--max-model-len 32768` and `--max-num-seqs 1`.
- **Temperature** by picture (the card): 0–0.3 for diagrams, charts and CAD; 0.5–0.8 for photos.
- **Two ways to run it,** both on x86-64 Linux with an NVIDIA GPU:
  - Transformers (torch 2.6, transformers 4.46.3);
  - vLLM **0.33.0** with torch **2.14.0**: the versions of the farm's own vLLM in WSL (`~/lol-vllm/.venv`, read
    2026-12-02: `vllm-0.33.0`, `torch-2.14.0+cu132`).
- **vLLM's catch.** In vLLM 0.33 the picture size of DeepSeek-OCR models is a module constant:
  - `vllm/transformers_utils/processors/deepseek_ocr.py:21-23` sets `BASE_SIZE = 1024`, `IMAGE_SIZE = 640` and
    `CROP_MODE = True`;
  - the model file imports them when it loads (`model_executor/models/deepseek_ocr.py:55-57`).

  The card edits that installed file to 2048, 2048 and `False`. The farm would not edit vLLM's files. Instead, the SVG
  server would start with a `sitecustomize.py` of ours on its own `PYTHONPATH` that sets the three constants before
  vLLM loads them. That reaches every process of that server and leaves the main vLLM as it is. Step 0 checks that it
  works.

## Where it fits

1. **The Computer: recommended first.**
   - A **Trace** box: an Image in, the SVG's text out, wired to a Preview (its SVG preset exists) or a File (saved as
     `.svg`).
   - It is the pattern the Computer already has for the farm's services: Classify → the farm's Classify service, a
     Document → OCR, a Sound → speech to text.
   - For a teacher: a phone photo of a hand drawing becomes an SVG for a laser cutter, a plotter or a slide.
2. **Open WebUI: possible, as a second step, with nothing changed in Open WebUI.**
   - **How:** the farm lists one more model through LiteLLM ("Trace to SVG"). A person picks it and attaches a
     picture. The farm's gate puts the fixed prompt in place of the text and wraps the reply in an ```` ```svg ````
     fence.
   - **What Open WebUI 0.13.3 does with it:** it shows an `svg` code block with a **Preview** button, and opens it in
     its Artifacts panel. Read on 2026-12-02 in `sidecar/.venv`, `open-webui 0.13.3` by its `METADATA`:
     - the built frontend shows **Preview** for `html` and `svg` blocks when `chat.code_preview` is visible;
     - `isControlVisible` hides a control only when `config.ui.visibility[id] === false`, and always shows it to an
       admin;
     - the server reads `ui.visibility` from the env `UI_VISIBILITY`, `{}` by default (`config.py:1744`), and the
       shell never sets it (`shell/src`: no match);
     - Artifacts open on an `html` block, an `svg` block, or an `xml` block holding `<svg`, unless a person turns off
       *Detect artifacts*.
   - **Its costs:**
     - every person's model picker gets a model that cannot chat;
     - the reply is a code block of 10,000 to 30,000 tokens;
     - the farm must keep the chat model the default.
   - **Not as an Open WebUI tool:** a tool server receives JSON the model writes, never the picture a person attached.
3. **LOL Vibe: later.** The coding agent could trace a picture dropped in a project into an SVG in `refs/`
   ([PICTURE_TO_PAGE_PLAN](PICTURE_TO_PAGE_PLAN.md)).

## Step 0: a trial on the PRO 6000

**S.** Run by a session; no product change.

- **The setup:**
  - the weights at a pinned revision, downloaded into a scratch folder in WSL (6.7 GB);
  - served from the trial root `~/lol-vllm-033` (vLLM 0.33.0), never production's root;
  - the `sitecustomize.py` override, its own loopback port, `--max-num-seqs 1`, and its cache sized in bytes (never
    the card's `--gpu-memory-utilization 0.8`);
  - beside the live farm, which the owner allowed on 2026-11-12, but **never in the farm's own reserves**.
- **The memory first.** On 2026-12-02 between 10:04 and 10:07 (the hook's clock), the card held 77.7 GB of 97.9 GB, with farm-v0.0.58's vLLM serving
  Qwen3.6. Most of the 20 GB left is the farm's own: about 9 GB kept for document reading's model beside vLLM, 1.5 GB
  for document search, and a margin (`farm/src/vllm.js`). 6.7 GB of weights, a 32k cache and 2048×2048 pictures could
  take most of it. So the trial reads `nvidia-smi` first and sizes its cache to leave the reserves free. It runs at
  night, or by day only when the farm has no clients.
- **Eight pictures a teacher might bring,** none of a person, of a pupil's work or of a real brand, since the results
  are published:
  - a phone photo of a hand drawing;
  - LlmOnLan's own icon, as the logo;
  - a bar chart and a flow diagram, drawn for the test;
  - a scanned worksheet;
  - a photo of an object;
  - a map, drawn for the test or under a licence that allows it;
  - a technical drawing.
- **For each picture:**
  - the time to a complete SVG, its tokens and tokens per second;
  - whether the SVG parses;
  - a PNG of it beside the original, for the owner to judge.
- **Also measured:**
  - the GPU memory it takes;
  - two pictures at once (`--max-num-seqs 2`);
  - one picture at vLLM's default size, against the 2048 override.
- **The repository's Python files** (`modeling_unlimitedsvg.py`, `deepencoder.py`, the configuration code) are read
  before anything runs them, since `trust_remote_code` runs them on the farm.
- **Done when:** the table is in [RESULTS](../spike/RESULTS.md), the renders are in `docs/spike/results/`, and the
  plan's steps below are sized from them.

**Done, 2026-12-02 (14:55–15:03), beside the live farm with 0 clients** (owner, 14:54: in the safety margin, never
document reading's 9 GiB, with a guard). The detail: [RESULTS](../spike/RESULTS.md#unlimited-svg-a-picture-redrawn-as-svg-rtx-pro-6000-beside-the-live-farm-2026-12-02);
the sheets: `docs/spike/results/svg-trace-2026-12-02/`; the scripts: `docs/spike/runs/svg_trace/`.

- **No remote code runs.** vLLM serves it with its own `DeepseekOCRForCausalLM` and `deepseek_vl_v2` config, without
  `--trust-remote-code`. The repository's `modeling_unlimitedsvg.py` (which calls `eval()` on the model's output) is
  never imported.
- **The size override works** as a `sitecustomize.py` on the server's own `PYTHONPATH`: the prompt is 1,060 tokens with
  it, 696 without. Without it a chart's bars all came out the same height and a photographed drawing was lost.
- **Fast:** a chart, a diagram, a map, a plan, a logo or a worksheet in **1.3–2.6 s** (about 650 tok/s, first token
  0.15–0.33 s); a photographed drawing in 5.5 s. Two at once: about 1,050 tok/s together.
- **Good on drawn and printed pictures**, with small faults in about half of them (a lost colour, an abbreviated month,
  loose arrowheads, broken pie charts). Real `<text>`, groups named by meaning.
- **Temperature 0 by default:** the photographed drawing broke at the card's 0.5 for photos and that answer left a `<g>`
  open; at 0 it came out right but its roof (one sample each). The desk render ran only at 0.5 and came out fine. Real
  photos, where the card warns of loops at 0, are untested.
- **Memory:** 9.1 GiB once ready, 9.8 GiB after requests (9,295 and 10,020 MiB), with `--max-num-batched-tokens 2048` and a
  1.9 GiB cache. vLLM's default 8,192-token batches took 11.2 GiB at the start.
- **The first picture after the first start took 22.5 s,** every later one 0.15–0.33 s; the restart answered its first in
  0.46 s, apparently a compile cached on disk (not checked).
- **Not tried:** real phone photos and scans (simulated here), photos of objects (a render here), more than two at
  once, the Spark.

## Steps 1–4, after step 0 and the owner's yes

1. **The farm's plugin `svg`, off by default.**
   - A second vLLM server from the farm's own vLLM venv: one more process; the weights in the farm's model folder,
     downloaded at a pinned revision and checked by sha256.
   - Step 0's flags: no `--trust-remote-code`, `--max-model-len 32768`, `--max-num-batched-tokens 2048`, a 1.9 GiB
     cache, the card's CUDA graphs; the size hook (`docs/spike/runs/svg_trace/hook/sitecustomize.py`) moves to
     `farm/vllm/` and goes on this server's `PYTHONPATH` only.
   - Its memory, **about 10 GiB** (9.8 GiB measured after two at once), kept out of vLLM's *Automatic* memory, as speech
     to text's is (`stt.reserveGib`). On this farm (2026-12-02, `planFor`'s functions on the live config): Qwen3.6's pool
     50 → 40 GiB, full 64k conversations 67 → 53, **the seats stay 48** (the measured figure for this card).
   - Two pictures at a time (step 0 measured two; more is a measurement first); the next ones wait (`MAX_WAITING`).
     **The sampling follows the kind of picture** the box says (the real pictures, RESULTS): a drawing at temperature
     0, a photo at 0.5 (at 0, four photos of five looped to the cap). The farm owns that mapping, so a better one (vLLM's
     n-gram blocker, not measured yet) changes no client. A reply that repeats itself exactly is stopped as a loop. One
     throwaway picture once the server is ready, so the first person does not wait the first start's ~20 s. No picture
     or SVG is ever logged.
   - The panel's switch, with its install as a job. The farm's snapshot says when it is there.
   - A farm without vLLM (Ollama, a Mac) shows it as unavailable.
2. **The Computer's Trace box.**
   - An Image in, the SVG's text out. A choice, *A drawing* (the default: charts, diagrams, plans, logos, worksheets,
     1–3 s) or *A photo* (a phone photo, a picture with light and texture: up to two minutes).
   - A status line (waiting, drawing, *N* tokens) and Stop.
   - A complete SVG, or an error. An SVG that does not parse because a group was left open (step 0 saw one) gets its
     groups closed and is checked again; anything else is an error, never a broken file passed on.
   - The box's help, and one step in a lesson.
3. **`privacy.md`, with the owner's yes:** the Trace box sends an Image box's pixels to the farm's SVG service, which
   keeps nothing and logs nothing.
4. **Tests:**
   - the plugin's descriptor and launcher in the farm suite;
   - the override checked against vLLM's file, so a vLLM bump that renames the constants fails a test, not a class;
   - a harness scenario with a mock farm.

Open WebUI's model (§ *Where it fits*, 2) only if the owner asks for it after steps 1–4.

### How it is built (2026-12-02, approved "1 yes" at 15:59)

The farm runs every plugin as **one child** it supervises (`plugins/registry.js` `FarmService`), and every plugin today
is a native process; vLLM's relay listens on the farm's loopback only. So:

- **`farm/src/svg.js`, one file as `bus.js` is** (its helpers for the farm, and the child it forks with
  `process.execPath`): the **gate**. No new dependency, no venv.
  - At start it checks the GPU's free memory (`nvidia-smi`): the SVG server's ~10 GiB **and** document reading's
    reserve when OCR is on, or it refuses with the reason (a farm restart makes room: the engine's pool is sized
    without it then). Then it starts the WSL vLLM through `vllm.js`'s `scriptCommand` and `serve.sh`, as an
    **instance** (`LOL_VLLM_INSTANCE=svg`), with stdin kept open: if the gate dies, serve.sh's watchdog stops vLLM.
    One throwaway picture once vLLM is ready, then `/health` says ready.
  - It listens where the farm's plugins bind, with the plugin key (Bearer), and answers `POST /trace`: the picture's
    bytes (an image type, at most 20 MB) and the kind of picture. It sends vLLM the fixed prompt with the settings for
    that kind (`drawing`: temperature 0; `photo`: 0.5; at most 30,000 tokens; a reply whose last 600 characters repeat
    exactly is stopped, code `loop`) and streams back NDJSON: `{tokens}` about once a second, then `{svg}` or
    `{error, code}`. Two at once
    (vLLM's `--max-num-seqs 2`), up to 8 waiting, a 429 beyond. A client that goes away cancels its request upstream.
    It logs counts and seconds, never a picture or an SVG.
- **`farm/vllm/serve.sh` and `stop.sh`: an instance name.** With `LOL_VLLM_INSTANCE` set, a server keeps its own
  `run/<name>.pgid`, `run/<name>.sock` and `logs/<name>.log`, never writes `managed-by-farm`, and `stop.sh` finds it by
  them. Unset, every path is as today (the engine's tests and the farm's adoption unchanged).
- **`farm/vllm/svg_hook/sitecustomize.py`** (step 0's hook), on the instance's `PYTHONPATH` only.
- **The weights:** `<the vLLM root>/hf/Unlimited-SVG` at the pinned revision, downloaded by the plugin's install job
  with the venv's `hf` (through `scriptCommand`), and checked by size and sha256 before the first start.
- **The farm's wiring,** as `stt`'s (the explorer's map): `SvgSchema` (off, its port, the vLLM port 8101), a registry
  descriptor (`late`: it starts once the farm is public, into room the engine's pool left for it), `reserveGib` in
  `poolGib`/`planFor`/`gpuFit` while it is on and not up, the snapshot's `svg` (url + key, only when up),
  `/lol/plugin-keys`, the contract schema, `lol down`'s pid. Unavailable (the panel says why) without a vLLM install.
- **The client:** `farmSelect.ts`/`discovery.ts` carry `svg` as `stt` is carried; `net/farm.mjs` and
  `core/types.mjs` gain the field; `net/trace.mjs` is the one door (lint rule 11); `graph/parts/trace.mjs` is the box
  (an `image` in, `text` with the `svg` format out; the kind of picture; a status line with the tokens; Stop; groups
  left open closed and the result parsed with `DOMParser`, or an error); its strings, palette row, a `?` example; the
  mock farm's route.
- **Tests:** the farm suite (config, descriptor, gate: key, size, type, queue, cancel, the NDJSON with a fake vLLM;
  serve.sh's instance paths; the hook against vLLM's file); the client's unit tests (the one door's error table, the
  repair) and a harness scenario with the mock farm. A real run on the PRO 6000 before it is called done.

## Risks

- **Remote code:** step 0 served it without `--trust-remote-code`, so none of the repository's Python runs. Pin the
  revision, and check at each bump that vLLM still resolves it to its own classes.
- **Long answers:** a drawn picture took 1.3–2.6 s and a photographed drawing 5.5 s, but a bad answer can run long
  (8,990 tokens, 22 s, at temperature 0.5). A class of 25 is about 30 s of work at two at once.
- **A model one day old:** its vLLM recipe sets `VLLM_USE_V2_MODEL_RUNNER=0`, `TRITON_ALLOW_NON_CONSTEXPR_GLOBALS=1`
  and a cuDNN library path; a vLLM bump may break it.
- **Where it runs:** not on Ollama farms. The Spark (arm64) is untested.

## Questions for the owner

1. ~~Run step 0?~~ Answered 2026-12-02: "1 yes by day if no clients"; run the same day.
2. ~~Its home?~~ Answered 2026-12-02: "2 computer".
3. **Build steps 1–4** (the farm's `svg` plugin, off by default; the Computer's Trace box; the `privacy.md` line, worded
   for the owner's yes)? When an operator turns it on, it keeps about 10 GiB: on this farm Qwen3.6's pool 50 → 40 GiB,
   full 64k conversations 67 → 53, the seats stay 48. Size **M**, about two sessions. Recommended: yes, after the owner
   has looked at the sheets in `docs/spike/results/svg-trace-2026-12-02/`. *Default if no answer:* not built.
4. **Real pictures:** may the weights stay in `~/lol-scratch/usvg` (6.3 GiB, WSL) for a run on two or three real phone
   photos the owner provides (a hand drawing, a page, an object; no person)? *Default if no answer:* the next session
   deletes `~/lol-scratch/usvg`.
