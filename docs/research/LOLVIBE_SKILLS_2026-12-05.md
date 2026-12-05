# LOL Vibe skills: what exists online, and what fits our coding agent (2026-12-05)

Asked by the owner on 2026-12-05 at 15:07: skills that specialise LOL Vibe's coding agent in five topics:
- three.js;
- shaders (starting from https://github.com/gokayfem/shader-skills);
- talking to devices (Arduino, OSC, ESP32, WebSockets);
- export to a Computer box;
- XR on a Quest 3 with Meta's tools and Quest Browser's features (occlusion, depth).

The plan built on this note is [LOLVIBE_SKILLS_PLAN](../plans/LOLVIBE_SKILLS_PLAN.md).

How this was checked: the repo's code at `main` (`7635ab6`), GitHub's API (`gh api`) for licences, dates and file
sizes, the raw files of three.js r187, and four read-only `docs` explorers for the web. **Claims marked
*(explorer)* came through a summarising fetch and were not re-read verbatim.**

## 1. What a skill is in LOL Vibe today

- **The mechanism exists; a new skill is a folder, not code.** dsh's `skill-filesystem` plugin reads skills (a folder
  with a `SKILL.md`: YAML `name`, `description`, then instructions) from `DATA_DIR/skills` only
  (`shell/src/main/studio.ts:212-215`, `includeDefaultRoots: false`). The client seeds that folder from
  `shell/assets/skills/` and refreshes a copy while a person has not edited it (`seedSkills`, `studio.ts:1067`). The
  three skills shipped:

  | Skill | `SKILL.md` | Source |
  |---|---|---|
  | `ponytail` | 6.6 KB | ours |
  | `agent-page` | 5.8 KB | ours |
  | `graphify` | 7.1 KB | adapted from Graphify-Labs, Apache-2.0, with its NOTICE |
- **Only the `description` is in every request;** the body arrives when the model calls the `skill` tool, wrapped as
  `<skill_content>` with the line *"Base directory for this skill: <path>. Resolve relative paths … Load referenced
  resources only as needed."* (`dsh-skill/lib/index.js`, `renderSkillContent`).
- **A skill's other files cannot be read today.** The project fence refuses any file tool outside the project
  (`studio.ts:896`, *"only files inside this project can be read or changed"*). `DATA_DIR/skills/<name>/` is outside
  it. So a reference file a skill points to costs the model a refused call. That is why the three shipped skills are
  one file each.
- **The models do load skills by themselves.** Every coding-agent run since 2026-11-06 records its calls
  (`docs/spike/ide/run.js`, `callNames`); no task prompt names a skill. Counted on 2026-12-05:

  | Runs (file in `docs/spike/results/`) | Runs | `skill` calls |
  |---|---|---|
  | Qwen3.6 on the farm's vLLM (`qwen36-farm-vllm-nvfp4__ide-5x3__20261204`) | 15 | 10, all `ponytail` |
  | Qwen4 on Ollama (`qwen4-35b-a3b-ollama-q4km__ide-5x3`) | 15 | 13 |
  | Gemma 4 26B, three Ollama versions (`trial-*-gemma426__ide-45`) | 45 each | 1, 1, 0 |
  | Gemma 4 26B on vLLM 0.34 (`n13-vllm034-gemma426__65536`) | 30 | 3 |

  Qwen3.6 loaded `ponytail` on the code tasks (t1, t3, t4, t5), as call 3 to 12, never on the p5 sketch (t2).
  `agent-page` and `graphify` never fired: no task called for them. So on the farm's model a skill is found by its
  description. Gemma 4 almost never loads one.
- **The room a skill has:** the live farm gives each seat 65 536 tokens (`/lol/self` at 15:12, Qwen3.6 on vLLM). A
  10 KB body is about 2 500 tokens.
- **Where a page runs, and what it may use:**
  - **The Preview:** a static server per project on `127.0.0.1` (`studio.ts:1119`, plain `http`). No request filter
    is set on it, so a page may fetch the web and open a `ws://`.
  - **Web Serial, camera and microphone:** granted to the app's own `file://` page only (`serial.ts:28-39`). A
    project's page gets none of them in the Preview. *Open in browser* (Chrome, `127.0.0.1` is a secure context) has
    Web Serial.
  - **The LAN share:** plain `http` too, so another device that opens it is not in a secure context.
- **The Computer runs a different three.js.**
  - Its sandbox has r160's UMD `three.min.js`, p5, matter and d3 (`shell/renderer/chat/sandbox/lib/README.md`),
    with no addons (no OrbitControls).
  - It is evaluated as text under `default-src 'none'`: no module, no CDN.
  - r160 is the last three.js with a UMD build.
- **Devices are the Computer's job today.**
  - **Receive:** a board's lines over USB serial, 115200 baud by default, split on `\n` (`net/serial.mjs:17-39`).
  - **Send:** OSC, Art-Net DMX, MQTT, WebSocket, HTTP POST, USB serial, through one choke point in main
    (`outputs.ts`), disarmed until a person arms the outputs.
  - **MCP:** with *Use the Computer* on, the agent has `list_graphs`, `open_graph`, `new_graph`, `read_graph`,
    `list_box_types`, `add_box`, `connect_boxes`, `set_box` and `run_graph` (`mcp.ts:161-169`). The fence refuses them
    while planning.

## 2. Per topic: what exists, and what adapts

Licences are GitHub's detection (`gh api repos/…`, 2026-12-05) unless marked.

### three.js

| Source | Licence | Size | Pushed | Fit |
|---|---|---|---|---|
| three.js's own [`docs/llms.txt`](https://threejs.org/docs/llms.txt) (in `mrdoob/three.js`) | MIT | 5.4 KB | r187, 2026-10-30 | Import map, WebGLRenderer by default, WebGPURenderer and TSL when needed. Short and current: the best base. |
| [CloudAI-X/threejs-skills](https://github.com/cloudai-x/threejs-skills) | MIT | 13 skills, 18–30 KB each (314 KB) | 2026-10-19 | Broad and deep (animation, loaders, post-processing, performance, R3F…); bare `three` specifiers. Too large as is: rules to condense. |
| [secondsky/claude-skills `threejs`](https://github.com/secondsky/claude-skills) | MIT | ~450 lines *(explorer)* | 2026-11-30 | r160+, patterns and disposal. |
| [emalorenzo/three-agent-skills](https://github.com/emalorenzo/three-agent-skills) | no licence file (README says MIT) | ~280 lines *(explorer)* | 2026-01-28 | Import maps; **ideas only, no text**. |

What adapts: three.js's `llms.txt` rules, plus CloudAI-X's warnings condensed to one page:
- `getElapsedTime()` calls `getDelta()`, so the mixer stalls *(explorer)*;
- `colorSpace` on colour textures;
- `controls.update()` with damping;
- dispose what you replace;
- nothing allocated in the render loop.

What does not adapt: R3F, npm, bundlers. **The open choice is where the page gets three.js** (plan, question 1):
- a jsDelivr import map, as [LOLVIBE_IDE_GUIDE](../LOLVIBE_IDE_GUIDE.md) §2's example does. It needs the internet
  on the laptop and on any device that opens the share, and `privacy.md` names no CDN today.
- or r187 served by the Preview: `three.module.min.js` 392 KB + `three.core.min.js` 422 KB, plus the addons used
  (OrbitControls 41 KB, XRButton 5 KB; sizes from jsDelivr, 15:15).

### Shaders

| Source | Licence | Size | Pushed | Fit |
|---|---|---|---|---|
| [gokayfem/shader-skills](https://github.com/gokayfem/shader-skills) `skills/shader-art-coding` | MIT | `SKILL.md` 9.7 KB; the skill folder 79 files, ~546 KB | 2026-11-28 (746 ★) | See the list below. |
| [MiniMax-AI/skills `shader-dev`](https://github.com/MiniMax-AI/skills) | MIT | many files *(explorer)* | 2026-11-10 | GLSL techniques with a WebGL2 standalone-page section *(explorer)*; no scripts. |
| [dgreenheck/webgpu-claude-skill](https://github.com/dgreenheck/webgpu-claude-skill) | none | 24 files, 138 KB *(explorer)* | 2026-04-10 | TSL/WebGPU; **ideas only**. |

What gokayfem's skill holds:
- GLSL ES 3.00 in Shadertoy's `mainImage`;
- a tested library: 22 modules, ~110 KB;
- 20 references (one of 61 KB) and 33 templates;
- `scripts/glsl_tools.py`, which `bundle`s the library functions a shader uses and `check`s it.

Its workflow rests on that Python bundler. Its own rule is *"Do not paste or re-derive library code; it is tested"*
*(explorer)*.

What adapts:
- the workflow, the routing (subject → technique) and the rules, such as *"No `fract(sin(...) * 43758.5453)` hashes.
  Use `hash12` / `hash22` / `hash33` (integer PCG)"* *(explorer)*;
- a small subset of the library inline: PCG hash, value noise and fBm, a few SDFs, the raymarch loop, a tonemap;
- a 40-line WebGL2 page that runs a `mainImage` shader. It needs **no library and no CDN**, and it works in a LOL Vibe
  page and in the Computer's Preview box alike.

What does not adapt:
- the bundler and `check`, which need a shell;
- the 500 KB of references, which need the fence opened (plan, *Later*).

### Devices: Arduino, ESP32, OSC, WebSockets

| Source | Licence | Fit |
|---|---|---|
| [ezrover/ESP32-AI-Agent-Skill](https://github.com/ezrover/ESP32-AI-Agent-Skill) | MIT *(explorer)* | ESP-IDF/PlatformIO; Python scripts. |
| [wedsamuel1230/arduino-skills](https://github.com/wedsamuel1230/arduino-skills) | MIT *(explorer)* | arduino-cli and `uv run` scripts. |
| [adamlipecz/esp32-firmware-engineer-skill](https://github.com/adamlipecz/esp32-firmware-engineer-skill) | none found *(explorer)* | Shell wrappers. |
| Espressif's MCP servers (docs, `idf.py mcp-server`, 2026-04) | — | Need a shell or an account. |

Every one found runs tools (flash, monitor, build), which the agent cannot. Nothing official from Arduino. **The
skill is ours to write**, from what the code already does:
- the agent writes the sketch (`.ino`) as a file, and the person uploads it with the Arduino IDE;
- the sketch speaks the Computer's language: `Serial.begin(115200)`, one reading a line;
- the page reads and shows; outputs go through the Computer's Send box, armed by a person;
- an ESP32 on Wi-Fi is a `ws://` server that the page reaches. `http://127.0.0.1` pages may open `ws://`; an
  `https` page may not *(MDN on mixed content, explorer, not quoted for WebSocket)*;
- OSC from a page is impossible (no UDP in a browser), so it goes through the Send box. osc-js (MIT) needs a bridge
  process; osc.js is MIT/GPL *(explorer)*.

### Export to a Computer box

Nothing online: it is ours. The facts it rests on are in §1:
- the sandbox's r160 UMD and no addons;
- no module and no CDN;
- the MCP tools when *Use the Computer* is on.

A page written for the Preview (an import map, r187, OrbitControls) does not run in a Computer box as it is: the skill
says what to change (global `THREE`, r160, its own small orbit, no `import`). The plan asks what the owner means by
*export* (question 3).

### XR on a Quest 3

| Source | Licence | Fit |
|---|---|---|
| Meta's [agentic-tools](https://github.com/meta-quest/agentic-tools) `hz-iwsdk-webxr` (34 skills, 309 ★, pushed 2026-09-24) | Apache-2.0 | ~290 lines *(explorer)*; needs npm, Vite, mkcert and the `metavr` CLI. Its knowledge adapts; its setup does not. |
| [meta/immersive-web-sdk](https://github.com/meta/immersive-web-sdk) (IWSDK 1.0, blog 2026-10-14; `@iwsdk/core` 1.2.0 on `main`) | MIT | three.js (`super-three@0.185.0`) with an ECS, an MCP server inside the Vite dev server, 6 skills *(explorer)*. Needs npm and Vite: not usable without a bundler. |
| Reality Accelerator Toolkit `ratk` 0.3.0 | MIT *(explorer)* | Planes, meshes, anchors, hit test; CommonJS `main` only *(explorer)*. |

**What three.js r187 already does, checked in its source:**
- **Depth occlusion is automatic.** It applies when the session enabled `depth-sensing` with `depthUsage ==
  'gpu-optimized'` (`WebXRManager.js:945-957`): the renderer then draws the headset's depth into the depth buffer
  (`WebXRDepthSensing.js`, `WebGLRenderer.js:1714`).
- **The setup:** the r187 example `webxr_xr_dragging_custom_depth.html` asks for it with
  `XRButton.createButton(renderer, { optionalFeatures: ['depth-sensing'], depthSensing: { usagePreference:
  ['gpu-optimized'], dataFormatPreference: [] } })`.
- **Not in r160:** `WebXRDepthSensing.js` is absent at r160 (404). So an XR page cannot be a Computer box.
- **Other r187 examples:** hit test, plane detection, lighting, camera access, hand input.

**Quest Browser:**
- Meta's docs confirm `immersive-ar` passthrough, plane detection, anchors (8 per site) and hand tracking *(explorer)*.
- **Depth sensing on Quest Browser is not confirmed** by a page we could open; IWSDK's guide uses `gpu-optimized`
  and `float32` *(explorer)*. To be tried on the headset.

**The secure context.** WebXR needs one, and the LAN share is plain `http`. Meta's docs use HTTPS on the LAN IP
(a self-signed certificate) or `adb` port forwarding to `localhost` *(explorer)*. Quest Browser's
`unsafely-treat-insecure-origin-as-secure` flag is documented only by NVIDIA's CloudXR guide *(explorer)*. Plan,
question 4.

## 3. Not verified

- Every *(explorer)* claim above (the summarising fetches).
- The SKILL.md bodies of MiniMax, secondsky, Meta's `hz-iwsdk-webxr`, ezrover and wedsamuel1230.
- Quest Browser's depth sensing and the insecure-origin flag; both need the headset.
- Whether Qwen3.6 loads a skill whose description is in French when the request is in French (no run asked in French).

## Sources

- The repo:
  - `shell/src/main/studio.ts` (212-215, 896, 1067, 1119);
  - `shell/src/main/serial.ts:28-39`;
  - `shell/renderer/chat/net/serial.mjs:17-39`;
  - `shell/src/main/mcp.ts:161-169`;
  - `shell/renderer/chat/sandbox/lib/README.md`;
  - `shell/dsh/build/dsh-runtime/node_modules/@deepseek-ai/dsh-skill/lib/index.js`;
  - `docs/spike/results/*.jsonl`.
- GitHub's API, 2026-12-05: `repos/<owner>/<repo>` and `git/trees/main?recursive=1` for CloudAI-X/threejs-skills,
  emalorenzo/three-agent-skills, secondsky/claude-skills, gokayfem/shader-skills, meta-quest/agentic-tools,
  meta/immersive-web-sdk, MiniMax-AI/skills, mrdoob/three.js.
- three.js r187:
  - https://raw.githubusercontent.com/mrdoob/three.js/r187/src/renderers/webxr/WebXRManager.js;
  - …/WebXRDepthSensing.js;
  - …/src/renderers/WebGLRenderer.js;
  - …/examples/webxr_xr_dragging_custom_depth.html;
  - https://threejs.org/docs/llms.txt.
- Meta:
  - https://developers.meta.com/vr/blog/immersive-web-sdk-1-0/;
  - https://developers.meta.com/horizon/documentation/web/iwsdk-ai-assisted-dev-tooling;
  - https://developers.meta.com/horizon/documentation/web/webxr-mixed-reality/;
  - https://developers.meta.com/horizon/documentation/web/webxr-first-steps;
  - https://developers.meta.com/horizon/documentation/web/iwsdk-guide-depth-sensing/.
- W3C: https://www.w3.org/TR/webxr-depth-sensing-1/.
- NVIDIA: https://docs.nvidia.com/cloudxr-sdk/latest/usr_guide/cloudxr_js/client_setup.html.
- MDN: Secure contexts, Mixed content, Web Serial API. Electron: `session` (`select-serial-port`).
