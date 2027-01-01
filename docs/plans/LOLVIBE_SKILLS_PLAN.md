# LOLVIBE_SKILLS_PLAN: skills that specialise LOL Vibe's coding agent

**Status: approved by the owner, 2026-12-08** (the chat, 09:58; DECISIONS): the pilot `shader-art` (step 1) now;
three.js served by the Preview *and* exported with the project's code (question 1: step 2 writes how before it is
built); the Quest's flag first, with a human test (question 4); questions 2 and 3 by their defaults of 2026-12-06.
A sixth skill, `slides`, after `threejs` (the owner, 2026-12-10 09:33: "Yes"; from
[OPEN_ARTIFACTS_2026-12-09](../research/OPEN_ARTIFACTS_2026-12-09.md), idea 2).
Proposed 2026-12-05 (by day). The owner asked at 15:07 for
skills on five topics, researched against what exists online:
[LOLVIBE_SKILLS_2026-12-05](../research/LOLVIBE_SKILLS_2026-12-05.md). This plan rests on that note's facts.

## What we build

Six skills in `shell/assets/skills/`, seeded into every data folder as `ponytail`, `agent-page` and `graphify` are.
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

## The six skills

| Skill | Built from | Targets | Should fire on | Should not fire on |
|---|---|---|---|---|
| `shader-art` (**the pilot**) | gokayfem/shader-skills `shader-art-coding` (MIT): its workflow, routing and rules; a ~6 KB inline subset of its library (PCG hash, value noise and fBm, SDFs, raymarch, tonemap); a 40-line WebGL2 runner for `mainImage` | WebGL2, GLSL ES 3.00; no library, no CDN; the same page runs in a Computer Preview box | "a page with an animated sunset over the sea, as a shader"; "un fond animé en shader pour la page d'accueil" | "a CSS gradient background" (gokayfem's own negative eval) |
| `threejs` | three.js's `docs/llms.txt` (MIT, r187) + CloudAI-X/threejs-skills's warnings, condensed (MIT) | r187 modules, from where question 1 says; WebGLRenderer by default | "une scène 3D : un système solaire qu'on fait tourner à la souris"; "a 3D room with a lamp and shadows" | t2's p5 sketch |
| `slides` (after `threejs`) | **ours** (2026-12-11: the source the plan named, openartifactsai/open-artifacts's `slides/reference/craft.md`, Apache-2.0, was gone, its repository answering 404; nothing taken from it) | one HTML page, no library, no CDN: 16:9 sections at the Preview's *Projector* size (1280 × 720), arrow keys, full screen, a print style for PDF | "un diaporama de 6 diapositives sur le cycle de l'eau pour ma classe de CM2"; "slides introducing photosynthesis" | "a one-page poster about the water cycle" |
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
2. **`threejs` (S),** once question 1 is answered, measured the same way. **Built by day 2026-12-11 (n° 32), kept by
   its rule** (RESULTS ▸ *LOL Vibe's threejs skill*: fired 6/6, 0 on `t2`; 6/6 pages pass and run offline with it,
   0/6 without, each asking a CDN); round 2 (the description names an edit of a page already using three.js) fires on
   that edit 3/3, the rest unchanged.
   - **Then `slides` (S),** measured the same way (**built by day 2026-12-11, n° 32, kept**: RESULTS ▸ *LOL Vibe's
     slides skill*, in LlmOnLan's own words since its named source was gone): three tasks (two that should fire, in English and in French, one
     poster that should not); each static check: one HTML file, sections at 16:9, a key handler for the arrows, a print
     style, nothing from the internet; the skill ≤ 10 KB.
3. **`devices` and `computer-box` (S each),** once questions 2 and 3 are answered (both by their defaults of
   2026-12-06). **`computer-box` built by day 2026-12-14 (n° 33), kept by its rule** (RESULTS ▸ *LOL Vibe's
   computer-box skill*: fired 6/6, never on a 3D page; 6/6 box files drawn in the Computer's sandbox with it, 3D 0/3
   without). The route with *Use the Computer* is checked by harness `k43`, not benched: `run.js` has no MCP.
   **`devices` built the same day, kept in its second round** (RESULTS ▸ *LOL Vibe's devices skill*: fired 6/6 and
   never on `t2` in both rounds; round 1's Wi-Fi sketches failed a type check 2 of 3, so round 2 added an ESP32 example
   on the farm's bus: 6/6 type-checked). It is written from question 2's default: every byte to or from a board goes
   through the Computer's boxes. A page that reads an ESP32 over `ws://` (this plan's table) is **not** taught: rule 5 asks `privacy.md` and
   the owner's yes for a page's own socket to a device, a question for the owner.
4. **`webxr-quest` (S),** once question 4 is answered, with one human test on the owner's Quest 3:
   - the route to a secure context;
   - passthrough;
   - a ball hidden behind a real thing, taller than a chair (depth occlusion, unconfirmed on Quest Browser until then).

   **Built 2026-12-31** (question 4 was answered on 8 December and the step then waited by mistake). LlmOnLan's own words and code, from
   three.js r187's source, the W3C's texts and Meta's documentation; nothing taken from `hz-iwsdk-webxr`, so no NOTICE, and **no file added to
   `three-r187`** (the button is in the page). **Kept by rule 2**: it loads in 6 runs of 6, never on the plain 3D page, and 6 pages of 6 pass, against 0 of 6 without it. What it
   really brings: real things that hide the scene (0 of 3 to 3 of 3) and the words on the address to trust; Qwen4 writes a VR room with hands without it
   (RESULTS ▸ *LOL Vibe's webxr-quest skill*). Left: the owner's headset. What the sources say of the open points:
   - **Depth on Quest Browser** is in Meta's release notes (36.2: one *Spatial* permission for depth and planes; 39.0: depth can be started and
     stopped; 146 and 158), and Meta's own SDK asks for it as the skill does (`gpu-optimized`, optional). A Quest 3 or 3S, about 5 metres.
   - **three.js r187 alone may hide nothing.** Its depth drawing writes no colour, and the WebGL 2 text (*Draw Buffers*) refuses such a drawing unless colour
     is masked: Chromium 156 refuses it at every frame, with a warning only. People saw r181 hide things on a Quest 3 (three.js issue 32155, October 2025), so
     whether today's Quest Browser refuses it is not known. The skill's page masks the colour (`colorWrite = false` on r187's own mesh): right in both cases.
   - **The flag** is described for Quest Browser by NVIDIA's CloudXR guide only (*Insecure origins treated as secure*, the address with its port, Relaunch),
     and Meta documents the cable (`adb reverse`). See question 7.
   - **The headset test** is HUMAN_TESTS ▸ 71.
   **The hands (owner, 2027-01-01: "I would like to see and have an example for a more complex scene and with hand tracking").** One finished scene that a
   person opens and changes, the agent's start for every scene used with the hands. Measured on four requests, two in French and two in English
   (`docs/spike/ide/tasks/t43` to `t46`), twice each with the skill of v0.2.39 and with the changed one, on Qwen4. **The rule, written before the runs
   (2027-01-01, 17:41):** two measures of each page, `_checks/hands.js` (what its code says: the session's features, a joint read by its name, controllers, the
   mouse, the words on the address) and `pictures/xr-hands.js` (what two moving hands, then two controllers, then a mouse really do in it). A page is **right**
   when it opens with no error, in the client's own page check too, and: a pinch on a thing **or** aimed at it takes it alone, and it stays where it is left; two hands
   make something bigger, and turn it, where the request says so (`t43`, `t46`; bigger only in `t44`); a finger changes something (`t44`, `t45`: lasting; `t46`: while it touches, or
   lasting); a palm makes something move (`t45`); a controller takes a thing; the mouse drags a thing or changes something. The changed skill is **kept** if more of its pages are right,
   no single line of that list is worse, and `t41` (the ball behind the furniture) and `t18` (a plain 3D page, which must not load it) are as they were.

   **Built 2027-01-01, by day; to be kept if the five pages not yet played hold, as the first three do in mixed reality**, and if the four asked for in VR hold there (one does), and the client's page check on all eight (RESULTS ▸ *LOL Vibe: a scene used with the hands*). What was made:
   - **The example**, `assets/skills/webxr-quest/hands.html`: a stage designer's model on the real table. Ten pieces to pinch and put elsewhere, two hands that scale and turn,
     two buttons for a finger, five footlights under a palm; controllers and the mouse do the same. 77 drawing calls and 90,664 triangles at most. The limit, 100 and 100,000, is ours: Meta's pages on WebXR give no number.
   - **The way to it:** no gallery. A person asks for it in LOL Vibe (tutorial 71), and the agent's tool `files` copies it: `skill:webxr-quest/hands.html`, the one thing that tool takes from
     outside the project (`broughtBy` in `agentFiles.ts`).
   - **The agent's start for its own scenes**, `hands-start.html`: the same page with a small scene. A unit test holds the two equal but for their scene.
   - **Two other forms of the start were tried first,** with the example itself as the start: up to 54,869 tokens and 20 minutes for a scene, for the agent had to quote all the stage in its `edit` to take it away.
   - **What the sources say:** a hand gives the browser's own `select` as a controller does, and 25 joints, none of them the palm ([Meta](https://developers.meta.com/horizon/documentation/web/webxr-hands/),
     [W3C](https://www.w3.org/TR/webxr-hand-input-1/)); the pinch with the palm turned to the face is the headset's; a plane is a rectangle and comes 2 to 3 seconds after the start
     ([Meta, mixed reality](https://developers.meta.com/horizon/documentation/web/webxr-mixed-reality/)); a button for a finger is 22 mm at least, 12 mm from the next ([Meta, touch](https://developers.meta.com/horizon/design/touch_bp/)).
   - **Left: the headset** (HUMAN_TESTS ▸ 71): the pinch in any posture, the depth at the wood and around a real hand, the shadow, 72 images a second.
5. **With each skill:**
   - a unit test that every bundled `SKILL.md`:
     - is at most 10 KB;
     - has its name and description;
     - names no file beside it;
     - has its `LICENSE` when adapted;
   - client.md's *Skills shipped*;
   - [LOLVIBE_IDE_GUIDE](../LOLVIBE_IDE_GUIDE.md) (what each skill is for, in a person's words);
   - repo-layout.

## Step 2, how three.js reaches a page (written night n° 31, 2026-12-10, before the build)

The owner's answer to question 1: r187 **served by the Preview and exported with the project's code**. What the code
does today: the Preview serves the project folder on 127.0.0.1 and adds two files of its own at the root
(`studio.ts` `agentPageExtras`: `lol-agent.mjs`, `lol-farm.json`; never on the LAN share); a project's files leave the
app through the folder itself (*Open folder*, *Share on the LAN*, GitHub push of `projectGit.ts`'s commits). The agent
cannot fetch a file (no web) nor read outside its project (the fence). So three.js must be **in the project folder**,
put there by main.

1. **Vendored once, pinned:** `three@0.187.0` (MIT, `https://registry.npmjs.org/three/-/three-0.187.0.tgz`, 21 MB
   unpacked) → `shell/assets/three-r187/`. **Corrected at the build (2026-12-11, the tarball read, its sha512 equal to
   npm's `dist.integrity`):** r187's package ships **no minified builds** (`build/` holds `three.module.js` and
   `three.core.js`, which the module imports, and the WebGPU builds) and **no fonts** (`examples/fonts` is not in its
   `files`). Never minified by us: byte-identical to upstream is what keeps "unmodified" checkable. So the folder holds
   `three.module.js` (658,900 bytes), `three.core.js` (1,474,799), and only the addons the skill teaches, under
   `addons/` as in `examples/jsm/`: `controls/OrbitControls.js` (40,918), `controls/PointerLockControls.js` (5,890),
   `loaders/GLTFLoader.js` (119,861) with the two utils it imports, `utils/BufferGeometryUtils.js` (39,153) and
   `utils/SkeletonUtils.js` (11,535); its `LICENSE`; **about 2.35 MB in all** (the plan said 1.2: the minified sizes it
   cited are not in r187). Left out: `FontLoader` and `TextGeometry` (no font offline), `XRControllerModelFactory` (it
   fetches controller models from `cdn.jsdelivr.net`, which the privacy boundary rules out), the VR/AR/XR buttons (for
   `webxr-quest`, not approved yet; the copy fills in missing files, so adding them later reaches existing projects).
   Each file is a row of a manifest checked like lint rule 14 (its sha256 from the tarball, no unlisted file, the
   `LICENSE`, a 2.5 MB budget), in a unit test (the lint walks `renderer/chat` only). The tarball is fetched once, at
   the build, by the session that builds it (the approved r187).
2. **Into the project, by main, on first use:** when the Preview is asked for a path under `vendor/three/` that the
   project lacks, main copies the whole `shell/assets/three-r187/` there (`vendor/three/`, with `LICENSE` and a
   two-line `README.md`: what it is, the version, where it came from) and serves it. From then on the files are the
   project's: in its folder, in the turn's commit, on the LAN share, in a push. A person who deletes them gets them
   again at the next Preview. Only projects whose page asks for three.js carry the 2.35 MB. **The copy's rules** (the
   advisor, 2026-12-11): the files written come from the bundle's list, never from the request's path (which only
   decides whether to copy); only missing files are written, never over a person's edit; synchronously, so a page
   asking for the module and its addons at once never gets half a file; and only when `vendor/three`'s real folder is
   inside the project's real folder (a pulled repository can carry a link). Rejected: a copy at every
   project's creation (1.2 MB for every project), a copy when the skill fires (a skill cannot ask main for anything),
   served-only like `lol-agent.mjs` (an export would lack it).
3. **The page uses an import map with relative paths,** the form three.js's own docs use:
   `{"imports": {"three": "./vendor/three/three.module.min.js", "three/addons/": "./vendor/three/addons/"}}`, then
   `import * as THREE from 'three'` and `import { OrbitControls } from 'three/addons/controls/OrbitControls.js'`. It
   works in the Preview, the LAN share and any static server (GitHub Pages); not from `file://` (modules), as today.
4. **The `threejs` skill** (≤ 10 KB) says exactly that import map and the addons there are, WebGLRenderer by default,
   and never a CDN; measured on the agent bench like `shader-art` (fires on a 3D ask in English and French, not on a CSS
   3D or a canvas sketch; no task lost).
5. **Nothing new leaves the computer** (no CDN): `privacy.md` unchanged. The page check (VIBE_PAGE_ERRORS) loads the page
   like the Preview, so it too may be the first to ask: the copy happens there and lands in the next commit.
6. **Tests:** the copy (a request under `vendor/three/` in a project without it: copied whole, served, `LICENSE` there; a
   second request copies nothing; a path that climbs out of `vendor/three/` refused, as every Preview path is); the
   manifest's hashes; a harness scenario whose page (the import map, a spinning cube with OrbitControls) draws in the
   Preview; the bench.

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
6. **(2026-12-14, n° 33) May `devices` teach a project's page to read an ESP32 directly over `ws://`?**
   - **The owner's answer, 2026-12-14 11:48: "2 no".** Not taught; boards go through the Computer's boxes. The boards
     themselves are *untested on a board* and not tested now (DECISIONS).
   - **What it would add:** a page in the Preview, or opened through the LAN share, opens a WebSocket to an address the
     person typed (the board on the school's Wi-Fi) and shows what the board sends. It reads only: anything sent back
     to the board still goes through the Computer's Send box (question 2).
   - **What leaves the computer:** the page's WebSocket handshake to that address. Nothing of the person's goes with
     it.
   - **The `privacy.md` line it needs** (*To third parties a person names*): "a LOL Vibe page the agent wrote with the
     `devices` skill: a WebSocket to the board's address a person typed in it, reading what the board sends; nothing
     is sent to the board but the connection".
   - **Today:** `devices` routes every board through the Computer (USB, or the farm's message bus).

   Recommended: no for now. The Computer's route already works, with nothing new leaving the computer. *Default if no
   answer:* no; `devices` stays as built.
7. **(2026-12-31) May the share on the LAN keep its port, as the Preview does?** **Yes** (owner, 2027-01-01: *"yes for the same adress"*), **built** the same day for v0.2.40. Each press of *Share on the LAN* takes a new one, so the address
   typed in the headset's flag is wrong the next time, and a class with one headset types it again each day. The change: `share()` remembers the
   port per project, as `serve()` has since 2026-11-21 (a few lines of `studio.ts`, its test). Nothing new leaves the computer; the address becomes one that can be
   guessed from the day before, on a share that is still off until a person presses it. Recommended: yes. *Default if no answer:* no, as today.
