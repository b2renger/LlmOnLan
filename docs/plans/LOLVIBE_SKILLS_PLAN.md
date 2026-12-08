# LOLVIBE_SKILLS_PLAN: skills that specialise LOL Vibe's coding agent

**Status: approved by the owner, 2026-12-08** (the chat, 09:58; DECISIONS): the pilot `shader-art` (step 1) now;
three.js served by the Preview *and* exported with the project's code (question 1: step 2 writes how before it is
built); the Quest's flag first, with a human test (question 4); questions 2 and 3 by their defaults of 2026-12-06.
Proposed 2026-12-05 (by day). The owner asked at 15:07 for
skills on five topics, researched against what exists online:
[LOLVIBE_SKILLS_2026-12-05](../research/LOLVIBE_SKILLS_2026-12-05.md). This plan rests on that note's facts.

## What we build

Five skills in `shell/assets/skills/`, seeded into every data folder as `ponytail`, `agent-page` and `graphify` are.
**The agent's code does not change:** dsh's `skill` tool, the `skill-filesystem` plugin and the seeding exist
(`studio.ts:212-215`, `seedSkills`). On the farm's model a skill is found by its description: Qwen3.6 loaded
`ponytail` in 10 of 15 runs that never named it. Gemma 4 26B almost never loads one (1 in 45).

## Rules for every skill

1. **One file:**
   - a `SKILL.md` of at most 10 KB (about 2 500 tokens; a seat has 65 536);
   - **no reference to a file beside it**, because the project fence refuses reading `DATA_DIR/skills` (`studio.ts:896`).
   - A skill that needs more waits for *Later*.
2. **The description says when, in English and in French,** since teachers ask in French ("scène 3D", "shader",
   "capteur", "carte Arduino", "casque", "réalité mixte"). It stays short: it goes in every request.
3. **It names the three.js it targets:**
   - a Computer box: r160 UMD, the global `THREE`, no addons;
   - a page: r187 as modules, from where question 1 says.
4. **Licences:**
   - MIT text: the `LICENSE` beside the `SKILL.md` (as `ponytail`);
   - Apache-2.0: `LICENSE`, `NOTICE` and what we changed (as `graphify`);
   - a source with no licence file: ideas only, no text.
5. **Nothing new leaves the computer without `privacy.md` and the owner's yes:** a CDN, a socket to a device.
6. **Devices:** pages read and show; outputs go through the Computer's Send box, armed by a person (question 2).

## The five skills

| Skill | Built from | Targets | Should fire on | Should not fire on |
|---|---|---|---|---|
| `shader-art` (**the pilot**) | gokayfem/shader-skills `shader-art-coding` (MIT): its workflow, routing and rules; a ~6 KB inline subset of its library (PCG hash, value noise and fBm, SDFs, raymarch, tonemap); a 40-line WebGL2 runner for `mainImage` | WebGL2, GLSL ES 3.00; no library, no CDN; the same page runs in a Computer Preview box | "a page with an animated sunset over the sea, as a shader"; "un fond animé en shader pour la page d'accueil" | "a CSS gradient background" (gokayfem's own negative eval) |
| `threejs` | three.js's `docs/llms.txt` (MIT, r187) + CloudAI-X/threejs-skills's warnings, condensed (MIT) | r187 modules, from where question 1 says; WebGLRenderer by default | "une scène 3D : un système solaire qu'on fait tourner à la souris"; "a 3D room with a lamp and shadows" | t2's p5 sketch |
| `computer-box` | ours | r160 UMD in the Computer's sandbox; the MCP tools when *Use the Computer* is on | "make this scene work as a Computer box"; with *Use the Computer*: "put this page in a graph with a Receive box" | "make the page" alone |
| `devices` | ours (every skill online flashes or monitors with tools the agent lacks) | an Arduino or ESP32 sketch as a file for the Arduino IDE; `Serial.begin(115200)`, one reading a line (the Receive box); an ESP32 as a `ws://` server; OSC through the Send box | "un capteur de température sur Arduino, affiché dans le Computer"; "an ESP32 sends a potentiometer to a page over WebSocket" | "a page with a slider" |
| `webxr-quest` | Meta's `hz-iwsdk-webxr` (Apache-2.0), its knowledge rewritten for plain three.js r187 (IWSDK needs npm and Vite) | `immersive-ar`, XRButton, `depth-sensing` with `gpu-optimized` (three.js then occludes by itself), hit test, planes, anchors, hands; how the headset gets a secure context (question 4) | "une scène en réalité mixte pour le Quest 3 où une balle passe derrière les vrais meubles"; "a VR room with hand tracking" | "a 3D scene for the screen" |

## Steps

1. **The pilot, `shader-art` (S).**
   - **Build:** the skill, its `LICENSE`, and its three tasks in `docs/spike/ide/tasks/`. Each check is static, as t7's
     is: a `#version 300 es` fragment shader with `mainImage`, no `fract(sin(` hash, nothing from the internet.
   - **Measure:** each task 3 times on Qwen3.6 (the farm), with and without the skill. `run.js` gets `IDE_SKILLS`, a
     seed folder of its choosing, one line. Then once on gemma4:26b. Count:
     - whether the skill fired (`callNames`);
     - the tasks passed;
     - the steps.
   - The look is judged by eye (`pictures/render.js`).
   - **Kept if** it fires on at least 2 of 3 runs of each task that should fire, never on the one that should not, and
     no task is lost.
2. **`threejs` (S),** once question 1 is answered, measured the same way.
3. **`devices` and `computer-box` (S each),** once questions 2 and 3 are answered.
4. **`webxr-quest` (S),** once question 4 is answered, with one human test on the owner's Quest 3:
   - the route to a secure context;
   - passthrough;
   - a ball hidden behind a real chair (depth occlusion, unconfirmed on Quest Browser until then).
5. **With each skill:**
   - a unit test that every bundled `SKILL.md`:
     - is at most 10 KB;
     - has its name and description;
     - names no file beside it;
     - has its `LICENSE` when adapted;
   - client.md's *Skills shipped*;
   - [LOLVIBE_IDE_GUIDE](../LOLVIBE_IDE_GUIDE.md) (what each skill is for, in a person's words);
   - repo-layout.

## Later (not in this plan)

- **The fence opening `DATA_DIR/skills` for reading** (read, glob, grep; never write or edit). A skill could then carry
  references: gokayfem's 500 KB, CloudAI-X's 13 files. It changes a safety boundary, so it is the owner's call, with a
  studio test on the real dsh.
- **A skill a person calls by name** (dsh has a user-explicit path): a button, so UI.
- **Gemma 4:** if a class works on Gemma 4 26B, which almost never loads a skill, one line naming the skills in the
  agent's first message.

## Questions for the owner

1. **Where does a LOL Vibe page get three.js?**
   - (a) jsDelivr, pinned, as LOLVIBE_IDE_GUIDE's example already does. It needs the internet on the laptop and on a
     headset, and `privacy.md` gains a line.
   - (b) r187 served by the Preview, like `/lol-agent.mjs`: about 814 KB plus a few addons, works on a closed LAN.

   Recommended: (b). *Default if no answer:* `threejs` and `webxr-quest` wait; the pilot needs no three.js.
2. **Devices:** pages read and show, and every output goes through the Computer's Send box armed by a person? Or may a
   page drive an ESP32 directly over `ws://`? Recommended: the Send box. *Default if no answer:* the Send box.
3. **"Export to Computer node"** means:
   - (a) the agent rebuilds a page as Computer boxes (Preview, Code, Receive, Send), through *Use the Computer*;
   - (b) it writes a graph file a person imports;
   - (c) a new box that runs a project's page live, which is code.

   Recommended: (a). *Default if no answer:* (a).
4. **XR: how the Quest 3 gets a secure context** (the LAN share is plain http, so WebXR is off there):
   - (a) Quest Browser's insecure-origin flag for the laptop's address: no code, documented only by NVIDIA, to try on
     your headset;
   - (b) `adb reverse` over a USB cable, with developer mode;
   - (c) an HTTPS share, which is code and a certificate.

   Recommended: (a), then (b). *Default if no answer:* `webxr-quest` waits for your headset test.
5. **The plan:** approve the pilot (`shader-art`, step 1) now? Recommended: yes. *Default if no answer:* not built.
